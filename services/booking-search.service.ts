import { api } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import { groupActivitiesAt, groupLocations } from '@/lib/group-booking'
import { locationService } from '@/services/location.service'
import type { ApiCalendarDay, CalendarQuery } from '@/types/availability'
import type { ApiSuccess } from '@/types/api'

/** A location in the home page "Where will you go?" search, with the activities it offers. */
export type SearchLocation = { slug: string; name: string; activities: { slug: string; name: string }[] }

/**
 * The built-in choices the search showed before the API was connected (operating locations with bookable
 * activities, from the same catalogue the booking flow uses). Shown when the API is unreachable.
 */
export const FALLBACK_SEARCH_LOCATIONS: SearchLocation[] = groupLocations().map((location) => ({
  ...location,
  activities: groupActivitiesAt(location.slug).map(({ slug, name }) => ({ slug, name })),
}))

/**
 * Operating locations from the Admin Panel (recommended order), each with the activities it currently offers:
 * GET /locations, then GET /locations/{slug}/activities per operating location. Locations without an available
 * activity are left out. Any failure throws, so the caller shows the built-in choices instead of a partial list.
 */
export async function getSearchLocations(): Promise<SearchLocation[]> {
  const operating = (await locationService.listDirectory()).filter((location) => location.operatingStatus === 'operating')
  const withActivities = await Promise.all(
    operating.map(async (location) => ({
      slug: location.slug,
      name: location.name.trim() || location.slug,
      activities: (await locationService.getActivities(location.slug))
        .filter((offering) => offering.availabilityStatus === 'available')
        .map(({ activity }) => ({ slug: activity.slug, name: activity.name.trim() || activity.slug })),
    })),
  )
  return withActivities.filter((location) => location.activities.length > 0)
}

/** Per-day session availability (GET /availability/calendar), called from the browser when the date picker opens. */
export const availabilityService = {
  calendar: async (query: CalendarQuery) => {
    const { data } = await api.get<ApiSuccess<ApiCalendarDay[]>>(endpoints.availability.calendar(), { params: query })
    return data.data
  },
}
