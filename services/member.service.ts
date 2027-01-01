import axios, { type AxiosError } from 'axios'
import { ApiError, isNoAnswer, toApiError } from '@/lib/api/client'
import { openCheckout, type CheckoutOrder } from '@/lib/razorpay'
import { learnerErrorMessage } from '@/services/learner.service'
import type { ApiErrorBody, ApiSuccess } from '@/types/api'
import type { VerifyPaymentBody } from '@/types/booking'
import type { CurrentMembership, JoinedMembership, MemberAccount, PurchaseBody } from '@/types/membership'

/**
 * Joining a membership, from the browser. Calls go to this website's own /api/membership proxy, which adds the session
 * from an HttpOnly cookie and forwards to the API's /membership routes. No token is ever held in page scripts.
 */
const memberApi = axios.create({ baseURL: '/api/membership', timeout: 25_000, headers: { Accept: 'application/json' }, withCredentials: true })
memberApi.interceptors.response.use(undefined, (error: AxiosError<ApiErrorBody>) => Promise.reject(toApiError(error)))

const json = { headers: { 'Content-Type': 'application/json' } }
const data = async <T>(request: Promise<{ data: ApiSuccess<T> }>): Promise<T> => (await request).data.data
const post = <T>(path: string, body: unknown = {}) => data<T>(memberApi.post(path, body, json))

type Session = { account: MemberAccount }

export const memberService = {
  register: (body: { email: string; password: string; fullName: string; phone: string; marketingOptIn?: boolean }) => post<Session>('/account/register', body),
  login: (email: string, password: string) => post<Session>('/account/login', { email, password, remember: false }),
  logout: () => memberApi.post('/account/logout', {}, json).then(() => undefined),
  account: () => data<MemberAccount>(memberApi.get('/account')),
  resendVerification: () => post<{ sent: boolean }>('/account/resend-verification'),
  verifyEmail: (token: string) => post<{ emailVerifiedAt: string }>('/account/verify-email', { token }),
  forgotPassword: (email: string) => post<{ message: string }>('/account/forgot-password', { email }),
  resetPassword: (token: string, newPassword: string) => post<{ message: string }>('/account/reset-password', { token, newPassword }),

  current: () => data<CurrentMembership | null>(memberApi.get('/purchase/current')),
  /** Free plans start at once; paid plans answer `pending_payment`. Repeating the same application returns the open one. */
  purchase: (body: PurchaseBody) => post<JoinedMembership>('/purchase', body),
  /** The API sets the amount; a retry gets the same Razorpay order. */
  order: (id: string) => post<CheckoutOrder>(`/purchase/${encodeURIComponent(id)}/order`),
  verify: (id: string, body: VerifyPaymentBody) => post<{ membership: JoinedMembership }>(`/purchase/${encodeURIComponent(id)}/verify`, body),
}

export const memberErrorMessage = (error: unknown, fallback?: string) => learnerErrorMessage(error, fallback, 'the membership service')
export const hasCode = (error: unknown, code: string) => error instanceof ApiError && error.code === code

export type MemberPayment =
  /** The API checked the payment with Razorpay and started the membership. */
  | { status: 'paid'; membership: JoinedMembership }
  | { status: 'dismissed' }
  | { status: 'failed'; message: string }
  /** The application was closed or already paid: show what the API has now. */
  | { status: 'changed'; message: string }
  /** Razorpay took the payment but the API hasn't confirmed it yet; its webhook still can. */
  | { status: 'unconfirmed' }

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
/** Worth asking again: no answer, a server error, or a payment Razorpay hasn't captured yet. */
const undecided = (error: unknown) =>
  isNoAnswer(error) || (error instanceof ApiError && ((error.status ?? 0) >= 500 || error.status === 429 || (error.details as { reason?: string } | undefined)?.reason === 'payment_not_captured'))

/**
 * Pays an application: the API creates the order, Razorpay Checkout takes the payment, the API verifies it. Checkout's
 * own success message never counts on its own.
 */
export async function payForMembership(id: string, onVerifying: () => void): Promise<MemberPayment> {
  let order: CheckoutOrder
  try {
    order = await memberService.order(id)
  } catch (error) {
    if (hasCode(error, 'MEMBERSHIP_NOT_PAYABLE')) return { status: 'changed', message: 'This application can no longer be paid. Please check your details and start again.' }
    if (hasCode(error, 'PAYMENTS_NOT_CONFIGURED')) return { status: 'failed', message: 'Online payment isn’t available right now. Please try again later or contact us.' }
    return { status: 'failed', message: memberErrorMessage(error, 'We couldn’t start the payment. Please try again.') }
  }
  let result
  try {
    result = await openCheckout(order)
  } catch {
    return { status: 'failed', message: 'The payment window couldn’t be opened. Check your connection and try again.' }
  }
  if (result.status === 'dismissed') return { status: 'dismissed' }
  if (result.status === 'failed') return { status: 'failed', message: result.message ? `Payment failed: ${result.message}` : 'The payment didn’t go through. You can try again.' }

  onVerifying()
  for (let attempt = 1; ; attempt += 1) {
    try {
      return { status: 'paid', membership: (await memberService.verify(id, result.response)).membership }
    } catch (error) {
      if (!undecided(error)) return hasCode(error, 'UNAUTHORIZED') ? { status: 'unconfirmed' } : { status: 'failed', message: `${memberErrorMessage(error, 'We couldn’t confirm this payment.')} If money was taken, please contact us before paying again.` }
      if (attempt === 3) return { status: 'unconfirmed' }
      await wait(2_000)
    }
  }
}
