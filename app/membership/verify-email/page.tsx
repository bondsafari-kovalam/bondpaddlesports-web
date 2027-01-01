import type { Metadata } from 'next'
import { AuthCard } from '@/components/academy/learner-auth'
import { MemberVerifyEmail } from '@/components/membership/member-auth'
import { MembershipShell } from '@/components/membership/membership-shell'

export const metadata: Metadata = { title: 'Confirm your email | Bond Safari Membership', robots: { index: false, follow: false }, referrer: 'no-referrer' }

type Props = { searchParams: Promise<{ token?: string | string[] }> }

/** Opened from the e-mail: /membership/verify-email?token=… (the API's MEMBERSHIP_PAGES_URL + /verify-email). */
export default async function Page({ searchParams }: Props) {
  const { token } = await searchParams
  return (
    <MembershipShell title="Confirm your email" narrow>
      <AuthCard title="Confirm your email address"><MemberVerifyEmail token={typeof token === 'string' ? token : undefined} /></AuthCard>
    </MembershipShell>
  )
}
