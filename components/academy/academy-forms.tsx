'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, BadgeCheck, Loader2, SearchX, ShieldAlert } from 'lucide-react'
import { CheckboxField, ChoiceField, ServiceForm, SpamTrap, TextAreaField, TextField, isEmail, primaryButton } from '@/components/academy/form-kit'
import { SelectMenu } from '@/components/ui/select-menu'
import { CAMPUSES } from '@/lib/academy'
import { CERTIFICATE_NUMBER, submitEnquiry, verifyCertificate, type CertificateRecord } from '@/lib/academy-service'
import { isE164Phone } from '@/lib/phone'

const campusOptions = [...CAMPUSES.map((campus) => `${campus.name} (${campus.planned.toLowerCase()})`), 'No preference']

function required(data: FormData, fields: Record<string, string>) {
  const errors: Record<string, string> = {}
  for (const [name, message] of Object.entries(fields)) if (!String(data.get(name) ?? '').trim()) errors[name] = message
  return errors
}

function contactErrors(data: FormData) {
  const errors: Record<string, string> = {}
  const email = String(data.get('email') ?? '').trim()
  const phone = String(data.get('phone') ?? '').trim()
  if (!isEmail(email)) errors.email = 'Enter a valid email address.'
  if (phone && !isE164Phone(phone)) errors.phone = 'Enter a valid phone number, with the country code if outside India.'
  return errors
}

/** Over-long values the API would reject (it limits each field's length). */
function tooLong(data: FormData, limits: Record<string, number>) {
  const errors: Record<string, string> = {}
  for (const [name, max] of Object.entries(limits)) if (String(data.get(name) ?? '').trim().length > max) errors[name] = `Keep this under ${max.toLocaleString('en-IN')} characters.`
  return errors
}

/** The API takes 5,000 characters; the chosen programme's name is sent with the message. */
const MAX_MESSAGE = 4_800

const toObject = (data: FormData) => Object.fromEntries(data.entries())

/** `programmes`: the career programmes on the page. A link with `?programme=<slug>` arrives with that one chosen. */
export function CareerInterestForm({ programmes }: { programmes: { slug: string; name: string }[] }) {
  const [programme, setProgramme] = useState('')
  useEffect(() => {
    const wanted = programmes.find(({ slug }) => slug === new URLSearchParams(window.location.search).get('programme'))
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL is read after mount so server and browser render the same HTML
    if (wanted) setProgramme(wanted.name)
  }, [programmes])
  return (
    <ServiceForm
      submitLabel="Send expression of interest"
      savedMessage="Thanks — the Academy team will be in touch."
      validate={(data) => ({ ...required(data, { name: 'Enter your name.', experience: 'Tell us about your paddling experience.' }), ...contactErrors(data), ...tooLong(data, { name: 120, qualifications: 500, message: MAX_MESSAGE }), ...(data.get('consent') ? {} : { consent: 'Please confirm we may contact you about the programme.' }) })}
      submit={(data) => submitEnquiry('careers', { programme: programmes.length === 1 ? programmes[0].name : undefined, ...toObject(data) })}
    >
      {(errors) => (
        <>
          <SpamTrap />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Name" name="name" autoComplete="name" error={errors.name} />
            <TextField label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
            <TextField label="Phone" name="phone" type="tel" autoComplete="tel" optional error={errors.phone} />
            <ChoiceField label="Location preference" name="location" options={campusOptions} optional />
          </div>
          {programmes.length > 1 && <SelectMenu variant="field" label="Programme" name="programme" value={programme} onChange={setProgramme} options={[{ value: '', label: 'Select…' }, ...programmes.map(({ name }) => ({ value: name, label: name }))]} optional />}
          <ChoiceField label="Current paddling experience" name="experience" options={['New to paddling', 'Some recreational paddling', 'Regular paddler', 'Already working on the water']} error={errors.experience} />
          <TextField label="Previous qualifications" name="qualifications" optional hint="Any paddlesport, first aid or water-safety awards." error={errors.qualifications} />
          <TextAreaField label="Message" name="message" optional error={errors.message} />
          <CheckboxField name="consent" error={errors.consent}>Contact me about Bond Safari Academy career programmes. <span className="text-slate">Required.</span></CheckboxField>
          <CheckboxField name="marketing">Also send me Bond Safari Academy news. <span className="text-slate">Optional.</span></CheckboxField>
        </>
      )}
    </ServiceForm>
  )
}

/** `locations`: where the group could paddle, from the admin panel; the question is left out when there are none. */
export function SchoolEnquiryForm({ locations }: { locations: string[] }) {
  return (
    <ServiceForm
      submitLabel="Send school enquiry"
      savedMessage="Thanks — our team will contact you about your visit."
      validate={(data) => {
        const errors = { ...required(data, { school: 'Enter the school or college name.', contact: 'Enter a contact name.', groupSize: 'Enter an approximate group size.' }), ...contactErrors(data) }
        const size = Number(data.get('groupSize'))
        if (data.get('groupSize') && (!Number.isInteger(size) || size < 1)) errors.groupSize = 'Enter a whole number.'
        else if (size > 10000) errors.groupSize = 'For groups over 10,000, please contact us directly.'
        Object.assign(errors, tooLong(data, { school: 150, contact: 120, term: 100, requirements: 5000 }))
        const gst = String(data.get('gst') ?? '').trim().toUpperCase()
        if (gst && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gst)) errors.gst = 'Enter a valid 15-character GSTIN.'
        if (!data.get('consent')) errors.consent = 'Please confirm we may contact you about this enquiry.'
        return errors
      }}
      submit={(data) => submitEnquiry('schools', toObject(data))}
    >
      {(errors) => (
        <>
          <SpamTrap />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="School or college" name="school" autoComplete="organization" error={errors.school} />
            <TextField label="Contact person" name="contact" autoComplete="name" error={errors.contact} />
            <TextField label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
            <TextField label="Phone" name="phone" type="tel" autoComplete="tel" optional error={errors.phone} />
            <TextField label="Approximate group size" name="groupSize" inputMode="numeric" error={errors.groupSize} />
            <TextField label="Preferred date or term" name="term" optional error={errors.term} />
            {locations.length > 0 && <ChoiceField label="Preferred location" name="location" options={[...locations, 'No preference']} optional />}
            <ChoiceField label="Programme interest" name="interest" options={['Schools Paddle Year', 'Single visit', 'Not sure yet']} optional />
          </div>
          <TextAreaField label="Special requirements" name="requirements" optional hint="Accessibility, medical or learning needs we should plan for." error={errors.requirements} />
          <TextField label="GST number" name="gst" optional hint="Only if you need a GST invoice." error={errors.gst} />
          <CheckboxField name="consent" error={errors.consent}>Contact me about this school enquiry. <span className="text-slate">Required.</span></CheckboxField>
        </>
      )}
    </ServiceForm>
  )
}

/** `courses`: course names for the "Course of interest" list, from the admin panel's catalogue. */
export function AcademyContactForm({ courses }: { courses: string[] }) {
  return (
    <ServiceForm
      submitLabel="Contact the Academy"
      savedMessage="Thanks — we’ll reply soon."
      validate={(data) => ({ ...required(data, { name: 'Enter your name.', message: 'Enter a message.' }), ...contactErrors(data), ...tooLong(data, { name: 120, message: 5000 }), ...(data.get('consent') ? {} : { consent: 'Please confirm we may reply to you.' }) })}
      submit={(data) => submitEnquiry('contact', toObject(data))}
    >
      {(errors) => (
        <>
          <SpamTrap />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Name" name="name" autoComplete="name" error={errors.name} />
            <TextField label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
            <TextField label="Phone" name="phone" type="tel" autoComplete="tel" optional error={errors.phone} />
            <ChoiceField label="Course of interest" name="course" options={courses} optional />
          </div>
          <TextAreaField label="Message" name="message" error={errors.message} />
          <CheckboxField name="consent" error={errors.consent}>Reply to me about this enquiry. <span className="text-slate">Required.</span></CheckboxField>
        </>
      )}
    </ServiceForm>
  )
}

/** "2027-02-10" → "10 February 2027", without a time-zone shift. Anything unparseable is shown as sent. */
function formatDay(value: string) {
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

type CheckState = { kind: 'idle' } | { kind: 'loading' } | { kind: 'valid'; record: CertificateRecord } | { kind: 'no-match' } | { kind: 'error' } | { kind: 'unavailable' }

export function CertificateCheckForm() {
  const [state, setState] = useState<CheckState>({ kind: 'idle' })
  const [errors, setErrors] = useState<Record<string, string>>({})

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const number = String(data.get('certificate') ?? '').trim().toUpperCase()
    const surname = String(data.get('surname') ?? '').trim()
    const next: Record<string, string> = {}
    if (!number) next.certificate = 'Enter the certificate number.'
    else if (!CERTIFICATE_NUMBER.test(number)) next.certificate = 'Enter the number exactly as printed: letters, digits and hyphens.'
    if (!surname) next.surname = 'Enter the surname on the certificate.'
    setErrors(next)
    if (Object.keys(next).length) return
    setState({ kind: 'loading' })
    try {
      const result = await verifyCertificate(number, surname)
      if (result.ok) setState(result.data ? { kind: 'valid', record: result.data } : { kind: 'no-match' })
      else setState({ kind: result.reason === 'not-connected' ? 'unavailable' : 'error' })
    } catch {
      setState({ kind: 'error' })
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <TextField label="Certificate number" name="certificate" autoComplete="off" error={errors.certificate} />
        <TextField label="Surname" name="surname" autoComplete="family-name" error={errors.surname} />
        <button type="submit" disabled={state.kind === 'loading'} className={`${primaryButton} sm:mb-[1px]`}>
          {state.kind === 'loading' ? <Loader2 className="mr-2 size-4 animate-spin" aria-hidden /> : null}Check certificate
        </button>
      </form>

      <div aria-live="polite">
        {state.kind === 'valid' && (
          <div className="flex gap-3 rounded-2xl bg-success-soft p-5 text-sm text-success">
            <BadgeCheck className="size-6 shrink-0" aria-hidden />
            <div><p className="font-bold">Record found</p><p className="mt-1">{state.record.holderInitial}. {state.record.surname} completed {state.record.course} on {formatDay(state.record.awardedOn)}, delivered by {state.record.deliveredBy}.{state.record.expiresOn && ` Valid until ${formatDay(state.record.expiresOn)}.`}</p></div>
          </div>
        )}
        {state.kind === 'no-match' && <div className="flex gap-3 rounded-2xl bg-white p-5 text-sm text-slate-strong ring-1 ring-line"><SearchX className="size-6 shrink-0 text-slate" aria-hidden /><p><strong className="text-ink">No matching record.</strong> Check the number and surname exactly as printed. We can only confirm courses Bond Safari Academy delivered.</p></div>}
        {state.kind === 'error' && <div role="alert" className="flex gap-3 rounded-2xl bg-danger-soft p-5 text-sm text-danger"><AlertCircle className="size-6 shrink-0" aria-hidden /><p>We couldn’t check this right now. Please try again later.</p></div>}
        {state.kind === 'unavailable' && <div className="flex gap-3 rounded-2xl bg-sand-soft p-5 text-sm text-sand-ink"><ShieldAlert className="size-6 shrink-0" aria-hidden /><p><strong>Demo preview — nothing was checked.</strong> The certificate verification service isn’t connected yet, so this page cannot confirm or reject any certificate.</p></div>}
      </div>
    </div>
  )
}

