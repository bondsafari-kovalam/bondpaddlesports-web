/**
 * SAMPLE BUSINESS FIGURES for the investor dashboard design preview. NOT real data.
 *
 * Every number is generated from a seeded random function per date, so it is stable across reloads and identical on
 * the server and in the browser. When the API gains investor analytics, replace getPerformanceSnapshot() with a
 * fetch that returns the same PerformanceSnapshot shape: completed-booking revenue from captured payments net of
 * refunds, in India time (weeks start on Monday).
 */

export type Granularity = 'daily' | 'weekly' | 'monthly'
export type OverviewRange = 'today' | 'week' | 'month'

export type SeriesPoint = {
  /** ISO date of the bucket's first day. */
  start: string
  label: string
  /** Long label for tooltips and the table view. */
  fullLabel: string
  revenue: number
  bookings: number
  previousRevenue: number
  previousBookings: number
}

export type Kpi = {
  key: OverviewRange
  title: string
  periodLabel: string
  revenue: number
  bookings: number
  previousRevenue: number
  comparedTo: string
  /** Up to 7 recent values for the sparkline (oldest first). */
  trend: number[]
}

export type StatusRow = { status: 'completed' | 'confirmed' | 'pending' | 'cancelled'; label: string; count: number; value: number; note: string }

export type BookingOverview = {
  range: OverviewRange
  rows: StatusRow[]
  totalValue: number
  collected: number
  refunded: number
}

export type BreakdownRow = { name: string; bookings: number; revenue: number }

export type PerformanceSnapshot = {
  generatedAt: string
  today: string
  kpis: Kpi[]
  series: Record<Granularity, SeriesPoint[]>
  overview: Record<OverviewRange, BookingOverview>
  byActivity: BreakdownRow[]
  byLocation: BreakdownRow[]
  averageTicket: number
}

const TIME_ZONE = 'Asia/Kolkata'

// ---- Dates (ISO strings, UTC arithmetic on calendar days) ----

const isoToday = (now: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(now)
const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`)
const addDays = (iso: string, days: number) => { const d = toDate(iso); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10) }
const addMonths = (iso: string, months: number) => { const d = toDate(`${iso.slice(0, 7)}-01`); d.setUTCMonth(d.getUTCMonth() + months); return d.toISOString().slice(0, 10) }
const mondayOf = (iso: string) => addDays(iso, -((toDate(iso).getUTCDay() + 6) % 7))
const daysBetween = (from: string, to: string) => Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86_400_000)
const fmt = (iso: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', ...options }).format(toDate(iso))

// ---- Seeded day model ----

function hash(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}
/** Deterministic pseudo-random number in [0, 1) for a key. */
const random = (key: string) => { let t = hash(key) + 0x6d2b79f5; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

/** Kerala tourism: peak Oct–Mar, shoulder Apr–May, monsoon Jun–Sep. Index 0 = January. */
const SEASON = [1.25, 1.2, 1.05, 0.85, 0.75, 0.5, 0.42, 0.48, 0.62, 0.95, 1.15, 1.3]
const GROWTH_START = '2025-12-01'

type Day = { bookings: number; revenue: number }

/** Completed bookings and revenue for one full day. */
function dayModel(iso: string): Day {
  const date = toDate(iso)
  const weekend = [0, 6].includes(date.getUTCDay()) ? 1.4 : date.getUTCDay() === 5 ? 1.12 : 1
  const growth = 1 + Math.max(0, daysBetween(GROWTH_START, iso)) * 0.0011 // ~3.3% a month
  const noise = 0.78 + random(`b:${iso}`) * 0.44
  const bookings = Math.max(2, Math.round(17 * SEASON[date.getUTCMonth()]! * weekend * growth * noise))
  const ticket = 1750 + random(`t:${iso}`) * 650
  return { bookings, revenue: Math.round((bookings * ticket) / 50) * 50 }
}

/** Today only counts what has been completed so far (sessions run roughly 7:00–18:00 IST). */
function dayFraction(now: Date) {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: 'numeric', hourCycle: 'h23' }).format(now))
  const minute = now.getUTCMinutes() / 60
  return Math.min(1, Math.max(0.12, (hour + minute - 7) / 11))
}

function sumDays(from: string, to: string, today: string, fraction: number): Day {
  const total = { bookings: 0, revenue: 0 }
  for (let iso = from; iso <= to; iso = addDays(iso, 1)) {
    const day = dayModel(iso)
    const share = iso === today ? fraction : iso > today ? 0 : 1
    total.bookings += Math.round(day.bookings * share)
    total.revenue += Math.round((day.revenue * share) / 50) * 50
  }
  return total
}

// ---- Series ----

function dailySeries(today: string, fraction: number, count = 30): SeriesPoint[] {
  return Array.from({ length: count }, (_, i) => {
    const start = addDays(today, i - count + 1)
    const current = sumDays(start, start, today, fraction)
    // Previous period: the same weekday four weeks earlier keeps weekday patterns comparable.
    const previous = sumDays(addDays(start, -28), addDays(start, -28), today, fraction)
    return { start, label: fmt(start, { day: 'numeric', month: 'short' }), fullLabel: fmt(start, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }), revenue: current.revenue, bookings: current.bookings, previousRevenue: previous.revenue, previousBookings: previous.bookings }
  })
}

function weeklySeries(today: string, fraction: number, count = 12): SeriesPoint[] {
  const thisWeek = mondayOf(today)
  return Array.from({ length: count }, (_, i) => {
    const start = addDays(thisWeek, (i - count + 1) * 7)
    const current = sumDays(start, addDays(start, 6), today, fraction)
    const previous = sumDays(addDays(start, -7 * count), addDays(start, -7 * count + 6), today, fraction)
    return { start, label: fmt(start, { day: 'numeric', month: 'short' }), fullLabel: `Week of ${fmt(start, { day: 'numeric', month: 'short', year: 'numeric' })}${start === thisWeek ? ' (so far)' : ''}`, revenue: current.revenue, bookings: current.bookings, previousRevenue: previous.revenue, previousBookings: previous.bookings }
  })
}

function monthlySeries(today: string, fraction: number, count = 12): SeriesPoint[] {
  const thisMonth = `${today.slice(0, 7)}-01`
  return Array.from({ length: count }, (_, i) => {
    const start = addMonths(thisMonth, i - count + 1)
    const end = addDays(addMonths(start, 1), -1)
    const current = sumDays(start, end, today, fraction)
    // Previous period: the same month a year earlier (seasonality makes month-on-month misleading).
    const lastYear = addMonths(start, -12)
    const previous = sumDays(lastYear, addDays(addMonths(lastYear, 1), -1), today, fraction)
    return { start, label: fmt(start, { month: 'short' }), fullLabel: `${fmt(start, { month: 'long', year: 'numeric' })}${start === thisMonth ? ' (so far)' : ''}`, revenue: current.revenue, bookings: current.bookings, previousRevenue: previous.revenue, previousBookings: previous.bookings }
  })
}

// ---- KPIs ----

function kpis(today: string, fraction: number): Kpi[] {
  const weekStart = mondayOf(today)
  const monthStart = `${today.slice(0, 7)}-01`
  const elapsedWeek = daysBetween(weekStart, today)
  const elapsedMonth = daysBetween(monthStart, today)
  const lastMonthStart = addMonths(monthStart, -1)
  const lastMonthSameDay = addDays(lastMonthStart, Math.min(elapsedMonth, daysBetween(lastMonthStart, monthStart) - 1))

  const todayTotal = sumDays(today, today, today, fraction)
  const sameDayLastWeek = sumDays(addDays(today, -7), addDays(today, -7), addDays(today, -7), fraction)
  const week = sumDays(weekStart, today, today, fraction)
  const lastWeek = sumDays(addDays(weekStart, -7), addDays(today, -7), addDays(today, -7), fraction)
  const month = sumDays(monthStart, today, today, fraction)
  const lastMonth = sumDays(lastMonthStart, lastMonthSameDay, lastMonthSameDay, fraction)

  const dailyTrend = Array.from({ length: 7 }, (_, i) => sumDays(addDays(today, i - 6), addDays(today, i - 6), today, fraction).revenue)
  const weeklyTrend = Array.from({ length: 7 }, (_, i) => { const s = addDays(weekStart, (i - 6) * 7); return sumDays(s, addDays(s, 6), today, fraction).revenue })
  const monthlyTrend = Array.from({ length: 7 }, (_, i) => { const s = addMonths(monthStart, i - 6); return sumDays(s, addDays(addMonths(s, 1), -1), today, fraction).revenue })

  return [
    { key: 'today', title: 'Today’s Business', periodLabel: fmt(today, { weekday: 'long', day: 'numeric', month: 'short' }), revenue: todayTotal.revenue, bookings: todayTotal.bookings, previousRevenue: sameDayLastWeek.revenue, comparedTo: 'same time last week', trend: dailyTrend },
    { key: 'week', title: 'This Week’s Business', periodLabel: `${fmt(weekStart, { day: 'numeric', month: 'short' })} – ${fmt(addDays(weekStart, 6), { day: 'numeric', month: 'short' })} · day ${elapsedWeek + 1} of 7`, revenue: week.revenue, bookings: week.bookings, previousRevenue: lastWeek.revenue, comparedTo: 'same point last week', trend: weeklyTrend },
    { key: 'month', title: 'This Month’s Business', periodLabel: `${fmt(monthStart, { month: 'long', year: 'numeric' })} · day ${elapsedMonth + 1}`, revenue: month.revenue, bookings: month.bookings, previousRevenue: lastMonth.revenue, comparedTo: 'same point last month', trend: monthlyTrend },
  ]
}

// ---- Booking overview ----

function overview(range: OverviewRange, today: string, fraction: number): BookingOverview {
  const start = range === 'today' ? today : range === 'week' ? mondayOf(today) : `${today.slice(0, 7)}-01`
  const end = range === 'today' ? today : range === 'week' ? addDays(start, 6) : addDays(addMonths(start, 1), -1)
  const completed = sumDays(start, end, today, fraction)
  // Booked but not yet run: the rest of today, plus advance bookings for later days, which thin out with distance
  // (most of tomorrow is booked, only a few sessions three weeks out).
  let confirmedCount = Math.round(dayModel(today).bookings * (1 - fraction) * 0.9)
  for (let iso = addDays(today, 1); iso <= end; iso = addDays(iso, 1)) {
    confirmedCount += Math.round(dayModel(iso).bookings * Math.max(0.06, 0.75 - 0.05 * daysBetween(today, iso)))
  }
  const all = { bookings: completed.bookings + confirmedCount }
  const ticket = completed.bookings ? completed.revenue / completed.bookings : 2000
  const pendingCount = Math.max(1, Math.round(all.bookings * (0.035 + random(`p:${range}:${today}`) * 0.02)))
  const cancelledCount = Math.max(range === 'today' ? 0 : 1, Math.round(all.bookings * (0.05 + random(`c:${range}:${today}`) * 0.025)))
  const round = (value: number) => Math.round(value / 50) * 50
  const confirmedValue = round(confirmedCount * ticket)
  const pendingValue = round(pendingCount * ticket)
  const cancelledValue = round(cancelledCount * ticket)
  const deposits = round(confirmedValue * 0.3)
  const refunded = round(cancelledValue * 0.22)
  const keptOnCancellation = round(cancelledValue * 0.3) - refunded
  return {
    range,
    rows: [
      { status: 'completed', label: 'Completed', count: completed.bookings, value: completed.revenue, note: 'Counted as business revenue' },
      { status: 'confirmed', label: 'Confirmed', count: confirmedCount, value: confirmedValue, note: 'Paid deposit, session still ahead' },
      { status: 'pending', label: 'Pending', count: pendingCount, value: pendingValue, note: 'Awaiting payment' },
      { status: 'cancelled', label: 'Cancelled', count: cancelledCount, value: cancelledValue, note: 'Refunds follow the cancellation policy' },
    ],
    totalValue: completed.revenue + confirmedValue + pendingValue + cancelledValue,
    collected: completed.revenue + deposits + Math.max(0, keptOnCancellation),
    refunded,
  }
}

// ---- Breakdowns ----

const ACTIVITIES: [string, number][] = [['Sea kayaking', 0.31], ['Stand-up paddleboarding', 0.24], ['Backwater canoe trails', 0.18], ['Academy courses', 0.12], ['Sunrise & sunset paddles', 0.1], ['Group & corporate', 0.05]]
const LOCATIONS: [string, number][] = [['Kovalam', 0.46], ['Kumarakom', 0.22], ['Alappuzha', 0.17], ['Kumbalangi', 0.15]]

function breakdown(shares: [string, number][], total: Day, key: string): BreakdownRow[] {
  const weights = shares.map(([name, share]) => [name, share * (0.9 + random(`${key}:${name}`) * 0.2)] as const)
  const sum = weights.reduce((acc, [, w]) => acc + w, 0)
  return weights.map(([name, w]) => ({ name, bookings: Math.round((total.bookings * w) / sum), revenue: Math.round((total.revenue * w) / sum / 50) * 50 })).sort((a, b) => b.revenue - a.revenue)
}

/** The whole dashboard in one serialisable object (computed on the server, passed to client components). */
export function getPerformanceSnapshot(now = new Date()): PerformanceSnapshot {
  const today = isoToday(now)
  const fraction = dayFraction(now)
  const monthStart = `${today.slice(0, 7)}-01`
  const month = sumDays(monthStart, today, today, fraction)
  return {
    generatedAt: now.toISOString(),
    today,
    kpis: kpis(today, fraction),
    series: { daily: dailySeries(today, fraction), weekly: weeklySeries(today, fraction), monthly: monthlySeries(today, fraction) },
    overview: { today: overview('today', today, fraction), week: overview('week', today, fraction), month: overview('month', today, fraction) },
    byActivity: breakdown(ACTIVITIES, month, `a:${monthStart}`),
    byLocation: breakdown(LOCATIONS, month, `l:${monthStart}`),
    averageTicket: month.bookings ? Math.round(month.revenue / month.bookings) : 0,
  }
}
