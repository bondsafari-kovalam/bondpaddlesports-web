import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { courseDeposit, depositEligible, type Course } from '@/lib/academy'
import { paymentOptions } from '@/lib/academy-service'

const course = (extra: Partial<Course> = {}) => ({ slug: 'c', name: 'C', category: 'start-paddling', level: 'Personal award', summary: '', status: 'enrolment-open', ...extra }) as Course

describe('Academy advance (deposit)', () => {
  it('every priced course has a 20% advance, rounded up to a rupee, as the API charges it', () => {
    assert.equal(courseDeposit(course({ price: 9500 })), 1900)
    assert.equal(courseDeposit(course({ price: 1200 })), 240)
    assert.equal(courseDeposit(course({ price: 9999.5 })), 2000)
    assert.equal(courseDeposit(course({ price: 1201 })), 241)
  })

  it('uses the course’s own deposit when it is higher, never a smaller one', () => {
    assert.equal(courseDeposit(course({ price: 9500, depositAmount: 3000 })), 3000)
    assert.equal(courseDeposit(course({ price: 9500, depositAmount: 500 })), 1900)
  })

  it('has no advance for an unpriced course, or when the advance would be the whole price', () => {
    assert.equal(courseDeposit(course()), undefined)
    assert.equal(courseDeposit(course({ price: 1 })), undefined)
    assert.equal(depositEligible(course({ price: 1 })), false)
  })

  it('offers both options with the amounts to pay now and later', () => {
    const [full, advance] = paymentOptions(course({ price: 9500 }))
    assert.deepEqual([full.id, full.payNow, full.balance, full.available], ['full', 9500, 0, true])
    assert.deepEqual([advance.id, advance.payNow, advance.balance, advance.available], ['deposit', 1900, 7600, true])
  })
})
