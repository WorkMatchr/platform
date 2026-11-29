import type { Prisma } from '@/generated/prisma/client'
import { assessOrganizationAdmission, ORGANIZATION_ADMISSION_POLICY } from './organization-admission'
import { hashProviderJson, type CanonicalValue } from './provider-canonical-json'
import { reserveProviderVersion } from './provider-write-utils'

/** Transactional derived state only: never creates a qualification, invitation, email or credit entry. */
export async function refreshOrganizationAdmission(tx: Prisma.TransactionClient, profileId: string, actorId: string, at = new Date()) {
  await tx.$queryRaw`SELECT id FROM "ProviderProfile" WHERE id = ${profileId}::uuid FOR UPDATE`
  let assessment = await assessOrganizationAdmission(tx, profileId, at)
  let profile = assessment.profile
  if (!profile) return { eligible: false, reasons: assessment.reasons }
  const wasBlocked = profile.selectabilityStatus === 'BLOCKED'
  const existing = await tx.trustedProviderProjection.findUnique({ where: { providerProfileId_sourceVersion: { providerProfileId: profileId, sourceVersion: profile.version } }, include: { invalidation: true } })
  if (!assessment.reasons.length && existing && !existing.invalidation && existing.validFrom <= at && existing.validUntil > at) return { eligible: true, reasons: [], projectionId: existing.id }
  if (existing) {
    await reserveProviderVersion(tx, profileId, profile.version)
    assessment = await assessOrganizationAdmission(tx, profileId, at)
    profile = assessment.profile!
    if (wasBlocked && !assessment.reasons.includes('PROVIDER_BLOCKED')) assessment.reasons.push('PROVIDER_BLOCKED')
  }
  const eligible = assessment.reasons.length === 0
  const sourceVersion = profile.version
  const basis = { policy: ORGANIZATION_ADMISSION_POLICY, profileId, sourceVersion, reasons: assessment.reasons }
  const checksum = hashProviderJson(basis).sha256
  if (!eligible) {
    const previous = await tx.providerSelectabilityAssessment.findFirst({ where: { providerProfileId: profileId, sourceVersion, checksum }, orderBy: { createdAt: 'desc' } })
    if (previous && ['NOT_SELECTABLE', 'BLOCKED'].includes(profile.selectabilityStatus)) return { eligible, reasons: assessment.reasons }
  }
  const readiness = await tx.providerReadinessAssessment.create({ data: { providerProfileId: profileId, status: eligible ? 'READY' : 'INCOMPLETE', reasonCodes: assessment.reasons, sourceVersion, checksum, assessedByUserId: actorId } })
  const selectability = await tx.providerSelectabilityAssessment.create({ data: { providerProfileId: profileId, readinessAssessmentId: readiness.id, status: eligible ? 'SELECTABLE' : 'NOT_SELECTABLE', reasonCodes: assessment.reasons, sourceVersion, checksum, assessedByUserId: actorId } })
  await tx.providerProfile.update({ where: { id: profileId }, data: { readinessStatus: readiness.status, selectabilityStatus: wasBlocked ? 'BLOCKED' : selectability.status } })
  if (!eligible) return { eligible, reasons: assessment.reasons }
  const payload = {
    policy: ORGANIZATION_ADMISSION_POLICY, schemaVersion: 3, providerProfileId: profileId, sourceVersion,
    capabilities: profile.capabilities.map(({ revisions: [r] }) => ({ serviceCode: r.serviceTerm!.code, specialismCode: r.specialismTerm?.code ?? null, deliveryModes: [], verificationLevel: 'SELF_DECLARED' })),
    sectors: profile.sectorExperiences.map(({ revisions: [r] }) => ({ sectorCode: r.sectorTerm.code, verificationLevel: 'SELF_DECLARED' })),
    workAreas: profile.workAreas.map(({ revisions: [r] }) => ({ regionCode: r.regionTerm.code, verificationLevel: 'SELF_DECLARED' })),
  }
  const sha256 = hashProviderJson(payload as CanonicalValue).sha256
  const projection = await tx.trustedProviderProjection.create({ data: { providerProfileId: profileId, sourceVersion, readinessAssessmentId: readiness.id, selectabilityAssessmentId: selectability.id, schemaVersion: 3, canonicalizationVersion: 'WORKMATCHR-CJ-1', payload, sha256, validFrom: at, validUntil: new Date(Math.min(new Date('9999-12-31T23:59:59.999Z').getTime(), ...assessment.boundaries.filter(date => date > at).map(date => date.getTime()))), createdByUserId: actorId } })
  return { eligible, reasons: [], projectionId: projection.id }
}
