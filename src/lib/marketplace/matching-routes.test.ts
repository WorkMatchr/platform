import { describe, it, expect } from 'vitest'
import { evaluateMatchingRoutes, uniqueOrganizations } from './matching-routes'
const a = { assignmentId: 'a', capabilityCode: 'HVK', sectorCode: 'CARE', regionCode: 'DRENTHE', allowsRemoteWork: false }
const p = (service: string, specialism: string | null, region = 'NATIONWIDE') => ({ providerProfileId: 'p', capabilities: [{ serviceCode: service, specialismCode: specialism, deliveryModes: [] }], sectors: [{ sectorCode: 'CARE' }], workAreas: [{ regionCode: region }] })
describe('one scoped matching process', () => {
  it('finds service-only candidates without inventing expertise', () => expect(evaluateMatchingRoutes(a, 'SAFETY_ADVICE', [], [], p('SAFETY_ADVICE', null)).status).toBe('ELIGIBLE'))
  it('finds a specialism route within pre-authorized capabilities', () => expect(evaluateMatchingRoutes(a, 'SAFETY_ADVICE', ['HVK'], [], p('OTHER', 'HVK')).status).toBe('ELIGIBLE'))
  it('records both routes', () => expect(evaluateMatchingRoutes(a, 'SAFETY_ADVICE', ['HVK'], [], p('SAFETY_ADVICE', 'HVK')).factors.find(f => f.key === 'MATCH_ROUTE')?.explanation).toBe('BOTH'))
  it('never substitutes desired expertise for a hard requirement', () => expect(evaluateMatchingRoutes(a, 'SAFETY_ADVICE', ['HVK'], ['MVK'], p('SAFETY_ADVICE', 'MVK')).exclusionReasons).toContain('VERPLICHTE_DESKUNDIGHEID_ONTBREEKT'))
  it('preserves geographic exclusion', () => expect(evaluateMatchingRoutes(a, 'SAFETY_ADVICE', [], [], p('SAFETY_ADVICE', 'HVK', 'ZEELAND')).status).toBe('EXCLUDED'))
  it('rejects unrelated offerings', () => expect(evaluateMatchingRoutes(a, 'SAFETY_ADVICE', [], [], p('OTHER', 'OTHER')).status).toBe('EXCLUDED'))
  it('deduplicates in ranking order by organization', () => expect(uniqueOrganizations([{ provider: { organizationId: 'one' }, rank: 1 }, { provider: { organizationId: 'one' }, rank: 2 }, { provider: { organizationId: 'two' }, rank: 3 }]).map(x => x.rank)).toEqual([1, 3]))
})
