import { Prisma } from '@/generated/prisma/client'
import { canonicalAcademyContent } from './academy-import-service'
import type { AcademyCourseBundle } from './academy-content-standard'

// Only an owned, unused working draft is passed here under the course lock.
// Question identities, version links and assessment norms remain fixed.
const identity = (q: AcademyCourseBundle['examQuestions'][number]) => ({ code: q.code, version: q.version, chapterNumber: q.chapterNumber })
function structure(bundle: AcademyCourseBundle) {
  return { ...bundle, description: '', definition: { ...bundle.definition, title: '', subtitle: '' },
    examQuestions: bundle.examQuestions.map(identity), retentionQuestions: bundle.retentionQuestions.map(identity),
    chapters: bundle.chapters.map(chapter => ({ ...chapter, title: '', estimatedMinutes: 0, objectives: [], questions: chapter.questions.map(identity),
      blocks: chapter.blocks.map(block => ({ ...block, type: block.questionCode ? 'QUESTION' : block.type, data: {} })),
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
      await tx.learningContentBlock.update({ where: { id: block.id }, data: { type: content.blocks[at].type, data: content.blocks[at].data as Prisma.InputJsonValue } })
    }
  }
  const all = (b: AcademyCourseBundle) => [...b.chapters.flatMap(c => c.questions), ...b.examQuestions, ...b.retentionQuestions]
  const before = all(previous)
  for (const q of all(next)) {
    if (canonicalAcademyContent(q) === canonicalAcademyContent(before.find(old => old.code === q.code))) continue
    const stored = await tx.learningQuestion.findUniqueOrThrow({ where: { code_version: { code: q.code, version: q.version } }, include: {
      contentBlocks: { select: { chapter: { select: { courseVersionId: true } } } },
      examMappings: { select: { examVersion: { select: { courseVersionId: true } }, _count: { select: { answers: true } } } },
      retentionMetadata: { include: { _count: { select: { weeklyAssignments: true, annualAssignments: true } } } },
      _count: { select: { attempts: true } },
    } })
    if (stored.status !== 'DRAFT' || stored._count.attempts || stored.contentBlocks.some(b => b.chapter.courseVersionId !== id)
      || stored.examMappings.some(m => m.examVersion.courseVersionId !== id || m._count.answers)
      || (stored.retentionMetadata && (stored.retentionMetadata.bankVersion !== next.definition.retention.bankVersion || stored.retentionMetadata.status !== 'DRAFT' || stored.retentionMetadata._count.weeklyAssignments || stored.retentionMetadata._count.annualAssignments))) throw Error('DRAFT_HAS_ENROLLMENTS')
    // No learner references exist. Replace only this draft's option projection.
    await tx.learningQuestionOption.deleteMany({ where: { questionId: stored.id } })
    await tx.learningQuestion.update({ where: { id: stored.id }, data: {
      knowledgeArea: q.knowledgeAreas[0], learningObjective: q.learningObjective, type: q.type, difficulty: q.difficulty,
      questionText: q.questionText, explanation: q.explanation, correctAnswer: q.correctAnswer,
      options: { create: q.options.map((o, i) => ({ ...o, position: i + 1 })) },
    } })
    await tx.learningExamQuestion.updateMany({ where: { questionId: stored.id, examVersion: { courseVersionId: id } }, data: { cognitiveLevel: q.cognitiveLevel, knowledgeAreas: q.knowledgeAreas, isCritical: q.criticalConcept } })
    if (stored.retentionMetadata) await tx.learningRetentionQuestion.update({ where: { id: stored.retentionMetadata.id }, data: {
      cognitiveLevel: q.cognitiveLevel, criticalConcept: q.criticalConcept, legalReviewRequired: q.legalReviewRequired, correctFeedback: q.explanation, incorrectFeedback: q.explanation,
    } })
  }

}
