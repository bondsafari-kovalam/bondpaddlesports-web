import { cache } from 'react'
import { ApiError, api } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import type { ActivityCovers, Offering } from '@/lib/activities'
import type { LocationImage } from '@/lib/locations'
import { toActivityOffering } from '@/lib/mappers/activity.mapper'
import { locationService } from '@/services/location.service'
import type { ApiActivity } from '@/types/activity'
import type { ApiPaged, ApiSuccess } from '@/types/api'
import type { ApiImage } from '@/types/location'

/** Largest page the API serves; enough for every activity on one request. */
const ALL = 100

/** Public activities: GET /activities, GET /activities/{slug}. */
export const activityService = {
  listAll: async () => {
    const { data } = await api.get<ApiPaged<ApiActivity>>(endpoints.activities.list(), { params: { limit: ALL } })
    return data.data
  },

  getBySlug: async (slug: string) => {
    const { data } = await api.get<ApiSuccess<ApiActivity>>(endpoints.activities.detail(slug))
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

/**
 * Where an activity runs, from the admin panel: every published location that offers it, with that location's
 * price and duration. Resolves to null when the API is unreachable so the page can keep its built-in pairings.
 */
export const getActivityOfferings = cache(async (slug: string): Promise<Offering[] | null> => {
  try {
    const all = await locationService.listAll()
    const offers = await Promise.all(
      all.map(async (location) => {
        const row = (await locationService.getActivities(location.slug)).find((item) => item.activity.slug === slug)
        return row ? toActivityOffering(location, row) : undefined
      }),
    )
    return offers.filter((offer): offer is Offering => !!offer)
  } catch (error) {
    console.error(`[activities] offerings for ${slug} unavailable:`, error)
    return null
  }
})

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
