import type { Metadata } from 'next'
import { AuthCard, ForgotPasswordForm } from '@/components/academy/learner-auth'
import { AuthShell } from '@/components/academy/auth-shell'

export const metadata: Metadata = { title: 'Forgot password | Bond Safari Academy', robots: { index: false, follow: false } }

export default function LearnerForgotPasswordPage() {
  return (
    <AuthShell title="Forgot password">
      <AuthCard title="Reset your password" intro="Enter the email you registered with. If it has an Academy account, we’ll send a link to choose a new password.">
        <ForgotPasswordForm />
      </AuthCard>
    </AuthShell>
  )
}
