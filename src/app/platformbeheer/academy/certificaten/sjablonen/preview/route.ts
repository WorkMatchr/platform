import { certificatePreviewPng } from '@/lib/learning/certificate-design-preview'
import { requireAcademyReader } from '@/lib/learning/academy-authoring-service'
import { demoCertificateValues, designSchema } from '@/lib/learning/certificate-design-contract'
import { renderCertificateDesign } from '@/lib/learning/certificate-design-pdf'
import { CertificateDesignError } from '@/lib/learning/certificate-design-error'
import { PlatformAdminAccessError } from '@/lib/platform-admin/platform-admin-authorization'

export const runtime = 'nodejs'
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
const failure = (code: string, error: string, status: number) => Response.json({ code, error }, { status, headers })
// Never log submitted text, participant data, media paths or exception messages.
const unavailable = (code: string, error: string) => {
  console.error('ACADEMY_CERTIFICATE_PREVIEW', { code })
  return failure(code, error, 503)
}
export async function POST(request: Request) {
  let trusted: string
  try { trusted = new URL(process.env.NEXT_PUBLIC_APP_URL ?? '').origin }
  catch { return unavailable('PREVIEW_CONFIGURATION', 'Het certificaatvoorbeeld is tijdelijk niet beschikbaar. Neem contact op met de beheerder.') }
  if (request.headers.get('origin') !== trusted) return failure('ORIGIN_DENIED', 'Open de certificaatontwerper via de WorkMatchr-website en probeer opnieuw.', 403)
  try { await requireAcademyReader() }
  catch (error) {
    if (error instanceof PlatformAdminAccessError || (error instanceof Error && ['ACCESS_DENIED', 'LEARNING_DISABLED'].includes(error.message))) {
      return failure('ACCESS_DENIED', 'U heeft geen toegang tot dit certificaatvoorbeeld. Controleer of u met uw bevoegde beheerdersaccount bent ingelogd.', 403)
    }
    return unavailable('ACCESS_CHECK_UNAVAILABLE', 'Uw beheerrechten konden niet worden gecontroleerd. Probeer het later opnieuw.')
  }
  let raw: unknown
  try {
    const reader = request.body?.getReader()
    if (!reader) return failure('EMPTY_DESIGN', 'Het ontwerp ontbreekt. Open het sjabloon opnieuw.', 400)
    const parts: Uint8Array[] = []
    let size = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > 100_000) { await reader.cancel(); return failure('DESIGN_TOO_LARGE', 'Het ontwerp is te groot. Gebruik minder tekst of blokken.', 413) }
      parts.push(value)
    }
    raw = JSON.parse(Buffer.concat(parts).toString('utf8'))
  } catch { return failure('INVALID_DOCUMENT', 'Het ontwerp kon niet worden gelezen. Open het sjabloon opnieuw.', 400) }
  const parsed = designSchema.safeParse(raw)
  if (!parsed.success) {
    const known = parsed.error.issues.find(issue => issue.code === 'custom')
    return failure('INVALID_DESIGN', known?.message ?? 'Het ontwerp bevat ontbrekende of ongeldige velden. Controleer de ontwerpinstellingen.', 422)
  }
  let bytes: Uint8Array
  try { bytes = await renderCertificateDesign(parsed.data, demoCertificateValues, true, undefined, undefined, parsed.data.elements.some(e => e.kind === 'text' && e.text.trim().toLocaleUpperCase('nl') === 'BEWIJS VAN DEELNAME')) }
  catch (error) {
    if (error instanceof CertificateDesignError) return failure(error.code, error.message, 422)
    return unavailable('PDF_GENERATION_FAILED', 'Het PDF-voorbeeld kon niet worden gemaakt. Uw ontwerp blijft behouden. Probeer het later opnieuw of neem contact op met de beheerder.')
  }
  const pdf = Buffer.from(bytes).toString('base64')
  try { return Response.json({ pdf, image: (await certificatePreviewPng(bytes)).toString('base64') }, { headers }) }
  catch {
    console.error('ACADEMY_CERTIFICATE_PREVIEW', { code: 'PREVIEW_RENDER_FAILED' })
    return Response.json({ pdf, image: null, code: 'PREVIEW_RENDER_FAILED', warning: 'Het PDF-voorbeeld is gereed, maar het livevoorbeeld kan niet worden weergegeven. Download het PDF-voorbeeld om uw ontwerp te controleren.' }, { headers })
  }
}
