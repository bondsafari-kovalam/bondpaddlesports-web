/**
 * The public address of this website (NEXT_PUBLIC_SITE_URL): canonical URLs, Open Graph, sitemap and robots.txt
 * are built from it, so a wrong value is published to search engines and social previews (W-001).
 *
 * Plain ESM so next.config.mjs can import it: the build checks it before anything is rendered.
 *
 *   development (next dev, tests)  unset → http://localhost:3000
 *   production build (next build)   required; an absolute origin, https — or plain http on a loopback host, so a
 *                                   local `next build && next start` still works when the variable says so
 *   Vercel production deployment    https on a public host only (VERCEL_ENV=production)
 */

export const DEV_SITE_URL = 'http://localhost:3000'

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/**
 * @param {{ value?: string, nodeEnv?: string, vercelEnv?: string }} input
 * @returns {string} the origin, without a trailing slash
 */
export function resolveSiteUrl({ value, nodeEnv, vercelEnv }) {
  const raw = value?.trim()
  if (!raw) {
    if (nodeEnv !== 'production') return DEV_SITE_URL
    throw new Error('NEXT_PUBLIC_SITE_URL is not set. Set it to the website’s public https address (e.g. https://<domain>) before building for production.')
  }
  let url
  try {
    url = new URL(raw)
  } catch {
    throw new Error(`NEXT_PUBLIC_SITE_URL is not a valid absolute URL: "${raw}".`)
  }
  const isOrigin = (url.pathname === '/' || url.pathname === '') && !url.search && !url.hash && !url.username && !url.password
  if (!isOrigin) throw new Error(`NEXT_PUBLIC_SITE_URL must be an origin only (scheme and host, no path, query or credentials): "${raw}".`)
  const loopback = LOOPBACK_HOSTS.has(url.hostname)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) {
    throw new Error(`NEXT_PUBLIC_SITE_URL must use https (plain http is accepted only for localhost): "${raw}".`)
  }
  if (vercelEnv === 'production' && loopback) {
    throw new Error(`NEXT_PUBLIC_SITE_URL points to ${url.hostname} in a Vercel production deployment. Set it to the public domain.`)
  }
  return url.origin
}
