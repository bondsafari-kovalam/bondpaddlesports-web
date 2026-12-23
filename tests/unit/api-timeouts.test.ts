import { strict as assert } from 'node:assert'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { API_TIMEOUT_MS, ApiError, WRITE_TIMEOUT_MS, api, isNoAnswer } from '@/lib/api/client'
import { bookingErrorMessage, bookingService, failedPaymentReason } from '@/services/booking.service'
import { sessionService } from '@/services/session.service'
import { submitGroupBooking } from '@/lib/group-booking-service'
import { idempotencyKeyFor, readBookingToken } from '@/lib/booking-token'
import { installWindow, removeWindow } from './helpers'

/** W-009: which calls wait how long, what a timeout tells the guest, and that nothing is retried automatically. */
const original = api.defaults.adapter
let calls: InternalAxiosRequestConfig[] = []

function adapter(answer: (config: InternalAxiosRequestConfig, index: number) => unknown): AxiosAdapter {
  return async (config) => {
    calls.push(config)
    const result = answer(config, calls.length - 1)
    if (result instanceof Error) throw result
    return { data: result, status: 200, statusText: 'OK', headers: {}, config }
  }
}
const timeoutError = (config: InternalAxiosRequestConfig) => new AxiosError(`timeout of ${config.timeout}ms exceeded`, 'ECONNABORTED', config)
const ok = (data: unknown) => ({ success: true, data })
const CONTACT = { name: 'Asha Menon', email: 'asha@example.test', phone: '+919876543210' }
const SESSION = '0f6f5e2a-1c1b-4f5e-9b55-8f1d2c3b4a5d'

beforeEach(() => {
  calls = []
  installWindow()
})
afterEach(() => {
  api.defaults.adapter = original
  removeWindow()
})

describe('W-009 API timeouts', () => {
  it('reads keep the short default; booking and payment writes wait longer than the API’s 15 s request timeout', async () => {
    assert.equal(API_TIMEOUT_MS, 10_000)
    assert.ok(WRITE_TIMEOUT_MS > 15_000)
    api.defaults.adapter = adapter((config) => (config.url === '/sessions' ? { success: true, data: [], meta: { pagination: { total: 0 } } } : ok({ checkout: {}, outcome: 'confirmed', reference: 'BPS-AAAAA-BBBBB' })))
    await sessionService.list({})
    await bookingService.get('BPS-AAAAA-BBBBB', 't')
    await bookingService.quote({ sessionId: SESSION, seats: 1 })
    await bookingService.create({ sessionId: SESSION, seats: 1, paymentOption: 'deposit', contact: CONTACT, termsAccepted: true }, 'key-1')
    await bookingService.createGroup({ items: [{ sessionId: SESSION, seats: 1 }], paymentOption: 'deposit', contact: CONTACT, termsAccepted: true }, 'key-2')
    await bookingService.paymentOrder({ bookingReference: 'BPS-AAAAA-BBBBB' }, 't')
    await bookingService.verifyPayment({ razorpay_order_id: 'order_AAAAAA', razorpay_payment_id: 'pay_AAAAAA', razorpay_signature: 'a'.repeat(64) })
    await bookingService.cancel('BPS-AAAAA-BBBBB', 't')
    const timeouts = Object.fromEntries(calls.map((config) => [`${config.method?.toUpperCase()} ${config.url}`, config.timeout]))
    assert.deepEqual(timeouts, {
      'GET /sessions': API_TIMEOUT_MS,
      'GET /bookings/BPS-AAAAA-BBBBB': API_TIMEOUT_MS,
      'POST /bookings/quote': API_TIMEOUT_MS,
      'POST /bookings': WRITE_TIMEOUT_MS,
      'POST /bookings/group': WRITE_TIMEOUT_MS,
      'POST /payments/order': WRITE_TIMEOUT_MS,
      'POST /payments/verify': WRITE_TIMEOUT_MS,
      'POST /bookings/BPS-AAAAA-BBBBB/cancel': WRITE_TIMEOUT_MS,
    })
    // The longer timeout never drops the token header.
    assert.equal(calls.find((config) => config.url === '/payments/order')?.headers['X-Booking-Token'], 't')
  })

  it('a timed-out booking is not retried automatically, and the guest is told a retry is safe', async () => {
    api.defaults.adapter = adapter((config) => timeoutError(config))
    installWindow()
    const body = { kind: 'single' as const, sessionId: SESSION, seats: 2, paymentOption: 'deposit' as const, contact: CONTACT }
    const result = await submitGroupBooking(body, idempotencyKeyFor(JSON.stringify(body)))
    assert.equal(calls.length, 1, 'exactly one request')
    assert.equal(result.ok, false)
    assert.match(result.ok ? '' : result.message, /didn’t get an answer .* you won’t be booked or charged twice/)
  })

  it('pressing Confirm again after a timeout sends the same Idempotency-Key and keeps the newest access token', async () => {
    installWindow()
    const body = { kind: 'single' as const, sessionId: SESSION, seats: 2, paymentOption: 'deposit' as const, contact: CONTACT }
    api.defaults.adapter = adapter((config, index) => (index === 0 ? timeoutError(config) : ok({ reference: 'BPS-AAAAA-BBBBB', accessToken: 'rotated-token' })))
    await submitGroupBooking(body, idempotencyKeyFor(JSON.stringify(body)))
    const second = await submitGroupBooking(body, idempotencyKeyFor(JSON.stringify(body)))
    assert.equal(second.ok, true)
    assert.equal(calls.length, 2)
    assert.equal(calls[0].headers['Idempotency-Key'], calls[1].headers['Idempotency-Key'])
    assert.equal(readBookingToken('BPS-AAAAA-BBBBB'), 'rotated-token')
  })

  it('a verify timeout is never reported as a failed payment (the page waits for the webhook instead)', async () => {
    api.defaults.adapter = adapter((config) => timeoutError(config))
    const error = await bookingService.verifyPayment({ razorpay_order_id: 'order_AAAAAA', razorpay_payment_id: 'pay_AAAAAA', razorpay_signature: 'a'.repeat(64) }).then(() => null, (caught: unknown) => caught)
    assert.ok(error instanceof ApiError)
    assert.equal(calls.length, 1)
    assert.ok(isNoAnswer(error))
    assert.equal(failedPaymentReason(error), undefined)
  })

  it('an answered error is not mistaken for “no answer”', () => {
    assert.equal(isNoAnswer(new ApiError('m', 503, 'SERVICE_UNAVAILABLE')), false)
    assert.equal(isNoAnswer(new Error('x')), false)
    assert.equal(bookingErrorMessage(new ApiError('m', 503, 'SERVICE_UNAVAILABLE')), 'Booking is temporarily unavailable. Please try again shortly.')
    assert.match(bookingErrorMessage(new ApiError('Network Error', undefined, 'ERR_NETWORK')), /didn’t get an answer/)
  })
})
