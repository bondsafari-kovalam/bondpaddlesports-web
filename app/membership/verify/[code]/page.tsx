import type { Metadata } from 'next'
import { CheckCircle2, CircleAlert, CircleX } from 'lucide-react'
import { MembershipShell } from '@/components/membership/membership-shell'
import { checkCard } from '@/services/member-card.service'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Membership check | Bond Safari', robots: { index: false, follow: false, noarchive: true }, referrer: 'no-referrer' }

type Props = { params: Promise<{ code: string }> }

const ANSWERS = {
  valid: { icon: CheckCircle2, style: 'bg-teal-strong text-white', title: 'Valid membership', text: 'This Bond Safari membership is active today.' },
  invalid: { icon: CircleX, style: 'bg-danger text-white', title: 'Not valid', text: 'This code doesn’t belong to an active Bond Safari membership.' },
  unknown: { icon: CircleAlert, style: 'bg-sand-soft text-sand-ink', title: 'Couldn’t check', text: 'Please try again in a moment.' },
}

/** What anyone sees after scanning a card's QR code: valid or not, and nothing about the member. */
export default async function MembershipCheckPage({ params }: Props) {
  const valid = await checkCard((await params).code)
  const { icon: Icon, style, title, text } = ANSWERS[valid === null ? 'unknown' : valid ? 'valid' : 'invalid']
  return (
    <MembershipShell title="Membership check" narrow>
      <div role="status" className={`flex flex-col items-center rounded-3xl px-6 py-12 text-center ${style}`}>
        <Icon className="size-14" strokeWidth={1.5} aria-hidden />
        <h2 className="mt-5 font-display text-3xl font-black tracking-tight">{title}</h2>
        <p className="mt-2 text-sm leading-6 opacity-85">{text}</p>
      </div>
      <p className="mt-6 text-center text-sm leading-6 text-slate">For privacy, no member details are shown here. Bond Safari staff check the name and benefits in the admin panel.</p>
    </MembershipShell>
  )
}
