import { fallbackGroupCatalogue, toGroupCatalogue, type GroupCatalogue } from '@/lib/groups'
import { toLocation } from '@/lib/mappers/location.mapper'
import { getActivityDirectory } from '@/services/activity.service'
import { locationService } from '@/services/location.service'

/**
 * What the Groups & Corporate page lists, from the admin panel: GET /activities (with where each one runs) and
 * GET /locations, in the recommended order. If either fails the whole page uses the built-in lists, so activities and
 * locations always belong together.
 */
export async function getGroupCatalogue(): Promise<GroupCatalogue> {
  try {
    const [{ activities }, rows] = await Promise.all([getActivityDirectory(), locationService.listDirectory()])
    return toGroupCatalogue(activities, rows.map(toLocation))
  } catch (error) {
    console.error('[groups] loading activities and locations failed; showing the built-in lists:', error)
    return fallbackGroupCatalogue()
  }
}
