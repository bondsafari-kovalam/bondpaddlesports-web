/** One booking option of the activity in one session. */
export type ApiSessionOption = {
  id: string
  slug: string
  name: string
  description: string | null
  participantsPerUnit: number
  durationMinutes: number
  pricingUnit: 'per_unit' | 'per_person'
  pricingPeriod: 'peak' | 'off_peak' | null
  price: { amountMinor: string; amount: string; currency: string } | null
  available: boolean
  soldOut: boolean
  remainingUnits: number
  minQuantity: number
  maxQuantity: number
}

/** A publicly bookable session from GET /sessions or GET /sessions/{id}. Dates and times are in the location's timezone. */
export type ApiSession = {
  id: string
  startsAt: string
  endsAt: string
  timezone: string
  /** YYYY-MM-DD */
  localDate: string
  /** HH:mm */
  localStartTime: string
  localEndDate: string
  localEndTime: string
  durationMinutes: number
  location: { slug: string; name: string }
  activity: { slug: string; name: string }
  remainingSeats: number
  minPerBooking: number
  maxPerBooking: number
  price: {
    /** Exact minor units (paise for INR), as a string */
    amountMinor: string
    /** e.g. "1500.00" */
    amount: string
    currency: string
    unit: 'per_person' | 'per_unit'
  }
  /** True = bookings need `items` (booking options); `price` is then the lowest option price. */
  requiresOption?: boolean
  options?: ApiSessionOption[]
  /** Deposit for the minimum party size; POST /bookings/quote gives exact amounts. */
  depositPreview: {
    ruleType: 'percentage' | 'fixed_per_booking' | 'fixed_per_person' | 'full'
    percentageBp: number | null
    seats: number
    totalMinor: string
    depositMinor: string
    balanceMinor: string
    currency: string
  }
  bookable: true
}

export type SessionQuery = {
  page?: number
  limit?: number
  /** Location slug */
  location?: string
  /** Activity slug */
  activity?: string
  /** YYYY-MM-DD, inclusive; `from`–`to` may span at most 62 days (default: from yesterday for 62 days). */
  from?: string
  to?: string
}
