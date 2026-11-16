import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { standardCertificateDesign } from '@/lib/learning/certificate-design-contract'
import { CertificateDesignError } from '@/lib/learning/certificate-design-error'
import { PlatformAdminAccessError } from '@/lib/platform-admin/platform-admin-authorization'
import { POST } from './route'

const mocks = vi.hoisted(() => ({ reader: vi.fn(), pdf: vi.fn(), png: vi.fn() }))
vi.mock('@/lib/learning/academy-authoring-service', () => ({ requireAcademyReader: mocks.reader }))
vi.mock('@/lib/learning/certificate-design-pdf', () => ({ renderCertificateDesign: mocks.pdf }))
vi.mock('@/lib/learning/certificate-design-preview', () => ({ certificatePreviewPng: mocks.png }))
vi.mock('@/lib/authorization', () => ({ requireUser: vi.fn() }))
const request = (body: unknown = standardCertificateDesign, origin = 'http://127.0.0.1:3097') => new Request(origin + '/preview', { method: 'POST', headers: { origin }, body: typeof body === 'string' ? body : JSON.stringify(body) })
beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://127.0.0.1:3097')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  mocks.reader.mockResolvedValue({ userId: 'synthetic-owner' })
  mocks.pdf.mockResolvedValue(Buffer.from('%PDF-synthetic'))
  mocks.png.mockResolvedValue(Buffer.from('synthetic-PNG'))
})
afterEach(() => { vi.resetAllMocks(); vi.restoreAllMocks(); vi.unstubAllEnvs() })

describe('certificate preview HTTP failure boundaries', () => {
  const acceptanceOrigin = 'https://platform-academy-acceptatie-ee9f8d5.vercel.app'
  it('reproduces the acceptance-origin mismatch before any rights lookup or PDF generation', async () => {
    vi.stubEnv('BETTER_AUTH_URL', acceptanceOrigin)
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://www.workmatchr.nl')
    const response = await POST(request(standardCertificateDesign, acceptanceOrigin))
    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ code: 'ORIGIN_DENIED', error: 'Open de certificaatontwerper via de WorkMatchr-website en probeer opnieuw.' })
    expect(mocks.reader).not.toHaveBeenCalled(); expect(mocks.pdf).not.toHaveBeenCalled()
  })
  it('allows the exact configured acceptance origin while retaining access checks and denying other hosts', async () => {
    vi.stubEnv('BETTER_AUTH_URL', acceptanceOrigin)
    vi.stubEnv('NEXT_PUBLIC_APP_URL', acceptanceOrigin)
    const response = await POST(request(standardCertificateDesign, acceptanceOrigin))
    expect(response.status).toBe(200)
    expect(mocks.reader).toHaveBeenCalledOnce()
    expect(await response.json()).toMatchObject({ pdf: Buffer.from('%PDF-synthetic').toString('base64'), image: Buffer.from('synthetic-PNG').toString('base64') })
    for (const origin of ['https://www.workmatchr.nl', 'https://platform-ax1r6rvdi-workmatchrs-projects.vercel.app', 'https://example.invalid']) {
      expect((await POST(request(standardCertificateDesign, origin))).status).toBe(403)
    }
    expect(mocks.pdf).toHaveBeenCalledOnce()
  })
  it('rejects a foreign origin before authorization or rendering', async () => {
    expect((await POST(request(standardCertificateDesign, 'https://example.invalid'))).status).toBe(403)
    expect(mocks.reader).not.toHaveBeenCalled(); expect(mocks.pdf).not.toHaveBeenCalled()
  })
  it.each([new Error('ACCESS_DENIED'), new Error('LEARNING_DISABLED'), new PlatformAdminAccessError()])('rejects denied management access', async error => {
    mocks.reader.mockRejectedValue(error)
    const response = await POST(request())
    expect(response.status).toBe(403); expect((await response.json()).code).toBe('ACCESS_DENIED')
    expect(mocks.pdf).not.toHaveBeenCalled()
  })
  it('does not misrepresent a failed rights lookup as invalid layout or leak errors', async () => {
    mocks.reader.mockRejectedValue(Error('postgresql://private-password'))
    const response = await POST(request())
    expect(response.status).toBe(503); expect(await response.text()).not.toContain('private-password')
    expect(console.error).toHaveBeenCalledWith('ACADEMY_CERTIFICATE_PREVIEW', { code: 'ACCESS_CHECK_UNAVAILABLE' })
  })
  it.each([['{', 400], [{}, 422], ['x'.repeat(100001), 413]])('rejects missing, invalid or oversized design %#', async (body, status) => {
    expect((await POST(request(body))).status).toBe(status); expect(mocks.pdf).not.toHaveBeenCalled()
  })
  it('identifies an overlapping layout', async () => {
    const design = structuredClone(standardCertificateDesign); design.elements[1].y = 230
    const response = await POST(request(design)); expect(response.status).toBe(422)
    expect((await response.json()).error).toContain('overlappen')
  })
  it.each(['ASSET_UNAVAILABLE', 'TEXT_OVERFLOW', 'UNSUPPORTED_CHARACTER'] as const)('reports %s without a generic rights error', async code => {
    mocks.pdf.mockRejectedValue(new CertificateDesignError(code))
    const response = await POST(request()); expect(response.status).toBe(422)
    expect((await response.json()).code).toBe(code); expect(mocks.png).not.toHaveBeenCalled()
  })
  it('distinguishes an infrastructure PDF failure and hides internal details', async () => {
    mocks.pdf.mockRejectedValue(Error('/private/server/font.afm'))
    const response = await POST(request()); expect(response.status).toBe(503)
    const result = await response.json(); expect(result.code).toBe('PDF_GENERATION_FAILED'); expect(result.error).not.toContain('/private')
  })
  it('retains the usable PDF when only rasterization fails', async () => {
    mocks.png.mockRejectedValue(Error('missing pdf.worker.mjs'))
    const response = await POST(request()); expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ code: 'PREVIEW_RENDER_FAILED', pdf: Buffer.from('%PDF-synthetic').toString('base64'), image: null })
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })
  it('returns both artifacts using only synthetic preview values', async () => {
    const response = await POST(request()); const result = await response.json()
    expect(response.status).toBe(200); expect(result.pdf).toBeTruthy(); expect(result.image).toBeTruthy()
    expect(mocks.pdf.mock.calls[0][1]['certificaat.nummer']).toBe('DEMO-000001'); expect(mocks.pdf.mock.calls[0][2]).toBe(true)
  })
})
