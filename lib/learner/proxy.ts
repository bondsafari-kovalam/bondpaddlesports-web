import 'server-only'
import { NextResponse, type NextRequest } from 'next/server'
import { isSameOrigin, visitorIp, type LearnerRoute } from '@/lib/learner/routes'
import { clearSessionCookie, readToken, setSessionCookie, type SessionCookie } from '@/lib/learner/session'

/**
 * Website server → API proxy for signed-in customer calls (backend-for-frontend), used by /api/academy and
 * /api/membership.
 *
 * The browser calls /api/<area>/<path> on this site; the handler forwards allowed calls to
 * `${BOND_API_URL}/<area>/<path>` with:
 *   - `Authorization: Bearer <token>` from the HttpOnly session cookie (the browser never sees the token);
 *   - `X-Website-Key` + `X-Visitor-IP` so the API rate-limits per visitor instead of per website server
 *     (WEBSITE_PROXY_KEY, server-only; the API ignores the IP without the matching key).
 * login / register replies have their token moved into the cookie; logout and any 401 clear it.
 */

type Ctx = { params: Promise<{ path: string[] }> }

export type ProxyArea = {
  /** The path on this site (/api/<area>) and on the API (/<area>). */
  area: 'academy' | 'membership'
  /** In messages, e.g. "the Academy service". */
  service: string
  session: SessionCookie
  match: (method: string, path: string) => LearnerRoute | undefined
}

const MAX_BODY_BYTES = 64 * 1024
const TIMEOUT_MS = 20_000

function apiBase() {
  return (process.env.BOND_API_URL ?? process.env.NEXT_PUBLIC_BOND_API_URL ?? '').replace(/\/$/, '')
}

function error(status: number, code: string, message: string) {
  const response = NextResponse.json({ success: false, error: { code, message } }, { status })
  response.headers.set('Cache-Control', 'no-store')
  return response
}

export const createProxy = ({ area, service, session: cookie, match }: ProxyArea) => async function handle(request: NextRequest, { params }: Ctx) {
  const path = (await params).path.map(encodeURIComponent).join('/')
  const route = match(request.method, path)
  if (!route) return error(404, 'NOT_FOUND', 'Not found')

  if (request.method !== 'GET' && !isSameOrigin(request.headers.get('origin'), request.headers.get('host'), request.headers.get('sec-fetch-site'))) {
    return error(403, 'FORBIDDEN', 'Cross-site requests are not allowed')
  }

  const token = readToken(request.cookies.get(cookie.name)?.value)
  if (route.auth === 'required' && !token) {
    const response = error(401, 'UNAUTHORIZED', 'Please sign in.')
    if (request.cookies.has(cookie.name)) clearSessionCookie(response, cookie)
    return response
  }

  const base = apiBase()
  if (!base) return error(503, 'SERVICE_UNAVAILABLE', `${service[0].toUpperCase()}${service.slice(1)} is not configured.`)

  let body: string | undefined
  if (request.method === 'POST' || request.method === 'PATCH') {
    if (!(request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) {
      return error(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send JSON.')
    }
    body = await request.text()
    if (new TextEncoder().encode(body).length > MAX_BODY_BYTES) return error(413, 'PAYLOAD_TOO_LARGE', 'Request too large.')
  }

  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token && route.auth === 'required') headers.Authorization = `Bearer ${token}`
  const key = process.env.WEBSITE_PROXY_KEY
  const ip = visitorIp(request.headers.get('x-forwarded-for'), request.headers.get('x-real-ip'))
  if (key && ip) {
    headers['X-Website-Key'] = key
    headers['X-Visitor-IP'] = ip
  }
  const requestId = request.headers.get('x-request-id')
  if (requestId && /^[\w-]{1,64}$/.test(requestId)) headers['X-Request-Id'] = requestId

  let upstream: Response
  try {
    upstream = await fetch(`${base}/${area}/${path}${request.nextUrl.search}`, {
      method: request.method,
      headers,
      body,
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (cause) {
    console.error(`[${area}-proxy] ${request.method} /${area}/${path} failed:`, cause instanceof Error ? cause.message : cause)
    return error(502, 'BAD_GATEWAY', `We couldn’t reach ${service}. Please try again.`)
  }

  const text = upstream.status === 204 ? '' : await upstream.text()
  let payload: unknown = undefined
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      return error(502, 'BAD_GATEWAY', `Unexpected reply from ${service}.`)
    }
  }

  // Session start: keep the token in the cookie, never hand it to page scripts.
  let session: { token: string; expiresAt: string } | undefined
  if (route.session === 'start' && upstream.ok && payload && typeof payload === 'object') {
    const data = (payload as { data?: { token?: unknown; expiresAt?: unknown; tokenType?: unknown } }).data
    if (data && typeof data.token === 'string' && typeof data.expiresAt === 'string') {
      session = { token: data.token, expiresAt: data.expiresAt }
      delete data.token
      delete data.tokenType
    }
  }

  const response = upstream.status === 204 ? new NextResponse(null, { status: 204 }) : NextResponse.json(payload ?? null, { status: upstream.status })
  response.headers.set('Cache-Control', 'no-store')
  // Development only: which API endpoint this call reached, visible in the browser's Network tab (Headers).
  if (process.env.NODE_ENV !== 'production') response.headers.set('X-Bond-Api', `${request.method} ${upstream.status} ${base}/${area}/${path}${request.nextUrl.search}`)
  for (const name of ['retry-after', 'x-request-id']) {
    const value = upstream.headers.get(name)
    if (value) response.headers.set(name, value)
  }
  if (session) setSessionCookie(response, cookie, session.token, session.expiresAt)
  // Signed out (or the token expired / was revoked): drop the cookie.
  if (route.session === 'end' || (upstream.status === 401 && route.auth === 'required')) clearSessionCookie(response, cookie)
  return response
}
