import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * LOCAL DEVELOPMENT API proxy: forwards http://localhost:3000/api/v1/* to the backend named by API_PROXY_TARGET
 * (an origin, no path, e.g. https://bondpaddlesports-backend.onrender.com). Browser calls (sessions, quotes, bookings,
 * payments) then go to this site's own origin, so the deployed backend needs no localhost CORS entry.
 * Set NEXT_PUBLIC_BOND_API_URL=http://localhost:3000/api/v1 to use it. Inactive in production builds and when unset.
 */
const SITE_ORIGIN = 'http://localhost:3000'

export function proxy(request: NextRequest) {
  const target = process.env.API_PROXY_TARGET
  if (!target || process.env.NODE_ENV === 'production') return NextResponse.next()

  const headers = new Headers(request.headers)
  // The backend's CSRF check refuses origins it does not list. Drop Origin only for this site's own requests;
  // any other origin is forwarded unchanged so the backend still refuses it.
  if (headers.get('origin') === SITE_ORIGIN) headers.delete('origin')

  const destination = new URL(`${request.nextUrl.pathname}${request.nextUrl.search}`, target)
  return NextResponse.rewrite(destination, { request: { headers } })
}

export const config = {
  matcher: '/api/v1/:path*',
}
