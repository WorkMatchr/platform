import 'server-only'
import { randomBytes } from 'node:crypto'
import { Prisma } from '@/generated/prisma/client'
import { getPrisma } from '@/lib/prisma'
import { certificateDesignForIssue } from './certificate-design-issue'
import { PARTICIPATION_TEMPLATE } from './participation-document'
import { standardCertificateDesign } from './certificate-design-contract'
import { certificateDesignChecksum } from './certificate-design-pdf'

export { LEARNING_CERTIFICATE_TEMPLATE_VERSION } from './learning-certificate-template'
const COURSE_CODE = 'WL-001'

function newCertificateNumber(issuedAt: Date, courseCode: string) {
  return `WM-${courseCode === 'WL-001' ? 'RIE' : 'ACA'}-${issuedAt.getUTCFullYear()}-${randomBytes(12).toString('hex').toUpperCase()}`
}

export async function ensureCertificateForPassedExam(userId: string, courseCode = COURSE_CODE, courseVersionId?: string) {
  const db = getPrisma()
  const eligibility = await db.learningExamAttempt.findFirst({
    where: {
      userId, courseVersionId, status: 'SUBMITTED', passed: true, submittedAt: { not: null },
      examVersion: { exam: { code: `${courseCode}-FINAL`, course: { code: courseCode } } },
    },
    orderBy: [{ submittedAt: 'asc' }, { attemptNumber: 'asc' }, { id: 'asc' }],
    select: {
      id: true, userId: true, enrollmentId: true, courseVersionId: true, examVersionId: true, submittedAt: true,
      examVersion: {
        select: {
          version: true,
          courseVersion: {
            select: {
              version: true, sourceMetadata: true,
              course: { select: { id: true, code: true, title: true, slug: true } },
            },
          },
        },
      },
    },
  })
  if (!eligibility || eligibility.examVersion.courseVersion.course.code !== courseCode) return { certificate: null, needsName: false }
  const [completedChapters, expectedChapters] = await Promise.all([
    db.learningChapterProgress.count({ where: { enrollmentId: eligibility.enrollmentId, courseVersionId: eligibility.courseVersionId, status: 'COMPLETED' } }),
    db.learningChapter.count({ where: { courseVersionId: eligibility.courseVersionId } }),
  ])
  if (expectedChapters < 1 || completedChapters !== expectedChapters) return { certificate: null, needsName: false }

  const existing = await db.learningCertificate.findUnique({ where: { courseId_userId: { courseId: eligibility.examVersion.courseVersion.course.id, userId } } })
  if (existing) return { certificate: existing.enrollmentId === eligibility.enrollmentId ? existing : null, needsName: false }

  const profile = await db.learningProfile.findUnique({ where: { userId }, select: { firstName: true, lastName: true } })
  const firstName = profile?.firstName?.trim() ?? ''
  const lastName = profile?.lastName?.trim() ?? ''
  if (!firstName || !lastName) return { certificate: null, needsName: true }

  try {
    const certificate = await db.$transaction(async (transaction) => {
      const current = await transaction.learningCertificate.findUnique({ where: { courseId_userId: { courseId: eligibility.examVersion.courseVersion.course.id, userId } } })
      if (current) return current.enrollmentId === eligibility.enrollmentId ? current : null
      const meta = eligibility.examVersion.courseVersion.sourceMetadata
      const authored = meta && typeof meta === 'object' && !Array.isArray(meta) ? meta.authoring : null
      const content = authored && typeof authored === 'object' && !Array.isArray(authored) ? authored.content : null
      const management = content && typeof content === 'object' && !Array.isArray(content) ? content.management : null
      const choice = management && typeof management === 'object' && !Array.isArray(management) ? management.certificate : null
      const design = choice === 'STANDARD' ? null : await certificateDesignForIssue(transaction, eligibility.examVersion.courseVersion.course.id, courseCode, choice === 'COURSE_DESIGN')
      if (choice === 'COURSE_DESIGN' && !design) throw Error('CERTIFICATE_DESIGN_NOT_APPROVED')
      // Old custom designs must be explicitly updated/reviewed before future issuance.
      if (design && !design.definition.elements.some(e => e.kind === 'text' && e.text.trim().toLocaleUpperCase('nl') === 'BEWIJS VAN DEELNAME')) throw Error('CERTIFICATE_DESIGN_NOT_APPROVED')
      const participationDesign = design ?? { courseCode, definition: standardCertificateDesign, checksum: certificateDesignChecksum(standardCertificateDesign) }
      const created = await transaction.learningCertificate.create({
        data: {
          userId,
          courseId: eligibility.examVersion.courseVersion.course.id,
          enrollmentId: eligibility.enrollmentId,
          examAttemptId: eligibility.id,
          certificateNumber: newCertificateNumber(eligibility.submittedAt!, courseCode),
          firstName,
          lastName,
          courseTitle: eligibility.examVersion.courseVersion.course.title,
          courseVersion: eligibility.examVersion.courseVersion.version,
          examVersion: eligibility.examVersion.version,
          designSnapshot: participationDesign as Prisma.InputJsonValue,
          templateVersion: PARTICIPATION_TEMPLATE,
          issuedAt: eligibility.submittedAt!,
        },
      })
      const eventId = `LEARNING_CERTIFICATE_ISSUED:${created.id}`
      await transaction.notificationOutbox.upsert({
        where: { idempotencyKey: `EMAIL:${userId}:${eventId}` },
        create: {
          eventId, channel: 'EMAIL', recipientUserId: userId, templateKey: 'LEARNING_CERTIFICATE_ISSUED',
          payload: { certificateId: created.id } as Prisma.InputJsonValue,
          idempotencyKey: `EMAIL:${userId}:${eventId}`,
        },
        update: {},
      })
      return created
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
    return { certificate, needsName: false }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) {
      const certificate = await db.learningCertificate.findUnique({ where: { courseId_userId: { courseId: eligibility.examVersion.courseVersion.course.id, userId } } })
      if (certificate) return { certificate: certificate.enrollmentId === eligibility.enrollmentId ? certificate : null, needsName: false }
    }
    throw error
  }
}

export async function getMyLearningCertificate(userId: string, courseCode = COURSE_CODE, courseVersionId?: string) {
  return getPrisma().learningCertificate.findFirst({
    where: { userId, enrollment: { courseVersionId }, course: { code: courseCode }, status: 'ACTIVE' },
    select: { id: true, certificateNumber: true, firstName: true, lastName: true, courseTitle: true, issuedAt: true, status: true, templateVersion: true },
  })
}

export async function getOwnedLearningCertificate(userId: string, certificateId: string) {
  return getPrisma().learningCertificate.findFirst({ where: { id: certificateId, userId, status: 'ACTIVE' } })
}

export async function getPublicLearningCertificate(certificateNumber: string) {
  const canonical = certificateNumber.toUpperCase()
  if (!/^WM-(?:RIE|ACA)-\d{4}-[0-9A-F]{24}$/.test(canonical)) return null
  return getPrisma().learningCertificate.findUnique({
    where: { certificateNumber: canonical },
    select: { certificateNumber: true, firstName: true, lastName: true, courseTitle: true, issuedAt: true, status: true, templateVersion: true },
  })
}

export async function saveLearningCertificateName(userId: string, firstName: string, lastName: string, courseCode = COURSE_CODE, courseVersionId?: string) {
  const eligibility = await ensureCertificateForPassedExam(userId, courseCode, courseVersionId)
  if (!eligibility.needsName) return eligibility
  const data = { firstName: firstName.trim(), lastName: lastName.trim() }
  if (!data.firstName || !data.lastName || data.firstName.length > 100 || data.lastName.length > 100) throw new Error('CERTIFICATE_NAME_INVALID')
  await getPrisma().learningProfile.upsert({ where: { userId }, create: { userId, ...data }, update: data })
  return ensureCertificateForPassedExam(userId, courseCode, courseVersionId)
}
