import 'server-only'
import { headers } from 'next/headers'
import { visitorIp } from '@/lib/learner/routes'
import type { PerformanceView } from './performance'
import { InvestorApiError, isReport, type DocumentCategory, type PortalDocument, type PortalReport, type PortalUpdate } from './portal'

/**
 * Website server → Bond API for the investor portal (/api/v1/investor-portal/*). Runs only on the server:
 *
 *   X-Portal-Key   INVESTOR_PORTAL_API_KEY: the API answers these endpoints only for this server.
 *   Authorization  the portal session token from the HttpOnly cookie; page scripts never see it.
 *   X-Website-Key + X-Visitor-IP   with WEBSITE_PROXY_KEY set: the visitor's IP, so the API's sign-in limits apply
 *                  per visitor rather than to this server's address.
 *
 * Request and response bodies (passwords, codes, tokens) are never logged here.
 */
const TIMEOUT_MS = 15_000

function apiBase() {
  const base = (process.env.BOND_API_URL ?? process.env.NEXT_PUBLIC_BOND_API_URL ?? '').trim().replace(/\/+$/, '')
  return /^https?:\/\//.test(base) ? base : ''
}

/** True when this server can reach the portal API at all (URL + portal key set). */
export function portalApiConfigured() {
  return Boolean(apiBase() && process.env.INVESTOR_PORTAL_API_KEY?.trim())
}

export type ApiOptions = {
  method?: 'GET' | 'POST'
  token?: string
  body?: unknown
  query?: Record<string, string | number | boolean | undefined>
}

type Envelope<T> = { success: true; data: T; meta?: Record<string, unknown> } | { success: false; error?: { code?: string; message?: string; details?: unknown } }

export async function portalApi<T>(path: string, options: ApiOptions = {}): Promise<{ data: T; meta: Record<string, unknown> }> {
  const base = apiBase()
  const portalKey = process.env.INVESTOR_PORTAL_API_KEY?.trim()
  if (!base || !portalKey) throw new InvestorApiError(503, 'SERVICE_UNAVAILABLE', 'The investor portal API is not configured')

  const url = new URL(`${base}/investor-portal${path}`)
  for (const [key, value] of Object.entries(options.query ?? {})) if (value !== undefined && value !== '') url.searchParams.set(key, String(value))

  const requestHeaders: Record<string, string> = { Accept: 'application/json', 'X-Portal-Key': portalKey }
  if (options.body !== undefined) requestHeaders['Content-Type'] = 'application/json'
  if (options.token) requestHeaders.Authorization = `Bearer ${options.token}`
  const proxyKey = process.env.WEBSITE_PROXY_KEY?.trim()
  if (proxyKey) {
    const incoming = await headers()
    const ip = visitorIp(incoming.get('x-forwarded-for'), incoming.get('x-real-ip'))
    if (ip) {
      requestHeaders['X-Website-Key'] = proxyKey
      requestHeaders['X-Visitor-IP'] = ip
    }
  }

  let response: Response
  try {
    response = await fetch(url, {
      method: options.method ?? 'GET',
      headers: requestHeaders,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    throw new InvestorApiError(503, 'SERVICE_UNAVAILABLE', 'The investor portal API could not be reached')
  }

  if (response.status === 204) return { data: undefined as T, meta: {} }
  const payload = (await response.json().catch(() => null)) as Envelope<T> | null
  if (response.ok && payload?.success) return { data: payload.data, meta: payload.meta ?? {} }

  const error = payload && !payload.success ? payload.error : undefined
  const retryAfter = Number(response.headers.get('retry-after'))
  throw new InvestorApiError(
    response.ok ? 502 : response.status,
    error?.code ?? 'SERVICE_UNAVAILABLE',
    error?.message ?? 'Unexpected response from the investor portal API',
    error?.details,
    Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
  )
}

/** Published reports and documents (the same for every investor), newest first; every page up to `max`. */
export async function portalDocuments(token: string, max = 500, category?: DocumentCategory): Promise<PortalDocument[]> {
  const items: PortalDocument[] = []
  for (let page = 1; items.length < max; page += 1) {
    const { data, meta } = await portalApi<PortalDocument[]>('/documents', { token, query: { page, limit: 100, category } })
    items.push(...data)
    const totalPages = typeof meta.totalPages === 'number' ? meta.totalPages : 1
    if (page >= totalPages || data.length === 0) break
  }
  return items.slice(0, max)
}

/** Business reports only (no feasibility studies or Documents page entries), newest first; up to `max`. */
export async function portalReports(token: string, max = 500): Promise<PortalReport[]> {
  const documents = await portalDocuments(token, 500)
  return documents.filter((d): d is PortalReport => isReport(d) && d.file !== null).slice(0, max)
}

/** Published announcements for the Updates page, newest first; up to `max`. */
export async function portalUpdates(token: string, max = 200): Promise<PortalUpdate[]> {
  const items: PortalUpdate[] = []
  for (let page = 1; items.length < max; page += 1) {
    const { data, meta } = await portalApi<PortalUpdate[]>('/updates', { token, query: { page, limit: Math.min(100, max) } })
    items.push(...data)
    const totalPages = typeof meta.totalPages === 'number' ? meta.totalPages : 1
    if (page >= totalPages || data.length === 0) break
  }
  return items.slice(0, max)
}

/** Business performance figures; `snapshot` is null while staff have not shared them. */
export async function portalPerformance(token: string): Promise<PerformanceView> {
  const { data } = await portalApi<PerformanceView>('/performance', { token })
  return data
}
