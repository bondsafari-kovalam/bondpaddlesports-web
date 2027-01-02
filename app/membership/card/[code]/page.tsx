import type { Metadata } from 'next'
import { Info } from 'lucide-react'
import { AuthCard } from '@/components/academy/learner-auth'
import { primaryButton } from '@/components/academy/form-kit'
import { MembershipCard } from '@/components/membership/membership-card'
import { MembershipShell } from '@/components/membership/membership-shell'
import { joinHref } from '@/lib/membership'
import { ROUTES } from '@/lib/site'
import { getMemberCard } from '@/services/member-card.service'

export const dynamic = 'force-dynamic'
// The address is the key to the card: not indexed, and not passed on to other sites.
export const metadata: Metadata = { title: 'My membership card | Bond Safari', robots: { index: false, follow: false, noarchive: true }, referrer: 'no-referrer' }

type Props = { params: Promise<{ code: string }> }

/** The customer's Digital Membership Card, opened from the private link in the e-mail. */
export default async function MembershipCardPage({ params }: Props) {
  const { code } = await params
  const card = await getMemberCard(code).catch(() => undefined)
  const contact = <a href={`${ROUTES.contact}?type=Membership`} className="font-bold text-teal underline-offset-4 hover:underline">contact us</a>
  if (!card) {
    return (
      <MembershipShell title="Membership card" narrow>
        {card === null
          ? <AuthCard title="Card not found" intro="This link is incomplete or has been replaced by a newer one."><p className="text-sm leading-6 text-slate-strong">Use the link in your latest card email, or {contact}.</p></AuthCard>
          : <AuthCard title="We couldn’t load your card" intro="Please try again in a moment. At the counter, staff can also find you by your Member ID."><a href="" className={primaryButton}>Try again</a></AuthCard>}
      </MembershipShell>
    )
  }
  const usable = card.status === 'active' || card.status === 'upcoming'
  return (
    <MembershipShell title="My membership card" narrow>
      <MembershipCard card={card} />
      {usable ? (
        <div className="mt-6 rounded-3xl border border-line bg-paper-bright p-6">
          <h2 className="font-display text-lg font-bold">At Bond Safari</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-slate-strong marker:font-bold marker:text-teal">
            <li>Show this card at the counter.</li>
            <li>Staff scan the QR code and check your benefits.</li>
            <li>Benefits are applied to bookings made at the counter, not to online bookings yet.</li>
          </ol>
        </div>
      ) : (
        <div className="mt-6 space-y-4 rounded-3xl border border-line bg-paper-bright p-6">
          <p className="flex gap-2 text-sm leading-6 text-slate-strong"><Info className="mt-1 size-4 shrink-0 text-teal" aria-hidden /><span>This card can’t be used for member benefits now. If you think that’s a mistake, please {contact}.</span></p>
          {card.status === 'expired' && <a href={joinHref({ code: card.planCode })} className={primaryButton}>Renew membership</a>}
        </div>
      )}
      <p className="mt-5 text-center text-xs leading-5 text-slate">This link is private. Add the page to your bookmarks or home screen, and don’t share it.</p>
    </MembershipShell>
  )
}
