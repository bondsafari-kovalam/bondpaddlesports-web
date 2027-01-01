import { ApiError, WRITE_TIMEOUT_MS, api, isNoAnswer } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import type { ApiSuccess } from '@/types/api'
import type {
  ApiQuote,
  CancelResult,
  CreateBookingBody,
  CreateGroupBody,
  CreatedBooking,
  CreatedGroup,
  GuestBooking,
  PublicCancellationPolicy,
  PaymentOrder,
  PaymentOrderBody,
  QuoteRequest,
  VerifyPaymentBody,
  VerifyResult,
} from '@/types/booking'

const token = (accessToken: string) => ({ headers: { 'X-Booking-Token': accessToken } })
/** The token header with the longer write timeout (lib/api/client.ts). */
const writeToken = (accessToken: string) => ({ ...token(accessToken), timeout: WRITE_TIMEOUT_MS })

/**
 * Public bookings and payments, called from the browser (anonymous; a booking is then read, paid and cancelled
 * with the access token POST /bookings returned once).
 */
export const bookingService = {
  /** POST /bookings/quote: saves nothing, holds no seats. */
  quote: async (body: QuoteRequest) => {
    const { data } = await api.post<ApiSuccess<ApiQuote>>(endpoints.bookings.quote(), body)
    return data.data
  },

  /** POST /bookings. Reuse `idempotencyKey` for a retry of the same body; it then returns the same booking. */
  create: async (body: CreateBookingBody, idempotencyKey: string) => {
    const { data } = await api.post<ApiSuccess<CreatedBooking>>(endpoints.bookings.create(), body, { headers: { 'Idempotency-Key': idempotencyKey }, timeout: WRITE_TIMEOUT_MS })
    return data.data
  },

  /** POST /bookings/group: every item or none. */
  createGroup: async (body: CreateGroupBody, idempotencyKey: string) => {
    const { data } = await api.post<ApiSuccess<CreatedGroup>>(endpoints.bookings.group(), body, { headers: { 'Idempotency-Key': idempotencyKey }, timeout: WRITE_TIMEOUT_MS })
    return data.data
  },

  /** GET /bookings/{reference}. An unknown reference and a wrong token both answer 404. */
  get: async (reference: string, accessToken: string) => {
    const { data } = await api.get<ApiSuccess<GuestBooking>>(endpoints.bookings.detail(reference), token(accessToken))
    return data.data
  },

  /** GET /bookings/cancellation-policy: the one policy, served by the API (no copy of its terms here). */
  cancellationPolicy: async () => {
    const { data } = await api.get<ApiSuccess<PublicCancellationPolicy>>(endpoints.bookings.cancellationPolicy())
    return data.data
  },

  /** POST /bookings/{reference}/cancel */
  cancel: async (reference: string, accessToken: string, reason?: string) => {
    const { data } = await api.post<ApiSuccess<CancelResult>>(endpoints.bookings.cancel(reference), reason ? { reason } : {}, writeToken(accessToken))
    return data.data
  },

  /** POST /payments/order: the Razorpay order for the deposit (an open order is reused). */
  paymentOrder: async (body: PaymentOrderBody, accessToken: string) => {
    const { data } = await api.post<ApiSuccess<PaymentOrder>>(endpoints.payments.order(), body, writeToken(accessToken))
    return data.data
  },

  /** POST /payments/verify: safe to repeat. */
  verifyPayment: async (body: VerifyPaymentBody) => {
    const { data } = await api.post<ApiSuccess<VerifyResult>>(endpoints.payments.verify(), body, { timeout: WRITE_TIMEOUT_MS })
    return data.data
  },
}

/** A value from the API's `error.details` (an object, or a list of objects), e.g. remainingSeats or reason. */
export function errorDetail(error: unknown, key: string): unknown {
  if (!(error instanceof ApiError)) return undefined
  const details = error.details
  if (Array.isArray(details)) return details.map((item) => (item && typeof item === 'object' ? (item as Record<string, unknown>)[key] : undefined)).find((value) => value !== undefined)
  return details && typeof details === 'object' ? (details as Record<string, unknown>)[key] : undefined
}

const detailNumber = (error: unknown, key: string) => {
  const value = errorDetail(error, key)
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/**
 * Why POST /payments/verify refused a payment (`details.reason`): invalid_signature, unknown_order, order_mismatch,
 * amount_mismatch, payment_failed or payment_not_captured. Undefined for other errors.
 */
export function verificationFailureReason(error: unknown): string | undefined {
  if (!(error instanceof ApiError) || error.code !== 'PAYMENT_VERIFICATION_FAILED') return undefined
  const reason = errorDetail(error, 'reason') ?? errorDetail(error, 'code')
  return typeof reason === 'string' ? reason : undefined
}

/** The verify refusals that mean this payment failed for good. Anything else after Checkout's success is settled by the webhook. */
export const FAILED_PAYMENT_REASONS = ['invalid_signature', 'payment_failed', 'amount_mismatch', 'order_mismatch', 'payment_not_captured'] as const

/** The reason, when POST /payments/verify says the payment failed; undefined when it may still be confirmed. */
export function failedPaymentReason(error: unknown): (typeof FAILED_PAYMENT_REASONS)[number] | undefined {
  const reason = verificationFailureReason(error)
  return FAILED_PAYMENT_REASONS.find((known) => known === reason)
}

/** A guest-facing sentence for any failed booking or payment call, from the API's error code. */
export function bookingErrorMessage(error: unknown, seats?: number): string {
  const fallback = 'Something went wrong. Please try again.'
  if (!(error instanceof ApiError)) return fallback
  // No answer: the booking or payment may already exist. Pressing the button again is safe (it returns the same one).
  if (isNoAnswer(error)) return 'We didn’t get an answer from our booking system in time. Check your connection and try again: you won’t be booked or charged twice.'
  switch (error.code) {
    case 'SESSION_NOT_BOOKABLE':
      return 'This time is no longer available, please pick another.'
    case 'OPTION_REQUIRED':
      return 'Choose which option you’d like to book for this activity.'
    case 'OPTION_NOT_AVAILABLE': {
      const name = errorDetail(error, 'optionName')
      return `${typeof name === 'string' ? name : 'One of your choices'} isn’t available at this time. Choose another option or time.`
    }
    case 'OPTION_QUANTITY_LIMIT': {
      const name = errorDetail(error, 'optionName')
      const label = typeof name === 'string' ? name : 'This option'
      const min = detailNumber(error, 'min')
      const max = detailNumber(error, 'max')
      if (max !== undefined) return `${label} takes ${min !== undefined && min < max ? `between ${min} and ${max}` : `at most ${max}`} per booking.`
      return min !== undefined ? `${label} needs at least ${min} per booking.` : 'That quantity isn’t allowed for this option.'
    }
    case 'INSUFFICIENT_CAPACITY': {
      const units = detailNumber(error, 'remainingUnits')
      if (units !== undefined) {
        const name = errorDetail(error, 'optionName')
        const label = typeof name === 'string' ? name : 'this option'
        return units > 0 ? `Only ${units} × ${label} left at this time. Choose fewer, or another time.` : `No ${label} left at this time. Choose another option or time.`
      }
      const remaining = detailNumber(error, 'remainingSeats')
      if (remaining !== undefined) return remaining > 0 ? `Not enough places left: only ${remaining} left at this time. Try fewer people or another time.` : 'Not enough places left: this time is now full. Please pick another.'
      return seats ? `Not enough places left for ${seats} people at this time. Try fewer people or another time.` : 'Not enough places left at this time. Please pick another.'
    }
    case 'PARTICIPANT_LIMIT': {
      const min = detailNumber(error, 'min')
      const max = detailNumber(error, 'max')
      if (min !== undefined && max !== undefined) return min === max ? `This time takes exactly ${min} ${min === 1 ? 'person' : 'people'} per booking.` : `This time takes between ${min} and ${max} people per booking.`
      if (max !== undefined) return `This time takes at most ${max} ${max === 1 ? 'person' : 'people'} per booking.`
      if (min !== undefined) return `This time needs at least ${min} ${min === 1 ? 'person' : 'people'} per booking.`
      return 'That number of people isn’t allowed for this time.'
    }
    case 'BOOKING_NOT_CONFIGURED':
      return 'Online booking isn’t open for this date yet. Please contact us on WhatsApp.'
    case 'PAYMENTS_NOT_CONFIGURED':
      return 'Online payment isn’t available right now. Message us and we’ll book it for you.'
    case 'HOLD_EXPIRED':
      return 'Your places were held for a limited time and the hold has ended. Please book again.'
    case 'BOOKING_NOT_PAYABLE':
      return 'This booking can’t be paid now. It may already be paid or cancelled.'
    case 'PAYMENT_PROVIDER_ERROR':
      return 'The payment provider didn’t respond. Please try again in a moment.'
    case 'PAYMENT_VERIFICATION_FAILED':
      return 'We couldn’t verify that payment. If money left your account, message us with your booking reference.'
    case 'CANCELLATION_NOT_ALLOWED':
      return 'This booking can no longer be cancelled online. Message us and we’ll help.'
    case 'IDEMPOTENCY_KEY_REUSED':
      return 'Your booking changed while it was being sent. Please press Confirm again.'
    case 'RATE_LIMITED':
      return rateLimitMessage(error.retryAfter)
    case 'VALIDATION_ERROR':
      return 'Some details weren’t accepted. Check your name, email and phone number.'
  }
  if (error.status === 404) return 'We couldn’t find that booking or time. It may have been removed.'
  if (error.status === 503) return 'Booking is temporarily unavailable. Please try again shortly.'
  return fallback
}

/** 429 RATE_LIMITED: the wait from Retry-After (seconds), shown in minutes once it is longer than two. Never retried automatically. */
export function rateLimitMessage(retryAfter?: number): string {
  if (retryAfter === undefined) return 'Too many attempts, please try again in a moment.'
  const seconds = Math.max(1, Math.ceil(retryAfter))
  if (seconds <= 120) return `Too many attempts, please try again in ${seconds} second${seconds === 1 ? '' : 's'}.`
  const minutes = Math.ceil(seconds / 60)
  return `Too many attempts, please try again in ${minutes} minutes.`
}

/** A guest-facing sentence for a failed quote. */
export function quoteErrorMessage(error: unknown, seats: number): string {
  if (error instanceof ApiError && error.status === 404) return 'This session is no longer available. Choose another time.'
  if (!(error instanceof ApiError) || !error.code) return 'We couldn’t price this booking just now. Please try again.'
  const message = bookingErrorMessage(error, seats)
  return message === 'Something went wrong. Please try again.' ? 'We couldn’t price this booking just now. Please try again.' : message
}
