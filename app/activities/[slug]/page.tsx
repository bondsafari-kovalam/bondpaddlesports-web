import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import {
  ActivityBookingPanel,
  ActivityCrossSell,
  ActivityDetailHero,
  ActivityExperience,
  ActivityFAQ,
  ActivityFinalCTA,
  ActivityGallery,
  ActivityInclusions,
  ActivityInformationGrid,
  ActivityLocationList,
  ActivityMobileCTA,
  ActivityNextSteps,
  ActivityOverview,
  ActivityReviews,
  ActivitySafetySection,
  RelatedActivities,
} from '@/components/activities/activity-detail'
import { NotifyMeProvider } from '@/components/locations/notify-me'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'
import { activities, activityHref, getActivity as getBuiltInActivity, withCover, type Activity } from '@/lib/activities'
import { SITE_NAME, SITE_URL } from '@/lib/site'
import { toActivity } from '@/lib/mappers/activity.mapper'
import { activityService, getActivityCovers, getActivityDetail, getActivityOfferings } from '@/services/activity.service'

type Props = { params: Promise<{ slug: string }> }

// Activities come from the Admin Panel (merged with the built-in catalogue): known slugs are prerendered, new ones
// render on first visit, and pages refresh at most once a minute (image URLs are presigned for an hour).
export const dynamicParams = true
export const revalidate = 60

/**
 * The activity for this slug: admin-panel data (GET /activities/{slug}) over the built-in entry, with the locations
 * that offer it. If the API is unreachable the built-in entry is shown with its admin cover, if any.
 */
const getActivity = cache(async (slug: string): Promise<Activity | undefined> => {
  const base = getBuiltInActivity(slug)
  let api: Awaited<ReturnType<typeof getActivityDetail>> | undefined
  try {
    api = await getActivityDetail(slug)
  } catch (error) {
    console.error(`[activities] GET /activities/${slug} failed; using the built-in entry:`, error)
  }
  if (!api) return base && withCover(base, await getActivityCovers())
  const activity = toActivity(api, base)
  const offerings = await getActivityOfferings(slug)
  // Real offerings from the admin panel replace the built-in preview pairings; planned ones are kept.
  return offerings?.length ? { ...activity, offerings: [...offerings, ...activity.offerings.filter((o) => o.source === 'planned')] } : activity
})

export async function generateStaticParams() {
  const slugs = new Set(activities.map((activity) => activity.slug))
  try {
    for (const activity of await activityService.listAll()) slugs.add(activity.slug)
  } catch (error) {
    // API unreachable at build time: admin-only activities render on demand instead.
    console.error('[activities] generateStaticParams: GET /activities failed:', error)
  }
  return [...slugs].map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const activity = await getActivity((await params).slug)
  if (!activity) return {}
  const title = activity.seo?.title ?? `${activity.name} in Kerala | ${SITE_NAME}`
  const description = activity.seo?.description ?? `${activity.summary} ${activity.name} with ${SITE_NAME}: see where it runs, what to expect and how to book.`
  const url = activityHref(activity)
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: 'website',
      images: activity.image && !activity.image.illustrative ? [{ url: activity.image.src, alt: activity.image.alt }] : undefined,
    },
  }
}

// Breadcrumbs only: no verified price, duration or availability exists yet for richer schema.
function breadcrumbs(activity: Activity) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Activities', item: `${SITE_URL}/activities` },
      { '@type': 'ListItem', position: 3, name: activity.name, item: `${SITE_URL}${activityHref(activity)}` },
    ],
  }
}

export default async function ActivityPage({ params }: Props) {
  const activity = await getActivity((await params).slug)
  if (!activity) notFound()
  const covers = await getActivityCovers()

  return (
    <NotifyMeProvider>
      <main className="min-h-screen overflow-hidden bg-paper text-ink">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs(activity)) }} />
        <SiteHeader />
        <ActivityDetailHero activity={activity} />

        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 lg:grid-cols-[1fr_400px] lg:gap-14 lg:px-8 lg:py-24">
          <div className="min-w-0 space-y-16">
            <ActivityOverview activity={activity} />
            <ActivityInformationGrid activity={activity} />
            <ActivityExperience activity={activity} />
            <ActivityInclusions activity={activity} />
            <ActivitySafetySection activity={activity} />
            <ActivityLocationList activity={activity} />
          </div>
          <aside className="lg:sticky lg:top-6 lg:self-start" aria-label="Booking">
            <ActivityBookingPanel activity={activity} />
          </aside>
        </div>

        <div className="mx-auto max-w-7xl space-y-16 px-5 pb-20 lg:px-8 lg:pb-28">
          <ActivityCrossSell activity={activity} />
          <ActivityNextSteps activity={activity} />
          <ActivityGallery activity={activity} />
          <ActivityReviews activity={activity} />
          <ActivityFAQ activity={activity} />
          <RelatedActivities activity={activity} covers={covers} />
        </div>

        <ActivityFinalCTA />
        <SiteFooter />
        <ActivityMobileCTA activity={activity} />
      </main>
    </NotifyMeProvider>
  )
}
