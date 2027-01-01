/**
 * Booking options: the forms one activity is sold in (Single Kayak, Double Kayak, Whole Canoe…), each with its own
 * price, size and stock in a session. Pure rules for /book and its tests. The API checks and prices every choice
 * again (POST /bookings/quote), so nothing here decides what the guest pays.
 */
import { formatMinor } from '@/lib/money'
import type { OptionItem } from '@/types/booking'
import type { ApiSession } from '@/types/session'

export type SessionOption = {
  id: string
  name: string
  description?: string
  /** People one unit takes: 1 for a single kayak, 2 for a double. */
  size: number
  minutes: number
  /** The price is for each person, not for the whole unit. */
  perPerson: boolean
  priceMinor?: string
  currency?: string
  available: boolean
  soldOut: boolean
  /** Units still free, whether or not the session has places for them. */
  unitsLeft: number
  minQuantity: number
  /** Most units one booking may take in this session now. */
  maxQuantity: number
}

/** What a choice is checked against: the session's options, the group size and the places one booking may take. */
export type OptionLimits = { options: SessionOption[]; group: number; places: number }

/** The options of a session, or undefined when it is booked per person. */
export function toSessionOptions(session: Pick<ApiSession, 'requiresOption' | 'options'>): SessionOption[] | undefined {
  if (!session.requiresOption) return undefined
  return (session.options ?? []).map((option) => ({
    id: option.id,
    name: option.name,
    description: option.description ?? undefined,
    size: option.participantsPerUnit,
    minutes: option.durationMinutes,
    perPerson: option.pricingUnit === 'per_person',
    priceMinor: option.price?.amountMinor,
    currency: option.price?.currency,
    available: option.available,
    soldOut: option.soldOut,
    unitsLeft: option.remainingUnits,
    minQuantity: option.minQuantity,
    maxQuantity: option.maxQuantity,
  }))
}

export const quantityOf = (items: OptionItem[], optionId: string) => items.find((item) => item.optionId === optionId)?.quantity ?? 0

const sizeOf = (options: SessionOption[], optionId: string) => options.find((option) => option.id === optionId)?.size ?? 1

/** Places the chosen units take: the number of people the API counts for the booking. */
export const placesOf = (items: OptionItem[], options: SessionOption[]) => items.reduce((sum, item) => sum + item.quantity * sizeOf(options, item.optionId), 0)

/**
 * Most places a group may take: one each, plus seats left empty in a unit it still needs. One person can book a double
 * kayak and three people two doubles, but not a unit that could be left out with everyone still having a place.
 */
const allowance = (group: number, items: OptionItem[], options: SessionOption[]) => group + Math.min(...items.map((item) => sizeOf(options, item.optionId))) - 1

/** Most units of `option` that fit beside the other chosen ones; 0 when not even its minimum fits. */
export function maxUnits(option: SessionOption, items: OptionItem[], { options, group, places }: OptionLimits): number {
  if (!option.available) return 0
  const others = items.filter((item) => item.optionId !== option.id)
  const allowed = Math.min(places, allowance(group, [...others, { optionId: option.id, quantity: 1 }], options))
  const fits = Math.min(option.maxQuantity, Math.floor((allowed - placesOf(others, options)) / option.size))
  return fits < option.minQuantity ? 0 : fits
}

/** `items` with `quantity` units of one option; 0 removes it. */
export function setQuantity(items: OptionItem[], optionId: string, quantity: number): OptionItem[] {
  if (quantity <= 0) return items.filter((item) => item.optionId !== optionId)
  return items.some((item) => item.optionId === optionId) ? items.map((item) => (item.optionId === optionId ? { optionId, quantity } : item)) : [...items, { optionId, quantity }]
}

/**
 * The choice to show when a time is chosen: what was chosen before, as far as this session has it. With nothing left
 * and only one option on sale there is nothing to decide, so it is filled in for the whole group.
 */
export function itemsForSession(items: OptionItem[], limits: OptionLimits): OptionItem[] {
  let kept: OptionItem[] = []
  for (const item of items) {
    const option = limits.options.find((candidate) => candidate.id === item.optionId)
    if (option) kept = setQuantity(kept, option.id, Math.min(item.quantity, maxUnits(option, kept, limits)))
  }
  const onSale = limits.options.filter((option) => option.available)
  if (!kept.length && onSale.length === 1) return setQuantity([], onSale[0].id, maxUnits(onSale[0], [], limits))
  return kept
}

/** Why the chosen options can't be booked in this session, or undefined when they can. */
export function optionsError(items: OptionItem[], limits: OptionLimits & { minPlaces?: number }): string | undefined {
  const { options, group, places, minPlaces } = limits
  const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`
  if (!items.length) return 'Choose what you’d like to book.'
  for (const { optionId, quantity } of items) {
    const option = options.find((candidate) => candidate.id === optionId)
    if (!option || !option.available) return `${option?.name ?? 'One of your choices'} isn’t available at this time. Choose another option or time.`
    if (!Number.isInteger(quantity) || quantity < option.minQuantity) return `${option.name} needs at least ${option.minQuantity} per booking.`
    if (quantity > option.maxQuantity) return `Only ${option.maxQuantity} × ${option.name} can be booked at this time.`
  }
  const taken = placesOf(items, options)
  if (taken > places) return `Only ${places} ${places === 1 ? 'place' : 'places'} can be booked at this time. Choose fewer, or another time.`
  if (taken > allowance(group, items, options)) return `You’ve chosen places for ${people(taken)}, but your group is ${people(group)}. Choose fewer, or go back and add people.`
  if (minPlaces !== undefined && taken < minPlaces) return `This activity needs at least ${people(minPlaces)} per booking.`
}

/** Why this group can't take an option at all in this session, or undefined when it can. */
export function unavailableNote(option: SessionOption, limits: OptionLimits): string | undefined {
  const needed = option.minQuantity * option.size
  // The API calls both "sold out": no units free, or units free but too few places in the session.
  if (option.soldOut && option.unitsLeft < option.minQuantity) return 'Sold out at this time'
  if (needed > limits.places) return `Needs ${needed} places; only ${limits.places} left at this time`
  if (!option.available) return option.soldOut ? 'Not enough places left at this time' : 'Not available at this time'
  return maxUnits(option, [], limits) > 0 ? undefined : `Needs a group of at least ${needed - option.size + 1}`
}

/** "₹800", "₹1,400 for 2 people" or "₹700 / person · 2 people each". */
export function optionPriceLabel(option: SessionOption): string {
  if (!option.priceMinor) return 'Price on request'
  const price = formatMinor(option.priceMinor, option.currency)
  if (option.perPerson) return `${price} / person${option.size > 1 ? ` · ${option.size} people each` : ''}`
  return option.size > 1 ? `${price} for ${option.size} people` : `${price} each`
}
