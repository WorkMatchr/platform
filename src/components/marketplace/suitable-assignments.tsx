import Link from 'next/link'
import { Card } from '@/components/ui/card'
import type { AssignmentPreview } from '@/lib/marketplace/assignment-purchase-preview'

export function SuitableAssignments({ assignments, canReceiveAssignments }: {
  assignments: { id: string; deadlineAt: Date; preview: AssignmentPreview }[]
  canReceiveAssignments: boolean
}) {
  return <Card>
    <section aria-labelledby="suitable-assignments-title">
      <h2 id="suitable-assignments-title" className="text-lg font-semibold">Passende opdrachten <span>({assignments.length})</span></h2>
      <p className="mt-2 text-text-secondary">Alleen opdrachten waarvoor uw organisatie een geldige uitnodiging heeft ontvangen. Bekijken van deze samenvatting kost geen credits.</p>
      <ul className="mt-4 grid gap-5 sm:grid-cols-2">
        {assignments.map(({ id, deadlineAt, preview }) => <li key={id} className="min-w-0 rounded-card border border-border p-4">
          <h3 className="font-semibold">{preview.kind}</h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div><dt className="font-semibold">Primaire deskundigheid</dt><dd>{preview.expertise ?? 'Bekijk de opdracht'}</dd></div>
            <div><dt className="font-semibold">Sector en werkgebied</dt><dd>{preview.sector ?? 'Sector niet vermeld'} · {preview.region ?? 'Regio niet vermeld'}</dd></div>
            <div><dt className="font-semibold">Reageren tot</dt><dd><time dateTime={deadlineAt.toISOString()}>{deadlineAt.toLocaleString('nl-NL', { timeZone: 'Europe/Amsterdam', dateStyle: 'long', timeStyle: 'short' })}</time></dd></div>
          </dl>
          <p className="mt-3">{preview.safeSummary}</p>
          <Link href={`/uitnodigingen/${id}`} className="mt-4 inline-block font-semibold underline">Bekijk opdracht en beslis</Link>
          <p className="mt-2 text-sm text-text-secondary">Volledige opdracht ontgrendelen: {preview.priceCredits} credits.</p>
        </li>)}
      </ul>
      {assignments.length === 0 && <p className="mt-4">{canReceiveAssignments
        ? 'Er zijn nu geen openstaande passende uitnodigingen. Een gepubliceerd verzoek verschijnt hier pas na matching en een uitnodiging aan uw organisatie.'
        : 'U kunt nog geen passende opdrachten ontvangen. Bekijk hierboven de toelatingsstatus en de benodigde vervolgstap.'}</p>}
    </section>
  </Card>
}
