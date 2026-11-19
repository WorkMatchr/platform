import { beforeEach, expect, it, vi } from 'vitest'
const authorize = vi.hoisted(() => vi.fn())
const prisma = vi.hoisted(() => ({ discountCode: { count: vi.fn(), findMany: vi.fn() }, discountRedemption: { groupBy: vi.fn() }, learningPilotAssignment: { groupBy: vi.fn() } }))
vi.mock('@/lib/prisma', () => ({ getPrisma: () => prisma }))
vi.mock('@/lib/platform-admin/platform-admin-authorization', () => ({ getPlatformAdministratorContext: authorize }))
import { listPlatformDiscountCodes } from './platform-financial-query-service'
beforeEach(() => { vi.resetAllMocks(); authorize.mockResolvedValue({}); prisma.learningPilotAssignment.groupBy.mockResolvedValue([]); prisma.discountCode.count.mockResolvedValue(0); prisma.discountCode.findMany.mockResolvedValue([]) })
it('weigert onbevoegde inzage vóór enige kortingsquery', async () => {
  authorize.mockRejectedValue(new Error('ACCESS_DENIED'))
  await expect(listPlatformDiscountCodes('outsider')).rejects.toThrow('ACCESS_DENIED')
  expect(prisma.discountCode.count).not.toHaveBeenCalled(); expect(prisma.discountCode.findMany).not.toHaveBeenCalled(); expect(prisma.discountRedemption.groupBy).not.toHaveBeenCalled()
})
it('behoudt gegevens en scheidt reservering, toepassing en vrijgave', async () => {
  const record = { id: 'code-1', code: 'SYNTHETISCH', maximumUses: 4, percentageBps: 1234, applicablePackageSkus: ['CREDITS_25'], purchases: [{ id: 'historical' }] }
  const before = structuredClone(record)
  prisma.discountCode.count.mockResolvedValue(60); prisma.discountCode.findMany.mockResolvedValue([record])
  prisma.discountRedemption.groupBy.mockResolvedValue([{ discountCodeId: 'code-1', status: 'RESERVED', _count: 1 }, { discountCodeId: 'code-1', status: 'APPLIED', _count: 2 }, { discountCodeId: 'code-1', status: 'RELEASED', _count: 5 }])
  const result = await listPlatformDiscountCodes('admin', { page: 2, code: ' SYNTH ' })
  expect(result).toMatchObject({ page: 2, pageCount: 3, total: 60, items: [{ ...record, usage: { reserved: 1, applied: 2, released: 5 } }] })
  expect(record).toEqual(before)
  expect(prisma.discountCode.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 25, take: 25, where: { code: { contains: 'SYNTH', mode: 'insensitive' } } }))
  expect(prisma.discountRedemption.groupBy).toHaveBeenCalledWith(expect.objectContaining({ where: { discountCodeId: { in: ['code-1'] } } }))
})
it('toont een lege toestand zonder fictieve codes of gebruiksquery', async () => {
  expect(await listPlatformDiscountCodes('admin', { page: 999 })).toEqual({ page: 1, pageCount: 1, total: 0, items: [] })
  expect(prisma.discountRedemption.groupBy).not.toHaveBeenCalled()
})

it('telt ingewisselde Academy-toewijzingen afzonderlijk van creditgebruik', async () => {
  prisma.discountCode.count.mockResolvedValue(1); prisma.discountCode.findMany.mockResolvedValue([{ id: 'pilot' }])
  prisma.discountRedemption.groupBy.mockResolvedValue([])
  prisma.learningPilotAssignment.groupBy.mockResolvedValue([{ discountCodeId: 'pilot', _count: 2 }])
  expect((await listPlatformDiscountCodes('admin')).items[0].usage).toEqual({ academyRedeemed: 2, applied: 0, reserved: 0, released: 0 })
  expect(prisma.learningPilotAssignment.groupBy).toHaveBeenCalledWith({ by: ['discountCodeId'], where: { discountCodeId: { in: ['pilot'] }, redeemedAt: { not: null } }, _count: true })
})
