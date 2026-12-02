import type { Activity, Offering } from '@/lib/activities'
import type { LocationImage } from '@/lib/locations'
import { toLocation, toPrice } from '@/lib/mappers/location.mapper'
import type { ApiActivity } from '@/types/activity'
import type { ApiDifficulty, ApiImage, LocationOffering, LocationSummary } from '@/types/location'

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

export function toActivity(api: ApiActivity, base?: Activity): Activity {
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
    basePrice: toPrice(api.basePrice) ?? base?.basePrice,
    priceLabel: text(api.priceLabel) ?? base?.priceLabel,
    related: base?.related ?? [],
    nextSteps: base?.nextSteps ?? ['membership'],
    faqs: base?.faqs ?? [],
    featured: api.isFeatured || base?.featured,
    seo: { title: text(api.metaTitle) ?? base?.seo?.title, description: text(api.metaDescription) ?? base?.seo?.description },
  }
}

/** One GET /locations/{slug}/activities row → the activity page's offering at that location (with its location). */
export function toActivityOffering(location: LocationSummary, row: LocationOffering): Offering {
  const durationMinutes = row.durationMinutes ?? row.activity.durationMinutes
  return {
    locationSlug: location.slug,
    source: 'confirmed',
    pricePerParticipant: toPrice(row.price) ?? toPrice(row.activity.basePrice),
    duration: durationMinutes ? `${durationMinutes} min` : undefined,
    meetingPoint: text(location.meetingPoint),
    location: toLocation(location),
  }
}
