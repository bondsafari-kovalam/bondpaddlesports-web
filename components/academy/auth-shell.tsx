import type { ReactNode } from 'react'
import { ArrowRight, CheckCircle2, CreditCard, FileCheck2, GraduationCap, LockKeyhole } from 'lucide-react'
import { AcademyShell } from '@/components/academy/academy-sections'
import { courseCategoryName, courseImage } from '@/components/academy/course-card'
import { RevealLines } from '@/components/motion/reveal'
import { SmartImage } from '@/components/site/smart-image'
import { formatRupees, type Course } from '@/lib/academy'
import { BOND_PHOTOS } from '@/lib/gallery'
import { getAcademyCourse } from '@/services/academy.service'
import Link from 'next/link'

/** The course a sign-in or sign-up is on the way to, when `next` is an enrolment page; otherwise null. */
export async function courseFromNext(next: string | undefined): Promise<Course | null> {
  const slug = next?.match(/^\/academy\/enrolment\/([a-z0-9-]+)\/?(?:[?#].*)?$/)?.[1]
  return slug ? getAcademyCourse(slug) : null
}

const BENEFITS = [
  { icon: GraduationCap, title: 'Your courses in one place', text: 'Follow every enrolment, from booking to your last session.' },
  { icon: CreditCard, title: 'Payments and receipts', text: 'See what you’ve paid and what’s left, any time.' },
  { icon: FileCheck2, title: 'Documents and certificates', text: 'Upload eligibility documents and keep your certificates.' },
]

function Steps() {
  return (
    <ol className="mt-8 flex flex-wrap items-center gap-3 text-xs font-bold" aria-label="Enrolment progress">
      <li aria-current="step" className="inline-flex items-center gap-2 rounded-full bg-sand py-1.5 pl-1.5 pr-4 text-ink shadow-lg shadow-black/20">
        <span className="flex size-6 items-center justify-center rounded-full bg-ink text-[11px] text-sand">1</span>Create your account
      </li>
      <li aria-hidden><ArrowRight className="size-4 text-white/40" /></li>
      <li className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 py-1.5 pl-1.5 pr-4 text-white/75">
        <span className="flex size-6 items-center justify-center rounded-full bg-white/10 text-[11px]">2</span>Choose a date and enrol
      </li>
    </ol>
  )
}

/** The hero's photo: the course being enrolled on, with its key facts, or a Bond team photo. */
function HeroPhoto({ course }: { course?: Course | null }) {
  const image = course ? courseImage(course) : { src: BOND_PHOTOS.briefingBeforeSettingOff.src, alt: BOND_PHOTOS.briefingBeforeSettingOff.alt }
  const facts = course ? [course.level, course.duration, course.price ? formatRupees(course.price) : null].filter(Boolean).join(' · ') : ''
  return (
    <figure className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-white/10 shadow-2xl shadow-black/40">
      <SmartImage src={image.src} alt={image.alt} fill priority sizes="(min-width: 1024px) 26rem, 100vw" className="object-cover" />
      <figcaption className="absolute inset-x-3 bottom-3 rounded-2xl border border-white/15 bg-ink/70 p-4 text-white backdrop-blur-md">
        {course ? (
          <>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-sand">You’re enrolling on</p>
            <p className="mt-1 font-display text-base font-bold leading-snug">{course.name}</p>
            <p className="mt-1 text-xs font-semibold text-white/70">{courseCategoryName(course)}{facts && ` · ${facts}`}</p>
          </>
        ) : (
          <>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-sand">Bond Safari Academy</p>
            <p className="mt-1 text-sm font-semibold leading-snug">Learn to paddle, guide and coach on Kerala’s waters.</p>
          </>
        )}
      </figcaption>
    </figure>
  )
}

function Benefits() {
  return (
    <div className="rounded-3xl border border-line bg-paper-bright p-6">
      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-slate">With an Academy account</p>
      <ul className="mt-4 space-y-4">
        {BENEFITS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-teal shadow-sm" aria-hidden><Icon className="size-4" /></span>
            <span><span className="block text-sm font-bold text-ink">{title}</span><span className="mt-0.5 block text-xs leading-5 text-slate">{text}</span></span>
          </li>
        ))}
      </ul>
      <p className="mt-5 flex items-start gap-2 border-t border-line pt-4 text-xs leading-5 text-slate">
        <LockKeyhole className="mt-0.5 size-3.5 shrink-0 text-teal" aria-hidden />
        For the Academy only, separate from activity bookings. We never share your details.
      </p>
    </div>
  )
}

/**
 * Page frame for the Academy account pages (sign in, create account, password and email links): the same dark hero as
 * the enrolment page, the form card and, with `aside`, a photo in the hero (the course being enrolled on, when there is one)
 * and a side column on what the account is for.
 */
export function AuthShell({
  title,
  intro,
  course,
  highlights,
  aside = false,
  children,
}: {
  title: string
  intro?: ReactNode
  course?: Course | null
  /** Short reassurances under the intro, such as "Free to create". */
  highlights?: string[]
  aside?: boolean
  children: ReactNode
}) {
  const image = course ? courseImage(course) : null
  return (
    <AcademyShell>
      <section className="relative isolate overflow-hidden bg-ink pb-12 pt-32 text-white lg:pb-16 lg:pt-40">
        <div className="absolute inset-0 -z-10" aria-hidden>
          {image ? (
            <SmartImage src={image.src} alt="" fill sizes="100vw" className="scale-110 object-cover opacity-25 blur-2xl" />
          ) : (
            <div className="absolute -right-32 -top-32 size-[32rem] rounded-full bg-teal/20 blur-3xl" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-ink/60 via-ink/80 to-ink" />
        </div>
        <div className="mx-auto max-w-6xl px-5">
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-white/65">
              <li><a href="/academy" className="hover:text-sand">Academy</a></li><li aria-hidden>›</li>
              {course && <><li><Link href="/academy/courses" className="hover:text-sand">Courses</Link></li><li aria-hidden>›</li></>}
              <li aria-current="page" className="text-white">{title}</li>
            </ol>
          </nav>

          <div className={`mt-8 grid items-center gap-10 ${aside ? 'lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-14' : ''}`}>
            <div className="min-w-0">
              <p className="text-sm font-extrabold uppercase tracking-[0.2em] text-sand">Bond Safari Academy</p>
              <h1 className="mt-2 font-display text-4xl font-black leading-[0.98] tracking-tight sm:text-5xl xl:text-6xl"><RevealLines>{title}</RevealLines></h1>
              {intro && <p className="mt-5 max-w-xl text-base leading-7 text-white/80">{intro}</p>}
              {highlights?.length ? (
                <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-white/80">
                  {highlights.map((item) => (
                    <li key={item} className="inline-flex items-center gap-2"><CheckCircle2 className="size-4 text-teal-pale" aria-hidden />{item}</li>
                  ))}
                </ul>
              ) : null}
              {course && <Steps />}
            </div>
            {aside && <HeroPhoto course={course} />}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-10 lg:py-14">
        {aside ? (
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="min-w-0">{children}</div>
            <aside className="lg:sticky lg:top-28" aria-label="About your Academy account">
              <Benefits />
            </aside>
          </div>
        ) : (
          <div className="mx-auto max-w-xl">{children}</div>
        )}
      </section>
    </AcademyShell>
  )
}
