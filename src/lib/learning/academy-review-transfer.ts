import 'server-only'
import { createHash } from 'node:crypto'
import { Prisma, type PrismaClient } from '@/generated/prisma/client'
import manifest from './academy-review-transfer-manifest.json'
import { planAcademyImport, assertExistingAcademyBundle, writeAcademyBundle, canonicalAcademyContent } from './academy-import-service'
import { verifyLocalImportMigrations } from './academy-import-preflight'

// An operator-only transfer of the three pinned sources; no web action imports this module.
export function planAcademyReviewTransfer(sources: Buffer[]) {
  if (sources.length !== manifest.files.length) throw Error('ACADEMY_TRANSFER_SOURCE_COUNT')
  return sources.map((source, index) => {
    const expected = manifest.files[index]
    if (createHash('sha256').update(source).digest('hex') !== expected.sha256) throw Error('ACADEMY_TRANSFER_SOURCE_DRIFT')
    const plan = planAcademyImport(JSON.parse(source.toString('utf8')))
    if (plan.bundle.definition.courseCode !== expected.code || plan.bundle.courseVersion !== expected.version) throw Error('ACADEMY_TRANSFER_IDENTITY')
    return plan
  })
}

export async function transferAcademyReviewDrafts(db: PrismaClient, sources: Buffer[], operatorReference: string) {
  const plans = planAcademyReviewTransfer(sources)
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{2,119}$/.test(operatorReference)) throw Error('ACADEMY_OPERATOR_REFERENCE_REQUIRED')
  await verifyLocalImportMigrations(db)
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended('academy-review-transfer',0))::text`
    const results = []
    for (const { bundle, bundleHash } of plans) {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`academy-author:${bundle.definition.courseCode}`},0))::text`
      const course = await tx.learningCourse.findUnique({ where: { code: bundle.definition.courseCode }, include: { versions: { include: { academyImports: true } } } })
      if (course) {
        // Never complete, replace or modify any pre-existing course or unrelated version.
        const version = course.versions.find(v => v.version === bundle.courseVersion)
        const metadata = version?.sourceMetadata as Record<string, unknown> | null
        if (course.versions.length !== 1 || course.status !== 'DRAFT' || course.slug !== bundle.definition.slug
          || course.title !== bundle.definition.title || course.description !== bundle.description
          || !version || version.status !== 'DRAFT' || version.publishedAt || version.validFrom
          || !version.academyImports.some(r => r.bundleHash === bundleHash)
          || metadata?.bundleHash !== bundleHash
          || canonicalAcademyContent(metadata?.bundle) !== canonicalAcademyContent(bundle)) throw Error('ACADEMY_TRANSFER_EXISTING_CONFLICT')
        await assertExistingAcademyBundle(tx, bundle, version.id)
        results.push({ code: course.code, versionId: version.id, idempotent: true })
      } else {
        const result = await writeAcademyBundle(tx, bundle, bundleHash, operatorReference, null)
        await assertExistingAcademyBundle(tx, bundle, result.courseVersionId)
        results.push({ code: bundle.definition.courseCode, versionId: result.courseVersionId, idempotent: false })
      }
    }
    return results
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 20000, timeout: 180000 })
}
