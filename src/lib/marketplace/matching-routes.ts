import { evaluateMatchingCandidate, type MatchingAssignmentFacts, type MatchingProviderFacts } from './matching-rules'

/** Input capabilities must already be authorized for the exact approved assignment scope. */
export function evaluateMatchingRoutes(assignment: MatchingAssignmentFacts, service: string,
  required: readonly string[], desired: readonly string[], provider: MatchingProviderFacts) {
  const offered = new Set(provider.capabilities.flatMap(c => c.specialismCode ? [c.specialismCode] : []))
  const serviceMatch = provider.capabilities.some(c => c.serviceCode === service)
  const specialismMatch = [assignment.capabilityCode, ...desired].some(code => offered.has(code))
  const recipient = offered.has(assignment.capabilityCode) ? assignment.capabilityCode
    : desired.find(code => offered.has(code)) ?? service
  const result = evaluateMatchingCandidate({ ...assignment, capabilityCode: recipient }, provider)
  const missing = required.filter(code => !offered.has(code))
  if (missing.length || (!serviceMatch && !specialismMatch)) return { ...result,
    status: 'EXCLUDED' as const, scoreNumerator: null, scoreDenominator: null, normalizedScore: null,
    exclusionReasons: [...result.exclusionReasons, ...(missing.length ? ['VERPLICHTE_DESKUNDIGHEID_ONTBREEKT'] : ['DIENST_NIET_AANGEBODEN'])],
  }
  return { ...result, factors: [...result.factors,
    { key: 'MATCH_ROUTE', matched: result.status === 'ELIGIBLE', points: 0, possible: 0,
      explanation: serviceMatch && specialismMatch ? 'BOTH' : serviceMatch ? 'SERVICE' : 'SPECIALISM' },
    { key: recipient === assignment.capabilityCode ? 'PRIMARY_EXPERTISE' : 'ADDITIONAL_EXPERTISE',
      matched: result.status === 'ELIGIBLE', points: 0, possible: 0, explanation: recipient },
  ] }
}

export function uniqueOrganizations<T extends { provider: { organizationId: string } }>(ranked: T[]) {
  const seen = new Set<string>()
  return ranked.filter(candidate => {
    if (seen.has(candidate.provider.organizationId)) return false
    seen.add(candidate.provider.organizationId)
    return true
  })
}
