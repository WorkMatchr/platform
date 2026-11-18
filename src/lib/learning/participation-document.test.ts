import { expect, it, vi } from 'vitest'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { buildLearningCertificatePdf, learningCertificateFilename } from './learning-certificate-pdf'
import { standardCertificateDesign, demoCertificateValues } from './certificate-design-contract'
import { renderCertificateDesign, certificateDesignChecksum } from './certificate-design-pdf'
import { certificatePreviewPng } from './certificate-design-preview'
import { PARTICIPATION_TEMPLATE } from './participation-document'
import { createLearningCertificateEmail } from './learning-certificate-email-worker'
vi.mock('server-only', () => ({}))
it('renders new participation PDF/PNG with factual data and explicit separate knowledge check; legacy output stays legacy', async () => {
  const data = { templateVersion: PARTICIPATION_TEMPLATE, firstName: 'Synthetische', lastName: 'Deelnemer', courseTitle: 'Veilig en gezond werken', courseVersion: '1.1-test', certificateNumber: 'WM-ACA-2026-000000000000000000000001', issuedAt: new Date('2026-11-18T12:00:00Z'), designSnapshot: { courseCode: 'WL-003', definition: standardCertificateDesign, checksum: certificateDesignChecksum(standardCertificateDesign) } }
  const bytes = await buildLearningCertificatePdf(data)
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: true }); const pdf = await task.promise
  try {
    const text = (await (await pdf.getPage(1)).getTextContent()).items.flatMap(i => 'str' in i ? [i.str] : []).join(' ')
    expect(pdf.numPages).toBe(1); expect(text).toContain('BEWIJS VAN DEELNAME'); expect(text).toContain('Synthetische Deelnemer'); expect(text).toContain('afzonderlijke kenniscontrole'); expect(text).toContain('geen wettelijk erkend diploma')
  } finally { await task.destroy() }
  expect(learningCertificateFilename('Test','Deelnemer','Opleiding',PARTICIPATION_TEMPLATE)).toMatch(/^Bewijs-van-deelname-/)
  expect(learningCertificateFilename('Test','Deelnemer','Opleiding','ACADEMY-CERT-2.0')).toMatch(/^Certificaat-/)
  const preview = await renderCertificateDesign(standardCertificateDesign, demoCertificateValues, true, undefined, undefined, true)
  const png = await certificatePreviewPng(preview)
  expect(png.subarray(1,4).toString()).toBe('PNG')
  await mkdir('.local-storage/final-ux', { recursive: true }); await writeFile('.local-storage/final-ux/participation-synthetic.pdf', preview); await writeFile('.local-storage/final-ux/participation-synthetic.png', png)
  expect((await readFile('.local-storage/final-ux/participation-synthetic.pdf')).subarray(0,4).toString()).toBe('%PDF')
}, 30000)
it('uses the factual course name and participation presentation in new mail without changing historical mail', () => {
  const data = { to:'synthetic@example.invalid',firstName:'Test',courseTitle:'Veilig en gezond werken',certificateNumber:'SYNTHETIC',downloadUrl:'https://example.invalid/e-learnings/mijn',filename:'test.pdf',pdfBytes:new Uint8Array(),idempotencyKey:'synthetic' }
  const mail = createLearningCertificateEmail({ ...data, participation: true })
  expect(mail.subject).toBe('Je bewijs van deelname — Veilig en gezond werken'); expect(mail.text).toContain('afzonderlijke kenniscontrole')
  expect(createLearningCertificateEmail(data).subject).toBe('Je certificaat — RI&E in de praktijk')
})
