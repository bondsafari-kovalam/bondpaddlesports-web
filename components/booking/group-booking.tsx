'use client'

import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import Image from 'next/image'
import { AlertCircle, ArrowLeft, ArrowRight, Check, Clock, Info, Loader2, MapPin, Phone, Plus, RotateCcw, Users } from 'lucide-react'
import { leaveBooking } from '@/components/booking/leave-booking-button'
import { OptionChoices } from '@/components/booking/option-choices'
import { Stepper, openPicker } from '@/components/booking/stepper'
import { CancellationPolicySummary } from '@/components/booking/cancellation-policy-summary'
import { DemoBanner, TextField } from '@/components/academy/form-kit'
import { focusRing } from '@/components/locations/primitives'
import { EMPTY_ATTRIBUTION, attributionNote, captureAttribution, readAttribution } from '@/lib/attribution'
import { dayStateAt, useBookingCatalogue, useLiveQuotes, useLiveSessions, useLocationCalendar, type DayStates } from '@/components/booking/use-live-booking'
import { hasPaymentChoice, payNowMinor, sumQuotes, type LineQuote, type LiveTotal } from '@/lib/booking-status'
import { BOOKING_ENGINE_CONNECTED, getAvailability, liveAvailability, type Session } from '@/lib/booking'
import { itemsForSession, placesOf, type OptionLimits } from '@/lib/booking-options'
import { clearSubmission, idempotencyKeyFor } from '@/lib/booking-token'
import { trackBookingEvent } from '@/lib/booking-analytics'
import { whatsappHref } from '@/lib/contact'
import {
  BOOKING_STEPS,
  GROUP_SIZE,
  fitPicks,
  pickField,
  pickLimits,
  placesPerBooking,
  quoteBooking,
  stepForError,
  validateStep,
  type ActivityPick,
  type BookingDraft,
  type BookingErrors,
  type BookingQuote,
  type BookingStart,
  type BookingStep,
  type GroupActivityOption,
  type LeadBooker,
} from '@/lib/group-booking'
import { saveBookingLead, toBookingLead } from '@/lib/booking-lead'
import { submitGroupBooking, toLiveBookingBody } from '@/lib/group-booking-service'
import { formatPrice } from '@/lib/locations'
import { formatMinor } from '@/lib/money'
import { CONTACT, ROUTES } from '@/lib/site'
import { cn } from '@/lib/utils'
import type { BookingLocation } from '@/services/booking-search.service'
import type { CalendarDayState } from '@/types/availability'
import type { OptionItem, PaymentOption } from '@/types/booking'

// Versioned so a change to the draft shape never restores an incompatible object.
const STORAGE_KEY = 'bond-booking-draft-v4'
const DATE_CHIPS = 9

const toISO = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const fromISO = (iso: string) => new Date(`${iso}T00:00:00`)
const todayISO = () => toISO(new Date())
const addDays = (iso: string, days: number) => {
  const date = fromISO(iso)
  date.setDate(date.getDate() + days)
  return toISO(date)
}
const longDate = (iso: string) => fromISO(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const peopleCount = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`
/** "stand-up-paddleboarding" → "Stand up paddleboarding", for a linked activity the API doesn't offer here. */
const slugName = (slug: string) => slug.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())
const NO_LOCATIONS: BookingLocation[] = []

const initialDraft = (locationSlug: string): BookingDraft => ({
  locationSlug,
  date: '',
  people: 1,
  picks: [],
  lead: { name: '', phone: '', email: '' },
  paymentOption: 'deposit',
})

type Action =
  | { type: 'restore'; draft: BookingDraft }
  | { type: 'location'; slug: string; options: GroupActivityOption[] }
  | { type: 'date'; date: string }
  | { type: 'people'; people: number }
  | { type: 'add'; slug: string; people: number }
  | { type: 'remove'; slug: string }
  | { type: 'pick-people'; slug: string; people: number }
  | { type: 'pick-session'; slug: string; sessionId: string; people?: number; items?: OptionItem[] }
  | { type: 'pick-options'; slug: string; people: number; items: OptionItem[] }
  | { type: 'lead'; patch: Partial<LeadBooker> }
  | { type: 'payment-option'; option: PaymentOption }

function reducer(draft: BookingDraft, action: Action): BookingDraft {
  const updatePick = (slug: string, patch: Partial<BookingDraft['picks'][number]>) => draft.picks.map((pick) => (pick.slug === slug ? { ...pick, ...patch } : pick))
  switch (action.type) {
    case 'restore': return action.draft
    // A new location keeps the activities it also offers (within its people limits) and drops the rest. Times
    // belong to one location, so they are cleared.
    case 'location': return {
      ...draft,
      locationSlug: action.slug,
      picks: draft.picks.flatMap((pick) => {
        const option = action.options.find((item) => item.slug === pick.slug)
        return option ? [{ ...pick, sessionId: '', items: undefined, people: Math.min(pick.people, pickLimits(option, draft.people).max) }] : []
      }),
    }
    case 'date': return { ...draft, date: action.date }
    case 'people': return { ...draft, people: action.people, picks: fitPicks(draft.picks, action.people) }
    // Everyone joins a newly added activity (up to its people limit); the guest can lower it.
    case 'add': return draft.picks.some((pick) => pick.slug === action.slug) ? draft : { ...draft, picks: [...draft.picks, { slug: action.slug, people: action.people, sessionId: '' }] }
    case 'remove': return { ...draft, picks: draft.picks.filter((pick) => pick.slug !== action.slug) }
    case 'pick-people': return { ...draft, picks: updatePick(action.slug, { people: action.people }) }
    case 'pick-session': return { ...draft, picks: updatePick(action.slug, { sessionId: action.sessionId, items: action.items, ...(action.people ? { people: action.people } : {}) }) }
    case 'pick-options': return { ...draft, picks: updatePick(action.slug, { items: action.items, people: action.people }) }
    case 'lead': return { ...draft, lead: { ...draft.lead, ...action.patch } }
    case 'payment-option': return { ...draft, paymentOption: action.option }
  }
}

/**
 * Accepts only a stored draft whose shape still matches, so a corrupt entry can't break the page. Its location
 * must still take bookings, and activities no longer offered there are dropped.
 */
function readStored(locations: BookingLocation[]): { draft: BookingDraft; step: number } | null {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null')
    const draft = parsed?.draft as BookingDraft | undefined
    const location = locations.find((item) => item.slug === draft?.locationSlug)
    if (!draft || !location || !Number.isInteger(draft.people) || !Array.isArray(draft.picks) || !draft.picks.every((pick) => typeof pick?.slug === 'string' && Number.isInteger(pick.people))) return null
    const isItem = (item: unknown) => typeof (item as OptionItem | null)?.optionId === 'string' && Number.isInteger((item as OptionItem).quantity)
    const picks = draft.picks
      .filter((pick) => location.activities.some((option) => option.slug === pick.slug))
      .map((pick) => ({ ...pick, items: Array.isArray(pick.items) && pick.items.every(isItem) ? pick.items : undefined }))
    const step = Math.min(Math.max(Number(parsed.step) || 0, 0), BOOKING_STEPS.length - 1)
    const paymentOption: PaymentOption = draft.paymentOption === 'full' ? 'full' : 'deposit'
    return { draft: { ...initialDraft(draft.locationSlug), ...draft, picks, paymentOption }, step }
  } catch {
    return null
  }
}

/**
 * A fresh draft from a starter card's choices; its activity arrives already added (for as much of the group as it
 * takes). A location or activity that can't be booked online is left out, with a notice saying so.
 */
function draftFromStart(start: BookingStart, locations: BookingLocation[]): { draft: BookingDraft; notice: string } {
  const location = locations.find((item) => item.slug === start.location) ?? locations[0]
  const people = start.people ?? 1
  const option = location.activities.find((item) => item.slug === start.activity)
  const picks = option ? [{ slug: option.slug, people: pickLimits(option, people).max, sessionId: start.session ?? '' }] : []
  const notice = start.location && start.location !== location.slug
    ? 'That location isn’t taking online bookings right now. Choose one below, or message us.'
    : start.activity && !option ? `${slugName(start.activity)} isn’t bookable online at ${location.name} right now. Choose another activity, or message us.` : ''
  return { draft: { ...initialDraft(location.slug), date: start.date ?? '', people, picks }, notice }
}

/**
 * The single booking flow for one person or a whole group, on two pages: first the guest's details (contact,
 * location, date, group size), then activities with a time under each and one Confirm that books and opens
 * payment. Starter cards elsewhere on the site link here with their choices.
 */
export function GroupBooking({ start }: { start?: BookingStart }) {
  const catalogue = useBookingCatalogue()
  const allLocations = catalogue.status === 'ready' ? catalogue.locations : NO_LOCATIONS
  const [draft, dispatch] = useReducer(reducer, '', initialDraft)
  const [stepIndex, setStepIndex] = useState(0)
  const [today, setToday] = useState('')
  const [hydrated, setHydrated] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [notice, setNotice] = useState('')
  const [submitState, setSubmitState] = useState<'idle' | 'sending' | 'not-connected' | 'error'>('idle')
  const [submitError, setSubmitError] = useState('')
  const [attribution, setAttribution] = useState(EMPTY_ATTRIBUTION)
  const panelRef = useRef<HTMLElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const inFlight = useRef(false)
  const started = useRef(false)
  /** The latest draft, for checks that finish after an await. */
  const latest = useRef(draft)
  useEffect(() => {
    latest.current = draft
  }, [draft])

  // Dates and the saved draft load after mount (and once the locations have loaded) so server and browser output
  // match on hydration.
  useEffect(() => {
    if (catalogue.status !== 'ready' || started.current) return
    started.current = true
    const now = todayISO()
    setToday(now)
    if (!allLocations.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read after mount (window, storage, URL or today’s date) so server and browser render the same HTML
      setHydrated(true)
      return
    }
    const fromLink = start && Object.values(start).some((value) => value !== undefined)
    const saved = readStored(allLocations)
    // A plain "Book now" for the location already in progress resumes it, so a look back at the location page costs nothing.
    const sameTrip = saved?.draft.locationSlug === start?.location && Object.entries(start ?? {}).every(([key, value]) => key === 'location' || value === undefined)
    const stored = !fromLink || sameTrip ? saved : null
    const fromStart = !stored && fromLink ? draftFromStart(start, allLocations) : undefined
    const next = stored?.draft ?? fromStart?.draft ?? initialDraft(allLocations[0].slug)
    dispatch({ type: 'restore', draft: { ...next, date: next.date && next.date >= now ? next.date : now } })
    if (fromStart?.notice) setNotice(fromStart.notice)
    if (stored) setStepIndex(stored.step)
    // Captured here too: this effect runs before the layout's, and the link's parameters may be all there is.
    const held = captureAttribution(window.location.search)
    setAttribution(held)
    trackBookingEvent('booking_started', next?.locationSlug ?? allLocations[0]?.slug ?? '', held)
    // Drop only the booking choices once applied, so a refresh restores the saved draft; tracking parameters stay.
    if (fromLink) {
      const url = new URL(window.location.href)
      for (const key of Object.keys(start)) url.searchParams.delete(key)
      window.history.replaceState(null, '', url)
    }
    setHydrated(true)
  }, [catalogue.status, allLocations, start])

  useEffect(() => {
    if (!hydrated) return
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ draft, step: stepIndex })) } catch {}
  }, [draft, stepIndex, hydrated])

  const step = BOOKING_STEPS[stepIndex].id
  const location = allLocations.find((item) => item.slug === draft.locationSlug) ?? allLocations[0]
  const options = useMemo(() => location?.activities ?? [], [location])
  const live = BOOKING_ENGINE_CONNECTED
  const liveSessions = useLiveSessions(location?.slug, draft.date, live && hydrated)
  const availability = useMemo(
    () => (live ? liveAvailability(location?.slug ?? '', liveSessions.sessions) : getAvailability(location?.slug ?? '', draft.date)),
    [live, location, draft.date, liveSessions.sessions],
  )
  const quote = useMemo(() => quoteBooking(draft.picks, options, availability), [draft.picks, options, availability])
  const context = { today, locations: allLocations.map((item) => item.slug), sessions: availability.sessions, options, live }
  // Which days have sessions at this location (GET /availability/calendar): the date chips and the chosen date.
  const chipDates = useMemo(() => (today ? Array.from({ length: DATE_CHIPS }, (_, i) => addDays(today, i)) : []), [today])
  const calendarDates = useMemo(() => [...chipDates, draft.date], [chipDates, draft.date])
  const calendar = useLocationCalendar(location?.slug, calendarDates, today, live && hydrated && step === 'details')
  const errors: BookingErrors = showErrors ? validateStep(step, draft, context) : {}
  const isDemo = availability.source === 'demo'
  // Live sessions belong to one activity each; demo times are shared.
  const sessionsFor = (slug: string) => (live ? availability.sessions.filter((session) => session.activitySlug === slug) : availability.sessions)
  const sessionOf = (pick: ActivityPick) => sessionsFor(pick.slug).find((session) => session.id === pick.sessionId)
  // Only what the API can price: a time that is still listed and, for an activity sold in options, a choice of them.
  const lineQuotes = useLiveQuotes(live ? draft.picks.filter((pick) => { const session = sessionOf(pick); return session && !!session.options === !!pick.items?.length }) : NO_PICKS)
  const liveTotal = live ? sumQuotes(quote.lines.map(({ pick }) => pick.slug), lineQuotes) : null
  const payingInFull = !liveTotal || !hasPaymentChoice(liveTotal) || draft.paymentOption === 'full'
  const payNow = liveTotal ? payNowMinor(liveTotal, draft.paymentOption) : null
  const limitsOf = (session: Session): OptionLimits => ({ options: session.options ?? [], group: draft.people, places: placesPerBooking(session) })
  /** A time that has room for `people` and allows that party size (or, sold in options, has one on sale). */
  const fits = (session: Session, people: number) => session.options ? session.options.some((option) => option.available) : session.seatsRemaining >= people && (session.minPerBooking === undefined || people >= session.minPerBooking) && (session.maxPerBooking === undefined || people <= session.maxPerBooking)
  const contactHref = whatsappHref(attributionNote(attribution)) ?? (CONTACT.phone ? `tel:${CONTACT.phone.replace(/\s/g, '')}` : ROUTES.contact)

  useEffect(() => {
    if (!attempt) return
    const invalid = panelRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
    ;(invalid?.matches('input, select, textarea, button') ? invalid : invalid?.querySelector<HTMLElement>('input, button:not([disabled])'))?.focus()
  }, [attempt])

  function showFirstError(found: BookingErrors) {
    setStepIndex(BOOKING_STEPS.findIndex((item) => item.id === stepForError(Object.keys(found)[0])))
    setShowErrors(true)
    setAttempt((n) => n + 1)
  }

  function goTo(target: number) {
    if (target > stepIndex) {
      // Moving forward validates everything up to the step being left, then sends the guest to the first problem.
      const found = validateStep(BOOKING_STEPS[target - 1].id, draft, context)
      if (Object.keys(found).length) return showFirstError(found)
      // The details are complete: the sales team gets them now, even if the guest never finishes the booking.
      const lead = live && step === 'details' ? toBookingLead(draft, location.name, quote.lines.map(({ option }) => option.name)) : null
      if (lead) void saveBookingLead(lead)
    }
    setShowErrors(false)
    setStepIndex(target)
    setSubmitState('idle')
    requestAnimationFrame(() => {
      panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      headingRef.current?.focus({ preventScroll: true })
    })
  }

  // On the first step, Back leaves the flow for the page the guest came from (home if they landed here directly).
  function goBack() {
    if (stepIndex > 0) return goTo(stepIndex - 1)
    leaveBooking()
  }

  async function changeLocation(slug: string) {
    const next = allLocations.find((item) => item.slug === slug)
    if (!next) return
    const dropped = draft.picks.filter((pick) => !next.activities.some((option) => option.slug === pick.slug)).length
    const droppedNote = dropped ? `${dropped} ${dropped === 1 ? 'activity was' : 'activities were'} removed because ${next.name} doesn’t offer ${dropped === 1 ? 'it' : 'them'}.` : ''
    dispatch({ type: 'location', slug, options: next.activities })
    setNotice(droppedNote)
    // Keep the date only if it still has times at the new location; when that can't be told, keep it.
    const date = draft.date
    if (!live || !date || !today) return
    const state = await dayStateAt(slug, date, today)
    if (!state || state === 'available' || latest.current.locationSlug !== slug || latest.current.date !== date) return
    dispatch({ type: 'date', date: '' })
    setNotice([droppedNote, `${longDate(date)} has no times open online at ${next.name}, so choose another date.`].filter(Boolean).join(' '))
  }

  /** Adds an activity for everyone it can take; when exactly one time fits, it is chosen too, so the guest only confirms. */
  function addActivity(option: GroupActivityOption) {
    const people = pickLimits(option, draft.people).max
    dispatch({ type: 'add', slug: option.slug, people })
    const fitting = live ? sessionsFor(option.slug).filter((session) => fits(session, people)) : []
    if (fitting.length === 1) chooseSession({ slug: option.slug, people, sessionId: '' }, fitting[0])
  }

  /** Chooses a time (undefined = none); options chosen before are kept as far as the new time has them. */
  function chooseSession(pick: ActivityPick, session: Session | undefined) {
    if (!session?.options) return dispatch({ type: 'pick-session', slug: pick.slug, sessionId: session?.id ?? '', ...(session ? {} : { items: pick.items }) })
    const items = itemsForSession(pick.items ?? [], limitsOf(session))
    dispatch({ type: 'pick-session', slug: pick.slug, sessionId: session.id, items, people: placesOf(items, session.options) })
  }

  function chooseOptions(pick: ActivityPick, session: Session, items: OptionItem[]) {
    dispatch({ type: 'pick-options', slug: pick.slug, items, people: placesOf(items, session.options ?? []) || pick.people })
  }

  async function submit() {
    if (inFlight.current) return
    const found = validateStep('book', draft, context)
    if (Object.keys(found).length) return showFirstError(found)
    inFlight.current = true
    setSubmitState('sending')
    setSubmitError('')
    try {
      const held = readAttribution()
      const body = toLiveBookingBody(draft)
      // Same body → same key, even after a reload, so a retry can't create a second booking (lib/booking-token.ts).
      const result = await submitGroupBooking(body, idempotencyKeyFor(JSON.stringify(body)))
      if (result.ok) {
        trackBookingEvent('booking_confirmed', draft.locationSlug, held)
        // The booking now exists and holds its seats: the draft is done, and payment happens on the booking page.
        clearSubmission()
        try { sessionStorage.removeItem(STORAGE_KEY) } catch {}
        window.location.assign(new URL(`/booking/${encodeURIComponent(result.data.reference)}?pay=1`, window.location.origin))
        return
      }
      setSubmitState(result.reason === 'not-connected' ? 'not-connected' : 'error')
      setSubmitError(result.reason === 'error' ? result.message : '')
      // Seats or times may have changed meanwhile: show the current ones.
      if (live) liveSessions.reload()
    } catch (error) {
      console.error('[booking] submit failed:', error)
      setSubmitState('error')
    } finally {
      inFlight.current = false
    }
  }

  function startOver() {
    try { sessionStorage.removeItem(STORAGE_KEY) } catch {}
    dispatch({ type: 'restore', draft: { ...initialDraft(allLocations[0]?.slug ?? ''), date: today } })
    setStepIndex(0)
    setShowErrors(false)
    setNotice('')
    setSubmitState('idle')
  }

  if (catalogue.status === 'error') {
    return (
      <div role="alert" className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-3 gap-y-2 rounded-3xl bg-white p-8 text-sm text-slate-strong">
        <AlertCircle className="size-5 shrink-0 text-danger" aria-hidden />
        <span>{catalogue.message}</span>
        <button type="button" onClick={catalogue.retry} className={`font-semibold text-teal hover:underline ${focusRing}`}>Try again</button>
        <span>or <a href={contactHref} className="font-semibold text-teal hover:underline">message us on WhatsApp</a> and we’ll book it for you.</span>
      </div>
    )
  }
  if (catalogue.status === 'loading') {
    return (
      <div className="mx-auto max-w-3xl space-y-3" aria-busy="true" aria-label="Loading locations and activities">
        {[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-3xl bg-mist" />)}
      </div>
    )
  }
  if (!location) {
    return <p className="rounded-3xl bg-white p-8 text-sm text-slate-strong">No location is taking bookings right now. <a href={ROUTES.contact} className="font-semibold text-teal hover:underline">Contact us</a> and our team will help you plan your paddle.</p>
  }

  const lastStep = stepIndex === BOOKING_STEPS.length - 1

  return (
    <section ref={panelRef} aria-labelledby="booking-step-heading" className="mx-auto max-w-3xl scroll-mt-28">
      {stepIndex > 0 && <button type="button" onClick={goBack} aria-label={`Back to ${BOOKING_STEPS[stepIndex - 1].label}`} className={`mb-6 inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-xs font-bold uppercase tracking-widest text-ink transition hover:border-ink ${focusRing}`}><ArrowLeft className="size-4" aria-hidden />Back</button>}
      <Progress current={stepIndex} onSelect={goTo} />

      {isDemo && <div className="mt-6"><DemoBanner><strong>Demonstration data.</strong> Times, places and prices are examples until the Bond booking engine is connected. No booking is created and no payment is taken.</DemoBanner></div>}

      {!hydrated ? (
        <div className="mt-8 space-y-3" aria-busy="true" aria-label="Loading booking">
          {[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-3xl bg-mist" />)}
        </div>
      ) : (
        <div key={step} className="mt-8 animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none">
          {step === 'book' && <TripCard date={draft.date} people={draft.people} locationName={location.name} onChange={() => goTo(0)} />}

          <h2 id="booking-step-heading" ref={headingRef} tabIndex={-1} className={cn('font-display text-3xl font-bold outline-none sm:text-4xl', step === 'book' && 'mt-8')}>{STEP_TITLES[step].title}</h2>
          {STEP_TITLES[step].intro && <p className="mt-2 text-sm leading-6 text-slate-strong">{STEP_TITLES[step].intro}</p>}

          <div className="mt-6">
            {step === 'details' && (
              <div className="grid gap-6">
                <div className="grid gap-5">
                  <TextField label="Your name" placeholder="Full name" autoComplete="name" maxLength={80} value={draft.lead.name} onChange={(event) => dispatch({ type: 'lead', patch: { name: event.target.value } })} error={errors['lead-name']} />
                  <TextField label="WhatsApp number" type="tel" placeholder="+91 98765 43210" autoComplete="tel" value={draft.lead.phone} onChange={(event) => dispatch({ type: 'lead', patch: { phone: event.target.value } })} error={errors['lead-phone']} hint={live ? 'Indian numbers work without +91; others need their country code.' : 'We confirm your times and send the booking here.'} />
                  <TextField label="Email" optional={!live} type="email" placeholder="you@example.com" autoComplete="email" value={draft.lead.email} onChange={(event) => dispatch({ type: 'lead', patch: { email: event.target.value } })} error={errors['lead-email']} />
                  {live && <p className="text-xs leading-5 text-slate">When you continue, we save these details so our team can contact you about this booking, even if you don’t finish it.</p>}
                </div>
                {draft.picks.length > 0 && (
                  <ul className="flex flex-wrap gap-2">
                    {quote.lines.map(({ option }) => <li key={option.slug} className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink"><Check className="size-4 text-teal" aria-hidden />{option.name} added</li>)}
                  </ul>
                )}
                {allLocations.length > 1 && (
                  <fieldset className="min-w-0" aria-invalid={!!errors.location}>
                    <legend className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate"><MapPin className="size-3.5" aria-hidden />Where</legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {allLocations.map((item) => (
                        <label key={item.slug} className={cn('cursor-pointer rounded-full border px-4 py-2.5 text-sm font-semibold transition has-focus-visible:ring-2 has-focus-visible:ring-teal', item.slug === location.slug ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink hover:border-ink')}>
                          <input type="radio" name="booking-location" value={item.slug} checked={item.slug === location.slug} onChange={() => void changeLocation(item.slug)} className="sr-only" />
                          {item.name}
                        </label>
                      ))}
                    </div>
                    {errors.location && <ErrorText>{errors.location}</ErrorText>}
                  </fieldset>
                )}
                {notice && <p role="status" className="flex gap-2 rounded-xl bg-sand-soft p-3 text-xs leading-5 text-sand-ink"><Info className="mt-0.5 size-4 shrink-0" aria-hidden />{notice}</p>}
                <DateChoice today={today} days={chipDates} value={draft.date} error={errors.date} calendar={live ? calendar : undefined} contactHref={contactHref} onChange={(date) => dispatch({ type: 'date', date })} />
                <div>
                  <div className="flex items-center justify-between gap-4 rounded-3xl border border-line bg-white p-5 sm:p-6">
                    <div>
                      <p className="font-display text-xl font-bold" id="group-size-label">How many people in your group?</p>
                      <p className="mt-1 text-sm text-teal-strong">Everyone coming, even if they don’t join every activity</p>
                    </div>
                    <div role="group" aria-labelledby="group-size-label">
                      <Stepper large label="People" value={draft.people} onChange={(people) => dispatch({ type: 'people', people })} min={GROUP_SIZE.min} max={GROUP_SIZE.max} />
                    </div>
                  </div>
                  {errors.people && <ErrorText>{errors.people}</ErrorText>}
                  <p className="mt-3 text-sm text-slate">More than {GROUP_SIZE.max} people? <a href={contactHref} className="font-semibold text-teal hover:underline">Message us on WhatsApp</a>.</p>
                </div>
              </div>
            )}

            {step === 'book' && (
              <div className="grid gap-5">
                <div className="grid gap-3" aria-invalid={!!errors.activities}>
                  {options.map((option) => {
                    const pick = draft.picks.find((item) => item.slug === option.slug)
                    const session = pick && sessionOf(pick)
                    return (
                      <ActivityRow
                        key={option.slug}
                        option={option}
                        groupSize={draft.people}
                        joining={pick?.people}
                        byOption={option.hasOptions || !!session?.options}
                        error={errors[pickField(option.slug, 'people')]}
                        onAdd={() => addActivity(option)}
                        onRemove={() => dispatch({ type: 'remove', slug: option.slug })}
                        onJoining={(people) => dispatch({ type: 'pick-people', slug: option.slug, people })}
                      >
                        {pick && <>
                          <TimeChoices
                            name={option.name}
                            people={pick.people}
                            sessions={sessionsFor(option.slug)}
                            fits={fits}
                            loadState={live ? liveSessions.status : 'ready'}
                            onRetry={liveSessions.reload}
                            selected={pick.sessionId}
                            isDemo={isDemo}
                            error={errors[pickField(option.slug, 'session')]}
                            onSelect={(next) => chooseSession(pick, next.id === pick.sessionId ? undefined : next)}
                          />
                          {session?.options && (
                            <OptionChoices
                              name={option.name}
                              items={pick.items ?? []}
                              limits={limitsOf(session)}
                              error={errors[pickField(option.slug, 'options')]}
                              onChange={(items) => chooseOptions(pick, session, items)}
                            />
                          )}
                        </>}
                      </ActivityRow>
                    )
                  })}
                  {errors.activities && <ErrorText>{errors.activities}</ErrorText>}
                  <p className="text-xs leading-5 text-slate">{options.some((option) => option.minimumAge) ? 'Everyone joining an activity must meet the minimum age shown for it.' : 'Minimum ages for each activity are confirmed by the Bond team before your session.'}</p>
                </div>
                {live ? <LiveSummary quote={quote} date={draft.date} sessions={availability.sessions} quotes={lineQuotes} total={liveTotal} paymentOption={draft.paymentOption} /> : <BookingSummary quote={quote} date={draft.date} sessions={availability.sessions} taxRate={availability.taxRate} isDemo={isDemo} />}
                {live && liveTotal && hasPaymentChoice(liveTotal) && (
                  <PaymentChoice total={liveTotal} value={draft.paymentOption} onChange={(option) => dispatch({ type: 'payment-option', option })} />
                )}
                {live && liveTotal && payNow && (
                  <p className="flex gap-3 rounded-2xl bg-mist p-4 text-sm leading-6 text-slate-strong"><Info className="mt-0.5 size-5 shrink-0 text-teal" aria-hidden /><span>Confirm holds your places for {liveTotal.holdMinutes} minutes while you pay the {payingInFull ? 'full amount' : 'deposit'} of <strong className="text-ink">{formatMinor(payNow, liveTotal.currency)}</strong> securely with Razorpay.</span></p>
                )}
                <CancellationPolicySummary />
                <p className="text-xs leading-5 text-slate">{draft.people > 1 ? 'By confirming, you book for your whole group and accept the booking terms, waivers and cancellation policy on their behalf.' : 'By confirming, you accept the booking terms, waiver and cancellation policy.'}</p>
                {submitState === 'not-connected' && (
                  <p role="status" className="flex gap-3 rounded-2xl bg-mist p-4 text-sm leading-6 text-slate-strong"><Info className="mt-0.5 size-5 shrink-0 text-teal" aria-hidden /><span><strong className="text-ink">Demo preview: no booking was created and no payment was taken.</strong> Once the booking engine is connected, this creates one booking for your group with all {quote.lines.length === 1 ? 'its activity' : `${quote.lines.length} activities`}, and we confirm the times on WhatsApp.</span></p>
                )}
                {submitState === 'error' && (
                  <p role="alert" className="flex gap-3 rounded-2xl bg-danger-soft p-4 text-sm text-danger"><AlertCircle className="size-5 shrink-0" aria-hidden />{submitError || 'Something went wrong and the booking wasn’t sent. Your details are saved; please try again.'}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="mt-6 flex items-center justify-end">
        <button type="button" onClick={startOver} className={`inline-flex min-h-11 items-center gap-2 px-1 text-xs font-bold text-slate transition hover:text-ink ${focusRing}`}><RotateCcw className="size-3.5" aria-hidden />Start over</button>
      </div>

      <div className="sticky bottom-4 z-20 mt-4 flex items-center gap-3 rounded-full border border-line bg-white p-2.5 shadow-[0_20px_60px_color-mix(in_srgb,var(--color-ink)_16%,transparent)] sm:gap-4 sm:p-3">
        <a href={contactHref} target={contactHref.startsWith('http') ? '_blank' : undefined} rel="noreferrer" aria-label="Ask us on WhatsApp" className={`flex size-12 shrink-0 items-center justify-center rounded-full border border-line text-ink transition hover:border-ink ${focusRing}`}><Phone className="size-5" aria-hidden /></a>
        <div className="min-w-0 flex-1" aria-live="polite">
          {live ? (
            <>
              <p className="truncate font-display text-xl font-bold leading-tight sm:text-2xl">{quote.lines.length === 0 ? formatPrice(0) : liveTotal ? formatMinor(liveTotal.totalMinor, liveTotal.currency) : !quote.lines.every(({ pick }) => sessionOf(pick)) ? 'Choose times' : quote.lines.some(({ pick }) => sessionOf(pick)?.options && !pick.items?.length) ? 'Choose options' : '…'}</p>
              <p className="truncate text-xs text-teal-strong">{peopleCount(draft.people)} · {quote.lines.length} {quote.lines.length === 1 ? 'activity' : 'activities'}{liveTotal && payNow && !payingInFull && ` · ${formatMinor(payNow, liveTotal.currency)} now`}</p>
            </>
          ) : (
            <>
              <p className="truncate font-display text-xl font-bold leading-tight sm:text-2xl">{quote.lines.length === 0 ? formatPrice(0) : quote.priced ? formatPrice(quote.total) : 'Price on request'}</p>
              <p className="truncate text-xs text-teal-strong">{peopleCount(draft.people)} · {quote.lines.length} {quote.lines.length === 1 ? 'activity' : 'activities'}{quote.lines.length > 0 && quote.priced && ' · incl. GST'}</p>
            </>
          )}
        </div>
        <button type="button" onClick={goBack} aria-label={stepIndex > 0 ? `Back to ${BOOKING_STEPS[stepIndex - 1].label}` : 'Back to the previous page'} className={`inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full border border-line px-3.5 text-sm font-bold uppercase tracking-widest text-ink transition hover:border-ink sm:px-5 ${focusRing}`}>
          <ArrowLeft className="size-4" aria-hidden /><span className="hidden sm:inline">Back</span>
        </button>
        <button type="button" onClick={lastStep ? submit : () => goTo(stepIndex + 1)} disabled={!hydrated || submitState === 'sending'} className={`inline-flex min-h-12 shrink-0 items-center gap-3 rounded-full bg-sand py-1.5 pl-5 pr-1.5 text-sm font-extrabold uppercase tracking-widest text-ink transition hover:brightness-95 disabled:opacity-60 sm:pl-7 ${focusRing}`}>
          {submitState === 'sending' ? 'Sending' : lastStep ? (live ? 'Confirm & pay' : 'Confirm') : 'Continue'}
          <span className="flex size-10 items-center justify-center rounded-full bg-ink text-white" aria-hidden>{submitState === 'sending' ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}</span>
        </button>
      </div>
    </section>
  )
}

const STEP_TITLES: Record<BookingStep, { title: string; intro?: string }> = {
  details: { title: 'Your details', intro: 'Who we confirm with, where and when you’re coming, and how many of you.' },
  book: {
    title: 'Choose & book',
    intro: BOOKING_ENGINE_CONNECTED ? 'Add activities and pick a time under each, then confirm. Your places are held when you confirm.' : 'Add activities; preferred times are optional and we confirm the exact slot on WhatsApp.',
  },
}

function ErrorText({ children }: { children: ReactNode }) {
  return <span className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-danger"><AlertCircle className="size-3.5" aria-hidden />{children}</span>
}

function Progress({ current, onSelect }: { current: number; onSelect: (index: number) => void }) {
  return (
    <nav aria-label="Booking progress">
      <ol className="grid grid-cols-2 gap-2 sm:gap-3">
        {BOOKING_STEPS.map((item, index) => {
          const done = index < current
          const active = index === current
          return (
            <li key={item.id}>
              <button type="button" onClick={() => onSelect(index)} aria-current={active ? 'step' : undefined} className={`group w-full text-left ${focusRing}`}>
                <span className={cn('block h-1 rounded-full transition-colors', done || active ? 'bg-teal' : 'bg-line')} aria-hidden />
                <span className="mt-3 flex items-center gap-2">
                  <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition', active ? 'bg-ink text-white' : done ? 'bg-teal text-white' : 'bg-sand-soft text-ink group-hover:bg-mist')}>
                    {done ? <Check className="size-4" aria-hidden /> : index + 1}
                  </span>
                  <span className={cn('relative truncate text-[0.7rem] font-bold uppercase tracking-wider', active ? 'text-ink' : 'hidden text-slate sm:inline')}>{item.label}<span className="sr-only">{done ? ' (completed)' : ''}</span></span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/** How each calendar state reads on a date chip (screen readers) and under the chips. */
const DAY_STATE_LABEL: Record<CalendarDayState, string> = { available: 'times available', full: 'fully booked', closed: 'closed for booking', none: 'no times online' }

function DateChoice({ today, days, value, error, calendar, contactHref, onChange }: {
  today: string
  days: string[]
  value: string
  error?: string
  /** Live sessions: which days have times at this location (GET /availability/calendar). */
  calendar?: DayStates
  contactHref: string
  onChange: (date: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const later = value && !days.includes(value) ? value : ''
  const states = calendar?.status === 'ready' ? days.map((iso) => calendar.state(iso)) : []
  const rangeHasTimes = states.some((state) => state === 'available' || state === 'full')
  // The chosen date's state, unless the line under the chips already says no date in range has times.
  const chosen = calendar && value && (rangeHasTimes || !days.includes(value)) ? calendar.state(value) : undefined
  return (
    <fieldset className="min-w-0" aria-invalid={!!error}>
      <legend className="sr-only">Date</legend>
      <div className="relative -mx-5 flex snap-x gap-2.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:mx-0 lg:px-0">
        {days.map((iso, i) => {
          const date = fromISO(iso)
          const selected = iso === value
          const state = calendar?.state(iso)
          const unavailable = state === 'closed' || state === 'none'
          return (
            <label key={iso} data-day-state={state} className={cn('relative flex min-w-[5.25rem] shrink-0 cursor-pointer snap-start flex-col items-center rounded-3xl border px-3 py-3.5 text-center transition has-focus-visible:ring-2 has-focus-visible:ring-teal', selected ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink hover:border-ink', !selected && unavailable && 'text-slate-light')}>
              <input type="radio" name="booking-date" value={iso} checked={selected} onChange={() => onChange(iso)} aria-label={state ? `${date.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}, ${DAY_STATE_LABEL[state]}` : undefined} className="sr-only" />
              <span className={cn('text-xs font-semibold uppercase', selected ? 'text-white/80' : unavailable ? 'text-slate-light' : 'text-ink')}>{i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : date.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
              <span className="mt-1 font-display text-2xl font-bold">{date.getDate()}</span>
              <span className={cn('text-xs font-semibold uppercase', selected ? 'text-white/80' : unavailable ? 'text-slate-light' : 'text-teal-strong')}>{date.toLocaleDateString('en-IN', { month: 'short' })}</span>
              {(state === 'available' || state === 'full') && <span aria-hidden className={cn('absolute bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full', selected ? 'bg-white' : state === 'available' ? 'bg-teal' : 'bg-slate-light')} />}
            </label>
          )
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label htmlFor="booking-later-date" className="text-sm text-slate-strong">Need a later date?</label>
        <input ref={input} id="booking-later-date" type="date" value={later} min={today || undefined} onChange={(event) => event.target.value && onChange(event.target.value)} onClick={() => openPicker(input.current)} className={cn('min-h-11 cursor-pointer rounded-2xl border bg-white px-4 text-sm font-semibold text-ink outline-none focus:border-teal focus:ring-2 focus:ring-teal/30', later ? 'border-ink' : 'border-line')} />
      </div>
      {calendar && calendar.status !== 'idle' && (
        <div className="mt-3 text-xs leading-5 text-slate" aria-live="polite">
          {calendar.status === 'loading' ? (
            <p className="text-slate-light">Checking which dates have times…</p>
          ) : calendar.status === 'error' ? (
            <p className="flex flex-wrap items-center gap-x-2">We couldn’t check which dates have times. You can still choose a date.<button type="button" onClick={calendar.retry} className={`font-semibold text-teal hover:underline ${focusRing}`}>Try again</button></p>
          ) : rangeHasTimes ? (
            <p className="flex flex-wrap gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-teal" aria-hidden />Times available</span>
              {states.includes('full') && <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-slate-light" aria-hidden />Fully booked</span>}
            </p>
          ) : (
            <p>No times are open online in the next {days.length} days yet. Try a later date, or <a href={contactHref} className="font-semibold text-teal hover:underline">message us</a>.</p>
          )}
        </div>
      )}
      {value && chosen && chosen !== 'available' && (
        <p role="status" className="mt-3 flex gap-2 rounded-xl bg-sand-soft p-3 text-xs leading-5 text-sand-ink"><Info className="mt-0.5 size-4 shrink-0" aria-hidden /><span>{chosen === 'full' ? 'Every time on this date is fully booked online.' : chosen === 'closed' ? 'Online booking has closed for this date.' : 'No times are open online on this date.'} Choose a date marked available, or <a href={contactHref} className="font-semibold underline">message us</a>.</span></p>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </fieldset>
  )
}

function TripCard({ date, people, locationName, onChange }: { date: string; people: number; locationName: string; onChange: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-3xl border border-line bg-white px-5 py-4 sm:px-6">
      <div className="min-w-0">
        <p className="font-display text-xl font-bold">{date ? longDate(date) : 'Date not chosen'}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-teal-strong">
          <span className="inline-flex items-center gap-1.5"><Users className="size-3.5" aria-hidden />{people === 1 ? 'Just you' : `Group of ${people}`}</span>
          <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" aria-hidden />{locationName}</span>
        </p>
      </div>
      <button type="button" onClick={onChange} className={`shrink-0 border-b border-ink pb-0.5 text-xs font-bold uppercase tracking-widest text-ink transition hover:border-teal hover:text-teal ${focusRing}`}>Change</button>
    </div>
  )
}

function ActivityRow({ option, groupSize, joining, byOption, error, onAdd, onRemove, onJoining, children }: {
  option: GroupActivityOption
  groupSize: number
  joining?: number
  /** Booked by option: the options say how many people join, so there is no separate count. */
  byOption?: boolean
  error?: string
  onAdd: () => void
  onRemove: () => void
  onJoining: (people: number) => void
  /** Shown under an added activity: its times. */
  children?: ReactNode
}) {
  const isAdded = joining !== undefined
  const limits = pickLimits(option, groupSize)
  const peopleRule = option.minPeople && option.maxPeople ? (option.minPeople === option.maxPeople ? `${option.minPeople} per booking` : `${option.minPeople}–${option.maxPeople} people`) : option.maxPeople ? `Up to ${option.maxPeople} people` : option.minPeople && option.minPeople > 1 ? `${option.minPeople}+ people` : ''
  return (
    <article className={cn('rounded-3xl border bg-white p-3 transition sm:p-4', error ? 'border-danger' : isAdded ? 'border-ink' : 'border-line')}>
      <div className="flex items-center gap-4">
        <div className="relative size-16 shrink-0 overflow-hidden rounded-2xl bg-mist sm:size-20">
          {option.image && <Image src={option.image.src} alt="" fill sizes="80px" className="object-cover" />}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg font-bold sm:text-xl">{option.name}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-strong">
            {option.duration && <><Clock className="size-3.5" aria-hidden />{option.duration} ·</>}
            {option.optionsFrom ? `From ${formatPrice(option.optionsFrom)}` : option.price ? `${formatPrice(option.price)} / person` : 'Price on request'}
          </p>
          {(option.minimumAge || peopleRule) && (
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate">
              {option.minimumAge && <span>Ages {option.minimumAge}+</span>}
              {peopleRule && <span className="whitespace-nowrap"><Users className="mr-1 inline size-3.5 align-[-2px]" aria-hidden />{peopleRule}</span>}
            </p>
          )}
        </div>
        <button type="button" onClick={isAdded ? onRemove : onAdd} aria-pressed={isAdded} aria-label={isAdded ? `Remove ${option.name}` : `Add ${option.name}`} className={cn('inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs font-bold uppercase tracking-widest transition', isAdded ? 'border-ink bg-ink text-white hover:bg-ink-soft' : 'border-line text-ink hover:border-ink', focusRing)}>
          {isAdded ? <><Check className="size-4" aria-hidden />Added</> : <><Plus className="size-4" aria-hidden />Add</>}
        </button>
      </div>
      {isAdded && groupSize > 1 && !byOption && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-paper-bright px-4 py-2.5" role="group" aria-label={`People joining ${option.name}`}>
          <p className="text-sm text-slate-strong">How many of your group join?<span className="block text-xs text-slate">{joining === groupSize ? 'Everyone' : `${joining} of ${groupSize}`}</span></p>
          <Stepper label={`People joining ${option.name}`} value={joining} onChange={onJoining} min={limits.min} max={limits.max} />
        </div>
      )}
      {error && <p className="px-1"><ErrorText>{error}</ErrorText></p>}
      {isAdded && children}
    </article>
  )
}

function TimeChoices({ name, people, sessions, fits, loadState, onRetry, selected, isDemo, error, onSelect }: {
  name: string
  people: number
  sessions: Session[]
  fits: (session: Session, people: number) => boolean
  /** Live sessions loading for this date; demo times are always 'ready'. */
  loadState: 'idle' | 'loading' | 'ready' | 'error'
  onRetry: () => void
  selected: string
  isDemo: boolean
  error?: string
  onSelect: (session: Session) => void
}) {
  return (
    <div className="mt-3 px-1">
      <fieldset aria-invalid={!!error}>
        <legend className="text-xs font-bold uppercase tracking-wider text-slate">Time for {name}</legend>
        <div className="mt-2">
          {loadState === 'loading' || loadState === 'idle' ? (
            <div className="grid gap-2 sm:grid-cols-2" aria-busy="true" aria-label="Loading times">
              {[0, 1].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-mist" />)}
            </div>
          ) : loadState === 'error' ? (
            <p className="flex flex-wrap items-center gap-2 text-sm text-danger"><AlertCircle className="size-4" aria-hidden />We couldn’t load times for this date.<button type="button" onClick={onRetry} className={`font-semibold text-teal hover:underline ${focusRing}`}>Try again</button></p>
          ) : sessions.length === 0 ? (
            <p className="text-sm leading-6 text-slate-strong">No times are open online for {name.toLowerCase()} on this date. Change the date, or message us and we’ll fit you in.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {sessions.map((session) => {
                const isSelected = session.id === selected
                const tooFew = !session.options && session.seatsRemaining < people
                const usable = fits(session, people)
                const note = tooFew ? `only ${session.seatsRemaining} places` : !usable ? `${session.minPerBooking}–${session.maxPerBooking} people per booking` : `${session.seatsRemaining} ${session.seatsRemaining === 1 ? 'place' : 'places'} left`
                return (
                  <button key={session.id} type="button" aria-pressed={isSelected} disabled={!usable && !isSelected} onClick={() => onSelect(session)} className={cn('flex min-h-16 flex-col items-center justify-center rounded-2xl border px-3 py-2.5 text-center transition disabled:cursor-not-allowed disabled:opacity-50', isSelected ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink hover:border-ink', focusRing)}>
                    <span className="font-display text-base font-bold">{session.label}</span>
                    <span className={cn('text-xs', isSelected ? 'text-white/80' : 'text-teal-strong')}>
                      {session.start}{session.priceMinor && ` · ${session.options ? `from ${formatMinor(session.priceMinor, session.currency)}` : `${formatMinor(session.priceMinor, session.currency)} pp`}`} · {note}{isDemo && ' (demo)'}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </fieldset>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  )
}

function BookingSummary({ quote, date, sessions, taxRate, isDemo }: { quote: BookingQuote; date: string; sessions: Session[]; taxRate: number; isDemo: boolean }) {
  if (!quote.lines.length) return null
  return (
    <div className="mt-4">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-teal-strong">Your booking</p>
      <div className="mt-3 overflow-hidden rounded-3xl">
        <ul className="divide-y divide-line/70 bg-sand-soft">
          {quote.lines.map(({ pick, option, amount }) => {
            const session = sessions.find((item) => item.id === pick.sessionId)
            return (
              <li key={pick.slug} className="flex items-center justify-between gap-4 px-5 py-4">
                <div className="min-w-0">
                  <p className="font-display text-lg font-bold">{option.name}</p>
                  <p className="text-sm text-slate-strong">{date && longDate(date)}{session && ` · ${session.label} ${session.start}`} · {peopleCount(pick.people)}{option.price ? ` × ${formatPrice(option.price)}` : ''}</p>
                </div>
                <p className="shrink-0 font-display text-lg font-bold">{option.price ? formatPrice(amount) : <span className="text-sm">On request</span>}</p>
              </li>
            )
          })}
          {quote.charges.map((charge) => <li key={charge.name} className="flex justify-between px-5 py-3 text-sm text-slate-strong"><span>{charge.name}</span><span>{formatPrice(charge.amount)}</span></li>)}
          <li className="flex justify-between px-5 py-3 text-sm text-slate-strong"><span>GST{isDemo && ` (demo rate ${Math.round(taxRate * 100)}%)`}</span><span>{formatPrice(quote.tax)}</span></li>
        </ul>
        <div className="flex items-center justify-between bg-ink px-5 py-4 text-white">
          <span className="text-sm font-bold uppercase tracking-widest">Total</span>
          <span className="font-display text-xl font-bold">{quote.priced ? formatPrice(quote.total) : 'Price on request'}</span>
        </div>
      </div>
      {!quote.priced && <p className="mt-2 text-xs leading-5 text-slate">Some activities here don’t have a price yet. Bond confirms the price on WhatsApp before you pay.</p>}
    </div>
  )
}

const NO_PICKS: BookingDraft['picks'] = []


/**
 * Pay the deposit now (balance on the day) or the whole amount now. The choice is sent with the booking and can't be
 * changed after Confirm; the amounts shown are the server's quotes.
 */
function PaymentChoice({ total, value, onChange }: { total: LiveTotal; value: PaymentOption; onChange: (option: PaymentOption) => void }) {
  const choices: { option: PaymentOption; title: string; amount: string; note: string }[] = [
    { option: 'deposit', title: 'Pay deposit now', amount: total.depositMinor, note: `Balance of ${formatMinor(total.balanceMinor, total.currency)} on the day` },
    { option: 'full', title: 'Pay in full now', amount: total.totalMinor, note: 'Nothing left to pay on the day' },
  ]
  return (
    <fieldset>
      <legend className="text-xs font-bold uppercase tracking-[0.2em] text-teal-strong">How would you like to pay?</legend>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {choices.map((choice) => (
          <label key={choice.option} className={cn('flex min-h-11 cursor-pointer gap-3 rounded-2xl border p-4 text-sm leading-5 transition', value === choice.option ? 'border-ink bg-sand-soft' : 'border-line hover:border-ink')}>
            <input type="radio" name="payment-option" value={choice.option} checked={value === choice.option} onChange={() => onChange(choice.option)} className="mt-0.5 size-5 shrink-0 accent-ink" />
            <span className="grid gap-0.5">
              <span className="font-bold text-ink">{choice.title}: {formatMinor(choice.amount, total.currency)}</span>
              <span className="text-slate-strong">{choice.note}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate">You can’t change this after you confirm.</p>
    </fieldset>
  )
}

/** The live booking summary: each activity priced by POST /bookings/quote, then total, deposit due now and balance. */
function LiveSummary({ quote, date, sessions, quotes, total, paymentOption }: { quote: BookingQuote; date: string; sessions: Session[]; quotes: Record<string, LineQuote>; total: LiveTotal | null; paymentOption: PaymentOption }) {
  if (!quote.lines.length) return null
  return (
    <div className="mt-4">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-teal-strong">Your booking</p>
      <div className="mt-3 overflow-hidden rounded-3xl">
        <ul className="divide-y divide-line/70 bg-sand-soft">
          {quote.lines.map(({ pick, option }) => {
            const session = sessions.find((item) => item.id === pick.sessionId)
            const line = quotes[pick.slug]
            return (
              <li key={pick.slug} className="flex items-center justify-between gap-4 px-5 py-4">
                <div className="min-w-0">
                  <p className="font-display text-lg font-bold">{option.name}</p>
                  <p className="text-sm text-slate-strong">{date && longDate(date)}{session ? ` · ${session.label}` : ' · time not chosen'}{session?.options ? (pick.items?.length ? ` · ${peopleCount(pick.people)}` : ' · option not chosen') : <> · {peopleCount(pick.people)}{line?.status === 'ready' && ` × ${formatMinor(line.quote.unitPriceMinor, line.quote.currency)}`}</>}</p>
                  {session?.options && pick.items?.map((item) => {
                    const priced = line?.status === 'ready' ? line.quote.items?.find((entry) => entry.optionId === item.optionId) : undefined
                    return <p key={item.optionId} className="text-sm text-slate-strong">{item.quantity} × {session.options?.find((entry) => entry.id === item.optionId)?.name ?? 'Option'}{priced && `: ${formatMinor(priced.totalMinor, line?.status === 'ready' ? line.quote.currency : undefined)}`}</p>
                  })}
                  {line?.status === 'error' && <ErrorText>{line.message}</ErrorText>}
                </div>
                <p className="shrink-0 font-display text-lg font-bold">
                  {line?.status === 'ready' ? formatMinor(line.quote.totalMinor, line.quote.currency) : line?.status === 'loading' ? <Loader2 className="size-4 animate-spin text-slate" aria-label="Pricing" /> : <span className="text-sm text-slate">—</span>}
                </p>
              </li>
            )
          })}
          {total && hasPaymentChoice(total) && paymentOption === 'full' && (
            <li className="flex justify-between px-5 py-3 text-sm text-slate-strong"><span>Pay now (full amount)</span><span className="font-bold text-ink">{formatMinor(total.totalMinor, total.currency)}</span></li>
          )}
          {total && hasPaymentChoice(total) && paymentOption === 'deposit' && (
            <>
              <li className="flex justify-between px-5 py-3 text-sm text-slate-strong"><span>Pay now (deposit)</span><span className="font-bold text-ink">{formatMinor(total.depositMinor, total.currency)}</span></li>
              <li className="flex justify-between px-5 py-3 text-sm text-slate-strong"><span>Balance on the day</span><span>{formatMinor(total.balanceMinor, total.currency)}</span></li>
            </>
          )}
        </ul>
        <div className="flex items-center justify-between bg-ink px-5 py-4 text-white">
          <span className="text-sm font-bold uppercase tracking-widest">Total</span>
          <span className="font-display text-xl font-bold">{total ? formatMinor(total.totalMinor, total.currency) : '—'}</span>
        </div>
      </div>
    </div>
  )
}
