import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptyFilters, facetOptions, matchesFilters } from '@/components/locations/location-filters'
import type { Location } from '@/lib/locations'

const location = (slug: string, extra: Partial<Location>): Location => ({ slug, name: slug, status: 'operating', region: 'Central Kerala', context: '', waterTypes: ['Backwater'], activities: [], hasDetailPage: true, visitorInfo: {}, ...extra })
const kayaking = { slug: 'kayaking', name: 'Kayaking' }
const all = [
  location('kottapuram', { offered: [kayaking, { slug: 'full-moon-paddle', name: 'Full Moon Paddle' }] }),
  location('paravur', { offered: [] }),
  location('kovalam', { region: 'Malabar Coast' as Location['region'], waterTypes: ['Sea'], offered: [kayaking] }),
]

test('filter choices are the values set in the Admin Panel, with matching counts', () => {
  assert.deepEqual(facetOptions(all, emptyFilters, 'activity').map((o) => [o.label, o.count]), [['Full Moon Paddle', 1], ['Kayaking', 2]])
  assert.deepEqual(facetOptions(all, emptyFilters, 'region').map((o) => [o.label, o.count]), [['Central Kerala', 2], ['Malabar Coast', 1]])
  assert.deepEqual(facetOptions(all, { ...emptyFilters, water: 'Sea' }, 'activity').map((o) => [o.value, o.count]), [['full-moon-paddle', 0], ['kayaking', 1]])
})

test('an activity filter keeps only the locations offering it', () => {
  assert.deepEqual(all.filter((l) => matchesFilters(l, { ...emptyFilters, activity: 'kayaking' })).map((l) => l.slug), ['kottapuram', 'kovalam'])
})
