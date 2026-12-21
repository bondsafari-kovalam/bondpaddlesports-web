import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AcademyShell } from '@/components/academy/academy-sections'
import { AcademySubnav } from '@/components/academy/academy-nav'
import { CourseEnrolmentStepper } from '@/components/academy/enrolment'
import { EnrolmentHero } from '@/components/academy/enrolment-hero'
import { getAcademyCourse, getCourseSessions, getCourseSlugs } from '@/services/academy.service'

type Props = { params: Promise<{ courseSlug: string }> }

// Same data rules as the course page: admin-panel courses, new ones rendered on first visit.
export const dynamicParams = true
export const revalidate = 60

export async function generateStaticParams() {
  return (await getCourseSlugs()).map((courseSlug) => ({ courseSlug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await getAcademyCourse((await params).courseSlug)
  return { title: course ? `Enrol: ${course.name} | Bond Safari Academy` : 'Enrol | Bond Safari Academy', robots: { index: false, follow: false } }
}

export default async function EnrolmentPage({ params }: Props) {
  const slug = (await params).courseSlug
  const [course, sessions] = await Promise.all([getAcademyCourse(slug), getCourseSessions(slug)])
  if (!course) notFound()
  return (
    <AcademyShell>
      <EnrolmentHero course={course} sessions={sessions} />
      <AcademySubnav />
      <section className="mx-auto max-w-6xl px-5 py-10 lg:py-14">{/* Dates are only offered while the course takes online enrolment (not on request, launching soon or full). */}
        <CourseEnrolmentStepper course={course} sessions={course.status === 'enrolment-open' ? sessions : []} /></section>
    </AcademyShell>
  )
}
