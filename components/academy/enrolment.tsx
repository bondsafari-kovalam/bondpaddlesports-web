'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { AlertCircle, ArrowLeft, ArrowRight, Check, Clock, FileUp, Info, Loader2, LogIn, Paperclip, X } from 'lucide-react'
import { CheckboxField, SelectField, TextAreaField, TextField, primaryButton } from '@/components/academy/form-kit'
import { CourseAction, CoursePrice } from '@/components/academy/course-card'
import { Pending, focusRing } from '@/components/locations/primitives'
import { BALANCE_DUE_DAYS_BEFORE, CAMPUSES, formatRupees, type Course, type CourseSession } from '@/lib/academy'
import { DOCUMENT_KIND_LABELS, ENROLMENT_STATUS, PAYMENT_STATUS, minorToRupees, paymentOptions } from '@/lib/academy-service'
import { ApiError } from '@/lib/api/client'
import { formatMinor } from '@/lib/money'
import { campusIdOf } from '@/lib/mappers/academy.mapper'
import { toE164 } from '@/lib/phone'
import { PAYMENTS_UNAVAILABLE_MESSAGE, payForEnrolment } from '@/services/learner-payment.service'
import { fieldErrors, learnerErrorMessage, learnerService, uploadLearnerDocument } from '@/services/learner.service'
import { useLearner } from '@/store/learner.store'
import type { LearnerDocumentKind, LearnerEnrolment, LearnerEnrolmentStatus } from '@/types/learner'

const toneStyles = { neutral: 'bg-mist text-slate-strong', pending: 'bg-sand-soft text-sand-ink', good: 'bg-success-soft text-success', bad: 'bg-danger-soft text-danger' }

export function EnrolmentStatusBadge({ status }: { status: LearnerEnrolmentStatus }) {
  const info = ENROLMENT_STATUS[status] ?? { label: status, tone: 'neutral' as const }
  return <span className={`inline-flex rounded-full px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider ${toneStyles[info.tone]}`}>{info.label}</span>
}

const MAX_BYTES = 10 * 1024 * 1024
const ACCEPT = 'application/pdf,image/jpeg,image/png'

/** Picks one file and checks type and size in the browser; the API checks again when the upload is confirmed. */
export function DocumentUpload({ kind, file, onChange, error, label }: { kind: LearnerDocumentKind; file?: File; onChange: (file?: File) => void; error?: string; label?: string }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [localError, setLocalError] = useState('')
  const id = `upload-${kind}`
  return (
    <div className="rounded-2xl border border-dashed border-ink/20 bg-paper-bright p-4">
      <p className="text-sm font-bold">{label ?? DOCUMENT_KIND_LABELS[kind]}</p>
      {file ? (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-white p-3 text-sm">
          <span className="flex min-w-0 items-center gap-2"><Paperclip className="size-4 shrink-0 text-teal" aria-hidden /><span className="truncate">{file.name}</span></span>
          <button type="button" onClick={() => onChange(undefined)} className={`flex size-11 shrink-0 items-center justify-center rounded-full ${focusRing}`} aria-label={`Remove ${file.name}`}><X className="size-4" /></button>
        </div>
      ) : (
        <>
          <label htmlFor={id} className={`mt-3 flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-white text-sm font-bold has-focus-visible:ring-2 has-focus-visible:ring-teal`}>
            <FileUp className="size-4" aria-hidden /> Choose file
            <input
              ref={inputRef}
              id={id}
              type="file"
              accept={ACCEPT}
              className="sr-only"
              aria-describedby={`${id}-hint`}
              onChange={(event) => {
                const selected = event.target.files?.[0]
                if (!selected) return
                if (!ACCEPT.split(',').includes(selected.type)) return setLocalError('Use a PDF, JPG or PNG file.')
                if (selected.size > MAX_BYTES) return setLocalError('Files must be 10 MB or smaller.')
                setLocalError('')
                onChange(selected)
              }}
            />
          </label>
          <p id={`${id}-hint`} className="mt-2 text-xs text-slate">PDF, JPG or PNG, up to 10 MB.</p>
        </>
      )}
      {(localError || error) && <p className="mt-2 text-xs font-semibold text-danger" role="alert">{localError || error}</p>}
    </div>
  )
}

const STEPS = ['Course & date', 'Eligibility', 'Learner details', 'Payment', 'Confirmation']

function Stepper({ step }: { step: number }) {
  return (
    <ol className="grid grid-cols-5 gap-1.5" aria-label="Enrolment progress">
      {STEPS.map((label, index) => (
        <li key={label} aria-current={index === step ? 'step' : undefined}>
          <div className={`h-1.5 rounded-full ${index <= step ? 'bg-sand' : 'bg-line'}`} />
          <p className={`mt-2 hidden text-xs font-bold sm:block ${index === step ? 'text-ink' : 'text-slate'}`}>{index < step && <Check className="mr-1 inline size-3.5 text-success" aria-hidden />}{label}</p>
        </li>
      ))}
    </ol>
  )
}

function ageOn(dob: string) {
  const birth = new Date(dob)
  const now = new Date()
  let age = now.getFullYear() - birth.getFullYear()
  if (now < new Date(now.getFullYear(), birth.getMonth(), birth.getDate())) age--
  return age
}

/**
 * Documents asked for at enrolment, as the API's kinds. The API decides what an enrolment needs (EnrolmentDto
 * `requiredDocuments`); professional courses need these three before the Academy can review entry requirements.
 */
const PROFESSIONAL_DOCUMENTS: LearnerDocumentKind[] = ['qualification_certificate', 'logbook', 'identity_proof']

const cardClass = 'rounded-3xl bg-white p-6 shadow-[0_20px_60px_color-mix(in_srgb,var(--color-ink)_10%,transparent)] sm:p-8'
const text = (data: FormData, name: string) => String(data.get(name) ?? '').trim()

function formatDate(value: string) {
  return new Date(value.length === 10 ? `${value}T00:00:00` : value).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** The date steps of a course: `sessions` are its upcoming dates (GET /academy/batches?course=). */
export function CourseEnrolmentStepper({ course, sessions }: { course: Course; sessions: CourseSession[] }) {
  const { status: authStatus, profile, refresh, signOut } = useLearner()
  const [step, setStep] = useState(0)
  const [sessionId, setSessionId] = useState('')
  const [files, setFiles] = useState<Partial<Record<LearnerDocumentKind, File>>>({})
  const [dobInput, setDob] = useState<string | null>(null)
  const [payment, setPayment] = useState<'full' | 'deposit'>('full')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [details, setDetails] = useState<{ phone: string; dateOfBirth?: string; emergencyContact: { name: string; phone: string }; experience?: string; notes?: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [enrolment, setEnrolment] = useState<LearnerEnrolment | null>(null)
  const [uploadFailures, setUploadFailures] = useState<string[]>([])
  const [paymentNote, setPaymentNote] = useState('')
  const headingRef = useRef<HTMLHeadingElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const inFlight = useRef(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => { if (authStatus === 'unknown') void refresh() }, [authStatus, refresh])
  useEffect(() => { if (sessions.length && authStatus === 'signed-in') headingRef.current?.focus() }, [step, sessions.length, authStatus])
  // Focus the first invalid field once the error state has rendered.
  useEffect(() => { if (attempt) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.focus() }, [attempt])

  // The profile's date of birth until the learner types another one.
  const dob = dobInput ?? profile?.dateOfBirth ?? ''
  const required: LearnerDocumentKind[] = course.professional && course.level !== 'Programme' ? PROFESSIONAL_DOCUMENTS : []
  const optionalId: LearnerDocumentKind[] = required.length ? [] : ['identity_proof']
  const minor = dob ? ageOn(dob) < 18 : false
  const options = paymentOptions(course)
  const chosen = options.find((option) => option.id === payment && option.available) ?? options[0]
  const priced = !!course.price
  const next = `/academy/enrolment/${course.slug}`

  if (!sessions.length) {
    return (
      <div className={cardClass}>
        <h2 className="font-display text-2xl font-bold">Enrolment isn’t open yet</h2>
        <p className="mt-2 text-sm leading-6 text-slate-strong">{course.status === 'enquiry' ? `${course.name} is arranged on enquiry.` : `Dates for ${course.name} haven’t been announced. Register your interest and we’ll tell you when enrolment opens.`}</p>
        <div className="mt-6 flex flex-wrap gap-3"><CourseAction course={course} /></div>
      </div>
    )
  }

  if (authStatus === 'unknown' || authStatus === 'loading') {
    return <div className={`${cardClass} flex min-h-64 items-center justify-center`} aria-busy="true"><Loader2 className="size-8 animate-spin text-teal" aria-label="Checking your account" /></div>
  }

  if (authStatus === 'error') {
    return (
      <div className={cardClass}>
        <h2 className="font-display text-2xl font-bold">We couldn’t reach the Academy</h2>
        <p className="mt-2 text-sm text-slate">Please check your connection and try again.</p>
        <button type="button" onClick={() => void refresh()} className={`mt-6 ${primaryButton}`}>Try again</button>
      </div>
    )
  }

  if (authStatus === 'signed-out' || !profile) {
    return (
      <div className={`${cardClass} text-center`}>
        <LogIn className="mx-auto size-10 text-teal" strokeWidth={1.4} aria-hidden />
        <h2 className="mt-4 font-display text-2xl font-bold">Sign in to enrol</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate">Enrolment needs an Academy account, so you can follow your enrolment, payments and documents in My courses.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a href={`/academy/login?next=${encodeURIComponent(next)}`} className={primaryButton}>Sign in</a>
          <a href={`/academy/register?next=${encodeURIComponent(next)}`} className={`inline-flex min-h-12 items-center rounded-2xl border border-ink/20 px-6 text-sm font-bold ${focusRing}`}>Create an account</a>
        </div>
      </div>
    )
  }

  function next_(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const e: Record<string, string> = {}
    if (step === 0 && !sessionId) e.session = 'Choose a course date.'
    if (step === 1) {
      required.forEach((kind) => { if (!files[kind]) e[kind] = `Upload your ${DOCUMENT_KIND_LABELS[kind].toLowerCase()}.` })
      if (!data.get('eligible')) e.eligible = 'Please confirm you have read the entry requirements.'
    }
    if (step === 2) {
      const phone = toE164(text(data, 'phone'))
      const emergencyName = text(data, 'emergencyName')
      const emergencyPhone = toE164(text(data, 'emergencyPhone'))
      if (!phone) e.phone = 'Enter a valid phone number, e.g. +91 98765 43210.'
      if (!dob) e.dob = 'Enter the learner’s date of birth.'
      else if (dob >= new Date().toISOString().slice(0, 10)) e.dob = 'Enter a date in the past.'
      if (emergencyName.length < 2) e.emergencyName = 'Enter an emergency contact’s name.'
      if (!emergencyPhone) e.emergencyPhone = 'Enter a valid phone number for the emergency contact.'
      if (!data.get('swimming')) e.swimming = 'Select the learner’s swimming ability.'
      if (!data.get('health')) e.health = 'Please complete the health declaration.'
      let guardian = ''
      if (minor) {
        const guardianName = text(data, 'guardianName')
        const guardianPhone = toE164(text(data, 'guardianPhone'))
        if (!guardianName) e.guardianName = 'Enter the parent or guardian’s name.'
        if (!guardianPhone) e.guardianPhone = 'Enter a valid phone number.'
        if (!data.get('guardianConsent')) e.guardianConsent = 'A parent or guardian must give consent.'
        guardian = `Parent/guardian: ${guardianName} (${guardianPhone ?? ''}), consent given for ${course.name}.`
      }
      if (!Object.keys(e).length) {
        const experience = text(data, 'experience')
        setDetails({
          phone: phone!,
          dateOfBirth: dob,
          emergencyContact: { name: emergencyName, phone: emergencyPhone! },
          experience: experience || undefined,
          // The API has no fields for these yet, so they travel in the enrolment notes for the Academy team.
          notes: [`Swimming ability: ${text(data, 'swimming')}.`, 'Health declaration: confirmed by the learner.', guardian].filter(Boolean).join('\n'),
        })
      }
    }
    if (step === 3 && !data.get('terms')) e.terms = 'Please accept the booking terms.'
    setErrors(e)
    if (Object.keys(e).length) {
      setAttempt((n) => n + 1)
      return
    }
    if (step === 3) return void submit()
    setStep(step + 1)
  }

  async function uploadSelected(created: LearnerEnrolment) {
    const failures: string[] = []
    for (const [kind, file] of Object.entries(files) as [LearnerDocumentKind, File | undefined][]) {
      if (!file) continue
      try {
        await uploadLearnerDocument(file, kind, created.id)
      } catch (error) {
        failures.push(`${DOCUMENT_KIND_LABELS[kind]}: ${learnerErrorMessage(error, 'upload failed')}`)
      }
    }
    setUploadFailures(failures)
    if (failures.length < Object.values(files).filter(Boolean).length) {
      // Show the API's view of the documents now attached.
      setEnrolment(await learnerService.enrolment(created.id).catch(() => created))
    }
  }

  async function submit() {
    if (inFlight.current || !details) return
    inFlight.current = true
    setSubmitting(true)
    setSubmitError('')
    try {
      let current = enrolment
      if (!current) {
        try {
          current = await learnerService.createEnrolment({ batchId: sessionId, courseSlug: course.slug, paymentOption: chosen.id, consent: true, ...details })
        } catch (error) {
          if (error instanceof ApiError && error.code === 'ALREADY_ENROLLED') {
            const id = (error.details as { enrolmentId?: unknown } | undefined)?.enrolmentId
            if (typeof id === 'string') current = await learnerService.enrolment(id)
          }
          if (!current) throw error
        }
        setEnrolment(current)
        await uploadSelected(current)
      }
      if (current.nextPayment && current.status === 'payment_pending') {
        const outcome = await payForEnrolment(current.id)
        if (outcome.status === 'paid') setEnrolment(outcome.enrolment)
        else if (outcome.status === 'dismissed') setPaymentNote('Payment wasn’t completed. Your place is held until the time shown below; you can pay now or from My courses.')
        else setPaymentNote(outcome.message)
      }
      setStep(4)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'PAYMENTS_NOT_CONFIGURED') setSubmitError(PAYMENTS_UNAVAILABLE_MESSAGE)
      else if (error instanceof ApiError && error.code === 'INSUFFICIENT_CAPACITY') setSubmitError('Sorry, this course date has just filled up. Please choose another date.')
      else {
        const fields = fieldErrors(error)
        const first = Object.entries(fields)[0]
        setSubmitError(first ? `Please check your details: ${first[0]} ${first[1]}.` : learnerErrorMessage(error, 'We couldn’t submit your enrolment. Please try again.'))
      }
      setAttempt((n) => n + 1)
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  const session = sessions.find((item) => item.id === sessionId)
  const campusName = session && CAMPUSES.find((campus) => campus.id === session.campus)?.name
  const docsToPick = [...required, ...optionalId]

  return (
    <div className={cardClass}>
      <Stepper step={step} />
      <h2 ref={headingRef} tabIndex={-1} className="mt-8 font-display text-2xl font-bold outline-none">{STEPS[step]}</h2>

      {step < 4 ? (
        <form ref={formRef} onSubmit={next_} noValidate className="mt-6 space-y-5" key={step}>
          {step === 0 && (
            <fieldset>
              <legend className="text-xs font-bold uppercase tracking-wider text-slate">Course date</legend>
              <div className="mt-3 grid gap-2">
                {sessions.map((item) => {
                  const full = item.remaining === 0 || item.status === 'full'
                  return (
                    <label key={item.id} className={`flex min-h-14 items-center justify-between gap-3 rounded-2xl border p-4 has-focus-visible:ring-2 has-focus-visible:ring-teal ${full ? 'opacity-60' : 'cursor-pointer'} ${sessionId === item.id ? 'border-ink bg-paper-bright' : 'border-line'}`}>
                      <input type="radio" name="session" value={item.id} disabled={full} checked={sessionId === item.id} onChange={() => setSessionId(item.id)} className="sr-only" />
                      <span><span className="block font-bold">{formatDate(item.startDate)}</span><span className="text-sm text-slate">{CAMPUSES.find((c) => c.id === item.campus)?.name}{full ? ' · Fully booked' : item.remaining !== undefined && ` · ${item.remaining} places left`}</span></span>
                      <CoursePrice course={course} />
                    </label>
                  )
                })}
              </div>
              {errors.session && <p role="alert" tabIndex={-1} className="mt-2 text-xs font-semibold text-danger">{errors.session}</p>}
            </fieldset>
          )}

          {step === 1 && (
            <>
              <div className="rounded-2xl bg-mist p-4 text-sm"><p className="font-bold">Entry requirements for {course.name}</p><p className="mt-1">{course.entryRequirements ?? <Pending>To be confirmed from the Paddle UK qualification documents.</Pending>}</p></div>
              {docsToPick.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-3">
                  {docsToPick.map((kind) => <DocumentUpload key={kind} kind={kind} label={optionalId.includes(kind) ? `${DOCUMENT_KIND_LABELS[kind]} (optional now)` : undefined} file={files[kind]} error={errors[kind]} onChange={(file) => setFiles({ ...files, [kind]: file })} />)}
                </div>
              )}
              <p className="text-xs text-slate">Files are uploaded to private storage after your enrolment is created. You can also add or replace documents later in My courses.</p>
              <CheckboxField name="eligible" error={errors.eligible}>I have read the entry requirements. I understand the Academy will review my documents, and if I don’t meet them I’ll be offered a preparation course or refund under the approved process.</CheckboxField>
            </>
          )}

          {step === 2 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-paper-bright p-4 text-sm">
                <p>Enrolling as <strong>{profile.fullName}</strong> · {profile.email}</p>
                <button type="button" onClick={() => void signOut()} className={`text-xs font-bold text-teal ${focusRing}`}>Not you? Sign out</button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Date of birth" name="dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} error={errors.dob} />
                <TextField label="Phone" name="phone" type="tel" autoComplete="tel" defaultValue={details?.phone ?? profile.phone ?? ''} error={errors.phone} />
                <TextField label="Emergency contact name" name="emergencyName" defaultValue={details?.emergencyContact.name ?? profile.emergencyContact?.name ?? ''} error={errors.emergencyName} />
                <TextField label="Emergency contact phone" name="emergencyPhone" type="tel" defaultValue={details?.emergencyContact.phone ?? profile.emergencyContact?.phone ?? ''} error={errors.emergencyPhone} />
              </div>
              <SelectField label="Swimming ability" name="swimming" options={['Confident swimmer', 'Can swim a little', 'Cannot swim']} error={errors.swimming} hint="Course-specific swimming requirements will be shown here once confirmed." />
              <TextAreaField label="Paddling experience and previous awards" name="experience" optional maxLength={3000} defaultValue={details?.experience ?? ''} />
              <CheckboxField name="health" error={errors.health}>I confirm the learner is fit to take part and I will tell the Academy about any medical condition relevant to paddling. <span className="text-slate">Used only to keep the learner safe on this course.</span></CheckboxField>
              {minor && (
                <fieldset className="space-y-4 rounded-2xl border border-sand bg-paper-bright p-4">
                  <legend className="px-1 text-sm font-bold">Parent or guardian (learner is under 18)</legend>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField label="Parent or guardian name" name="guardianName" error={errors.guardianName} />
                    <TextField label="Parent or guardian phone" name="guardianPhone" type="tel" error={errors.guardianPhone} />
                  </div>
                  <CheckboxField name="guardianConsent" error={errors.guardianConsent}>As parent or guardian, I consent to this learner taking part in {course.name}.</CheckboxField>
                </fieldset>
              )}
            </>
          )}

          {step === 3 && (
            <>
              {priced ? (
                <>
                  <fieldset>
                    <legend className="text-xs font-bold uppercase tracking-wider text-slate">Payment option</legend>
                    <div className="mt-3 grid gap-2">
                      {options.map((option) => (
                        <label key={option.id} className={`flex min-h-14 items-center justify-between gap-3 rounded-2xl border p-4 has-focus-visible:ring-2 has-focus-visible:ring-teal ${option.available && !enrolment ? 'cursor-pointer' : 'opacity-60'} ${chosen.id === option.id ? 'border-ink bg-paper-bright' : 'border-line'}`}>
                          <input type="radio" name="payment" value={option.id} disabled={!option.available || !!enrolment} checked={chosen.id === option.id} onChange={() => setPayment(option.id)} className="sr-only" />
                          <span><span className="block font-bold">{option.label}</span>{option.note && <span className="text-xs text-slate">{option.note}</span>}</span>
                          <span className="font-bold">{option.available ? formatRupees(option.payNow) : '—'}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <dl className="space-y-2 rounded-2xl bg-paper-bright p-4 text-sm">
                    <div className="flex justify-between"><dt>Course fee</dt><dd>{formatRupees(course.price!)}</dd></div>
                    <div className="flex justify-between text-xs text-slate"><dt>Member discounts & bundles</dt><dd>Not yet connected</dd></div>
                    <div className="flex justify-between text-xs text-slate"><dt>Academy starter kit</dt><dd>Available once the Shop is connected</dd></div>
                    <div className="flex justify-between border-t border-line pt-2 font-display text-lg font-bold"><dt>Pay now</dt><dd>{enrolment?.nextPayment ? formatMinor(enrolment.nextPayment.amountMinor) : formatRupees(chosen.payNow)}</dd></div>
                    {chosen.balance > 0 && <div className="flex justify-between text-xs"><dt>Balance due {BALANCE_DUE_DAYS_BEFORE} days before the course</dt><dd>{formatRupees(chosen.balance)}</dd></div>}
                    <div className="text-xs text-slate">The amount charged is confirmed by the Academy system when the payment opens. Your place is held for 30 minutes while you pay.</div>
                  </dl>
                </>
              ) : (
                <p className="rounded-2xl bg-paper-bright p-4 text-sm">No online payment is taken for this course. The Academy will review your enrolment and contact you.</p>
              )}
              <CheckboxField name="terms" error={errors.terms}>I accept the booking terms, cancellation and transfer policy, and the digital waiver. <span className="text-slate">Final wording awaiting approval.</span></CheckboxField>
              {submitError && <p role="alert" tabIndex={-1} className="flex gap-2 rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger outline-none"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /><span>{submitError} {submitError === PAYMENTS_UNAVAILABLE_MESSAGE && <a href="/academy#contact" className="underline">Contact the Academy</a>}</span></p>}
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-mist pt-5">
            {step > 0 && !submitting ? <button type="button" onClick={() => setStep(step - 1)} className={`inline-flex min-h-12 items-center rounded-full px-4 text-sm font-bold ${focusRing}`}><ArrowLeft className="mr-2 size-4" aria-hidden />Back</button> : <span />}
            <button type="submit" disabled={submitting} className={primaryButton}>{submitting && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />}{step === 3 ? (priced ? 'Pay securely' : 'Submit enrolment') : 'Continue'}{step < 3 && <ArrowRight className="ml-2 size-4" aria-hidden />}</button>
          </div>
        </form>
      ) : enrolment ? (
        <Confirmation enrolment={enrolment} courseName={course.name} campusName={campusName} uploadFailures={uploadFailures} paymentNote={paymentNote} onUpdate={setEnrolment} onNote={setPaymentNote} />
      ) : null}
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="flex justify-between gap-4 py-2"><dt className="text-slate">{label}</dt><dd className="text-right font-semibold">{children}</dd></div>
}

/** Minutes left on a seat hold, ticking every 15 seconds; `expired` once it runs out. */
export function HoldCountdown({ until, onExpire }: { until: string; onExpire?: () => void }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000)
    return () => clearInterval(timer)
  }, [])
  const left = Date.parse(until) - now
  useEffect(() => { if (left <= 0) onExpire?.() }, [left, onExpire])
  if (left <= 0) return <span className="font-semibold text-danger">Hold expired</span>
  const minutes = Math.ceil(left / 60_000)
  return <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden />Held for {minutes} more minute{minutes === 1 ? '' : 's'} (until {new Date(until).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })})</span>
}

function Confirmation({ enrolment, courseName, campusName, uploadFailures, paymentNote, onUpdate, onNote }: {
  enrolment: LearnerEnrolment
  courseName: string
  campusName?: string
  uploadFailures: string[]
  paymentNote: string
  onUpdate: (enrolment: LearnerEnrolment) => void
  onNote: (note: string) => void
}) {
  const [paying, setPaying] = useState(false)
  const paidNow = minorToRupees(enrolment.amounts.amountPaidMinor)
  const balance = minorToRupees(enrolment.amounts.balanceDueMinor)
  const campus = campusName ?? CAMPUSES.find((item) => item.id === campusIdOf(enrolment.batch?.campus))?.name
  const awaitingPayment = enrolment.status === 'payment_pending' && !!enrolment.nextPayment

  async function payAgain() {
    if (paying) return
    setPaying(true)
    const outcome = await payForEnrolment(enrolment.id)
    if (outcome.status === 'paid') {
      onUpdate(outcome.enrolment)
      onNote('')
    } else if (outcome.status !== 'dismissed') onNote(outcome.message)
    setPaying(false)
  }

  return (
    <div className="mt-6 space-y-6" role="status">
      {enrolment.status === 'confirmed' && <p className="flex gap-3 rounded-2xl bg-success-soft p-5 text-sm text-success"><Check className="size-5 shrink-0" aria-hidden />Payment verified. Your place on {courseName} is confirmed.</p>}
      {paymentNote && <p className="flex gap-2 rounded-xl bg-sand-soft p-3 text-sm text-sand-ink"><Info className="mt-0.5 size-4 shrink-0" aria-hidden />{paymentNote}</p>}
      <dl className="divide-y divide-mist text-sm">
        <Row label="Enrolment reference">{enrolment.reference}</Row>
        <Row label="Course">{enrolment.course?.name ?? courseName}</Row>
        <Row label="Date">{enrolment.batch ? formatDate(enrolment.batch.startDate) : '—'}</Row>
        <Row label="Location">{campus ?? '—'}</Row>
        <Row label="Status"><EnrolmentStatusBadge status={enrolment.status} /></Row>
        <Row label="Payment">{PAYMENT_STATUS[enrolment.paymentStatus] ?? enrolment.paymentStatus}</Row>
        {paidNow > 0 && <Row label="Paid">{formatMinor(enrolment.amounts.amountPaidMinor)}</Row>}
        {balance > 0 && <Row label="Balance due">{formatMinor(enrolment.amounts.balanceDueMinor)}{enrolment.balanceDueDate && enrolment.status === 'confirmed' ? `, by ${formatDate(enrolment.balanceDueDate)}` : ''}</Row>}
        {awaitingPayment && enrolment.holdExpiresAt && <Row label="Place held"><HoldCountdown until={enrolment.holdExpiresAt} /></Row>}
        <Row label="Documents">{enrolment.documents.length ? `${enrolment.documents.length} uploaded` : enrolment.requiredDocuments.length ? 'Still needed' : 'None required'}</Row>
        <Row label="Joining instructions">Sent once your enrolment is confirmed and reviewed</Row>
      </dl>
      {uploadFailures.length > 0 && (
        <div className="rounded-xl bg-danger-soft p-3 text-sm text-danger">
          <p className="font-semibold">Some documents didn’t upload. You can add them in My courses.</p>
          <ul className="mt-1 list-disc pl-5">{uploadFailures.map((failure) => <li key={failure}>{failure}</li>)}</ul>
        </div>
      )}
      {awaitingPayment && (
        <button type="button" onClick={() => void payAgain()} disabled={paying} className={primaryButton}>{paying && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />}Pay {formatMinor(enrolment.nextPayment!.amountMinor)} now</button>
      )}
      <div className="rounded-2xl bg-mist p-5">
        <p className="flex items-center gap-2 font-bold"><Info className="size-4" aria-hidden />What happens next</p>
        <ol className="mt-3 space-y-2 text-sm text-slate-strong">
          <li>1. {ENROLMENT_STATUS[enrolment.status]?.guidance}</li>
          <li>2. The Academy team checks your documents against the entry requirements and tells you if anything is missing.</li>
          <li>3. Follow your enrolment, payments and documents any time in My courses.</li>
        </ol>
      </div>
      <a href="/account/courses" className={primaryButton}>Go to my courses</a>
    </div>
  )
}
