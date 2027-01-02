import type { Metadata } from 'next'
import { AuthCard } from '@/components/academy/learner-auth'
import { MemberForgotPassword } from '@/components/membership/member-auth'
import { MembershipShell } from '@/components/membership/membership-shell'

export const metadata: Metadata = { title: 'Forgot password | Bond Safari Membership', robots: { index: false, follow: false } }

export default function MembershipForgotPasswordPage() {
  return (
    <MembershipShell title="Forgot password" narrow>
      <AuthCard title="Reset your password" intro="Enter the email you joined with. We’ll send you a link to choose a new password."><MemberForgotPassword /></AuthCard>
    </MembershipShell>
  )
}
