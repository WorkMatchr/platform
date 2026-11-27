import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ access: vi.fn(), dashboard: vi.fn() }))
vi.mock('@/lib/providers/provider-marketplace-page', () => ({ requireMarketplacePageMembership: mocks.access }))
vi.mock('@/lib/marketplace/dashboard-query-service', () => ({ getMarketplaceDashboard: mocks.dashboard }))
import Page from './page'
it('houdt een geblokkeerde organisatie op uitnodigingen zonder uitnodigingsgegevens uit te lezen', async () => {
  mocks.access.mockResolvedValue({ user: { id: 'synthetic' }, activeMembership: { organization: { id: 'synthetic-org' } }, marketplaceBlocked: true })
  const html = renderToStaticMarkup(await Page())
  expect(html).toContain('Uitnodigingen')
  expect(html).toContain('nog geen actuele toelating')
  expect(html).toContain('href="/aanbiedersdossier"')
  expect(mocks.dashboard).not.toHaveBeenCalled()
})
