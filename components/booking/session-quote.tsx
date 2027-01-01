'use client'

import { useEffect, useState } from 'react'
import { ArrowRight, Minus, Plus } from 'lucide-react'
import { focusRing } from '@/components/locations/primitives'
import { bookingHref } from '@/lib/group-booking'
import { formatMinor } from '@/lib/money'
import { cn } from '@/lib/utils'
import { bookingService, quoteErrorMessage } from '@/services/booking.service'
import type { ApiQuote } from '@/types/booking'
import type { ApiSession } from '@/types/session'

/** Wait this long after the last +/− before asking for a new quote. */
const QUOTE_DELAY_MS = 350

type QuoteState = { status: 'loading' } | { status: 'ready'; quote: ApiQuote } | { status: 'error'; message: string }

function depositLabel(quote: ApiQuote) {
  const { ruleType, percentageBp } = quote.deposit
  if (ruleType === 'full') return 'Pay now (full amount)'
  if (ruleType === 'percentage' && percentageBp != null) return `Deposit now (${percentageBp / 100}%)`
  return 'Deposit now'
}

/**
 * The price of one session for a chosen party size, from POST /bookings/quote (server-computed; holds no seats).
 * Shown when a guest opens a session in the "Upcoming sessions" card; "Continue to book" hands the session's
 * location, activity, date and party size to /book.
 */
export function SessionQuote({ session }: { session: ApiSession }) {
  const min = Math.max(1, session.minPerBooking)
  const max = Math.max(min, Math.min(session.maxPerBooking, session.remainingSeats))
  const [seats, setSeats] = useState(min)
  const [state, setState] = useState<QuoteState>({ status: 'loading' })

  useEffect(() => {
    let active = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- shows the loading state at once when the request inputs change; the request itself is async
    setState({ status: 'loading' })
    const timer = setTimeout(() => {
      bookingService
        .quote({ sessionId: session.id, seats })
        .then((quote) => active && setState({ status: 'ready', quote }))
        .catch((error) => {
          console.error('[bookings] POST /bookings/quote failed:', error)
          if (active) setState({ status: 'error', message: quoteErrorMessage(error, seats) })
        })
    }, QUOTE_DELAY_MS)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [session.id, seats])

  const stepButton = cn('flex size-9 items-center justify-center rounded-full border border-line transition hover:border-ink disabled:opacity-30 disabled:hover:border-line', focusRing)
  const quote = state.status === 'ready' ? state.quote : null
  const href = bookingHref({ location: session.location.slug, activity: session.activity.slug, date: session.localDate, session: session.id, people: seats })

  return (
    <div className="mt-2 rounded-2xl bg-mist p-4" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold">People</p>
          <p className="text-xs text-slate">{min === max ? `${min} per booking` : `${min}–${max} per booking`}</p>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" className={stepButton} onClick={() => setSeats((n) => Math.max(min, n - 1))} disabled={seats <= min} aria-label="One person fewer">
            <Minus className="size-4" aria-hidden />
          </button>
          <span className="w-6 text-center font-display text-lg font-bold tabular-nums" aria-label={`${seats} people`}>{seats}</span>
          <button type="button" className={stepButton} onClick={() => setSeats((n) => Math.min(max, n + 1))} disabled={seats >= max} aria-label="One person more">
            <Plus className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      <dl className={cn('mt-4 space-y-1.5 border-t border-line pt-3 text-sm transition-opacity', state.status === 'loading' && 'opacity-50')} aria-busy={state.status === 'loading'}>
        {state.status === 'error' ? (
          <p className="text-sm leading-6 text-danger">{state.message}</p>
        ) : quote ? (
          <>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-strong">{formatMinor(quote.unitPriceMinor, quote.currency)} × {quote.participants}</dt>
              <dd className="font-bold tabular-nums">{formatMinor(quote.totalMinor, quote.currency)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-strong">{depositLabel(quote)}</dt>
              <dd className="font-bold tabular-nums text-teal-strong">{formatMinor(quote.depositMinor, quote.currency)}</dd>
            </div>
            {BigInt(quote.balanceMinor) > BigInt(0) && (
              <div className="flex justify-between gap-3">
                <dt className="text-slate-strong">Balance on the day</dt>
                <dd className="tabular-nums">{formatMinor(quote.balanceMinor, quote.currency)}</dd>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-slate">Working out the price…</p>
        )}
      </dl>

      {quote && (
        <>
          <a href={href} className={cn('mt-4 flex min-h-11 w-full items-center justify-center rounded-2xl bg-ink px-4 text-xs font-extrabold uppercase tracking-widest text-white transition hover:bg-ink-soft', focusRing)}>
            Continue to book <ArrowRight className="ml-2 size-4" aria-hidden />
          </a>
          <p className="mt-2 text-center text-xs text-slate">Places are held for {quote.holdMinutes} minutes once you start checkout.</p>
        </>
      )}
    </div>
  )
}
