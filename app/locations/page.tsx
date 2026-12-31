import type { Metadata } from 'next'
import { MuzirisShowcase } from '@/components/locations/muziris-showcase'
import type { DirectoryOffer } from '@/components/locations/location-directory-card'
import { LocationsExplorer } from '@/components/locations/locations-explorer'
import { LocationsInfoSections } from '@/components/locations/locations-info-sections'
import { NotifyMeProvider } from '@/components/locations/notify-me'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'
import { formatDuration } from '@/lib/activities'
import { toLocation, toLocationOffer } from '@/lib/mappers/location.mapper'
import { locationService } from '@/services/location.service'
import type { LocationSummary } from '@/types/location'
import { LOCATIONS_ERROR, LocationsStoreProvider, type LocationsInit } from '@/store/locations.store'

const description = 'Find your place on the water. Explore Bond Safari Paddle Sports locations across Kerala — backwaters operating now, coastal openings planned and the destinations ahead.'

export const metadata: Metadata = {
  title: 'Locations | Bond Safari Paddle Sports',
  description,
  alternates: { canonical: '/locations' },
  openGraph: { title: 'Locations | Bond Safari Paddle Sports', description, url: '/locations', type: 'website' },
}

// Locations come from the Admin Panel; the page refreshes from the API at most once a minute.
export const revalidate = 60

// Individual paddling, listed before the group programmes.
const PADDLING_TYPES = ['kayaking', 'canoeing', 'stand_up_paddling']

type Directory = LocationsInit & { offers: Record<string, DirectoryOffer[]> }

/** The list row plus what only the location's own endpoints send: opening hours, and its activities with prices. */
async function loadLocation(row: LocationSummary) {
  const [detail, rows] = await Promise.all([
    locationService.getBySlug(row.slug).catch((error) => { console.error(`[locations] GET /locations/${row.slug} failed:`, error); return null }),
    row.activityCount === 0 ? [] : locationService.getActivities(row.slug).catch((error) => { console.error(`[locations] GET /locations/${row.slug}/activities failed:`, error); return null }),
  ])
  const location = toLocation(detail ?? row)
  if (!rows) return { location, offers: undefined }
  // Individual paddling first, then group programmes; otherwise the admin's order.
  const isPaddling = (item: (typeof rows)[number]) => Number(PADDLING_TYPES.includes(item.activity.activityType ?? ''))
  const offers = [...rows]
    .sort((a, b) => isPaddling(b) - isPaddling(a))
    .map((item) => toLocationOffer(row.slug, item))
    .map(({ activity, price }): DirectoryOffer => ({
      slug: activity.slug,
      name: activity.name,
      image: activity.image?.src,
      price,
      duration: activity.durationMinutes ? formatDuration(activity.durationMinutes) : undefined,
    }))
  return { location, offers }
}

/** GET /locations in the recommended order. A failure still renders the page: the directory shows a retry. */
async function loadLocations(): Promise<Directory> {
  try {
    const rows = await locationService.listDirectory()
    const loaded = await Promise.all(rows.map(loadLocation))
    return {
      locations: loaded.map(({ location }) => location),
      offers: Object.fromEntries(loaded.flatMap(({ location, offers }) => (offers ? [[location.slug, offers]] : []))),
      error: null,
    }
  } catch (error) {
    console.error('[locations] GET /locations failed:', error)
    return { locations: [], offers: {}, error: LOCATIONS_ERROR }
  }
}

export default async function LocationsPage() {
  const { offers, ...initial } = await loadLocations()
  return (
    <LocationsStoreProvider initial={initial}>
    <NotifyMeProvider>
      <main className="min-h-screen overflow-x-clip bg-paper text-ink">
        <SiteHeader />
        <LocationsExplorer offers={offers} />
        <MuzirisShowcase />
        <LocationsInfoSections />
        <SiteFooter />
      </main>
    </NotifyMeProvider>
    </LocationsStoreProvider>
  )
}
