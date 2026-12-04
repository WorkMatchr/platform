import 'server-only'
import { z } from 'zod'
import { getPrisma } from '@/lib/prisma'
import type { Prisma } from '@/generated/prisma/client'
import { requireClientMarketplaceManager } from './marketplace-authorization'
import { knownService } from './assignment-scope'
import { assignmentServices, readAssignmentScope } from './assignment-scope-service'
import { runMarketplaceMatching } from './matching-service'
import { MarketplaceServiceError } from './marketplace-errors'

export const automaticMatchingConsent = z.union([z.object({service: z.string().refine(knownService), consentVersion:z.literal(1)}).strict(), z.object({consentVersion:z.literal(2)}).strict()])

// Intent is immutable and written in the publication transaction, never inferred for legacy requests.
export async function authorizeAutomaticMatching(tx: Prisma.TransactionClient, input: {
  requestId: string; userId: string; organizationId: string; consent: unknown
}) {
  const consent = automaticMatchingConsent.parse(input.consent)
  await requireClientMarketplaceManager(tx, input.userId, input.organizationId)
  const assignment = await tx.assignment.findFirstOrThrow({ where: {
    requestId: input.requestId, clientOrganizationId: input.organizationId, status: 'OPEN',
    publishedByUserId: input.userId, archivedAt: null,
  } })
  await tx.marketplaceAuditEvent.create({ data: {
    entityType: 'Assignment', entityId: assignment.id, organizationId: input.organizationId,
    actorUserId: input.userId, actorRole: 'CLIENT_MANAGER', action: 'AUTOMATIC_MATCHING_AUTHORIZED',
    correlationKey: `automatic-matching:${assignment.id}:${assignment.publishedVersion}`,
    metadata: { ...consent, ...(consent.consentVersion === 2 ? {services: await assignmentServices(tx, assignment.id)} : {}), assignmentVersion: assignment.version, publishedVersion: assignment.publishedVersion },
  } })
}

export async function revokeAutomaticMatching(userId: string, organizationId: string, authorizationId: string) {
  return getPrisma().$transaction(async tx => {
    await requireClientMarketplaceManager(tx, userId, organizationId)
    const event = await tx.marketplaceAuditEvent.findUniqueOrThrow({ where: { id: authorizationId } })
    if (event.action !== 'AUTOMATIC_MATCHING_AUTHORIZED' || event.organizationId !== organizationId)
      throw new MarketplaceServiceError('ACCESS_DENIED')
    await tx.$queryRaw`SELECT id FROM "Assignment" WHERE id=${event.entityId}::uuid FOR UPDATE`
    await tx.marketplaceAuditEvent.upsert({ where: { correlationKey: 'AUTOMATIC_MATCHING_REVOKED:' + event.id }, update: {},
      create: { entityType: 'Assignment', entityId: event.entityId, organizationId, actorUserId: userId,
        actorRole: 'CLIENT_MANAGER', action: 'AUTOMATIC_MATCHING_REVOKED', correlationKey: 'AUTOMATIC_MATCHING_REVOKED:' + event.id } })
  }, { isolationLevel: 'Serializable' })
}

// Called only by the authenticated existing dispatch. No provider calls or credits here.
export async function processAutomaticMatching(limit = 5) {
  const intents = await getPrisma().$queryRaw<Array<{ id: string }>>`
    SELECT e.id FROM "MarketplaceAuditEvent" e
    JOIN "Assignment" a ON a.id=e."entityId"
    WHERE e.action='AUTOMATIC_MATCHING_AUTHORIZED' AND a.status='OPEN'
      AND a."archivedAt" IS NULL AND a."responseDeadline">CURRENT_TIMESTAMP
      AND a.version=(e.metadata->>'assignmentVersion')::integer
      AND NOT EXISTS (SELECT 1 FROM "MarketplaceAuditEvent" r WHERE r."correlationKey"='AUTOMATIC_MATCHING_REVOKED:'||e.id)
    ORDER BY (SELECT max(t."createdAt") FROM "MarketplaceAuditEvent" t
      WHERE t.action='AUTOMATIC_MATCHING_ATTEMPTED' AND t."entityId"=e.id) ASC NULLS FIRST, e."createdAt", e.id LIMIT ${Math.min(Math.max(limit, 1), 5)}`
  for (const intent of intents) {
    let outcome = 'WAITING'
    let failureCode: string | null = null
    let phase = 'SCOPE'
    try {
    const ready = await getPrisma().$transaction(async tx => {
      const event = await tx.marketplaceAuditEvent.findUniqueOrThrow({ where: { id: intent.id } })
      if (!event.actorUserId || !event.organizationId) throw new MarketplaceServiceError('ACCESS_DENIED')
      await requireClientMarketplaceManager(tx, event.actorUserId, event.organizationId)
      const data = z.object({ service: z.string().refine(knownService).optional(), services:z.array(z.string().refine(knownService)).optional(), consentVersion: z.union([z.literal(1),z.literal(2)]),
        assignmentVersion: z.number().int().positive(), publishedVersion: z.number().int().positive() }).parse(event.metadata)
      const services = data.consentVersion === 1 && data.service ? [data.service] : data.services ?? []
      if (!services.length) return null
      let allReady = true
      for (const service of services) {
      const scope = await readAssignmentScope(tx, event.entityId, service, new Date())
      if (scope.organizationId !== event.organizationId || scope.revision !== data.publishedVersion)
        throw new MarketplaceServiceError('CONFLICT')
      if (scope.reviewable || scope.configurationRequired) await tx.marketplaceAuditEvent.upsert({
        where: { correlationKey: 'SCOPE_REQUEST:' + scope.digest }, update: {},
        create: { entityId: event.entityId, entityType: 'Assignment', organizationId: event.organizationId,
          actorRole: 'SYSTEM_AUTOMATIC_MATCHING', action: 'ASSIGNMENT_SCOPE_REQUESTED',
          correlationKey: 'SCOPE_REQUEST:' + scope.digest,
          metadata: { service, digest: scope.digest, revision: scope.revision, authorizationId: event.id } },
      })
      if (scope.state !== 'BINNEN_SCOPE') allReady = false
      }
      if (!allReady) return null
      const assignment = await tx.assignment.findUniqueOrThrow({where:{id:event.entityId},select:{requestId:true}})
      return { actorUserId: event.actorUserId, organizationId: event.organizationId,
        assignmentId: assignment.requestId ?? event.entityId, expectedAssignmentVersion: data.assignmentVersion,
        scopeService: services[0], ...(data.consentVersion === 2 ? {scopeServices:services} : {}), idempotencyKey: event.correlationKey! + ':run', automaticAuthorizationId: event.id }
    }, { isolationLevel: 'Serializable' })
    if (ready) { phase = 'MATCHING'; await runMarketplaceMatching(ready); outcome = 'COMPLETED' }
    } catch (error) {
      outcome = 'RETRY_REQUIRED'
      const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : ''
      failureCode = /^[A-Z0-9_]{1,64}$/.test(code) ? code : 'UNEXPECTED_ERROR'
    }
    await getPrisma().marketplaceAuditEvent.create({ data: {
      entityType: 'AutomaticMatchingAuthorization', entityId: intent.id,
      actorRole: 'SYSTEM_AUTOMATIC_MATCHING', action: 'AUTOMATIC_MATCHING_ATTEMPTED',
      nextState: outcome, metadata: { process: 'automatic-matching-v1', phase, failureCode },
    } })
  }
}
