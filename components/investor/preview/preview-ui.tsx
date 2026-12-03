import type { ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight, FlaskConical, Minus } from 'lucide-react'

/** On every page that runs on sample data, so preview figures can never pass for actual results. */
export function SampleDataBanner({ children }: { children?: ReactNode }) {
  return (
    <p role="note" className="mb-8 flex items-start gap-3 rounded-2xl border border-sand/60 bg-sand-soft px-4 py-3 text-sm leading-6 text-sand-ink">
      <FlaskConical className="mt-1 size-4 shrink-0" aria-hidden />
      <span><strong className="font-bold">Design preview with sample data.</strong> {children ?? 'These figures are illustrative and are not Bond Paddle Sports’ actual results.'}</span>
    </p>
  )
}

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const inrCompact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1 })
const count = new Intl.NumberFormat('en-IN')

export const formatRupees = (value: number) => inr.format(value)
/** ₹48.7K, ₹1.8L, ₹1.2Cr (Indian compact notation). */
export const formatRupeesCompact = (value: number) => inrCompact.format(value)
export const formatCount = (value: number) => count.format(value)

export function changePct(current: number, previous: number) {
  if (!previous) return null
  return ((current - previous) / previous) * 100
}

/** Growth chip: arrow + sign + words, so direction never relies on colour. */
export function DeltaChip({ current, previous, tone = 'light', suffix }: { current: number; previous: number; tone?: 'light' | 'dark'; suffix?: string }) {
  const pct = changePct(current, previous)
  if (pct === null) return <span className="text-xs text-slate">No comparison yet</span>
  const flat = Math.abs(pct) < 0.5
  const up = pct > 0
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight
  const styles = tone === 'dark'
    ? flat ? 'bg-white/10 text-white/80' : up ? 'bg-teal-bright/20 text-teal-pale' : 'bg-white/10 text-sand'
    : flat ? 'bg-mist text-slate-strong' : up ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
      <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-bold tabular-nums ${styles}`}>
        <Icon className="size-3.5" aria-hidden />
        {flat ? '0%' : `${up ? '+' : '−'}${Math.abs(pct).toFixed(1)}%`}
        <span className="sr-only">{flat ? 'unchanged' : up ? 'increase' : 'decrease'}</span>
      </span>
      {suffix && <span className={tone === 'dark' ? 'text-white/60' : 'text-slate'}>{suffix}</span>}
    </span>
  )
}

/** Pill tabs used for every period / view filter, so filters look and behave the same everywhere. */
export function SegmentedControl<T extends string>({ label, value, options, onChange, tone = 'light' }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; tone?: 'light' | 'dark' }) {
  return (
    <div role="radiogroup" aria-label={label} className={`inline-flex rounded-full p-1 ${tone === 'dark' ? 'bg-white/10' : 'bg-mist'}`}>
      {options.map((option) => {
        const active = option.value === value
        return (
          <button key={option.value} type="button" role="radio" aria-checked={active} onClick={() => onChange(option.value)}
            className={`min-h-9 rounded-full px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal ${active ? (tone === 'dark' ? 'bg-white text-ink' : 'bg-paper-bright text-ink shadow-sm') : tone === 'dark' ? 'text-white/70 hover:text-white' : 'text-slate hover:text-ink'}`}>
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

export function Panel({ title, description, actions, children, className = '' }: { title: string; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={`rounded-3xl border border-line bg-paper-bright p-5 sm:p-6 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold tracking-tight">{title}</h2>
          {description && <p className="mt-1 text-sm leading-6 text-slate">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  )
}

export const formatDateTime = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
export const formatDay = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' })
export const formatBytes = (bytes: number) => bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`
