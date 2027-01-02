'use client'

import { createContext, useContext, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { AlertCircle, Bell, CheckCircle2, Loader2, X } from 'lucide-react'
import { SpamTrap } from '@/components/academy/form-kit'
import { focusRing } from '@/components/locations/primitives'
import { toE164 } from '@/lib/phone'
import { enquiryService } from '@/services/enquiry.service'
import { SPAM_TRAP_FIELD, trapValue } from '@/lib/spam-trap'

/** `event` completes “We’ll message you when {name} …”, e.g. “opens for enrolment” for courses. */
type Target = { name: string; slug: string; event?: string; title?: string }
type ContactMethod = 'email' | 'whatsapp'

const NotifyMeContext = createContext<(target: Target) => void>(() => {})

export function NotifyMeProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<Target | null>(null)
  return (
    <NotifyMeContext.Provider value={setTarget}>
      {children}
      {target && <NotifyMeDialog key={target.slug} target={target} onClose={() => setTarget(null)} />}
    </NotifyMeContext.Provider>
  )
}

export function NotifyMeButton({ name, slug, event, title, label = 'Notify me', variant = 'outline', className = '' }: Target & { label?: string; variant?: 'outline' | 'solid' | 'ink' | 'text' | 'onDark'; className?: string }) {
  const open = useContext(NotifyMeContext)
  const styles = {
    solid: 'rounded-full bg-sand px-5 py-3 text-sm font-semibold text-ink hover:bg-white',
    ink: 'rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white hover:bg-ink-soft',
    outline: 'rounded-full border border-ink/20 px-4 py-2.5 text-sm font-semibold text-ink hover:border-ink hover:bg-ink hover:text-white',
    text: 'text-sm font-bold text-teal hover:text-ink',
    onDark: 'rounded-full px-2 py-1 text-sm font-bold text-teal-pale hover:text-white',
  }[variant]
  return (
    <button type="button" onClick={() => open({ name, slug, event, title })} className={`inline-flex items-center justify-center gap-2 transition ${styles} ${focusRing} ${className}`} aria-label={`${label}: ${name}`}>
      <Bell className="size-4" aria-hidden /> {label}
    </button>
  )
}

function NotifyMeDialog({ target, onClose }: { target: Target; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [method, setMethod] = useState<ContactMethod>('whatsapp')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [state, setState] = useState<'idle' | 'sending' | 'saved' | 'error'>('idle')
  const [failure, setFailure] = useState('')
  const [reference, setReference] = useState('')
  // Synchronous guard so a fast double-click can't send twice before the button re-renders disabled.
  const inFlight = useRef(false)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  /** POST /enquiries/notify-me. The mobile number (as E.164) is always collected; the e-mail only when chosen. */
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current) return
    const data = new FormData(event.currentTarget)
    const email = String(data.get('email') ?? '').trim()
    const name = String(data.get('name') ?? '').trim()
    const phone = toE164(String(data.get('phone') ?? ''))
    const next: Record<string, string> = {}
    if (method === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'Enter a valid email address.'
    if (!phone) next.phone = 'Enter a valid mobile number, including country code if outside India.'
    if (name.length > 120) next.name = 'Keep your name under 120 characters.'
    if (!data.get('consent')) next.consent = 'Please confirm you would like to be notified.'
    setErrors(next)
    if (Object.keys(next).length) return

    inFlight.current = true
    setState('sending')
    const result = await enquiryService.notifyMe({
      targetSlug: target.slug,
      targetName: target.name,
      event: target.event,
      name: name || undefined,
      method,
      email: method === 'email' ? email : undefined,
      phone,
      consent: true,
      newsletterOptIn: !!data.get('marketing'),
      website: trapValue(data.get(SPAM_TRAP_FIELD)),
    })
    inFlight.current = false
    if (result.ok) {
      setReference(result.data.reference)
      setState('saved')
    } else {
      setFailure(result.message)
      setState('error')
    }
  }

  const fieldClass = `mt-2 block w-full rounded-xl border border-line bg-paper-bright px-4 py-3 text-sm font-semibold text-ink outline-none focus:border-teal focus:ring-2 focus:ring-teal/30`

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby={`${id}-title`} className="[color-scheme:light] m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-white p-0 text-ink shadow-[0_30px_80px_color-mix(in_srgb,var(--color-ink)_35%,transparent)] backdrop:bg-ink/60 backdrop:backdrop-blur-sm">
      <div className="p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">{target.title ?? 'Notify me'}</p>
            <h2 id={`${id}-title`} className="mt-2 font-display text-2xl font-bold">{target.name}</h2>
          </div>
          <button type="button" onClick={() => ref.current?.close()} className={`flex size-9 shrink-0 items-center justify-center rounded-full border border-line ${focusRing}`} aria-label="Close"><X className="size-4" /></button>
        </div>

        {state === 'saved' ? (
          <div className="mt-6" role="status">
            <CheckCircle2 className="size-8 text-success" />
            <p className="mt-3 font-bold">Thanks — you’re on the list.</p>
            <p className="mt-2 text-sm leading-6 text-slate">We’ll send one message when {target.name} {target.event ?? 'opens for bookings'}. Reference: {reference}</p>
            <button type="button" onClick={() => ref.current?.close()} className={`mt-6 w-full rounded-2xl bg-ink px-5 py-4 text-sm font-extrabold uppercase tracking-[0.1em] text-white ${focusRing}`}>Done</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate aria-busy={state === 'sending'} className="mt-5 space-y-4">
            <SpamTrap />
            <p className="text-sm leading-6 text-slate">We’ll send one message when {target.name} {target.event ?? 'opens for bookings'}.</p>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate">Name <span className="font-semibold normal-case tracking-normal">(optional)</span>
              <input name="name" autoComplete="name" maxLength={120} aria-invalid={!!errors.name} aria-describedby={errors.name ? `${id}-name` : undefined} className={fieldClass} />
              {errors.name && <span id={`${id}-name`} className="mt-1.5 block text-xs font-semibold normal-case tracking-normal text-danger">{errors.name}</span>}
            </label>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate">Mobile number
              <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required aria-invalid={!!errors.phone} aria-describedby={errors.phone ? `${id}-phone` : undefined} className={fieldClass} />
              {errors.phone && <span id={`${id}-phone`} className="mt-1.5 block text-xs font-semibold normal-case tracking-normal text-danger">{errors.phone}</span>}
            </label>
            <fieldset>
              <legend className="text-xs font-bold uppercase tracking-wider text-slate">Preferred contact method</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(['whatsapp', 'email'] as const).map((option) => (
                  <label key={option} className={`flex cursor-pointer items-center justify-center rounded-xl border px-3 py-3 text-sm font-bold transition has-focus-visible:ring-2 has-focus-visible:ring-teal ${method === option ? 'border-ink bg-ink text-white' : 'border-line bg-paper-bright'}`}>
                    <input type="radio" name="method" value={option} checked={method === option} onChange={() => setMethod(option)} className="sr-only" />
                    {option === 'email' ? 'Email' : 'WhatsApp / SMS'}
                  </label>
                ))}
              </div>
            </fieldset>
            {method === 'email' && (
              <label className="block text-xs font-bold uppercase tracking-wider text-slate">Email address
                <input name="email" type="email" autoComplete="email" required aria-invalid={!!errors.email} aria-describedby={errors.email ? `${id}-email` : undefined} className={fieldClass} />
                {errors.email && <span id={`${id}-email`} className="mt-1.5 block text-xs font-semibold normal-case tracking-normal text-danger">{errors.email}</span>}
              </label>
            )}
            <label className="flex gap-3 text-sm leading-5 text-ink">
              <input type="checkbox" name="consent" className="mt-0.5 size-4 shrink-0 accent-ink" aria-invalid={!!errors.consent} aria-describedby={errors.consent ? `${id}-consent` : undefined} />
              <span>Contact me once when {target.name} {target.event ?? 'opens'}. <span className="text-slate">Required for this notification.</span>{errors.consent && <span id={`${id}-consent`} className="mt-1 block text-xs font-semibold text-danger">{errors.consent}</span>}</span>
            </label>
            <label className="flex gap-3 text-sm leading-5 text-ink">
              <input type="checkbox" name="marketing" className="mt-0.5 size-4 shrink-0 accent-ink" />
              <span>Also send me Bond Safari news and offers. <span className="text-slate">Optional.</span></span>
            </label>
            <button type="submit" disabled={state === 'sending'} className={`inline-flex w-full items-center justify-center rounded-2xl bg-ink px-5 py-4 text-sm font-extrabold uppercase tracking-[0.1em] text-white transition hover:bg-ink-soft disabled:opacity-60 ${focusRing}`}>{state === 'sending' && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />}Notify me</button>
            {state === 'error' && <p role="alert" className="flex items-center gap-1.5 text-sm font-semibold text-danger"><AlertCircle className="size-4 shrink-0" aria-hidden />{failure}</p>}
          </form>
        )}
      </div>
    </dialog>
  )
}
