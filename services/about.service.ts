import { fallbackAboutActivities, fallbackAboutLocations, pickAboutActivities, pickAboutLocations } from '@/lib/about'
import { getActivity as getBuiltInActivity, type Activity } from '@/lib/activities'
import type { Location } from '@/lib/locations'
import { toActivity } from '@/lib/mappers/activity.mapper'
import { toLocation } from '@/lib/mappers/location.mapper'
import { activityService } from '@/services/activity.service'
import { locationService } from '@/services/location.service'

/** Each list falls back on its own, so one failing request never empties or breaks the About page. */
async function orFallback<T>(what: string, load: () => Promise<T>, fallback: () => T): Promise<T> {
  try {
    return await load()
  } catch (error) {
    console.error(`[about] GET ${what} failed; showing the built-in list:`, error)
    return fallback()
  }
}

/** GET /activities, in the admin's recommended order. */
export const getAboutActivities = (): Promise<Activity[]> =>
  orFallback('/activities', async () => pickAboutActivities((await activityService.listDirectory()).map((row) => toActivity(row, getBuiltInActivity(row.slug)))), fallbackAboutActivities)

/** GET /locations, in the admin's recommended order. */
export const getAboutLocations = (): Promise<Location[]> =>
  orFallback('/locations', async () => pickAboutLocations((await locationService.listDirectory()).map(toLocation)), fallbackAboutLocations)
