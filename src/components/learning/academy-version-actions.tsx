'use client'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { fieldClassName } from '@/components/auth/auth-shell'
import { removeCourseDraft, reviewCourseInternally } from '@/app/platformbeheer/academy/cursussen/lifecycle-actions'
import { internalReviewSchema } from '@/lib/learning/academy-internal-review'

const disciplines = { content: 'Vakinhoudelijk', legal: 'Juridisch', assessment: 'Toetskundig' } as const
export function AcademyVersionActions({ id, revision, state, title }: { id: string; revision: number; state: string; title: string }) {
  const router = useRouter()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [reason, setReason] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [reviews, setReviews] = useState(Object.fromEntries(Object.keys(disciplines).map(key => [key, { reviewer: '', date: '', reference: '', decision: '' }])))
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const operation = useRef(false)
  const status = useRef<HTMLParagraphElement>(null)
  const evidence = { ...reviews, confirmed }
  async function act(target: 'DRAFT' | 'REVIEW' | 'APPROVED' | 'REMOVE') {
    if (operation.current) return
    operation.current = true; setBusy(true)
    try {
      const result = target === 'REMOVE' ? await removeCourseDraft(id, revision, confirmDelete) : await reviewCourseInternally(id, revision, target, reason, evidence)
      setMessage(result.ok ? target === 'REMOVE' ? 'Het concept is verwijderd uit het cursusoverzicht. De auditgeschiedenis blijft bewaard.' : 'Het besluit is opgeslagen. Commerciële publicatie blijft gesloten.' : result.message)
      if (result.ok) { if (target === 'REMOVE') router.push('/platformbeheer/academy/cursussen'); router.refresh() }
    } catch { setMessage('De handeling is niet bevestigd. Heropen de versie om de actuele status te controleren.') }
    finally { operation.current = false; setBusy(false); requestAnimationFrame(() => status.current?.focus()) }
  }
  return <section className="space-y-4 rounded-card border border-border p-4" aria-label="Versiebeheer">
    <h2 className="text-xl font-semibold">Versiebeheer</h2>
    <p>Deze acties gelden voor de laatst opgeslagen inhoud. Interne vaststelling opent geen publicatie, inschrijving, betaling of certificaatuitgifte.</p>
    {state === 'APPROVED' ? <p>Deze versie is intern vastgesteld en blijft ongewijzigd. Maak een nieuwe conceptversie om verder te werken. Het cursusoverzicht vermeldt de huidige intern vastgestelde versie.</p> : <>
      <label className="block">Onderbouwing van uw besluit<textarea className={fieldClassName} value={reason} maxLength={2000} onChange={e => setReason(e.target.value)} /></label>
      {state === 'DRAFT' && <Button disabled={busy || reason.trim().length < 10} onClick={() => act('REVIEW')}>Ter beoordeling aanbieden</Button>}
      {state === 'REVIEW' && <>
        <p>Vul uitsluitend werkelijk ontvangen goedkeuringen van bevoegde beoordelaars in, voor deze exacte opgeslagen inhoud en alle openstaande aandachtspunten. U registreert de ontvangen besluiten; technische validatie is geen deskundigenaftekening.</p>
        {Object.entries(disciplines).map(([key, label]) => <fieldset key={key} className="space-y-2 border border-border p-3">
          <legend>{label} oordeel</legend>
          <label className="block">{label}: naam bevoegde beoordelaar<input className={fieldClassName} maxLength={200} value={reviews[key].reviewer} onChange={e => setReviews({ ...reviews, [key]: { ...reviews[key], reviewer: e.target.value } })} /></label>
          <label className="block">{label}: datum<input type="date" className={fieldClassName} value={reviews[key].date} onChange={e => setReviews({ ...reviews, [key]: { ...reviews[key], date: e.target.value } })} /></label>
          <label className="block">{label}: dossierverwijzing<input className={fieldClassName} maxLength={500} value={reviews[key].reference} onChange={e => setReviews({ ...reviews, [key]: { ...reviews[key], reference: e.target.value } })} /></label>
          <label className="block">{label}: besluit<select className={fieldClassName} value={reviews[key].decision} onChange={e => setReviews({ ...reviews, [key]: { ...reviews[key], decision: e.target.value } })}><option value="">Nog open</option><option>AKKOORD</option><option>HERZIEN</option><option>UITSTELLEN</option></select></label>
        </fieldset>)}
        <label className="flex gap-3"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />Ik bevestig dat de genoemde bevoegde personen deze opgeslagen inhoud hebben goedgekeurd en dat geen beoordeling open of afgekeurd is.</label>
        <div className="flex flex-wrap gap-3"><Button disabled={busy || reason.trim().length < 10 || !internalReviewSchema.safeParse(evidence).success} onClick={() => act('APPROVED')}>Vrijgeven als nieuwe versie</Button><Button variant="outline" disabled={busy || reason.trim().length < 10} onClick={() => act('DRAFT')}>Terug naar concept</Button></div>
      </>}
      <div className="space-y-3 border-t border-border pt-4">
        {!confirmDelete ? <Button variant="outline" disabled={busy} onClick={() => setConfirmDelete(true)}>Concept verwijderen</Button> : <>
          <p>Wilt u het concept “{title}” verwijderen uit het cursusoverzicht? Dit kan alleen zonder cursistkoppelingen of opvolgende versies. De bronversie, inhoud en auditgeschiedenis blijven bewaard; het concept kan daarna niet verder worden bewerkt.</p>
          <div className="flex flex-wrap gap-3"><Button variant="outline" disabled={busy} onClick={() => setConfirmDelete(false)}>Annuleren</Button><Button disabled={busy} onClick={() => act('REMOVE')}>Ja, concept verwijderen</Button></div>
        </>}
      </div>
    </>}
    <p role="status" tabIndex={-1} ref={status}>{message}</p>
  </section>
}
