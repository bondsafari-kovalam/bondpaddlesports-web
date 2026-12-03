import { CalendarDays, CalendarRange, Sun } from 'lucide-react'
import type { Kpi } from '@/lib/investor/mock/performance'
import { DeltaChip, formatCount, formatRupees } from './preview-ui'

const ICONS = { today: Sun, week: CalendarRange, month: CalendarDays }

/** 7-point trend line for a KPI card: one series, no axes (the card's numbers carry the values). */
function Sparkline({ values, label }: { values: number[]; label: string }) {
  const width = 120
  const height = 36
  const max = Math.max(...values, 1)
  const min = Math.min(...values)
  const span = max - min || 1
  const points = values.map((v, i) => [(i / (values.length - 1)) * (width - 8) + 4, height - 4 - ((v - min) / span) * (height - 10)] as const)
  const line = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const [lastX, lastY] = points[points.length - 1]!
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-9 w-28 shrink-0" role="img" aria-label={label}>
      <path d={`${line} L${lastX},${height} L4,${height} Z`} fill="var(--color-teal-bright)" opacity="0.12" />
      <path d={line} fill="none" stroke="var(--color-teal-bright)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lastX} cy={lastY} r="4" fill="var(--color-teal-bright)" stroke="var(--color-ink)" strokeWidth="2" />
    </svg>
  )
}

/** The three headline figures: completed-booking revenue and count for today, this week and this month. */
export function KpiCards({ kpis }: { kpis: Kpi[] }) {
  const trendWord = { today: 'last 7 days', week: 'last 7 weeks', month: 'last 7 months' }
  return (
    <section aria-labelledby="kpi-title" className="rounded-[2rem] bg-ink p-4 text-white sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-2 px-1 pb-4 sm:px-2">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-pale">Business overview</p>
          <h2 id="kpi-title" className="mt-1 font-display text-2xl font-black tracking-tight">Completed-booking revenue</h2>
        </div>
        <p className="text-xs text-white/60">Only completed bookings count · net of refunds · India time</p>
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        {kpis.map((kpi) => {
          const Icon = ICONS[kpi.key]
          return (
            <article key={kpi.key} aria-labelledby={`kpi-${kpi.key}`} className="flex flex-col rounded-3xl bg-ink-soft p-5 ring-1 ring-white/10 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 id={`kpi-${kpi.key}`} className="flex items-center gap-2 text-sm font-bold text-white"><Icon className="size-4 text-sand" aria-hidden />{kpi.title}</h3>
                  <p className="mt-0.5 truncate text-xs text-white/55">{kpi.periodLabel}</p>
                </div>
                <Sparkline values={kpi.trend} label={`Revenue trend, ${trendWord[kpi.key]}`} />
              </div>
              <p className="mt-5 font-display text-4xl font-black tracking-tight text-sand tabular-nums sm:text-[2.6rem]">{formatRupees(kpi.revenue)}</p>
              <p className="mt-1 text-sm text-white/80"><span className="font-bold text-white tabular-nums">{formatCount(kpi.bookings)}</span> completed booking{kpi.bookings === 1 ? '' : 's'}</p>
              <div className="mt-4 border-t border-white/10 pt-3">
                <DeltaChip current={kpi.revenue} previous={kpi.previousRevenue} tone="dark" suffix={`vs ${kpi.comparedTo}`} />
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
