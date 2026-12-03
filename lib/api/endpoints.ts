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
  },
  /** Anonymous form submissions; each answers 201 `{ received, reference }`. */
  enquiries: {
    academy: () => '/enquiries/academy',
    academyCareers: () => '/enquiries/academy-careers',
    academySchools: () => '/enquiries/academy-schools',
    notifyMe: () => '/enquiries/notify-me',
  },
} as const
