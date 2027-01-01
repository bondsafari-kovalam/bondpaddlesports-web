import type { Metadata } from 'next'
import { AuthCard } from '@/components/academy/learner-auth'
import { MemberResetPassword } from '@/components/membership/member-auth'
import { MembershipShell } from '@/components/membership/membership-shell'

export const metadata: Metadata = { title: 'Reset password | Bond Safari Membership', robots: { index: false, follow: false }, referrer: 'no-referrer' }

type Props = { searchParams: Promise<{ token?: string | string[] }> }

/** Opened from the e-mail: /membership/reset-password?token=… (the API's MEMBERSHIP_PAGES_URL + /reset-password). */
export default async function Page({ searchParams }: Props) {
  const { token } = await searchParams
  return (
    <MembershipShell title="Reset password" narrow>
      <AuthCard title="Choose a new password"><MemberResetPassword token={typeof token === 'string' ? token : undefined} /></AuthCard>
    </MembershipShell>
  )
}
