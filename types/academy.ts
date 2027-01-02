/**
 * Public Academy API (GET /academy/*) and Academy enquiry (POST /enquiries/*) shapes, exactly as the backend sends
 * and accepts them. The site renders the mapped types in lib/academy.ts (see lib/mappers/academy.mapper.ts).
 */

export type ApiCourseLevel = 'personal_award' | 'safety' | 'preparation' | 'instructor' | 'leader' | 'coach' | 'programme'
export type ApiDiscipline = 'sup' | 'canoe' | 'sea_kayak' | 'white_water' | 'multi_discipline'
export type ApiCourseStatus = 'enrolment_open' | 'dates_coming_soon' | 'launching_soon' | 'fully_booked' | 'enquiry'
export type ApiCampus = 'kovalam' | 'muziris_kochi' | 'kodenchery'
export type ApiWaterEnvironment = 'very_sheltered' | 'sheltered' | 'moderate' | 'advanced'
/** Public batches are only ever scheduled, open or full (completed and cancelled dates are not listed). */
export type ApiBatchStatus = 'scheduled' | 'open' | 'full' | 'completed' | 'cancelled'

/** GET /academy/categories */
export type ApiAcademyCategory = {
  slug: string
  name: string
  summary: string | null
}

export type ApiCourseFaq = { question: string; answer?: string }

/** Every key is optional: the admin panel only stores what has been filled in. */
export type ApiCourseDetails = {
  format?: string
  duration?: string
  trainingHours?: string
  campuses?: ApiCampus[]
  waterEnvironments?: ApiWaterEnvironment[]
  ageRequirement?: string
  priorAwards?: string
  loggedHours?: string
  entryRequirements?: string
  assessment?: string
  outcomeScope?: string
  learningOutcomes?: string[]
  placementOpportunities?: string[]
  equipment?: string[]
  inclusions?: string[]
  membershipFee?: string
  cancellationPolicy?: string
  transferPolicy?: string
  faqs?: ApiCourseFaq[]
}

/** GET /academy/courses, GET /academy/courses/{slug} */
export type ApiAcademyCourse = {
  slug: string
  name: string
  level: ApiCourseLevel
  discipline: ApiDiscipline | null
  summary: string
  description: string | null
  /** Decimal string with 2 places, e.g. "1200.00"; null = price on enquiry. */
  price: string | null
  depositAmount: string | null
  currency: string
  status: ApiCourseStatus
  /** Display text set in the admin panel, e.g. "Launching 2027". */
  availabilityNote: string | null
  isProfessional: boolean
  isFeatured: boolean
  groupEnrolment: boolean
  enquiryHref: string | null
  details: ApiCourseDetails
  /** Cover photo uploaded in the admin panel (S3 URL, possibly short-lived); null or absent when none. */
  coverImage?: { url: string; alt: string; width: number; height: number } | null
  metaTitle: string | null
  metaDescription: string | null
  category: { slug: string; name: string }
}

export type AcademyCourseQuery = {
  /** Category slug. */
  category?: string
  level?: ApiCourseLevel
  featured?: 'true' | 'false'
}

/** GET /academy/batches: upcoming dates of published courses. */
export type ApiAcademyBatch = {
  id: string
  course: { slug: string; name: string }
  campus: ApiCampus
  startDate: string
  endDate: string | null
  capacity: number | null
  /** Null when no capacity is set; 0 when full. */
  seatsRemaining: number | null
  status: ApiBatchStatus
}

export type AcademyBatchQuery = {
  /** Course slug. */
  course?: string
  campus?: ApiCampus
  /** YYYY-MM-DD */
  from?: string
  to?: string
}

/** POST /academy/certificates/verify */
export type ApiCertificateCheck = {
  certificate: {
    certificateNumber: string
    holderInitial: string
    surname: string
    course: string
    awardedOn: string
    expiresOn: string | null
    deliveredBy: string
  } | null
}

// Enquiries ----------------------------------------------------------------------------------------------------------
// Bodies are strict: unknown keys are rejected and optional strings must not be empty, so callers omit blank fields.
// `website` is the API's spam trap and must stay empty.

/** POST /enquiries/academy: "Contact the Academy". */
export type AcademyEnquiryBody = {
  name: string
  email: string
  phone?: string
  courseOfInterest?: string
  message: string
  consent?: boolean
  website?: string
}

export type CareerExperience = 'new_to_paddling' | 'some_recreational' | 'regular_paddler' | 'working_on_the_water'

/** POST /enquiries/academy-careers: Bond Paddle Guide Programme expression of interest. */
export type AcademyCareersBody = {
  name: string
  email: string
  phone?: string
  preferredLocation?: string
  experience: CareerExperience
  qualifications?: string
  message?: string
  consent: true
  newsletterOptIn?: boolean
  website?: string
}

export type SchoolProgrammeInterest = 'schools_paddle_year' | 'single_visit' | 'not_sure'

/** POST /enquiries/academy-schools */
export type AcademySchoolsBody = {
  organisation: string
  name: string
  email: string
  phone?: string
  groupSize: number
  term?: string
  preferredLocation?: string
  programmeInterest?: SchoolProgrammeInterest
  message?: string
  gstNumber?: string
  consent: true
  website?: string
}

/** POST /enquiries/notify-me: "Notify me" / "Register interest" for a course, location or activity. */
export type NotifyMeBody = {
  targetSlug: string
  targetName: string
  event?: string
  name?: string
  method: 'email' | 'whatsapp'
  email?: string
  /** E.164. The website always sends it; the API requires it for whatsapp. */
  phone?: string
  consent: true
  newsletterOptIn?: boolean
  website?: string
}

/** POST /enquiries: the Contact page form. Mirrors the API's strict body: blank optional fields are left out. */
export type GeneralEnquiryBody = {
  name: string
  email: string
  /** E.164. */
  phone?: string
  enquiryType: string
  preferredLocation?: string
  subject: string
  message: string
  consent: true
  newsletterOptIn?: boolean
  bookingReference?: string
  website?: string
}

export type GroupType = 'corporate_team' | 'school_or_college' | 'friends_or_family' | 'club_or_community' | 'private_group' | 'travel_or_tourism_partner' | 'other'
export type PreferredTime = 'morning' | 'afternoon' | 'evening' | 'flexible'
export type BudgetBand = 'prefer_to_discuss' | 'under_1000' | '1000_to_2500' | 'above_2500'

/** POST /enquiries/group: the Groups & Corporate form. Mirrors the API's strict body: blank optional fields are left out. */
export type GroupEnquiryBody = {
  name: string
  organisation?: string
  email: string
  /** E.164. */
  phone?: string
  groupType: GroupType
  participants: number
  preferredLocation?: string
  preferredActivity?: string
  /** YYYY-MM-DD */
  preferredDate?: string
  alternativeDate?: string
  preferredTime?: PreferredTime
  budgetBand?: BudgetBand
  message?: string
  consent: true
  newsletterOptIn?: boolean
  website?: string
}

/** POST /enquiries/booking-lead: the guest's details from step 1 of the booking page. */
export type BookingLeadBody = {
  name: string
  /** E.164. */
  phone: string
  email?: string
  locationSlug?: string
  locationName?: string
  date?: string
  people?: number
  activities?: string[]
  consent: true
}

/** POST /enquiries/feedback. Mirrors the API's strict body: blank optional fields are left out, not sent empty. */
export type FeedbackBody = {
  name?: string
  /** Only when the visitor wants a reply. */
  email?: string
  /** The activity or location the feedback is about (max 150). */
  experience?: string
  /** Whole stars, 1 to 5. */
  rating?: number
  /** 1 to 5,000 characters. */
  message: string
  consent: true
  website?: string
}

/** Every enquiry endpoint answers 201 with this. */
export type ApiEnquiryReceipt = { received: true; reference: string }

/** GET /academy/campuses, /academy/qualification-levels, /academy/water-environments (public reference data). */
export type ApiAcademyCampus = { id: string; code: string; name: string; region: string | null; plannedLabel: string | null; focus: string[]; description: string | null; sortOrder: number }
export type ApiQualificationLevel = {
  id: string
  code: string
  name: string
  courseLevel: ApiCourseLevel | null
  intendedLearner: string | null
  entryRequirements: string | null
  learningOutcomes: string | null
  progression: string | null
  scope: string | null
  environments: string[]
  sortOrder: number
}
export type ApiWaterEnvironmentInfo = { id: string; code: string; name: string; definition: string | null; sortOrder: number }
