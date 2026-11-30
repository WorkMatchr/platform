import { describe, it, expect, vi } from 'vitest'
import { assessOrganizationAdmission } from './organization-admission'
const at = new Date('2026-11-29T12:00:00Z')
const term = { id: 'term', code: 'HVK', isActive: true, version: { status: 'PUBLISHED' } }
function fixture() {
 const profile = { id: 'provider', version: 1, lifecycleStatus: 'DRAFT', platformQualificationStatus: 'NOT_ASSESSED', selectabilityStatus: 'NOT_SELECTABLE', organization: { name: 'Synthetisch bedrijf', chamberOfCommerceNumber: '12345678', status: 'ACTIVE', systemKey: null, organizationType: 'PROVIDER', memberships: [{ id: 'verified-owner' }] }, blocks: [] as { id: string }[], qualificationDecisions: [] as unknown[], capabilities: [{ id: 'capability', qualificationDecisions: [], revisions: [{ serviceTermId: 'service', serviceTerm: term, specialismTermId: 'specialism', specialismTerm: term, validFrom: null, validUntil: null }] }], sectorExperiences: [{ revisions: [{ sectorTerm: term }] }], workAreas: [{ revisions: [{ regionTerm: term, maxTravelDistanceKm: 0 }] }], termAcceptances: [] as { documentVersionId: string }[] }
 const tx = { providerProfile: { findFirst: vi.fn().mockResolvedValue(profile) }, providerCapabilityRequirementConfig: { findFirst: vi.fn().mockResolvedValue(null) }, providerTermDocumentVersion: { findMany: vi.fn().mockResolvedValue([]) } }
 return { profile, tx, assess: () => assessOrganizationAdmission(tx as never, profile.id, at) }
}
describe('organization onboarding admission', () => {
 it.each(['Nieuw bedrijf', 'Synthetische Postvis', 'Synthetische Feenstra.Bakker'])('accepts %s with four sections, without general dossier or personnel', async name => { const f = fixture(); f.profile.organization.name = name; expect((await f.assess()).reasons).toEqual([]) })
 it.each(['SUSPENDED', 'ARCHIVED', 'PENDING'])('refuses organization %s', async status => { const f = fixture(); f.profile.organization.status = status; expect((await f.assess()).reasons).toContain('ORGANIZATION_UNAVAILABLE') })
 it('requires an active verified manager', async () => { const f = fixture(); f.profile.organization.memberships = []; expect((await f.assess()).reasons).toContain('VERIFIED_ORGANIZATION_MANAGER_REQUIRED'); expect(f.tx.providerProfile.findFirst.mock.calls[0][0].include.organization.include.memberships.where.user).toMatchObject({ status: 'ACTIVE', emailVerified: true, accountType: 'PROFESSIONAL' }) })
 it('retains active blocks', async () => { const f = fixture(); f.profile.blocks.push({ id: 'block' }); expect((await f.assess()).reasons).toContain('PROVIDER_BLOCKED') })
 it.each(['REJECTED', 'SUSPENDED', 'EXPIRED'])('retains explicit qualification restriction %s', async status => { const f = fixture(); f.profile.platformQualificationStatus = status; expect((await f.assess()).reasons).toContain('PROVIDER_BLOCKED') })
 it('requires all four sections', async () => { const f = fixture(); f.profile.organization.name = ''; f.profile.capabilities = []; f.profile.sectorExperiences = []; f.profile.workAreas = []; expect((await f.assess()).reasons).toEqual(['ORGANIZATION_INCOMPLETE','SECTORS_REQUIRED','SERVICES_REQUIRED','WORK_AREAS_REQUIRED']) })
 it('does not interpret historical zero travel distance as exclusion', async () => { const f = fixture(); expect((await f.assess()).reasons).toEqual([]) })
 it('retains separately required service qualification', async () => { const f = fixture(); f.tx.providerCapabilityRequirementConfig.findFirst.mockResolvedValue({ requirements: [{ serviceTermId: 'service', specialismTermId: null, isRequired: true, requiresProfessionalLiability: false }] }); expect((await f.assess()).reasons).toContain('SERVICE_REQUIREMENT_PENDING') })
 it('loads the published requirements only once for many capabilities', async () => {
  const f = fixture(); f.profile.capabilities = Array.from({ length: 20 }, (_, i) => ({ ...f.profile.capabilities[0], id: `cap-${i}` }))
  expect((await f.assess()).reasons).toEqual([])
  expect(f.tx.providerCapabilityRequirementConfig.findFirst).toHaveBeenCalledTimes(1)
 })
 it('does not apply another service or specialism requirement', async () => {
  const f = fixture(); f.tx.providerCapabilityRequirementConfig.findFirst.mockResolvedValue({ requirements: [
   { serviceTermId: 'other-service', specialismTermId: null, isRequired: true },
   { serviceTermId: 'service', specialismTermId: 'other-specialism', isRequired: true },
  ] }); expect((await f.assess()).reasons).toEqual([])
 })
 it('retains a matching specialism requirement', async () => {
  const f = fixture(); f.tx.providerCapabilityRequirementConfig.findFirst.mockResolvedValue({ requirements: [{ serviceTermId: 'service', specialismTermId: 'specialism', isRequired: true }] })
  expect((await f.assess()).reasons).toContain('SERVICE_REQUIREMENT_PENDING')
 })
 it('requires applicable terms, without inventing absent terms', async () => { const f = fixture(); f.tx.providerTermDocumentVersion.findMany.mockResolvedValue([{ id: 'terms' }]); expect((await f.assess()).reasons).toContain('TERMS_REQUIRED'); f.profile.termAcceptances.push({ documentVersionId: 'terms' }); expect((await f.assess()).reasons).toEqual([]) })
 it('fails closed on database errors', async () => { const f = fixture(); f.tx.providerProfile.findFirst.mockRejectedValue(new Error('synthetic database outage')); await expect(f.assess()).rejects.toThrow('synthetic database outage') })
})
