import type { Metadata } from 'next'
import { AuthCard, ResetPasswordForm } from '@/components/academy/learner-auth'
import { LearnerPage } from '@/components/academy/learner-page'

export const metadata: Metadata = { title: 'Choose a new password | Bond Safari Academy', robots: { index: false, follow: false }, referrer: 'no-referrer' }

type Props = { searchParams: Promise<{ token?: string | string[] }> }

/** Opened from the reset email: /academy/reset-password?token=… (the API's ACADEMY_PORTAL_URL + /reset-password). */
export default async function LearnerResetPasswordPage({ searchParams }: Props) {
  const { token } = await searchParams
  return (
    <LearnerPage eyebrow="Bond Safari Academy" title="New password">
      <AuthCard title="Choose a new password" intro="Changing your password signs you out on every device.">
        <ResetPasswordForm token={typeof token === 'string' ? token : undefined} />
      </AuthCard>
    </LearnerPage>
  )
}
