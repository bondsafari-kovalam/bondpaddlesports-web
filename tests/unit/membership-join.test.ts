import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { joinHref, joinPrice, planValidity, toMembershipCatalogue } from '@/lib/membership'
import { fixedName, stageFor, upgradeFrom } from '@/lib/membership-join'
import { matchMembershipRoute } from '@/lib/learner/routes'
import type { ApiMembershipPlan, JoinedMembership, MemberAccount } from '@/types/membership'

const ID = '0d0e7f8a-1b2c-4d3e-8f90-a1b2c3d4e5f6'
const account: MemberAccount = { email: 'a@b.co', emailVerified: true, fullName: 'Asha', phone: null }
const held = (over: Partial<JoinedMembership>): JoinedMembership => ({
  id: ID, reference: 'BMR-1', status: 'active', planCode: 'bond-blue', planName: 'Bond Blue', optionCode: 'individual', optionName: 'Individual', memberName: 'Asha Menon',
  memberNumber: 'BSM-1', dependants: [], currency: 'INR', amountMinor: '249900', validFrom: null, validUntil: null, refundRequired: false, card: null, ...over,
})
const api = (over: Partial<ApiMembershipPlan>) => toMembershipCatalogue({
  plans: [{ code: 'bond-blue', name: 'Bond Blue', tagline: null, description: null, planType: 'annual', status: 'active', benefits: [], ctaLabel: null, seasonLabel: null, earlyBird: null, currency: 'INR', options: [], ...over }],
  tiers: [], pearlRules: [], comparison: [{ benefit: 'Earn Pearls', values: { 'bond-blue': 'Yes' } }, { benefit: 'Discount', values: { 'bond-blue': '15%' } }],
})
const option = (code: string, price: string) => ({ code, name: code, price, isHighlighted: false, coverage: null, maxMembers: 1, signupOpen: true })

describe('joining a membership: the step shown', () => {
  const blue = { code: 'bond-blue', type: 'annual' } as const
  const club = { code: 'club', type: 'free' } as const
  const free = held({ planCode: 'club', amountMinor: '0' })
  it('asks for an account, then a confirmed email, then details', () => {
    assert.equal(stageFor(blue, null, null), 'account')
    assert.equal(stageFor(blue, { ...account, emailVerified: false }, null), 'verify')
    assert.equal(stageFor(blue, account, null), 'details')
  })
  it('continues an unpaid application for the same plan only', () => {
    const pending = held({ status: 'pending_payment' })
    assert.equal(stageFor(blue, account, { pending, membership: null }), 'resume')
    assert.equal(stageFor(club, account, { pending, membership: null }), 'details')
  })
  it('lets only a free membership move to a paid one', () => {
    assert.equal(stageFor(blue, account, { pending: null, membership: free }), 'details')
    assert.equal(upgradeFrom(blue, { pending: null, membership: free }), free)
    assert.equal(stageFor(club, account, { pending: null, membership: free }), 'member')
    assert.equal(stageFor({ code: 'season-pass', type: 'season' }, account, { pending: null, membership: held({}) }), 'member')
  })
  it('lets an ended member join again under the same name', () => {
    const ended = { pending: null, membership: held({ status: 'expired' }) }
    assert.equal(stageFor(blue, account, ended), 'details')
    assert.equal(fixedName(ended), 'Asha Menon')
    assert.equal(fixedName(null), undefined)
  })
})

describe('joining a membership: what the plan allows', () => {
  it('opens only when the API says so and there are terms to accept', () => {
    const open = (over: Partial<ApiMembershipPlan>) => api(over).plans[0].signupOpen
    assert.equal(open({}), false) // an API without online sign-up
    assert.equal(open({ signupOpen: true }), false)
    assert.equal(open({ signupOpen: true, terms: 'Terms', termsVersion: 2 }), true)
  })
  it('shows the price the API charges', () => {
    const offer = { price: '1999.00', window: null }
    const one = api({ earlyBird: offer, options: [option('a', '2499.00')] }).plans[0]
    const two = api({ earlyBird: offer, options: [option('a', '2499.00'), option('b', '5999.00')] }).plans[0]
    assert.equal(joinPrice(one, one.options[0]), 1999)
    assert.equal(joinPrice(two, two.options[1]), 5999)
  })
  it('links to the chosen option and states the season', () => {
    assert.equal(joinHref({ code: 'bond-blue' }, 'family'), '/membership/join/bond-blue?option=family')
    assert.equal(planValidity(api({ planType: 'season', seasonStartDate: '2027-10-01', seasonEndDate: '2028-05-31' }).plans[0]), '1 October 2027 to 31 May 2028')
  })
  it('promises no Pearls while they are not live', () => {
    const { plans, comparison } = api({ description: 'Join us and start earning rewards. Paddle often.', benefits: ['Double Pearls on purchases', '15% off'] })
    assert.deepEqual(plans[0].benefits, ['15% off'])
    assert.equal(plans[0].description, 'Paddle often.')
    assert.deepEqual(comparison.map((row) => row.benefit), ['Discount'])
  })
})

describe('membership proxy', () => {
  it('forwards only the joining calls', () => {
    assert.equal(matchMembershipRoute('POST', 'account/login')?.session, 'start')
    assert.equal(matchMembershipRoute('GET', 'account')?.auth, 'required')
    assert.equal(matchMembershipRoute('POST', `purchase/${ID}/verify`)?.auth, 'required')
    for (const path of ['payments/webhook', 'card/abc', 'verify/abc', 'purchase/1/order', '../admin/membership/members']) assert.equal(matchMembershipRoute('POST', path), undefined)
  })
})
