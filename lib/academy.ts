/**
 * Bond Safari Academy catalogue: courses, categories, pathway, water environments, campuses.
 *
 * Categories, courses and course dates come from the admin panel (GET /academy/*, see services/academy.service.ts).
 * The built-in `COURSE_CATEGORIES` and `courses` below are the fallback the pages show when the API is unreachable,
 * and the source of extras the API doesn't have yet (the photo map in course-card.tsx keys off the same slugs).
 *
 * Source of the built-in data: the client brief (course names, 2027 source prices, campus plan, partner wording,
 * deposit rule). The Paddle UK Qualification Pathway document has not been supplied yet, so qualification
 * scope, entry requirements, prerequisites and water-environment definitions are left undefined;
 * the UI shows them as "pending confirmation" rather than inventing them.
 */

/** The four launch categories, plus any category added later in the admin panel. */
export type CourseCategoryId = 'start-paddling' | 'become-an-instructor' | 'lead-and-coach' | 'programmes' | (string & {})
export type CourseStatus = 'enrolment-open' | 'dates-coming-soon' | 'launching-soon' | 'fully-booked' | 'enquiry'
export type QualificationLevel = 'Personal award' | 'Safety' | 'Preparation' | 'Instructor' | 'Leader' | 'Coach' | 'Programme'
export type Discipline = 'SUP' | 'Canoe' | 'Sea kayak' | 'White water' | 'Multi-discipline'
export type WaterEnvironmentId = 'very-sheltered' | 'sheltered' | 'moderate' | 'advanced'
export type CampusId = 'kovalam' | 'muziris-kochi' | 'kodenchery'
export type Faq = { question: string; answer?: string }

export const COURSE_STATUS_LABELS: Record<CourseStatus, string> = {
  'enrolment-open': 'Enrolment open',
  'dates-coming-soon': 'Dates coming soon',
  'launching-soon': 'Launching soon',
  'fully-booked': 'Fully booked',
  enquiry: 'Enquiry required',
}

/**
 * The badge text for a course. A launching course shows the admin panel's availability note (e.g. "Launching 2027")
 * so the year is never hardcoded here; any other status shows its standard label.
 */
export function courseStatusLabel(course: Pick<Course, 'status' | 'availabilityNote'>) {
  return course.status === 'launching-soon' && course.availabilityNote ? course.availabilityNote : COURSE_STATUS_LABELS[course.status]
}

export type CourseCategory = { id: CourseCategoryId; name: string; summary: string }

export const COURSE_CATEGORIES: CourseCategory[] = [
  { id: 'start-paddling', name: 'Start Paddling', summary: 'First paddles, personal skills and safety awards for new and improving paddlers.' },
  { id: 'become-an-instructor', name: 'Become an Instructor', summary: 'Training for people interested in teaching paddlesport, subject to entry requirements.' },
  { id: 'lead-and-coach', name: 'Lead and Coach', summary: 'Progression routes for people taking on greater responsibility on the water.' },
  { id: 'programmes', name: 'Programmes', summary: 'Longer programmes, bundles, schools and private coaching.' },
]

export type Course = {
  slug: string
  name: string
  category: CourseCategoryId
  /** Category display name as the API sends it; `categoryName()` covers the built-in catalogue. */
  categoryLabel?: string
  level: QualificationLevel
  discipline?: Discipline
  summary: string
  description?: string
  /** 2027 source price in rupees from the client brief; tax inclusion still to be confirmed. */
  price?: number
  status: CourseStatus
  /** Short display note from the admin panel, e.g. "Launching 2027". */
  availabilityNote?: string
  professional: boolean
  featured?: boolean
  /** Where this course's page should send people instead of the generic enrolment flow. */
  enquiryHref?: string
  format?: string
  duration?: string
  trainingHours?: string
  campuses?: CampusId[]
  waterEnvironments?: WaterEnvironmentId[]
  ageRequirement?: string
  priorAwards?: string
  loggedHours?: string
  entryRequirements?: string
  assessment?: string
  outcomeScope?: string
  learningOutcomes?: string[]
  /** Shown on the course page. */
  placementOpportunities?: string[]
  equipment?: string[]
  inclusions?: string[]
  tutorIds?: string[]
  membershipFee?: string
  cancellationPolicy?: string
  transferPolicy?: string
  /** Deposit in rupees. Only courses above ₹25,000 may take one, and only once the amount is configured. */
  depositAmount?: number
  groupEnrolment?: boolean
  faqs: Faq[]
  metaTitle?: string
  metaDescription?: string
  /** Cover photo set in the admin panel; when absent the site uses its own picture for the course. */
  cover?: { src: string; alt: string }
}

/** Every priced course can be secured with an advance of at least this share of the price (the API's rule). */
export const MIN_DEPOSIT_PERCENT = 20
export const BALANCE_DUE_DAYS_BEFORE = 14

const courseFaqs: Faq[] = [
  { question: 'Who is this course for?' },
  { question: 'What are the entry requirements?' },
  { question: 'What equipment do I need?' },
]

type Seed = Pick<Course, 'slug' | 'name' | 'level' | 'summary' | 'price'> & Partial<Course>

function seed(category: CourseCategoryId, status: CourseStatus, professional: boolean, items: Seed[]): Course[] {
  // Mirrors the admin panel's note for launching courses, so the offline fallback reads the same.
  const availabilityNote = status === 'launching-soon' ? 'Launching 2027' : undefined
  return items.map((item) => ({ category, status, availabilityNote, professional, faqs: courseFaqs, ...item }))
}

export const courses: Course[] = [
  ...seed('start-paddling', 'dates-coming-soon', false, [
    { slug: 'paddle-start', name: 'Paddle Start', level: 'Personal award', summary: 'A first step into paddlesport.', price: 1200, featured: true },
    { slug: 'paddle-safer', name: 'Paddle Safer', level: 'Personal award', summary: 'Safety skills for paddlers.', price: 1500 },
    { slug: 'sup-safer', name: 'SUP Safer', level: 'Personal award', discipline: 'SUP', summary: 'Safety skills for stand-up paddleboarders.', price: 2500 },
    { slug: 'paddle-discover', name: 'Paddle Discover', level: 'Personal award', summary: 'Build on your first paddles and develop personal skills.', price: 9500, featured: true },
    { slug: 'paddle-explore', name: 'Paddle Explore', level: 'Personal award', summary: 'Develop your personal paddling further.', price: 11000 },
    { slug: 'safety-and-rescue', name: 'Safety and Rescue', level: 'Safety', summary: 'Safety and rescue skills on the water.', price: 7500 },
  ]),
  ...seed('become-an-instructor', 'launching-soon', true, [
    { slug: 'sup-instructor', name: 'SUP Instructor', level: 'Instructor', discipline: 'SUP', summary: 'Instructor training for stand-up paddleboarding.', price: 42500, featured: true },
    { slug: 'paddlesport-instructor', name: 'Paddlesport Instructor', level: 'Instructor', discipline: 'Multi-discipline', summary: 'Instructor training for paddlesport.', price: 42500 },
    { slug: 'preparation-day', name: 'Preparation Day', level: 'Preparation', summary: 'A day of preparation before instructor training.', price: 6500 },
  ]),
  ...seed('lead-and-coach', 'launching-soon', true, [
    { slug: 'paddlesport-leader', name: 'Paddlesport Leader', level: 'Leader', discipline: 'Multi-discipline', summary: 'Leader training for paddlesport.', price: 49000, featured: true },
    { slug: 'open-water-canoe-leader', name: 'Open Water Canoe Leader', level: 'Leader', discipline: 'Canoe', summary: 'Leader training for open-water canoeing.', price: 54500 },
    { slug: 'sea-kayak-leader', name: 'Sea Kayak Leader', level: 'Leader', discipline: 'Sea kayak', summary: 'Leader training for sea kayaking.', price: 64500 },
    { slug: 'coach', name: 'Coach', level: 'Coach', summary: 'Coach training for paddlesport.', price: 83000 },
    { slug: 'white-water-safety', name: 'White Water Safety', level: 'Safety', discipline: 'White water', summary: 'Safety training for white water.', price: 28000 },
  ]),
  // The guide programme has no built-in entry: its fee and details are only ever shown from the admin panel.
  ...seed('programmes', 'enquiry', false, [
    { slug: 'pathway-bundles', name: 'Pathway bundles', level: 'Programme', summary: 'Combine courses along your pathway.' },
    { slug: 'schools-paddle-year', name: 'Schools Paddle Year', level: 'Programme', summary: 'A structured paddling programme for schools and colleges.', enquiryHref: '/activities#schools', groupEnrolment: true },
    { slug: 'private-coaching', name: 'Private coaching', level: 'Programme', summary: 'One-to-one or small-group coaching.' },
  ]),
]

export function getCourse(slug: string) {
  return courses.find((course) => course.slug === slug)
}

/** The enquiry page that makes a course a career programme, set in the admin panel. */
export const CAREERS_PATH = '/academy/careers'

export const isCareerProgramme = (course: Course) => course.enquiryHref?.split(/[?#]/)[0].replace(/\/$/, '') === CAREERS_PATH

/** The courses listed on the Careers page, in catalogue order. */
export const careerProgrammes = (list: Course[]) => list.filter(isCareerProgramme)

export function courseHref(course: Course) {
  return `/academy/courses/${course.slug}`
}

export function categoryName(id: CourseCategoryId) {
  return COURSE_CATEGORIES.find((category) => category.id === id)?.name ?? id
}

/**
 * The advance for one learner, exactly as the API charges it: the course's own deposit, but never less than
 * MIN_DEPOSIT_PERCENT of the price, rounded up to a whole rupee. Undefined for an unpriced course.
 */
export function courseDeposit(course: Course): number | undefined {
  if (!course.price) return undefined
  const share = Math.ceil((Math.round(course.price * 100) * MIN_DEPOSIT_PERCENT) / 100)
  const deposit = Math.max(course.depositAmount ?? 0, Math.ceil(share / 100))
  return deposit < course.price ? deposit : undefined
}

export function depositEligible(course: Course) {
  return courseDeposit(course) !== undefined
}

export function formatRupees(amount: number) {
  return `₹${amount.toLocaleString('en-IN')}`
}

// Qualification pathway --------------------------------------------------------------------------

/** `levelId`: the matching entry under "Qualification levels" on the pathway page. */
export type PathwayStage = { id: string; label: string; text: string; level?: QualificationLevel; levelId: string }

export const PATHWAY_STAGES: PathwayStage[] = [
  { id: 'try', label: 'Try', text: 'Get on the water for the first time.', level: 'Personal award', levelId: 'personal-awards' },
  { id: 'learn', label: 'Learn', text: 'Build personal skills and confidence.', level: 'Personal award', levelId: 'personal-awards' },
  { id: 'qualify', label: 'Qualify', text: 'Train to teach paddlesport.', level: 'Instructor', levelId: 'instructor' },
  { id: 'lead', label: 'Lead', text: 'Take responsibility for groups on the water.', level: 'Leader', levelId: 'leader' },
  { id: 'coach', label: 'Coach', text: 'Develop other paddlers.', level: 'Coach', levelId: 'coach' },
  { id: 'tutor', label: 'Tutor', text: 'Help train the next generation of paddlesport professionals.', levelId: 'tutor' },
]

export type PathwayStep = { id: string; label: string; text: string; note: string; action: string; href: string }

/** Each stage with its published courses: it links to them, or to the level's details while it has none. */
export function pathwaySteps(courses: Course[]): PathwayStep[] {
  return PATHWAY_STAGES.map(({ id, label, text, level, levelId }) => {
    const offered = level ? courses.filter((course) => course.level === level) : []
    if (!offered.length) return { id, label, text, note: level ? 'Courses coming soon' : 'Not offered yet', action: 'About this level', href: `/academy/qualification-pathway#${levelId}` }
    const prices = offered.flatMap((course) => course.price ?? [])
    const count = `${offered.length} ${offered.length === 1 ? 'course' : 'courses'}`
    return {
      id,
      label,
      text,
      note: prices.length ? `${count} · from ${formatRupees(Math.min(...prices))}` : count,
      action: offered.length === 1 ? 'View course' : 'View courses',
      href: offered.length === 1 ? courseHref(offered[0]) : `/academy/courses?level=${encodeURIComponent(level!)}`,
    }
  })
}

export type QualificationLevelInfo = {
  id: string
  name: string
  level?: QualificationLevel
  intendedLearner?: string
  entryRequirements?: string
  learningOutcomes?: string
  progression?: string
  scope?: string
  environments?: WaterEnvironmentId[]
}

/** Detail fields stay undefined until the Paddle UK Qualification Pathway document is supplied. */
export const QUALIFICATION_LEVELS: QualificationLevelInfo[] = [
  { id: 'personal-awards', name: 'Personal Awards', level: 'Personal award' },
  { id: 'instructor', name: 'Instructor', level: 'Instructor' },
  { id: 'leader', name: 'Leader', level: 'Leader' },
  { id: 'coach', name: 'Coach', level: 'Coach' },
  { id: 'tutor', name: 'Tutor' },
]

export const WATER_ENVIRONMENTS: { id: WaterEnvironmentId; name: string; definition?: string }[] = [
  { id: 'very-sheltered', name: 'Very Sheltered' },
  { id: 'sheltered', name: 'Sheltered' },
  { id: 'moderate', name: 'Moderate' },
  { id: 'advanced', name: 'Advanced' },
]

// Campuses, partners, people ---------------------------------------------------------------------

export const CAMPUSES: { id: CampusId; name: string; planned: string; focus: string[] }[] = [
  { id: 'kovalam', name: 'Kovalam', planned: 'Planned from 2027', focus: ['Sea paddling', 'SUP', 'Instructor awards'] },
  { id: 'muziris-kochi', name: 'Muziris–Kochi', planned: 'Planned from 2028', focus: ['Flat-water paddling', 'Canoe', 'Schools'] },
  { id: 'kodenchery', name: 'Kodenchery', planned: 'Planned from 2029', focus: ['White-water training'] },
]

/** Exact approved wording. Logos and stronger claims need written partner permission first. */
export const PARTNER_STATEMENT = 'Paddle UK courses from 2027, subject to approval.'
export const PARTNER_LOGOS_APPROVED = false

export type Tutor = { id: string; name: string; role: string; qualifications: string[]; bio: string; photo?: string }
export const tutors: Tutor[] = []

export type Testimonial = { name: string; course: string; quote: string; consentRecorded: true }
export const testimonials: Testimonial[] = []

export type CourseSessionStatus = 'scheduled' | 'open' | 'full'

export type CourseSession = {
  id: string
  courseSlug: string
  /** Course name as the batch API sends it, for dates whose course isn't in the loaded catalogue. */
  courseName?: string
  startDate: string
  endDate?: string
  campus: CampusId
  capacity?: number
  /** Undefined when no capacity is set; 0 when full. */
  remaining?: number
  status?: CourseSessionStatus
}
/**
 * Built-in course dates: real, confirmed dates only, used when the API is unreachable. Empty, because live dates
 * come from GET /academy/batches.
 */
export const courseSessions: CourseSession[] = []
