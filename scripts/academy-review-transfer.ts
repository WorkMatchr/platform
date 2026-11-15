import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { registerHooks } from 'node:module'
import { execFileSync } from 'node:child_process'
import { z } from 'zod'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client'
import manifest from '../src/lib/learning/academy-review-transfer-manifest.json'

// Standalone Node operator command, matching existing repository CLI runners.
registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'server-only') return { url: 'data:text/javascript,export default {}', shortCircuit: true }
  return next(specifier, context)
} })

async function main() {
  const { planAcademyReviewTransfer, transferAcademyReviewDrafts } = await import('../src/lib/learning/academy-review-transfer')
  // Read the pinned blobs, not Windows checkouts with automatic CRLF conversion.
  const sources = manifest.files.map(file => execFileSync('git', ['show', `${manifest.sourceCommit}:${file.file}`], { maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] }))
  const plans = planAcademyReviewTransfer(sources)
  const manifestHash = createHash('sha256').update(JSON.stringify(manifest)).digest('hex')
  if (process.argv.length === 2 || process.argv.slice(2).join(' ') === '--plan') {
    console.log(JSON.stringify({ mode: 'PLAN_ONLY', manifestHash, ...manifest, courses: plans.map(p => ({ ...p.statistics, bundleHash: p.bundleHash })) }, null, 2))
    return
  }
  if (process.argv.length !== 4 || process.argv[2] !== '--approval') throw Error('ACADEMY_TRANSFER_ARGUMENTS')
  const approval = z.object({
    decision: z.literal('APPROVED_ACADEMY_DRAFT_TRANSFER'),
    manifestHash: z.literal(manifestHash),
    hostname: z.string().regex(/^ep-[a-z0-9-]+\.c-2\.eu-central-1\.aws\.neon\.tech$/),
    database: z.literal('neondb'), role: z.literal('neondb_owner'),
    notBefore: z.string().datetime(), expiresAt: z.string().datetime(),
    operatorReference: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{2,119}$/),
  }).strict().parse(JSON.parse(await readFile(process.argv[3], 'utf8')))
  const start = Date.parse(approval.notBefore), end = Date.parse(approval.expiresAt)
  if (Date.now() < start || Date.now() >= end || end <= start || end - start > 15 * 60_000) throw Error('ACADEMY_TRANSFER_APPROVAL_EXPIRED')
  const url = new URL(process.env.DATABASE_URL ?? '')
  if (url.protocol !== 'postgresql:' || url.hostname !== approval.hostname || url.hostname.includes('-pooler.')
    || url.pathname !== '/' + approval.database || decodeURIComponent(url.username) !== approval.role || !url.password
    || (url.port && url.port !== '5432') || url.hash || url.search !== '?sslmode=verify-full') throw Error('ACADEMY_TRANSFER_TARGET_REFUSED')
  // Do not allow connection-string SSL options to weaken certificate verification.
  url.search = ''
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href, ssl: { rejectUnauthorized: true }, connectionTimeoutMillis: 15000 }) })
  try {
    const [identity] = await db.$queryRaw<Array<{ database: string; role: string }>>`SELECT current_database() AS database,current_user AS role`
    if (identity?.database !== approval.database || identity.role !== approval.role || Date.now() >= end) throw Error('ACADEMY_TRANSFER_IDENTITY_REFUSED')
    const result = await transferAcademyReviewDrafts(db, sources, approval.operatorReference)
    console.log(JSON.stringify({ mode: 'DRAFTS_TRANSFERRED', manifestHash, result }))
  } finally { await db.$disconnect() }
}
main().catch(() => { console.error('ACADEMY_TRANSFER_REFUSED_OR_FAILED; no raw SQL or credentials logged'); process.exitCode = 1 })
