/**
 * Contract tests against a running Bond API (read-only and refused requests only: they never create a booking,
 * hold seats or create a payment order). Run with:
 *   BOND_API_URL=http://<host>:3002/api/v1 npm run test:contract
 * Skipped when BOND_API_URL is not set. Optional SITE_ORIGIN (default http://localhost:3000) checks CORS.
 *
 * Mind the API's rate limits: booking/cancel requests share a "forms" limit of 10 per hour and the calendar an
 * "expensive" limit of 10 per minute, so run this suite at most once an hour against the same API.
 *
 * They check the request shapes and headers the website sends and the error codes it handles. Successful bookings,
 * quotes and payments need a real bookable session and Razorpay test keys, so they are not covered here.
 */
import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'

const BASE = process.env.BOND_API_URL?.replace(/\/$/, '')
const ORIGIN = process.env.SITE_ORIGIN ?? 'http://localhost:3000'
const skip = BASE ? false : 'BOND_API_URL not set'

/** A well-formed UUID that names no session (random v4, generated per run). */
const UNKNOWN_SESSION = crypto.randomUUID()
const FAKE_TOKEN = 'x'.repeat(43)
const CONTACT = { name: 'Contract Test', email: 'contract-test@example.com', phone: '+919876543210' }

async function call(path: string, init: RequestInit & { json?: unknown } = {}) {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.json !== undefined) headers.set('Content-Type', 'application/json')
  const response = await fetch(`${BASE}${path}`, { ...init, headers, body: init.json !== undefined ? JSON.stringify(init.json) : init.body })
  const body = await response.json().catch(() => null)
  // A rate limit says nothing about the contract: fail with a clear reason instead of a confusing assertion.
  if (response.status === 429) throw new Error(`RATE LIMITED by the API on ${path} (RateLimit-Policy ${response.headers.get('ratelimit-policy')}, Retry-After ${response.headers.get('retry-after')}s). Re-run later.`)
  return { status: response.status, headers: response.headers, body }
}

const errorCode = (body: { error?: { code?: string } } | null) => body?.error?.code
const fields = (body: { error?: { details?: { field?: string }[] } } | null) => (Array.isArray(body?.error?.details) ? body.error.details.map((detail) => detail.field) : [])

describe('GET /sessions', { skip }, () => {
  it('returns the paged envelope, and every item has the documented fields', async () => {
    const { status, body } = await call('/sessions?page=1&limit=20')
    assert.equal(status, 200)
    assert.equal(body.success, true)
    assert.ok(Array.isArray(body.data))
    for (const key of ['page', 'limit', 'total', 'totalPages']) assert.equal(typeof body.meta.pagination[key], 'number', key)
    for (const session of body.data) {
      for (const key of ['id', 'startsAt', 'endsAt', 'timezone', 'localDate', 'localStartTime', 'localEndTime', 'durationMinutes', 'remainingSeats', 'minPerBooking', 'maxPerBooking']) assert.ok(key in session, key)
      assert.match(session.price.amountMinor, /^\d+$/)
      assert.equal(session.bookable, true)
      assert.ok(session.maxPerBooking <= session.remainingSeats)
    }
  })
  it('answers an unknown location slug with an empty list', async () => {
    const { status, body } = await call('/sessions?location=no-such-place-contract-test')
    assert.equal(status, 200)
    assert.deepEqual(body.data, [])
  })
  it('rejects ranges over 62 days and malformed slugs', async () => {
    assert.equal(errorCode((await call('/sessions?from=2026-01-01&to=2026-04-30')).body), 'VALIDATION_ERROR')
    assert.equal(errorCode((await call('/sessions?location=Bad_Slug')).body), 'VALIDATION_ERROR')
  })
  it('GET /sessions/{id}: 404 for an unknown UUID, 400 for a non-UUID', async () => {
    assert.equal((await call(`/sessions/${UNKNOWN_SESSION}`)).status, 404)
    assert.equal((await call('/sessions/not-a-uuid')).status, 400)
  })
})

describe('GET /availability/calendar', { skip }, () => {
  it('returns one documented state per day, location optional', async () => {
    const { status, body } = await call('/availability/calendar?activity=kayaking&from=2026-12-01&to=2026-12-07')
    assert.equal(status, 200)
    assert.deepEqual(body.data.map((day: { date: string }) => day.date), ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'])
    for (const day of body.data) {
      assert.ok(['available', 'full', 'closed', 'none'].includes(day.state), day.state)
      assert.equal(typeof day.sessions, 'number')
    }
  })
  it('requires from/to and limits the range to 93 days', async () => {
    assert.deepEqual(fields((await call('/availability/calendar?location=kovalam')).body).sort(), ['query.from', 'query.to'])
    assert.equal(errorCode((await call('/availability/calendar?from=2026-01-01&to=2026-06-30')).body), 'VALIDATION_ERROR')
  })
})

describe('POST /bookings/quote', { skip }, () => {
  it('404 for an unknown session', async () => {
    const { status, body } = await call('/bookings/quote', { method: 'POST', json: { sessionId: UNKNOWN_SESSION, seats: 2 } })
    assert.equal(status, 404)
    assert.equal(errorCode(body), 'NOT_FOUND')
  })
  it('rejects non-UUIDs, zero seats and any client-sent amount', async () => {
    assert.deepEqual(fields((await call('/bookings/quote', { method: 'POST', json: { sessionId: '6d2a…', seats: 3 } })).body), ['body.sessionId'])
    assert.deepEqual(fields((await call('/bookings/quote', { method: 'POST', json: { sessionId: UNKNOWN_SESSION, seats: 0 } })).body), ['body.seats'])
    assert.equal(errorCode((await call('/bookings/quote', { method: 'POST', json: { sessionId: UNKNOWN_SESSION, seats: 1, amount: 1 } })).body), 'VALIDATION_ERROR')
  })
})

describe('POST /bookings and /bookings/group', { skip }, () => {
  const body = { sessionId: UNKNOWN_SESSION, seats: 1, contact: CONTACT, termsAccepted: true }
  it('requires an Idempotency-Key', async () => {
    assert.deepEqual(fields((await call('/bookings', { method: 'POST', json: body })).body), ['headers.idempotency-key'])
  })
  it('accepts the website’s body shape (404 only because the session does not exist)', async () => {
    const single = await call('/bookings', { method: 'POST', json: body, headers: { 'Idempotency-Key': crypto.randomUUID() } })
    assert.equal(single.status, 404)
    const group = await call('/bookings/group', { method: 'POST', json: { items: [{ sessionId: UNKNOWN_SESSION, seats: 1 }, { sessionId: crypto.randomUUID(), seats: 2 }], contact: CONTACT, termsAccepted: true }, headers: { 'Idempotency-Key': crypto.randomUUID() } })
    assert.equal(group.status, 404)
  })
  it('rejects a local phone format, a bad email, unaccepted terms and an empty group', async () => {
    const send = (json: unknown, path = '/bookings') => call(path, { method: 'POST', json, headers: { 'Idempotency-Key': crypto.randomUUID() } })
    assert.deepEqual(fields((await send({ ...body, contact: { ...CONTACT, phone: '98765 43210' } })).body), ['body.contact.phone'])
    assert.deepEqual(fields((await send({ ...body, contact: { ...CONTACT, email: 'nope' } })).body), ['body.contact.email'])
    assert.deepEqual(fields((await send({ ...body, termsAccepted: false })).body), ['body.termsAccepted'])
    assert.deepEqual(fields((await send({ items: [], contact: CONTACT, termsAccepted: true }, '/bookings/group')).body), ['body.items'])
  })
  it('accepts paymentOption deposit or full on both endpoints (404 only because the session does not exist)', async () => {
    const send = (json: unknown, path = '/bookings') => call(path, { method: 'POST', json, headers: { 'Idempotency-Key': crypto.randomUUID() } })
    for (const paymentOption of ['deposit', 'full']) {
      assert.equal((await send({ ...body, paymentOption })).status, 404, paymentOption)
      assert.equal((await send({ items: [{ sessionId: UNKNOWN_SESSION, seats: 1 }], contact: CONTACT, termsAccepted: true, paymentOption }, '/bookings/group')).status, 404, paymentOption)
    }
  })
  it('rejects an unknown paymentOption', async () => {
    const send = (json: unknown, path = '/bookings') => call(path, { method: 'POST', json, headers: { 'Idempotency-Key': crypto.randomUUID() } })
    assert.deepEqual(fields((await send({ ...body, paymentOption: 'half' })).body), ['body.paymentOption'])
    assert.deepEqual(fields((await send({ items: [{ sessionId: UNKNOWN_SESSION, seats: 1 }], contact: CONTACT, termsAccepted: true, paymentOption: 'half' }, '/bookings/group')).body), ['body.paymentOption'])
  })
})

describe('booking access (X-Booking-Token)', { skip }, () => {
  it('GET /bookings/{reference}: wrong or missing token → 404; malformed reference → 400', async () => {
    assert.equal((await call('/bookings/BPS-7KQ3M-9XD2H', { headers: { 'X-Booking-Token': FAKE_TOKEN } })).status, 404)
    assert.equal((await call('/bookings/BPS-7KQ3M-9XD2H')).status, 404)
    assert.equal((await call('/bookings/12-12-26', { headers: { 'X-Booking-Token': FAKE_TOKEN } })).status, 400)
  })
  it('POST /bookings/{reference}/cancel with a wrong token → 404', async () => {
    assert.equal((await call('/bookings/BPS-7KQ3M-9XD2H/cancel', { method: 'POST', json: { reason: 'Contract test' }, headers: { 'X-Booking-Token': FAKE_TOKEN } })).status, 404)
  })
})

describe('payments', { skip }, () => {
  it('POST /payments/order: wrong token → 404; exactly one of bookingReference / groupReference', async () => {
    const headers = { 'X-Booking-Token': FAKE_TOKEN }
    assert.equal((await call('/payments/order', { method: 'POST', json: { bookingReference: 'BPS-7KQ3M-9XD2H' }, headers })).status, 404)
    assert.equal((await call('/payments/order', { method: 'POST', json: { groupReference: 'BPG-7KQ3M-9XD2H' }, headers })).status, 404)
    assert.equal(errorCode((await call('/payments/order', { method: 'POST', json: {}, headers })).body), 'VALIDATION_ERROR')
    assert.equal(errorCode((await call('/payments/order', { method: 'POST', json: { bookingReference: 'BPS-7KQ3M-9XD2H', groupReference: 'BPG-7KQ3M-9XD2H' }, headers })).body), 'VALIDATION_ERROR')
  })
  it('POST /payments/verify: placeholder signature → 400 VALIDATION_ERROR; forged signature → invalid_signature', async () => {
    const placeholder = await call('/payments/verify', { method: 'POST', json: { razorpay_order_id: 'order_NXk2Lw7aZ1Yb3c', razorpay_payment_id: 'pay_NXk3AbCdEf12Gh', razorpay_signature: '9b1c…64 hex chars' } })
    assert.deepEqual(fields(placeholder.body), ['body.razorpay_signature'])
    const forged = await call('/payments/verify', { method: 'POST', json: { razorpay_order_id: 'order_NXk2Lw7aZ1Yb3c', razorpay_payment_id: 'pay_NXk3AbCdEf12Gh', razorpay_signature: 'a'.repeat(64) } })
    assert.equal(forged.status, 400)
    assert.equal(errorCode(forged.body), 'PAYMENT_VERIFICATION_FAILED')
    assert.equal(forged.body.error.details.reason, 'invalid_signature')
  })
})

describe('CORS for the website origin', { skip }, () => {
  it('allows the headers the booking flow sends', async () => {
    const response = await fetch(`${BASE}/bookings`, { method: 'OPTIONS', headers: { Origin: ORIGIN, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type,idempotency-key,x-booking-token' } })
    assert.ok(response.status === 204 || response.status === 200)
    assert.equal(response.headers.get('access-control-allow-origin'), ORIGIN)
    const allowed = (response.headers.get('access-control-allow-headers') ?? '').toLowerCase()
    for (const header of ['content-type', 'idempotency-key', 'x-booking-token']) assert.ok(allowed.includes(header), header)
  })
})
