import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { InvestorApiError, OPAQUE_TOKEN, isSpreadsheet, normaliseMobile, periodLabel, signInMessage } from '@/lib/investor/portal'

describe('investor portal: mobile numbers', () => {
  it('accepts Indian mobiles with or without +91 and spacing, as the API does', () => {
    assert.equal(normaliseMobile('98470 11223'), '+919847011223')
    assert.equal(normaliseMobile('09847011223'), '+919847011223')
    assert.equal(normaliseMobile('+91 98470-11223'), '+919847011223')
    assert.equal(normaliseMobile('+44 7700 900123'), '+447700900123')
  })

  it('refuses numbers that cannot be mobiles', () => {
    for (const value of ['', '12345', '+91 18470 11223', '+910000000000', 'abcdefghij', '+0 123456789']) {
      assert.equal(normaliseMobile(value), null, value)
    }
  })
})

describe('investor portal: messages', () => {
  it('never says which half of the shared login was wrong', () => {
    assert.equal(signInMessage(new InvestorApiError(401, 'INVALID_CREDENTIALS', 'x')), 'The user ID or password is not correct. Check them and try again.')
  })

  it('explains code problems and waits', () => {
    assert.equal(signInMessage(new InvestorApiError(400, 'OTP_INVALID', 'x', { attemptsRemaining: 1 })), 'That code is incorrect. 1 attempt left.')
    assert.equal(signInMessage(new InvestorApiError(400, 'OTP_INVALID', 'x', { attemptsRemaining: 3 })), 'That code is incorrect. 3 attempts left.')
    assert.match(signInMessage(new InvestorApiError(400, 'OTP_EXPIRED', 'x')), /expired/)
    assert.equal(signInMessage(new InvestorApiError(429, 'RATE_LIMITED', 'x', undefined, 45)), 'Too many attempts. Please wait 45 seconds and try again.')
    assert.equal(signInMessage(new InvestorApiError(429, 'RATE_LIMITED', 'x', { retryAfterSeconds: 600 })), 'Too many attempts. Please wait 10 minutes and try again.')
    assert.match(signInMessage(new InvestorApiError(503, 'SMS_NOT_CONFIGURED', 'x')), /text messages/)
    assert.match(signInMessage(new InvestorApiError(401, 'UNAUTHORIZED', 'x')), /sign in again/)
    assert.match(signInMessage(new Error('network')), /not available/)
  })
})

describe('investor portal: documents', () => {
  it('labels reporting periods', () => {
    assert.equal(periodLabel({ period: 'monthly', periodStart: '2026-11-01', periodEnd: '2026-11-30' }), 'November 2026')
    assert.equal(periodLabel({ period: 'weekly', periodStart: '2026-11-23', periodEnd: '2026-11-29' }), '23 – 29 Nov 2026')
    assert.equal(periodLabel({ period: 'daily', periodStart: '2026-12-02', periodEnd: '2026-12-02' }), '2 Dec 2026')
  })

  it('knows spreadsheets and token shapes', () => {
    assert.equal(isSpreadsheet('xlsx'), true)
    assert.equal(isSpreadsheet('pdf'), false)
    assert.equal(OPAQUE_TOKEN.test('A'.repeat(43)), true)
    assert.equal(OPAQUE_TOKEN.test('A'.repeat(42)), false)
    assert.equal(OPAQUE_TOKEN.test(`${'A'.repeat(42)}=`), false)
  })
})
