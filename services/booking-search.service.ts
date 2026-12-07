import { ApiError, api } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import { toBookingLocations, type BookingLocation } from '@/lib/mappers/booking-catalogue.mapper'
import { locationService } from '@/services/location.service'
import type { ApiCalendarDay, CalendarQuery } from '@/types/availability'
import type { ApiSuccess } from '@/types/api'

export type { BookingLocation } from '@/lib/mappers/booking-catalogue.mapper'

/** A location in the home page "Where will you go?" search, with the activities it offers. */
export type SearchLocation = BookingLocation

/** The booking choices, or why they couldn't be loaded. Never replaced by built-in data: that could offer what can't be booked. */
export type CatalogueResult = { status: 'ready'; locations: BookingLocation[] } | { status: 'error'; message: string }

export const CATALOGUE_ERROR = 'We couldn’t load our locations and activities just now.'

/**
 * Operating locations from the Admin Panel (recommended order), each with the activities it offers now, their
 * price, duration, people limits and minimum age: GET /locations, then GET /locations/{slug}/activities per
 * operating location. Any failure throws, so the caller shows an error instead of a partial list.
 */
export async function getBookingCatalogue(): Promise<BookingLocation[]> {
  const rows = await locationService.listDirectory()
  const operating = rows.filter((row) => row.operatingStatus === 'operating')
  const offerings = await Promise.all(operating.map(async (row) => [row.slug, await locationService.getActivities(row.slug)] as const))
  return toBookingLocations(operating, Object.fromEntries(offerings))
}

/** getBookingCatalogue for a page or hook: never throws; a failure is logged and reported as `error`. */
export async function loadBookingCatalogue(): Promise<CatalogueResult> {
  try {
    return { status: 'ready', locations: await getBookingCatalogue() }
  } catch (error) {
    console.error('[booking] loading locations and activities failed:', error instanceof ApiError ? `${error.status ?? ''} ${error.code ?? ''} ${error.message}` : error)
    return { status: 'error', message: CATALOGUE_ERROR }
  }
}

/** Per-day session availability (GET /availability/calendar), called from the browser when the date picker opens. */
export const availabilityService = {
  calendar: async (query: CalendarQuery) => {
    const { data } = await api.get<ApiSuccess<ApiCalendarDay[]>>(endpoints.availability.calendar(), { params: query })
    return data.data
  },
}
