import assert from 'node:assert/strict'
import { test } from 'node:test'
import { courses, pathwaySteps } from '../../lib/academy'

const step = (list: typeof courses, id: string) => pathwaySteps(list).find((item) => item.id === id)!
const only = (...slugs: string[]) => courses.filter((course) => slugs.includes(course.slug))

test('a stage links to its published courses', () => {
  const learn = step(only('paddle-start', 'paddle-safer'), 'learn')
  assert.equal(learn.note, '2 courses · from ₹1,200')
  assert.equal(learn.href, '/academy/courses?level=Personal%20award')
  assert.match(step(only('coach'), 'coach').href, /\/coach$/)
})

test('a stage without courses links to its level, never to an empty course list', () => {
  for (const item of pathwaySteps([])) assert.match(item.href, /^\/academy\/qualification-pathway#(personal-awards|instructor|leader|coach|tutor)$/)
  assert.equal(step([], 'qualify').note, 'Courses coming soon')
})
