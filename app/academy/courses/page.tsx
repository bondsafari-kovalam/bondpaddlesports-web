import type { Metadata } from 'next'
import { AcademyFinalCTA, AcademyHero, AcademyShell } from '@/components/academy/academy-sections'
import { CourseCatalogue } from '@/components/academy/course-catalogue'
import { HERO_IMAGES } from '@/lib/hero-images'
import { getAcademyCatalogue, getCourseSessions } from '@/services/academy.service'

const description = 'Paddlesport courses with Bond Safari Academy in Kerala: Start Paddling, instructor, leader and coach training, the Bond Paddle Guide Programme and more.'

export const metadata: Metadata = {
  title: 'Courses | Bond Safari Academy',
  description,
  alternates: { canonical: '/academy/courses' },
  openGraph: { title: 'Courses | Bond Safari Academy', description, url: '/academy/courses', type: 'website' },
}

// The catalogue comes from the admin panel.
export const revalidate = 60

export default async function CoursesPage() {
  const [{ categories, courses }, sessions] = await Promise.all([getAcademyCatalogue(), getCourseSessions()])
  return (
    <AcademyShell>
      <AcademyHero
        image={HERO_IMAGES.academyCourses}
        soft
        eyebrow="Course catalogue"
        title={<>Find the course that<br /><span className="text-sand">moves you forward.</span></>}
        description="Explore paddlesport learning, personal skills development and professional pathways through the Bond Safari Academy."
        breadcrumb={[{ label: 'Home', href: '/' }, { label: 'Academy', href: '/academy' }, { label: 'Courses' }]}
      />
      <CourseCatalogue courses={courses} categories={categories} sessions={sessions} />
      <AcademyFinalCTA />
    </AcademyShell>
  )
}
