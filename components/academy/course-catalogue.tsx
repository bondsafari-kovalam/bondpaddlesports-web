'use client'

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Search, SearchX, SlidersHorizontal, X } from 'lucide-react'
import { CourseCard } from '@/components/academy/course-card'
import { focusRing } from '@/components/locations/primitives'
import { SelectMenu } from '@/components/ui/select-menu'
import { courseFacets, courseFilterLabel, emptyCourseFilters, matchesCourse, type Catalogue, type CourseFacet, type CourseFilters } from '@/lib/course-filters'
import { RevealGroup } from '@/components/motion/reveal'

type SetFilters = (filters: CourseFilters) => void

function FacetMenus({ facets, filters, setFilters, variant, container }: { facets: CourseFacet[]; filters: CourseFilters; setFilters: SetFilters; variant: 'card' | 'pill'; container?: RefObject<HTMLElement | null> }) {
  return facets.map(({ key, label, any, options }) => (
    <div key={key} className={variant === 'pill' ? 'min-w-0 flex-1 basis-40 lg:max-w-52' : undefined}>
      <SelectMenu
        label={label}
        variant={variant}
        container={container}
        value={filters[key]}
        onChange={(value) => setFilters({ ...filters, [key]: value })}
        options={[{ value: '', label: any }, ...options.map((option) => ({ ...option, disabled: option.count === 0 && option.value !== filters[key] }))]}
      />
    </div>
  ))
}

function CourseSearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative min-w-0 flex-1 lg:min-w-72">
      <label htmlFor="course-search" className="sr-only">Search courses</label>
      <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate" aria-hidden />
      <input id="course-search" type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder="Search courses" className="h-11 w-full rounded-full border border-line bg-paper-bright pl-11 pr-4 text-sm font-medium text-ink outline-none transition [color-scheme:light] placeholder:text-slate focus:ring-2 focus:ring-teal" />
    </div>
  )
}

/** Category buttons: the main way to narrow the list, so they are always visible. They scroll sideways on phones. */
function CategoryTabs({ facet, value, onChange }: { facet: CourseFacet; value: string; onChange: (value: string) => void }) {
  return (
    <div role="group" aria-label="Course category" className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      {[{ value: '', label: facet.any, count: undefined }, ...facet.options].map((option) => {
        const selected = option.value === value
        return (
          <button key={option.value} type="button" aria-pressed={selected} disabled={option.count === 0 && !selected} onClick={() => onChange(option.value)} className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${selected ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink enabled:hover:border-ink'} ${focusRing}`}>
            {option.label}
            {option.count !== undefined && <span className={`text-xs tabular-nums ${selected ? 'text-white/70' : 'text-slate'}`}>{option.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** Every published course with search and filters; `?category=`, `?level=` etc. in the URL preselect a filter. */
export function CourseCatalogue({ courses, categories, sessions }: Catalogue) {
  const [filters, setFilters] = useState<CourseFilters>(emptyCourseFilters)
  const [ready, setReady] = useState(false)

  // Filters from the URL (e.g. ?category=start-paddling) are applied after mount, so the full
  // catalogue is still pre-rendered as HTML for search engines.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read after mount (window, storage, URL or today’s date) so server and browser render the same HTML
    setFilters({ ...emptyCourseFilters, ...Object.fromEntries(Object.keys(emptyCourseFilters).map((key) => [key, params.get(key) ?? ''])) })
    setReady(true)
  }, [])
  const [drawerOpen, setDrawerOpen] = useState(false)
  const drawerRef = useRef<HTMLDialogElement>(null)

  // Keep the URL shareable without adding history entries.
  useEffect(() => {
    if (!ready) return
    const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value))
    window.history.replaceState(null, '', query.size ? `?${query}` : window.location.pathname)
  }, [filters, ready])

  useEffect(() => {
    if (drawerOpen) drawerRef.current?.showModal()
    else drawerRef.current?.close()
  }, [drawerOpen])

  const facets = useMemo(() => courseFacets({ courses, categories, sessions }, filters), [courses, categories, sessions, filters])
  const categoryFacet = facets.find((facet) => facet.key === 'category')
  const menus = facets.filter((facet) => facet.key !== 'category')
  // One or two menus fit under the search box on a phone; more go into the pop-up.
  const useDrawer = menus.length > 2

  const results = useMemo(() => courses.filter((course) => matchesCourse(course, filters, sessions)), [courses, filters, sessions])
  const active = (Object.keys(filters) as (keyof CourseFilters)[]).filter((key) => filters[key].trim())
  const menuCount = menus.filter((facet) => filters[facet.key]).length
  const countLabel = `${results.length} ${results.length === 1 ? 'course' : 'courses'}`

  return (
    <>
      <div className="mx-auto max-w-7xl space-y-4 px-5 pt-10 lg:px-8 lg:pt-14">
        {categoryFacet && <CategoryTabs facet={categoryFacet} value={filters.category} onChange={(category) => setFilters({ ...filters, category })} />}
        <div className="flex flex-wrap gap-2 sm:gap-3">
          <div className="flex w-full min-w-0 gap-2 lg:w-auto lg:flex-1">
            <CourseSearch value={filters.query} onChange={(query) => setFilters({ ...filters, query })} />
            {useDrawer && <button type="button" onClick={() => setDrawerOpen(true)} aria-haspopup="dialog" className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink transition hover:border-ink lg:hidden ${focusRing}`}><SlidersHorizontal className="size-4" aria-hidden /> Filters{menuCount > 0 && <span className="rounded-full bg-ink px-1.5 text-xs text-white">{menuCount}</span>}</button>}
          </div>
          {menus.length > 0 && (
            <div className={`${useDrawer ? 'hidden lg:flex' : 'flex'} w-full gap-2 sm:gap-3 ${menus.length > 3 ? '' : 'lg:w-auto lg:min-w-52'}`}>
              <FacetMenus facets={menus} filters={filters} setFilters={setFilters} variant="pill" />
            </div>
          )}
        </div>
      </div>

      {useDrawer && (
        <dialog ref={drawerRef} onClose={() => setDrawerOpen(false)} onClick={(event) => { if (event.target === drawerRef.current) setDrawerOpen(false) }} aria-label="Filter courses" className="mb-0 mt-auto w-full max-w-none rounded-t-3xl bg-white p-0 text-ink backdrop:bg-ink/60 backdrop:backdrop-blur-sm sm:m-auto sm:max-w-md sm:rounded-3xl">
          <div className="max-h-[85vh] overflow-y-auto p-6">
            <div className="mb-5 flex items-center justify-between"><h2 className="font-display text-xl font-bold">Filter courses</h2><button type="button" onClick={() => setDrawerOpen(false)} className={`flex size-11 items-center justify-center rounded-full border border-line ${focusRing}`} aria-label="Close filters"><X className="size-4" /></button></div>
            <div className="grid gap-3"><FacetMenus facets={menus} filters={filters} setFilters={setFilters} variant="card" container={drawerRef} /></div>
            <div className="mt-6 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setFilters({ ...emptyCourseFilters, query: filters.query, category: filters.category })} className={`min-h-12 rounded-full border border-line text-sm font-semibold ${focusRing}`}>Clear filters</button>
              <button type="button" onClick={() => setDrawerOpen(false)} className={`min-h-12 rounded-full bg-ink text-sm font-semibold text-white ${focusRing}`}>Show {countLabel}</button>
            </div>
          </div>
        </dialog>
      )}

      <section className="mx-auto max-w-7xl px-5 pb-12 pt-6 lg:px-8 lg:pb-16" aria-label="Courses">
        <div className="mb-8 flex min-h-11 flex-wrap items-center gap-2">
          <p className="mr-2 text-sm font-semibold text-slate-strong" role="status" aria-live="polite">{active.length ? `${results.length} of ${courses.length} courses` : countLabel}</p>
          {active.map((key) => {
            const label = key === 'query' ? `“${filters.query.trim()}”` : courseFilterLabel(key, filters[key], categories)
            return <button key={key} type="button" onClick={() => setFilters({ ...filters, [key]: '' })} aria-label={`Remove filter: ${label}`} className={`inline-flex min-h-9 items-center gap-1.5 rounded-full bg-sand-soft px-3.5 text-xs font-semibold text-ink transition hover:bg-line ${focusRing}`}>{label}<X className="size-3.5" aria-hidden /></button>
          })}
          {active.length > 1 && <button type="button" onClick={() => setFilters(emptyCourseFilters)} className={`min-h-9 rounded px-2 text-xs font-bold text-teal-strong underline-offset-4 hover:underline ${focusRing}`}>Clear all</button>}
        </div>
        {results.length === 0 ? (
          <div className="flex flex-col items-center rounded-3xl border border-dashed border-ink/15 bg-white px-6 py-16 text-center">
            <SearchX className="size-10 text-teal" strokeWidth={1.4} aria-hidden />
            <h2 className="mt-4 font-display text-2xl font-bold">No courses found</h2>
            <p className="mt-2 max-w-sm text-sm leading-6 text-slate">Try a different search or remove a filter.</p>
            <button type="button" onClick={() => setFilters(emptyCourseFilters)} className={`mt-6 min-h-11 rounded-full bg-ink px-5 text-sm font-bold text-white ${focusRing}`}>Clear filters</button>
          </div>
        ) : (
          <div className="space-y-14">
            {categories.map((category) => {
              const inCategory = results.filter((course) => course.category === category.id)
              if (!inCategory.length) return null
              return (
                <div key={category.id}>
                  <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-display text-2xl font-bold">{category.name}</h2>{category.summary && <p className="text-sm text-slate">{category.summary}</p>}</div>
                  <RevealGroup className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{inCategory.map((course) => <CourseCard key={course.slug} course={course} />)}</RevealGroup>
                </div>
              )
            })}
          </div>
        )}
        <p className="mt-12 text-xs leading-5 text-slate">Prices are the supplied 2027 source rates. Tax inclusion and the final payable amount are confirmed against the approved rate card at enrolment.</p>
      </section>
    </>
  )
}
