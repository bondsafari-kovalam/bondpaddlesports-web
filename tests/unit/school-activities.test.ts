import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { activities, schoolActivities } from '@/lib/activities'

describe('schools section on the Activities page', () => {
  it('lists the school and group activities of the admin panel, in its order', () => {
    const [base] = activities
    const list = ['Kayaking', 'School group', 'Corporate regatta', 'Group paddling', undefined].map((type, i) => ({ ...base, slug: `a${i}`, type }))
    assert.deepEqual(schoolActivities(list).map(({ slug }) => slug), ['a1', 'a3'])
  })
})
