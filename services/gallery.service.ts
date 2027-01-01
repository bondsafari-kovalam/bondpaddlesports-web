import { cache } from 'react'
import { activities as builtInActivities } from '@/lib/activities'
import { api } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import type { GalleryItem } from '@/lib/gallery'
import { locations as builtInLocations, type Location } from '@/lib/locations'
import { toGalleryItems } from '@/lib/mappers/gallery.mapper'
import { toLocation } from '@/lib/mappers/location.mapper'
import { activityService } from '@/services/activity.service'
import { locationService } from '@/services/location.service'
import type { ApiSuccess } from '@/types/api'
import type { ApiGalleryPhoto } from '@/types/gallery'

export type GalleryResult = { ok: true; items: GalleryItem[] } | { ok: false }

/**
 * GET /gallery: every published photo, in the order set in Admin → Gallery. Called on the server while rendering.
 * Uploaded photos have presigned URLs that expire after about an hour, so the page revalidates well within that.
 * Never throws: an unreachable API gives `{ ok: false }` and the page shows its error state, not an empty gallery.
 */
export async function getGalleryPhotos(): Promise<GalleryResult> {
  try {
    const { data } = await api.get<ApiSuccess<ApiGalleryPhoto[]>>(endpoints.gallery.list())
    return { ok: true, items: toGalleryItems(data.data) }
  } catch (error) {
    console.error('Gallery photos unavailable.', error)
    return { ok: false }
  }
}

/**
 * Every published location in the Admin Panel's recommended order (GET /locations), once per request: the location
 * tiles, the place named under a photo and the feedback form's options. Falls back to the built-in list if the API
 * is unreachable, like the rest of the site.
 */
export const getGalleryLocations = cache(async (): Promise<Location[]> => {
  try {
    return (await locationService.listDirectory()).map(toLocation)
  } catch (error) {
    console.error('[gallery] GET /locations failed; using the built-in locations:', error)
    return builtInLocations
  }
})

/** The API's limit for `experience` on POST /enquiries/feedback. */
const MAX_EXPERIENCE = 150

/** "Activity or location" choices on the feedback form: operating locations, then published activities. */
export async function getFeedbackOptions(): Promise<string[]> {
  const [locations, activities] = await Promise.all([
    getGalleryLocations(),
    activityService.listDirectory().then(
      (rows) => rows.map((row) => row.name),
      (error) => {
        console.error('[gallery] GET /activities failed; using the built-in activities:', error)
        return builtInActivities.filter((activity) => activity.featured).map((activity) => activity.name)
      },
    ),
  ])
  const names = [
    ...locations.filter((location) => location.status === 'operating').map((location) => location.name),
    ...activities,
    'Academy',
    'Group or corporate experience',
  ]
  return [...new Set(names)].filter((name) => name.length <= MAX_EXPERIENCE)
}
