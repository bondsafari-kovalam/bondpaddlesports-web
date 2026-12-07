/** Response envelopes used by every Bond Paddle Sports API endpoint. */

export type Pagination = {
  page: number
  limit: number
  total: number
  totalPages: number
}

export type ApiSuccess<T> = {
  success: true
  data: T
}

export type ApiPaged<T> = ApiSuccess<T[]> & {
  meta: { pagination: Pagination }
}

export type ApiErrorBody = {
  success: false
  /** `details`: field errors (an array) or extra facts, e.g. `{ reason }` for PAYMENT_VERIFICATION_FAILED. */
  error: { code: string; message: string; requestId?: string; details?: unknown }
}

export type PageQuery = {
  page?: number
  limit?: number
}
