import type { ApiActivity, ApiBookingOption } from '@/types/activity'
import type { PageQuery } from '@/types/api'

/** Field shapes returned by GET /locations, GET /locations/{slug} and GET /locations/{slug}/activities. */

/** Money is sent as a decimal string, e.g. "1000.00". */
export type DecimalString = string

export type OperatingStatus = 'operating' | 'opening_soon' | 'coming_soon'
export type ApiWaterType = 'sea' | 'backwater' | 'lake' | 'river'
export type ApiDifficulty = 'all_levels' | 'beginner' | 'intermediate' | 'advanced'

export type ApiImage = {
  id: string
  url: string
  imageRole?: 'featured' | 'gallery'
  altText: string | null
  width?: number
  height?: number
  mimeType?: string
}

/**
 * Website-only fields an admin adds as JSON in the location's "profile".
 * All optional: the API validates it as a JSON object, not its keys.
 */
export type LocationProfile = {
  context?: string
  operatingSince?: string
  plannedOpening?: string
  roadmapPhase?: string
  map?: { embedUrl?: string; directionsUrl?: string; placeName?: string }
  visitorInfo?: Record<string, unknown>
  listedActivities?: unknown[]
  relatedExperiences?: unknown[]
}

/** One row of GET /locations. */
export type LocationSummary = {
  name: string
  slug: string
  shortDescription: string | null
  city: string | null
  state: string | null
  country: string | null
  countryCode: string | null
  latitude: number | null
  longitude: number | null
  timezone: string | null
  meetingPoint: string | null
  featuredImage: ApiImage | null
  activityCount: number
  metaTitle: string | null
  metaDescription: string | null
  operatingStatus: OperatingStatus
  region: string | null
  waterTypes: ApiWaterType[]
  startingPrice: DecimalString | null
  hasDetailPage: boolean
  profile: LocationProfile
}

type OpeningHours = { opens: string; closes: string }

/** GET /locations/{slug}: the summary plus the detail-page fields. */
export type LocationDetail = LocationSummary & {
  description: string | null
  addressLine1: string | null
  addressLine2: string | null
  postalCode: string | null
  meetingInstructions: string | null
  facilities: string[]
  amenities: string[]
  safetyInformation: string | null
  operatingHours: {
    notes?: string
    weekly?: Partial<Record<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun', OpeningHours[]>>
  } | null
  images: ApiImage[]
  contact: { email?: string; phone?: string } | null
}

/**
 * The activity inside one row of GET /locations/{slug}/activities. The API sends the full activity
 * (highlights, inclusions, requirements, policies...); see ApiActivity in types/activity.ts.
 */
export type LocationOfferingActivity = Partial<Omit<ApiActivity, keyof LocationOfferingActivityCore>> & LocationOfferingActivityCore

type LocationOfferingActivityCore = {
  name: string
  slug: string
  shortDescription: string | null
  description: string | null
  durationMinutes: number | null
  difficultyLevel: ApiDifficulty | null
  basePrice: DecimalString | null
  currency: string
  priceLabel: string | null
  featuredImage: ApiImage | null
  category: { name: string; slug: string } | null
}

/** One row of GET /locations/{slug}/activities: an activity as offered at that location. */
export type LocationOffering = {
  activity: LocationOfferingActivity
  price: DecimalString | null
  currency: string
  durationMinutes: number | null
  minParticipants: number | null
  maxParticipants: number | null
  availabilityStatus: string
  /** Forms the activity is sold in here; empty (or absent from an older API) = booked per person. */
  bookingOptions?: (Pick<ApiBookingOption, 'id' | 'name' | 'peakPrice' | 'offPeakPrice'> & Partial<ApiBookingOption>)[]
}

export type LocationQuery = PageQuery & {
  featured?: boolean
  /** `recommended` is the display order set in the Admin Panel. */
  sort?: 'recommended'
  order?: 'asc' | 'desc'
}
