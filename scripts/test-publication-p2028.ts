import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { getPrisma, getRuntimeDatabasePool } from '../src/lib/prisma'
import { publishSimpleAdviceRequest } from '../src/lib/requests/simple-advice-service'

// Dedicated disposable local database only; never use shared or cloud credentials.
const url = new URL(process.env.DATABASE_URL!)
assert.equal(url.hostname, '127.0.0.1')
assert.equal(url.pathname, '/publication_test')
assert.equal(url.port, '55439')
let latency = 0
let queries = 0
const operations: string[] = []
let failAudit = false
const pool = getRuntimeDatabasePool()
const expectTimeout = process.argv.includes('--expect-timeout')
pool.on('connect', client => {
  const original = client.query.bind(client)
  client.query = (async (...args: unknown[]) => {
    const text = typeof args[0] === 'string' ? args[0] : (args[0] as { text?: string })?.text ?? ''
    queries++; operations.push((text.match(/(?:FROM|INTO|UPDATE) \"public\"\.\"(\w+)\"/)?.[1] ?? text.slice(0,12)).replace(/[^a-zA-Z_ ]/g, '')); if (latency) await delay(latency)
    if (failAudit && text.includes('INSERT INTO "public"."MarketplaceAuditEvent"')) throw new Error('SYNTHETIC_AUDIT_FAILURE')
    return Reflect.apply(original, client, args)
  }) as typeof client.query
})

async function main() {
  const prisma = getPrisma()
  const run = randomUUID()
  const user = await prisma.user.create({ data: { email: `${run}@example.invalid`, status: 'ACTIVE', accountType: 'CLIENT' } })
  const org = await prisma.organization.create({ data: { name: 'Synthetic publication test', organizationType: 'CLIENT', status: 'ACTIVE' } })
  await prisma.organizationMembership.create({ data: { userId: user.id, organizationId: org.id, role: 'OWNER', status: 'ACTIVE' } })
  const viewer = { userId: user.id, organizationId: org.id, organizationRole: 'OWNER' as const, isPlatformAdministrator: false }
  const value = { routeChoice: 'KNOWS_EXPERTISE', requestedExpertise: 'HVK', additionalExpertises: ['MVK', 'ARBEIDSHYGIENIST'], requestTitle: 'Synthetische publicatie', requestDescription: 'Synthetische controle van veilige opdrachtpublicatie.', desiredOutcome: 'ADVICE', workLocationMode: 'REMOTE', desiredStartMode: 'WITHIN_ONE_MONTH' }
  const id = randomUUID()
  const multiple = process.argv.includes('--multiple-locations')
  if (multiple) Object.assign(value, { workLocationMode: 'COMBINATION', combinationModes: ['ORGANIZATION', 'OTHER_LOCATION'], organizationLocationCity: 'Assen', otherLocationCity: 'Utrecht' })
  queries = 0; operations.length = 0
  latency = Number(process.env.PUBLICATION_TEST_LATENCY_MS ?? 80)
  const started = performance.now()
  try {
    const result = await publishSimpleAdviceRequest(viewer, id, value)
    assert.equal(expectTimeout, false, 'The deliberate timeout must still reject publication')
    console.log(JSON.stringify({ test: 'publication-latency', status: 'PASS', operations, queries, milliseconds: Math.round(performance.now() - started) }))
    latency = 0
    const repeat = await Promise.all([publishSimpleAdviceRequest(viewer, id, value), publishSimpleAdviceRequest(viewer, id, value)])
    assert.ok(repeat.every(r => r.id === result.id))
    assert.equal(await prisma.assignment.count({ where: { requestId: result.id } }), 1)
    assert.equal(await prisma.requestAssignmentHandoff.count({ where: { requestId: result.id } }), 1)
    if (multiple) {
      const assignment = await prisma.assignment.findUniqueOrThrow({ where: { requestId: result.id }, include: { locationItems: true, revisions: { include: { locationItems: true } } } })
      assert.equal(assignment.locationItems.length, 2)
      assert.equal(assignment.revisions[0].locationItems.length, 2)
      console.log('multiple-locations-and-revision: PASS')
    }
    console.log('concurrent-repeat: PASS')
  } catch (error) {
    latency = 0
    const e = error as { code?: string }
    const expired = error instanceof Error && error.message.includes('expired transaction')
    console.log(JSON.stringify({ test: 'publication-latency', status: expectTimeout && expired ? 'EXPECTED_TIMEOUT' : 'FAIL', code: e.code, expired, queries, milliseconds: Math.round(performance.now() - started) }))
    assert.equal(await prisma.adviceDossier.count({ where: { id } }), 0)
    assert.equal(await prisma.request.count({ where: { adviceDossierId: id } }), 0)
    if (!expectTimeout) throw error
    assert.equal(e.code, 'P2028')
    assert.equal(expired, true)
    assert.equal(await prisma.assignment.count({ where: { clientOrganizationId: org.id } }), 0)
    console.log('expired-transaction-atomic-rollback: PASS')
  }
  const failed = randomUUID()
  failAudit = true
  await assert.rejects(publishSimpleAdviceRequest(viewer, failed, value), /SYNTHETIC_AUDIT_FAILURE/)
  failAudit = false
  assert.equal(await prisma.adviceDossier.count({ where: { id: failed } }), 0)
  assert.equal(await prisma.request.count({ where: { adviceDossierId: failed } }), 0)
  assert.equal(await prisma.assignment.count({ where: { clientOrganizationId: org.id } }), expectTimeout ? 0 : 1)
  assert.equal(await prisma.creditTransaction.count(), 0)
  assert.equal(await prisma.financialPurchase.count(), 0)
  assert.equal(await prisma.financialInvoice.count(), 0)
  assert.equal(await prisma.notificationOutbox.count(), 0)
  assert.equal(await prisma.providerInvitation.count(), 0)
  assert.equal(await prisma.marketplaceMatchRun.count(), 0)
  console.log('late-failure-atomic-rollback-no-financial-or-invitation-effects: PASS')
  await assert.rejects(publishSimpleAdviceRequest({ ...viewer, organizationId: randomUUID() }, randomUUID(), value), /ACCESS_DENIED/)
  console.log('tenant-isolation: PASS')
  await prisma.$disconnect()
}
main().catch(async error => {
  console.error(error instanceof Error ? error.message : 'TEST_FAILED')
  await getPrisma().$disconnect()
  process.exitCode = 1
})
