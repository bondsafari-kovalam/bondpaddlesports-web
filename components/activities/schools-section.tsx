'use client'

import { useEffect, useRef } from 'react'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { SchoolEnquiryForm } from '@/components/academy/academy-forms'
import { ActivityVisual } from '@/components/activities/activity-card'
import { focusRing } from '@/components/locations/primitives'
import { RevealLines } from '@/components/motion/reveal'
import { activityHref, formatDuration, offeringsFor, schoolActivities } from '@/lib/activities'
import { useActivitiesStore } from '@/store/activities.store'

const STEPS = [
  'Send your group size and preferred dates.',
  'Our team contacts you to plan the session and agree the price.',
  'Consent, supervision and safety needs are confirmed before you book.',
]

/**
 * Links from other pages arrive at #schools, but the showcase above grows after the browser has jumped there. Follows
 * the section while the page settles, and stops as soon as the visitor scrolls.
 */
function useArriveAt(hash: string) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    if (window.location.hash !== hash) return
    const observer = new ResizeObserver(() => ref.current?.scrollIntoView({ behavior: 'instant' }))
    observer.observe(document.body)
    const stop = () => observer.disconnect()
    const timer = window.setTimeout(stop, 2500)
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown']
    events.forEach((event) => window.addEventListener(event, stop, { once: true, passive: true }))
    return () => {
      stop()
      window.clearTimeout(timer)
      events.forEach((event) => window.removeEventListener(event, stop))
    }
  }, [hash])
  return ref
}

/**
 * Schools & colleges on the Activities page: the admin panel's school and group activities, and the school enquiry
 * form (POST /enquiries/academy-schools, listed under Enquiries in the admin panel).
 */
export function SchoolsSection() {
  const activities = useActivitiesStore((state) => state.activities)
  const section = useArriveAt('#schools')
  const programmes = schoolActivities(activities)
  // Confirmed locations only: a built-in preview pairing isn't somewhere a school can ask for yet.
  const locations = [...new Set(activities.flatMap((activity) => offeringsFor(activity)).filter((offering) => offering.source === 'confirmed').map((offering) => offering.location.name))]
  return (
    <section ref={section} id="schools" className="scroll-mt-6 border-t border-line bg-paper-bright px-5 py-24 lg:px-8 lg:py-32" aria-labelledby="schools-title">
      <div className="mx-auto max-w-7xl">
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">Schools &amp; colleges</p>
        <h2 id="schools-title" className="mt-3 font-display text-4xl font-black tracking-tight sm:text-5xl"><RevealLines>Bring your students onto the water.</RevealLines></h2>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate-strong">Paddling sessions for school and college groups, planned around your learners.</p>

        <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_1.25fr] lg:gap-14">
          <div className="space-y-10">
            {programmes.length > 0 && (
              <ul className="space-y-4">
                {programmes.map((activity) => (
                  <li key={activity.slug} className="group relative flex items-center gap-4 rounded-3xl bg-white p-3 pr-5 ring-1 ring-ink/5 transition hover:shadow-[0_20px_60px_color-mix(in_srgb,var(--color-ink)_12%,transparent)]">
                    <ActivityVisual activity={activity} showLabel={false} className="size-24 shrink-0 rounded-2xl sm:size-28" />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-lg font-bold leading-tight"><a href={activityHref(activity)} className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-2 focus-visible:after:ring-teal">{activity.name}</a></h3>
                      {activity.summary && <p className="mt-1.5 line-clamp-2 text-sm leading-5 text-slate-strong">{activity.summary}</p>}
                      {activity.durationMinutes ? <p className="mt-1.5 text-xs font-semibold text-teal-strong">{formatDuration(activity.durationMinutes)}</p> : null}
                    </div>
                    <ArrowUpRight className="size-5 shrink-0 text-teal transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
                  </li>
                ))}
              </ul>
            )}
            <div>
              <h3 className="font-display text-xl font-bold">How it works</h3>
              <ol className="mt-4 space-y-4">
                {STEPS.map((step, i) => <li key={step} className="flex gap-4 text-sm leading-6 text-slate-strong"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-mist text-xs font-bold text-teal-strong" aria-hidden>{i + 1}</span><span className="pt-1">{step}</span></li>)}
              </ol>
              <a href="/groups-corporate" className={`mt-6 inline-flex min-h-11 items-center gap-1.5 rounded text-sm font-semibold text-ink transition hover:text-teal ${focusRing}`}>Another kind of group? See groups &amp; corporate <ArrowRight className="size-4" aria-hidden /></a>
            </div>
          </div>

          <div className="rounded-3xl bg-white p-6 shadow-[0_20px_60px_color-mix(in_srgb,var(--color-ink)_10%,transparent)] sm:p-8">
            <h3 className="font-display text-2xl font-bold">Plan a school visit</h3>
            <p className="mb-6 mt-1.5 text-sm leading-6 text-slate-strong">Tell us about your group and we’ll come back with options.</p>
            <SchoolEnquiryForm locations={locations} />
          </div>
        </div>
      </div>
    </section>
  )
}
