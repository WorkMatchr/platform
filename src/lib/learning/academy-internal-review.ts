import { z } from 'zod'

export const qualityChecks = {
  factualAccuracy: 'Feitelijke juistheid gecontroleerd',
  legalCurrency: 'Wettelijke informatie waar relevant juist en actueel',
  comprehensible: 'Lesinhoud begrijpelijk',
  correctAnswers: 'Juiste antwoorden en feedback gecontroleerd',
  alignment: 'Lesstof, leerdoelen en toetsen sluiten op elkaar aan',
  sources: 'Bronverwijzingen gecontroleerd',
} as const
export const internalReviewSchema = z.object({
  model: z.literal('INTERNAL_QUALITY_V1'),
  decision: z.literal('AKKOORD'),
  checks: z.object({ factualAccuracy: z.literal(true), legalCurrency: z.literal(true), comprehensible: z.literal(true), correctAnswers: z.literal(true), alignment: z.literal(true), sources: z.literal(true) }).strict(),
}).strict()
export type InternalReviewEvidence = z.infer<typeof internalReviewSchema>
// Historical three-discipline evidence remains unchanged in stored releases.
type LegacyApproval = { reviewer: string; date: string; reference: string; decision: 'AKKOORD' }
type LegacyReview = { content: LegacyApproval; legal: LegacyApproval; assessment: LegacyApproval; confirmed: true }
export function parseInternalReview(value: unknown) {
  const parsed = internalReviewSchema.safeParse(value)
  if (!parsed.success) throw Error('INTERNAL_APPROVALS_REQUIRED')
  return parsed.data
}
export type InternalRelease = { sequence: number; hash: string; evidence: InternalReviewEvidence | LegacyReview; recordedBy: string; at: string }
export function internalReleaseSequence(metadata: unknown) {
  const a = (metadata as { authoring?: { state?: string; hash?: string; internalRelease?: InternalRelease; removedAt?: string } } | null)?.authoring
  const release = a?.internalRelease
  return a && release && !a.removedAt && a.state === 'APPROVED' && release.hash === a.hash && Number.isSafeInteger(release.sequence) && release.sequence > 0 ? release.sequence : 0
}
