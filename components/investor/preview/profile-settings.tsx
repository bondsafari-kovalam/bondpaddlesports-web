'use client'

import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Check, Eye, EyeOff, Laptop, Loader2, Smartphone } from 'lucide-react'
import { Field, inputClass, isPhone } from '@/components/academy/form-kit'
import { SAMPLE_PROFILE } from '@/lib/investor/mock/reports'
import { Panel, formatDateTime, formatDay } from './preview-ui'

const readOnlyInput = `${inputClass.replace('bg-paper-bright', 'bg-mist')} cursor-default text-slate-strong`
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition hover:bg-ink-soft disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal'

function Saved({ show, children }: { show: boolean; children: ReactNode }) {
  return <p aria-live="polite" className={`inline-flex items-center gap-1.5 text-sm font-semibold text-success transition ${show ? 'opacity-100' : 'opacity-0'}`}>{show && <><Check className="size-4" aria-hidden />{children}</>}</p>
}

function ProfileForm() {
  const [phone, setPhone] = useState(SAMPLE_PROFILE.phone)
  const [organisation, setOrganisation] = useState(SAMPLE_PROFILE.organisation)
  const [error, setError] = useState<string>()
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (phone.trim() && !isPhone(phone.trim())) { setError('Enter a valid phone number, e.g. +91 98470 11223.'); return }
    setError(undefined); setState('saving'); await wait(700); setState('saved'); setTimeout(() => setState('idle'), 2500)
  }
  return (
    <Panel title="Profile" description="Your name and e-mail are managed by Bond Paddle Sports. Contact us to change them.">
      <form onSubmit={submit} noValidate className="grid gap-5 sm:grid-cols-2">
        <Field label="Full name">{(a) => <input {...a} value={SAMPLE_PROFILE.fullName} readOnly className={readOnlyInput} />}</Field>
        <Field label="E-mail (sign-in)">{(a) => <input {...a} value={SAMPLE_PROFILE.email} readOnly className={readOnlyInput} />}</Field>
        <Field label="Phone" error={error}>{(a) => <input {...a} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />}</Field>
        <Field label="Organisation" optional>{(a) => <input {...a} value={organisation} onChange={(e) => setOrganisation(e.target.value)} className={inputClass} />}</Field>
        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <button type="submit" disabled={state === 'saving'} className={button}>{state === 'saving' && <Loader2 className="size-4 animate-spin" aria-hidden />}Save profile</button>
          <Saved show={state === 'saved'}>Profile saved</Saved>
        </div>
      </form>
    </Panel>
  )
}

/** 0–4 from length and character variety; shown as a 4-step meter with words. */
function strength(password: string) {
  let score = 0
  if (password.length >= 10) score++
  if (password.length >= 14) score++
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++
  return score
}
const STRENGTH = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong']

export function PasswordFields({ onValid }: { onValid?: (valid: boolean) => void }) {
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const score = strength(next)
  const mismatch = confirm.length > 0 && confirm !== next
  const valid = score >= 2 && next.length >= 10 && confirm === next
  useEffect(() => { onValid?.(valid) }, [valid, onValid])
  return (
    <>
      <Field label="New password" hint="At least 10 characters. Mix upper- and lower-case letters, numbers and symbols.">
        {(a) => (
          <div className="relative">
            <input {...a} name="new-password" type={show ? 'text' : 'password'} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className={`${inputClass} pr-14`} />
            <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide passwords' : 'Show passwords'} aria-pressed={show} className="absolute right-1.5 top-1/2 mt-1 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate transition hover:text-ink">{show ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}</button>
          </div>
        )}
      </Field>
      {next && (
        <div aria-live="polite">
          <div className="grid grid-cols-4 gap-1.5" aria-hidden>{[1, 2, 3, 4].map((i) => <span key={i} className={`h-1.5 rounded-full ${score >= i ? (score >= 3 ? 'bg-success' : 'bg-sand') : 'bg-mist'}`} />)}</div>
          <p className="mt-1.5 text-xs font-semibold text-slate-strong">Strength: {STRENGTH[score]}</p>
        </div>
      )}
      <Field label="Confirm new password" error={mismatch ? 'The passwords don’t match.' : undefined}>
        {(a) => <input {...a} name="confirm-password" type={show ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />}
      </Field>
    </>
  )
}

function PasswordForm() {
  const [current, setCurrent] = useState('')
  const [valid, setValid] = useState(false)
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [key, setKey] = useState(0)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setState('saving'); await wait(800); setState('saved'); setCurrent(''); setKey((k) => k + 1); setTimeout(() => setState('idle'), 3000)
  }
  return (
    <Panel title="Password" description="Changing your password signs you out on your other devices.">
      <form key={key} onSubmit={submit} noValidate className="max-w-md space-y-5">
        <Field label="Current password">{(a) => <input {...a} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className={inputClass} />}</Field>
        <PasswordFields onValid={setValid} />
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={!current || !valid || state === 'saving'} className={button}>{state === 'saving' && <Loader2 className="size-4 animate-spin" aria-hidden />}Update password</button>
          <Saved show={state === 'saved'}>Password updated</Saved>
        </div>
      </form>
    </Panel>
  )
}

function Toggle({ label, description, defaultChecked }: { label: string; description: string; defaultChecked: boolean }) {
  const [on, setOn] = useState(defaultChecked)
  return (
    <li className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
      <div><p className="text-sm font-semibold">{label}</p><p className="mt-0.5 text-sm text-slate">{description}</p></div>
      <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => setOn((v) => !v)} className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal ${on ? 'bg-teal' : 'bg-slate-light/50'}`}>
        <span className={`absolute left-1 top-1 size-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
      </button>
    </li>
  )
}

export function ProfileSettings() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        <ProfileForm />
        <PasswordForm />
      </div>
      <div className="space-y-6">
        <Panel title="Account">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-slate">Investor since</dt><dd className="font-semibold">{formatDay(SAMPLE_PROFILE.investorSince)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate">Last sign-in</dt><dd className="text-right font-semibold">{formatDateTime(SAMPLE_PROFILE.lastSignIn)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate">Access</dt><dd className="font-semibold">Investor · read-only</dd></div>
          </dl>
        </Panel>
        <Panel title="E-mail notifications">
          <ul className="divide-y divide-line">
            <Toggle label="New reports" description="When a report or document is shared with you." defaultChecked />
            <Toggle label="Monthly summary" description="A short e-mail with the month’s headline figures." defaultChecked />
            <Toggle label="Announcements" description="Company news and investor calls." defaultChecked />
            <Toggle label="Security alerts" description="New sign-ins and password changes." defaultChecked />
          </ul>
        </Panel>
        <Panel title="Signed-in devices">
          <ul className="space-y-4">
            {SAMPLE_PROFILE.devices.map((d) => {
              const Icon = d.name.includes('iPhone') ? Smartphone : Laptop
              return (
                <li key={d.id} className="flex items-start gap-3">
                  <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-mist text-slate-strong"><Icon className="size-4" /></span>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-semibold">{d.name}{d.current && <span className="ml-2 rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-success">This device</span>}</p>
                    <p className="text-xs text-slate">{d.place} · {d.lastActive}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </Panel>
      </div>
    </div>
  )
}
