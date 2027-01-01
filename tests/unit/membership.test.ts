import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { builtInMembership, planPriceLabel, toMembershipCatalogue } from '@/lib/membership'
import type { ApiMembershipCatalogue, ApiMembershipPlan } from '@/types/membership'

const plan = (over: Partial<ApiMembershipPlan>): ApiMembershipPlan => ({
  code: 'bond-blue', name: 'Bond Blue', tagline: null, description: null, planType: 'annual', status: 'active', benefits: [], ctaLabel: null, seasonLabel: null, earlyBird: null, currency: 'INR', options: [], ...over,
})
const option = (price: string, code = price) => ({ code, name: code, price, isHighlighted: false, coverage: null })
const api = (over: Partial<ApiMembershipCatalogue>): ApiMembershipCatalogue => ({ plans: [], tiers: [], pearlRules: [], comparison: [], ...over })
const price = (over: Partial<ApiMembershipPlan>) => planPriceLabel(toMembershipCatalogue(api({ plans: [plan(over)] })).plans[0])

describe('membership prices', () => {
  it('show what the admin set', () => {
    assert.equal(price({ planType: 'free', options: [option('0.00')] }), 'Free')
    assert.equal(price({ options: [option('2600.00'), option('1100.00')] }), 'From ₹1,100/year')
    assert.equal(price({ planType: 'season', options: [option('7999.00')] }), '₹7,999/season')
  })
  it('are never invented', () => {
    assert.equal(price({}), 'Price to be confirmed')
    assert.equal(price({ status: 'coming_soon', options: [option('999.00')] }), 'Launching soon')
  })
})

describe('membership sources', () => {
  it('uses the built-in copy, and says so, while nothing is set up', () => {
    const catalogue = toMembershipCatalogue(api({}))
    assert.equal(catalogue.source, 'not-set-up')
    assert.deepEqual(catalogue.builtIn, ['plans', 'comparison', 'pearlRules', 'tiers'])
    assert.deepEqual(catalogue.plans, builtInMembership('unavailable').plans)
  })
  it('never mixes built-in plans with the admin’s', () => {
    const catalogue = toMembershipCatalogue(api({ plans: [plan({ code: 'gold', name: 'Gold' })] }))
    assert.equal(catalogue.source, 'api')
    assert.deepEqual(catalogue.plans.map((item) => item.name), ['Gold'])
    assert.deepEqual(catalogue.comparison, [])
  })
  it('keeps the admin’s own table, rules and tiers', () => {
    const comparison = [{ benefit: 'Discount', values: { 'bond-blue': '20%' } }]
    const catalogue = toMembershipCatalogue(api({ plans: [plan({})], comparison, pearlRules: ['Rule'], tiers: [{ code: 'a', name: 'A', description: null, threshold: '5 paddles' }] }))
    assert.deepEqual(catalogue.builtIn, [])
    assert.deepEqual(catalogue.comparison, comparison)
    assert.deepEqual(catalogue.tiers, [{ name: 'A', description: '', threshold: '5 paddles' }])
  })
  it('shows the early-bird price only when the API sends one', () => {
    const [off, on] = [null, { price: '6399.00', window: 'June–September' }].map((earlyBird) => toMembershipCatalogue(api({ plans: [plan({ earlyBird })] })).plans[0].earlyBird)
    assert.equal(off, undefined)
    assert.deepEqual(on, { price: 6399, window: 'June–September' })
  })
})
