import { currentApprovedQualificationBasis } from './provider-dossier-service'
import type { Prisma } from '@/generated/prisma/client'
import { requireProfessionalLiability } from './provider-requirements'
import { decisionHistory, qualificationAt } from './provider-effective-qualification'

export const ORGANIZATION_ADMISSION_POLICY = 'ORGANIZATION-ONBOARDING-V3'

/** No general qualification is invented. Explicit adverse decisions and service obligations remain authoritative. */
export async function assessOrganizationAdmission(tx: Prisma.TransactionClient, profileId: string, at = new Date()) {
  const profile = await tx.providerProfile.findFirst({
    where: { id: profileId, archivedAt: null },
    include: {
      organization: { include: { memberships: { where: { status: 'ACTIVE', role: { in: ['OWNER', 'ADMIN'] }, user: { status: 'ACTIVE', emailVerified: true, accountType: 'PROFESSIONAL' } }, select: { id: true } } } },
      blocks: { where: { release: null }, select: { id: true } },
      qualificationDecisions: { ...decisionHistory, where: { scope: 'PLATFORM' } },
      capabilities: { where: { status: 'ACTIVE' }, include: { qualificationDecisions: { ...decisionHistory, select: { ...decisionHistory.select, requirementConfigId: true } }, revisions: { orderBy: { version: 'desc' }, take: 1, include: { serviceTerm: { include: { version: true } }, specialismTerm: { include: { version: true } } } } } },
      sectorExperiences: { where: { status: 'ACTIVE' }, include: { revisions: { orderBy: { version: 'desc' }, take: 1, include: { sectorTerm: { include: { version: true } } } } } },
      workAreas: { where: { status: 'ACTIVE' }, include: { revisions: { orderBy: { version: 'desc' }, take: 1, include: { regionTerm: { include: { version: true } } } } } },
      termAcceptances: { select: { documentVersionId: true } },
    },
  })
  const reasons: string[] = []
  const boundaries: Date[] = []
  if (!profile) return { profile, reasons: ['PROFILE_UNAVAILABLE'], boundaries }
  // One configuration snapshot per assessment, not one query chain per capability.
  const requirementConfig = profile.capabilities.length ? await tx.providerCapabilityRequirementConfig.findFirst({
    where: { status: 'PUBLISHED', effectiveFrom: { lte: at }, OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: at } }] },
    orderBy: { version: 'desc' },
    select: { id: true, effectiveUntil: true, requirements: {
      where: { OR: profile.capabilities.flatMap(({ revisions: [revision] }) => revision?.serviceTermId
        ? [{ serviceTermId: revision.serviceTermId, OR: [{ specialismTermId: null }, { specialismTermId: revision.specialismTermId }] }] : []) },
      select: { serviceTermId: true, specialismTermId: true, isRequired: true, requiresProfessionalLiability: true },
    } },
  }) : null
  let liability: Promise<void> | undefined
  const qualificationBases = new Map<string, ReturnType<typeof currentApprovedQualificationBasis>>()
  const qualificationBasis = (candidateId: string) => {
    if (!qualificationBases.has(candidateId)) qualificationBases.set(candidateId, currentApprovedQualificationBasis(tx, profile.id, candidateId))
    return qualificationBases.get(candidateId)!
  }
  const organization = profile.organization
  if (organization.status !== 'ACTIVE' || organization.systemKey || !['PROVIDER', 'BOTH'].includes(organization.organizationType)) reasons.push('ORGANIZATION_UNAVAILABLE')
  if (!organization.memberships.length) reasons.push('VERIFIED_ORGANIZATION_MANAGER_REQUIRED')
  if (organization.name.trim().length < 2 || !organization.chamberOfCommerceNumber?.trim()) reasons.push('ORGANIZATION_INCOMPLETE')
  if (profile.blocks.length || profile.selectabilityStatus === 'BLOCKED' || ['SUSPENDED', 'REJECTED', 'EXPIRED'].includes(profile.platformQualificationStatus) || ['SUSPENDED', 'REJECTED', 'ARCHIVED'].includes(profile.lifecycleStatus)) reasons.push('PROVIDER_BLOCKED')
  const platform = qualificationAt(profile.qualificationDecisions, profile.id, at)
  if (platform.started && !platform.current) reasons.push('EXISTING_BUSINESS_RESTRICTION')
  if (platform.nextChange) boundaries.push(platform.nextChange)
  if (platform.current?.validUntil) boundaries.push(platform.current.validUntil)
  const validTerm = (term: { isActive: boolean; version: { status: string } } | null) => Boolean(term?.isActive && term.version.status === 'PUBLISHED')
  if (!profile.capabilities.length) reasons.push('SERVICES_REQUIRED')
  for (const capability of profile.capabilities) {
    const revision = capability.revisions[0]
    if (!revision || !validTerm(revision.serviceTerm) || (revision.specialismTermId && !validTerm(revision.specialismTerm))) { reasons.push('SERVICE_CATALOG_INVALID'); continue }
    if ((revision.validFrom && revision.validFrom > at) || (revision.validUntil && revision.validUntil <= at)) reasons.push('SERVICE_EXPIRED')
    if (revision.validUntil) boundaries.push(revision.validUntil)
    const qualification = qualificationAt(capability.qualificationDecisions, profile.id, at)
    if (qualification.started && !qualification.current) reasons.push('EXISTING_SERVICE_RESTRICTION')
    if (qualification.nextChange) boundaries.push(qualification.nextChange)
    if (qualification.current?.validUntil) boundaries.push(qualification.current.validUntil)
    const config = requirementConfig && { ...requirementConfig, requirements: requirementConfig.requirements.filter(requirement =>
      requirement.serviceTermId === revision.serviceTermId && (requirement.specialismTermId === null || requirement.specialismTermId === revision.specialismTermId)) }
    if (config?.effectiveUntil) boundaries.push(config.effectiveUntil)
    if (config?.requirements.some(requirement => requirement.isRequired)) {
      if (!qualification.current || capability.qualificationDecisions.find(decision => decision.id === qualification.current!.id)?.requirementConfigId !== config.id || (qualification.current.dossierCandidateId && !await qualificationBasis(qualification.current.dossierCandidateId))) reasons.push('SERVICE_REQUIREMENT_PENDING')
    }
    if (config?.requirements.some(requirement => requirement.requiresProfessionalLiability)) {
      try { await (liability ??= requireProfessionalLiability(tx, profile.id, at)) } catch (error) {
        if (!(error instanceof Error) || !('code' in error)) throw error
        reasons.push('SERVICE_INSURANCE_REQUIRED')
      }
    }
  }
  if (!profile.sectorExperiences.length || profile.sectorExperiences.some(item => !validTerm(item.revisions[0]?.sectorTerm ?? null))) reasons.push('SECTORS_REQUIRED')
  if (!profile.workAreas.length || profile.workAreas.some(item => !validTerm(item.revisions[0]?.regionTerm ?? null))) reasons.push('WORK_AREAS_REQUIRED')
  const requiredTerms = await tx.providerTermDocumentVersion.findMany({ where: { status: 'ACTIVE', isRequired: true, effectiveFrom: { lte: at }, OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: at } }] }, select: { id: true, effectiveUntil: true } })
  const accepted = new Set(profile.termAcceptances.map(item => item.documentVersionId))
  if (requiredTerms.some(term => !accepted.has(term.id))) reasons.push('TERMS_REQUIRED')
  for (const term of requiredTerms) if (term.effectiveUntil) boundaries.push(term.effectiveUntil)
  return { profile, reasons: [...new Set(reasons)].sort(), boundaries }
}
