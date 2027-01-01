'use client'

import { useSyncExternalStore, useState, type FormEvent } from 'react'
import { CheckboxField, TextField, isEmail, primaryButton } from '@/components/academy/form-kit'
import { ForgotPasswordForm, FormError, PASSWORD_HINT, PasswordField, ResetPasswordForm, SubmitButton, VerifyEmail, linkClass, passwordProblem, useFocusFirstError, type AuthArea } from '@/components/academy/learner-auth'
import { focusRing } from '@/components/locations/primitives'
import { rememberedJoin } from '@/lib/membership-join'
import { toE164 } from '@/lib/phone'
import { fieldErrors, isUnauthorized } from '@/services/learner.service'
import { hasCode, memberErrorMessage, memberService } from '@/services/member.service'
import type { MemberAccount } from '@/types/membership'

export const PHONE_ERROR = 'Enter a valid phone number, e.g. 98765 43210 or +44 20 7946 0000.'
const text = (data: FormData, name: string) => String(data.get(name) ?? '').trim()

/** Step 1 of joining: a new account, or signing in to one (an Academy account works too). */
export function JoinAccount({ onSignedIn }: { onSignedIn: (account: MemberAccount) => void }) {
  const [mode, setMode] = useState<'new' | 'existing'>('new')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  const [known, setKnown] = useState(false)
  const [busy, setBusy] = useState(false)
  const { formRef, focusErrors } = useFocusFirstError()

  function switchTo(next: 'new' | 'existing') {
    setMode(next)
    setErrors({})
    setMessage('')
    setKnown(false)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const password = String(data.get('password') ?? '')
    const fullName = text(data, 'fullName')
    const phone = toE164(text(data, 'phone'))
    const e: Record<string, string> = {}
    if (!isEmail(email.trim())) e.email = 'Enter a valid email address.'
    if (mode === 'existing') {
      if (!password) e.password = 'Enter your password.'
    } else {
      if (fullName.length < 2) e.fullName = 'Enter your full name.'
      if (!phone) e.phone = PHONE_ERROR
      const weak = passwordProblem(password, email.trim())
      if (weak) e.password = weak
    }
    setErrors(e)
    setMessage('')
    setKnown(false)
    if (Object.keys(e).length) return focusErrors()
    setBusy(true)
    try {
      const session = mode === 'existing'
        ? await memberService.login(email.trim(), password)
        : await memberService.register({ email: email.trim(), password, fullName, phone: phone!, ...(data.get('marketingOptIn') ? { marketingOptIn: true } : {}) })
      onSignedIn(session.account)
    } catch (error) {
      const fields = fieldErrors(error)
      setErrors({ fullName: fields.fullName ?? '', email: fields.email ?? '', phone: fields.phone ?? '', password: fields.password ? `Password ${fields.password}.` : '' })
      setKnown(hasCode(error, 'EMAIL_ALREADY_REGISTERED'))
      setMessage(isUnauthorized(error) ? 'Incorrect email or password.' : memberErrorMessage(error, mode === 'new' ? 'We couldn’t create your account. Please try again.' : 'We couldn’t sign you in. Please try again.'))
      focusErrors()
      setBusy(false)
    }
  }

  const tab = (value: 'new' | 'existing', label: string) => (
    <button type="button" aria-pressed={mode === value} disabled={busy} onClick={() => switchTo(value)} className={`min-h-11 rounded-full px-3 text-sm font-semibold transition ${mode === value ? 'bg-ink text-white' : 'text-slate-strong hover:text-ink'} ${focusRing}`}>{label}</button>
  )

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-5" aria-busy={busy}>
      <div role="group" aria-label="Account" className="grid grid-cols-2 gap-1 rounded-full bg-mist p-1">{tab('new', 'Create account')}{tab('existing', 'I have an account')}</div>
      {message && (known ? (
        <FormError><span>You already have an account with this email. <button type="button" onClick={() => switchTo('existing')} className="underline">Sign in instead</button></span></FormError>
      ) : <FormError>{message}</FormError>)}
      {mode === 'new' && <TextField key="fullName" label="Full name" name="fullName" autoComplete="name" maxLength={120} error={errors.fullName || undefined} />}
      <TextField label="Email" name="email" type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} error={errors.email || undefined} hint={mode === 'new' ? 'We send a confirmation link and your membership card here.' : 'A Bond Safari Academy account works here too.'} />
      {mode === 'new' && <TextField key="phone" label="Mobile number" name="phone" type="tel" autoComplete="tel" maxLength={24} error={errors.phone || undefined} />}
      <PasswordField key={mode} label="Password" name="password" autoComplete={mode === 'new' ? 'new-password' : 'current-password'} maxLength={256} hint={mode === 'new' ? PASSWORD_HINT : undefined} error={errors.password || undefined} />
      {mode === 'new' && <CheckboxField name="marketingOptIn">Send me member news and offers by email. <span className="text-slate">Optional.</span></CheckboxField>}
      <SubmitButton busy={busy}>{mode === 'new' ? 'Create account' : 'Sign in'}</SubmitButton>
      {mode === 'existing' && <p className="text-sm"><a href="/membership/forgot-password" className={linkClass}>Forgot your password?</a></p>}
    </form>
  )
}

// ---- pages opened from the e-mails ------------------------------------------------------------------------------------

const subscribe = () => () => {}
/** Back to the plan being joined, when this browser knows it; otherwise to the plans. */
function ContinueJoining() {
  const href = useSyncExternalStore(subscribe, rememberedJoin, () => null)
  return <a href={href ?? '/membership#plans'} className={primaryButton}>{href ? 'Continue joining' : 'Choose a membership'}</a>
}

const AREA: AuthArea = {
  service: memberService,
  errorMessage: memberErrorMessage,
  signIn: { href: '/membership#plans', label: 'Continue to membership' },
  forgotHref: '/membership/forgot-password',
  verified: <ContinueJoining />,
  verifyHelp: <>Choose your membership again and sign in: you can send a new link from there. <a href="/membership#plans" className={linkClass}>See memberships</a></>,
}


export const MemberForgotPassword = () => <ForgotPasswordForm area={AREA} />
export const MemberResetPassword = ({ token }: { token?: string }) => <ResetPasswordForm token={token} area={AREA} />
export const MemberVerifyEmail = ({ token }: { token?: string }) => <VerifyEmail token={token} area={AREA} />
