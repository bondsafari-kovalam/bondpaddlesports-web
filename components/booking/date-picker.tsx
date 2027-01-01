'use client'

import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import type { CalendarDayState } from '@/types/availability'

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

/** Height of the open calendar with six weeks and its legend, plus the gap to the field. */
const CALENDAR_HEIGHT = 440

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

/** Session availability for the month on screen: loading, per-day states (keyed YYYY-MM-DD), or failed. */
export type MonthAvailability = { status: 'loading' } | { status: 'ready'; days: Record<string, CalendarDayState> } | { status: 'error' }

type DatePickerProps = {
  value: Date | null
  onChange: (date: Date) => void
  /**
   * Optional: marks the days with sessions. `onShowMonth` is called with the first day of each month the
   * calendar shows while open; `month` returns what is known about it. Every future day stays selectable.
   */
  availability?: {
    month: (monthStart: Date) => MonthAvailability | undefined
    onShowMonth: (monthStart: Date) => void
  }
}

/** Every calendar state (GET /availability/calendar): available and full get a dot; closed is announced; none says nothing. */
const STATE_LABEL: Record<CalendarDayState, string | null> = { available: 'sessions available', full: 'sessions full', closed: 'closed', none: null }

export function DatePicker({ value, onChange, availability }: DatePickerProps) {
  const today = startOfDay(new Date())
  const [open, setOpen] = useState(false)
  /** Opens above the field when there isn't room below: in a sticky panel, scrolling can't bring the rest into view. */
  const [above, setAbove] = useState(false)
  const [view, setView] = useState(() => new Date((value ?? today).getFullYear(), (value ?? today).getMonth(), 1))
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function toggle() {
    const field = ref.current?.getBoundingClientRect()
    if (!open && field) {
      const below = window.innerHeight - field.bottom
      setAbove(below < CALENDAR_HEIGHT && field.top > below)
    }
    setOpen(!open)
  }

  const onShowMonth = availability?.onShowMonth
  useEffect(() => {
    if (open && onShowMonth) onShowMonth(view)
  }, [open, view, onShowMonth])

  const year = view.getFullYear()
  const month = view.getMonth()
  const leading = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: (Date | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ]
  const canGoBack = year > today.getFullYear() || (year === today.getFullYear() && month > today.getMonth())
  const shown = availability?.month(view)
  const days = shown?.status === 'ready' ? shown.days : undefined
  const monthDays = days ? cells.filter((date): date is Date => !!date && date >= today).map((date) => days[isoDay(date)]) : []
  const hasSessions = monthDays.some((state) => state === 'available' || state === 'full')

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="block w-full rounded-2xl border border-line bg-paper-bright px-4 py-3 text-left transition hover:border-teal"
      >
        <span className="block text-xs font-bold uppercase tracking-wider text-slate">Date</span>
        <span className="mt-1.5 flex min-h-8 items-center justify-between text-sm font-semibold text-ink">
          <span className={value ? '' : 'text-slate-light'}>
            {value ? value.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'Select a date'}
          </span>
          <CalendarDays className="size-4 text-teal" />
        </span>
      </button>

      {open && (
        <div role="dialog" aria-label="Choose a date" className={`absolute left-0 z-30 w-72 rounded-2xl border border-line bg-white p-4 shadow-[0_20px_60px_color-mix(in_srgb,var(--color-ink)_18%,transparent)] ${above ? 'bottom-full mb-2' : 'mt-2'}`}>
          <div className="mb-3 flex items-center justify-between">
            <button type="button" onClick={() => setView(new Date(year, month - 1, 1))} disabled={!canGoBack} aria-label="Previous month" className="rounded-full p-1.5 text-ink transition hover:bg-mist disabled:opacity-30 disabled:hover:bg-transparent">
              <ChevronLeft className="size-4" />
            </button>
            <p className="font-display text-sm font-bold text-ink">{view.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>
            <button type="button" onClick={() => setView(new Date(year, month + 1, 1))} aria-label="Next month" className="rounded-full p-1.5 text-ink transition hover:bg-mist">
              <ChevronRight className="size-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((d) => (
              <span key={d} className="py-1 text-[11px] font-bold uppercase text-slate-light">{d}</span>
            ))}
            {cells.map((date, i) => {
              if (!date) return <span key={`blank-${i}`} />
              const past = date < today
              const selected = value && sameDay(date, value)
              const isToday = sameDay(date, today)
              const state = past ? undefined : days?.[isoDay(date)]
              const stateLabel = state && STATE_LABEL[state]
              return (
                <button
                  key={date.toISOString()}
                  type="button"
                  disabled={past}
                  aria-label={stateLabel ? `${date.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}, ${stateLabel}` : undefined}
                  onClick={() => {
                    onChange(date)
                    setOpen(false)
                  }}
                  className={`relative aspect-square rounded-full text-sm font-semibold transition ${
                    selected
                      ? 'bg-ink text-white'
                      : past
                        ? 'cursor-not-allowed text-line'
                        : `text-ink hover:bg-mist ${isToday ? 'ring-1 ring-teal' : ''}`
                  }`}
                >
                  {date.getDate()}
                  {(state === 'available' || state === 'full') && (
                    <span
                      aria-hidden
                      className={`absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full ${selected ? 'bg-white' : state === 'available' ? 'bg-teal' : 'bg-slate-light'}`}
                    />
                  )}
                </button>
              )
            })}
          </div>
          {availability && (
            <div className="mt-3 border-t border-line pt-3 text-xs leading-5 text-slate" aria-live="polite">
              {!shown || shown.status === 'loading' ? (
                <p className="text-slate-light">Checking sessions…</p>
              ) : shown.status === 'error' ? (
                <p>We couldn’t check sessions just now. You can still choose a date.</p>
              ) : hasSessions ? (
                <p className="flex flex-wrap gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-teal" aria-hidden />Sessions available</span>
                  {monthDays.includes('full') && <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-slate-light" aria-hidden />Full</span>}
                </p>
              ) : (
                <p>No sessions listed online this month yet. You can still choose a date.</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
