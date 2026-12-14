/** Academy learner API shapes (GET/POST /academy/learners/*, /enrolments, /payments, /documents). Money is in paise as strings. */

export type LearnerProfile = {
  id: string
  email: string
  emailVerified: boolean
  fullName: string
  phone: string | null
  dateOfBirth: string | null
  city: string | null
  emergencyContact: { name: string; phone: string } | null
  marketingOptIn: boolean
  createdAt: string
}

/** login / register reply as the website proxy returns it (the token stays in the HttpOnly cookie). */
export type LearnerSession = { expiresAt: string; learner: LearnerProfile }

export type RegisterLearnerBody = {
  email: string
  password: string
  fullName: string
  phone?: string
  dateOfBirth?: string
  city?: string
  emergencyContact?: { name: string; phone: string }
  marketingOptIn?: boolean
}

export type UpdateProfileBody = Partial<{
  fullName: string
  phone: string | null
  dateOfBirth: string | null
  city: string | null
  emergencyContact: { name: string; phone: string } | null
  marketingOptIn: boolean
}>

export type LearnerEnrolmentStatus = 'pending' | 'payment_pending' | 'confirmed' | 'cancelled' | 'rejected'
export type LearnerPaymentStatus = 'not_required' | 'unpaid' | 'deposit_paid' | 'paid' | 'refunded'
export type PaymentPurpose = 'full' | 'deposit' | 'balance'

export const LEARNER_DOCUMENT_KINDS = ['identity_proof', 'qualification_certificate', 'diving_certificate', 'logbook', 'experience_certificate', 'passport_photo', 'other'] as const
export type LearnerDocumentKind = (typeof LEARNER_DOCUMENT_KINDS)[number]
export type LearnerFileType = 'pdf' | 'jpg' | 'png'

export type LearnerDocument = {
  id: string
  kind: LearnerDocumentKind
  title: string | null
  enrolmentId: string | null
  file: { name: string; type: string; sizeBytes: number }
  verification: { status: 'pending' | 'approved' | 'rejected' | (string & {}); note: string | null; verifiedAt: string | null }
  uploadedAt: string
}

export type EnrolmentCourse = { id: string; slug: string; name: string; level: string; isProfessional: boolean }
export type EnrolmentBatch = { id: string; campus: string; startDate: string; endDate: string | null }

export type LearnerEnrolment = {
  id: string
  reference: string
  status: LearnerEnrolmentStatus
  paymentStatus: LearnerPaymentStatus
  paymentOption: string | null
  course: EnrolmentCourse | null
  batch: EnrolmentBatch | null
  amounts: { currency: string; totalMinor: string; depositMinor: string | null; amountPaidMinor: string; refundedMinor: string; balanceDueMinor: string }
  balanceDueDate: string | null
  holdExpiresAt: string | null
  nextPayment: { purpose: PaymentPurpose; amountMinor: string } | null
  requiredDocuments: LearnerDocumentKind[]
  documents: LearnerDocument[]
  student: { fullName: string; email: string; phone: string; dateOfBirth?: string | null; emergencyContact?: { name: string; phone: string } | null }
  statusReason: string | null
  createdAt: string
  confirmedAt: string | null
  cancelledAt: string | null
}

export type CreateEnrolmentBody = {
  batchId: string
  courseSlug?: string
  paymentOption: 'full' | 'deposit'
  phone: string
  dateOfBirth?: string
  emergencyContact: { name: string; phone: string }
  experience?: string
  notes?: string
  consent: true
}

export type LearnerPayment = {
  id: string
  enrolmentId: string
  enrolmentReference: string | null
  purpose: PaymentPurpose
  status: string
  amountMinor: string
  refundedMinor: string
  currency: string
  method: string | null
  razorpayOrderId: string
  razorpayPaymentId: string | null
  failureReason: string | null
  createdAt: string
  capturedAt: string | null
}

/** POST /academy/payments/create-order. The amount is the API's, computed from the enrolment. */
export type AcademyPaymentOrder = {
  reused: boolean
  paymentId: string
  checkout: {
    provider: 'razorpay'
    keyId: string
    orderId: string
    amount: number
    amountMinor: string
    currency: string
    name: string
    description: string
    prefill: { name: string; email: string; contact: string }
    notes: Record<string, string>
  }
}

export type PaymentVerification = { outcome: string; payment: LearnerPayment; enrolment: LearnerEnrolment }

export type CourseProgressStatus = 'awaiting_confirmation' | 'upcoming' | 'in_progress' | 'completed'
export type CourseProgress = { enrolmentId: string; reference: string; course: EnrolmentCourse | null; batch: EnrolmentBatch | null; status: CourseProgressStatus; source: 'course_dates' }

export type LearnerDashboardData = {
  profile: LearnerProfile
  totals: { enrolments: number; enrolledCourses: number; confirmed: number; pending: number; cancelled: number }
  upcoming: { enrolmentId: string; reference: string; status: LearnerEnrolmentStatus; paymentStatus: LearnerPaymentStatus; course: EnrolmentCourse | null; batch: EnrolmentBatch | null; nextPayment: LearnerEnrolment['nextPayment']; balanceDueDate: string | null }[]
  payments: { currency: string; totalPaidMinor: string; awaitingPayment: number; recent: LearnerPayment[] }
  documents: { total: number; pending: number; approved: number; rejected: number; missing: LearnerDocumentKind[] }
  progress: CourseProgress[]
}

export type UploadGrant = {
  uploadToken: string
  upload: { method: 'POST' | (string & {}); url: string; fields: Record<string, string> }
  expiresAt: string
  maxBytes: number
  contentType: string
}

export type DocumentLink = { url: string; expiresAt?: string }
