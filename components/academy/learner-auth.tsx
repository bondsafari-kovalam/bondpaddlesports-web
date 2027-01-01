'use client'

import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, MailCheck } from 'lucide-react'
import { CheckboxField, DateOfBirthField, Field, TextField, inputClass, isEmail, primaryButton } from '@/components/academy/form-kit'
import { focusRing } from '@/components/locations/primitives'
import { toE164 } from '@/lib/phone'
import { fieldErrors, isUnauthorized, learnerErrorMessage, learnerService } from '@/services/learner.service'
import { safeNext, useLearner } from '@/store/learner.store'
import type { RegisterLearnerBody } from '@/types/learner'

/** Mirrors the API's learner password policy, so most mistakes show before sending. The API still decides. */
export const PASSWORD_MIN = 10
export const PASSWORD_HINT = `At least ${PASSWORD_MIN} characters, with at least 4 different characters. Don’t use your email name.`

export function passwordProblem(password: string, email: string) {
  if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`
  if (new Set(password).size < 4) return 'Use at least 4 different characters.'
  const name = email.split('@')[0]?.toLowerCase()
  if (name && name.length >= 3 && password.toLowerCase().includes(name)) return 'Don’t include your email name in the password.'
  return ''
}

const text = (data: FormData, name: string) => String(data.get(name) ?? '').trim()

export function useFocusFirstError() {
  const formRef = useRef<HTMLFormElement>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (attempt) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.focus()
  }, [attempt])
  return { formRef, focusErrors: () => setAttempt((n) => n + 1) }
}

export function FormError({ children }: { children: ReactNode }) {
  return <p role="alert" tabIndex={-1} className="flex gap-2 rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger outline-none"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />{children}</p>
}

export function Success({ children }: { children: ReactNode }) {
  return <p role="status" className="flex gap-3 rounded-2xl bg-success-soft p-5 text-sm text-success"><CheckCircle2 className="size-5 shrink-0" aria-hidden /><span>{children}</span></p>
}

const never = () => () => {}
/**
 * Off until the page's scripts run: a click (or Enter) before that would let the browser send the form itself, which
 * puts the e-mail and password in the address.
 */
export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  const ready = useSyncExternalStore(never, () => true, () => false)
  return <button type="submit" disabled={busy || !ready} className={`${primaryButton} w-full`}>{busy && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />}{children}</button>
}

export const linkClass = `font-bold text-teal underline-offset-4 hover:underline ${focusRing}`

/** The card the auth pages sit in (same card style as the enrolment form). */
export function AuthCard({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-3xl bg-white p-6 shadow-[0_20px_60px_color-mix(in_srgb,var(--color-ink)_10%,transparent)] sm:p-10">
      <h2 className="font-display text-2xl font-bold sm:text-3xl">{title}</h2>
      {intro && <p className="mt-2 max-w-xl text-sm leading-6 text-slate">{intro}</p>}
      <div className="mt-8">{children}</div>
    </div>
  )
}

/** A password input with a show / hide switch. The label stays "Password", so the field is found by it. */
export function PasswordField({ label, error, hint, ...props }: { label: string; error?: string; hint?: string; name: string; autoComplete: string; maxLength?: number }) {
  const [shown, setShown] = useState(false)
  return (
    <Field label={label} error={error} hint={hint}>
      {(a11y) => (
        <div className="relative">
          <input {...a11y} {...props} type={shown ? 'text' : 'password'} className={`${inputClass} pr-12`} />
          <button
            type="button"
            onClick={() => setShown((value) => !value)}
            aria-pressed={shown}
            aria-label={shown ? 'Hide password' : 'Show password'}
            className={`absolute bottom-0 right-1 flex size-12 items-center justify-center rounded-xl text-slate transition hover:text-ink ${focusRing}`}
          >
            {shown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          </button>
        </div>
      )}
    </Field>
  )
}

/** A numbered part of a longer form (a labelled group; a div, as a fieldset's legend can't be laid out cleanly). */
function FormSection({ step, title, note, children }: { step: number; title: string; note?: string; children: ReactNode }) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id} className="space-y-4 border-t border-line pt-6 first:border-t-0 first:pt-0">
      <div className="flex items-start gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-extrabold text-sand" aria-hidden>{step}</span>
        <div className="min-w-0 pt-0.5">
          <h3 id={id} className="font-display text-base font-bold leading-6 text-ink">{title}</h3>
          {note && <p className="text-xs font-semibold text-slate">{note}</p>}
        </div>
      </div>
      {children}
    </div>
  )
}

// ---- sign in -------------------------------------------------------------------------------------------------------

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter()
  const setProfile = useLearner((state) => state.setProfile)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const { formRef, focusErrors } = useFocusFirstError()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const email = text(data, 'email')
    const password = String(data.get('password') ?? '')
    const e: Record<string, string> = {}
    if (!email) e.email = 'Enter your email address.'
    if (!password) e.password = 'Enter your password.'
    setErrors(e)
    setMessage('')
    if (Object.keys(e).length) return focusErrors()
    setBusy(true)
    try {
      const session = await learnerService.login(email, password, !!data.get('remember'))
      setProfile(session.learner)
      router.replace(safeNext(next))
    } catch (error) {
      setMessage(isUnauthorized(error) ? 'Incorrect email or password.' : learnerErrorMessage(error, 'We couldn’t sign you in. Please try again.'))
      focusErrors()
      setBusy(false)
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-4" aria-busy={busy}>
      {message && <FormError>{message}</FormError>}
      <TextField label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
      <PasswordField label="Password" name="password" autoComplete="current-password" error={errors.password} />
      <CheckboxField name="remember">Keep me signed in on this device for 30 days</CheckboxField>
      <SubmitButton busy={busy}>Sign in</SubmitButton>
      <div className="flex flex-wrap justify-between gap-3 text-sm">
        <a href="/academy/forgot-password" className={linkClass}>Forgot your password?</a>
        <span className="text-slate">New here? <a href={`/academy/register${next ? `?next=${encodeURIComponent(safeNext(next))}` : ''}`} className={linkClass}>Create an account</a></span>
      </div>
    </form>
  )
}

// ---- register ------------------------------------------------------------------------------------------------------

export function RegisterForm({ next }: { next?: string }) {
  const router = useRouter()
  const setProfile = useLearner((state) => state.setProfile)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const { formRef, focusErrors } = useFocusFirstError()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const email = text(data, 'email')
    const password = String(data.get('password') ?? '')
    const fullName = text(data, 'fullName')
    const phoneRaw = text(data, 'phone')
    const dateOfBirth = text(data, 'dateOfBirth')
    const city = text(data, 'city')
    const ecName = text(data, 'emergencyName')
    const ecPhoneRaw = text(data, 'emergencyPhone')
    const phone = phoneRaw ? toE164(phoneRaw) : undefined
    const ecPhone = ecPhoneRaw ? toE164(ecPhoneRaw) : undefined

    const e: Record<string, string> = {}
    if (fullName.length < 2) e.fullName = 'Enter your full name.'
    if (!isEmail(email)) e.email = 'Enter a valid email address.'
    const weak = passwordProblem(password, email)
    if (weak) e.password = weak
    if (phoneRaw && !phone) e.phone = 'Enter a valid phone number with country code, e.g. +91 98765 43210.'
    if (dateOfBirth && dateOfBirth >= new Date().toISOString().slice(0, 10)) e.dateOfBirth = 'Enter a date in the past.'
    if (ecName || ecPhoneRaw) {
      if (ecName.length < 2) e.emergencyName = 'Enter the emergency contact’s name, or leave both fields empty.'
      if (!ecPhone) e.emergencyPhone = 'Enter a valid phone number, or leave both fields empty.'
    }
    setErrors(e)
    setMessage('')
    if (Object.keys(e).length) return focusErrors()

    const body: RegisterLearnerBody = { email, password, fullName }
    if (phone) body.phone = phone
    if (dateOfBirth) body.dateOfBirth = dateOfBirth
    if (city) body.city = city
    if (ecName && ecPhone) body.emergencyContact = { name: ecName, phone: ecPhone }
    if (data.get('marketingOptIn')) body.marketingOptIn = true

    setBusy(true)
    try {
      const session = await learnerService.register(body)
      setProfile(session.learner)
      router.replace(safeNext(next))
    } catch (error) {
      const fields = fieldErrors(error)
      setErrors({
        fullName: fields.fullName ?? '', email: fields.email ?? '', password: fields.password ? `Password ${fields.password}.` : '',
        phone: fields.phone ?? '', dateOfBirth: fields.dateOfBirth ?? '', city: fields.city ?? '',
        emergencyName: fields['emergencyContact.name'] ?? '', emergencyPhone: fields['emergencyContact.phone'] ?? '',
      })
      setMessage(learnerErrorMessage(error, 'We couldn’t create your account. Please try again.'))
      focusErrors()
      setBusy(false)
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-6" aria-busy={busy}>
      {message && <FormError>{message}</FormError>}
      <FormSection step={1} title="Your account">
        <TextField label="Full name" name="fullName" autoComplete="name" maxLength={120} error={errors.fullName || undefined} />
        <TextField label="Email" name="email" type="email" autoComplete="email" maxLength={254} error={errors.email || undefined} />
        <PasswordField label="Password" name="password" autoComplete="new-password" maxLength={256} hint={PASSWORD_HINT} error={errors.password || undefined} />
      </FormSection>
      <FormSection step={2} title="About you" note="Optional">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Phone" name="phone" type="tel" autoComplete="tel" optional error={errors.phone || undefined} />
          <DateOfBirthField label="Date of birth" name="dateOfBirth" optional error={errors.dateOfBirth || undefined} />
        </div>
        <TextField label="City" name="city" autoComplete="address-level2" maxLength={120} optional error={errors.city || undefined} />
      </FormSection>
      <FormSection step={3} title="Emergency contact" note="Optional · you can add it when you enrol">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Name" name="emergencyName" maxLength={120} error={errors.emergencyName || undefined} />
          <TextField label="Phone" name="emergencyPhone" type="tel" error={errors.emergencyPhone || undefined} />
        </div>
      </FormSection>
      <div className="space-y-4 border-t border-line pt-6">
        <CheckboxField name="marketingOptIn">Send me Academy news and course dates by email. <span className="text-slate">Optional; unsubscribe any time.</span></CheckboxField>
        <SubmitButton busy={busy}>Create account</SubmitButton>
        <p className="text-center text-sm text-slate">Already have an account? <a href={`/academy/login${next ? `?next=${encodeURIComponent(safeNext(next))}` : ''}`} className={linkClass}>Sign in</a></p>
      </div>
    </form>
  )
}

// ---- forgot / reset password -----------------------------------------------------------------------------------------

/** Which sign-in the password and e-mail pages belong to: the Academy, or joining a membership (member-auth.tsx). */
export type AuthArea = {
  service: {
    forgotPassword: (email: string) => Promise<{ message: string }>
    resetPassword: (token: string, newPassword: string) => Promise<{ message: string }>
    verifyEmail: (token: string) => Promise<unknown>
  }
  errorMessage: (error: unknown, fallback?: string) => string
  signIn: { href: string; label: string }
  forgotHref: string
  /** Where to go once the e-mail address is verified. */
  verified: ReactNode
  verifyHelp: ReactNode
}

const ACADEMY_AREA: AuthArea = {
  service: learnerService,
  errorMessage: learnerErrorMessage,
  signIn: { href: '/academy/login', label: 'Sign in' },
  forgotHref: '/academy/forgot-password',
  verified: <a href="/account/courses" className={primaryButton}>Go to my courses</a>,
  verifyHelp: <>Signed in? You can send a new link from <a href="/account/courses" className={linkClass}>My courses</a>.</>,
}

export function ForgotPasswordForm({ area = ACADEMY_AREA }: { area?: AuthArea }) {
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [done, setDone] = useState('')
  const [busy, setBusy] = useState(false)
  const { formRef, focusErrors } = useFocusFirstError()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const email = text(new FormData(event.currentTarget), 'email')
    setMessage('')
    if (!isEmail(email)) {
      setError('Enter a valid email address.')
      return focusErrors()
    }
    setError('')
    setBusy(true)
    try {
      setDone((await area.service.forgotPassword(email)).message)
    } catch (failure) {
      setMessage(area.errorMessage(failure))
      focusErrors()
    } finally {
      setBusy(false)
    }
  }

  if (done) return <Success>{done}</Success>
  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-4" aria-busy={busy}>
      {message && <FormError>{message}</FormError>}
      <TextField label="Email" name="email" type="email" autoComplete="email" error={error || undefined} />
      <SubmitButton busy={busy}>Send reset link</SubmitButton>
      <p className="text-sm"><a href={area.signIn.href} className={linkClass}>Back to sign in</a></p>
    </form>
  )
}

const LINK_TOKEN = /^[A-Za-z0-9_-]{43}$/

export function ResetPasswordForm({ token, area = ACADEMY_AREA }: { token?: string; area?: AuthArea }) {
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [done, setDone] = useState('')
  const [busy, setBusy] = useState(false)
  const { formRef, focusErrors } = useFocusFirstError()

  if (!token || !LINK_TOKEN.test(token)) {
    return <FormError>This link is invalid or has expired. <a href={area.forgotHref} className="underline">Ask for a new one.</a></FormError>
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const password = String(new FormData(event.currentTarget).get('newPassword') ?? '')
    setMessage('')
    const weak = passwordProblem(password, '')
    if (weak) {
      setError(weak)
      return focusErrors()
    }
    setError('')
    setBusy(true)
    try {
      setDone((await area.service.resetPassword(token!, password)).message)
    } catch (failure) {
      const fields = fieldErrors(failure)
      if (fields.newPassword) setError(`Password ${fields.newPassword}.`)
      setMessage(area.errorMessage(failure))
      focusErrors()
    } finally {
      setBusy(false)
    }
  }

  if (done) return <div className="space-y-4"><Success>{done}</Success><a href={area.signIn.href} className={primaryButton}>{area.signIn.label}</a></div>
  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-4" aria-busy={busy}>
      {message && <FormError>{message}</FormError>}
      <PasswordField label="New password" name="newPassword" autoComplete="new-password" maxLength={256} hint={PASSWORD_HINT} error={error || undefined} />
      <SubmitButton busy={busy}>Change password</SubmitButton>
    </form>
  )
}

// ---- verify email ----------------------------------------------------------------------------------------------------

export function VerifyEmail({ token, area = ACADEMY_AREA }: { token?: string; area?: AuthArea }) {
  const valid = !!token && LINK_TOKEN.test(token)
  const [state, setState] = useState<'checking' | 'verified' | 'failed'>(valid ? 'checking' : 'failed')
  const [message, setMessage] = useState(valid ? '' : 'This link is invalid or has expired. Ask for a new one.')
  const started = useRef(false)

  useEffect(() => {
    if (!valid || started.current) return
    started.current = true
    area.service.verifyEmail(token!).then(
      () => setState('verified'),
      (error) => {
        setMessage(area.errorMessage(error, 'We couldn’t verify your email. Please try again.'))
        setState('failed')
      },
    )
  }, [token, valid, area])

  if (state === 'checking') return <p className="flex items-center gap-2 text-sm text-slate" role="status"><Loader2 className="size-4 animate-spin" aria-hidden />Checking your link…</p>
  if (state === 'verified') {
    return (
      <div className="space-y-4">
        <p role="status" className="flex gap-3 rounded-2xl bg-success-soft p-5 text-sm text-success"><MailCheck className="size-5 shrink-0" aria-hidden />Your email address is verified.</p>
        {area.verified}
      </div>
    )
  }
  return (
    <div className="space-y-4">
      <FormError>{message}</FormError>
      <p className="text-sm text-slate">{area.verifyHelp}</p>
    </div>
  )
}
