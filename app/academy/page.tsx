import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { AcademyContactForm } from '@/components/academy/academy-forms'
import { AcademyRoutes, CampusSummary, OverviewCourseCard } from '@/components/academy/academy-overview'
import { AcademyHero, AcademyShell, SessionList, ghostButton, goldButton, linkArrow } from '@/components/academy/academy-sections'
import { RevealGroup } from '@/components/motion/reveal'
import { PARTNER_STATEMENT } from '@/lib/academy'
import { FILMS } from '@/lib/media'
import { getAcademyCatalogue, getAcademyReferenceData, getCourseSessions } from '@/services/academy.service'
import Link from 'next/link'

const description = 'Bond Safari Academy: paddlesport courses in Kerala from first paddle to instructor, leader and coach pathways and the Bond Paddle Guide Programme.'

export const metadata: Metadata = {
  title: 'Bond Safari Academy | Paddlesport courses in Kerala',
  description,
  alternates: { canonical: '/academy' },
  openGraph: { title: 'Bond Safari Academy', description, url: '/academy', type: 'website' },
}

// Courses, categories and dates come from the admin panel.
export const revalidate = 60

/** How many courses and dates the overview lists before pointing to the full pages. */
const COURSE_LIMIT = 6
const UPCOMING_LIMIT = 4

function Heading({ id, title, text, action }: { id: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap content-start items-end justify-between gap-x-8 gap-y-3">
      <div className="max-w-2xl">
        <h2 id={id} className="font-display text-3xl font-black tracking-tight sm:text-4xl">{title}</h2>
        {text && <p className="mt-2 text-base leading-7 text-slate-strong">{text}</p>}
      </div>
      {action}
    </div>
  )
}

export default async function AcademyPage() {
  const [{ courses }, { campuses }, sessions] = await Promise.all([getAcademyCatalogue(), getAcademyReferenceData(), getCourseSessions()])
  const bySlug = new Map(courses.map((course) => [course.slug, course]))
  // Featured courses first; otherwise the admin's order.
  const shown = [...courses].sort((a, b) => Number(!!b.featured) - Number(!!a.featured)).slice(0, COURSE_LIMIT)
  const upcoming = sessions.slice(0, UPCOMING_LIMIT).map((session) => ({ session, course: bySlug.get(session.courseSlug) }))
  const section = 'mx-auto max-w-7xl px-5 pt-16 lg:px-8 lg:pt-20'

  return (
    <AcademyShell>
      <AcademyHero
        eyebrow="Bond Safari Academy"
        video={FILMS.canoeing}
        title={<>Learn to paddle<br /><span className="text-sand">with confidence.</span></>}
        description="Practical paddling courses in Kerala, from your very first paddle to leading others on the water."
        actions={<><a href="#courses" className={goldButton}>See courses <ArrowRight className="ml-2 size-4" aria-hidden /></a><a href="#contact" className={ghostButton}>Ask a question</a></>}
      />

      {shown.length > 0 && (
        <section id="courses" className={`${section} scroll-mt-14`} aria-labelledby="courses-title">
          <Heading id="courses-title" title="Choose your course" text={PARTNER_STATEMENT} action={<Link href="/academy/courses" className={linkArrow}>{courses.length > shown.length ? `All ${courses.length} courses` : 'View all courses'} <ArrowRight className="ml-1 size-4" aria-hidden /></Link>} />
          <RevealGroup className={`grid gap-5 sm:grid-cols-2 ${shown.length === 2 ? '' : 'lg:grid-cols-3'}`}>{shown.map((course) => <OverviewCourseCard key={course.slug} course={course} />)}</RevealGroup>
        </section>
      )}

      {upcoming.length > 0 && (
        <section className={section} aria-labelledby="upcoming">
          <Heading id="upcoming" title="Next course dates" action={<Link href="/academy/calendar" className={linkArrow}>Full calendar <ArrowRight className="ml-1 size-4" aria-hidden /></Link>} />
          <SessionList items={upcoming} withYear />
        </section>
      )}

      <section className={section} aria-labelledby="routes">
        <Heading id="routes" title="Looking for something else?" />
        <AcademyRoutes />
      </section>

      <section className={`${section} pb-16 lg:pb-20`} aria-labelledby="campuses">
        <Heading id="campuses" title="Planned campuses" text="Not open yet. Dates may change." />
        <CampusSummary campuses={campuses} />
      </section>

      <section id="contact" className="scroll-mt-14 border-t border-line bg-paper-bright py-16 lg:py-20" aria-labelledby="contact-title">
        <div className="mx-auto grid max-w-7xl gap-x-10 px-5 lg:px-8 lg:grid-cols-[1fr_1.6fr]">
          <Heading id="contact-title" title="Ask us anything" text="Not sure which course suits you? Send us a message and we’ll help you choose." />
          <AcademyContactForm courses={courses.map((course) => course.name)} />
        </div>
      </section>
    </AcademyShell>
  )
}
