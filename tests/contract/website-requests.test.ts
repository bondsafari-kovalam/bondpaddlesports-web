/**
 * Offline contract test (always runs): every request the website's own services build for sessions, availability,
 * quotes, bookings, payments, booking status and cancellation is matched against the backend's OpenAPI document —
 * method + path, path/query parameters, required headers, and the request body against its schema
 * (additionalProperties: false included). Requests are recorded by an axios adapter; nothing is sent.
 */
import { strict as assert } from 'node:assert'
import { after, before, describe, it } from 'node:test'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'
import { api } from '@/lib/api/client'
import { bookingService } from '@/services/booking.service'
import { sessionService } from '@/services/session.service'
import { getBookingCatalogue } from '@/services/booking-search.service'
import { useAvailabilityStore } from '@/store/availability.store'
import { submitGroupBooking, toLiveBookingBody } from '@/lib/group-booking-service'
import { idempotencyKeyFor } from '@/lib/booking-token'
import type { BookingDraft } from '@/lib/group-booking'
import { installWindow, removeWindow } from '../unit/helpers'
import { findOperation, loadOpenApi, validate, type OpenApi } from './openapi'

const SESSION_A = '6d2a1c43-8f6b-4c63-9a52-1f0a7d4e5b11'
const SESSION_B = '0c9b7e15-2d34-4e6a-8f1b-7a2c5d9e3f40'
const OPTION = '46a28348-0132-4f74-889b-c828881cabee'
const REFERENCE = 'BPS-7KQ3M-9XD2H'
const GROUP = 'BPG-7KQ3M-9XD2H'
const TOKEN = 'q'.repeat(43)

let spec: OpenApi
const recorded: InternalAxiosRequestConfig[] = []
const original = api.defaults.adapter

/** Just enough of each documented answer for the services to carry on (only the requests are under test here). */
function answer(config: InternalAxiosRequestConfig): unknown {
  const url = config.url ?? ''
  if (url === '/locations') return { success: true, data: [], meta: { pagination: { page: 1, limit: 100, total: 0, totalPages: 0 } } }
  if (/^\/locations\/[^/]+\/activities$/.test(url)) return { success: true, data: [] }
  if (url === '/sessions') return { success: true, data: [], meta: { pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } } }
  if (url === '/availability/calendar') return { success: true, data: [] }
  if (url === '/bookings/group') return { success: true, data: { groupReference: GROUP, accessToken: TOKEN, bookings: [{ reference: REFERENCE }] } }
  return { success: true, data: { reference: REFERENCE, accessToken: TOKEN, checkout: {}, outcome: 'confirmed' } }
}

const draft = (overrides: Partial<BookingDraft> = {}): BookingDraft =>
  ({
    locationSlug: 'kovalam',
    date: '2027-01-10',
    people: 3,
    picks: [{ slug: 'kayaking', people: 3, sessionId: SESSION_A }],
    lead: { name: 'Asha Menon', phone: '98765 43210', email: 'asha@example.com' },
    paymentOption: 'deposit',
    ...overrides,
  }) as BookingDraft

before(async () => {
  spec = await loadOpenApi()
  installWindow()
  const adapter: AxiosAdapter = async (config) => {
    recorded.push(config)
    return { data: answer(config), status: 200, statusText: 'OK', headers: {}, config }
  }
  api.defaults.adapter = adapter

  // Exactly what the components call (use-live-booking, upcoming-sessions, the date picker, /book, the booking page).
  await getBookingCatalogue()
  await sessionService.list({ location: 'kovalam', from: '2027-01-10', to: '2027-01-10', limit: 100 })
  await sessionService.list({ location: 'kovalam', activity: 'kayaking', from: '2027-01-10', to: '2027-01-10', limit: 50 })
  await sessionService.getById(SESSION_A)
  await useAvailabilityStore.getState().loadMonth('kovalam', '', '2027-01-01')
  await useAvailabilityStore.getState().loadMonth('', 'kayaking', '2027-02-01')
  await bookingService.quote({ sessionId: SESSION_A, seats: 3 })
  await bookingService.quote({ sessionId: SESSION_A, items: [{ optionId: OPTION, quantity: 2 }] })
  for (const option of ['deposit', 'full'] as const) {
    const single = toLiveBookingBody(draft({ paymentOption: option }))
    await submitGroupBooking(single, idempotencyKeyFor(JSON.stringify(single)))
    const group = toLiveBookingBody(draft({ paymentOption: option, picks: [{ slug: 'kayaking', people: 3, sessionId: SESSION_A }, { slug: 'canoeing', people: 2, sessionId: SESSION_B }] }))
    await submitGroupBooking(group, idempotencyKeyFor(JSON.stringify(group)))
    // An activity sold in booking options sends units instead of people, alone or beside a per-person one.
    const byOption = { slug: 'kayaking', people: 3, sessionId: SESSION_A, items: [{ optionId: OPTION, quantity: 2 }] }
    for (const picks of [[byOption], [byOption, { slug: 'canoeing', people: 2, sessionId: SESSION_B }]]) {
      const body = toLiveBookingBody(draft({ paymentOption: option, picks }))
      await submitGroupBooking(body, idempotencyKeyFor(JSON.stringify(body)))
    }
  }
  await bookingService.get(REFERENCE, TOKEN)
  await bookingService.cancellationPolicy()
  await bookingService.paymentOrder({ bookingReference: REFERENCE }, TOKEN)
  await bookingService.paymentOrder({ groupReference: GROUP }, TOKEN)
  // Razorpay Checkout's handler response format (order_/pay_ ids, hex HMAC signature).
  await bookingService.verifyPayment({ razorpay_order_id: 'order_Q2c7JyEFrJYc1x', razorpay_payment_id: 'pay_Q2c7Ka9cLmN3pQ', razorpay_signature: 'b3c1'.repeat(16) })
  await bookingService.cancel(REFERENCE, TOKEN, 'Change of plans')
  await bookingService.cancel(REFERENCE, TOKEN)
})

after(() => {
  api.defaults.adapter = original
  removeWindow()
})

const label = (config: InternalAxiosRequestConfig) => `${config.method?.toUpperCase()} ${config.url}`

describe('website requests vs the backend OpenAPI (offline)', () => {
  it('covers sessions, availability, quote, booking, group booking, payment order, verify, status and cancellation', () => {
    const seen = new Set(recorded.map((config) => findOperation(spec, config.method ?? 'get', config.url ?? '')?.template).map(String))
    for (const template of ['/sessions', '/sessions/{id}', '/availability/calendar', '/bookings/quote', '/bookings', '/bookings/group', '/bookings/{reference}', '/bookings/cancellation-policy', '/bookings/{reference}/cancel', '/payments/order', '/payments/verify', '/locations']) {
      assert.ok(seen.has(template), `no request recorded for ${template}`)
    }
  })

  it('every request is a documented operation', () => {
    const unknown = recorded.filter((config) => !findOperation(spec, config.method ?? 'get', config.url ?? '')).map(label)
    assert.deepEqual(unknown, [])
  })

  it('path and query parameters match their schemas; no undocumented query parameter is sent', () => {
    const problems: string[] = []
    for (const config of recorded) {
      const found = findOperation(spec, config.method ?? 'get', config.url ?? '')
      if (!found) continue
      const documented = found.operation.parameters ?? []
      for (const parameter of documented.filter((p) => p.in === 'path')) problems.push(...validate(spec, parameter.schema, found.params[parameter.name], `${label(config)} path.${parameter.name}`))
      const query = Object.fromEntries(Object.entries((config.params ?? {}) as Record<string, unknown>).filter(([, value]) => value !== undefined))
      for (const parameter of documented.filter((p) => p.in === 'query')) {
        if (parameter.required && !(parameter.name in query)) problems.push(`${label(config)} query.${parameter.name}: required`)
        if (parameter.name in query) problems.push(...validate(spec, parameter.schema, query[parameter.name], `${label(config)} query.${parameter.name}`))
      }
      for (const name of Object.keys(query)) if (!documented.some((p) => p.in === 'query' && p.name === name)) problems.push(`${label(config)} query.${name}: not documented`)
    }
    assert.deepEqual(problems, [])
  })

  it('required headers are sent (X-Booking-Token for guest access, Idempotency-Key for bookings)', () => {
    const problems: string[] = []
    for (const config of recorded) {
      const found = findOperation(spec, config.method ?? 'get', config.url ?? '')
      for (const parameter of (found?.operation.parameters ?? []).filter((p) => p.in === 'header' && p.required)) {
        const value = config.headers?.get?.(parameter.name) ?? (config.headers as Record<string, unknown> | undefined)?.[parameter.name]
        if (!value) problems.push(`${label(config)} header ${parameter.name}: missing`)
        else problems.push(...validate(spec, parameter.schema, String(value), `${label(config)} header.${parameter.name}`))
      }
    }
    for (const config of recorded.filter((c) => c.method === 'post' && (c.url === '/bookings' || c.url === '/bookings/group'))) {
      assert.ok(config.headers?.get?.('Idempotency-Key'), `${label(config)}: Idempotency-Key`)
    }
    assert.deepEqual(problems, [])
  })

  it('request bodies match the documented schemas (strict: no extra fields, no amounts)', () => {
    const problems: string[] = []
    for (const config of recorded.filter((c) => c.method === 'post')) {
      const found = findOperation(spec, 'post', config.url ?? '')
      const schema = found?.operation.requestBody?.content['application/json']?.schema
      const body = typeof config.data === 'string' ? JSON.parse(config.data) : (config.data ?? {})
      if (!schema) {
        if (Object.keys(body).length) problems.push(`${label(config)}: sends a body the API does not document`)
        continue
      }
      problems.push(...validate(spec, schema, body, label(config)))
      if (/amount|price|total|minor/i.test(JSON.stringify(body))) problems.push(`${label(config)}: carries a money field`)
    }
    assert.deepEqual(problems, [])
  })
})

describe('the contract checker itself rejects wrong requests', () => {
  it('flags an extra money field, a missing required field and a malformed session id', () => {
    const create = recorded.find((c) => c.method === 'post' && c.url === '/bookings')
    assert.ok(create)
    const schema = findOperation(spec, 'post', '/bookings')?.operation.requestBody?.content['application/json']?.schema
    const body = JSON.parse(String(create.data))
    assert.notDeepEqual(validate(spec, schema, { ...body, amountMinor: 1 }, 'extra'), [])
    const { sessionId: _sessionId, ...missing } = body
    assert.notDeepEqual(validate(spec, schema, missing, 'missing'), [])
    assert.notDeepEqual(validate(spec, schema, { ...body, sessionId: 'not-a-uuid' }, 'uuid'), [])
    assert.ok(!findOperation(spec, 'post', '/bookings/made-up/route'))
  })
})
