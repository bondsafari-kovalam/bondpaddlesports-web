'use client'

import { useState } from 'react'
import { CheckCircle2, CircleDashed, Clock3, XCircle } from 'lucide-react'
import type { BookingOverview as Overview, BreakdownRow, OverviewRange, StatusRow } from '@/lib/investor/performance'
import { Panel, SegmentedControl, formatCount, formatRupees } from './preview-ui'

const STATUS_ICONS: Record<StatusRow['status'], typeof CheckCircle2> = { completed: CheckCircle2, confirmed: Clock3, pending: CircleDashed, cancelled: XCircle }
const RANGES: { value: OverviewRange; label: string }[] = [{ value: 'today', label: 'Today' }, { value: 'week', label: 'This week' }, { value: 'month', label: 'This month' }]

/** Bookings by status. Completed revenue stands apart: only it counts as business revenue. */
export function BookingOverview({ overview }: { overview: Record<OverviewRange, Overview> }) {
  const [range, setRange] = useState<OverviewRange>('month')
  const data = overview[range]
  const [completed, ...others] = data.rows
  const maxCount = Math.max(...data.rows.map((row) => row.count), 1)

  return (
    <Panel title="Booking overview" description="Every booking in the period by status. Only completed bookings count towards business revenue." actions={<SegmentedControl label="Booking period" value={range} options={RANGES} onChange={setRange} />}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
        <div className="flex flex-col justify-between rounded-2xl bg-ink p-5 text-white">
          <div>
            <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.2em] text-teal-pale"><CheckCircle2 className="size-4" aria-hidden />Completed business</p>
            <p className="mt-3 font-display text-4xl font-black tracking-tight text-sand tabular-nums">{formatRupees(completed!.value)}</p>
            <p className="mt-1 text-sm text-white/80"><span className="font-bold text-white tabular-nums">{formatCount(completed!.count)}</span> completed bookings</p>
          </div>
          <p className="mt-5 border-t border-white/10 pt-3 text-xs leading-5 text-white/60">Captured payments for sessions that took place, net of refunds. Each payment is counted once.</p>
        </div>

        <ul className="space-y-3" aria-label="Bookings by status">
          {[completed!, ...others].map((row) => {
            const Icon = STATUS_ICONS[row.status]
            return (
              <li key={row.status} className="rounded-2xl border border-line p-4">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm font-bold"><Icon className={`size-4 ${row.status === 'completed' ? 'text-teal' : 'text-slate'}`} aria-hidden />{row.label}</p>
                    <p className="mt-0.5 pl-6 text-xs text-slate">{row.note}</p>
                  </div>
                  <p className="text-sm tabular-nums"><span className="font-bold">{formatCount(row.count)}</span> <span className="text-slate">· {formatRupees(row.value)}</span></p>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-mist" aria-hidden>
                  <div className={`h-full rounded-full ${row.status === 'completed' ? 'bg-teal' : 'bg-slate-light'}`} style={{ width: `${(row.count / maxCount) * 100}%` }} />
                </div>
              </li>
            )
          })}
        </ul>
      </div>

      <dl className="mt-5 grid gap-px overflow-hidden rounded-2xl bg-line sm:grid-cols-3">
        <div className="bg-paper-bright p-4"><dt className="text-xs text-slate">Total booking value</dt><dd className="mt-1 font-display text-2xl font-black tracking-tight tabular-nums">{formatRupees(data.totalValue)}</dd><dd className="text-xs text-slate">All statuses, including cancelled</dd></div>
        <div className="bg-paper-bright p-4"><dt className="text-xs text-slate">Revenue collected</dt><dd className="mt-1 font-display text-2xl font-black tracking-tight tabular-nums">{formatRupees(data.collected)}</dd><dd className="text-xs text-slate">Completed payments plus deposits, net of refunds</dd></div>
        <div className="bg-paper-bright p-4"><dt className="text-xs text-slate">Refunds issued</dt><dd className="mt-1 font-display text-2xl font-black tracking-tight tabular-nums">{formatRupees(data.refunded)}</dd><dd className="text-xs text-slate">Already deducted from revenue collected</dd></div>
      </dl>
    </Panel>
  )
}

function BreakdownList({ title, rows }: { title: string; rows: BreakdownRow[] }) {
  const total = rows.reduce((sum, row) => sum + row.revenue, 0) || 1
  const max = Math.max(...rows.map((row) => row.revenue), 1)
  return (
    <div>
      <h3 className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">{title}</h3>
      {rows.length === 0 && <p className="mt-3 text-sm text-slate">No completed bookings this month yet.</p>}
      <ul className="mt-3 space-y-3.5">
        {rows.map((row) => (
          <li key={row.name}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-semibold">{row.name}</span>
              <span className="shrink-0 tabular-nums"><span className="font-bold">{formatRupees(row.revenue)}</span> <span className="text-slate">· {Math.round((row.revenue / total) * 100)}%</span></span>
            </div>
            <div className="mt-1.5 flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-mist" aria-hidden><div className="h-full rounded-full bg-teal" style={{ width: `${Math.max(0, (row.revenue / max) * 100)}%` }} /></div>
              <span className="w-24 shrink-0 text-right text-xs text-slate tabular-nums">{formatCount(row.bookings)} bookings</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function BookingPerformance({ byActivity, byLocation, averageTicket }: { byActivity: BreakdownRow[]; byLocation: BreakdownRow[]; averageTicket: number }) {
  return (
    <Panel title="Booking performance" description={`Completed bookings this month by activity and by location. Average completed booking: ${formatRupees(averageTicket)}.`}>
      <div className="grid gap-8 lg:grid-cols-2">
        <BreakdownList title="By activity" rows={byActivity} />
        <BreakdownList title="By location" rows={byLocation} />
      </div>
    </Panel>
  )
}
