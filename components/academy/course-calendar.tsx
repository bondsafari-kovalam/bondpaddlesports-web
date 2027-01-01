'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, CalendarClock, ChevronLeft, ChevronRight, Clock, MapPin, UserRound, X } from 'lucide-react'
import { CourseAction } from '@/components/academy/course-card'
import { focusRing } from '@/components/locations/primitives'
import { SelectMenu } from '@/components/ui/select-menu'
import { CAMPUSES, courseHref, formatRupees, type Course, type CourseCategory, type CourseSession } from '@/lib/academy'
import { dayLabel, isFull, monthCells, monthLabel, monthOf, runsIn, runsOn, sessionDates, shiftMonth, shortMonth, type Month } from '@/lib/course-calendar'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

type Entry = { session: CourseSession; course?: Course; name: string }

const campusName = (id: string) => CAMPUSES.find((campus) => campus.id === id)?.name ?? id

function SessionCard({ entry: { session, course, name } }: { entry: Entry }) {
  const full = isFull(session)
  const href = course ? courseHref(course) : `/academy/courses/${session.courseSlug}`
  const facts = [
    [MapPin, campusName(session.campus)],
    [Clock, course?.duration],
    [UserRound, course?.ageRequirement],
  ].filter(([, value]) => value) as [typeof MapPin, string][]
  const few = !full && session.remaining !== undefined && session.remaining <= 3
  return (
    <li className="rounded-3xl bg-white p-5 ring-1 ring-ink/5">
      <div className="flex gap-4">
        <div className={`flex size-14 shrink-0 flex-col items-center justify-center rounded-2xl ${full ? 'bg-mist text-slate' : 'bg-ink text-white'}`} aria-hidden>
          <span className="font-display text-xl font-bold leading-none">{Number(session.startDate.slice(8, 10))}</span>
          <span className="mt-1 text-[11px] font-semibold uppercase">{shortMonth(session.startDate)}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-teal-strong">{sessionDates(session)}</p>
          <h3 className="mt-0.5 font-display text-lg font-bold leading-tight"><a href={href} className={`rounded hover:text-teal ${focusRing}`}>{name}</a></h3>
          {(full || session.remaining !== undefined) && <p className={`mt-1 text-xs font-bold ${full ? 'text-danger' : few ? 'text-sand-ink' : 'text-success'}`}>{full ? 'Fully booked' : `${session.remaining} ${session.remaining === 1 ? 'place' : 'places'} left`}</p>}
        </div>
        {course?.price ? <p className="shrink-0 font-display text-lg font-bold">{formatRupees(course.price)}</p> : null}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-medium text-slate-strong">
        {facts.map(([Icon, value]) => <li key={value} className="inline-flex items-center gap-1.5"><Icon className="size-3.5 text-teal" aria-hidden />{value}</li>)}
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-mist pt-3">
        <a href={href} className={`inline-flex min-h-11 items-center gap-1.5 rounded text-sm font-semibold hover:text-teal ${focusRing}`} aria-label={`View details for ${name}`}>View details <ArrowRight className="size-4" aria-hidden /></a>
        {/* A full date offers no enrolment, whatever the course's own status says. */}
        {course && <CourseAction course={full && course.status === 'enrolment-open' ? { ...course, status: 'fully-booked' } : course} compact />}
      </div>
    </li>
  )
}

/** Before any date is published: the courses people can ask to hear about. */
function CoursesWithoutDates({ courses }: { courses: Course[] }) {
  return (
    <>
      <div className="rounded-3xl bg-ink p-6 text-white">
        <CalendarClock className="size-7 text-teal-bright" strokeWidth={1.5} aria-hidden />
        <h2 className="mt-4 font-display text-xl font-bold">Dates are coming soon</h2>
        <p className="mt-2 text-sm leading-6 text-white/75">Tell us which course you’d like to join and we’ll message you when its dates open.</p>
      </div>
      <ul className="mt-3 divide-y divide-mist rounded-3xl bg-white px-5 ring-1 ring-ink/5">
        {courses.slice(0, 5).map((course) => (
          <li key={course.slug} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4">
            <div className="min-w-0">
              <h3 className="font-display font-bold"><a href={courseHref(course)} className={`rounded hover:text-teal ${focusRing}`}>{course.name}</a></h3>
              <p className="mt-0.5 text-xs text-slate">{[course.duration, course.price && formatRupees(course.price)].filter(Boolean).join(' · ')}</p>
            </div>
            {/* Nobody can enrol without a date, so an open course asks for interest here too. */}
            <CourseAction course={course.status === 'enrolment-open' ? { ...course, status: 'dates-coming-soon' } : course} compact />
          </li>
        ))}
      </ul>
      {courses.length > 5 && <Link href="/academy/courses" className={`mt-3 inline-flex min-h-11 items-center gap-1.5 rounded text-sm font-semibold text-teal-strong hover:text-ink ${focusRing}`}>All {courses.length} courses <ArrowRight className="size-4" aria-hidden /></Link>}
    </>
  )
}

/**
 * The month on one side, its courses with place, price and seats on the other; choosing a day narrows the list to it.
 * Shows only dates published in the admin panel (GET /academy/batches), each matched to its course by slug.
 */
export function CourseCalendar({ sessions, courses, categories }: { sessions: CourseSession[]; courses: Course[]; categories: CourseCategory[] }) {
  const [today, setToday] = useState('')
  const [chosenMonth, setMonth] = useState<Month | null>(null)
  const [day, setDay] = useState('')
  const [category, setCategory] = useState('')
  const [campus, setCampus] = useState('')

  // Today is read after mount so server and browser time zones can't disagree.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read after mount (window, storage, URL or today’s date) so server and browser render the same HTML
    setToday(new Date().toLocaleDateString('en-CA'))
  }, [])

  const all = useMemo<Entry[]>(() => {
    const bySlug = new Map(courses.map((course) => [course.slug, course]))
    return sessions
      .map((session) => ({ session, course: bySlug.get(session.courseSlug), name: bySlug.get(session.courseSlug)?.name ?? session.courseName ?? session.courseSlug }))
      .sort((a, b) => a.session.startDate.localeCompare(b.session.startDate))
  }, [sessions, courses])

  if (!today) return <div className="h-[32rem] animate-pulse rounded-3xl bg-white" aria-busy="true" />

  const entries = all.filter(({ session, course }) => (!category || course?.category === category) && (!campus || session.campus === campus))
  const thisMonth = monthOf(today)
  // Opens on the month of the first course, so visitors never start on an empty page while dates exist.
  const month = chosenMonth ?? (all.length && all[0].session.startDate > today ? monthOf(all[0].session.startDate) : thisMonth)
  const inMonth = entries.filter(({ session }) => runsIn(session, month))
  const shown = day ? inMonth.filter(({ session }) => runsOn(session, day)) : inMonth
  const cells = monthCells(month)
  const isPast = month.year * 12 + month.month <= thisMonth.year * 12 + thisMonth.month
  const nextEntry = entries.find(({ session }) => session.startDate > (cells.findLast(Boolean) ?? '')) ?? entries[0]
  const goTo = (target: Month) => {
    setMonth(target)
    setDay('')
  }

  // A filter is offered only when the published dates differ in it.
  const usedCategories = categories.filter((item) => all.some(({ course }) => course?.category === item.id))
  const usedCampuses = [...new Set(all.map(({ session }) => session.campus))]
  const arrow = `flex size-11 items-center justify-center rounded-full border border-line bg-white transition enabled:hover:border-ink disabled:opacity-35 ${focusRing}`

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_24rem] lg:items-start">
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold" aria-live="polite">{monthLabel(month)}</h2>
          <div className="flex gap-2">
            <button type="button" onClick={() => goTo(shiftMonth(month, -1))} disabled={isPast} className={arrow} aria-label="Previous month"><ChevronLeft className="size-5" /></button>
            <button type="button" onClick={() => goTo(shiftMonth(month, 1))} className={arrow} aria-label="Next month"><ChevronRight className="size-5" /></button>
          </div>
        </div>
        {(usedCategories.length > 1 || usedCampuses.length > 1) && (
          <div className="mb-4 flex flex-wrap gap-2">
            {usedCategories.length > 1 && <div className="min-w-0 flex-1 sm:max-w-56"><SelectMenu variant="pill" label="Course type" value={category} onChange={(value) => { setCategory(value); setDay('') }} options={[{ value: '', label: 'All course types' }, ...usedCategories.map((item) => ({ value: item.id, label: item.name }))]} /></div>}
            {usedCampuses.length > 1 && <div className="min-w-0 flex-1 sm:max-w-56"><SelectMenu variant="pill" label="Location" value={campus} onChange={(value) => { setCampus(value); setDay('') }} options={[{ value: '', label: 'All locations' }, ...usedCampuses.map((id) => ({ value: id, label: campusName(id) }))]} /></div>}
          </div>
        )}

        <div className="overflow-hidden rounded-3xl bg-white p-2 ring-1 ring-ink/5 sm:p-3">
          <div className="grid grid-cols-7 text-center text-xs font-semibold text-slate" aria-hidden>{WEEKDAYS.map((name) => <div key={name} className="py-2.5">{name}</div>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((date, index) => {
              if (!date) return <div key={index} aria-hidden />
              const running = inMonth.filter(({ session }) => runsOn(session, date))
              const number = <span className={`flex size-7 items-center justify-center rounded-full text-sm font-semibold ${date === today ? 'bg-sand text-ink' : ''}`}>{Number(date.slice(8))}{date === today && <span className="sr-only"> (today)</span>}</span>
              if (!running.length) return <div key={date} className={`flex min-h-12 flex-col items-center p-1 sm:min-h-20 sm:items-start sm:p-1.5 ${date < today ? 'text-slate/45' : 'text-slate'}`}>{number}</div>
              const selected = date === day
              return (
                <button key={date} type="button" aria-pressed={selected} aria-label={`${dayLabel(date)}: ${running.map(({ name }) => name).join(', ')}`} onClick={() => setDay(selected ? '' : date)} className={`flex min-h-12 min-w-0 flex-col items-center rounded-xl p-1 text-left transition sm:min-h-20 sm:items-stretch sm:p-1.5 ${selected ? 'bg-teal/15 ring-2 ring-teal' : 'bg-teal/10 hover:bg-teal/15'} ${focusRing}`}>
                  {number}
                  <span className="mt-1 flex gap-1 sm:hidden" aria-hidden>{running.slice(0, 3).map(({ session }) => <span key={session.id} className={`size-1.5 rounded-full ${isFull(session) ? 'bg-slate-light' : 'bg-ink'}`} />)}</span>
                  <span className="mt-1 hidden space-y-1 sm:block" aria-hidden>
                    {running.slice(0, 2).map(({ session, name }) => <span key={session.id} className={`block truncate rounded-md px-1.5 py-1 text-[11px] font-semibold leading-tight ${isFull(session) ? 'bg-mist text-slate' : 'bg-ink text-white'}`}>{name}</span>)}
                    {running.length > 2 && <span className="block px-1 text-[11px] font-semibold text-teal-strong">+{running.length - 2} more</span>}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
        {inMonth.length > 0 && (
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate">
            <span>Choose a highlighted day to see only its courses.</span>
            {inMonth.some(({ session }) => isFull(session)) && <><span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-ink" aria-hidden />Places available</span><span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-slate-light" aria-hidden />Fully booked</span></>}
          </p>
        )}
      </div>

      <section aria-label={all.length ? 'Courses on these dates' : 'Courses'}>
        {!all.length ? <CoursesWithoutDates courses={courses} /> : (
          <>
            <div className="mb-4 flex min-h-11 flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold" role="status">{day ? dayLabel(day) : `${inMonth.length} course ${inMonth.length === 1 ? 'date' : 'dates'} in ${monthLabel(month)}`}</h2>
              {day && <button type="button" onClick={() => setDay('')} className={`inline-flex min-h-9 items-center gap-1.5 rounded-full bg-sand-soft px-3.5 text-xs font-semibold hover:bg-line ${focusRing}`}>Whole month <X className="size-3.5" aria-hidden /></button>}
            </div>
            {shown.length > 0 ? <ul className="space-y-3">{shown.map((entry) => <SessionCard key={entry.session.id} entry={entry} />)}</ul> : (
              <div className="rounded-3xl bg-white p-6 ring-1 ring-ink/5">
                <p className="font-semibold">No course dates this month.</p>
                {nextEntry ? (
                  <>
                    <p className="mt-1 text-sm leading-6 text-slate-strong">{nextEntry.name} runs {sessionDates(nextEntry.session)} in {campusName(nextEntry.session.campus)}.</p>
                    <button type="button" onClick={() => goTo(monthOf(nextEntry.session.startDate))} className={`mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-ink-soft ${focusRing}`}>Go to {monthLabel(monthOf(nextEntry.session.startDate))} <ArrowRight className="size-4" aria-hidden /></button>
                  </>
                ) : <button type="button" onClick={() => { setCategory(''); setCampus('') }} className={`mt-4 min-h-11 rounded-full bg-ink px-5 text-sm font-semibold text-white ${focusRing}`}>Clear filters</button>}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
