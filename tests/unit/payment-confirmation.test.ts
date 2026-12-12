import { strict as assert } from 'node:assert'
import { afterEach, describe, it } from 'node:test'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'
import { ApiError, api } from '@/lib/api/client'
import { CONFIRM_POLL_MS, CONFIRM_POLL_TIMEOUT_MS, pollConfirmation } from '@/lib/booking-status'
import { bookingErrorMessage, bookingService, failedPaymentReason } from '@/services/booking.service'
import type { BookingStatus, GuestBooking } from '@/types/booking'

/** An API error as the client builds it from a failed response. */
const apiError = (status: number, code: string, details?: unknown, retryAfter?: number) => new ApiError('m', status, code, 'req_1', details, retryAfter)

describe('backend error codes → guest messages', () => {
  it('RATE_LIMITED (429) gives the Retry-After wait in seconds', () => {
    assert.equal(bookingErrorMessage(apiError(429, 'RATE_LIMITED', undefined, 17)), 'Too many attempts, please try again in 17 seconds.')
  })
  it('BOOKING_NOT_CONFIGURED (422, deposit_not_configured) points to WhatsApp', () => {
    assert.equal(bookingErrorMessage(apiError(422, 'BOOKING_NOT_CONFIGURED', { reason: 'deposit_not_configured' })), 'Online booking isn’t open for this date yet. Please contact us on WhatsApp.')
  })
  it('INSUFFICIENT_CAPACITY (409) uses details.remainingSeats', () => {
    assert.match(bookingErrorMessage(apiError(409, 'INSUFFICIENT_CAPACITY', { remainingSeats: 2 }), 5), /Not enough places left: only 2 left/)
    assert.match(bookingErrorMessage(apiError(409, 'INSUFFICIENT_CAPACITY', { remainingSeats: 0 })), /now full/)
    assert.match(bookingErrorMessage(apiError(409, 'INSUFFICIENT_CAPACITY', [{ field: 'items[1]', remainingSeats: 1 }])), /only 1 left/)
  })
  it('SESSION_NOT_BOOKABLE (409) asks for another time', () => {
    assert.equal(bookingErrorMessage(apiError(409, 'SESSION_NOT_BOOKABLE')), 'This time is no longer available, please pick another.')
  })
  it('PARTICIPANT_LIMIT (422) shows the allowed range from details.min / details.max', () => {
    assert.equal(bookingErrorMessage(apiError(422, 'PARTICIPANT_LIMIT', { min: 2, max: 6 })), 'This time takes between 2 and 6 people per booking.')
    assert.equal(bookingErrorMessage(apiError(422, 'PARTICIPANT_LIMIT', { min: 1, max: 1 })), 'This time takes exactly 1 person per booking.')
    assert.equal(bookingErrorMessage(apiError(422, 'PARTICIPANT_LIMIT')), 'That number of people isn’t allowed for this time.')
  })
  it('keeps the HOLD_EXPIRED and IDEMPOTENCY_KEY_REUSED handling', () => {
    assert.match(bookingErrorMessage(apiError(409, 'HOLD_EXPIRED')), /hold has ended/)
    assert.match(bookingErrorMessage(apiError(422, 'IDEMPOTENCY_KEY_REUSED')), /press Confirm again/)
  })
})

describe('after Razorpay success: which verify failures mean "Payment failed"', () => {
  it('only PAYMENT_VERIFICATION_FAILED with a listed reason', () => {
    for (const reason of ['invalid_signature', 'payment_failed', 'amount_mismatch', 'order_mismatch', 'payment_not_captured']) {
      assert.equal(failedPaymentReason(apiError(400, 'PAYMENT_VERIFICATION_FAILED', { reason })), reason)
    }
  })
  it('never for a network error, timeout, 5xx, 429 or another reason (the webhook may still confirm it)', () => {
    assert.equal(failedPaymentReason(new ApiError('Network Error', undefined, 'ERR_NETWORK')), undefined)
    assert.equal(failedPaymentReason(new ApiError('timeout of 10000ms exceeded', undefined, 'ECONNABORTED')), undefined)
    assert.equal(failedPaymentReason(apiError(503, 'SERVICE_UNAVAILABLE')), undefined)
    assert.equal(failedPaymentReason(apiError(500, 'INTERNAL_ERROR')), undefined)
    assert.equal(failedPaymentReason(apiError(429, 'RATE_LIMITED', undefined, 30)), undefined)
    assert.equal(failedPaymentReason(apiError(400, 'PAYMENT_VERIFICATION_FAILED', { reason: 'unknown_order' })), undefined)
    assert.equal(failedPaymentReason(new Error('boom')), undefined)
  })
})

describe('verify fallback: polling GET /bookings/{reference} (mocked HTTP)', () => {
  const originalAdapter = api.defaults.adapter
  afterEach(() => {
    api.defaults.adapter = originalAdapter
  })

  const MEMBERS = ['BPS-AAAAA-11111', 'BPS-AAAAA-22222']
  const TOKEN = 'tok_'.padEnd(43, 'x')

  /** Fakes the API: answers GET /bookings/{ref} from `statusAt(call)`; records every request. */
  function mockApi(statusAt: (round: number, reference: string) => BookingStatus | 'network-error' | 503) {
    const requests: { url: string; token: unknown }[] = []
    let round = 0
    const adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
      const reference = decodeURIComponent(String(config.url).split('/').pop() ?? '')
      requests.push({ url: String(config.url), token: config.headers?.['X-Booking-Token'] })
      const status = statusAt(round, reference)
      if (status === 'network-error') throw Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK', config })
      if (status === 503) {
        const response = { data: { success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'busy' } }, status: 503, statusText: '', headers: {}, config }
        throw Object.assign(new Error('Request failed with status code 503'), { isAxiosError: true, config, response })
      }
      const booking = { reference, status, paymentStatus: status === 'confirmed' ? 'deposit_paid' : 'unpaid' } as unknown as GuestBooking
      return { data: { success: true, data: booking }, status: 200, statusText: 'OK', headers: {}, config }
    }
    api.defaults.adapter = adapter
    return { requests, nextRound: () => round++ }
  }

  /** The booking page's loader: every member of the group, with the booking token; null when a read fails. */
  const loader = (fake: { nextRound: () => number }) => async () => {
    try {
      return await Promise.all(MEMBERS.map((ref) => bookingService.get(ref, TOKEN)))
    } catch {
      return null
    } finally {
      fake.nextRound()
    }
  }

  it('checks every 3 seconds for up to 30 seconds', () => {
    assert.equal(CONFIRM_POLL_MS, 3000)
    assert.equal(CONFIRM_POLL_TIMEOUT_MS, 30_000)
  })

  it('reads each booking of the group with X-Booking-Token and stops once all are confirmed', async () => {
    // The webhook confirms the first booking at round 1 and the second at round 2.
    const fake = mockApi((round, ref) => (round >= (ref === MEMBERS[0] ? 1 : 2) ? 'confirmed' : 'pending_payment'))
    const waits: number[] = []
    const state = await pollConfirmation(loader(fake), { wait: async (ms) => void waits.push(ms) })
    assert.equal(state, 'confirmed')
    assert.deepEqual(waits, [3000, 3000, 3000])
    assert.deepEqual(fake.requests.map((r) => r.url), [...MEMBERS, ...MEMBERS, ...MEMBERS].map((ref) => `/bookings/${ref}`))
    assert.ok(fake.requests.every((r) => r.token === TOKEN))
  })

  it('keeps going through network errors and 503s', async () => {
    const fake = mockApi((round) => (round === 0 ? 'network-error' : round === 1 ? 503 : 'confirmed'))
    assert.equal(await pollConfirmation(loader(fake), { wait: async () => {} }), 'confirmed')
  })

  it('gives up after 30 seconds (10 reads) as still pending, so the guest sees "we’re confirming"', async () => {
    const fake = mockApi(() => 'pending_payment')
    let waited = 0
    const state = await pollConfirmation(loader(fake), { wait: async (ms) => void (waited += ms) })
    assert.equal(state, 'pending')
    assert.equal(waited, 30_000)
    assert.equal(fake.requests.length, 10 * MEMBERS.length)
  })

  it('stops early when a booking was cancelled instead (refund)', async () => {
    const fake = mockApi((round, ref) => (round === 0 && ref === MEMBERS[1] ? 'cancelled' : 'pending_payment'))
    assert.equal(await pollConfirmation(loader(fake), { wait: async () => {} }), 'not-confirmed')
  })
})
