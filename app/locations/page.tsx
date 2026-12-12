import type { Metadata } from 'next'
import { MuzirisShowcase } from '@/components/locations/muziris-showcase'
import { LocationsExplorer } from '@/components/locations/locations-explorer'
import { LocationsInfoSections } from '@/components/locations/locations-info-sections'
import { NotifyMeProvider } from '@/components/locations/notify-me'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'
import { toLocation } from '@/lib/mappers/location.mapper'
import { locationService } from '@/services/location.service'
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

/** GET /locations in the recommended order. A failure still renders the page: the directory shows a retry. */
async function loadLocations(): Promise<LocationsInit> {
  try {
    const rows = await locationService.listDirectory()
    return { locations: rows.map(toLocation), error: null }
  } catch (error) {
    console.error('[locations] GET /locations failed:', error)
    return { locations: [], error: LOCATIONS_ERROR }
  }
}

export default async function LocationsPage() {
  const initial = await loadLocations()
  return (
    <LocationsStoreProvider initial={initial}>
    <NotifyMeProvider>
      <main className="min-h-screen overflow-x-clip bg-paper text-ink">
        <SiteHeader />
        <LocationsExplorer />
        <MuzirisShowcase />
        <LocationsInfoSections />
        <SiteFooter />
      </main>
    </NotifyMeProvider>
    </LocationsStoreProvider>
  )
}
