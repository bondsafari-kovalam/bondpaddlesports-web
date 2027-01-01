/**
 * Booking adapter. With BOOKING_ENGINE_CONNECTED the booking flow loads real sessions (GET /sessions, see
 * `toLiveSession` and `liveAvailability`); otherwise `getAvailability` returns clearly flagged demonstration data.
 *
 * Production journey owned by the engine: activity + location → date + session → participants →
 * full price → extras → participant details → terms + waivers → payment → booking reference.
 * Capacity, maintenance blocks, cut-offs, guide ratios, weather closures, refunds, GST invoices,
 * membership/Pearls and audit trails are backend responsibilities.
 */

import { activitiesAt } from '@/lib/activities'
import { toSessionOptions, type SessionOption } from '@/lib/booking-options'
import type { ApiSession } from '@/types/session'
export { BOOKING_ENGINE_CONNECTED } from '@/lib/booking-config'

export type Session = {
  id: string
  label: string
  start: string
  seatsRemaining: number
  /** Undefined means the price is not configured: show "Price to be confirmed". */
  pricePerParticipant?: number
  /** Live sessions only: each belongs to one activity, with its own party limits and exact price. */
  activitySlug?: string
  minPerBooking?: number
  maxPerBooking?: number
  /** Per person, exact minor units (paise) as a string */
  priceMinor?: string
  currency?: string
  /** Set when the activity is booked by option (`priceMinor` is then the lowest option price). */
  options?: SessionOption[]
}

export type AddOn = { id: string; name: string; price: number }

export type Availability = {
  source: 'demo' | 'live'
  activities: string[]
  sessions: Session[]
  addOns: AddOn[]
  childPricing: boolean
  /** Fraction applied to the subtotal; demonstration value until finance confirms. */
  taxRate: number
  mandatoryCharges: { name: string; amount: number }[]
  membershipBenefits: boolean
}

function seededSeats(seed: string) {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return (hash % 9) + 2
}

export function getAvailability(locationSlug: string, date: string, pricePerParticipant?: number): Availability {
  return {
    source: 'demo',
    activities: activitiesAt(locationSlug).map((activity) => activity.name),
    sessions: [
      { id: 'morning', label: 'Morning', start: '07:00', seatsRemaining: seededSeats(`${locationSlug}${date}am`), pricePerParticipant },
      { id: 'afternoon', label: 'Afternoon', start: '15:30', seatsRemaining: seededSeats(`${locationSlug}${date}pm`), pricePerParticipant },
    ],
    addOns: [],
    childPricing: false,
    taxRate: 0.18,
    mandatoryCharges: [],
    membershipBenefits: false,
  }
}

/** A bookable session from GET /sessions, in the shape the booking flow shows. */
export function toLiveSession(session: ApiSession): Session {
  const options = toSessionOptions(session)
  return {
    id: session.id,
    label: `${session.localStartTime}–${session.localEndTime}`,
    start: `${session.durationMinutes} min`,
    seatsRemaining: session.remainingSeats,
    pricePerParticipant: Number(session.price.amount),
    activitySlug: session.activity.slug,
    minPerBooking: session.minPerBooking,
    maxPerBooking: Math.min(session.maxPerBooking, session.remainingSeats),
    priceMinor: session.price.amountMinor,
    currency: session.price.currency,
    ...(options ? { options } : {}),
  }
}

/** Live availability: real sessions; prices are final (the server adds nothing at checkout), so no demo tax or charges. */
export function liveAvailability(locationSlug: string, sessions: Session[]): Availability {
  return {
    source: 'live',
    activities: activitiesAt(locationSlug).map((activity) => activity.name),
    sessions,
    addOns: [],
    childPricing: false,
    taxRate: 0,
    mandatoryCharges: [],
    membershipBenefits: false,
  }
}
