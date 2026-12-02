import type { ApiDifficulty, ApiImage, ApiWaterType, DecimalString } from '@/types/location'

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
  profile: Record<string, unknown>
  category: { name: string; slug: string } | null
  featuredImage: ApiImage | null
  images?: ApiImage[]
}
