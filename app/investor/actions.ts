'use server'

import { redirect } from 'next/navigation'
import { portalApi } from '@/lib/investor/api'
import { InvestorApiError, normaliseMobile, signInMessage, type SessionInfo, type SignInResult, type StartResult, type VerifyResult } from '@/lib/investor/portal'
import { clearDeviceCookie, clearSessionCookie, deviceToken, sessionToken, setDeviceCookie, setSessionCookie } from '@/lib/investor/session'

/*
 * Server Actions: Next.js rejects calls whose Origin doesn't match the host, which covers CSRF for these forms; the
 * cookies are also SameSite=Strict. Every check (password, number, code, limits) happens in the Bond API.
 */

export type LoginState = { error?: string; fieldErrors?: { userId?: string; password?: string }; userId?: string } | undefined

/** Step 1: the shared user ID and password → a pending sign-in, then the name + number step. */
export async function login(_state: LoginState, formData: FormData): Promise<LoginState> {
  const userId = String(formData.get('userId') ?? '').trim()
  const password = String(formData.get('password') ?? '')

  const fieldErrors: NonNullable<LoginState>['fieldErrors'] = {}
  if (!userId) fieldErrors.userId = 'Enter the user ID.'
  else if (userId.length > 100) fieldErrors.userId = 'That user ID is too long.'
  if (!password) fieldErrors.password = 'Enter the password.'
  else if (password.length > 256) fieldErrors.password = 'That password is too long.'
  if (fieldErrors.userId || fieldErrors.password) return { fieldErrors, userId }

  try {
    const { data } = await portalApi<SignInResult>('/sign-in', { method: 'POST', body: { userId, password } })
    await setSessionCookie(data.token, data.expiresAt)
  } catch (error) {
    return { error: signInMessage(error), userId }
  }
  redirect('/investor/verify')
}

export type PhoneState =
  | {
      step: 'details' | 'code'
      fullName: string
      phone: string
      /** Where the code went, masked. */
      sentTo?: string
      /** Epoch ms after which another code may be requested. */
      resendAt?: number
      /** Development only: the code, when the API returns it because no SMS provider is set up yet. */
      devCode?: string
      error?: string
      fieldErrors?: { fullName?: string; phone?: string; code?: string }
    }
  | undefined

/**
 * Step 2: name + mobile number, then the SMS code when the API asks for one. One action for the whole step, chosen
 * by the submit button's `intent`: `start` (or `resend`) sends name + number, `verify` sends the code, `change` goes
 * back to the number.
 */
export async function phoneStep(state: PhoneState, formData: FormData): Promise<PhoneState> {
  const token = await sessionToken()
  if (!token) redirect('/investor/login')

  const intent = String(formData.get('intent') ?? 'start')
  const fullName = String(formData.get('fullName') ?? state?.fullName ?? '').trim().replace(/\s+/g, ' ')
  const phoneInput = String(formData.get('phone') ?? state?.phone ?? '').trim()
  const base = { fullName, phone: phoneInput }

  if (intent === 'change') return { step: 'details', ...base }

  if (intent === 'verify') {
    const code = String(formData.get('code') ?? '').replace(/\s/g, '')
    const codeState = { ...base, step: 'code' as const, sentTo: state?.sentTo, resendAt: state?.resendAt, devCode: state?.devCode }
    if (!/^\d{6}$/.test(code)) return { ...codeState, fieldErrors: { code: 'Enter the 6-digit code from the text message.' } }
    try {
      const { data } = await portalApi<VerifyResult>('/phone/verify', { method: 'POST', token, body: { code } })
      await setDeviceCookie(data.deviceToken, data.deviceExpiresAt)
      await refreshSessionCookie(token)
    } catch (error) {
      if (await signedOut(error)) redirect('/investor/login')
      return { ...codeState, error: signInMessage(error) }
    }
    redirect('/investor/dashboard')
  }

  // start / resend
  const fieldErrors: NonNullable<PhoneState>['fieldErrors'] = {}
  if (!fullName) fieldErrors.fullName = 'Enter your name.'
  else if (fullName.length > 120) fieldErrors.fullName = 'That name is too long.'
  const phone = normaliseMobile(phoneInput)
  if (!phoneInput) fieldErrors.phone = 'Enter your mobile number.'
  else if (!phone) fieldErrors.phone = 'Enter a valid mobile number, e.g. 98470 11223 or +44 7700 900123.'
  if (fieldErrors.fullName || fieldErrors.phone || !phone) return { step: 'details', ...base, fieldErrors }

  let result: StartResult
  try {
    ;({ data: result } = await portalApi<StartResult>('/phone/start', {
      method: 'POST',
      token,
      body: { fullName, phone, deviceToken: await deviceToken() },
    }))
  } catch (error) {
    if (await signedOut(error)) redirect('/investor/login')
    // A resend inside the cooldown keeps the code step open, with the wait.
    const step = intent === 'resend' ? 'code' : 'details'
    return { step, ...base, sentTo: state?.sentTo, resendAt: state?.resendAt, devCode: state?.devCode, error: signInMessage(error) }
  }

  if (result.status === 'verified') {
    await refreshSessionCookie(token)
    redirect('/investor/dashboard')
  }
  return {
    step: 'code',
    ...base,
    sentTo: result.phone,
    resendAt: Date.now() + result.resendAfterSeconds * 1000,
    ...(result.devCode ? { devCode: result.devCode } : {}),
  }
}

/** A confirmed sign-in lasts longer than a pending one: give the cookie the new lifetime. */
async function refreshSessionCookie(token: string) {
  const { data } = await portalApi<SessionInfo>('/session', { token })
  await setSessionCookie(token, data.expiresAt)
}

/** The pending sign-in ended (expired, signed out): clear the cookie so the visitor starts again. */
async function signedOut(error: unknown) {
  if (error instanceof InvestorApiError && (error.status === 401 || error.code === 'OTP_REQUIRED')) {
    await clearSessionCookie()
    return true
  }
  return false
}

/** Ends the sign-in in the API, then clears the cookie. This browser still skips the SMS code for its number. */
export async function logout() {
  const token = await sessionToken()
  if (token) await portalApi('/sign-out', { method: 'POST', token }).catch(() => undefined)
  await clearSessionCookie()
  redirect('/investor/login')
}

/** Forget this browser: the next sign-in here needs an SMS code again. */
export async function forgetDevice() {
  await clearDeviceCookie()
  redirect('/investor/profile?device=forgotten')
}
