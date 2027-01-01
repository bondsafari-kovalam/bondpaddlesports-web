import { portalApi } from '@/lib/investor/api'
import { InvestorApiError } from '@/lib/investor/portal'
import { getInvestorSession } from '@/lib/investor/session'

const refused = { 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Downloads a Documents page entry marked "Available". The API checks the sign-in and that the entry may be downloaded
 * ("View only", "On request" and "Forthcoming" never are), and returns a storage link valid for 5 minutes; the
 * browser is sent there. Anything else answers 404.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getInvestorSession()
  if (!session) return new Response('Unauthorised', { status: 401, headers: refused })
  const { id } = await params
  if (!UUID.test(id)) return new Response('Not found', { status: 404, headers: refused })

  try {
    const { data } = await portalApi<{ url: string }>(`/documents/${id}/file`, { token: session.token, query: { disposition: 'attachment' } })
    if (!/^https?:\/\//.test(data.url)) throw new InvestorApiError(502, 'BAD_GATEWAY', 'Unexpected file link')
    return new Response(null, { status: 303, headers: { ...refused, Location: data.url, 'Referrer-Policy': 'no-referrer' } })
  } catch (error) {
    if (error instanceof InvestorApiError && error.status === 404) return new Response('Not found', { status: 404, headers: refused })
    if (error instanceof InvestorApiError && (error.status === 401 || error.status === 403)) return new Response('Unauthorised', { status: 401, headers: refused })
    return new Response('This file is not available right now. Please try again.', { status: 503, headers: refused })
  }
}
