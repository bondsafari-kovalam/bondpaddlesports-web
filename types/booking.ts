export type BookingStatus = 'pending_payment' | 'confirmed' | 'expired' | 'cancelled' | 'completed' | 'no_show'
export type PaymentStatus = 'unpaid' | 'failed' | 'deposit_paid' | 'paid' | 'refund_pending' | 'partially_refunded' | 'refunded'

export type BookingContact = {
  /** 2–120 characters */
  name: string
  email: string
  /** E.164, e.g. +919876543210 */
  phone: string
}

/**
 * How the guest pays online: the configured deposit, or the whole booking total. Chosen once when the booking is
 * created and fixed afterwards; the server works out the amount for either.
 */
export type PaymentOption = 'deposit' | 'full'

/** POST /bookings. Amounts are never sent: the server prices the booking. Needs an `Idempotency-Key` header. */
export type CreateBookingBody = {
  sessionId: string
  seats: number
  /** Default on the server: 'deposit'. */
  paymentOption?: PaymentOption
  contact: BookingContact
  termsAccepted: true
  termsVersion?: string
}

/** POST /bookings/group: one booking per item, all or nothing, one contact and one access token. */
export type CreateGroupBody = {
  items: { sessionId: string; seats: number }[]
  contact: BookingContact
  /** One choice for the whole group, paid with one Razorpay order. Default on the server: 'deposit'. */
  paymentOption?: PaymentOption
  termsAccepted: true
  termsVersion?: string
}

/** A booking as the guest sees it (GET /bookings/{reference}); contact details are masked. Amounts in minor units. */
export type GuestBooking = {
  /** e.g. BPS-7KQ3M-9XD2H */
  reference: string
  status: BookingStatus
  paymentStatus: PaymentStatus
  holdExpiresAt: string
  holdActive: boolean
  seats: number
  session: { id: string; startsAt: string | null; endsAt: string | null }
  activity: { name: string | null; slug: string | null }
  location: { name: string | null; slug: string | null; timezone: string | null }
  amounts: {
    currency: string
    unitPriceMinor: string
    totalMinor: string
    depositMinor: string
    amountPaidMinor: string
    refundedMinor: string
    balanceMinor: string
    amountDueNowMinor: string
  }
  /** Absent from an API that predates the option (then it is a deposit booking). */
  paymentOption?: PaymentOption
  contact: BookingContact
  createdAt: string
  confirmedAt: string | null
  cancelledAt: string | null
}

/** POST /bookings answer: the booking plus its access token, shown once (send it as X-Booking-Token). */
export type CreatedBooking = GuestBooking & { accessToken: string }

/** POST /bookings/group answer. */
export type CreatedGroup = {
  /** e.g. BPG-… ; pay the whole group with POST /payments/order { groupReference } */
  groupReference: string
  bookings: GuestBooking[]
  amounts: { currency: string; totalMinor: string; depositMinor: string; amountPaidMinor: string; amountDueNowMinor?: string }
  paymentOption?: PaymentOption
  accessToken: string
}

/** POST /bookings/{reference}/cancel answer. */
export type CancelResult = {
  booking: GuestBooking
  cancellation: { policy: 'configured' | 'not_configured'; refund: 'none' | 'pending_review' }
}

/** POST /payments/order body: one of the two. */
export type PaymentOrderBody = { bookingReference: string } | { groupReference: string }

/** POST /payments/order answer: `checkout` goes to Razorpay Checkout. */
export type PaymentOrder = {
  /** true = the booking's open order was returned again */
  reused: boolean
  checkout: {
    provider: 'razorpay'
    keyId: string
    orderId: string
    /** Paise */
    amount: number
    amountMinor: string
    currency: string
    name: string
    description: string
    prefill: { name: string; email: string; contact: string }
    notes: { bookingReference?: string; groupReference?: string }
  }
  booking?: { reference: string; status: BookingStatus; paymentStatus: PaymentStatus; holdExpiresAt: string; paymentOption?: PaymentOption; amounts: { currency: string; totalMinor: string; depositMinor: string; amountDueNowMinor?: string } }
  group?: { groupReference: string; bookings: GuestBooking[] }
}

/** POST /payments/verify body: the three fields Razorpay Checkout's success handler returns. */
export type VerifyPaymentBody = {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

export type VerifyOutcome =
  | 'confirmed'
  | 'late_confirmed'
  | 'already_applied'
  | 'refund_required_capacity'
  | 'refund_required_cancelled'
  | 'duplicate_payment'
  | 'ignored_captured'

export type VerifyResult = {
  outcome: VerifyOutcome
  payment: { orderId: string; paymentId: string | null; status: 'created' | 'authorized' | 'captured' | 'failed' | 'refunded'; amountMinor: string; currency: string }
  booking: GuestBooking
}

/** Request body of POST /bookings/quote. */
export type QuoteRequest = {
  /** UUID of a session from GET /sessions */
  sessionId: string
  /** Participants; must sit within the session's min/max per booking and its remaining seats. */
  seats: number
}

export type DepositRuleType = 'percentage' | 'fixed_per_booking' | 'fixed_per_person' | 'full'
export type PriceSource = 'activity' | 'location_activity' | 'session'

/**
 * POST /bookings/quote: the server's own price for a party on one session. Persists nothing and holds no seats.
 * All amounts are exact minor units (paise for INR) as strings.
 */
export type ApiQuote = {
  sessionId: string
  currency: string
  priceUnit: 'per_person'
  unitPriceMinor: string
  /** session override → location offering → activity base price */
  priceSource: PriceSource
  participants: number
  totalMinor: string
  depositMinor: string
  balanceMinor: string
  deposit: { ruleSource: PriceSource; ruleType: DepositRuleType; percentageBp: number | null }
  /** How long seats are held once a booking is started, before payment. */
  holdMinutes: number
  limits: { min: number; max: number }
}

/** GET /bookings/cancellation-policy (B-005). Charges are basis points of the activity fee by calendar days before. */
export interface PublicCancellationPolicy {
  active: boolean
  version: string
  source: { cancellationPolicyUrl: string; refundPolicyUrl: string; lastUpdated: string }
  /** Null while the policy is not active. */
  onlineCancellation: boolean | null
  charges: { minDaysBefore: number; chargeBasisPoints: number }[]
  noShowChargeBasisPoints: number
  trainingNonRefundableOnceCommenced: boolean
  operationalCancellation: string
  rescheduling: string
  refundRequiresApproval: boolean
  refundProcessingBusinessDays: { min: number; max: number }
}
