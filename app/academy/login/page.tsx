import type { Metadata } from 'next'
import { AuthShell, courseFromNext } from '@/components/academy/auth-shell'
import { AuthCard, LoginForm } from '@/components/academy/learner-auth'

export const metadata: Metadata = { title: 'Sign in | Bond Safari Academy', robots: { index: false, follow: false } }

type Props = { searchParams: Promise<{ next?: string | string[] }> }

export default async function LearnerLoginPage({ searchParams }: Props) {
  const { next } = await searchParams
  const nextPath = typeof next === 'string' ? next : undefined
  const course = await courseFromNext(nextPath)
  return (
    <AuthShell
      title="Sign in"
      intro={course ? `Welcome back. Sign in to continue enrolling on ${course.name}.` : 'Welcome back. See your courses, enrolments, payments and documents.'}
      course={course}
      aside
    >
      <AuthCard title="Sign in to your Academy account" intro="Use the email and password you registered with.">
        <LoginForm next={nextPath} />
      </AuthCard>
    </AuthShell>
  )
}
