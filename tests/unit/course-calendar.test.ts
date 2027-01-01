import assert from 'node:assert/strict'
import { test } from 'node:test'
import { monthCells, runsIn, runsOn, sessionDates, shiftMonth } from '../../lib/course-calendar'

const february = { year: 2027, month: 1 }

test('a month starts under its weekday and fills whole weeks', () => {
  const cells = monthCells({ year: 2027, month: 0 }) // 1 January 2027 is a Friday
  assert.equal(cells.indexOf('2027-01-01'), 4)
  assert.equal(cells.length % 7, 0)
  assert.equal(cells.filter(Boolean).length, 31)
})

test('months roll over the year', () => {
  assert.deepEqual(shiftMonth({ year: 2026, month: 11 }, 1), { year: 2027, month: 0 })
  assert.deepEqual(shiftMonth({ year: 2027, month: 0 }, -1), { year: 2026, month: 11 })
})

test('a course of several days shows on each day and in both months it touches', () => {
  const session = { startDate: '2027-02-27', endDate: '2027-03-01' }
  assert.ok(runsOn(session, '2027-02-28') && !runsOn(session, '2027-03-02'))
  assert.ok(runsIn(session, february) && runsIn(session, { year: 2027, month: 2 }) && !runsIn(session, { year: 2027, month: 3 }))
})

test('dates read naturally', () => {
  assert.equal(sessionDates({ startDate: '2027-02-06', endDate: '2027-02-07' }), '6 – 7 Feb')
  assert.equal(sessionDates({ startDate: '2027-02-27', endDate: '2027-03-01' }), '27 Feb – 1 Mar')
  assert.match(sessionDates({ startDate: '2027-02-06' }), /^Sat.* 6 Feb$/)
})
