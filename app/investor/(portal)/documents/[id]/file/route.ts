import { portalApi } from '@/lib/investor/api'
import { InvestorApiError } from '@/lib/investor/portal'
import { getInvestorSession } from '@/lib/investor/session'

const robots = { 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff' }
const refused = { ...robots, 'Cache-Control': 'private, no-store' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Upstream headers the reader needs: size and ranges for its progress bar, ETag for revalidation. */
const PASSED_ON = ['content-length', 'content-range', 'etag', 'last-modified', 'accept-ranges']

/**
 * A same-origin fetch() from a page script. Browsers set the Sec-Fetch headers themselves and page scripts can't change
 * them; a request without them (an old browser, a script outside a browser) is let through, as the session still guards it.
 */
function fromReader(request: Request) {
  const site = request.headers.get('sec-fetch-site')
  const mode = request.headers.get('sec-fetch-mode')
  const dest = request.headers.get('sec-fetch-dest')
  if (!site && !mode && !dest) return true
  return site === 'same-origin' && mode !== 'navigate' && dest === 'empty'
}

/**
 * The bytes behind the in-portal document reader (/investor/documents/<id>). The API checks the sign-in and that the
 * document may be opened (published; "View only" files are never given out as downloads) and returns a storage link
 * valid for 5 minutes. This route fetches the file through it, so the browser never sees the link. Range and
 * revalidation headers are passed on, so the reader can load in parts and an unchanged file answers 304.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  // Only the reader's own fetch gets the bytes. Opening this address in a tab, a frame or an <embed> would show the
  // browser's PDF viewer, which has download and print buttons.
  if (!fromReader(request)) return new Response('This document can only be read in the investor portal.', { status: 403, headers: refused })
  const session = await getInvestorSession()
  if (!session) return new Response('Unauthorised', { status: 401, headers: refused })
  const { id } = await params
  if (!UUID.test(id)) return new Response('Not found', { status: 404, headers: refused })

  let url: string
  try {
    const { data } = await portalApi<{ url: string }>(`/documents/${id}/file`, { token: session.token, query: { disposition: 'inline' } })
    if (!/^https?:\/\//.test(data.url)) throw new InvestorApiError(502, 'BAD_GATEWAY', 'Unexpected file link')
    url = data.url
  } catch (error) {
    if (error instanceof InvestorApiError && error.status === 404) return new Response('Not found', { status: 404, headers: refused })
    if (error instanceof InvestorApiError && (error.status === 401 || error.status === 403)) return new Response('Unauthorised', { status: 401, headers: refused })
    return new Response('This file is not available right now. Please try again.', { status: 503, headers: refused })
  }

  const forwarded: Record<string, string> = {}
  for (const name of ['range', 'if-none-match', 'if-range']) {
    const value = request.headers.get(name)
    if (value) forwarded[name] = value
  }
  let upstream: Response
  try {
    upstream = await fetch(url, { headers: forwarded, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(60_000) })
  } catch {
    return new Response('This file is not available right now. Please try again.', { status: 503, headers: refused })
  }
  if (![200, 206, 304, 416].includes(upstream.status)) {
    await upstream.body?.cancel()
    return new Response('This file is not available right now. Please try again.', { status: 503, headers: refused })
  }

  // `no-cache`: kept in this browser's cache, but checked on every visit (session first). `no-transform` keeps
  // Content-Length, which the reader's progress bar needs.
  const headers: Record<string, string> = { ...robots, 'Cache-Control': 'private, no-cache, no-transform', 'Content-Type': upstream.headers.get('content-type') ?? 'application/octet-stream', 'Content-Disposition': 'inline' }
  for (const name of PASSED_ON) {
    const value = upstream.headers.get(name)
    if (value) headers[name] = value
  }
  return new Response(upstream.status === 304 ? null : upstream.body, { status: upstream.status, headers })
}
