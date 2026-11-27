import Link from 'next/link'
import { getPrisma } from '@/lib/prisma'
import { getPlatformOperatorContext } from '@/lib/platform-admin/platform-admin-authorization'
import { formatEuro } from '@/lib/finance/financial-contract'
const actionLabels: Record<string, string> = { DISCOUNT_CODE_CREATED: 'Creditkorting aangemaakt', DISCOUNT_CODE_STATUS_CHANGED: 'Status creditkorting gewijzigd', ACADEMY_PROMOTION_CREATED: 'Academy-korting aangemaakt', ACADEMY_PROMOTION_CHANGED: 'Academy-korting gewijzigd' }
const useLabels: Record<string, string> = { RESERVED: 'Gereserveerd', COMMITTED: 'Gebruikt', RELEASED: 'Vrijgegeven' }

export async function DiscountAudit({ actorId, id, academy = false }: { actorId: string; id: string; academy?: boolean }) {
  await getPlatformOperatorContext(actorId)
  const db = getPrisma()
  const events = academy
    ? await db.adminActionLog.findMany({ where: { entityType: 'LearningAcademyPromotion', entityId: id }, select: { id: true, createdAt: true, action: true }, orderBy: { createdAt: 'desc' }, take: 20 })
    : (await db.financialEvent.findMany({ where: { eventType: { in: ['DISCOUNT_CODE_CREATED', 'DISCOUNT_CODE_STATUS_CHANGED'] }, metadata: { path: ['discountCodeId'], equals: id } }, select: { id: true, createdAt: true, eventType: true, reason: true }, orderBy: { createdAt: 'desc' }, take: 20 })).map(e => ({ ...e, action: e.eventType }))
  const uses = academy ? await db.learningAcademyPromotionUse.findMany({ where: { promotionId: id }, select: { id: true, status: true, purchase: { select: { id: true, amountInclVatCents: true, discountCodeDiscountCents: true } } }, orderBy: { createdAt: 'desc' }, take: 20 }) : []
  return <details className="mt-4 text-sm"><summary className="min-h-11 cursor-pointer font-semibold">Gebruik en auditinformatie</summary>
    {academy && <><p>Laatste twintig aankopen; korting is het vastgelegde bedrag exclusief btw.</p><ul>{uses.map(u => <li key={u.id}><Link className="underline" href={'/platformbeheer/financien/betalingen/' + u.purchase.id}>{useLabels[u.status] ?? 'Status niet beschikbaar'} · totaal {formatEuro(u.purchase.amountInclVatCents)} · korting {formatEuro(u.purchase.discountCodeDiscountCents)}</Link></li>)}</ul>{!uses.length && <p>Geen aankopen vastgelegd.</p>}</>}
    <p>Laatste twintig beheerhandelingen. Volledige auditregistratie blijft behouden.</p>
    <ul>{events.map(e => <li key={e.id}>{new Intl.DateTimeFormat('nl-NL', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Amsterdam' }).format(e.createdAt)} · {actionLabels[e.action] ?? 'Beheerhandeling'}{'reason' in e && typeof e.reason === 'string' ? ' · ' + e.reason : ''}</li>)}</ul>
    {!events.length && <p>Geen beheerhandelingen gevonden.</p>}
  </details>
}
