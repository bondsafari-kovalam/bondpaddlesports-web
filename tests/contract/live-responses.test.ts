/**
 * Live response contract: the answers a running Bond API gives are validated against the response schemas in the
 * backend's OpenAPI document (success envelopes and documented error bodies). Skipped without BOND_API_URL.
 *
 * Read-only by default. The write flow (quote → booking → status → payment order → forged verify → cancel) runs only
 * with CONTRACT_ALLOW_WRITES=1 and CONTRACT_SESSION_ID=<a bookable session uuid>, and refuses any API whose host is
 * not loopback unless CONTRACT_WRITE_HOST names it: point it at a local or staging API only, never production.
 * It holds one seat, creates one Razorpay order (test keys / fake gateway) and then cancels the booking; it never pays.
 */
import { strict as assert } from 'node:assert'
import { before, describe, it } from 'node:test'
import { findOperation, loadOpenApi, responseSchema, validate, type OpenApi } from './openapi'

const BASE = process.env.BOND_API_URL?.replace(/\/$/, '')
const skip = BASE ? false : 'BOND_API_URL not set'
const SESSION = process.env.CONTRACT_SESSION_ID
const host = BASE ? new URL(BASE).hostname : ''
const loopback = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(host)
const writesAllowed = process.env.CONTRACT_ALLOW_WRITES === '1' && Boolean(SESSION) && (loopback || process.env.CONTRACT_WRITE_HOST === host)
const skipWrites = skip || (writesAllowed ? false : 'set CONTRACT_ALLOW_WRITES=1 and CONTRACT_SESSION_ID (loopback API, or CONTRACT_WRITE_HOST=<staging host>)')
const API_PREFIX = BASE ? new URL(BASE).pathname.replace(/\/$/, '') : ''

let spec: OpenApi

/**
 * Known mismatches between the backend's OpenAPI schemas and its actual answers (backend-side defects, reported in
 * PRODUCTION_AUDIT/WEBSITE_FIX_REPORT.md). Each entry is exact and must still occur: when the backend fixes its
 * document, the test fails and the entry must be removed, so the list can only shrink.
 *  - POST /payments/verify 400 PAYMENT_VERIFICATION_FAILED answers error.details = { reason } (the operation's own
 *    description says so, and the website reads details.reason), but the 400 schema is ValidationErrorResponse,
 *    whose details is an array.
 */
const KNOWN_SPEC_DRIFT = new Set(['POST /payments/verify 400.error.details: expected array, got object'])
const driftSeen = new Set<string>()

/** Calls the API and asserts the answer matches the schema documented for that operation and status. */
async function checked(method: string, path: string, init: { json?: unknown; headers?: Record<string, string> } = {}) {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.json !== undefined) headers.set('Content-Type', 'application/json')
  const response = await fetch(`${BASE}${path}`, { method, headers, body: init.json === undefined ? undefined : JSON.stringify(init.json) })
  const body = await response.json().catch(() => null)
  if (response.status === 429) throw new Error(`RATE LIMITED on ${path} (Retry-After ${response.headers.get('retry-after')}s). Re-run later.`)
  const found = findOperation(spec, method, path.split('?')[0])
  assert.ok(found, `${method} ${API_PREFIX}${path} is not in the OpenAPI document`)
  const schema = responseSchema(found.operation, response.status)
  assert.ok(schema, `${method} ${path} answered ${response.status}, which the OpenAPI document does not list for ${found.template}`)
  const problems = validate(spec, schema, body, `${method} ${path} ${response.status}`).filter((problem) => {
    if (!KNOWN_SPEC_DRIFT.has(problem)) return true
    driftSeen.add(problem)
    return false
  })
  assert.deepEqual(problems, [])
  return { status: response.status, body }
}

before(async () => {
  if (BASE) spec = await loadOpenApi()
})

describe('live responses match the OpenAPI schemas (read-only)', { skip }, () => {
  it('GET /sessions and GET /sessions/{id}', async () => {
    const list = await checked('GET', '/sessions?page=1&limit=20')
    assert.equal(list.status, 200)
    const first = list.body.data[0]
    if (first) assert.equal((await checked('GET', `/sessions/${first.id}`)).status, 200)
    assert.equal((await checked('GET', `/sessions/${crypto.randomUUID()}`)).status, 404)
    assert.equal((await checked('GET', '/sessions/not-a-uuid')).status, 400)
  })

  it('GET /availability/calendar (success and validation error)', async () => {
    const from = new Date().toISOString().slice(0, 10)
    const to = new Date(Date.now() + 6 * 86_400_000).toISOString().slice(0, 10)
    assert.equal((await checked('GET', `/availability/calendar?from=${from}&to=${to}`)).status, 200)
    assert.equal((await checked('GET', '/availability/calendar?location=kovalam')).status, 400)
  })

  it('POST /bookings/quote, GET /bookings/{reference}, cancel, payment order and verify: documented error bodies', async () => {
    const token = { 'X-Booking-Token': 'x'.repeat(43) }
    assert.equal((await checked('POST', '/bookings/quote', { json: { sessionId: crypto.randomUUID(), seats: 1 } })).status, 404)
    assert.equal((await checked('GET', '/bookings/BPS-7KQ3M-9XD2H', { headers: token })).status, 404)
    assert.equal((await checked('POST', '/bookings/BPS-7KQ3M-9XD2H/cancel', { json: {}, headers: token })).status, 404)
    assert.equal((await checked('POST', '/payments/order', { json: { bookingReference: 'BPS-7KQ3M-9XD2H' }, headers: token })).status, 404)
    const forged = await checked('POST', '/payments/verify', { json: { razorpay_order_id: 'order_NXk2Lw7aZ1Yb3c', razorpay_payment_id: 'pay_NXk3AbCdEf12Gh', razorpay_signature: 'a'.repeat(64) } })
    assert.equal(forged.status, 400)
    assert.equal(forged.body.error.code, 'PAYMENT_VERIFICATION_FAILED')
  })

  it('GET /bookings/cancellation-policy', async () => {
    assert.equal((await checked('GET', '/bookings/cancellation-policy')).status, 200)
  })

  it('every known spec drift entry still occurs (remove an entry once the backend document is fixed)', () => {
    assert.deepEqual([...KNOWN_SPEC_DRIFT].filter((entry) => !driftSeen.has(entry)), [])
  })
})

describe('live booking write flow (opt-in; local or staging only)', { skip: skipWrites }, () => {
  it('quote → create → status → payment order → forged verify → cancel, every answer as documented', async () => {
    const quote = await checked('POST', '/bookings/quote', { json: { sessionId: SESSION, seats: 1 } })
    assert.equal(quote.status, 200)

    const key = crypto.randomUUID()
    const body = { sessionId: SESSION, seats: 1, paymentOption: 'deposit', contact: { name: 'Contract Test', email: 'contract-test@example.com', phone: '+919876543210' }, termsAccepted: true }
    const created = await checked('POST', '/bookings', { json: body, headers: { 'Idempotency-Key': key } })
    assert.equal(created.status, 201)
    const { reference, accessToken } = created.body.data

    // The same Idempotency-Key replays the same booking (no second hold) and rotates the access token.
    const replay = await checked('POST', '/bookings', { json: body, headers: { 'Idempotency-Key': key } })
    assert.equal(replay.body.data.reference, reference)
    const latest = { 'X-Booking-Token': replay.body.data.accessToken ?? accessToken }

    const status = await checked('GET', `/bookings/${reference}`, { headers: latest })
    assert.equal(status.status, 200)
    // The amounts are the server's (the website never sends one): the deposit the order charges comes from here.
    const { totalMinor, depositMinor } = status.body.data.amounts
    assert.ok(BigInt(depositMinor) > BigInt(0) && BigInt(depositMinor) <= BigInt(totalMinor))

    const order = await checked('POST', '/payments/order', { json: { bookingReference: reference }, headers: latest })
    assert.ok([200, 201].includes(order.status))
    assert.equal(String(order.body.data.checkout.amount), depositMinor, 'the order charges the server-computed deposit')

    const forged = await checked('POST', '/payments/verify', { json: { razorpay_order_id: order.body.data.checkout.orderId, razorpay_payment_id: 'pay_NXk3AbCdEf12Gh', razorpay_signature: 'a'.repeat(64) } })
    assert.equal(forged.status, 400)

    const cancelled = await checked('POST', `/bookings/${reference}/cancel`, { json: { reason: 'Contract test' }, headers: latest })
    assert.equal(cancelled.status, 200)
    // A repeated cancel is safe: it does not error with 5xx and stays documented.
    const again = await checked('POST', `/bookings/${reference}/cancel`, { json: { reason: 'Contract test' }, headers: latest })
    assert.ok(again.status < 500)
  })
})
