import { randomUUID } from 'node:crypto'
import { readdir, unlink } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@/generated/prisma/client'
import manifest from './academy-review-transfer-manifest.json'
import { planAcademyReviewTransfer, transferAcademyReviewDrafts } from './academy-review-transfer'
import { readAuthoringVersion, authoringMetadata, requireAuthor } from './academy-authoring-service'
import { readAcademyCourseIndex } from './academy-course-results'
import { saveCertificateDesign, duplicateCertificateDesign, listCertificateDesigns, transitionCertificateDesign, bindCertificateDesign } from './certificate-design-service'
import { standardCertificateDesign, demoCertificateValues } from './certificate-design-contract'
import { renderCertificateDesign } from './certificate-design-pdf'
import { certificatePreviewPng } from './certificate-design-preview'
import { isLearningRuntimeEnabled } from './learning-runtime-policy'

const state = vi.hoisted(() => ({ actor: '' }))
vi.mock('@/lib/authorization', () => ({ getCurrentUser: async () => state.actor ? { id: state.actor } : null, requireUser: async () => { if (!state.actor) throw Error('UNAUTHENTICATED'); return { id: state.actor } } }))
vi.mock('next/navigation', () => ({ redirect: () => { throw Error('ACCESS_DENIED') }, notFound: () => { throw Error('NOT_FOUND') } }))
vi.mock('@/lib/prisma', () => ({ getPrisma: () => db }))
let db: PrismaClient
let owner: string, member: string, outsider: string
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
    for (const [organizationId, role] of [[platform.id, 'OWNER'], [platform.id, 'MEMBER'], [customer.id, 'OWNER']] as const) {
      const user = await db.user.create({ data: { email: randomUUID() + '@example.invalid', status: 'ACTIVE', platformRole: 'ADMIN' } })
      await db.organizationMembership.create({ data: { userId: user.id, organizationId, role, status: 'ACTIVE' } })
      ids.push(user.id)
    }
    ;[owner, member, outsider] = ids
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
    }
    state.actor = owner
    await db.user.update({ where: { id: owner }, data: { status: 'BLOCKED' } })
    try { await expect(saveCertificateDesign({})).rejects.toThrow(); await expect(readAcademyCourseIndex()).rejects.toThrow() }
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
  it('keeps publication and all student/financial effects closed', async () => {
    expect(isLearningRuntimeEnabled()).toBe(false)
    await expect(requireAuthor()).rejects.toThrow('LEARNING_DISABLED')
    for (const count of await Promise.all([db.learningEnrollment.count(), db.learningCertificate.count(), db.learningPilotAssignment.count(), db.financialPurchase.count(), db.creditTransaction.count(), db.learningCertificateDesignBinding.count(), db.learningCourseVersion.count({ where: { status: 'PUBLISHED' } })])) expect(count).toBe(0)
  })
})
