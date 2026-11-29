"use client"
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { refreshOwnOrganizationAdmission } from '@/app/organisatie/onboarding-actions'
export const admissionMessages: Record<string, string> = {
 PROFILE_UNAVAILABLE: 'Het bedrijfsprofiel is niet beschikbaar.', ORGANIZATION_UNAVAILABLE: 'De organisatie is niet actief. Neem contact op met WorkMatchr.',
 VERIFIED_ORGANIZATION_MANAGER_REQUIRED: 'Een eigenaar of beheerder moet een actief, geverifieerd professionalaccount hebben.', ORGANIZATION_INCOMPLETE: 'Vul uw bedrijfsnaam en KvK-nummer in.',
 PROVIDER_BLOCKED: 'Er geldt een blokkade voor uw organisatie. Neem contact op met WorkMatchr.', EXISTING_BUSINESS_RESTRICTION: 'Er geldt een bestaand zakelijk besluit. Neem contact op met WorkMatchr over de herstelvoorwaarden.',
 SERVICES_REQUIRED: 'Kies uw diensten en specialismen.', SERVICE_CATALOG_INVALID: 'Controleer uw diensten en specialismen in de actuele catalogus.', SERVICE_EXPIRED: 'Een dienst is verlopen. Controleer de dienstgegevens.',
 EXISTING_SERVICE_RESTRICTION: 'Voor een dienst geldt een bestaand beperkend besluit. Neem contact op met WorkMatchr.', SERVICE_REQUIREMENT_PENDING: 'Voor een gekozen dienst geldt een afzonderlijke vereiste. Neem contact op met WorkMatchr over het benodigde bewijs.', SERVICE_INSURANCE_REQUIRED: 'Voor een gekozen dienst is nog een geldige verzekeringscontrole nodig.',
 SECTORS_REQUIRED: 'Kies uw sectoren.', WORK_AREAS_REQUIRED: 'Kies uw provincies of Heel Nederland.', TERMS_REQUIRED: 'Accepteer de toepasselijke voorwaarden.', MANAGER_REQUIRED: 'Een eigenaar of beheerder kan het bedrijfsprofiel bijwerken.',
}
export function OrganizationAdmissionStatus({ initial, canManage }: { initial: { eligible: boolean; reasons: string[] }; canManage: boolean }) {
 const [status, setStatus] = useState(initial)
 const [checking, setChecking] = useState(canManage)
 const [failed, setFailed] = useState(false)
 useEffect(() => {
  if (!canManage) return
  let active = true
  refreshOwnOrganizationAdmission().then(result => { if (active) { setStatus(result); setChecking(false) } }).catch(() => { if (active) { setFailed(true); setChecking(false) } })
  return () => { active = false }
 }, [canManage])
 return <section aria-labelledby="matching-status" className="rounded-card border border-border p-5" aria-live="polite">
  <h2 id="matching-status" className="font-semibold">Passende opdrachten</h2>
  {checking ? <p>Uw actuele matchbaarheid wordt gecontroleerd.</p> : failed ? <p>De actuele matchbaarheid kon niet worden bevestigd. Open uw organisatie opnieuw om de controle te herhalen.</p> : status.eligible ? <p>Uw organisatie komt in aanmerking voor passende opdrachten. U vindt uitnodigingen onder Werk. Een compleet profiel garandeert geen opdracht.</p> : status.reasons.length === 0 ? <p>Open Organisatie om uw actuele matchbaarheid te laten controleren.</p> : <ul>{status.reasons.map(reason => <li key={reason}>{admissionMessages[reason] ?? 'Controleer uw bedrijfsprofiel of neem contact op met WorkMatchr.'}</li>)}</ul>}
  {status.reasons.includes('TERMS_REQUIRED') && <Link href="/aanbiedersdossier/verklaringen" className="underline">Voorwaarden bekijken</Link>}
  <Link href="/dashboard" className="mt-3 block font-semibold underline">Naar Werk</Link>
 </section>
}
