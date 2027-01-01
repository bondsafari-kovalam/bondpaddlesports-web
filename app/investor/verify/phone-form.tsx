'use client'

import { useActionState, useEffect, useState } from 'react'
import { AlertCircle, ArrowRight, Loader2, MessageSquareText } from 'lucide-react'
import { Field, inputClass, primaryButton } from '@/components/academy/form-kit'
import { focusRing } from '@/components/locations/primitives'
import { phoneStep, type PhoneState } from '../actions'

const linkButton = `rounded text-sm font-semibold text-teal underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:text-slate disabled:no-underline ${focusRing}`

/** Seconds until `at` (epoch ms), ticking every second; 0 once passed. */
function useSecondsUntil(at: number | undefined) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!at) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [at])
  return at ? Math.max(0, Math.ceil((at - now) / 1000)) : 0
}

function ErrorLine({ message }: { message?: string }) {
  if (!message) return null
  return <p role="alert" className="flex gap-2 rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />{message}</p>
}

/**
 * Name + mobile number, then the 6-digit code when the API asks for one. A number this browser confirmed before goes
 * straight to the dashboard. Every check happens in the API; this form only collects the input.
 */
export function PhoneForm() {
  const [state, action, pending] = useActionState<PhoneState, FormData>(phoneStep, undefined)
  const wait = useSecondsUntil(state?.step === 'code' ? state.resendAt : undefined)
  const carry = (
    <>
      <input type="hidden" name="fullName" value={state?.fullName ?? ''} />
      <input type="hidden" name="phone" value={state?.phone ?? ''} />
    </>
  )

  if (state?.step === 'code') {
    return (
      <div className="space-y-5">
        <p className="flex gap-3 rounded-xl bg-sand-soft p-3 text-sm text-ink"><MessageSquareText className="mt-0.5 size-4 shrink-0 text-teal-strong" aria-hidden /><span>We sent a 6-digit code to <strong className="tabular-nums">{state.sentTo}</strong>. It expires in 5 minutes.</span></p>
        {state.devCode ? (
          <p role="note" className="rounded-xl border border-dashed border-sand-ink bg-paper-bright p-3 text-sm text-sand-ink">
            <strong>Testing mode</strong> (no SMS service yet): your code is{' '}
            <strong className="font-mono text-base tracking-widest tabular-nums">{state.devCode}</strong>
          </p>
        ) : null}
        <form action={action} noValidate className="space-y-5">
          <ErrorLine message={state.error} />
          <input type="hidden" name="intent" value="verify" />
          {carry}
          <Field label="6-digit code" error={state.fieldErrors?.code}>
            {(a11y) => <input {...a11y} key={state.resendAt} name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus className={`${inputClass} text-center text-lg tracking-[0.5em] tabular-nums`} />}
          </Field>
          <button type="submit" disabled={pending} className={`${primaryButton} w-full`}>
            {pending ? <><Loader2 className="mr-2 size-4 animate-spin" aria-hidden />Checking…</> : <>Confirm and continue<ArrowRight className="ml-2 size-4" aria-hidden /></>}
          </button>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <form action={action}>
            <input type="hidden" name="intent" value="resend" />
            {carry}
            <button type="submit" disabled={pending || wait > 0} className={linkButton}>{wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}</button>
          </form>
          <form action={action}>
            <input type="hidden" name="intent" value="change" />
            {carry}
            <button type="submit" disabled={pending} className={linkButton}>Change number</button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <form action={action} noValidate className="space-y-5">
      <ErrorLine message={state?.error} />
      <input type="hidden" name="intent" value="start" />
      <Field label="Your name" error={state?.fieldErrors?.fullName}>
        {(a11y) => <input {...a11y} name="fullName" type="text" autoComplete="name" maxLength={120} defaultValue={state?.fullName} required autoFocus className={inputClass} />}
      </Field>
      <Field label="Mobile number" hint="Indian numbers can be entered without +91." error={state?.fieldErrors?.phone}>
        {(a11y) => <input {...a11y} name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={24} defaultValue={state?.phone} placeholder="98470 11223" required className={inputClass} />}
      </Field>
      <button type="submit" disabled={pending} className={`${primaryButton} w-full`}>
        {pending ? <><Loader2 className="mr-2 size-4 animate-spin" aria-hidden />Checking…</> : <>Continue<ArrowRight className="ml-2 size-4" aria-hidden /></>}
      </button>
    </form>
  )
}
