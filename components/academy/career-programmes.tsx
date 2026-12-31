import { ArrowRight, Clock, Layers, MapPin, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { CourseStatusBadge, CourseVisual } from '@/components/academy/course-card'
import { SectionHeading, goldButton } from '@/components/academy/academy-sections'
import { courseHref, formatRupees, type CAMPUSES, type Course } from '@/lib/academy'

type Campuses = typeof CAMPUSES

/** One programme; the whole card opens its page. A lone programme gets a wide card with the photo beside the text. */
function ProgrammeCard({ programme, campuses, wide }: { programme: Course; campuses: Campuses; wide: boolean }) {
  const facts = [
    [Clock, 'Duration', programme.duration],
    [Layers, 'Format', programme.format],
    [MapPin, 'Training campuses', programme.campuses?.map((id) => campuses.find((campus) => campus.id === id)?.name ?? id).join(', ')],
  ].filter(([, , value]) => value) as [LucideIcon, string, string][]
  return (
    <li className={`group relative flex flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-ink/5 transition duration-300 hover:shadow-[0_20px_60px_color-mix(in_srgb,var(--color-ink)_14%,transparent)] ${wide ? 'lg:grid lg:grid-cols-2' : ''}`}>
      <div className="relative">
        <CourseVisual course={programme} className={`aspect-[16/10] ${wide ? 'lg:aspect-auto lg:h-full lg:min-h-96' : ''}`} />
        <CourseStatusBadge status={programme.status} note={programme.availabilityNote} className="absolute left-4 top-4" />
      </div>
      <div className={`flex flex-1 flex-col p-6 ${wide ? 'sm:p-8 lg:p-10' : ''}`}>
        <h3 className={`font-display font-black tracking-tight ${wide ? 'text-3xl sm:text-4xl' : 'text-2xl'}`}>
          <Link href={courseHref(programme)} className="outline-none transition after:absolute after:inset-0 after:rounded-3xl hover:text-teal focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-teal">{programme.name}</Link>
        </h3>
        <p className={`mt-3 text-slate-strong ${wide ? 'text-base leading-7' : 'line-clamp-3 text-sm leading-6'}`}>{programme.summary}</p>
        {facts.length > 0 && (
          <dl className="mt-5 space-y-2.5 text-sm">
            {facts.map(([Icon, label, value]) => <div key={label} className="flex gap-2.5"><dt><Icon className="mt-0.5 size-4 text-teal" aria-hidden /><span className="sr-only">{label}</span></dt><dd className="font-medium">{value}</dd></div>)}
          </dl>
        )}
        <div className="mt-auto pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <p><span className="block text-xs text-slate">Programme fee</span><span className="font-display text-xl font-bold">{programme.price ? formatRupees(programme.price) : 'On enquiry'}</span></p>
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-teal-strong" aria-hidden>View programme <ArrowRight className="size-4 transition group-hover:translate-x-1" /></span>
          </div>
        </div>
      </div>
    </li>
  )
}

/** The Careers page's programmes: every published course whose enquiry page is Careers, in admin order. */
export function CareerProgrammes({ programmes, campuses }: { programmes: Course[]; campuses: Campuses }) {
  const wide = programmes.length === 1
  return (
    <section className="mx-auto max-w-7xl px-5 py-20 lg:px-8 lg:py-24" aria-labelledby="programme">
      <SectionHeading
        id="programme"
        eyebrow="Career programmes"
        title="Train to guide on the water."
        intro={programmes.length ? 'Open a programme to see what you’ll learn, how to join and where it can lead.' : 'Programme details aren’t published yet. Leave your details and the Academy team will contact you when they are.'}
      />
      {programmes.length > 0
        ? <ul className={`mt-10 grid gap-6 ${wide ? '' : programmes.length === 2 ? 'md:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>{programmes.map((programme) => <ProgrammeCard key={programme.slug} programme={programme} campuses={campuses} wide={wide} />)}</ul>
        : <a href="#interest" className={`mt-8 ${goldButton}`}>Register your interest <ArrowRight className="ml-2 size-4" aria-hidden /></a>}
    </section>
  )
}
