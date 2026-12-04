import 'server-only'
import { z } from 'zod'
import type { Prisma } from '@/generated/prisma/client'
import { getPrisma } from '@/lib/prisma'
import { requireProviderPlatformPermission } from '@/lib/providers/provider-authorization'
import { hashProviderJson } from '@/lib/providers/provider-canonical-json'
import { requireMarketplacePlatformAdmin } from './marketplace-authorization'
import { qualifyScopePolicy } from './assignment-scope-policy'
import { knownService, scopeReference } from './assignment-scope'
import { MarketplaceServiceError } from './marketplace-errors'

type Tx = Prisma.TransactionClient
const termInclude = { version: { include: { taxonomy: true } } } as const
const configInclude = { requirements: { include: { serviceTerm: { include: termInclude }, requirementTerm: { include: termInclude } } } } as const
type Config = Prisma.ProviderCapabilityRequirementConfigGetPayload<{ include: typeof configInclude }>
const reasonSchema = z.string().trim().min(10).max(500)
export const scopeDraftSchema = z.object({
  serviceTermIds: z.array(z.uuid()).min(1).max(20).refine(ids => new Set(ids).size === ids.length),
  referenceTermId: z.uuid(),
  effectiveFrom: z.iso.datetime({ offset: true }),
  effectiveUntil: z.iso.datetime({ offset: true }),
  reason: reasonSchema,
  policyAcknowledged: z.literal(true),
  requestId: z.uuid(),
}).strict().refine(v => Date.parse(v.effectiveUntil) > Date.parse(v.effectiveFrom), { message: 'De einddatum moet na de ingangsdatum liggen.' })

export function scopeConfigurationChecksum(c: Pick<Config, 'version' | 'effectiveFrom' | 'effectiveUntil' | 'requirements'>) {
  const requirements = c.requirements.map(r => ({
    serviceTermId: r.serviceTermId, requirementTermId: r.requirementTermId,
    specialismTermId: r.specialismTermId, kind: r.kind, isRequired: r.isRequired,
    minimumVerification: r.minimumVerification, requiresValidity: r.requiresValidity,
    requiresProfessionalLiability: r.requiresProfessionalLiability,
  })).sort((a,b) => a.serviceTermId.localeCompare(b.serviceTermId))
  return hashProviderJson({ version: c.version, effectiveFrom: c.effectiveFrom?.toISOString() ?? null, effectiveUntil: c.effectiveUntil?.toISOString() ?? null, requirements }).sha256
}
function fail(message: string): never { throw new MarketplaceServiceError('INVALID_STATE', message) }
async function permitted(tx: Tx, user: string, permission?: 'PROVIDER_REVIEWER' | 'PROVIDER_APPROVER') {
  await requireMarketplacePlatformAdmin(tx, user)
  if (permission) await requireProviderPlatformPermission(tx, user, permission)
}
async function audit(tx: Tx, user: string, id: string, action: string, reason: string, checksum: string, extra: Prisma.InputJsonObject = {}) {
  return tx.marketplaceAuditEvent.create({ data: {
    entityType: 'ProviderCapabilityRequirementConfig', entityId: id, actorUserId: user,
    actorRole: 'PLATFORM_ADMIN', action, reason, correlationKey: action + ':' + id,
    metadata: { checksum, ...extra },
  } })
}
async function record(tx: Tx, id: string, action: string) {
  return tx.marketplaceAuditEvent.findUnique({ where: { correlationKey: action + ':' + id } })
}
async function checked(tx: Tx, id: string, expected: string) {
  z.uuid().parse(id); z.string().regex(/^[a-f0-9]{64}$/).parse(expected)
  await tx.$queryRaw`SELECT id FROM "ProviderCapabilityRequirementConfig" WHERE id=${id}::uuid FOR UPDATE`
  const c = await tx.providerCapabilityRequirementConfig.findUniqueOrThrow({ where: { id }, include: configInclude })
  if (c.checksum !== expected || scopeConfigurationChecksum(c) !== expected) fail('De configuratie is gewijzigd. Maak een nieuw concept en laat het opnieuw beoordelen.')
  if (!c.effectiveFrom || !c.effectiveUntil || c.effectiveFrom >= c.effectiveUntil || c.effectiveUntil <= new Date()) fail('De geldigheidsperiode ontbreekt of is verstreken.')
  if (!c.requirements.length || new Set(c.requirements.map(r => r.serviceTermId)).size !== c.requirements.length || !c.requirements.every(qualifyScopePolicy)) fail('De canonieke voorwaarden ontbreken of worden niet door de bestaande scopecontrole ondersteund.')
  return c
}

export async function prepareScopeConfiguration(user: string, input: unknown) {
  const v = scopeDraftSchema.parse(input)
  return getPrisma().$transaction(async tx => {
    await permitted(tx,user,'PROVIDER_REVIEWER')
    // Serializes version allocation and duplicate submissions, including an empty table.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(7812401)::text`
    const requestKey = 'SCOPE_CONFIG_REQUEST:' + v.requestId
    const inputDigest = hashProviderJson({ ...v, serviceTermIds: [...v.serviceTermIds].sort() }).sha256
    const existing = await tx.marketplaceAuditEvent.findUnique({ where: { correlationKey: requestKey } })
    if (existing) {
      const metadata = existing.metadata as { inputDigest?: string }
      if (existing.actorUserId !== user || metadata.inputDigest !== inputDigest) fail('Deze aanvraagreferentie is al voor een ander concept gebruikt.')
      return existing.entityId
    }
    if (Date.parse(v.effectiveUntil) <= Date.now()) fail('De geldigheidsperiode is verstreken.')
    const terms = await tx.providerTaxonomyTerm.findMany({ where: { id: { in: [...v.serviceTermIds,v.referenceTermId] } }, include: termInclude })
    const reference = terms.find(t => t.id === v.referenceTermId)
    const rows = v.serviceTermIds.map(id => ({ serviceTerm: terms.find(t => t.id === id), requirementTerm: reference,
      specialismTermId: null, kind: 'QUALIFICATION' as const, isRequired: false, minimumVerification: 'SELF_DECLARED' as const, requiresValidity: false, requiresProfessionalLiability: false }))
    if (rows.some(r => !r.serviceTerm || !r.requirementTerm || !qualifyScopePolicy({ ...r, serviceTerm:r.serviceTerm, requirementTerm:r.requirementTerm }))) fail('Selecteer bestaande gepubliceerde diensten en de geldige scopegrondslag. Er worden geen referenties aangemaakt.')
    const last = await tx.providerCapabilityRequirementConfig.aggregate({ _max: { version: true } })
    const c = await tx.providerCapabilityRequirementConfig.create({ data: {
      version: (last._max.version ?? 0)+1, effectiveFrom: new Date(v.effectiveFrom), effectiveUntil: new Date(v.effectiveUntil),
      requirements: { create: v.serviceTermIds.map(serviceTermId => ({ serviceTermId, requirementTermId:v.referenceTermId, kind:'QUALIFICATION', isRequired:false, minimumVerification:'SELF_DECLARED', requiresValidity:false, requiresProfessionalLiability:false })) },
    }, include: configInclude })
    const checksum = scopeConfigurationChecksum(c)
    await tx.providerCapabilityRequirementConfig.update({ where: { id:c.id }, data: { checksum } })
    await audit(tx,user,c.id,'SCOPE_CONFIG_PREPARED',v.reason,checksum,{ policyReference:scopeReference })
    await tx.marketplaceAuditEvent.create({ data:{ entityType:'ProviderCapabilityRequirementConfig', entityId:c.id, actorUserId:user, actorRole:'PLATFORM_ADMIN', action:'SCOPE_CONFIG_REQUEST', correlationKey:requestKey, metadata:{inputDigest} } })
    return c.id
  }, { isolationLevel:'Serializable' })
}

export async function reviewScopeConfiguration(user: string, id: string, expected: string, approved: boolean, reason: string) {
  reason = reasonSchema.parse(reason); z.boolean().parse(approved)
  return getPrisma().$transaction(async tx => {
    await permitted(tx,user,'PROVIDER_REVIEWER')
    const c=await checked(tx,id,expected)
    const prepared=await record(tx,id,'SCOPE_CONFIG_PREPARED')
    if (!prepared || (prepared.metadata as {checksum?:string}).checksum!==expected || prepared.actorUserId===user) fail('Een andere bevoegde beoordelaar moet dit concept beoordelen.')
    const previous=await record(tx,id,'SCOPE_CONFIG_REVIEWED')
    if (previous) {
      if (previous.actorUserId===user && (previous.metadata as {approved?:boolean}).approved===approved) return
      fail('Dit concept heeft al een definitief beoordelingsbesluit. Maak bij correcties een nieuwe versie.')
    }
    if(c.status!=='DRAFT') fail('Alleen concepten kunnen worden beoordeeld.')
    await audit(tx,user,id,'SCOPE_CONFIG_REVIEWED',reason,expected,{approved})
  },{isolationLevel:'Serializable'})
}

export async function publishScopeConfiguration(user: string, id: string, expected: string, reason: string) {
  reason = reasonSchema.parse(reason)
  return getPrisma().$transaction(async tx => {
    await permitted(tx,user,'PROVIDER_APPROVER')
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(7812401)::text`
    const c=await checked(tx,id,expected)
    const prepared=await record(tx,id,'SCOPE_CONFIG_PREPARED')
    const reviewed=await record(tx,id,'SCOPE_CONFIG_REVIEWED')
    const review=reviewed?.metadata as {approved?:boolean;checksum?:string}|undefined
    if(!prepared || (prepared.metadata as {checksum?:string}).checksum!==expected || prepared.actorUserId===user || !reviewed?.actorUserId || !review?.approved || review.checksum!==expected) fail('Een geldige onafhankelijke goedkeuring van deze exacte versie ontbreekt.')
    await permitted(tx,reviewed.actorUserId,'PROVIDER_REVIEWER')
    const published=await record(tx,id,'SCOPE_CONFIG_PUBLISHED')
    if(c.status==='PUBLISHED' && published) return
    if(c.status!=='DRAFT') fail('Deze versie kan niet worden gepubliceerd.')
    if(await tx.providerCapabilityRequirementConfig.findFirst({where:{status:'PUBLISHED'}})) fail('Er bestaat al een gepubliceerde configuratie. Vervanging vereist een afzonderlijk gecontroleerd intrekkingsbesluit; bestaande versies worden niet automatisch ingetrokken.')
    await tx.providerCapabilityRequirementConfig.update({where:{id},data:{status:'PUBLISHED',publishedAt:new Date()}})
    await audit(tx,user,id,'SCOPE_CONFIG_PUBLISHED',reason,expected,{reviewId:reviewed.id,preparationId:prepared.id})
  },{isolationLevel:'Serializable'})
}

export async function scopeConfigurationDashboard(user: string) {
  return getPrisma().$transaction(async tx => {
    await permitted(tx,user)
    const [configs,terms,events]=await Promise.all([
      tx.providerCapabilityRequirementConfig.findMany({orderBy:{version:'desc'},take:50,include:configInclude}),
      tx.providerTaxonomyTerm.findMany({where:{isActive:true,version:{status:'PUBLISHED',taxonomy:{kind:{in:['SERVICE','QUALIFICATION']}}}},include:termInclude,orderBy:{sortOrder:'asc'}}),
      tx.marketplaceAuditEvent.findMany({where:{entityType:'ProviderCapabilityRequirementConfig'},orderBy:{createdAt:'desc'},take:200}),
    ])
    const services=terms.filter(t=>t.version.taxonomy.kind==='SERVICE'&&t.version.version===2&&knownService(t.code))
    const references=terms.filter(t=>t.version.taxonomy.kind==='QUALIFICATION'&&t.code==='STANDARD_SERVICE_SCOPE'&&t.label===scopeReference)
    return {configs,services,references,events}
  })
}
