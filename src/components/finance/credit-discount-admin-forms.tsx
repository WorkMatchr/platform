'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { creditPackageCatalog } from '@/lib/finance/financial-contract'
import { createCreditDiscountAction, changeCreditDiscountStatusAction, type CreditDiscountState } from '@/app/platformbeheer/financien/kortingen/actions'
const field = 'mt-1 block min-h-11 w-full min-w-0 rounded-control border border-border bg-surface px-3 py-2'
function Response({ state }: { state: CreditDiscountState }) {
  const ref = useRef<HTMLParagraphElement>(null)
  useEffect(() => { if (state.message) ref.current?.focus() }, [state])
  return state.message ? <p ref={ref} tabIndex={-1} role={state.ok ? 'status' : 'alert'}>{state.message}</p> : null
}
export function CreditDiscountCreateForm() {
  const [state, action, pending] = useActionState(createCreditDiscountAction, {})
  const [kind, setKind] = useState('percentage')
  return <form action={action} className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-2">
      <label>Creditkortingscode<input className={field} name="code" required minLength={2} maxLength={40} pattern="[A-Za-z0-9_-]+" /></label>
      <label>Kortingsvorm<select className={field} name="kind" value={kind} onChange={e => setKind(e.target.value)}><option value="percentage">Percentage</option><option value="fixed">Vast bedrag</option><option value="bonus">Bonuscredits</option></select></label>
      <label>{kind === 'percentage' ? 'Percentage (%)' : kind === 'fixed' ? 'Kortingsbedrag (€)' : 'Aantal bonuscredits'}<input key={kind} className={field} name="amount" required inputMode="decimal" /></label>
      <label>Minimum aankoopbedrag (€)<input className={field} name="minimumAmount" inputMode="decimal" /></label>
      <label>Geldig vanaf (Nederlandse tijd)<input className={field} name="validFrom" type="datetime-local" required /></label>
      <label>Geldig tot (Nederlandse tijd)<input className={field} name="validUntil" type="datetime-local" /></label>
      <label>Maximumgebruik<input className={field} name="maximumUses" type="number" min={1} step={1} /></label>
    </div>
    <fieldset><legend className="font-semibold">Creditpakketten</legend><p>Geen selectie betekent alle creditpakketten.</p><div className="grid gap-2 sm:grid-cols-2">{creditPackageCatalog.map(p => <label key={p.sku} className="flex min-h-11 items-center gap-3"><input type="checkbox" name="packageSku" value={p.sku} />{p.credits} credits</label>)}</div></fieldset>
    <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="oncePerOrganization" value="yes" />Eenmalig per organisatie</label>
    <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="newCustomersOnly" value="yes" />Alleen nieuwe klanten</label>
    <p>Niet combineerbaar met actief Pro-voordeel. Bestaande aankopen blijven gelijk. Na aanmaken zijn voorwaarden alleen-lezen; de status kan worden gewijzigd.</p>
    <Button type="submit" loading={pending}>Creditkorting aanmaken</Button><Response state={state} />
  </form>
}
export function CreditDiscountStatusForm({ id, status }: { id: string; status: string }) {
  const [state, action, pending] = useActionState(changeCreditDiscountStatusAction, {})
  return <form action={action} className="mt-4 space-y-3">
    <input type="hidden" name="discountCodeId" value={id} /><input type="hidden" name="status" value={status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE'} />
    <label>Reden voor statuswijziging<input className={field} name="reason" required minLength={3} maxLength={500} /></label>
    <Button type="submit" loading={pending}>{status === 'ACTIVE' ? 'Creditkorting deactiveren' : 'Creditkorting activeren'}</Button><Response state={state} />
  </form>
}
