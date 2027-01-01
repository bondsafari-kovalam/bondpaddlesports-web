import { NextResponse, type NextRequest } from 'next/server'
import { isSameOrigin, visitorIp } from '@/lib/learner/routes'

/**
 * Website server → API for the Groups & Corporate form (POST /enquiries/group).
 *
 * The browser posts here, on this site's own origin, because the API's host answers CORS preflights itself without
 * allowing any origin, so a direct JSON POST from the live site is blocked. The body is passed on unread: the API
 * validates it, drops spam-trap submissions and de-duplicates on the Idempotency-Key. With WEBSITE_PROXY_KEY set, the
 * visitor's IP goes along so the API's form limits apply per visitor rather than to this server.
 */

const MAX_BODY_BYTES = 32 * 1024
/** Shorter than the browser's own wait (WRITE_TIMEOUT_MS), longer than the API's request timeout. */
const TIMEOUT_MS = 18_000

function error(status: number, code: string, message: string) {
  return NextResponse.json({ success: false, error: { code, message } }, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers.get('origin'), request.headers.get('host'), request.headers.get('sec-fetch-site'))) {
    return error(403, 'FORBIDDEN', 'Cross-site requests are not allowed')
  }
  if (!(request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) return error(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send JSON.')
  const body = await request.text()
  if (new TextEncoder().encode(body).length > MAX_BODY_BYTES) return error(413, 'PAYLOAD_TOO_LARGE', 'Request too large.')

  const base = (process.env.BOND_API_URL ?? process.env.NEXT_PUBLIC_BOND_API_URL ?? '').replace(/\/$/, '')
  if (!base) return error(503, 'SERVICE_UNAVAILABLE', 'The enquiry service is not configured.')

  const headers: Record<string, string> = { Accept: 'application/json', 'Content-Type': 'application/json' }
  const idempotencyKey = request.headers.get('idempotency-key')
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
  const key = process.env.WEBSITE_PROXY_KEY
  const ip = visitorIp(request.headers.get('x-forwarded-for'), request.headers.get('x-real-ip'))
  if (key && ip) {
    headers['X-Website-Key'] = key
    headers['X-Visitor-IP'] = ip
  }

  try {
    const upstream = await fetch(`${base}/enquiries/group`, { method: 'POST', headers, body, cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) })
    const response = NextResponse.json(await upstream.json(), { status: upstream.status, headers: { 'Cache-Control': 'no-store' } })
    const retryAfter = upstream.headers.get('retry-after')
    if (retryAfter) response.headers.set('Retry-After', retryAfter)
    return response
  } catch (cause) {
    // Never the body: it holds the visitor's contact details.
    console.error('[enquiries-proxy] POST /enquiries/group failed:', cause instanceof Error ? cause.message : cause)
    return error(502, 'BAD_GATEWAY', 'We couldn’t reach the enquiry service. Please try again.')
  }
}
