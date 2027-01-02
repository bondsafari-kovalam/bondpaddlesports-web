'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, Quote, Star } from 'lucide-react'
import { focusRing } from '@/components/locations/primitives'
import type { ApiReview } from '@/types/review'

const STEP = 9
/** Longer reviews use smaller type in the large card. */
const LONG = 280
const month = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })

const initials = (name: string) => {
  const words = name.trim().split(/\s+/)
  return [words[0], words.length > 1 ? words[words.length - 1] : ''].map((word) => Array.from(word)[0] ?? '').join('').toUpperCase()
}

function Stars({ rating, large }: { rating: number; large?: boolean }) {
  return (
    <p className="flex gap-1" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((value) => <Star key={value} className={`${large ? 'size-5' : 'size-4'} ${value <= rating ? 'fill-sand text-sand' : 'text-white/20'}`} aria-hidden />)}
    </p>
  )
}

/** Starts at six lines, so one guest's long story doesn't stretch the whole row. */
function ReviewText({ text, className, onToggle }: { text: string; className: string; onToggle?: (open: boolean) => void }) {
  const [open, setOpen] = useState(false)
  const [clipped, setClipped] = useState(false)
  const ref = useRef<HTMLQuoteElement>(null)
  // "Read more" only when words are really hidden, which depends on the card's width and the loaded font.
  useEffect(() => {
    const quote = ref.current
    if (!quote || open) return
    const measure = () => setClipped(quote.scrollHeight > quote.clientHeight + 1)
    const observer = new ResizeObserver(measure)
    observer.observe(quote)
    void document.fonts?.ready.then(measure)
    return () => observer.disconnect()
  }, [open, text])
  return (
    <div className="flex-1">
      <blockquote ref={ref} className={`whitespace-pre-line break-words ${className} ${open ? '' : 'line-clamp-6'}`}>{text}</blockquote>
      {(clipped || open) && (
        <button type="button" aria-expanded={open} onClick={() => { setOpen(!open); onToggle?.(!open) }} className={`mt-2 inline-flex min-h-11 items-center rounded text-sm font-semibold text-sand underline-offset-4 hover:underline ${focusRing}`}>{open ? 'Show less' : 'Read more'}</button>
      )}
    </div>
  )
}

function Guest({ review }: { review: ApiReview }) {
  return (
    <div className="mt-7 flex items-center gap-3.5 border-t border-white/10 pt-5">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-sand font-display text-sm font-bold text-ink" aria-hidden>{initials(review.displayName)}</span>
      <div className="min-w-0">
        <p className="break-words font-semibold">{review.displayName}</p>
        <p className="mt-0.5 break-words text-sm text-white/65">{[review.experience?.replace(/\.$/, ''), month.format(new Date(review.submittedAt))].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
  )
}

/** How long each review stays before the next one. */
const ROTATE_MS = 6000
const SWIPE_PX = 40

const MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const subscribeMotion = (notify: () => void) => {
  const query = window.matchMedia(MOTION_QUERY)
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}

/**
 * The newest reviews, large, one at a time beside the section's heading. They change by themselves, and wait while a
 * guest points at the card, uses it by keyboard or has opened a long review. Visitors who ask their device for less
 * motion start paused. All slides share one grid cell, so the card keeps the tallest one's height and never jumps.
 */
export function ReviewCarousel({ reviews }: { reviews: ApiReview[] }) {
  const reducedMotion = useSyncExternalStore(subscribeMotion, () => window.matchMedia(MOTION_QUERY).matches, () => false)
  const [index, setIndex] = useState(0)
  const [choice, setChoice] = useState<boolean | null>(null)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [reading, setReading] = useState(false)
  const touchX = useRef<number | null>(null)
  const many = reviews.length > 1
  const current = index % reviews.length
  const playing = choice ?? !reducedMotion
  const running = many && playing && !hovered && !focused && !reading

  const show = (next: number) => {
    setReading(false)
    setIndex((next + reviews.length) % reviews.length)
  }

  // `current` restarts the wait, so a review chosen by hand also gets its full time.
  useEffect(() => {
    if (!running) return
    const timer = setTimeout(() => setIndex((current + 1) % reviews.length), ROTATE_MS)
    return () => clearTimeout(timer)
  }, [running, current, reviews.length])

  const control = `inline-flex size-11 items-center justify-center rounded-full border border-white/25 text-white transition hover:bg-white hover:text-ink ${focusRing}`
  return (
    <div
      role={many ? 'group' : undefined}
      aria-roledescription={many ? 'carousel' : undefined}
      aria-label={many ? 'Latest guest reviews' : undefined}
      onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={(event) => setFocused(event.target.matches(':focus-visible'))}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setFocused(false)}
      onTouchStart={(event) => { touchX.current = event.touches[0].clientX }}
      onTouchEnd={(event) => {
        const moved = touchX.current === null ? 0 : event.changedTouches[0].clientX - touchX.current
        touchX.current = null
        if (many && Math.abs(moved) > SWIPE_PX) show(current + (moved < 0 ? 1 : -1))
      }}
      className="relative flex h-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-ink-muted to-ink-soft p-7 sm:p-10"
    >
      <Quote className="pointer-events-none absolute -right-4 -top-4 size-36 rotate-180 fill-white/5 text-transparent sm:size-48" aria-hidden />
      <div className="relative grid flex-1">
        {reviews.map((review, i) => {
          const active = i === current
          const size = review.text.length <= 90 ? 'text-3xl sm:text-4xl' : review.text.length <= LONG ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'
          return (
            <figure
              key={review.id}
              inert={!active}
              aria-hidden={!active}
              className={`col-start-1 row-start-1 flex min-w-0 flex-col transition-[opacity,translate] duration-500 motion-reduce:transition-none ${active ? 'opacity-100 delay-200' : 'translate-y-3 opacity-0'}`}
            >
              <div className="mb-6"><Stars rating={review.rating} large /></div>
              {/* Keyed: a long review is short again when it comes back. */}
              <ReviewText key={String(active)} text={review.text} onToggle={setReading} className={`font-display font-bold leading-snug tracking-tight text-white ${size}`} />
              <figcaption><Guest review={review} /></figcaption>
            </figure>
          )
        })}
      </div>
      {many && (
        <div className="relative mt-7 flex items-center justify-between gap-3">
          <div className="-ml-2 flex">
            {reviews.map((review, i) => (
              <button key={review.id} type="button" onClick={() => show(i)} aria-label={`Show review ${i + 1} of ${reviews.length}`} aria-current={i === current ? 'true' : undefined} className={`group flex h-11 items-center rounded-full px-2 ${focusRing}`}>
                <span className={`h-2 rounded-full transition-all duration-300 ${i === current ? 'w-6 bg-sand' : 'w-2 bg-white/35 group-hover:bg-white/60'}`} />
              </button>
            ))}
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={() => setChoice(!playing)} aria-label={playing ? 'Pause the reviews' : 'Play the reviews'} className={control}>{playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}</button>
            <button type="button" onClick={() => show(current - 1)} aria-label="Previous review" className={`${control} max-sm:hidden`}><ChevronLeft className="size-5" aria-hidden /></button>
            <button type="button" onClick={() => show(current + 1)} aria-label="Next review" className={control}><ChevronRight className="size-5" aria-hidden /></button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Older published reviews, in the guests' own words, newest first. Few reviews fill the row instead of leaving gaps. */
export function ReviewList({ reviews }: { reviews: ApiReview[] }) {
  const [count, setCount] = useState(STEP)
  const columns = reviews.length === 1 ? '' : reviews.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3'
  return (
    <>
      <ul className={`mt-5 grid gap-5 lg:mt-14 ${columns}`}>
        {reviews.slice(0, count).map((review) => (
          <li key={review.id} className="flex flex-col rounded-3xl border border-white/10 bg-white/5 p-7 transition-colors hover:border-white/25">
            <div className="mb-4"><Stars rating={review.rating} /></div>
            <ReviewText text={review.text} className="text-base leading-7 text-white/90" />
            <Guest review={review} />
          </li>
        ))}
      </ul>
      {count < reviews.length && (
        <div className="mt-8 text-center">
          <button type="button" onClick={() => setCount((n) => n + STEP)} className={`inline-flex min-h-12 items-center rounded-full border border-white/40 px-7 text-sm font-semibold transition hover:bg-white hover:text-ink ${focusRing}`}>Show more reviews</button>
        </div>
      )}
    </>
  )
}
