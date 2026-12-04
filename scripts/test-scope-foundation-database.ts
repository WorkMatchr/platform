import type { PrismaClient } from '../src/generated/prisma/client'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import { Client } from 'pg'

import { configureSyntheticRoles } from './fixtures/database-role-policy'

registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === 'next/headers') return { url: 'data:text/javascript,export async function headers(){return new Headers()}', shortCircuit: true }
  if (specifier === 'server-only') return { url: 'data:text/javascript,export default {}', shortCircuit: true }
  return nextResolve(specifier, context)
} })

// This suite never loads .env: require an explicit local database connection.
const source = new URL(process.env.DATABASE_URL ?? '')
if (!['localhost', '127.0.0.1', '::1'].includes(source.hostname)) throw new Error('LOCAL_DATABASE_REQUIRED')
if (!['postgres:', 'postgresql:'].includes(source.protocol) || [...source.searchParams.keys()].some(key => key !== 'schema') || (source.searchParams.has('schema') && source.searchParams.get('schema') !== 'public')) throw new Error('LOCAL_DATABASE_WITHOUT_OVERRIDES_REQUIRED')
assert.ok(!process.env.RESEND_API_KEY && !process.env.MOLLIE_API_KEY && !process.env.JORTT_CLIENT_SECRET)
globalThis.fetch = async () => { throw new Error('EXTERNAL_TRANSPORT_DISABLED_IN_WP16') }
const databaseName = `workmatchr_notifications_test_${process.pid}_${Date.now()}`
const roleSuffix = `${process.pid}_${Date.now()}`
const runtimeRole = `wp17_runtime_${roleSuffix}`
const diagnosticRole = `wp17_diagnostic_${roleSuffix}`
const createdRoles: string[] = []
const adminUrl = new URL(source); adminUrl.pathname = '/postgres'; adminUrl.search = ''
const testUrl = new URL(source); testUrl.pathname = `/${databaseName}`
const admin = new Client({ connectionString: adminUrl.href })
await admin.connect()
let db: PrismaClient | undefined
try {
  await admin.query(`CREATE DATABASE "${databaseName}"`)
  process.env.DATABASE_URL = testUrl.href
  process.env.BETTER_AUTH_URL = 'http://127.0.0.1:3011'
  for (const script of ['db:deploy', 'db:seed']) {
    const result = spawnSync(process.execPath, [process.env.npm_execpath!, 'run', script], { cwd: process.cwd(), env: process.env, encoding: 'utf8' })
    if (result.status !== 0) throw new Error(`${script}: ${result.stdout} ${result.stderr}`)
  }
  // Schema/seed owner is separate from the role used by the actual service chain.
  for (const role of [runtimeRole, diagnosticRole]) {
    await admin.query(`CREATE ROLE "${role}" NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`)
    createdRoles.push(role)
  }
  const provisioning = new Client({ connectionString: testUrl.href })
  try {
    await provisioning.connect()
    await configureSyntheticRoles(provisioning, runtimeRole, diagnosticRole)
  } finally { await provisioning.end() }
  testUrl.searchParams.set('options', `-c role=${runtimeRole}`)
  process.env.DATABASE_URL = testUrl.href
  const { getPrisma } = await import('../src/lib/prisma')
  db = getPrisma()
  const effectiveRole = await db.$queryRaw<Array<{ role: string }>>`SELECT current_user::text AS role`
  assert.equal(effectiveRole[0].role, runtimeRole)
  const { prepareScopeFoundation, reviewScopeFoundation, publishScopeFoundation, scopeFoundationDashboard, isFoundationWriteConflict } = await import('../src/lib/marketplace/scope-foundation')
  const { scopeConfigurationDashboard, prepareScopeConfiguration } = await import('../src/lib/marketplace/scope-configuration')
  const platform = await db.organization.create({ data: { name: 'Synthetisch platform', systemKey: 'WORKMATCHR_PLATFORM', organizationType: 'PLATFORM_OPERATOR', status: 'ACTIVE' } })
  const actor = async () => db!.user.create({ data: { email: randomUUID()+'@example.invalid', status: 'ACTIVE', platformRole: 'ADMIN', memberships: { create: { organizationId: platform.id, status: 'ACTIVE', role: 'ADMIN' } } } })
  const preparer = await actor(), reviewer = await actor(), outsider = await actor()
  for (const [userId, permission] of [[preparer.id,'PROVIDER_REVIEWER'],[reviewer.id,'PROVIDER_REVIEWER'],[reviewer.id,'PROVIDER_APPROVER'],[preparer.id,'PROVIDER_APPROVER']] as const)
    await db.providerPlatformPermissionGrant.create({ data: { userId, permission, validFrom: new Date(Date.now()-1000), grantedByUserId: reviewer.id, reasonCode: 'SYNTHETIC_FOUNDATION_TEST' } })
  const input = { requestId: randomUUID(), decisionReference: 'V3.0-LAUNCH-01', decisionDate: '2026-12-04', acknowledged: true, reason: 'Synthetische uitvoering van het vastgestelde beleidsbesluit.' }
  let passed = 0
  const check = async (label: string, fn: () => Promise<void>) => { await fn(); passed++; console.log('PASS '+label) }
  const catalogs = () => db!.providerTaxonomy.findMany({ where: { kind: { not: 'QUALIFICATION' } }, orderBy: { id: 'asc' }, include: { versions: { orderBy: { id: 'asc' }, include: { terms: { orderBy: { id: 'asc' } } } } } })
  const before = JSON.stringify(await catalogs())
  await check('missing reference is not available to scope management', async () => { assert.equal((await scopeConfigurationDashboard(preparer.id)).references.length,0) })
  await check('unauthorized preparation is rejected', async () => { await assert.rejects(prepareScopeFoundation(outsider.id,input)) })
  await check('decision reference is required and fixed', async () => { await assert.rejects(prepareScopeFoundation(preparer.id,{...input,decisionReference:undefined})); await assert.rejects(prepareScopeFoundation(preparer.id,{...input,decisionReference:'OTHER'})) })
  const rejectedId = await prepareScopeFoundation(preparer.id,input)
  const first = await db.providerTaxonomyVersion.findUniqueOrThrow({where:{id:rejectedId}})
  await check('draft preparation and idempotent retry', async () => { assert.equal(first.status,'DRAFT'); assert.equal(await prepareScopeFoundation(preparer.id,input),rejectedId); assert.equal((await scopeConfigurationDashboard(preparer.id)).references.length,0) })
  await check('request reuse with different input is rejected', async () => { await assert.rejects(prepareScopeFoundation(preparer.id,{...input,reason:'Andere synthetische motivering.'})) })
  await check('self review and missing review are rejected', async () => { await assert.rejects(reviewScopeFoundation(preparer.id,rejectedId,first.checksum!,true,input.reason)); await assert.rejects(publishScopeFoundation(reviewer.id,rejectedId,first.checksum!,input.reason)) })
  await check('checksum manipulation is rejected', async () => { await assert.rejects(reviewScopeFoundation(reviewer.id,rejectedId,'0'.repeat(64),true,input.reason)) })
  await reviewScopeFoundation(reviewer.id,rejectedId,first.checksum!,false,input.reason)
  await check('rejection is final and cannot publish', async () => { await assert.rejects(publishScopeFoundation(reviewer.id,rejectedId,first.checksum!,input.reason)); await assert.rejects(reviewScopeFoundation(reviewer.id,rejectedId,first.checksum!,true,input.reason)) })
  const id = await prepareScopeFoundation(preparer.id,{...input,requestId:randomUUID()})
  const next = await db.providerTaxonomyVersion.findUniqueOrThrow({where:{id}})
  await check('new version preserves rejected draft', async () => { assert.equal(next.version,first.version+1); assert.equal((await db!.providerTaxonomyVersion.findUniqueOrThrow({where:{id:rejectedId}})).status,'DRAFT') })
  await reviewScopeFoundation(reviewer.id,id,next.checksum!,true,input.reason)
  await check('review retry creates one immutable decision', async () => { await reviewScopeFoundation(reviewer.id,id,next.checksum!,true,input.reason); assert.equal(await db!.marketplaceAuditEvent.count({where:{entityId:id,action:'SCOPE_FOUNDATION_REVIEWED'}}),1) })
  await check('preparer and unauthorized actor cannot publish', async () => { await assert.rejects(publishScopeFoundation(preparer.id,id,next.checksum!,input.reason)); await assert.rejects(publishScopeFoundation(outsider.id,id,next.checksum!,input.reason)) })
  await check('expired reviewer rights block publication', async () => {
    await db!.user.update({where:{id:reviewer.id},data:{status:'BLOCKED'}})
    await assert.rejects(publishScopeFoundation(reviewer.id,id,next.checksum!,input.reason))
    await db!.user.update({where:{id:reviewer.id},data:{status:'ACTIVE'}})
  })
  await check('concurrent publication either succeeds or safely serializes', async () => {
    const results = await Promise.allSettled([publishScopeFoundation(reviewer.id,id,next.checksum!,input.reason),publishScopeFoundation(reviewer.id,id,next.checksum!,input.reason)])
    assert.ok(results.some(r => r.status === 'fulfilled'))
    for (const result of results) if (result.status === 'rejected') assert.ok(isFoundationWriteConflict(result.reason), JSON.stringify(result.reason))
  })
  await check('publication and retry are idempotent', async () => { await publishScopeFoundation(reviewer.id,id,next.checksum!,input.reason); assert.equal(await db!.marketplaceAuditEvent.count({where:{entityId:id,action:'SCOPE_FOUNDATION_PUBLISHED'}}),1); assert.equal((await db!.providerTaxonomyVersion.findUniqueOrThrow({where:{id}})).status,'PUBLISHED') })
  await check('existing publication cannot be replaced', async () => { await assert.rejects(prepareScopeFoundation(preparer.id,{...input,requestId:randomUUID()})) })
  const reference = (await scopeConfigurationDashboard(preparer.id)).references[0]
  await check('published reference is usable by existing scope preparation', async () => {
    assert.equal(reference.code,'STANDARD_SERVICE_SCOPE')
    const services=(await scopeConfigurationDashboard(preparer.id)).services
    assert.ok(services.length>0)
    const configId=await prepareScopeConfiguration(preparer.id,{requestId:randomUUID(),serviceTermIds:[services[0].id],referenceTermId:reference.id,effectiveFrom:new Date().toISOString(),effectiveUntil:new Date(Date.now()+86400000).toISOString(),reason:input.reason,policyAcknowledged:true})
    assert.equal((await db!.providerCapabilityRequirementConfig.findUniqueOrThrow({where:{id:configId}})).status,'DRAFT')
  })
  await check('published version term and audit remain immutable', async () => {
    await assert.rejects(db!.providerTaxonomyVersion.update({where:{id},data:{checksum:'0'.repeat(64)}}))
    await assert.rejects(db!.providerTaxonomyTerm.update({where:{id:reference.id},data:{label:'Changed'}}))
    const audit=await db!.marketplaceAuditEvent.findFirstOrThrow({where:{entityId:id,action:'SCOPE_FOUNDATION_PUBLISHED'}})
    await assert.rejects(db!.marketplaceAuditEvent.update({where:{id:audit.id},data:{reason:'Changed'}}))
  })
  await check('SERVICE-v2 and all other catalogue contents unchanged', async () => { assert.equal(JSON.stringify(await catalogs()),before); assert.equal(await db!.providerTaxonomyTerm.count({where:{isActive:true,version:{version:2,status:'PUBLISHED',taxonomy:{kind:'SERVICE'}}}}),19) })
  await check('no matching notifications or financial mutations', async () => { assert.equal(await db!.marketplaceMatchRun.count(),0); assert.equal(await db!.notificationOutbox.count(),0); assert.equal(await db!.creditTransaction.count(),0); assert.equal(await db!.financialPurchase.count(),0) })
  await check('read-only dashboard reports permissions and audited versions', async () => { const data=await scopeFoundationDashboard(reviewer.id); assert.equal(data.canReview,true); assert.equal(data.canPublish,true); assert.equal(data.versions.length,2) })
  console.log(`RESULT ${passed}/${passed} PASS; no external providers; local database removed in finally`)
} finally {
 await db?.$disconnect()
 await admin.query(`DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`)
 for(const role of createdRoles.reverse()) await admin.query(`DROP ROLE "${role}"`)
 await admin.end()
}
