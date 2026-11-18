// Production build against the runner's disposable PostgreSQL 18 only.
import { Client } from 'pg'
import { createTestAdministrator } from './administration.mjs'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { pathToFileURL } from 'node:url'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
for (let i=0; existsSync('.local-storage/final-ux-rebuild-pending'); i++) { if (i>600) throw Error('LOCAL_BUILD_NOT_READY'); await new Promise(ok=>setTimeout(ok,500)) }
const url = new URL(process.env.DATABASE_URL)
assert(url.hostname === '127.0.0.1' && url.username === 'academy_content_editor' && /^\/workmatchr_learning_\d+_\d+$/.test(url.pathname))
assert.equal(process.env.LEARNING_RUNTIME_ENABLED, 'false')
const { chromium } = await import(process.env.ACADEMY_PLAYWRIGHT_PATH ? pathToFileURL(process.env.ACADEMY_PLAYWRIGHT_PATH).href : 'playwright')
const db = new Client({ connectionString: url.href }); await db.connect()
const password = randomBytes(24).toString('hex'), admin = await createTestAdministrator(db, password)
const source = (await db.query(`SELECT v.id,v."sourceMetadata" FROM "LearningCourseVersion" v JOIN "LearningCourse" c ON c.id=v."courseId" WHERE c.code='WL-003' AND v.version='1.1-r07'`)).rows[0]
const before = (await db.query(`SELECT (SELECT count(*) FROM "FinancialPurchase") purchases,(SELECT count(*) FROM "LearningEnrollment") enrollments,(SELECT count(*) FROM "LearningCertificate") certificates`)).rows[0]
const portServer = createServer(); await new Promise(ok => portServer.listen(3097,'127.0.0.1',ok)); const port = portServer.address().port; await new Promise(ok => portServer.close(ok))
const base = 'http://127.0.0.1:' + port, results = [], artifacts = process.env.ACADEMY_TEST_ARTIFACTS
const server = spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{env:{...process.env,NODE_ENV:'production',BETTER_AUTH_URL:base,NEXT_PUBLIC_APP_URL:base,ACADEMY_STUDENT_PILOT_ENABLED:'false'},stdio:'ignore',windowsHide:true})
let browser
try {
  let ready = false
  for (let i=0;i<120;i++) { try { if ((await fetch(base+'/inloggen')).ok) {ready=true;break} } catch {} await new Promise(ok=>setTimeout(ok,500)) }
  assert(ready)
  browser = await chromium.launch({executablePath:process.env.ACADEMY_CHROMIUM_PATH,headless:true,args:['--disable-background-networking','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']})
  const context = await browser.newContext({baseURL:base,viewport:{width:1366,height:900},serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===base || r.request().url().startsWith('blob:') ? r.continue():r.abort())
  const page = await context.newPage(); page.setDefaultTimeout(25000)
  const errors=[]; page.on('pageerror',e=>errors.push(e.message))
  const path = '/platformbeheer/academy/cursussen/'
  async function check(name, fn) { try { await fn(); results.push({name,status:'PASS'}); console.log('PASS '+name) } catch(e) { results.push({name,status:'FAIL',error:String(e.message).replaceAll(base,'[local]').slice(0,500)}); await page.screenshot({path:artifacts+'/failure.png',fullPage:true}); await writeFile(artifacts+'/failure.html',await page.content()); await writeFile(artifacts+'/failure-accessibility.txt',await page.locator('main').ariaSnapshot()); throw e } }
  await check('Bevoegde beheerlogin en gesloten cursistenomgeving', async()=>{
    await page.goto('/inloggen'); await page.locator('#email').fill(admin.email); await page.locator('#password').fill(password); await page.getByRole('button',{name:'Inloggen',exact:true}).click(); await page.waitForURL(u=>u.pathname!='/inloggen')
    await page.goto(path); await page.getByRole('heading',{name:'Academy · Cursussen'}).waitFor()
    for (const code of ['WL-001','WL-002','WL-003']) assert.equal(await page.getByRole('heading',{name:new RegExp('^'+code)}).count(),1)
    assert(await page.getByText('Publicatie, inschrijvingen en betalingen zijn gesloten.',{exact:false}).count())
    const response = await context.request.get('/e-learnings/mijn'); const closed = await response.text(); assert(closed.includes('Deze pagina kunnen we niet vinden')); assert(!closed.includes('Start eindtoets'))
  })
  let draftId
  await check('Nieuwe conceptversie via browser; bron blijft intact',async()=>{
    await page.goto(path+source.id); await page.getByLabel('Nieuwe conceptversie',{exact:true}).fill('1.1-uxbrowser')
    await page.getByRole('button',{name:'Nieuwe conceptversie maken',exact:true}).click(); await page.getByText(/Nieuwe conceptversie voorbereid/).waitFor()
    await page.getByRole('button',{name:'Conceptversie opslaan',exact:true}).click(); const link = page.getByRole('link',{name:'Bekijk opgeslagen concept'}); await link.waitFor(); draftId = (await link.getAttribute('href')).split('/').at(-1); await link.click(); await page.waitForURL('**/'+draftId)
  })
  const q = source.sourceMetadata.authoring?.content?.examQuestions ?? source.sourceMetadata.bundle.examQuestions
  await check('Tien hoofdstukken; volledige vragen; single- en multikeuze; opslaan/heropenen',async()=>{
    await page.getByRole('combobox',{name:/^Onderdeel(?:$|\s|Cursus)/}).selectOption('questions'); const text = await page.getByRole('textbox',{name:'Vraagtekst',exact:true}).inputValue(); await page.getByRole('textbox',{name:'Vraagtekst',exact:true}).fill(text + ' Synthetische verduidelijking.'); await page.getByRole('button',{name:'Vraag opslaan',exact:true}).click(); await page.getByText(/Conceptversie opgeslagen/).waitFor(); await page.reload(); await page.getByRole('combobox',{name:/^Onderdeel(?:$|\s|Cursus)/}).selectOption('questions'); assert.equal(await page.getByRole('textbox',{name:'Vraagtekst',exact:true}).inputValue(), text + ' Synthetische verduidelijking.');
    await page.getByRole('combobox',{name:/^Onderdeel(?:$|\s|Cursus)/}).selectOption('exam')
    for(let h=0;h<10;h++) { await page.getByRole('combobox',{name:/^Hoofdstuk(?:$|\s|1)/}).selectOption(String(h)); const text = q.find(x=>x.chapterNumber===h+1).questionText; assert.equal(await page.getByRole('textbox',{name:'Vraagtekst',exact:true}).inputValue(),text) }
    await page.getByRole('combobox',{name:/^Hoofdstuk(?:$|\s|1)/}).selectOption('0')
    await page.getByRole('combobox',{name:/^Vraagtype/}).selectOption('SINGLE_CHOICE'); await page.getByRole('radio',{name:'Antwoord 3 is juist',exact:true}).check()
    await page.getByRole('textbox',{name:'Antwoord 1',exact:true}).fill(q[0].options[0].text+' Synthetische bewerking.')
    await page.getByRole('button',{name:'Vraag opslaan',exact:true}).click(); await page.getByText(/Conceptversie opgeslagen/).waitFor()
    await page.reload(); await page.getByRole('combobox',{name:/^Onderdeel(?:$|\s|Cursus)/}).selectOption('exam'); assert.equal(await page.getByRole('radio',{name:'Antwoord 3 is juist',exact:true}).isChecked(),true)
    await page.getByRole('combobox',{name:/^Vraagtype/}).selectOption('MULTI_CHOICE'); await page.getByRole('checkbox',{name:'Antwoord 1 is juist',exact:true}).check()
    await page.getByRole('button',{name:'Antwoord toevoegen',exact:true}).click(); await page.getByRole('textbox',{name:'Antwoord 5',exact:true}).fill('Uitsluitend synthetische afleider.'); await page.getByRole('button',{name:'Verwijder antwoord 5',exact:true}).click()
    await page.getByRole('button',{name:'Vraag opslaan',exact:true}).click(); await page.getByText(/Conceptversie opgeslagen/).waitFor(); await page.reload(); await page.getByRole('combobox',{name:/^Onderdeel(?:$|\s|Cursus)/}).selectOption('exam')
    assert.equal(await page.getByRole('checkbox',{name:'Antwoord 1 is juist',exact:true}).isChecked(),true); assert.equal(await page.getByRole('checkbox',{name:'Antwoord 3 is juist',exact:true}).isChecked(),true)
    await page.getByRole('textbox',{name:'Vraagtekst',exact:true}).scrollIntoViewIfNeeded(); await page.screenshot({path:artifacts+'/questions-desktop.png'})
  })
  await check('Uitklapvelden, toetsenbord, mobiel, tablet en 200% reflow',async()=>{
    const summary=page.locator('summary').filter({hasText:'Didactische gegevens'}); await summary.focus(); await page.keyboard.press('Enter'); assert(await summary.evaluate(e=>e.parentElement.open)); await page.keyboard.press('Enter'); assert(!await summary.evaluate(e=>e.parentElement.open))
    for (const label of ['Bronnen en inhoudscontrole','Technische informatie']) { const s=page.locator('summary').filter({hasText:label});await s.click();assert(await s.evaluate(e=>e.parentElement.open));await s.click() }
    for(const [width,name] of [[390,'mobile'],[768,'tablet']]) { await page.setViewportSize({width,height:900}); await page.getByRole('textbox',{name:'Vraagtekst',exact:true}).scrollIntoViewIfNeeded(); assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)); await page.screenshot({path:artifacts+'/questions-'+name+'.png'}) }
    // Equivalent 200% reflow: half the CSS viewport, twice the pixel density; synthetic session stays in memory.
    const zoomed=await browser.newContext({baseURL:base,viewport:{width:683,height:450},deviceScaleFactor:2,storageState:await context.storageState(),serviceWorkers:'block'});await zoomed.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
    try { const z=await zoomed.newPage();await z.goto(path+draftId);await z.getByRole('combobox',{name:'Onderdeel',exact:true}).selectOption('exam');await z.getByRole('textbox',{name:'Vraagtekst',exact:true}).scrollIntoViewIfNeeded();await z.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));assert(await z.evaluate(()=>devicePixelRatio===2&&document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));await z.screenshot({path:artifacts+'/questions-200.png'}) } finally {await zoomed.close()}
    await page.setViewportSize({width:1366,height:900})
  })
  await check('Vastgelegde interne kwaliteitscontrole zonder commerciële publicatie',async()=>{
    await page.reload(); await page.getByRole('textbox',{name:'Onderbouwing van uw besluit',exact:true}).fill('Synthetische interne kwaliteitscontrole in geïsoleerde acceptatieomgeving.');await page.getByRole('button',{name:'Ter beoordeling aanbieden'}).click();await page.getByRole('group',{name:'Interne kwaliteitscontrole'}).waitFor()
    await page.getByRole('textbox',{name:'Onderbouwing van uw besluit',exact:true}).fill('Alle zes criteria synthetisch beoordeeld voor de opslag- en autorisatieproef.')
    const release=page.getByRole('button',{name:'Vrijgeven als nieuwe versie'});assert(await release.isDisabled())
    for(const check of await page.getByRole('group',{name:'Interne kwaliteitscontrole'}).getByRole('checkbox').all()) await check.check()
    await release.click(); await page.getByText('Deze versie is intern vastgesteld en blijft ongewijzigd.',{exact:false}).waitFor();await page.screenshot({path:artifacts+'/internal-release.png'})
    const row=(await db.query('SELECT status,"publishedAt","sourceMetadata" FROM "LearningCourseVersion" WHERE id=$1',[draftId])).rows[0];assert.equal(row.status,'DRAFT');assert.equal(row.publishedAt,null);assert.equal(row.sourceMetadata.authoring.internalRelease.recordedBy,admin.id);assert.equal(row.sourceMetadata.authoring.internalRelease.evidence.model,'INTERNAL_QUALITY_V1')
    const content=row.sourceMetadata.authoring.content; assert.deepEqual(content.examQuestions[0].sourceIds,q[0].sourceIds); assert.deepEqual(content.examQuestions[0].correctAnswer,[content.examQuestions[0].options[0].value,content.examQuestions[0].options[2].value])
  })
  await check('Bewijs van deelname: daadwerkelijke PDF en PNG-preview',async()=>{
    await page.goto('/platformbeheer/academy/certificaten/sjablonen');const download=page.getByRole('link',{name:'Voorbeeld-PDF downloaden'});await download.waitFor({timeout:60000});const image=page.getByRole('img',{name:/Bewijs van deelname met synthetische/});await image.waitFor();await image.scrollIntoViewIfNeeded();await page.screenshot({path:artifacts+'/participation-preview.png'})
    assert.equal(await download.getAttribute('download'),'Voorbeeld-bewijs-van-deelname.pdf')
  })
  await check('Onbevoegde HTTP-toegang en bron-/financieel behoud',async()=>{
    const anon=await browser.newContext({baseURL:base}); const r=await anon.request.get(path+draftId);const denied=await r.text();assert(new URL(r.url()).pathname==='/inloggen'||(denied.includes('/inloggen')&&/NEXT_REDIRECT|http-equiv="refresh"/i.test(denied)));await writeFile(artifacts+'/unauthorized-http.json',JSON.stringify({status:r.status(),loginRedirect:true,protectedContent:denied.includes('Interne kwaliteitscontrole')||denied.includes('1.1-uxbrowser')}));assert(!denied.includes('Interne kwaliteitscontrole'));assert(!denied.includes('1.1-uxbrowser'));const anonPage=await anon.newPage();await anonPage.goto(path+draftId);await anonPage.waitForURL(u=>u.pathname==='/inloggen');assert.equal(await anonPage.getByRole('button',{name:'Vrijgeven als nieuwe versie'}).count(),0);await anon.close()
    const after=(await db.query('SELECT "sourceMetadata" FROM "LearningCourseVersion" WHERE id=$1',[source.id])).rows[0];assert.deepEqual(after.sourceMetadata,source.sourceMetadata)
    assert.deepEqual((await db.query(`SELECT (SELECT count(*) FROM "FinancialPurchase") purchases,(SELECT count(*) FROM "LearningEnrollment") enrollments,(SELECT count(*) FROM "LearningCertificate") certificates`)).rows[0],before)
    assert.equal(errors.length,0,errors.join(';'))
  })
} finally {
  await writeFile(artifacts+'/browser-results.json',JSON.stringify(results,null,2));await browser?.close();await db.end();server.kill();if(server.exitCode===null)await new Promise(ok=>server.once('exit',ok))
}
