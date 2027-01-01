/**
 * Booking submission boundary: the booking flow's draft → POST /bookings (one activity) or POST /bookings/group
 * (several, all or nothing, one payment).
 *
 * The body names only sessions, party sizes and the lead booker: the API prices everything itself, locks each
 * session and rechecks capacity, then holds the seats for `holdMinutes` while the guest pays. Its access token is
 * returned once and saved in this browser (lib/booking-token.ts) so the booking page can pay or cancel.
 *
 * Still not covered by the API (kept from the original integration notes):
 * - Attribution (utm / partner code): the booking endpoints have no field for it yet, so it isn't sent. It must be
 *   stored on the booking when it is created, before the payment redirect, once the API accepts it.
 * - Per-person names, ages and waivers: the flow only asks for headcounts; the Bond team collects the rest.
 */

import type { ServiceResult } from '@/lib/academy-service'
import { BOOKING_ENGINE_CONNECTED } from '@/lib/booking-config'
import { saveBookingAccess } from '@/lib/booking-token'
import type { ActivityPick, BookingDraft } from '@/lib/group-booking'
import { toE164 } from '@/lib/phone'
import { bookingErrorMessage, bookingService } from '@/services/booking.service'
import type { BookingContact, PaymentOption, SessionSelection } from '@/types/booking'

export type LiveBookingBody =
  | ({ kind: 'single'; contact: BookingContact; paymentOption: PaymentOption } & SessionSelection)
  | { kind: 'group'; items: SessionSelection[]; contact: BookingContact; paymentOption: PaymentOption }

/** People or, for an activity sold in options, the chosen units: the API takes exactly one of the two. */
export const toSelection = ({ sessionId, people, items }: Pick<ActivityPick, 'sessionId' | 'people' | 'items'>): SessionSelection => (items?.length ? { sessionId, items } : { sessionId, seats: people })

/** The request body for a validated draft. Throws if a pick has no session or the phone can't be read. */
export function toLiveBookingBody(draft: BookingDraft): LiveBookingBody {
  const phone = toE164(draft.lead.phone)
  if (!phone) throw new Error('Invalid phone number')
  const contact = { name: draft.lead.name.trim(), email: draft.lead.email.trim(), phone }
  const items = draft.picks.map((pick): SessionSelection => {
    if (!pick.sessionId) throw new Error(`No session chosen for ${pick.slug}`)
    return toSelection(pick)
  })
  // Only the choice is sent; the server works out what it costs.
  const paymentOption: PaymentOption = draft.paymentOption === 'full' ? 'full' : 'deposit'
  return items.length === 1 ? { kind: 'single', ...items[0], contact, paymentOption } : { kind: 'group', items, contact, paymentOption }
}

/** What the booking page needs next: the reference to open (BPS-… or BPG-…) and how many bookings it holds. */
export type SubmittedBooking = { reference: string; bookings: number }

/**
 * Creates the booking and saves its access token. `idempotencyKey` must stay the same when the same body is sent
 * again (a retry after a timeout), so the API returns the first booking instead of holding seats twice.
 */
export async function submitGroupBooking(body: LiveBookingBody, idempotencyKey: string): Promise<ServiceResult<SubmittedBooking>> {
  if (!BOOKING_ENGINE_CONNECTED) return { ok: false, reason: 'not-connected', message: 'Bookings are not connected to the booking engine yet.' }
  try {
    if (body.kind === 'single') {
      const { kind: _kind, ...booked } = body
      const booking = await bookingService.create({ ...booked, termsAccepted: true }, idempotencyKey)
      saveBookingAccess(booking.reference, booking.accessToken)
      return { ok: true, data: { reference: booking.reference, bookings: 1 } }
    }
    const group = await bookingService.createGroup({ items: body.items, paymentOption: body.paymentOption, contact: body.contact, termsAccepted: true }, idempotencyKey)
    saveBookingAccess(
      group.groupReference,
      group.accessToken,
      group.bookings.map((booking) => booking.reference),
    )
    return { ok: true, data: { reference: group.groupReference, bookings: group.bookings.length } }
  } catch (error) {
    console.error('[bookings] creating the booking failed:', error)
    return { ok: false, reason: 'error', message: bookingErrorMessage(error, body.kind === 'single' ? body.seats : undefined) }
  }
}
