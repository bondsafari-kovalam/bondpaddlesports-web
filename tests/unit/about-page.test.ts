import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { pickAboutActivities } from '@/lib/about'
import type { Activity } from '@/lib/activities'

const activity = (slug: string, type: string, featured = false) => ({ slug, name: slug, type, featured }) as Activity

describe('About page activities', () => {
  it('shows one of each type, featured first, before group programmes', () => {
    const picked = pickAboutActivities([
      activity('school', 'School group', true), activity('moon', 'Kayaking'), activity('golden', 'Kayaking', true),
      activity('sup', 'Stand-up paddling', true), activity('canoe', 'Canoeing', true),
    ])
    assert.deepEqual(picked.map((item) => item.slug), ['golden', 'sup', 'canoe'])
  })

  it('fills up with the same type, then programmes, without repeats', () => {
    const picked = pickAboutActivities([activity('school', 'School group', true), activity('a', 'Kayaking'), activity('b', 'Kayaking')])
    assert.deepEqual(picked.map((item) => item.slug), ['a', 'b', 'school'])
  })
})
