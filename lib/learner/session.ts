import 'server-only'
import type { NextResponse } from 'next/server'

/**
 * The API session token lives only in an HttpOnly cookie: page scripts can't read it, and it's sent only to the
 * website's own proxy for that area (Path), which adds it to API calls as `Authorization: Bearer`.
 * The Academy and membership sign-ins are kept apart, so neither signs the other in or out.
 */
export type SessionCookie = { name: string; path: string }
export const ACADEMY_SESSION: SessionCookie = { name: 'bond_learner_session', path: '/api/academy' }
export const MEMBERSHIP_SESSION: SessionCookie = { name: 'bond_member_session', path: '/api/membership' }

const TOKEN = /^[A-Za-z0-9_-]{20,128}$/

/** The token from the cookie value, if it has the API's token shape. */
export function readToken(value: string | undefined) {
  return value && TOKEN.test(value) ? value : undefined
}

export function setSessionCookie(response: NextResponse, cookie: SessionCookie, token: string, expiresAt: string) {
  const seconds = Math.floor((Date.parse(expiresAt) - Date.now()) / 1000)
  response.cookies.set(cookie.name, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: cookie.path,
    maxAge: Number.isFinite(seconds) && seconds > 0 ? seconds : 60 * 60 * 12,
    priority: 'high',
  })
}

export function clearSessionCookie(response: NextResponse, cookie: SessionCookie) {
  response.cookies.set(cookie.name, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: cookie.path,
    maxAge: 0,
  })
}
