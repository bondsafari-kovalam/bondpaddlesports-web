import type { ApiMembershipCatalogue, ApiMembershipPlan } from '@/types/membership'

/**
 * Membership plans, comparison, Pearls rules and tiers for the Home, About and Membership pages. They come from
 * Admin → Membership (services/membership.service.ts); the built-in copy here, from the client brief, is the fallback.
 *
 * Joining online opens plan by plan, when the API says so (`signupOpen`). Until then "Join" registers interest.
 */

/**
 * Pearls and tiers are not part of the first version (owner decision, January 2027). While this is off, no page
 * promises them: their sections are left out and any plan benefit or comparison row that mentions them is not shown.
 */
export const PEARLS_LIVE = false
const allowed = (wording: string) => PEARLS_LIVE || !/\bpearls?\b/i.test(wording)

/** `joinable`: this option can be bought online now. `people`: how many it covers, including the member. */
export type MembershipOption = { id: string; name: string; price: number; highlight?: boolean; coverage?: string; joinable?: boolean; people?: number }

export type MembershipPlan = {
  /** The plan's code in Admin → Membership; also its anchor on /membership (e.g. #season-pass). */
  code: string
  name: string
  tagline: string
  description: string
  type: 'free' | 'annual' | 'season'
  comingSoon: boolean
  benefits: string[]
  cta: string
  options: MembershipOption[]
  season?: string
  /** Set only while the business has the offer switched on. */
  earlyBird?: { price: number; window?: string }
  /** Customers can join online now. */
  signupOpen: boolean
  details?: string
  features: string[]
  terms?: { text: string; version: number }
  seasonDates?: { start: string; end: string }
}

export type ComparisonTable = { benefit: string; values: Record<string, string> }[]
export type Tier = { name: string; description: string; threshold?: string }

export type MembershipPart = 'plans' | 'comparison' | 'pearlRules' | 'tiers'
export type MembershipCatalogue = {
  plans: MembershipPlan[]
  /** Empty when there is no table that fits the plans; the section is then left out. */
  comparison: ComparisonTable
  pearlRules: string[]
  tiers: Tier[]
  /** Who can be added to a plan for several people; empty when that isn’t offered online. */
  familyRelationships: string[]
  /** `api`: the admin's plans. `not-set-up`: built-in plans, none added in the admin yet. `unavailable`: built-in plans, the API can't be reached. */
  source: 'api' | 'not-set-up' | 'unavailable'
  /** The parts shown from the built-in copy below. */
  builtIn: MembershipPart[]
}

const SEASON = 'October–May'

/** The built-in plans, from the client brief: shown only until plans are added in Admin → Membership, or if the API can't be reached. */
const BUILT_IN_PLANS: MembershipPlan[] = [
  {
    code: 'club',
    name: 'Bond Safari Club',
    tagline: 'Your adventure starts here.',
    description: 'Join the Bond Safari community and stay close to the water.',
    type: 'free',
    comingSoon: false,
    signupOpen: false,
    features: [],
    benefits: [
      'Free membership',
      'Shared member ID across participating Bond businesses',
      'Digital membership card',
      'Relevant member updates, if you choose to opt in',
    ],
    cta: 'Join free',
    options: [],
  },
  {
    code: 'bond-blue',
    name: 'Bond Blue',
    tagline: 'More adventures. More member benefits.',
    description: 'An annual membership for people who paddle often.',
    type: 'annual',
    comingSoon: false,
    signupOpen: false,
    features: [],
    benefits: [
      '15% off eligible activities and purchases, subject to applicable terms',
      'One free paddle hour per month, subject to availability and booking rules',
      'Digital membership pass',
      'Member benefits at participating Bond Safari locations',
    ],
    cta: 'Join Bond Blue',
    options: [
      { id: 'individual', name: 'Individual', price: 2499, highlight: true },
      { id: 'family', name: 'Family', price: 5999 },
      { id: 'digital', name: 'Digital', price: 999 },
    ],
  },
  {
    code: 'season-pass',
    name: 'Paddle Season Pass',
    tagline: 'Make the most of paddle season.',
    description: `Unlimited paddling through the ${SEASON} season.`,
    type: 'season',
    comingSoon: false,
    signupOpen: false,
    features: [],
    benefits: [
      'Unlimited paddling at participating operating sites during the season',
      'Reservations subject to capacity and fair-use rules',
      'Digital pass for convenient member identification',
      'Access to eligible activities under the pass conditions',
      'Book your seat even when the session price is ₹0',
    ],
    cta: 'Get the Season Pass',
    options: [{ id: 'standard', name: 'Season', price: 7999, highlight: true }],
    season: SEASON,
  },
]

const BUILT_IN_COMPARISON: ComparisonTable = [
  { benefit: 'Free to join', values: { club: 'Yes', 'bond-blue': 'No', 'season-pass': 'No' } },
  { benefit: 'Activity discount', values: { 'bond-blue': '15% on eligible purchases', 'season-pass': 'Covered paddling, subject to pass terms' } },
  { benefit: 'Monthly free paddle hour', values: { club: 'No', 'bond-blue': 'One, subject to availability', 'season-pass': 'Not applicable' } },
  { benefit: 'Unlimited seasonal paddling', values: { club: 'No', 'bond-blue': 'No', 'season-pass': 'Yes, subject to capacity and fair use' } },
  { benefit: 'Digital member identification', values: { club: 'Digital card', 'bond-blue': 'Digital card', 'season-pass': 'Digital card' } },
]

const BUILT_IN_PEARL_RULES = [
  '1 Pearl = ₹1 discount when redeemed under the programme rules.',
  'Pearls can be redeemed for eligible discounts.',
  'Pearls are not cash and cannot be exchanged or transferred for cash.',
  'Expiry and redemption are subject to the approved loyalty programme rules.',
  'Eligible purchases and redemption limits may vary by business.',
]

/** Thresholds and earning rates stay undefined until the approved programme rules are supplied. */
const BUILT_IN_TIERS: Tier[] = [
  { name: 'Shore', description: 'Your starting tier.' },
  { name: 'Reef', description: 'Progress through eligible activity.' },
  { name: 'Ocean', description: 'Progress through eligible activity.' },
  { name: 'Abyss', description: 'Our highest tier.' },
]

export function formatRupee(amount: number) {
  return `₹${amount.toLocaleString('en-IN')}`
}

export const builtInMembership = (source: 'not-set-up' | 'unavailable'): MembershipCatalogue => ({
  plans: BUILT_IN_PLANS,
  comparison: BUILT_IN_COMPARISON,
  pearlRules: BUILT_IN_PEARL_RULES,
  tiers: BUILT_IN_TIERS,
  familyRelationships: [],
  source,
  builtIn: ['plans', 'comparison', 'pearlRules', 'tiers'],
})

const text = (value: string | null | undefined) => value?.trim() || undefined
/** A decimal string as an amount; undefined when it isn't a price. */
const amount = (value: string | number | null | undefined) => (Number(value) > 0 && Number.isFinite(Number(value)) ? Number(value) : undefined)

const DEFAULT_CTA = { free: 'Join free', annual: 'Join', season: 'Get the pass' }

/** Admin text without the sentences that promise Pearls or rewards, while those aren’t live. */
function sentences(value: string | null | undefined) {
  const all = text(value) ?? ''
  return PEARLS_LIVE ? all : all.split(/(?<=[.!?])\s+/).filter((sentence) => !/\b(pearls?|earning rewards|earn rewards)\b/i.test(sentence)).join(' ')
}

function toPlan(api: ApiMembershipPlan): MembershipPlan {
  const earlyBird = amount(api.earlyBird?.price)
  return {
    code: api.code,
    name: api.name,
    tagline: text(api.tagline) ?? '',
    description: sentences(api.description),
    type: api.planType,
    comingSoon: api.status === 'coming_soon',
    benefits: (api.benefits ?? []).filter(allowed),
    cta: text(api.ctaLabel) ?? DEFAULT_CTA[api.planType],
    options: (api.options ?? []).flatMap((option) => {
      const price = amount(option.price)
      return price ? [{ id: option.code, name: option.name, price, highlight: option.isHighlighted, coverage: text(option.coverage), joinable: !!option.signupOpen, people: option.maxMembers ?? 1 }] : []
    }),
    season: text(api.seasonLabel),
    earlyBird: earlyBird ? { price: earlyBird, window: text(api.earlyBird?.window) } : undefined,
    // Without terms to accept there is nothing to join.
    signupOpen: !!api.signupOpen && !!text(api.terms) && !!api.termsVersion,
    details: text(sentences(api.fullDescription)),
    features: (api.features ?? []).filter(allowed),
    terms: text(api.terms) && api.termsVersion ? { text: text(api.terms)!, version: api.termsVersion } : undefined,
    seasonDates: api.seasonStartDate && api.seasonEndDate ? { start: api.seasonStartDate, end: api.seasonEndDate } : undefined,
  }
}

/** GET /membership as the pages show it. Parts the admin hasn't filled in yet use the built-in copy, listed in `builtIn`. */
export function toMembershipCatalogue(api: ApiMembershipCatalogue): MembershipCatalogue {
  const usePlans = api.plans.length > 0
  const plans = usePlans ? api.plans.map(toPlan) : BUILT_IN_PLANS
  const builtIn: MembershipPart[] = usePlans ? [] : ['plans']

  // The built-in table describes the built-in plans only, so it never stands in for different ones.
  let comparison: ComparisonTable = usePlans ? (api.comparison ?? []).filter((row) => allowed(`${row.benefit} ${Object.values(row.values).join(' ')}`)) : []
  if (!comparison.length && plans.every((plan) => BUILT_IN_PLANS.some((known) => known.code === plan.code))) {
    comparison = BUILT_IN_COMPARISON
    builtIn.push('comparison')
  }
  const pearlRules = api.pearlRules?.length ? api.pearlRules : BUILT_IN_PEARL_RULES
  if (pearlRules === BUILT_IN_PEARL_RULES) builtIn.push('pearlRules')
  const tiers = api.tiers?.length ? api.tiers.map((tier) => ({ name: tier.name, description: text(tier.description) ?? '', threshold: text(tier.threshold) })) : BUILT_IN_TIERS
  if (tiers === BUILT_IN_TIERS) builtIn.push('tiers')
  return { plans, comparison, pearlRules, tiers, familyRelationships: api.familyRelationships ?? [], source: usePlans ? 'api' : 'not-set-up', builtIn }
}

/** The one price shown for a plan on every page, e.g. { text: 'From ₹999', unit: 'year' }. Never invents a price. */
export function planPrice(plan: MembershipPlan): { text: string; unit?: 'year' | 'season' } {
  if (plan.comingSoon) return { text: 'Launching soon' }
  if (plan.type === 'free') return { text: 'Free' }
  const prices = plan.options.map((option) => option.price)
  if (!prices.length) return { text: 'Price to be confirmed' }
  return { text: `${new Set(prices).size > 1 ? 'From ' : ''}${formatRupee(Math.min(...prices))}`, unit: plan.type === 'season' ? 'season' : 'year' }
}

/** e.g. "From ₹999/year", "Free". */
export function planPriceLabel(plan: MembershipPlan) {
  const { text: price, unit } = planPrice(plan)
  return unit ? `${price}/${unit}` : price
}

/** e.g. "Individual ₹2,499/year, Family ₹5,999/year". */
export const optionPrices = (plan: MembershipPlan) =>
  plan.options.map((option) => `${option.name} ${formatRupee(option.price)}/${plan.type === 'season' ? 'season' : 'year'}`).join(', ')

export const planHref = (plan: MembershipPlan) => `/membership#${plan.code}`

export const joinHref = (plan: Pick<MembershipPlan, 'code'>, option?: string) => `/membership/join/${plan.code}${option ? `?option=${encodeURIComponent(option)}` : ''}`

/** What joining costs, in rupees, as the API charges it: the early-bird price applies only to a plan with one option. */
export function joinPrice(plan: MembershipPlan, option?: MembershipOption) {
  if (plan.type === 'free' || !option) return 0
  return plan.earlyBird && plan.options.length === 1 ? plan.earlyBird.price : option.price
}

/** A calendar date ("2027-10-01") in words, the same on the server and in any browser. */
export const memberDate = (value: string) => new Date(`${value.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** How long a new membership lasts. */
export function planValidity(plan: MembershipPlan) {
  if (plan.type === 'free') return 'No end date'
  if (plan.type === 'annual') return 'One year from the day you pay'
  return plan.seasonDates ? `${memberDate(plan.seasonDates.start)} to ${memberDate(plan.seasonDates.end)}` : plan.season ?? 'The season'
}

/** The validity line on a card. */
export function cardValidity({ status, validFrom, validUntil }: { status: string; validFrom: string | null; validUntil: string | null }) {
  if (status === 'upcoming' && validFrom) return `From ${memberDate(validFrom)}${validUntil ? ` to ${memberDate(validUntil)}` : ''}`
  return validUntil ? `Valid until ${memberDate(validUntil)}` : 'No end date'
}
