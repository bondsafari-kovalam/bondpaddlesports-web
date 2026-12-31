import type { Metadata } from 'next'
import { ArrowRight, ChevronDown, Waves } from 'lucide-react'
import { AcademyFinalCTA, AcademyHero, AcademyShell, PartnerNote, SectionHeading, goldButton } from '@/components/academy/academy-sections'
import { LinkedDetails } from '@/components/academy/linked-details'
import { QualificationPathway } from '@/components/academy/qualification-pathway'
import { focusRing } from '@/components/locations/primitives'
import { courseHref, type Course, type QualificationLevelInfo, type WATER_ENVIRONMENTS } from '@/lib/academy'
import { RevealGroup } from '@/components/motion/reveal'
import { RichText } from '@/components/ui/rich-text'
import { parseRichText } from '@/lib/rich-text'
import { HERO_IMAGES } from '@/lib/hero-images'
import { getAcademyCatalogue, getAcademyReferenceData } from '@/services/academy.service'
import Link from 'next/link'

const description = 'The Bond Safari Academy qualification pathway: Try, Learn, Qualify, Lead, Coach, Tutor. Personal Awards, Instructor, Leader, Coach and Tutor levels explained.'

export const metadata: Metadata = {
  title: 'Qualification pathway | Bond Safari Academy',
  description,
  alternates: { canonical: '/academy/qualification-pathway' },
  openGraph: { title: 'Qualification pathway | Bond Safari Academy', description, url: '/academy/qualification-pathway', type: 'website' },
}

/** Text from the admin panel, with its "- item" lists. */
const AdminText = ({ children }: { children: string }) => <RichText blocks={parseRichText(children)} className="space-y-2" />

/** `courses`: the published catalogue; a level lists every course at that level, whatever its category. */
function QualificationStageCard({ info, courses, environments }: { info: QualificationLevelInfo; courses: Course[]; environments: typeof WATER_ENVIRONMENTS }) {
  const related = info.level ? courses.filter((course) => course.level === info.level) : []
  const rows = [
    ['Intended learner', info.intendedLearner],
    ['Entry requirements', info.entryRequirements],
    ['Learning outcomes', info.learningOutcomes],
    ['Assessment & progression', info.progression],
    ['Scope of practice', info.scope],
    ['Water environments', info.environments?.map((id) => environments.find((env) => env.id === id)?.name ?? id).join(', ')],
  ].filter(([, value]) => value) as [string, string][]
  return (
    <LinkedDetails id={info.id} className="group scroll-mt-24 rounded-3xl bg-white ring-1 ring-ink/5 open:shadow-[0_20px_50px_color-mix(in_srgb,var(--color-ink)_10%,transparent)]">
      <summary className={`flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 rounded-3xl px-6 py-5 [&::-webkit-details-marker]:hidden ${focusRing}`}>
        <span>
          <span className="block font-display text-2xl font-bold">{info.name}</span>
          <span className="mt-1 block text-sm text-slate">{related.length ? related.map((course) => course.name).join(' · ') : 'No Academy courses listed yet'}</span>
        </span>
        <ChevronDown className="size-6 shrink-0 text-teal transition group-open:rotate-180" aria-hidden />
      </summary>
      <div className="border-t border-mist px-6 pb-6 pt-5">
        {rows.length === 0 && <p className="text-sm leading-6 text-slate">Details for this level are coming soon.</p>}
        <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {rows.map(([label, value]) => <div key={label}><dt className="text-xs font-bold uppercase tracking-wider text-slate">{label}</dt><dd className="mt-1 text-sm leading-6"><AdminText>{value}</AdminText></dd></div>)}
        </dl>
        {related.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2 border-t border-mist pt-5">
            {related.map((course) => <a key={course.slug} href={courseHref(course)} className={`inline-flex min-h-11 items-center rounded-full bg-mist px-4 text-sm font-semibold hover:bg-ink hover:text-white ${focusRing}`}>{course.name}</a>)}
          </div>
        )}
      </div>
    </LinkedDetails>
  )
}

/** Instructor and Leader side by side, from the admin panel's qualification levels. Hidden until a row has both sides. */
function LevelComparison({ levels, courses, environments }: { levels: QualificationLevelInfo[]; courses: Course[]; environments: typeof WATER_ENVIRONMENTS }) {
  const sides = (['Instructor', 'Leader'] as const).map((level) => ({ info: levels.find((item) => item.level === level), courses: courses.filter((course) => course.level === level).map((course) => course.name).join(', ') }))
  const rows = ([
    ['Who it’s for', (info) => info?.intendedLearner],
    ['Scope of practice', (info) => info?.scope],
    ['Water environments', (info) => info?.environments?.map((id) => environments.find((env) => env.id === id)?.name ?? id).join(', ')],
    ['Entry requirements', (info) => info?.entryRequirements],
  ] satisfies [string, (info?: QualificationLevelInfo) => string | undefined][])
    .map(([aspect, read]) => [aspect, ...sides.map(({ info }) => read(info))])
    .filter((row) => row.every(Boolean))
  if (!rows.length) return null
  if (sides.every((side) => side.courses)) rows.push(['Academy courses', ...sides.map((side) => side.courses)])
  return (
    <section className="mx-auto max-w-7xl px-5 py-20 lg:px-8 lg:py-24" aria-labelledby="compare">
      <SectionHeading id="compare" eyebrow="Instructor vs Leader" title="Different roles. Different remits." intro="Instructor and leader qualifications carry different responsibilities and permitted operating environments. Holding one does not automatically grant the remit of the other." />
      <div className="mt-10 overflow-x-auto rounded-3xl bg-white ring-1 ring-ink/5">
        <table className="w-full min-w-[560px] text-left text-sm">
          <caption className="sr-only">Instructor and Leader qualifications compared</caption>
          <thead className="bg-ink text-white"><tr>{['Aspect', 'Instructor', 'Leader'].map((heading) => <th key={heading} scope="col" className="px-5 py-4 font-display">{heading}</th>)}</tr></thead>
          <tbody className="divide-y divide-mist">
            {rows.map(([aspect, instructor, leader]) => <tr key={aspect} className="align-top"><th scope="row" className="px-5 py-4 font-semibold">{aspect}</th>{[instructor, leader].map((value, i) => <td key={i} className="w-[42%] px-5 py-4 leading-6"><AdminText>{value!}</AdminText></td>)}</tr>)}
          </tbody>
        </table>
      </div>
    </section>
  )
}

// The courses listed under each level come from the admin panel.
export const revalidate = 60

export default async function PathwayPage() {
  const [{ courses }, { qualificationLevels, waterEnvironments }] = await Promise.all([getAcademyCatalogue(), getAcademyReferenceData()])
  return (
    <AcademyShell>
      <AcademyHero
        image={HERO_IMAGES.academyPathway}
        eyebrow="Qualification pathway"
        title={<>One journey.<br /><span className="text-sand">Many possibilities.</span></>}
        description="Discover how paddlesport learning can progress from personal skills to instruction, leadership, coaching and tutoring."
        actions={<Link href="/academy/courses" className={goldButton}>Explore courses <ArrowRight className="ml-2 size-4" aria-hidden /></Link>}
        breadcrumb={[{ label: 'Home', href: '/' }, { label: 'Academy', href: '/academy' }, { label: 'Qualification pathway' }]}
      />

      <section className="mx-auto max-w-7xl px-5 py-20 lg:px-8 lg:py-24" aria-labelledby="stages">
        <SectionHeading id="stages" eyebrow="Six stages" title="Try → Learn → Qualify → Lead → Coach → Tutor" intro="Each stage links to the courses that belong to it. Specific prerequisites between individual qualifications follow the Paddle UK pathway and are shown on each course once confirmed." />
        <div className="mt-12"><QualificationPathway tone="light" /></div>
      </section>

      <section className="bg-white/60 px-5 py-20 lg:px-8 lg:py-24" aria-labelledby="levels">
        <div className="mx-auto max-w-5xl">
          <SectionHeading id="levels" eyebrow="Qualification levels" title="What each level means." />
          <div className="mt-10 space-y-4">{qualificationLevels.map((info) => <QualificationStageCard key={info.id} info={info} courses={courses} environments={waterEnvironments} />)}</div>
        </div>
      </section>

      <LevelComparison levels={qualificationLevels} courses={courses} environments={waterEnvironments} />

      <section className="bg-ink px-5 py-20 text-white lg:px-8 lg:py-24" aria-labelledby="environments">
        <div className="mx-auto max-w-7xl">
          <SectionHeading id="environments" tone="dark" eyebrow="Water environments" title="Where each qualification applies." intro="Qualifications are tied to specific water environments. Each course lists only the environments its qualification actually covers." />
          <RevealGroup as="ol" className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{waterEnvironments.map((env, index) => (
              <li key={env.id} className="rounded-3xl bg-white/[.06] p-6">
                <Waves className="size-7 text-teal-bright" strokeWidth={1.2 + index * 0.4} aria-hidden />
                <h3 className="mt-6 font-display text-2xl font-bold">{env.name}</h3>
                {env.definition && <p className="mt-2 text-sm leading-6 text-white/65">{env.definition}</p>}
              </li>
            ))}
          </RevealGroup>
        </div>
      </section>

      <section className="mx-auto max-w-7xl space-y-6 px-5 py-20 lg:px-8">
        <PartnerNote />
        <Link href="/academy/courses" className={goldButton}>Explore all courses <ArrowRight className="ml-2 size-4" aria-hidden /></Link>
      </section>
      <AcademyFinalCTA />
    </AcademyShell>
  )
}
