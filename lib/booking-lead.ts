import { toE164 } from '@/lib/phone'
import type { BookingDraft } from '@/lib/group-booking'
import { enquiryService } from '@/services/enquiry.service'
import type { BookingLeadBody } from '@/types/academy'

const SENT_KEY = 'bond-booking-lead-sent'

/** The guest's details and wanted trip, or null while there is no name and valid number to follow up on. */
export function toBookingLead(draft: BookingDraft, locationName: string, activities: string[]): BookingLeadBody | null {
  const name = draft.lead.name.trim()
  const phone = toE164(draft.lead.phone)
  if (!name || !phone) return null
  return {
    name,
    phone,
    email: draft.lead.email.trim() || undefined,
    locationSlug: draft.locationSlug,
    locationName,
    date: draft.date || undefined,
    people: draft.people,
    activities: activities.length ? activities : undefined,
    consent: true,
  }
}

/**
 * Saves the lead with Bond (Admin → Enquiries → Booking lead) so the sales team can help a guest who doesn't finish.
 * Never blocks or fails the booking. Going back and continuing with the same details sends nothing new.
 */
export async function saveBookingLead(body: BookingLeadBody) {
  const signature = JSON.stringify(body)
  try {
    if (sessionStorage.getItem(SENT_KEY) === signature) return
    sessionStorage.setItem(SENT_KEY, signature)
  } catch {}
  const result = await enquiryService.bookingLead(body)
  // Not saved: let the next Continue try again.
  if (!result.ok) try { sessionStorage.removeItem(SENT_KEY) } catch {}
}
