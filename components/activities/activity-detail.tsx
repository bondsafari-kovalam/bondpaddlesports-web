import {
  ArrowRight,
  Backpack,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  Dot,
  Gauge,
  GraduationCap,
  MapPin,
  ShieldCheck,
  Sparkles,
  Tag,
  UserRound,
  Users,
  Waves,
  X,
  type LucideIcon,
} from 'lucide-react'
import { BookCta } from '@/components/booking/book-cta'
import { UpcomingSessions } from '@/components/booking/upcoming-sessions'
import { ActivityCard, ActivityVisual } from '@/components/activities/activity-card'
import { LocationImageFallback } from '@/components/locations/location-card'
import { NotifyMeButton } from '@/components/locations/notify-me'
import { Eyebrow, IllustrativeLabel, LocationStatusBadge, focusRing } from '@/components/locations/primitives'
import { formatDuration, offeringsFor, startingPriceFor, waterTypesFor, type Activity, type ActivityOption, type NextStep, type ResolvedOffering } from '@/lib/activities'
import { bookingHref } from '@/lib/group-booking'
import { formatPrice, locationHref } from '@/lib/locations'
import { ROUTES } from '@/lib/site'
import { HeroImage, RevealGroup, RevealLines } from '@/components/motion/reveal'
import { HeroFilm } from '@/components/motion/ambient-video'
import { SmartImage } from '@/components/site/smart-image'
import { RichText } from '@/components/ui/rich-text'
import { parseRichText, splitIntro } from '@/lib/rich-text'

const sectionTitle = 'mt-3 font-display text-3xl font-black sm:text-4xl'

/** Offerings the API confirms at an operating location: the only ones the booking flow can book. */
function bookableOfferings(activity: Activity) {
  return offeringsFor(activity).filter((offering) => offering.source === 'confirmed' && offering.location.status === 'operating')
}

/** Full-bleed hero, matching the location page: the admin cover (or the ambient film) behind the title. */
export function ActivityDetailHero({ activity }: { activity: Activity }) {
  const canPreviewBooking = bookableOfferings(activity).length > 0
  return (
    <section className="relative flex min-h-[600px] items-end overflow-hidden bg-ink pb-24 pt-36 text-white lg:min-h-[640px] lg:pb-28">
      {activity.ambientVideo
        ? <HeroFilm film={activity.ambientVideo} />
        : activity.image
          ? <HeroImage src={activity.image.src} alt={activity.image.alt} />
          : <ActivityVisual activity={activity} showLabel={false} className="absolute! inset-0" />}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-ink)_92%,transparent)_0%,color-mix(in_srgb,var(--color-ink)_60%,transparent)_50%,color-mix(in_srgb,var(--color-ink)_20%,transparent)_100%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(0deg,color-mix(in_srgb,var(--color-ink)_95%,transparent),transparent_60%)]" />
      {activity.image?.illustrative && <IllustrativeLabel className="absolute bottom-4 right-4 z-10" />}
      <div className="relative mx-auto w-full max-w-7xl px-5 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-8">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-white/70">
            <li><a href={ROUTES.home} className="hover:text-sand">Home</a></li>
            <li aria-hidden><ChevronRight className="size-3.5" /></li>
            <li><a href={ROUTES.activities} className="hover:text-sand">Activities</a></li>
            <li aria-hidden><ChevronRight className="size-3.5" /></li>
            <li aria-current="page" className="text-white">{activity.name}</li>
          </ol>
        </nav>
        <div className="max-w-2xl">
          <span className="inline-flex rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-teal-pale backdrop-blur-sm">{activity.category}</span>
          <h1 className={`mt-5 font-display text-5xl font-black leading-[.95] tracking-tight ${activity.name.length > 16 ? 'sm:text-6xl' : 'sm:text-7xl lg:text-8xl'}`}><RevealLines>{activity.name}</RevealLines></h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-white/80 sm:text-lg">{activity.summary}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={bookingHref({ activity: activity.slug })} className={`inline-flex min-h-12 items-center rounded-full bg-sand px-6 text-sm font-extrabold uppercase tracking-[0.12em] text-ink transition hover:bg-white ${focusRing}`}>{canPreviewBooking ? 'Book this experience' : 'Check availability'} <ArrowRight className="ml-2 size-4" aria-hidden /></a>
            <a href="#locations" className={`inline-flex min-h-12 items-center rounded-full border border-white/40 px-6 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/10 ${focusRing}`}>Explore locations</a>
          </div>
        </div>
      </div>
    </section>
  )
}

/** The key facts as one card over the hero's lower edge. Facts the admin hasn't set are left out. */
export function ActivityFacts({ activity }: { activity: Activity }) {
  const water = waterTypesFor(activity)
  const facts = [
    [Clock, 'Duration', activity.durationMinutes && formatDuration(activity.durationMinutes)],
    [Gauge, 'Level', activity.skillLevel],
    [UserRound, 'Age', activity.minimumAge],
    [Users, 'Group size', activity.groupSize],
    [Waves, 'Water', water.join(', ')],
  ].filter(([, , value]) => value) as [LucideIcon, string, string][]
  if (facts.length < 2) return null // one fact alone would stretch across the page
  return (
    <div className="relative z-10 mx-auto -mt-12 max-w-7xl px-5 lg:px-8">
      <dl aria-label="At a glance" className="flex flex-wrap gap-px overflow-hidden rounded-3xl bg-line shadow-[0_20px_60px_color-mix(in_srgb,var(--color-ink)_16%,transparent)]">
        {facts.map(([Icon, label, value]) => (
          <div key={label} className="flex flex-1 basis-[calc(50%-1px)] items-center gap-3 bg-white p-4 sm:basis-40 sm:p-5">
            <Icon className="size-5 shrink-0 text-teal" aria-hidden />
            <div className="min-w-0"><dt className="text-xs text-slate">{label}</dt><dd className="font-display text-base font-bold leading-tight">{value}</dd></div>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function ActivityOverview({ activity }: { activity: Activity }) {
  // The opening paragraphs are shown; lists that follow mostly repeat the sections below, so they open on request.
  const { intro, rest } = splitIntro(parseRichText(activity.description ?? activity.summary))
  return (
    <section aria-labelledby="overview-title">
      <Eyebrow>The experience</Eyebrow>
      <h2 id="overview-title" className={sectionTitle}><RevealLines>What to expect</RevealLines></h2>
      <RichText blocks={intro.length ? intro : rest} className="mt-5 max-w-2xl text-base leading-7 text-slate-strong" />
      {intro.length > 0 && rest.length > 0 && (
        <details className="group mt-4 max-w-2xl">
          <summary className={`inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded text-sm font-bold text-teal hover:text-ink [&::-webkit-details-marker]:hidden ${focusRing}`}>Read the full description <ChevronDown className="size-4 transition group-open:rotate-180" aria-hidden /></summary>
          <RichText blocks={rest} className="mt-3 text-sm leading-6 text-slate-strong" />
        </details>
      )}
    </section>
  )
}

const optionUnit = (option: ActivityOption) => (option.perPerson || option.size === 1 ? '/ person' : `for ${option.size} people`)

/** The forms the activity is sold in (Single Kayak, Double Kayak…), with the admin's prices. */
export function ActivityOptions({ activity }: { activity: Activity }) {
  const options = activity.options ?? []
  if (!options.length) return null
  const canBook = bookableOfferings(activity).length > 0
  return (
    <section id="options" aria-labelledby="options-title" className="scroll-mt-28">
      <Eyebrow>Options & prices</Eyebrow>
      <h2 id="options-title" className={sectionTitle}><RevealLines>{options.length > 1 ? 'Choose how you paddle' : 'What it costs'}</RevealLines></h2>
      <RevealGroup className={`mt-8 grid gap-4 ${options.length > 1 ? 'sm:grid-cols-2' : ''}`}>
        {options.map((option) => {
          const price = option.offPeakPrice && option.peakPrice ? Math.min(option.offPeakPrice, option.peakPrice) : option.peakPrice ?? option.offPeakPrice
          const varies = !!option.peakPrice && !!option.offPeakPrice && option.peakPrice !== option.offPeakPrice
          return (
            <article key={option.id} className="flex flex-col rounded-3xl bg-white p-6 ring-1 ring-ink/5">
              <h3 className="font-display text-xl font-bold leading-tight">{option.name}</h3>
              {option.description && <p className="mt-2 text-sm leading-6 text-slate-strong">{option.description}</p>}
              <ul className="mt-4 flex flex-wrap gap-1.5 text-xs font-semibold text-ink">
                {option.durationMinutes && <li className="inline-flex items-center gap-1.5 rounded-full bg-mist px-2.5 py-1"><Clock className="size-3.5 text-teal" aria-hidden />{formatDuration(option.durationMinutes)}</li>}
                {option.size > 1 && <li className="inline-flex items-center gap-1.5 rounded-full bg-mist px-2.5 py-1"><Users className="size-3.5 text-teal" aria-hidden />Seats {option.size}</li>}
                {option.minimumPeople > option.size && <li className="inline-flex items-center gap-1.5 rounded-full bg-mist px-2.5 py-1"><Users className="size-3.5 text-teal" aria-hidden />At least {option.minimumPeople} people</li>}
              </ul>
              <div className="mt-auto pt-6">
                <div className="flex flex-wrap items-end justify-between gap-3 border-t border-mist pt-4">
                  <div>
                    <p className="text-xs text-slate">{price ? <>{varies && 'From '}<span className="font-display text-2xl font-bold text-ink">{formatPrice(price)}</span> {optionUnit(option)}</> : <span className="text-sm font-semibold">{activity.priceLabel ?? 'Price on request'}</span>}</p>
                    {varies && <p className="mt-1 text-xs text-slate-strong">Off-peak {formatPrice(option.offPeakPrice!)} · Peak {formatPrice(option.peakPrice!)}</p>}
                  </div>
                  {canBook && <a href={bookingHref({ activity: activity.slug })} aria-label={`Book ${option.name}`} className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-sand px-5 text-xs font-extrabold uppercase tracking-[0.1em] text-ink transition hover:bg-ink hover:text-white ${focusRing}`}>Book <ArrowRight className="size-4" aria-hidden /></a>}
                </div>
              </div>
            </article>
          )
        })}
      </RevealGroup>
    </section>
  )
}

function CheckList({ items, icon: Icon = Check, tone = 'text-teal', className = '' }: { items: string[]; icon?: LucideIcon; tone?: string; className?: string }) {
  return <ul className={`gap-x-8 gap-y-3 text-sm leading-6 text-slate-strong ${className}`}>{items.map((item) => <li key={item} className="flex gap-3"><Icon className={`mt-1 size-4 shrink-0 ${tone}`} aria-hidden />{item}</li>)}</ul>
}

export function ActivityExperience({ activity }: { activity: Activity }) {
  const { experienceHighlights: highlights = [], learningOutcomes: outcomes = [] } = activity
  if (!highlights.length && !outcomes.length) return null
  return (
    <section aria-labelledby="experience-title">
      <h2 id="experience-title" className={sectionTitle}><RevealLines>Why you’ll love it</RevealLines></h2>
      {highlights.length > 0 && <CheckList items={highlights} icon={Sparkles} tone="text-sand-ink" className="mt-6 grid sm:grid-cols-2" />}
      {outcomes.length > 0 && (
        <div className="mt-8 border-t border-line pt-6">
          <h3 className="flex items-center gap-2.5 font-display text-lg font-bold"><GraduationCap className="size-5 text-teal" aria-hidden />What you’ll learn</h3>
          <CheckList items={outcomes} className="mt-4 grid sm:grid-cols-2" />
        </div>
      )}
    </section>
  )
}

export function ActivityInclusions({ activity }: { activity: Activity }) {
  const columns = [
    { title: 'Included', items: activity.inclusions, icon: Check, tone: 'text-success' },
    { title: 'Not included', items: activity.exclusions, icon: X, tone: 'text-slate-light' },
  ].filter((column) => column.items?.length)
  if (!columns.length) return null
  return (
    <section aria-labelledby="inclusions-title">
      <h2 id="inclusions-title" className={sectionTitle}><RevealLines>What’s included</RevealLines></h2>
      <div className={`mt-6 grid gap-px overflow-hidden rounded-3xl bg-line ring-1 ring-ink/5 ${columns.length > 1 ? 'sm:grid-cols-2' : ''}`}>
        {columns.map(({ title, items, icon, tone }) => (
          <div key={title} className="bg-white p-6">
            <h3 className="font-display text-lg font-bold">{title}</h3>
            <CheckList items={items!} icon={icon} tone={tone} className="mt-4 grid" />
          </div>
        ))}
      </div>
    </section>
  )
}

export function ActivityPreparation({ activity }: { activity: Activity }) {
  const lists = [
    { title: 'What to bring', icon: Backpack, marker: Check, items: activity.whatToBring },
    { title: 'Who can join', icon: ClipboardList, marker: Dot, items: activity.requirements },
  ].filter((list) => list.items?.length)
  const notes = [
    ['Session', activity.sessionFormat],
    ['Group', activity.groupNote],
    ['Swimming', activity.swimmingRequirement],
    ['Health & fitness', activity.healthRequirement],
  ].filter(([, value]) => value) as [string, string][]
  if (!lists.length && !notes.length) return null
  return (
    <section aria-labelledby="preparation-title">
      <h2 id="preparation-title" className={sectionTitle}><RevealLines>Before you come</RevealLines></h2>
      {notes.length > 0 && (
        <dl className="mt-6 divide-y divide-line border-y border-line text-sm leading-6">
          {notes.map(([label, value]) => <div key={label} className="grid gap-x-6 gap-y-0.5 py-3.5 sm:grid-cols-[9rem_1fr]"><dt className="text-slate">{label}</dt><dd className="font-medium text-ink">{value}</dd></div>)}
        </dl>
      )}
      {lists.length > 0 && (
        <div className={`mt-8 grid gap-8 ${lists.length > 1 ? 'sm:grid-cols-2' : ''}`}>
          {lists.map(({ title, icon: Icon, marker, items }) => (
            <div key={title}>
              <h3 className="flex items-center gap-2.5 font-display text-lg font-bold"><Icon className="size-5 text-teal" aria-hidden />{title}</h3>
              <CheckList items={items!} icon={marker} className={`mt-4 grid ${lists.length > 1 ? '' : 'sm:grid-cols-2'}`} />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export function ActivitySafetySection({ activity }: { activity: Activity }) {
  const rows = [
    ['Equipment', activity.safety?.equipment],
    ['Guides & supervision', activity.safety?.supervision],
    ['Weather', activity.safety?.weather],
  ].filter(([, value]) => value) as [string, string][]
  if (!activity.safetyInformation && !rows.length) return null
  return (
    <section id="safety" aria-labelledby="safety-title" className="scroll-mt-28 rounded-3xl bg-ink-soft p-6 text-white sm:p-8">
      <ShieldCheck className="size-8 text-teal-bright" strokeWidth={1.4} aria-hidden />
      <h2 id="safety-title" className="mt-4 font-display text-3xl font-black"><RevealLines>Safety on the water</RevealLines></h2>
      {rows.length > 0 && (
        <dl className={`mt-6 grid gap-6 ${rows.length > 2 ? 'sm:grid-cols-3' : rows.length > 1 ? 'sm:grid-cols-2' : ''}`}>
          {rows.map(([label, value]) => <div key={label} className="border-t border-white/15 pt-4"><dt className="font-display font-bold text-teal-pale">{label}</dt><dd className="mt-1.5 whitespace-pre-line text-sm leading-6 text-white/85">{value}</dd></div>)}
        </dl>
      )}
      {activity.safetyInformation && <RichText blocks={parseRichText(activity.safetyInformation)} className="mt-6 border-t border-white/15 pt-6 text-sm leading-6 text-white/85" />}
      <a href={ROUTES.safety} className={`mt-6 inline-flex min-h-11 items-center text-sm font-bold text-sand hover:text-white ${focusRing}`}>Safety & Responsible Tourism <ArrowRight className="ml-1 size-4" aria-hidden /></a>
    </section>
  )
}

/** "When you cancel: what you get back" lines become a two-column list; any other wording is shown as written. */
export function ActivityCancellation({ activity }: { activity: Activity }) {
  if (!activity.cancellationPolicy) return null
  return (
    <section id="booking-policies" aria-labelledby="cancellation-title" className="scroll-mt-28">
      <h2 id="cancellation-title" className={sectionTitle}><RevealLines>If plans change</RevealLines></h2>
      <div className="mt-6 space-y-4 text-sm leading-6 text-slate-strong">
        {parseRichText(activity.cancellationPolicy).map((block, i) => {
          const terms = 'items' in block ? block.items.map((item) => /^(.+?):\s+(.+)$/.exec(item)) : []
          if (!terms.length || terms.some((term) => !term)) return <RichText key={i} blocks={[block]} />
          return (
            <dl key={i} className="divide-y divide-line overflow-hidden rounded-3xl bg-white px-6 ring-1 ring-ink/5">
              {terms.map((term) => <div key={term![1]} className="grid gap-x-6 gap-y-0.5 py-4 sm:grid-cols-[1.4fr_1fr]"><dt>{term![1]}</dt><dd className="font-semibold text-ink">{term![2]}</dd></div>)}
            </dl>
          )
        })}
      </div>
    </section>
  )
}

function ActivityLocationCard({ offering, activity }: { offering: ResolvedOffering; activity: Activity }) {
  const { location } = offering
  const canBook = location.status === 'operating' && offering.source === 'confirmed'
  const price = offering.source === 'confirmed' ? offering.pricePerParticipant : undefined
  const meetingPoint = offering.meetingPoint ?? location.meetingPoint
  return (
    <article className="flex flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-ink/5 sm:flex-row">
      <div className="relative aspect-[16/9] sm:aspect-auto sm:w-64 sm:shrink-0">
        {location.image ? <SmartImage src={location.image.src} alt={location.image.alt} fill sizes="(min-width: 640px) 16rem, 100vw" className="object-cover" /> : <div className="absolute inset-0"><LocationImageFallback label="" /></div>}
        {location.image?.illustrative && <IllustrativeLabel className="absolute bottom-3 right-3" />}
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <LocationStatusBadge status={location.status} />
          {offering.source === 'demo' && <span className="rounded-full bg-sand-soft px-2.5 py-1 text-[10px] font-extrabold uppercase text-sand-ink">Preview pairing</span>}
        </div>
        <h3 className="mt-3 font-display text-2xl font-bold leading-tight">{location.name}</h3>
        <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-strong">
          {meetingPoint && <li className="flex gap-2.5"><MapPin className="mt-1 size-4 shrink-0 text-teal" aria-hidden />{meetingPoint}</li>}
          {location.waterTypes.length > 0 && <li className="flex gap-2.5"><Waves className="mt-1 size-4 shrink-0 text-teal" aria-hidden />{location.waterTypes.join(', ')}</li>}
          {offering.duration && <li className="flex gap-2.5"><Clock className="mt-1 size-4 shrink-0 text-teal" aria-hidden />{offering.duration}</li>}
          {price && !activity.options?.length && <li className="flex gap-2.5"><Tag className="mt-1 size-4 shrink-0 text-teal" aria-hidden />{formatPrice(price)} / person</li>}
          {location.status !== 'operating' && <li className="flex gap-2.5"><CalendarClock className="mt-1 size-4 shrink-0 text-teal" aria-hidden />{location.plannedOpening ?? location.phase ?? 'Opening date to be confirmed'}</li>}
        </ul>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
          <a href={location.hasDetailPage ? locationHref(location) : ROUTES.locations} className={`inline-flex min-h-11 items-center text-sm font-bold text-ink hover:text-teal ${focusRing}`}>View location <ArrowRight className="ml-1 size-4" aria-hidden /></a>
          {canBook
            ? <a href={bookingHref({ location: location.slug, activity: activity.slug })} className={`inline-flex min-h-11 items-center rounded-full bg-sand px-5 text-xs font-extrabold uppercase tracking-[0.1em] text-ink transition hover:bg-ink hover:text-white ${focusRing}`} aria-label={`Book ${activity.name} at ${location.name}`}>Book here</a>
            : <NotifyMeButton name={location.name} slug={location.slug} className="min-h-11" />}
        </div>
      </div>
    </article>
  )
}

export function ActivityLocationList({ activity }: { activity: Activity }) {
  const offerings = offeringsFor(activity)
  return (
    <section id="locations" aria-labelledby="where-title" className="scroll-mt-28">
      <Eyebrow>Available locations</Eyebrow>
      <h2 id="where-title" className="mt-3 font-display text-3xl font-black sm:text-4xl"><RevealLines>Where you’ll paddle</RevealLines></h2>
      {offerings.some((offering) => offering.source === 'demo') && <p className="mt-3 max-w-2xl text-sm leading-6 text-slate">Locations marked “preview pairing” are demonstration data until Bond confirms where {activity.name.toLowerCase()} runs.</p>}
      {offerings.length ? (
        <RevealGroup className="mt-8 grid gap-4">{offerings.map((offering) => <ActivityLocationCard key={offering.locationSlug} offering={offering} activity={activity} />)}</RevealGroup>
      ) : (
        <div className="mt-6 rounded-3xl bg-white p-6 ring-1 ring-ink/5">
          <MapPin className="size-7 text-teal" strokeWidth={1.4} aria-hidden />
          <p className="mt-4 text-sm leading-6 text-slate-strong">Locations offering {activity.name.toLowerCase()} will be listed here once confirmed.</p>
          <a href={ROUTES.locations} className={`mt-4 inline-flex min-h-11 items-center text-sm font-bold text-teal ${focusRing}`}>Browse all locations <ArrowRight className="ml-1 size-4" aria-hidden /></a>
        </div>
      )}
    </section>
  )
}

export function ActivityBookingPanel({ activity }: { activity: Activity }) {
  const bookable = bookableOfferings(activity)
  if (bookable.length > 0) {
    return (
      <div className="space-y-5">
        <BookCta title={`Book ${activity.name}`} fromPrice={startingPriceFor(activity)} priceLabel={activity.priceLabel} href={bookingHref({ activity: activity.slug })} />
        <UpcomingSessions activity={activity.slug} />
      </div>
    )
  }
  const planned = offeringsFor(activity).find((offering) => offering.location.status !== 'operating')
  return (
    <div id="book" className="scroll-mt-6 rounded-3xl bg-ink p-6 text-white shadow-[0_20px_60px_color-mix(in_srgb,var(--color-ink)_16%,transparent)] sm:p-7">
      <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-sand">{planned ? 'Coming soon' : 'No sessions currently listed'}</p>
      <h2 className="mt-2 font-display text-2xl font-bold">{planned ? `Planned for ${planned.location.name}` : 'Sessions not yet scheduled'}</h2>
      <p className="mt-3 text-sm leading-6 text-white/70">{planned ? `${activity.name} will open with ${planned.location.name}${planned.location.phase ? ` (${planned.location.phase})` : ''}. Dates will be announced once confirmed.` : `We’ll list ${activity.name.toLowerCase()} sessions here as soon as they are confirmed at a location.`}</p>
      {planned
        ? <NotifyMeButton name={planned.location.name} slug={planned.location.slug} variant="solid" className="mt-6 min-h-12 w-full" />
        : <a href={ROUTES.locations} className={`mt-6 flex min-h-12 w-full items-center justify-center rounded-full bg-sand text-xs font-extrabold uppercase tracking-[0.12em] text-ink ${focusRing}`}>Explore locations</a>}
    </div>
  )
}

/** `related`: other published activities, chosen by the page. */
export function RelatedActivities({ related }: { related: Activity[] }) {
  if (!related.length) return null
  return (
    <section aria-labelledby="related-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="related-title" className="font-display text-3xl font-black sm:text-4xl"><RevealLines>More ways onto the water</RevealLines></h2>
        <a href={ROUTES.activities} className={`inline-flex min-h-11 items-center text-sm font-bold text-teal hover:text-ink ${focusRing}`}>All activities <ArrowRight className="ml-1 size-4" aria-hidden /></a>
      </div>
      <RevealGroup className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{related.map((item) => <ActivityCard key={item.slug} activity={item} />)}</RevealGroup>
    </section>
  )
}

const nextStepContent: Record<NextStep, { eyebrow: string; title: string; text: string; href: string; cta: string }> = {
  academy: { eyebrow: 'Bond Safari Academy', title: 'From first stroke to future guide.', text: 'Build confidence, learn safely and discover a pathway into paddlesport leadership.', href: ROUTES.academy, cta: 'Discover Academy courses' },
  membership: { eyebrow: 'Membership', title: 'More water. More reasons to return.', text: 'Free Bond Safari Club membership across the Bond Group, or Bond Blue from ₹999 a year.', href: ROUTES.membership, cta: 'Compare membership' },
  'season-pass': { eyebrow: 'Paddle Season Pass', title: 'Make paddling part of your season.', text: 'Launching with live schedules.', href: ROUTES.seasonPass, cta: 'Explore the Season Pass' },
  'longer-experience': { eyebrow: 'Go further', title: 'Explore a longer paddling experience.', text: 'Take the next step with a longer trip on the water.', href: ROUTES.activities, cta: 'See all activities' },
}

export function ActivityNextSteps({ activity }: { activity: Activity }) {
  const steps = activity.nextSteps
  if (!steps.length) return null
  return (
    <section aria-labelledby="next-title">
      <h2 id="next-title" className="font-display text-3xl font-black sm:text-4xl"><RevealLines>Keep paddling</RevealLines></h2>
      <RevealGroup className={`mt-8 grid gap-4 ${steps.length > 2 ? 'md:grid-cols-3' : steps.length > 1 ? 'md:grid-cols-2' : ''}`}>{steps.map((step, index) => {
          const item = nextStepContent[step]
          const dark = index === 0
          return (
            <div key={step} className={`flex flex-col rounded-3xl p-6 ${dark ? 'bg-ink text-white' : 'bg-white ring-1 ring-ink/5'}`}>
              <p className={`text-xs font-extrabold uppercase tracking-[0.2em] ${dark ? 'text-teal-pale' : 'text-teal-strong'}`}>{item.eyebrow}</p>
              <h3 className="mt-3 font-display text-xl font-bold">{item.title}</h3>
              <p className={`mt-2 flex-1 text-sm leading-6 ${dark ? 'text-white/70' : 'text-slate'}`}>{item.text}</p>
              <a href={item.href} className={`mt-5 inline-flex min-h-11 items-center text-sm font-bold ${dark ? 'text-sand' : 'text-teal'}`}>{item.cta} <ArrowRight className="ml-1 size-4" aria-hidden /></a>
            </div>
          )
        })}
      </RevealGroup>
    </section>
  )
}

export function ActivityGallery({ activity }: { activity: Activity }) {
  const media = activity.gallery ?? []
  if (!media.length) return null
  return (
    <section aria-labelledby="gallery-title">
      <h2 id="gallery-title" className="font-display text-3xl font-black sm:text-4xl"><RevealLines>On the water</RevealLines></h2>
      <RevealGroup className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3">{media.map((image) => <div key={image.src} className="relative aspect-square overflow-hidden rounded-2xl"><SmartImage src={image.src} alt={image.alt} fill sizes="(min-width: 768px) 33vw, 50vw" className="object-cover" /></div>)}</RevealGroup>
    </section>
  )
}

/** Answered questions only. */
export function ActivityFAQ({ activity }: { activity: Activity }) {
  const faqs = activity.faqs.filter((faq) => faq.answer)
  if (!faqs.length) return null
  return (
    <section aria-labelledby="faq-title">
      <h2 id="faq-title" className={sectionTitle}><RevealLines>Questions guests ask</RevealLines></h2>
      <div className="mt-6 divide-y divide-line overflow-hidden rounded-3xl bg-white ring-1 ring-ink/5">
        {faqs.map((faq) => (
          <details key={faq.question} className="group">
            <summary className={`flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 font-display font-bold hover:bg-paper-bright [&::-webkit-details-marker]:hidden ${focusRing}`}>
              {faq.question}
              <ChevronDown className="size-5 shrink-0 text-teal transition group-open:rotate-180" aria-hidden />
            </summary>
            <RichText blocks={parseRichText(faq.answer!)} className="px-6 pb-5 text-sm leading-6 text-slate-strong" />
          </details>
        ))}
      </div>
    </section>
  )
}

export function ActivityFinalCTA({ bookHref = ROUTES.book }: { bookHref?: string }) {
  return (
    <section className="bg-sand px-5 py-20 text-ink lg:px-8 lg:py-24">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-ink/60">Ready when you are</p>
          <h2 className="mt-3 max-w-2xl font-display text-4xl font-black tracking-tight sm:text-6xl"><RevealLines>Your next adventure<br />is waiting.</RevealLines></h2>
        </div>
        <div className="flex flex-wrap gap-3">
          <a href={bookHref} className={`inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-7 text-sm font-semibold text-white transition hover:bg-ink-soft ${focusRing}`}>Find a session <ArrowRight className="size-4" aria-hidden /></a>
          <a href={ROUTES.locations} className={`inline-flex min-h-12 items-center rounded-full border border-ink/30 px-7 text-sm font-semibold transition hover:border-ink ${focusRing}`}>Explore locations</a>
        </div>
      </div>
    </section>
  )
}

function mobilePrice(activity: Activity) {
  const from = startingPriceFor(activity)
  return from ? `From ${formatPrice(from)} / person` : activity.priceLabel ?? 'Price on request'
}

export function ActivityMobileCTA({ activity }: { activity: Activity }) {
  return (
    <div className="fixed inset-x-4 bottom-4 z-20 flex items-center gap-3 rounded-2xl border border-white/30 bg-ink/95 p-2 pl-4 text-white shadow-xl backdrop-blur-md lg:hidden">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{activity.name}</p>
        <p className="truncate text-xs text-white/70">{mobilePrice(activity)}</p>
      </div>
      <a href={bookingHref({ activity: activity.slug })} className={`inline-flex min-h-11 items-center rounded-xl bg-sand px-5 text-xs font-extrabold uppercase text-ink ${focusRing}`}>{bookableOfferings(activity).length ? 'Book now' : 'Details'}</a>
    </div>
  )
}

