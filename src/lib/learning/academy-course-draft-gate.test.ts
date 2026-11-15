import { afterEach, expect, it, vi } from 'vitest'
import { isAcademyCourseDraftEnabled, isLearningRuntimeEnabled } from './learning-runtime-policy'
import { requireCourseDraftEditor, requireAuthor, saveAuthoringCourse, prepareBundleRevision, transitionAuthoringCourse } from './academy-authoring-service'

const auth = vi.hoisted(() => ({ user: vi.fn(), operator: vi.fn(), database: vi.fn(), infrastructure: true }))
vi.mock('@/lib/authorization', () => ({ getCurrentUser: auth.user }))
vi.mock('@/lib/platform-admin/platform-admin-authorization', () => ({ getPlatformOperatorContext: auth.operator }))
vi.mock('@/lib/prisma', () => ({ getPrisma: auth.database }))
vi.mock('@/lib/maintenance/preview-isolation', () => ({ isPreviewInfrastructureAccepted: () => auth.infrastructure }))
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); auth.infrastructure = true })

it.each([undefined, '', 'false', 'TRUE', '1'])('fails closed for draft flag %s before accessing data', async value => {
  vi.stubEnv('LEARNING_RUNTIME_ENABLED', 'false')
  vi.stubEnv('ACADEMY_ADMIN_READ_ENABLED', 'true')
  vi.stubEnv('ACADEMY_COURSE_DRAFT_ENABLED', value)
  expect(isAcademyCourseDraftEnabled()).toBe(false)
  await expect(saveAuthoringCourse({}, 'source')).rejects.toThrow('COURSE_DRAFT_DISABLED')
  await expect(prepareBundleRevision('source', '1.2-edit1')).rejects.toThrow('COURSE_DRAFT_DISABLED')
  expect(auth.database).not.toHaveBeenCalled()
})

it('requires read permission, accepted infrastructure and current operator rights; never permits publication', async () => {
  vi.stubEnv('LEARNING_RUNTIME_ENABLED', 'false')
  vi.stubEnv('ACADEMY_ADMIN_READ_ENABLED', 'true')
  vi.stubEnv('ACADEMY_COURSE_DRAFT_ENABLED', 'true')
  expect(isAcademyCourseDraftEnabled()).toBe(true)
  expect(isLearningRuntimeEnabled()).toBe(false)
  auth.user.mockResolvedValue(null)
  await expect(requireCourseDraftEditor()).rejects.toThrow('ACCESS_DENIED')
  auth.user.mockResolvedValue({ id: 'operator' })
  auth.operator.mockRejectedValue(Error('ACCESS_DENIED'))
  await expect(saveAuthoringCourse({}, 'source')).rejects.toThrow('ACCESS_DENIED')
  auth.operator.mockResolvedValue({ userId: 'operator' })
  await expect(requireCourseDraftEditor()).resolves.toEqual({ userId: 'operator' })
  await expect(saveAuthoringCourse({})).rejects.toThrow('EXISTING_BUNDLE_REQUIRED')
  await expect(requireAuthor()).rejects.toThrow('LEARNING_DISABLED')
  await expect(transitionAuthoringCourse('source', 0, 'PUBLISHED', 'Not authorized')).rejects.toThrow('LEARNING_DISABLED')
  vi.stubEnv('ACADEMY_ADMIN_READ_ENABLED', 'false')
  expect(isAcademyCourseDraftEnabled()).toBe(false)
  vi.stubEnv('ACADEMY_ADMIN_READ_ENABLED', 'true')
  auth.infrastructure = false
  expect(isAcademyCourseDraftEnabled()).toBe(false)
  expect(auth.database).not.toHaveBeenCalled()
})

it('preserves explicitly released full authoring behavior', () => {
  vi.stubEnv('LEARNING_RUNTIME_ENABLED', 'true')
  expect(isAcademyCourseDraftEnabled()).toBe(true)
})
