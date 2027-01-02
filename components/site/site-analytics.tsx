'use client'

import { Analytics } from '@vercel/analytics/next'

/** Addresses that are themselves a secret: a member's card, its QR code, and the links in account e-mails. */
const PRIVATE = /^\/membership\/(card|verify|verify-email|reset-password)(\/|$)/

/** Vercel Analytics, without the private membership pages. */
export function SiteAnalytics() {
  return <Analytics beforeSend={(event) => (PRIVATE.test(new URL(event.url, 'https://site').pathname) ? null : event)} />
}
