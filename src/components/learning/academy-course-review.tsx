'use client'
import { internalReviewSchema, qualityChecks } from '@/lib/learning/academy-internal-review'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { fieldClassName } from '@/components/auth/auth-shell'
import {
  authoringLabels,
  authoringStates,
  canTransition,
  type AuthoringState,
} from '@/lib/learning/academy-authoring-contract'
import { changeCourseState } from '@/app/platformbeheer/academy/cursussen/actions'
export function AcademyCourseReview({
  id,
  revision,
  state,
  localClassroom = false,
}: {
  id: string
  revision: number
  state: AuthoringState
  legal?: boolean
  localClassroom?: boolean
}) {
  const [checks, setChecks] = useState<Record<string, boolean>>({})
  const evidence = { model: 'INTERNAL_QUALITY_V1', decision: 'AKKOORD', checks }
  const [reason, setReason] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false)
  const router = useRouter()
  return (
    <section className="space-y-3 rounded-card border border-border p-5">
      <h2 className="text-xl font-semibold">Publicatie: {authoringLabels[state]}</h2>
      <label className="block">
        Onderbouwing van uw besluit
        <textarea
          className={fieldClassName}
          minLength={10}
          maxLength={2000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      {state === 'REVIEW' && <fieldset><legend>Interne kwaliteitscontrole</legend>{Object.entries(qualityChecks).map(([key, label]) => <label key={key} className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={checks[key] === true} onChange={e => setChecks({ ...checks, [key]: e.target.checked })} />{label}</label>)}</fieldset>}
      <p>
        Goedkeuren legt uw eigen inhoudelijke beoordeling vast voor deze exacte revisie. Technische controles
        vervangen die beoordeling niet.
      </p>
      <div className="flex flex-wrap gap-3">
        {authoringStates
          .filter((s) => canTransition(state, s))
          .map((s) => (
            <Button
              key={s}
              disabled={busy || reason.trim().length < 10 || (s === 'APPROVED' && !internalReviewSchema.safeParse(evidence).success)}
              onClick={async () => {
                setBusy(true)
                try {
                  const result = await changeCourseState(id, revision, s, reason, undefined, evidence)
                  setMessage(result.ok ? 'Opgeslagen.' : result.message)
                  if (result.ok) router.refresh()
                } finally {
                  setBusy(false)
                }
              }}
            >
              {s === 'PUBLISHED' && localClassroom ? 'Vrijgeven in lokale proefomgeving' : authoringLabels[s]}
            </Button>
          ))}
      </div>
      <p role="status">{message}</p>
    </section>
  )
}
