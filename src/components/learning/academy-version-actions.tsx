'use client'
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { fieldClassName } from '@/components/auth/auth-shell'
import { removeCourseDraft, reviewCourseInternally } from '@/app/platformbeheer/academy/cursussen/lifecycle-actions'
import { internalReviewSchema, qualityChecks } from '@/lib/learning/academy-internal-review'

export function AcademyVersionActions({ id, revision, state, title }: { id: string; revision: number; state: string; title: string }) {
  const router = useRouter()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [reason, setReason] = useState('')
  const [checks, setChecks] = useState<Record<string, boolean>>({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const operation = useRef(false)
  const status = useRef<HTMLParagraphElement>(null)
  const evidence = { model: 'INTERNAL_QUALITY_V1', decision: 'AKKOORD', checks }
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
        <p>Controleer deze exacte opgeslagen versie. Uw besluit wordt vastgelegd met uw beheerdersidentiteit, tijdstip en inhoudscontrole. Bevestig een punt alleen als de controle is afgerond; herstel openstaande inhoudelijke fouten eerst in het concept.</p>
        <fieldset className="space-y-2"><legend className="font-semibold">Interne kwaliteitscontrole</legend>
          {Object.entries(qualityChecks).map(([key, label]) => <label key={key} className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={checks[key] === true} onChange={e => setChecks({ ...checks, [key]: e.target.checked })} />{label}</label>)}
        </fieldset>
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
