import { z } from 'zod'

const approval = z.object({
  reviewer: z.string().trim().min(3).max(200),
  date: z.iso.date(),
  reference: z.string().trim().min(10).max(500),
  decision: z.literal('AKKOORD'),
}).strict()

// An operator records received human decisions, never an inferred approval.
export const internalReviewSchema = z.object({
  content: approval,
  legal: approval,
  assessment: approval,
  confirmed: z.literal(true),
}).strict()
export type InternalReviewEvidence = z.infer<typeof internalReviewSchema>

export function parseInternalReview(value: unknown) {
  const parsed = internalReviewSchema.safeParse(value)
  if (!parsed.success || [parsed.data.content, parsed.data.legal, parsed.data.assessment].some(r => r.date > new Date().toISOString().slice(0, 10))) throw Error('INTERNAL_APPROVALS_REQUIRED')
  return parsed.data
}

export type InternalRelease = { sequence: number; hash: string; evidence: InternalReviewEvidence; recordedBy: string; at: string }
export function internalReleaseSequence(metadata: unknown) {
  const a = (metadata as { authoring?: { state?: string; hash?: string; internalRelease?: InternalRelease; removedAt?: string } } | null)?.authoring
  const release = a?.internalRelease
  return a && release && !a.removedAt && a.state === 'APPROVED' && release.hash === a.hash && Number.isSafeInteger(release.sequence) && release.sequence > 0 ? release.sequence : 0
}
