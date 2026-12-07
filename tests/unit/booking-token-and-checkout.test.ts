import { strict as assert } from 'node:assert'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { clearSubmission, idempotencyKeyFor, isGroupReference, newIdempotencyKey, readBookingToken, readGroupMembers, saveBookingAccess } from '@/lib/booking-token'
import { openCheckout } from '@/lib/razorpay'
import type { PaymentOrder } from '@/types/booking'
import { installWindow, removeWindow } from './helpers'

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('Idempotency-Key', () => {
  beforeEach(() => installWindow())
  afterEach(() => removeWindow())

  it('is a UUID v4, also where crypto.randomUUID is unavailable (plain-HTTP previews)', () => {
    assert.match(newIdempotencyKey(), UUID_V4)
    const original = crypto.randomUUID
    try {
      Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true })
      const keys = new Set(Array.from({ length: 200 }, () => newIdempotencyKey()))
      assert.equal(keys.size, 200)
      for (const key of keys) assert.match(key, UUID_V4)
    } finally {
      Object.defineProperty(crypto, 'randomUUID', { value: original, configurable: true })
    }
  })

  it('is reused for the same body (survives reload via sessionStorage) and renewed for a changed body', () => {
    const first = idempotencyKeyFor('{"sessionId":"a","seats":2}')
    assert.equal(idempotencyKeyFor('{"sessionId":"a","seats":2}'), first)
    const changed = idempotencyKeyFor('{"sessionId":"a","seats":3}')
    assert.notEqual(changed, first)
    clearSubmission()
    assert.notEqual(idempotencyKeyFor('{"sessionId":"a","seats":3}'), changed)
  })

  it('stores only a hash of the body, not the guest’s contact details', () => {
    const win = installWindow()
    idempotencyKeyFor('{"contact":{"email":"asha@example.com","phone":"+919876543210"}}')
    const stored = win.sessionStorage.getItem('bond:booking-submission') ?? ''
    assert.ok(stored.length > 0)
    assert.ok(!stored.includes('asha@example.com') && !stored.includes('+9198'))
  })
})

describe('booking access tokens', () => {
  beforeEach(() => installWindow())
  afterEach(() => removeWindow())

  it('saves a single booking’s token under its reference', () => {
    saveBookingAccess('BPS-AAAAA-BBBBB', 'token-1')
    assert.equal(readBookingToken('BPS-AAAAA-BBBBB'), 'token-1')
    assert.equal(readBookingToken('BPS-OTHER-REF00'), null)
  })
  it('saves a group’s token for the group and every member, with the member list', () => {
    saveBookingAccess('BPG-GROUP-00001', 'token-g', ['BPS-AAAAA-11111', 'BPS-AAAAA-22222'])
    assert.equal(readBookingToken('BPG-GROUP-00001'), 'token-g')
    assert.equal(readBookingToken('BPS-AAAAA-22222'), 'token-g')
    assert.deepEqual(readGroupMembers('BPG-GROUP-00001'), ['BPS-AAAAA-11111', 'BPS-AAAAA-22222'])
    assert.equal(isGroupReference('BPG-GROUP-00001'), true)
    assert.equal(isGroupReference('BPS-AAAAA-11111'), false)
  })
  it('ignores a corrupt member list', () => {
    const win = installWindow()
    win.localStorage.setItem('bond:booking-group:BPG-X', '{"not":"a list"}')
    assert.equal(readGroupMembers('BPG-X'), null)
  })
})

describe('Razorpay Checkout wrapper', () => {
  type Options = Record<string, unknown> & { handler: (r: unknown) => void; modal: { ondismiss: () => void } }
  let opened: Options | null = null
  let failedHandler: ((r: unknown) => void) | null = null

  // A stand-in for Razorpay's Checkout class: it records what it was given and lets the test play the guest.
  class FakeCheckout {
    constructor(options: Options) {
      opened = options
    }
    on(event: string, handler: (r: unknown) => void) {
      if (event === 'payment.failed') failedHandler = handler
    }
    open() {}
  }

  const order: PaymentOrder = {
    reused: false,
    checkout: {
      provider: 'razorpay',
      keyId: 'rzp_test_key',
      orderId: 'order_TEST000001',
      amount: 112500,
      amountMinor: '112500',
      currency: 'INR',
      name: 'Bond Paddle Sports',
      description: 'Deposit',
      prefill: { name: 'Asha', email: 'asha@example.com', contact: '+919876543210' },
      notes: { bookingReference: 'BPS-AAAAA-BBBBB' },
    },
  }

  beforeEach(() => {
    opened = null
    failedHandler = null
    installWindow({ Razorpay: FakeCheckout })
  })
  afterEach(() => removeWindow())

  it('passes exactly the server’s order (key, order id, amount, currency) to Checkout', async () => {
    const result = openCheckout(order)
    await new Promise((resolve) => setImmediate(resolve))
    assert.ok(opened)
    assert.equal(opened.key, 'rzp_test_key')
    assert.equal(opened.order_id, 'order_TEST000001')
    assert.equal(opened.amount, 112500)
    assert.equal(opened.currency, 'INR')
    opened.handler({ razorpay_order_id: 'order_TEST000001', razorpay_payment_id: 'pay_TEST000001', razorpay_signature: 'a'.repeat(64) })
    assert.deepEqual(await result, { status: 'paid', response: { razorpay_order_id: 'order_TEST000001', razorpay_payment_id: 'pay_TEST000001', razorpay_signature: 'a'.repeat(64) } })
  })
  it('reports a closed checkout as dismissed', async () => {
    const result = openCheckout(order)
    await new Promise((resolve) => setImmediate(resolve))
    opened!.modal.ondismiss()
    assert.deepEqual(await result, { status: 'dismissed' })
  })
  it('reports a failed attempt (once closed) with Razorpay’s reason', async () => {
    const result = openCheckout(order)
    await new Promise((resolve) => setImmediate(resolve))
    failedHandler!({ error: { description: 'Card declined' } })
    opened!.modal.ondismiss()
    assert.deepEqual(await result, { status: 'failed', message: 'Card declined' })
  })
})
