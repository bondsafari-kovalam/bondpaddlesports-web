import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AcademyShell } from '@/components/academy/academy-sections'
import { AcademySubnav } from '@/components/academy/academy-nav'
import { CourseStatusBadge, courseCategoryName } from '@/components/academy/course-card'
import { CourseEnrolmentStepper } from '@/components/academy/enrolment'
import { courseHref } from '@/lib/academy'
import { RevealLines } from '@/components/motion/reveal'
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
      <section className="bg-ink pb-10 pt-32 text-white lg:pt-36">
        <div className="mx-auto max-w-4xl px-5">
          <a href={courseHref(course)} className="text-xs font-semibold text-white/70 hover:text-sand">← Back to {course.name}</a>
          <p className="mt-6 text-xs font-extrabold uppercase tracking-[0.2em] text-teal-pale">Enrolment · {courseCategoryName(course)}</p>
          <h1 className="mt-2 font-display text-4xl font-black sm:text-5xl"><RevealLines>{course.name}</RevealLines></h1>
          <div className="mt-4"><CourseStatusBadge status={course.status} note={course.availabilityNote} /></div>
        </div>
      </section>
      <AcademySubnav />
      <section className="mx-auto max-w-4xl px-5 py-12 lg:py-16"><CourseEnrolmentStepper course={course} sessions={sessions} /></section>
    </AcademyShell>
  )
}
