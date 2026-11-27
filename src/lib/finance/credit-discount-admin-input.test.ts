import { describe, expect, it } from 'vitest'
import { parseCreditDiscountForm } from './credit-discount-admin-input'
import { discountCodeInputSchema } from './discount-code-service'
const actorUserId = '10000000-0000-4000-8000-000000000001'
function input(kind: string, amount: string) {
  const form = new FormData()
  Object.entries({ code: 'SYNTH', kind, amount, validFrom: '2026-11-27T12:00', maximumUses: '5', oncePerOrganization: 'yes' }).forEach(([k,v]) => form.set(k,v))
  return discountCodeInputSchema.parse({ actorUserId, ...parseCreditDiscountForm(form) })
}
describe('creditkortingformulier', () => {
  it('zet percentage exact om naar basispunten en Nederlandse tijd naar UTC', () => {
    expect(input('percentage', '12,34')).toMatchObject({ percentageBps: 1234, validFrom: new Date('2026-11-27T11:00:00Z'), oncePerOrganization: true, maximumUses: 5 })
  })
  it('zet vast bedrag exact om naar centen', () => expect(input('fixed','4,95').fixedAmountCents).toBe(495))
  it('behoudt gehele bonuscredits', () => expect(input('bonus','25').bonusCredits).toBe(25))
  it.each([['percentage','101'],['percentage','0'],['fixed','-1'],['bonus','1.5'],['other','10']])('weigert %s %s', (kind, amount) => expect(() => input(kind,amount)).toThrow())
})
