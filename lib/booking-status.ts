/**
 * Pure booking-status rules shared by the booking page and its tests. No API calls here.
 */
import type { ApiQuote, GuestBooking, PaymentOption } from '@/types/booking'

/**
 * Where a just-paid booking (or group) stands while the API confirms the payment, either through
 * POST /payments/verify or Razorpay's webhook (server to server).
 * - `confirmed`: every booking is confirmed (or already completed).
 * - `not-confirmed`: it will not be confirmed by this payment (cancelled, or a refund is pending / done).
 * - `pending`: still awaiting payment, or the hold expired while paying: a late confirmation can still arrive.
 */
export type ConfirmationState = 'confirmed' | 'not-confirmed' | 'pending'

export function confirmationState(bookings: Pick<GuestBooking, 'status' | 'paymentStatus'>[]): ConfirmationState {
  if (bookings.length > 0 && bookings.every((booking) => booking.status === 'confirmed' || booking.status === 'completed')) return 'confirmed'
  if (bookings.some((booking) => booking.status === 'cancelled' || booking.paymentStatus === 'refund_pending' || booking.paymentStatus === 'partially_refunded' || booking.paymentStatus === 'refunded')) return 'not-confirmed'
  return 'pending'
}

/** After Razorpay's success handler, when POST /payments/verify couldn't settle the payment: check every 3 s for 30 s. */
export const CONFIRM_POLL_MS = 3000
export const CONFIRM_POLL_TIMEOUT_MS = 30_000

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * Re-reads the booking(s) until the webhook has confirmed them, a refund makes that impossible, or time runs out
 * ('pending'). `load` returns the bookings, or null when a read failed (that try is skipped, not fatal). One read
 * per interval, never more.
 */
export async function pollConfirmation(
  load: () => Promise<Pick<GuestBooking, 'status' | 'paymentStatus'>[] | null>,
  { intervalMs = CONFIRM_POLL_MS, timeoutMs = CONFIRM_POLL_TIMEOUT_MS, wait = sleep }: { intervalMs?: number; timeoutMs?: number; wait?: (ms: number) => Promise<void> } = {},
): Promise<ConfirmationState> {
  const tries = Math.max(1, Math.floor(timeoutMs / intervalMs))
  for (let attempt = 0; attempt < tries; attempt++) {
    await wait(intervalMs)
    const latest = await load().catch(() => null)
    const state = latest ? confirmationState(latest) : 'pending'
    if (state !== 'pending') return state
  }
  return 'pending'
}

/** One activity's server quote in the booking flow. */
export type LineQuote = { status: 'loading' } | { status: 'ready'; quote: ApiQuote } | { status: 'error'; message: string }

export type LiveTotal = { currency: string; totalMinor: string; depositMinor: string; balanceMinor: string; holdMinutes: number }

/** Whether the guest has a choice: only when the deposit is less than the total (a "full" deposit rule leaves none). */
export function hasPaymentChoice(total: Pick<LiveTotal, 'depositMinor' | 'totalMinor'>): boolean {
  return BigInt(total.depositMinor) < BigInt(total.totalMinor)
}

/**
 * What the guest pays online when confirming, for the option they chose: the summed deposits, or the whole total.
 * Mirrors the server's rule for display only; the server computes the amount actually charged.
 */
export function payNowMinor(total: Pick<LiveTotal, 'depositMinor' | 'totalMinor'>, option: PaymentOption): string {
  return option === 'full' || !hasPaymentChoice(total) ? total.totalMinor : total.depositMinor
}

/**
 * Sum of the server quotes (exact, in minor units), or null until every activity has a ready quote. Mixed
 * currencies can't be added up, so they also give null.
 */
export function sumQuotes(slugs: string[], quotes: Record<string, LineQuote | undefined>): LiveTotal | null {
  if (!slugs.length) return null
  const ready = slugs.map((slug) => quotes[slug]).filter((line): line is Extract<LineQuote, { status: 'ready' }> => line?.status === 'ready')
  if (ready.length !== slugs.length) return null
  const currency = ready[0].quote.currency
  if (ready.some((line) => line.quote.currency !== currency)) return null
  const add = (pick: (quote: ApiQuote) => string) => ready.reduce((sum, line) => sum + BigInt(pick(line.quote)), BigInt(0)).toString()
  return {
    currency,
    totalMinor: add((quote) => quote.totalMinor),
    depositMinor: add((quote) => quote.depositMinor),
    balanceMinor: add((quote) => quote.balanceMinor),
    holdMinutes: Math.min(...ready.map((line) => line.quote.holdMinutes)),
  }
}
