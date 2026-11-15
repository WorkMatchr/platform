import { afterEach, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ authorize: vi.fn(), save: vi.fn() }))
vi.mock('@/lib/learning/certificate-design-authorization', () => ({ requireCertificateDesigner: mocks.authorize }))
vi.mock('@/lib/learning/learning-media-storage', () => ({ saveLearningMedia: mocks.save, learningMediaLimit: 3*1024*1024 }))
import { POST } from './route'
afterEach(() => { vi.clearAllMocks(); vi.unstubAllEnvs() })
it('refuses foreign origins and unauthorized direct uploads before storage', async () => {
  vi.stubEnv('NEXT_PUBLIC_APP_URL','https://example.invalid')
  expect((await POST(new Request('https://example.invalid/media',{method:'POST',headers:{origin:'https://other.invalid'}}))).status).toBe(403)
  expect(mocks.authorize).not.toHaveBeenCalled()
  mocks.authorize.mockRejectedValue(new Error('ACCESS_DENIED'))
  expect((await POST(new Request('https://example.invalid/media',{method:'POST',headers:{origin:'https://example.invalid'}}))).status).toBe(403)
  expect(mocks.save).not.toHaveBeenCalled()
})
it('allows only an authorized bounded upload through the existing private media store', async () => {
  vi.stubEnv('NEXT_PUBLIC_APP_URL','https://example.invalid')
  mocks.authorize.mockResolvedValue({userId:'synthetic-admin'})
  mocks.save.mockResolvedValue('/learning-media/'+'a'.repeat(64)+'.webp')
  const form=new FormData();form.set('file',new File(['synthetic'],'sample.png',{type:'image/png'}))
  const request=new Request('https://example.invalid/media',{method:'POST',headers:{origin:'https://example.invalid','content-length':'512'},body:form})
  expect((await POST(request)).status).toBe(200)
  expect(mocks.save).toHaveBeenCalledTimes(1)
})
