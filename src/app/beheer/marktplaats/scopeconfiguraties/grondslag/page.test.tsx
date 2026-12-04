import { beforeEach, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
const m = vi.hoisted(() => ({ dashboard: vi.fn() }))
vi.mock('@/lib/authorization', () => ({ requireUser: async () => ({ id: 'admin' }) }))
vi.mock('@/lib/marketplace/scope-foundation', () => ({ scopeFoundationDashboard: m.dashboard }))
vi.mock('./actions', () => ({ foundationAction: vi.fn() }))
import Page from './page'
beforeEach(() => { m.dashboard.mockResolvedValue({ versions: [], events: [], canReview: true, canPublish: false }) })
const html = async () => renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) }))
it('shows exact policy and separate preparation with explicit consent', async () => { const s = await html(); expect(s).toContain('V3.0-LAUNCH-01'); expect(s).toContain('4 december 2026'); expect(s).toContain('STANDARD_SERVICE_SCOPE'); expect(s).toContain('Concept vastleggen'); expect(s).not.toContain('checked=""'); expect(s).toContain('type="submit"'); expect(s).not.toContain('Goedgekeurde grondslag publiceren') })
it('hides preparation without reviewer permission', async () => { m.dashboard.mockResolvedValue({ versions: [], events: [], canReview: false, canPublish: false }); expect(await html()).not.toContain('Concept vastleggen') })
it('hides own review and publication actions', async () => { m.dashboard.mockResolvedValue({ versions: [{ id: 'v', version: 1, status: 'DRAFT', checksum: 'a'.repeat(64), terms: [] }], events: [{ id: 'e', entityId: 'v', action: 'SCOPE_FOUNDATION_PREPARED', actorUserId: 'admin', createdAt: new Date() }], canReview: true, canPublish: true }); const s=await html(); expect(s).not.toContain('value="approve"'); expect(s).not.toContain('value="publish"') })
it('offers publication only for independently approved draft', async () => { m.dashboard.mockResolvedValue({ versions: [{ id: 'v', version: 1, status: 'DRAFT', checksum: 'a'.repeat(64), terms: [] }], events: [{ id: 'p', entityId: 'v', action: 'SCOPE_FOUNDATION_PREPARED', actorUserId: 'other', createdAt: new Date() }, { id: 'r', entityId: 'v', action: 'SCOPE_FOUNDATION_REVIEWED', actorUserId: 'admin', createdAt: new Date(), metadata: { approved: true } }], canReview: true, canPublish: true }); const s=await html(); expect(s).toContain('Goedgekeurde grondslag publiceren'); expect(s).not.toContain('value="approve"') })
it('does not present database failure as an empty catalogue', async () => { m.dashboard.mockRejectedValue(new Error('DB_UNAVAILABLE')); await expect(html()).rejects.toThrow('DB_UNAVAILABLE') })
