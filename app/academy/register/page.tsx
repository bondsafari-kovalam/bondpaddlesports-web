import type { Metadata } from 'next'
import { AuthCard, RegisterForm } from '@/components/academy/learner-auth'
import { LearnerPage } from '@/components/academy/learner-page'

export const metadata: Metadata = { title: 'Create an account | Bond Safari Academy', robots: { index: false, follow: false } }

type Props = { searchParams: Promise<{ next?: string | string[] }> }

export default async function LearnerRegisterPage({ searchParams }: Props) {
  const { next } = await searchParams
  return (
    <LearnerPage eyebrow="Bond Safari Academy" title="Create an account">
      <AuthCard title="Create your Academy account" intro="You need an account to enrol on a course. This account is for the Academy only and is separate from activity bookings.">
        <RegisterForm next={typeof next === 'string' ? next : undefined} />
      </AuthCard>
    </LearnerPage>
  )
}
