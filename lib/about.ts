import { activities as builtInActivities, type Activity } from '@/lib/activities'
import { GROUP_PROGRAMMES } from '@/lib/groups'
import { locations as builtInLocations, type Location } from '@/lib/locations'

/** What the About page lists from the admin panel (services/about.service.ts), with the built-in lists as fallback. */

export const ABOUT_ACTIVITIES = 3
export const ABOUT_LOCATIONS = 4

/**
 * Three activities that show the range: individual paddling before group programmes, a different type each where
 * possible, featured ones first, otherwise the admin's order.
 */
export function pickAboutActivities(activities: Activity[]): Activity[] {
  const isProgramme = (activity: Activity) => Number(GROUP_PROGRAMMES.has(activity.type ?? ''))
  const ranked = [...activities].sort((a, b) => isProgramme(a) - isProgramme(b) || Number(!!b.featured) - Number(!!a.featured))
  const firstOfType = ranked.filter((activity, i) => ranked.findIndex((other) => other.type === activity.type) === i)
  return [...new Set([...firstOfType.filter((activity) => !isProgramme(activity)), ...ranked])].slice(0, ABOUT_ACTIVITIES)
}

export const pickAboutLocations = (locations: Location[]) => locations.filter((location) => location.hasDetailPage).slice(0, ABOUT_LOCATIONS)

export const fallbackAboutActivities = () => builtInActivities.filter((activity) => activity.featured).slice(0, ABOUT_ACTIVITIES)
export const fallbackAboutLocations = () => pickAboutLocations(builtInLocations)
