import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptyActivityFilters, facetValues, matchesActivityFilters } from '@/components/activities/activity-filters'
import { toActivity } from '@/lib/mappers/activity.mapper'
import type { ApiActivity } from '@/types/activity'

const row = (slug: string, activityType: string, extra: Partial<ApiActivity> = {}) =>
  toActivity({ slug, name: slug, activityType, waterTypes: ['backwater'], difficultyLevel: 'all_levels', durationMinutes: 60, category: { name: 'Paddle Sports', slug: 'paddle-sports' }, profile: {}, images: [], ...extra } as ApiActivity)
const all = [row('kayaking', 'kayaking'), row('board', 'stand_up_paddling', { durationMinutes: 45 }), row('csr', 'csr_community_programmes', { durationMinutes: null }), row('moon', 'kayaking', { durationMinutes: 150 })]

test('activity type choices are the admin panel’s types, in words', () => {
  assert.deepEqual(facetValues(all, ['Paddle Sports']).type.map((o) => o.label), ['CSR community programmes', 'Kayaking', 'Stand up paddling'])
  assert.deepEqual(all.filter((a) => matchesActivityFilters(a, { ...emptyActivityFilters, type: 'Kayaking' })).map((a) => a.slug), ['kayaking', 'moon'])
})

test('values no activity has are not offered, and a single category is not a filter', () => {
  const values = facetValues(all, ['Paddle Sports'])
  assert.deepEqual(values.water.map((o) => o.value), ['Backwater'])
  assert.deepEqual(values.duration.map((o) => o.value), ['short', 'medium', 'long'])
  assert.deepEqual(values.category, [])
  const two = [...all, row('camp', 'camp', { category: { name: 'Camps', slug: 'camps' } as ApiActivity['category'] })]
  assert.deepEqual(facetValues(two, ['Paddle Sports', 'Camps']).category.map((o) => o.value), ['Paddle Sports', 'Camps'])
})
