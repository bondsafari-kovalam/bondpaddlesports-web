/** API-shaped rows for unit tests, copied from the live API's answers on 7 Dec 2026 (long texts and images trimmed). */
import type { LocationOffering, LocationSummary } from '@/types/location'

const kayaking = {
  name: 'Kayaking',
  slug: 'kayaking',
  shortDescription: 'Experience the thrill of kayaking.',
  description: null,
  durationMinutes: 50,
  difficultyLevel: null,
  basePrice: '1000.00',
  currency: 'INR',
  priceLabel: 'Price to be confirmed',
  featuredImage: { id: '00000000-0000-4000-8000-000000000001', url: 'https://images.example.com/kayaking.jpg', altText: null },
  minimumAge: 10,
  maximumAge: 60,
  minParticipants: 1,
  maxParticipants: 10,
} as unknown as LocationOffering['activity']

/** GET /locations/kovalam/activities → data[0] */
export const KOVALAM_KAYAKING: LocationOffering = { activity: kayaking, price: '1000.00', currency: 'INR', durationMinutes: 60, minParticipants: 1, maxParticipants: 48, availabilityStatus: 'available' }

/** GET /locations/muziris-kottapuram/activities → data[0] */
export const KOTTAPURAM_KAYAKING: LocationOffering = { activity: kayaking, price: '1416.00', currency: 'INR', durationMinutes: 51, minParticipants: 2, maxParticipants: 10, availabilityStatus: 'available' }

/** GET /locations rows (the fields the booking catalogue reads). */
export const LOCATION_ROWS = [
  { slug: 'muziris-kottapuram', name: 'Muziris–Kottapuram', operatingStatus: 'operating' },
  { slug: 'kovalam', name: 'kovalam TVM', operatingStatus: 'operating' },
] as Pick<LocationSummary, 'slug' | 'name' | 'operatingStatus'>[]
