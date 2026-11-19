import { beforeEach, expect, it, vi } from 'vitest'
const tx = vi.hoisted(() => ({ user: { findFirst: vi.fn() }, discountCode: { create: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn() }, financialEvent: { create: vi.fn() } }))
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({ $transaction: (fn: (value: typeof tx) => unknown) => fn(tx) }) }))
import { createDiscountCode, setDiscountCodeStatus } from './discount-code-service'
beforeEach(() => { vi.resetAllMocks(); tx.user.findFirst.mockResolvedValue(null) })
it.each(['create', 'status'])('bestaande %s-service weigert zonder actieve platformbeheeridentiteit', async operation => {
  const actorUserId = '10000000-0000-4000-8000-000000000001'
  const result = operation === 'create' ? createDiscountCode({ actorUserId, code: 'SYNTH', validFrom: new Date('2026-11-01'), percentageBps: 1000 }) : setDiscountCodeStatus({ actorUserId, discountCodeId: '20000000-0000-4000-8000-000000000001', status: 'BLOCKED', reason: 'Test' })
  await expect(result).rejects.toThrow()
  expect(tx.user.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: actorUserId, status: 'ACTIVE', platformRole: 'ADMIN', memberships: { some: expect.objectContaining({ status: 'ACTIVE', role: { in: ['OWNER', 'ADMIN'] }, organization: expect.objectContaining({ status: 'ACTIVE', systemKey: 'WORKMATCHR_PLATFORM' }) }) } }) }))
  expect(tx.discountCode.create).not.toHaveBeenCalled(); expect(tx.discountCode.findUniqueOrThrow).not.toHaveBeenCalled(); expect(tx.discountCode.update).not.toHaveBeenCalled(); expect(tx.financialEvent.create).not.toHaveBeenCalled()
})
