import { beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ authorize: vi.fn(), organizations: vi.fn(), assignments: vi.fn() }))
vi.mock('@/lib/platform-admin/platform-admin-authorization', () => ({ getPlatformAdministratorContext: mocks.authorize, getPlatformAuditorContext: vi.fn() }))
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({ organization: { findMany: mocks.organizations }, assignment: { findMany: mocks.assignments } }) }))
import { listPlatformOrganizations, listPlatformAssignments } from './platform-admin-query-service'

describe('existing admin list views', () => {
  beforeEach(() => { vi.resetAllMocks(); mocks.authorize.mockResolvedValue({}); mocks.organizations.mockResolvedValue([]); mocks.assignments.mockResolvedValue([]) })
  it('includes mixed-role clients without discarding exact type, status or text filters', async () => {
    await listPlatformOrganizations('admin', { audience: 'clients', type: 'BOTH', status: 'ACTIVE', query: 'sample' })
    expect(mocks.organizations.mock.calls[0][0].where).toMatchObject({ systemKey: null, organizationType: 'BOTH', status: 'ACTIVE', AND: [{ organizationType: { in: ['CLIENT', 'BOTH'] } }] })
    expect(mocks.organizations.mock.calls[0][0].where.OR).toHaveLength(2)
    expect(mocks.authorize).toHaveBeenCalledWith('admin')
  })
  it('includes existing selections and invitations as well as assignments awaiting matching', async () => {
    await listPlatformAssignments('admin', { view: 'matching', status: 'OPEN', query: 'sample' })
    const { where } = mocks.assignments.mock.calls[0][0]
    expect(where).toMatchObject({ archivedAt: null, status: 'OPEN', AND: [{ OR: [{ status: { in: ['OPEN', 'MATCHING', 'AWAITING_RESPONSES'] } }, { marketplaceInvitations: { some: {} } }, { providerSelections: { some: {} } }] }] })
    expect(where.OR).toHaveLength(2)
  })
  it('includes actual quotes or awards, without guessing from a label', async () => {
    await listPlatformAssignments('admin', { view: 'quotes' })
    expect(mocks.assignments.mock.calls[0][0].where.AND).toEqual([{ OR: [{ marketplaceQuotes: { some: {} } }, { awardDecision: { isNot: null } }] }])
  })
  it('retains unfiltered overviews', async () => {
    await listPlatformOrganizations('admin'); await listPlatformAssignments('admin')
    expect(mocks.organizations.mock.calls[0][0].where.AND).toBeUndefined()
    expect(mocks.assignments.mock.calls[0][0].where.AND).toBeUndefined()
  })
  it.each(['clients', 'matching', 'quotes'])('denies %s before any data query', async view => {
    mocks.authorize.mockRejectedValue(new Error('ACCESS_DENIED'))
    const call = view === 'clients' ? listPlatformOrganizations('outsider', { audience: 'clients' }) : listPlatformAssignments('outsider', { view: view as 'matching' | 'quotes' })
    await expect(call).rejects.toThrow('ACCESS_DENIED')
    expect(mocks.organizations).not.toHaveBeenCalled(); expect(mocks.assignments).not.toHaveBeenCalled()
  })
})
