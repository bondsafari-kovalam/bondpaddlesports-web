import type { CourseSession } from '@/lib/academy'

/** Course dates are plain YYYY-MM-DD days: compared as text and formatted in UTC, so no time zone can shift them. */

export type Month = { year: number; month: number }

type Dated = Pick<CourseSession, 'startDate' | 'endDate'>

const lastDay = (session: Dated) => (session.endDate && session.endDate > session.startDate ? session.endDate : session.startDate)
const format = (day: string, options: Intl.DateTimeFormatOptions) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { ...options, timeZone: 'UTC' })

export const isoDay = ({ year, month }: Month, day: number) => `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
export const monthOf = (day: string): Month => ({ year: Number(day.slice(0, 4)), month: Number(day.slice(5, 7)) - 1 })
export const shiftMonth = ({ year, month }: Month, delta: number) => monthOf(new Date(Date.UTC(year, month + delta, 1)).toISOString())
export const monthLabel = (month: Month) => format(isoDay(month, 1), { month: 'long', year: 'numeric' })
export const dayLabel = (day: string) => format(day, { weekday: 'long', day: 'numeric', month: 'long' })
export const shortMonth = (day: string) => format(day, { month: 'short' })

/** The month's cells, Monday first; null before the 1st and after the last day, in full weeks. */
export function monthCells(month: Month): (string | null)[] {
  const offset = (new Date(Date.UTC(month.year, month.month, 1)).getUTCDay() + 6) % 7
  const days = new Date(Date.UTC(month.year, month.month + 1, 0)).getUTCDate()
  const cells = [...Array<null>(offset).fill(null), ...Array.from({ length: days }, (_, i) => isoDay(month, i + 1))]
  return [...cells, ...Array<null>((7 - (cells.length % 7)) % 7).fill(null)]
}

/** A course of several days counts on each of them. */
export const runsOn = (session: Dated, day: string) => session.startDate <= day && lastDay(session) >= day
export const runsIn = (session: Dated, month: Month) => session.startDate <= isoDay(month, 31) && lastDay(session) >= isoDay(month, 1)

/** "Sat, 6 Feb", "6 – 7 Feb", or "27 Feb – 1 Mar". */
export function sessionDates(session: Dated) {
  const end = lastDay(session)
  if (end === session.startDate) return format(end, { weekday: 'short', day: 'numeric', month: 'short' })
  const sameMonth = end.slice(0, 7) === session.startDate.slice(0, 7)
  return `${format(session.startDate, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} – ${format(end, { day: 'numeric', month: 'short' })}`
}

export const isFull = (session: Pick<CourseSession, 'status' | 'remaining'>) => session.status === 'full' || session.remaining === 0
