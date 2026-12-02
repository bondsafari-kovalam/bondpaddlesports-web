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
  error: { code: string; message: string; requestId?: string }
}

export type PageQuery = {
  page?: number
  limit?: number
}
