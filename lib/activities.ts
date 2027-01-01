/**
 * Activity catalogue: single source of truth for /activities and every activity-to-location link.
 *
 * Only brief-supported facts are recorded. Durations, skill levels, ages, group sizes, inclusions,
 * safety rules and prices are left undefined until Bond supplies approved values; the UI then
 * hides the field or shows a marked placeholder.
 */

import { locations, type Location, type LocationImage, type WaterType } from '@/lib/locations'
import { BOOKING_ENGINE_CONNECTED } from '@/lib/booking-config'
import { FILMS, type Film } from '@/lib/media'

export type ActivityCategory = 'Paddling' | 'Guided experience' | 'Private session' | 'White-water'
export type ActivityStatus = 'available' | 'opening-soon' | 'coming-soon' | 'temporarily-unavailable' | 'no-sessions'
/** An admin-panel offering's status at one location (GET /activities/{slug}/locations `availabilityStatus`). */
export type OfferingAvailability = 'available' | 'coming_soon' | 'temporarily_unavailable'
export type NextStep = 'academy' | 'membership' | 'season-pass' | 'longer-experience'

export const ACTIVITY_STATUS_LABELS: Record<ActivityStatus, string> = {
  available: 'Available to book',
  'opening-soon': 'Opening soon',
  'coming-soon': 'Coming soon',
  'temporarily-unavailable': 'Temporarily unavailable',
  'no-sessions': 'No sessions currently listed',
}

export type Offering = {
  locationSlug: string
  /**
   * confirmed: verified by Bond. demo: preview pairing used until Bond confirms the line-up.
   * planned: tied to a roadmap location that is not open yet.
   */
  source: 'confirmed' | 'demo' | 'planned'
  pricePerParticipant?: number
  duration?: string
  meetingPoint?: string
  /** Set for offerings that come from the API, whose location may not be in the built-in list. */
  location?: Location
  /** The admin panel's status for this activity at this location; built-in pairings have none. */
  availability?: OfferingAvailability
}

/** One form an activity is sold in, e.g. "Double Kayak". Prices in rupees. */
export type ActivityOption = {
  id: string
  name: string
  description?: string
  durationMinutes?: number
  /** People one unit takes. */
  size: number
  /** Fewest people that can book it. */
  minimumPeople: number
  /** The price is for each person, not for the whole unit. */
  perPerson: boolean
  peakPrice?: number
  offPeakPrice?: number
}

export type Faq = { question: string; answer?: string }

export type Activity = {
  slug: string
  name: string
  category: ActivityCategory
  /** The admin panel's "Activity type" in words, e.g. "Stand up paddling"; the built-in activities have none. */
  type?: string
  /** Free-form tags let admins add experiences such as sunset SUP yoga without a new layout. */
  tags: string[]
  summary: string
  description?: string
  image?: LocationImage
  /** Further photos uploaded in the admin panel. */
  gallery?: LocationImage[]
  video?: { src: string; captions: string }
  /** Muted, decorative loop shown in place of the image where motion adds atmosphere. */
  /** `focus` is the CSS object-position that keeps the subject in frame when the loop is cropped tall. */
  ambientVideo?: Film
  offerings: Offering[]
  /** The activity's own water types from the admin panel; otherwise derived from its locations. */
  waterTypes?: WaterType[]
  durationMinutes?: number
  skillLevel?: 'Beginner' | 'Intermediate' | 'Advanced' | 'All levels'
  minimumAge?: string
  groupSize?: string
  /** How groups are seated or split, in the admin's words. */
  groupNote?: string
  sessionFormat?: string
  swimmingRequirement?: string
  healthRequirement?: string
  experienceHighlights?: string[]
  learningOutcomes?: string[]
  inclusions?: string[]
  exclusions?: string[]
  /** Participant requirements entered in the admin panel. */
  requirements?: string[]
  whatToBring?: string[]
  safety?: { equipment?: string; supervision?: string; weather?: string }
  /** Free-text safety notes and cancellation policy from the admin panel. */
  safetyInformation?: string
  cancellationPolicy?: string
  /** Base price per person from the admin panel, used when no location price is set. */
  basePrice?: number
  priceLabel?: string
  /** The forms it is sold in; when set, their prices replace the per-person ones. */
  options?: ActivityOption[]
  related: string[]
  nextSteps: NextStep[]
  faqs: Faq[]
  featured?: boolean
  seo?: { title?: string; description?: string }
}

const defaultFaqs = (name: string): Faq[] => [
  { question: `Is ${name.toLowerCase()} suitable for beginners?` },
  { question: 'What should I bring?' },
  { question: 'What is included?' },
  { question: 'What are the participation requirements?' },
  { question: 'What happens if the weather is unsuitable?' },
  { question: 'How do I change or cancel a booking?' },
]

// Preview pairing mirroring the homepage booking widget; replace with confirmed offerings from Bond.
const muzirisDemo: Offering[] = [
  { locationSlug: 'muziris-kottapuram', source: 'demo' },
  { locationSlug: 'muziris-north-paravur', source: 'demo', meetingPoint: 'Thattukadavu Jetty' },
]

// Preview until Bond confirms Kovalam's activities and prices before launch. Then set source: 'confirmed' and add them.
const kovalamDemo: Offering = { locationSlug: 'kovalam', source: 'demo' }

export const activities: Activity[] = [
  {
    slug: 'kayaking',
    name: 'Kayaking',
    category: 'Paddling',
    tags: ['paddling', 'kayak'],
    summary: 'Glide through quiet waters, hidden channels and living landscapes.',
    image: {
      src: '/images/bond/afternoon-paddle-by-the-reeds.jpg',
      alt: 'A paddler in a sun hat resting in an orange kayak beside the reeds in afternoon light',
    },
    ambientVideo: FILMS.kayaking,
    offerings: [...muzirisDemo, kovalamDemo],
    related: ['canoeing', 'guided-trails'],
    nextSteps: ['academy', 'longer-experience', 'membership'],
    faqs: defaultFaqs('Kayaking'),
    featured: true,
  },
  {
    slug: 'canoeing',
    name: 'Canoeing',
    category: 'Paddling',
    tags: ['paddling', 'canoe', 'shared'],
    summary: 'Find your rhythm on the water with a craft built for shared adventure.',
    image: {
      src: 'https://images.unsplash.com/photo-1635749687861-4341928cbf97?auto=format&fit=crop&w=1400&q=85',
      alt: 'Paddler in a canoe on quiet, calm water',
      illustrative: true,
    },
    ambientVideo: FILMS.canoeing,
    offerings: [...muzirisDemo, kovalamDemo],
    related: ['kayaking', 'private-sessions'],
    nextSteps: ['academy', 'membership'],
    faqs: defaultFaqs('Canoeing'),
    featured: true,
  },
  {
    slug: 'stand-up-paddleboarding',
    name: 'Stand-up paddleboarding',
    category: 'Paddling',
    tags: ['paddling', 'sup'],
    summary: 'A fresh perspective, a full-body workout and a slower way to explore.',
    image: {
      src: '/images/bond/sup-paddling-at-sunset.jpg',
      alt: 'A paddler on a stand-up paddleboard pulling a stroke as the sun sets behind a rocky headland',
    },
    ambientVideo: FILMS.sup,
    offerings: muzirisDemo,
    related: ['sunrise-paddles', 'sunset-paddles'],
    nextSteps: ['academy', 'season-pass'],
    faqs: defaultFaqs('Stand-up paddleboarding'),
    featured: true,
  },
  {
    slug: 'guided-trails',
    name: 'Guided trails',
    category: 'Guided experience',
    tags: ['guided', 'trail'],
    summary: 'Paddle a set route on the water with a Bond guide.',
    image: {
      src: 'https://images.unsplash.com/photo-1533690117405-12bd19ce56e3?auto=format&fit=crop&w=1400&q=85',
      alt: 'Illustrative kayak trail through a mangrove waterway',
      illustrative: true,
    },
    offerings: [],
    related: ['kayaking', 'canoeing'],
    nextSteps: ['longer-experience', 'membership'],
    faqs: defaultFaqs('Guided trails'),
  },
  {
    slug: 'sunrise-paddles',
    name: 'Sunrise paddles',
    category: 'Guided experience',
    tags: ['guided', 'sunrise', 'timed'],
    summary: 'A paddle timed for the first light of the day.',
    image: {
      src: 'https://images.unsplash.com/photo-1647036003499-94eebb3388c7?auto=format&fit=crop&w=1400&q=85',
      alt: 'Illustrative canoe paddle on a lake at sunrise',
      illustrative: true,
    },
    offerings: [],
    related: ['sunset-paddles', 'stand-up-paddleboarding'],
    nextSteps: ['season-pass', 'membership'],
    faqs: defaultFaqs('Sunrise paddles'),
  },
  {
    slug: 'sunset-paddles',
    name: 'Sunset paddles',
    category: 'Guided experience',
    tags: ['guided', 'sunset', 'timed'],
    summary: 'A paddle timed for the evening light.',
    image: {
      src: '/images/bond/resting-on-a-sup-at-sunset.jpg',
      alt: 'A swimmer resting on a stand-up paddleboard as the sea turns orange at sunset',
    },
    offerings: [],
    related: ['sunrise-paddles', 'stand-up-paddleboarding'],
    nextSteps: ['season-pass', 'membership'],
    faqs: defaultFaqs('Sunset paddles'),
  },
  {
    slug: 'private-sessions',
    name: 'Private paddling sessions',
    category: 'Private session',
    tags: ['private', 'groups'],
    summary: 'A paddling session reserved for just your group.',
    image: {
      src: 'https://images.unsplash.com/photo-1723215629906-bc05bd6f36a1?auto=format&fit=crop&w=1400&q=85',
      alt: 'Illustrative group gathered on kayaks in the water',
      illustrative: true,
    },
    offerings: [],
    related: ['canoeing', 'guided-trails'],
    nextSteps: ['membership'],
    faqs: defaultFaqs('Private paddling sessions'),
  },
  {
    slug: 'white-water',
    name: 'White-water experiences',
    category: 'White-water',
    tags: ['white-water', 'river'],
    summary: 'Moving-water paddling, planned for the Kodenchery white-water destination.',
    image: {
      src: 'https://images.unsplash.com/photo-1767471716671-60052b672451?auto=format&fit=crop&w=1400&q=85',
      alt: 'Illustrative kayaker navigating white-water rapids',
      illustrative: true,
    },
    offerings: [{ locationSlug: 'kodenchery-white-water', source: 'planned' }],
    related: ['kayaking'],
    nextSteps: ['academy'],
    faqs: defaultFaqs('White-water experiences'),
  },
]

export const ACTIVITY_CATEGORIES: ActivityCategory[] = ['Paddling', 'Guided experience', 'Private session', 'White-water']
export const ACTIVITY_STATUSES: ActivityStatus[] = ['available', 'opening-soon', 'coming-soon', 'temporarily-unavailable', 'no-sessions']

/** Cover images set in the admin panel, keyed by activity slug (see services/activity.service.ts). */
export type ActivityCovers = Record<string, LocationImage>

/** The activity with its admin cover image, which replaces the built-in image and ambient video. */
export function withCover(activity: Activity, covers: ActivityCovers): Activity {
  const cover = covers[activity.slug]
  return cover ? { ...activity, image: cover, ambientVideo: undefined } : activity
}

export function getActivity(slug: string) {
  return activities.find((activity) => activity.slug === slug)
}

/**
 * Built-in pages whose activity has a different slug in the Admin Panel. Their address forwards to the admin's page
 * (app/activities/[slug]) while that one is published; an activity published under the built-in slug itself wins.
 */
export const ADMIN_SLUGS: Record<string, string> = {
  'stand-up-paddleboarding': 'stand-up-paddle-board',
  canoeing: 'family-canoe-cruise',
  'sunrise-paddles': 'sunrise-heritage-trail',
  'sunset-paddles': 'golden-hour-trail',
}

/** Activities for student groups, by the admin panel's activity type (shown on the Activities page's Schools section). */
const SCHOOL_TYPES = new Set(['School group', 'Group paddling'])

export const schoolActivities = (list: Activity[]) => list.filter((activity) => activity.type && SCHOOL_TYPES.has(activity.type))

export function activityHref(activity: Activity) {
  return `/activities/${activity.slug}`
}

export type ResolvedOffering = Offering & { location: Location }

export function offeringsFor(activity: Activity): ResolvedOffering[] {
  return activity.offerings.flatMap((offering) => {
    const location = offering.location ?? locations.find((item) => item.slug === offering.locationSlug)
    return location ? [{ ...offering, location }] : []
  })
}

/** Per-person price for an offering. Demo pairings borrow the location's homepage price so previews can show totals. */
export function offeringPrice(offering: Offering) {
  if (offering.pricePerParticipant) return offering.pricePerParticipant
  return offering.source === 'demo' ? locations.find((item) => item.slug === offering.locationSlug)?.startingPrice : undefined
}

export type LocationOffer = { activity: Activity; offering: Offering; price?: number; duration?: string; groupSize?: string }

/** What a location offers (confirmed or demo). Location pages and the booking flow both read this, so they can't disagree. */
export function offersAt(locationSlug: string): LocationOffer[] {
  return activities.flatMap((activity) => {
    const offering = activity.offerings.find((item) => item.locationSlug === locationSlug && item.source !== 'planned')
    if (!offering) return []
    const duration = offering.duration ?? (activity.durationMinutes ? `${activity.durationMinutes} min` : undefined)
    return [{ activity, offering, price: offeringPrice(offering), duration }]
  })
}

/** Activities a location offers, used by the booking adapter. */
export function activitiesAt(locationSlug: string) {
  return offersAt(locationSlug).map((offer) => offer.activity)
}

/**
 * "Available to book" requires a confirmed offering at an operating location AND a connected
 * booking engine. Demo pairings never make an activity bookable.
 *
 * Admin-panel offerings carry their own status per location (`availability`): only `available` ones count as
 * running; `temporarily_unavailable` and `coming_soon` ones show as such when nothing else is running.
 */
export function activityStatus(activity: Activity): ActivityStatus {
  const resolved = offeringsFor(activity)
  const running = resolved.filter((o) => (o.availability ?? 'available') === 'available')
  if (BOOKING_ENGINE_CONNECTED && running.some((o) => o.source === 'confirmed' && o.location.status === 'operating')) return 'available'
  if (running.some((o) => o.location.status === 'operating')) return 'no-sessions'
  if (resolved.some((o) => o.availability === 'temporarily_unavailable' && o.location.status === 'operating')) return 'temporarily-unavailable'
  if (running.some((o) => o.location.status === 'opening-soon')) return 'opening-soon'
  if (resolved.some((o) => o.availability === 'coming_soon' || o.location.status === 'coming-soon')) return 'coming-soon'
  return 'no-sessions'
}

/** The activity's own water types from the admin panel; built-in activities fall back to their locations' water. */
export function waterTypesFor(activity: Activity): WaterType[] {
  if (activity.waterTypes?.length) return activity.waterTypes
  return [...new Set(offeringsFor(activity).flatMap((offering) => offering.location.waterTypes))]
}

/** Lowest price of the activity's booking options. */
export function lowestOptionPrice(options: ActivityOption[] | undefined) {
  const prices = (options ?? []).flatMap((option) => [option.peakPrice, option.offPeakPrice]).filter((price): price is number => !!price)
  return prices.length ? Math.min(...prices) : undefined
}

/** "From" price: the lowest option price, else the lowest location price, else the activity's own. */
export function startingPriceFor(activity: Activity) {
  const fromOptions = lowestOptionPrice(activity.options)
  if (fromOptions) return fromOptions
  const prices = activity.offerings.filter((offering) => offering.source === 'confirmed' && offering.pricePerParticipant).map((offering) => offering.pricePerParticipant!)
  return prices.length ? Math.min(...prices) : activity.basePrice
}

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours && `${hours} hr`, rest && `${rest} min`].filter(Boolean).join(' ')
}
