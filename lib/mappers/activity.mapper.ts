import type { Activity, Offering } from '@/lib/activities'
import type { LocationImage, WaterType } from '@/lib/locations'
import { toLocation, toPrice } from '@/lib/mappers/location.mapper'
import type { ApiActivity, ApiActivityLocation } from '@/types/activity'
import type { ApiDifficulty, ApiImage, ApiWaterType } from '@/types/location'

/**
 * Turns an API activity into the `Activity` shape the activity page already renders, so the design stays the same
 * whatever the data source. Values set in the admin panel win; anything the API leaves empty falls back to the
 * built-in catalogue entry (`base`), and otherwise stays undefined so the page shows its usual placeholders.
 */

const SKILL: Record<ApiDifficulty, Activity['skillLevel']> = {
  all_levels: 'All levels',
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}

const WATER: Record<ApiWaterType, WaterType> = { sea: 'Sea', backwater: 'Backwater', lake: 'Lake', river: 'River' }

const text = (value: string | null | undefined) => (value?.trim() ? value.trim() : undefined)
const list = (values: string[] | null | undefined) => {
  const cleaned = (values ?? []).map((value) => value.trim()).filter(Boolean)
  return cleaned.length ? cleaned : undefined
}
const toImage = (image: ApiImage | null | undefined, alt: string): LocationImage | undefined =>
  image?.url ? { src: image.url, alt: text(image.altText) ?? alt } : undefined

function ageRange(min: number | null, max: number | null) {
  if (min != null && max != null) return `${min}–${max} years`
  if (min != null) return `${min}+ years`
  return max != null ? `Up to ${max} years` : undefined
}

export function groupSizeLabel(min: number | null | undefined, max: number | null | undefined) {
  if (min != null && max != null) return min === max ? `${min} people` : `${min}–${max} people`
  if (max != null) return `Up to ${max} people`
  return min != null ? `From ${min} people` : undefined
}

/**
 * False when the admin panel shows a price label (e.g. "Price to be confirmed") instead of a price: no base or
 * location price is then shown as a bookable price, and the label is shown everywhere prices appear.
 */
export const hasConfirmedPrice = (api: Pick<ApiActivity, 'priceLabel'>) => !text(api.priceLabel)

export function toActivity(api: ApiActivity, base?: Activity): Activity {
  const priced = hasConfirmedPrice(api)
  const images = (api.images ?? []).filter((image) => image.url)
  // Cover: the image marked as cover in the admin panel, else the first upload, else the built-in image.
  const coverSource = api.featuredImage?.url ? api.featuredImage : images[0]
  const cover = toImage(coverSource, api.name)
  const gallery = images.filter((image) => image.id !== coverSource?.id).flatMap((image) => toImage(image, api.name) ?? [])

  return {
    // Built-in extras (FAQs, related, next steps, demo pairings…) unless the API supplies the value.
    ...base,
    slug: api.slug,
    name: text(api.name) ?? base?.name ?? api.slug,
    category: (api.category?.name ?? base?.category ?? 'Paddling') as Activity['category'],
    tags: base?.tags ?? [],
    summary: text(api.shortDescription) ?? base?.summary ?? '',
    description: text(api.description) ?? base?.description,
    image: cover ?? base?.image,
    // An admin cover replaces the built-in ambient video so the chosen photo is what guests see.
    ambientVideo: cover ? undefined : base?.ambientVideo,
    gallery: gallery.length ? gallery : base?.gallery,
    offerings: base?.offerings ?? [],
    waterTypes: (api.waterTypes ?? []).flatMap((type) => WATER[type] ?? []),
    durationMinutes: api.durationMinutes ?? base?.durationMinutes,
    skillLevel: api.difficultyLevel ? SKILL[api.difficultyLevel] : base?.skillLevel,
    minimumAge: ageRange(api.minimumAge, api.maximumAge) ?? base?.minimumAge,
    groupSize: groupSizeLabel(api.minParticipants, api.maxParticipants) ?? base?.groupSize,
    experienceHighlights: list(api.highlights) ?? base?.experienceHighlights,
    inclusions: list(api.inclusions) ?? base?.inclusions,
    exclusions: list(api.exclusions) ?? base?.exclusions,
    requirements: list(api.requirements) ?? base?.requirements,
    safetyInformation: text(api.safetyInformation) ?? base?.safetyInformation,
    cancellationPolicy: text(api.cancellationPolicy) ?? base?.cancellationPolicy,
    basePrice: priced ? toPrice(api.basePrice) ?? base?.basePrice : undefined,
    priceLabel: text(api.priceLabel) ?? base?.priceLabel,
    related: base?.related ?? [],
    nextSteps: base?.nextSteps ?? ['membership'],
    faqs: base?.faqs ?? [],
    featured: api.isFeatured || base?.featured,
    seo: { title: text(api.metaTitle) ?? base?.seo?.title, description: text(api.metaDescription) ?? base?.seo?.description },
  }
}

/**
 * One GET /activities/{slug}/locations row → the activity's offering at that location (with its location).
 * The location's price is shown only when the activity has a confirmed price (see `hasConfirmedPrice`).
 */
export function toActivityLocationOffering(row: ApiActivityLocation, api: Pick<ApiActivity, 'priceLabel'>): Offering {
  return {
    locationSlug: row.location.slug,
    source: 'confirmed',
    pricePerParticipant: hasConfirmedPrice(api) ? toPrice(row.price) : undefined,
    duration: row.durationMinutes ? `${row.durationMinutes} min` : undefined,
    meetingPoint: text(row.location.meetingPoint),
    location: toLocation(row.location),
    availability: row.availabilityStatus,
  }
}
