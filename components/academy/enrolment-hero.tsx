import { Award, CalendarDays, CreditCard, ShieldCheck, Timer, type LucideIcon } from 'lucide-react'
import { CourseStatusBadge, courseCategoryName, courseImage } from '@/components/academy/course-card'
import { RevealLines } from '@/components/motion/reveal'
import { SmartImage } from '@/components/site/smart-image'
import { CAMPUSES, courseHref, formatRupees, type Course, type CourseSession } from '@/lib/academy'
import Link from 'next/link'

function Fact({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-start gap-3 px-4 py-4 sm:px-5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sand" aria-hidden>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <dt className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/55">{label}</dt>
        <dd className="mt-0.5 text-sm font-bold leading-snug text-white sm:truncate">{value}</dd>
      </div>
    </div>
  )
}

const shortDate = (value: string) =>
  new Date(value.length === 10 ? `${value}T00:00:00` : value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

/**
 * Top of the enrolment page: the way back, the course, its photo shown whole, and the facts a learner checks before
 * enrolling (level, length, fee, next date).
 */
export function EnrolmentHero({ course, sessions }: { course: Course; sessions: CourseSession[] }) {
  const image = courseImage(course)
  const nextOpen = sessions.find((session) => session.remaining !== 0 && session.status !== 'full')
  const nextCampus = nextOpen && CAMPUSES.find((campus) => campus.id === nextOpen.campus)?.name
  const facts: { icon: LucideIcon; label: string; value: string }[] = [
    { icon: Award, label: 'Level', value: course.level },
    ...(course.duration ? [{ icon: Timer, label: 'Duration', value: course.duration }] : []),
    { icon: CreditCard, label: 'Course fee', value: course.price ? formatRupees(course.price) : 'On enquiry' },
    {
      icon: CalendarDays,
      label: 'Next date',
      value: nextOpen ? `${shortDate(nextOpen.startDate)}${nextCampus ? ` · ${nextCampus}` : ''}` : 'To be announced',
    },
  ]

  return (
    <section className="relative isolate overflow-hidden bg-ink pb-10 pt-32 text-white lg:pb-14 lg:pt-40">
      {/* A soft, blurred wash of the course photo for atmosphere; the photo itself is shown whole beside the text. */}
      <div className="absolute inset-0 -z-10" aria-hidden>
        <SmartImage src={image.src} alt="" fill sizes="100vw" className="scale-110 object-cover opacity-25 blur-2xl" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/60 via-ink/80 to-ink" />
      </div>

      <div className="mx-auto max-w-6xl px-5">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-white/65">
            <li><a href="/academy" className="hover:text-sand">Academy</a></li><li aria-hidden>›</li>
            <li><Link href="/academy/courses" className="hover:text-sand">Courses</Link></li><li aria-hidden>›</li>
            <li><a href={courseHref(course)} className="hover:text-sand">{course.name}</a></li><li aria-hidden>›</li>
            <li aria-current="page" className="text-white">Enrol</li>
          </ol>
        </nav>

        <div className="mt-8 grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-12">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-teal-pale backdrop-blur">{courseCategoryName(course)}</span>
              <CourseStatusBadge status={course.status} note={course.availabilityNote} />
            </div>
            <p className="mt-6 text-sm font-extrabold uppercase tracking-[0.2em] text-sand">Enrol on</p>
            <h1 className="mt-2 font-display text-4xl font-black leading-[0.98] tracking-tight sm:text-5xl xl:text-6xl"><RevealLines>{course.name}</RevealLines></h1>
            {course.summary && <p className="mt-5 max-w-xl text-base leading-7 text-white/80">{course.summary}</p>}
            <p className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-white/65">
              <ShieldCheck className="size-4 text-teal-pale" aria-hidden />Secure enrolment · about five minutes
            </p>
          </div>

          {/* The course photo in its own frame: not cropped by the hero's shape, not dimmed. */}
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-white/10 shadow-2xl shadow-black/40">
            <SmartImage src={image.src} alt={image.alt} fill priority sizes="(min-width: 1024px) 26rem, 100vw" className="object-cover" />
          </div>
        </div>

        <dl className={`mt-8 grid grid-cols-2 divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur-md max-sm:[&>*:nth-child(n+3)]:border-t max-sm:[&>*:nth-child(n+3)]:border-white/10 max-sm:[&>*:nth-child(even)]:border-l max-sm:[&>*:nth-child(even)]:border-white/10 sm:divide-x lg:mt-10 ${facts.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
          {facts.map((fact) => <Fact key={fact.label} {...fact} />)}
        </dl>
      </div>
    </section>
  )
}
