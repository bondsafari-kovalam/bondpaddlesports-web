import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { LocationBookingPanel } from '@/components/locations/location-booking-panel'
import { LocationCard } from '@/components/locations/location-card'
import {
  LocationActivityList,
  LocationDetailHero,
  LocationGallery,
  LocationGettingThere,
  LocationMobileCTA,
  LocationOverview,
  LocationRelatedExperiences,
  LocationReviews,
  LocationTourFilm,
  LocationVisitorInformation,
} from '@/components/locations/location-detail'
import { NotifyMeProvider } from '@/components/locations/notify-me'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'
import { bookingHref } from '@/lib/group-booking'
import { STATUS_LABELS, locationHref, type Location } from '@/lib/locations'
import { toLocation, toLocationOffer } from '@/lib/mappers/location.mapper'
import { getActivityCovers } from '@/services/activity.service'
import { getLocationDetail, locationService } from '@/services/location.service'
import type { LocationDetail } from '@/types/location'
import { SITE_NAME, SITE_URL } from '@/lib/site'
import { RevealGroup, RevealLines } from '@/components/motion/reveal'
import Link from 'next/link'

type Props = { params: Promise<{ slug: string }> }

// Locations come from the Admin Panel: known slugs are prerendered, new ones render on first visit,
// and every page refreshes from the API at most once a minute.
export const revalidate = 60
export const dynamicParams = true

export async function generateStaticParams() {
  try {
    const all = await locationService.listAll()
    return all.filter((location) => location.hasDetailPage).map((location) => ({ slug: location.slug }))
  } catch (error) {
    // API unreachable at build time: pages are rendered on demand instead.
    console.error('[locations] generateStaticParams: GET /locations failed:', error)
    return []
  }
}

/** The location for this slug, or a 404 when the API doesn't have it or it has no detail page. */
async function loadLocation(slug: string) {
  const detail = await getLocationDetail(slug)
  if (!detail || !detail.hasDetailPage) notFound()
  return detail
}

// The two lists below are secondary: if they fail, the page still renders without them.
async function loadOffers(slug: string) {
  try {
    const rows = await locationService.getActivities(slug)
    const offers = rows.map((row) => toLocationOffer(slug, row))
    // No cover marked in the admin panel: fall back to the activity's first uploaded image.
    if (offers.every((offer) => offer.activity.image)) return offers
    const covers = await getActivityCovers()
    return offers.map((offer) => (offer.activity.image || !covers[offer.activity.slug] ? offer : { ...offer, activity: { ...offer.activity, image: covers[offer.activity.slug] } }))
  } catch (error) {
    console.error(`[locations] GET /locations/${slug}/activities failed:`, error)
    return []
  }
}

async function loadOtherLocations(slug: string) {
  try {
    return (await locationService.listAll()).filter((other) => other.hasDetailPage && other.slug !== slug).map(toLocation)
  } catch (error) {
    console.error('[locations] GET /locations failed:', error)
    return []
  }
}

function metaDescription(location: Location) {
  const status = location.status === 'operating' ? `Operating now${location.operatingSince ? ' since ' + new Date(location.operatingSince).getFullYear() : ''}` : `${STATUS_LABELS[location.status]}: ${location.plannedOpening ?? 'dates to be confirmed'}`
  return `${location.name}, ${location.context} — ${location.waterTypes.join(' & ') || 'paddlesports'} with ${SITE_NAME}. ${status}.`
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const detail: LocationDetail = await loadLocation((await params).slug)
  const location = toLocation(detail)
  // The admin's SEO fields win; otherwise the same title and description as before.
  const title = detail.metaTitle?.trim() || `${location.name} | ${SITE_NAME}`
  const description = detail.metaDescription?.trim() || metaDescription(location)
  const url = locationHref(location)
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: 'website',
      images: location.image && !location.image.illustrative ? [{ url: location.image.src, alt: location.image.alt }] : undefined,
    },
  }
}

// Only verified facts go into structured data; planned locations get breadcrumbs only.
function structuredData(location: Location) {
  const url = `${SITE_URL}${locationHref(location)}`
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Locations', item: `${SITE_URL}/locations` },
      { '@type': 'ListItem', position: 3, name: location.name, item: url },
    ],
  }
  if (location.status !== 'operating') return [breadcrumb]
  return [
    breadcrumb,
    {
      '@context': 'https://schema.org',
      '@type': 'TouristAttraction',
      name: `${SITE_NAME} — ${location.name}`,
      url,
      address: { '@type': 'PostalAddress', addressLocality: location.context.split(',')[0], addressRegion: 'Kerala', addressCountry: 'IN' },
    },
  ]
}

export default async function LocationPage({ params }: Props) {
  const { slug } = await params
  const location = toLocation(await loadLocation(slug))
  const [offers, others] = await Promise.all([loadOffers(slug), loadOtherLocations(slug)])

  return (
    <NotifyMeProvider>
      <main className="min-h-screen overflow-x-clip bg-paper text-ink">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(location)).replace(/</g, '\\u003c') }} />
        <SiteHeader bookHref={location.status === 'operating' ? bookingHref({ location: location.slug }) : undefined} />
        <LocationDetailHero location={location} />

        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 lg:grid-cols-[1fr_400px] lg:gap-14 lg:px-8 lg:pt-24">
          <div className="min-w-0 space-y-16">
            <LocationOverview location={location} />
            <LocationTourFilm location={location} />
          </div>
          {/* z-10: the open calendar can reach past this column, over the cards that follow. */}
          <aside className="lg:sticky lg:top-28 lg:z-10 lg:self-start" aria-label="Booking">
            <LocationBookingPanel location={location} />
          </aside>
        </div>

        <div className="mx-auto max-w-7xl space-y-16 px-5 pb-20 lg:px-8 lg:pb-28">
          <LocationActivityList location={location} offers={offers} />
          <LocationVisitorInformation location={location} />
          <LocationGettingThere location={location} />
          <LocationGallery location={location} />
          <LocationReviews location={location} />
          <LocationRelatedExperiences location={location} />
        </div>

        {others.length > 0 && <section className="bg-mist px-5 py-20 lg:px-8" aria-labelledby="more-locations">
          <div className="mx-auto max-w-7xl">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div><p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">Keep exploring</p><h2 id="more-locations" className="mt-3 font-display text-3xl font-black sm:text-4xl"><RevealLines>More places to paddle</RevealLines></h2></div>
              <Link href="/locations" className="text-sm font-bold text-teal">All locations →</Link>
            </div>
            <RevealGroup className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{others.map((other) => <LocationCard key={other.slug} location={other} />)}</RevealGroup>
          </div>
        </section>}

        <SiteFooter />
        <LocationMobileCTA location={location} />
      </main>
    </NotifyMeProvider>
  )
}
