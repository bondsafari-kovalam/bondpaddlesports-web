import { ArrowRight, MapPin, Waves } from 'lucide-react'
import { LocationStatusBadge, focusRing } from '@/components/locations/primitives'
import { HelpCard } from '@/components/site/help-card'
import { ParallaxImage, Reveal, RevealLines } from '@/components/motion/reveal'
import { bookingHref } from '@/lib/group-booking'
import { formatPrice, type LocationStatus } from '@/lib/locations'
import { toLocation, toPrice } from '@/lib/mappers/location.mapper'
import { locationService } from '@/services/location.service'
import type { LocationOffering, LocationSummary } from '@/types/location'
import Link from 'next/link'

type HomeCard = {
  name: string
  href: string
  /** Straight to booking when something can be booked there; otherwise the location's own page. */
  actionHref: string
  place: string
  water: string
  summary?: string
  /** Bookable activities first; `activityCount` can be higher than the names listed. */
  activities: string[]
  activityCount: number
  price?: number
  image: string
  alt: string
  status: LocationStatus
}

const COLUMNS = 3
const CHIPS = 2

// Used for a location with no photo in the admin yet.
const PLACEHOLDER_IMAGES = [
  '/images/bond/paddling-under-monsoon-skies.jpg',
  '/images/bond/red-kayak-at-the-shoreline-from-above.jpg',
  '/images/bond/afternoon-paddle-by-the-reeds.jpg',
]

// Shown only when the API can't be reached, so the home page never renders an empty section. No prices or activities:
// those are the admin's to set, and can't be known here.
const fallback = (name: string, slug: string, place: string, water: string, image: string): HomeCard => ({
  name, href: `/locations/${slug}`, actionHref: `/locations/${slug}`, place, water, activities: [], activityCount: 0, image, alt: 'Scenic water landscape', status: 'operating',
})
const FALLBACK: HomeCard[] = [
  fallback('Muziris Kottapuram', 'muziris-kottapuram', 'Kodungallur, Kerala', 'Backwater', PLACEHOLDER_IMAGES[0]),
  fallback('Muziris – North Paravur', 'muziris-north-paravur', 'North Paravur, Kerala', 'Backwater', PLACEHOLDER_IMAGES[2]),
  fallback('Kovalam', 'kovalam', 'Kovalam, Kerala', 'Sea', PLACEHOLDER_IMAGES[1]),
]

function toCard(api: LocationSummary, offerings: LocationOffering[], i: number): HomeCard {
  const location = toLocation(api)
  const href = `/locations/${api.slug}`
  const isPriced = (row: LocationOffering) => Number(!!(toPrice(row.price) ?? toPrice(row.activity.basePrice)))
  return {
    name: api.name,
    href,
    actionHref: location.status === 'operating' && api.activityCount > 0 ? bookingHref({ location: api.slug }) : href,
    place: location.context || location.region,
    water: location.waterTypes.join(' & '),
    summary: location.summary,
    activities: [...offerings].sort((a, b) => isPriced(b) - isPriced(a)).slice(0, CHIPS).map((row) => row.activity.name),
    activityCount: api.activityCount,
    price: location.startingPrice,
    image: api.featuredImage?.url ?? PLACEHOLDER_IMAGES[i % PLACEHOLDER_IMAGES.length],
    alt: api.featuredImage?.altText ?? `${api.name} paddling location`,
    status: location.status,
  }
}

// The activity names are secondary: without them the card shows the number of activities only.
async function loadOfferings(location: LocationSummary) {
  if (!location.activityCount) return []
  try {
    return await locationService.getActivities(location.slug)
  } catch (error) {
    console.error(`[home] GET /locations/${location.slug}/activities failed:`, error)
    return []
  }
}

async function loadCards(): Promise<HomeCard[]> {
  try {
    const { items } = await locationService.list({ limit: COLUMNS })
    return await Promise.all(items.map(async (item, i) => toCard(item, await loadOfferings(item), i)))
  } catch (error) {
    console.error('[home] GET /locations failed, showing fallback locations:', error)
    return FALLBACK
  }
}

/** "Go somewhere good": the first three locations from GET /locations. */
export async function HomeLocations() {
  const cards = await loadCards()

  return (
    <section id="locations" className="mx-auto max-w-7xl px-5 py-24 lg:px-8 lg:py-32">
      <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">Go somewhere good</p>
          <h2 className="mt-3 max-w-xl font-display text-4xl font-black tracking-tight sm:text-5xl"><RevealLines>Water has a way<br />of changing everything.</RevealLines></h2>
        </div>
        <Link href="/locations" className="text-sm font-bold text-teal">View all locations <ArrowRight className="ml-1 inline size-4" /></Link>
      </div>

      {cards.length === 0 ? (
        <p className="mt-12 text-sm text-slate">New locations are on the way. Check back soon.</p>
      ) : (
        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {cards.map((location, i) => <HomeLocationCard key={location.href} location={location} index={i} />)}
          {/* Fills the rest of the row until there are three locations to show. */}
          {cards.length < COLUMNS && <HelpCard className={cards.length === 1 ? 'lg:col-span-2' : 'md:col-span-2 lg:col-span-1'} />}
        </div>
      )}
    </section>
  )
}

function HomeLocationCard({ location, index }: { location: HomeCard; index: number }) {
  const more = location.activityCount - location.activities.length
  const operating = location.status === 'operating'
  return (
    <Reveal as="article" delay={index * 0.1} className="group relative flex flex-col overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-ink/5 transition hover:shadow-[0_24px_60px_color-mix(in_srgb,var(--color-ink)_14%,transparent)]">
      <div className="relative h-60 overflow-hidden bg-ink">
        <ParallaxImage src={location.image} alt={location.alt} className="size-full" sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw" imgClassName="transition duration-1000 group-hover:scale-105" />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,color-mix(in_srgb,var(--color-ink)_92%,transparent)_0%,color-mix(in_srgb,var(--color-ink)_45%,transparent)_30%,transparent_60%)]" aria-hidden />
        <LocationStatusBadge status={location.status} className="absolute right-4 top-4" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white">
          <h3 className="font-display text-xl font-bold leading-tight tracking-tight">{location.name}</h3>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-white/85">
            {location.place && <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5 text-teal-pale" aria-hidden />{location.place}</span>}
            {location.water && <span className="inline-flex items-center gap-1.5"><Waves className="size-3.5 text-teal-pale" aria-hidden />{location.water}</span>}
          </p>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        {location.summary && <p className="line-clamp-2 text-sm leading-6 text-slate-strong">{location.summary}</p>}
        {location.activityCount > 0 && (
          <ul className="mt-3.5 flex flex-wrap gap-1.5" aria-label={`Activities at ${location.name}`}>
            {location.activities.map((name) => <li key={name} className="rounded-full bg-mist px-2.5 py-1 text-xs font-semibold text-ink">{name}</li>)}
            {more > 0 && <li className="rounded-full px-2.5 py-1 text-xs font-semibold text-teal-strong ring-1 ring-line">{location.activities.length ? `+${more} more` : `${more} ${more === 1 ? 'activity' : 'activities'}`}</li>}
          </ul>
        )}
        <div className="mt-auto pt-5">
          <div className="flex items-center justify-between gap-3 border-t border-mist pt-4">
            {location.price ? <p className="text-xs text-slate">From <span className="font-display text-xl font-bold text-ink">{formatPrice(location.price)}</span> / person</p> : <span className="text-sm font-semibold text-slate">{operating ? 'Price on request' : 'Dates to be confirmed'}</span>}
            <a href={location.actionHref} aria-label={operating ? `Book ${location.name}` : `Get notified about ${location.name}`} className={`relative z-10 inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-sand px-4 text-xs font-extrabold uppercase tracking-[0.1em] text-ink transition hover:bg-ink hover:text-white ${focusRing}`}>{operating ? 'Book now' : 'Notify me'} <ArrowRight className="size-4" aria-hidden /></a>
          </div>
        </div>
      </div>
      {/* Covers the whole card, below the Book button, so a click anywhere else opens the location. */}
      <a href={location.href} aria-label={location.name} className="absolute inset-0 z-[1] rounded-3xl focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-teal" />
    </Reveal>
  )
}
