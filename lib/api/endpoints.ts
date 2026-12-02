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
  },
} as const
