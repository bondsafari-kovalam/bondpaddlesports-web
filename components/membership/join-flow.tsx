'use client'

import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Check, CheckCircle2, Copy, IdCard, Info, Loader2, LockKeyhole, MailCheck, Plus, RefreshCw, X } from 'lucide-react'
import { ChoiceField, DateOfBirthField, TextField, primaryButton } from '@/components/academy/form-kit'
import { AuthCard, FormError, SubmitButton, linkClass, useFocusFirstError } from '@/components/academy/learner-auth'
import { focusRing } from '@/components/locations/primitives'
import { JoinAccount, PHONE_ERROR } from '@/components/membership/member-auth'
import { MembershipCard } from '@/components/membership/membership-card'
import { formatRupee, joinHref, joinPrice, memberDate, planValidity, type MembershipPlan } from '@/lib/membership'
import { fixedName, rememberJoin, stageFor, upgradeFrom, type JoinStage } from '@/lib/membership-join'
import { formatMinor } from '@/lib/money'
import { toE164 } from '@/lib/phone'
import { ROUTES } from '@/lib/site'
import { fieldErrors, isUnauthorized } from '@/services/learner.service'
import { hasCode, memberErrorMessage, memberService, payForMembership } from '@/services/member.service'
import type { CurrentMembership, JoinedMembership, MemberAccount } from '@/types/membership'

type Person = { key: number; fullName: string; relationship: string; dateOfBirth: string }
type Details = { fullName: string; phone: string; people: Person[] }

const STEPS = ['Your account', 'Your details', 'Review', 'Your card']
const STEP_OF: Record<JoinStage, number> = { account: 0, verify: 0, details: 1, review: 2, resume: 2, confirming: 2, joined: 3, member: 3 }

const quiet = `inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-ink/20 px-5 text-sm font-bold text-ink transition hover:border-ink disabled:opacity-60 ${focusRing}`
const contact = <a href={`${ROUTES.contact}?type=Membership`} className={linkClass}>contact us</a>

function Steps({ step }: { step: number }) {
  return (
    <div>
      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-teal-strong md:hidden">Step {step + 1} of {STEPS.length} · {STEPS[step]}</p>
      <ol className="mt-3 grid grid-cols-4 md:mt-0" aria-label="Joining progress">
        {STEPS.map((label, index) => {
          const done = index < step || step === STEPS.length - 1
          const current = index === step
          return (
            <li key={label} aria-current={current ? 'step' : undefined} className="min-w-0">
              <div className="flex items-center">
                <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold transition ${done ? 'bg-teal text-white' : current ? 'bg-ink text-white ring-4 ring-sand/40' : 'bg-mist text-slate'}`}>{done ? <Check className="size-4" aria-hidden /> : index + 1}</span>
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

function Note({ children }: { children: ReactNode }) {
  return <p className="flex gap-2 rounded-2xl bg-mist p-4 text-sm leading-6 text-slate-strong"><Info className="mt-1 size-4 shrink-0 text-teal" aria-hidden /><span>{children}</span></p>
}

/** The plan being joined: price, validity and benefits, beside every step. */
function Summary({ plan, optionId, price }: { plan: MembershipPlan; optionId?: string; price: number }) {
  const option = plan.options.find((item) => item.id === optionId)
  const included = [...plan.benefits, ...plan.features]
  return (
    <div className="rounded-3xl bg-ink p-6 text-white sm:p-7">
      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-sand">Your membership</p>
      <p className="mt-2 font-display text-2xl font-bold leading-tight">{plan.name}</p>
      {option && plan.options.length > 1 && <p className="mt-1 text-sm text-white/70">{option.name}{option.coverage && ` · ${option.coverage}`}</p>}
      <p className="mt-5 flex items-baseline gap-2" aria-live="polite"><span className="font-display text-4xl font-black">{price ? formatRupee(price) : 'Free'}</span>{price > 0 && plan.earlyBird && plan.options.length === 1 && <span className="text-xs font-bold text-sand">Early-bird price</span>}</p>
      <p className="mt-1 text-sm text-white/70">{planValidity(plan)}{price > 0 && ' · one payment, no automatic renewal'}</p>
      {included.length > 0 && (
        <details className="group mt-5 border-t border-white/10 pt-4 lg:hidden">
          <summary className={`cursor-pointer text-sm font-bold text-teal-pale ${focusRing}`}>What’s included</summary>
          <Included items={included} />
        </details>
      )}
      {included.length > 0 && <div className="mt-5 hidden border-t border-white/10 pt-5 lg:block"><Included items={included} /></div>}
      <p className="mt-5 flex gap-2 border-t border-white/10 pt-4 text-xs leading-5 text-white/70"><IdCard className="mt-0.5 size-4 shrink-0 text-sand" aria-hidden />Show your card at Bond Safari to use your benefits. They don’t apply to online bookings yet.</p>
    </div>
  )
}
const Included = ({ items }: { items: string[] }) => <ul className="mt-3 space-y-2.5 lg:mt-0">{items.map((item) => <li key={item} className="flex gap-3 text-sm leading-6"><Check className="mt-1 size-4 shrink-0 text-sand" aria-hidden />{item}</li>)}</ul>

// ---- confirm e-mail ----------------------------------------------------------------------------------------------------

function ConfirmEmail({ account, onVerified, onSignedOut }: { account: MemberAccount; onVerified: (account: MemberAccount) => void; onSignedOut: () => void }) {
  const [busy, setBusy] = useState<'' | 'check' | 'send'>('')
  const [note, setNote] = useState('')
  const [problem, setProblem] = useState('')

  const check = useCallback(async (asked: boolean) => {
    try {
      const next = await memberService.account()
      if (next.emailVerified) onVerified(next)
      else if (asked) setNote('Not confirmed yet. Open the link in the email, then check again.')
    } catch (error) {
      if (isUnauthorized(error)) onSignedOut()
      else if (asked) setProblem(memberErrorMessage(error))
    }
  }, [onVerified, onSignedOut])

  // The link opens in another tab (or on a phone): notice it on return, and every 15 seconds while this page is visible.
  useEffect(() => {
    const look = () => { if (document.visibilityState === 'visible') void check(false) }
    document.addEventListener('visibilitychange', look)
    const timer = setInterval(look, 15_000)
    return () => { document.removeEventListener('visibilitychange', look); clearInterval(timer) }
  }, [check])

  async function run(kind: 'check' | 'send') {
    if (busy) return
    setBusy(kind)
    setNote('')
    setProblem('')
    if (kind === 'check') await check(true)
    else {
      try {
        const { sent } = await memberService.resendVerification()
        if (sent) setNote('We’ve asked for a new email. It can take a minute; please check your spam folder too.')
        else await check(true)
      } catch (error) {
        setProblem(memberErrorMessage(error))
      }
    }
    setBusy('')
  }

  return (
    <div className="space-y-5">
      <div className="flex gap-4 rounded-2xl bg-success-soft p-5 text-sm leading-6 text-success"><MailCheck className="mt-0.5 size-5 shrink-0" aria-hidden /><p>Open the link we emailed to <strong className="[overflow-wrap:anywhere]">{account.email}</strong>. This page moves on by itself once it’s confirmed.</p></div>
      {problem && <FormError>{problem}</FormError>}
      <p role="status" className={note ? 'text-sm font-semibold text-slate-strong' : 'sr-only'}>{note}</p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={() => run('check')} disabled={!!busy} className={primaryButton}>{busy === 'check' && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />}I’ve confirmed it</button>
        <button type="button" onClick={() => run('send')} disabled={!!busy} className={quiet}>{busy === 'send' && <Loader2 className="size-4 animate-spin" aria-hidden />}Send the email again</button>
      </div>
    </div>
  )
}

// ---- details -----------------------------------------------------------------------------------------------------------

function DetailsForm({ plan, optionId, onOption, details, lockedName, relationships, onSave }: {
  plan: MembershipPlan
  optionId?: string
  onOption: (id: string) => void
  details: Details
  lockedName?: string
  relationships: string[]
  onSave: (details: Details) => void
}) {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [people, setPeople] = useState(details.people)
  const { formRef, focusErrors } = useFocusFirstError()
  const group = useId()
  const choices = plan.options.filter((item) => item.joinable)
  const extra = (plan.options.find((item) => item.id === optionId)?.people ?? 1) - 1
  const shown = relationships.length ? people.slice(0, extra) : []

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const get = (name: string) => String(data.get(name) ?? '').trim()
    const fullName = lockedName ?? get('fullName')
    const phone = toE164(get('phone'))
    const named = shown.map((person) => ({ ...person, fullName: get(`name-${person.key}`), relationship: get(`relationship-${person.key}`), dateOfBirth: get(`dob-${person.key}`) }))
    const e: Record<string, string> = {}
    if (fullName.length < 2) e.fullName = 'Enter your full name.'
    if (!phone) e.phone = PHONE_ERROR
    for (const person of named) {
      if (person.fullName.length < 2) e[`name-${person.key}`] = 'Enter their full name.'
      if (!person.relationship) e[`relationship-${person.key}`] = 'Choose one.'
      if (person.dateOfBirth && person.dateOfBirth > new Date().toISOString().slice(0, 10)) e[`dob-${person.key}`] = 'Enter a date in the past.'
    }
    setErrors(e)
    if (Object.keys(e).length) return focusErrors()
    onSave({ fullName, phone: phone!, people: named })
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-8">
      {choices.length > 1 && (
        <fieldset>
          <legend className="text-xs font-bold uppercase tracking-wider text-slate">Choose your option</legend>
          <div className="mt-3 grid gap-3">
            {choices.map((item) => (
              <label key={item.id} className={`flex cursor-pointer items-center gap-4 rounded-2xl border p-4 transition has-focus-visible:ring-2 has-focus-visible:ring-teal ${item.id === optionId ? 'border-ink bg-paper-bright ring-1 ring-ink' : 'border-line hover:border-ink/40'}`}>
                <input type="radio" name={`option-${group}`} value={item.id} checked={item.id === optionId} onChange={() => onOption(item.id)} className="size-5 shrink-0 accent-ink [color-scheme:light]" />
                <span className="min-w-0 flex-1"><span className="block font-bold">{item.name}</span>{(item.coverage || (item.people ?? 1) > 1) && <span className="mt-0.5 block text-sm text-slate">{item.coverage ?? `Covers up to ${item.people} people`}</span>}</span>
                <span className="font-display text-lg font-black">{formatRupee(joinPrice(plan, item))}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Name on the card" name="fullName" autoComplete="name" maxLength={120} defaultValue={lockedName ?? details.fullName} readOnly={!!lockedName} error={errors.fullName} hint={lockedName ? 'Your card already carries this name. Our team can correct it.' : undefined} />
        <TextField label="Mobile number" name="phone" type="tel" autoComplete="tel" maxLength={24} defaultValue={details.phone} error={errors.phone} />
      </div>
      {extra > 0 && (relationships.length ? (
        <div className="space-y-4">
          <div>
            <h3 className="font-display text-lg font-bold">Family members</h3>
            <p className="mt-1 text-sm text-slate">This option covers you and up to {extra} more {extra === 1 ? 'person' : 'people'}.</p>
          </div>
          {shown.map((person, index) => (
            <div key={person.key} role="group" aria-label={`Family member ${index + 1}`} className="rounded-2xl border border-line bg-paper-bright p-4">
              <div className="flex items-center justify-between"><p className="text-sm font-bold">Person {index + 2}</p><button type="button" onClick={() => setPeople(people.filter((item) => item.key !== person.key))} className={`flex size-11 items-center justify-center rounded-full text-slate hover:text-ink ${focusRing}`} aria-label={`Remove person ${index + 2}`}><X className="size-4" aria-hidden /></button></div>
              <div className="mt-2 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2"><TextField label="Full name" name={`name-${person.key}`} maxLength={120} defaultValue={person.fullName} error={errors[`name-${person.key}`]} /></div>
                <ChoiceField label="Relationship" name={`relationship-${person.key}`} options={relationships} initial={person.relationship} error={errors[`relationship-${person.key}`]} />
                <DateOfBirthField label="Date of birth" name={`dob-${person.key}`} defaultValue={person.dateOfBirth} optional error={errors[`dob-${person.key}`]} />
              </div>
            </div>
          ))}
          {shown.length < extra && <button type="button" onClick={() => setPeople([...shown, { key: Date.now(), fullName: '', relationship: '', dateOfBirth: '' }])} className={quiet}><Plus className="size-4" aria-hidden />Add a person</button>}
        </div>
      ) : <Note>Family members can’t be added online yet. Please {contact} before you join if this membership is for more than one person.</Note>)}
      <SubmitButton busy={false}>Continue</SubmitButton>
    </form>
  )
}

// ---- joined ------------------------------------------------------------------------------------------------------------

function CardReady({ membership, email }: { membership: JoinedMembership; email?: string }) {
  const [copied, setCopied] = useState('')
  if (!membership.card || !membership.memberNumber) return null
  const { url, qrUrl } = membership.card
  const copy = () => navigator.clipboard.writeText(url).then(() => setCopied('Link copied.'), () => setCopied('Couldn’t copy. Open the card and copy its address instead.'))
  return (
    <div className="space-y-5">
      <MembershipCard card={{ ...membership, memberNumber: membership.memberNumber, qrUrl }} />
      <div className="flex flex-col gap-3 sm:flex-row">
        <a href={url} className={primaryButton}>Open my card</a>
        <button type="button" onClick={copy} className={quiet}><Copy className="size-4" aria-hidden />Copy card link</button>
      </div>
      <p role="status" className={copied ? 'text-sm font-semibold text-success' : 'sr-only'}>{copied}</p>
      <p className="flex gap-2 text-sm leading-6 text-slate"><LockKeyhole className="mt-1 size-4 shrink-0 text-teal" aria-hidden /><span>Your card has its own private link: save it now and don’t share it.{email && <> We also email it to <span className="[overflow-wrap:anywhere] font-semibold">{email}</span>.</>}</span></p>
    </div>
  )
}

// ---- the page ------------------------------------------------------------------------------------------------------------

export function JoinFlow({ plan, initialOption, relationships }: { plan: MembershipPlan; initialOption?: string; relationships: string[] }) {
  const router = useRouter()
  const choices = plan.options.filter((item) => item.joinable)
  const [optionId, setOptionId] = useState((choices.find((item) => item.id === initialOption) ?? choices.find((item) => item.highlight) ?? choices[0])?.id)
  const [stage, setStage] = useState<JoinStage | 'loading' | 'offline'>('loading')
  const [account, setAccount] = useState<MemberAccount | null>(null)
  const [current, setCurrent] = useState<CurrentMembership | null>(null)
  const [details, setDetails] = useState<Details>({ fullName: '', phone: '', people: [] })
  const [joined, setJoined] = useState<JoinedMembership | null>(null)
  const [accepted, setAccepted] = useState(false)
  const [termsError, setTermsError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState<'' | 'sending' | 'paying' | 'verifying'>('')
  // Synchronous guard: a fast double click can't send or pay twice before the button re-renders disabled.
  const inFlight = useRef(false)
  const top = useRef<HTMLDivElement>(null)
  const moved = useRef(false)
  const termsId = useId()

  const closedOption = plan.options.find((item) => item.id === initialOption && !item.joinable)
  const option = plan.options.find((item) => item.id === optionId)
  const price = joinPrice(plan, option)
  const { code, type } = plan
  const upgrade = upgradeFrom(plan, current)
  const pending = current?.pending

  /** Each new step starts at its top, with the keyboard and screen reader there too. */
  const go = useCallback((next: JoinStage) => {
    moved.current = true
    setStage(next)
  }, [])
  useEffect(() => {
    if (!moved.current) return
    moved.current = false
    top.current?.focus({ preventScroll: true })
    top.current?.scrollIntoView({ block: 'start' })
  }, [stage])

  /** Asks the API who is signed in and what they hold, and shows the step that follows from it. */
  const settle = useCallback(async (known?: MemberAccount) => {
    try {
      const who = known ?? (await memberService.account())
      const now = who.emailVerified ? await memberService.current() : null
      setAccount(who)
      setCurrent(now)
      setDetails((old) => ({ ...old, fullName: old.fullName || who.fullName, phone: old.phone || who.phone || '' }))
      return { stage: stageFor({ code, type }, who, now), now }
    } catch (error) {
      if (!isUnauthorized(error)) return { stage: 'offline' as const, now: null }
      setAccount(null)
      setCurrent(null)
      return { stage: 'account' as const, now: null }
    }
  }, [code, type])

  useEffect(() => {
    let on = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set only once the API has answered
    void settle().then((result) => { if (on) setStage(result.stage) })
    return () => { on = false }
  }, [settle])

  const enter = useCallback(async (who: MemberAccount) => {
    setMessage('')
    const result = await settle(who)
    if (result.stage === 'offline') setStage('offline')
    else go(result.stage)
  }, [settle, go])
  const signedOut = useCallback(() => {
    setAccount(null)
    setMessage('Please sign in again to continue.')
    go('account')
  }, [go])

  // Remember the plan for the confirmation e-mail's page.
  useEffect(() => { rememberJoin(joinHref(plan, optionId)) }, [plan, optionId])

  // After a payment the API hasn't confirmed: Razorpay's own message to the API may still be on its way.
  const confirmPaid = useCallback(async () => {
    const result = await settle()
    const held = result.now?.membership
    if (held?.card && held.planCode === plan.code) {
      setJoined(held)
      go('joined')
      return true
    }
    return false
  }, [settle, go, plan.code])
  useEffect(() => {
    if (stage !== 'confirming') return
    let left = 24
    const timer = setInterval(() => { if (left-- > 0) void confirmPaid(); else clearInterval(timer) }, 5_000)
    return () => clearInterval(timer)
  }, [stage, confirmPaid])

  function finish(membership: JoinedMembership) {
    setJoined(membership)
    if (membership.card) return go('joined')
    setMessage('We received your payment, but the membership couldn’t be started. Please contact us with the reference below and we’ll sort it out.')
    go('joined')
  }

  async function pay(application: JoinedMembership) {
    setBusy('paying')
    const outcome = await payForMembership(application.id, () => setBusy('verifying'))
    if (outcome.status === 'paid') finish(outcome.membership)
    else if (outcome.status === 'unconfirmed') go('confirming')
    else {
      // Keep the application: "Pay" then continues with the same order.
      const result = await settle()
      setMessage(outcome.status === 'dismissed' ? 'The payment window was closed, so nothing was paid. You can pay whenever you’re ready.' : outcome.message)
      setStage(result.stage === 'offline' ? 'resume' : result.stage)
    }
  }

  /** Runs one step at a time, whatever is clicked. */
  async function once(work: () => Promise<void>) {
    if (inFlight.current) return
    inFlight.current = true
    setMessage('')
    try {
      await work()
    } finally {
      inFlight.current = false
      setBusy('')
    }
  }

  const join = (event: FormEvent) => {
    event.preventDefault()
    if (!accepted) return setTermsError('Please accept the membership terms to continue.')
    void once(async () => {
      setBusy('sending')
      let application: JoinedMembership
      try {
        application = await memberService.purchase({
          planCode: plan.code,
          ...(option ? { optionCode: option.id } : {}),
          fullName: details.fullName,
          phone: details.phone,
          ...(details.people.length ? { dependants: details.people.map(({ fullName, relationship, dateOfBirth }) => ({ fullName, relationship, ...(dateOfBirth ? { dateOfBirth } : {}) })) } : {}),
          acceptTerms: true,
          termsVersion: plan.terms?.version ?? 0,
        })
      } catch (error) {
        if (isUnauthorized(error)) return signedOut()
        if (hasCode(error, 'MEMBERSHIP_TERMS_CHANGED')) {
          setAccepted(false)
          router.refresh()
          return setMessage('The membership terms have just changed. Please read and accept them again.')
        }
        if (hasCode(error, 'MEMBERSHIP_ALREADY_ACTIVE')) return void setStage((await settle()).stage)
        const fields = Object.entries(fieldErrors(error)).map(([, text]) => text)
        return setMessage(hasCode(error, 'MEMBERSHIP_SIGNUP_CLOSED') ? 'Online joining has just closed for this membership. Nothing was charged.' : fields[0] ? `Please check your details: ${fields[0]}.` : memberErrorMessage(error, 'We couldn’t save your application. Please try again.'))
      }
      if (application.status !== 'pending_payment') return finish(application)
      // Never open a payment for an amount other than the one on the page.
      if (application.amountMinor !== String(Math.round(price * 100))) {
        await settle()
        router.refresh()
        setMessage(`The price is now ${formatMinor(application.amountMinor, application.currency)}. Nothing was charged; pay below if you’re happy with it.`)
        return go('resume')
      }
      await pay(application)
    })
  }

  const signOut = () => once(async () => {
    await memberService.logout().catch(() => undefined)
    setAccount(null)
    setCurrent(null)
    setDetails({ fullName: '', phone: '', people: [] })
    setAccepted(false)
    go('account')
  })

  const working = busy !== ''
  const payLabel = busy === 'verifying' ? 'Confirming your payment…' : busy === 'paying' ? 'Opening payment…' : busy === 'sending' ? 'One moment…' : ''
  const alert = message && <FormError>{message}</FormError>
  const payNote = <p className="flex items-center justify-center gap-2 text-xs text-slate"><LockKeyhole className="size-3.5 text-teal" aria-hidden />Secure payment by Razorpay.</p>

  const signedInAs = account && !working && stage !== 'joined' && stage !== 'confirming' && (
    <p className="mt-4 px-2 text-sm text-slate">Signed in as <span className="[overflow-wrap:anywhere] font-semibold text-slate-strong">{account.email}</span>. <button type="button" onClick={signOut} className={linkClass}>Use another account</button></p>
  )

  let body: ReactNode
  if (stage === 'loading') body = <div role="status" className="flex min-h-80 items-center justify-center gap-2 rounded-3xl bg-white text-sm text-slate"><Loader2 className="size-4 animate-spin" aria-hidden />Loading…</div>
  else if (stage === 'offline') body = (
    <AuthCard title="We couldn’t load this step" intro="Check your connection and try again. Nothing was charged.">
      <button type="button" onClick={() => { setStage('loading'); void settle().then((result) => setStage(result.stage)) }} className={primaryButton}><RefreshCw className="mr-2 size-4" aria-hidden />Try again</button>
    </AuthCard>
  )
  else if (stage === 'account') body = <AuthCard title="Create your account" intro="You need it only to join, pay and renew."><div className="space-y-5">{alert}<JoinAccount onSignedIn={enter} /></div></AuthCard>
  else if (stage === 'verify' && account) body = <AuthCard title="Confirm your email"><ConfirmEmail account={account} onVerified={enter} onSignedOut={signedOut} /></AuthCard>
  else if (stage === 'details') body = (
    <AuthCard title="Your details" intro="Staff check the name on your card when you visit.">
      <div className="space-y-6">
        {alert}
        {closedOption && <Note>{plan.name} {closedOption.name} can’t be joined online yet. {choices.length > 1 ? 'You can choose another option here' : `This is ${choices[0]?.name}`}, or {contact}.</Note>}
        {upgrade && <Note>Your {upgrade.planName} membership continues until this payment is confirmed. {plan.name} then replaces it, with the same Member ID and card.</Note>}
        <DetailsForm plan={plan} optionId={optionId} onOption={setOptionId} details={details} lockedName={fixedName(current)} relationships={relationships} onSave={(next) => { setDetails(next); setMessage(''); go('review') }} />
      </div>
    </AuthCard>
  )
  else if (stage === 'review') {
    const rows: [string, ReactNode][] = [
      ['Membership', `${plan.name}${option && plan.options.length > 1 ? ` · ${option.name}` : ''}`],
      ['Name on the card', details.fullName],
      ['Mobile number', details.phone],
      ['Email', <span key="email" className="[overflow-wrap:anywhere]">{account?.email}</span>],
      ...(details.people.length ? [['Family members', details.people.map((person) => `${person.fullName} (${person.relationship})`).join(', ')] as [string, ReactNode]] : []),
      ['Validity', planValidity(plan)],
    ]
    body = (
      <AuthCard title={price ? 'Review and pay' : 'Review and join'}>
        <form onSubmit={join} noValidate className="space-y-6" aria-busy={working}>
          {alert}
          <dl className="divide-y divide-line border-y border-line text-sm">{rows.map(([label, value]) => <div key={label} className="flex justify-between gap-6 py-3"><dt className="shrink-0 text-slate">{label}</dt><dd className="min-w-0 text-right font-semibold">{value}</dd></div>)}
            <div className="flex items-baseline justify-between gap-6 py-4"><dt className="font-bold">Total</dt><dd className="font-display text-2xl font-black">{price ? formatRupee(price) : 'Free'}</dd></div>
          </dl>
          <div>
            <h3 className="text-sm font-bold">Membership terms</h3>
            <div tabIndex={0} role="region" aria-label="Membership terms" className={`mt-2 max-h-56 overflow-y-auto overscroll-contain whitespace-pre-line rounded-2xl border border-line bg-paper-bright p-4 text-sm leading-6 text-slate-strong ${focusRing}`} data-lenis-prevent>{plan.terms?.text}</div>
            <label className="mt-4 flex min-h-11 gap-3 text-sm leading-5"><input type="checkbox" checked={accepted} onChange={(event) => { setAccepted(event.target.checked); setTermsError('') }} className="mt-0.5 size-5 shrink-0 accent-ink [color-scheme:light]" aria-invalid={!!termsError} aria-describedby={termsError ? termsId : undefined} /><span>I have read and accept the membership terms.</span></label>
            {termsError && <p id={termsId} role="alert" className="ml-8 text-xs font-semibold text-danger">{termsError}</p>}
          </div>
          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            <button type="button" onClick={() => { setMessage(''); go('details') }} disabled={working} className={quiet}><ArrowLeft className="size-4" aria-hidden />Back</button>
            <div className="flex-1"><SubmitButton busy={working}>{payLabel || (price ? `Pay ${formatRupee(price)}` : 'Join free')}</SubmitButton></div>
          </div>
          {price > 0 && payNote}
        </form>
      </AuthCard>
    )
  } else if (stage === 'resume' && pending) body = (
    <AuthCard title="Finish your payment" intro="Your application is saved. Your membership starts as soon as the payment is confirmed.">
      <div className="space-y-6">
        {alert}
        <dl className="divide-y divide-line border-y border-line text-sm">
          {([['Membership', `${pending.planName}${pending.optionName ? ` · ${pending.optionName}` : ''}`], ['Name on the card', pending.memberName], ['Reference', pending.reference]] as const).map(([label, value]) => <div key={label} className="flex justify-between gap-6 py-3"><dt className="shrink-0 text-slate">{label}</dt><dd className="min-w-0 text-right font-semibold">{value}</dd></div>)}
          <div className="flex items-baseline justify-between gap-6 py-4"><dt className="font-bold">Total</dt><dd className="font-display text-2xl font-black">{formatMinor(pending.amountMinor, pending.currency)}</dd></div>
        </dl>
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <button type="button" onClick={() => { setMessage(''); go('details') }} disabled={working} className={quiet}>Change details</button>
          <button type="button" onClick={() => once(() => pay(pending))} disabled={working} className={`${primaryButton} flex-1`}>{working && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />}{payLabel || `Pay ${formatMinor(pending.amountMinor, pending.currency)}`}</button>
        </div>
        {payNote}
      </div>
    </AuthCard>
  )
  else if (stage === 'confirming') body = (
    <AuthCard title="Confirming your payment">
      <div className="space-y-5">
        <p role="status" className="flex gap-3 rounded-2xl bg-sand-soft p-5 text-sm leading-6 text-sand-ink"><Loader2 className="mt-1 size-4 shrink-0 animate-spin" aria-hidden /><span>Your payment went through at Razorpay and we’re waiting for its confirmation. This usually takes a minute. <strong>Please don’t pay again.</strong></span></p>
        {alert}
        <button type="button" disabled={working} onClick={() => once(async () => { setBusy('verifying'); if (!(await confirmPaid())) setMessage('Not confirmed yet. Your membership starts by itself once it is; you can come back to this page later.') })} className={quiet}>{working ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />}Check again</button>
        <p className="text-sm text-slate">Still waiting after an hour? Please {contact}.</p>
      </div>
    </AuthCard>
  )
  else {
    const shown = stage === 'joined' ? joined : current?.membership
    body = (
      <AuthCard title={stage === 'member' ? 'You’re already a member' : shown?.card ? `Welcome, ${shown.memberName.split(' ')[0]}!` : 'We need to check something'}>
        <div className="space-y-6">
          {alert}
          {shown?.card && (stage === 'joined'
            ? <p role="status" className="flex gap-3 rounded-2xl bg-success-soft p-5 text-sm leading-6 text-success"><CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden /><span>Your {shown.planName} membership is active{shown.validUntil && ` until ${memberDate(shown.validUntil)}`}. Here is your card.</span></p>
            : <Note>You have {shown.planName}{shown.validUntil ? `, valid until ${memberDate(shown.validUntil)}` : ''}. {shown.planCode === plan.code ? 'Here is your card.' : `You can have one membership at a time, so ${plan.name} can be joined when it ends. Questions? `}{shown.planCode !== plan.code && <>Please {contact}.</>}</Note>)}
          {shown && !shown.card && <p className="text-sm">Reference: <strong>{shown.reference}</strong>. Please {contact}.</p>}
          {shown && <CardReady membership={shown} email={stage === 'joined' ? account?.email : undefined} />}
        </div>
      </AuthCard>
    )
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 lg:order-1">
        <div ref={top} tabIndex={-1} className="scroll-mt-28 outline-none" aria-label={stage in STEP_OF ? `Step ${STEP_OF[stage as JoinStage] + 1}: ${STEPS[STEP_OF[stage as JoinStage]]}` : undefined} role="group"><Steps step={stage in STEP_OF ? STEP_OF[stage as JoinStage] : 0} /></div>
        <div className="mt-6">{body}</div>
        {signedInAs}
      </div>
      <aside className="lg:sticky lg:top-28 lg:order-2" aria-label="Membership summary"><Summary plan={plan} optionId={optionId} price={price} /></aside>
    </div>
  )
}
