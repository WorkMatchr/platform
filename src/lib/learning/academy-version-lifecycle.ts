import 'server-only'
import { Prisma } from '@/generated/prisma/client'
import { getPrisma } from '@/lib/prisma'
import { authoringMetadata, requireCourseDraftEditor } from './academy-authoring-service'
import { isAcademyBundle } from './academy-bundle-contract'

/** Remove from normal management, without deleting content, relations or audit history. */
export async function removeAcademyDraft(id: string, revision: number, confirmed: boolean) {
  const actor = await requireCourseDraftEditor()
  if (confirmed !== true) throw Error('DRAFT_REMOVAL_CONFIRMATION_REQUIRED')
  return getPrisma().$transaction(async tx => {
    const identity = await tx.learningCourseVersion.findUniqueOrThrow({ where: { id }, select: { course: { select: { code: true } } } })
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`academy-author:${identity.course.code}`},0))::text`
    const version = await tx.learningCourseVersion.findUniqueOrThrow({ where: { id } })
    const meta = authoringMetadata(version.sourceMetadata)
    if (meta.authoring.removedAt) return
    if (!isAcademyBundle(meta.authoring.content) || meta.authoring.mutableDraft !== true || meta.authoring.internalRelease || version.status !== 'DRAFT' || version.publishedAt || !['DRAFT','REVIEW'].includes(meta.authoring.state)) throw Error('SOURCE_OR_RELEASE_PROTECTED')
    if (meta.authoring.revision !== revision) throw Error('STALE_OR_LOCKED_DRAFT')
    const linked = await tx.learningEnrollment.count({ where: { courseVersionId: id } })
      + await tx.learningPilotAssignment.count({ where: { courseVersionId: id } })
      + await tx.learningRetentionParticipation.count({ where: { courseVersionId: id } })
      + await tx.learningCourseVersion.count({ where: { sourceMetadata: { path: ['authoring', 'sourceVersionId'], equals: id } } })
    if (linked) throw Error('DRAFT_HAS_LINKS')
    const next = { ...meta, authoring: { ...meta.authoring, state: 'RETIRED', revision: revision + 1, removedAt: new Date().toISOString(), removedBy: actor.userId } }
    await tx.learningCourseVersion.update({ where: { id }, data: { status: 'RETIRED', sourceMetadata: next as unknown as Prisma.InputJsonValue } })
    await tx.marketplaceAuditEvent.create({ data: { actorUserId: actor.userId, actorRole: 'PLATFORM_ADMIN', entityType: 'LearningCourseVersion', entityId: id, action: 'ACADEMY_DRAFT_REMOVED', metadata: { revision: revision + 1, hash: meta.authoring.hash, method: 'retained-history' } } })
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30000 })
}
