import type { MetadataRoute } from 'next'
import { SHOP_CATEGORIES, categoryHref, productHref, products } from '@/lib/shop'
import { activities } from '@/lib/activities'
import { locationService } from '@/services/location.service'
import { activityService } from '@/services/activity.service'
import { getCourseSlugs } from '@/services/academy.service'
import { SITE_URL } from '@/lib/site'

// Location pages come from the API, so the sitemap refreshes with them.
export const revalidate = 3600

async function locationEntries(): Promise<MetadataRoute.Sitemap> {
  try {
    return (await locationService.listAll())
      .filter((location) => location.hasDetailPage)
      .map((location) => ({
        url: `${SITE_URL}/locations/${location.slug}`,
        changeFrequency: 'weekly' as const,
        priority: location.operatingStatus === 'operating' ? 0.8 : 0.6,
      }))
  } catch (error) {
    console.error('[sitemap] GET /locations failed; location pages left out:', error)
    return []
  }
}

/** The Admin Panel's activities; the built-in ones only while the API is unreachable. */
async function activitySlugs(): Promise<string[]> {
  try {
    return (await activityService.listAll()).map((activity) => activity.slug)
  } catch (error) {
    console.error('[sitemap] GET /activities failed; listing the built-in activities:', error)
    return activities.map((activity) => activity.slug)
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/locations`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/activities`, changeFrequency: 'weekly', priority: 0.9 },
    ...['', '/courses', '/qualification-pathway', '/calendar', '/careers', '/certificate-check'].map((path) => ({ url: `${SITE_URL}/academy${path}`, changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...(await getCourseSlugs()).map((slug) => ({ url: `${SITE_URL}/academy/courses/${slug}`, changeFrequency: 'weekly' as const, priority: 0.7 })),
    { url: `${SITE_URL}/safety-responsible-tourism`, changeFrequency: 'monthly' as const, priority: 0.7 },
    { url: `${SITE_URL}/contact`, changeFrequency: 'monthly' as const, priority: 0.7 },
    { url: `${SITE_URL}/gallery-reviews`, changeFrequency: 'monthly' as const, priority: 0.6 },
    { url: `${SITE_URL}/about`, changeFrequency: 'monthly' as const, priority: 0.7 },
    { url: `${SITE_URL}/groups-corporate`, changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: `${SITE_URL}/book`, changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: `${SITE_URL}/membership`, changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: `${SITE_URL}/shop`, changeFrequency: 'weekly' as const, priority: 0.8 },
    ...SHOP_CATEGORIES.map((category) => ({ url: `${SITE_URL}${categoryHref(category.id)}`, changeFrequency: 'weekly' as const, priority: 0.6 })),
    ...products.map((item) => ({ url: `${SITE_URL}${productHref(item)}`, changeFrequency: 'weekly' as const, priority: 0.6 })),
    ...(await activitySlugs()).map((slug) => ({ url: `${SITE_URL}/activities/${slug}`, changeFrequency: 'weekly' as const, priority: 0.7 })),
    ...(await locationEntries()),
  ]
}
