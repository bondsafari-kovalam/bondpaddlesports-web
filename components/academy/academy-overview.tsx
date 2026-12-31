import { ArrowRight, Clock, Compass, GraduationCap, MapPin, UsersRound, type LucideIcon } from 'lucide-react'
import { CourseAction, CourseStatusBadge, CourseVisual } from '@/components/academy/course-card'
import { focusRing } from '@/components/locations/primitives'
import { RevealGroup } from '@/components/motion/reveal'
import { courseHref, formatRupees, type CAMPUSES, type Course } from '@/lib/academy'

/** Compact course card for the Academy overview, in the same style as the activity cards. Shows only what the admin has set. */
export function OverviewCourseCard({ course }: { course: Course }) {
  const facts = [
    course.duration && [Clock, course.duration],
    course.ageRequirement && [UsersRound, course.ageRequirement],
  ].filter(Boolean) as [LucideIcon, string][]
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-ink/5 transition hover:shadow-[0_24px_60px_color-mix(in_srgb,var(--color-ink)_14%,transparent)]">
      <div className="relative">
        <CourseVisual course={course} className="h-52" />
        <CourseStatusBadge status={course.status} note={course.availabilityNote} className="absolute right-4 top-4" />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-xl font-bold tracking-tight">{course.name}</h3>
        {course.summary && <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-strong">{course.summary}</p>}
        {facts.length > 0 && (
          <ul className="mt-3.5 flex flex-wrap gap-1.5" aria-label="Key facts">
            {facts.map(([Icon, value]) => <li key={value} className="inline-flex items-center gap-1.5 rounded-full bg-mist px-2.5 py-1 text-xs font-semibold text-ink"><Icon className="size-3.5 text-teal" aria-hidden />{value}</li>)}
          </ul>
        )}
        <div className="mt-auto pt-5">
          <div className="flex items-center justify-between gap-3 border-t border-mist pt-4">
            {course.price ? <p className="font-display text-xl font-bold">{formatRupees(course.price)}</p> : <p className="text-sm font-semibold text-slate">Price on enquiry</p>}
            {/* Above the card-wide link, so the button keeps its own action. */}
            <div className="relative z-[2]"><CourseAction course={course} compact /></div>
          </div>
        </div>
      </div>
      <a href={courseHref(course)} aria-label={course.name} className="absolute inset-0 z-[1] rounded-3xl focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-teal" />
    </article>
  )
}

const routes: { icon: LucideIcon; title: string; text: string; href: string }[] = [
  { icon: Compass, title: 'Qualification pathway', text: 'See each stage, from first award to coach.', href: '/academy/qualification-pathway' },
  { icon: GraduationCap, title: 'Become a guide', text: 'Train for a career on the water.', href: '/academy/careers' },
]

export function AcademyRoutes() {
  return (
    <RevealGroup as="ul" className="grid gap-4 md:grid-cols-2">
      {routes.map(({ icon: Icon, title, text, href }) => (
        <li key={href}>
          <a href={href} className={`group flex h-full items-center gap-4 rounded-2xl bg-white p-5 ring-1 ring-ink/5 transition hover:ring-teal ${focusRing}`}>
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-mist text-teal-strong"><Icon className="size-6" strokeWidth={1.6} aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-bold">{title}</span>
              <span className="mt-0.5 block text-sm leading-5 text-slate-strong">{text}</span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-teal transition group-hover:translate-x-1" aria-hidden />
          </a>
        </li>
      ))}
    </RevealGroup>
  )
}

export function CampusSummary({ campuses }: { campuses: typeof CAMPUSES }) {
  return (
    <RevealGroup as="ul" className="grid gap-4 md:grid-cols-3">
      {campuses.map((campus) => (
        <li key={campus.id} className="rounded-2xl border border-line p-5">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold"><MapPin className="size-4 shrink-0 text-teal" aria-hidden />{campus.name}</h3>
          <p className="mt-1.5 text-sm text-slate-strong">{campus.focus.join(', ')}</p>
          <p className="mt-3 w-fit rounded-full bg-sand-soft px-2.5 py-1 text-xs font-semibold text-sand-ink">{campus.planned}</p>
        </li>
      ))}
    </RevealGroup>
  )
}
