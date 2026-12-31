import type { ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, Backpack, CalendarClock, ChevronRight, Clock, CloudRain, Compass, FileText, MapPin, MessageSquareQuote, ShieldCheck, Sparkles, Users } from 'lucide-react'
import { LocationImageFallback } from '@/components/locations/location-card'
import { NotifyMeButton } from '@/components/locations/notify-me'
import { DevNote, Eyebrow, IllustrativeLabel, LocationStatusBadge, Pending, focusRing } from '@/components/locations/primitives'
import { activityHref, offersAt, type LocationOffer } from '@/lib/activities'
import { bookingHref } from '@/lib/group-booking'
import { formatDate, formatPrice, type Location, type VisitorInfo } from '@/lib/locations'
import { IS_DEV, ROUTES } from '@/lib/site'
import { HeroImage, RevealGroup, RevealLines } from '@/components/motion/reveal'
import { SmartImage } from '@/components/site/smart-image'
import { TourFilmThumb } from '@/components/media/tour-film'
import { getTourFilm } from '@/lib/muziris-films'

export function LocationDetailHero({ location }: { location: Location }) {
  const isOperating = location.status === 'operating'
  return (
    <section className="relative flex min-h-[600px] items-end overflow-hidden bg-ink pb-16 pt-36 text-white lg:min-h-[660px] lg:pb-20">
      {location.image ? <HeroImage src={location.image.src} alt={location.image.alt} /> : <div className="absolute inset-0"><LocationImageFallback label="" /></div>}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-ink)_92%,transparent)_0%,color-mix(in_srgb,var(--color-ink)_60%,transparent)_50%,color-mix(in_srgb,var(--color-ink)_20%,transparent)_100%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(0deg,color-mix(in_srgb,var(--color-ink)_95%,transparent),transparent_60%)]" />
      {location.image?.illustrative && <IllustrativeLabel className="absolute bottom-4 right-4 z-10" />}
      <div className="relative mx-auto w-full max-w-7xl px-5 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-8">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-white/70">
            <li><a href={ROUTES.home} className="hover:text-sand">Home</a></li>
            <li aria-hidden><ChevronRight className="size-3.5" /></li>
            <li><a href={ROUTES.locations} className="hover:text-sand">Locations</a></li>
            <li aria-hidden><ChevronRight className="size-3.5" /></li>
            <li aria-current="page" className="text-white">{location.name}</li>
          </ol>
        </nav>
        <div className="max-w-2xl">
          <LocationStatusBadge status={location.status} />
          <h1 className="mt-5 font-display text-5xl font-black leading-[.95] tracking-tight sm:text-7xl"><RevealLines>{location.name}</RevealLines></h1>
          <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-teal-pale">
            <span className="flex items-center gap-1.5"><MapPin className="size-4" aria-hidden />{location.context}</span>
            {location.waterTypes.length > 0 && <span>{location.waterTypes.join(' · ')}</span>}
          </p>
          {location.summary && <p className="mt-5 max-w-lg text-base leading-7 text-white/80 sm:text-lg">{location.summary}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            {isOperating
              ? <a href={bookingHref({ location: location.slug })} className={`rounded-full bg-sand px-6 py-4 text-sm font-extrabold uppercase tracking-[0.12em] text-ink transition hover:bg-white ${focusRing}`}>Book now <ArrowRight className="ml-2 inline size-4" aria-hidden /></a>
              : <NotifyMeButton name={location.name} slug={location.slug} variant="solid" className="px-6 py-4 text-sm" />}
            <a href="#activities" className={`rounded-full border border-white/40 px-6 py-4 text-sm font-bold text-white transition hover:bg-white/10 ${focusRing}`}>Explore activities</a>
          </div>
        </div>
      </div>
    </section>
  )
}

export function LocationOverview({ location }: { location: Location }) {
  const facts: [string, ReactNode][] = [
    ['Status', <LocationStatusBadge key="s" status={location.status} />],
    location.operatingSince ? ['Operating since', formatDate(location.operatingSince)] : ['Planned opening', location.plannedOpening ?? 'To be confirmed'],
    ['Region', location.region || <Pending key="r">To be confirmed</Pending>],
    ['Water type', location.waterTypes.length ? location.waterTypes.join(', ') : <Pending key="w">To be confirmed</Pending>],
    ...(location.meetingPoint ? [['Meeting area', location.meetingPoint] as [string, ReactNode]] : []),
    ...(location.openingHours ? [['Opening hours', <span key="h">{location.openingHours}{location.openingHoursNote && <span className="mt-1 block font-sans text-sm font-normal text-slate">{location.openingHoursNote}</span>}</span>] as [string, ReactNode]] : []),
    ...(location.status === 'operating' && location.startingPrice ? [['Starting from', formatPrice(location.startingPrice)] as [string, ReactNode]] : []),
  ]
  return (
    <section aria-labelledby="overview-title">
      <Eyebrow>About this location</Eyebrow>
      <h2 id="overview-title" className="mt-3 font-display text-3xl font-black sm:text-4xl"><RevealLines>{location.status === 'operating' ? 'Your paddle starts here.' : 'Something new on the water.'}</RevealLines></h2>
      {(location.description ?? location.summary) && <p className="mt-4 max-w-2xl whitespace-pre-line text-base leading-7 text-slate-strong">{location.description ?? location.summary}</p>}
      <dl className="mt-8 grid gap-px overflow-hidden rounded-3xl bg-line sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label} className="bg-white p-5 sm:last:odd:col-span-2">
            <dt className="text-xs font-bold uppercase tracking-wider text-slate">{label}</dt>
            <dd className="mt-2 font-display text-lg font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      {!location.description && <div className="mt-6"><DevNote title="Overview">Add the client-approved location description (experience, landscape, heritage) from the project documents. Do not add claims about wildlife, routes or attractions until supplied.</DevNote></div>}
    </section>
  )
}

/** `offers` comes from GET /locations/{slug}/activities; without it, the static line-up is used. */
export function LocationActivityList({ location, offers = offersAt(location.slug) }: { location: Location; offers?: LocationOffer[] }) {
  return (
    <section id="activities" aria-labelledby="activities-title" className="scroll-mt-28">
      <Eyebrow>Activities available here</Eyebrow>
      <h2 id="activities-title" className="mt-3 font-display text-3xl font-black"><RevealLines>Choose your rhythm</RevealLines></h2>
      {offers.length > 0 ? (
        <RevealGroup className={`mt-8 grid gap-4 sm:grid-cols-2 ${offers.length > 2 ? 'lg:grid-cols-3' : ''}`}>{offers.map(({ activity, offering, price, duration, groupSize }) => (
            <article key={activity.slug} className="group relative flex flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-ink/5 transition hover:ring-teal/30 hover:shadow-[0_20px_60px_color-mix(in_srgb,var(--color-ink)_10%,transparent)]">
              <div className="relative aspect-[16/9]">
                <div className="absolute inset-0 overflow-hidden">{activity.image ? <SmartImage src={activity.image.src} alt={activity.image.alt} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" /> : <LocationImageFallback label="" />}</div>
                {activity.image?.illustrative && <IllustrativeLabel className="absolute bottom-3 right-3" />}
              </div>
              <div className="flex flex-1 flex-col p-6">
                {offering.source === 'demo' && <span className="mb-3 self-start rounded-full bg-sand-soft px-2.5 py-1 text-[10px] font-extrabold uppercase text-sand-ink">Preview pairing</span>}
                <h3 className="font-display text-xl font-bold"><a href={activityHref(activity)} className={`after:absolute after:inset-0 after:content-[''] group-hover:text-teal ${focusRing}`}>{activity.name}</a></h3>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate">{activity.summary}</p>
                <p className="mt-3 mb-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-strong">
                  {duration && <span className="inline-flex items-center gap-1.5"><Clock className="size-3.5 text-teal" aria-hidden />{duration}</span>}
                  {(groupSize ?? activity.groupSize) && <span className="inline-flex items-center gap-1.5"><Users className="size-3.5 text-teal" aria-hidden />{groupSize ?? activity.groupSize}</span>}
                </p>
                <div className="mt-auto flex items-center justify-between gap-3 border-t border-mist pt-4">
                  <p className="text-sm">{price ? <span className="text-xs text-slate">From </span> : null}<span className="font-display text-lg font-black text-ink">{price ? formatPrice(price) : 'On request'}</span>{price ? <span className="text-xs text-slate"> / person</span> : null}</p>
                  {location.status === 'operating'
                    ? <a href={bookingHref({ location: location.slug, activity: activity.slug })} className={`relative z-10 inline-flex min-h-10 items-center rounded-full bg-sand px-4 text-xs font-extrabold uppercase tracking-[0.1em] text-ink transition hover:bg-ink hover:text-white ${focusRing}`} aria-label={`Book ${activity.name} at ${location.name}`}>Book</a>
                    : <span className="inline-flex items-center text-sm font-bold text-ink group-hover:text-teal">View details <ArrowRight className="ml-1 size-4" aria-hidden /></span>}
                </div>
              </div>
            </article>
          ))}
        </RevealGroup>
      ) : (
        <div className="mt-6 space-y-4">
          <div className="rounded-3xl bg-white p-6 ring-1 ring-ink/5">
            <Compass className="size-7 text-teal" strokeWidth={1.4} aria-hidden />
            <p className="mt-4 text-sm leading-6 text-slate-strong">The confirmed activity line-up for {location.name} will be published here soon.{location.status === 'operating' && ' Use the booking panel to see what’s on.'}</p>
            <a href={ROUTES.activities} className="mt-4 inline-flex min-h-11 items-center text-sm font-bold text-teal hover:text-ink">Browse all activities <ArrowRight className="ml-1 size-4" aria-hidden /></a>
          </div>
          <DevNote title="Activities">No activities are offered at this location yet. Add them to the location in the Admin Panel (Locations → Activities), with their duration and price; nothing is assumed.</DevNote>
        </div>
      )}
    </section>
  )
}

type InfoGroup = { title: string; icon: typeof Backpack; items: [string, keyof VisitorInfo][]; extra?: ReactNode }

export function LocationVisitorInformation({ location }: { location: Location }) {
  const info = location.visitorInfo
  const groups: InfoGroup[] = [
    { title: 'Before you arrive', icon: Backpack, items: [['Age requirements', 'ageRequirement'], ['Swimming', 'swimmingRequirement'], ['Fitness', 'fitnessRequirement'], ['Health & participation', 'healthRequirements'], ['What to bring', 'whatToBring'], ['What’s included', 'included']] },
    { title: 'Facilities & meeting point', icon: MapPin, items: [['Meeting point', 'meetingPointAddress'], ['Directions', 'directions'], ['Facilities', 'facilities'], ['Location contact', 'contact']], extra: location.map
      ? <a href="#getting-there" className="inline-flex items-center text-sm font-bold text-teal">See the map <ArrowRight className="ml-1 size-4" aria-hidden /></a>
      : undefined },
    { title: 'Safety', icon: ShieldCheck, items: [['Guides', 'guides'], ['Equipment & buoyancy aids', 'equipment'], ['Safety requirements', 'safetyRequirements'], ['Weather & session closures', 'weatherClosures']], extra: <a href={ROUTES.safety} className="inline-flex items-center text-sm font-bold text-teal">Safety & Responsible Tourism <ArrowRight className="ml-1 size-4" aria-hidden /></a> },
    { title: 'Seasonal information', icon: CloudRain, items: [['Monsoon, weather & seasonal operations', 'seasonal']] },
    { title: 'Booking policies', icon: FileText, items: [['Cancellation & refunds', 'cancellationPolicy'], ['Weather cancellations', 'weatherCancellation'], ['Rescheduling', 'rescheduling']] },
  ]
  // Only what the admin has filled in is shown: empty entries are left out, and so are cards with nothing in them.
  const filled = groups.map((group) => ({ ...group, items: group.items.filter(([, key]) => info[key]) })).filter((group) => group.items.length > 0)
  if (filled.length === 0) return null

  return (
    <section aria-labelledby="visitor-info-title">
      <Eyebrow>Plan your visit</Eyebrow>
      <h2 id="visitor-info-title" className="mt-3 font-display text-3xl font-black sm:text-4xl"><RevealLines>Good to know</RevealLines></h2>
      <RevealGroup className={`mt-8 grid gap-4 ${filled.length > 1 ? 'md:grid-cols-2' : ''} ${filled.length > 2 ? 'lg:grid-cols-3' : ''}`}>{filled.map(({ title, icon: Icon, items, extra }) => (
          <div key={title} id={title === 'Booking policies' ? 'booking-policies' : undefined} className="scroll-mt-6 rounded-3xl bg-white p-6 ring-1 ring-ink/5">
            <h3 className="flex items-center gap-2.5 font-display text-lg font-bold"><Icon className="size-5 text-teal" aria-hidden />{title}</h3>
            <dl className="mt-4 space-y-3.5">
              {items.map(([label, key]) => (
                <div key={key}>
                  <dt className="text-xs font-bold uppercase tracking-wider text-slate">{label}</dt>
                  <dd className="mt-1 whitespace-pre-line text-sm leading-6 text-ink">{info[key]}</dd>
                </div>
              ))}
            </dl>
            {extra && <div className="mt-4 border-t border-mist pt-4">{extra}</div>}
          </div>
        ))}
      </RevealGroup>
    </section>
  )
}

/** The meeting point on Google Maps; only for locations with a map supplied by Bond. */
export function LocationGettingThere({ location }: { location: Location }) {
  if (!location.map) return null
  const address = location.visitorInfo.meetingPointAddress
  return (
    <section id="getting-there" aria-labelledby="getting-there-title" className="scroll-mt-20">
      <Eyebrow>Getting there</Eyebrow>
      <h2 id="getting-there-title" className="mt-3 font-display text-3xl font-black sm:text-4xl"><RevealLines>Find the meeting point</RevealLines></h2>
      <div className="mt-8 grid overflow-hidden rounded-3xl bg-white ring-1 ring-ink/5 lg:grid-cols-[1fr_340px]">
        <iframe
          title={`Map of ${location.map.placeName}`}
          src={location.map.embedUrl}
          className="h-[320px] w-full border-0 sm:h-[420px]"
          loading="lazy"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
        <div className="flex flex-col gap-5 border-t border-mist p-6 sm:p-8 lg:border-l lg:border-t-0">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate"><MapPin className="size-4 text-teal" aria-hidden />Meeting point</p>
            <p className="mt-2 font-display text-lg font-bold">{location.map.placeName}</p>
            {address && <address className="mt-1 text-sm not-italic leading-6 text-slate-strong">{address}</address>}
          </div>
          <a href={location.map.directionsUrl} target="_blank" rel="noopener noreferrer" className={`mt-auto inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white transition hover:bg-ink-soft ${focusRing}`}>Open in Google Maps <ArrowUpRight className="size-4" aria-hidden /></a>
        </div>
      </div>
    </section>
  )
}

/** This location's own boat tour film, when it has one; the Locations page shows both. */
export function LocationTourFilm({ location }: { location: Location }) {
  const film = getTourFilm(location.slug)
  if (!film) return null
  return (
    <section aria-labelledby="tour-film-title">
      <Eyebrow>Watch · {film.place}, {film.district}</Eyebrow>
      <h2 id="tour-film-title" className="mt-3 font-display text-3xl font-black sm:text-4xl"><RevealLines>See it from the water.</RevealLines></h2>
      <p className="mt-4 max-w-2xl text-base leading-7 text-slate-strong">{film.description}</p>
      <TourFilmThumb film={film} locationLink={false} sizes="(min-width: 1280px) 760px, (min-width: 1024px) 60vw, 100vw" className="mt-8" />
      <p className="mt-3 text-sm font-semibold text-slate">{film.title}</p>
    </section>
  )
}

export function LocationGallery({ location }: { location: Location }) {
  const media = location.gallery ?? []
  if (media.length === 0 && !IS_DEV) return null
  return (
    <section aria-labelledby="gallery-title">
      <h2 id="gallery-title" className="font-display text-2xl font-bold">Gallery</h2>
      {media.length > 0 ? (
        <RevealGroup className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">{media.map((image) => <div key={image.src} className="relative aspect-square overflow-hidden rounded-2xl"><SmartImage src={image.src} alt={image.alt} fill sizes="(min-width: 768px) 33vw, 50vw" className="object-cover" /></div>)}
        </RevealGroup>
      ) : (
        <div className="mt-4">
          <DevNote title="Gallery">No approved photos or videos are configured for {location.name}. Add them to <code>gallery</code>; guest images need recorded written permission, and identifiable children need parent or guardian consent. This section is hidden in production until media exists.</DevNote>
        </div>
      )}
    </section>
  )
}

export function LocationReviews({ location }: { location: Location }) {
  if (location.status !== 'operating') return null
  return (
    <section aria-labelledby="reviews-title" className="rounded-3xl bg-white p-6 ring-1 ring-ink/5 sm:p-8">
      <MessageSquareQuote className="size-7 text-teal" strokeWidth={1.4} aria-hidden />
      <h2 id="reviews-title" className="mt-4 font-display text-2xl font-bold">Guest reviews</h2>
      <p className="mt-2 max-w-xl text-sm leading-6 text-slate">No reviews yet. Only guests with a verified booking at {location.name} will be able to leave a review here.</p>
    </section>
  )
}

export function LocationRelatedExperiences({ location }: { location: Location }) {
  const related = location.relatedExperiences ?? []
  const approved = related.filter((experience) => experience.approved)
  const pending = related.filter((experience) => !experience.approved)
  if (related.length === 0) return null

  return (
    <section aria-labelledby="related-title">
      {approved.length > 0 && (
        <>
          <Eyebrow>Make a day of it</Eyebrow>
          <h2 id="related-title" className="mt-3 font-display text-3xl font-black"><RevealLines>More with Bond Safari</RevealLines></h2>
          <RevealGroup className="mt-6 grid gap-4 sm:grid-cols-2">{approved.map((experience) => (
              <div key={experience.name} className="rounded-3xl bg-ink-soft p-6 text-white">
                <Sparkles className="size-6 text-sand" aria-hidden />
                <h3 className="mt-6 font-display text-xl font-bold">{experience.name}</h3>
                <p className="mt-2 text-sm text-white/70">{experience.description}</p>
                <p className="mt-3 text-xs text-white/60">Separate eligibility and safety requirements apply.</p>
              </div>
            ))}
          </RevealGroup>
        </>
      )}
      {pending.length > 0 && (
        <div className={approved.length ? 'mt-4' : ''}>
          <DevNote title="Cross-sell">{pending.map((experience) => experience.name).join(' and ')} from Bond Safari Kovalam can be shown here once approved and connected to live availability (set <code>approved: true</code>). Each activity’s own eligibility and safety checks must run before payment.</DevNote>
        </div>
      )}
    </section>
  )
}

export function LocationMobileCTA({ location }: { location: Location }) {
  const isOperating = location.status === 'operating'
  return (
    <div className="fixed inset-x-4 bottom-4 z-20 flex items-center gap-3 rounded-2xl border border-white/30 bg-ink/95 p-2 pl-4 text-white shadow-xl backdrop-blur-md lg:hidden">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{location.name}</p>
        <p className="flex items-center gap-1 text-xs text-white/70">
          {isOperating
            ? location.startingPrice ? `From ${formatPrice(location.startingPrice)}` : 'Operating now'
            : <><CalendarClock className="size-3" aria-hidden />{location.plannedOpening?.split(',')[0] ?? 'Coming soon'}</>}
        </p>
      </div>
      {isOperating
        ? <a href={bookingHref({ location: location.slug })} className={`rounded-xl bg-sand px-5 py-3 text-xs font-extrabold uppercase text-ink ${focusRing}`}>Book now</a>
        : <NotifyMeButton name={location.name} slug={location.slug} variant="solid" className="rounded-xl px-4" />}
    </div>
  )
}
