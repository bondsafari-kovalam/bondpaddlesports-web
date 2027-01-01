'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { AlertCircle, ArrowLeft, ArrowRight, CalendarDays, Check, Clock, CreditCard, FileCheck2, FileUp, Info, Loader2, LogIn, MapPin, Paperclip, ShieldCheck, Timer, UserRound, X } from 'lucide-react'
import { CheckboxField, SelectField, TextAreaField, DateOfBirthField, TextField, primaryButton } from '@/components/academy/form-kit'
import { CourseAction, CoursePrice, courseCategoryName } from '@/components/academy/course-card'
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
    <div>
      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-teal-strong">Step {step + 1} of {STEPS.length}</p>
      <ol className="mt-3 grid grid-cols-5" aria-label="Enrolment progress">
        {STEPS.map((label, index) => {
          const done = index < step
          const current = index === step
          return (
            <li key={label} aria-current={current ? 'step' : undefined} className="min-w-0">
              <div className="flex items-center">
                <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold transition ${done ? 'bg-teal text-white' : current ? 'bg-ink text-white ring-4 ring-sand/40' : 'bg-mist text-slate'}`}>
                  {done ? <Check className="size-4" aria-hidden /> : index + 1}
                </span>
                {index < STEPS.length - 1 && <span className={`mx-1.5 h-0.5 flex-1 rounded-full ${done ? 'bg-teal' : 'bg-line'}`} aria-hidden />}
              </div>
              <p className={`mt-2 hidden pr-2 text-xs font-bold leading-4 md:block ${current ? 'text-ink' : 'text-slate'}`}>{label}</p>
            </li>
          )
        })}
      </ol>
    </div>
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

/** Day, short month and weekday of a course date, for the calendar badge. */
function dateParts(value: string) {
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  return {
    day: date.toLocaleDateString('en-IN', { day: 'numeric' }),
    month: date.toLocaleDateString('en-IN', { month: 'short' }),
    weekday: date.toLocaleDateString('en-IN', { weekday: 'long' }),
  }
}

const secondaryButton = `inline-flex min-h-12 items-center justify-center rounded-2xl border border-ink/20 bg-white px-6 text-sm font-extrabold uppercase tracking-[0.1em] text-ink transition hover:border-ink ${focusRing}`

function SummaryRow({ icon, label, children, muted = false }: { icon: ReactNode; label: string; children: ReactNode; muted?: boolean }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <span className="mt-0.5 text-teal" aria-hidden>{icon}</span>
      <dt className="sr-only">{label}</dt>
      <dd className={`min-w-0 flex-1 text-sm ${muted ? 'text-slate' : 'font-semibold text-ink'}`}>{children}</dd>
    </div>
  )
}

/** The course being booked, the chosen date and what is paid now; sticky beside the form on large screens. */
function EnrolmentSummary({ course, session, payNow, balance }: { course: Course; session?: CourseSession; payNow?: number; balance?: number }) {
  const campus = session && CAMPUSES.find((item) => item.id === session.campus)?.name
  return (
    <aside aria-label="Your enrolment" className="lg:sticky lg:top-28">
      <div className="overflow-hidden rounded-3xl bg-white shadow-[0_20px_60px_color-mix(in_srgb,var(--color-ink)_10%,transparent)]">
        <div className="p-5 sm:p-6">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-teal-strong">{courseCategoryName(course)} · {course.level}</p>
          <p className="mt-1.5 font-display text-xl font-bold leading-tight">{course.name}</p>
          <dl className="mt-3 divide-y divide-mist">
            <SummaryRow icon={<CalendarDays className="size-4" />} label="Date" muted={!session}>{session ? `${dateParts(session.startDate).weekday}, ${formatDate(session.startDate)}` : 'Choose a date to continue'}</SummaryRow>
            {campus && <SummaryRow icon={<MapPin className="size-4" />} label="Location">{campus}</SummaryRow>}
            {course.duration && <SummaryRow icon={<Timer className="size-4" />} label="Duration">{course.duration}</SummaryRow>}
            <SummaryRow icon={<CreditCard className="size-4" />} label="Course fee">{course.price ? formatRupees(course.price) : 'No online payment'}</SummaryRow>
          </dl>
          {payNow !== undefined && payNow > 0 && (
            <div className="mt-3 rounded-2xl bg-paper-bright p-4">
              <div className="flex items-baseline justify-between gap-3"><span className="text-sm font-bold">Pay now</span><span className="font-display text-2xl font-black">{formatRupees(payNow)}</span></div>
              {balance !== undefined && balance > 0 && <p className="mt-1 text-xs text-slate">Then {formatRupees(balance)} due {BALANCE_DUE_DAYS_BEFORE} days before the course.</p>}
            </div>
          )}
        </div>
        <ul className="hidden space-y-2 border-t border-mist bg-paper-bright/60 px-6 py-4 text-xs text-slate-strong sm:block">
          <li className="flex gap-2"><ShieldCheck className="size-4 shrink-0 text-teal" aria-hidden />Secure online payment by Razorpay</li>
          <li className="flex gap-2"><Clock className="size-4 shrink-0 text-teal" aria-hidden />Your place is held for 30 minutes while you pay</li>
          <li className="flex gap-2"><Info className="size-4 shrink-0 text-teal" aria-hidden /><span>Questions? <a href="/academy#contact" className={`font-bold text-teal-strong underline-offset-2 hover:underline ${focusRing}`}>Contact the Academy</a></span></li>
        </ul>
      </div>
    </aside>
  )
}

/** Form on the left, the enrolment summary on the right (on top on phones). */
function EnrolmentLayout({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-8">
      <div className="order-2 min-w-0 lg:order-1">{children}</div>
      <div className="order-1 lg:order-2">{summary}</div>
    </div>
  )
}

const ENROLMENT_OUTLINE = [
  { icon: CalendarDays, title: 'Choose a date', text: 'Pick a course date and campus with places left.' },
  { icon: FileCheck2, title: 'Check eligibility', text: 'Read the entry requirements and add any documents.' },
  { icon: UserRound, title: 'Learner details', text: 'Contact, emergency contact and a short health check.' },
  { icon: CreditCard, title: 'Pay securely', text: 'Pay in full, or a 20% advance and the rest later.' },
]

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
  const session = sessions.find((item) => item.id === sessionId)
  const campusName = session && CAMPUSES.find((campus) => campus.id === session.campus)?.name
  const summary = <EnrolmentSummary course={course} session={session} payNow={session && priced && chosen?.available ? chosen.payNow : undefined} balance={session && priced ? chosen?.balance : undefined} />

  if (!sessions.length) {
    return (
      <EnrolmentLayout summary={summary}>
      <div className={cardClass}>
        <h2 className="font-display text-2xl font-bold">{course.status === 'enquiry' ? 'Arranged on request' : 'Enrolment isn’t open yet'}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-strong">{course.status === 'enquiry' ? `${course.name} is arranged on request, so there’s no online enrolment. Send an enquiry and the Academy will get back to you with dates and details.` : `Dates for ${course.name} haven’t been announced. Register your interest and we’ll tell you when enrolment opens.`}</p>
        <div className="mt-6 flex flex-wrap gap-3"><CourseAction course={course} /></div>
      </div>
      </EnrolmentLayout>
    )
  }

  if (authStatus === 'unknown' || authStatus === 'loading') {
    return <EnrolmentLayout summary={summary}><div className={`${cardClass} flex min-h-64 items-center justify-center`} aria-busy="true"><Loader2 className="size-8 animate-spin text-teal" aria-label="Checking your account" /></div></EnrolmentLayout>
  }

  if (authStatus === 'error') {
    return (
      <EnrolmentLayout summary={summary}>
      <div className={cardClass}>
        <h2 className="font-display text-2xl font-bold">We couldn’t reach the Academy</h2>
        <p className="mt-2 text-sm text-slate">Please check your connection and try again.</p>
        <button type="button" onClick={() => void refresh()} className={`mt-6 ${primaryButton}`}>Try again</button>
      </div>
      </EnrolmentLayout>
    )
  }

  if (authStatus === 'signed-out' || !profile) {
    return (
      <EnrolmentLayout summary={summary}>
        <div className={cardClass}>
          <span className="flex size-12 items-center justify-center rounded-2xl bg-mist text-teal"><LogIn className="size-6" strokeWidth={1.6} aria-hidden /></span>
          <h2 className="mt-5 font-display text-2xl font-bold sm:text-3xl">Sign in to enrol</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-strong">Enrolment needs an Academy account, so you can follow your enrolment, payments and documents in My courses. It takes about five minutes from here.</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <a href={`/academy/login?next=${encodeURIComponent(next)}`} className={primaryButton}>Sign in</a>
            <a href={`/academy/register?next=${encodeURIComponent(next)}`} className={secondaryButton}>Create an account</a>
          </div>
          <div className="mt-8 border-t border-mist pt-6">
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-slate">What enrolment involves</p>
            <ol className="mt-4 grid gap-3 sm:grid-cols-2">
              {ENROLMENT_OUTLINE.map(({ icon: Icon, title, text: detail }, index) => (
                <li key={title} className="flex gap-3 rounded-2xl bg-paper-bright p-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-teal shadow-sm"><Icon className="size-4" aria-hidden /></span>
                  <span><span className="block text-sm font-bold">{index + 1}. {title}</span><span className="mt-0.5 block text-xs leading-5 text-slate">{detail}</span></span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </EnrolmentLayout>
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

  const docsToPick = [...required, ...optionalId]

  return (
    <EnrolmentLayout summary={summary}>
    <div className={cardClass}>
      <Stepper step={step} />
      <h2 ref={headingRef} tabIndex={-1} className="mt-7 font-display text-2xl font-bold outline-none sm:text-3xl">{STEPS[step]}</h2>

      {step < 4 ? (
        <form ref={formRef} onSubmit={next_} noValidate className="mt-6 space-y-5" key={step}>
          {step === 0 && (
            <fieldset>
              <legend className="text-xs font-bold uppercase tracking-wider text-slate">Course date</legend>
              <div className="mt-3 grid gap-2">
                {sessions.map((item) => {
                  const full = item.remaining === 0 || item.status === 'full'
                  const selected = sessionId === item.id
                  const parts = dateParts(item.startDate)
                  const few = !full && item.remaining !== undefined && item.remaining <= 3
                  return (
                    <label key={item.id} className={`group flex items-center gap-4 rounded-2xl border-2 p-3 transition has-focus-visible:ring-2 has-focus-visible:ring-teal sm:p-4 ${full ? 'cursor-not-allowed border-line opacity-55' : 'cursor-pointer hover:border-ink/40'} ${selected ? 'border-ink bg-paper-bright' : 'border-line bg-white'}`}>
                      <input type="radio" name="session" value={item.id} disabled={full} checked={selected} onChange={() => { setSessionId(item.id); setErrors({}) }} className="sr-only" />
                      <span className={`flex size-14 shrink-0 flex-col items-center justify-center rounded-xl transition ${selected ? 'bg-ink text-white' : 'bg-mist text-ink'}`} aria-hidden>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-80">{parts.month}</span>
                        <span className="font-display text-xl font-black leading-none">{parts.day}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">{parts.weekday}, {formatDate(item.startDate)}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate">
                          <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{CAMPUSES.find((c) => c.id === item.campus)?.name}</span>
                          {full ? <span className="font-semibold text-danger">Fully booked</span> : item.remaining !== undefined && <span className={few ? 'rounded-full bg-sand-soft px-2 py-0.5 text-xs font-bold text-sand-ink' : ''}>{few ? `Only ${item.remaining} left` : `${item.remaining} places left`}</span>}
                        </span>
                      </span>
                      <span className="hidden shrink-0 sm:block"><CoursePrice course={course} /></span>
                      <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition ${selected ? 'border-ink bg-ink text-white' : 'border-line'}`} aria-hidden>{selected && <Check className="size-3.5" />}</span>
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
                <DateOfBirthField label="Date of birth" name="dob" value={dob} onChange={(e) => setDob(e.target.value)} error={errors.dob} />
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
    </EnrolmentLayout>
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
