import { cache } from 'react'
import { ApiError, api } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import { ACTIVITY_CATEGORIES, activities as builtInActivities, getActivity as getBuiltInActivity, withCover, type Activity, type ActivityCovers, type Offering } from '@/lib/activities'
import type { LocationImage } from '@/lib/locations'
import { toActivity, toActivityLocationOffering } from '@/lib/mappers/activity.mapper'
import type { ActivityQuery, ApiActivity, ApiActivityCategory, ApiActivityLocation } from '@/types/activity'
import type { ApiPaged, ApiSuccess } from '@/types/api'
import type { ApiImage } from '@/types/location'

/** Largest page the API serves; enough for every activity on one request. */
const ALL = 100

/** Public activities: GET /activities, GET /activities/{slug}, GET /activities/{slug}/locations, GET /activity-categories. */
export const activityService = {
  list: async (query: ActivityQuery = {}) => {
    const { data } = await api.get<ApiPaged<ApiActivity>>(endpoints.activities.list(), { params: query })
    return data.data
  },

  listAll: () => activityService.list({ limit: ALL }),

  /** The /activities directory: every published activity in the Admin Panel's recommended order. */
  listDirectory: () => activityService.list({ page: 1, limit: ALL, sort: 'recommended', order: 'asc' }),

  getBySlug: async (slug: string) => {
    const { data } = await api.get<ApiSuccess<ApiActivity>>(endpoints.activities.detail(slug))
    return data.data
  },

  /** Published locations that offer the activity, with each location's price and duration (one request). */
  getLocations: async (slug: string) => {
    const { data } = await api.get<ApiSuccess<ApiActivityLocation[]>>(endpoints.activities.locations(slug))
    return data.data
  },

  listCategories: async () => {
    const { data } = await api.get<ApiSuccess<ApiActivityCategory[]>>(endpoints.activityCategories.list())
    return data.data
  },
}

/**
 * GET /activities/{slug} once per request, shared by generateMetadata and the page.
 * Resolves to null when the API doesn't have it (not published); other failures throw.
 */
export const getActivityDetail = cache(async (slug: string) => {
  try {
    return await activityService.getBySlug(slug)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
})

/** API offerings replace the built-in preview pairings; planned (roadmap) pairings are kept. */
function withOfferings(activity: Activity, offerings: Offering[]): Activity {
  return { ...activity, offerings: [...offerings, ...activity.offerings.filter((offering) => offering.source === 'planned')] }
}

/**
 * Where an activity runs, from the admin panel (GET /activities/{slug}/locations). Prices are left out when the
 * activity shows a price label instead. Resolves to null when the API is unreachable so the page can keep its
 * built-in pairings.
 */
export const getActivityOfferings = cache(async (slug: string, priceLabel: string | null): Promise<Offering[] | null> => {
  try {
    return (await activityService.getLocations(slug)).map((row) => toActivityLocationOffering(row, { priceLabel }))
  } catch (error) {
    console.error(`[activities] GET /activities/${slug}/locations failed:`, error)
    return null
  }
})

/** The detail page's activity: admin-panel data over the built-in entry, with where it runs. */
export async function toActivityWithOfferings(api: ApiActivity): Promise<Activity> {
  const activity = toActivity(api, getBuiltInActivity(api.slug))
  const offerings = await getActivityOfferings(api.slug, api.priceLabel)
  return offerings ? withOfferings(activity, offerings) : activity
}

export type ActivityDirectory = {
  activities: Activity[]
  /** Activity type filter values: admin categories that have activities. */
  categories: string[]
}

/**
 * The built-in catalogue, the same data the site falls back to everywhere else when the API is unreachable.
 * Shown on /activities with a notice and a retry until the admin-panel list loads.
 */
export const FALLBACK_DIRECTORY: ActivityDirectory = { activities: builtInActivities, categories: ACTIVITY_CATEGORIES }

/**
 * Everything /activities needs, in the Admin Panel's recommended order: GET /activities, GET /activity-categories
 * and, per activity, GET /activities/{slug}/locations. GET /activities/{slug} is called only for an activity
 * without a cover, to use its first uploaded image. Any failure of the list or of a location lookup throws, so the
 * caller shows the fallback instead of a half-filled page; categories alone fail soft.
 */
export async function getActivityDirectory(): Promise<ActivityDirectory> {
  const [rows, categories] = await Promise.all([
    activityService.listDirectory(),
    activityService.listCategories().catch((error) => {
      console.error('[activities] GET /activity-categories failed; using the activities’ own categories:', error)
      return null
    }),
  ])
  const activities = await Promise.all(
    rows.map(async (row) => {
      const api = row.featuredImage?.url ? row : ((await getActivityDetail(row.slug).catch(() => null)) ?? row)
      const offerings = (await activityService.getLocations(row.slug)).map((location) => toActivityLocationOffering(location, row))
      return withOfferings(toActivity(api, getBuiltInActivity(row.slug)), offerings)
    }),
  )
  const used = new Set(activities.map((activity) => activity.category as string))
  const fromApi = categories?.filter((category) => category.activityCount > 0 && used.has(category.name)).map((category) => category.name)
  return { activities, categories: fromApi?.length ? fromApi : [...used] }
}

const toCover = (image: ApiImage | null | undefined, name: string): LocationImage | undefined =>
  image?.url ? { src: image.url, alt: image.altText?.trim() || name } : undefined

/** No cover chosen yet: the activity's first uploaded image (GET /activities/{slug} lists them in admin order). */
async function firstUploadedImage(activity: ApiActivity) {
  try {
    const detail = await getActivityDetail(activity.slug)
    return toCover(detail?.images?.find((image) => image.url), activity.name)
  } catch {
    return undefined
  }
}

/**
 * Cover images keyed by slug, once per request: the image an admin marked as cover (the API's "featured" image),
 * else the activity's first uploaded image. Fails soft: if the API is unreachable pages keep their built-in images.
 * Image URLs are presigned and expire after an hour, so pages using this revalidate well within that.
 */
export const getActivityCovers = cache(async (): Promise<ActivityCovers> => {
  try {
    const entries = await Promise.all(
      (await activityService.listAll()).map(
        async (activity) => [activity.slug, toCover(activity.featuredImage, activity.name) ?? (await firstUploadedImage(activity))] as const,
      ),
    )
    return Object.fromEntries(entries.filter((entry): entry is [string, LocationImage] => !!entry[1]))
  } catch (error) {
    console.error('Activity covers unavailable; using built-in images.', error)
    return {}
  }
})

const RELATED_LIMIT = 3

/**
 * Other published activities to show under an activity: the ones the admin linked (profile `related`), then those of
 * the same type, then the recommended order. If the API is unreachable, the built-in pairings with their covers.
 */
export async function getRelatedActivities(activity: Activity): Promise<Activity[]> {
  try {
    const rows = await activityService.listDirectory()
    const type = rows.find((row) => row.slug === activity.slug)?.activityType
    const rank = (row: ApiActivity) => {
      const linked = activity.related.indexOf(row.slug)
      return linked >= 0 ? linked : activity.related.length + (row.activityType === type ? 0 : 1)
    }
    return rows
      .filter((row) => row.slug !== activity.slug)
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, RELATED_LIMIT)
      // Where each one runs isn't looked up here, so the card leaves out locations and status.
      .map((row) => ({ ...toActivity(row, getBuiltInActivity(row.slug)), offerings: [] }))
  } catch (error) {
    console.error('[activities] related activities: GET /activities failed; using the built-in pairings:', error)
    const covers = await getActivityCovers()
    return activity.related.flatMap((slug) => getBuiltInActivity(slug) ?? []).map((item) => withCover(item, covers))
  }
}
