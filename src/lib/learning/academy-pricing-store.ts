import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import { commerceAssert } from './academy-commerce-policy'
import { academyPromotionApplies, chooseAcademyPrice, type PricingContext, type AcademyPromotion, type AcademyPrices } from './academy-pricing-policy'
import { PILOT_GROSS_CENTS, pilotTax } from './academy-paid-price'

export async function lockAcademyPromotions(tx: Prisma.TransactionClient) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended('academy-commerce:pricing',0))::text`
}
// Existing consumer price and confirmed fiscal policy; this integration does not introduce price editing.
export function currentAcademyPrices(at: Date): AcademyPrices {
  const treatment = pilotTax(at)
  return { id: null, revision: 1, scopeKey: 'CURRENT', individualCents: PILOT_GROSS_CENTS, fiveCents: PILOT_GROSS_CENTS, followUpIndividualCents: PILOT_GROSS_CENTS, followUpFiveCents: PILOT_GROSS_CENTS, vatRateBps: treatment === 'NL_KOR' ? 0 : 2100, vatTreatment: treatment === 'NL_KOR' ? 'EXEMPT' : 'TAXABLE', taxStatus: 'APPROVED', taxReference: 'Feenstra Safety Consulting / ' + treatment }
}
export async function quoteAcademyPrice(tx: Prisma.TransactionClient, context: PricingContext) {
  commerceAssert(context.quantity === 1, 'ACADEMY_INDIVIDUAL_ONLY')
  await lockAcademyPromotions(tx)
  const prices = currentAcademyPrices(context.now)
  const rows = await tx.learningAcademyPromotion.findMany({where:{OR:[{kind:'ACCOUNT',userId:context.buyerUserId},...(context.organizationId?[{kind:'ORGANIZATION',organizationId:context.organizationId}]:[]),...(context.code?[{kind:'CODE',code:context.code.trim().toUpperCase()}]:[])]}})
  const available: AcademyPromotion[] = []
  for (const p of rows) {
    if (!academyPromotionApplies(p, context)) continue
    const total = await tx.learningAcademyPromotionUse.count({where:{promotionId:p.id,status:{in:['RESERVED','COMMITTED']}}})
    const personal = await tx.learningAcademyPromotionUse.count({where:{promotionId:p.id,buyerUserId:context.buyerUserId,status:{in:['RESERVED','COMMITTED']}}})
    if ((p.maximumUses === null || total < p.maximumUses) && (p.maximumPerAccount === null || personal < p.maximumPerAccount)) available.push(p)
  }
  commerceAssert(!context.code || available.some(p => p.kind === 'CODE'), 'ACADEMY_CODE_NOT_AVAILABLE')
  const result = chooseAcademyPrice(prices, 1, available, null)
  commerceAssert(result.chosen.id, 'ACADEMY_DISCOUNT_NOT_APPLICABLE')
  return { prices, ...result }
}
export async function releaseAcademyPromotionUse(tx: Prisma.TransactionClient, purchaseId: string) {
  await lockAcademyPromotions(tx)
  await tx.learningAcademyPromotionUse.updateMany({ where: { purchaseId, status: 'RESERVED' }, data: { status: 'RELEASED', releasedAt: new Date() } })
}
