'use client'
import { useActionState, useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { foundationAction } from './actions'

export function FoundationForm({ mode, id, checksum, requestId }: {
  mode: 'prepare' | 'review' | 'publish'; id?: string; checksum?: string; requestId?: string
}) {
  const [state, action, pending] = useActionState(foundationAction, { error: '' })
  const [reason, setReason] = useState('')
  const [reference, setReference] = useState('')
  const [acknowledged, setAcknowledged] = useState(false)
  const error = useRef<HTMLParagraphElement>(null)
  const errorId = useId()
  useEffect(() => { if (state.error) error.current?.focus() }, [state])
  return <form action={action} className="grid gap-3" aria-describedby={state.error ? errorId : undefined}>
    <input type="hidden" name="id" value={id ?? ''}/>
    <input type="hidden" name="checksum" value={checksum ?? ''}/>
    <input type="hidden" name="requestId" value={requestId ?? ''}/>
    {state.error && <p id={errorId} ref={error} tabIndex={-1} role="alert">{state.error}</p>}
    {mode === 'prepare' && <>
      <label>Besluitreferentie<input name="decisionReference" required value={reference} onChange={e => setReference(e.target.value)} placeholder="V3.0-LAUNCH-01"/></label>
      <input type="hidden" name="decisionDate" value="2026-12-04"/>
      <label><input name="acknowledged" type="checkbox" value="yes" checked={acknowledged} onChange={e => setAcknowledged(e.target.checked)} required/> Ik heb het Product Owner-besluit van 4 december 2026 gecontroleerd en leg deze exacte grondslag ter onafhankelijke beoordeling voor.</label>
    </>}
    <label>Motivering<textarea name="reason" minLength={10} maxLength={500} required value={reason} onChange={e => setReason(e.target.value)}/></label>
    <p className="text-sm">Noem geen namen, medische gegevens of andere gevoelige persoonsgegevens.</p>
    <div className="flex flex-wrap gap-3">
      {mode === 'review' ? <><Button type="submit" name="action" value="approve" disabled={pending}>Goedkeuren</Button><Button type="submit" name="action" value="reject" variant="secondary" disabled={pending}>Afwijzen</Button></> :
        <Button type="submit" name="action" value={mode} disabled={pending}>{mode === 'prepare' ? 'Concept vastleggen' : 'Goedgekeurde grondslag publiceren'}</Button>}
    </div>
  </form>
}
