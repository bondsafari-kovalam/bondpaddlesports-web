import type { ReactNode } from 'react'
import { ArrowRight, ChevronDown, Mail, MapPin, MessageCircle, Navigation, Phone, Users } from 'lucide-react'
import { ContactForm } from '@/components/contact/contact-form'
import { focusRing } from '@/components/locations/primitives'
import { HeroBackdrop } from '@/components/site/hero-backdrop'
import { contactChannels } from '@/lib/contact'
import { HERO_IMAGES } from '@/lib/hero-images'
import { locationHref, type Location } from '@/lib/locations'
import { ROUTES } from '@/lib/site'

const CHANNELS = {
  phone: { icon: Phone, title: 'Call us' },
  whatsapp: { icon: MessageCircle, title: 'WhatsApp' },
  email: { icon: Mail, title: 'Email' },
}

export function ContactHero() {
  return (
    <section className="relative overflow-hidden bg-ink pb-28 pt-36 text-white lg:pb-32 lg:pt-44">
      <HeroBackdrop src={HERO_IMAGES.contact} />
      <div className="relative mx-auto max-w-7xl px-5 lg:px-8">
        <h1 className="font-display text-5xl font-black leading-none tracking-tight sm:text-6xl">Contact us</h1>
        <p className="mt-5 max-w-lg text-base leading-7 text-white/85 sm:text-lg">Questions about a session, a course or your booking? Call, message or write to us.</p>
      </div>
    </section>
  )
}

/** Phone, WhatsApp and email as large tap targets, overlapping the hero. */
export function ContactChannels() {
  return (
    <ul className="relative z-10 mx-auto -mt-14 grid max-w-7xl gap-3 px-5 md:grid-cols-3 md:gap-5 lg:px-8">
      {contactChannels().sort((a, b) => Object.keys(CHANNELS).indexOf(a.kind) - Object.keys(CHANNELS).indexOf(b.kind)).map(({ kind, value, href }) => {
        const { icon: Icon, title } = CHANNELS[kind]
        return (
          <li key={kind} className="min-w-0">
            <a href={href} {...(kind === 'whatsapp' ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className={`group flex h-full items-center gap-3 rounded-2xl bg-white p-4 shadow-[0_16px_40px_color-mix(in_srgb,var(--color-ink)_12%,transparent)] ring-1 ring-ink/5 transition hover:ring-teal ${focusRing}`}>
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-mist text-teal-strong transition group-hover:bg-teal group-hover:text-white"><Icon className="size-5" aria-hidden /></span>
              <span className="min-w-0"><span className="block text-sm text-slate">{title}</span><span className="mt-0.5 block text-sm font-semibold [overflow-wrap:anywhere] sm:text-base">{value}</span></span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}

/** The form, with the admin panel's locations beside it. */
export function ContactMain({ locations }: { locations: Location[] }) {
  return (
    <section id="enquiry" className="mx-auto grid max-w-7xl scroll-mt-6 gap-10 px-5 py-16 lg:grid-cols-[1.6fr_1fr] lg:gap-14 lg:px-8 lg:py-20" aria-labelledby="form-title">
      <div>
        <h2 id="form-title" className="font-display text-3xl font-black tracking-tight sm:text-4xl">Send us a message</h2>
        <div className="mt-6 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-ink/5 sm:p-8"><ContactForm locations={locations.map((location) => location.name)} /></div>
      </div>

      <aside>
        {locations.length > 0 && (
          <>
            <h2 className="font-display text-3xl font-black tracking-tight sm:text-4xl">Visit us</h2>
            <ul className="mt-6 divide-y divide-mist rounded-3xl bg-white px-6 shadow-sm ring-1 ring-ink/5">
              {locations.map((location) => (
                <li key={location.slug} className="py-6">
                  <h3 className="font-display text-xl font-bold tracking-tight">{location.name}</h3>
                  <p className="mt-2 flex gap-2 text-sm leading-6 text-slate-strong"><MapPin className="mt-1 size-4 shrink-0 text-teal" aria-hidden />{location.meetingPoint ?? location.context}</p>
                  <div className="mt-2 flex flex-wrap gap-x-5">
                    {location.map && <a href={location.map.directionsUrl} target="_blank" rel="noopener noreferrer" aria-label={`Directions to ${location.name}`} className={`inline-flex min-h-11 items-center gap-1.5 rounded text-sm font-semibold text-teal transition hover:text-ink ${focusRing}`}><Navigation className="size-4" aria-hidden />Directions</a>}
                    <a href={locationHref(location)} aria-label={`View ${location.name}`} className={`inline-flex min-h-11 items-center gap-1.5 rounded text-sm font-semibold text-teal transition hover:text-ink ${focusRing}`}>View location <ArrowRight className="size-4" aria-hidden /></a>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        <a href={`${ROUTES.groups}#enquiry`} className={`group mt-5 flex items-center gap-4 rounded-3xl bg-ink p-6 text-white transition hover:bg-ink-soft ${focusRing}`}>
          <Users className="size-6 shrink-0 text-sand" aria-hidden />
          <span className="flex-1"><span className="block font-semibold">Planning for a group?</span><span className="mt-0.5 block text-sm text-white/75">Companies, schools and big families</span></span>
          <ArrowRight className="size-5 shrink-0 text-sand transition group-hover:translate-x-1" aria-hidden />
        </a>
      </aside>
    </section>
  )
}

const link = 'font-semibold text-teal underline underline-offset-4 hover:text-ink'
const faqs: { q: string; a: ReactNode }[] = [
  { q: 'How do I book a session?', a: <>Go to <a href={ROUTES.book} className={link}>Book now</a>, enter your details, then choose your activity and time and pay online.</> },
  { q: 'Where is the meeting point?', a: <>It’s on each <a href={ROUTES.locations} className={link}>location page</a> and in your booking confirmation.</> },
  { q: 'What if the weather is bad?', a: <>We may move or cancel a session to keep you safe. Rescheduling and refunds follow the booking policy. See <a href={ROUTES.safety} className={link}>Safety</a>.</> },
  { q: 'I need help with my booking', a: 'Send us a message above, choose “Existing Booking” and add your booking reference.' },
]

export function ContactFaqs() {
  return (
    <section className="border-t border-line bg-paper-bright" aria-labelledby="faq-title">
      <div className="mx-auto max-w-7xl px-5 py-16 lg:px-8 lg:py-20">
        <h2 id="faq-title" className="font-display text-3xl font-black tracking-tight sm:text-4xl">Quick answers</h2>
        <div className="mt-6 grid items-start gap-x-10 md:grid-cols-2">
          {faqs.map(({ q, a }) => (
            <details key={q} className="group border-b border-line">
              <summary className={`flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 font-semibold transition hover:text-teal [&::-webkit-details-marker]:hidden ${focusRing}`}>{q}<ChevronDown className="size-5 shrink-0 text-teal transition group-open:rotate-180" aria-hidden /></summary>
              <p className="pb-5 pr-9 text-sm leading-6 text-slate-strong">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
