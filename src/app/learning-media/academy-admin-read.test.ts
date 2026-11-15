import { afterEach, expect, it, vi } from 'vitest'
const m = vi.hoisted(() => ({ user: vi.fn(), operator: vi.fn(), media: vi.fn(), db: vi.fn() }))
vi.mock('@/lib/authorization', () => ({ getCurrentUser: m.user }))
vi.mock('@/lib/platform-admin/platform-admin-authorization', () => ({ getPlatformOperatorContext: m.operator }))
vi.mock('@/lib/learning/learning-media-storage', () => ({ readLearningMedia: m.media }))
vi.mock('@/lib/prisma', () => ({ getPrisma: m.db }))
import { GET } from './[key]/route'
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks() })
it('serves media only to the current operator while student runtime is closed', async () => {
 vi.stubEnv('LEARNING_RUNTIME_ENABLED', 'false'); vi.stubEnv('ACADEMY_ADMIN_READ_ENABLED', 'true')
 m.user.mockResolvedValue({ id: 'synthetic', status: 'ACTIVE' })
 m.operator.mockResolvedValue({ membershipRole: 'OWNER' })
 m.media.mockResolvedValue({ bytes: new Uint8Array([1]), mediaType: 'image/webp' })
 const request = new Request('https://example.invalid/learning-media/test')
 expect((await GET(request, { params: Promise.resolve({ key: 'test' }) })).status).toBe(200)
 m.media.mockClear(); m.operator.mockRejectedValue(Error('ACCESS_DENIED'))
 expect((await GET(request, { params: Promise.resolve({ key: 'test' }) })).status).toBe(404)
 expect(m.media).not.toHaveBeenCalled(); expect(m.db).not.toHaveBeenCalled()
})
