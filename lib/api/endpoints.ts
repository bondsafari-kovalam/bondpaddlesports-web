const s = (value: string) => encodeURIComponent(value)

/** Public (no login) API routes, relative to the API base URL. */
export const endpoints = {
  locations: {
    list: () => '/locations',
    detail: (slug: string) => `/locations/${s(slug)}`,
    activities: (slug: string) => `/locations/${s(slug)}/activities`,
  },
  activities: {
    list: () => '/activities',
    detail: (slug: string) => `/activities/${s(slug)}`,
    /** Published locations that offer the activity, with each location's price and duration. */
    locations: (slug: string) => `/activities/${s(slug)}/locations`,
  },
  activityCategories: {
    list: () => '/activity-categories',
  },
  sessions: {
    /** Bookable sessions, filtered by `location` / `activity` slug and `from`–`to` (at most 62 days). */
    list: () => '/sessions',
    detail: (id: string) => `/sessions/${s(id)}`,
  },
  bookings: {
    /** Server-computed price, deposit and balance for a session and party size; saves nothing. */
    quote: () => '/bookings/quote',
    /** One session (Idempotency-Key header); holds seats while awaiting payment. */
    create: () => '/bookings',
    /** Several sessions in one transaction, one access token (Idempotency-Key header). */
    group: () => '/bookings/group',
    /** X-Booking-Token header */
    detail: (reference: string) => `/bookings/${s(reference)}`,
    /** X-Booking-Token header */
    cancel: (reference: string) => `/bookings/${s(reference)}/cancel`,
    /** The cancellation & refund policy shown before confirming (active, or the published one marked inactive). */
    cancellationPolicy: () => '/bookings/cancellation-policy',
  },
  payments: {
    /** Razorpay order for a booking's or group's deposit (X-Booking-Token header). */
    order: () => '/payments/order',
    /** Checks Razorpay's signature and confirms the booking. */
    verify: () => '/payments/verify',
  },
  availability: {
    /** Per-day session availability for a location (and optionally one activity); at most 93 days per request. */
    calendar: () => '/availability/calendar',
  },
  academy: {
    categories: () => '/academy/categories',
    courses: () => '/academy/courses',
    course: (slug: string) => `/academy/courses/${s(slug)}`,
    /** Upcoming dates of published courses (`expensive` rate limit: call from the server, cached). */
    batches: () => '/academy/batches',
    verifyCertificate: () => '/academy/certificates/verify',
    /** Public reference data. */
    campuses: () => '/academy/campuses',
    qualificationLevels: () => '/academy/qualification-levels',
    waterEnvironments: () => '/academy/water-environments',
  },
  /** Published membership plans with their prices (managed in Admin → Membership). */
  membership: {
    catalogue: () => '/membership',
    card: (code: string) => `/membership/card/${encodeURIComponent(code)}`,
    verify: (code: string) => `/membership/verify/${encodeURIComponent(code)}`,
  },
  /** Published gallery photos for the Gallery & Reviews page (managed in Admin → Gallery). */
  gallery: {
    list: () => '/gallery',
  },
  /** Guest reviews: GET lists the published ones, POST sends one for approval (Admin → Guest reviews). */
  reviews: {
    list: () => '/reviews',
    submit: () => '/reviews',
  },
  /** Anonymous form submissions; each answers 201 `{ received, reference }`. */
  enquiries: {
    /** Contact page form; goes to Admin → Enquiries as "Contact". */
    general: () => '/enquiries',
    academy: () => '/enquiries/academy',
    academyCareers: () => '/enquiries/academy-careers',
    academySchools: () => '/enquiries/academy-schools',
    notifyMe: () => '/enquiries/notify-me',
    /** Gallery & reviews page feedback; goes to Admin → Enquiries as "Feedback", never published automatically. */
    feedback: () => '/enquiries/feedback',
    /** Step 1 of the booking page; goes to Admin → Enquiries as "Booking lead". */
    bookingLead: () => '/enquiries/booking-lead',
  },
} as const
