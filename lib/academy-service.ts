/**
 * Academy service boundary: what the Academy forms and flows call.
 *
 * Connected (shared Bond backend):
 *   POST /enquiries/academy            → "Contact the Academy"           (submitEnquiry('contact'))
 *   POST /enquiries/academy-careers    → Guide Programme interest        (submitEnquiry('careers'))
 *   POST /enquiries/academy-schools    → school enquiry                  (submitEnquiry('schools'))
 *   POST /academy/certificates/verify  → certificate check               (verifyCertificate)
 *   "Register interest" on courses posts to POST /enquiries/notify-me from components/locations/notify-me.tsx.
 *   Catalogue reads (categories, courses, dates) live in services/academy.service.ts and run on the server.
 *
 * Not connected (no backend endpoint yet), so these return an honest "not connected" result: course enrolment with
 * payment, learner accounts, private document storage, Academy review/approval, notifications, member discounts and
 * Shop starter kits.
 */

import { ApiError, api } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import { BALANCE_DUE_DAYS_BEFORE, depositEligible, type Course, type CourseSession } from '@/lib/academy'
import { toE164 } from '@/lib/phone'
import { enquiryService } from '@/services/enquiry.service'
import type { ApiCertificateCheck, CareerExperience, SchoolProgrammeInterest } from '@/types/academy'
import type { ApiSuccess } from '@/types/api'

/** Enrolment and payment are not connected yet; enquiries and catalogue reads are. */
export const ACADEMY_BACKEND_CONNECTED = false

export type EnrolmentStatus =
  | 'draft'
  | 'awaiting-payment'
  | 'awaiting-document-review'
  | 'approved'
  | 'additional-information-required'
  | 'rejected'
  | 'cancelled'
  | 'refunded'

export const ENROLMENT_STATUS: Record<EnrolmentStatus, { label: string; guidance: string; tone: 'neutral' | 'pending' | 'good' | 'bad' }> = {
  draft: { label: 'Draft', guidance: 'Your enrolment has not been submitted yet.', tone: 'neutral' },
  'awaiting-payment': { label: 'Awaiting payment', guidance: 'Complete payment to hold your place.', tone: 'pending' },
  'awaiting-document-review': { label: 'Awaiting document review', guidance: 'The Academy team is checking your documents against the entry requirements.', tone: 'pending' },
  approved: { label: 'Approved', guidance: 'You’re confirmed. Joining instructions will follow.', tone: 'good' },
  'additional-information-required': { label: 'Additional information required', guidance: 'Please upload the documents the Academy has asked for.', tone: 'pending' },
  rejected: { label: 'Rejected', guidance: 'You don’t yet meet the entry requirements. We’ll explain your options, including a preparation course or refund.', tone: 'bad' },
  cancelled: { label: 'Cancelled', guidance: 'This enrolment was cancelled.', tone: 'neutral' },
  refunded: { label: 'Refunded', guidance: 'Your payment has been refunded.', tone: 'neutral' },
}

export type DocumentKind = 'certificate' | 'logbook' | 'photo-id'
export type EnrolmentDocument = { kind: DocumentKind; fileName: string; status: 'uploaded' | 'accepted' | 'needs-replacement' }

export type Enrolment = {
  reference: string
  courseSlug: string
  session?: CourseSession
  status: EnrolmentStatus
  amountPaid: number
  balanceDue: number
  balanceDueDate?: string
  documents: EnrolmentDocument[]
  requiredDocuments: DocumentKind[]
  joiningInstructions?: string
  eLearningUrl?: string
  certificateNumber?: string
}

export type PaymentOption = { id: 'full' | 'deposit'; label: string; payNow: number; balance: number; available: boolean; note?: string }

export function paymentOptions(course: Course, participants = 1): PaymentOption[] {
  const total = (course.price ?? 0) * participants
  const options: PaymentOption[] = [{ id: 'full', label: 'Pay in full', payNow: total, balance: 0, available: !!course.price }]
  if (depositEligible(course)) {
    const deposit = (course.depositAmount ?? 0) * participants
    options.push({
      id: 'deposit',
      label: 'Pay a deposit',
      payNow: deposit,
      balance: total - deposit,
      available: !!course.depositAmount,
      note: course.depositAmount ? `Balance due ${BALANCE_DUE_DAYS_BEFORE} days before the course.` : 'Deposit amount awaiting confirmation.',
    })
  }
  return options
}

export type ServiceResult<T> = { ok: true; data: T } | { ok: false; reason: 'not-connected' | 'error'; message: string }

const notConnected = (what: string): ServiceResult<never> => ({ ok: false, reason: 'not-connected', message: `${what} is not connected yet.` })

/** Trimmed text, or undefined for blank/missing values (the API rejects empty optional strings). */
function str(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

/** The forms' visible choices → the API's values. */
const EXPERIENCE: Record<string, CareerExperience> = {
  'New to paddling': 'new_to_paddling',
  'Some recreational paddling': 'some_recreational',
  'Regular paddler': 'regular_paddler',
  'Already working on the water': 'working_on_the_water',
}

const PROGRAMME_INTEREST: Record<string, SchoolProgrammeInterest> = {
  'Schools Paddle Year': 'schools_paddle_year',
  'Single visit': 'single_visit',
  'Not sure yet': 'not_sure',
}

const phone = (value: unknown) => {
  const text = str(value)
  return text ? toE164(text) : undefined
}

/**
 * Sends an Academy form to its endpoint. `payload` is the form's fields by input name; the forms validate first, and
 * the required consent checkbox is already ticked when this runs. `website` is the hidden spam-trap field.
 */
export async function submitEnquiry(kind: 'careers' | 'schools' | 'contact', payload: Record<string, unknown>): Promise<ServiceResult<{ reference: string }>> {
  const website = str(payload.website)
  const contact = { email: str(payload.email) ?? '', phone: phone(payload.phone), website }
  switch (kind) {
    case 'contact':
      return enquiryService.academy({
        ...contact,
        name: str(payload.name) ?? '',
        courseOfInterest: str(payload.course),
        message: str(payload.message) ?? '',
        consent: payload.consent ? true : undefined,
      })
    case 'careers': {
      const experience = EXPERIENCE[str(payload.experience) ?? '']
      if (!experience) return { ok: false, reason: 'error', message: 'Choose your current paddling experience.' }
      return enquiryService.academyCareers({
        ...contact,
        name: str(payload.name) ?? '',
        preferredLocation: str(payload.location),
        experience,
        qualifications: str(payload.qualifications),
        message: str(payload.message),
        consent: true,
        newsletterOptIn: !!payload.marketing,
      })
    }
    case 'schools':
      return enquiryService.academySchools({
        ...contact,
        organisation: str(payload.school) ?? '',
        name: str(payload.contact) ?? '',
        groupSize: Number(payload.groupSize),
        term: str(payload.term),
        preferredLocation: str(payload.location),
        programmeInterest: PROGRAMME_INTEREST[str(payload.interest) ?? ''],
        message: str(payload.requirements),
        gstNumber: str(payload.gst)?.toUpperCase(),
        consent: true,
      })
  }
}

export async function createEnrolment(_payload: Record<string, unknown>): Promise<ServiceResult<Enrolment>> {
  return notConnected('Enrolment and payment')
}

export type CertificateRecord = { certificateNumber: string; holderInitial: string; surname: string; course: string; awardedOn: string; expiresOn?: string; deliveredBy: string }

/** Certificate numbers as printed: capitals, digits and hyphens (the API's format). */
export const CERTIFICATE_NUMBER = /^[A-Z0-9][A-Z0-9-]{2,39}$/

/**
 * POST /academy/certificates/verify. Only confirms a valid certificate whose number and surname both match, with
 * the minimum details; a wrong surname, unknown number or revoked certificate all come back as null (no match).
 */
export async function verifyCertificate(certificateNumber: string, surname: string): Promise<ServiceResult<CertificateRecord | null>> {
  try {
    const { data } = await api.post<ApiSuccess<ApiCertificateCheck>>(
      endpoints.academy.verifyCertificate(),
      { certificateNumber: certificateNumber.trim().toUpperCase(), surname: surname.trim() },
      { headers: { 'Content-Type': 'application/json' } },
    )
    const record = data.data.certificate
    return { ok: true, data: record ? { ...record, expiresOn: record.expiresOn ?? undefined } : null }
  } catch (error) {
    console.error('[academy] POST /academy/certificates/verify failed:', error instanceof ApiError ? `${error.status ?? ''} ${error.code ?? ''} ${error.message}` : error)
    const message = error instanceof ApiError && error.status === 429 ? 'Too many checks from this connection. Please wait a minute and try again.' : 'We couldn’t check this right now. Please try again later.'
    return { ok: false, reason: 'error', message }
  }
}

export async function getLearnerEnrolments(): Promise<ServiceResult<Enrolment[]>> {
  return notConnected('Learner accounts')
}
