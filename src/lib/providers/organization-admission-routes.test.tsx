import { beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({
  db: { $transaction: vi.fn(() => { throw new Error('DISPLAY_TRANSACTION_FORBIDDEN') }) },
  assess: vi.fn(), context: vi.fn(), membership: vi.fn(), dashboard: vi.fn(), dossier: vi.fn(),
}))
vi.mock('@/lib/prisma', () => ({ getPrisma: () => mocks.db }))
vi.mock('./organization-admission', () => ({ assessOrganizationAdmission: mocks.assess }))
vi.mock('@/lib/organizations/organization-authorization', () => ({ getActiveOrganizationContext: mocks.context, requireOrganizationMembership: mocks.membership }))
vi.mock('@/lib/platform-admin/platform-admin-landing', () => ({ getPlatformAdminLanding: async () => null }))
vi.mock('@/lib/marketplace/dashboard-query-service', () => ({ getMarketplaceDashboard: mocks.dashboard, getMarketplacePlatformDashboard: vi.fn() }))
vi.mock('./provider-dossier-query-service', () => ({ getProviderDossierDashboard: mocks.dossier }))
vi.mock('@/components/providers/organization-admission-status', () => ({ OrganizationAdmissionStatus: () => null }))
vi.mock('@/components/marketplace/marketplace-dashboard', () => ({ MarketplaceDashboard: () => null }))
import DashboardPage from '@/app/dashboard/page'
import OrganizationPage from '@/app/organisatie/page'
import { OrganizationOnboarding } from '@/components/providers/organization-onboarding'

describe('onboarding display reads retain authorization without an interactive transaction', () => {
 beforeEach(() => {
  vi.clearAllMocks()
  const context = { user: { id: 'actor', accountType: 'PROFESSIONAL' }, activeMembership: { role: 'OWNER', organization: { id: 'org', name: 'Synthetic', organizationType: 'PROVIDER', providerProfile: { id: 'profile' } } } }
  mocks.context.mockResolvedValue(context); mocks.membership.mockResolvedValue(context)
  mocks.dashboard.mockResolvedValue({ kind: 'PROVIDER', providerProfileId: 'profile', canReceiveAssignments: true, membership: { role: 'OWNER' } })
  mocks.dossier.mockResolvedValue({ providerProfileId: 'profile', completeness: null })
  mocks.assess.mockResolvedValue({ reasons: [] })
 })
 it('loads the authenticated organization and its onboarding display', async () => {
  await OrganizationPage({ searchParams: Promise.resolve({}) })
  expect(mocks.membership).toHaveBeenCalledTimes(1)
  await OrganizationOnboarding({ profileId: 'profile', canManage: true })
  expect(mocks.assess).toHaveBeenCalledWith(mocks.db, 'profile')
  expect(mocks.db.$transaction).not.toHaveBeenCalled()
 })
 it('loads the dashboard only for the authorized actor and organization', async () => {
  await DashboardPage()
  expect(mocks.context).toHaveBeenCalledWith('/dashboard')
  expect(mocks.dashboard).toHaveBeenCalledWith('actor', 'org')
  expect(mocks.assess).toHaveBeenCalledWith(mocks.db, 'profile')
  expect(mocks.db.$transaction).not.toHaveBeenCalled()
 })
 it.each(['organization', 'dashboard'])('does not read admission when %s authorization fails', async route => {
  const denied = new Error('ACCESS_DENIED')
  mocks.context.mockRejectedValue(denied); mocks.membership.mockRejectedValue(denied)
  await expect(route === 'organization' ? OrganizationPage({ searchParams: Promise.resolve({}) }) : DashboardPage()).rejects.toThrow('ACCESS_DENIED')
  expect(mocks.assess).not.toHaveBeenCalled()
 })
 it('propagates a failed admission read instead of claiming eligibility', async () => {
  mocks.assess.mockRejectedValue(new Error('DATABASE_UNAVAILABLE'))
  await expect(OrganizationOnboarding({ profileId: 'profile', canManage: true })).rejects.toThrow('DATABASE_UNAVAILABLE')
 })
})
