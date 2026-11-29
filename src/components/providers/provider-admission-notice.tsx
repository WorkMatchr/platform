import Link from 'next/link'
import type { getProviderDossierDashboard } from '@/lib/providers/provider-dossier-query-service'

type Dossier = Awaited<ReturnType<typeof getProviderDossierDashboard>>

/** Presentation only: the matching service remains the authority for admission. */
export function providerAdmissionMessage(dossier: Pick<Dossier, 'completeness' | 'latestSubmission' | 'statuses'>, allowed: boolean) {
  if (allowed) return 'Uw organisatie is toegelaten tot matching. Passende opdrachten verschijnen hier zodra u hiervoor een uitnodiging ontvangt. U beslist per opdracht of u beschikbaar bent.'
  if (['Geblokkeerd'].includes(dossier.statuses.selectability) || ['Geschorst', 'Niet gekwalificeerd', 'Verlopen'].includes(dossier.statuses.platformQualification))
    return `Deelname is niet beschikbaar: ${dossier.statuses.platformQualification.toLocaleLowerCase('nl')} · ${dossier.statuses.selectability.toLocaleLowerCase('nl')}. Bekijk het beoordelingsbesluit en neem contact op met WorkMatchr over de voorwaarden voor herstel.`
  const status = dossier.latestSubmission?.status
  if (status === 'SUBMITTED' || status === 'UNDER_REVIEW') return 'Uw bedrijfsprofiel is ingediend. WorkMatchr moet de zakelijke toelating nog beoordelen. Bekijk de beoordelingsstatus; u hoeft niet opnieuw in te dienen.'
  if (status === 'ADDITIONAL_INFORMATION_REQUIRED') return 'WorkMatchr heeft aanvullende informatie gevraagd. Bekijk de herstelpunten, vul deze aan en dien het profiel opnieuw in.'
  if (!dossier.completeness.isSubmittable) return 'Uw bedrijfsprofiel is nog niet compleet. Vul de gemarkeerde bedrijfsgegevens, diensten, sectorervaring of werkgebieden aan en dien het daarna in voor beoordeling.'
  if (!dossier.latestSubmission) return 'Uw bedrijfsprofiel is compleet, maar nog niet ingediend voor zakelijke toelating. Een score van 100% is geen goedkeuring voor matching. Controleer en dien uw profiel in voor beoordeling.'
  return 'Uw organisatie is nog niet toegelaten tot matching. De actuele zakelijke kwalificatie of selecteerbaarheid is nog niet bevestigd. Bekijk het beoordelingsbesluit en vraag WorkMatchr om de noodzakelijke vervolgstap.'
}

export function ProviderAdmissionNotice({ dossier, canReceiveAssignments }: { dossier: Dossier; canReceiveAssignments: boolean }) {
  return <section aria-labelledby="provider-admission-title" className="mt-5 rounded-card border border-border p-5">
    <h2 id="provider-admission-title" className="font-semibold">Toelating tot passende opdrachten</h2>
    <p className="mt-2">{providerAdmissionMessage(dossier, canReceiveAssignments)}</p>
    <p className="mt-2 text-sm text-text-secondary">Beoordeling: {dossier.statuses.reviewStatus}. Zakelijke toelating: {dossier.statuses.platformQualification}.</p>
    {!canReceiveAssignments && <>
      {dossier.viewerRole === 'MEMBER' && <p className="mt-2">Vraag de eigenaar of beheerder van uw organisatie om de benodigde gegevens aan te vullen of in te dienen.</p>}
      <Link className="mt-3 inline-block font-semibold underline" href="/aanbiedersdossier/controleren">Toelating en beoordeling bekijken</Link>
    </>}
  </section>
}
