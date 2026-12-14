import type { Metadata } from 'next'
import { AuthCard, VerifyEmail } from '@/components/academy/learner-auth'
import { LearnerPage } from '@/components/academy/learner-page'

export const metadata: Metadata = { title: 'Verify your email | Bond Safari Academy', robots: { index: false, follow: false }, referrer: 'no-referrer' }

type Props = { searchParams: Promise<{ token?: string | string[] }> }

/** Opened from the verification email: /academy/verify-email?token=… (the API's ACADEMY_PORTAL_URL + /verify-email). */
export default async function LearnerVerifyEmailPage({ searchParams }: Props) {
  const { token } = await searchParams
  return (
    <LearnerPage eyebrow="Bond Safari Academy" title="Verify email">
      <AuthCard title="Verify your email address">
        <VerifyEmail token={typeof token === 'string' ? token : undefined} />
      </AuthCard>
    </LearnerPage>
  )
}
