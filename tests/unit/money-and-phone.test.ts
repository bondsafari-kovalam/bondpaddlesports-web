import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { formatMinor } from '@/lib/money'
import { toE164 } from '@/lib/phone'

describe('formatMinor (API amounts in paise → rupees)', () => {
  it('formats whole rupees without paise', () => {
    assert.equal(formatMinor('450000'), '₹4,500')
    assert.equal(formatMinor('150000', 'INR'), '₹1,500')
  })
  it('keeps paise exactly when present', () => {
    assert.equal(formatMinor('112550'), '₹1,125.50')
    assert.equal(formatMinor('1'), '₹0.01')
  })
  it('handles zero and amounts beyond Number precision', () => {
    assert.equal(formatMinor('0'), '₹0')
    // 10^14 rupees and 99 paise: beyond Number precision, the split must stay exact.
    assert.equal(formatMinor('10000000000000099'), '₹10,00,00,00,00,00,000.99')
    assert.equal(formatMinor('-150050'), '-₹1,500.50')
  })
  it('returns a dash for anything that is not an integer string', () => {
    assert.equal(formatMinor('abc'), '—')
    assert.equal(formatMinor('12.5'), '—')
  })
})

describe('toE164 (phone → the API’s international format)', () => {
  it('accepts Indian mobiles typed many ways', () => {
    for (const input of ['98765 43210', '9876543210', '098765 43210', '91 98765 43210', '+91 98765-43210', '(+91) 98765 43210'.replace('(', '').replace(')', '')]) {
      assert.equal(toE164(input), '+919876543210', input)
    }
  })
  it('accepts other countries with their code', () => {
    assert.equal(toE164('+44 7700 900123'), '+447700900123')
    assert.equal(toE164('0044 7700 900123'), '+447700900123')
  })
  it('rejects numbers the API would refuse', () => {
    for (const input of ['', '12345', '5876543210', '+0123456789', 'phone']) assert.equal(toE164(input), undefined, input)
  })
  it('always matches the API pattern ^\\+[1-9]\\d{7,14}$', () => {
    for (const input of ['98765 43210', '+44 7700 900123', '+1 415 555 0100']) assert.match(toE164(input) ?? '', /^\+[1-9]\d{7,14}$/)
  })
})
