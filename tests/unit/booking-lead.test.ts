import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toBookingLead } from '../../lib/booking-lead'
import type { BookingDraft } from '../../lib/group-booking'

const draft: BookingDraft = { locationSlug: 'kovalam', date: '2027-01-15', people: 2, picks: [], lead: { name: ' Anita ', phone: '98765 43210', email: '' }, paymentOption: 'deposit' }

test('a booking lead carries the details and the wanted trip, with the number as E.164', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(toBookingLead(draft, 'Kovalam', []))), { name: 'Anita', phone: '+919876543210', locationSlug: 'kovalam', locationName: 'Kovalam', date: '2027-01-15', people: 2, consent: true })
})

test('nothing is sent without a name and a valid number', () => {
  assert.equal(toBookingLead({ ...draft, lead: { ...draft.lead, phone: '123' } }, 'Kovalam', []), null)
  assert.equal(toBookingLead({ ...draft, lead: { ...draft.lead, name: ' ' } }, 'Kovalam', []), null)
})
