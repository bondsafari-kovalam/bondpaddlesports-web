import type { PageQuery } from '@/types/api'
import type { ApiDifficulty, ApiImage, ApiWaterType, DecimalString, LocationSummary } from '@/types/location'

/** One form an activity is sold in (Single Kayak, Double Kayak, Whole Canoe…), with its own price. */
export type ApiBookingOption = {
  id: string
  name: string
  description: string | null
  participantsPerUnit: number
  minQuantity: number
  maxQuantity: number | null
  durationMinutes: number | null
  /** `per_unit`: the price is for the whole unit, not for each person in it. */
  pricingUnit: 'per_unit' | 'per_person'
  peakPrice: DecimalString | null
  offPeakPrice: DecimalString | null
  currency: string
}

/** Website-only fields an admin adds as JSON in the activity's "profile"; all optional. */
export type ActivityProfile = {
  tags?: unknown
  groupSize?: unknown
  sessionFormat?: unknown
  swimmingRequirement?: unknown
  healthRequirement?: unknown
  learningOutcomes?: unknown
  whatToBring?: unknown
  safety?: unknown
  related?: unknown
  nextSteps?: unknown
  faqs?: unknown
}

/** GET /activities/{slug} (GET /activities rows are the same without `images`). */
export type ApiActivity = {
  name: string
  slug: string
  shortDescription: string | null
  description: string | null
  activityType: string
  waterTypes: ApiWaterType[]
  durationMinutes: number | null
  difficultyLevel: ApiDifficulty | null
  minimumAge: number | null
  maximumAge: number | null
  minParticipants: number | null
  maxParticipants: number | null
  basePrice: DecimalString | null
  currency: string
  priceLabel: string | null
  highlights: string[]
  requirements: string[]
  inclusions: string[]
  exclusions: string[]
  safetyInformation: string | null
  cancellationPolicy: string | null
  metaTitle: string | null
  metaDescription: string | null
  isFeatured: boolean
  profile: ActivityProfile
  /** Empty (or absent from an older API) = booked per person. */
  bookingOptions?: ApiBookingOption[]
  category: { name: string; slug: string } | null
  featuredImage: ApiImage | null
  images?: ApiImage[]
}

export type ActivityQuery = PageQuery & {
  /** `recommended` is the display order set in the Admin Panel. */
  sort?: 'recommended'
  order?: 'asc' | 'desc'
}

/** GET /activity-categories row. */
export type ApiActivityCategory = {
  name: string
  slug: string
  description: string | null
  activityCount: number
}

/** GET /activities/{slug}/locations row: a published location offering the activity, with its own values. */
export type ApiActivityLocation = {
  location: LocationSummary
  price: DecimalString | null
  currency: string
  durationMinutes: number | null
  minParticipants: number | null
  maxParticipants: number | null
  /** `discontinued` offerings are never returned on the public API. */
  availabilityStatus: 'available' | 'coming_soon' | 'temporarily_unavailable'
}
