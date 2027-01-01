import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { ApiError } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import { confirmationState, hasPaymentChoice, payNowMinor, sumQuotes, type LineQuote } from '@/lib/booking-status'
import { bookingErrorMessage, quoteErrorMessage, rateLimitMessage, verificationFailureReason } from '@/services/booking.service'
import type { ApiQuote } from '@/types/booking'

const quote = (overrides: Partial<ApiQuote> = {}): LineQuote => ({
  status: 'ready',
  quote: {
    sessionId: '6d2a1c43-8f6b-4c63-9a52-1f0a7d4e5b11',
    currency: 'INR',
    priceUnit: 'per_person',
    unitPriceMinor: '150000',
    priceSource: 'activity',
    participants: 3,
    totalMinor: '450000',
    depositMinor: '112500',
    balanceMinor: '337500',
    deposit: { ruleSource: 'activity', ruleType: 'percentage', percentageBp: 2500 },
    holdMinutes: 15,
    limits: { min: 1, max: 8 },
    ...overrides,
  },
})

describe('payNowMinor / hasPaymentChoice (amount shown for the chosen payment option)', () => {
  const total = { totalMinor: '450000', depositMinor: '90000' }
  it('shows the deposit for "deposit" and the whole total for "full"', () => {
    assert.equal(hasPaymentChoice(total), true)
    assert.equal(payNowMinor(total, 'deposit'), '90000')
    assert.equal(payNowMinor(total, 'full'), '450000')
  })
  it('offers no choice when the deposit already is the total (a "full" deposit rule)', () => {
    const whole = { totalMinor: '450000', depositMinor: '450000' }
    assert.equal(hasPaymentChoice(whole), false)
    assert.equal(payNowMinor(whole, 'deposit'), '450000')
  })
  it('compares exact minor units, not strings', () => {
    assert.equal(hasPaymentChoice({ totalMinor: '100000', depositMinor: '90000' }), true)
  })
})

describe('sumQuotes (booking totals come only from server quotes)', () => {
  it('adds totals, deposits and balances exactly', () => {
    const total = sumQuotes(['kayaking', 'canoeing'], { kayaking: quote(), canoeing: quote({ totalMinor: '200001', depositMinor: '200001', balanceMinor: '0', holdMinutes: 10 }) })
    assert.deepEqual(total, { currency: 'INR', totalMinor: '650001', depositMinor: '312501', balanceMinor: '337500', holdMinutes: 10 })
  })
  it('is null until every activity has a ready quote', () => {
    assert.equal(sumQuotes(['kayaking', 'canoeing'], { kayaking: quote(), canoeing: { status: 'loading' } }), null)
    assert.equal(sumQuotes(['kayaking'], { kayaking: { status: 'error', message: 'x' } }), null)
    assert.equal(sumQuotes([], {}), null)
  })
  it('never adds different currencies', () => {
    assert.equal(sumQuotes(['a', 'b'], { a: quote(), b: quote({ currency: 'USD' }) }), null)
  })
})

describe('confirmationState (payment recovery polling)', () => {
  it('is confirmed only when every booking is confirmed or completed', () => {
    assert.equal(confirmationState([{ status: 'confirmed', paymentStatus: 'deposit_paid' }]), 'confirmed')
    assert.equal(confirmationState([{ status: 'confirmed', paymentStatus: 'paid' }, { status: 'pending_payment', paymentStatus: 'unpaid' }]), 'pending')
  })
  it('keeps waiting through an expired hold (a late confirmation can still arrive)', () => {
    assert.equal(confirmationState([{ status: 'expired', paymentStatus: 'unpaid' }]), 'pending')
  })
  it('stops when the payment will be refunded or the booking was cancelled', () => {
    assert.equal(confirmationState([{ status: 'cancelled', paymentStatus: 'refund_pending' }]), 'not-confirmed')
    assert.equal(confirmationState([{ status: 'expired', paymentStatus: 'refund_pending' }]), 'not-confirmed')
  })
  it('treats an empty list as pending', () => {
    assert.equal(confirmationState([]), 'pending')
  })
})

describe('API error handling', () => {
  it('reads PAYMENT_VERIFICATION_FAILED details.reason (object form, as the API sends it)', () => {
    const error = new ApiError('The payment could not be verified', 400, 'PAYMENT_VERIFICATION_FAILED', 'r1', { reason: 'invalid_signature' })
    assert.equal(verificationFailureReason(error), 'invalid_signature')
    assert.equal(verificationFailureReason(new ApiError('x', 400, 'PAYMENT_VERIFICATION_FAILED', 'r', [{ reason: 'amount_mismatch' }])), 'amount_mismatch')
    assert.equal(verificationFailureReason(new ApiError('x', 503, 'SERVICE_UNAVAILABLE')), undefined)
    assert.equal(verificationFailureReason(new Error('network')), undefined)
  })
  it('gives a specific guest message for every documented booking/payment error code', () => {
    const codes = ['SESSION_NOT_BOOKABLE', 'INSUFFICIENT_CAPACITY', 'PARTICIPANT_LIMIT', 'BOOKING_NOT_CONFIGURED', 'PAYMENTS_NOT_CONFIGURED', 'HOLD_EXPIRED', 'BOOKING_NOT_PAYABLE', 'PAYMENT_PROVIDER_ERROR', 'PAYMENT_VERIFICATION_FAILED', 'CANCELLATION_NOT_ALLOWED', 'IDEMPOTENCY_KEY_REUSED', 'RATE_LIMITED']
    const generic = bookingErrorMessage(new Error('x'))
    const messages = codes.map((code) => bookingErrorMessage(new ApiError('m', 409, code)))
    for (const [index, message] of messages.entries()) assert.notEqual(message, generic, codes[index])
    assert.equal(new Set(messages).size, codes.length)
    assert.match(bookingErrorMessage(new ApiError('m', 409, 'INSUFFICIENT_CAPACITY'), 4), /Not enough places left for 4 people/)
  })
  it('tells the guest how long to wait when rate limited (from Retry-After)', () => {
    assert.equal(bookingErrorMessage(new ApiError('m', 429, 'RATE_LIMITED', 'r', undefined, 42)), 'Too many attempts, please try again in 42 seconds.')
    assert.equal(rateLimitMessage(1), 'Too many attempts, please try again in 1 second.')
    assert.equal(rateLimitMessage(213), 'Too many attempts, please try again in 4 minutes.')
    assert.equal(rateLimitMessage(undefined), 'Too many attempts, please try again in a moment.')
  })
  it('maps quote failures to quote wording', () => {
    assert.match(quoteErrorMessage(new ApiError('m', 404, 'NOT_FOUND'), 2), /no longer available/)
    assert.match(quoteErrorMessage(new ApiError('m', 422, 'BOOKING_NOT_CONFIGURED', 'r', { reason: 'deposit_not_configured' }), 2), /isn’t open for this date yet.*WhatsApp/)
    assert.match(quoteErrorMessage(new Error('offline'), 2), /couldn’t price/)
  })
})

describe('endpoints', () => {
  it('url-encodes references so a crafted value cannot reach another path', () => {
    assert.equal(endpoints.bookings.detail('BPS-AAAAA-BBBBB'), '/bookings/BPS-AAAAA-BBBBB')
    assert.equal(endpoints.bookings.cancel('../payments/order'), '/bookings/..%2Fpayments%2Forder/cancel')
    assert.equal(endpoints.sessions.detail('a/b'), '/sessions/a%2Fb')
  })
  it('never exposes the webhook to the website', () => {
    assert.ok(!JSON.stringify(Object.keys(endpoints.payments)).includes('webhook'))
  })
})
