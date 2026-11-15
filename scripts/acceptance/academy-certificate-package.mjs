// Run after `npm run build`. Test only files shipped with the preview route.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

async function rasterize(temporary) {
  const { getDocument } = await import(pathToFileURL(path.join(temporary, 'node_modules/pdfjs-dist/legacy/build/pdf.mjs')).href)
  const isolatedRequire = createRequire(path.join(temporary, 'package.json'))
  const { createCanvas } = isolatedRequire('@napi-rs/canvas')
  const task = getDocument({
    data: new Uint8Array(await readFile(path.join(temporary, 'synthetic.pdf'))), useSystemFonts: false,
    standardFontDataUrl: path.join(temporary, 'node_modules/pdfjs-dist/standard_fonts').replaceAll('\\', '/') + '/',
  })
  try {
    const pdf = await task.promise
    assert.equal(pdf.numPages, 1)
    const page = await pdf.getPage(1), viewport = page.getViewport({ scale: 1 })
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height))
    await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise
    assert.equal(canvas.toBuffer('image/png').subarray(1, 4).toString(), 'PNG')
  } finally { await task.destroy() }
}

if (process.argv[2] === '--rasterize') {
  await rasterize(path.resolve(process.argv[3]))
} else {
  const root = path.resolve(process.argv[2] ?? '.')
  const require = createRequire(path.join(root, 'package.json'))
  const { PDFDocument } = require('pdf-lib')
  const trace = path.join(root, '.next/server/app/platformbeheer/academy/certificaten/sjablonen/preview/route.js.nft.json')
  const { files } = JSON.parse(await readFile(trace, 'utf8'))
  const temporary = await mkdtemp(path.join(os.tmpdir(), 'wm-certificate-package-'))
  try {
    for (const file of files) {
      const source = path.resolve(path.dirname(trace), file)
      const relative = path.relative(root, source)
      assert(!relative.startsWith('..') && !path.isAbsolute(relative), 'Trace outside the build root')
      const target = path.join(temporary, relative)
      if ((await stat(source)).isDirectory()) await mkdir(target, { recursive: true })
      else { await mkdir(path.dirname(target), { recursive: true }); await copyFile(source, target) }
    }
    const sample = await PDFDocument.create()
    sample.addPage().drawText('SYNTHETISCH VOORBEELD - GEEN GELDIG CERTIFICAAT')
    await writeFile(path.join(temporary, 'synthetic.pdf'), await sample.save())
    // Windows locks loaded native binaries. Let the child exit before cleanup.
    const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--rasterize', temporary], { stdio: 'inherit', timeout: 30000 })
    assert.equal(child.status, 0, 'The traced preview package must render a PNG')
    console.log(JSON.stringify({ status: 'PASS', tracedFiles: files.length, pages: 1, png: true }))
  } finally {
    // Only the uniquely created directory above; never an existing workspace.
    await rm(temporary, { recursive: true, force: true })
  }
}
