import type { Metadata } from 'next'
import { ArrowRight, Compass, MapPin } from 'lucide-react'
import { CareerInterestForm } from '@/components/academy/academy-forms'
import { LiveCampusCards } from '@/components/academy/campus-cards'
import { AcademyHero, AcademyShell, PartnerNote, SectionHeading, goldButton } from '@/components/academy/academy-sections'
import { CareerProgrammes } from '@/components/academy/career-programmes'
import { QualificationPathway } from '@/components/academy/qualification-pathway'
import { careerProgrammes } from '@/lib/academy'
import { HERO_IMAGES } from '@/lib/hero-images'
import { getAcademyCatalogue, getAcademyReferenceData } from '@/services/academy.service'
import Link from 'next/link'

const description = 'Careers on the water with Bond Safari Academy: the Bond Paddle Guide Programme, professional paddlesport pathways and planned training campuses in Kerala.'

export const metadata: Metadata = {
  title: 'Careers & Bond Paddle Guide Programme | Bond Safari Academy',
  description,
  alternates: { canonical: '/academy/careers' },
  openGraph: { title: 'Careers | Bond Safari Academy', description, url: '/academy/careers', type: 'website' },
}

// The programmes are the published courses whose enquiry page is /academy/careers (admin panel, Academy → Courses).
export const revalidate = 60

export default async function CareersPage() {
  const [{ courses }, { campuses }] = await Promise.all([getAcademyCatalogue(), getAcademyReferenceData()])
  const programmes = careerProgrammes(courses)
  return (
    <AcademyShell>
      <AcademyHero
        image={HERO_IMAGES.academyCareers}
        soft
        eyebrow="Careers"
        title={<>Make the water<br /><span className="text-sand">your workplace.</span></>}
        description="Explore professional paddlesport development with the Bond Safari Academy, from instructor and leader training to the Bond Paddle Guide Programme."
        actions={<a href="#interest" className={goldButton}>Register your interest <ArrowRight className="ml-2 size-4" aria-hidden /></a>}
        breadcrumb={[{ label: 'Home', href: '/' }, { label: 'Academy', href: '/academy' }, { label: 'Careers' }]}
      />

      <CareerProgrammes programmes={programmes} campuses={campuses} />
      <div className="mx-auto max-w-7xl px-5 pb-20 lg:px-8 lg:pb-24"><PartnerNote /></div>

      <section className="bg-ink px-5 py-20 text-white lg:px-8 lg:py-24" aria-labelledby="career-path">
        <div className="mx-auto max-w-7xl">
          <SectionHeading id="career-path" tone="dark" eyebrow="Professional development" title={<>A pathway, <span className="text-sand">not a single course.</span></>} intro="Professional roles build through instructor, leader and coach qualifications, each with its own requirements and remit." />
          <div className="mt-12"><QualificationPathway /></div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 lg:px-8 lg:py-24" aria-labelledby="campuses">
        <SectionHeading id="campuses" eyebrow="Training campuses" title={<span className="flex items-center gap-3"><MapPin className="size-9 text-teal" aria-hidden />Planned campuses</span>} />
        <div className="mt-10"><LiveCampusCards /></div>
      </section>

      <section id="interest" className="scroll-mt-6 bg-white px-5 py-20 lg:px-8 lg:py-24" aria-labelledby="interest-title">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <SectionHeading id="interest-title" eyebrow="Expression of interest" title="Tell us about you." intro="Share your experience and the Academy team will be in touch about the programme." />
            <p className="mt-6 flex gap-2 text-sm text-slate"><Compass className="size-5 shrink-0 text-teal" aria-hidden /><span>New to paddling? Start with <Link href="/academy/courses?category=start-paddling" className="font-bold text-teal">Start Paddling courses</Link>.</span></p>
          </div>
          <CareerInterestForm programmes={programmes.map(({ slug, name }) => ({ slug, name }))} />
        </div>
      </section>
    </AcademyShell>
  )
}
