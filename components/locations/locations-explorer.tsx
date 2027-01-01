'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, CloudOff, Loader2, RotateCw, SearchX } from 'lucide-react'
import { LocationDirectoryCard, type DirectoryOffer } from '@/components/locations/location-directory-card'
import { ActiveFilterChips, LocationFilters, LocationSearch, emptyFilters, matchesFilters, type Filters } from '@/components/locations/location-filters'
import { focusRing } from '@/components/locations/primitives'
import { HeroFilm } from '@/components/motion/ambient-video'
import { CountUp, Reveal, RevealLines } from '@/components/motion/reveal'
import { SectionNav } from '@/components/site/section-nav'
import { DESTINATION_TARGET, type Location } from '@/lib/locations'
import { FILMS } from '@/lib/media'
import { useLocationsStore } from '@/store/locations.store'

const SECTIONS = [
  { id: 'paddling-now', label: 'Paddling now', status: 'operating' },
  { id: 'opening-soon', label: 'Opening soon', status: 'opening-soon' },
] as const

// Coming-soon (roadmap) locations are hidden from the public directory for now.
const isListed = (location: Location) => location.status !== 'coming-soon'

/** `counted` is false while the API list is unavailable, so the hero never claims zero locations. */
export function LocationsHero({ locations, activityCount = 0, counted = true }: { locations: Location[]; activityCount?: number; counted?: boolean }) {
  const operating = locations.filter((location) => location.status === 'operating').length
  const openingSoon = locations.filter((location) => location.status === 'opening-soon').length

  return (
    <section className="relative flex min-h-[88svh] items-end overflow-hidden bg-ink pb-12 pt-40 text-white lg:pb-16">
      <HeroFilm film={FILMS.sup} />

      <div className="relative mx-auto w-full max-w-7xl px-5 lg:px-8">
        <p className="mb-5 text-xs font-bold uppercase tracking-[0.25em] text-teal-pale">Explore Kerala</p>
        <h1 className="max-w-3xl font-display text-5xl font-black leading-[.95] tracking-tight sm:text-7xl lg:text-8xl"><RevealLines delay={0.3}>Find your place<br /><span className="text-sand">on the water.</span></RevealLines></h1>
        <Reveal as="p" delay={0.6} className="mt-6 max-w-lg text-base leading-7 text-white/80 sm:text-lg">From peaceful backwaters and heritage waterways to coastal adventures, discover where your next paddle begins.</Reveal>

        <Reveal delay={0.8} className="mt-12 flex flex-col gap-8 border-t border-white/15 pt-8 sm:flex-row sm:items-end sm:justify-between">
          <dl className="flex flex-wrap gap-x-8 gap-y-6 sm:gap-x-12">
            <div><dd className="font-display text-4xl font-bold text-sand sm:text-5xl">{counted ? <CountUp value={operating} /> : '—'}</dd><dt className="mt-1 text-xs text-white/70 sm:text-sm">Operating now</dt></div>
            {/* Counts of zero are left out rather than shown as "0". */}
            {activityCount > 0 && <div><dd className="font-display text-4xl font-bold sm:text-5xl"><CountUp value={activityCount} /></dd><dt className="mt-1 text-xs text-white/70 sm:text-sm">Activities to choose from</dt></div>}
            {openingSoon > 0 && <div><dd className="font-display text-4xl font-bold sm:text-5xl"><CountUp value={openingSoon} /></dd><dt className="mt-1 text-xs text-white/70 sm:text-sm">Opening soon</dt></div>}
            <div><dd className="font-display text-4xl font-bold sm:text-5xl"><CountUp value={DESTINATION_TARGET.count} /></dd><dt className="mt-1 text-xs text-white/70 sm:text-sm">Locations planned by {DESTINATION_TARGET.by}</dt></div>
          </dl>
          <a href="#directory" className={`inline-flex w-fit items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-semibold text-ink transition hover:bg-sand ${focusRing}`}>Browse locations <ArrowDown className="size-4" aria-hidden /></a>
        </Reveal>
      </div>
    </section>
  )
}

function DirectoryToolbar({ locations, filters, setFilters, sections }: {
  locations: Location[]
  filters: Filters
  setFilters: (filters: Filters) => void
  sections: { id: string; label: string; count: number }[]
}) {
  return (
    <div className="sticky top-0 z-20 border-b border-line bg-paper/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-3 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        {sections.length > 0 ? (
          <SectionNav sections={sections} label="Location sections" layoutId="location-section-pill" />
        ) : <p className="font-display text-lg font-bold">All locations</p>}

        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1 lg:w-72 lg:flex-none"><LocationSearch value={filters.query} onChange={(query) => setFilters({ ...filters, query })} /></div>
          <LocationFilters locations={locations} filters={filters} setFilters={setFilters} />
        </div>
      </div>
    </div>
  )
}

function SectionHeading({ id, title, description }: { id: string; title: string; description: string }) {
  return (
    <div className="mb-8 max-w-2xl">
      <h2 id={`${id}-title`} className="font-display text-4xl font-black tracking-tight sm:text-5xl"><RevealLines>{title}</RevealLines></h2>
      <p className="mt-3 text-base leading-7 text-slate-strong">{description}</p>
    </div>
  )
}

/** Shown in place of the directory when the API list could not be loaded; same look as the empty state. */
function LoadError({ message, retrying, onRetry }: { message: string; retrying: boolean; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-3xl border border-dashed border-ink/15 px-6 py-20 text-center">
      <CloudOff className="size-10 text-teal" strokeWidth={1.4} aria-hidden />
      <h3 className="mt-4 font-display text-2xl font-bold">Locations are unavailable</h3>
      <p className="mt-2 max-w-sm text-sm leading-6 text-slate">{message}</p>
      <button type="button" onClick={onRetry} disabled={retrying} className={`mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white disabled:opacity-60 ${focusRing}`}>
        {retrying ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RotateCw className="size-4" aria-hidden />}{retrying ? 'Trying again…' : 'Try again'}
      </button>
    </div>
  )
}

/** `offers`: the activities at each location, by location slug; a location whose activities failed to load has no entry. */
export function LocationsExplorer({ offers }: { offers: Record<string, DirectoryOffer[]> }) {
  const locations = useLocationsStore((state) => state.locations)
  const status = useLocationsStore((state) => state.status)
  const error = useLocationsStore((state) => state.error)
  const load = useLocationsStore((state) => state.load)
  const [filters, setFilters] = useState<Filters>(emptyFilters)
  const visibleLocations = useMemo(() => locations.filter(isListed).map((location) => ({ ...location, offered: offers[location.slug] })), [locations, offers])
  const results = useMemo(() => visibleLocations.filter((location) => matchesFilters(location, filters)), [visibleLocations, filters])
  const unavailable = locations.length === 0 && status !== 'ready'

  // The server could not reach the API: try once more from the browser before showing the error.
  useEffect(() => {
    if (status === 'error' && locations.length === 0) void load()
    // Only on mount; later retries come from the button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const activityCount = new Set(visibleLocations.flatMap((location) => offers[location.slug] ?? []).map((offer) => offer.slug)).size

  const byStatus = (status: Location['status']) => results.filter((location) => location.status === status)
  const operating = byStatus('operating')
  const openingSoon = byStatus('opening-soon')
  const sections = SECTIONS.map((section) => ({ ...section, count: byStatus(section.status).length })).filter((section) => section.count > 0)

  return (
    <>
      <LocationsHero locations={locations} activityCount={activityCount} counted={!unavailable} />

      <div id="directory">
        <DirectoryToolbar locations={visibleLocations} filters={filters} setFilters={setFilters} sections={sections} />

        <div className="mx-auto max-w-7xl px-5 pb-16 pt-10 lg:px-8 lg:pb-20">
          {!unavailable && (
            <div className="mb-10 flex flex-wrap items-center gap-3">
              <p className="text-sm text-slate" role="status" aria-live="polite"><span className="font-semibold text-ink">{results.length}</span> of {visibleLocations.length} {visibleLocations.length === 1 ? 'location' : 'locations'}</p>
              <ActiveFilterChips locations={visibleLocations} filters={filters} setFilters={setFilters} />
            </div>
          )}

          {unavailable ? (
            <LoadError message={error ?? 'Loading locations…'} retrying={status === 'loading'} onRetry={() => void load()} />
          ) : results.length === 0 ? (
            <div className="flex flex-col items-center rounded-3xl border border-dashed border-ink/15 px-6 py-20 text-center">
              <SearchX className="size-10 text-teal" strokeWidth={1.4} aria-hidden />
              <h3 className="mt-4 font-display text-2xl font-bold">No locations match yet</h3>
              <p className="mt-2 max-w-sm text-sm leading-6 text-slate">Try a different name or remove a filter. New destinations are added as they are confirmed.</p>
              <button type="button" onClick={() => setFilters(emptyFilters)} className={`mt-6 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white ${focusRing}`}>Clear all filters</button>
            </div>
          ) : (
            <div className="space-y-20 lg:space-y-24">
              {operating.length > 0 && (
                <section id="paddling-now" aria-labelledby="paddling-now-title" className="scroll-mt-24">
                  <SectionHeading id="paddling-now" title="Paddling now" description="Open for guests today. Pick a place, see what runs there and book your session." />
                  <div className="space-y-8">{operating.map((location) => <LocationDirectoryCard key={location.slug} location={location} offers={offers[location.slug]} />)}</div>
                </section>
              )}
              {openingSoon.length > 0 && (
                <section id="opening-soon" aria-labelledby="opening-soon-title" className="scroll-mt-24">
                  <SectionHeading id="opening-soon" title="Opening soon" description="Planned openings, subject to confirmation. Ask to be told the moment bookings open." />
                  <div className="space-y-8">{openingSoon.map((location) => <LocationDirectoryCard key={location.slug} location={location} offers={offers[location.slug]} />)}</div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
