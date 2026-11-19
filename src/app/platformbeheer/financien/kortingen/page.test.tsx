import { beforeEach, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
const authorize = vi.hoisted(() => vi.fn())
const list = vi.hoisted(() => vi.fn())
vi.mock('@/lib/platform-admin/platform-admin-authorization', () => ({ requirePlatformAdministrator: authorize }))
vi.mock('@/lib/finance/platform-financial-query-service', () => ({ listPlatformDiscountCodes: list }))
import Page from './page'
beforeEach(() => { vi.resetAllMocks(); authorize.mockResolvedValue({ id: 'session-admin' }); list.mockResolvedValue({ total: 0, page: 1, pageCount: 1, items: [] }) })
it('haalt de actor uit de sessie en toont een echte lege toestand', async () => {
  const html = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({ actorUserId: 'forged' }) }))
  expect(authorize).toHaveBeenCalledWith('/platformbeheer/financien/kortingen')
  expect(list).toHaveBeenCalledWith('session-admin', { page: 1, code: undefined })
  expect(html).toContain('Geen kortingscodes gevonden'); expect(html).not.toContain('Code aanmaken')
})
it('geeft zonder beheerrechten geen kortingsinformatie vrij', async () => {
  authorize.mockRejectedValue(new Error('ACCESS_DENIED'))
  await expect(Page({ searchParams: Promise.resolve({}) })).rejects.toThrow('ACCESS_DENIED'); expect(list).not.toHaveBeenCalled()
})
it('toont bestaande voorwaarden, gescheiden gebruik en de echte aankooproute', async () => {
  list.mockResolvedValue({ total: 1, page: 1, pageCount: 1, items: [{ id: 'test', code: 'SYNTHETISCH-ONLY', status: 'BLOCKED', percentageBps: 1234, fixedAmountCents: null, bonusCredits: 0, validFrom: new Date('2026-11-01'), validUntil: null, maximumUses: 4, oncePerOrganization: true, newCustomersOnly: false, applicablePackageSkus: ['CREDITS_25'], minimumAmountCents: 2500, usage: { reserved: 1, applied: 2, released: 3 }, _count: { purchases: 1, pilotAssignments: 0 }, purchases: [{ id: 'purchase-id', createdAt: new Date('2026-11-02'), amountInclVatCents: 149, status: 'PAID' }] }] })
  const html = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) }))
  for (const text of ['SYNTHETISCH-ONLY', '12,34% korting', 'Geblokkeerd', '25 credits', '2 toegepast', '1 gereserveerd', '3 vrijgegeven', '/platformbeheer/financien/betalingen/purchase-id']) expect(html).toContain(text)
  expect(html).not.toContain('formAction')
})

it('presenteert Academy-gebruik zonder een creditinwisseling te suggereren', async () => {
  list.mockResolvedValue({ total: 1, page: 1, pageCount: 1, items: [{ id: 'pilot', code: 'PILOT-SYNTHETISCH', status: 'BLOCKED', percentageBps: 9900, fixedAmountCents: null, bonusCredits: 0, validFrom: new Date('2026-11-01'), validUntil: null, maximumUses: 1, oncePerOrganization: false, newCustomersOnly: false, applicablePackageSkus: ['ACADEMY_PAID_PILOT'], minimumAmountCents: null, usage: { reserved: 0, applied: 0, released: 0, academyRedeemed: 1 }, _count: { purchases: 0, pilotAssignments: 1 }, purchases: [] }] })
  const html = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) }))
  expect(html).toContain('1 persoonlijke Academy-toewijzingen · 1 ingewisseld')
  expect(html).toContain('Creditgebruik'); expect(html).toContain('0 toegepast')
  expect(html).toContain('commerciële vrijgave worden afzonderlijk in Academy bepaald')
})
