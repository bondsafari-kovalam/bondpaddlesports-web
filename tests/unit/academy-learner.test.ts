import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { ApiError } from '@/lib/api/client'
import { minorToRupees } from '@/lib/academy-service'
import { isSameOrigin, matchLearnerRoute, visitorIp } from '@/lib/learner/routes'
import { fieldErrors, isUnauthorized, learnerErrorMessage } from '@/services/learner.service'
import { safeNext } from '@/store/learner.store'

const ID = '3f2b1c9e-8a7d-4e6f-9b1a-2c3d4e5f6a7b'

describe('learner proxy allowlist', () => {
  it('forwards the learner routes with the right auth rule', () => {
    assert.equal(matchLearnerRoute('POST', 'learners/login')?.session, 'start')
    assert.equal(matchLearnerRoute('POST', 'learners/register')?.auth, 'none')
    assert.equal(matchLearnerRoute('POST', 'learners/logout')?.session, 'end')
    assert.equal(matchLearnerRoute('GET', 'learners/dashboard')?.auth, 'required')
    assert.equal(matchLearnerRoute('PATCH', 'learners/profile')?.auth, 'required')
    assert.equal(matchLearnerRoute('POST', 'enrolments')?.auth, 'required')
    assert.equal(matchLearnerRoute('PATCH', `enrolments/${ID}/cancel`)?.auth, 'required')
    assert.equal(matchLearnerRoute('POST', 'payments/create-order')?.auth, 'required')
    assert.equal(matchLearnerRoute('POST', 'payments/verify')?.auth, 'required')
    assert.equal(matchLearnerRoute('GET', `documents/${ID}/file`)?.auth, 'required')
    assert.equal(matchLearnerRoute('DELETE', `documents/${ID}`)?.auth, 'required')
  })

  it('never forwards the payment webhook, admin routes or unknown paths', () => {
    assert.equal(matchLearnerRoute('POST', 'payments/webhook'), undefined)
    assert.equal(matchLearnerRoute('GET', 'admin/academy/payments'), undefined)
    assert.equal(matchLearnerRoute('GET', '../admin/learners'), undefined)
    assert.equal(matchLearnerRoute('GET', 'courses'), undefined)
    assert.equal(matchLearnerRoute('GET', 'learners/profile/extra'), undefined)
  })

  it('checks the method and the id shape', () => {
    assert.equal(matchLearnerRoute('GET', 'learners/login'), undefined)
    assert.equal(matchLearnerRoute('DELETE', 'learners/profile'), undefined)
    assert.equal(matchLearnerRoute('GET', 'enrolments/not-a-uuid'), undefined)
    assert.equal(matchLearnerRoute('DELETE', `documents/${ID}/file`), undefined)
  })
})

describe('same-origin check for state-changing proxy calls', () => {
  it('accepts this site', () => {
    assert.equal(isSameOrigin('http://localhost:3000', 'localhost:3000', 'same-origin'), true)
    assert.equal(isSameOrigin('https://www.example.in', 'www.example.in', null), true)
  })
  it('rejects other sites, missing origins and cross-site fetches', () => {
    assert.equal(isSameOrigin('https://evil.example', 'www.example.in', null), false)
    assert.equal(isSameOrigin(null, 'www.example.in', null), false)
    assert.equal(isSameOrigin('https://www.example.in', 'www.example.in', 'cross-site'), false)
    assert.equal(isSameOrigin('not a url', 'www.example.in', null), false)
  })
})

describe('visitor IP forwarded to the API', () => {
  it('takes the first X-Forwarded-For entry', () => {
    assert.equal(visitorIp('203.0.113.7, 10.0.0.1', null), '203.0.113.7')
    assert.equal(visitorIp(null, '2001:db8::1'), '2001:db8::1')
  })
  it('ignores values that are not IP-shaped', () => {
    assert.equal(visitorIp('<script>', null), undefined)
    assert.equal(visitorIp(null, null), undefined)
  })
})

describe('safeNext (post sign-in redirect)', () => {
  it('keeps same-site paths', () => {
    assert.equal(safeNext('/academy/enrolment/sup-safer'), '/academy/enrolment/sup-safer')
    assert.equal(safeNext('/account/courses?tab=documents'), '/account/courses?tab=documents')
  })
  it('refuses absolute, protocol-relative and odd values', () => {
    assert.equal(safeNext('https://evil.example'), '/account/courses')
    assert.equal(safeNext('//evil.example'), '/account/courses')
    assert.equal(safeNext('/\\evil.example'), '/account/courses')
    assert.equal(safeNext(undefined), '/account/courses')
  })
})

describe('learner API errors', () => {
  it('maps validation details to form fields', () => {
    const error = new ApiError('Invalid', 400, 'VALIDATION_ERROR', undefined, [
      { field: 'body.password', code: 'too_small', message: 'must be at least 10 characters' },
      { field: 'body.emergencyContact.phone', code: 'invalid', message: 'must be in international format' },
    ])
    assert.deepEqual(fieldErrors(error), { password: 'must be at least 10 characters', 'emergencyContact.phone': 'must be in international format' })
    assert.deepEqual(fieldErrors(new Error('x')), {})
  })
  it('gives actionable messages', () => {
    assert.equal(isUnauthorized(new ApiError('x', 401)), true)
    assert.match(learnerErrorMessage(new ApiError('slow down', 429, 'RATE_LIMITED', undefined, undefined, 120)), /2 minute/)
    assert.match(learnerErrorMessage(new ApiError('down', 502, 'BAD_GATEWAY')), /couldn’t reach/)
    assert.equal(learnerErrorMessage(new ApiError('Online payments are not available right now', 503, 'PAYMENTS_NOT_CONFIGURED')), 'Online payments are not available right now')
    assert.equal(learnerErrorMessage(new ApiError('Email already registered', 409, 'EMAIL_ALREADY_REGISTERED')), 'Email already registered')
  })
  it('reads paise strings as rupees', () => {
    assert.equal(minorToRupees('4250000'), 42500)
    assert.equal(minorToRupees(null), 0)
  })
})
