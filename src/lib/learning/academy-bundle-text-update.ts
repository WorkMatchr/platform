import { Prisma } from '@/generated/prisma/client'
import { canonicalAcademyContent } from './academy-import-service'
import type { AcademyCourseBundle } from './academy-content-standard'

// Text edits stay on the working draft. Changing question/version identities or
// assessment structure still requires the existing explicit new-version route.
function structure(bundle: AcademyCourseBundle) {
  return { ...bundle, description: '', definition: { ...bundle.definition, title: '', subtitle: '' },
    chapters: bundle.chapters.map(chapter => ({ ...chapter, title: '', estimatedMinutes: 0, objectives: [],
      blocks: chapter.blocks.map(block => ({ ...block, data: {} })),
    })),
  }
}

export async function updateBundleDraftText(tx: Prisma.TransactionClient, id: string, previous: AcademyCourseBundle, next: AcademyCourseBundle) {
  if (canonicalAcademyContent(structure(previous)) !== canonicalAcademyContent(structure(next))) throw Error('DRAFT_STRUCTURE_REQUIRES_NEW_VERSION')
  if (await tx.learningEnrollment.count({ where: { courseVersionId: id } })
    || await tx.learningPilotAssignment.count({ where: { courseVersionId: id } })
    || await tx.learningRetentionParticipation.count({ where: { courseVersionId: id } })) throw Error('DRAFT_HAS_ENROLLMENTS')
  const chapters = await tx.learningChapter.findMany({ where: { courseVersionId: id }, orderBy: { position: 'asc' }, include: { contentBlocks: { orderBy: { position: 'asc' } } } })
  for (const [index, chapter] of chapters.entries()) {
    const content = next.chapters[index]
    await tx.learningChapter.update({ where: { id: chapter.id }, data: { title: content.title, estimatedMinutes: content.estimatedMinutes } })
    for (const [at, block] of chapter.contentBlocks.entries()) {
      await tx.learningContentBlock.update({ where: { id: block.id }, data: { data: content.blocks[at].data as Prisma.InputJsonValue } })
    }
  }
}
