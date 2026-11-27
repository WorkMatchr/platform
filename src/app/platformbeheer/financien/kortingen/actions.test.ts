import { beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({ authorize: vi.fn(), create: vi.fn(), status: vi.fn(), refresh: vi.fn() }))
vi.mock('@/lib/platform-admin/platform-admin-authorization', () => ({ requirePlatformOperator: mock.authorize }))
vi.mock('@/lib/finance/discount-code-service', () => ({ createDiscountCode: mock.create, setDiscountCodeStatus: mock.status }))
vi.mock('next/cache', () => ({ revalidatePath: mock.refresh }))
import { createCreditDiscountAction, changeCreditDiscountStatusAction } from './actions'
beforeEach(() => { vi.resetAllMocks(); mock.authorize.mockResolvedValue({ id: 'trusted-actor' }) })
it.each([createCreditDiscountAction, changeCreditDiscountStatusAction])('weigert onbevoegde mutaties vóór servicegebruik', async action => {
  mock.authorize.mockRejectedValue(new Error('DENIED'))
  await expect(action({}, new FormData())).rejects.toThrow('DENIED')
  expect(mock.create).not.toHaveBeenCalled(); expect(mock.status).not.toHaveBeenCalled()
})
it('leidt de actor af uit de sessie, niet uit formulierinvoer', async () => {
  const form = new FormData()
  Object.entries({ actorUserId: 'forged', code: 'SYNTH', kind: 'percentage', amount: '10', validFrom: '2026-11-27T12:00' }).forEach(([k,v]) => form.set(k,v))
  expect((await createCreditDiscountAction({}, form)).ok).toBe(true)
  expect(mock.create).toHaveBeenCalledWith(expect.objectContaining({ actorUserId: 'trusted-actor', percentageBps: 1000 }))
})
it('weigert ontbrekende reden en onbekende status zonder mutatie', async () => {
  const form = new FormData(); form.set('discountCodeId','10000000-0000-4000-8000-000000000001'); form.set('status','DELETED')
  expect((await changeCreditDiscountStatusAction({},form)).ok).toBe(false)
  expect(mock.status).not.toHaveBeenCalled()
})
