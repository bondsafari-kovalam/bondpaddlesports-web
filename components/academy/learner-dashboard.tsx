'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Award, Bell, CalendarDays, FileText, Loader2, LogIn, LogOut, MailWarning, MapPin, TrendingUp, Upload, Wallet } from 'lucide-react'
import { primaryButton } from '@/components/academy/form-kit'
import { EnrolmentStatusBadge, HoldCountdown } from '@/components/academy/enrolment'
import { LearnerDocuments } from '@/components/academy/learner-documents'
import { LearnerProfileForm } from '@/components/academy/learner-profile'
import { focusRing } from '@/components/locations/primitives'
import { CAMPUSES } from '@/lib/academy'
import { DOCUMENT_KIND_LABELS, ENROLMENT_STATUS, PAYMENT_STATUS, minorToRupees } from '@/lib/academy-service'
import { formatMinor } from '@/lib/money'
import { campusIdOf } from '@/lib/mappers/academy.mapper'
import { payForEnrolment } from '@/services/learner-payment.service'
import { isUnauthorized, learnerErrorMessage, learnerService } from '@/services/learner.service'
import { useLearner } from '@/store/learner.store'
import type { CourseProgressStatus, LearnerDashboardData, LearnerDocument, LearnerEnrolment, LearnerPayment } from '@/types/learner'

function Card({ icon: Icon, title, children }: { icon: typeof Award; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-paper-bright p-4">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate"><Icon className="size-4 text-teal" aria-hidden />{title}</p>
      <div className="mt-2 text-sm">{children}</div>
    </div>
  )
}

const PROGRESS: Record<CourseProgressStatus, string> = {
  awaiting_confirmation: 'Awaiting confirmation',
  upcoming: 'Upcoming',
  in_progress: 'In progress',
  completed: 'Course dates completed',
}

const formatDate = (value: string) => new Date(value.length === 10 ? `${value}T00:00:00` : value).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
const campusName = (code?: string | null) => CAMPUSES.find((item) => item.id === campusIdOf(code))?.name ?? '—'
const cancellable = (enrolment: LearnerEnrolment) => ['pending', 'payment_pending'].includes(enrolment.status) && minorToRupees(enrolment.amounts.amountPaidMinor) === 0

function EnrolmentCard({ enrolment, progress, onChanged, onSignedOut }: { enrolment: LearnerEnrolment; progress?: CourseProgressStatus; onChanged: () => Promise<void>; onSignedOut: () => void }) {
  const [busy, setBusy] = useState<'' | 'pay' | 'cancel'>('')
  const [note, setNote] = useState('')
  const missing = enrolment.requiredDocuments.filter((kind) => !enrolment.documents.some((doc) => doc.kind === kind && doc.verification.status !== 'rejected'))
  const paid = minorToRupees(enrolment.amounts.amountPaidMinor)
  const balance = minorToRupees(enrolment.amounts.balanceDueMinor)
  const canPay = !!enrolment.nextPayment && (enrolment.status === 'payment_pending' || enrolment.status === 'confirmed')

  async function pay() {
    if (busy) return
    setBusy('pay')
    setNote('')
    const outcome = await payForEnrolment(enrolment.id)
    if (outcome.status === 'paid') await onChanged()
    else if (outcome.status !== 'dismissed') setNote(outcome.message)
    setBusy('')
  }

  async function cancel() {
    if (busy || !window.confirm(`Cancel your enrolment ${enrolment.reference}? Your place will be released.`)) return
    setBusy('cancel')
    setNote('')
    try {
      await learnerService.cancelEnrolment(enrolment.id)
      await onChanged()
    } catch (error) {
      if (isUnauthorized(error)) return onSignedOut()
      setNote(learnerErrorMessage(error, 'We couldn’t cancel this enrolment.'))
    } finally {
      setBusy('')
    }
  }

  return (
    <article className="rounded-3xl bg-white p-6 ring-1 ring-ink/5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-slate">Ref {enrolment.reference}</p>
          <h3 className="mt-1 font-display text-2xl font-bold">{enrolment.course ? <Link href={`/academy/courses/${enrolment.course.slug}`} className="hover:text-teal">{enrolment.course.name}</Link> : 'Course'}</h3>
        </div>
        <EnrolmentStatusBadge status={enrolment.status} />
      </div>
      <p className="mt-3 text-sm text-slate-strong">{enrolment.statusReason ?? ENROLMENT_STATUS[enrolment.status]?.guidance}</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Card icon={CalendarDays} title="Date">{enrolment.batch ? <>{formatDate(enrolment.batch.startDate)}{enrolment.batch.endDate && enrolment.batch.endDate !== enrolment.batch.startDate && <> – {formatDate(enrolment.batch.endDate)}</>}</> : '—'}</Card>
        <Card icon={MapPin} title="Location">{campusName(enrolment.batch?.campus)}</Card>
        <Card icon={Wallet} title="Payment">
          {PAYMENT_STATUS[enrolment.paymentStatus] ?? enrolment.paymentStatus}
          {paid > 0 && <> · {formatMinor(enrolment.amounts.amountPaidMinor)} paid</>}
          {balance > 0 && enrolment.status !== 'cancelled' && enrolment.status !== 'rejected' && <> · <strong>{formatMinor(enrolment.amounts.balanceDueMinor)} due</strong>{enrolment.balanceDueDate && enrolment.status === 'confirmed' && <> by {formatDate(enrolment.balanceDueDate)}</>}</>}
          {enrolment.status === 'payment_pending' && enrolment.holdExpiresAt && <span className="mt-1 block text-xs text-slate"><HoldCountdown until={enrolment.holdExpiresAt} /></span>}
        </Card>
        <Card icon={FileText} title="Documents">{enrolment.documents.length ? enrolment.documents.map((doc) => <span key={doc.id} className="block truncate">{doc.file.name} · {doc.verification.status}</span>) : 'None uploaded'}</Card>
        <Card icon={Upload} title="Still needed">{missing.length ? missing.map((kind) => DOCUMENT_KIND_LABELS[kind]).join(', ') : 'Nothing outstanding'}</Card>
        <Card icon={TrendingUp} title="Progress">{progress ? PROGRESS[progress] : enrolment.status === 'cancelled' || enrolment.status === 'rejected' ? '—' : 'Awaiting confirmation'}<span className="mt-1 block text-xs text-slate">Based on course dates</span></Card>
      </div>
      {note && <p role="alert" className="mt-4 rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger">{note}</p>}
      {(canPay || cancellable(enrolment)) && (
        <div className="mt-5 flex flex-wrap gap-3">
          {canPay && <button type="button" onClick={() => void pay()} disabled={!!busy} className={primaryButton}>{busy === 'pay' && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />}Pay {enrolment.nextPayment!.purpose === 'balance' ? 'balance' : ''} {formatMinor(enrolment.nextPayment!.amountMinor)}</button>}
          {cancellable(enrolment) && <button type="button" onClick={() => void cancel()} disabled={!!busy} className={`inline-flex min-h-12 items-center rounded-2xl border border-ink/20 px-6 text-sm font-bold ${focusRing}`}>{busy === 'cancel' && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />}Cancel enrolment</button>}
        </div>
      )}
      {enrolment.status === 'confirmed' && paid > 0 && <p className="mt-4 text-xs text-slate">To cancel a paid enrolment, please <a href="/academy#contact" className="font-bold text-teal">contact the Academy</a>; refunds follow the cancellation policy.</p>}
      <p className="mt-4 flex items-center gap-2 text-xs text-slate"><Bell className="size-4" aria-hidden />Joining instructions: sent once your enrolment is confirmed and reviewed</p>
    </article>
  )
}

function PaymentHistory({ payments }: { payments: LearnerPayment[] }) {
  if (!payments.length) return <p className="text-sm text-slate">No payments yet.</p>
  return (
    <div className="overflow-x-auto rounded-3xl bg-white ring-1 ring-ink/5">
      <table className="w-full min-w-[36rem] text-left text-sm">
        <thead className="text-xs uppercase tracking-wider text-slate"><tr><th className="px-6 py-3 font-bold">Date</th><th className="px-3 py-3 font-bold">Enrolment</th><th className="px-3 py-3 font-bold">For</th><th className="px-3 py-3 font-bold">Status</th><th className="px-6 py-3 text-right font-bold">Amount</th></tr></thead>
        <tbody className="divide-y divide-mist">
          {payments.map((payment) => (
            <tr key={payment.id}>
              <td className="px-6 py-3">{formatDate(payment.capturedAt ?? payment.createdAt)}</td>
              <td className="px-3 py-3">{payment.enrolmentReference ?? '—'}</td>
              <td className="px-3 py-3 capitalize">{payment.purpose}</td>
              <td className="px-3 py-3 capitalize">{payment.status.replaceAll('_', ' ')}{payment.failureReason && <span className="block text-xs text-slate normal-case">{payment.failureReason}</span>}</td>
              <td className="px-6 py-3 text-right font-semibold">{formatMinor(payment.amountMinor)}{minorToRupees(payment.refundedMinor) > 0 && <span className="block text-xs font-normal text-slate">{formatMinor(payment.refundedMinor)} refunded</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

type Data = { dashboard: LearnerDashboardData; enrolments: LearnerEnrolment[]; payments: LearnerPayment[]; documents: LearnerDocument[] }

async function fetchAll(): Promise<Data> {
  const [dashboard, enrolments, payments, documents] = await Promise.all([learnerService.dashboard(), learnerService.enrolments(), learnerService.payments(), learnerService.documents()])
  return { dashboard, enrolments: enrolments.items, payments: payments.items, documents }
}

/** The signed-in learner's Academy account: enrolments, payments, documents, progress and profile. */
export function LearnerDashboard() {
  const { status, profile, refresh, setProfile, signOut } = useLearner()
  const [data, setData] = useState<Data | null>(null)
  const [loadError, setLoadError] = useState('')
  const [resend, setResend] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [signingOut, setSigningOut] = useState(false)

  const apply = useCallback((next: Data) => {
    setData(next)
    setProfile(next.dashboard.profile)
    setLoadError('')
  }, [setProfile])
  const fail = useCallback(async (error: unknown) => {
    if (isUnauthorized(error)) await refresh()
    else setLoadError(learnerErrorMessage(error, 'We couldn’t load your courses.'))
  }, [refresh])
  const load = useCallback(() => fetchAll().then(apply, fail), [apply, fail])

  useEffect(() => { if (status === 'unknown') void refresh() }, [status, refresh])
  useEffect(() => { if (status === 'signed-in') fetchAll().then(apply, fail) }, [status, apply, fail])

  if (status === 'unknown' || status === 'loading' || (status === 'signed-in' && !data && !loadError)) {
    return <div className="flex min-h-64 items-center justify-center" aria-busy="true"><Loader2 className="size-8 animate-spin text-teal" aria-label="Loading your courses" /></div>
  }

  if (status === 'signed-out' || !profile) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center shadow-[0_20px_60px_color-mix(in_srgb,var(--color-ink)_10%,transparent)]">
        <LogIn className="mx-auto size-10 text-teal" strokeWidth={1.4} aria-hidden />
        <h2 className="mt-4 font-display text-2xl font-bold">Sign in to see your courses</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate">Your Academy enrolments, documents, payments and course progress live in your Academy account.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a href="/academy/login" className={primaryButton}>Sign in</a>
          <a href="/academy/register" className={`inline-flex min-h-12 items-center rounded-2xl border border-ink/20 px-6 text-sm font-bold ${focusRing}`}>Create an account</a>
        </div>
      </div>
    )
  }

  if (status === 'error' || !data) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-ink/5">
        <h2 className="font-display text-2xl font-bold">We couldn’t load your courses</h2>
        <p className="mt-2 text-sm text-slate">{loadError || 'Please check your connection and try again.'}</p>
        <button type="button" onClick={() => void (status === 'error' ? refresh() : load())} className={`mt-6 ${primaryButton}`}>Try again</button>
      </div>
    )
  }

  const progressById = new Map(data.dashboard.progress.map((item) => [item.enrolmentId, item.status]))
  const current = data.enrolments.filter((item) => ['pending', 'payment_pending', 'confirmed'].includes(item.status) && progressById.get(item.id) !== 'completed')
  const past = data.enrolments.filter((item) => !current.includes(item))
  const { totals, payments, documents } = data.dashboard

  async function resendVerification() {
    setResend('sending')
    try {
      await learnerService.resendVerification()
      setResend('sent')
    } catch {
      setResend('error')
    }
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-lg">Hello, <strong>{profile.fullName}</strong></p>
        <button type="button" disabled={signingOut} onClick={async () => { setSigningOut(true); await signOut() }} className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-ink/20 px-5 text-sm font-bold ${focusRing}`}>{signingOut ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LogOut className="size-4" aria-hidden />}Sign out</button>
      </div>

      {!profile.emailVerified && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sand-soft p-4 text-sm text-sand-ink">
          <p className="flex items-center gap-2"><MailWarning className="size-4 shrink-0" aria-hidden />Please verify your email address using the link we sent to {profile.email}.</p>
          {resend === 'sent' ? <span role="status" className="font-bold">New link sent.</span> : <button type="button" onClick={() => void resendVerification()} disabled={resend === 'sending'} className={`font-bold underline ${focusRing}`}>{resend === 'sending' ? 'Sending…' : resend === 'error' ? 'Couldn’t send. Try again' : 'Send a new link'}</button>}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card icon={Award} title="Courses"><p className="font-display text-2xl font-bold">{totals.enrolledCourses}</p></Card>
        <Card icon={CalendarDays} title="Confirmed"><p className="font-display text-2xl font-bold">{totals.confirmed}</p></Card>
        <Card icon={Wallet} title="Total paid"><p className="font-display text-2xl font-bold">{formatMinor(payments.totalPaidMinor)}</p></Card>
        <Card icon={FileText} title="Documents"><p className="font-display text-2xl font-bold">{documents.total}</p><p className="text-xs text-slate">{documents.pending} awaiting review</p></Card>
      </div>

      {data.dashboard.upcoming.length > 0 && (
        <section aria-labelledby="dates">
          <h2 id="dates" className="font-display text-2xl font-bold">Upcoming dates</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {data.dashboard.upcoming.map((item) => (
              <li key={item.enrolmentId} className="rounded-2xl bg-paper-bright p-4 text-sm">
                <p className="font-bold">{item.course?.name}</p>
                <p className="text-slate">{item.batch && formatDate(item.batch.startDate)} · {campusName(item.batch?.campus)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="upcoming"><h2 id="upcoming" className="font-display text-2xl font-bold">My courses</h2><div className="mt-4 space-y-4">{current.length ? current.map((enrolment) => <EnrolmentCard key={enrolment.id} enrolment={enrolment} progress={progressById.get(enrolment.id)} onChanged={load} onSignedOut={() => void refresh()} />) : <p className="text-sm text-slate">No current courses. <Link href="/academy/courses" className="font-bold text-teal">Browse courses</Link></p>}</div></section>

      <section aria-labelledby="past"><h2 id="past" className="font-display text-2xl font-bold">Past courses & certificates</h2>{past.length ? <div className="mt-4 space-y-4">{past.map((enrolment) => <EnrolmentCard key={enrolment.id} enrolment={enrolment} progress={progressById.get(enrolment.id)} onChanged={load} onSignedOut={() => void refresh()} />)}</div> : <p className="mt-3 text-sm text-slate">Completed courses will appear here. Issued certificates can be checked on the <a href="/academy/certificate-check" className="font-bold text-teal">certificate check</a> page.</p>}</section>

      <section aria-labelledby="payments"><h2 id="payments" className="font-display text-2xl font-bold">Payment history</h2><div className="mt-4"><PaymentHistory payments={data.payments} /></div></section>

      <section aria-labelledby="documents"><h2 id="documents" className="font-display text-2xl font-bold">Documents</h2><div className="mt-4"><LearnerDocuments documents={data.documents} enrolments={data.enrolments} missing={documents.missing} onChange={load} /></div></section>

      <section aria-labelledby="profile"><h2 id="profile" className="font-display text-2xl font-bold">My details</h2><div className="mt-4"><LearnerProfileForm profile={profile} onSaved={setProfile} /></div></section>
    </div>
  )
}
