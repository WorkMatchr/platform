import { expect, it } from 'vitest'
import { evaluateMatchingCandidate } from './matching-rules'
const provider = { providerProfileId: 'synthetic', capabilities: [{ serviceCode: 'ADVICE', specialismCode: null, deliveryModes: [] }], sectors: [], workAreas: [{ regionCode: 'UTRECHT' }] }
it.each([false, true])('matcht een organisatie zonder leveringsvormen; remote=%s', allowsRemoteWork => {
  expect(evaluateMatchingCandidate({ assignmentId: 'assignment', capabilityCode: 'ADVICE', sectorCode: null, regionCode: 'UTRECHT', allowsRemoteWork }, provider).status).toBe('ELIGIBLE')
})
it('behoudt de regiogrens voor fysieke opdrachten', () => {
  expect(evaluateMatchingCandidate({ assignmentId: 'assignment', capabilityCode: 'ADVICE', sectorCode: null, regionCode: 'ZEELAND', allowsRemoteWork: false }, provider).status).toBe('EXCLUDED')
})
it('ondersteunt Heel Nederland met bestaande geografische code', () => {
  expect(evaluateMatchingCandidate({ assignmentId: 'assignment', capabilityCode: 'ADVICE', sectorCode: null, regionCode: 'ZEELAND', allowsRemoteWork: false }, { ...provider, workAreas: [{ regionCode: 'NATIONWIDE' }] }).status).toBe('ELIGIBLE')
})
