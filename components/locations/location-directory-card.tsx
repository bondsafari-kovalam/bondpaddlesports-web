import { ArrowRight, ArrowUpRight, CalendarClock, Clock, MapPin, Navigation, Waves, type LucideIcon } from 'lucide-react'
import { LocationImageFallback } from '@/components/locations/location-card'
import { NotifyMeButton } from '@/components/locations/notify-me'
import { IllustrativeLabel, LocationStatusBadge, focusRing } from '@/components/locations/primitives'
import { ParallaxImage, Reveal } from '@/components/motion/reveal'
import { SmartImage } from '@/components/site/smart-image'
import { bookingHref } from '@/lib/group-booking'
import { formatDate, formatPrice, locationHref, type Location } from '@/lib/locations'

/** An activity offered at a location, cut down to what the directory card shows. */
export type DirectoryOffer = { slug: string; name: string; image?: string; price?: number; duration?: string }

const SHOWN = 4

/**
 * One location in the /locations list: photo, the admin's details, and the activities sold there with their prices.
 * `offers` is undefined when the activities could not be loaded; booking stays possible then.
 */
export function LocationDirectoryCard({ location, offers }: { location: Location; offers?: DirectoryOffer[] }) {
  const href = locationHref(location)
  const operating = location.status === 'operating'
  const canBook = operating && offers?.length !== 0
  const shown = offers?.slice(0, SHOWN) ?? []
  const facts = [
    location.meetingPoint && [MapPin, 'Meeting point', location.meetingPoint],
    location.openingHours && [Clock, 'Opening hours', location.openingHours],
    operating && location.operatingSince && [CalendarClock, 'Operating since', formatDate(location.operatingSince)],
    !operating && location.plannedOpening && [CalendarClock, 'Planned opening', location.plannedOpening],
  ].filter(Boolean) as [LucideIcon, string, string][]

  return (
    <Reveal as="article" className="group overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-ink/5">
      <div className="grid lg:grid-cols-12">
        <a href={href} tabIndex={-1} aria-hidden className="relative block h-64 overflow-hidden bg-ink sm:h-80 lg:col-span-6 lg:h-auto lg:min-h-[420px]">
          <div className="absolute inset-0">
            {location.image
              ? <ParallaxImage src={location.image.src} alt="" className="size-full" sizes="(min-width: 1024px) 50vw, 100vw" imgClassName="transition duration-1000 group-hover:scale-105" strength={5} />
              : <LocationImageFallback />}
          </div>
          <LocationStatusBadge status={location.status} className="absolute left-5 top-5" />
          {location.image?.illustrative && <IllustrativeLabel className="absolute bottom-4 right-4" />}
        </a>

        <div className="flex flex-col p-6 sm:p-8 lg:col-span-6 lg:p-10">
          {location.region && <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">{location.region}</p>}
          <h3 className="mt-2 font-display text-3xl font-black leading-tight tracking-tight sm:text-4xl"><a href={href} className={`rounded transition hover:text-teal ${focusRing}`}>{location.name}</a></h3>
          <p className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-slate">
            {location.context && <span className="inline-flex items-center gap-1.5"><Navigation className="size-3.5 text-teal" aria-hidden />{location.context}</span>}
            {location.waterTypes.length > 0 && <span className="inline-flex items-center gap-1.5"><Waves className="size-3.5 text-teal" aria-hidden />{location.waterTypes.join(' & ')}</span>}
          </p>
          {location.summary && <p className="mt-5 text-base leading-7 text-slate-strong">{location.summary}</p>}

          {facts.length > 0 && (
            <dl className="mt-6 space-y-4">
              {facts.map(([Icon, label, value]) => (
                <div key={label} className="flex gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-mist"><Icon className="size-4 text-teal" aria-hidden /></span>
                  <div className="min-w-0"><dt className="text-xs text-slate">{label}</dt><dd className="mt-0.5 text-sm font-semibold leading-6">{value}</dd></div>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-auto pt-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-mist pt-6">
              {operating && location.startingPrice
                ? <p className="text-sm text-slate">From <span className="font-display text-2xl font-bold text-ink">{formatPrice(location.startingPrice)}</span> / person</p>
                : <span />}
              <div className="flex flex-wrap items-center gap-2">
                <a href={href} aria-label={`View ${location.name}`} className={`inline-flex min-h-12 items-center gap-2 rounded-full px-5 text-sm font-bold transition ${canBook || !operating ? 'text-ink ring-1 ring-line hover:ring-ink' : 'bg-sand text-ink hover:bg-ink hover:text-white'} ${focusRing}`}>View location {!canBook && operating && <ArrowRight className="size-4" aria-hidden />}</a>
                {canBook && <a href={bookingHref({ location: location.slug })} aria-label={`Book ${location.name}`} className={`inline-flex min-h-12 items-center gap-2 rounded-full bg-sand px-6 text-sm font-extrabold text-ink transition hover:bg-ink hover:text-white ${focusRing}`}>Book now <ArrowRight className="size-4" aria-hidden /></a>}
                {!operating && <NotifyMeButton name={location.name} slug={location.slug} />}
              </div>
            </div>
          </div>
        </div>
      </div>

      {offers && shown.length > 0 && (
        <div className="border-t border-mist p-6 sm:p-8 lg:px-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="font-display text-lg font-bold">What you can do here</h4>
            {offers.length > SHOWN && <a href={`${href}#activities`} className={`inline-flex min-h-11 items-center gap-1.5 rounded text-sm font-bold text-teal-strong transition hover:text-ink ${focusRing}`}>See all {offers.length} activities <ArrowRight className="size-4" aria-hidden /></a>}
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {shown.map((offer) => (
              <li key={offer.slug}>
                <a href={`/activities/${offer.slug}`} className={`group/offer flex h-full items-center gap-3 rounded-2xl bg-paper p-2.5 pr-3 transition hover:bg-mist ${focusRing}`}>
                  <span className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-ink">
                    {offer.image ? <SmartImage src={offer.image} alt="" fill sizes="64px" className="object-cover" /> : <Waves className="size-6 text-teal-bright" aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold leading-snug">{offer.name}</span>
                    <span className="mt-0.5 block text-xs text-slate">{[offer.price && `From ${formatPrice(offer.price)}`, offer.duration].filter(Boolean).join(' · ')}</span>
                  </span>
                  <ArrowUpRight className="size-4 shrink-0 text-slate transition group-hover/offer:text-ink" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Reveal>
  )
}
