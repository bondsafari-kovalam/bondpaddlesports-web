import { formatDuration } from '@/lib/activities'
import type { GroupActivityOption } from '@/lib/group-booking'
import type { LocationOffering, LocationSummary } from '@/types/location'

/**
 * What the booking flow (/book) and the home page search offer: operating locations from GET /locations, each
 * with the activities it currently offers from GET /locations/{slug}/activities. Pure mapping, no API calls.
 */
export type BookingLocation = { slug: string; name: string; activities: GroupActivityOption[] }

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)
const count = (value: unknown) => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined)

/** A decimal string such as "1416.00" as rupees, or undefined when missing or not a positive number. */
function rupees(value: string | null | undefined): number | undefined {
  if (!value) return undefined
  const amount = Number(value)
  return Number.isFinite(amount) && amount > 0 ? amount : undefined
}

/**
 * One offering as a booking option. The location's own values come first (GET /locations/{slug}/activities says
 * `price: null` means "not confirmed for this location; the activity may have its own"), then the activity's.
 * An activity price label ("Price to be confirmed") hides the activity-wide price, as on the activity pages; the
 * session price and the server quote in the times step are always the final word.
 */
export function toBookingActivity(offering: LocationOffering): GroupActivityOption {
  const { activity } = offering
  const name = text(activity.name) ?? activity.slug
  const minutes = count(offering.durationMinutes) ?? count(activity.durationMinutes)
  const optionPrices = (offering.bookingOptions ?? []).flatMap((option) => [rupees(option.peakPrice), rupees(option.offPeakPrice)]).filter((price) => price !== undefined)
  const image = activity.featuredImage?.url ? { src: activity.featuredImage.url, alt: text(activity.featuredImage.altText) ?? name } : undefined
  return {
    slug: activity.slug,
    name,
    price: rupees(offering.price) ?? (text(activity.priceLabel) ? undefined : rupees(activity.basePrice)),
    duration: minutes ? formatDuration(minutes) : undefined,
    image,
    minPeople: count(offering.minParticipants) ?? count(activity.minParticipants),
    maxPeople: count(offering.maxParticipants) ?? count(activity.maxParticipants),
    minimumAge: count(activity.minimumAge),
    // Sold in booking options: the per-person prices above don't apply, so the lowest option price is shown instead.
    ...(offering.bookingOptions?.length ? { hasOptions: true, price: undefined, optionsFrom: optionPrices.length ? Math.min(...optionPrices) : undefined } : {}),
  }
}

/**
 * Operating locations (in the order given) with the activities they offer now (`available`). Locations without
 * one are left out: there is nothing to book there.
 */
export function toBookingLocations(rows: Pick<LocationSummary, 'slug' | 'name' | 'operatingStatus'>[], offeringsBySlug: Record<string, LocationOffering[]>): BookingLocation[] {
  return rows
    .filter((row) => row.operatingStatus === 'operating')
    .map((row) => ({
      slug: row.slug,
      name: text(row.name) ?? row.slug,
      activities: (offeringsBySlug[row.slug] ?? []).filter((offering) => offering.availabilityStatus === 'available').map(toBookingActivity),
    }))
    .filter((location) => location.activities.length > 0)
}
