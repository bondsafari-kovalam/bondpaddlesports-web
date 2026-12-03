'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, CheckCircle2, Loader2, MailCheck } from 'lucide-react'
import { Field, inputClass, isEmail, primaryButton } from '@/components/academy/form-kit'
import { PasswordFields } from './profile-settings'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const RESEND_SECONDS = 30

/** "a•••••@example.com": shows where the link went without repeating the whole address. */
const mask = (email: string) => email.replace(/^(.)(.*)(@.*)$/, (_, first: string, rest: string, domain: string) => `${first}${'•'.repeat(Math.min(rest.length, 6))}${domain}`)

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string>()
  const [state, setState] = useState<'form' | 'sending' | 'sent'>('form')
  const [countdown, setCountdown] = useState(0)

  useEffect(() => {
    if (countdown <= 0) return
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [countdown])

  const send = async (event?: FormEvent) => {
    event?.preventDefault()
    if (!isEmail(email.trim())) { setError('Enter the e-mail address you sign in with.'); return }
    setError(undefined); setState('sending'); await wait(1000); setState('sent'); setCountdown(RESEND_SECONDS)
  }

  if (state === 'sent') {
    return (
      <div className="text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-success-soft text-success"><MailCheck className="size-7" aria-hidden /></span>
        <p className="mt-4 font-display text-lg font-bold" role="status">Check your inbox</p>
        <p className="mt-1 text-sm leading-6 text-slate">If an investor account uses <strong className="text-ink">{mask(email.trim())}</strong>, we’ve sent a link to choose a new password. It expires in 1 hour.</p>
        <div className="mt-6 space-y-3">
          <a href="/investor/reset-password" className={`${primaryButton} w-full`}>Preview the reset step<ArrowRight className="ml-2 size-4" aria-hidden /></a>
          <button type="button" disabled={countdown > 0} onClick={() => void send()} className="text-sm font-semibold text-teal underline-offset-4 hover:underline disabled:text-slate disabled:no-underline">
            {countdown > 0 ? `Resend link in ${countdown}s` : 'Didn’t get it? Resend link'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={send} noValidate className="space-y-5">
      <Field label="E-mail" error={error}>
        {(a) => <input {...a} type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />}
      </Field>
      <button type="submit" disabled={state === 'sending'} className={`${primaryButton} w-full`}>
        {state === 'sending' ? <><Loader2 className="mr-2 size-4 animate-spin" aria-hidden />Sending…</> : <>Send reset link<ArrowRight className="ml-2 size-4" aria-hidden /></>}
      </button>
      <p className="text-center text-sm text-slate">Remembered it? <a href="/investor/login" className="font-semibold text-teal underline-offset-4 hover:underline">Sign in</a></p>
    </form>
  )
}

export function ResetPasswordForm() {
  const [valid, setValid] = useState(false)
  const [state, setState] = useState<'form' | 'saving' | 'done'>('form')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!valid) return
    setState('saving'); await wait(900); setState('done')
  }
  if (state === 'done') {
    return (
      <div className="text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-success-soft text-success"><CheckCircle2 className="size-7" aria-hidden /></span>
        <p className="mt-4 font-display text-lg font-bold" role="status">Password updated</p>
        <p className="mt-1 text-sm text-slate">You can now sign in with your new password.</p>
        <a href="/investor/login" className={`${primaryButton} mt-6 w-full`}>Go to sign in<ArrowRight className="ml-2 size-4" aria-hidden /></a>
      </div>
    )
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <PasswordFields onValid={setValid} />
      <button type="submit" disabled={!valid || state === 'saving'} className={`${primaryButton} w-full`}>
        {state === 'saving' ? <><Loader2 className="mr-2 size-4 animate-spin" aria-hidden />Saving…</> : 'Set new password'}
      </button>
    </form>
  )
}
