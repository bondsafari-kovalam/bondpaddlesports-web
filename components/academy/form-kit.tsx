'use client'

import { useEffect, useId, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react'
import { focusRing } from '@/components/locations/primitives'
import { SelectMenu } from '@/components/ui/select-menu'
import type { ServiceResult } from '@/lib/academy-service'
import { SPAM_TRAP_FIELD } from '@/lib/spam-trap'

export const inputClass = '[color-scheme:light] mt-2 block min-h-12 w-full rounded-xl border border-line bg-paper-bright px-4 py-3 text-sm font-semibold normal-case tracking-normal text-ink outline-none transition focus:border-teal focus:ring-2 focus:ring-teal/30 aria-[invalid=true]:border-danger'
export const primaryButton = `inline-flex min-h-12 items-center justify-center rounded-2xl bg-ink px-6 text-sm font-extrabold uppercase tracking-[0.1em] text-white transition hover:bg-ink-soft disabled:opacity-60 ${focusRing}`

type FieldProps = { label: string; error?: string; hint?: string; optional?: boolean; children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode }

export function Field({ label, error, hint, optional, children }: FieldProps) {
  const id = useId()
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
  return (
    <div>
      <label htmlFor={id} className="text-xs font-bold uppercase tracking-wider text-slate">{label}{optional && <span className="ml-1 font-semibold normal-case tracking-normal">(optional)</span>}</label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': describedBy })}
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-xs text-slate">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-danger"><AlertCircle className="size-3.5" aria-hidden />{error}</p>}
    </div>
  )
}

/** Input types with a browser picker (calendar, clock): a click anywhere in the field opens it, not just its small icon. */
const PICKER_TYPES = new Set(['date', 'datetime-local', 'month', 'week', 'time'])

export function TextField({ label, error, hint, optional, onClick, ...props }: Omit<FieldProps, 'children'> & InputHTMLAttributes<HTMLInputElement>) {
  const picker = PICKER_TYPES.has(String(props.type))
  return (
    <Field label={label} error={error} hint={hint} optional={optional}>
      {(a11y) => (
        <input
          {...a11y}
          {...props}
          onClick={(event) => {
            onClick?.(event)
            if (picker && !event.defaultPrevented) {
              try { event.currentTarget.showPicker() } catch {} // unsupported, read-only or already open: typing still works
            }
          }}
          className={picker ? `${inputClass} cursor-pointer` : inputClass}
        />
      )}
    </Field>
  )
}

/**
 * A date of birth: the calendar opens on a click and stops at today (no future dates), back to 1920. `max` is set
 * after mounting, so the server and the browser agree on the first render even across midnight.
 */
export function DateOfBirthField(props: Omit<FieldProps, 'children'> & Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'min' | 'max'>) {
  const [today, setToday] = useState<string>()
  useEffect(() => {
    const now = new Date()
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read after mount (window, storage, URL or today’s date) so server and browser render the same HTML
    setToday(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`)
  }, [])
  return <TextField {...props} type="date" min="1920-01-01" max={today} autoComplete="bday" />
}

export function SelectField({ label, error, hint, optional, options, ...props }: Omit<FieldProps, 'children'> & SelectHTMLAttributes<HTMLSelectElement> & { options: string[] }) {
  return (
    <Field label={label} error={error} hint={hint} optional={optional}>
      {(a11y) => <select {...a11y} {...props} className={inputClass}><option value="">Select…</option>{options.map((option) => <option key={option}>{option}</option>)}</select>}
    </Field>
  )
}

/** SelectField with the site's own option list (components/ui/select-menu.tsx) instead of the browser's. */
export function ChoiceField({ label, name, options, error, optional, initial = '' }: { label: string; name: string; options: string[]; error?: string; optional?: boolean; initial?: string }) {
  const [value, setValue] = useState(initial)
  return <SelectMenu variant="field" label={label} name={name} value={value} onChange={setValue} error={error} optional={optional} options={[{ value: '', label: 'Select…' }, ...options.map((option) => ({ value: option, label: option }))]} />
}

export function TextAreaField({ label, error, hint, optional, ...props }: Omit<FieldProps, 'children'> & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <Field label={label} error={error} hint={hint} optional={optional}>{(a11y) => <textarea rows={4} {...a11y} {...props} className={inputClass} />}</Field>
}

export function CheckboxField({ name, children, error }: { name: string; children: ReactNode; error?: string }) {
  const id = useId()
  return (
    <div>
      <label className="flex min-h-11 gap-3 text-sm leading-5 text-ink">
        <input type="checkbox" name={name} className="mt-0.5 size-5 shrink-0 accent-ink [color-scheme:light]" aria-invalid={!!error} aria-describedby={error ? id : undefined} />
        <span>{children}</span>
      </label>
      {error && <p id={id} className="ml-8 flex items-center gap-1 text-xs font-semibold text-danger"><AlertCircle className="size-3.5" aria-hidden />{error}</p>}
    </div>
  )
}

export function DemoBanner({ children }: { children: ReactNode }) {
  return <p className="flex gap-2 rounded-xl bg-sand-soft p-3 text-xs leading-5 text-sand-ink" role="note"><Info className="mt-0.5 size-4 shrink-0" aria-hidden /><span>{children}</span></p>
}

/**
 * The API's spam trap: an input people never see or reach by keyboard. Bots that fill every input fill it too; the
 * API then answers normally but stores nothing. Read-only, unlabelled and not displayed, so browser autofill and
 * password managers leave it empty: a filled one would silently lose a real message.
 */
export function SpamTrap() {
  return (
    <div aria-hidden className="hidden">
      <input type="text" name={SPAM_TRAP_FIELD} tabIndex={-1} autoComplete="off" readOnly defaultValue="" data-1p-ignore data-lpignore="true" data-form-type="other" />
    </div>
  )
}

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
export const isPhone = (value: string) => /^\+?[\d\s-]{10,16}$/.test(value)

type Validator = (data: FormData) => Record<string, string>

/**
 * Validates, calls the service, and only shows success when the service actually saved the data.
 * While the backend is not connected, a valid submission shows an honest "not sent" state.
 */
export function ServiceForm({ validate, submit, children, submitLabel, savedMessage }: {
  validate: Validator
  submit: (data: FormData) => Promise<ServiceResult<{ reference: string }>>
  children: (errors: Record<string, string>) => ReactNode
  submitLabel: string
  savedMessage: string
}) {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [state, setState] = useState<'idle' | 'sending' | 'saved' | 'not-connected' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState('')
  const [reference, setReference] = useState('')
  const formRef = useRef<HTMLFormElement>(null)
  // Synchronous guard so a fast double-click can't submit twice before the button re-renders disabled.
  const inFlight = useRef(false)
  const [attempt, setAttempt] = useState(0)

  // Focus the first invalid field once the error state has rendered.
  useEffect(() => {
    if (attempt) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [attempt])

  // The short message replaces a long form, which can leave it above the screen: bring it into view.
  const savedRef = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (state !== 'saved') return
    savedRef.current?.focus({ preventScroll: true })
    savedRef.current?.scrollIntoView({ block: 'center' })
  }, [state])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current) return
    const data = new FormData(event.currentTarget)
    const next = validate(data)
    setErrors(next)
    if (Object.keys(next).length) {
      setAttempt((n) => n + 1)
      return
    }
    setState('sending')
    inFlight.current = true
    const result = await submit(data)
      .catch((): ServiceResult<{ reference: string }> => ({ ok: false, reason: 'error', message: '' }))
      .finally(() => { inFlight.current = false })
    if (result.ok) {
      setReference(result.data.reference)
      setState('saved')
    } else {
      setErrorMessage(result.message)
      setState(result.reason === 'not-connected' ? 'not-connected' : 'error')
    }
  }

  if (state === 'saved') return <p ref={savedRef} tabIndex={-1} role="status" className="flex gap-3 rounded-2xl bg-success-soft p-5 text-sm text-success outline-none"><CheckCircle2 className="size-5 shrink-0" aria-hidden />{savedMessage} Reference: {reference}</p>

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate aria-busy={state === 'sending'} className="space-y-4">
      {children(errors)}
      <button type="submit" disabled={state === 'sending'} className={`${primaryButton} w-full sm:w-auto`}>
        {state === 'sending' && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />}{submitLabel}
      </button>
      {state === 'not-connected' && <DemoBanner><strong>Demo preview:</strong> your details look good, but this form isn’t connected yet, so nothing was sent or saved.</DemoBanner>}
      {state === 'error' && <p role="alert" className="text-sm font-semibold text-danger">{errorMessage || 'Something went wrong. Please try again.'}</p>}
    </form>
  )
}
