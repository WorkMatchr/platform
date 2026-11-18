import { qualityChecks } from './academy-internal-review'
import { randomUUID } from 'node:crypto'
import { readdir, unlink } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@/generated/prisma/client'
import manifest from './academy-review-transfer-manifest.json'
import { planAcademyReviewTransfer, transferAcademyReviewDrafts } from './academy-review-transfer'
import { readAuthoringVersion, authoringMetadata, requireAuthor, prepareBundleRevision, saveAuthoringCourse, transitionAuthoringCourse } from './academy-authoring-service'
import { assertExistingAcademyBundle } from './academy-import-service'
import { readAcademyCourseIndex } from './academy-course-results'
import { saveCertificateDesign, duplicateCertificateDesign, listCertificateDesigns, transitionCertificateDesign, bindCertificateDesign } from './certificate-design-service'
import { standardCertificateDesign, demoCertificateValues } from './certificate-design-contract'
import { renderCertificateDesign } from './certificate-design-pdf'
import { certificatePreviewPng } from './certificate-design-preview'
import { isLearningRuntimeEnabled } from './learning-runtime-policy'
import { removeAcademyDraft } from './academy-version-lifecycle'

const state = vi.hoisted(() => ({ actor: '' }))
vi.mock('@/lib/authorization', () => ({ getCurrentUser: async () => state.actor ? { id: state.actor } : null, requireUser: async () => { if (!state.actor) throw Error('UNAUTHENTICATED'); return { id: state.actor } } }))
vi.mock('next/navigation', () => ({ redirect: () => { throw Error('ACCESS_DENIED') }, notFound: () => { throw Error('NOT_FOUND') } }))
vi.mock('@/lib/prisma', () => ({ getPrisma: () => db }))
let db: PrismaClient
let owner: string, member: string, outsider: string, admin: string
let sources: Buffer[]
let originalMedia: Set<string>
const mediaDir = '.local-storage/learning-media'

describe.skipIf(process.env.ACADEMY_ADMIN_REPAIR_TEST !== '1')('isolated Academy operator repair', () => {
  beforeAll(async () => {
    const url = new URL(process.env.LEARNING_TEST_DATABASE_URL!)
    if (url.hostname !== '127.0.0.1' || url.username !== 'academy_content_editor' || !/^\/workmatchr_learning_\d+_\d+$/.test(url.pathname)) throw Error('LOCAL_TEST_TARGET_REQUIRED')
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) })
    sources = manifest.files.map(f => execFileSync('git',['show',`${manifest.sourceCommit}:${f.file}`],{maxBuffer:8*1024*1024}))
    originalMedia = new Set(await readdir(mediaDir).catch(() => []))
    const platform = await db.organization.create({ data: { name: 'Synthetisch platform', organizationType: 'PLATFORM_OPERATOR', status: 'ACTIVE', systemKey: 'WORKMATCHR_PLATFORM' } })
    const customer = await db.organization.create({ data: { name: 'Synthetische klant', organizationType: 'CLIENT', status: 'ACTIVE' } })
    const ids = []
    for (const [organizationId, role] of [[platform.id, 'OWNER'], [platform.id, 'MEMBER'], [customer.id, 'OWNER'], [platform.id, 'ADMIN']] as const) {
      const user = await db.user.create({ data: { email: randomUUID() + '@example.invalid', status: 'ACTIVE', platformRole: 'ADMIN' } })
      await db.organizationMembership.create({ data: { userId: user.id, organizationId, role, status: 'ACTIVE' } })
      ids.push(user.id)
    }
    ;[owner, member, outsider, admin] = ids
    state.actor = owner
  })
  afterAll(async () => {
    await db?.$disconnect()
    if (originalMedia) for (const file of await readdir(mediaDir).catch(() => [])) {
      if (!originalMedia.has(file) && /^[a-f0-9]{64}\.webp$/.test(file)) await unlink(mediaDir + '/' + file)
    }
  })
  it('rolls back the entire three-course transfer on an existing conflicting identity', async () => {
    const conflict = await db.learningCourse.create({ data: { code: 'WL-003', slug: 'synthetic-existing', title: 'Bestaand testconcept', description: 'Niet overschrijven' } })
    await expect(transferAcademyReviewDrafts(db, sources, 'synthetic-review')).rejects.toThrow('ACADEMY_TRANSFER_EXISTING_CONFLICT')
    expect(await db.learningCourse.count()).toBe(1)
    expect(await db.learningCourseVersion.count()).toBe(0)
    expect(await db.learningQuestion.count()).toBe(0)
    await db.learningCourse.delete({ where: { id: conflict.id } })
  }, 180000)
  it('imports all three exact sources as drafts and makes every original block and answer accessible to the operator', async () => {
    const results = await transferAcademyReviewDrafts(db, sources, 'synthetic-review')
    expect(results).toHaveLength(3)
    expect((await readAcademyCourseIndex()).map(c => c.code)).toEqual(['WL-001', 'WL-002', 'WL-003'])
    const plans = planAcademyReviewTransfer(sources)
    for (const [index, result] of results.entries()) {
      const version = await readAuthoringVersion(result.versionId)
      expect(version.status).toBe('DRAFT')
      expect(version.publishedAt).toBeNull()
      expect(version.chapters).toHaveLength(10)
      expect(version.chapters.reduce((n, h) => n + h.contentBlocks.length, 0)).toBe(plans[index].bundle.chapters.reduce((n, h) => n + h.blocks.length, 0))
      expect(authoringMetadata(version.sourceMetadata).authoring.content).toEqual(plans[index].bundle)
      expect(version.enrollments).toEqual([])
    }
    expect(await db.learningExamQuestion.count()).toBe(150)
    const receiptCount = await db.learningAcademyImport.count()
    const repeat = await transferAcademyReviewDrafts(db, sources, 'synthetic-repeat')
    expect(repeat.every(r => r.idempotent)).toBe(true)
    expect(repeat.map(r => r.versionId)).toEqual(results.map(r => r.versionId))
    expect(await db.learningAcademyImport.count()).toBe(receiptCount)
  }, 180000)
  it('denies anonymous, auditor, other-organization and blocked users at the data services', async () => {
    for (const actor of ['', member, outsider]) {
      state.actor = actor
      await expect(readAcademyCourseIndex()).rejects.toThrow()
      await expect(saveCertificateDesign({})).rejects.toThrow()
      await expect(listCertificateDesigns()).rejects.toThrow()
      await expect(prepareBundleRevision('any-source', '1.2-edit1')).rejects.toThrow()
      await expect(saveAuthoringCourse({}, 'any-source')).rejects.toThrow()
    }
    state.actor = owner
    await db.user.update({ where: { id: owner }, data: { status: 'BLOCKED' } })
    try {
      await expect(saveCertificateDesign({})).rejects.toThrow(); await expect(readAcademyCourseIndex()).rejects.toThrow()
      await expect(prepareBundleRevision('any-source', '1.2-edit1')).rejects.toThrow()
      await expect(saveAuthoringCourse({}, 'any-source')).rejects.toThrow()
    }
    finally { await db.user.update({ where: { id: owner }, data: { status: 'ACTIVE' } }) }
  })
  it('saves and reopens an edited draft, rejects stale saves and preserves the source of a new version', async () => {
    state.actor = owner
    const created = await saveCertificateDesign({ revision: 0, name: 'Synthetisch sjabloon', definition: standardCertificateDesign })
    const original = (await listCertificateDesigns()).designs.find(d => d.id === created.id)!
    const edited = structuredClone(original.definition)
    edited.background = '#ffffff'
    const heading = edited.elements.find(e => e.id === 'title')!
    if (heading.kind === 'text') heading.text = 'CERTIFICAAT VAN AFRONDING'
    await saveCertificateDesign({ id: created.id, revision: original.revision, name: 'Synthetisch aangepast', definition: edited })
    await expect(saveCertificateDesign({ id: created.id, revision: original.revision, name: 'Verouderd', definition: edited })).rejects.toThrow()
    const saved = (await listCertificateDesigns()).designs.find(d => d.id === created.id)!
    expect(saved.definition).toEqual(edited)
    expect(saved.name).toBe('Synthetisch aangepast')
    const copy = await duplicateCertificateDesign(created.id, true)
    expect(copy.id).not.toBe(created.id)
    expect(await db.learningCertificateDesign.findUnique({ where: { id: created.id } })).toMatchObject({ checksum: saved.checksum, revision: saved.revision })
    const preview = await renderCertificateDesign(saved.definition, demoCertificateValues, true)
    expect(Buffer.from(preview).subarray(0, 4).toString()).toBe('%PDF')
    expect((await certificatePreviewPng(preview)).subarray(1, 4).toString()).toBe('PNG')
    await expect(transitionCertificateDesign(created.id, saved.revision, 'REVIEW', 'Synthetic review disabled')).rejects.toThrow('LEARNING_DISABLED')
    await expect(bindCertificateDesign('GLOBAL', created.id)).rejects.toThrow('LEARNING_DISABLED')
  })
  it('edits a working draft title and lesson without changing its identity, source or financial history', async () => {
    state.actor = owner
    const source = await db.learningCourseVersion.findFirstOrThrow({ where: { course: { code: 'WL-003' }, version: '1.1-r07' } })
    const original = await readAuthoringVersion(source.id)
    const prepared = await prepareBundleRevision(source.id, '1.1-working')
    prepared.definition.title = 'Synthetisch — veilige werkplek'
    const first = await saveAuthoringCourse(prepared, source.id, 0)
    expect((await readAuthoringVersion(first.id)).courseId).toBe(source.courseId)
    expect((await readAcademyCourseIndex()).flatMap(c => c.versions).find(v => v.id === first.id)).toMatchObject({ title: prepared.definition.title, label: 'Concept — in bewerking', editable: true })
    const changed = structuredClone(prepared)
    changed.definition.title = 'Synthetisch — aangepaste concepttitel'
    const block = changed.chapters[0].blocks.find(b => b.type === 'TEXT')!
    block.data = { ...block.data, paragraphs: ['Uitsluitend synthetische gewijzigde lestekst voor de opslagproef.'] }
    const count = await db.learningCourseVersion.count()
    const updated = await saveAuthoringCourse(changed, first.id, first.revision)
    expect(updated).toEqual({ id: first.id, revision: 2 })
    expect(await saveAuthoringCourse(changed, first.id, first.revision)).toEqual(updated)
    expect(await db.learningCourseVersion.count()).toBe(count)
    const reopened = await readAuthoringVersion(first.id)
    expect(authoringMetadata(reopened.sourceMetadata).authoring.content).toEqual(changed)
    await db.$transaction(tx => assertExistingAcademyBundle(tx, changed, first.id), { timeout: 60000 })
    expect(await readAuthoringVersion(source.id)).toEqual(original)
    await expect(saveAuthoringCourse({ ...changed, description: changed.description + ' Oude revisie.' }, first.id, first.revision)).rejects.toThrow('STALE_OR_LOCKED_DRAFT')
    const structural = structuredClone(changed); structural.definition.exam.passingScore -= 1; structural.definition.exam.passingPercentage = structural.definition.exam.passingScore * 2
    await expect(saveAuthoringCourse(structural, first.id, updated.revision)).rejects.toThrow('Legacy configuration is immutable')
    for (const actor of [member, outsider, '']) { state.actor = actor; await expect(saveAuthoringCourse(changed, first.id, updated.revision)).rejects.toThrow() }
    state.actor = owner
    const races = await Promise.allSettled([' Eerste wijziging.', ' Tweede wijziging.'].map(suffix => saveAuthoringCourse({ ...changed, description: changed.description + suffix }, first.id, updated.revision)))
    expect(races.filter(r => r.status === 'fulfilled')).toHaveLength(1)
    expect(await db.learningCourseVersion.count()).toBe(count)
    expect(await readAuthoringVersion(source.id)).toEqual(original)
  }, 180000)

  it('saves question options, keys, feedback and metadata only in an unused owned draft', async () => {
    state.actor = owner
    const source = await db.learningCourseVersion.findFirstOrThrow({ where: { course: { code: 'WL-003' }, version: '1.1-r07' } })
    const original = await readAuthoringVersion(source.id)
    const bundle = await prepareBundleRevision(source.id, '1.1-questions')
    const draft = await saveAuthoringCourse(bundle, source.id, 0)
    const changed = structuredClone(bundle)
    const single = changed.examQuestions.find(q => q.type === 'SINGLE_CHOICE')!
    single.options[0].text += ' Synthetische bewerking.'
    single.options.forEach((o, i) => { o.isCorrect = i === 1 }); single.correctAnswer = [single.options[1].value]
    const multi = changed.examQuestions.find(q => q.type === 'MULTI_CHOICE')!
    multi.options.forEach((o, i) => { o.isCorrect = i < 2 }); multi.correctAnswer = multi.options.slice(0, 2).map(o => o.value)
    multi.options.push({ value: 'EXTRA', text: 'Uitsluitend synthetische extra afleider.', isCorrect: false })
    const local = changed.chapters[0].questions[0]
    local.questionText += ' Synthetische verduidelijking.'; local.type = 'MULTI_CHOICE'; local.options.forEach((o, i) => { o.isCorrect = i < 2 }); local.correctAnswer = local.options.slice(0, 2).map(o => o.value)
    changed.chapters[0].blocks.filter(b => b.questionCode === local.code).forEach(b => { b.type = local.type; b.data = { ...b.data, prompt: local.questionText } })
    const retention = changed.retentionQuestions[0]; retention.explanation += ' Synthetische toelichting.'; retention.cognitiveLevel = 'T'
    single.learningObjective += ' Test.'; single.criticalConcept = !single.criticalConcept
    const result = await saveAuthoringCourse(changed, draft.id, 1)
    expect(result.revision).toBe(2)
    expect(authoringMetadata((await readAuthoringVersion(draft.id)).sourceMetadata).authoring.content).toEqual(changed)
    await db.$transaction(tx => assertExistingAcademyBundle(tx, changed, draft.id), { timeout: 60000 })
    expect(single.sourceIds).toEqual(bundle.examQuestions.find(q => q.code === single.code)!.sourceIds)
    expect(changed.sources).toEqual(bundle.sources)
    expect(await readAuthoringVersion(source.id)).toEqual(original)
    const enrolled = await db.learningEnrollment.create({ data: { userId: member, courseVersionId: draft.id } })
    try { const blocked = structuredClone(changed); blocked.examQuestions[0].explanation += ' Niet opslaan.'; await expect(saveAuthoringCourse(blocked, draft.id, 2)).rejects.toThrow('DRAFT_HAS_ENROLLMENTS') }
    finally { await db.learningEnrollment.delete({ where: { id: enrolled.id } }) }
    expect(await readAuthoringVersion(source.id)).toEqual(original)
  }, 180000)

  it.each(['WL-001', 'WL-002', 'WL-003'])('%s: copies, edits, reopens and continues without losing any source content', async code => {
    state.actor = code === 'WL-002' ? admin : owner
    const source = await db.learningCourseVersion.findFirstOrThrow({ where: { course: { code }, version: { endsWith: '-r07' } } })
    const original = await readAuthoringVersion(source.id)
    const revision = authoringMetadata(source.sourceMetadata).authoring.revision
    const nextVersion = source.version.replace('-r07', '-edit1')
    const prepared = await prepareBundleRevision(source.id, nextVersion)
    const expected = structuredClone(prepared)
    expected.chapters[0].title += ' — synthetische bewerking'
    expected.chapters[0].estimatedMinutes += 1
    expected.chapters[0].objectives[0] += ' Synthetische toelichting.'
    const saved = await saveAuthoringCourse(expected, source.id, revision)
    const reopened = await readAuthoringVersion(saved.id)
    expect(reopened.status).toBe('DRAFT')
    expect(reopened.publishedAt).toBeNull()
    expect(authoringMetadata(reopened.sourceMetadata).authoring.content).toEqual(expected)
    await db.$transaction(tx => assertExistingAcademyBundle(tx, expected, saved.id), { timeout: 60000 })
    expect(await readAuthoringVersion(source.id)).toEqual(original)
    expect(await saveAuthoringCourse(expected, source.id, revision)).toEqual(saved)
    await expect(saveAuthoringCourse({ ...expected, description: expected.description + ' Conflict.' }, source.id, revision)).rejects.toThrow('ACADEMY_NEW_VERSION_REQUIRED')
    await expect(saveAuthoringCourse(expected, source.id, revision + 1)).rejects.toThrow('STALE_OR_LOCKED_DRAFT')
    const continued = await prepareBundleRevision(saved.id, nextVersion.replace('-edit1', '-edit2'))
    continued.chapters[0].title += ' vervolg'
    const second = await saveAuthoringCourse(continued, saved.id, saved.revision)
    expect(authoringMetadata((await readAuthoringVersion(second.id)).sourceMetadata).authoring.content).toEqual(continued)
    expect(await readAuthoringVersion(saved.id)).toEqual(reopened)
    await expect(transitionAuthoringCourse(second.id, second.revision, 'PUBLISHED', 'Not released')).rejects.toThrow('LEARNING_DISABLED')
    expect(await db.marketplaceAuditEvent.count({ where: { entityId: saved.id, action: 'ACADEMY_DRAFT_SAVED', actorUserId: state.actor } })).toBe(1)
  }, 180000)
  it('serializes repeated saves and rejects a competing content change without partial writes', async () => {
    state.actor = owner
    const source = await db.learningCourseVersion.findFirstOrThrow({ where: { course: { code: 'WL-001' }, version: '1.2-edit2' } })
    const bundle = await prepareBundleRevision(source.id, '1.2-edit3')
    const revision = authoringMetadata(source.sourceMetadata).authoring.revision
    const variants = [bundle, { ...bundle, description: bundle.description + ' Andere gelijktijdige wijziging.' }]
    const results = await Promise.allSettled(variants.map(value => saveAuthoringCourse(value, source.id, revision)))
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1)
    expect(results.filter(r => r.status === 'rejected')).toHaveLength(1)
    const saved = await db.learningCourseVersion.findFirstOrThrow({ where: { courseId: source.courseId, version: '1.2-edit3' } })
    const content = authoringMetadata(saved.sourceMetadata).authoring.content
    expect(variants).toContainEqual(content)
    await db.$transaction(tx => assertExistingAcademyBundle(tx, content as typeof bundle, saved.id), { timeout: 60000 })
    expect(await db.marketplaceAuditEvent.count({ where: { entityId: saved.id, action: 'ACADEMY_DRAFT_SAVED' } })).toBe(1)
  }, 180000)
  it('removes only unused working drafts, retains source/content/audits and is idempotent', async () => {
    state.actor = owner
    const source = await db.learningCourseVersion.findFirstOrThrow({ where: { course: { code: 'WL-003' }, version: '1.1-r07' } })
    const original = await readAuthoringVersion(source.id)
    const bundle = await prepareBundleRevision(source.id, '1.1-remove')
    const draft = await saveAuthoringCourse(bundle, source.id, 0)
    const stored = await readAuthoringVersion(draft.id)
    for (const actor of ['', member, outsider]) {
      state.actor = actor
      await expect(removeAcademyDraft(draft.id, draft.revision, true)).rejects.toThrow()
      await expect(transitionAuthoringCourse(draft.id, draft.revision, 'REVIEW', 'Synthetic review', undefined, {})).rejects.toThrow()
    }
    state.actor = owner
    await expect(removeAcademyDraft(source.id, 0, true)).rejects.toThrow('SOURCE_OR_RELEASE_PROTECTED')
    await expect(removeAcademyDraft(draft.id, draft.revision, false)).rejects.toThrow('DRAFT_REMOVAL_CONFIRMATION_REQUIRED')
    await expect(removeAcademyDraft(draft.id, draft.revision + 1, true)).rejects.toThrow('STALE_OR_LOCKED_DRAFT')
    const races = await Promise.allSettled([1, 2].map(() => removeAcademyDraft(draft.id, draft.revision, true)))
    expect(races.some(r => r.status === 'fulfilled')).toBe(true)
    await removeAcademyDraft(draft.id, draft.revision, true)
    const removed = await readAuthoringVersion(draft.id)
    expect(removed.status).toBe('RETIRED')
    expect(removed.chapters).toEqual(stored.chapters)
    expect(authoringMetadata(removed.sourceMetadata).authoring.content).toEqual(bundle)
    expect(await readAuthoringVersion(source.id)).toEqual(original)
    expect((await readAcademyCourseIndex()).flatMap(c => c.versions).some(v => v.id === draft.id)).toBe(false)
    expect(await db.marketplaceAuditEvent.count({ where: { entityId: draft.id, action: 'ACADEMY_DRAFT_REMOVED' } })).toBe(1)
    expect(await db.marketplaceAuditEvent.count({ where: { entityId: draft.id, action: 'ACADEMY_DRAFT_SAVED' } })).toBe(1)
    await expect(prepareBundleRevision(draft.id, '1.1-revive')).rejects.toThrow('SOURCE_OR_RELEASE_PROTECTED')
    await expect(saveAuthoringCourse(bundle, draft.id, draft.revision)).rejects.toThrow('SOURCE_OR_RELEASE_PROTECTED')
    await expect(transitionAuthoringCourse(draft.id, draft.revision, 'REVIEW', 'Synthetic review', undefined, {})).rejects.toThrow('SOURCE_OR_RELEASE_PROTECTED')
  }, 180000)
  it('protects working sources with descendants and any existing learner link', async () => {
    state.actor = owner
    const source = await db.learningCourseVersion.findFirstOrThrow({ where: { course: { code: 'WL-003' }, version: '1.1-r07' } })
    const bundle = await prepareBundleRevision(source.id, '1.1-linked')
    const draft = await saveAuthoringCourse(bundle, source.id, 0)
    const enrollment = await db.learningEnrollment.create({ data: { userId: member, courseVersionId: draft.id } })
    try {
      await expect(removeAcademyDraft(draft.id, draft.revision, true)).rejects.toThrow('DRAFT_HAS_LINKS')
      expect(await db.learningEnrollment.findUnique({ where: { id: enrollment.id } })).toEqual(enrollment)
      expect((await readAuthoringVersion(draft.id)).status).toBe('DRAFT')
    } finally { await db.learningEnrollment.delete({ where: { id: enrollment.id } }) }
    const child = await prepareBundleRevision(draft.id, '1.1-child')
    await saveAuthoringCourse(child, draft.id, draft.revision)
    await expect(removeAcademyDraft(draft.id, draft.revision, true)).rejects.toThrow('DRAFT_HAS_LINKS')
  }, 180000)
  it('finalizes only explicitly reviewed content, freezes it and preserves previous versions without publication', async () => {
    state.actor = owner
    const source = await db.learningCourseVersion.findFirstOrThrow({ where: { course: { code: 'WL-002' }, version: '1.3-r07' } })
    const original = await readAuthoringVersion(source.id)
    const bundle = await prepareBundleRevision(source.id, '1.3-internal')
    const draft = await saveAuthoringCourse(bundle, source.id, 0)
    const evidence = { model: 'INTERNAL_QUALITY_V1', decision: 'AKKOORD', checks: Object.fromEntries(Object.keys(qualityChecks).map(key => [key, true])) }
    const move = (id: string, revision: number, to: 'DRAFT'|'REVIEW'|'APPROVED'|'PUBLISHED', proof?: unknown) => transitionAuthoringCourse(id, revision, to, 'Uitsluitend synthetisch besluit voor de regressieproef', undefined, { evidence: proof })
    await expect(move(draft.id, 1, 'APPROVED', evidence)).rejects.toThrow('INVALID_TRANSITION')
    await move(draft.id, 1, 'REVIEW')
    await expect(move(draft.id, 2, 'APPROVED')).rejects.toThrow('INTERNAL_APPROVALS_REQUIRED')
    await expect(move(draft.id, 2, 'APPROVED', { ...evidence, checks: { ...evidence.checks, sources: false } })).rejects.toThrow('INTERNAL_APPROVALS_REQUIRED')
    await expect(move(draft.id, 1, 'APPROVED', evidence)).rejects.toThrow('INVALID_TRANSITION')
    const changed = { ...bundle, description: bundle.description + ' Concurrente bewerking.' }
    const races = await Promise.allSettled([move(draft.id, 2, 'APPROVED', evidence), saveAuthoringCourse(changed, draft.id, 2)])
    expect(races[0].status).toBe('fulfilled'); expect(races[1].status).toBe('rejected')
    const approved = await readAuthoringVersion(draft.id)
    expect(approved.status).toBe('DRAFT'); expect(approved.publishedAt).toBeNull()
    const meta = authoringMetadata(approved.sourceMetadata).authoring
    expect(meta.internalRelease).toMatchObject({ sequence: 1, hash: meta.hash, evidence, recordedBy: owner })
    expect((await readAcademyCourseIndex()).flatMap(c => c.versions).find(v => v.id === draft.id)).toMatchObject({ currentInternal: true, editable: false, label: 'Intern vastgesteld' })
    await expect(move(draft.id, 3, 'DRAFT')).rejects.toThrow('NEW_VERSION_REQUIRED')
    await expect(move(draft.id, 3, 'PUBLISHED')).rejects.toThrow('LEARNING_DISABLED')
    await expect(removeAcademyDraft(draft.id, 3, true)).rejects.toThrow('SOURCE_OR_RELEASE_PROTECTED')
    await expect(saveAuthoringCourse(bundle, draft.id, 3)).rejects.toThrow('STALE_OR_LOCKED_DRAFT')
    const successor = await saveAuthoringCourse(await prepareBundleRevision(draft.id, '1.3-next'), draft.id, 3)
    expect(authoringMetadata((await readAuthoringVersion(successor.id)).sourceMetadata).authoring.internalRelease).toBeUndefined()
    await move(successor.id, 1, 'REVIEW')
    await move(successor.id, 2, 'APPROVED', evidence)
    const index = (await readAcademyCourseIndex()).flatMap(c => c.versions)
    expect(index.find(v => v.id === successor.id)).toMatchObject({ currentInternal: true, releaseSequence: 2 })
    expect(index.find(v => v.id === draft.id)).toMatchObject({ currentInternal: false, releaseSequence: 1 })
    expect(await readAuthoringVersion(draft.id)).toEqual(approved)
    expect(await readAuthoringVersion(source.id)).toEqual(original)
    expect(await db.learningExamVersion.count({ where: { courseVersionId: { in: [draft.id, successor.id] }, status: 'DRAFT' } })).toBe(2)
    expect(await db.marketplaceAuditEvent.count({ where: { entityId: draft.id, action: 'ACADEMY_INTERNAL_TRANSITION' } })).toBe(2)
  }, 180000)
  it('keeps publication and all student/financial effects closed', async () => {
    expect(isLearningRuntimeEnabled()).toBe(false)
    await expect(requireAuthor()).rejects.toThrow('LEARNING_DISABLED')
    for (const count of await Promise.all([db.learningEnrollment.count(), db.learningCertificate.count(), db.learningPilotAssignment.count(), db.financialPurchase.count(), db.creditTransaction.count(), db.learningCertificateDesignBinding.count(), db.learningCourseVersion.count({ where: { status: 'PUBLISHED' } })])) expect(count).toBe(0)
  })
})
