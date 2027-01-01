import { API_TIMEOUT_MS, ApiError, WRITE_TIMEOUT_MS, api } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import type { ServiceResult } from '@/lib/academy-service'
import type { AcademyCareersBody, AcademyEnquiryBody, AcademySchoolsBody, ApiEnquiryReceipt, BookingLeadBody, FeedbackBody, GeneralEnquiryBody, GroupEnquiryBody, NotifyMeBody } from '@/types/academy'
import type { ApiSuccess } from '@/types/api'
import type { ReviewBody } from '@/types/review'

/**
 * Anonymous enquiry submissions (POST /enquiries/*), called from the browser.
 *
 * Duplicate protection: forms block a second click while a request is in flight, and every request carries an
 * `Idempotency-Key` derived from its content. Sending the same details again from the same page (a double submit,
 * or a retry after a dropped connection) returns the first reference instead of storing the enquiry twice; changed
 * details get a new key.
 */

/** Random per page load, so identical enquiries from different visits aren't merged. */
const PAGE_SALT = Math.random().toString(36).slice(2, 10)

/** cyrb53: a small, fast 53-bit string hash. Not for security, only to derive a stable key from the content. */
function hash(input: string) {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

/** What the visitor should read for each failure. The API's own codes are logged, never shown. */
function failureMessage(error: unknown) {
  if (!(error instanceof ApiError) || error.status === undefined) return 'We couldn’t reach Bond Safari just now. Check your connection and try again.'
  if (error.status === 429) return 'Too many messages have been sent from this connection. Please wait a minute and try again.'
  if (error.status === 400 || error.status === 422) return 'Some details weren’t accepted. Please check the form and try again.'
  if (error.status === 503) return 'The service is busy right now. Please try again in a moment.'
  return 'Something went wrong on our side. Please try again later.'
}

/** `viaSite`: `path` is a route of this website (app/api), which passes the enquiry on to the API. */
async function postEnquiry(path: string, body: object, { viaSite = false } = {}): Promise<ServiceResult<{ reference: string }>> {
  try {
    const { data } = await api.post<ApiSuccess<ApiEnquiryReceipt>>(path, body, {
      ...(viaSite ? { baseURL: '' } : {}),
      timeout: viaSite ? WRITE_TIMEOUT_MS : API_TIMEOUT_MS,
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': `web-${PAGE_SALT}-${hash(path + JSON.stringify(body))}` },
    })
    return { ok: true, data: { reference: data.data.reference } }
  } catch (error) {
    console.error(`[enquiries] POST ${path} failed:`, error instanceof ApiError ? `${error.status ?? ''} ${error.code ?? ''} ${error.message} ${error.requestId ?? ''}` : error)
    return { ok: false, reason: 'error', message: failureMessage(error) }
  }
}

/** Removes undefined keys: the API's strict bodies reject empty optional strings, so blanks are left out entirely. */
function compact<T extends object>(body: T): T {
  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined)) as T
}

export const enquiryService = {
  general: (body: GeneralEnquiryBody) => postEnquiry(endpoints.enquiries.general(), compact(body)),
  group: (body: GroupEnquiryBody) => postEnquiry('/api/enquiries/group', compact(body), { viaSite: true }),
  academy: (body: AcademyEnquiryBody) => postEnquiry(endpoints.enquiries.academy(), compact(body)),
  academyCareers: (body: AcademyCareersBody) => postEnquiry(endpoints.enquiries.academyCareers(), compact(body)),
  academySchools: (body: AcademySchoolsBody) => postEnquiry(endpoints.enquiries.academySchools(), compact(body)),
  notifyMe: (body: NotifyMeBody) => postEnquiry(endpoints.enquiries.notifyMe(), compact(body)),
  bookingLead: (body: BookingLeadBody) => postEnquiry(endpoints.enquiries.bookingLead(), compact(body)),
  feedback: (body: FeedbackBody) => postEnquiry(endpoints.enquiries.feedback(), compact(body)),
  /** A guest review for approval (POST /reviews), when the guest agrees to have it published. */
  review: (body: ReviewBody) => postEnquiry(endpoints.reviews.submit(), compact(body)),
}
