import { expect, it } from 'vitest'
import { internalReleaseSequence, parseInternalReview, qualityChecks } from './academy-internal-review'
const evidence = { model: 'INTERNAL_QUALITY_V1', decision: 'AKKOORD', checks: Object.fromEntries(Object.keys(qualityChecks).map(key => [key, true])) }
it.each(Object.keys(qualityChecks))('requires actual quality check %s without substituting external approvals', key => {
  expect(() => parseInternalReview({ ...evidence, checks: { ...evidence.checks, [key]: false } })).toThrow('INTERNAL_APPROVALS_REQUIRED')
})
it('rejects missing, rejected, forged actor and old form submissions', () => {
  for (const input of [undefined, {}, { ...evidence, decision: 'HERZIEN' }, { ...evidence, recordedBy: 'forged' }, { content: {}, legal: {}, assessment: {}, confirmed: true }]) expect(() => parseInternalReview(input)).toThrow()
})
it('accepts complete internal review and preserves old current release evidence without reinterpreting it', () => {
  expect(parseInternalReview(evidence)).toEqual(evidence)
  const legacy = { content: { reviewer: 'Historical reviewer' }, legal: {}, assessment: {}, confirmed: true }
  for (const proof of [evidence, legacy]) {
    const authoring = { state: 'APPROVED', hash: 'saved', internalRelease: { sequence: 2, hash: 'saved', evidence: proof } }
    expect(internalReleaseSequence({ authoring })).toBe(2)
    expect(internalReleaseSequence({ authoring: { ...authoring, hash: 'changed' } })).toBe(0)
    expect(internalReleaseSequence({ authoring: { ...authoring, removedAt: '2026-11-18' } })).toBe(0)
    expect(internalReleaseSequence({ authoring: { ...authoring, state: 'DRAFT' } })).toBe(0)
  }
})
