'use client'

import { useCallback, useEffect } from 'react'
import { AlertCircle, ArrowRight, CalendarDays } from 'lucide-react'
import { DatePicker } from '@/components/booking/date-picker'
import { useBookingCatalogue } from '@/components/booking/use-live-booking'
import { SelectMenu } from '@/components/ui/select-menu'
import { whatsappHref } from '@/lib/contact'
import { bookingHref } from '@/lib/group-booking'
import { ROUTES } from '@/lib/site'
import type { CatalogueResult, SearchLocation } from '@/services/booking-search.service'
import { calendarKey, useAvailabilityStore } from '@/store/availability.store'
import { useBookingSearchStore } from '@/store/booking-search.store'

const toIsoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const fromIsoDay = (day: string) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d) }
const NO_LOCATIONS: SearchLocation[] = []

/**
 * The homepage "Where will you go?" panel: the only interactive part of the home page.
 *
 * `initial`: operating locations and their activities from the Admin Panel (GET /locations and
 * GET /locations/{slug}/activities), or the error the server met; the panel then retries from the browser and
 * offers "Try again" and WhatsApp, never built-in choices. The date picker also marks the days
 * that have sessions (GET /availability/calendar).
 */
export function HomeBooking({ initial }: { initial: CatalogueResult }) {
  const catalogue = useBookingCatalogue(initial)
  const locations = catalogue.status === 'ready' ? catalogue.locations : NO_LOCATIONS
  const contactHref = whatsappHref() ?? ROUTES.contact
  const { location: savedLocation, activity: savedActivity, date: isoDate, setLocation, setActivity, setDate } = useBookingSearchStore()
  const date = isoDate ? fromIsoDay(isoDate) : null

  // Saved choices that are no longer offered fall back to the first location / any activity.
  const location = locations.find((item) => item.slug === savedLocation) ?? locations[0]
  const activity = location?.activities.find((item) => item.slug === savedActivity)?.slug ?? ''

  // Load the saved search after the first render, so it matches the server-rendered HTML.
  useEffect(() => { useBookingSearchStore.persist.rehydrate() }, [])
  // Hands the search to the booking flow, where each person then chooses their own activities.
  const href = bookingHref({ location: location?.slug, activity: activity || undefined, date: isoDate ?? undefined })

  const months = useAvailabilityStore((state) => state.months)
  const loadMonth = useAvailabilityStore((state) => state.loadMonth)
  const locationSlug = location?.slug
  const onShowMonth = useCallback(
    (monthStart: Date) => {
      if (!locationSlug) return
      const today = toIsoDay(new Date())
      const first = toIsoDay(monthStart)
      void loadMonth(locationSlug, activity, first < today ? today : first)
    },
    [locationSlug, activity, loadMonth],
  )
  const availability =
    catalogue.status === 'ready' && locationSlug
      ? { onShowMonth, month: (monthStart: Date) => months[calendarKey(locationSlug, activity, toIsoDay(monthStart).slice(0, 7))] }
      : undefined

  return (
    <section id="book" className="relative z-10 mx-auto -mt-8 max-w-6xl px-5 lg:-mt-14">
      <div className="rounded-3xl bg-white p-5 shadow-[0_20px_60px_color-mix(in_srgb,var(--color-ink)_16%,transparent)] sm:p-7">
        <div className="mb-5 flex items-center justify-between"><div><p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">Plan your paddle</p><h2 className="mt-2 font-display text-2xl font-bold">Where will you go?</h2></div><CalendarDays className="size-7 text-teal" aria-hidden /></div>
        {catalogue.status === 'loading' ? (
          <div className="grid gap-3 md:grid-cols-4" aria-busy="true" aria-label="Loading locations">
            {[0, 1, 2, 3].map((i) => <div key={i} className="h-[74px] animate-pulse rounded-2xl bg-mist" />)}
          </div>
        ) : catalogue.status === 'error' || !locations.length ? (
          <p role={catalogue.status === 'error' ? 'alert' : 'status'} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-mist p-4 text-sm text-slate-strong">
            {catalogue.status === 'error' && <AlertCircle className="size-5 shrink-0 text-danger" aria-hidden />}
            <span>{catalogue.status === 'error' ? catalogue.message : 'No location is taking online bookings right now.'}</span>
            {catalogue.status === 'error' && <button type="button" onClick={catalogue.retry} className="font-semibold text-teal hover:underline">Try again</button>}
            <span>{catalogue.status === 'error' ? 'or ' : ''}<a href={contactHref} className="font-semibold text-teal hover:underline">message us on WhatsApp</a> and we’ll plan your paddle.</span>
          </p>
        ) : (
        <div className="grid gap-3 md:grid-cols-4">
          <SelectMenu label="Location" value={location?.slug ?? ''} onChange={setLocation} options={locations.map(({ slug, name }) => ({ value: slug, label: name }))} />
          <SelectMenu
            label="Activity"
            value={activity}
            onChange={setActivity}
            options={[{ value: '', label: 'Any activity' }, ...(location?.activities ?? []).map(({ slug, name }) => ({ value: slug, label: name }))]}
          />
          <DatePicker value={date} onChange={(next) => setDate(next ? toIsoDay(next) : null)} availability={availability} />
          <a href={href} className="flex items-center justify-center rounded-2xl bg-ink px-5 py-4 text-sm font-extrabold uppercase tracking-[0.1em] text-white transition hover:bg-ink-soft">Find sessions <ArrowRight className="ml-2 inline size-4" aria-hidden /></a>
        </div>
        )}
        <p className="mt-4 text-xs text-slate-light">Booking for a group? Everyone can choose their own activity on the next step.</p>
      </div>
    </section>
  )
}
