import { afterEach, expect, it, vi } from 'vitest'
import { isAcademyCertificateDesignEnabled, isLearningRuntimeEnabled } from './learning-runtime-policy'
const auth = vi.hoisted(() => ({ reader: vi.fn() }))
vi.mock('./academy-authoring-service', () => ({ requireAcademyReader: auth.reader }))
import { requireCertificateDesigner } from './certificate-design-authorization'
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks() })
it('requires explicit draft-edit permission and current operator authorization while students stay closed', async () => {
  vi.stubEnv('LEARNING_RUNTIME_ENABLED','false'); vi.stubEnv('ACADEMY_ADMIN_READ_ENABLED','true')
  vi.stubEnv('ACADEMY_CERTIFICATE_DESIGN_ENABLED','false')
  await expect(requireCertificateDesigner()).rejects.toThrow('CERTIFICATE_DESIGN_DISABLED')
  expect(auth.reader).not.toHaveBeenCalled()
  vi.stubEnv('ACADEMY_CERTIFICATE_DESIGN_ENABLED','true')
  expect(isAcademyCertificateDesignEnabled()).toBe(true);expect(isLearningRuntimeEnabled()).toBe(false)
  auth.reader.mockRejectedValue(new Error('ACCESS_DENIED'))
  await expect(requireCertificateDesigner()).rejects.toThrow('ACCESS_DENIED')
  auth.reader.mockResolvedValue({userId:'synthetic-admin'})
  await expect(requireCertificateDesigner()).resolves.toMatchObject({userId:'synthetic-admin'})
  vi.stubEnv('ACADEMY_ADMIN_READ_ENABLED','false')
  expect(isAcademyCertificateDesignEnabled()).toBe(false)
})
it('retains existing authoring behavior when the separately authorized learning runtime is open', () => {
  vi.stubEnv('LEARNING_RUNTIME_ENABLED','true')
  expect(isAcademyCertificateDesignEnabled()).toBe(true)
})
