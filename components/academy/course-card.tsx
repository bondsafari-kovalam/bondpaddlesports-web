import { ArrowRight, Compass, GraduationCap, LifeBuoy, Medal, School, Sparkles, Users, type LucideIcon } from 'lucide-react'
import { NotifyMeButton } from '@/components/locations/notify-me'
import { focusRing } from '@/components/locations/primitives'
import { cn } from '@/lib/utils'
import { CAMPUSES, CAREERS_PATH, categoryName, courseHref, courseStatusLabel, formatRupees, isCareerProgramme, type Course, type CourseStatus, type QualificationLevel } from '@/lib/academy'
import { SmartImage } from '@/components/site/smart-image'
import { BOND_PHOTOS } from '@/lib/gallery'

type BondPhoto = (typeof BOND_PHOTOS)[keyof typeof BOND_PHOTOS]

const statusStyles: Record<CourseStatus, string> = {
  'enrolment-open': 'bg-success-soft text-success',
  'dates-coming-soon': 'bg-sand-soft text-sand-ink',
  'launching-soon': 'bg-mist text-teal-strong',
  'fully-booked': 'bg-danger-soft text-danger',
  enquiry: 'bg-white text-slate-strong ring-1 ring-line',
}

/** `note`: the course's availability note; a launching course shows it (e.g. "Launching 2027") instead of the generic label. */
export function CourseStatusBadge({ status, note, className = '' }: { status: CourseStatus; note?: string; className?: string }) {
  return <span className={`inline-flex items-center rounded-full px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider ${statusStyles[status]} ${className}`}>{courseStatusLabel({ status, availabilityNote: note })}</span>
}

/** The category shown on a course: the admin panel's name, else the built-in one. */
export const courseCategoryName = (course: Course) => course.categoryLabel ?? categoryName(course.category)

export const LEVEL_ICONS: Record<QualificationLevel, LucideIcon> = {
  'Personal award': Compass,
  Safety: LifeBuoy,
  Preparation: Sparkles,
  Instructor: GraduationCap,
  Leader: Users,
  Coach: Medal,
  Programme: School,
}

const categoryVisuals: Record<'start-paddling' | 'become-an-instructor' | 'lead-and-coach' | 'programmes', { src: string; alt: string }> = {
  'start-paddling': {
    src: 'https://images.unsplash.com/photo-1647036003499-94eebb3388c7?auto=format&fit=crop&w=1400&q=85',
    alt: 'Illustrative canoe paddle on a lake at sunrise',
  },
  'become-an-instructor': {
    src: 'https://images.unsplash.com/photo-1668866451605-b067bd3c9569?auto=format&fit=crop&w=1400&q=85',
    alt: 'Illustrative group paddling together on a river',
  },
  'lead-and-coach': {
    src: 'https://images.unsplash.com/photo-1767471716671-60052b672451?auto=format&fit=crop&w=1400&q=85',
    alt: 'Illustrative paddler navigating white-water rapids',
  },
  programmes: {
    src: 'https://images.unsplash.com/photo-1543411789-1a67a2ac05c6?auto=format&fit=crop&w=1400&q=85',
    alt: 'Illustrative group canoe trip on a river',
  },
}

/** Bond's own photos for courses they fit; white water has none yet, and the canoe course borrows open-water kayaks. */
const coursePhotos: Partial<Record<string, BondPhoto>> = {
  'paddle-start': BOND_PHOTOS.sharingATandem,
  'paddle-safer': BOND_PHOTOS.paddlesAndBuoyancyAid,
  'paddle-discover': BOND_PHOTOS.threeKayaksOnBackwater,
  'paddle-explore': BOND_PHOTOS.soloPaddler,
  'paddlesport-instructor': BOND_PHOTOS.briefingBeforeSettingOff,
  'preparation-day': BOND_PHOTOS.carryingOrangeKayak,
  'paddlesport-leader': BOND_PHOTOS.guidesCarryingKayak,
  'bond-paddle-guide-programme': BOND_PHOTOS.teamWithFleet,
  'schools-paddle-year': BOND_PHOTOS.settingOffFromJetty,
  'private-coaching': BOND_PHOTOS.tandemByTheBridge,
  'sup-safer': BOND_PHOTOS.supDeckGrip,
  'sup-instructor': BOND_PHOTOS.carryingASupToTheWater,
  'safety-and-rescue': BOND_PHOTOS.swimmerBesideYellowKayak,
  'open-water-canoe-leader': BOND_PHOTOS.paddlingUnderMonsoonSkies,
  'sea-kayak-leader': BOND_PHOTOS.shorelineFromAbove,
  coach: BOND_PHOTOS.supPaddlingAtSunset,
  'pathway-bundles': BOND_PHOTOS.touringKayaksAtTheWatersEdge,
}

/** Campus names for a course, e.g. "Kovalam, Muziris–Kochi". */
const campusList = (course: Course) => course.campuses?.map((id) => CAMPUSES.find((campus) => campus.id === id)?.name ?? id).join(', ')

/**
 * The picture for a course: the cover uploaded in the admin panel; else a Bond photo where one fits the course; else a
 * category illustration (`illustrative`).
 */
export function courseImage(course: Course): { src: string; alt: string; illustrative: boolean } {
  if (course.cover) return { ...course.cover, illustrative: false }
  const photo = coursePhotos[course.slug]
  // A category added in the admin panel has no illustration yet: use the general programmes one.
  const visual = photo ?? categoryVisuals[course.category as keyof typeof categoryVisuals] ?? categoryVisuals.programmes
  return { src: visual.src, alt: visual.alt, illustrative: !photo }
}

/** The cover uploaded in the admin panel; else a Bond photo where one fits the course; else a category illustration. */
export function CourseVisual({ course, className = '' }: { course: Course; className?: string }) {
  if (course.cover) {
    return (
      <div className={`group relative overflow-hidden bg-ink ${className}`} role="img" aria-label={course.cover.alt}>
        <SmartImage src={course.cover.src} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
      </div>
    )
  }
  const photo = coursePhotos[course.slug]
  // A category added in the admin panel has no illustration yet: use the general programmes one.
  const visual = photo ?? categoryVisuals[course.category as keyof typeof categoryVisuals] ?? categoryVisuals.programmes
  return (
    <div className={`group relative overflow-hidden bg-ink ${className}`} role="img" aria-label={visual.alt}>
      <SmartImage src={visual.src} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
      {!photo && <span className="absolute bottom-3 right-3 rounded-full bg-ink/75 px-3 py-1.5 text-[10px] font-semibold text-white/90 backdrop-blur">Illustrative image</span>}
    </div>
  )
}

export function CoursePrice({ course, className = '' }: { course: Course; className?: string }) {
  if (!course.price) return <span className={cn('text-xs font-semibold text-slate', className, 'text-xs')}>Price on enquiry</span>
  return <span className={cn('font-bold text-teal-strong', className)}>{formatRupees(course.price)}</span>
}

/** Where "Enquire" goes; the Careers page opens at its form with this programme chosen. */
const enquiryLink = (course: Course) => (isCareerProgramme(course) ? `${CAREERS_PATH}?programme=${course.slug}#interest` : course.enquiryHref ?? '/academy#contact')

/** Primary course action, driven only by the course's real status. */
export function CourseAction({ course, compact = false, onDark = false, primary = false }: { course: Course; compact?: boolean; onDark?: boolean; primary?: boolean }) {
  const size = compact ? 'min-h-11 px-4 text-xs' : 'min-h-12 px-6 text-sm'
  if (course.status === 'enrolment-open') {
    return <a href={`/academy/enrolment/${course.slug}`} className={`inline-flex items-center rounded-full bg-sand font-semibold text-ink transition hover:bg-ink hover:text-white ${size} ${focusRing}`}>Enrol now</a>
  }
  if (course.status === 'enquiry' || course.enquiryHref) {
    if (onDark) return <a href={enquiryLink(course)} className={`inline-flex items-center rounded-full bg-sand font-semibold text-ink transition hover:bg-white ${size} ${focusRing}`}>Enquire</a>
    return <a href={enquiryLink(course)} className={`inline-flex items-center rounded-full border border-ink/20 font-semibold text-ink transition hover:bg-ink hover:text-white ${size} ${focusRing}`}>Enquire</a>
  }
  return <NotifyMeButton name={course.name} slug={`course-${course.slug}`} event="opens for enrolment" title="Register interest" label="Register interest" variant={onDark ? 'solid' : primary ? 'ink' : 'outline'} className={compact ? 'min-h-11' : 'min-h-12 px-6'} />
}

export function CourseCard({ course }: { course: Course }) {
  const href = courseHref(course)
  return (
    <article className="group flex flex-col">
      <a href={href} tabIndex={-1} aria-hidden className="relative block overflow-hidden rounded-3xl">
        <CourseVisual course={course} className="aspect-[16/11]" />
        <CourseStatusBadge status={course.status} note={course.availabilityNote} className="absolute left-4 top-4" />
      </a>
      <div className="flex flex-1 flex-col pt-5">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-strong">{courseCategoryName(course)} · {course.level}</p>
        <h3 className="mt-2 font-display text-2xl font-bold tracking-tight"><a href={href} className={`rounded transition hover:text-teal ${focusRing}`}>{course.name}</a></h3>
        <p className="mt-2 text-sm leading-6 text-slate-strong">{course.summary}</p>
        {(course.duration || !!course.campuses?.length) && (
          <p className="mt-3 text-xs text-slate">{[course.duration, campusList(course)].filter(Boolean).join(' · ')}</p>
        )}
        <div className="mt-auto pt-6">
          <div className="flex items-baseline justify-between gap-3 border-t border-line pt-4">
            <CoursePrice course={course} className="text-lg text-ink" />
            {course.price ? <span className="text-[11px] text-slate">2027 rate</span> : null}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <a href={href} className={`inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink transition hover:text-teal ${focusRing}`} aria-label={`View details for ${course.name}`}>View details <ArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden /></a>
            <CourseAction course={course} compact />
          </div>
        </div>
      </div>
    </article>
  )
}

export function CourseCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-ink/5" aria-hidden>
      <div className="aspect-[16/9] animate-pulse bg-line" />
      <div className="space-y-3 p-6">
        <div className="h-3 w-1/3 animate-pulse rounded bg-mist" />
        <div className="h-5 w-2/3 animate-pulse rounded bg-line" />
        <div className="h-4 w-full animate-pulse rounded bg-mist" />
        <div className="mt-6 h-10 animate-pulse rounded-full bg-mist" />
      </div>
    </div>
  )
}
