import type { DiscountCodeStatus } from '@/generated/prisma/client'
import { creditPackageCatalog, formatEuro } from './financial-contract'

export const discountCodeStatusLabels = {
  ACTIVE: 'Actief', BLOCKED: 'Geblokkeerd', EXPIRED: 'Verlopen',
} satisfies Record<DiscountCodeStatus, string>

export function describeDiscount(code: { percentageBps: number | null; fixedAmountCents: number | null; bonusCredits: number }) {
  if (code.percentageBps !== null) return `${new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 2 }).format(code.percentageBps / 100)}% korting`
  if (code.fixedAmountCents !== null) return `${formatEuro(code.fixedAmountCents)} korting`
  return `${code.bonusCredits} bonuscredits`
}

export function describeDiscountPackage(sku: string) {
  const pack = creditPackageCatalog.find(item => item.sku === sku)
  return pack ? `${pack.credits} credits` : sku.startsWith('ACADEMY_') ? 'Aangewezen Academy-opleiding' : 'Overige vastgelegde pakketbeperking'
}
