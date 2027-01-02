import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { ApiError } from '@/lib/api/client'
import { toLiveSession, type Session } from '@/lib/booking'
import { itemsForSession, maxUnits, optionPriceLabel, optionsError, placesOf, setQuantity, unavailableNote, type OptionLimits } from '@/lib/booking-options'
import { fitPicks, validateStep, type BookingDraft } from '@/lib/group-booking'
import { toLiveBookingBody } from '@/lib/group-booking-service'
import { toBookingActivity } from '@/lib/mappers/booking-catalogue.mapper'
import { bookingErrorMessage } from '@/services/booking.service'
import type { ApiSession, ApiSessionOption } from '@/types/session'
import { KOVALAM_KAYAKING } from './fixtures'

const SESSION = '6d2a1c43-8f6b-4c63-9a52-1f0a7d4e5b11'
const SINGLE = 'e34061bf-e0da-4f75-917d-7ff366d563fb'
const DOUBLE = '46a28348-0132-4f74-889b-c828881cabee'

const apiOption = (overrides: Partial<ApiSessionOption>): ApiSessionOption => ({
  id: SINGLE, slug: 'single-kayak', name: 'Single Kayak', description: null, participantsPerUnit: 1, durationMinutes: 60, pricingUnit: 'per_unit', pricingPeriod: 'peak',
  price: { amountMinor: '80000', amount: '800.00', currency: 'INR' }, available: true, soldOut: false, remainingUnits: 5, minQuantity: 1, maxQuantity: 5, ...overrides,
})
const single = apiOption({})
const double = apiOption({ id: DOUBLE, slug: 'double-kayak', name: 'Double Kayak', participantsPerUnit: 2, price: { amountMinor: '140000', amount: '1400.00', currency: 'INR' }, remainingUnits: 3, maxQuantity: 3 })

const session = (options: ApiSessionOption[], overrides: Partial<ApiSession> = {}): Session =>
  toLiveSession({
    id: SESSION, startsAt: '', endsAt: '', timezone: 'Asia/Kolkata', localDate: '2027-01-01', localStartTime: '06:30', localEndDate: '2027-01-01', localEndTime: '07:30', durationMinutes: 60,
    location: { slug: 'kovalam', name: 'Kovalam' }, activity: { slug: 'kayaking', name: 'Kayaking' }, remainingSeats: 10, minPerBooking: 1, maxPerBooking: 10,
    price: { amountMinor: '80000', amount: '800.00', currency: 'INR', unit: 'per_unit' }, requiresOption: true, options,
    depositPreview: { ruleType: 'percentage', percentageBp: 2000, seats: 1, totalMinor: '80000', depositMinor: '16000', balanceMinor: '64000', currency: 'INR' }, bookable: true, ...overrides,
  })
const limits = (group: number, places = 10, options = [single, double]): OptionLimits => ({ options: session(options).options!, group, places })
const units = (s = 0, d = 0) => setQuantity(setQuantity([], SINGLE, s), DOUBLE, d)

describe('booking options of a session', () => {
  it('are read only when the session requires them', () => {
    assert.equal(session([single, double]).options?.length, 2)
    assert.ok(!('options' in session([], { requiresOption: false })))
    assert.ok(!('options' in session([], { requiresOption: undefined, options: undefined })), 'an older API without the fields')
  })
  it('count places by the size of each unit', () => {
    assert.equal(placesOf(units(1, 2), limits(5).options), 5)
  })
  it('say clearly whether a price is per unit or per person', () => {
    const [one, two] = limits(1).options
    assert.equal(optionPriceLabel(one), '₹800 each')
    assert.equal(optionPriceLabel(two), '₹1,400 for 2 people')
    assert.equal(optionPriceLabel({ ...two, perPerson: true }), '₹1,400 / person · 2 people each')
  })
})

describe('how many units a group can choose', () => {
  const max = (l: OptionLimits, items: ReturnType<typeof units>, id: string) => maxUnits(l.options.find((option) => option.id === id)!, items, l)

  it('one person can take a double kayak, but not two boats', () => {
    assert.equal(max(limits(1), [], DOUBLE), 1)
    assert.equal(max(limits(1), [], SINGLE), 1)
    assert.equal(max(limits(1), units(0, 1), SINGLE), 0)
  })
  it('three people can take two doubles, or a double and a single', () => {
    assert.equal(max(limits(3), [], DOUBLE), 2)
    assert.equal(max(limits(3), units(1), DOUBLE), 1)
    assert.equal(max(limits(3), units(0, 1), SINGLE), 1, 'a second single would be a boat too many')
    assert.equal(max(limits(3), units(0, 2), SINGLE), 0)
  })
  it('stays within the places and the units left', () => {
    assert.equal(max(limits(4, 1), [], DOUBLE), 0)
    assert.equal(max(limits(4, 1), [], SINGLE), 1)
    assert.equal(max(limits(20, 20), [], DOUBLE), 3)
  })
  it('is 0 when the option’s own minimum does not fit, or it is not on sale', () => {
    assert.equal(max(limits(5, 30, [apiOption({ minQuantity: 20, maxQuantity: 30 })]), [], SINGLE), 0)
    assert.equal(max(limits(20, 30, [apiOption({ minQuantity: 20, maxQuantity: 30 })]), [], SINGLE), 20)
    assert.equal(max(limits(5, 10, [apiOption({ available: false })]), [], SINGLE), 0)
  })
  it('every choice the steppers allow is accepted when confirming, for any group size and places left', () => {
    for (let group = 1; group <= 8; group++)
      for (let places = 1; places <= 10; places++) {
        const l = limits(group, places)
        for (let s = 0; s <= max(l, [], SINGLE); s++)
          for (let d = 0; d <= max(l, units(s), DOUBLE); d++) if (s + d) assert.equal(optionsError(units(s, d), l), undefined, JSON.stringify({ group, places, s, d }))
      }
  })
})

describe('why an option cannot be chosen', () => {
  const note = (option: ApiSessionOption, group: number, places: number) => { const l = limits(group, places, [option]); return unavailableNote(l.options[0], l) }
  const blocked = { ...double, available: false, soldOut: true, maxQuantity: 0 }
  it('tells a session with too few places apart from boats that are sold out', () => {
    assert.equal(note({ ...blocked, remainingUnits: 20 }, 2, 1), 'Needs 2 places; only 1 left at this time')
    assert.equal(note({ ...blocked, remainingUnits: 0 }, 2, 10), 'Sold out at this time')
    assert.equal(note({ ...blocked, remainingUnits: 0 }, 2, 1), 'Sold out at this time')
  })
  it('names the group size an option needs, and says nothing when it can be chosen', () => {
    assert.equal(note(apiOption({ minQuantity: 20, maxQuantity: 30, remainingUnits: 30 }), 5, 30), 'Needs a group of at least 20')
    assert.equal(note(double, 2, 10), undefined)
  })
})

describe('itemsForSession (choosing or changing the time)', () => {
  it('fills in the only option for the whole group, and leaves a real choice to the guest', () => {
    assert.deepEqual(itemsForSession([], limits(3, 10, [single])), units(3))
    assert.deepEqual(itemsForSession([], limits(3, 10, [double])), units(0, 2))
    assert.deepEqual(itemsForSession([], limits(3)), [])
  })
  it('keeps the earlier choice as far as the new time has it', () => {
    assert.deepEqual(itemsForSession(units(1, 1), limits(3)), units(1, 1))
    assert.deepEqual(itemsForSession(units(1, 1), limits(3, 10, [single, { ...double, available: false }])), units(1))
    assert.deepEqual(itemsForSession(units(4), limits(4, 2)), units(2))
  })
})

const draft = (people: number, items?: ReturnType<typeof units>): BookingDraft => ({
  locationSlug: 'kovalam', date: '2027-01-01', people, picks: [{ slug: 'kayaking', people, sessionId: SESSION, items }],
  lead: { name: 'Asha Menon', phone: '98765 43210', email: 'asha@example.com' }, paymentOption: 'deposit',
})
const check = (d: BookingDraft, s = session([single, double])) => validateStep('book', d, { today: '2026-12-30', locations: ['kovalam'], sessions: [s], options: [toBookingActivity(KOVALAM_KAYAKING)], live: true })

describe('confirming a booking with options', () => {
  it('needs an option, then passes', () => {
    assert.deepEqual(check(draft(3)), { 'kayaking-options': 'Choose what you’d like to book.' })
    assert.deepEqual(check(draft(3, units(1, 1))), {})
    assert.deepEqual(check(draft(1, units(0, 1))), {})
  })
  it('refuses more boats than the group needs, too few places and options that went off sale', () => {
    assert.match(check(draft(2, units(0, 3)))['kayaking-options'], /places for 6 people, but your group is 2 people/)
    assert.match(check(draft(3, units(3)), session([single, double], { remainingSeats: 1, maxPerBooking: 1 }))['kayaking-options'], /Only 1 place can be booked/)
    assert.match(check(draft(2, units(0, 1)), session([single, { ...double, available: false, soldOut: true }]))['kayaking-options'], /Double Kayak isn’t available/)
    assert.match(check(draft(1, units(1)), session([single], { minPerBooking: 2 }))['kayaking-options'], /at least 2 people/)
  })
  it('asks for the time again when the activity stopped having options', () => {
    assert.match(check(draft(1, units(1)), session([], { requiresOption: false }))['kayaking-session'], /Choose the time again/)
  })
  it('keeps chosen options when the group size changes, so the guest corrects them', () => {
    assert.equal(fitPicks(draft(4, units(0, 2)).picks, 1)[0].items?.[0].quantity, 2)
  })
  it('sends units instead of people, never both', () => {
    const body = toLiveBookingBody(draft(3, units(1, 1)))
    assert.deepEqual(body.kind === 'single' && body.items, [{ optionId: SINGLE, quantity: 1 }, { optionId: DOUBLE, quantity: 1 }])
    assert.ok(!('seats' in body))
    assert.ok(!('items' in toLiveBookingBody(draft(3))))
  })
})

describe('the activity list and API errors', () => {
  it('shows the lowest option price instead of the per-person one', () => {
    const option = toBookingActivity({ ...KOVALAM_KAYAKING, bookingOptions: [{ id: SINGLE, name: 'Single Kayak', peakPrice: '800.00', offPeakPrice: '600.00' }, { id: DOUBLE, name: 'Double Kayak', peakPrice: '1400.00', offPeakPrice: null }] })
    assert.equal(option.hasOptions, true)
    assert.equal(option.optionsFrom, 600)
    assert.equal(option.price, undefined)
    assert.ok(!('hasOptions' in toBookingActivity({ ...KOVALAM_KAYAKING, bookingOptions: [] })))
  })
  it('explains the option errors', () => {
    const error = (code: string, details: unknown) => Object.assign(Object.create(ApiError.prototype) as ApiError, { code, details, status: 422 })
    assert.match(bookingErrorMessage(error('OPTION_REQUIRED', {})), /Choose which option/)
    assert.match(bookingErrorMessage(error('OPTION_NOT_AVAILABLE', { optionName: 'Double Kayak' })), /^Double Kayak isn’t available/)
    assert.match(bookingErrorMessage(error('OPTION_QUANTITY_LIMIT', { optionName: 'Double Kayak', min: 1, max: 3 })), /between 1 and 3/)
    assert.match(bookingErrorMessage(error('INSUFFICIENT_CAPACITY', { optionName: 'Double Kayak', remainingUnits: 1 })), /Only 1 × Double Kayak left/)
  })
})
