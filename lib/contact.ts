/**
 * Contact page data and the contact form's request (POST /enquiries → Admin → Enquiries, form "Contact").
 * Verified phone, email and WhatsApp details live in `CONTACT` (lib/site.ts).
 */

import type { ServiceResult } from '@/lib/academy-service'
import { toE164 } from '@/lib/phone'
import { CONTACT } from '@/lib/site'
import { enquiryService } from '@/services/enquiry.service'
import type { GeneralEnquiryBody } from '@/types/academy'
import { SPAM_TRAP_FIELD, trapValue } from '@/lib/spam-trap'

export const CONTACT_ENQUIRY_TYPES = [
  'General Enquiry',
  'Existing Booking',
  'New Booking',
  'Location Information',
  'Activities',
  'Academy / Courses',
  'Groups & Corporate',
  'Shop / Orders',
  'Membership',
  'Partnership',
  'Other',
] as const
export type ContactEnquiryType = (typeof CONTACT_ENQUIRY_TYPES)[number]

/** Types that ask for a booking reference. */
export const NEEDS_BOOKING_REFERENCE: ContactEnquiryType[] = ['Existing Booking']

export const WHATSAPP_MESSAGE = 'Hello Bond Safari, I have a question about your paddling experiences.'

/** `note` is appended to the prefilled message, e.g. the partner code on a booking enquiry. */
export function whatsappHref(note?: string) {
  if (!CONTACT.whatsapp) return undefined
  const message = note ? `${WHATSAPP_MESSAGE}\n\n${note}` : WHATSAPP_MESSAGE
  return `https://wa.me/${CONTACT.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`
}

export function contactChannels() {
  return [
    CONTACT.email && { kind: 'email' as const, label: 'Email', value: CONTACT.email, href: `mailto:${CONTACT.email}` },
    CONTACT.phone && { kind: 'phone' as const, label: 'Phone', value: CONTACT.phone, href: `tel:${CONTACT.phone.replace(/\s/g, '')}` },
    CONTACT.whatsapp && { kind: 'whatsapp' as const, label: 'WhatsApp', value: CONTACT.whatsapp, href: whatsappHref()! },
  ].filter(Boolean) as { kind: 'email' | 'phone' | 'whatsapp'; label: string; value: string; href: string }[]
}

/** The form's enquiry types as the API names them. */
const API_TYPES: Record<ContactEnquiryType, string> = {
  'General Enquiry': 'general_enquiry',
  'Existing Booking': 'existing_booking',
  'New Booking': 'new_booking',
  'Location Information': 'location_information',
  Activities: 'activities',
  'Academy / Courses': 'academy_courses',
  'Groups & Corporate': 'groups_corporate',
  'Shop / Orders': 'shop_orders',
  Membership: 'membership',
  Partnership: 'partnership',
  Other: 'other',
}

/** The contact form as the API's body. The subject is the enquiry type, plus the booking reference when given. */
export function toContactBody(form: Record<string, unknown>): GeneralEnquiryBody {
  const text = (key: string) => String(form[key] ?? '').trim() || undefined
  const type = (text('type') ?? 'General Enquiry') as ContactEnquiryType
  const bookingReference = text('bookingReference')
  return {
    name: text('name') ?? '',
    email: text('email') ?? '',
    phone: toE164(text('phone') ?? ''),
    enquiryType: API_TYPES[type] ?? 'other',
    preferredLocation: text('location'),
    subject: bookingReference ? `${type}: ${bookingReference}` : type,
    message: text('message') ?? '',
    consent: true,
    newsletterOptIn: !!form.marketing,
    bookingReference,
    website: trapValue(form[SPAM_TRAP_FIELD]),
  }
}

export const submitContactEnquiry = (form: Record<string, unknown>): Promise<ServiceResult<{ reference: string }>> => enquiryService.general(toContactBody(form))
