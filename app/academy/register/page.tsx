import type { Metadata } from 'next'
import { AuthShell, courseFromNext } from '@/components/academy/auth-shell'
import { AuthCard, RegisterForm } from '@/components/academy/learner-auth'

export const metadata: Metadata = { title: 'Create an account | Bond Safari Academy', robots: { index: false, follow: false } }

type Props = { searchParams: Promise<{ next?: string | string[] }> }

export default async function LearnerRegisterPage({ searchParams }: Props) {
  const { next } = await searchParams
  const nextPath = typeof next === 'string' ? next : undefined
  const course = await courseFromNext(nextPath)
  return (
    <AuthShell
      title="Create an account"
      intro={course ? `One quick step before you enrol on ${course.name}.` : 'One account keeps your courses, payments, documents and certificates together.'}
      highlights={['Takes about a minute', 'Free to create', 'Your details stay private']}
      course={course}
      aside
    >
      <AuthCard title="Create your Academy account" intro="Only the first three fields are needed. The rest is optional and you can add it later.">
        <RegisterForm next={nextPath} />
      </AuthCard>
    </AuthShell>
  )
}
