import { strict as assert } from 'node:assert'
import { afterEach, describe, it } from 'node:test'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'
import { api } from '@/lib/api/client'
import { toGalleryItem, toGalleryItems } from '@/lib/mappers/gallery.mapper'
import { getFeedbackOptions, getGalleryLocations, getGalleryPhotos } from '@/services/gallery.service'
import { enquiryService } from '@/services/enquiry.service'
import { getReviews } from '@/services/review.service'
import type { ApiGalleryPhoto } from '@/types/gallery'

const original = api.defaults.adapter
afterEach(() => {
  api.defaults.adapter = original
})

type Seen = { method: string; url: string; body: unknown; headers: Record<string, unknown> }

/** Answers every request with `reply` (or fails with `status`), recording what was sent. */
function mock(reply: unknown, status = 200) {
  const seen: Seen[] = []
  const adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
    seen.push({ method: String(config.method), url: String(config.url), body: config.data ? JSON.parse(String(config.data)) : undefined, headers: { ...config.headers } })
    if (status >= 400) {
      const response = { data: { success: false, error: { code: 'VALIDATION_ERROR', message: 'bad' } }, status, statusText: '', headers: {}, config }
      throw Object.assign(new Error(`Request failed with status code ${status}`), { isAxiosError: true, config, response })
    }
    return { data: { success: true, data: reply }, status, statusText: 'OK', headers: {}, config }
  }
  api.defaults.adapter = adapter
  return seen
}

describe('feedback form → POST /enquiries/feedback', () => {
  it('sends the strict body the API accepts, without blank optional fields, and returns the reference', async () => {
    const seen = mock({ received: true, reference: 'ENQ-7K2M9Q' }, 201)
    const result = await enquiryService.feedback({ name: 'Asha', email: undefined, experience: 'Kovalam', rating: 5, message: 'Lovely morning paddle.', consent: true, website: undefined })
    assert.deepEqual(result, { ok: true, data: { reference: 'ENQ-7K2M9Q' } })
    assert.equal(seen.length, 1)
    assert.equal(seen[0]!.method, 'post')
    assert.equal(seen[0]!.url, '/enquiries/feedback')
    assert.deepEqual(seen[0]!.body, { name: 'Asha', experience: 'Kovalam', rating: 5, message: 'Lovely morning paddle.', consent: true })
    // Duplicate protection: the same details send the same Idempotency-Key.
    assert.match(String(seen[0]!.headers['Idempotency-Key']), /^web-/)
  })

  it('turns API failures into a message for the visitor', async () => {
    mock(null, 400)
    const invalid = await enquiryService.feedback({ message: 'Hello there!', consent: true })
    assert.equal(invalid.ok, false)
    assert.match(invalid.ok ? '' : invalid.message, /weren’t accepted/)
    mock(null, 429)
    const limited = await enquiryService.feedback({ message: 'Hello there!', consent: true })
    assert.match(limited.ok ? '' : limited.message, /wait a minute/)
  })
})

const photo = (overrides: Partial<ApiGalleryPhoto> = {}): ApiGalleryPhoto => ({
  id: 'p1',
  title: 'Setting off from the jetty',
  description: null,
  altText: 'A group paddling away from stone jetty steps',
  category: 'groups',
  locationSlug: null,
  dateLabel: null,
  kind: 'site',
  url: '/images/bond/setting-off-from-the-jetty.jpg',
  width: 1536,
  height: 1024,
  ...overrides,
})

describe('gallery photos from GET /gallery', () => {
  it('maps a published photo to a gallery tile', () => {
    assert.deepEqual(toGalleryItem(photo({ description: 'Festival day', dateLabel: 'March 2026' })), {
      id: 'p1',
      src: '/images/bond/setting-off-from-the-jetty.jpg',
      width: 1536,
      height: 1024,
      alt: 'A group paddling away from stone jetty steps',
      caption: 'Setting off from the jetty',
      description: 'Festival day',
      category: 'groups',
      locationSlug: undefined,
      dateLabel: 'March 2026',
    })
  })

  it('leaves out photos the page could not show', () => {
    const items = toGalleryItems([
      photo(),
      photo({ id: 'p2', category: 'surfing' as ApiGalleryPhoto['category'] }),
      photo({ id: 'p3', width: 0 }),
      photo({ id: 'p4', kind: 'site', url: 'https://elsewhere.example/x.jpg' }),
      photo({ id: 'p5', kind: 'api', url: 'javascript:alert(1)' }),
      photo({ id: 'p6', kind: 'api', url: 'https://bucket.s3.ap-south-1.amazonaws.com/gallery/p6.jpg' }),
    ])
    assert.deepEqual(items.map((item) => item.id), ['p1', 'p6'])
  })

  it('keeps the admin’s order and reports an unreachable API as an error, not an empty gallery', async () => {
    const seen = mock([photo({ id: 'b' }), photo({ id: 'a' })])
    const result = await getGalleryPhotos()
    assert.equal(seen[0]!.url, '/gallery')
    assert.deepEqual(result.ok && result.items.map((item) => item.id), ['b', 'a'])

    mock([])
    assert.deepEqual(await getGalleryPhotos(), { ok: true, items: [] })

    mock(null, 503)
    const originalError = console.error
    console.error = () => {}
    try {
      assert.deepEqual(await getGalleryPhotos(), { ok: false })
    } finally {
      console.error = originalError
    }
  })
})

describe('locations and activities on the gallery page', () => {
  /** Answers GET /locations and GET /activities; a missing reply fails with 503. */
  function mockLists(replies: Record<string, unknown[]>) {
    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const rows = replies[String(config.url)]
      if (!rows) {
        const response = { data: null, status: 503, statusText: '', headers: {}, config }
        throw Object.assign(new Error('Request failed with status code 503'), { isAxiosError: true, config, response })
      }
      return { data: { success: true, data: rows, meta: { pagination: { page: 1, limit: 100, total: rows.length, totalPages: 1 } } }, status: 200, statusText: 'OK', headers: {}, config }
    }
  }
  const location = (slug: string, name: string, operatingStatus: string) => ({ slug, name, operatingStatus, waterTypes: [], profile: {}, hasDetailPage: true, startingPrice: null, featuredImage: null })

  it('offers the admin’s operating locations and activities in the feedback form', async () => {
    mockLists({
      '/locations': [location('new-place', 'New Place', 'operating'), location('later', 'Later', 'coming_soon')],
      '/activities': [{ name: 'Night Kayaking' }, { name: 'Night Kayaking' }, { name: 'x'.repeat(151) }],
    })
    assert.deepEqual((await getGalleryLocations()).map(({ slug }) => slug), ['new-place', 'later'])
    assert.deepEqual(await getFeedbackOptions(), ['New Place', 'Night Kayaking', 'Academy', 'Group or corporate experience'])
  })

  it('falls back to the built-in lists when the API is unreachable', async () => {
    mockLists({})
    const originalError = console.error
    console.error = () => {}
    try {
      assert.ok((await getGalleryLocations()).length > 0)
      assert.ok((await getFeedbackOptions()).length > 2)
    } finally {
      console.error = originalError
    }
  })
})

describe('guest reviews', () => {
  it('sends a review for approval to POST /reviews, without blank optional fields', async () => {
    const seen = mock({ received: true, reference: 'REV-7K2M9-QABCD' }, 201)
    const result = await enquiryService.review({ name: 'Asha', email: undefined, experience: 'Kayaking', rating: 5, text: 'Lovely morning paddle.', publishConsent: true })
    assert.deepEqual(result, { ok: true, data: { reference: 'REV-7K2M9-QABCD' } })
    assert.equal(seen[0]!.method, 'post')
    assert.equal(seen[0]!.url, '/reviews')
    assert.deepEqual(seen[0]!.body, { name: 'Asha', experience: 'Kayaking', rating: 5, text: 'Lovely morning paddle.', publishConsent: true })
  })

  it('lists published reviews, and reports an unreachable API as an error, not as no reviews', async () => {
    const review = { id: 'r1', displayName: 'Asha', experience: null, rating: 4, text: 'Calm water.', submittedAt: '2027-01-01T06:00:00.000Z' }
    const seen = mock([review])
    assert.deepEqual(await getReviews(), { ok: true, items: [review] })
    assert.equal(seen[0]!.url, '/reviews')

    mock(null, 503)
    const originalError = console.error
    console.error = () => {}
    try {
      assert.deepEqual(await getReviews(), { ok: false })
    } finally {
      console.error = originalError
    }
  })
})
