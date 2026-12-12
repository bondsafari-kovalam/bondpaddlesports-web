/**
 * One day of GET /availability/calendar, in the location's timezone.
 * `available`: at least one bookable session. `full`: sessions exist but have no seats left.
 * `closed`: sessions closed, started or past the booking cut-off. `none`: no sessions offered online.
 */
export type CalendarDayState = 'available' | 'full' | 'closed' | 'none'

export type ApiCalendarDay = {
  /** YYYY-MM-DD */
  date: string
  state: CalendarDayState
  sessions: number
}

export type CalendarQuery = {
  /** Location slug; omit for every location. */
  location?: string
  activity?: string
  /** YYYY-MM-DD, inclusive; `from`–`to` may span at most 93 days. */
  from: string
  to: string
}
