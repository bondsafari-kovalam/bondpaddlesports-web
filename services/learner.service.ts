import axios, { type AxiosError } from 'axios'
import { ApiError, toApiError } from '@/lib/api/client'
import type { ApiErrorBody, ApiPaged, ApiSuccess, Pagination } from '@/types/api'
import type {
  AcademyPaymentOrder,
  CourseProgress,
  CreateEnrolmentBody,
  DocumentLink,
  LearnerDashboardData,
  LearnerDocument,
  LearnerDocumentKind,
  LearnerEnrolment,
  LearnerFileType,
  LearnerPayment,
  LearnerProfile,
  LearnerSession,
  PaymentVerification,
  RegisterLearnerBody,
  UpdateProfileBody,
  UploadGrant,
} from '@/types/learner'
import type { VerifyPaymentBody } from '@/types/booking'

/**
 * Academy learner calls from the browser. They go to this website's own /api/academy proxy (same origin), which adds
 * the session from the HttpOnly cookie and forwards to the API's /academy routes. No token is ever held in page
 * scripts or storage.
 */
const learnerApi = axios.create({
  baseURL: '/api/academy',
  timeout: 25_000,
  headers: { Accept: 'application/json' },
  withCredentials: true,
})
learnerApi.interceptors.response.use(undefined, (error: AxiosError<ApiErrorBody>) => Promise.reject(toApiError(error)))

const json = { headers: { 'Content-Type': 'application/json' } }

async function data<T>(request: Promise<{ data: ApiSuccess<T> }>): Promise<T> {
  return (await request).data.data
}

async function paged<T>(request: Promise<{ data: ApiPaged<T> }>): Promise<{ items: T[]; pagination: Pagination }> {
  const body = (await request).data
  return { items: body.data, pagination: body.meta.pagination }
}

// ---- account -------------------------------------------------------------------------------------------------------

export const learnerService = {
  register: (body: RegisterLearnerBody) => data<LearnerSession>(learnerApi.post('/learners/register', body, json)),
  login: (email: string, password: string, remember: boolean) => data<LearnerSession>(learnerApi.post('/learners/login', { email, password, remember }, json)),
  logout: () => learnerApi.post('/learners/logout', {}, json).then(() => undefined),
  forgotPassword: (email: string) => data<{ message: string }>(learnerApi.post('/learners/forgot-password', { email }, json)),
  resetPassword: (token: string, newPassword: string) => data<{ message: string }>(learnerApi.post('/learners/reset-password', { token, newPassword }, json)),
  verifyEmail: (token: string) => data<{ emailVerifiedAt: string }>(learnerApi.post('/learners/verify-email', { token }, json)),
  resendVerification: () => data<{ message?: string }>(learnerApi.post('/learners/resend-verification', {}, json)),

  profile: () => data<LearnerProfile>(learnerApi.get('/learners/profile')),
  updateProfile: (body: UpdateProfileBody) => data<LearnerProfile>(learnerApi.patch('/learners/profile', body, json)),
  dashboard: () => data<LearnerDashboardData>(learnerApi.get('/learners/dashboard')),
  courseProgress: () => data<CourseProgress[]>(learnerApi.get('/learners/course-progress')),
  enrolments: (page = 1, limit = 50) => paged<LearnerEnrolment>(learnerApi.get('/learners/my-enrolments', { params: { page, limit } })),
  payments: (page = 1, limit = 50) => paged<LearnerPayment>(learnerApi.get('/learners/payment-history', { params: { page, limit } })),
  documents: () => data<LearnerDocument[]>(learnerApi.get('/learners/documents')),

  // ---- enrolment & payment -----------------------------------------------------------------------------------------

  createEnrolment: (body: CreateEnrolmentBody) => data<LearnerEnrolment>(learnerApi.post('/enrolments', body, json)),
  enrolment: (id: string) => data<LearnerEnrolment>(learnerApi.get(`/enrolments/${encodeURIComponent(id)}`)),
  cancelEnrolment: (id: string, reason?: string) => data<LearnerEnrolment>(learnerApi.patch(`/enrolments/${encodeURIComponent(id)}/cancel`, reason ? { reason } : {}, json)),
  /** The amount is computed by the API from the enrolment; the website only names the enrolment. */
  createOrder: (enrolmentId: string) => data<AcademyPaymentOrder>(learnerApi.post('/payments/create-order', { enrolmentId }, json)),
  /** The API checks the signature and Razorpay's own payment record before confirming anything. */
  verifyPayment: (body: VerifyPaymentBody) => data<PaymentVerification>(learnerApi.post('/payments/verify', body, json)),

  // ---- documents ---------------------------------------------------------------------------------------------------

  uploadUrl: (body: { kind: LearnerDocumentKind; fileName: string; fileType: LearnerFileType; fileSize: number; enrolmentId?: string; title?: string }) =>
    data<UploadGrant>(learnerApi.post('/documents/upload-url', body, json)),
  confirmUpload: (uploadToken: string) => data<LearnerDocument>(learnerApi.post('/documents/confirm', { uploadToken }, json)),
  documentLink: (id: string, disposition: 'inline' | 'attachment' = 'inline') => data<DocumentLink>(learnerApi.get(`/documents/${encodeURIComponent(id)}/file`, { params: { disposition } })),
  deleteDocument: (id: string) => learnerApi.delete(`/documents/${encodeURIComponent(id)}`).then(() => undefined),
}

// ---- document upload -------------------------------------------------------------------------------------------------

const FILE_TYPES: Record<string, LearnerFileType> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' }
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024

export function fileTypeOf(file: File): LearnerFileType | undefined {
  return FILE_TYPES[file.type]
}

/**
 * Upload one document to private storage: ask the API for a short-lived presigned POST, send the file straight to
 * storage, then confirm it so the API checks the stored object. No storage credentials touch the browser.
 */
export async function uploadLearnerDocument(file: File, kind: LearnerDocumentKind, enrolmentId?: string): Promise<LearnerDocument> {
  const fileType = fileTypeOf(file)
  if (!fileType) throw new ApiError('Use a PDF, JPG or PNG file.', 400, 'INVALID_FILE')
  if (file.size > MAX_DOCUMENT_BYTES) throw new ApiError('Files must be 10 MB or smaller.', 400, 'FILE_TOO_LARGE')
  const grant = await learnerService.uploadUrl({ kind, fileName: file.name.slice(0, 200), fileType, fileSize: file.size, enrolmentId })
  const form = new FormData()
  for (const [name, value] of Object.entries(grant.upload.fields)) form.append(name, value)
  form.append('file', file)
  let stored: Response
  try {
    stored = await fetch(grant.upload.url, { method: 'POST', body: form })
  } catch {
    throw new ApiError('The file couldn’t be uploaded. Check your connection and try again.', undefined, 'UPLOAD_FAILED')
  }
  if (!stored.ok) throw new ApiError('The file couldn’t be uploaded. Please try again.', stored.status, 'UPLOAD_FAILED')
  return learnerService.confirmUpload(grant.uploadToken)
}

// ---- errors ------------------------------------------------------------------------------------------------------------

/** Field errors from a 400 VALIDATION_ERROR, keyed by the body field name (e.g. `password`, `emergencyContact.phone`). */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || !Array.isArray(error.details)) return {}
  const out: Record<string, string> = {}
  for (const item of error.details as { field?: unknown; message?: unknown }[]) {
    if (typeof item?.field !== 'string' || typeof item.message !== 'string') continue
    const field = item.field.replace(/^body\./, '')
    out[field] ??= item.message
  }
  return out
}

export const isUnauthorized = (error: unknown) => error instanceof ApiError && error.status === 401

/** A message a learner can act on, for any failed learner call. */
export function learnerErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.', service = 'the Academy service'): string {
  if (!(error instanceof ApiError)) return fallback
  if (error.status === 429) return error.retryAfter ? `Too many attempts. Please wait ${Math.ceil(error.retryAfter / 60)} minute(s) and try again.` : 'Too many attempts. Please wait a few minutes and try again.'
  if (error.status === 502 || error.status === 504 || error.code === 'ECONNABORTED' || error.code === 'ERR_NETWORK') return `We couldn’t reach ${service}. Check your connection and try again.`
  if (error.status && error.status >= 500 && error.code !== 'PAYMENTS_NOT_CONFIGURED') return fallback
  return error.message || fallback
}
