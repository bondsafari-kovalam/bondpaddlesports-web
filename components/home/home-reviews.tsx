import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { ReviewCarousel } from '@/components/gallery/review-list'
import { ParallaxImage, Reveal, RevealLines } from '@/components/motion/reveal'
import { BOND_PHOTOS } from '@/lib/gallery'
import { ROUTES } from '@/lib/site'
import { getReviews } from '@/services/review.service'

/** The newest published reviews take turns; the rest are on the Gallery & Reviews page. */
const SHOWN = 6

/** Guest reviews from Admin → Guest reviews. Left out entirely while there are none, or when they can't be loaded. */
export async function HomeReviews() {
  const result = await getReviews()
  if (!result.ok || result.items.length === 0) return null
  return (
    <section id="reviews" className="px-5 py-24 lg:px-8 lg:py-32" aria-labelledby="home-reviews-title">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">Guest experiences</p>
            <h2 id="home-reviews-title" className="mt-3 font-display text-4xl font-black tracking-tight sm:text-5xl"><RevealLines>Kind words,<br />carried by the water.</RevealLines></h2>
          </div>
          <Link href={`${ROUTES.gallery}#reviews`} className="text-sm font-bold text-teal">Read all reviews <ArrowRight className="ml-1 inline size-4" aria-hidden /></Link>
        </div>

        <div className="mt-12 grid gap-5 text-white lg:grid-cols-[1fr_1.15fr]">
          <ParallaxImage src={BOND_PHOTOS.sharingATandem.src} alt={BOND_PHOTOS.sharingATandem.alt} className="aspect-[16/10] rounded-3xl lg:aspect-auto lg:min-h-[26rem]" strength={6} sizes="(min-width: 1024px) 46vw, 100vw" />
          <Reveal className="h-full"><ReviewCarousel reviews={result.items.slice(0, SHOWN)} /></Reveal>
        </div>

        <p className="mt-6 text-sm text-slate">Paddled with us? <Link href={`${ROUTES.gallery}#feedback`} className="font-bold text-teal hover:underline">Write a review</Link></p>
      </div>
    </section>
  )
}
