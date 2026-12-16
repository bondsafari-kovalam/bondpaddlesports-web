/**
 * Business performance figures from the API (GET /investor-portal/performance), shown only while staff share them.
 * Whole rupees, India time (weeks start on Monday). A booking belongs to the day of its session; completed business is
 * bookings with status completed (paid, net of refunds) plus figures the team records by hand.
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

/** What the API answers: `snapshot` is null while the figures are not shared. */
export type PerformanceView = { shared: boolean; snapshot: PerformanceSnapshot | null }
