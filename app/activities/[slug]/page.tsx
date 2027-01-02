import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { cache } from 'react'
import {
  ActivityBookingPanel,
  ActivityCancellation,
  ActivityDetailHero,
  ActivityExperience,
  ActivityFAQ,
  ActivityFacts,
  ActivityFinalCTA,
  ActivityGallery,
  ActivityInclusions,
  ActivityLocationList,
  ActivityMobileCTA,
  ActivityNextSteps,
  ActivityOptions,
  ActivityOverview,
  ActivityPreparation,
  ActivitySafetySection,
  RelatedActivities,
} from '@/components/activities/activity-detail'
import { NotifyMeProvider } from '@/components/locations/notify-me'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'
import { ADMIN_SLUGS, activities, activityHref, getActivity as getBuiltInActivity, withCover, type Activity } from '@/lib/activities'
import { SITE_NAME, SITE_URL } from '@/lib/site'
import { activityService, getActivityCovers, getActivityDetail, getRelatedActivities, toActivityWithOfferings } from '@/services/activity.service'

type Props = { params: Promise<{ slug: string }> }

// Activities come from the Admin Panel (merged with the built-in catalogue): known slugs are prerendered, new ones
// render on first visit, and pages refresh at most once a minute (image URLs are presigned for an hour).
export const dynamicParams = true
export const revalidate = 60

async function isPublished(slug: string) {
  try {
    return !!(await getActivityDetail(slug))
  } catch {
    return false
  }
}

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
  if (api === null && ADMIN_SLUGS[slug] && (await isPublished(ADMIN_SLUGS[slug]))) redirect(`/activities/${ADMIN_SLUGS[slug]}`)
  if (!api) return base && withCover(base, await getActivityCovers())
  // Where it runs: one GET /activities/{slug}/locations call; those offerings replace the built-in preview pairings.
  return toActivityWithOfferings(api)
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
  const related = await getRelatedActivities(activity)

  return (
    <NotifyMeProvider>
      <main className="min-h-screen overflow-x-clip bg-paper text-ink">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs(activity)).replace(/</g, '\\u003c') }} />
        <SiteHeader />
        <ActivityDetailHero activity={activity} />

        <ActivityFacts activity={activity} />

        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 lg:grid-cols-[1fr_380px] lg:gap-14 lg:px-8 lg:py-20">
          <div className="min-w-0 space-y-16">
            <ActivityOverview activity={activity} />
            <ActivityOptions activity={activity} />
            <ActivityExperience activity={activity} />
            <ActivityInclusions activity={activity} />
            <ActivityPreparation activity={activity} />
            <ActivitySafetySection activity={activity} />
            <ActivityLocationList activity={activity} />
            <ActivityCancellation activity={activity} />
            <ActivityFAQ activity={activity} />
          </div>
          {/* z-10: the open calendar can reach past this column, over the cards that follow. */}
          <aside className="lg:sticky lg:top-28 lg:z-10 lg:self-start" aria-label="Booking">
            <ActivityBookingPanel activity={activity} />
          </aside>
        </div>

        <div className="mx-auto max-w-7xl space-y-16 px-5 pb-20 lg:px-8 lg:pb-28">
          <ActivityGallery activity={activity} />
          <RelatedActivities related={related} />
          <ActivityNextSteps activity={activity} />
        </div>

        <ActivityFinalCTA />
        <SiteFooter />
        <ActivityMobileCTA activity={activity} />
      </main>
    </NotifyMeProvider>
  )
}
