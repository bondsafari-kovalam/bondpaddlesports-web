'use client'

import { useCallback, useEffect, useState } from 'react'
import { ChevronDown, Clock, X } from 'lucide-react'
import { DatePicker } from '@/components/booking/date-picker'
import { SessionQuote } from '@/components/booking/session-quote'
import { focusRing } from '@/components/locations/primitives'
import { ApiError } from '@/lib/api/client'
import { bookingHref } from '@/lib/group-booking'
import { formatPrice } from '@/lib/locations'
import { cn } from '@/lib/utils'
import { sessionService } from '@/services/session.service'
import { calendarKey, useAvailabilityStore } from '@/store/availability.store'
import type { ApiSession } from '@/types/session'

/** How many upcoming sessions the panel lists; for one chosen day, up to the API's page size. */
const SHOWN = 6
const ONE_DAY = 50

type State = { status: 'loading' } | { status: 'ready'; sessions: ApiSession[]; total: number } | { status: 'error' }

const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const fromIsoDay = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const dayLabel = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })

/** Sessions grouped by local date, keeping the API's start-time order. */
function byDay(sessions: ApiSession[]) {
  const days = new Map<string, ApiSession[]>()
  for (const session of sessions) days.set(session.localDate, [...(days.get(session.localDate) ?? []), session])
  return [...days]
}

const price = (session: ApiSession) =>
  session.price.currency === 'INR' ? formatPrice(Number(session.price.amount)) : `${session.price.amount} ${session.price.currency}`

/**
 * The next bookable sessions (GET /sessions) for one location or one activity, shown under the "Book" card.
 * The date picker marks days with sessions (GET /availability/calendar, one month per request, loaded when the
 * picker opens); choosing a day lists that day's sessions. Everything loads in the browser, so seats left are current
 * even though the page itself is cached. Each session links to /book with its location, activity and date filled in.
 * If the upcoming list can't load, the panel hides itself.
 */
export function UpcomingSessions({ location, activity }: { location?: string; activity?: string }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  /** The day chosen in the picker (YYYY-MM-DD), or null for the next sessions on any day. */
  const [date, setDate] = useState<string | null>(null)
  /** The session whose price panel is open (POST /bookings/quote), if any. */
  const [openId, setOpenId] = useState<string | null>(null)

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
    let active = true
    setState({ status: 'loading' })
    sessionService
      .list(date ? { location, activity, from: date, to: date, limit: ONE_DAY } : { location, activity, limit: SHOWN })
      .then(({ items, pagination }) => active && setState({ status: 'ready', sessions: items, total: pagination.total }))
      .catch((error) => {
        console.error('[sessions] GET /sessions failed:', error instanceof ApiError ? `${error.status ?? ''} ${error.code ?? ''} ${error.message}` : error)
        if (active) setState({ status: 'error' })
      })
    return () => {
      active = false
    }
  }, [location, activity, date])

  if (state.status === 'error' && !date) return null

  const days = state.status === 'ready' ? byDay(state.sessions) : []
  // On a location page every session is at that location, so show the activity; on an activity page, the location.
  const detail = (session: ApiSession) => (location ? session.activity.name : session.location.name)

  return (
    <section aria-labelledby="upcoming-sessions" className="rounded-3xl border border-line bg-white p-6 sm:p-7">
      <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">Live availability</p>
      <h2 id="upcoming-sessions" className="mt-2 font-display text-xl font-bold">{date ? `Sessions on ${dayLabel(date)}` : 'Upcoming sessions'}</h2>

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

      {state.status === 'loading' && (
        <div className="mt-5 space-y-3" aria-busy="true" aria-label="Loading sessions">
          {[0, 1, 2].map((row) => <div key={row} className="h-14 animate-pulse rounded-2xl bg-mist" />)}
        </div>
      )}

      {state.status === 'error' && (
        <p className="mt-4 text-sm leading-6 text-slate-strong">We couldn’t load sessions for this day. Please try again.</p>
      )}

      {state.status === 'ready' && state.sessions.length === 0 && (
        <p className="mt-4 text-sm leading-6 text-slate-strong">
          {date
            ? 'No sessions are open for online booking on this day. Try another date: days marked with a dot have sessions.'
            : 'No sessions are open for online booking right now. Send a booking request and we’ll confirm a time with you.'}
        </p>
      )}

      {days.length > 0 && (
        <div className="mt-5 space-y-5">
          {days.map(([date, sessions]) => (
            <div key={date}>
              <p className="text-xs font-bold uppercase tracking-widest text-slate">{dayLabel(date)}</p>
              <ul className="mt-2 space-y-2">
                {sessions.map((session) => (
                  <li key={session.id}>
                    <button
                      type="button"
                      aria-expanded={openId === session.id}
                      onClick={() => setOpenId((current) => (current === session.id ? null : session.id))}
                      className={cn('group flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition hover:border-ink', openId === session.id ? 'border-ink' : 'border-line', focusRing)}
                    >
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 font-display text-base font-bold">
                          <Clock className="size-4 shrink-0 text-teal" aria-hidden />
                          {session.localStartTime}–{session.localEndTime}
                        </span>
                        <span className="block truncate text-sm text-slate-strong">{detail(session)}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-sm font-bold">{price(session)}<span className="font-normal text-slate"> /person</span></span>
                        <span className={cn('block text-xs', session.remainingSeats <= 3 ? 'font-bold text-danger' : 'text-teal-strong')}>
                          {session.remainingSeats === 1 ? '1 place left' : `${session.remainingSeats} places left`}
                        </span>
                      </span>
                      <ChevronDown className={cn('size-4 shrink-0 text-slate transition group-hover:text-ink', openId === session.id && 'rotate-180')} aria-hidden />
                    </button>
                    {openId === session.id && <SessionQuote session={session} />}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {state.status === 'ready' && state.total > state.sessions.length && (
            <a href={bookingHref({ location, activity, date: date ?? undefined })} className={cn('inline-flex text-sm font-bold text-teal', focusRing)}>
              See all {state.total} sessions →
            </a>
          )}
        </div>
      )}
    </section>
  )
}
