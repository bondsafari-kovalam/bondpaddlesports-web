import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import type { ApiErrorBody } from '@/types/api'

/**
 * Shared axios instance for the Bond Paddle Sports API.
 *
 * The server reads BOND_API_URL; the browser can only see NEXT_PUBLIC_BOND_API_URL.
 * Both include the version prefix, e.g. http://192.168.1.73:3001/api/v1
 */
const baseURL = (process.env.BOND_API_URL ?? process.env.NEXT_PUBLIC_BOND_API_URL ?? '').replace(/\/$/, '')

/**
 * Reads (pages, sessions, quotes) give up after 10 s: pages have fallbacks and a quote can simply be asked again.
 * Writes (booking, payment order, verify, cancel) wait 20 s, longer than the API's own request timeout
 * (REQUEST_TIMEOUT_MS, 15 s by default), so the guest gets the API's answer rather than a client-side guess.
 * Nothing is retried automatically: a write is repeated only when the guest presses the button again, and every
 * write is safe to repeat (Idempotency-Key on bookings, an open order is reused, verify and cancel are idempotent).
 */
export const API_TIMEOUT_MS = 10_000
export const WRITE_TIMEOUT_MS = 20_000

export const api = axios.create({
  baseURL,
  timeout: API_TIMEOUT_MS,
  headers: { Accept: 'application/json' },
})

/** A failed API call, with the API's own error code and message when it sent one. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly code?: string,
    readonly requestId?: string,
    /** The API's `error.details`, when it sent any. */
    readonly details?: unknown,
    /** Seconds to wait, from the Retry-After header of a 429 / 503. */
    readonly retryAfter?: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/**
 * Development only: pages call the API on the server, so these requests never appear in the browser's Network tab.
 * Each call is printed in the `next dev` terminal instead, e.g. `[api] GET 200 /activities/kayaking 84ms`.
 */
const LOG_API = process.env.NODE_ENV !== 'production' && process.env.API_LOG !== 'off'
const startedAt = new WeakMap<object, number>()

function logCall(config: InternalAxiosRequestConfig | undefined, status: number | string) {
  if (!LOG_API || !config) return
  const started = startedAt.get(config)
  const query = config.params ? `?${new URLSearchParams(config.params as Record<string, string>)}` : ''
  const where = typeof window === 'undefined' ? 'server' : 'browser'
  console.log(`[api:${where}] ${config.method?.toUpperCase()} ${status} ${baseURL}${config.url}${query}${started ? ` ${Date.now() - started}ms` : ''}`)
}

if (LOG_API) {
  api.interceptors.request.use((config) => {
    startedAt.set(config, Date.now())
    return config
  })
}

/** Retry-After as seconds (the API sends a number; an HTTP date is also accepted). */
function retryAfterSeconds(value: unknown): number | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined
  const seconds = Number(value)
  if (Number.isFinite(seconds) && seconds >= 0) return seconds
  const date = Date.parse(String(value))
  return Number.isNaN(date) ? undefined : Math.max(0, Math.round((date - Date.now()) / 1000))
}

api.interceptors.response.use(
  (response) => {
    logCall(response.config, response.status)
    return response
  },
  (error: AxiosError<ApiErrorBody>) => {
    logCall(error.config, error.response?.status ?? error.code ?? 'ERR')
    return Promise.reject(toApiError(error))
  },
)

/** True when the API never answered (timeout, dropped connection, offline): the request may or may not have been applied. */
export const isNoAnswer = (error: unknown) => error instanceof ApiError && error.status === undefined

/** An axios failure as an ApiError carrying the API's own code, message, details and Retry-After. */
export function toApiError(error: AxiosError<ApiErrorBody>) {
  const body = error.response?.data?.error
  return new ApiError(body?.message ?? error.message, error.response?.status, body?.code ?? error.code, body?.requestId, body?.details, retryAfterSeconds(error.response?.headers?.['retry-after']))
}
