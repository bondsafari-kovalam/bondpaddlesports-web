import { cache } from 'react'
import { ApiError, api } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import {
  CAMPUSES,
  COURSE_CATEGORIES,
  QUALIFICATION_LEVELS,
  WATER_ENVIRONMENTS,
  type QualificationLevelInfo,
  courseSessions as builtInSessions,
  courses as builtInCourses,
  getCourse as getBuiltInCourse,
  type Course,
  type CourseCategory,
  type CourseSession,
} from '@/lib/academy'
import { toCampusInfo, toCourse, toCourseCategory, toCourseSession, toQualificationLevelInfo, toWaterEnvironmentInfo } from '@/lib/mappers/academy.mapper'
import type { AcademyBatchQuery, AcademyCourseQuery, ApiAcademyBatch, ApiAcademyCampus, ApiAcademyCategory, ApiAcademyCourse, ApiQualificationLevel, ApiWaterEnvironmentInfo } from '@/types/academy'
import type { ApiSuccess } from '@/types/api'

const paths = endpoints.academy

/** Public Academy catalogue: GET /academy/categories, /academy/courses, /academy/courses/{slug}, /academy/batches. */
export const academyService = {
  listCategories: async () => {
    const { data } = await api.get<ApiSuccess<ApiAcademyCategory[]>>(paths.categories())
    return data.data
  },

  /** Published courses in admin order. `category` and `level` filter independently (a level spans categories). */
  listCourses: async (query: AcademyCourseQuery = {}) => {
    const { data } = await api.get<ApiSuccess<ApiAcademyCourse[]>>(paths.courses(), { params: query })
    return data.data
  },

  getBySlug: async (slug: string) => {
    const { data } = await api.get<ApiSuccess<ApiAcademyCourse>>(paths.course(slug))
    return data.data
  },

  /** Scheduled, open or full dates from today (Asia/Kolkata). Rate limited as `expensive`: only call it server-side. */
  listBatches: async (query: AcademyBatchQuery = {}) => {
    const { data } = await api.get<ApiSuccess<ApiAcademyBatch[]>>(paths.batches(), { params: query })
    return data.data
  },

  /** Public reference data, in admin order (active entries only). */
  listCampuses: async () => (await api.get<ApiSuccess<ApiAcademyCampus[]>>(paths.campuses(), { params: { limit: 100 } })).data.data,
  listQualificationLevels: async () => (await api.get<ApiSuccess<ApiQualificationLevel[]>>(paths.qualificationLevels(), { params: { limit: 100 } })).data.data,
  listWaterEnvironments: async () => (await api.get<ApiSuccess<ApiWaterEnvironmentInfo[]>>(paths.waterEnvironments(), { params: { limit: 100 } })).data.data,
}

const describe = (error: unknown) => (error instanceof ApiError ? `${error.status ?? ''} ${error.code ?? ''} ${error.message}`.trim() : error)

/**
 * The API rate-limits per client IP, and every server-side call comes from this one server. React's `cache()` only
 * dedupes within one render, so a build (or several pages revalidating together) would fetch the same catalogue once
 * per page and hit 429. Reads are therefore shared across renders in this server process for a short time; failures
 * are never kept, so the next render retries. Pages revalidate every 60s, so data is at most ~90s old.
 */
const SHARE_FOR_MS = 30_000
const shared = new Map<string, { at: number; value: Promise<unknown> }>()

function sharedRead<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = shared.get(key)
  if (hit && Date.now() - hit.at < SHARE_FOR_MS) return hit.value as Promise<T>
  const value = load()
  shared.set(key, { at: Date.now(), value })
  value.catch(() => {
    if (shared.get(key)?.value === value) shared.delete(key)
  })
  return value
}

const toSessions = (rows: ApiAcademyBatch[]) =>
  rows.flatMap((row) => toCourseSession(row) ?? []).sort((a, b) => a.startDate.localeCompare(b.startDate))

/** `api`: the admin panel's catalogue. `fallback`: the built-in catalogue, shown while the API is unreachable. */
export type AcademySource = 'api' | 'fallback'

export type AcademyCatalogue = {
  categories: CourseCategory[]
  courses: Course[]
  source: AcademySource
}

export const FALLBACK_CATALOGUE: AcademyCatalogue = { categories: COURSE_CATEGORIES, courses: builtInCourses, source: 'fallback' }

/**
 * Categories and every published course, once per request. Both come from the API or both from the built-in
 * catalogue, so a page never mixes the two (e.g. API courses under built-in category names).
 */
export const getAcademyCatalogue = cache(async (): Promise<AcademyCatalogue> => {
  try {
    const [categories, courses] = await Promise.all([
      sharedRead('categories', academyService.listCategories),
      sharedRead('courses', () => academyService.listCourses()),
    ])
    return { categories: categories.map(toCourseCategory), courses: courses.map(toCourse), source: 'api' }
  } catch (error) {
    console.error('[academy] GET /academy/categories or /academy/courses failed; showing the built-in catalogue:', describe(error))
    return FALLBACK_CATALOGUE
  }
})

/** Featured courses (GET /academy/courses?featured=true), or the built-in featured courses if the API is unreachable. */
export const getFeaturedCourses = cache(async (): Promise<Course[]> => {
  try {
    return (await sharedRead('courses:featured', () => academyService.listCourses({ featured: 'true' }))).map(toCourse)
  } catch (error) {
    console.error('[academy] GET /academy/courses?featured=true failed; showing built-in featured courses:', describe(error))
    return builtInCourses.filter((course) => course.featured)
  }
})

/**
 * One course by slug, once per request (shared by generateMetadata and the page). Null when the API says it doesn't
 * exist or isn't published; if the API is unreachable, the built-in entry is used so the page still renders.
 */
export const getAcademyCourse = cache(async (slug: string): Promise<Course | null> => {
  try {
    return toCourse(await sharedRead(`course:${slug}`, () => academyService.getBySlug(slug)))
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null
    console.error(`[academy] GET /academy/courses/${slug} failed; using the built-in entry:`, describe(error))
    return getBuiltInCourse(slug) ?? null
  }
})

/**
 * Upcoming course dates, earliest first: all of them, or one course's with `courseSlug`. GET /academy/batches has the
 * API's `expensive` rate limit, so every page shares one unfiltered request and picks its course's dates locally
 * (the same result as `?course=`). Falls back to the built-in (confirmed-only, currently empty) list, so the page
 * shows "dates coming soon" rather than an error.
 */
export const getCourseSessions = cache(async (courseSlug?: string): Promise<CourseSession[]> => {
  const forCourse = (sessions: CourseSession[]) => sessions.filter((session) => !courseSlug || session.courseSlug === courseSlug)
  try {
    return forCourse(toSessions(await sharedRead('batches', () => academyService.listBatches())))
  } catch (error) {
    console.error('[academy] GET /academy/batches failed; showing no dates:', describe(error))
    return forCourse(builtInSessions)
  }
})

/** Every course slug for static generation and the sitemap; the built-in list if the API is unreachable. */
export async function getCourseSlugs() {
  return (await getAcademyCatalogue()).courses.map((course) => course.slug)
}

export type AcademyReferenceData = {
  campuses: typeof CAMPUSES
  qualificationLevels: QualificationLevelInfo[]
  waterEnvironments: typeof WATER_ENVIRONMENTS
  source: AcademySource
}

export const FALLBACK_REFERENCE_DATA: AcademyReferenceData = { campuses: CAMPUSES, qualificationLevels: QUALIFICATION_LEVELS, waterEnvironments: WATER_ENVIRONMENTS, source: 'fallback' }

/**
 * Campuses, qualification levels and water environments from the admin panel (GET /academy/campuses,
 * /academy/qualification-levels, /academy/water-environments). Each list falls back to the built-in one when the API
 * is unreachable or has none, so the pages keep their current content.
 */
export const getAcademyReferenceData = cache(async (): Promise<AcademyReferenceData> => {
  const [campuses, levels, environments] = await Promise.allSettled([
    sharedRead('campuses', academyService.listCampuses),
    sharedRead('qualification-levels', academyService.listQualificationLevels),
    sharedRead('water-environments', academyService.listWaterEnvironments),
  ])
  const failed = [campuses, levels, environments].find((result) => result.status === 'rejected')
  if (failed) console.error('[academy] reference data read failed; using the built-in lists where needed:', describe((failed as PromiseRejectedResult).reason))
  const pick = <A, T>(result: PromiseSettledResult<A[]>, map: (row: A) => T, fallback: T[]) => (result.status === 'fulfilled' && result.value.length ? result.value.map(map) : fallback)
  return {
    campuses: pick(campuses, toCampusInfo, CAMPUSES),
    qualificationLevels: pick(levels, toQualificationLevelInfo, QUALIFICATION_LEVELS),
    waterEnvironments: pick(environments, toWaterEnvironmentInfo, WATER_ENVIRONMENTS),
    source: failed ? 'fallback' : 'api',
  }
})
