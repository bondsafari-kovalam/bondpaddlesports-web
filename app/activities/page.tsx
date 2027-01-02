import type { Metadata } from 'next'
import { ActivitiesExplorer } from '@/components/activities/activities-explorer'
import { SchoolsSection } from '@/components/activities/schools-section'
import { ActivityFinalCTA } from '@/components/activities/activity-detail'
import { NotifyMeProvider } from '@/components/locations/notify-me'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'
import { FALLBACK_DIRECTORY, getActivityDirectory } from '@/services/activity.service'
import { ActivitiesStoreProvider, type ActivitiesInit } from '@/store/activities.store'

const description = 'Kayaking, canoeing, stand-up paddleboarding and more. Find your rhythm on the water with Bond Safari Paddle Sports in Kerala, and see which locations offer each experience.'

export const metadata: Metadata = {
  title: 'Activities | Bond Safari Paddle Sports',
  description,
  alternates: { canonical: '/activities' },
  openGraph: { title: 'Activities | Bond Safari Paddle Sports', description, url: '/activities', type: 'website' },
}

// Activities come from the admin panel; their image URLs are presigned for an hour.
export const revalidate = 60

/** The admin panel's list in recommended order, or the built-in catalogue (with a notice and retry) if the API fails. */
async function loadActivities(): Promise<ActivitiesInit> {
  try {
    return { ...(await getActivityDirectory()), source: 'api' }
  } catch (error) {
    console.error('[activities] loading the activity list failed; showing the built-in catalogue:', error)
    return { ...FALLBACK_DIRECTORY, source: 'fallback' }
  }
}

export default async function ActivitiesPage() {
  const initial = await loadActivities()
  return (
    <ActivitiesStoreProvider initial={initial}>
      <NotifyMeProvider>
        <main className="min-h-screen overflow-x-clip bg-paper text-ink">
          <SiteHeader />
          <ActivitiesExplorer />
          <SchoolsSection />
          <ActivityFinalCTA bookHref="/locations" />
          <SiteFooter />
        </main>
      </NotifyMeProvider>
    </ActivitiesStoreProvider>
  )
}
