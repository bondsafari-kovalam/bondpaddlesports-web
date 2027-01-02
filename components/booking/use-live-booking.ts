'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { toLiveSession, type Session } from '@/lib/booking'
import type { LineQuote } from '@/lib/booking-status'
import type { ActivityPick } from '@/lib/group-booking'
import { toSelection } from '@/lib/group-booking-service'
import { bookingService, quoteErrorMessage } from '@/services/booking.service'
import { loadBookingCatalogue, type CatalogueResult } from '@/services/booking-search.service'
import { sessionService } from '@/services/session.service'
import { calendarKey, useAvailabilityStore } from '@/store/availability.store'
import type { CalendarDayState } from '@/types/availability'

export type BookingCatalogue = (CatalogueResult | { status: 'loading' }) & { retry: () => void }

/**
 * The locations and activities guests can book (GET /locations + GET /locations/{slug}/activities). Loaded in the
 * browser, so each guest's own connection counts towards the API's rate limit, unless the page already has it
 * (`initial`). A server-side failure (possibly a cached page) is tried once more from the browser; after that a
 * failure is shown with a retry, never replaced by built-in choices.
 */
export function useBookingCatalogue(initial?: CatalogueResult): BookingCatalogue {
  const [state, setState] = useState<CatalogueResult | { status: 'loading' }>(initial?.status === 'ready' ? initial : { status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (initial?.status === 'ready' && attempt === 0) return
    let active = true
    void loadBookingCatalogue().then((result) => active && setState(result))
    return () => {
      active = false
    }
  }, [attempt, initial])
  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])
  return { ...state, retry }
}

/** First day to ask the calendar for in `month` (YYYY-MM): today in the current month, the 1st otherwise. */
const monthFrom = (month: string, today: string) => (today.startsWith(month) ? today : `${month}-01`)

export type DayStates = {
  /** Every month needed has loaded (`ready`), one is still loading, or one failed. */
  status: 'idle' | 'loading' | 'ready' | 'error'
  /** A day's state at the location (all activities), once its month has loaded. */
  state: (iso: string) => CalendarDayState | undefined
  retry: () => void
}

/**
 * Which days have sessions at a location (GET /availability/calendar, every activity), for the months that
 * `dates` fall in. Uses the shared availability store: one request per location and month per visit, and a
 * failed month is asked for again on retry.
 */
export function useLocationCalendar(location: string | undefined, dates: string[], today: string, enabled: boolean): DayStates {
  const monthEntries = useAvailabilityStore((store) => store.months)
  const loadMonth = useAvailabilityStore((store) => store.loadMonth)
  const months = useMemo(() => [...new Set(dates.filter((date) => date && date >= today).map((date) => date.slice(0, 7)))].sort(), [dates, today])
  const signature = months.join(',')
  const load = useCallback(() => {
    if (!location || !today) return
    for (const month of months) void loadMonth(location, '', monthFrom(month, today))
    // `months` is fully described by `signature`.
  }, [location, today, signature, loadMonth]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (enabled) load()
  }, [enabled, load])

  if (!enabled || !location || !months.length) return { status: 'idle', state: () => undefined, retry: load }
  const entries = months.map((month) => monthEntries[calendarKey(location, '', month)])
  const status = entries.some((entry) => entry?.status === 'error') ? 'error' : entries.every((entry) => entry?.status === 'ready') ? 'ready' : 'loading'
  return {
    status,
    state: (iso) => {
      const entry = monthEntries[calendarKey(location, '', iso.slice(0, 7))]
      return entry?.status === 'ready' ? entry.days[iso] : undefined
    },
    retry: load,
  }
}

/**
 * One day's state at a location, loading its month first if needed (undefined when it can't be told). Used when
 * the guest changes location, to tell whether their date still has times there.
 */
export async function dayStateAt(location: string, iso: string, today: string): Promise<CalendarDayState | undefined> {
  const store = useAvailabilityStore.getState()
  await store.loadMonth(location, '', monthFrom(iso.slice(0, 7), today))
  const entry = useAvailabilityStore.getState().months[calendarKey(location, '', iso.slice(0, 7))]
  return entry?.status === 'ready' ? entry.days[iso] : undefined
}

/** Largest page GET /sessions serves; one location's sessions on one day fit easily. */
const DAY_LIMIT = 100
/** Wait this long after the last change before quoting again (POST /bookings/quote is rate limited). */
const QUOTE_DELAY_MS = 350

export type LiveSessions = { status: 'idle' | 'loading' | 'ready' | 'error'; sessions: Session[]; reload: () => void }

/** Bookable sessions at a location on one day (GET /sessions?location&from=date&to=date), every activity. */
export function useLiveSessions(location: string | undefined, date: string, enabled: boolean): LiveSessions {
  const [state, setState] = useState<{ key: string; status: LiveSessions['status']; sessions: Session[] }>({ key: '', status: 'idle', sessions: [] })
  const [attempt, setAttempt] = useState(0)
  const key = enabled && location && date ? `${location}|${date}` : ''

  useEffect(() => {
    if (!key || !location) return
    let active = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- shows the loading state at once when the request inputs change; the request itself is async
    setState((current) => ({ key, status: 'loading', sessions: current.key === key ? current.sessions : [] }))
    sessionService
      .list({ location, from: date, to: date, limit: DAY_LIMIT })
      .then(({ items }) => active && setState({ key, status: 'ready', sessions: items.map(toLiveSession) }))
      .catch((error) => {
        console.error('[booking] GET /sessions failed:', error)
        if (active) setState({ key, status: 'error', sessions: [] })
      })
    return () => {
      active = false
    }
  }, [key, location, date, attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  if (!key) return { status: 'idle', sessions: [], reload }
  return { status: state.key === key ? state.status : 'loading', sessions: state.key === key ? state.sessions : [], reload }
}

/** Server quotes (POST /bookings/quote) for every activity that has a time, keyed by activity slug. */
export function useLiveQuotes(lines: ActivityPick[]): Record<string, LineQuote> {
  const wanted = useMemo(() => lines.filter((line) => line.sessionId && line.people > 0), [lines])
  const signature = wanted.map((line) => `${line.slug}:${JSON.stringify(toSelection(line))}`).join('|')
  const [quotes, setQuotes] = useState<{ signature: string; values: Record<string, LineQuote> }>({ signature: '', values: {} })

  useEffect(() => {
    if (!signature) return
    let active = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- shows the loading state at once when the request inputs change; the request itself is async
    setQuotes(() => ({ signature, values: Object.fromEntries(wanted.map((line) => [line.slug, { status: 'loading' } as LineQuote])) }))
    const timer = setTimeout(() => {
      for (const line of wanted) {
        bookingService
          .quote(toSelection(line))
          .then((quote): LineQuote => ({ status: 'ready', quote }))
          .catch((error): LineQuote => {
            console.error('[booking] POST /bookings/quote failed:', error)
            return { status: 'error', message: quoteErrorMessage(error, line.people) }
          })
          .then((result) => {
            if (active) setQuotes((current) => (current.signature === signature ? { signature, values: { ...current.values, [line.slug]: result } } : current))
          })
      }
    }, QUOTE_DELAY_MS)
    return () => {
      active = false
      clearTimeout(timer)
    }
    // `wanted` is fully described by `signature`.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `wanted` is fully described by `signature` (see the comment above)
  }, [signature])

  return signature && quotes.signature === signature ? quotes.values : Object.fromEntries(wanted.map((line) => [line.slug, { status: 'loading' } as LineQuote]))
}
