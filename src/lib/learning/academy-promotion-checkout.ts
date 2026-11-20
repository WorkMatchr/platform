import 'server-only'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import type { FinancialPurchase, Prisma } from '@/generated/prisma/client'
import { getPrisma } from '@/lib/prisma'
import { runSerializableFinancialTransaction } from '@/lib/finance/financial-transaction'
import { billingAddressSchema } from '@/lib/finance/financial-contract'
import { createMollieGateway, centsToMollieValue, getMollieUrls, type MollieGateway, type MolliePaymentSnapshot } from '@/lib/finance/mollie-gateway'
import { issueInvoiceForPaidPurchase } from '@/lib/finance/invoice-service'
import { isLearningRuntimeEnabled } from './learning-runtime-policy'
import { addAcademyCalendarYear } from './academy-access-policy'
import { commerceAssert } from './academy-commerce-policy'
import { lockAcademyPromotions, quoteAcademyPrice, currentAcademyPrices } from './academy-pricing-store'
import { pilotAssessment } from './academy-paid-price'
import { chooseAcademyPrice, type AcademyPromotion } from './academy-pricing-policy'

const inputSchema = z.object({ versionId: z.uuid(), code: z.string().trim().toUpperCase().min(3).max(40).optional(), organizationId: z.uuid().nullable(), billing: billingAddressSchema, confirmed: z.literal(true), requestKey: z.uuid() }).strict()
const marker = 'ACADEMY_PROMOTION_V1'
export function isAcademyPromotionPurchase(purchase: Pick<FinancialPurchase, 'kind' | 'discountCodeSnapshot'>) {
  const s = purchase.discountCodeSnapshot
  return purchase.kind === 'ACADEMY_COURSE' && !!s && typeof s === 'object' && !Array.isArray(s) && s.integration === marker
}
export async function startAcademyPromotionPurchase(userId: string, raw: unknown, injected?: Pick<MollieGateway, 'createPayment'>) {
  commerceAssert(isLearningRuntimeEnabled() && process.env.ACADEMY_PROMOTION_CHECKOUT_ENABLED === 'true', 'ACADEMY_CHECKOUT_CLOSED')
  const input = inputSchema.parse(raw)
  commerceAssert(input.billing.countryCode === 'NL', 'ACADEMY_TAX_REVIEW_REQUIRED')
  const fingerprint = createHash('sha256').update(JSON.stringify({ userId, ...input })).digest('hex')
  const result = await runSerializableFinancialTransaction(async tx => {
    await lockAcademyPromotions(tx)
    await tx.user.findFirstOrThrow({ where: { id: userId, status: 'ACTIVE', emailVerified: true } })
    let customer = input.billing.organizationName
    if (input.organizationId) {
      const member = await tx.organizationMembership.findFirstOrThrow({ where: { userId, organizationId: input.organizationId, status: 'ACTIVE', role: { in: ['OWNER','ADMIN'] }, organization: { status: 'ACTIVE', systemKey: null } }, include: { organization: true } })
      customer = member.organization.name
    }
    const key = 'academy-promotion:' + userId + ':' + input.requestKey
    const prior = await tx.financialPurchase.findUnique({ where: { idempotencyKey: key } })
    if (prior) {
      const s = prior.discountCodeSnapshot as Prisma.JsonObject
      commerceAssert(s.fingerprint === fingerprint, 'ACADEMY_CHECKOUT_REPLAY_CONFLICT')
      return { purchase: prior, fresh: false }
    }
    const version = await tx.learningCourseVersion.findFirstOrThrow({ where: { id: input.versionId, status: 'PUBLISHED', course: { status: 'PUBLISHED' } }, include: { course: true } })
    commerceAssert(!await tx.learningEnrollment.findFirst({ where: { userId, courseVersion: { courseId: version.courseId } } }), 'ACADEMY_ALREADY_ENROLLED')
    commerceAssert(!await tx.learningAcademyPromotionUse.findFirst({ where: { buyerUserId: userId, courseVersion: { courseId: version.courseId }, status: { in: ['RESERVED','COMMITTED'] } } }), 'ACADEMY_CHECK_PAYMENT_STATUS')
    const quote = await quoteAcademyPrice(tx, { buyerUserId: userId, organizationId: input.organizationId, courseId: version.courseId, quantity: 1, code: input.code, now: new Date() })
    const purchase = await tx.financialPurchase.create({ data: {
      organizationId: input.organizationId, createdByUserId: userId, kind: 'ACADEMY_COURSE', credits: 0,
      idempotencyKey: key, packageSku: 'ACADEMY_PROMOTION', packageLabel: (version.course.title + ' · ' + version.version).slice(0,120),
      ...quote.financial, discountCodeDiscountCents: quote.financial.packageDiscountCents, packageDiscountCents: 0,
      discountCodeSnapshot: { integration: marker, fingerprint, versionId: version.id, scheme: quote.chosen, regularGrossCents: quote.originalGrossCents },
      billingOrganizationName: customer, billingAddressLine: input.billing.addressLine, billingPostalCode: input.billing.postalCode, billingCity: input.billing.city, billingCountryCode: 'NL',
    } })
    await tx.learningAcademyPromotionUse.create({ data: { promotionId: quote.chosen.id!, purchaseId: purchase.id, buyerUserId: userId, courseVersionId: version.id, pricingSnapshot: { formatVersion: 1, quantity: 1, scheme: quote.chosen, prices: quote.prices, financial: quote.financial } } })
    await tx.financialEvent.create({ data: { purchaseId: purchase.id, actorUserId: userId, eventType: 'ACADEMY_PROMOTION_CHECKOUT_INTENT', result: 'PENDING', idempotencyKey: key, metadata: { versionId: version.id, promotionId: quote.chosen.id } } })
    if (purchase.amountInclVatCents === 0) {
      const paidAt = new Date()
      const paid = await tx.financialPurchase.update({ where: { id: purchase.id }, data: { status: 'PAID', paidAt, terminalAt: paidAt } })
      await finalizeAcademyPromotionTax(tx, paid, paidAt, paidAt)
      await issueInvoiceForPaidPurchase(tx, purchase.id)
      await settleAcademyPromotionPurchase(tx, paid, { paidAt: paidAt.toISOString() } as MolliePaymentSnapshot)
      return { purchase: paid, fresh: false }
    }
    return { purchase, fresh: true }
  })
  if (!result.fresh) return { purchaseId: result.purchase.id, checkoutUrl: result.purchase.mollieCheckoutUrl, status: result.purchase.status }
  const urls = getMollieUrls(), gateway = injected ?? createMollieGateway()
  // The durable intent survives ambiguous provider responses. A repeat never issues another createPayment.
  const payment = await gateway.createPayment({ amountValue: centsToMollieValue(result.purchase.amountInclVatCents), currency: 'EUR', description: result.purchase.packageLabel, redirectUrl: new URL('/account', urls.redirectBaseUrl).href, webhookUrl: new URL('/api/payments/mollie/webhook', urls.webhookBaseUrl).href, metadata: { purchaseId: result.purchase.id, ...(input.organizationId ? { organizationId: input.organizationId } : {}) }, idempotencyKey: 'mollie-purchase-' + result.purchase.id, sequenceType: 'oneoff' })
  commerceAssert(payment.checkoutUrl && payment.amountValue === centsToMollieValue(result.purchase.amountInclVatCents) && payment.currency === 'EUR' && payment.metadata.purchaseId === result.purchase.id && (payment.metadata.organizationId ?? null) === input.organizationId, 'ACADEMY_CHECK_PAYMENT_STATUS')
  // A webhook may have already advanced the purchase; never overwrite a terminal state.
  await getPrisma().financialPurchase.updateMany({ where: { id: result.purchase.id, status: 'CREATED', molliePaymentId: null }, data: { status: 'PAYMENT_PENDING', molliePaymentId: payment.id, mollieCheckoutUrl: payment.checkoutUrl, paymentCreatedAt: new Date() } })
  return { purchaseId: result.purchase.id, checkoutUrl: payment.checkoutUrl, status: 'PAYMENT_PENDING' }
}
export async function finalizeAcademyPromotionTax(tx: Prisma.TransactionClient, purchase: FinancialPurchase, paidAt: Date, terminalAt: Date) {
  const use = await tx.learningAcademyPromotionUse.findUniqueOrThrow({ where: { purchaseId: purchase.id } })
  const snapshot = use.pricingSnapshot as Prisma.JsonObject
  const scheme = snapshot.scheme as Prisma.JsonObject
  const { at, basis } = pilotAssessment(purchase, paidAt, terminalAt)
  const promotion = { id: String(scheme.id), kind: String(scheme.kind), revision: Number(scheme.revision), label: String(scheme.label), percentage: Number(scheme.percentage) } as AcademyPromotion
  const { financial } = chooseAcademyPrice(currentAcademyPrices(at), 1, [promotion], null)
  commerceAssert(financial.amountInclVatCents === purchase.amountInclVatCents && financial.vatRateBps === purchase.vatRateBps && financial.vatAmountCents === purchase.vatAmountCents, 'ACADEMY_TAX_REVIEW_REQUIRED')
  await tx.financialEvent.create({ data: { purchaseId: purchase.id, eventType: 'ACADEMY_TAX_FINALIZED', result: 'SUCCEEDED', idempotencyKey: 'academy-tax:' + purchase.id, metadata: { ...financial, discountCodeDiscountCents: financial.packageDiscountCents, packageDiscountCents: 0, basis, assessedAt: at.toISOString() } } })
}
export async function settleAcademyPromotionPurchase(tx: Prisma.TransactionClient, purchase: FinancialPurchase, payment: MolliePaymentSnapshot) {
  await lockAcademyPromotions(tx)
  const use = await tx.learningAcademyPromotionUse.findUniqueOrThrow({ where: { purchaseId: purchase.id }, include: { courseVersion: { include: { course: true } }, buyer: true } })
  const reversal = [payment.amountRefunded, payment.amountChargedBack].some(a => a && (a.currency !== purchase.currency || !/^0\.00$/.test(a.value)))
  if (reversal || use.status === 'RELEASED') {
    await tx.financialPurchase.update({ where: { id: purchase.id }, data: { status: 'REFUND_REVIEW_REQUIRED' } })
    if (use.enrollmentId) await tx.learningEnrollment.updateMany({ where: { id: use.enrollmentId, accessRevokedAt: null }, data: { accessRevokedAt: new Date() } })
    await tx.financialEvent.upsert({ where: { idempotencyKey: 'academy-reversal:' + purchase.id }, create: { purchaseId: purchase.id, idempotencyKey: 'academy-reversal:' + purchase.id, eventType: 'ACADEMY_RETURN_REVIEW_REQUIRED', result: 'REVIEW_REQUIRED' }, update: {} })
    return 'REFUND_REVIEW_REQUIRED' as const
  }
  if (use.status === 'COMMITTED') return 'PAID' as const
  const paidAt = new Date(payment.paidAt ?? '')
  commerceAssert(Number.isFinite(paidAt.getTime()), 'ACADEMY_VERIFIED_PAYMENT_DATE_REQUIRED')
  await tx.learningAcademyPromotionUse.update({ where: { id: use.id }, data: { status: 'COMMITTED', committedAt: new Date() } })
  if (use.buyer.status !== 'ACTIVE' || !use.buyer.emailVerified || use.courseVersion.status !== 'PUBLISHED' || use.courseVersion.course.status !== 'PUBLISHED') {
    await tx.financialEvent.create({ data: { purchaseId: purchase.id, idempotencyKey: 'academy-access-review:' + purchase.id, eventType: 'ACADEMY_ENROLLMENT_REVIEW_REQUIRED', result: 'REVIEW_REQUIRED' } })
    return 'PAID' as const
  }
  await tx.$queryRaw`SELECT id FROM "User" WHERE id=${purchase.createdByUserId}::uuid FOR UPDATE`
  const enrollment = await tx.learningEnrollment.create({ data: { userId: purchase.createdByUserId, courseVersionId: use.courseVersionId, accessExpiresAt: addAcademyCalendarYear(paidAt) } })
  await tx.learningAcademyPromotionUse.update({ where: { id: use.id }, data: { enrollmentId: enrollment.id } })
  await tx.financialEvent.create({ data: { purchaseId: purchase.id, idempotencyKey: 'academy-enrolled:' + purchase.id, eventType: 'ACADEMY_PROMOTION_ENROLLED', result: 'SUCCEEDED', metadata: { enrollmentId: enrollment.id, versionId: use.courseVersionId } } })
  return 'PAID' as const
}
