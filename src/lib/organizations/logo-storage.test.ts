import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getOrganizationLogoStorage, LocalOrganizationLogoStorage, LogoStorageConfigurationError, VercelOrganizationLogoStorage } from './logo-storage'
import { isValidLogoStorageKey } from './logo-url'

const tempDirectories: string[] = []

afterEach(async () => {
  vi.unstubAllEnvs()
  await Promise.all(tempDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })))
})

describe('lokale logo-opslag', () => {
  it('gebruikt willekeurige geldige keys en kan opslaan, lezen en verwijderen', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'workmatchr-logo-'))
    tempDirectories.push(directory)
    const storage = new LocalOrganizationLogoStorage(directory)
    const key = await storage.save(Buffer.from('webp-test'))
    expect(isValidLogoStorageKey(key)).toBe(true)
    expect((await storage.read(key))?.toString()).toBe('webp-test')
    await storage.delete(key)
    expect(await storage.read(key)).toBeNull()
  })

  it.each(['../secret.webp', '..\\secret.webp', 'logo.webp', '/absolute.webp'])('blokkeert traversal of niet-willekeurige key %s', (key) => {
    expect(isValidLogoStorageKey(key)).toBe(false)
  })

  it('weigert productie zonder geconfigureerde provider veilig', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('ORGANIZATION_LOGO_STORAGE', '')
    expect(() => getOrganizationLogoStorage()).toThrow(LogoStorageConfigurationError)
  })
})

const key = '11111111-1111-4111-8111-111111111111.webp'
function blobFixture() {
  const objects = new Map<string, Buffer>()
  const blobs = {
    put: vi.fn(async (name: string, bytes: Buffer) => { objects.set(name, Buffer.from(bytes)); return {} }),
    get: vi.fn(async (name: string) => {
      const bytes = objects.get(name)
      return bytes ? { statusCode: 200, blob: { contentType: 'image/webp', size: bytes.length }, stream: new Response(new Uint8Array(bytes)).body } : null
    }),
    del: vi.fn(async (name: string) => { objects.delete(name) }),
  }
  return { blobs, storage: new VercelOrganizationLogoStorage('store_synthetic', 'preview', 'preview', blobs as never) }
}
describe('private logo-objectopslag', () => {
  it('uploadt, leest en verwijdert uitsluitend in eigen prefix en private store', async () => {
    const { blobs, storage } = blobFixture()
    const saved = await storage.save(Buffer.from('synthetic-webp'))
    expect(isValidLogoStorageKey(saved)).toBe(true)
    expect((await storage.read(saved))?.toString()).toBe('synthetic-webp')
    expect(blobs.put).toHaveBeenCalledWith(`organization-logos/v1/${saved}`, expect.any(Buffer), expect.objectContaining({access:'private', allowOverwrite:false, addRandomSuffix:false, storeId:'store_synthetic'}))
    expect(storage.getPublicUrl(saved)).toBe(`/media/organization-logos/${saved}`)
    await storage.delete(saved)
    expect(await storage.read(saved)).toBeNull()
  })
  it.each(['../knowledge/file.pdf', 'https://example.invalid/logo.webp', 'logo.webp'])('weigert vreemde objectkey %s', async invalid => {
    const { storage, blobs } = blobFixture()
    await expect(storage.read(invalid)).rejects.toThrow()
    await expect(storage.delete(invalid)).rejects.toThrow()
    expect(blobs.get).not.toHaveBeenCalled()
    expect(blobs.del).not.toHaveBeenCalled()
  })
  it.each([['', 'preview', 'preview'], ['store_synthetic', 'production', 'preview'], ['store_synthetic', 'local', 'local']])('weigert ongeldige binding %s %s %s', (id, env, runtime) => {
    expect(() => new VercelOrganizationLogoStorage(id, env, runtime)).toThrow(LogoStorageConfigurationError)
  })
  it('kiest uitsluitend expliciet geconfigureerde opslag', () => {
    vi.stubEnv('ORGANIZATION_LOGO_STORAGE','vercel-private-blob')
    vi.stubEnv('ORGANIZATION_LOGO_BLOB_STORE_ID','store_synthetic')
    vi.stubEnv('ORGANIZATION_LOGO_BLOB_ENVIRONMENT','preview')
    vi.stubEnv('VERCEL_ENV','preview')
    expect(getOrganizationLogoStorage()).toBeInstanceOf(VercelOrganizationLogoStorage)
  })
  it.each([0, 2 * 1024 * 1024 + 1])('weigert grootte %i voor opslag', async size => {
    const {storage,blobs}=blobFixture()
    await expect(storage.save(Buffer.alloc(size))).rejects.toThrow()
    expect(blobs.put).not.toHaveBeenCalled()
  })
  it('geeft schrijffouten door zonder succeskey', async () => {
    const {storage,blobs}=blobFixture()
    blobs.put.mockRejectedValue(new Error('synthetic storage unavailable'))
    await expect(storage.save(Buffer.from('webp'))).rejects.toThrow('unavailable')
  })
  it.each([
    {statusCode:304,blob:{contentType:'image/webp',size:1}},
    {statusCode:200,blob:{contentType:'text/html',size:1}},
    {statusCode:200,blob:{contentType:'image/webp',size:2*1024*1024+1}},
    {statusCode:200,blob:{contentType:'image/webp',size:8}},
  ])('weigert afwijkende opslagrespons %#', async response => {
    const {storage,blobs}=blobFixture()
    blobs.get.mockResolvedValue({ ...response, stream:new Response('x').body } as never)
    await expect(storage.read(key)).rejects.toThrow()
  })
})
