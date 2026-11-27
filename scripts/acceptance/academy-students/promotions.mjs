// Disposable local PostgreSQL only. No email, payment, or production configuration.
import { openSync } from 'node:fs'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { Client } from 'pg'
import { spawn } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { writeFile, access } from 'node:fs/promises'
import { createTestAdministrator } from './administration.mjs'
const url = new URL(process.env.DATABASE_URL)
assert(url.hostname === '127.0.0.1' && url.username === 'academy_content_editor' && /^\/workmatchr_learning_\d+_\d+$/.test(url.pathname))
assert.equal(process.env.LEARNING_RUNTIME_ENABLED, 'false')
const { chromium } = await import(pathToFileURL(process.env.ACADEMY_PLAYWRIGHT_PATH).href)
const db = new Client({ connectionString: url.href }); await db.connect()
const password = randomBytes(24).toString('hex'), admin = await createTestAdministrator(db, password)
const base = 'http://127.0.0.1:3097', path = '/platformbeheer/financien/kortingen', results = [], artifacts = process.env.ACADEMY_TEST_ARTIFACTS
let built=false;for(let i=0;i<1200;i++){try{await access('.next/BUILD_ID');await access('.next/server/preview-props.json');let locked=false;try{await access('.next/lock');locked=true}catch{}if(!locked){built=true;break}}catch{}await new Promise(ok=>setTimeout(ok,1000))};assert(built,'Production build must finish before browser acceptance')
const log=openSync(artifacts+'/browser-server.log','a')
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3097'], { env: { ...process.env, NODE_ENV: 'production', BETTER_AUTH_URL: base, NEXT_PUBLIC_APP_URL: base, ACADEMY_STUDENT_PILOT_ENABLED: 'false' }, stdio: ['ignore',log,log], windowsHide: true })
let browser

try {
  let ready=false
  for(let i=0;i<240;i++){try{if((await fetch(base+'/inloggen')).ok){ready=true;break}}catch{}await new Promise(ok=>setTimeout(ok,500))}
  assert(ready)
  browser=await chromium.launch({executablePath:process.env.ACADEMY_CHROMIUM_PATH,headless:true,args:['--disable-background-networking','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']})
  const context=await browser.newContext({baseURL:base,viewport:{width:1366,height:900},serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
  const page=await context.newPage();page.setDefaultTimeout(25000)
  async function check(name,fn){await fn();results.push({name,status:'PASS'});console.log('PASS '+name)}
  await check('Anonieme HTTP-toegang geeft geen kortingsgegevens',async()=>{
    const response=await fetch(base+path,{redirect:'manual'}); const body=await response.text(); assert([200,303,307].includes(response.status), 'anonymous HTTP status '+response.status); assert(!body.includes('Browser synthetische korting')); await page.goto(path);await page.waitForURL(u=>u.pathname==='/inloggen')
  })
  await page.goto('/inloggen');await page.locator('#email').fill(admin.email);await page.locator('#password').fill(password);await page.getByRole('button',{name:'Inloggen',exact:true}).click();await page.waitForURL(u=>u.pathname!='/inloggen')
  const code='BROWSER-'+randomUUID().slice(0,8).toUpperCase()
  await check('Desktop: code aanmaken en heropenen',async()=>{
    await page.goto(path)
    await page.getByText('Nieuwe korting',{exact:true}).click()
    const form=page.locator('form').filter({has:page.getByRole('button',{name:'Korting aanmaken',exact:true})})
    await form.getByLabel('Naam',{exact:true}).fill('Browser synthetische korting')
    await form.getByLabel('Actiecode',{exact:true}).fill(code)
    await form.getByLabel('Korting (%)',{exact:true}).fill('99')
    await form.getByLabel('Maximaal totaalgebruik',{exact:true}).fill('3')
    await form.getByLabel('Maximaal per account',{exact:true}).fill('1')
    await form.getByRole('button',{name:'Korting aanmaken',exact:true}).click()
    await page.getByRole('heading',{name:/Browser synthetische korting/}).waitFor()
    await page.reload()
    const article=page.locator('article').filter({hasText:code})
    await article.getByText('Korting bekijken en aanpassen',{exact:true}).click()
    assert.equal(await article.getByLabel('Korting (%)',{exact:true}).inputValue(),'99')
    await page.screenshot({path:artifacts+'/promotions-desktop.png',fullPage:true})
  })
  await check('Mobiel: toegestane wijziging opslaan en heropenen',async()=>{
    await page.setViewportSize({width:390,height:844})
    const article=page.locator('article').filter({hasText:code})
    await article.getByLabel('Naam',{exact:true}).fill('Gewijzigde browserkorting')
    await article.getByRole('button',{name:'Korting bijwerken',exact:true}).click()
    await page.getByRole('heading',{name:/Gewijzigde browserkorting/}).waitFor()
    await page.reload()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1))
    await page.screenshot({path:artifacts+'/promotions-mobile.png',fullPage:true})
    const saved=(await db.query('SELECT id,revision FROM "LearningAcademyPromotion" WHERE code=$1',[code])).rows[0]
    assert.equal(saved.revision,2)
    assert.equal((await db.query('SELECT count(*)::int n FROM "AdminActionLog" WHERE "entityId"=$1',[saved.id])).rows[0].n,2)
  })

  await check('Centraal creditbeheer: drie kortingsvormen en herhaalde statuswisselingen',async()=>{
    for(const [kind,amount] of [['percentage','12,5'],['fixed','4,95'],['bonus','25']]) {
      await page.goto(path+'?product=credits')
      await page.getByText('Nieuwe creditkorting',{exact:true}).click()
      const form=page.locator('form').filter({has:page.getByRole('button',{name:'Creditkorting aanmaken',exact:true})})
      const creditCode='CREDIT-'+kind+'-'+randomUUID().slice(0,8)
      await form.getByLabel('Creditkortingscode',{exact:true}).fill(creditCode)
      await form.getByRole('combobox',{name:/Kortingsvorm/}).selectOption(kind)
      await form.locator('[name=amount]').fill(amount)
      await form.getByLabel('Geldig vanaf (Nederlandse tijd)',{exact:true}).fill('2026-11-01T12:00')
      await form.getByLabel('Maximumgebruik',{exact:true}).fill('3')
      await form.getByLabel('Eenmalig per organisatie',{exact:true}).check()
      await form.getByRole('button',{name:'Creditkorting aanmaken',exact:true}).click()
      const article=page.locator('article').filter({has:page.getByRole('heading',{name:creditCode.toUpperCase(),exact:true})})
      await article.waitFor()
      for(const label of ['Creditkorting deactiveren','Creditkorting activeren','Creditkorting deactiveren','Creditkorting activeren']) {
        await article.getByLabel('Reden voor statuswijziging').fill('Synthetische browsercontrole')
        await article.getByRole('button',{name:label,exact:true}).click()
        await article.getByRole('button',{name:label==='Creditkorting activeren'?'Creditkorting deactiveren':'Creditkorting activeren',exact:true}).waitFor()
      }
      await page.reload();await article.waitFor()
      await article.getByText('Gebruik en auditinformatie',{exact:true}).click()
      assert.equal(await article.getByText(/Status creditkorting gewijzigd/).count(),4)
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1))
    }
    await page.screenshot({path:artifacts+'/central-credits-mobile.png',fullPage:true})
    await page.goto(path+'?product=academy&q=NO-MATCH-SYNTHETIC')
    await page.getByText('Er zijn geen kortingen gevonden.',{exact:true}).waitFor()
    await page.goto(path+'?product=academy&q='+code)
    await page.getByRole('heading',{name:/Gewijzigde browserkorting/}).waitFor()
    assert.equal(await page.getByText('Nieuwe creditkorting',{exact:true}).count(),0)
    await page.goto('/platformbeheer/academy/prijzen')
    await page.getByRole('heading',{name:/Gewijzigde browserkorting/}).waitFor()
    await page.goto(path)
  })
  await check('Auditor krijgt geen codes via HTML of React-serverrespons',async()=>{
    await db.query(`UPDATE "OrganizationMembership" SET role='MEMBER' WHERE "userId"=$1`,[admin.id])
    const response=await context.request.get(path,{maxRedirects:0});assert([200,303,307].includes(response.status()), 'auditor HTTP status '+response.status());assert(!(await response.text()).includes('Browser synthetische korting'))
    const rsc=await context.request.get(path+'?_rsc=discount-check',{headers:{RSC:'1'},maxRedirects:0});assert(!(await rsc.text()).includes('Browser synthetische korting'))
    await page.goto(path);await page.waitForURL(u=>u.pathname!==path);assert.equal(await page.getByText(code).count(),0)
  })
  await check('Aangemaakte code blijft na autorisatieproef behouden',async()=>assert.equal((await db.query('SELECT count(*)::int n FROM "LearningAcademyPromotion" WHERE code=$1',[code])).rows[0].n,1))
} finally {
  await writeFile(artifacts+'/discounts-results.json',JSON.stringify(results,null,2));await browser?.close();if(server.pid) spawn('taskkill',['/PID',String(server.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});await db.end()
}
