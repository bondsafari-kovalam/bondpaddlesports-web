/**
 * Security headers for every route (W-002). Plain ESM so next.config.mjs can import it; the values are compiled into
 * the build, so the variables below are read at BUILD time.
 *
 * What the pages load, and why each source is listed (inspected 23 Dec 2026):
 *   script   'self' + 'unsafe-inline' — Next.js App Router inlines its RSC payload/bootstrap scripts. Nonces would
 *            make every page dynamic (no static/ISR pages), so they are not used. checkout.razorpay.com: Razorpay
 *            Checkout (lib/razorpay.ts, loaded only on Pay). Development adds 'unsafe-eval' (React refresh) and the
 *            Vercel Analytics debug script.
 *   connect  'self' (academy BFF, investor routes, Vercel Analytics /_vercel/insights), the API origin from
 *            NEXT_PUBLIC_BOND_API_URL (booking, sessions, payments), Razorpay's API/telemetry, and the media bucket
 *            for learner document uploads (presigned POST, services/learner.service.ts).
 *   img      'self' (next/image), data:/blob:, the API origin (blog images served by the API), Unsplash stand-ins and
 *            the S3 media bucket (same hosts as images.remotePatterns), Razorpay's logos.
 *   frame    Razorpay Checkout, Google Maps embeds (www.google.com / maps.google.com), YouTube (no-cookie) in articles.
 *   media    'self' (/video).  font 'self' (next/font self-hosts).  worker 'self' blob: (pdf.js in the investor reader).
 *
 * MEDIA_ORIGINS (optional, recommended): exact https origin(s) of the media bucket / CDN, comma-separated, e.g.
 * https://<bucket>.s3.ap-south-1.amazonaws.com. Without it the build falls back to *.s3.ap-south-1.amazonaws.com
 * (any bucket in that region) and warns: set it in production so uploads can only go to Bond's own bucket.
 */

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])
export const S3_REGION_WILDCARD = 'https://*.s3.ap-south-1.amazonaws.com'

const RAZORPAY = {
  script: ['https://checkout.razorpay.com'],
  frame: ['https://api.razorpay.com', 'https://checkout.razorpay.com'],
  connect: ['https://api.razorpay.com', 'https://lumberjack.razorpay.com'],
  img: ['https://*.razorpay.com'],
}

/**
 * Exact origins only (no wildcard, path, query or credentials); https, or http on a loopback host.
 * @param {string | undefined} value
 * @returns {{ origins: string[], rejected: string[] }}
 */
export function parseOrigins(value) {
  /** @type {string[]} */
  const origins = []
  /** @type {string[]} */
  const rejected = []
  for (const raw of (value ?? '').split(/[\s,]+/).filter(Boolean)) {
    let url
    try {
      url = new URL(raw)
    } catch {
      rejected.push(raw)
      continue
    }
    const secure = url.protocol === 'https:' || (url.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname))
    const exact = !raw.includes('*') && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash && raw.replace(/\/$/, '') === url.origin
    if (!secure || !exact) rejected.push(raw)
    else if (!origins.includes(url.origin)) origins.push(url.origin)
  }
  return { origins, rejected }
}

/**
 * The browser-visible API origin, or '' when the API is called through this site (a relative URL) or is unset.
 * @param {string | undefined} apiUrl
 */
export function apiOrigin(apiUrl) {
  if (!apiUrl || apiUrl.startsWith('/')) return ''
  try {
    return new URL(apiUrl).origin
  } catch {
    return ''
  }
}

/**
 * @param {{ isDev: boolean, apiOrigin: string, mediaOrigins: string[] }} options
 */
export function buildContentSecurityPolicy({ isDev, apiOrigin: api, mediaOrigins }) {
  const media = mediaOrigins.length ? mediaOrigins : [S3_REGION_WILDCARD]
  const list = (/** @type {string[]} */ sources) => [...new Set(sources.filter(Boolean))].join(' ')
  const devMedia = isDev ? ['http://localhost:29000'] : []
  return [
    "default-src 'self'",
    `script-src ${list(["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'", 'https://va.vercel-scripts.com'] : []), ...RAZORPAY.script])}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${list(["'self'", 'data:', 'blob:', api, 'https://images.unsplash.com', ...media, ...devMedia, ...RAZORPAY.img])}`,
    "font-src 'self' data:",
    `connect-src ${list(["'self'", api, ...media, ...devMedia, ...RAZORPAY.connect, ...(isDev ? ['ws:', 'wss:', 'https://va.vercel-scripts.com'] : [])])}`,
    `frame-src ${list([...RAZORPAY.frame, 'https://www.google.com', 'https://maps.google.com', 'https://www.youtube-nocookie.com'])}`,
    "media-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ['upgrade-insecure-requests']),
  ].join('; ')
}

/**
 * @param {{ isDev: boolean, apiUrl?: string, mediaOriginsValue?: string }} options
 * @returns {{ headers: { key: string, value: string }[], warnings: string[] }}
 */
export function securityHeaders({ isDev, apiUrl, mediaOriginsValue }) {
  const { origins, rejected } = parseOrigins(mediaOriginsValue)
  const warnings = []
  if (rejected.length) warnings.push(`MEDIA_ORIGINS: ignored ${rejected.join(', ')} (exact https origins only).`)
  if (!isDev && !origins.length) warnings.push(`MEDIA_ORIGINS is not set: the CSP allows any bucket under ${S3_REGION_WILDCARD}. Set it to the media bucket's origin.`)
  const headers = [
    { key: 'Content-Security-Policy', value: buildContentSecurityPolicy({ isDev, apiOrigin: apiOrigin(apiUrl), mediaOrigins: origins }) },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    // Features the site never uses. Payment, fullscreen and autoplay keep their defaults so Razorpay, Maps and
    // YouTube iframes can still be granted them through their `allow` attributes.
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), usb=(), browsing-topics=()' },
    // Razorpay can open pop-ups (bank / 3-D Secure pages) that talk back to this window.
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
  ]
  // HSTS only on real https deployments; not includeSubDomains/preload, which would bind every subdomain of the
  // domain (an owner decision, see WEBSITE_BUSINESS_DECISIONS_REQUIRED.md).
  if (!isDev) headers.push({ key: 'Strict-Transport-Security', value: 'max-age=31536000' })
  return { headers, warnings }
}
