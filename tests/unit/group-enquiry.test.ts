import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Activity } from '../../lib/activities'
import { BUDGET_OPTIONS, ENQUIRY_TYPES, TIME_OPTIONS, activityOptionsFor, fallbackGroupCatalogue, toGroupBody, toGroupCatalogue, toGroupFormOptions, validateGroupEnquiry } from '../../lib/groups'
import type { Location } from '../../lib/locations'
import { SPAM_TRAP_FIELD } from '../../lib/spam-trap'

const TODAY = '2027-01-01'
const form = { name: ' Anita ', email: 'anita@example.com', phone: '98765 43210', type: 'Corporate Team', participants: '25', consent: 'on', [SPAM_TRAP_FIELD]: '' }
const body = (extra: object = {}) => JSON.parse(JSON.stringify(toGroupBody({ ...form, ...extra })))

test('a minimal group form becomes the API body, leaving blanks out', () => {
  assert.deepEqual(body({ organisation: ' ', location: '', activity: '', date: '', altDate: '', time: '', budget: '', requirements: '' }), {
    name: 'Anita', email: 'anita@example.com', phone: '+919876543210', groupType: 'corporate_team', participants: 25, consent: true, newsletterOptIn: false,
  })
})

test('every optional field reaches the API', () => {
  const full = body({ organisation: 'Acme', location: 'Poovar', activity: 'Kayaking', date: '2027-02-10', altDate: '2027-02-12', time: 'Morning', budget: '₹1,000–₹2,500 per person', requirements: 'Two wheelchair users', marketing: 'on' })
  assert.equal(full.organisation, 'Acme')
  assert.equal(full.preferredLocation, 'Poovar')
  assert.equal(full.preferredActivity, 'Kayaking')
  assert.equal(full.preferredDate, '2027-02-10')
  assert.equal(full.alternativeDate, '2027-02-12')
  assert.equal(full.preferredTime, 'morning')
  assert.equal(full.budgetBand, '1000_to_2500')
  assert.equal(full.message, 'Two wheelchair users')
  assert.equal(full.newsletterOptIn, true)
})

test('every choice offered has its own API value', () => {
  assert.equal(new Set(ENQUIRY_TYPES.map((type) => body({ type }).groupType)).size, ENQUIRY_TYPES.length)
  assert.equal(new Set(TIME_OPTIONS.map((time) => body({ time }).preferredTime)).size, TIME_OPTIONS.length)
  assert.equal(new Set(BUDGET_OPTIONS.map((budget) => body({ budget }).budgetBand)).size, BUDGET_OPTIONS.length)
})

test('required fields, numbers and dates are checked before sending', () => {
  assert.deepEqual(validateGroupEnquiry(form, TODAY), {})
  assert.deepEqual(Object.keys(validateGroupEnquiry({}, TODAY)).sort(), ['consent', 'email', 'name', 'participants', 'phone', 'type'])
  for (const participants of ['0', '-2', '2.5', '1e3', 'ten', '10001']) assert.ok(validateGroupEnquiry({ ...form, participants }, TODAY).participants, participants)
  for (const email of ['anita', 'anita@example', 'anita@example.c']) assert.ok(validateGroupEnquiry({ ...form, email }, TODAY).email, email)
  assert.ok(validateGroupEnquiry({ ...form, phone: '12345' }, TODAY).phone)
  assert.ok(validateGroupEnquiry({ ...form, date: '2026-12-31' }, TODAY).date)
  assert.deepEqual(validateGroupEnquiry({ ...form, date: TODAY, altDate: '2027-01-02' }, TODAY), {})
})

test('only the hidden trap input marks an enquiry as spam', () => {
  assert.equal(body({ website: 'filled by the browser' }).website, undefined)
  assert.equal(body({ [SPAM_TRAP_FIELD]: 'bot' }).website, 'bot')
})

test('the page lists group programmes first and each location with what it offers', () => {
  const activity = (slug: string, type: string, at: string[]) => ({ slug, name: slug, type, offerings: at.map((locationSlug) => ({ locationSlug, source: 'confirmed' })) }) as unknown as Activity
  const location = (slug: string, hasDetailPage = true) => ({ slug, name: slug, status: 'operating', hasDetailPage }) as unknown as Location
  const catalogue = toGroupCatalogue([activity('kayaking', 'Kayaking', ['a']), activity('regatta', 'Corporate regatta', ['a', 'b'])], [location('a'), location('b'), location('c'), location('hidden', false)])
  assert.deepEqual(catalogue.activities.map((a) => a.slug), ['regatta', 'kayaking'])
  assert.deepEqual(catalogue.locations.map((l) => [l.slug, l.activityNames]), [['a', ['regatta', 'kayaking']], ['b', ['regatta']], ['c', []]])
  const options = toGroupFormOptions(catalogue)
  assert.deepEqual(activityOptionsFor(options, 'b'), ['regatta'])
  // No line-up known, or no location chosen: everything can be asked about.
  assert.deepEqual(activityOptionsFor(options, 'c'), ['regatta', 'kayaking'])
  assert.deepEqual(activityOptionsFor(options), ['regatta', 'kayaking'])
})

test('without the API the built-in lists are used', () => {
  const { activities, locations } = fallbackGroupCatalogue()
  assert.equal(activities.length, 3)
  assert.ok(locations.length > 0)
})
