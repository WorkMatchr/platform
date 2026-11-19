// Disposable local PostgreSQL only. No email, payment, or production configuration.
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { Client } from 'pg'
import { spawn } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { writeFile } from 'node:fs/promises'
import { createTestAdministrator } from './administration.mjs'
const url = new URL(process.env.DATABASE_URL)
assert(url.hostname === '127.0.0.1' && url.username === 'academy_content_editor' && /^\/workmatchr_learning_\d+_\d+$/.test(url.pathname))
assert.equal(process.env.LEARNING_RUNTIME_ENABLED, 'false')
const { chromium } = await import(pathToFileURL(process.env.ACADEMY_PLAYWRIGHT_PATH).href)
const db = new Client({ connectionString: url.href }); await db.connect()
const org = (await db.query(`INSERT INTO "Organization"(name,"organizationType",status,"systemKey","updatedAt") VALUES ('Synthetisch platform','PLATFORM_OPERATOR','ACTIVE','WORKMATCHR_PLATFORM',now()) RETURNING id`)).rows[0].id
const password = randomBytes(24).toString('hex'), admin = await createTestAdministrator(db, password)
const base = 'http://127.0.0.1:3097', path = '/platformbeheer/financien/kortingen', results = [], artifacts = process.env.ACADEMY_TEST_ARTIFACTS
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3097'], { env: { ...process.env, NODE_ENV: 'production', BETTER_AUTH_URL: base, NEXT_PUBLIC_APP_URL: base, ACADEMY_STUDENT_PILOT_ENABLED: 'false' }, stdio: 'ignore', windowsHide: true })
let browser
async function snapshot() {
  const rows = {}
  for (const table of ['DiscountCode','DiscountRedemption','FinancialPurchase','FinancialEvent','CreditTransaction']) rows[table] = (await db.query(`SELECT count(*)::int n,md5(COALESCE(string_agg(row_to_json(t)::text,'|' ORDER BY id),'')) hash FROM "${table}" t`)).rows[0]
  return rows
}
try {
  let ready=false
  for(let i=0;i<120;i++){try{if((await fetch(base+'/inloggen')).ok){ready=true;break}}catch{}await new Promise(ok=>setTimeout(ok,500))}
  assert(ready)
  browser=await chromium.launch({executablePath:process.env.ACADEMY_CHROMIUM_PATH,headless:true,args:['--disable-background-networking','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']})
  const context=await browser.newContext({baseURL:base,viewport:{width:1366,height:900},serviceWorkers:'block'})
  await context.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
  const page=await context.newPage();page.setDefaultTimeout(25000)
  async function check(name,fn){await fn();results.push({name,status:'PASS'});console.log('PASS '+name)}
  await check('Anonieme HTTP-toegang geeft geen kortingsgegevens',async()=>{
    const response=await fetch(base+path,{redirect:'manual'}); const body=await response.text(); assert([200,303,307].includes(response.status), 'anonymous HTTP status '+response.status); assert(!body.includes('SYNTHETISCH-KORTING')); await page.goto(path);await page.waitForURL(u=>u.pathname==='/inloggen')
  })
  await page.goto('/inloggen');await page.locator('#email').fill(admin.email);await page.locator('#password').fill(password);await page.getByRole('button',{name:'Inloggen',exact:true}).click();await page.waitForURL(u=>u.pathname!='/inloggen')
  await check('Bevoegde beheerder ziet lege toestand zonder fictieve code',async()=>{
    await page.goto(path);await page.getByText('Geen kortingscodes gevonden met deze filters.',{exact:true}).waitFor()
  })
  const coupon=(await db.query(`INSERT INTO "DiscountCode"(code,"validFrom","validUntil","maximumUses","oncePerOrganization","applicablePackageSkus","minimumAmountCents","percentageBps","createdByUserId","updatedAt") VALUES ('SYNTHETISCH-KORTING','2026-11-01','2026-12-01',3,true,ARRAY['CREDITS_25'],2500,1000,$1,now()) RETURNING id`,[admin.id])).rows[0].id
  const purchase=(await db.query(`INSERT INTO "FinancialPurchase"("organizationId","createdByUserId","packageSku","packageLabel",credits,"baseAmountCents","discountCodeDiscountCents","amountExclVatCents","vatRateBps","vatAmountCents","amountInclVatCents",currency,"discountCodeId","billingOrganizationName","billingAddressLine","billingPostalCode","billingCity","billingCountryCode","idempotencyKey","updatedAt") VALUES ($1,$2,'CREDITS_25','Synthetisch',25,2500,250,2250,2100,473,2723,'EUR',$3,'Synthetisch','Teststraat 1','1234AA','Teststad','NL',$4,now()) RETURNING id`,[org,admin.id,coupon,'synthetic-'+randomUUID()])).rows[0].id
  await db.query(`INSERT INTO "DiscountRedemption"("discountCodeId","organizationId","purchaseId",status,"discountCents","idempotencyKey") VALUES ($1,$2,$3,'RESERVED',250,$4)`,[coupon,org,purchase,'synthetic-'+randomUUID()])
  const before=await snapshot()
  await check('Financiën → Kortingen: echte voorwaarden, gebruik en aankooplink',async()=>{
    await page.goto('/platformbeheer/financien')
    await page.getByRole('navigation',{name:'Binnen Financiën',exact:true}).getByRole('link',{name:'Kortingen en kortingscodes',exact:true}).click()
    await page.waitForURL(base+path);await page.getByRole('heading',{name:'SYNTHETISCH-KORTING',exact:true}).waitFor()
    await page.getByText('0 toegepast · 1 gereserveerd · 0 vrijgegeven',{exact:true}).waitFor()
    await page.locator('summary').filter({hasText:'Aankoopregistraties (1)'}).click()
    assert.equal(await page.locator(`a[href="/platformbeheer/financien/betalingen/${purchase}"]`).count(),1)
    await page.screenshot({path:artifacts+'/discounts-desktop.png',fullPage:true})
  })
  await check('Mobiel, toetsenbord en zoekfilter werken zonder derde niveau',async()=>{
    await page.setViewportSize({width:390,height:844});const link=page.getByRole('link',{name:'Kortingen en kortingscodes',exact:true});await link.focus();await page.keyboard.press('Enter');await page.waitForURL(base+path)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));assert.equal(await page.getByRole('navigation').count(),2)
    await page.getByLabel('Zoeken op kortingscode').fill('SYNTHETISCH-KORTING');await page.getByLabel('Zoeken op kortingscode').press('Enter');await page.waitForURL(/code=SYNTHETISCH-KORTING/);await page.getByRole('heading',{name:'SYNTHETISCH-KORTING',exact:true}).waitFor()
    await page.screenshot({path:artifacts+'/discounts-mobile.png',fullPage:true})
  })
  await check('Auditor krijgt geen codes via HTML of React-serverrespons',async()=>{
    await db.query(`UPDATE "OrganizationMembership" SET role='MEMBER' WHERE "userId"=$1`,[admin.id])
    const response=await context.request.get(path,{maxRedirects:0});assert([200,303,307].includes(response.status()), 'auditor HTTP status '+response.status());assert(!(await response.text()).includes('SYNTHETISCH-KORTING'))
    const rsc=await context.request.get(path+'?_rsc=discount-check',{headers:{RSC:'1'},maxRedirects:0});assert(!(await rsc.text()).includes('SYNTHETISCH-KORTING'))
    await page.goto(path);await page.waitForURL(u=>u.pathname!==path);assert.equal(await page.getByText('SYNTHETISCH-KORTING').count(),0)
  })
  await check('Bestaande codes, voorwaarden, gebruik, aankopen en ledger ongewijzigd',async()=>assert.deepEqual(await snapshot(),before))
} finally {
  await writeFile(artifacts+'/discounts-results.json',JSON.stringify(results,null,2));await browser?.close();if(server.pid) spawn('taskkill',['/PID',String(server.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});await db.end()
}
