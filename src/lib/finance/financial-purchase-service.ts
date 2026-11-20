import 'server-only'
import { isAcademyPromotionPurchase, finalizeAcademyPromotionTax, settleAcademyPromotionPurchase } from '@/lib/learning/academy-promotion-checkout'
import { releaseAcademyPromotionUse } from '@/lib/learning/academy-pricing-store'

import { PILOT_GROSS_CENTS, pilotQuote, pilotAssessment } from '@/lib/learning/academy-paid-price'
import { settlePaidPilot } from '@/lib/learning/academy-paid-checkout'
import { createHash } from 'node:crypto'
import { Prisma } from '@/generated/prisma/client'
import { getPrisma } from '@/lib/prisma'
import {
  recordVerifiedDiscountBonusInTransaction,
  recordVerifiedPurchaseCreditsInTransaction,
} from '@/lib/credits/credit-wallet-service'
import { requireProviderMarketplaceAccess } from '@/lib/marketplace/marketplace-authorization'
import { MarketplaceServiceError } from '@/lib/marketplace/marketplace-errors'
import {
  createCreditPurchaseSchema,
  previewCreditPurchaseSchema,
  type CreditPackageSku,
  type DiscountSnapshot,
} from './financial-contract'
import {
  centsToMollieValue,
  createMollieGateway,
  getMollieUrls,
  mollieValueToCents,
  type MollieGateway,
  type MolliePaymentSnapshot,
} from './mollie-gateway'
import { issueInvoiceForPaidPurchase } from './invoice-service'
import { deliverFinancialInvoiceEmail, recordFinancialInvoiceEmailFailure } from './financial-invoice-delivery-service'
import { activateProAfterFirstPayment, processRecurringProPayment } from './subscription-service'
import { runSerializableFinancialTransaction } from './financial-transaction'
import { findEffectiveProSubscription } from './pro-entitlement-service'
import {
  calculateAuthoritativeMollieCreditPrice,
  MOLLIE_SANDBOX_ACCEPTANCE_PRICING,
  usesMollieTestAcceptancePrice,
} from './mollie-test-pricing'
import { classifyCreditPaymentFailure, logCreditPaymentFailure } from './credit-payment-diagnostics'

type Transaction = Prisma.TransactionClient

async function lockKey(transaction: Transaction, key: string) {
  await transaction.$queryRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${`finance:${key}`}, 0))::text AS "lock"`)
}

async function resolveDiscount(
  transaction: Transaction,
  input: { code?: string; organizationId: string; packageSku: string; packagePriceCents: number; hasActivePro: boolean },
): Promise<{ id: string; snapshot: DiscountSnapshot } | null> {
  if (!input.code) return null
  if (input.hasActivePro) throw new MarketplaceServiceError('VALIDATION_ERROR')
  const code = input.code.trim().toUpperCase()
  await lockKey(transaction, `discount:${code}`)
  const now = new Date()
  const discount = await transaction.discountCode.findUnique({ where: { code } })
  if (!discount || discount.status !== 'ACTIVE' || discount.validFrom > now || (discount.validUntil && discount.validUntil <= now)) {
    throw new MarketplaceServiceError('VALIDATION_ERROR')
  }
  if (discount.applicablePackageSkus.length > 0 && !discount.applicablePackageSkus.includes(input.packageSku)) {
    throw new MarketplaceServiceError('VALIDATION_ERROR')
  }
  if (discount.minimumAmountCents !== null && input.packagePriceCents < discount.minimumAmountCents) {
    throw new MarketplaceServiceError('VALIDATION_ERROR')
  }
  const activeUses = await transaction.discountRedemption.count({ where: { discountCodeId: discount.id, status: { in: ['RESERVED', 'APPLIED'] } } })
  if (discount.maximumUses !== null && activeUses >= discount.maximumUses) throw new MarketplaceServiceError('CONFLICT')
  if (discount.oncePerOrganization) {
    const used = await transaction.discountRedemption.findFirst({
      where: { discountCodeId: discount.id, organizationId: input.organizationId, status: { in: ['RESERVED', 'APPLIED'] } },
      select: { id: true },
    })
    if (used) throw new MarketplaceServiceError('CONFLICT')
  }
  if (discount.newCustomersOnly) {
    const previousPaid = await transaction.financialPurchase.findFirst({
      where: { organizationId: input.organizationId, status: { in: ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] } },
      select: { id: true },
    })
    if (previousPaid) throw new MarketplaceServiceError('VALIDATION_ERROR')
  }
  const configuredValues = [discount.percentageBps !== null, discount.fixedAmountCents !== null, discount.bonusCredits > 0].filter(Boolean).length
  if (configuredValues !== 1) throw new MarketplaceServiceError('CONFLICT')
  return {
    id: discount.id,
    snapshot: Object.freeze({
      code: discount.code,
      percentageBps: discount.percentageBps,
      fixedAmountCents: discount.fixedAmountCents,
      bonusCredits: discount.bonusCredits,
    }),
  }
}

async function resolveCreditPurchasePrice(
  transaction: Transaction,
  input: { organizationId: string; packageSku: CreditPackageSku; discountCode?: string },
) {
  const usesTestAcceptancePrice = usesMollieTestAcceptancePrice(input.packageSku)
  const hasActivePro = usesTestAcceptancePrice
    ? false
    : Boolean(await findEffectiveProSubscription(transaction, input.organizationId))
  const basePrice = calculateAuthoritativeMollieCreditPrice({
    packageSku: input.packageSku,
    hasActivePro,
  })
  const discount = usesTestAcceptancePrice
    ? null
    : await resolveDiscount(transaction, {
        code: input.discountCode,
        organizationId: input.organizationId,
        packageSku: input.packageSku,
        packagePriceCents: basePrice.amountExclVatCents,
        hasActivePro,
      })
  const price = calculateAuthoritativeMollieCreditPrice({
    packageSku: input.packageSku,
    hasActivePro,
    discount: discount?.snapshot,
  })
  return { discount, price }
}

export async function previewCreditPurchasePrice(input: unknown) {
  const values = previewCreditPurchaseSchema.parse(input)
  return runSerializableFinancialTransaction(async (transaction) => {
    await requireProviderMarketplaceAccess(transaction, values.actorUserId, values.organizationId, true)
    return (await resolveCreditPurchasePrice(transaction, values)).price
  })
}

export async function createCreditPurchase(
  input: unknown,
  gateway: Pick<MollieGateway, 'createPayment'> = createMollieGateway(),
) {
  const values = createCreditPurchaseSchema.parse(input)
  const purchase = await runSerializableFinancialTransaction(async (transaction) => {
    await lockKey(transaction, `purchase:${values.idempotencyKey}`)
    await requireProviderMarketplaceAccess(transaction, values.actorUserId, values.organizationId, true)
    const existing = await transaction.financialPurchase.findUnique({ where: { idempotencyKey: values.idempotencyKey } })
    if (existing) {
      if (existing.organizationId !== values.organizationId || existing.packageSku !== values.packageSku) throw new MarketplaceServiceError('CONFLICT')
      return existing
    }
    const { discount, price } = await resolveCreditPurchasePrice(transaction, values)
    const created = await transaction.financialPurchase.create({
      data: {
        organizationId: values.organizationId,
        createdByUserId: values.actorUserId,
        pricingMode: price.pricingMode,
        packageSku: price.packageSku,
        packageLabel: price.packageLabel,
        credits: price.credits,
        baseAmountCents: price.baseAmountCents,
        packageDiscountCents: price.packageDiscountCents,
        proDiscountCents: price.proDiscountCents,
        discountCodeDiscountCents: price.discountCodeDiscountCents,
        amountExclVatCents: price.amountExclVatCents,
        vatRateBps: price.vatRateBps,
        vatAmountCents: price.vatAmountCents,
        amountInclVatCents: price.amountInclVatCents,
        currency: price.currency,
        discountCodeId: discount?.id,
        discountCodeSnapshot: discount?.snapshot,
        billingOrganizationName: values.billingAddress.organizationName,
        billingAddressLine: values.billingAddress.addressLine,
        billingPostalCode: values.billingAddress.postalCode,
        billingCity: values.billingAddress.city,
        billingCountryCode: values.billingAddress.countryCode,
        billingKvKNumber: values.billingAddress.chamberOfCommerceNumber,
        billingVatId: values.billingAddress.vatId,
        idempotencyKey: values.idempotencyKey,
      },
    })
    if (discount) {
      await transaction.discountRedemption.create({
        data: {
          discountCodeId: discount.id,
          organizationId: values.organizationId,
          purchaseId: created.id,
          discountCents: price.discountCodeDiscountCents,
          bonusCredits: price.bonusCredits,
          idempotencyKey: `discount-reservation:${created.id}`,
        },
      })
    }
    await transaction.financialEvent.create({
      data: {
        actorUserId: values.actorUserId,
        purchaseId: created.id,
        eventType: 'PURCHASE_CREATED',
        result: 'SUCCEEDED',
        idempotencyKey: `purchase-created:${created.id}`,
        metadata: {
          packageSku: created.packageSku,
          pricingMode: created.pricingMode,
          pricingPolicy: created.pricingMode === 'MOLLIE_TEST_ACCEPTANCE'
            ? MOLLIE_SANDBOX_ACCEPTANCE_PRICING
            : 'STANDARD',
          amountExclVatCents: created.amountExclVatCents,
          vatAmountCents: created.vatAmountCents,
          amountInclVatCents: created.amountInclVatCents,
          currency: created.currency,
        },
      },
    })
    return created
  })

  if (purchase.molliePaymentId && purchase.mollieCheckoutUrl) return purchase
  let redirectUrl: string
  let webhookUrl: string
  try {
    const { webhookBaseUrl, redirectBaseUrl } = getMollieUrls()
    redirectUrl = new URL(`/credits/betaling/${purchase.id}`, redirectBaseUrl).toString()
    webhookUrl = new URL('/api/payments/mollie/webhook', webhookBaseUrl).toString()
  } catch (error) {
    logCreditPaymentFailure({
      category: classifyCreditPaymentFailure('url_configuration', error),
      step: 'url_configuration',
      purchaseId: purchase.id,
      error,
    })
    throw error
  }
  let payment: MolliePaymentSnapshot
  try {
    payment = await gateway.createPayment({
      amountValue: centsToMollieValue(purchase.amountInclVatCents),
      currency: 'EUR',
      description: purchase.pricingMode === 'MOLLIE_TEST_ACCEPTANCE'
        ? `WorkMatchr ${purchase.packageLabel} - sandboxacceptatie`
        : `WorkMatchr ${purchase.packageLabel}`,
      redirectUrl,
      webhookUrl,
      metadata: { purchaseId: purchase.id, organizationId: values.organizationId },
      idempotencyKey: `mollie-purchase-${purchase.id}`,
    })
  } catch (error) {
    logCreditPaymentFailure({
      category: classifyCreditPaymentFailure('payment_create', error),
      step: 'payment_create',
      purchaseId: purchase.id,
      redirectUrl,
      webhookUrl,
      error,
    })
    throw error
  }
  if (!payment.checkoutUrl) {
    logCreditPaymentFailure({
      category: classifyCreditPaymentFailure('payment_checkout_url'),
      step: 'payment_checkout_url',
      purchaseId: purchase.id,
      redirectUrl,
      webhookUrl,
    })
    throw new Error('MOLLIE_CHECKOUT_URL_MISSING')
  }
  return runSerializableFinancialTransaction(async (transaction) => {
    await lockKey(transaction, `purchase:${purchase.id}`)
    const current = await transaction.financialPurchase.findUniqueOrThrow({ where: { id: purchase.id } })
    if (current.molliePaymentId && current.molliePaymentId !== payment.id) throw new MarketplaceServiceError('CONFLICT')
    const updated = await transaction.financialPurchase.update({
      where: { id: purchase.id },
      data: {
        status: 'PAYMENT_PENDING',
        molliePaymentId: payment.id,
        mollieCheckoutUrl: payment.checkoutUrl,
        paymentCreatedAt: payment.createdAt ? new Date(payment.createdAt) : new Date(),
      },
    })
    await transaction.financialEvent.upsert({
      where: { idempotencyKey: `mollie-payment-created:${payment.id}` },
      create: {
        actorUserId: purchase.createdByUserId,
        purchaseId: purchase.id,
        eventType: 'MOLLIE_PAYMENT_CREATED',
        result: 'SUCCEEDED',
        idempotencyKey: `mollie-payment-created:${payment.id}`,
        metadata: {
          molliePaymentId: payment.id,
          pricingMode: purchase.pricingMode,
          pricingPolicy: purchase.pricingMode === 'MOLLIE_TEST_ACCEPTANCE'
            ? MOLLIE_SANDBOX_ACCEPTANCE_PRICING
            : 'STANDARD',
          amountInclVatCents: purchase.amountInclVatCents,
          currency: purchase.currency,
        },
      },
      update: {},
    })
    return updated
  })
}

function fingerprintPayment(payment: MolliePaymentSnapshot, includeReversals = false) {
  return createHash('sha256').update(JSON.stringify({
    id: payment.id,
    status: payment.status,
    amountValue: payment.amountValue,
    currency: payment.currency,
    metadata: payment.metadata,
    paidAt: payment.paidAt,
    ...(includeReversals && payment.amountRefunded && {amountRefunded:payment.amountRefunded}),
    ...(includeReversals && payment.amountChargedBack && {amountChargedBack:payment.amountChargedBack}),
    subscriptionId: payment.subscriptionId,
    mandateId: payment.mandateId,
    method: payment.method,
  })).digest('hex')
}

function mapStatus(status: MolliePaymentSnapshot['status']) {
  return status === 'canceled' ? 'CANCELED' : status.toUpperCase() as 'OPEN' | 'PENDING' | 'PAID' | 'FAILED' | 'EXPIRED'
}

export async function processMolliePayment(
  paymentId: string,
  gateway: MollieGateway = createMollieGateway(),
) {
  const payment = await gateway.getPayment(paymentId)
  if (payment.id !== paymentId) throw new Error('MOLLIE_PAYMENT_MISMATCH')
  const purchase = await getPrisma().financialPurchase.findUnique({ where: { molliePaymentId: payment.id } })
  if (!purchase) return processRecurringProPayment(payment)
  const amountCents = mollieValueToCents(payment.amountValue)
  const valid = payment.metadata.purchaseId === purchase.id
    && (payment.metadata.organizationId ?? null) === purchase.organizationId
    && payment.currency === purchase.currency
    && amountCents === purchase.amountInclVatCents
  if (!valid) {
    await getPrisma().financialEvent.upsert({
      where: { idempotencyKey: `payment-rejected:${payment.id}:${fingerprintPayment(payment)}` },
      create: {
        purchaseId: purchase.id,
        eventType: 'PAYMENT_VERIFICATION_REJECTED',
        result: 'REJECTED',
        reason: 'Server-side paymentcontrole heeft een mismatch vastgesteld.',
        idempotencyKey: `payment-rejected:${payment.id}:${fingerprintPayment(payment)}`,
        metadata: { molliePaymentId: payment.id, amountMatches: amountCents === purchase.amountInclVatCents, currencyMatches: payment.currency === purchase.currency },
      },
      update: {},
    })
    throw new Error('MOLLIE_PAYMENT_MISMATCH')
  }
  const fingerprint = fingerprintPayment(payment, purchase.kind === 'ACADEMY_COURSE' || purchase.kind === 'CREDIT_PACKAGE')
  const result = await runSerializableFinancialTransaction(async (transaction) => {
    await lockKey(transaction, `purchase:${purchase.id}`)
    const current = await transaction.financialPurchase.findUniqueOrThrow({ where: { id: purchase.id } })
    await transaction.financialPaymentEvent.upsert({
      where: { idempotencyKey: `payment-state:${payment.id}:${fingerprint}` },
      create: {
        purchaseId: current.id,
        molliePaymentId: payment.id,
        status: mapStatus(payment.status),
        amountCents,
        currency: payment.currency,
        providerOccurredAt: payment.paidAt ? new Date(payment.paidAt) : null,
        payloadFingerprint: fingerprint,
        idempotencyKey: `payment-state:${payment.id}:${fingerprint}`,
      },
      update: {},
    })
    if (current.kind === 'CREDIT_PACKAGE' && (payment.amountChargedBack || payment.amountRefunded)) {
      let reviewRequired = false
      for (const [kind, amount] of [['CHARGEBACK', payment.amountChargedBack], ['REFUND', payment.amountRefunded]] as const) {
        if (!amount) continue
        const cents = mollieValueToCents(amount.value)
        if (amount.currency !== current.currency || cents > amountCents) throw Error('MOLLIE_REVERSAL_MISMATCH')
        if (cents === 0) continue
        const key = `credit-reversal:${payment.id}:${kind}:${cents}`
        await transaction.financialEvent.upsert({
          where: { idempotencyKey: key }, update: {},
          create: { purchaseId: current.id, eventType: 'CREDIT_PROVIDER_REVERSAL_OBSERVED', result: 'RECONCILE',
            idempotencyKey: key, metadata: { kind, cents, currency: current.currency } },
        })
        reviewRequired = true
      }
      if (reviewRequired && !['REFUNDED', 'PARTIALLY_REFUNDED', 'REFUND_REVIEW_REQUIRED'].includes(current.status)) {
        await transaction.financialPurchase.update({ where: { id: current.id }, data: { status: 'REFUND_REVIEW_REQUIRED' } })
        return { purchaseId: current.id, kind: current.kind, status: 'REFUND_REVIEW_REQUIRED' as const, invoiceId: null }
      }
    }
    // A delayed payment observation cannot undo a completed payment or refund.
    if (['REFUND_REVIEW_REQUIRED', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(current.status)
      || (['FAILED', 'CANCELED', 'EXPIRED'].includes(current.status) && ['open', 'pending'].includes(payment.status))
      || (current.status === 'PAID' && payment.status !== 'paid')) {
      return { purchaseId: current.id, kind: current.kind, status: current.status, invoiceId: null }
    }
    if (payment.status === 'paid') {
      if (current.status !== 'PAID') {
        if (current.kind === 'ACADEMY_COURSE' && (!payment.paidAt || !Number.isFinite(Date.parse(payment.paidAt)))) throw Error('ACADEMY_VERIFIED_PAYMENT_DATE_REQUIRED')
        const paidAt = payment.paidAt ? new Date(payment.paidAt) : new Date()
        const terminalAt = new Date()
        if (isAcademyPromotionPurchase(current)) {
          await finalizeAcademyPromotionTax(transaction, current, paidAt, terminalAt)
        } else if (current.kind === 'ACADEMY_COURSE') {
          const { at, basis } = pilotAssessment(current, paidAt, terminalAt)
          const amounts = pilotQuote(PILOT_GROSS_CENTS, at)
          if (amounts.amountInclVatCents !== current.amountInclVatCents) throw Error('PILOT_GROSS_MISMATCH')
          await transaction.financialEvent.create({ data: {
            purchaseId: current.id, eventType: 'ACADEMY_TAX_FINALIZED', result: 'SUCCEEDED',
            idempotencyKey: `academy-tax:${current.id}`,
            metadata: { ...amounts, basis, assessedAt: at.toISOString(), quotedVatRateBps: current.vatRateBps },
          } })
        }
        await transaction.financialPurchase.update({
          where: { id: current.id },
          data: { status: 'PAID', paidAt, terminalAt },
        })
      }
      if (current.kind === 'CREDIT_PACKAGE') {
        await recordVerifiedPurchaseCreditsInTransaction(transaction, {
          purchaseId: current.id,
          idempotencyKey: `financial-purchase:${current.id}`,
        })
        await transaction.discountRedemption.updateMany({
          where: { purchaseId: current.id, status: 'RESERVED' },
          data: { status: 'APPLIED', appliedAt: new Date() },
        })
        await recordVerifiedDiscountBonusInTransaction(transaction, {
          purchaseId: current.id,
          idempotencyKey: `financial-discount-bonus:${current.id}`,
        })
      }
      const invoice = await issueInvoiceForPaidPurchase(transaction, current.id)
      const status = isAcademyPromotionPurchase(current) ? await settleAcademyPromotionPurchase(transaction, current, payment) : current.kind === 'ACADEMY_COURSE' ? await settlePaidPilot(transaction,current,payment) : 'PAID' as const
      return { purchaseId: current.id, kind: current.kind, status, invoiceId: invoice.id }
    }
    if (['failed', 'canceled', 'expired'].includes(payment.status)) {
      const status = payment.status === 'canceled' ? 'CANCELED' : payment.status.toUpperCase() as 'FAILED' | 'EXPIRED'
      await transaction.financialPurchase.update({ where: { id: current.id }, data: { status, terminalAt: new Date() } })
      await transaction.discountRedemption.updateMany({
        where: { purchaseId: current.id, status: 'RESERVED' },
        data: { status: 'RELEASED', releasedAt: new Date() },
      })
      if (isAcademyPromotionPurchase(current)) await releaseAcademyPromotionUse(transaction, current.id)
      return { purchaseId: current.id, kind: current.kind, status, invoiceId: null }
    }
    await transaction.financialPurchase.update({ where: { id: current.id }, data: { status: 'PAYMENT_PENDING' } })
    return { purchaseId: current.id, kind: current.kind, status: 'PAYMENT_PENDING' as const, invoiceId: null }
  })
  if (result.status === 'PAID' && result.kind === 'PRO_SUBSCRIPTION') {
    const subscription = await getPrisma().professionalSubscription.findFirst({
      where: {
        OR: [
          { firstPaymentPurchaseId: result.purchaseId },
          { firstPaymentAttempts: { some: { purchaseId: result.purchaseId } } },
        ],
      },
    })
    if (!subscription) throw new Error('PRO_SUBSCRIPTION_MISSING')
    await activateProAfterFirstPayment(subscription.id, gateway, result.purchaseId)
  }
  if (result.status === 'PAID' && result.invoiceId && result.kind !== 'PRO_SUBSCRIPTION') {
    const purchaseForDelivery = await getPrisma().financialPurchase.findUnique({
      where: { id: result.purchaseId },
      select: { createdByUserId: true },
    })
    try {
      await deliverFinancialInvoiceEmail(result.invoiceId)
    } catch (error) {
      await recordFinancialInvoiceEmailFailure(result.invoiceId, result.purchaseId, purchaseForDelivery?.createdByUserId ?? null)
      throw error
    }
  }
  return result
}
