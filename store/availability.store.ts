import { create } from 'zustand'
import { ApiError } from '@/lib/api/client'
import { availabilityService } from '@/services/booking-search.service'
import type { CalendarDayState } from '@/types/availability'

/** One month of one search: `location|activity|YYYY-MM` ('' = any location / any activity). */
export const calendarKey = (location: string, activity: string, month: string) => `${location}|${activity}|${month}`

type MonthEntry =
  | { status: 'loading' }
  | { status: 'ready'; days: Record<string, CalendarDayState> }
  | { status: 'error' }

type AvailabilityState = {
  months: Record<string, MonthEntry>
  /** Loads one month (from `from`, YYYY-MM-DD, to the end of that month) unless it is loaded or loading. */
  loadMonth: (location: string, activity: string, from: string) => Promise<void>
}

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * Session availability shown in the home page date picker (GET /availability/calendar).
 * Browser-only: it fills when the guest opens the date picker, one month per request, and each month is asked
 * for once per page visit (the endpoint is rate limited). A failed month is retried the next time it is shown.
 */
export const useAvailabilityStore = create<AvailabilityState>()((set, get) => ({
  months: {},
  loadMonth: async (location, activity, from) => {
    const [year, month] = from.split('-').map(Number)
    const key = calendarKey(location, activity, `${year}-${pad(month)}`)
    const current = get().months[key]
    if (current?.status === 'loading' || current?.status === 'ready') return
    set((state) => ({ months: { ...state.months, [key]: { status: 'loading' } } }))
    const to = `${year}-${pad(month)}-${pad(new Date(year, month, 0).getDate())}`
    try {
      const rows = await availabilityService.calendar({ location: location || undefined, activity: activity || undefined, from, to })
      const days = Object.fromEntries(rows.map((row) => [row.date, row.state]))
      set((state) => ({ months: { ...state.months, [key]: { status: 'ready', days } } }))
    } catch (error) {
      console.error('[booking-search] loading session availability failed:', error instanceof ApiError ? `${error.status ?? ''} ${error.code ?? ''} ${error.message}` : error)
      set((state) => ({ months: { ...state.months, [key]: { status: 'error' } } }))
    }
  },
}))
