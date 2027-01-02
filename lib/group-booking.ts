/**
 * The booking flow: one booking for a group, made of activities, each joined by some or all of the group.
 *
 * Pure data and rules shared by the booking UI and its tests. Locations and the activities each one offers (price,
 * duration, people limits, minimum age) come from the API (GET /locations, GET /locations/{slug}/activities, see
 * services/booking-search.service.ts); sessions, seats and the final price come from GET /sessions and the quote.
 */

import type { Availability, Session } from '@/lib/booking'
import { optionsError } from '@/lib/booking-options'
import type { LocationImage } from '@/lib/locations'
import { toE164 } from '@/lib/phone'
import type { OptionItem, PaymentOption } from '@/types/booking'

/** An activity or location slug as the API writes them (lowercase words joined by hyphens). */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** One person is a booking too; larger groups are arranged on WhatsApp. */
export const GROUP_SIZE = { min: 1, max: 20 }

/**
 * An activity offered at the chosen location. `price` is per person in rupees (undefined = on request);
 * `minPeople`/`maxPeople` are the location's limits per booking; each session's own limits still apply.
 */
export type GroupActivityOption = {
  slug: string
  name: string
  price?: number
  duration?: string
  image?: LocationImage
  minPeople?: number
  maxPeople?: number
  minimumAge?: number
  /** Sold in booking options (single / double kayak…), chosen per session; `optionsFrom` is the lowest price. */
  hasOptions?: boolean
  optionsFrom?: number
}

/** How many of a group of `groupSize` can join `option`: its people limits, never more than the group. */
export function pickLimits(option: Pick<GroupActivityOption, 'minPeople' | 'maxPeople'> | undefined, groupSize: number) {
  const max = Math.max(1, Math.min(groupSize, option?.maxPeople ?? groupSize))
  return { min: Math.min(Math.max(1, option?.minPeople ?? 1), max), max }
}

/**
 * An activity in the booking: how many of the group join it, and their preferred session ('' = no preference).
 * `items`: the booking options chosen, for an activity sold that way; `people` then follows from them.
 */
export type ActivityPick = { slug: string; people: number; sessionId: string; items?: OptionItem[] }

/** Places one booking may take in a session: what is left, within the session's limit per booking. */
export const placesPerBooking = (session: Pick<Session, 'seatsRemaining' | 'maxPerBooking'>) => Math.min(session.seatsRemaining, session.maxPerBooking ?? session.seatsRemaining)

export type LeadBooker = { name: string; phone: string; email: string }

export type BookingDraft = {
  locationSlug: string
  date: string
  people: number
  picks: ActivityPick[]
  lead: LeadBooker
  /** Pay the deposit or the full amount online; sent with the booking and fixed once it is created. */
  paymentOption: PaymentOption
}

/**
 * Two pages: the guest's details (contact, where, when, how many), then activities with their times and one
 * Confirm. The booking terms are accepted by confirming (stated next to the button), so there is no extra click.
 */
export type BookingStep = 'details' | 'book'
export const BOOKING_STEPS: { id: BookingStep; label: string }[] = [
  { id: 'details', label: 'Your details' },
  { id: 'book', label: 'Activities & book' },
]

/** A smaller group can't have more people in an activity than are coming. Chosen options stay for the guest to correct. */
export const fitPicks = (picks: ActivityPick[], people: number) => picks.map((pick) => (pick.items?.length ? pick : { ...pick, people: Math.min(pick.people, people) }))

export type QuoteLine = { pick: ActivityPick; option: GroupActivityOption; amount: number }

export type BookingQuote = {
  lines: QuoteLine[]
  subtotal: number
  charges: { name: string; amount: number }[]
  tax: number
  total: number
  /** False while any chosen activity has no configured price; totals then exclude it. */
  priced: boolean
}

export function quoteBooking(picks: ActivityPick[], options: GroupActivityOption[], availability: Availability): BookingQuote {
  const bySlug = new Map(options.map((option) => [option.slug, option]))
  // Keep the guest's order, and ignore anything the location doesn't offer.
  const lines = picks.flatMap((pick) => {
    const option = bySlug.get(pick.slug)
    return option ? [{ pick, option, amount: (option.price ?? 0) * pick.people }] : []
  })
  const subtotal = lines.reduce((sum, line) => sum + line.amount, 0)
  const chargesTotal = lines.length ? availability.mandatoryCharges.reduce((sum, charge) => sum + charge.amount, 0) : 0
  const tax = Math.round((subtotal + chargesTotal) * availability.taxRate)
  return {
    lines,
    subtotal,
    charges: lines.length ? availability.mandatoryCharges : [],
    tax,
    total: subtotal + chargesTotal + tax,
    priced: lines.every((line) => line.option.price !== undefined),
  }
}

export type BookingErrors = Record<string, string>

export const pickField = (slug: string, field: 'people' | 'session' | 'options') => `${slug}-${field}`

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
const isPhone = (value: string) => /^\+?[\d\s-]{10,16}$/.test(value)

/**
 * Errors for one step, keyed by field. Later steps re-check earlier ones so a stale draft can't slip through.
 * `live`: real sessions (BOOKING_ENGINE_CONNECTED). Each activity then needs a time of its own that fits its party
 * size, and the contact details must be what POST /bookings accepts (email required, phone in E.164 form).
 * `locations`: the slugs of the locations taking bookings (from the API).
 */
export function validateStep(step: BookingStep, draft: BookingDraft, context: { today: string; locations: string[]; sessions: Session[]; options: GroupActivityOption[]; live?: boolean }): BookingErrors {
  const errors: BookingErrors = {}
  const order = BOOKING_STEPS.findIndex((item) => item.id === step)
  const reaches = (target: BookingStep) => order >= BOOKING_STEPS.findIndex((item) => item.id === target)

  if (reaches('details')) {
    const name = draft.lead.name.trim()
    const email = draft.lead.email.trim()
    if (!name) errors['lead-name'] = 'Enter your name.'
    else if (context.live && name.length < 2) errors['lead-name'] = 'Enter your full name.'
    else if (name.length > 80) errors['lead-name'] = 'Use 80 characters or fewer.'
    if (context.live ? !toE164(draft.lead.phone) : !isPhone(draft.lead.phone.trim())) errors['lead-phone'] = context.live ? 'Enter a valid mobile number (with the country code if it isn’t Indian).' : 'Enter a valid WhatsApp number.'
    if (context.live && !email) errors['lead-email'] = 'Enter your email: we send your booking confirmation there.'
    else if (email && (!isEmail(email) || email.length > 254)) errors['lead-email'] = context.live ? 'Enter a valid email address.' : 'Enter a valid email address, or leave it empty.'
    if (!context.locations.includes(draft.locationSlug)) errors.location = 'Choose a location.'
    if (!draft.date) errors.date = 'Choose a date.'
    else if (context.today && draft.date < context.today) errors.date = 'Choose today or a later date.'
    if (!Number.isInteger(draft.people) || draft.people < GROUP_SIZE.min) errors.people = 'Add at least one person.'
    else if (draft.people > GROUP_SIZE.max) errors.people = `For more than ${GROUP_SIZE.max} people, message us on WhatsApp.`
  }

  if (reaches('book')) {
    const offered = new Set(context.options.map((option) => option.slug))
    if (draft.picks.length === 0) errors.activities = 'Add at least one activity.'
    else if (draft.picks.some((pick) => !offered.has(pick.slug))) errors.activities = 'One of these activities isn’t offered at this location.'
    else if (new Set(draft.picks.map((pick) => pick.slug)).size !== draft.picks.length) errors.activities = 'Each activity can be added once.'
    for (const pick of draft.picks) {
      const option = context.options.find((item) => item.slug === pick.slug)
      // Chosen options say how many places are taken; they are checked against the session below.
      if (pick.items?.length) continue
      const field = pickField(pick.slug, 'people')
      const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`
      if (!Number.isInteger(pick.people) || pick.people < 1 || pick.people > draft.people) errors[field] = `Choose between 1 and ${people(draft.people)}.`
      else if (option?.minPeople !== undefined && pick.people < option.minPeople) errors[field] = option.minPeople > draft.people ? `${option.name} here needs at least ${people(option.minPeople)} per booking. Add more people, or message us.` : `${option.name} here needs at least ${people(option.minPeople)} per booking.`
      else if (option?.maxPeople !== undefined && pick.people > option.maxPeople) errors[field] = `${option.name} here takes at most ${people(option.maxPeople)} per booking. For a bigger group, message us.`
    }
    // Each activity's time is chosen on the same page, right under it.
    for (const pick of draft.picks) {
      const field = pickField(pick.slug, 'session')
      if (!pick.sessionId) {
        if (context.live) errors[field] = 'Choose a time.'
        continue
      }
      const session = context.sessions.find((item) => item.id === pick.sessionId && (!context.live || item.activitySlug === pick.slug))
      if (!session) errors[field] = 'This time isn’t available on this date. Choose another.'
      else if (session.options) {
        const minPlaces = Math.max(session.minPerBooking ?? 1, context.options.find((item) => item.slug === pick.slug)?.minPeople ?? 1)
        const problem = optionsError(pick.items ?? [], { options: session.options, group: draft.people, places: placesPerBooking(session), minPlaces })
        if (problem) errors[pickField(pick.slug, 'options')] = problem
      } else if (pick.items?.length) errors[field] = 'This activity has changed. Choose the time again.'
      else if (session.seatsRemaining < pick.people) errors[field] = `Only ${session.seatsRemaining} places left at this time. Choose another time.`
      else if (session.minPerBooking !== undefined && pick.people < session.minPerBooking) errors[field] = `This time needs at least ${session.minPerBooking} people per booking.`
      else if (session.maxPerBooking !== undefined && pick.people > session.maxPerBooking) errors[field] = `This time takes at most ${session.maxPerBooking} people per booking.`
    }
  }

  return errors
}

/** The step that owns a field, so the UI can send the guest back to fix it. */
export function stepForError(key: string): BookingStep {
  return ['location', 'date', 'people'].includes(key) || key.startsWith('lead-') ? 'details' : 'book'
}

/** What a starter card (home, location or activity page) hands to the booking flow. */
export type BookingStart = { location?: string; date?: string; session?: string; people?: number; activity?: string }

export function bookingHref(start: BookingStart) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(start)) if (value !== undefined && value !== '') query.set(key, String(value))
  const search = query.toString()
  return `/book${search ? `?${search}` : ''}`
}

/** Reads untrusted query values; anything unknown is dropped, and the flow re-validates the rest. */
export function readBookingStart(params: Record<string, string | string[] | undefined>): BookingStart {
  const one = (key: string) => (typeof params[key] === 'string' ? (params[key] as string) : undefined)
  const people = Number(one('people'))
  return {
    location: one('location')?.slice(0, 80),
    date: /^\d{4}-\d{2}-\d{2}$/.test(one('date') ?? '') ? one('date') : undefined,
    session: one('session')?.slice(0, 40),
    people: Number.isInteger(people) && people >= GROUP_SIZE.min ? Math.min(people, GROUP_SIZE.max) : undefined,
    // Any well-formed slug: the flow then checks it against what the location offers (from the API).
    activity: SLUG.test(one('activity') ?? '') ? one('activity')!.slice(0, 80) : undefined,
  }
}
