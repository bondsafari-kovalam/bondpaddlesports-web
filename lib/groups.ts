/**
 * Groups & Corporate: enquiry options and group-specific copy. Locations and activities come from
 * the admin panel (services/group.service.ts); lib/locations.ts and lib/activities.ts are the fallback.
 *
 * Group sizes, lead times, group pricing, age limits, swimming requirements and weather rules have
 * not been supplied; the page says the team confirms them during the enquiry.
 */

import type { ServiceResult } from '@/lib/academy-service'
import { activities as builtInActivities, type Activity } from '@/lib/activities'
import { locations as builtInLocations, type Location, type LocationStatus } from '@/lib/locations'
import { isE164Phone, toE164 } from '@/lib/phone'
import { SPAM_TRAP_FIELD, trapValue } from '@/lib/spam-trap'
import { enquiryService } from '@/services/enquiry.service'
import type { BudgetBand, GroupEnquiryBody, GroupType, PreferredTime } from '@/types/academy'

export const ENQUIRY_TYPES = [
  'Corporate Team',
  'School or College',
  'Friends or Family',
  'Club or Community',
  'Private Group',
  'Travel or Tourism Partner',
  'Other',
] as const
export type EnquiryType = (typeof ENQUIRY_TYPES)[number]

export const OPEN_TO_RECOMMENDATIONS = 'Open to recommendations'

/** A location on the page, with the names of the activities it offers (empty: confirmed by the team). */
export type GroupLocation = Location & { activityNames: string[] }
export type GroupCatalogue = { activities: Activity[]; locations: GroupLocation[] }

/** The slim lists the enquiry form needs in the browser. */
export type GroupFormOptions = {
  activities: string[]
  locations: { slug: string; name: string; status: LocationStatus; plannedOpening?: string; activityNames: string[] }[]
}

/** Activity types (admin panel) made for groups; they are listed before individual paddling. */
export const GROUP_PROGRAMMES = new Set(['Corporate regatta', 'School group', 'Group paddling', 'CSR community programmes'])

/** Group programmes first, otherwise the order given; locations that have a page of their own. */
export function toGroupCatalogue(activities: Activity[], locations: Location[]): GroupCatalogue {
  const isProgramme = (activity: Activity) => Number(GROUP_PROGRAMMES.has(activity.type ?? ''))
  const sorted = [...activities].sort((a, b) => isProgramme(b) - isProgramme(a))
  return {
    activities: sorted,
    locations: locations
      .filter((location) => location.hasDetailPage)
      .map((location) => ({
        ...location,
        activityNames: sorted.filter((activity) => activity.offerings.some((offering) => offering.locationSlug === location.slug && offering.source !== 'planned')).map((activity) => activity.name),
      })),
  }
}

/** The built-in lists, used only when the API can't be reached: the three core activities, no line-ups claimed. */
export function fallbackGroupCatalogue(): GroupCatalogue {
  const core = builtInActivities.filter((activity) => ['kayaking', 'canoeing', 'stand-up-paddleboarding'].includes(activity.slug))
  return { activities: core, locations: builtInLocations.filter((location) => location.hasDetailPage).map((location) => ({ ...location, activityNames: [] })) }
}

export const toGroupFormOptions = ({ activities, locations }: GroupCatalogue): GroupFormOptions => ({
  activities: activities.map((activity) => activity.name),
  locations: locations.map(({ slug, name, status, plannedOpening, activityNames }) => ({ slug, name, status, plannedOpening, activityNames })),
})

/** Activity choices for a location: what it offers when known, otherwise every activity (the team confirms). */
export function activityOptionsFor(options: GroupFormOptions, locationSlug?: string) {
  const known = options.locations.find((location) => location.slug === locationSlug)?.activityNames
  return known?.length ? known : options.activities
}

/** The form's choices as the API names them. */
const API_TYPES: Record<EnquiryType, GroupType> = {
  'Corporate Team': 'corporate_team',
  'School or College': 'school_or_college',
  'Friends or Family': 'friends_or_family',
  'Club or Community': 'club_or_community',
  'Private Group': 'private_group',
  'Travel or Tourism Partner': 'travel_or_tourism_partner',
  Other: 'other',
}
const API_TIMES: Record<string, PreferredTime> = { Morning: 'morning', Afternoon: 'afternoon', Evening: 'evening', Flexible: 'flexible' }
const API_BUDGETS: Record<string, BudgetBand> = {
  'Prefer to discuss': 'prefer_to_discuss',
  'Under ₹1,000 per person': 'under_1000',
  '₹1,000–₹2,500 per person': '1000_to_2500',
  'Above ₹2,500 per person': 'above_2500',
}
export const TIME_OPTIONS = Object.keys(API_TIMES)
export const BUDGET_OPTIONS = Object.keys(API_BUDGETS)

/** The API's limits for POST /enquiries/group (it validates again; these only give earlier, clearer messages). */
export const GROUP_LIMITS = { name: 120, organisation: 150, email: 254, participants: 10_000, requirements: 5_000 } as const

const field = (form: Record<string, unknown>, key: string) => String(form[key] ?? '').trim() || undefined

/** Error per input name; empty when the form can be sent. `today` is YYYY-MM-DD ('' skips the date checks). */
export function validateGroupEnquiry(form: Record<string, unknown>, today: string): Record<string, string> {
  const errors: Record<string, string> = {}
  if (!field(form, 'name')) errors.name = 'Enter your full name.'
  if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(field(form, 'email') ?? '')) errors.email = 'Enter a valid email address.'
  if (!isE164Phone(field(form, 'phone') ?? '')) errors.phone = 'Enter a valid mobile number, e.g. +91 98765 43210.'
  if (!field(form, 'type')) errors.type = 'Choose the type of group.'
  const participants = field(form, 'participants') ?? ''
  if (!/^\d+$/.test(participants) || Number(participants) < 1) errors.participants = 'Enter an estimated number of participants.'
  else if (Number(participants) > GROUP_LIMITS.participants) errors.participants = 'Enter a number up to 10,000.'
  for (const key of ['date', 'altDate']) {
    const date = field(form, key)
    if (date && today && date < today) errors[key] = 'Choose a date from today onwards.'
  }
  if (!form.consent) errors.consent = 'Please agree so we can use your details to respond to this enquiry.'
  return errors
}

/** The Groups & Corporate form (by input name) as the API's body. */
export function toGroupBody(form: Record<string, unknown>): GroupEnquiryBody {
  const text = (key: string) => field(form, key)
  return {
    name: text('name') ?? '',
    organisation: text('organisation'),
    email: text('email') ?? '',
    phone: toE164(text('phone') ?? ''),
    groupType: API_TYPES[text('type') as EnquiryType] ?? 'other',
    participants: Number(text('participants')),
    preferredLocation: text('location'),
    preferredActivity: text('activity'),
    preferredDate: text('date'),
    alternativeDate: text('altDate'),
    preferredTime: API_TIMES[text('time') ?? ''],
    budgetBand: API_BUDGETS[text('budget') ?? ''],
    message: text('requirements'),
    consent: true,
    newsletterOptIn: !!form.marketing,
    website: trapValue(form[SPAM_TRAP_FIELD]),
  }
}

/**
 * POST /enquiries/group (through app/api/enquiries/group) → Admin → Enquiries ("Corporate" for corporate teams, otherwise "Group"). An enquiry is never
 * a booking: the team confirms pricing, availability and safety requirements before any booking or payment.
 */
export const submitGroupEnquiry = (form: Record<string, unknown>): Promise<ServiceResult<{ reference: string }>> => enquiryService.group(toGroupBody(form))
