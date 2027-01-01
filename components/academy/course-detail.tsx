import { ArrowRight, Award, Backpack, Briefcase, CalendarDays, Check, ChevronDown, ChevronRight, Clock, GraduationCap, MapPin, PackageCheck, Tag, UserRound, Waves, type LucideIcon } from 'lucide-react'
import { CourseAction, CourseCard, CoursePrice, CourseStatusBadge, CourseVisual, courseCategoryName } from '@/components/academy/course-card'
import { Eyebrow, focusRing } from '@/components/locations/primitives'
import {
  BALANCE_DUE_DAYS_BEFORE,
  CAMPUSES,
  WATER_ENVIRONMENTS,
  courseDeposit,
  depositEligible,
  formatRupees,
  tutors,
  type Course,
  type CourseSession,
  type Faq,
} from '@/lib/academy'
import { RevealGroup, RevealLines } from '@/components/motion/reveal'
import { RichText } from '@/components/ui/rich-text'
import { groupTopics, parseRichText } from '@/lib/rich-text'
import Link from 'next/link'

/**
 * The course page's sections. Each shows only what the admin panel has for the course and disappears when it has
 * nothing, so a sparsely filled course is a short page rather than one of placeholders.
 */

const sectionTitle = 'font-display text-3xl font-black sm:text-4xl'

const campusNames = (course: Course) => course.campuses?.map((id) => CAMPUSES.find((campus) => campus.id === id)?.name ?? id).join(', ')
const waterNames = (course: Course) => course.waterEnvironments?.map((id) => WATER_ENVIRONMENTS.find((env) => env.id === id)?.name ?? id).join(', ')

export function CourseDetailHero({ course }: { course: Course }) {
  return (
    <section className="bg-ink pb-14 pt-32 text-white lg:pb-20 lg:pt-36">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 lg:px-8 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-14">
        <div>
          <nav aria-label="Breadcrumb" className="mb-8">
            <ol className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-white/70">
              <li><Link href="/academy" className="hover:text-sand">Academy</Link></li>
              <li aria-hidden><ChevronRight className="size-3.5" /></li>
              <li><Link href="/academy/courses" className="hover:text-sand">Courses</Link></li>
              <li aria-hidden><ChevronRight className="size-3.5" /></li>
              <li aria-current="page" className="text-white">{course.name}</li>
            </ol>
          </nav>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-pale">{courseCategoryName(course)}</p>
          <h1 className="mt-3 font-display text-5xl font-black leading-[.95] tracking-tight sm:text-6xl"><RevealLines>{course.name}</RevealLines></h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-white/80 sm:text-lg">{course.summary}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <CourseAction course={course} onDark />
            <CoursePrice course={course} className="text-3xl text-sand" />
          </div>
        </div>
        <CourseVisual course={course} className="aspect-[16/10] rounded-3xl" />
      </div>
    </section>
  )
}

/** The key facts in one row. */
export function CourseFacts({ course }: { course: Course }) {
  const facts = [
    [Clock, 'Duration', course.duration ?? course.trainingHours],
    [UserRound, 'Age', course.ageRequirement],
    [Award, 'Level', course.level],
    [Waves, 'Craft', course.discipline === 'Multi-discipline' ? 'All paddle craft' : course.discipline],
    [MapPin, 'Location', campusNames(course)],
  ].filter(([, , value]) => value) as [LucideIcon, string, string][]
  if (facts.length < 2) return null // one fact alone would stretch across the page
  return (
    <dl aria-label="At a glance" className="flex flex-wrap gap-px overflow-hidden rounded-3xl bg-line ring-1 ring-line">
      {facts.map(([Icon, label, value]) => (
        <div key={label} className="flex flex-1 basis-[calc(50%-1px)] items-center gap-3 bg-white p-4 sm:basis-40 sm:p-5">
          <Icon className="size-5 shrink-0 text-teal" aria-hidden />
          <div className="min-w-0"><dt className="text-xs text-slate">{label}</dt><dd className="font-display text-base font-bold leading-tight">{value}</dd></div>
        </div>
      ))}
    </dl>
  )
}

/** A long text from the admin panel; its titled points become cards. */
export function AdminText({ text, className = '' }: { text: string; className?: string }) {
  return (
    <div className={`space-y-4 text-base leading-7 text-slate-strong ${className}`}>
      {groupTopics(parseRichText(text)).map((block, i) => block.type === 'topics' ? (
        <ul key={i} className="grid gap-3 py-2 sm:grid-cols-2">
          {block.topics.map(({ title, text: body }) => (
            <li key={title} className="rounded-2xl bg-white p-5 ring-1 ring-ink/5">
              <h3 className="font-display text-lg font-bold text-ink">{title}</h3>
              <p className="mt-1.5 text-sm leading-6">{body}</p>
            </li>
          ))}
        </ul>
      ) : <RichText key={i} blocks={[block]} className="max-w-2xl text-ink/80" />)}
    </div>
  )
}

export function CourseOverview({ course }: { course: Course }) {
  return (
    <section aria-labelledby="overview-title">
      <Eyebrow>{course.format ?? 'Course overview'}</Eyebrow>
      <h2 id="overview-title" className={`mt-3 ${sectionTitle}`}><RevealLines>What this course covers</RevealLines></h2>
      <AdminText text={course.description ?? course.summary} className="mt-5" />
    </section>
  )
}

/** The skills the course teaches, one per line in the admin panel. */
export function CourseLearningOutcomes({ course }: { course: Course }) {
  if (!course.learningOutcomes?.length) return null
  return (
    <section aria-labelledby="skills-title">
      <h2 id="skills-title" className="font-display text-2xl font-black sm:text-3xl">Skills &amp; learning outcomes</h2>
      <ul className="mt-5 grid gap-x-8 gap-y-3 rounded-3xl bg-white p-6 text-sm leading-6 text-slate-strong ring-1 ring-ink/5 sm:grid-cols-2 sm:p-8">
        {course.learningOutcomes.map((item) => <li key={item} className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-teal" aria-hidden />{item}</li>)}
      </ul>
    </section>
  )
}

/** Placement opportunities, one per line in the admin panel. They are never presented as a promise of work. */
export function CoursePlacements({ course }: { course: Course }) {
  if (!course.placementOpportunities?.length) return null
  return (
    <section aria-labelledby="placement-title" className="rounded-3xl bg-ink-soft p-6 text-white sm:p-8">
      <Briefcase className="size-8 text-teal-bright" strokeWidth={1.4} aria-hidden />
      <h2 id="placement-title" className="mt-4 font-display text-2xl font-black sm:text-3xl">Placement opportunities</h2>
      <ul className="mt-5 grid gap-x-8 gap-y-3 text-sm leading-6 text-white/85 sm:grid-cols-2">
        {course.placementOpportunities.map((item) => <li key={item} className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-teal-bright" aria-hidden />{item}</li>)}
      </ul>
      <p className="mt-6 border-t border-white/10 pt-4 text-xs leading-5 text-white/70">Completing the programme does not guarantee employment or a placement.</p>
    </section>
  )
}

/** What learners can do afterwards. Professional courses add the note on instructor and leader remits. */
export function CourseOutcome({ course }: { course: Course }) {
  const qualifies = course.professional && course.level !== 'Programme'
  if (!course.outcomeScope && !qualifies) return null
  return (
    <section aria-labelledby="outcome-title" className="rounded-3xl bg-ink-soft p-6 text-white sm:p-8">
      <GraduationCap className="size-8 text-teal-bright" strokeWidth={1.4} aria-hidden />
      <h2 id="outcome-title" className="mt-4 font-display text-2xl font-black sm:text-3xl"><RevealLines>{qualifies ? 'Qualification outcome' : 'What you’ll gain'}</RevealLines></h2>
      {course.outcomeScope && <RichText blocks={parseRichText(course.outcomeScope)} className="mt-4 max-w-2xl text-sm leading-6 text-white/85" />}
      {qualifies && <p className="mt-4 max-w-2xl text-sm leading-6 text-white/70">Instructor and leader qualifications have different remits: one does not grant the permissions of the other.</p>}
      <Link href="/academy/qualification-pathway" className={`mt-5 inline-flex min-h-11 items-center rounded text-sm font-bold text-sand hover:text-white ${focusRing}`}>See where it fits in the pathway <ArrowRight className="ml-1 size-4" aria-hidden /></Link>
    </section>
  )
}

export function CoursePreparation({ course }: { course: Course }) {
  const rows = [
    ['Entry requirements', course.entryRequirements],
    ['Prior awards', course.priorAwards],
    ['Logged paddling hours', course.loggedHours],
    ['Training hours', course.duration && course.trainingHours !== course.duration ? course.trainingHours : undefined],
    ['Water', waterNames(course)],
    ['Assessment', course.assessment],
    ['Membership fee', course.membershipFee],
  ].filter(([, value]) => value) as [string, string][]
  const lists = [
    { title: 'What you’ll need', icon: Backpack, items: course.equipment, note: 'Ask us which items are provided before you buy any kit.' },
    { title: 'Included in the course', icon: PackageCheck, items: course.inclusions, note: undefined },
  ].filter((list) => list.items?.length)
  if (!rows.length && !lists.length) return null
  return (
    <section aria-labelledby="preparation-title">
      <h2 id="preparation-title" className={sectionTitle}><RevealLines>Before you join</RevealLines></h2>
      {rows.length > 0 && (
        <dl className="mt-6 divide-y divide-line border-y border-line text-sm leading-6">
          {rows.map(([label, value]) => <div key={label} className="grid gap-x-6 gap-y-0.5 py-3.5 sm:grid-cols-[11rem_1fr]"><dt className="text-slate">{label}</dt><dd className="font-medium text-ink"><RichText blocks={parseRichText(value)} className="space-y-2" /></dd></div>)}
        </dl>
      )}
      {lists.length > 0 && (
        <div className={`mt-6 grid gap-4 ${lists.length > 1 ? 'sm:grid-cols-2' : ''}`}>
          {lists.map(({ title, icon: Icon, items, note }) => (
            <div key={title} className="rounded-3xl bg-white p-6 ring-1 ring-ink/5">
              <h3 className="flex items-center gap-2.5 font-display text-lg font-bold"><Icon className="size-5 text-teal" aria-hidden />{title}</h3>
              <ul className={`mt-4 grid gap-x-8 gap-y-3 text-sm leading-6 text-slate-strong ${lists.length > 1 ? '' : 'sm:grid-cols-2'}`}>{items!.map((item) => <li key={item} className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-teal" aria-hidden />{item}</li>)}</ul>
              {note && <p className="mt-5 border-t border-mist pt-4 text-xs leading-5 text-slate">{note}</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

const sessionDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

function enrolmentNote(course: Course) {
  if (course.status === 'enquiry') return 'This course is arranged on request. Tell us what you need and we’ll get back to you.'
  if (course.availabilityNote) return course.status === 'launching-soon' ? `${course.availabilityNote.replace(/\.$/, '')}. Dates will be published once confirmed.` : course.availabilityNote
  return course.status === 'fully-booked' ? 'All current dates are full. Register your interest and we’ll tell you when new dates open.' : 'Dates haven’t been announced yet. Register your interest and we’ll tell you when enrolment opens.'
}

/** `sessions`: this course's upcoming dates (GET /academy/batches). */
export function CourseBookingPanel({ course, sessions }: { course: Course; sessions: CourseSession[] }) {
  const open = course.status === 'enrolment-open'
  return (
    <div id="enrol" className="scroll-mt-24 rounded-3xl bg-white p-6 shadow-[0_20px_60px_color-mix(in_srgb,var(--color-ink)_14%,transparent)] sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-bold">{open ? 'Join this course' : 'Interested?'}</h2>
        {/* A long note is shown in full below, not squeezed into the badge. */}
        <CourseStatusBadge status={course.status} />
      </div>
      <p className="mt-4 flex items-baseline gap-2"><CoursePrice course={course} className="font-display text-3xl text-ink" />{course.price ? <span className="text-xs text-slate">per learner</span> : null}</p>
      {sessions.length > 0 ? (
        <div className="mt-5">
          <h3 className="flex items-center gap-2 text-sm font-bold"><CalendarDays className="size-4 text-teal" aria-hidden />Upcoming dates</h3>
          <ul className="mt-2 divide-y divide-mist">
            {sessions.slice(0, 4).map((session) => (
              <li key={session.id} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
                <span><span className="font-semibold">{sessionDate(session.startDate)}</span><span className="block text-xs text-slate">{CAMPUSES.find((campus) => campus.id === session.campus)?.name}</span></span>
                {session.remaining !== undefined && <span className="shrink-0 text-xs font-semibold text-slate-strong">{session.remaining === 0 ? 'Full' : `${session.remaining} ${session.remaining === 1 ? 'place' : 'places'} left`}</span>}
              </li>
            ))}
          </ul>
          {sessions.length > 4 && <Link href="/academy/calendar" className={`inline-flex min-h-11 items-center rounded text-sm font-bold text-teal-strong hover:text-ink ${focusRing}`}>All {sessions.length} dates</Link>}
        </div>
      ) : <p className="mt-3 text-sm leading-6 text-slate-strong">{enrolmentNote(course)}</p>}
      <div className="mt-5 grid gap-1 [&>*]:w-full [&>*]:justify-center">
        <CourseAction course={course} primary />
        <Link href="/academy#contact" className={`inline-flex min-h-11 items-center rounded-full text-sm font-semibold text-teal-strong hover:text-ink ${focusRing}`}>Ask a question</Link>
      </div>
      {open && depositEligible(course) && <p className="mt-3 border-t border-mist pt-4 text-xs leading-5 text-slate-strong">Secure your place with an advance of {formatRupees(courseDeposit(course)!)}, or pay in full. The balance is due {BALANCE_DUE_DAYS_BEFORE} days before the course.</p>}
      {course.price ? <p className="mt-3 flex gap-2 border-t border-mist pt-4 text-xs leading-5 text-slate"><Tag className="mt-0.5 size-3.5 shrink-0" aria-hidden />2027 rate. Tax and the final amount are confirmed at enrolment.</p> : null}
    </div>
  )
}

export function TutorProfiles({ course }: { course: Course }) {
  const assigned = tutors.filter((tutor) => course.tutorIds?.includes(tutor.id))
  if (!assigned.length) return null
  return (
    <section aria-labelledby="tutors-title">
      <h2 id="tutors-title" className={sectionTitle}>Your tutors</h2>
      <RevealGroup className="mt-6 grid gap-4 sm:grid-cols-2">{assigned.map((tutor) => (
          <article key={tutor.id} className="rounded-3xl bg-white p-6 ring-1 ring-ink/5">
            <h3 className="font-display text-lg font-bold">{tutor.name}</h3>
            <p className="text-sm text-slate">{tutor.role}</p>
            <p className="mt-3 text-sm leading-6 text-slate-strong">{tutor.bio}</p>
            <ul className="mt-3 flex flex-wrap gap-1.5">{tutor.qualifications.map((q) => <li key={q} className="rounded-full bg-mist px-2.5 py-1 text-xs font-semibold">{q}</li>)}</ul>
          </article>
        ))}
      </RevealGroup>
    </section>
  )
}

/** Questions the admin has answered, and the policies once they are set. */
export function CourseFAQ({ course }: { course: Course }) {
  const items = [...course.faqs, { question: 'Cancellation policy', answer: course.cancellationPolicy }, { question: 'Transfer policy', answer: course.transferPolicy }].filter((item): item is Required<Faq> => !!item.answer)
  if (!items.length) return null
  return (
    <section aria-labelledby="faq-title">
      <h2 id="faq-title" className={sectionTitle}><RevealLines>Good to know</RevealLines></h2>
      <div className="mt-6 divide-y divide-line overflow-hidden rounded-3xl bg-white ring-1 ring-ink/5">
        {items.map((faq) => (
          <details key={faq.question} className="group">
            <summary className={`flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 font-display font-bold hover:bg-paper-bright [&::-webkit-details-marker]:hidden ${focusRing}`}>{faq.question}<ChevronDown className="size-5 shrink-0 text-teal transition group-open:rotate-180" aria-hidden /></summary>
            <RichText blocks={parseRichText(faq.answer)} className="max-w-2xl px-6 pb-5 text-sm leading-6 text-slate-strong" />
          </details>
        ))}
      </div>
    </section>
  )
}

/** `related`: up to three other courses; fewer leave room for a pointer to the pathway. */
export function RelatedCourses({ related }: { related: Course[] }) {
  if (!related.length) return null
  return (
    <section className="bg-mist py-16 lg:py-20" aria-labelledby="related">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="related" className={sectionTitle}><RevealLines>More courses like this</RevealLines></h2>
          <Link href="/academy/courses" className={`inline-flex min-h-11 items-center rounded text-sm font-bold text-teal-strong hover:text-ink ${focusRing}`}>All courses <ArrowRight className="ml-1 size-4" aria-hidden /></Link>
        </div>
        <RevealGroup className="mt-8 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {related.map((other) => <CourseCard key={other.slug} course={other} />)}
          {related.length < 3 && (
            <Link href="/academy/qualification-pathway" className={`group flex min-h-56 flex-col justify-end rounded-3xl bg-ink p-7 text-white ${focusRing}`}>
              <GraduationCap className="mb-auto size-8 text-teal-bright" strokeWidth={1.4} aria-hidden />
              <span className="mt-8 font-display text-2xl font-bold">Not sure where to start?</span>
              <span className="mt-2 text-sm leading-6 text-white/70">See how each course leads to the next, from first paddle to coach.</span>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-sand">View the pathway <ArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden /></span>
            </Link>
          )}
        </RevealGroup>
      </div>
    </section>
  )
}
