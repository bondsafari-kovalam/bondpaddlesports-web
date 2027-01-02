import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AcademyFinalCTA, AcademyShell } from '@/components/academy/academy-sections'
import { AcademySubnav } from '@/components/academy/academy-nav'
import { CourseBookingPanel, CourseDetailHero, CourseFacts, CourseFAQ, CourseLearningOutcomes, CourseOutcome, CourseOverview, CoursePlacements, CoursePreparation, RelatedCourses, TutorProfiles } from '@/components/academy/course-detail'
import { courseHref } from '@/lib/academy'
import { SITE_URL } from '@/lib/site'
import { getAcademyCatalogue, getAcademyCourse, getCourseSessions, getCourseSlugs } from '@/services/academy.service'

type Props = { params: Promise<{ slug: string }> }

// Courses and career programmes come from the admin panel (GET /academy/courses/{slug}): known slugs are prerendered, courses added later
// render on first visit, unpublished ones 404, and pages refresh at most once a minute.
export const dynamicParams = true
export const revalidate = 60

export async function generateStaticParams() {
  return (await getCourseSlugs()).map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await getAcademyCourse((await params).slug)
  if (!course) return {}
  const title = course.metaTitle ?? `${course.name} | Bond Safari Academy`
  const description = course.metaDescription ?? `${course.summary} ${course.name} with Bond Safari Academy in Kerala${course.price ? ` from ₹${course.price.toLocaleString('en-IN')} (2027 rate)` : ''}.`
  return { title, description, alternates: { canonical: courseHref(course) }, openGraph: { title, description, url: courseHref(course), type: 'website' } }
}

export default async function CoursePage({ params }: Props) {
  const slug = (await params).slug
  const [course, { courses }, sessions] = await Promise.all([getAcademyCourse(slug), getAcademyCatalogue(), getCourseSessions(slug)])
  if (!course) notFound()
  const related = courses.filter((other) => other.category === course.category && other.slug !== course.slug).slice(0, 3)
  const breadcrumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Academy', item: `${SITE_URL}/academy` },
      { '@type': 'ListItem', position: 2, name: 'Courses', item: `${SITE_URL}/academy/courses` },
      { '@type': 'ListItem', position: 3, name: course.name, item: `${SITE_URL}${courseHref(course)}` },
    ],
  }

  return (
    <AcademyShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs).replace(/</g, '\\u003c') }} />
      <CourseDetailHero course={course} />
      <AcademySubnav />
      <div className="py-10 lg:py-14">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <CourseFacts course={course} />
          <div className="mt-12 grid gap-12 lg:mt-16 lg:grid-cols-[1fr_360px] lg:gap-14">
            <div className="min-w-0 space-y-14">
              <CourseOverview course={course} />
              <CourseLearningOutcomes course={course} />
              <CourseOutcome course={course} />
              <CoursePreparation course={course} />
              <CoursePlacements course={course} />
              <TutorProfiles course={course} />
              <CourseFAQ course={course} />
            </div>
            <aside className="lg:sticky lg:top-20 lg:self-start" aria-label="Enrolment"><CourseBookingPanel course={course} sessions={sessions} /></aside>
          </div>
        </div>
      </div>
      <RelatedCourses related={related} />
      <AcademyFinalCTA />
    </AcademyShell>
  )
}
