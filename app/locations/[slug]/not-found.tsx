import { ArrowRight, MapPin } from 'lucide-react'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'
import Link from 'next/link'

/** An unknown slug, or a location without a detail page. */
export default function LocationNotFound() {
  return (
    <main className="min-h-screen bg-paper text-ink">
      <SiteHeader />
      <section className="bg-ink px-5 pb-24 pt-44 text-white lg:px-8">
        <div className="mx-auto max-w-7xl">
          <MapPin className="size-9 text-teal-bright" strokeWidth={1.4} aria-hidden />
          <p className="mt-6 text-xs font-extrabold uppercase tracking-[0.2em] text-teal-pale">404 · Location not found</p>
          <h1 className="mt-3 max-w-2xl font-display text-4xl font-black leading-tight sm:text-6xl">We don’t paddle <span className="text-sand">here yet.</span></h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-white/75">This location doesn’t exist or isn’t open to visitors. Take a look at where you can paddle with us today.</p>
          <Link href="/locations" className="mt-8 inline-flex items-center rounded-full bg-sand px-6 py-4 text-sm font-extrabold uppercase tracking-[0.12em] text-ink transition hover:bg-white">See all locations <ArrowRight className="ml-2 size-4" aria-hidden /></Link>
        </div>
      </section>
      <SiteFooter />
    </main>
  )
}
