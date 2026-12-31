import { getActivity, lowestOptionPrice, type LocationOffer } from '@/lib/activities'
import { groupSizeLabel, hasConfirmedPrice, toActivity, toActivityOptions } from '@/lib/mappers/activity.mapper'
import type { ApiActivity } from '@/types/activity'
import {
  ACTIVITY_LABELS,
  type ActivityId,
  type Location,
  type LocationActivity,
  type LocationImage,
  type LocationStatus,
  type Region,
  type RelatedExperience,
  type VisitorInfo,
  type WaterType,
  locations as builtInLocations,
} from '@/lib/locations'
import type {
  ApiImage,
  ApiWaterType,
  DecimalString,
  LocationDetail,
  LocationOffering,
  LocationProfile,
  LocationSummary,
  OperatingStatus,
} from '@/types/location'

/**
 * Turns API locations into the `Location` shape the location components already render,
 * so the page design stays the same whatever the data source.
 *
 * Nothing is invented: a value the API doesn't send stays undefined, and the components
 * show their existing "to be confirmed" / "awaiting wording" placeholders for it.
 */

const STATUS: Record<OperatingStatus, LocationStatus> = {
  operating: 'operating',
  opening_soon: 'opening-soon',
  coming_soon: 'coming-soon',
}

const WATER: Record<ApiWaterType, WaterType> = { sea: 'Sea', backwater: 'Backwater', lake: 'Lake', river: 'River' }

const VISITOR_INFO_KEYS: (keyof VisitorInfo)[] = [
  'ageRequirement', 'swimmingRequirement', 'fitnessRequirement', 'healthRequirements', 'whatToBring', 'included',
  'meetingPointAddress', 'directions', 'facilities', 'contact', 'guides', 'equipment', 'safetyRequirements',
  'weatherClosures', 'seasonal', 'cancellationPolicy', 'weatherCancellation', 'rescheduling',
]

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const join = (parts: (string | null | undefined)[], separator = ', ') => parts.map(text).filter(Boolean).join(separator) || undefined

export function toPrice(value: DecimalString | null | undefined) {
  const amount = Number(value)
  return value != null && Number.isFinite(amount) && amount > 0 ? amount : undefined
}

function toImage(image: ApiImage | null | undefined, fallbackAlt: string): LocationImage | undefined {
  return image?.url ? { src: image.url, alt: text(image.altText) ?? fallbackAlt } : undefined
}

function toMap(profile: LocationProfile, location: LocationSummary): Location['map'] {
  const map = isObject(profile.map) ? profile.map : {}
  const placeName = text(map.placeName) ?? text(location.meetingPoint) ?? location.name
  if (text(map.embedUrl) && text(map.directionsUrl)) return { embedUrl: map.embedUrl!, directionsUrl: map.directionsUrl!, placeName }
  // No map in the profile: point at the admin's own coordinates, which Google can show without an API key. Without
  // those, the map Bond supplied for this website's own record of the same location.
  if (location.latitude == null || location.longitude == null) return builtInLocations.find((item) => item.slug === location.slug)?.map
  const point = `${location.latitude},${location.longitude}`
  return {
    placeName,
    embedUrl: `https://maps.google.com/maps?q=${point}&z=15&output=embed`,
    directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${point}`,
  }
}

function toVisitorInfo(profile: LocationProfile, location: Partial<LocationDetail>): VisitorInfo {
  const fromProfile = isObject(profile.visitorInfo) ? profile.visitorInfo : {}
  const info: VisitorInfo = {}
  for (const key of VISITOR_INFO_KEYS) {
    const value = text(fromProfile[key])
    if (value) info[key] = value
  }
  // Fill the gaps from the API's own fields; the profile wins where both exist.
  info.meetingPointAddress ??= join([location.addressLine1, location.addressLine2, location.city, location.state, location.postalCode])
  info.directions ??= text(location.meetingInstructions)
  info.facilities ??= join([...(location.facilities ?? []), ...(location.amenities ?? [])])
  info.safetyRequirements ??= text(location.safetyInformation)
  info.contact ??= join([location.contact?.phone, location.contact?.email], ' · ')
  return Object.fromEntries(Object.entries(info).filter(([, value]) => value)) as VisitorInfo
}

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
const DAY_LABELS: Record<(typeof DAYS)[number], string> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' }

/** Weekly opening hours → "Mon–Fri 06:00–18:00 · Sat–Sun 07:00–17:00"; consecutive days with the same hours are merged. */
function toOpeningHours(hours: LocationDetail['operatingHours'] | undefined) {
  const weekly = hours?.weekly
  if (!weekly) return undefined
  const slots = DAYS.map((day) => (weekly[day] ?? []).map((slot) => `${slot.opens}–${slot.closes}`).join(', ') || 'Closed')
  if (slots.every((slot) => slot === 'Closed')) return undefined
  const runs: string[] = []
  for (let start = 0; start < DAYS.length; ) {
    let end = start
    while (end + 1 < DAYS.length && slots[end + 1] === slots[start]) end++
    const days = start === end ? DAY_LABELS[DAYS[start]] : `${DAY_LABELS[DAYS[start]]}–${DAY_LABELS[DAYS[end]]}`
    runs.push(`${days} ${slots[start]}`)
    start = end + 1
  }
  return runs.join(' · ')
}

function toListedActivities(profile: LocationProfile): LocationActivity[] {
  if (!Array.isArray(profile.listedActivities)) return []
  return profile.listedActivities.flatMap((item) => {
    const id = typeof item === 'string' ? item : isObject(item) ? item.id : undefined
    return typeof id === 'string' && id in ACTIVITY_LABELS ? [{ id: id as ActivityId }] : []
  })
}

function toRelatedExperiences(profile: LocationProfile): RelatedExperience[] | undefined {
  if (!Array.isArray(profile.relatedExperiences)) return undefined
  return profile.relatedExperiences.flatMap((item) => {
    if (!isObject(item) || !text(item.name)) return []
    return [{ name: text(item.name)!, description: text(item.description) ?? '', approved: item.approved === true }]
  })
}

/** GET /locations row or GET /locations/{slug} → `Location`. */
export function toLocation(api: LocationSummary | LocationDetail): Location {
  const profile: LocationProfile = isObject(api.profile) ? api.profile : {}
  const detail = api as Partial<LocationDetail>
  const fallbackAlt = `${api.name} paddling location`
  // Cover: the image marked as featured in the admin panel, else the first upload, else this website's own photo for
  // the same slug (as activities do), so a location without uploads isn't shown as "photography coming soon".
  const image =
    toImage(api.featuredImage, fallbackAlt) ??
    toImage(detail.images?.[0], fallbackAlt) ??
    builtInLocations.find((location) => location.slug === api.slug)?.image
  const gallery = (detail.images ?? [])
    .filter((item) => item.imageRole !== 'featured' && item.url !== image?.src)
    .flatMap((item) => toImage(item, fallbackAlt) ?? [])

  return {
    slug: api.slug,
    name: api.name,
    status: STATUS[api.operatingStatus] ?? 'coming-soon',
    // Region is free text in the admin; empty shows "To be confirmed" on the page.
    region: (text(api.region) ?? '') as Region,
    context: text(profile.context) ?? join([api.city, api.state]) ?? '',
    waterTypes: (api.waterTypes ?? []).flatMap((type) => WATER[type] ?? []),
    summary: text(api.shortDescription),
    description: text(detail.description),
    openingHours: toOpeningHours(detail.operatingHours),
    openingHoursNote: text(detail.operatingHours?.notes),
    operatingSince: text(profile.operatingSince),
    plannedOpening: text(profile.plannedOpening),
    meetingPoint: text(api.meetingPoint),
    activities: toListedActivities(profile),
    startingPrice: toPrice(api.startingPrice),
    image,
    gallery: gallery.length ? gallery : undefined,
    hasDetailPage: api.hasDetailPage,
    coordinates: api.latitude != null && api.longitude != null ? { lat: api.latitude, lng: api.longitude } : undefined,
    map: toMap(profile, api),
    visitorInfo: toVisitorInfo(profile, detail),
    relatedExperiences: toRelatedExperiences(profile),
  }
}

/**
 * GET /locations/{slug}/activities row -> the offer shape the "Choose your rhythm" section renders. The activity is
 * mapped like the activity page (description, highlights, inclusions...); price, duration and group size are this
 * location's own values where the admin set them.
 */
export function toLocationOffer(locationSlug: string, row: LocationOffering): LocationOffer {
  const api: ApiActivity = {
    activityType: '', waterTypes: [], minimumAge: null, maximumAge: null, minParticipants: null, maxParticipants: null,
    highlights: [], requirements: [], inclusions: [], exclusions: [], safetyInformation: null, cancellationPolicy: null,
    metaTitle: null, metaDescription: null, isFeatured: false, profile: {},
    ...row.activity,
  }
  const durationMinutes = row.durationMinutes ?? api.durationMinutes ?? undefined
  // Sold in booking options (Single Kayak, Whole Canoe…): the lowest of their prices, as on the activity page.
  const fromOptions = hasConfirmedPrice(api) ? lowestOptionPrice(toActivityOptions(row.bookingOptions)) : undefined
  const price = fromOptions ?? toPrice(row.price) ?? toPrice(api.basePrice)
  const duration = durationMinutes ? `${durationMinutes} min` : undefined
  const activity = { ...toActivity(api, getActivity(api.slug)), durationMinutes }
  return {
    activity,
    offering: { locationSlug, source: 'confirmed', pricePerParticipant: price, duration },
    price,
    duration,
    groupSize: groupSizeLabel(row.minParticipants ?? api.minParticipants, row.maxParticipants ?? api.maxParticipants),
  }
}
