import { CAMPUSES, COURSE_CATEGORIES, COURSE_STATUS_LABELS, type Course, type CourseCategory, type CourseSession } from '@/lib/academy'

export type CourseFilters = { query: string; category: string; discipline: string; level: string; campus: string; month: string; price: string; status: string }
export type CourseFacetKey = Exclude<keyof CourseFilters, 'query'>
export type CourseFacet = { key: CourseFacetKey; label: string; any: string; options: { value: string; label: string; count: number }[] }

export const emptyCourseFilters: CourseFilters = { query: '', category: '', discipline: '', level: '', campus: '', month: '', price: '', status: '' }

/** The loaded catalogue: courses and categories in admin order, plus upcoming dates (for the location and month filters). */
export type Catalogue = { courses: Course[]; categories: CourseCategory[]; sessions: CourseSession[] }

const PRICE_BANDS = [
  { value: 'under-5000', label: 'Under ₹5,000', test: (p: number) => p < 5000 },
  { value: '5000-25000', label: '₹5,000–₹25,000', test: (p: number) => p >= 5000 && p <= 25000 },
  { value: '25000-50000', label: '₹25,000–₹50,000', test: (p: number) => p > 25000 && p <= 50000 },
  { value: 'over-50000', label: 'Over ₹50,000', test: (p: number) => p > 50000 },
]

const FACETS: { key: CourseFacetKey; label: string; any: string }[] = [
  { key: 'category', label: 'Category', any: 'All courses' },
  { key: 'discipline', label: 'Craft', any: 'Any craft' },
  { key: 'level', label: 'Level', any: 'Any level' },
  { key: 'campus', label: 'Location', any: 'Any location' },
  { key: 'month', label: 'Month', any: 'Any month' },
  { key: 'price', label: 'Price', any: 'Any price' },
  { key: 'status', label: 'Status', any: 'Any status' },
]

/** The values a course has for a filter. */
function facetValues(course: Course, key: CourseFacetKey, sessions: CourseSession[]): string[] {
  const dates = () => sessions.filter((session) => session.courseSlug === course.slug)
  switch (key) {
    case 'campus':
      return [...new Set([...(course.campuses ?? []), ...dates().map((session) => session.campus)])]
    case 'month':
      return [...new Set(dates().map((session) => session.startDate.slice(0, 7)))]
    case 'price':
      return course.price ? PRICE_BANDS.filter((band) => band.test(course.price!)).map((band) => band.value) : []
    default:
      return course[key] ? [course[key]] : []
  }
}

/** Display name of a filter value, also for a value from the URL that no listed course has. */
export function courseFilterLabel(key: CourseFacetKey, value: string, categories: CourseCategory[]): string {
  switch (key) {
    case 'category':
      return [...categories, ...COURSE_CATEGORIES].find((category) => category.id === value)?.name ?? value
    case 'campus':
      return CAMPUSES.find((campus) => campus.id === value)?.name ?? value
    case 'month': {
      const date = new Date(`${value}-01T00:00:00`)
      return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    }
    case 'price':
      return PRICE_BANDS.find((band) => band.value === value)?.label ?? value
    case 'status':
      return COURSE_STATUS_LABELS[value as Course['status']] ?? value
    default:
      return value
  }
}

export function matchesCourse(course: Course, filters: CourseFilters, sessions: CourseSession[], ignore?: CourseFacetKey) {
  const query = filters.query.trim().toLowerCase()
  if (query && ![course.name, course.summary, course.level, course.discipline ?? ''].some((value) => value.toLowerCase().includes(query))) return false
  return FACETS.every(({ key }) => key === ignore || !filters[key] || facetValues(course, key, sessions).includes(filters[key]))
}

/**
 * The filters worth showing: only values the listed courses have, and only filters with a real choice. A filter all
 * courses answer the same way (e.g. one category so far) appears by itself once the admin panel has a second value.
 */
export function courseFacets({ courses, categories, sessions }: Catalogue, filters: CourseFilters): CourseFacet[] {
  const order: Partial<Record<CourseFacetKey, string[]>> = {
    category: categories.map((category) => category.id),
    price: PRICE_BANDS.map((band) => band.value),
    status: Object.keys(COURSE_STATUS_LABELS),
  }
  return FACETS.flatMap((facet) => {
    const counts = new Map<string, number>()
    let without = 0
    for (const course of courses) {
      const values = facetValues(course, facet.key, sessions)
      if (!values.length) without++
      const matches = matchesCourse(course, filters, sessions, facet.key)
      for (const value of values) counts.set(value, (counts.get(value) ?? 0) + Number(matches))
    }
    if (counts.size === 0 || (counts.size === 1 && without === 0)) return []
    const rank = (value: string) => {
      const index = order[facet.key]?.indexOf(value) ?? -1
      return index < 0 ? Number.MAX_SAFE_INTEGER : index
    }
    const values = [...counts.keys()]
    if (facet.key === 'month') values.sort()
    else if (order[facet.key]) values.sort((a, b) => rank(a) - rank(b))
    return [{ ...facet, options: values.map((value) => ({ value, label: courseFilterLabel(facet.key, value, categories), count: counts.get(value)! })) }]
  })
}
