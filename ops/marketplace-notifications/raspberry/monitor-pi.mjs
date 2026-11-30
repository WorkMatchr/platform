import { readFile, writeFile, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'
const keys = ['claimed', 'sent', 'retry', 'failed']
const minute = 60_000
const quarter = 15 * minute
const observationOffset = 2 * minute
const credential = async name => (await readFile(join(process.env.CREDENTIALS_DIRECTORY, name), 'utf8')).trim()
async function boundedText(response) {
  if (!response.ok || !response.body) throw Error('response')
  const chunks = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > 1024 * 1024) throw Error('size')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}
export async function inspect(token, now, request = fetch) {
  const response = await request('https://www.workmatchr.nl/api/maintenance/marketplace/status', {
    method: 'GET', headers: { Authorization: 'Bearer ' + token }, redirect: 'error',
    cache: 'no-store', signal: AbortSignal.timeout(6000),
  })
  const { lastSuccessfulAt, counters, ready, expiredLeases, status } = JSON.parse(await boundedText(response))
  const count = value => Number.isSafeInteger(value) && value >= 0
  if (!count(ready) || !count(expiredLeases) || !['NEVER', 'RUNNING', 'COMPLETED', 'FAILED'].includes(status)) throw Error('status')
  const success = lastSuccessfulAt === null ? null : Date.parse(lastSuccessfulAt)
  if (success === null) {
    if (counters !== null || status === 'COMPLETED') throw Error('inconsistent status')
  } else if (!Number.isFinite(success) || success > now || !keys.every(k => count(counters?.[k])) ||
    counters.sent + counters.retry + counters.failed > counters.claimed) throw Error('invalid dispatch')
  return { success, report: counters, ready, expiredLeases, status }
}
export function assess(observation, now) {
  if (!observation) return 'METING_ONBEKEND'
  const age = observation.success === null ? Infinity : now - observation.success
  if (observation.status === 'FAILED') return 'KRITIEK'
  if (age >= 54 * minute) return 'KRITIEK'
  if (age >= 24 * minute) return 'WAARSCHUWING'
  if (!observation.report) return 'VERWERKING_ONBEKEND'
  const r = observation.report
  if (observation.ready || observation.expiredLeases || r.failed || r.retry || r.claimed !== r.sent) return 'VERWERKING_CONTROLEREN'
  return 'OK'
}
function validObservation(o, at) {
  const count = value => Number.isSafeInteger(value) && value >= 0
  return o && ['NEVER', 'RUNNING', 'COMPLETED', 'FAILED'].includes(o.status)
    && count(o.ready) && count(o.expiredLeases)
    && (o.success === null ? o.report === null && o.status !== 'COMPLETED'
      : Number.isFinite(o.success) && o.success <= at && keys.every(k => count(o.report?.[k]))
        && o.report.sent + o.report.retry + o.report.failed <= o.report.claimed)
}
// The systemd oneshot is serialized. Persist the attempt BEFORE I/O: a restart or
// failed request must not turn the local timer into database polling.
export async function observeQuarter({ state, now, save, read }) {
  if (!Number.isSafeInteger(now) || now < 0) throw Error('MONITOR_CLOCK_INVALID')
  const slot = Math.floor(now / quarter)
  let cache = state.monitor
  const validCache = c => c && Number.isSafeInteger(c.slot) && c.slot >= 0
    && Number.isSafeInteger(c.at) && Math.floor(c.at / quarter) === c.slot
    && c.at % quarter >= observationOffset && c.at <= now && typeof c.failed === 'boolean'
    && (c.observation === null || validObservation(c.observation, c.at))
  if (cache && !validCache(cache)) return { level: 'METING_ONBEKEND', observation: null, queried: false }
  let queried = false
  if (now % quarter >= observationOffset && (!cache || cache.slot < slot)) {
    cache = state.monitor = { slot, at: now, failed: true, observation: cache?.observation ?? null }
    await save(state)
    queried = true
    try {
      const observation = await read(now)
      if (!validObservation(observation, now)) throw Error('MONITOR_RESPONSE_INVALID')
      cache.observation = observation
      cache.failed = false
    } catch { /* Last known failure/backlog and age remain observable; never infer recovery. */ }
    await save(state)
  }
  const observation = cache?.observation ?? null
  let level = assess(observation, now)
  const requiredSlot = Math.floor((now - observationOffset) / quarter)
  if ((!cache || cache.failed || cache.slot < requiredSlot) && level === 'OK') level = 'METING_ONBEKEND'
  return { level, observation, queried }
}
export async function cycle({ state, save, send, level, now }) {
  if (state.level !== level) {
    if (level !== 'OK' && (!state.incident || state.level === 'OK')) state.incident = randomUUID()
    if (level !== 'OK' || state.level) state.pending.push({ key: randomUUID(), incident: state.incident, level, at: now })
    state.level = level
    await save(state)
  }
  while (state.pending.length) {
    const event = state.pending[0]
    // Beyond the provider idempotency window require human reconciliation.
    if (now - event.at >= 23 * 3600000) throw Error('ALARM_HANDMATIG_CONTROLEREN')
    const id = await send(event)
    if (!id) throw Error('delivery')
    state.lastReceipt = { key: event.key, id, level: event.level, at: now }
    state.pending.shift()
    await save(state)
    console.log(JSON.stringify({ fase: event.level, incident: event.incident, provider: id }))
  }
}
export async function main() {
  const now = Date.now()
  const path = join(process.env.STATE_DIRECTORY, 'status.json')
  const save = async state => {
    await writeFile(path + '.next', JSON.stringify(state), { mode: 0o600, flush: true })
    await rename(path + '.next', path)
  }
  let state
  try { state = JSON.parse(await readFile(path, 'utf8')) }
  catch (error) { if (error.code !== 'ENOENT') throw error; state = { pending: [], level: null, incident: null } }
  const statusToken = await credential('status-read')
  const resend = await credential('resend-send')
  const from = await credential('afzender')
  if (!statusToken || !resend || !from || /[\r\n]/.test(from)) throw Error('config')
  const { level, observation, queried } = await observeQuarter({ state, now, save,
    read: at => inspect(statusToken, at) })
  await cycle({ state, level, now, save, send: async event => {
    const response = await fetch('https://api.resend.com/emails', { method: 'POST', redirect: 'error',
      signal: AbortSignal.timeout(6000), headers: { Authorization: 'Bearer ' + resend, 'Content-Type': 'application/json', 'Idempotency-Key': event.key },
      body: JSON.stringify({ from, to: ['info@workmatchr.nl'], subject: 'WorkMatchr Marketplace — ' + event.level,
        text: 'Incident ' + event.incident + '\nFase ' + event.level + '\nTijd ' + new Date(event.at).toISOString() +
          '\nControleer de dispatchrun, telleruitkomst en eventuele achterstand.' }) })
    return JSON.parse(await boundedText(response)).id
  } })
  console.log(JSON.stringify({ level, queried, observedAt: state.monitor?.at ?? null, counters: observation?.report ?? null }))
  const watchdogSlot = Math.floor(now / (5 * minute))
  if (process.env.WATCHDOG_ENABLED === 'yes' && state.watchdogSlot !== watchdogSlot) {
    const endpoint = new URL(await credential('heartbeat-url'))
    if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password) throw Error('heartbeat')
    const response = await fetch(endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot: Math.floor(now / 300000), level }) })
    if (!response.ok) throw Error('heartbeat')
    state.watchdogSlot = watchdogSlot
    await save(state)
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch(error => { console.error(error.message === 'ALARM_HANDMATIG_CONTROLEREN' ? error.message : 'MONITORCONTROLE_MISLUKT'); process.exitCode = 1 })
