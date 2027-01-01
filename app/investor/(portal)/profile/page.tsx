import type { Metadata } from 'next'
import { CheckCircle2, LogOut, MonitorSmartphone, Phone, UserRound } from 'lucide-react'
import { PageIntro } from '@/components/investor/portal-ui'
import { formatDateTime } from '@/components/investor/preview/preview-ui'
import { focusRing } from '@/components/locations/primitives'
import { deviceToken, requireInvestorSession } from '@/lib/investor/session'
import { forgetDevice, logout } from '../../actions'

export const metadata: Metadata = { title: 'Your details' }

const button = `inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-5 text-sm font-semibold text-ink transition hover:border-ink ${focusRing}`

export default async function ProfilePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { person, expiresAt } = await requireInvestorSession()
  const { device } = await searchParams
  // Only a browser that confirmed the number by SMS code has one (none while the code is paused in the API).
  const confirmedDevice = Boolean(await deviceToken())
  const details = [
    { icon: UserRound, label: 'Name', value: person.fullName },
    { icon: Phone, label: 'Mobile number', value: person.phone },
    { icon: CheckCircle2, label: 'Number saved', value: `${formatDateTime(person.verifiedAt)} IST` },
    { icon: MonitorSmartphone, label: 'Sign-ins with this number', value: String(person.visitCount) },
  ]
  return (
    <>
      <PageIntro eyebrow="Your account" title="Your details">
        <p>The name and mobile number you gave when signing in. Bond Paddle Sports uses them to know who is viewing the portal.</p>
      </PageIntro>

      <div className="mt-8 grid max-w-4xl gap-5 lg:grid-cols-2">
        <section aria-labelledby="details-title" className="rounded-3xl border border-line bg-paper-bright p-6">
          <h2 id="details-title" className="font-display text-lg font-bold tracking-tight">Signed in as</h2>
          <dl className="mt-4 space-y-4">
            {details.map((item) => (
              <div key={item.label} className="flex gap-3">
                <item.icon className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden />
                <div><dt className="text-xs font-bold uppercase tracking-wider text-slate">{item.label}</dt><dd className="mt-0.5 font-semibold tabular-nums">{item.value}</dd></div>
              </div>
            ))}
          </dl>
          <p className="mt-5 border-t border-line pt-4 text-xs leading-5 text-slate">To use another number, sign out and sign in again with it. This session ends {formatDateTime(expiresAt)} IST.</p>
        </section>

        <section aria-labelledby="device-title" className="rounded-3xl border border-line bg-paper-bright p-6">
          <h2 id="device-title" className="font-display text-lg font-bold tracking-tight">This device</h2>
          <p className="mt-2 text-sm leading-6 text-slate-strong">{confirmedDevice ? 'This browser has confirmed your number. On a shared computer, forget it and sign out.' : 'On a shared computer, sign out when you have finished.'}</p>
          {device === 'forgotten' && <p role="status" className="mt-4 rounded-xl bg-sand-soft p-3 text-sm font-semibold text-sand-ink">Done. This browser is forgotten.</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            {confirmedDevice && <form action={forgetDevice}><button type="submit" className={button}><MonitorSmartphone className="size-4" aria-hidden />Forget this device</button></form>}
            <form action={logout}><button type="submit" className={button}><LogOut className="size-4" aria-hidden />Sign out</button></form>
          </div>
        </section>
      </div>
    </>
  )
}
