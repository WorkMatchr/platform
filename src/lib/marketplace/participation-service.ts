import { requireNoHistoricalParticipation } from '@/lib/requests/historical-participation'
import { externalAssignmentId } from '@/lib/assignments/assignment-identity'
import { checkRunScope, eligibleForScopedExpertise } from './assignment-scope-service'
import { getPrisma } from '@/lib/prisma'
import { requireProviderMarketplaceAccess, requireProviderParticipationAccess } from './marketplace-authorization'
import { purchaseAssignmentInTransaction, releaseCreditReservationInTransaction } from './credit-service'
import { readInvitationPrice } from './assignment-pricing'
import { MarketplaceServiceError } from './marketplace-errors'
import { activeOrganizationRecipients, createMarketplaceNotification, writeMarketplaceAudit } from './marketplace-events'
import { hasAvailableAssignmentSelection } from './assignment-quote-slots'

export async function acceptProviderInvitation(input: {
  actorUserId: string
  providerOrganizationId: string
  invitationId: string
  idempotencyKey: string
  now?: Date
}) {
  const now = input.now ?? new Date()
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await getPrisma().$transaction(async (transaction) => {
    const access = await requireProviderParticipationAccess(transaction, input.actorUserId, input.providerOrganizationId)
    const repeated = await transaction.providerParticipation.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { creditReservation: true, invitation: { select: { matchCandidate: { select: { projectionId: true } } } } } })
    if (repeated) {
      if ((access.projectionId && repeated.invitation.matchCandidate.projectionId !== access.projectionId) || repeated.providerOrganizationId !== input.providerOrganizationId || repeated.invitationId !== input.invitationId) throw new MarketplaceServiceError('ACCESS_DENIED')
      return repeated
    }
    const invitationIdentity = await transaction.providerInvitation.findFirst({
      where: {
        id: input.invitationId,
        matchCandidate: { projectionId: access.projectionId },
        providerOrganizationId: input.providerOrganizationId,
        providerProfileId: access.providerProfile.id,
      },
      select: { assignmentId: true },
    })
    if (!invitationIdentity) throw new MarketplaceServiceError('NOT_FOUND')
    await transaction.$queryRaw`SELECT "id" FROM "Assignment" WHERE "id" = ${invitationIdentity.assignmentId}::uuid FOR UPDATE`
    const invitation = await transaction.providerInvitation.findFirst({
      where: { id: input.invitationId, providerOrganizationId: input.providerOrganizationId, providerProfileId: access.providerProfile.id },
      include: { matchRun:{select:{assignmentSnapshot:true}}, assignment: { select: { id: true, requestId: true, clientOrganizationId: true, status: true, maxSelections: true } }, participation: { include: { creditReservation: true } } },
    })
    if (!invitation) throw new MarketplaceServiceError('NOT_FOUND')
    const scope=await checkRunScope(transaction,invitation.assignmentId,invitation.matchRun.assignmentSnapshot,now)
    if(!await eligibleForScopedExpertise(transaction,invitation.providerProfileId,scope,(invitation.snapshot as Record<string,unknown>)?.recipientExpertise,now)) throw new MarketplaceServiceError('NOT_SELECTABLE')
    if (invitation.participation) return invitation.participation
    await requireNoHistoricalParticipation(transaction, invitation.assignment.requestId)
    if (invitation.status !== 'INVITED') throw new MarketplaceServiceError('INVALID_STATE')
    if (invitation.deadlineAt <= now) throw new MarketplaceServiceError('DEADLINE_PASSED')
    if (access.providerProfile.selectabilityStatus !== 'SELECTABLE' || access.providerProfile.lifecycleStatus !== 'QUALIFIED') {
      throw new MarketplaceServiceError('NOT_SELECTABLE')
    }
    if (!['AWAITING_RESPONSES', 'MATCHING', 'IN_SELECTION'].includes(invitation.assignment.status)) throw new MarketplaceServiceError('INVALID_STATE')
    const purchaserCount = await transaction.providerParticipation.count({ where: { assignmentId: invitation.assignmentId, status: 'ACTIVE' } })
    if (!hasAvailableAssignmentSelection(purchaserCount, invitation.assignment.maxSelections)) throw new MarketplaceServiceError('FULL')
    const participation = await transaction.providerParticipation.create({
      data: {
        assignmentId: invitation.assignmentId,
        invitationId: invitation.id,
        providerProfileId: invitation.providerProfileId,
        providerOrganizationId: input.providerOrganizationId,
        createdByUserId: input.actorUserId,
        idempotencyKey: input.idempotencyKey,
        acceptedAt: now,
      },
    })
    const price = readInvitationPrice(invitation)
    const payment = await purchaseAssignmentInTransaction(transaction, {
      organizationId: input.providerOrganizationId,
      participationId: participation.id,
      amount: price.credits,
      marketplaceRuleSetId: price.marketplaceRuleSetId,
      actorUserId: input.actorUserId,
    })
    await transaction.providerInvitation.update({
      where: { id: invitation.id },
      data: { status: 'ACCEPTED', acceptedAt: now, acceptedByUserId: input.actorUserId },
    })
    await transaction.assignmentProviderSelection.updateMany({
      where: { assignmentId: invitation.assignmentId, providerProfileId: invitation.providerProfileId, status: 'INVITED' },
      data: { status: 'VIEWED' },
    })
    await transaction.marketplaceMessageChannel.create({
      data: {
        assignmentId: invitation.assignmentId,
        participationId: participation.id,
        clientOrganizationId: invitation.assignment.clientOrganizationId,
        providerProfileId: invitation.providerProfileId,
      },
    })
    const clientRecipients = await activeOrganizationRecipients(transaction, invitation.assignment.clientOrganizationId, 'CLIENT_MANAGERS')
    for (const recipientUserId of clientRecipients) {
      await createMarketplaceNotification(transaction, {
        recipientUserId,
        eventId: `PARTICIPATION:${participation.id}`,
        type: 'PROVIDER_ACCEPTED',
        title: 'Professional neemt deel',
        body: 'Een uitgenodigde professional heeft de uitnodiging geaccepteerd.',
        targetRoute: `/opdrachten/${externalAssignmentId(invitation.assignment)}/offertes`,
      })
    }
    await writeMarketplaceAudit(transaction, {
      actorUserId: input.actorUserId,
      actorRole: access.role,
      organizationId: input.providerOrganizationId,
      action: 'INVITATION_ACCEPTED',
      entityType: 'ProviderParticipation',
      entityId: participation.id,
      previousState: 'INVITED',
      nextState: 'ACTIVE',
      correlationKey: input.idempotencyKey,
      metadata: { invitationId: invitation.id, paymentId: payment.id, credits: price.credits, priceSnapshot: price.priceSnapshot },
    })
    return { ...participation, creditReservation: null, purchaseTransaction: payment }
      }, { isolationLevel: 'Serializable' })
    } catch (error) {
      if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 'P2034') throw error
    }
  }
  // A concurrent acceptance may have committed during the retries. Re-read
  // under the same tenant and projection checks as the purchase itself.
  return getPrisma().$transaction(async transaction => {
    const access = await requireProviderParticipationAccess(transaction, input.actorUserId, input.providerOrganizationId)
    const existing = await transaction.providerParticipation.findFirst({
      where: { invitationId: input.invitationId, providerOrganizationId: input.providerOrganizationId,
        providerProfileId: access.providerProfile.id, invitation: { matchCandidate: { projectionId: access.projectionId } } },
      include: { creditReservation: true },
    })
    if (!existing) throw new MarketplaceServiceError('CONFLICT')
    return existing
  }, { isolationLevel: 'RepeatableRead' })
}

export async function declineProviderInvitation(input: {
  actorUserId: string
  providerOrganizationId: string
  invitationId: string
  reason: string
  idempotencyKey: string
  now?: Date
}) {
  if (input.reason.trim().length < 10) throw new MarketplaceServiceError('VALIDATION_ERROR')
  const now = input.now ?? new Date()
  return getPrisma().$transaction(async (transaction) => {
    const access = await requireProviderMarketplaceAccess(transaction, input.actorUserId, input.providerOrganizationId, true)
    const repeated = await transaction.marketplaceAuditEvent.findUnique({ where: { correlationKey: input.idempotencyKey } })
    if (repeated) {
      if (repeated.actorUserId !== input.actorUserId || repeated.organizationId !== input.providerOrganizationId || repeated.action !== 'INVITATION_DECLINED' || repeated.entityType !== 'ProviderInvitation' || repeated.entityId !== input.invitationId) throw new MarketplaceServiceError('ACCESS_DENIED')
      return repeated
    }
    const invitation = await transaction.providerInvitation.findFirst({
      where: { id: input.invitationId, providerOrganizationId: input.providerOrganizationId, providerProfileId: access.providerProfile.id, status: 'INVITED' },
      include: { assignment: { select: { id: true, requestId: true, clientOrganizationId: true } } },
    })
    if (!invitation) throw new MarketplaceServiceError('NOT_FOUND')
    if (invitation.deadlineAt <= now) throw new MarketplaceServiceError('DEADLINE_PASSED')
    const updated = await transaction.providerInvitation.updateMany({
      where: { id: invitation.id, status: 'INVITED' },
      data: { status: 'DECLINED', declinedAt: now },
    })
    if (updated.count !== 1) throw new MarketplaceServiceError('CONFLICT')
    await transaction.assignmentProviderSelection.updateMany({
      where: { assignmentId: invitation.assignmentId, providerProfileId: invitation.providerProfileId, status: 'INVITED' },
      data: { status: 'DECLINED' },
    })
    for (const recipientUserId of await activeOrganizationRecipients(transaction, invitation.assignment.clientOrganizationId, 'CLIENT_MANAGERS')) {
      await createMarketplaceNotification(transaction, {
        recipientUserId,
        eventId: `INVITATION_DECLINED:${invitation.id}`,
        type: 'PROVIDER_DECLINED',
        title: 'Professional neemt niet deel',
        body: 'Een uitgenodigde professional heeft de uitnodiging afgewezen.',
        targetRoute: `/opdrachten/${externalAssignmentId(invitation.assignment)}/selectie`,
      })
    }
    return writeMarketplaceAudit(transaction, {
      actorUserId: input.actorUserId,
      actorRole: access.role,
      organizationId: input.providerOrganizationId,
      action: 'INVITATION_DECLINED',
      entityType: 'ProviderInvitation',
      entityId: invitation.id,
      previousState: 'INVITED',
      nextState: 'DECLINED',
      reason: input.reason.trim(),
      correlationKey: input.idempotencyKey,
    })
  }, { isolationLevel: 'Serializable' })
}

export async function withdrawProviderParticipation(input: {
  actorUserId: string
  providerOrganizationId: string
  participationId: string
  expectedVersion: number
  reason: string
  idempotencyKey: string
}) {
  if (input.reason.trim().length < 10) throw new MarketplaceServiceError('VALIDATION_ERROR')
  return getPrisma().$transaction(async (transaction) => {
    const access = await requireProviderMarketplaceAccess(transaction, input.actorUserId, input.providerOrganizationId, true)
    const participation = await transaction.providerParticipation.findFirst({
      where: {
        id: input.participationId,
        providerOrganizationId: input.providerOrganizationId,
        providerProfileId: access.providerProfile.id,
        status: 'ACTIVE',
        version: input.expectedVersion,
      },
      include: { quote: { select: { status: true } }, creditReservation: true, messageChannel: true },
    })
    if (!participation?.creditReservation || participation.quote?.status === 'SUBMITTED') throw new MarketplaceServiceError('INVALID_STATE')
    await releaseCreditReservationInTransaction(transaction, {
      reservationId: participation.creditReservation.id,
      actorUserId: input.actorUserId,
      reason: input.reason.trim(),
      idempotencyKey: `RELEASE:${input.idempotencyKey}`,
    })
    const updated = await transaction.providerParticipation.updateMany({
      where: { id: participation.id, status: 'ACTIVE', version: input.expectedVersion },
      data: { status: 'WITHDRAWN', version: { increment: 1 }, closedAt: new Date() },
    })
    if (updated.count !== 1) throw new MarketplaceServiceError('CONFLICT')
    if (participation.messageChannel) {
      await transaction.marketplaceMessageChannel.update({ where: { id: participation.messageChannel.id }, data: { status: 'READ_ONLY', closedAt: new Date() } })
    }
    await writeMarketplaceAudit(transaction, {
      actorUserId: input.actorUserId,
      actorRole: access.role,
      organizationId: input.providerOrganizationId,
      action: 'PARTICIPATION_WITHDRAWN',
      entityType: 'ProviderParticipation',
      entityId: participation.id,
      previousState: 'ACTIVE',
      nextState: 'WITHDRAWN',
      reason: input.reason.trim(),
      correlationKey: input.idempotencyKey,
    })
    return { id: participation.id, status: 'WITHDRAWN' as const, version: input.expectedVersion + 1 }
  }, { isolationLevel: 'Serializable' })
}
