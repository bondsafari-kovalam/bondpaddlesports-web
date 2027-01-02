import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COURSE_CATEGORIES, courses } from '../../lib/academy'
import { courseFacets, emptyCourseFilters, matchesCourse } from '../../lib/course-filters'

const facets = (list = courses, filters = emptyCourseFilters) => courseFacets({ courses: list, categories: COURSE_CATEGORIES, sessions: [] }, filters)

test('a filter every course answers the same way is not offered', () => {
  const starters = courses.filter((course) => ['paddle-start', 'paddle-safer', 'sup-safer'].includes(course.slug))
  assert.deepEqual(facets(starters).map((facet) => facet.key), ['discipline'])
})

test('every offered option finds at least one course, and its count is right', () => {
  const all = facets()
  assert.deepEqual(all.map((facet) => facet.key), ['category', 'discipline', 'level', 'price', 'status'])
  for (const { key, options } of all) {
    for (const { value, count } of options) {
      assert.ok(count > 0)
      assert.equal(courses.filter((course) => matchesCourse(course, { ...emptyCourseFilters, [key]: value }, [])).length, count)
    }
  }
})

test('counts follow the other chosen filters', () => {
  const filters = { ...emptyCourseFilters, category: 'start-paddling' }
  const level = facets(courses, filters).find((facet) => facet.key === 'level')!
  assert.equal(level.options.find((option) => option.value === 'Coach')!.count, 0)
})
