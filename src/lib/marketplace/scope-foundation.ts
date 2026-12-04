import 'server-only'
import { z } from 'zod'
import type { Prisma } from '@/generated/prisma/client'
import { getPrisma } from '@/lib/prisma'
import { hashProviderJson } from '@/lib/providers/provider-canonical-json'
import { requireProviderPlatformPermission } from '@/lib/providers/provider-authorization'
import { requireMarketplacePlatformAdmin } from './marketplace-authorization'
import { MarketplaceServiceError } from './marketplace-errors'
import { scopeReference } from './assignment-scope'

export const foundationDecision = 'V3.0-LAUNCH-01'
export const foundationDecisionDate = '2026-12-04'
const entityType = 'ScopeFoundationVersion'
const include = { taxonomy: true, terms: { orderBy: { code: 'asc' as const } } } as const
type Version = Prisma.ProviderTaxonomyVersionGetPayload<{ include: typeof include }>
type Tx = Prisma.TransactionClient
const reasonSchema = z.string().trim().min(10).max(500)
export const foundationDraftSchema = z.object({
  decisionReference: z.literal(foundationDecision),
  decisionDate: z.literal(foundationDecisionDate),
  acknowledged: z.literal(true),
  reason: reasonSchema,
  requestId: z.uuid(),
}).strict()
function fail(message: string): never { throw new MarketplaceServiceError('INVALID_STATE', message) }
export function isFoundationWriteConflict(error: unknown): boolean {
  if (!(error instanceof Error) || !('code' in error)) return false
  if (error.code === 'P2034') return true
  const meta = (error as { meta?: { code?: unknown; driverAdapterError?: { cause?: { originalCode?: unknown } } } }).meta
  return error.code === 'P2010' && (meta?.code === '40001' || meta?.driverAdapterError?.cause?.originalCode === '40001')
}
async function permitted(tx: Tx, user: string, permission?: 'PROVIDER_REVIEWER' | 'PROVIDER_APPROVER') {
  await requireMarketplacePlatformAdmin(tx, user)
  if (permission) await requireProviderPlatformPermission(tx, user, permission)
}
export function foundationChecksum(v: Version) {
  return hashProviderJson({ decisionReference: foundationDecision, decisionDate: foundationDecisionDate,
    taxonomyId: v.taxonomyId, kind: v.taxonomy.kind, code: v.taxonomy.code, version: v.version,
    terms: v.terms.map(t => ({ id: t.id, code: t.code, label: t.label, description: t.description,
      aliases: t.aliases, parentId: t.parentId, sortOrder: t.sortOrder, isActive: t.isActive })),
  }).sha256
}
async function event(tx: Tx, id: string, action: string) {
  return tx.marketplaceAuditEvent.findUnique({ where: { correlationKey: `${action}:${id}` } })
}
async function audit(tx: Tx, user: string, id: string, action: string, reason: string, checksum: string, extra: Prisma.InputJsonObject = {}) {
  return tx.marketplaceAuditEvent.create({ data: { entityType, entityId: id, actorUserId: user,
    actorRole: 'PLATFORM_ADMIN', action, reason, correlationKey: `${action}:${id}`,
    metadata: { checksum, decisionReference: foundationDecision, decisionDate: foundationDecisionDate, ...extra } } })
}
async function checked(tx: Tx, id: string, checksum: string) {
  z.uuid().parse(id); z.string().regex(/^[a-f0-9]{64}$/).parse(checksum)
  await tx.$queryRaw`SELECT id FROM "ProviderTaxonomyVersion" WHERE id=${id}::uuid FOR UPDATE`
  const v = await tx.providerTaxonomyVersion.findUniqueOrThrow({ where: { id }, include })
  const t = v.terms[0]
  if (v.taxonomy.kind !== 'QUALIFICATION' || v.taxonomy.code !== 'QUALIFICATION' || v.terms.length !== 1 ||
    !t || t.code !== 'STANDARD_SERVICE_SCOPE' || t.label !== scopeReference || !t.isActive ||
    t.description !== null || t.aliases.length || t.parentId !== null || t.sortOrder !== 0 ||
    v.checksum !== checksum || foundationChecksum(v) !== checksum) fail('De grondslag of checksum wijkt af. Bereid een nieuw concept voor en laat dit onafhankelijk beoordelen.')
  const prepared = await event(tx, id, 'SCOPE_FOUNDATION_PREPARED')
  const metadata = prepared?.metadata as { checksum?: string; decisionReference?: string; decisionDate?: string } | undefined
  if (!prepared?.actorUserId || prepared.entityType !== entityType || prepared.entityId !== id || metadata?.checksum !== checksum ||
    metadata.decisionReference !== foundationDecision || metadata.decisionDate !== foundationDecisionDate) fail('Het herleidbare voorbereidingsbesluit ontbreekt. Bereid een nieuw concept voor.')
  return { v, prepared }
}

export async function prepareScopeFoundation(user: string, input: unknown) {
  const data = foundationDraftSchema.parse(input)
  return getPrisma().$transaction(async tx => {
    await permitted(tx, user, 'PROVIDER_REVIEWER')
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(7812402)::text`
    const requestKey = `SCOPE_FOUNDATION_REQUEST:${data.requestId}`
    const inputDigest = hashProviderJson(data).sha256
    const previous = await tx.marketplaceAuditEvent.findUnique({ where: { correlationKey: requestKey } })
    if (previous) {
      if (previous.entityType !== entityType || previous.actorUserId !== user || (previous.metadata as { inputDigest?: string }).inputDigest !== inputDigest) fail('Deze aanvraagreferentie is al voor andere invoer gebruikt. Heropen het formulier.')
      const prepared = await event(tx, previous.entityId, 'SCOPE_FOUNDATION_PREPARED')
      await checked(tx, previous.entityId, String((prepared?.metadata as { checksum?: string } | undefined)?.checksum ?? ''))
      return previous.entityId
    }
    let taxonomy = await tx.providerTaxonomy.findUnique({ where: { kind: 'QUALIFICATION' } })
    if (taxonomy && taxonomy.code !== 'QUALIFICATION') fail('De bestaande kwalificatiecatalogus wijkt af. Laat de catalogusbeheerder dit controleren.')
    if (taxonomy && await tx.providerTaxonomyVersion.findFirst({ where: { taxonomyId: taxonomy.id, status: 'PUBLISHED' } })) fail('Er bestaat al een gepubliceerde kwalificatiecatalogus. Deze beperkte route vervangt geen bestaande publicatie.')
    if (!taxonomy) taxonomy = await tx.providerTaxonomy.create({ data: { kind: 'QUALIFICATION', code: 'QUALIFICATION', name: 'Kwalificatie' } })
    const last = await tx.providerTaxonomyVersion.aggregate({ where: { taxonomyId: taxonomy.id }, _max: { version: true } })
    const v = await tx.providerTaxonomyVersion.create({ data: { taxonomyId: taxonomy.id, version: (last._max.version ?? 0) + 1,
      terms: { create: { code: 'STANDARD_SERVICE_SCOPE', label: scopeReference, sortOrder: 0 } } }, include })
    const checksum = foundationChecksum(v)
    await tx.providerTaxonomyVersion.update({ where: { id: v.id }, data: { checksum } })
    await audit(tx, user, v.id, 'SCOPE_FOUNDATION_PREPARED', data.reason, checksum)
    await tx.marketplaceAuditEvent.create({ data: { entityType, entityId: v.id, actorUserId: user, actorRole: 'PLATFORM_ADMIN',
      action: 'SCOPE_FOUNDATION_REQUEST', reason: data.reason, correlationKey: requestKey,
      metadata: { inputDigest, checksum, decisionReference: foundationDecision, decisionDate: foundationDecisionDate } } })
    return v.id
  }, { isolationLevel: 'Serializable' })
}

export async function reviewScopeFoundation(user: string, id: string, checksum: string, approved: boolean, reason: string) {
  reason = reasonSchema.parse(reason); z.boolean().parse(approved)
  return getPrisma().$transaction(async tx => {
    await permitted(tx, user, 'PROVIDER_REVIEWER')
    const { v, prepared } = await checked(tx, id, checksum)
    if (prepared.actorUserId === user) fail('Een andere bevoegde persoon moet uw concept beoordelen.')
    const previous = await event(tx, id, 'SCOPE_FOUNDATION_REVIEWED')
    if (previous) {
      const m = previous.metadata as { approved?: boolean; checksum?: string }
      if (previous.actorUserId === user && m.approved === approved && m.checksum === checksum && previous.reason === reason) return
      fail('Dit concept is al beoordeeld. Correcties vereisen een nieuw concept.')
    }
    if (v.status !== 'DRAFT') fail('Alleen een concept kan worden beoordeeld.')
    await audit(tx, user, id, 'SCOPE_FOUNDATION_REVIEWED', reason, checksum, { approved, preparationId: prepared.id })
  }, { isolationLevel: 'Serializable' })
}

export async function publishScopeFoundation(user: string, id: string, checksum: string, reason: string) {
  reason = reasonSchema.parse(reason)
  return getPrisma().$transaction(async tx => {
    await permitted(tx, user, 'PROVIDER_APPROVER')
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(7812402)::text`
    const { v, prepared } = await checked(tx, id, checksum)
    const reviewed = await event(tx, id, 'SCOPE_FOUNDATION_REVIEWED')
    const review = reviewed?.metadata as { approved?: boolean; checksum?: string; preparationId?: string } | undefined
    if (prepared.actorUserId === user || !reviewed?.actorUserId || reviewed.actorUserId === prepared.actorUserId ||
      reviewed.entityType !== entityType || reviewed.entityId !== id || review?.approved !== true ||
      review.checksum !== checksum || review.preparationId !== prepared.id) fail('Een geldige onafhankelijke goedkeuring ontbreekt. Laat dit concept door een andere bevoegde persoon beoordelen.')
    await permitted(tx, reviewed.actorUserId, 'PROVIDER_REVIEWER')
    const published = await event(tx, id, 'SCOPE_FOUNDATION_PUBLISHED')
    if (v.status === 'PUBLISHED' && published && (published.metadata as { checksum?: string }).checksum === checksum) return
    if (v.status !== 'DRAFT') fail('Deze versie kan niet worden gepubliceerd.')
    if (await tx.providerTaxonomyVersion.findFirst({ where: { taxonomyId: v.taxonomyId, status: 'PUBLISHED' } })) fail('Er bestaat al een gepubliceerde kwalificatiecatalogus. Bestaande versies blijven behouden.')
    await tx.providerTaxonomyVersion.update({ where: { id }, data: { status: 'PUBLISHED', publishedAt: new Date() } })
    await audit(tx, user, id, 'SCOPE_FOUNDATION_PUBLISHED', reason, checksum, { preparationId: prepared.id, reviewId: reviewed.id })
  }, { isolationLevel: 'Serializable' })
}

export async function scopeFoundationDashboard(user: string) {
  return getPrisma().$transaction(async tx => {
    await permitted(tx, user)
    const can = async (permission: 'PROVIDER_REVIEWER' | 'PROVIDER_APPROVER') => {
      try { await requireProviderPlatformPermission(tx, user, permission); return true }
      catch (error) { if (error instanceof Error && 'code' in error && error.code === 'ACCESS_DENIED') return false; throw error }
    }
    const [versions, canReview, canPublish] = await Promise.all([
      tx.providerTaxonomyVersion.findMany({ where: { taxonomy: { kind: 'QUALIFICATION' } }, include, orderBy: { version: 'desc' } }),
      can('PROVIDER_REVIEWER'), can('PROVIDER_APPROVER'),
    ])
    const events = await tx.marketplaceAuditEvent.findMany({ where: { entityType, entityId: { in: versions.map(v => v.id) } }, orderBy: { createdAt: 'asc' } })
    return { versions, events, canReview, canPublish }
  })
}
