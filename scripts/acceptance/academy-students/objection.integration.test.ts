import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { AddressInfo } from 'node:net'
import { resolve } from 'node:path'
import { PrismaPg } from '@prisma/adapter-pg'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { PrismaClient } from '@/generated/prisma/client'
import { completeLearningChapterAction, finishLearningBlockAction } from '@/app/e-learnings/actions'
import { savePilotFeedback } from '@/app/e-learnings/pilot/feedback'
import { objectToPilotMeasurement } from '@/app/e-learnings/pilot/objection'
import { recordPilotObservation } from '@/app/e-learnings/pilot/time'
import { PilotResults } from '@/components/learning/pilot-results'
import { createAcademyDefinition } from '@/lib/learning/academy-course-definition'
import { canMeasureEnrollment } from '@/lib/learning/academy-measurement-policy'
import { findAcademyEnrollment } from '@/lib/learning/academy-course-service'
import { startFinalExamAttempt, saveFinalExamAnswer, submitFinalExamAttempt } from '@/lib/learning/learning-final-exam-service'
import { ensureCertificateForPassedExam, getOwnedLearningCertificate, getPublicLearningCertificate } from '@/lib/learning/learning-certificate-service'

let actor: string
let db: PrismaClient
vi.mock('@/lib/prisma', () => ({ getPrisma: () => db }))
vi.mock('@/lib/authorization', () => ({
  requireUser: async () => ({ id: actor }), getCurrentUser: async () => ({ id: actor }),
}))

async function financialHistory() {
  return Promise.all([db.financialPurchase.findMany(), db.financialPaymentEvent.findMany(),
    db.financialInvoice.findMany(), db.financialRefund.findMany(), db.financialEvent.findMany(),
    db.financialJorttSync.findMany(), db.creditTransaction.findMany()])
}

it('stops identifiable pilot measurements after objection while a paid learner finishes the course', async () => {
  const localRequire = createRequire(resolve('package.json'))
  const { PGlite } = localRequire('@electric-sql/pglite') as typeof import('@electric-sql/pglite')
  const { PGLiteSocketServer } = localRequire('@electric-sql/pglite-socket') as typeof import('@electric-sql/pglite-socket')
  const pg = await PGlite.create()
  const server = new PGLiteSocketServer({ db: pg, host: '127.0.0.1', port: 0 })
  await server.start()
  const port = (server as unknown as { server: { address(): AddressInfo } }).server.address().port
  db = new PrismaClient({ adapter: new PrismaPg({ host: '127.0.0.1', port, user: 'postgres', database: 'postgres', ssl: false, max: 1 }) })
  try {
    vi.stubEnv('VERCEL', undefined)
    vi.stubEnv('VERCEL_ENV', undefined)
    vi.stubEnv('DATABASE_URL', 'postgresql://academy_content_editor@127.0.0.1:' + port + '/workmatchr_learning_1_1')
    vi.stubEnv('LEARNING_RUNTIME_ENABLED', 'true')
    vi.stubEnv('ACADEMY_STUDENT_PILOT_ENABLED', 'true')
    vi.stubEnv('ACADEMY_PAID_PILOT', 'synthetic')
    vi.stubEnv('MOLLIE_API_KEY', 'test_synthetic')
    const ddl = execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'diff',
      '--from-empty', '--to-schema', 'prisma/schema.prisma', '--script'], { encoding: 'utf8', maxBuffer: 3_000_000 })
    const oldSchema = ddl.replace(/^.*"measurementObjectedAt" TIMESTAMPTZ\(3\),\r?\n/m, '')
    expect(oldSchema).not.toBe(ddl)
    await pg.exec(oldSchema)
    await pg.exec(readFileSync('prisma/migrations/20261112140000_academy_measurement_objection/migration.sql', 'utf8'))
    const now = new Date()
    const future = new Date(now.getTime() + 86_400_000)
    const student = await db.user.create({ data: { email: 'student@example.invalid', displayName: 'V6-proefcursist', status: 'ACTIVE', emailVerified: true } })
    const platform = await db.organization.create({ data: { name: 'Testplatform', status: 'ACTIVE', systemKey: 'WORKMATCHR_PLATFORM', organizationType: 'PLATFORM_OPERATOR' } })
    async function admin(role: 'OWNER' | 'MEMBER') {
      return db.user.create({ data: { email: role.toLowerCase() + '@example.invalid', platformRole: 'ADMIN', status: 'ACTIVE', memberships: { create: { role, status: 'ACTIVE', organizationId: platform.id } } } })
    }
    const owner = await admin('OWNER')
    const auditor = await admin('MEMBER')
    await db.learningProfile.create({ data: { userId: student.id, firstName: 'Synthetische', lastName: 'Cursist' } })
    const course = await db.learningCourse.create({ data: { code: 'WL-001', slug: 'v6-proef', title: 'V6-proef', description: 'Synthetisch', status: 'PUBLISHED' } })
    const base = createAcademyDefinition({ ...course, subtitle: '' })
    const examSettings = { ...base.exam, questionCount: 1, passingScore: 1, passingPercentage: 100 }
    const version = await db.learningCourseVersion.create({ data: { courseId: course.id, version: '1.2-r07', status: 'PUBLISHED',
      sourceMetadata: { academy: { ...base, schemaVersion: 2, chapterCount: 1, exam: examSettings, certificateTemplateVersion: 'ACADEMY-CERT-2.0' }, authoring: { content: { management: { certificate: 'STANDARD' } } } } } })
    const chapter = await db.learningChapter.create({ data: { courseVersionId: version.id, title: 'Proef', slug: 'proef', position: 1, estimatedMinutes: 5 } })
    const blocks = await Promise.all([1, 2].map(position => db.learningContentBlock.create({ data: { chapterId: chapter.id, position, type: 'TEXT', data: { text: 'Proef' } } })))
    const question = await db.learningQuestion.create({ data: { code: 'PROEF-01', knowledgeArea: 'Proef', learningObjective: 'Herkennen', type: 'SINGLE_CHOICE',
      questionText: 'Kies A', correctAnswer: ['A'], explanation: 'Proef', status: 'PUBLISHED',
      options: { create: ['A', 'B'].map((value, i) => ({ position: i+1, value, text: value, isCorrect: i === 0 })) } } })
    const exam = await db.learningExam.create({ data: { courseId: course.id, code: examSettings.code, title: 'Proeftoets' } })
    await db.learningExamVersion.create({ data: { examId: exam.id, courseId: course.id, courseVersionId: version.id, version: 'V6-1', status: 'PUBLISHED',
      questionCount: 1, maxScore: 1, passingScore: 1, passingPercentage: 100,
      questions: { create: { questionId: question.id, position: 1, code: 'E01', chapterNumber: 1, cognitiveLevel: 'A' } } } })
    const enrollment = await db.learningEnrollment.create({ data: { courseVersionId: version.id, userId: student.id, status: 'IN_PROGRESS', startedAt: now, accessExpiresAt: future } })
    const code = await db.discountCode.create({ data: { code: 'V6-PROEF', validFrom: now, percentageBps: 9900, createdByUserId: owner.id, applicablePackageSkus: ['WL-001'] } })
    const grant = await db.learningPilotAssignment.create({ data: { userId: student.id, enrollmentId: enrollment.id, courseVersionId: version.id, paidSlot: 1,
      discountCodeId: code.id, cohortEndsAt: future, redeemedAt: now, regularGrossCents: 14900 } })
    const amounts = { packageSku: 'WL-001', packageLabel: 'Proef', credits: 0, baseAmountCents: 14900, packageDiscountCents: 0, proDiscountCents: 0,
      discountCodeDiscountCents: 14751, amountExclVatCents: 149, vatRateBps: 0, vatAmountCents: 0, amountInclVatCents: 149, currency: 'EUR', molliePaymentId: 'tr_v6_synthetic' }
    const purchase = await db.financialPurchase.create({ data: { ...amounts, createdByUserId: student.id, discountCodeId: code.id, kind: 'ACADEMY_COURSE',
      status: 'PAID', paidAt: now, idempotencyKey: 'V6-purchase', billingOrganizationName: 'Test', billingAddressLine: 'Proef', billingPostalCode: '0000XX', billingCity: 'Test', billingCountryCode: 'NL' } })
    await db.financialPaymentEvent.create({ data: { purchaseId: purchase.id, molliePaymentId: amounts.molliePaymentId, status: 'PAID', currency: 'EUR', amountCents: 149, payloadFingerprint: 'a'.repeat(64), idempotencyKey: 'V6-payment' } })
    await db.financialInvoice.create({ data: { ...amounts, purchaseId: purchase.id, invoiceNumber: 'V6-1', sequenceNumber: 1, issuedAt: now, sellerLegalName: 'Test', sellerTradeName: 'Test', sellerAddressLine: 'Proef', sellerPostalCode: '0000XX', sellerCity: 'Test', sellerCountryCode: 'NL', sellerKvKNumber: '00000000', sellerVatId: '', customerOrganizationName: 'Test', customerAddressLine: 'Proef', customerPostalCode: '0000XX', customerCity: 'Test', customerCountryCode: 'NL' } })
    const history = await financialHistory()
    const report = async () => renderToStaticMarkup(await PilotResults({ versionId: version.id, chapterCount: 1 }))
    const observation = { enrollment: enrollment.id, clock: randomUUID(), target: blocks[0].id, exam: false, pause: false }
    const fields = new FormData()
    fields.set('grant', grant.id)
    fields.set('minutes', '17')
    for (const key of ['inhoud','niveau','bediening','fouten','toets']) fields.set(key, 'Geen opmerkingen')
    const readGrant = () => db.learningPilotAssignment.findUniqueOrThrow({ where: { id: grant.id }, include: { durations: true } })
    actor = student.id
    expect(await canMeasureEnrollment(enrollment.id, actor)).toBe(true)
    expect(await finishLearningBlockAction(blocks[0].id)).toMatchObject({ ok: true })
    await recordPilotObservation(observation)
    await recordPilotObservation(observation)
    await expect(savePilotFeedback(fields)).rejects.toThrow('NEXT_REDIRECT')
    expect((await readGrant()).durations[0].activeMs).toBeGreaterThan(0)
    actor = owner.id
    expect(await report()).toContain('17 min')
    actor = auditor.id
    await expect(report()).rejects.toThrow('Platformbeheer')
    await expect(objectToPilotMeasurement(fields)).rejects.toThrow('NEXT_REDIRECT')
    expect((await readGrant()).measurementObjectedAt).toBeNull()
    actor = student.id
    await expect(objectToPilotMeasurement(fields)).rejects.toThrow('NEXT_REDIRECT')
    const stopped = await readGrant()
    expect(stopped.measurementObjectedAt).toBeInstanceOf(Date)
    expect(await canMeasureEnrollment(enrollment.id, actor)).toBe(false)
    await expect(objectToPilotMeasurement(fields)).rejects.toThrow('NEXT_REDIRECT')
    await recordPilotObservation({ ...observation, pause: true })
    fields.set('minutes', '99')
    await expect(savePilotFeedback(fields)).rejects.toMatchObject({ digest: expect.stringContaining('/e-learnings/pilot;') })
    actor = auditor.id
    await expect(report()).rejects.toThrow('Platformbeheer')
    actor = owner.id
    const restricted = await report()
    expect(restricted).not.toContain('V6-proefcursist')
    expect(restricted).not.toContain('17 min')
    actor = student.id
    expect((await findAcademyEnrollment(actor, { courseVersionId: version.id }))?.enrollment.id).toBe(enrollment.id)
    const progress = () => db.learningChapterProgress.findUniqueOrThrow({ where: { enrollmentId_chapterId: { enrollmentId: enrollment.id, chapterId: chapter.id } } })
    expect((await progress()).progressPercentage).toBe(50)
    await recordPilotObservation({ ...observation, target: blocks[1].id })
    expect(await finishLearningBlockAction(blocks[1].id)).toMatchObject({ ok: true })
    expect(await completeLearningChapterAction(chapter.id)).toMatchObject({ ok: true })
    expect((await progress()).progressPercentage).toBe(100)
    const attempt = await startFinalExamAttempt(actor, course.slug, version.id)
    await recordPilotObservation({ ...observation, target: attempt.id, exam: true })
    await saveFinalExamAnswer(actor, attempt.id, question.id, 'A')
    expect(await submitFinalExamAttempt(actor, attempt.id)).toMatchObject({ score: 1, passed: true })
    const { certificate } = await ensureCertificateForPassedExam(actor, course.code, version.id)
    expect(certificate).toBeTruthy()
    expect(await getOwnedLearningCertificate(actor, certificate!.id)).toMatchObject({ status: 'ACTIVE' })
    expect(await getOwnedLearningCertificate(auditor.id, certificate!.id)).toBeNull()
    expect(await getPublicLearningCertificate(certificate!.certificateNumber)).toMatchObject({ status: 'ACTIVE' })
    expect(await readGrant()).toEqual(stopped)
    expect(await financialHistory()).toEqual(history)
  } finally {
    await db.$disconnect()
    await server.stop()
    await pg.close()
    vi.unstubAllEnvs()
  }
}, 120_000)
