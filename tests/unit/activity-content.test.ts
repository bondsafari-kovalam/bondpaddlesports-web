import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { startingPriceFor } from '@/lib/activities'
import { toActivity } from '@/lib/mappers/activity.mapper'
import { parseRichText, splitIntro } from '@/lib/rich-text'
import type { ApiActivity, ApiBookingOption } from '@/types/activity'

const option = (overrides: Partial<ApiBookingOption>): ApiBookingOption => ({
  id: 'o1', name: 'Single Kayak', description: null, participantsPerUnit: 1, minQuantity: 1, maxQuantity: null,
  durationMinutes: 60, pricingUnit: 'per_person', peakPrice: '800.00', offPeakPrice: '600.00', currency: 'INR', ...overrides,
})

const api = (overrides: Partial<ApiActivity> = {}): ApiActivity => ({
  name: 'Regatta', slug: 'regatta', shortDescription: null, description: null, activityType: 'kayaking', waterTypes: [],
  durationMinutes: null, difficultyLevel: null, minimumAge: null, maximumAge: null, minParticipants: null, maxParticipants: null,
  basePrice: null, currency: 'INR', priceLabel: null, highlights: [], requirements: [], inclusions: [], exclusions: [],
  safetyInformation: null, cancellationPolicy: null, metaTitle: null, metaDescription: null, isFeatured: false, profile: {},
  category: null, featuredImage: null, ...overrides,
})

describe('toActivity: website profile and booking options', () => {
  it('reads the profile and ignores values of the wrong type', () => {
    const activity = toActivity(api({
      profile: { groupSize: 'Two per kayak', whatToBring: ['Towel', 3, ' '], safety: { equipment: 'Paddle', weather: 1 }, nextSteps: ['season_pass', 'unknown'], faqs: [{ question: 'Swim?', answer: 'No.' }, { question: 'Unanswered?' }, 'x'], related: 'kayaking' },
    }))
    assert.equal(activity.groupNote, 'Two per kayak')
    assert.deepEqual(activity.whatToBring, ['Towel'])
    assert.deepEqual(activity.safety, { equipment: 'Paddle', supervision: undefined, weather: undefined })
    assert.deepEqual(activity.nextSteps, ['season-pass'])
    assert.deepEqual(activity.faqs, [{ question: 'Swim?', answer: 'No.' }])
    assert.deepEqual(activity.related, [])
  })
  it('starts at the lowest option price, not the base price', () => {
    const activity = toActivity(api({ basePrice: '1500.00', bookingOptions: [option({}), option({ id: 'o2', participantsPerUnit: 3, minQuantity: 2, peakPrice: '1500.00', offPeakPrice: null })] }))
    assert.equal(startingPriceFor(activity), 600)
    assert.equal(activity.options?.[1].minimumPeople, 6)
  })
  it('uses the base price without options, and no price at all behind a price label', () => {
    assert.equal(startingPriceFor(toActivity(api({ basePrice: '900.00' }))), 900)
    assert.equal(startingPriceFor(toActivity(api({ basePrice: '900.00', priceLabel: 'On application', bookingOptions: [option({})] }))), undefined)
  })
  it('drops list numbers and a stray full stop after the name', () => {
    const activity = toActivity(api({ name: 'Corporate Regatta.', highlights: ['4. Shared seating', '60-minute session'] }))
    assert.equal(activity.name, 'Corporate Regatta')
    assert.deepEqual(activity.experienceHighlights, ['Shared seating', '60-minute session'])
  })
})

describe('parseRichText', () => {
  it('splits paragraphs, headings and lists', () => {
    const blocks = parseRichText('Intro one.\nstill one.\n\nIntro two.\n\n**Options:**\n- Single\n- Double\n\nSafety:\n1. Jacket\n\n2. Briefing\n\nThe end.')
    assert.deepEqual(blocks, [
      { type: 'paragraph', text: 'Intro one.\nstill one.' },
      { type: 'paragraph', text: 'Intro two.' },
      { type: 'heading', text: 'Options' },
      { type: 'bullets', items: ['Single', 'Double'] },
      { type: 'heading', text: 'Safety' },
      { type: 'steps', items: ['Jacket', 'Briefing'] },
      { type: 'paragraph', text: 'The end.' },
    ])
    assert.equal(splitIntro(blocks).intro.length, 2)
  })
  it('keeps plain text and empty input as they are', () => {
    assert.deepEqual(parseRichText('Just text: here'), [{ type: 'paragraph', text: 'Just text: here' }])
    assert.deepEqual(parseRichText('  \n '), [])
  })
})
