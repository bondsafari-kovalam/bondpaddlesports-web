import 'server-only'
import type { NextResponse } from 'next/server'

/**
 * The learner's API session token lives only in this HttpOnly cookie: page scripts can't read it, and it's sent only
 * to the website's own /api/academy proxy (Path), which adds it to API calls as `Authorization: Bearer`.
 */
export const LEARNER_COOKIE = 'bond_learner_session'
export const LEARNER_COOKIE_PATH = '/api/academy'

const TOKEN = /^[A-Za-z0-9_-]{20,128}$/

/** The token from the cookie value, if it has the API's token shape. */
export function readToken(value: string | undefined) {
  return value && TOKEN.test(value) ? value : undefined
}

export function setSessionCookie(response: NextResponse, token: string, expiresAt: string) {
  const seconds = Math.floor((Date.parse(expiresAt) - Date.now()) / 1000)
  response.cookies.set(LEARNER_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: LEARNER_COOKIE_PATH,
    maxAge: Number.isFinite(seconds) && seconds > 0 ? seconds : 60 * 60 * 12,
    priority: 'high',
  })
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(LEARNER_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: LEARNER_COOKIE_PATH,
    maxAge: 0,
  })
}
