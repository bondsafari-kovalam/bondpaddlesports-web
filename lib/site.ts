import { resolveSiteUrl } from './site-url.mjs'

// NEXT_PUBLIC_SITE_URL drives canonical URLs, Open Graph and the sitemap. A production build without a valid value
// fails (lib/site-url.mjs, also checked by next.config.mjs); only development falls back to localhost.
export const SITE_URL = resolveSiteUrl({ value: process.env.NEXT_PUBLIC_SITE_URL, nodeEnv: process.env.NODE_ENV, vercelEnv: process.env.VERCEL_ENV })

export const SITE_NAME = 'Bond Safari Paddle Sports'

export const ROUTES = {
  home: '/',
  locations: '/locations',
  safety: '/safety-responsible-tourism',
  academy: '/academy',
  membership: '/membership',
  seasonPass: '/membership#season-pass',
  activities: '/activities',
  groups: '/groups-corporate',
  gallery: '/gallery-reviews',
  book: '/book',
  contact: '/contact',
}

export const IS_DEV = process.env.NODE_ENV !== 'production'

/**
 * Official contact channels. Leave undefined until verified by Bond; the UI only renders tel:,
 * mailto: or WhatsApp links for values that are set here.
 */
export const CONTACT: { phone?: string; email?: string; whatsapp?: string } = {
  phone: '+91 84484 48846',
  email: 'enquiry@bondsafarikovalam.com',
  whatsapp: '+91 84484 48846',
}

/**
 * Official Bond Safari social profiles, as full URLs (e.g. 'https://www.instagram.com/<handle>/').
 * Leave undefined until Bond confirms the account; the footer shows those icons as not yet linked.
 */
export const SOCIAL: { instagram?: string; facebook?: string; youtube?: string } = {
  instagram: 'https://www.instagram.com/muziris_by_bondsafari/',
  facebook: 'https://www.facebook.com/share/1Q3N7VagyR/',
  youtube: 'https://www.youtube.com/@bondsafaripaddlesports',
}
