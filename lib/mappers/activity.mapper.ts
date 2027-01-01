import type { Activity, ActivityOption, Faq, NextStep, Offering } from '@/lib/activities'
import type { LocationImage, WaterType } from '@/lib/locations'
import { toLocation, toPrice } from '@/lib/mappers/location.mapper'
import type { ApiActivity, ApiActivityLocation, ApiBookingOption } from '@/types/activity'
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
// Entries pasted from a numbered list ("4. Shared canoe seating") lose their number; the page draws its own markers.
const list = (values: string[] | null | undefined) => {
  const cleaned = (values ?? []).map((value) => value.trim().replace(/^(?:\d+[.)]|[-•*])\s+/, '')).filter(Boolean)
  return cleaned.length ? cleaned : undefined
}
const toImage = (image: ApiImage | null | undefined, alt: string): LocationImage | undefined =>
  image?.url ? { src: image.url, alt: text(image.altText) ?? alt } : undefined

// The profile is free JSON (the API checks it is an object), so every value is checked before use.
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const note = (value: unknown) => (typeof value === 'string' ? text(value) : undefined)
const notes = (value: unknown) => (Array.isArray(value) ? list(value.filter((item): item is string => typeof item === 'string')) : undefined)

const NEXT_STEPS: Record<string, NextStep> = { academy: 'academy', membership: 'membership', season_pass: 'season-pass', longer_experience: 'longer-experience' }

function toFaqs(value: unknown): Faq[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    const question = isObject(item) ? note(item.question) : undefined
    const answer = isObject(item) ? note(item.answer) : undefined
    return question && answer ? [{ question, answer }] : []
  })
}

function toSafety(value: unknown): Activity['safety'] {
  if (!isObject(value)) return undefined
  const safety = { equipment: note(value.equipment), supervision: note(value.supervision), weather: note(value.weather) }
  return Object.values(safety).some(Boolean) ? safety : undefined
}

/** Booking options as the page shows them; missing sizes count as one person. */
export function toActivityOptions(options: (Pick<ApiBookingOption, 'id' | 'name' | 'peakPrice' | 'offPeakPrice'> & Partial<ApiBookingOption>)[] | null | undefined): ActivityOption[] {
  return (options ?? []).map((option) => {
    const size = option.participantsPerUnit ?? 1
    return {
      id: option.id,
      name: option.name,
      description: text(option.description),
      durationMinutes: option.durationMinutes ?? undefined,
      size,
      minimumPeople: size * (option.minQuantity ?? 1),
      perPerson: option.pricingUnit !== 'per_unit',
      peakPrice: toPrice(option.peakPrice),
      offPeakPrice: toPrice(option.offPeakPrice),
    }
  })
}

function ageRange(min: number | null, max: number | null) {
  if (min != null && max != null) return `${min}–${max} years`
  if (min != null) return `${min}+ years`
  return max != null ? `Up to ${max} years` : undefined
}

export function groupSizeLabel(min: number | null | undefined, max: number | null | undefined) {
  if (min != null && max != null) return min === max ? `${min} people` : `${min}–${max} people`
  if (max != null) return `Up to ${max} people`
  // "From 1" says nothing: anyone can come.
  return min != null && min > 1 ? `From ${min} people` : undefined
}

/**
 * False when the admin panel shows a price label (e.g. "Price to be confirmed") instead of a price: no base or
 * location price is then shown as a bookable price, and the label is shown everywhere prices appear.
 */
export const hasConfirmedPrice = (api: Pick<ApiActivity, 'priceLabel'>) => !text(api.priceLabel)

/** The admin's activity type key in words: "stand_up_paddling" → "Stand up paddling". */
function toTypeLabel(key: string | null | undefined) {
  const words = text(key)?.replace(/[_-]+/g, ' ').replace(/\b(csr|sup)\b/gi, (word) => word.toUpperCase())
  return words && words[0].toUpperCase() + words.slice(1)
}

export function toActivity(api: ApiActivity, base?: Activity): Activity {
  const priced = hasConfirmedPrice(api)
  const profile = isObject(api.profile) ? api.profile : {}
  const options = toActivityOptions(api.bookingOptions).map((option) => (priced ? option : { ...option, peakPrice: undefined, offPeakPrice: undefined }))
  const nextSteps = (notes(profile.nextSteps) ?? []).flatMap((step) => NEXT_STEPS[step] ?? [])
  const images = (api.images ?? []).filter((image) => image.url)
  // Cover: the image marked as cover in the admin panel, else the first upload, else the built-in image.
  const coverSource = api.featuredImage?.url ? api.featuredImage : images[0]
  const cover = toImage(coverSource, api.name)
  const gallery = images.filter((image) => image.id !== coverSource?.id).flatMap((image) => toImage(image, api.name) ?? [])

  return {
    // Built-in extras (next steps, demo pairings…) unless the API supplies the value.
    ...base,
    slug: api.slug,
    // A stray full stop typed after the name ("Corporate Regatta.") isn't part of it.
    name: text(api.name)?.replace(/(?<!\.)\.$/, '') ?? base?.name ?? api.slug,
    category: (api.category?.name ?? base?.category ?? 'Paddling') as Activity['category'],
    type: toTypeLabel(api.activityType),
    tags: notes(profile.tags) ?? base?.tags ?? [],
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
    groupNote: note(profile.groupSize),
    sessionFormat: note(profile.sessionFormat) ?? base?.sessionFormat,
    swimmingRequirement: note(profile.swimmingRequirement) ?? base?.swimmingRequirement,
    healthRequirement: note(profile.healthRequirement) ?? base?.healthRequirement,
    learningOutcomes: notes(profile.learningOutcomes) ?? base?.learningOutcomes,
    whatToBring: notes(profile.whatToBring) ?? base?.whatToBring,
    safety: toSafety(profile.safety) ?? base?.safety,
    experienceHighlights: list(api.highlights) ?? base?.experienceHighlights,
    inclusions: list(api.inclusions) ?? base?.inclusions,
    exclusions: list(api.exclusions) ?? base?.exclusions,
    requirements: list(api.requirements) ?? base?.requirements,
    safetyInformation: text(api.safetyInformation) ?? base?.safetyInformation,
    cancellationPolicy: text(api.cancellationPolicy) ?? base?.cancellationPolicy,
    basePrice: priced ? toPrice(api.basePrice) ?? base?.basePrice : undefined,
    priceLabel: text(api.priceLabel) ?? base?.priceLabel,
    options: options.length ? options : undefined,
    related: notes(profile.related) ?? [],
    nextSteps: nextSteps.length ? nextSteps : base?.nextSteps ?? ['membership'],
    faqs: toFaqs(profile.faqs),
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
