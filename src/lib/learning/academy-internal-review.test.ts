import { afterEach, expect, it, vi } from 'vitest'
import { internalReleaseSequence, parseInternalReview } from './academy-internal-review'

const decision = { reviewer: 'Synthetische beoordelaar', date: '2026-11-17', reference: 'SYNTHETISCHE TEST — geen echte aftekening', decision: 'AKKOORD' }
const evidence = { content: decision, legal: decision, assessment: decision, confirmed: true }
afterEach(() => vi.useRealTimers())
it.each([undefined, {}, { ...evidence, confirmed: false }, { ...evidence, legal: { ...decision, decision: 'HERZIEN' } }, { ...evidence, assessment: { ...decision, decision: 'UITSTELLEN' } }, { ...evidence, legal: { ...decision, date: '2099-01-01' } }])('requires explicit received approval in all disciplines: %j', input => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-17T12:00:00Z'))
  expect(() => parseInternalReview(input)).toThrow('INTERNAL_APPROVALS_REQUIRED')
})
it('accepts complete evidence, but never labels stale or removed approval as current', () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-17T12:00:00Z'))
  expect(parseInternalReview(evidence)).toEqual(evidence)
  const authoring = { state: 'APPROVED', hash: 'saved-content', internalRelease: { sequence: 2, hash: 'saved-content', evidence } }
  expect(internalReleaseSequence({ authoring })).toBe(2)
  expect(internalReleaseSequence({ authoring: { ...authoring, hash: 'changed' } })).toBe(0)
  expect(internalReleaseSequence({ authoring: { ...authoring, removedAt: '2026-11-17' } })).toBe(0)
  expect(internalReleaseSequence({ authoring: { ...authoring, state: 'DRAFT' } })).toBe(0)
  expect(internalReleaseSequence({ authoring: { state: 'APPROVED' } })).toBe(0)
})
