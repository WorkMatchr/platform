import { afterEach, describe, expect, it, vi } from 'vitest'
import { isAcademyAdminReadEnabled, isLearningRuntimeEnabled } from './learning-runtime-policy'
vi.mock('@/lib/maintenance/preview-isolation', () => ({ isPreviewInfrastructureAccepted: () => true }))
const auth = vi.hoisted(() => ({ user: vi.fn(), operator: vi.fn() }))
vi.mock('@/lib/authorization', () => ({ getCurrentUser: auth.user }))
vi.mock('@/lib/platform-admin/platform-admin-authorization', () => ({ getPlatformOperatorContext: auth.operator }))
import { requireAuthor, requireAcademyReader, saveAuthoringCourse, transitionAuthoringCourse, prepareBundleRevision } from './academy-authoring-service'
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks() })
describe('Academy operator read access without student runtime', () => {
  it('keeps writes closed and requires the current operator identity', async () => {
    vi.stubEnv('LEARNING_RUNTIME_ENABLED', 'false')
    vi.stubEnv('ACADEMY_ADMIN_READ_ENABLED', 'true')
    auth.user.mockResolvedValue({ id: 'synthetic-admin' })
    auth.operator.mockResolvedValue({ userId: 'synthetic-admin', membershipRole: 'OWNER' })
    expect(isLearningRuntimeEnabled()).toBe(false)
    expect(isAcademyAdminReadEnabled()).toBe(true)
    await expect(requireAcademyReader()).resolves.toMatchObject({ membershipRole: 'OWNER' })
    expect(auth.operator).toHaveBeenCalledWith('synthetic-admin')
    await expect(requireAuthor()).rejects.toThrow('LEARNING_DISABLED')
    auth.operator.mockRejectedValue(new Error('ACCESS_DENIED'))
    await expect(requireAcademyReader()).rejects.toThrow('ACCESS_DENIED')
    auth.user.mockResolvedValue(null)
    await expect(requireAcademyReader()).rejects.toThrow('ACCESS_DENIED')
  })
  it('fails closed without an explicit read gate', () => {
    vi.stubEnv('LEARNING_RUNTIME_ENABLED', 'false')
    vi.stubEnv('ACADEMY_ADMIN_READ_ENABLED', '')
    expect(isAcademyAdminReadEnabled()).toBe(false)
  })
})

it('rejects direct authoring and publication attempts in admin read mode', async () => {
  vi.stubEnv('LEARNING_RUNTIME_ENABLED', 'false')
  vi.stubEnv('ACADEMY_ADMIN_READ_ENABLED', 'true')
  vi.stubEnv('ACADEMY_COURSE_DRAFT_ENABLED', 'false')
  await expect(saveAuthoringCourse({})).rejects.toThrow('COURSE_DRAFT_DISABLED')
  await expect(transitionAuthoringCourse('synthetic', 1, 'PUBLISHED', 'test')).rejects.toThrow('LEARNING_DISABLED')
  await expect(prepareBundleRevision('synthetic', '2.0')).rejects.toThrow('COURSE_DRAFT_DISABLED')
})
