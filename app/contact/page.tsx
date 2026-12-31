import type { Metadata } from 'next'
import { ContactChannels, ContactFaqs, ContactHero, ContactMain } from '@/components/contact/contact-sections'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'
import type { Location } from '@/lib/locations'
import { toLocation } from '@/lib/mappers/location.mapper'
import { locationService } from '@/services/location.service'

const description = 'Contact Bond Safari Paddle Sports for paddling experiences, location information, Academy courses, memberships, and group enquiries in Kerala.'

export const metadata: Metadata = {
  title: 'Contact Bond Safari Paddle Sports | Kerala',
  description,
  alternates: { canonical: '/contact' },
  openGraph: { title: 'Contact Bond Safari Paddle Sports', description, url: '/contact', type: 'website' },
}

// Locations come from the admin panel.
export const revalidate = 60

/** Without the API the page still works: only the locations are left out. */
async function loadLocations(): Promise<Location[]> {
  try {
    return (await locationService.listDirectory()).map(toLocation)
  } catch (error) {
    console.error('[contact] GET /locations failed:', error)
    return []
  }
}

export default async function ContactPage() {
  const locations = await loadLocations()
  return (
    <main className="min-h-screen overflow-x-clip bg-paper text-ink">
      <SiteHeader />
      <ContactHero />
      <ContactChannels />
      <ContactMain locations={locations} />
      <ContactFaqs />
      <SiteFooter />
    </main>
  )
}
