import { get, put, del } from '@vercel/blob'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, stat, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { getOrganizationLogoPublicUrl, isValidLogoStorageKey } from './logo-url'
import { logLogoDevelopment, logoErrorDetails } from './logo-development-log'

export interface OrganizationLogoStorage {
  save(data: Buffer): Promise<string>
  delete(storageKey: string): Promise<void>
  read(storageKey: string): Promise<Buffer | null>
  getPublicUrl(storageKey: string): string
}

export class LogoStorageConfigurationError extends Error {
  constructor() {
    super('Organisatielogo-opslag is niet geconfigureerd voor deze omgeving.')
    this.name = 'LogoStorageConfigurationError'
  }
}

function assertStorageKey(storageKey: string): void {
  if (!isValidLogoStorageKey(storageKey)) throw new Error('Ongeldige logo-opslagsleutel.')
}

export class LocalOrganizationLogoStorage implements OrganizationLogoStorage {
  private readonly baseDirectory: string

  constructor(baseDirectory = path.resolve(process.cwd(), '.local-storage', 'organization-logos')) {
    this.baseDirectory = path.resolve(baseDirectory)
  }

  async save(data: Buffer): Promise<string> {
    const storageKey = `${randomUUID()}.webp`
    logLogoDevelopment('storage', 'storage-key-generated', { storageKey })

    try {
      await mkdir(this.baseDirectory, { recursive: true })
      const directory = await stat(this.baseDirectory)
      logLogoDevelopment('storage', 'target-directory-checked', { exists: directory.isDirectory() })
      await writeFile(this.resolve(storageKey), data, { flag: 'wx' })
      logLogoDevelopment('storage', 'write-succeeded', { storageKey, sizeBytes: data.length })
      return storageKey
    } catch (error) {
      logLogoDevelopment('storage', 'write-failed', { storageKey, ...logoErrorDetails(error) })
      throw error
    }
  }

  async delete(storageKey: string): Promise<void> {
    assertStorageKey(storageKey)
    try {
      await unlink(this.resolve(storageKey))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
  }

  async read(storageKey: string): Promise<Buffer | null> {
    assertStorageKey(storageKey)
    try {
      return await readFile(this.resolve(storageKey))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    }
  }

  getPublicUrl(storageKey: string): string {
    return getOrganizationLogoPublicUrl(storageKey)
  }

  private resolve(storageKey: string): string {
    assertStorageKey(storageKey)
    const resolved = path.resolve(this.baseDirectory, storageKey)
    if (path.dirname(resolved) !== this.baseDirectory) throw new Error('Ongeldige logo-opslagsleutel.')
    return resolved
  }
}

type LogoBlobOperations = Pick<typeof import('@vercel/blob'), 'get' | 'put' | 'del'>

/** Private object storage; only the existing application media route exposes logo reads. */
export class VercelOrganizationLogoStorage implements OrganizationLogoStorage {
  constructor(
    private readonly storeId: string,
    environment: string | undefined,
    runtimeEnvironment: string | undefined,
    private readonly blobs: LogoBlobOperations = { get, put, del },
  ) {
    if (!/^[A-Za-z0-9_-]{8,128}$/.test(storeId) ||
      !['preview', 'production'].includes(environment ?? '') || environment !== runtimeEnvironment) {
      throw new LogoStorageConfigurationError()
    }
  }

  private pathname(storageKey: string) {
    assertStorageKey(storageKey)
    return `organization-logos/v1/${storageKey}`
  }

  async save(data: Buffer) {
    if (!data.length || data.length > 2 * 1024 * 1024) throw new Error('Ongeldige logogrootte.')
    const storageKey = `${randomUUID()}.webp`
    await this.blobs.put(this.pathname(storageKey), data, {
      storeId: this.storeId, access: 'private', addRandomSuffix: false, allowOverwrite: false,
      contentType: 'image/webp', maximumSizeInBytes: 2 * 1024 * 1024,
    })
    return storageKey
  }

  async read(storageKey: string) {
    const result = await this.blobs.get(this.pathname(storageKey), {
      storeId: this.storeId, access: 'private', useCache: false,
    })
    if (!result) return null
    if (result.statusCode !== 200 || result.blob.contentType !== 'image/webp' ||
      result.blob.size < 1 || result.blob.size > 2 * 1024 * 1024) throw new Error('Ongeldig opgeslagen logo.')
    const bytes = Buffer.from(await new Response(result.stream).arrayBuffer())
    if (bytes.length !== result.blob.size) throw new Error('Onvolledig opgeslagen logo.')
    return bytes
  }

  async delete(storageKey: string) {
    await this.blobs.del(this.pathname(storageKey), { storeId: this.storeId })
  }

  getPublicUrl(storageKey: string) { assertStorageKey(storageKey); return getOrganizationLogoPublicUrl(storageKey) }
}

export function getOrganizationLogoStorage(): OrganizationLogoStorage {
  const provider = process.env.ORGANIZATION_LOGO_STORAGE
  if (provider === 'vercel-private-blob') {
    return new VercelOrganizationLogoStorage(
      process.env.ORGANIZATION_LOGO_BLOB_STORE_ID ?? '',
      process.env.ORGANIZATION_LOGO_BLOB_ENVIRONMENT,
      process.env.VERCEL_ENV,
    )
  }
  if (process.env.NODE_ENV !== 'production' && (provider === undefined || provider === '' || provider === 'local')) {
    return new LocalOrganizationLogoStorage()
  }

  console.error('Organisatielogo-opslag ontbreekt voor de huidige omgeving.')
  throw new LogoStorageConfigurationError()
}
