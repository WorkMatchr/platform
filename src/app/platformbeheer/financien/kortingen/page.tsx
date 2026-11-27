import { AcademyDiscountSection } from '@/components/learning/academy-discount-section'
import { CreditDiscountCreateForm, CreditDiscountStatusForm } from '@/components/finance/credit-discount-admin-forms'
import { DiscountAudit } from '@/components/finance/discount-audit'
import Link from 'next/link'
import { AdminPageHeader, AdminPagination, AdminSection, EmptyState, FilterField, FilterForm } from '@/components/platform-admin/platform-admin-ui'
import { requirePlatformOperator } from '@/lib/platform-admin/platform-admin-authorization'
import { listPlatformDiscountCodes } from '@/lib/finance/platform-financial-query-service'
import { describeDiscount, describeDiscountPackage, discountCodeStatusLabels } from '@/lib/finance/discount-code-presentation'
import { financialPurchaseStatusLabels } from '@/lib/finance/platform-financial-presentation'
import { formatEuro } from '@/lib/finance/financial-contract'
import { paginationHref, parsePage, singleParam, type FinancialSearchParams } from '@/lib/finance/platform-financial-filters'

const pathname = '/platformbeheer/financien/kortingen'
const date = (value: Date) => new Intl.DateTimeFormat('nl-NL', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Amsterdam' }).format(value)

export default async function PlatformDiscountCodesPage({ searchParams }: { searchParams: Promise<FinancialSearchParams> }) {
  const administrator = await requirePlatformOperator(pathname)
  const params = await searchParams
  const code = singleParam(params, 'code') ?? singleParam(params, 'q')
  const product = singleParam(params, 'product')
  const showCredits = product !== 'academy'
  const showAcademy = product !== 'credits'
  const data = await listPlatformDiscountCodes(administrator.id, { page: parsePage(singleParam(params, 'page')), code })
  return <>
    <AdminPageHeader title="Kortingen en kortingscodes" description="Beheer Academy- en creditkortingen. Bestaande aankopen en commerciële vrijgave blijven ongewijzigd." />
    <p><Link className="underline" href="/platformbeheer/academy/prijzen">Academy-kortingen beheren</Link></p>
    <FilterForm><label>Product<select name="product" defaultValue={product ?? ""} className="block min-h-11 rounded-control border border-border p-2"><option value="">Academy en credits</option><option value="academy">Academy</option><option value="credits">Creditpakketten</option></select></label><FilterField name="code" label="Zoeken op kortingscode" defaultValue={code} /></FilterForm>
    {showCredits && <><h2 className="text-xl font-bold">Creditkortingen</h2><details className="rounded-card border border-border p-5"><summary className="min-h-11 cursor-pointer font-semibold">Nieuwe creditkorting</summary><CreditDiscountCreateForm /></details>
    <AdminSection title={`${data.total} creditkortingscodes`} description="Een actieve status betekent niet automatisch dat een code toepasbaar is: geldigheid, gebruikslimieten en aankoopvoorwaarden blijven gelden. Tijden zijn Nederlandse tijd.">
      {!data.items.length ? <EmptyState>Geen kortingscodes gevonden met deze filters.</EmptyState> : <div className="grid gap-4 xl:grid-cols-2">
        {data.items.map(item => <article key={item.id} className="min-w-0 rounded-card border border-border bg-surface p-4">
          <h3 className="break-all font-bold text-brand-dark">{item.code}</h3>
          <p className="mt-1 text-sm">{describeDiscount(item)} · {discountCodeStatusLabels[item.status] ?? 'Status niet beschikbaar'}</p>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-text-secondary">Geldig vanaf</dt><dd>{date(item.validFrom)}</dd></div>
            <div><dt className="text-text-secondary">Geldig tot</dt><dd>{item.validUntil ? date(item.validUntil) : 'Geen einddatum vastgelegd'}</dd></div>
            <div><dt className="text-text-secondary">Maximumgebruik</dt><dd>{item.maximumUses ?? 'Geen maximum vastgelegd'}</dd></div>
            <div><dt className="text-text-secondary">Minimum aankoopbedrag</dt><dd>{item.minimumAmountCents === null ? 'Geen minimum vastgelegd' : formatEuro(item.minimumAmountCents)}</dd></div>
            <div><dt className="text-text-secondary">Eenmalig per organisatie</dt><dd>{item.oncePerOrganization ? 'Ja' : 'Nee'}</dd></div>
            <div><dt className="text-text-secondary">Alleen nieuwe klanten</dt><dd>{item.newCustomersOnly ? 'Ja' : 'Nee'}</dd></div>
            <div><dt className="text-text-secondary">Pakketten</dt><dd>{item.applicablePackageSkus.length ? item.applicablePackageSkus.map(describeDiscountPackage).join(', ') : 'Geen pakketbeperking vastgelegd'}</dd></div>
            <div><dt className="text-text-secondary">Creditgebruik</dt><dd>{item.usage.applied} toegepast · {item.usage.reserved} gereserveerd · {item.usage.released} vrijgegeven</dd></div>
          </dl>
          {item._count.pilotAssignments ? <p className="mt-3 text-sm text-text-secondary">{item._count.pilotAssignments} persoonlijke Academy-toewijzingen · {item.usage.academyRedeemed} ingewisseld. Cursustoegang en commerciële vrijgave worden afzonderlijk in Academy bepaald.</p> : null}
          <details className="mt-4 text-sm"><summary className="cursor-pointer font-semibold">Aankoopregistraties ({item._count.purchases})</summary>
            {!item.purchases.length ? <p className="mt-2">Geen gekoppelde aankopen.</p> : <><p className="mt-2 text-text-secondary">De laatste vijf gekoppelde aankopen; bestaande registraties blijven behouden.</p><ul className="mt-2 space-y-2">{item.purchases.map(purchase => <li key={purchase.id}><Link className="text-brand-primary underline" href={`/platformbeheer/financien/betalingen/${purchase.id}`}>{date(purchase.createdAt)} · {formatEuro(purchase.amountInclVatCents)} · {financialPurchaseStatusLabels[purchase.status]}</Link></li>)}</ul></>}
          </details>
          <CreditDiscountStatusForm id={item.id} status={item.status} />
          <DiscountAudit actorId={administrator.id} id={item.id} />
        </article>)}
      </div>}
      <AdminPagination page={data.page} pageCount={data.pageCount} previousHref={data.page > 1 ? paginationHref(pathname, params, data.page - 1) : null} nextHref={data.page < data.pageCount ? paginationHref(pathname, params, data.page + 1) : null} />
    </AdminSection></>}
    {showAcademy && <AcademyDiscountSection searchParams={Promise.resolve({ q: code })} />}
  </>
}
