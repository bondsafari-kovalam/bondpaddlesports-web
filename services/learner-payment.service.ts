import { ApiError } from '@/lib/api/client'
import { openCheckout } from '@/lib/razorpay'
import { learnerErrorMessage, learnerService } from '@/services/learner.service'
import type { LearnerEnrolment } from '@/types/learner'

export type PayOutcome =
  /** The API verified the payment with Razorpay and applied it; `enrolment` is the API's updated record. */
  | { status: 'paid'; enrolment: LearnerEnrolment }
  | { status: 'dismissed' }
  /** Online payment is switched off on the API (no Razorpay keys). */
  | { status: 'unavailable'; message: string }
  | { status: 'failed'; message: string }

export const PAYMENTS_UNAVAILABLE_MESSAGE = 'Online payment isn’t available yet, so this course can’t be booked online right now. Please contact the Academy to book your place.'

/**
 * Pays the enrolment's next instalment (full, deposit or balance, as the API decides):
 *   1. POST /academy/payments/create-order: the API computes the amount and creates the Razorpay order;
 *   2. Razorpay Checkout in the browser;
 *   3. POST /academy/payments/verify: the API checks the signature and Razorpay's payment record.
 * The enrolment counts as paid only after step 3 succeeds; Checkout's own success callback is never trusted alone.
 * If verification can't finish (network, timeout), Razorpay's webhook to the API still settles a captured payment.
 */
export async function payForEnrolment(enrolmentId: string): Promise<PayOutcome> {
  let order
  try {
    order = await learnerService.createOrder(enrolmentId)
  } catch (error) {
    if (error instanceof ApiError && error.code === 'PAYMENTS_NOT_CONFIGURED') return { status: 'unavailable', message: PAYMENTS_UNAVAILABLE_MESSAGE }
    if (error instanceof ApiError && error.code === 'HOLD_EXPIRED') return { status: 'failed', message: 'The 30-minute hold on your place has run out. Please choose the date again.' }
    return { status: 'failed', message: learnerErrorMessage(error, 'We couldn’t start the payment. Please try again.') }
  }

  let result
  try {
    result = await openCheckout(order)
  } catch {
    return { status: 'failed', message: 'The payment window couldn’t be opened. Check your connection and try again.' }
  }
  if (result.status === 'dismissed') return { status: 'dismissed' }
  if (result.status === 'failed') return { status: 'failed', message: result.message ? `Payment failed: ${result.message}` : 'The payment didn’t go through. You can try again.' }

  try {
    const verified = await learnerService.verifyPayment(result.response)
    return { status: 'paid', enrolment: verified.enrolment }
  } catch (error) {
    return {
      status: 'failed',
      message: `We couldn’t confirm your payment yet (${learnerErrorMessage(error, 'verification did not finish')}). If money was taken, it will be confirmed automatically; check My courses in a few minutes before paying again.`,
    }
  }
}
