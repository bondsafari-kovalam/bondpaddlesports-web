'use client'

import { useEffect } from 'react'
import { ArrowRight, CalendarDays } from 'lucide-react'
import { DatePicker } from '@/components/booking/date-picker'
import { activities } from '@/lib/activities'
import { bookingHref } from '@/lib/group-booking'
import { locations } from '@/lib/locations'
import { SEARCH_ACTIVITIES as ACTIVITIES, SEARCH_LOCATIONS as LOCATIONS, useBookingSearchStore } from '@/store/booking-search.store'

const toIsoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const fromIsoDay = (day: string) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d) }

/** The homepage "Where will you go?" panel: the only interactive part of the home page. */
export function HomeBooking() {
  const { location, activity, date: isoDate, setLocation, setActivity, setDate } = useBookingSearchStore()
  const date = isoDate ? fromIsoDay(isoDate) : null

  // Load the saved search after the first render, so it matches the server-rendered HTML.
  useEffect(() => { useBookingSearchStore.persist.rehydrate() }, [])
  // Hands the search to the booking flow, where each person then chooses their own activities.
  const href = bookingHref({ location: locations.find((item) => item.name === location)?.slug, activity: activities.find((item) => item.name === activity)?.slug, date: isoDate ?? undefined })
  const select = 'mt-2 block w-full bg-transparent text-sm font-semibold normal-case tracking-normal text-ink outline-none'
  const field = 'rounded-2xl border border-line bg-paper-bright px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate'

  return (
    <section id="book" className="relative z-10 mx-auto -mt-8 max-w-6xl px-5 lg:-mt-14">
      <div className="rounded-3xl bg-white p-5 shadow-[0_20px_60px_color-mix(in_srgb,var(--color-ink)_16%,transparent)] sm:p-7">
        <div className="mb-5 flex items-center justify-between"><div><p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">Plan your paddle</p><h2 className="mt-2 font-display text-2xl font-bold">Where will you go?</h2></div><CalendarDays className="size-7 text-teal" aria-hidden /></div>
        <div className="grid gap-3 md:grid-cols-4">
          <label className={field}>Location<select value={location} onChange={(e) => setLocation(e.target.value)} className={select}>{LOCATIONS.map((name) => <option key={name}>{name}</option>)}</select></label>
          <label className={field}>Activity<select value={activity} onChange={(e) => setActivity(e.target.value)} className={select}>{ACTIVITIES.map((name) => <option key={name}>{name}</option>)}</select></label>
          <DatePicker value={date} onChange={(next) => setDate(next ? toIsoDay(next) : null)} />
          <a href={href} className="flex items-center justify-center rounded-2xl bg-ink px-5 py-4 text-sm font-extrabold uppercase tracking-[0.1em] text-white transition hover:bg-ink-soft">Find sessions <ArrowRight className="ml-2 inline size-4" aria-hidden /></a>
        </div>
        <p className="mt-4 text-xs text-slate-light">Booking for a group? Everyone can choose their own activity on the next step. Sessions and prices are demonstration data until the booking engine is connected.</p>
      </div>
    </section>
  )
}
