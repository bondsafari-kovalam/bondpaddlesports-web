import { strict as assert } from 'node:assert'
import { afterEach, describe, it } from 'node:test'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'
import { api } from '@/lib/api/client'
import { pickLimits, readBookingStart, validateStep, type BookingDraft } from '@/lib/group-booking'
import { toBookingActivity, toBookingLocations } from '@/lib/mappers/booking-catalogue.mapper'
import { CATALOGUE_ERROR, getBookingCatalogue, loadBookingCatalogue } from '@/services/booking-search.service'
import type { LocationOffering } from '@/types/location'
import { KOTTAPURAM_KAYAKING, KOVALAM_KAYAKING, LOCATION_ROWS } from './fixtures'

describe('toBookingActivity (GET /locations/{slug}/activities → a /book step 2 row)', () => {
  it('uses the location’s own price, duration and people limits, and the activity’s minimum age', () => {
    assert.deepEqual(toBookingActivity(KOTTAPURAM_KAYAKING), {
      slug: 'kayaking',
      name: 'Kayaking',
      price: 1416,
      duration: '51 min',
      image: { src: 'https://images.example.com/kayaking.jpg', alt: 'Kayaking' },
      minPeople: 2,
      maxPeople: 10,
      minimumAge: 10,
    })
    assert.equal(toBookingActivity(KOVALAM_KAYAKING).duration, '1 hr')
    assert.equal(toBookingActivity(KOVALAM_KAYAKING).maxPeople, 48)
  })
  it('falls back to the activity’s values when the location has none', () => {
    const bare: LocationOffering = { ...KOVALAM_KAYAKING, price: null, durationMinutes: null, minParticipants: null, maxParticipants: null }
    const option = toBookingActivity(bare)
    assert.equal(option.duration, '50 min')
    assert.equal(option.minPeople, 1)
    assert.equal(option.maxPeople, 10)
  })
  it('never shows the activity-wide price when the activity has a price label ("Price to be confirmed")', () => {
    assert.equal(toBookingActivity({ ...KOVALAM_KAYAKING, price: null }).price, undefined)
    assert.equal(toBookingActivity({ ...KOVALAM_KAYAKING, price: null, activity: { ...KOVALAM_KAYAKING.activity, priceLabel: null } }).price, 1000)
  })
  it('ignores zero, negative and malformed numbers', () => {
    const odd = toBookingActivity({ ...KOVALAM_KAYAKING, price: 'abc', minParticipants: 0, maxParticipants: -1, activity: { ...KOVALAM_KAYAKING.activity, minimumAge: null, minParticipants: null, maxParticipants: null, priceLabel: null, basePrice: '0.00' } })
    assert.equal(odd.price, undefined)
    assert.equal(odd.minPeople, undefined)
    assert.equal(odd.maxPeople, undefined)
    assert.equal(odd.minimumAge, undefined)
  })
})

describe('toBookingLocations (only what can be booked)', () => {
  it('keeps operating locations in the API’s order with their available activities', () => {
    const result = toBookingLocations(LOCATION_ROWS, { kovalam: [KOVALAM_KAYAKING], 'muziris-kottapuram': [KOTTAPURAM_KAYAKING] })
    assert.deepEqual(result.map((location) => [location.slug, location.name, location.activities.map((option) => option.price)]), [
      ['muziris-kottapuram', 'Muziris–Kottapuram', [1416]],
      ['kovalam', 'kovalam TVM', [1000]],
    ])
  })
  it('drops locations that aren’t operating, activities that aren’t available, and locations left with none', () => {
    const rows = [...LOCATION_ROWS, { slug: 'muziris-north-paravur', name: 'North Paravur', operatingStatus: 'coming_soon' as const }]
    const result = toBookingLocations(rows, {
      kovalam: [{ ...KOVALAM_KAYAKING, availabilityStatus: 'coming_soon' }],
      'muziris-kottapuram': [KOTTAPURAM_KAYAKING, { ...KOVALAM_KAYAKING, activity: { ...KOVALAM_KAYAKING.activity, slug: 'canoeing' }, availabilityStatus: 'temporarily_unavailable' }],
      'muziris-north-paravur': [KOVALAM_KAYAKING],
    })
    assert.deepEqual(result.map((location) => [location.slug, location.activities.map((option) => option.slug)]), [['muziris-kottapuram', ['kayaking']]])
  })
})

describe('participant limits in step 2', () => {
  const kottapuram = [toBookingActivity(KOTTAPURAM_KAYAKING)]
  const draft = (people: number, joining: number): BookingDraft => ({ locationSlug: 'muziris-kottapuram', date: '2026-12-20', people, picks: [{ slug: 'kayaking', people: joining, sessionId: '' }], lead: { name: '', phone: '', email: '' }, paymentOption: 'deposit' })
  const check = (people: number, joining: number) => validateStep('book', draft(people, joining), { today: '2026-12-07', locations: ['muziris-kottapuram'], sessions: [], options: kottapuram, live: true })['kayaking-people']

  it('the stepper stays within the location’s limits and the group size', () => {
    assert.deepEqual(pickLimits(kottapuram[0], 20), { min: 2, max: 10 })
    assert.deepEqual(pickLimits(kottapuram[0], 4), { min: 2, max: 4 })
    assert.deepEqual(pickLimits(kottapuram[0], 1), { min: 1, max: 1 })
    assert.deepEqual(pickLimits(undefined, 3), { min: 1, max: 3 })
  })
  it('reports too few or too many people for the activity before the times step', () => {
    assert.equal(check(4, 2), undefined)
    assert.match(check(1, 1) ?? '', /needs at least 2 people per booking\. Add more people/)
    assert.match(check(4, 1) ?? '', /needs at least 2 people per booking\.$/)
    assert.match(check(12, 11) ?? '', /at most 10 people per booking/)
  })
  it('accepts only locations the API takes bookings for', () => {
    const errors = validateStep('details', { ...draft(2, 2), locationSlug: 'muziris-north-paravur' }, { today: '2026-12-07', locations: ['kovalam', 'muziris-kottapuram'], sessions: [], options: kottapuram, live: true })
    assert.equal(errors.location, 'Choose a location.')
  })
})

describe('booking links (?activity=…)', () => {
  it('accept any well-formed activity slug (the flow checks it against the location’s offerings)', () => {
    assert.equal(readBookingStart({ activity: 'sea-kayaking' }).activity, 'sea-kayaking')
    assert.equal(readBookingStart({ activity: 'Bad Slug!' }).activity, undefined)
    assert.equal(readBookingStart({ activity: '../x' }).activity, undefined)
  })
})

describe('getBookingCatalogue (mocked HTTP)', () => {
  const original = api.defaults.adapter
  afterEach(() => {
    api.defaults.adapter = original
  })

  function mock(routes: Record<string, unknown>, fail?: string) {
    const urls: string[] = []
    const adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
      const url = String(config.url)
      urls.push(url)
      if (url === fail) {
        const response = { data: { success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'down' } }, status: 503, statusText: '', headers: {}, config }
        throw Object.assign(new Error('Request failed with status code 503'), { isAxiosError: true, config, response })
      }
      const data = routes[url]
      return { data: { success: true, data, meta: { pagination: { page: 1, limit: 100, total: Array.isArray(data) ? data.length : 0, totalPages: 1 } } }, status: 200, statusText: 'OK', headers: {}, config }
    }
    api.defaults.adapter = adapter
    return urls
  }
  const routes = {
    '/locations': [...LOCATION_ROWS, { slug: 'paused', name: 'Paused', operatingStatus: 'coming_soon' }],
    '/locations/kovalam/activities': [KOVALAM_KAYAKING],
    '/locations/muziris-kottapuram/activities': [KOTTAPURAM_KAYAKING],
  }

  it('reads GET /locations, then the activities of each operating location only', async () => {
    const urls = mock(routes)
    const catalogue = await getBookingCatalogue()
    assert.deepEqual(catalogue.map((location) => location.slug), ['muziris-kottapuram', 'kovalam'])
    assert.deepEqual(urls.sort(), ['/locations', '/locations/kovalam/activities', '/locations/muziris-kottapuram/activities'])
  })
  it('reports a failure as an error, never as built-in choices', async () => {
    mock(routes, '/locations/kovalam/activities')
    assert.deepEqual(await loadBookingCatalogue(), { status: 'error', message: CATALOGUE_ERROR })
    mock(routes, '/locations')
    assert.deepEqual(await loadBookingCatalogue(), { status: 'error', message: CATALOGUE_ERROR })
  })
})
