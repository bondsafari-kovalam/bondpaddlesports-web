import { ArrowRight, Clock, Compass, Droplets, Gauge, MapPin, Mountain, Route, Sunrise, Sunset, UsersRound, Waves, type LucideIcon } from 'lucide-react'
import { IllustrativeLabel, focusRing } from '@/components/locations/primitives'
import { AmbientVideo } from '@/components/motion/ambient-video'
import {
  ACTIVITY_STATUS_LABELS,
  activityHref,
  activityStatus,
  formatDuration,
  offeringsFor,
  startingPriceFor,
  waterTypesFor,
  type Activity,
  type ActivityStatus,
} from '@/lib/activities'
import { formatPrice } from '@/lib/locations'
import { SmartImage } from '@/components/site/smart-image'

export const ACTIVITY_ICONS: Record<string, LucideIcon> = {
  kayaking: Waves,
  canoeing: Mountain,
  'stand-up-paddleboarding': Compass,
  'guided-trails': Route,
  'sunrise-paddles': Sunrise,
  'sunset-paddles': Sunset,
  'private-sessions': UsersRound,
  'white-water': Droplets,
}

const statusStyles: Record<ActivityStatus, string> = {
  available: 'bg-success-soft text-success',
  'opening-soon': 'bg-sand-soft text-sand-ink',
  'coming-soon': 'bg-white/90 text-slate ring-1 ring-line',
  'temporarily-unavailable': 'bg-white/90 text-sand-ink ring-1 ring-sand/60',
  'no-sessions': 'bg-white/90 text-slate-strong ring-1 ring-line',
}

export function ActivityStatusBadge({ status, className = '' }: { status: ActivityStatus; className?: string }) {
  return <span className={`inline-flex items-center rounded-full px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider ${statusStyles[status]} ${className}`}>{ACTIVITY_STATUS_LABELS[status]}</span>
}

/** Approved media when supplied; otherwise a branded, clearly replaceable placeholder. */
/** `priority` marks an above-the-fold visual (a page hero) so its poster/image is preloaded rather than lazy. */
export function ActivityVisual({ activity, className = '', showLabel = true, priority = false }: { activity: Activity; className?: string; showLabel?: boolean; priority?: boolean }) {
  const Icon = ACTIVITY_ICONS[activity.slug] ?? Waves
  if (activity.image) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        {activity.ambientVideo
          ? <AmbientVideo film={activity.ambientVideo} eager={priority} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="size-full transition duration-1000 group-hover:scale-105" />
          : <SmartImage src={activity.image.src} alt={activity.image.alt} fill priority={priority} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />}
        {activity.image.illustrative && <IllustrativeLabel className="absolute bottom-3 right-3" />}
      </div>
    )
  }
  return (
    <div className={`relative flex flex-col items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_30%_20%,var(--color-ink-muted),var(--color-ink)_70%)] text-white/60 ${className}`}>
      <div className="absolute -right-12 -top-12 size-48 rounded-full border-[18px] border-teal-bright/10" aria-hidden />
      <div className="absolute -bottom-20 -left-10 size-56 rounded-full border-[22px] border-sand/10" aria-hidden />
      <Icon className="relative size-12 text-teal-bright transition duration-500 group-hover:scale-110" strokeWidth={1.2} aria-hidden />
      {showLabel && <span className="relative mt-3 text-xs font-semibold">Approved photography coming soon</span>}
    </div>
  )
}

/** Large, equal-weight card for the three core paddling activities. */
export function ActivityCategoryCard({ activity }: { activity: Activity }) {
  const href = activityHref(activity)
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl bg-ink-soft text-white">
      <a href={href} tabIndex={-1} aria-hidden className="block"><ActivityVisual activity={activity} showLabel={false} className="aspect-[16/9] sm:aspect-[4/5]" /></a>
      {!activity.image && <span className="absolute right-4 top-4 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-white/70">Photography coming soon</span>}
      <div className="p-6 sm:absolute sm:inset-x-0 sm:bottom-0 sm:bg-[linear-gradient(0deg,color-mix(in_srgb,var(--color-ink)_98%,transparent)_35%,transparent)] sm:pt-20">
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-pale">{activity.category}</p>
        <h3 className="mt-2 font-display text-3xl font-black"><a href={href} className={`rounded ${focusRing}`}>{activity.name}</a></h3>
        <p className="mt-2 text-sm leading-6 text-white/75">{activity.summary}</p>
        <a href={href} className={`mt-5 inline-flex min-h-11 items-center rounded-full bg-sand px-5 text-sm font-extrabold text-ink transition hover:bg-white ${focusRing}`} aria-label={`Explore ${activity.name}`}>Explore {activity.slug === 'stand-up-paddleboarding' ? 'SUP' : activity.name} <ArrowRight className="ml-2 size-4" aria-hidden /></a>
      </div>
    </article>
  )
}

/** Photo card used in the /activities list and under "More ways onto the water". Shows only what the admin has set. */
export function ActivityCard({ activity }: { activity: Activity }) {
  const href = activityHref(activity)
  const offerings = offeringsFor(activity)
  const water = waterTypesFor(activity)
  const price = startingPriceFor(activity)
  const facts = [
    activity.durationMinutes && [Clock, formatDuration(activity.durationMinutes)],
    activity.skillLevel && [Gauge, activity.skillLevel],
    activity.groupSize && [UsersRound, activity.groupSize],
  ].filter(Boolean) as [LucideIcon, string][]

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-ink/5 transition hover:shadow-[0_24px_60px_color-mix(in_srgb,var(--color-ink)_14%,transparent)]">
      <div className="relative h-60 overflow-hidden bg-ink">
        <ActivityVisual activity={activity} className="size-full" showLabel={false} />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,color-mix(in_srgb,var(--color-ink)_92%,transparent)_0%,color-mix(in_srgb,var(--color-ink)_45%,transparent)_32%,transparent_62%)]" aria-hidden />
        {offerings.length > 0 && <ActivityStatusBadge status={activityStatus(activity)} className="absolute right-4 top-4" />}
        <div className="absolute inset-x-0 bottom-0 p-5 text-white">
          <h3 className="font-display text-xl font-bold leading-tight tracking-tight">{activity.name}</h3>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-white/85">
            {offerings.length > 0 && <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5 text-teal-pale" aria-hidden />{offerings.length > 2 ? `${offerings.length} locations` : offerings.map((offering) => offering.location.name).join(', ')}</span>}
            {water.length > 0 && <span className="inline-flex items-center gap-1.5"><Waves className="size-3.5 text-teal-pale" aria-hidden />{water.join(', ')}</span>}
          </p>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="line-clamp-2 text-sm leading-6 text-slate-strong">{activity.summary}</p>
        {facts.length > 0 && (
          <ul className="mt-3.5 flex flex-wrap gap-1.5" aria-label="Key facts">
            {facts.map(([Icon, value]) => <li key={value} className="inline-flex items-center gap-1.5 rounded-full bg-mist px-2.5 py-1 text-xs font-semibold text-ink"><Icon className="size-3.5 text-teal" aria-hidden />{value}</li>)}
          </ul>
        )}
        <div className="mt-auto pt-5">
          <div className="flex items-center justify-between gap-3 border-t border-mist pt-4">
            {price ? <p className="text-xs text-slate">From <span className="font-display text-xl font-bold text-ink">{formatPrice(price)}</span> / person</p> : <span className="text-sm font-semibold text-slate">{activity.priceLabel ?? 'Price on request'}</span>}
            <span className="inline-flex min-h-11 shrink-0 items-center gap-2 text-sm font-bold text-ink transition group-hover:text-teal" aria-hidden>View details <ArrowRight className="size-4 transition group-hover:translate-x-1" /></span>
          </div>
        </div>
      </div>
      {/* Covers the whole card, so a click anywhere opens the activity. */}
      <a href={href} aria-label={activity.name} className="absolute inset-0 z-[1] rounded-3xl focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-teal" />
    </article>
  )
}

export function ActivityCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-ink/5" aria-hidden>
      <div className="aspect-[16/10] animate-pulse bg-line" />
      <div className="space-y-3 p-6">
        <div className="h-3 w-1/3 animate-pulse rounded bg-mist" />
        <div className="h-5 w-2/3 animate-pulse rounded bg-line" />
        <div className="h-4 w-full animate-pulse rounded bg-mist" />
        <div className="mt-6 h-10 animate-pulse rounded-full bg-mist" />
      </div>
    </div>
  )
}
