'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertCircle, CalendarDays, CheckCircle2, Clock, CreditCard, Info, Loader2, MapPin, Users, XCircle } from 'lucide-react'
import { focusRing } from '@/components/locations/primitives'
import { pollConfirmation } from '@/lib/booking-status'
import { isGroupReference, readBookingToken, readGroupMembers, saveBookingAccess } from '@/lib/booking-token'
import { whatsappHref } from '@/lib/contact'
import { formatMinor } from '@/lib/money'
import { openCheckout } from '@/lib/razorpay'
import { CONTACT, ROUTES } from '@/lib/site'
import { cn } from '@/lib/utils'
import { bookingErrorMessage, bookingService, failedPaymentReason } from '@/services/booking.service'
import { ApiError } from '@/lib/api/client'
import type { BookingStatus, GuestBooking, PaymentStatus, VerifyOutcome } from '@/types/booking'

type Load = { status: 'loading' } | { status: 'no-access' } | { status: 'not-found' } | { status: 'error'; message: string } | { status: 'ready'; bookings: GuestBooking[] }
type Notice = { tone: 'success' | 'info' | 'danger'; text: ReactNode } | null

const STATUS: Record<BookingStatus, { label: string; tone: string }> = {
  pending_payment: { label: 'Awaiting payment', tone: 'bg-sand-soft text-sand-ink' },
  confirmed: { label: 'Confirmed', tone: 'bg-success-soft text-success' },
  expired: { label: 'Hold expired', tone: 'bg-mist text-slate-strong' },
  cancelled: { label: 'Cancelled', tone: 'bg-danger-soft text-danger' },
  completed: { label: 'Completed', tone: 'bg-mist text-slate-strong' },
  no_show: { label: 'No-show', tone: 'bg-mist text-slate-strong' },
}

const PAYMENT: Record<PaymentStatus, string> = {
  unpaid: 'Not paid',
  failed: 'Payment failed',
  deposit_paid: 'Deposit paid',
  paid: 'Paid in full',
  refund_pending: 'Refund under review',
  partially_refunded: 'Partly refunded',
  refunded: 'Refunded',
}

const VERIFY_MESSAGE: Record<VerifyOutcome, Notice> = {
  confirmed: { tone: 'success', text: 'Payment received. Your booking is confirmed!' },
  late_confirmed: { tone: 'success', text: 'Payment received. Your booking is confirmed!' },
  already_applied: { tone: 'success', text: 'This payment was already applied. Your booking is confirmed.' },
  refund_required_capacity: { tone: 'danger', text: 'Your payment arrived after the places were released, and the session is now full. We will refund you; message us with your reference if you have questions.' },
  refund_required_cancelled: { tone: 'danger', text: 'Your payment arrived after this booking was cancelled. We will refund you; message us with your reference if you have questions.' },
  duplicate_payment: { tone: 'info', text: 'This booking was already paid, so this second payment will be refunded.' },
  ignored_captured: { tone: 'info', text: 'Payment received. We’re checking it and will confirm your booking shortly.' },
}

function when(booking: GuestBooking) {
  if (!booking.session.startsAt) return 'Time to be confirmed'
  const timeZone = booking.location.timezone ?? 'Asia/Kolkata'
  const start = new Date(booking.session.startsAt)
  const day = start.toLocaleDateString('en-IN', { timeZone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  const time = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false })
  return `${day} · ${time(booking.session.startsAt)}${booking.session.endsAt ? `–${time(booking.session.endsAt)}` : ''}`
}

const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
const sum = (bookings: GuestBooking[], pick: (booking: GuestBooking) => string) => bookings.reduce((total, booking) => total + BigInt(pick(booking)), BigInt(0)).toString()

/** Seconds left until `iso`, updated every second (0 once passed). */
function useCountdown(iso: string | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!iso) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [iso])
  return iso ? Math.max(0, Math.floor((new Date(iso).getTime() - now) / 1000)) : 0
}

/**
 * A guest's booking (BPS-…) or group of bookings (BPG-…): status, amounts, payment through Razorpay and cancellation.
 * Access uses the token saved in this browser when the booking was made (or a `#token=` link, which is saved and
 * removed from the address bar). `?pay=1` opens payment straight away, as the booking flow does after Confirm.
 */
export function BookingManage({ reference }: { reference: string }) {
  const group = isGroupReference(reference)
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [token, setToken] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const [paying, setPaying] = useState(false)
  /** Paid in Razorpay; waiting for the API to confirm (verify call or webhook). Paying again is blocked meanwhile. */
  const [confirming, setConfirming] = useState(false)
  const [cancelling, setCancelling] = useState<string | null>(null)
  const autoPay = useRef(false)

  /**
   * Loads the booking(s). `quiet`: a background check (payment confirmation, hold ended) keeps the page as it is when
   * the request fails, instead of replacing it with an error.
   */
  const fetchAll = useCallback(async (accessToken: string, quiet = false): Promise<GuestBooking[] | null> => {
    const refs = group ? readGroupMembers(reference) : [reference]
    if (!refs?.length) {
      setLoad({ status: 'no-access' })
      return null
    }
    try {
      const loaded = await Promise.all(refs.map((ref) => bookingService.get(ref, accessToken)))
      setLoad({ status: 'ready', bookings: loaded })
      return loaded
    } catch (error) {
      // 400: not a booking reference at all; 404: unknown reference or wrong token (the API doesn't say which).
      const missing = error instanceof ApiError && (error.status === 404 || error.status === 400)
      // Expected answers aren't errors worth reporting; anything else is.
      if (!missing) console.error('[booking] GET /bookings/{reference} failed:', error instanceof ApiError ? `${error.status ?? ''} ${error.code ?? ''}` : error)
      if (quiet) return null
      setLoad(missing ? { status: 'not-found' } : { status: 'error', message: bookingErrorMessage(error) })
      return null
    }
  }, [group, reference])

  useEffect(() => {
    // A link with #token=… (e.g. from a confirmation email) grants access in this browser too.
    const fromHash = new URLSearchParams(window.location.hash.slice(1)).get('token')
    if (fromHash && /^[\w-]{20,100}$/.test(fromHash)) saveBookingAccess(reference, fromHash)
    const url = new URL(window.location.href)
    autoPay.current = url.searchParams.get('pay') === '1'
    if (fromHash || autoPay.current) {
      url.hash = ''
      url.searchParams.delete('pay')
      window.history.replaceState(null, '', url)
    }
    const saved = readBookingToken(reference)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the access token lives in localStorage, which only exists after mount
    setToken(saved)
    if (!saved) {
      setLoad({ status: 'no-access' })
      return
    }
    void fetchAll(saved)
  }, [reference, group, fetchAll])

  const bookings = load.status === 'ready' ? load.bookings : []
  const pending = bookings.filter((booking) => booking.status === 'pending_payment' && booking.holdActive)
  const holdEnds = pending.length ? pending.map((booking) => booking.holdExpiresAt).sort()[0] : null
  const secondsLeft = useCountdown(holdEnds)
  const dueNow = pending.length ? sum(pending, (booking) => booking.amounts.amountDueNowMinor) : '0'
  const currency = bookings[0]?.amounts.currency ?? 'INR'

  /**
   * Razorpay took the money but the verify call didn't settle the booking (connection lost, API busy, or the payment
   * still being captured). Razorpay's webhook (POST /payments/webhook, server to server) confirms it independently,
   * so watch the booking until it leaves "awaiting payment" instead of inviting the guest to pay twice.
   */
  const awaitConfirmation = useCallback(async (accessToken: string) => {
    setConfirming(true)
    setNotice({ tone: 'info', text: 'Payment received, confirming your booking… Please don’t pay again.' })
    try {
      // Every 3 s for up to 30 s; each read covers every booking of a group, with the booking token.
      const state = await pollConfirmation(() => fetchAll(accessToken, true))
      if (state === 'confirmed') setNotice(VERIFY_MESSAGE.confirmed)
      else if (state === 'not-confirmed') setNotice({ tone: 'danger', text: 'Your payment was received, but the booking couldn’t be confirmed, so it will be refunded. Message us with your reference if you have questions.' })
      else setNotice({ tone: 'info', text: `We’re confirming your payment, you’ll hear from us shortly. Your reference is ${reference}. Please don’t pay again.` })
    } finally {
      setConfirming(false)
    }
  }, [fetchAll, reference])

  const pay = useCallback(async () => {
    if (!token || paying || confirming) return
    setPaying(true)
    setNotice(null)
    let handedOff = false
    try {
      const order = await bookingService.paymentOrder(group ? { groupReference: reference } : { bookingReference: reference }, token)
      const result = await openCheckout(order)
      if (result.status === 'paid') {
        try {
          const verified = await bookingService.verifyPayment(result.response)
          if (verified.outcome === 'ignored_captured') {
            handedOff = true
          } else {
            setNotice(VERIFY_MESSAGE[verified.outcome])
          }
        } catch (error) {
          console.error('[booking] POST /payments/verify failed:', error)
          // "Payment failed" only when verify says so. Anything else (network error, timeout, 5xx, 429, unknown_order)
          // may mean the money was taken: Razorpay's webhook still confirms the booking, so wait for it instead.
          const reason = failedPaymentReason(error)
          if (reason === 'payment_failed') {
            setNotice({ tone: 'danger', text: 'Payment failed and nothing was charged. You can try again while your places are held.' })
          } else if (reason) {
            setNotice({ tone: 'danger', text: `Payment failed. If money left your account, message us with your reference ${reference}.` })
          } else {
            handedOff = true
          }
        }
      } else if (result.status === 'failed') {
        setNotice({ tone: 'danger', text: `Payment didn’t go through${result.message ? `: ${result.message}` : ''}. You can try again while your places are held.` })
      } else {
        setNotice({ tone: 'info', text: 'Payment not completed. Your places stay held until the timer runs out.' })
      }
    } catch (error) {
      console.error('[booking] payment failed:', error)
      setNotice({ tone: 'danger', text: error instanceof ApiError ? bookingErrorMessage(error) : 'The payment window couldn’t open. Check your connection and try again.' })
    } finally {
      setPaying(false)
      if (handedOff) await awaitConfirmation(token)
      else await fetchAll(token, true)
    }
  }, [token, paying, confirming, group, reference, fetchAll, awaitConfirmation])

  // When the hold runs out, read the booking again once: the API then reports it as expired.
  const expiredChecked = useRef<string | null>(null)
  useEffect(() => {
    if (!token || !holdEnds || secondsLeft > 0 || paying || confirming || expiredChecked.current === holdEnds) return
    expiredChecked.current = holdEnds
    // A moment after the deadline, so the server has passed it too.
    setTimeout(() => void fetchAll(token, true), 2000)
  }, [token, holdEnds, secondsLeft, paying, confirming, fetchAll])

  // After Confirm on /book: open payment once the booking has loaded.
  useEffect(() => {
    if (autoPay.current && pending.length && !paying) {
      autoPay.current = false
      void pay()
    }
  }, [pending.length, paying, pay])

  async function cancel(booking: GuestBooking, reason: string) {
    if (!token) return
    setCancelling(booking.reference)
    setNotice(null)
    try {
      const result = await bookingService.cancel(booking.reference, token, reason.trim() || undefined)
      setNotice({
        tone: 'info',
        text: result.cancellation.refund === 'pending_review' ? 'Booking cancelled. Our team will review a refund of what you paid and contact you.' : 'Booking cancelled and your places released.',
      })
    } catch (error) {
      console.error('[booking] cancel failed:', error)
      setNotice({ tone: 'danger', text: bookingErrorMessage(error) })
    } finally {
      setCancelling(null)
      await fetchAll(token, true)
    }
  }

  const contactHref = whatsappHref(`Booking ${reference}`) ?? (CONTACT.phone ? `tel:${CONTACT.phone.replace(/\s/g, '')}` : ROUTES.contact)

  if (load.status === 'loading') {
    return <div className="space-y-3" aria-busy="true" aria-label="Loading booking">{[0, 1].map((i) => <div key={i} className="h-28 animate-pulse rounded-3xl bg-mist" />)}</div>
  }
  if (load.status !== 'ready') {
    const text =
      load.status === 'no-access'
        ? 'This booking can only be opened in the browser it was made in, or from the link in your confirmation.'
        : load.status === 'not-found'
          ? 'We couldn’t find this booking. Check the reference, or open the link from your confirmation.'
          : load.message
    return (
      <div className="rounded-3xl border border-line bg-white p-6 sm:p-8">
        <p className="flex gap-3 text-sm leading-6 text-slate-strong"><AlertCircle className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />{text}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href={contactHref} className={cn('inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-xs font-extrabold uppercase tracking-widest text-white', focusRing)}>Message us</a>
          {load.status === 'error' && token && <button type="button" onClick={() => fetchAll(token)} className={cn('inline-flex min-h-11 items-center rounded-full border border-line px-5 text-xs font-bold uppercase tracking-widest', focusRing)}>Try again</button>}
        </div>
      </div>
    )
  }

  const allConfirmed = bookings.every((booking) => booking.status === 'confirmed' || booking.status === 'completed')
  const anyExpired = bookings.some((booking) => booking.status === 'expired')

  return (
    <div className="space-y-6">
      {notice && (
        <p role={notice.tone === 'danger' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-2xl p-4 text-sm leading-6', notice.tone === 'success' ? 'bg-success-soft text-success' : notice.tone === 'danger' ? 'bg-danger-soft text-danger' : 'bg-mist text-slate-strong')}>
          {notice.tone === 'success' ? <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden /> : notice.tone === 'danger' ? <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden /> : <Info className="mt-0.5 size-5 shrink-0" aria-hidden />}
          <span>{notice.text}</span>
        </p>
      )}

      {pending.length > 0 && (
        <section className="rounded-3xl bg-ink p-6 text-white sm:p-8" aria-labelledby="pay-heading">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-sand">Almost done</p>
          <h2 id="pay-heading" className="mt-2 font-display text-2xl font-bold sm:text-3xl">Pay {formatMinor(dueNow, currency)} to confirm</h2>
          <p className="mt-3 flex items-center gap-2 text-sm text-white/80" aria-live="off">
            <Clock className="size-4" aria-hidden />
            {secondsLeft > 0 ? <>Places held for <strong className="tabular-nums text-white">{Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}</strong> (until {clock(holdEnds!)})</> : 'The hold is ending…'}
          </p>
          <button type="button" onClick={pay} disabled={paying || confirming || secondsLeft === 0} className={cn('mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-sand px-6 text-sm font-extrabold uppercase tracking-widest text-ink transition hover:brightness-95 disabled:opacity-60 sm:w-auto', focusRing)}>
            {paying || confirming ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CreditCard className="size-4" aria-hidden />}
            {confirming ? 'Confirming payment' : paying ? 'Opening payment' : `Pay ${formatMinor(dueNow, currency)}`}
          </button>
          <p className="mt-3 text-xs text-white/60">Secure payment by Razorpay: UPI, cards and netbanking.</p>
        </section>
      )}

      {allConfirmed && !notice && (
        <p className="flex gap-3 rounded-2xl bg-success-soft p-4 text-sm leading-6 text-success"><CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />Your booking is confirmed. See you on the water!</p>
      )}
      {anyExpired && (
        <p className="flex gap-3 rounded-2xl bg-mist p-4 text-sm leading-6 text-slate-strong"><Info className="mt-0.5 size-5 shrink-0 text-teal" aria-hidden /><span>The hold on {bookings.length > 1 ? 'some of these places' : 'these places'} ended before payment, so they were released. <a href={ROUTES.book} className="font-semibold text-teal hover:underline">Book again</a></span></p>
      )}

      <ul className="space-y-4">
        {bookings.map((booking) => (
          <BookingCard key={booking.reference} booking={booking} cancelling={cancelling === booking.reference} onCancel={(reason) => cancel(booking, reason)} />
        ))}
      </ul>

      {bookings.length > 1 && (
        <dl className="grid gap-2 rounded-3xl border border-line bg-white p-5 text-sm sm:p-6">
          <div className="flex justify-between"><dt className="text-slate-strong">Total for all activities</dt><dd className="font-bold">{formatMinor(sum(bookings, (booking) => booking.amounts.totalMinor), currency)}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-strong">Paid</dt><dd>{formatMinor(sum(bookings, (booking) => booking.amounts.amountPaidMinor), currency)}</dd></div>
        </dl>
      )}

      <p className="text-sm text-slate">Questions or changes? <a href={contactHref} className="font-semibold text-teal hover:underline">Message us</a> with your reference <strong className="text-ink">{reference}</strong>.</p>
    </div>
  )
}

function BookingCard({ booking, cancelling, onCancel }: { booking: GuestBooking; cancelling: boolean; onCancel: (reason: string) => void }) {
  const [confirming, setConfirming] = useState(false)
  const [reason, setReason] = useState('')
  const status = STATUS[booking.status]
  // eslint-disable-next-line react-hooks/purity -- whether the session has started is re-read on each render; the API refuses a late cancellation anyway
  const started = booking.session.startsAt ? new Date(booking.session.startsAt).getTime() <= Date.now() : false
  const cancellable = booking.status === 'pending_payment' || (booking.status === 'confirmed' && !started)
  const { amounts } = booking
  const paidSomething = BigInt(amounts.amountPaidMinor) > BigInt(0)

  return (
    <li className="rounded-3xl border border-line bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-slate">{booking.reference}</p>
          <h3 className="mt-1 font-display text-2xl font-bold">{booking.activity.name ?? 'Activity'}</h3>
        </div>
        <span className={cn('rounded-full px-3 py-1 text-xs font-bold', status.tone)}>{status.label}</span>
      </div>
      <ul className="mt-4 grid gap-2 text-sm text-slate-strong sm:grid-cols-3">
        <li className="flex items-center gap-2"><CalendarDays className="size-4 shrink-0 text-teal" aria-hidden />{when(booking)}</li>
        <li className="flex items-center gap-2"><MapPin className="size-4 shrink-0 text-teal" aria-hidden />{booking.location.name ?? '—'}</li>
        <li className="flex items-center gap-2"><Users className="size-4 shrink-0 text-teal" aria-hidden />{booking.seats} {booking.seats === 1 ? 'person' : 'people'}</li>
      </ul>
      <dl className="mt-5 grid gap-1.5 border-t border-line pt-4 text-sm">
        {booking.items?.length ? (
          <>
            {booking.items.map((item) => <div key={item.optionId} className="flex justify-between gap-3"><dt className="text-slate-strong">{item.quantity} × {item.name}</dt><dd>{formatMinor(item.totalMinor, amounts.currency)}</dd></div>)}
            <div className="flex justify-between"><dt className="text-slate-strong">Total</dt><dd className="font-bold">{formatMinor(amounts.totalMinor, amounts.currency)}</dd></div>
          </>
        ) : (
          <div className="flex justify-between"><dt className="text-slate-strong">{formatMinor(amounts.unitPriceMinor, amounts.currency)} × {booking.seats}</dt><dd className="font-bold">{formatMinor(amounts.totalMinor, amounts.currency)}</dd></div>
        )}
        <div className="flex justify-between"><dt className="text-slate-strong">Paid · {PAYMENT[booking.paymentStatus]}</dt><dd>{formatMinor(amounts.amountPaidMinor, amounts.currency)}</dd></div>
        {BigInt(amounts.refundedMinor) > BigInt(0) && <div className="flex justify-between"><dt className="text-slate-strong">Refunded</dt><dd>{formatMinor(amounts.refundedMinor, amounts.currency)}</dd></div>}
        {booking.status === 'confirmed' && BigInt(amounts.balanceMinor) > BigInt(0) && <div className="flex justify-between"><dt className="text-slate-strong">Balance on the day</dt><dd>{formatMinor(amounts.balanceMinor, amounts.currency)}</dd></div>}
      </dl>

      {cancellable && !confirming && (
        <button type="button" onClick={() => setConfirming(true)} className={cn('mt-5 inline-flex min-h-11 items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate transition hover:text-danger', focusRing)}>
          <XCircle className="size-4" aria-hidden />Cancel booking
        </button>
      )}
      {cancellable && confirming && (
        <div className="mt-5 rounded-2xl bg-danger-soft/60 p-4">
          <p className="text-sm font-semibold text-ink">Cancel this booking?</p>
          <p className="mt-1 text-xs leading-5 text-slate-strong">
            {paidSomething ? 'Your places are released. Refunds aren’t automatic yet: our team reviews each one and contacts you.' : 'Your places are released and nothing is charged.'}
          </p>
          <label className="mt-3 block text-xs font-semibold text-slate-strong">
            Reason (optional)
            <input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-teal" placeholder="e.g. Plans changed" />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => onCancel(reason)} disabled={cancelling} className={cn('inline-flex min-h-11 items-center gap-2 rounded-full bg-danger px-5 text-xs font-extrabold uppercase tracking-widest text-white disabled:opacity-60', focusRing)}>
              {cancelling && <Loader2 className="size-4 animate-spin" aria-hidden />}Yes, cancel
            </button>
            <button type="button" onClick={() => setConfirming(false)} disabled={cancelling} className={cn('inline-flex min-h-11 items-center rounded-full border border-line bg-white px-5 text-xs font-bold uppercase tracking-widest', focusRing)}>Keep booking</button>
          </div>
        </div>
      )}
    </li>
  )
}
