import { ArrowRight } from 'lucide-react'
import { ParallaxImage, Reveal, RevealLines } from '@/components/motion/reveal'
import { toPrice } from '@/lib/mappers/location.mapper'
import { locationService } from '@/services/location.service'
import type { LocationSummary } from '@/types/location'
import Link from 'next/link'

type LocationCard = {
  name: string
  href: string
  meta: string
  price: string
  image: string
  alt: string
  status: string
  operating: boolean
}

// Used for a location with no photo in the admin yet.
const PLACEHOLDER_IMAGES = [
  '/images/bond/paddling-under-monsoon-skies.jpg',
  '/images/bond/red-kayak-at-the-shoreline-from-above.jpg',
  '/images/bond/afternoon-paddle-by-the-reeds.jpg',
]

// Shown only when the API can't be reached, so the home page never renders an empty section.
const FALLBACK: LocationCard[] = [
  { name: 'Muziris–Kottapuram', href: '/locations/muziris-kottapuram', meta: 'Backwaters · North Paravur', price: 'From ₹1,200', image: '/images/bond/paddling-under-monsoon-skies.jpg', alt: 'Scenic water landscape', status: 'Operating now', operating: true },
  { name: 'Muziris–North Paravur', href: '/locations/muziris-north-paravur', meta: 'Thattukadavu Jetty · Backwaters', price: 'From ₹1,200', image: 'https://images.unsplash.com/photo-1554200429-bd32416aca62?auto=format&fit=crop&w=1200&q=85', alt: 'Scenic water landscape', status: 'Operating now', operating: true },
  { name: 'Kovalam', href: '/locations/kovalam', meta: 'Sea · South Kerala', price: 'Kayaking · Canoeing', image: '/images/bond/red-kayak-at-the-shoreline-from-above.jpg', alt: 'Scenic water landscape', status: 'Operating now', operating: true },
]

const STATUS_LABELS: Record<string, string> = {
  operating: 'Operating now',
  opening_soon: 'Opening soon',
  coming_soon: 'Coming soon',
}

const statusLabel = (status: string) =>
  STATUS_LABELS[status] ?? status.replace(/[_-]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

function toCard(location: LocationSummary, i: number): LocationCard {
  const meta = [location.waterTypes.join(', '), location.region ?? location.city].filter(Boolean).join(' · ')
  const activities = `${location.activityCount} ${location.activityCount === 1 ? 'activity' : 'activities'}`
  return {
    name: location.name,
    href: `/locations/${location.slug}`,
    meta: meta || location.shortDescription || '',
    price: toPrice(location.startingPrice) ? `From ₹${toPrice(location.startingPrice)!.toLocaleString('en-IN')}` : activities,
    image: location.featuredImage?.url ?? PLACEHOLDER_IMAGES[i % PLACEHOLDER_IMAGES.length],
    alt: location.featuredImage?.altText ?? `${location.name} paddling location`,
    status: statusLabel(location.operatingStatus),
    operating: location.operatingStatus === 'operating',
  }
}

async function loadCards(): Promise<LocationCard[]> {
  try {
    const { items } = await locationService.list({ limit: 3 })
    return items.map(toCard)
  } catch (error) {
    console.error('[home] GET /locations failed, showing fallback locations:', error)
    return FALLBACK
  }
}

/** "Go somewhere good": the first three locations from GET /locations. */
export async function HomeLocations() {
  const cards = await loadCards()

  return (
    <section id="locations" className="mx-auto max-w-7xl px-5 py-24 lg:px-8 lg:py-32">
      <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">Go somewhere good</p>
          <h2 className="mt-3 max-w-xl font-display text-4xl font-black tracking-tight sm:text-5xl"><RevealLines>Water has a way<br />of changing everything.</RevealLines></h2>
        </div>
        <Link href="/locations" className="text-sm font-bold text-teal">View all locations <ArrowRight className="ml-1 inline size-4" /></Link>
      </div>

      {cards.length === 0 ? (
        <p className="mt-12 text-sm text-slate">New locations are on the way. Check back soon.</p>
      ) : (
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {cards.map((location, i) => (
            <Reveal as="article" key={location.href} delay={i * 0.1} className="group relative overflow-hidden rounded-3xl bg-white shadow-sm transition hover:shadow-lg">
              <div className="relative h-72 overflow-hidden">
                <ParallaxImage src={location.image} alt={location.alt} className="size-full" sizes="(min-width: 768px) 33vw, 100vw" imgClassName="transition duration-1000 group-hover:scale-105" />
                <span className={`absolute left-4 top-4 rounded-full px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider ${location.operating ? 'bg-success-soft text-success' : 'bg-white/90 text-slate'}`}>{location.status}</span>
              </div>
              <div className="p-5">
                <h3 className="font-display text-xl font-bold"><a href={location.href} className="transition after:absolute after:inset-0 after:content-[''] group-hover:text-teal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal">{location.name}</a></h3>
                {location.meta && <p className="mt-1 text-sm text-slate-light">{location.meta}</p>}
                <div className="mt-6 flex items-center justify-between">
                  <span className="text-sm font-bold text-teal-strong">{location.price}</span>
                  <a href={location.href} aria-label={`Book ${location.name}`} className="relative z-10 flex min-h-11 items-center gap-1 text-sm font-bold text-ink transition hover:text-teal">{location.operating ? 'Book now' : 'Notify me'} <ArrowRight className="size-4" aria-hidden /></a>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </section>
  )
}
