'use client'

import { useCallback, useEffect, useState } from 'react'
import { CalendarCheck, CalendarX, X } from 'lucide-react'
import { DatePicker } from '@/components/booking/date-picker'
import { focusRing } from '@/components/locations/primitives'
import { ApiError } from '@/lib/api/client'
import { bookingHref } from '@/lib/group-booking'
import { formatPrice } from '@/lib/locations'
import { cn } from '@/lib/utils'
import { sessionService } from '@/services/session.service'
import { calendarKey, useAvailabilityStore } from '@/store/availability.store'
import type { ApiSession } from '@/types/session'

/** Sessions read for one chosen day (the API's page size); only the count and lowest price are shown. */
const ONE_DAY = 50

type State = { status: 'idle' } | { status: 'loading' } | { status: 'ready'; sessions: ApiSession[]; total: number } | { status: 'error' }

const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const fromIsoDay = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const dayLabel = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })

/**
 * The day's sessions per activity (on a location page) or per location (on an activity page): how many times and the
 * lowest price, in the order the first session of each appears (start-time order from the API).
 */
function groupDay(sessions: ApiSession[], by: 'activity' | 'location') {
  const groups = new Map<string, { slug: string; name: string; times: number; lowest: ApiSession }>()
  for (const session of sessions) {
    const { slug, name } = session[by]
    const group = groups.get(slug)
    if (!group) groups.set(slug, { slug, name, times: 1, lowest: session })
    else {
      group.times += 1
      if (Number(session.price.amount) < Number(group.lowest.price.amount)) group.lowest = session
    }
  }
  return [...groups.values()]
}

const money = (amount: number, currency: string) => (currency === 'INR' ? formatPrice(amount) : `${amount.toFixed(2)} ${currency}`)

/**
 * "Check a date" panel under the "Book" card, for one location or one activity. The date picker marks days with
 * sessions (GET /availability/calendar, one month per request, loaded when the picker opens). Choosing a day checks
 * that day (GET /sessions for the date) and says only whether it is open: how many times and the lowest price, with a
 * link to /book for that date. The individual times are chosen on /book. Everything loads in the browser, so it is
 * current even though the page itself is cached.
 */
export function UpcomingSessions({ location, activity }: { location?: string; activity?: string }) {
  const [state, setState] = useState<State>({ status: 'idle' })
  /** The day chosen in the picker (YYYY-MM-DD), or null before one is chosen. */
  const [date, setDate] = useState<string | null>(null)

  const months = useAvailabilityStore((store) => store.months)
  const loadMonth = useAvailabilityStore((store) => store.loadMonth)
  const onShowMonth = useCallback(
    (monthStart: Date) => {
      const today = isoDay(new Date())
      const first = isoDay(monthStart)
      void loadMonth(location ?? '', activity ?? '', first < today ? today : first)
    },
    [location, activity, loadMonth],
  )
  const availability = {
    onShowMonth,
    month: (monthStart: Date) => months[calendarKey(location ?? '', activity ?? '', isoDay(monthStart).slice(0, 7))],
  }

  useEffect(() => {
    if (!date) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clearing the date returns the card to its idle state
      setState({ status: 'idle' })
      return
    }
    let active = true
    setState({ status: 'loading' })
    sessionService
      .list({ location, activity, from: date, to: date, limit: ONE_DAY })
      .then(({ items, pagination }) => active && setState({ status: 'ready', sessions: items, total: pagination.total }))
      .catch((error) => {
        console.error('[sessions] GET /sessions failed:', error instanceof ApiError ? `${error.status ?? ''} ${error.code ?? ''} ${error.message}` : error)
        if (active) setState({ status: 'error' })
      })
    return () => {
      active = false
    }
  }, [location, activity, date])

  // On a location page every session is at that location, so group by activity; on an activity page, by location.
  const by = location ? 'activity' : 'location'
  const groups = state.status === 'ready' ? groupDay(state.sessions, by) : []
  const times = state.status === 'ready' ? state.total : 0

  return (
    <section aria-labelledby="upcoming-sessions" className="rounded-3xl border border-line bg-white p-6 sm:p-7">
      <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">Live availability</p>
      <h2 id="upcoming-sessions" className="mt-2 font-display text-xl font-bold">Check a date</h2>
      <p className="mt-1 text-sm leading-6 text-slate-strong">Days marked with a dot have sessions open.</p>

      <div className="mt-4 flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <DatePicker value={date ? fromIsoDay(date) : null} onChange={(next) => setDate(isoDay(next))} availability={availability} />
        </div>
        {date && (
          <button type="button" onClick={() => setDate(null)} aria-label="Clear date" className={cn('flex size-12 shrink-0 items-center justify-center rounded-2xl border border-line text-slate transition hover:border-ink hover:text-ink', focusRing)}>
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>

      <div aria-live="polite">
        {state.status === 'loading' && <div className="mt-4 h-20 animate-pulse rounded-2xl bg-mist" aria-busy="true" aria-label="Checking this date" />}

        {state.status === 'error' && <p className="mt-4 text-sm leading-6 text-slate-strong">We couldn’t check this day. Please try again.</p>}

        {state.status === 'ready' && date && times === 0 && (
          <p className="mt-4 flex gap-2 rounded-2xl bg-mist px-4 py-3 text-sm leading-6 text-slate-strong">
            <CalendarX className="mt-0.5 size-4 shrink-0" aria-hidden />
            No sessions are open for online booking on {dayLabel(date)}. Try another date, or send a booking request and we’ll confirm a time with you.
          </p>
        )}

        {state.status === 'ready' && date && times > 0 && (
          <div className="mt-4 rounded-2xl border border-teal/30 bg-teal/5 px-4 py-3">
            <p className="flex items-center gap-2 font-display text-base font-bold">
              <CalendarCheck className="size-4 shrink-0 text-teal" aria-hidden />
              Open on {dayLabel(date)}
            </p>
            <ul className="mt-2 divide-y divide-line/70">
              {groups.map((group) => (
                <li key={group.slug} className="flex items-baseline justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-ink">{group.name}</span>
                    <span className="block text-xs text-slate-strong">{group.times === 1 ? '1 time available' : `${group.times} times available`}</span>
                  </span>
                  <span className="shrink-0 text-sm text-slate-strong">
                    from <span className="font-bold text-ink">{money(Number(group.lowest.price.amount), group.lowest.price.currency)}</span>
                    {group.lowest.price.unit === 'per_person' && <span className="text-slate"> /person</span>}
                  </span>
                </li>
              ))}
            </ul>
            <a href={bookingHref({ location, activity, date })} className={cn('mt-2 inline-flex text-sm font-bold text-teal hover:underline', focusRing)}>
              Book this date →
            </a>
          </div>
        )}
      </div>
    </section>
  )
}
