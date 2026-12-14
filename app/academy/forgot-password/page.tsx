import type { Metadata } from 'next'
import { AuthCard, ForgotPasswordForm } from '@/components/academy/learner-auth'
import { LearnerPage } from '@/components/academy/learner-page'

export const metadata: Metadata = { title: 'Forgot password | Bond Safari Academy', robots: { index: false, follow: false } }

export default function LearnerForgotPasswordPage() {
  return (
    <LearnerPage eyebrow="Bond Safari Academy" title="Forgot password">
      <AuthCard title="Reset your password" intro="Enter the email you registered with. If it has an Academy account, we’ll send a link to choose a new password.">
        <ForgotPasswordForm />
      </AuthCard>
    </LearnerPage>
  )
}
