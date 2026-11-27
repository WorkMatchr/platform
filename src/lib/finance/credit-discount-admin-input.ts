import { z } from 'zod'
import { academyAmsterdamDateToIso, academyMoney } from '@/lib/learning/academy-pricing-policy'

export function parseCreditDiscountForm(form: FormData) {
  const value = (key: string) => String(form.get(key) ?? '').trim()
  const optionalInteger = (key: string) => value(key) ? z.coerce.number().int().positive().parse(value(key)) : undefined
  const kind = z.enum(['percentage', 'fixed', 'bonus']).parse(value('kind'))
  const percentage = kind === 'percentage' ? academyMoney.parse(value('amount')) : undefined
  return {
    code: value('code'),
    validFrom: academyAmsterdamDateToIso(value('validFrom')) ?? '',
    validUntil: academyAmsterdamDateToIso(value('validUntil')) ?? undefined,
    maximumUses: optionalInteger('maximumUses'),
    oncePerOrganization: form.get('oncePerOrganization') === 'yes',
    newCustomersOnly: form.get('newCustomersOnly') === 'yes',
    applicablePackageSkus: form.getAll('packageSku').map(String),
    minimumAmountCents: value('minimumAmount') ? academyMoney.parse(value('minimumAmount')) : undefined,
    ...(kind === 'percentage' ? { percentageBps: percentage } : kind === 'fixed' ? { fixedAmountCents: academyMoney.parse(value('amount')) } : { bonusCredits: z.coerce.number().int().positive().parse(value('amount')) }),
  }
}
