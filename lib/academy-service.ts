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
 * Learner accounts, enrolment, payment and documents go through the website's /api/academy proxy
 * (services/learner.service.ts), which keeps the session in an HttpOnly cookie.
 *
 * Still not connected (no backend yet): member discounts, Shop starter kits, eLearning links, joining instructions.
 */

import { ApiError, api } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import { BALANCE_DUE_DAYS_BEFORE, courseDeposit, type Course } from '@/lib/academy'
import { toE164 } from '@/lib/phone'
import { SPAM_TRAP_FIELD, trapValue } from '@/lib/spam-trap'
import { enquiryService } from '@/services/enquiry.service'
import type { ApiCertificateCheck, CareerExperience, SchoolProgrammeInterest } from '@/types/academy'
import type { ApiSuccess } from '@/types/api'
import type { LearnerDocumentKind, LearnerEnrolmentStatus, LearnerPaymentStatus } from '@/types/learner'

/** Enrolment statuses as the API sends them, with the wording learners see. */
export const ENROLMENT_STATUS: Record<LearnerEnrolmentStatus, { label: string; guidance: string; tone: 'neutral' | 'pending' | 'good' | 'bad' }> = {
  payment_pending: { label: 'Awaiting payment', guidance: 'Complete payment before the hold runs out to keep your place.', tone: 'pending' },
  pending: { label: 'Awaiting review', guidance: 'The Academy team is reviewing your enrolment and documents against the entry requirements.', tone: 'pending' },
  confirmed: { label: 'Confirmed', guidance: 'Your place is confirmed. Joining instructions will follow.', tone: 'good' },
  rejected: { label: 'Not accepted', guidance: 'The Academy couldn’t accept this enrolment. We’ll explain your options, including a preparation course or refund.', tone: 'bad' },
  cancelled: { label: 'Cancelled', guidance: 'This enrolment was cancelled.', tone: 'neutral' },
}

export const PAYMENT_STATUS: Record<LearnerPaymentStatus, string> = {
  not_required: 'No payment needed',
  unpaid: 'Unpaid',
  deposit_paid: 'Deposit paid',
  paid: 'Paid in full',
  refunded: 'Refunded',
}

export const DOCUMENT_KIND_LABELS: Record<LearnerDocumentKind, string> = {
  identity_proof: 'Photo ID',
  qualification_certificate: 'Previous certificates',
  diving_certificate: 'Diving certificate',
  logbook: 'Logbook',
  experience_certificate: 'Experience certificate',
  passport_photo: 'Passport photo',
  other: 'Other document',
}

/** Rupees from the API's paise string (exact for whole rupees, rounded to 2 places otherwise). */
export function minorToRupees(minor: string | null | undefined) {
  const value = Number(minor ?? 0) / 100
  return Number.isFinite(value) ? value : 0
}

export type PaymentOption = { id: 'full' | 'deposit'; label: string; payNow: number; balance: number; available: boolean; note?: string }

export function paymentOptions(course: Course, participants = 1): PaymentOption[] {
  const total = (course.price ?? 0) * participants
  const options: PaymentOption[] = [{ id: 'full', label: 'Pay in full', payNow: total, balance: 0, available: !!course.price }]
  const advance = courseDeposit(course)
  if (advance !== undefined) {
    const deposit = advance * participants
    options.push({
      id: 'deposit',
      label: 'Pay an advance',
      payNow: deposit,
      balance: total - deposit,
      available: true,
      note: `Balance due ${BALANCE_DUE_DAYS_BEFORE} days before the course.`,
    })
  }
  return options
}

export type ServiceResult<T> = { ok: true; data: T } | { ok: false; reason: 'not-connected' | 'error'; message: string }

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
  const website = trapValue(payload[SPAM_TRAP_FIELD])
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
        // The API has no programme field and files every careers enquiry under one subject, so the message names it.
        message: [str(payload.programme) && `Programme: ${str(payload.programme)}`, str(payload.message)].filter(Boolean).join('\n\n') || undefined,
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
