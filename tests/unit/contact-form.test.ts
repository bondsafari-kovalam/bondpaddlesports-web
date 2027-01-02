import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CONTACT_ENQUIRY_TYPES, toContactBody } from '../../lib/contact'
import { SPAM_TRAP_FIELD } from '../../lib/spam-trap'

const form = { name: ' Anita ', email: 'anita@example.com', phone: '98765 43210', type: 'Existing Booking', bookingReference: 'BPS-AAAAA-BBBBB', message: 'Hi', consent: 'on', [SPAM_TRAP_FIELD]: '' }

test('the contact form becomes the API body, leaving blanks out', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(toContactBody(form))), { name: 'Anita', email: 'anita@example.com', phone: '+919876543210', enquiryType: 'existing_booking', subject: 'Existing Booking: BPS-AAAAA-BBBBB', message: 'Hi', consent: true, newsletterOptIn: false, bookingReference: 'BPS-AAAAA-BBBBB' })
})

test('every enquiry type offered has its own API value', () => {
  const values = CONTACT_ENQUIRY_TYPES.map((type) => toContactBody({ ...form, type }).enquiryType)
  assert.equal(new Set(values).size, CONTACT_ENQUIRY_TYPES.length)
})

test('only the hidden trap input marks a message as spam', () => {
  assert.equal(toContactBody({ ...form, website: 'filled by the browser' }).website, undefined)
  assert.equal(toContactBody({ ...form, [SPAM_TRAP_FIELD]: 'bot' }).website, 'bot')
})
