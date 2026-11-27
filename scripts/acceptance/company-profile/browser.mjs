import assert from 'node:assert/strict'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdir } from 'node:fs/promises'
import { createServer } from 'vite'
const { chromium } = await import(pathToFileURL(process.env.PROFILE_PLAYWRIGHT_PATH).href)
const root = process.cwd()
const artifacts = path.join(root, '.local-storage', 'company-profile-browser')
await mkdir(artifacts, { recursive: true })
const server = await createServer({ configFile: false, root, define: { 'process.env': '{}' }, resolve: { alias: { '@/app/organisatie/actions': path.join(root, 'scripts/acceptance/company-profile/logo-actions.ts'), '@': path.join(root, 'src') } }, esbuild: { jsx: 'automatic' }, server: { host: '127.0.0.1', port: 0, hmr: false, watch: { ignored: ['**/.next/**', '**/.local-storage/**'] } }, plugins: [{ name: 'fixture', configureServer(server) { server.middlewares.use((req, res, next) => { if (!req.url?.startsWith('/fixture')) return next(); res.setHeader('Content-Type','text/html');res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><script>window.process={env:{NODE_ENV:"development"},browser:true}</script><div id="root"></div><script type="module" src="/scripts/acceptance/company-profile/fixture.tsx"></script></body></html>') }) } }] })
let browser
try {
 await server.listen()
 const port = server.httpServer.address().port
 browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true })
 for (const [name, width] of [['desktop',1366],['mobile',390]]) {
  const context = await browser.newContext({ viewport: { width, height: 900 } })
  await context.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort())
  const page = await context.newPage()
  page.setDefaultTimeout(60000)
  page.on('pageerror', error => console.error('FIXTURE_ERROR',error.stack))
  await page.goto(`http://127.0.0.1:${port}/fixture`, {waitUntil:'domcontentloaded',timeout:120000})
  await page.getByRole('checkbox', {name:'Machineveiligheid', exact:true}).check()
  await page.getByRole('searchbox').fill('Brand')
  await page.getByRole('checkbox', {name:'Brandveiligheid', exact:true}).check()
  await page.getByRole('checkbox', {name:'Utrecht', exact:true}).check()
  await page.getByRole('checkbox', {name:'Gelderland', exact:true}).check()
  await page.getByRole('checkbox', {name:'Industrie', exact:true}).check()
  await page.getByRole('button', {name:'Wijzigingen opslaan'}).click()
  await page.getByRole('status').filter({hasText:'zijn opgeslagen'}).waitFor()
  await page.reload()
  assert(await page.getByRole('checkbox',{name:'Machineveiligheid',exact:true}).isChecked())
  assert(await page.getByRole('checkbox',{name:'Brandveiligheid',exact:true}).isChecked())
  assert(await page.getByRole('checkbox',{name:'Utrecht',exact:true}).isChecked())
  assert(await page.getByRole('checkbox',{name:'Gelderland',exact:true}).isChecked())
  await page.getByRole('checkbox',{name:'Heel Nederland',exact:true}).check()
  assert.equal(await page.getByRole('checkbox',{name:'Utrecht',exact:true}).isChecked(),false)
  assert.equal(await page.getByRole('checkbox',{name:'Gelderland',exact:true}).isChecked(),false)
  await page.getByRole('button', {name:'Wijzigingen opslaan'}).click()
  await page.getByRole('status').filter({hasText:'zijn opgeslagen'}).waitFor()
  await page.reload()
  assert(await page.getByRole('checkbox',{name:'Heel Nederland',exact:true}).isChecked())
  await page.getByRole('checkbox',{name:'Utrecht',exact:true}).check()
  assert.equal(await page.getByRole('checkbox',{name:'Heel Nederland',exact:true}).isChecked(),false)
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1))
  await page.getByRole('searchbox').focus(); await page.keyboard.type('machine'); await page.keyboard.press('Tab'); await page.keyboard.press('Space')
  for (const [extension,mimeType] of [['png','image/png'],['jpg','image/jpeg'],['webp','image/webp']]) {
    await page.getByLabel('Nieuw logo').setInputFiles({name:`synthetic.${extension}`,mimeType,buffer:Buffer.from('synthetic')})
    await page.getByRole('button',{name:'Logo uploaden'}).click()
    await page.getByText('Synthetisch logo ontvangen.').waitFor()
  }
  await page.getByLabel('Nieuw logo').setInputFiles({name:'oversized.png',mimeType:'image/png',buffer:Buffer.alloc(2*1024*1024+1)})
  await page.getByRole('button',{name:'Logo uploaden'}).click()
  await page.getByText('Ongeldig testbestand.').waitFor()
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1))
  await page.screenshot({path:path.join(artifacts,`${name}.png`),fullPage:true})
  await page.goto(`http://127.0.0.1:${port}/fixture?readonly`, {waitUntil:'domcontentloaded',timeout:120000})
  assert.equal(await page.getByRole('button',{name:'Wijzigingen opslaan'}).count(),0)
  await context.close(); console.log(name,'PASS: multiselect, bewaren/heropenen, regio, readonly, toetsenbord, geen horizontale overflow')
 }
} finally { await browser?.close(); await server.close() }
