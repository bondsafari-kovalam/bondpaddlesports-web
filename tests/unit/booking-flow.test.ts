import { strict as assert } from 'node:assert'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { idempotencyKeyFor } from '@/lib/booking-token'
import { installWindow, removeWindow } from './helpers'
import { toLiveSession, type Session } from '@/lib/booking'
import { BOOKING_STEPS, stepForError, validateStep, type BookingDraft } from '@/lib/group-booking'
import { toLiveBookingBody } from '@/lib/group-booking-service'
import { toBookingActivity } from '@/lib/mappers/booking-catalogue.mapper'
import { KOVALAM_KAYAKING } from './fixtures'
import type { ApiSession } from '@/types/session'

const SESSION_A = '6d2a1c43-8f6b-4c63-9a52-1f0a7d4e5b11'
const SESSION_B = '0c9b7e15-2d34-4e6a-8f1b-7a2c5d9e3f40'

// Shape of a GET /sessions item, as documented; values are only test inputs for the pure mapping, not API data.
const apiSession = (overrides: Partial<ApiSession> = {}): ApiSession => ({
  id: SESSION_A,
  startsAt: '2026-12-20T01:30:00.000Z',
  endsAt: '2026-12-20T03:00:00.000Z',
  timezone: 'Asia/Kolkata',
  localDate: '2026-12-20',
  localStartTime: '07:00',
  localEndDate: '2026-12-20',
  localEndTime: '08:30',
  durationMinutes: 90,
  location: { slug: 'kovalam', name: 'Kovalam' },
  activity: { slug: 'kayaking', name: 'Kayaking' },
  remainingSeats: 6,
  minPerBooking: 2,
  maxPerBooking: 8,
  price: { amountMinor: '150000', amount: '1500.00', currency: 'INR', unit: 'per_person' },
  depositPreview: { ruleType: 'percentage', percentageBp: 2500, seats: 2, totalMinor: '300000', depositMinor: '75000', balanceMinor: '225000', currency: 'INR' },
  bookable: true,
  ...overrides,
})

describe('toLiveSession', () => {
  it('maps the API session and caps the per-booking maximum at the seats left', () => {
    const session = toLiveSession(apiSession())
    assert.equal(session.id, SESSION_A)
    assert.equal(session.activitySlug, 'kayaking')
    assert.equal(session.label, '07:00–08:30')
    assert.equal(session.seatsRemaining, 6)
    assert.equal(session.minPerBooking, 2)
    assert.equal(session.maxPerBooking, 6)
    assert.equal(session.priceMinor, '150000')
  })
})

const draft = (overrides: Partial<BookingDraft> = {}): BookingDraft => ({
  locationSlug: 'kovalam',
  date: '2026-12-20',
  people: 3,
  picks: [{ slug: 'kayaking', people: 3, sessionId: SESSION_A }],
  lead: { name: 'Asha Menon', phone: '98765 43210', email: 'asha@example.com' },
  paymentOption: 'deposit',
  ...overrides,
})

/** Kayaking at Kovalam as GET /locations/kovalam/activities returned it (7 Dec 2026). */
const options = [toBookingActivity(KOVALAM_KAYAKING)]
const locations = ['kovalam', 'muziris-kottapuram']
const live = (sessions: Session[]) => ({ today: '2026-12-07', locations, sessions, options, live: true })

describe('validateStep in live mode', () => {
  const kayak = toLiveSession(apiSession())

  it('passes a complete draft', () => {
    assert.deepEqual(validateStep('details', draft(), live([kayak])), {})
    assert.deepEqual(validateStep('book', draft(), live([kayak])), {})
  })
  it('requires a time for every activity', () => {
    const errors = validateStep('book', draft({ picks: [{ slug: 'kayaking', people: 3, sessionId: '' }] }), live([kayak]))
    assert.equal(errors['kayaking-session'], 'Choose a time.')
  })
  it('rejects a session of another activity or one that disappeared', () => {
    const canoe = toLiveSession(apiSession({ id: SESSION_B, activity: { slug: 'canoeing', name: 'Canoeing' } }))
    const errors = validateStep('book', draft({ picks: [{ slug: 'kayaking', people: 3, sessionId: SESSION_B }] }), live([kayak, canoe]))
    assert.match(errors['kayaking-session'], /isn’t available/)
  })
  it('enforces seats left and the per-booking minimum and maximum', () => {
    const few = toLiveSession(apiSession({ remainingSeats: 2, maxPerBooking: 2 }))
    assert.match(validateStep('book', draft(), live([few]))['kayaking-session'], /Only 2 places left/)
    const minFour = toLiveSession(apiSession({ minPerBooking: 4 }))
    assert.match(validateStep('book', draft(), live([minFour]))['kayaking-session'], /at least 4 people/)
    const maxTwo = toLiveSession(apiSession({ maxPerBooking: 2 }))
    assert.match(validateStep('book', draft(), live([maxTwo]))['kayaking-session'], /at most 2 people/)
  })
  it('requires a valid email, an E.164-convertible phone and a full name', () => {
    const errors = validateStep('details', draft({ lead: { name: 'A', phone: '12345', email: '' } }), live([kayak]))
    assert.ok(errors['lead-name'])
    assert.ok(errors['lead-phone'])
    assert.match(errors['lead-email'], /Enter your email/)
    assert.match(validateStep('details', draft({ lead: { name: 'Asha', phone: '9876543210', email: 'not-an-email' } }), live([kayak]))['lead-email'], /valid email/)
  })
  it('has two pages: details first, then activities, times and Confirm', () => {
    assert.deepEqual(BOOKING_STEPS.map((step) => step.id), ['details', 'book'])
  })
  it('page 1 checks contact, location, date and group size, but not activities or times', () => {
    const empty = draft({ picks: [], lead: { name: '', phone: '', email: '' }, date: '' })
    const errors = validateStep('details', empty, live([kayak]))
    assert.deepEqual(Object.keys(errors).sort(), ['date', 'lead-email', 'lead-name', 'lead-phone'])
  })
  it('Confirm (page 2) re-checks page 1 and sends the guest back to the first problem', () => {
    const errors = validateStep('book', draft({ lead: { name: 'Asha Menon', phone: '123', email: 'asha@example.com' } }), live([kayak]))
    assert.ok(errors['lead-phone'])
    assert.equal(stepForError('lead-phone'), 'details')
    assert.equal(stepForError('date'), 'details')
    assert.equal(stepForError('kayaking-session'), 'book')
    assert.equal(stepForError('activities'), 'book')
  })
  it('needs no terms checkbox: confirming accepts the terms', () => {
    assert.ok(!('terms' in validateStep('book', draft(), live([kayak]))))
  })
  it('keeps demo mode unchanged: time optional, email optional', () => {
    const demo = { today: '2026-12-07', locations, sessions: [], options }
    assert.deepEqual(validateStep('book', draft({ picks: [{ slug: 'kayaking', people: 3, sessionId: '' }], lead: { name: 'Asha', phone: '9876543210', email: '' } }), demo), {})
  })
})

describe('toLiveBookingBody (what POST /bookings and /bookings/group receive)', () => {
  it('builds a single booking with a normalised phone and trimmed contact; never any amount', () => {
    const body = toLiveBookingBody(draft({ lead: { name: '  Asha Menon ', phone: '098765 43210', email: ' asha@example.com ' } }))
    assert.deepEqual(body, { kind: 'single', sessionId: SESSION_A, seats: 3, contact: { name: 'Asha Menon', email: 'asha@example.com', phone: '+919876543210' }, paymentOption: 'deposit' })
    // The payment option names a choice, not an amount; nothing else may carry money.
    const { paymentOption: _option, ...rest } = body
    assert.ok(!JSON.stringify(rest).match(/amount|price|total|deposit/i))
  })
  it('sends the chosen payment option for single and group bookings, and nothing else about payment', () => {
    const single = toLiveBookingBody(draft({ paymentOption: 'full' }))
    assert.equal(single.paymentOption, 'full')
    const group = toLiveBookingBody(draft({ paymentOption: 'full', picks: [{ slug: 'kayaking', people: 3, sessionId: SESSION_A }, { slug: 'canoeing', people: 2, sessionId: SESSION_B }] }))
    assert.equal(group.kind, 'group')
    assert.equal(group.paymentOption, 'full')
    assert.ok(!JSON.stringify(group).match(/amount|price|total/i))
  })
  it('falls back to the deposit for an unknown option (e.g. a tampered saved draft)', () => {
    const body = toLiveBookingBody(draft({ paymentOption: 'half' as unknown as BookingDraft['paymentOption'] }))
    assert.equal(body.paymentOption, 'deposit')
  })
  it('builds a group booking with one item per activity', () => {
    const body = toLiveBookingBody(draft({ picks: [{ slug: 'kayaking', people: 3, sessionId: SESSION_A }, { slug: 'canoeing', people: 2, sessionId: SESSION_B }] }))
    assert.equal(body.kind, 'group')
    assert.deepEqual(body.kind === 'group' && body.items, [{ sessionId: SESSION_A, seats: 3 }, { sessionId: SESSION_B, seats: 2 }])
  })
  it('refuses a draft without a session or with an unreadable phone', () => {
    assert.throws(() => toLiveBookingBody(draft({ picks: [{ slug: 'kayaking', people: 3, sessionId: '' }] })))
    assert.throws(() => toLiveBookingBody(draft({ lead: { name: 'Asha', phone: '123', email: 'asha@example.com' } })))
  })
})

describe('Idempotency-Key per draft (components/booking/group-booking.tsx: idempotencyKeyFor(JSON.stringify(body)))', () => {
  beforeEach(() => installWindow())
  afterEach(() => removeWindow())
  const keyFor = (d: BookingDraft) => idempotencyKeyFor(JSON.stringify(toLiveBookingBody(d)))

  it('reuses the key for a retry of the same draft', () => {
    assert.equal(keyFor(draft()), keyFor(draft()))
  })
  it('makes a new key when the session, number of people or contact details change', () => {
    const changes: Partial<BookingDraft>[] = [
      { picks: [{ slug: 'kayaking', people: 3, sessionId: SESSION_B }] },
      { picks: [{ slug: 'kayaking', people: 4, sessionId: SESSION_A }] },
      { lead: { name: 'Asha Menon', phone: '98765 43210', email: 'other@example.com' } },
      { lead: { name: 'Asha Menon', phone: '98765 43211', email: 'asha@example.com' } },
      { lead: { name: 'Asha M', phone: '98765 43210', email: 'asha@example.com' } },
      // Switching between deposit and full payment is a different booking request, never a replay of the first.
      { paymentOption: 'full' },
    ]
    for (const change of changes) {
      const original = keyFor(draft())
      const changed = keyFor(draft(change))
      assert.notEqual(changed, original, JSON.stringify(change))
      assert.equal(keyFor(draft(change)), changed, 'a retry of the changed draft reuses its key')
    }
  })
})
