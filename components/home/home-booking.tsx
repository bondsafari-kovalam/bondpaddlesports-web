'use client'

import { useCallback, useEffect } from 'react'
import { ArrowRight, CalendarDays } from 'lucide-react'
import { DatePicker } from '@/components/booking/date-picker'
import { SelectMenu } from '@/components/ui/select-menu'
import { bookingHref } from '@/lib/group-booking'
import type { SearchLocation } from '@/services/booking-search.service'
import { calendarKey, useAvailabilityStore } from '@/store/availability.store'
import { useBookingSearchStore } from '@/store/booking-search.store'

const toIsoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const fromIsoDay = (day: string) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d) }

/**
 * The homepage "Where will you go?" panel: the only interactive part of the home page.
 *
 * `locations`: operating locations and their activities from the Admin Panel (`source: 'api'`), or the built-in
 * choices when the API was unreachable (`source: 'fallback'`). With API data the date picker also marks the days
 * that have sessions (GET /availability/calendar).
 */
export function HomeBooking({ locations, source }: { locations: SearchLocation[]; source: 'api' | 'fallback' }) {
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
    source === 'api' && locationSlug
      ? { onShowMonth, month: (monthStart: Date) => months[calendarKey(locationSlug, activity, toIsoDay(monthStart).slice(0, 7))] }
      : undefined

  return (
    <section id="book" className="relative z-10 mx-auto -mt-8 max-w-6xl px-5 lg:-mt-14">
      <div className="rounded-3xl bg-white p-5 shadow-[0_20px_60px_color-mix(in_srgb,var(--color-ink)_16%,transparent)] sm:p-7">
        <div className="mb-5 flex items-center justify-between"><div><p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">Plan your paddle</p><h2 className="mt-2 font-display text-2xl font-bold">Where will you go?</h2></div><CalendarDays className="size-7 text-teal" aria-hidden /></div>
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
        <p className="mt-4 text-xs text-slate-light">Booking for a group? Everyone can choose their own activity on the next step. Sessions and prices are demonstration data until the booking engine is connected.</p>
      </div>
    </section>
  )
}
