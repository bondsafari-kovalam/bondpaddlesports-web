import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { portalApi } from './api'
import { InvestorApiError, OPAQUE_TOKEN, type PortalPerson, type SessionInfo } from './portal'

/**
 * Investor portal sign-in, enforced by the Bond API (/api/v1/investor-portal). Two HttpOnly cookies, scoped to
 * /investor, never readable by page scripts:
 *
 *   bond_investor_session  the API session token. Pending after the shared user ID/password (it can only confirm a
 *                          mobile number, 15 minutes); confirmed once the number is confirmed (8 hours).
 *   bond_investor_device   "this browser confirmed this number": sent back on the next sign-in, so a known number
 *                          skips the SMS code here (90 days). Kept on sign-out.
 *
 * Every protected page and route asks the API about the session; nothing here trusts the cookie alone.
 */
export const SESSION_COOKIE = 'bond_investor_session'
export const DEVICE_COOKIE = 'bond_investor_device'

export type InvestorState =
  | { kind: 'signed_out' }
  /** Shared login passed; name + mobile number not confirmed yet. */
  | { kind: 'needs_phone'; token: string }
  | { kind: 'signed_in'; token: string; person: PortalPerson; expiresAt: string }
  /** The API could not answer (not configured, down): show a notice rather than a sign-in loop. */
  | { kind: 'unavailable' }

/** The current sign-in, asked of the API once per request. */
export const getInvestorState = cache(async (): Promise<InvestorState> => {
  const token = await sessionToken()
  if (!token) return { kind: 'signed_out' }
  try {
    const { data } = await portalApi<SessionInfo>('/session', { token })
    if (data.verified && data.person) return { kind: 'signed_in', token, person: data.person, expiresAt: data.expiresAt }
    return { kind: 'needs_phone', token }
  } catch (error) {
    if (error instanceof InvestorApiError && error.status === 401) return { kind: 'signed_out' }
    return { kind: 'unavailable' }
  }
})

export async function sessionToken(): Promise<string | undefined> {
  const value = (await cookies()).get(SESSION_COOKIE)?.value
  return value && OPAQUE_TOKEN.test(value) ? value : undefined
}

export async function deviceToken(): Promise<string | undefined> {
  const value = (await cookies()).get(DEVICE_COOKIE)?.value
  return value && OPAQUE_TOKEN.test(value) ? value : undefined
}

/** The confirmed sign-in, or null. */
export async function getInvestorSession() {
  const state = await getInvestorState()
  return state.kind === 'signed_in' ? state : null
}

/** For protected pages: the confirmed sign-in, or a redirect to the step still missing. */
export async function requireInvestorSession() {
  const state = await getInvestorState()
  if (state.kind === 'signed_in') return state
  redirect(state.kind === 'needs_phone' ? '/investor/verify' : '/investor/login')
}

const cookieOptions = (expiresAt: string) => {
  const maxAge = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000))
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    // Scoped to the portal, so the cookies aren't sent with requests to the public site.
    path: '/investor',
    maxAge,
    priority: 'high' as const,
  }
}

export async function setSessionCookie(token: string, expiresAt: string) {
  ;(await cookies()).set(SESSION_COOKIE, token, cookieOptions(expiresAt))
}

export async function clearSessionCookie() {
  ;(await cookies()).set(SESSION_COOKIE, '', { ...cookieOptions(new Date().toISOString()), maxAge: 0 })
}

export async function setDeviceCookie(token: string, expiresAt: string) {
  ;(await cookies()).set(DEVICE_COOKIE, token, cookieOptions(expiresAt))
}

export async function clearDeviceCookie() {
  ;(await cookies()).set(DEVICE_COOKIE, '', { ...cookieOptions(new Date().toISOString()), maxAge: 0 })
}
