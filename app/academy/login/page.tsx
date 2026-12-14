import type { Metadata } from 'next'
import { AuthCard, LoginForm } from '@/components/academy/learner-auth'
import { LearnerPage } from '@/components/academy/learner-page'

export const metadata: Metadata = { title: 'Sign in | Bond Safari Academy', robots: { index: false, follow: false } }

type Props = { searchParams: Promise<{ next?: string | string[] }> }

export default async function LearnerLoginPage({ searchParams }: Props) {
  const { next } = await searchParams
  return (
    <LearnerPage eyebrow="Bond Safari Academy" title="Sign in">
      <AuthCard title="Sign in to your Academy account" intro="See your courses, enrolments, payments and documents.">
        <LoginForm next={typeof next === 'string' ? next : undefined} />
      </AuthCard>
    </LearnerPage>
  )
}
