import type { CAMPUSES, CampusId, Course, CourseCategory, CourseSession, CourseStatus, Discipline, Faq, QualificationLevel, QualificationLevelInfo, WATER_ENVIRONMENTS, WaterEnvironmentId } from '@/lib/academy'
import type {
  ApiAcademyCampus,
  ApiQualificationLevel,
  ApiWaterEnvironmentInfo,
  ApiAcademyBatch,
  ApiAcademyCategory,
  ApiAcademyCourse,
  ApiCampus,
  ApiCourseLevel,
  ApiCourseStatus,
  ApiDiscipline,
  ApiWaterEnvironment,
} from '@/types/academy'

/**
 * Turns Academy API responses into the shapes the Academy pages already render (lib/academy.ts), so the design is
 * the same whatever the data source. Only what the API sends is used: blank strings and empty lists become
 * undefined, so each component shows its existing "pending confirmation" placeholder instead of an empty label,
 * and no course information is borrowed from the built-in catalogue.
 */

const STATUS: Record<ApiCourseStatus, CourseStatus> = {
  enrolment_open: 'enrolment-open',
  dates_coming_soon: 'dates-coming-soon',
  launching_soon: 'launching-soon',
  fully_booked: 'fully-booked',
  enquiry: 'enquiry',
}

const LEVEL: Record<ApiCourseLevel, QualificationLevel> = {
  personal_award: 'Personal award',
  safety: 'Safety',
  preparation: 'Preparation',
  instructor: 'Instructor',
  leader: 'Leader',
  coach: 'Coach',
  programme: 'Programme',
}

const DISCIPLINE: Record<ApiDiscipline, Discipline> = {
  sup: 'SUP',
  canoe: 'Canoe',
  sea_kayak: 'Sea kayak',
  white_water: 'White water',
  multi_discipline: 'Multi-discipline',
}

const CAMPUS: Record<ApiCampus, CampusId> = { kovalam: 'kovalam', muziris_kochi: 'muziris-kochi', kodenchery: 'kodenchery' }

/** The website campus id for an API campus code (e.g. `muziris_kochi` → `muziris-kochi`), if known. */
export function campusIdOf(code: string | null | undefined): CampusId | undefined {
  return code && code in CAMPUS ? CAMPUS[code as ApiCampus] : undefined
}

const WATER: Record<ApiWaterEnvironment, WaterEnvironmentId> = {
  very_sheltered: 'very-sheltered',
  sheltered: 'sheltered',
  moderate: 'moderate',
  advanced: 'advanced',
}

/** The API's level for a site level label: GET /academy/courses?level= takes the API value. */
export const API_LEVEL = Object.fromEntries(Object.entries(LEVEL).map(([api, label]) => [label, api])) as Record<QualificationLevel, ApiCourseLevel>

const text = (value: string | null | undefined) => (value?.trim() ? value.trim() : undefined)

function list(values: string[] | null | undefined) {
  const cleaned = (values ?? []).map((value) => value.trim()).filter(Boolean)
  return cleaned.length ? cleaned : undefined
}

/** Known enum values only; anything unexpected is dropped rather than shown raw. */
function known<K extends string, V>(values: K[] | null | undefined, map: Record<K, V>) {
  const mapped = (values ?? []).flatMap((value) => (value in map ? [map[value]] : []))
  return mapped.length ? mapped : undefined
}

/** "1200.00" → 1200. Null, blank or unparseable → undefined ("Price on enquiry"). */
export function toAmount(value: string | null | undefined) {
  if (value == null || !value.trim()) return undefined
  const amount = Number(value)
  return Number.isFinite(amount) && amount > 0 ? amount : undefined
}

function toFaqs(faqs: ApiAcademyCourse['details']['faqs']): Faq[] {
  return (faqs ?? []).flatMap((faq) => {
    const question = text(faq.question)
    return question ? [{ question, answer: text(faq.answer) }] : []
  })
}

/** One entry per line in the admin panel, where people also paste "- item" lists: the page draws its own marks. */
const plainList = (items: string[] | undefined) => list(items?.map((item) => item.replace(/^\s*[-•*]\s+/, '')))

export function toCourseCategory(api: ApiAcademyCategory): CourseCategory {
  return { id: api.slug, name: text(api.name) ?? api.slug, summary: text(api.summary) ?? '' }
}

export function toCourse(api: ApiAcademyCourse): Course {
  const details = api.details ?? {}
  // The API refuses online enrolment for group-enrolment courses and courses with an enquiry link ("arranged on
  // request; send an enquiry instead"), whatever their status says: show those as enquiry-only, so no page offers an
  // enrolment form that can only fail at the end.
  const onRequest = !!api.groupEnrolment || !!api.enquiryHref
  const status = STATUS[api.status] ?? 'dates-coming-soon'
  const name = text(api.name) ?? api.slug
  return {
    slug: api.slug,
    name,
    category: api.category.slug,
    categoryLabel: text(api.category.name),
    level: LEVEL[api.level] ?? 'Programme',
    discipline: api.discipline ? DISCIPLINE[api.discipline] : undefined,
    summary: text(api.summary) ?? '',
    description: text(api.description),
    price: toAmount(api.price),
    depositAmount: toAmount(api.depositAmount),
    status: onRequest && status === 'enrolment-open' ? 'enquiry' : status,
    availabilityNote: text(api.availabilityNote),
    professional: api.isProfessional,
    featured: api.isFeatured,
    enquiryHref: text(api.enquiryHref),
    groupEnrolment: api.groupEnrolment,
    format: text(details.format),
    duration: text(details.duration),
    trainingHours: text(details.trainingHours),
    campuses: known(details.campuses, CAMPUS),
    waterEnvironments: known(details.waterEnvironments, WATER),
    ageRequirement: text(details.ageRequirement),
    priorAwards: text(details.priorAwards),
    loggedHours: text(details.loggedHours),
    entryRequirements: text(details.entryRequirements),
    assessment: text(details.assessment),
    outcomeScope: text(details.outcomeScope),
    learningOutcomes: plainList(details.learningOutcomes),
    placementOpportunities: plainList(details.placementOpportunities),
    equipment: list(details.equipment),
    inclusions: list(details.inclusions),
    membershipFee: text(details.membershipFee),
    cancellationPolicy: text(details.cancellationPolicy),
    transferPolicy: text(details.transferPolicy),
    faqs: toFaqs(details.faqs),
    cover: api.coverImage?.url ? { src: api.coverImage.url, alt: text(api.coverImage.alt) ?? name } : undefined,
    metaTitle: text(api.metaTitle),
    metaDescription: text(api.metaDescription),
  }
}

/** Batch dates arrive as YYYY-MM-DD (some APIs add a time); the calendar compares on the date part only. */
const day = (value: string | null | undefined) => (value?.trim() ? value.trim().slice(0, 10) : undefined)

/** A public batch becomes a course session. Completed or cancelled batches (never listed publicly) are dropped. */
export function toCourseSession(api: ApiAcademyBatch): CourseSession | null {
  const startDate = day(api.startDate)
  if (!startDate || !(api.campus in CAMPUS) || api.status === 'completed' || api.status === 'cancelled') return null
  return {
    id: api.id,
    courseSlug: api.course.slug,
    courseName: text(api.course.name),
    startDate,
    endDate: day(api.endDate),
    campus: CAMPUS[api.campus],
    capacity: api.capacity ?? undefined,
    remaining: api.seatsRemaining ?? undefined,
    status: api.status,
  }
}

// ---- reference data (GET /academy/campuses, /qualification-levels, /water-environments) ----------------------------

const optional = (value: string | null | undefined) => (value && value.trim() ? value.trim() : undefined)
/** API codes use underscores; the website's ids (and page anchors such as #tutor) use hyphens. */
const hyphen = (code: string) => code.replaceAll('_', '-')

export function toCampusInfo(api: ApiAcademyCampus): (typeof CAMPUSES)[number] {
  return { id: campusIdOf(api.code) ?? (hyphen(api.code) as CampusId), name: api.name, planned: optional(api.plannedLabel) ?? 'Planned campus', focus: api.focus ?? [] }
}

export function toWaterEnvironmentInfo(api: ApiWaterEnvironmentInfo): (typeof WATER_ENVIRONMENTS)[number] {
  return { id: hyphen(api.code) as WaterEnvironmentId, name: api.name, definition: optional(api.definition) }
}

export function toQualificationLevelInfo(api: ApiQualificationLevel): QualificationLevelInfo {
  return {
    id: hyphen(api.code),
    name: api.name,
    level: api.courseLevel ? LEVEL[api.courseLevel] : undefined,
    intendedLearner: optional(api.intendedLearner),
    entryRequirements: optional(api.entryRequirements),
    learningOutcomes: optional(api.learningOutcomes),
    progression: optional(api.progression),
    scope: optional(api.scope),
    environments: api.environments?.length ? api.environments.map((code) => hyphen(code) as WaterEnvironmentId) : undefined,
  }
}
