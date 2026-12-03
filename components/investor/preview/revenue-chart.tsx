'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Table2, BarChart3 } from 'lucide-react'
import type { Granularity, SeriesPoint } from '@/lib/investor/mock/performance'
import { DeltaChip, Panel, SegmentedControl, formatCount, formatRupees, formatRupeesCompact } from './preview-ui'

/**
 * Series colours, checked with the dataviz palette validator against the portal's paper surfaces (#fbf9f5):
 * lightness band, chroma, colour-blind separation (ΔE 10.9) and ≥ 3:1 contrast all pass.
 */
const CURRENT = '#008a78'
const PREVIOUS = '#b07a12'

type Metric = 'revenue' | 'bookings'

const PREVIOUS_LABEL: Record<Granularity, string> = {
  daily: 'Same weekday 4 weeks earlier',
  weekly: 'The 12 weeks before',
  monthly: 'Same month last year',
}
const PERIOD_LABEL: Record<Granularity, string> = { daily: 'Last 30 days', weekly: 'Last 12 weeks', monthly: 'Last 12 months' }

/** Clean axis maximum and step: 1, 2, 2.5 or 5 × 10ⁿ with about four gridlines. */
function niceScale(max: number) {
  if (max <= 0) return { top: 1, step: 1 }
  const rough = max / 4
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough)!
  return { top: Math.ceil(max / step) * step, step }
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(720)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry!.contentRect.width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

export function RevenueChart({ series }: { series: Record<Granularity, SeriesPoint[]> }) {
  const [granularity, setGranularity] = useState<Granularity>('daily')
  const [metric, setMetric] = useState<Metric>('revenue')
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const [active, setActive] = useState<number | null>(null)
  const [frameRef, width] = useWidth<HTMLDivElement>()

  const points = series[granularity]
  const value = (p: SeriesPoint) => (metric === 'revenue' ? p.revenue : p.bookings)
  const previous = (p: SeriesPoint) => (metric === 'revenue' ? p.previousRevenue : p.previousBookings)
  const format = metric === 'revenue' ? formatRupees : formatCount
  const total = points.reduce((sum, p) => sum + value(p), 0)
  const previousTotal = points.reduce((sum, p) => sum + previous(p), 0)
  const best = points.reduce((top, p) => (value(p) > value(top) ? p : top), points[0]!)

  // Geometry
  const height = 280
  const margin = { top: 16, right: 8, bottom: 30, left: metric === 'revenue' ? 58 : 36 }
  const plotWidth = Math.max(200, width - margin.left - margin.right)
  const plotHeight = height - margin.top - margin.bottom
  const { top, step } = niceScale(Math.max(...points.map((p) => Math.max(value(p), previous(p)))))
  const band = plotWidth / points.length
  const barWidth = Math.min(24, Math.max(4, band * 0.62))
  const x = (i: number) => margin.left + band * i + band / 2
  const y = (v: number) => margin.top + plotHeight - (v / top) * plotHeight
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(plotWidth / 64))))
  const tickLabel = (v: number) => (metric === 'revenue' ? (v === 0 ? '₹0' : formatRupeesCompact(v)) : formatCount(v))
  const previousLine = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(previous(p)).toFixed(1)}`).join(' ')

  /** Column with a 4px rounded top and a square base on the baseline. */
  const column = (i: number, v: number) => {
    const left = x(i) - barWidth / 2
    const topY = y(v)
    const baseY = y(0)
    const r = Math.min(4, barWidth / 2, Math.max(0, baseY - topY))
    return `M${left},${baseY} L${left},${topY + r} Q${left},${topY} ${left + r},${topY} L${left + barWidth - r},${topY} Q${left + barWidth},${topY} ${left + barWidth},${topY + r} L${left + barWidth},${baseY} Z`
  }

  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      setActive((current) => {
        const start = current ?? (event.key === 'ArrowRight' ? -1 : points.length)
        return Math.min(points.length - 1, Math.max(0, start + (event.key === 'ArrowRight' ? 1 : -1)))
      })
    } else if (event.key === 'Escape') setActive(null)
  }

  const hovered = active === null ? null : points[active]
  const tooltipLeft = active === null ? 0 : Math.min(Math.max(x(active), 110), width - 110)

  return (
    <Panel
      title="Revenue analytics"
      description={`${PERIOD_LABEL[granularity]} of completed bookings, compared with the previous period.`}
      actions={
        <button type="button" onClick={() => setView(view === 'chart' ? 'table' : 'chart')} aria-pressed={view === 'table'}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-sm font-semibold text-slate-strong transition hover:border-ink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal">
          {view === 'chart' ? <><Table2 className="size-4" aria-hidden />Table view</> : <><BarChart3 className="size-4" aria-hidden />Chart view</>}
        </button>
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl label="Period" value={granularity} onChange={(v) => { setGranularity(v); setActive(null) }} options={[{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }]} />
        <SegmentedControl label="Measure" value={metric} onChange={(v) => { setMetric(v); setActive(null) }} options={[{ value: 'revenue', label: 'Revenue' }, { value: 'bookings', label: 'Completed bookings' }]} />
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        <div><dt className="text-xs text-slate">{PERIOD_LABEL[granularity]}</dt><dd className="mt-0.5 font-display text-2xl font-black tracking-tight tabular-nums">{format(total)}</dd></div>
        <div><dt className="text-xs text-slate">Previous period</dt><dd className="mt-0.5 font-display text-2xl font-black tracking-tight text-slate-strong tabular-nums">{format(previousTotal)}</dd></div>
        <div><dt className="text-xs text-slate">Growth</dt><dd className="mt-1.5"><DeltaChip current={total} previous={previousTotal} /></dd></div>
        <div><dt className="text-xs text-slate">Best {granularity === 'daily' ? 'day' : granularity === 'weekly' ? 'week' : 'month'}</dt><dd className="mt-0.5 text-sm font-bold">{best.fullLabel}<span className="block font-normal text-slate tabular-nums">{format(value(best))}</span></dd></div>
      </dl>

      <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-strong" aria-label="Legend">
        <li className="flex items-center gap-2"><span aria-hidden className="size-3 rounded-[3px]" style={{ background: CURRENT }} />This period</li>
        <li className="flex items-center gap-2"><span aria-hidden className="h-0.5 w-4 rounded-full" style={{ background: PREVIOUS }} />Previous period · {PREVIOUS_LABEL[granularity].toLowerCase()}</li>
      </ul>

      <div ref={frameRef} className="mt-3">
      {view === 'chart' ? (
        <div className="relative">
          <svg width={width} height={height} role="img" aria-label={`${metric === 'revenue' ? 'Revenue' : 'Completed bookings'}, ${PERIOD_LABEL[granularity].toLowerCase()}. Use the arrow keys to read each value, or open the table view.`}
            tabIndex={0} onKeyDown={onKey} onBlur={() => setActive(null)} onMouseLeave={() => setActive(null)} className="block overflow-visible rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={margin.left} x2={margin.left + plotWidth} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth="1" />
                <text x={margin.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate text-[11px] tabular-nums">{tickLabel(t)}</text>
              </g>
            ))}
            {points.map((p, i) => (
              <g key={p.start}>
                {active === i && <rect x={x(i) - band / 2} y={margin.top} width={band} height={plotHeight} fill="var(--color-mist)" opacity="0.7" />}
                <path d={column(i, value(p))} fill={CURRENT} opacity={active === null || active === i ? 1 : 0.55} />
                {i % labelEvery === (points.length - 1) % labelEvery && (
                  <text x={x(i)} y={height - 8} textAnchor="middle" className="fill-slate text-[11px]">{p.label}</text>
                )}
              </g>
            ))}
            <path d={previousLine} fill="none" stroke={PREVIOUS} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            {hovered && active !== null && (
              <>
                <line x1={x(active)} x2={x(active)} y1={margin.top} y2={margin.top + plotHeight} stroke="var(--color-slate-light)" strokeWidth="1" />
                <circle cx={x(active)} cy={y(previous(hovered))} r="4.5" fill={PREVIOUS} stroke="var(--color-paper-bright)" strokeWidth="2" />
              </>
            )}
            {points.map((p, i) => (
              <rect key={p.start} x={x(i) - band / 2} y={margin.top} width={band} height={plotHeight + margin.bottom} fill="transparent" onMouseEnter={() => setActive(i)} onClick={() => setActive(i)} />
            ))}
          </svg>
          {hovered && (
            <div role="status" className="pointer-events-none absolute top-0 z-10 w-52 -translate-x-1/2 rounded-2xl border border-line bg-paper-bright p-3 text-xs shadow-[0_18px_40px_-18px_rgb(16_36_31/0.45)]" style={{ left: tooltipLeft }}>
              <p className="font-bold text-ink">{hovered.fullLabel}</p>
              <p className="mt-2 flex items-center justify-between gap-3"><span className="flex items-center gap-1.5 text-slate-strong"><span aria-hidden className="size-2.5 rounded-[2px]" style={{ background: CURRENT }} />This period</span><span className="font-bold tabular-nums">{format(value(hovered))}</span></p>
              <p className="mt-1 flex items-center justify-between gap-3"><span className="flex items-center gap-1.5 text-slate-strong"><span aria-hidden className="h-0.5 w-2.5 rounded-full" style={{ background: PREVIOUS }} />Previous</span><span className="font-semibold tabular-nums">{format(previous(hovered))}</span></p>
              {metric === 'revenue' && <p className="mt-2 border-t border-line pt-2 text-slate">{formatCount(hovered.bookings)} completed bookings</p>}
            </div>
          )}
        </div>
      ) : (
        <div className="max-h-[22rem] overflow-auto rounded-2xl border border-line" tabIndex={0} role="region" aria-label="Revenue table">
          <table className="w-full min-w-[32rem] border-collapse text-sm">
            <thead className="sticky top-0 bg-mist text-xs uppercase tracking-wider text-slate-strong">
              <tr><th scope="col" className="px-4 py-2.5 text-left font-bold">Period</th><th scope="col" className="px-4 py-2.5 text-right font-bold">Revenue</th><th scope="col" className="px-4 py-2.5 text-right font-bold">Completed bookings</th><th scope="col" className="px-4 py-2.5 text-right font-bold">Previous revenue</th><th scope="col" className="px-4 py-2.5 text-right font-bold">Change</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...points].reverse().map((p) => (
                <tr key={p.start}>
                  <th scope="row" className="px-4 py-2.5 text-left font-semibold">{p.fullLabel}</th>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatRupees(p.revenue)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatCount(p.bookings)}</td>
                  <td className="px-4 py-2.5 text-right text-slate tabular-nums">{formatRupees(p.previousRevenue)}</td>
                  <td className="px-4 py-2.5 text-right"><DeltaChip current={p.revenue} previous={p.previousRevenue} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>
    </Panel>
  )
}
