// Only disposable PostgreSQL fixtures and a local production build; no external requests.
import { Client } from 'pg'
import { createTestAdministrator } from './administration.mjs'
import { spawn } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { randomBytes } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const url = new URL(process.env.DATABASE_URL)
assert(url.hostname === '127.0.0.1' && url.username === 'academy_content_editor' && /^\/workmatchr_learning_\d+_\d+$/.test(url.pathname))
assert.equal(process.env.LEARNING_RUNTIME_ENABLED, 'false')
const { chromium } = await import(process.env.ACADEMY_PLAYWRIGHT_PATH ? pathToFileURL(process.env.ACADEMY_PLAYWRIGHT_PATH).href : 'playwright')
const db = new Client({ connectionString: url.href }); await db.connect()
const password = randomBytes(24).toString('hex'), admin = await createTestAdministrator(db, password)
const sources = (await db.query(`SELECT c.code,v.id,v."sourceMetadata" FROM "LearningCourseVersion" v JOIN "LearningCourse" c ON c.id=v."courseId" WHERE v.version IN ('1.2-r07','1.3-r07','1.1-r07') ORDER BY c.code`)).rows
assert.equal(sources.length,3)
async function retainedData() {
  const result = {}
  for (const table of ['LearningCourseVersion','LearningEnrollment','LearningCertificate','FinancialPurchase','CreditTransaction','Quote','AwardDecision']) {
    result[table] = (await db.query(`SELECT count(*)::int n, md5(COALESCE(string_agg(row_to_json(t)::text,'|' ORDER BY id),'')) hash FROM "${table}" t`)).rows[0]
  }
  return result
}
const before = await retainedData()
const base='http://127.0.0.1:3097', results=[], artifacts=process.env.ACADEMY_TEST_ARTIFACTS
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3097'],{env:{...process.env,NODE_ENV:'production',BETTER_AUTH_URL:base,NEXT_PUBLIC_APP_URL:base,ACADEMY_STUDENT_PILOT_ENABLED:'false'},stdio:'ignore',windowsHide:true})
let browser
try {
  let ready=false
  for(let i=0;i<120;i++){try{if((await fetch(base+'/inloggen')).ok){ready=true;break}}catch{}await new Promise(ok=>setTimeout(ok,500))}
  assert(ready)
  browser=await chromium.launch({executablePath:process.env.ACADEMY_CHROMIUM_PATH,headless:true,args:['--disable-background-networking','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']})
  const context=await browser.newContext({baseURL:base,viewport:{width:1366,height:900},serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===base||r.request().url().startsWith('blob:')?r.continue():r.abort())
  const page=await context.newPage();page.setDefaultTimeout(25000)
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  async function check(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name)}catch(e){results.push({name,status:'FAIL',error:String(e.message).replaceAll(base,'[local]').slice(0,500)});await writeFile(artifacts+'/failure.html',await page.content());throw e}}
  await page.goto('/inloggen');await page.locator('#email').fill(admin.email);await page.locator('#password').fill(password);await page.getByRole('button',{name:'Inloggen',exact:true}).click();await page.waitForURL(u=>u.pathname!='/inloggen')
  const chapters=['Dashboard','Opdrachtgevers & opdrachten','Professionals','Financiën','Academy','Wijzers & kennis','Platforminstellingen','Beveiliging & audit']
  const subitems=[['Opdrachtgevers','/platformbeheer/organisaties?audience=clients'],['Organisaties en accounts','/platformbeheer/organisaties'],['Opdrachten','/platformbeheer/opdrachten'],['Matching en uitnodigingen','/platformbeheer/opdrachten?view=matching'],['Offertes en gunningen','/platformbeheer/opdrachten?view=quotes']]
  await check('Acht bestaande hoofdstukken en vijf werkende opdrachtweergaven',async()=>{
    await page.goto('/platformbeheer/academy/cursussen')
    const nav=page.getByRole('navigation',{name:'Beheerhoofdstukken',exact:true})
    assert.deepEqual(await nav.getByRole('link').allTextContents(),chapters)
    for(const name of chapters){await nav.getByRole('link',{name,exact:true}).click();await page.getByRole('navigation',{name:'Binnen '+name,exact:true}).waitFor();assert.equal(await nav.getByRole('link',{name,exact:true}).getAttribute('aria-current'),'location')}
    await nav.getByRole('link',{name:'Opdrachtgevers & opdrachten',exact:true}).click()
    const sub=page.getByRole('navigation',{name:'Binnen Opdrachtgevers & opdrachten',exact:true});await sub.waitFor()
    assert.deepEqual(await sub.getByRole('link').allTextContents(),subitems.map(x=>x[0]))
    for(const [name,href] of subitems){await sub.getByRole('link',{name,exact:true}).click();await page.waitForURL(base+href);assert.equal(await sub.getByRole('link',{name,exact:true}).getAttribute('aria-current'),'page');await page.getByRole('heading',{name,exact:true}).waitFor()}
    await page.screenshot({path:artifacts+'/navigation-desktop.png'})
  })
  await check('Mobiel en toetsenbord: twee niveaus zonder pagina-overflow',async()=>{
    await page.setViewportSize({width:390,height:844})
    await page.goto('/platformbeheer/organisaties?audience=clients')
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1))
    const link=page.getByRole('navigation',{name:'Binnen Opdrachtgevers & opdrachten'}).getByRole('link',{name:'Matching en uitnodigingen',exact:true})
    await link.focus();await page.keyboard.press('Enter');await page.waitForURL('**/opdrachten?view=matching');assert.equal(await link.getAttribute('aria-current'),'page')
    await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Offertes en gunningen');await page.keyboard.press('Enter');await page.waitForURL('**/opdrachten?view=quotes')
    await page.screenshot({path:artifacts+'/navigation-mobile.png',fullPage:true})
    assert.equal(await page.getByRole('navigation').count(),2)
    await page.setViewportSize({width:1366,height:900})
  })
  await check('Academy: drie bronversies, versiebeheer en compacte vrageneditor behouden',async()=>{
    for(const source of sources){await page.goto('/platformbeheer/academy/cursussen/'+source.id);await page.getByText('Versiestatus',{exact:true}).waitFor();assert.equal(await page.getByText('Beschikbaar voor deelnemers',{exact:true}).locator('..').locator('dd').textContent(),'Nee');await page.getByRole('button',{name:'Nieuwe conceptversie maken',exact:true}).waitFor();assert(await page.getByText('50 eindtoetsvragen',{exact:false}).count())}
    const draft=(await db.query(`SELECT id FROM "LearningCourseVersion" WHERE "sourceMetadata"#>>'{authoring,state}'='DRAFT' AND "sourceMetadata"#>>'{authoring,mutableDraft}'='true' AND "sourceMetadata"#>>'{authoring,removedAt}' IS NULL LIMIT 1`)).rows[0];assert(draft)
    await page.goto('/platformbeheer/academy/cursussen/'+draft.id);await page.getByRole('combobox',{name:'Onderdeel',exact:true}).selectOption('exam');await page.getByRole('textbox',{name:'Vraagtekst',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Vraag opslaan',exact:true}).count(),1)
  })
  await check('Bewijs van deelname: dezelfde synthetische PDF en zichtbare preview',async()=>{
    await page.getByRole('navigation',{name:'Binnen Academy',exact:true}).getByRole('link',{name:'Deelnamesjablonen',exact:true}).click()
    const link=page.getByRole('link',{name:'Voorbeeld-PDF downloaden'});await link.waitFor({timeout:60000});await page.getByRole('img',{name:/Bewijs van deelname met synthetische/}).waitFor()
    const bytes=await page.evaluate(async()=>Array.from(new Uint8Array(await (await fetch(document.querySelector('a[download="Voorbeeld-bewijs-van-deelname.pdf"]').href)).arrayBuffer())))
    assert.equal(Buffer.from(bytes).subarray(0,4).toString(),'%PDF');await writeFile(artifacts+'/participation-synthetic.pdf',Buffer.from(bytes));await page.screenshot({path:artifacts+'/participation-preview.png'})
  })
  await check('Bestaande legacy-shell en directe links blijven beschikbaar',async()=>{
    await context.addCookies([{name:'platform-admin-view',value:'v01',url:base}]);await page.goto('/platformbeheer/academy/cursussen')
    const nav=page.getByRole('navigation',{name:'Platformbeheer',exact:true});assert.deepEqual(await nav.locator('summary').allTextContents(),chapters)
    await context.clearCookies({name:'platform-admin-view'})
    await page.goto('/platformbeheer/gebruikers');await page.getByRole('navigation',{name:'Binnen Opdrachtgevers & opdrachten',exact:true}).waitFor()
  })
  await check('Onbevoegde toegang geweigerd; cursisten gesloten; gegevens ongewijzigd',async()=>{
    const anon=await browser.newContext({baseURL:base})
    for(const route of ['/platformbeheer/organisaties?audience=clients','/platformbeheer/opdrachten?view=quotes','/platformbeheer/academy/cursussen/'+sources[0].id]){const r=await anon.request.get(route);assert(new URL(r.url()).pathname==='/inloggen'||(await r.text()).includes('NEXT_REDIRECT'))}
    await anon.close()
    for(const route of ['/e-learnings/mijn','/e-learnings/pilot']){const r=await context.request.get(route);assert((await r.text()).includes('Deze pagina kunnen we niet vinden'))}
    assert.deepEqual(await retainedData(),before);assert.equal(errors.length,0,errors.join(';'))
  })
}finally{
  await writeFile(artifacts+'/browser-results.json',JSON.stringify(results,null,2));await browser?.close();await db.end();server.kill();if(server.exitCode===null)await new Promise(ok=>server.once('exit',ok))
}
