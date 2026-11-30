import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, writeFile, mkdtemp, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { observeQuarter, cycle, inspect, main } from './monitor-pi.mjs'
const minute = 60000
const start = Date.UTC(2026, 10, 30, 12)
const healthy = (at = start) => ({ success: at, report: { claimed: 0, sent: 0, retry: 0, failed: 0 }, ready: 0, expiredLeases: 0, status: 'COMPLETED' })
const tick = (state, m, read = async () => healthy(), save = async () => {}) => observeQuarter({ state, now: start + m * minute, read, save })

test('60 local ticks perform exactly four status requests, after quarter boundaries', async () => {
 const state = {}, calls = []
 for (let m = 0; m < 60; m++) await tick(state, m, async at => { calls.push(m); return healthy(at) })
 assert.deepEqual(calls, [2, 17, 32, 47])
})
test('startup waits for the first post-dispatch observation', async () => {
 const r = await tick({}, 0, async () => { throw Error('must not call') })
 assert.equal(r.queried, false); assert.equal(r.level, 'METING_ONBEKEND')
})
test('restart and repeated invocation reuse the durable slot without network I/O', async () => {
 const state = {}; await tick(state, 2)
 const restored = JSON.parse(JSON.stringify(state))
 for (const m of [2, 3, 7, 12, 15, 16]) {
  const r = await tick(restored, m, async () => assert.fail('unexpected request'))
  assert.equal(r.queried, false); assert.equal(r.level, 'OK')
 }
})
test('late invocation takes one current snapshot, never catches up old slots', async () => {
 const state = {}; await tick(state, 2)
 let calls = 0
 await tick(state, 63, async at => { calls++; return healthy(at) })
 assert.equal(calls, 1)
})
test('unreachable source alarms immediately and is not retried between quarters', async () => {
 const state = {}; await tick(state, 2)
 assert.equal((await tick(state, 17, async () => { throw Error('offline') })).level, 'METING_ONBEKEND')
 assert.equal((await tick(state, 18, async () => assert.fail('retry'))).level, 'METING_ONBEKEND')
 assert.equal((await tick(state, 32, async at => healthy(at))).level, 'OK')
})
test('persist-before-read prevents retry after a crash; failed persistence prevents I/O', async () => {
 const state = {}; let disk
 await tick(state, 2, async () => { throw Error('crash') }, async s => { disk = JSON.parse(JSON.stringify(s)) })
 assert.equal((await tick(disk, 3, async () => assert.fail('retry'))).level, 'METING_ONBEKEND')
 await assert.rejects(tick({}, 2, async () => assert.fail('unsafe I/O'), async () => { throw Error('disk') }), /disk/)
})
test('missed runs escalate from cached success without a new connection', async () => {
 const state = {}; await tick(state, 2)
 const offline = async () => { throw Error('offline') }
 await tick(state, 17, offline)
 assert.equal((await tick(state, 24, async () => assert.fail('query'))).level, 'WAARSCHUWING')
 await tick(state, 47, offline)
 assert.equal((await tick(state, 54, async () => assert.fail('query'))).level, 'KRITIEK')
})
for (const [name, patch, expected] of [
 ['failed run', { status: 'FAILED' }, 'KRITIEK'],
 ['backlog', { ready: 1 }, 'VERWERKING_CONTROLEREN'],
 ['expired lease', { expiredLeases: 1 }, 'VERWERKING_CONTROLEREN'],
 ['retry', { report: { claimed: 1, sent: 0, retry: 1, failed: 0 } }, 'VERWERKING_CONTROLEREN'],
]) test(`known ${name} remains visible between reads and during source failure`, async () => {
 const state = {}; await tick(state, 2, async () => ({ ...healthy(), ...patch }))
 assert.equal((await tick(state, 3)).level, expected)
 assert.equal((await tick(state, 17, async () => { throw Error('offline') })).level, expected)
})
test('stuck RUNNING escalates by last successful run age', async () => {
 const state = {}; await tick(state, 2, async () => ({ ...healthy(), status: 'RUNNING' }))
 await tick(state, 17, async () => ({ ...healthy(), status: 'RUNNING' }))
 assert.equal((await tick(state, 24)).level, 'WAARSCHUWING')
})
test('invalid response cannot overwrite the last good observation or claim recovery', async () => {
 const state = {}; await tick(state, 2)
 assert.equal((await tick(state, 17, async () => ({ ...healthy(), ready: -1 }))).level, 'METING_ONBEKEND')
 assert.equal(state.monitor.observation.success, start)
})
test('future or corrupt local state fails closed without network requests', async () => {
 for (const monitor of [{ slot: 'bad' }, { slot: Math.floor(start / 900000), at: start + 10 * minute, failed: false, observation: healthy() }]) {
  const r = await tick({ monitor }, 2, async () => assert.fail('network'))
  assert.equal(r.level, 'METING_ONBEKEND'); assert.equal(r.queried, false)
 }
})
test('alarms and recovery retain incident identity and idempotent delivery', async () => {
 const state = { level: 'OK', pending: [] }, sent = []
 for (const level of ['METING_ONBEKEND', 'METING_ONBEKEND', 'WAARSCHUWING', 'KRITIEK', 'OK'])
  await cycle({ state, level, now: start, save: async () => {}, send: async e => { sent.push(e); return 'synthetic' } })
 assert.deepEqual(sent.map(e => e.level), ['METING_ONBEKEND', 'WAARSCHUWING', 'KRITIEK', 'OK'])
 assert.equal(new Set(sent.map(e => e.incident)).size, 1)
})
test('newly arising faults between snapshots are explicitly not detectable locally', async () => {
 const state = {}; await tick(state, 2)
 let requests = 0
 const failedSource = async () => { requests++; return { ...healthy(), status: 'FAILED' } }
 assert.equal((await tick(state, 7, failedSource)).level, 'OK')
 assert.equal(requests, 0)
 assert.equal((await tick(state, 17, failedSource)).level, 'KRITIEK')
 assert.equal(requests, 1) // Release gate: requires equivalent independent signal before publication.
})
test('local timer is serialized through the existing protected oneshot service', async () => {
 const timer = await readFile(new URL('./workmatchr-monitor.timer', import.meta.url), 'utf8')
 const service = await readFile(new URL('./workmatchr-monitor.service', import.meta.url), 'utf8')
 assert.match(timer, /OnCalendar=\*-\*-\* \*:\*:00 UTC/)
 assert.match(timer, /Unit=workmatchr-monitor.service/)
 assert.match(service, /Type=oneshot/)
 assert.match(service, /StateDirectoryMode=0700/)
})
for (const status of [401, 403, 500]) test(`HTTP ${status} remains unknown, without redirect or retry`, async () => {
 const state = {}; let calls = 0
 const read = at => inspect('synthetic', at, async (_url, options) => {
  assert.equal(options.redirect, 'error'); assert.equal(options.method, 'GET'); calls++
  return new Response('', { status })
 })
 assert.equal((await tick(state, 2, read)).level, 'METING_ONBEKEND')
 await tick(state, 3, read); assert.equal(calls, 1)
})
test('complete oneshot chain persists cache, avoids repeat DB reads and retains watchdog cadence', async () => {
 const dir = await mkdtemp(join(tmpdir(), 'wm-monitor-synthetic-'))
 const credentials = join(dir, 'credentials'); await mkdir(credentials)
 const saved = { env: { ...process.env }, fetch: globalThis.fetch, now: Date.now, log: console.log }
 let now = start + 2 * minute; const calls = [], logs = []
 try {
  for (const [name, value] of Object.entries({ 'status-read': 'synthetic-status-token', 'resend-send': 'synthetic-resend-token', afzender: 'test@example.invalid', 'heartbeat-url': 'https://watchdog.example.invalid' }))
   await writeFile(join(credentials, name), value)
  Object.assign(process.env, { STATE_DIRECTORY: dir, CREDENTIALS_DIRECTORY: credentials, WATCHDOG_ENABLED: 'yes' })
  Date.now = () => now; console.log = value => logs.push(value)
  globalThis.fetch = async url => {
   url = String(url)
   calls.push(url)
   if (new URL(url).hostname === 'watchdog.example.invalid') return new Response('ok')
   assert.equal(url, 'https://www.workmatchr.nl/api/maintenance/marketplace/status')
   return Response.json({ status: 'COMPLETED', lastSuccessfulAt: new Date(now).toISOString(), counters: healthy().report, ready: 0, expiredLeases: 0 })
  }
  for (const m of [2, 3, 7, 12, 17]) { now = start + m * minute; await main() }
  assert.equal(calls.filter(url => url.includes('/marketplace/status')).length, 2)
  assert.equal(calls.filter(url => new URL(url).hostname === 'watchdog.example.invalid').length, 4)
  const disk = JSON.parse(await readFile(join(dir, 'status.json'), 'utf8'))
  assert.equal(disk.monitor.failed, false); assert.equal(disk.pending.length, 0)
  assert.doesNotMatch(JSON.stringify(logs) + JSON.stringify(disk), /synthetic-status-token|synthetic-resend-token/)
 } finally {
  globalThis.fetch = saved.fetch; Date.now = saved.now; console.log = saved.log
  for (const key of ['STATE_DIRECTORY', 'CREDENTIALS_DIRECTORY', 'WATCHDOG_ENABLED']) {
   if (saved.env[key] === undefined) delete process.env[key]; else process.env[key] = saved.env[key]
  }
  await rm(dir, { recursive: true, force: true })
 }
})
