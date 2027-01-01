import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AuthCard } from '@/components/academy/learner-auth'
import { primaryButton } from '@/components/academy/form-kit'
import { NotifyMeButton } from '@/components/locations/notify-me'
import { JoinFlow } from '@/components/membership/join-flow'
import { MembershipShell } from '@/components/membership/membership-shell'
import { getMembership } from '@/services/membership.service'

// Prices, terms and whether joining is open are read fresh for every visit.
export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ plan: string }>; searchParams: Promise<{ option?: string | string[] }> }

const findPlan = async (code: string) => {
  const catalogue = await getMembership()
  return { catalogue, plan: catalogue.plans.find((item) => item.code === code) }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { plan } = await findPlan((await params).plan)
  return { title: `${plan ? `Join ${plan.name}` : 'Join'} | Bond Safari Membership`, robots: { index: false, follow: true } }
}

export default async function JoinMembershipPage({ params, searchParams }: Props) {
  const { catalogue, plan } = await findPlan((await params).plan)
  if (!plan) notFound()
  const { option } = await searchParams
  if (catalogue.source !== 'api' || !plan.signupOpen) {
    return (
      <MembershipShell title={`Join ${plan.name}`} narrow>
        <AuthCard title="Online joining isn’t open yet" intro={`You can’t join ${plan.name} online right now. Leave your number and we’ll tell you when it opens.`}>
          <div className="flex flex-col gap-3 sm:flex-row">
            <NotifyMeButton name={plan.name} slug={`membership-${plan.code}`} event="opens for sign-up" title={`Join ${plan.name}`} label="Notify me" variant="ink" className="min-h-12 px-7" />
            <a href="/membership" className={primaryButton}>See memberships</a>
          </div>
        </AuthCard>
      </MembershipShell>
    )
  }
  return (
    <MembershipShell title={`Join ${plan.name}`} intro={plan.details || plan.description || plan.tagline}>
      <JoinFlow plan={plan} initialOption={typeof option === 'string' ? option : undefined} relationships={catalogue.familyRelationships} />
    </MembershipShell>
  )
}
