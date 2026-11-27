import Link from 'next/link'
import { DiscountAudit } from '@/components/finance/discount-audit'
import { randomUUID } from 'node:crypto'
import { requirePlatformOperator } from '@/lib/platform-admin/platform-admin-authorization'
import { AdminPageHeader, EmptyState } from '@/components/platform-admin/platform-admin-ui'
import { readAcademyPricingAdmin } from '@/lib/learning/academy-pricing-service'
import { isAcademyAdminReadEnabled } from '@/lib/learning/learning-runtime-policy'
import { AcademyPromotionForm } from '@/components/learning/academy-pricing-admin-forms'
export async function AcademyDiscountSection({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const actor = await requirePlatformOperator('/platformbeheer/academy/prijzen')
  if (!isAcademyAdminReadEnabled() || process.env.ACADEMY_PROMOTIONS_ADMIN_ENABLED !== 'true') return <EmptyState>Kortingsbeheer is nog niet vrijgegeven.</EmptyState>
  const search = (await searchParams).q?.slice(0,80) ?? ''
  const data = await readAcademyPricingAdmin(actor.id, search)
  return <div className="min-w-0 space-y-6">
    <AdminPageHeader eyebrow="Academy" title="Prijzen & kortingen" description="Beheer Academy-kortingen voor individuele opleidingen. De reguliere cursusprijs blijft ongewijzigd. Een actieve korting opent geen verkoop of cursus." />
    <Link href="/platformbeheer/financien/kortingen" className="underline">Kortingsgebruik bij Financiën bekijken</Link>
    <section className="space-y-4"><h2 className="text-xl font-bold">Kortingen & actiecodes</h2>
      <details className="rounded-card border border-border bg-surface p-5"><summary className="min-h-11 cursor-pointer font-semibold">Nieuwe korting</summary><AcademyPromotionForm courses={data.courses} users={data.users} organizations={data.organizations} requestKey={randomUUID()} /></details>
      <form className="flex flex-wrap gap-3"><label>Actiecode of naam<input name="q" defaultValue={search} className="block min-h-11 rounded-control border border-border p-2" maxLength={80} /></label><button type="submit" className="min-h-11 self-end rounded-control border border-border px-4">Zoeken</button></form>
      {data.promotions.map(p => <article key={p.id + ':' + p.revision} className="min-w-0 space-y-3 rounded-card border border-border bg-surface p-5 [overflow-wrap:anywhere]">
        <h3 className="font-bold">{p.label} — {p.percentage}%</h3><p>{!p.active ? 'Niet actief' : p.validUntil && p.validUntil <= new Date() ? 'Verlopen' : p.validFrom && p.validFrom > new Date() ? 'Nog niet begonnen' : 'Actief'}{p.code ? ' · ' + p.code : ''}</p>
        <p>{p.uses.filter(u=>u.status==='COMMITTED').length} keer gebruikt · {p.uses.filter(u=>u.status==='RESERVED').length} lopende reserveringen</p>
        <details><summary className="min-h-11 cursor-pointer underline">Korting bekijken en aanpassen</summary><AcademyPromotionForm courses={data.courses} users={data.users} organizations={data.organizations} requestKey={p.creationKey} promotion={p} /></details>
        <DiscountAudit actorId={actor.id} id={p.id} academy />
      </article>)}
      {!data.promotions.length && <EmptyState>Er zijn geen kortingen gevonden.</EmptyState>}
    </section>
  </div>
}
