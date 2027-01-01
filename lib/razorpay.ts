import type { PaymentOrder, VerifyPaymentBody } from '@/types/booking'

/**
 * Razorpay Checkout in the browser. The order (amount, currency, order id) always comes from POST /payments/order,
 * so nothing the guest's browser says can change what is charged; the result is then checked by POST /payments/verify.
 */

const SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js'

type RazorpayOptions = {
  key: string
  order_id: string
  amount: number
  currency: string
  name: string
  description: string
  prefill: { name: string; email: string; contact: string }
  notes: Record<string, string>
  theme?: { color?: string }
  handler: (response: VerifyPaymentBody) => void
  modal: { ondismiss: () => void; confirm_close?: boolean }
}

type RazorpayInstance = { open: () => void; on: (event: 'payment.failed', handler: (response: { error?: { description?: string } }) => void) => void }

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance
  }
}

let loading: Promise<void> | null = null

function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve()
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      loading = null
      script.remove()
      reject(new Error('Razorpay Checkout could not be loaded'))
    }
    document.head.appendChild(script)
  })
  return loading
}

export type CheckoutResult = { status: 'paid'; response: VerifyPaymentBody } | { status: 'dismissed' } | { status: 'failed'; message?: string }

/**
 * Opens Razorpay Checkout for an order and resolves when the guest pays or closes it. A failed attempt keeps the
 * checkout open so the guest can retry another method; only closing it settles as `failed` (if an attempt failed)
 * or `dismissed`.
 */
/** What Checkout needs from an order: a booking order (POST /payments/order) or an Academy one (POST /academy/payments/create-order). */
export type CheckoutOrder = { checkout: Omit<PaymentOrder['checkout'], 'notes' | 'provider' | 'amountMinor'> & { notes: Record<string, string | undefined> } }

export async function openCheckout(order: CheckoutOrder): Promise<CheckoutResult> {
  await loadCheckout()
  const Razorpay = window.Razorpay
  if (!Razorpay) throw new Error('Razorpay Checkout is unavailable')
  const { checkout } = order
  return new Promise<CheckoutResult>((resolve) => {
    let lastFailure: string | undefined
    let failed = false
    const instance = new Razorpay({
      key: checkout.keyId,
      order_id: checkout.orderId,
      amount: checkout.amount,
      currency: checkout.currency,
      name: checkout.name,
      description: checkout.description,
      prefill: checkout.prefill,
      notes: Object.fromEntries(Object.entries(checkout.notes).filter((entry): entry is [string, string] => typeof entry[1] === 'string')),
      theme: { color: '#10241f' },
      handler: (response) => resolve({ status: 'paid', response }),
      modal: { ondismiss: () => resolve(failed ? { status: 'failed', message: lastFailure } : { status: 'dismissed' }), confirm_close: true },
    })
    instance.on('payment.failed', (response) => {
      failed = true
      lastFailure = response.error?.description
    })
    instance.open()
  })
}
