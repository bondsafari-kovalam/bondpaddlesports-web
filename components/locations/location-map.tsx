'use client'

import { useState } from 'react'
import { ArrowRight, MapPin, MapPinOff, Navigation } from 'lucide-react'
import { LocationStatusBadge, focusRing } from '@/components/locations/primitives'
import { locationHref, type Location } from '@/lib/locations'

const MAPS_EMBED_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY

/**
 * Shows a Google Maps embed only when an embed key is configured AND the selected location has
 * client-verified coordinates. Otherwise it says there is no map yet and gives the meeting point.
 */
export function LocationMap({ locations }: { locations: Location[] }) {
  const [selectedSlug, setSelectedSlug] = useState(locations[0]?.slug)
  const selected = locations.find((location) => location.slug === selectedSlug) ?? locations[0]
  const canEmbed = Boolean(MAPS_EMBED_KEY && selected?.coordinates)

  return (
    <div className="grid overflow-hidden rounded-3xl bg-white ring-1 ring-ink/5 lg:grid-cols-[380px_1fr]">
      <div className="order-2 max-h-[420px] overflow-y-auto border-t border-mist lg:order-1 lg:max-h-[560px] lg:border-r lg:border-t-0">
        <ul>
          {locations.map((location) => (
            <li key={location.slug} className="border-b border-mist last:border-0">
              <button type="button" onClick={() => setSelectedSlug(location.slug)} aria-pressed={location.slug === selected?.slug} className={`flex w-full items-start gap-3 px-5 py-4 text-left transition hover:bg-paper-bright ${location.slug === selected?.slug ? 'bg-mist' : ''} ${focusRing}`}>
                <MapPin className={`mt-0.5 size-4 shrink-0 ${location.status === 'operating' ? 'text-success' : 'text-slate'}`} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block font-display font-bold">{location.name}</span>
                  <span className="mt-0.5 block text-xs text-slate">{location.region}</span>
                </span>
                <LocationStatusBadge status={location.status} className="shrink-0" />
              </button>
            </li>
          ))}
        </ul>
        {selected && (
          <div className="border-t border-mist p-5">
            {selected.meetingPoint && <><p className="text-xs text-slate">Meeting point</p><p className="mt-1 text-sm font-semibold leading-6">{selected.meetingPoint}</p></>}
            <div className="mt-4 flex flex-wrap gap-2">
              {selected.hasDetailPage && <a href={locationHref(selected)} className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-sand px-5 text-sm font-bold text-ink transition hover:bg-ink hover:text-white ${focusRing}`}>View location <ArrowRight className="size-4" aria-hidden /></a>}
              {selected.map && <a href={selected.map.directionsUrl} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-bold ring-1 ring-line transition hover:ring-ink ${focusRing}`}><Navigation className="size-4" aria-hidden /> Directions</a>}
            </div>
          </div>
        )}
      </div>

      <div className="order-1 lg:order-2">
        {selected?.map ? (
          <iframe
            key={selected.slug}
            title={`Map of ${selected.map.placeName}`}
            src={selected.map.embedUrl}
            className="h-[320px] w-full border-0 lg:h-full lg:min-h-[560px]"
            loading="lazy"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : canEmbed && selected?.coordinates ? (
          <iframe
            title={`Map of ${selected.name}`}
            src={`https://www.google.com/maps/embed/v1/view?key=${MAPS_EMBED_KEY}&center=${selected.coordinates.lat},${selected.coordinates.lng}&zoom=14`}
            className="h-[320px] w-full lg:h-full lg:min-h-[560px]"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        ) : (
          <div className="flex h-full min-h-[320px] flex-col items-center justify-center bg-mist p-8 text-center lg:min-h-[560px]">
            <MapPinOff className="size-9 text-teal" strokeWidth={1.5} aria-hidden />
            <p className="mt-4 font-display text-xl font-bold">No map for {selected?.name ?? 'this location'} yet</p>
            {selected?.meetingPoint && <p className="mt-2 max-w-sm text-sm leading-6 text-slate-strong">Meeting point: {selected.meetingPoint}</p>}
          </div>
        )}
      </div>
    </div>
  )
}
