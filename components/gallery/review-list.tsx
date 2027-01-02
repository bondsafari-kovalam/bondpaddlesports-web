'use client'

import { useState } from 'react'
import { Star } from 'lucide-react'
import { focusRing } from '@/components/locations/primitives'
import type { ApiReview } from '@/types/review'

const STEP = 9
const month = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })

/** Published guest reviews, in the guests' own words, newest first. */
export function ReviewList({ reviews }: { reviews: ApiReview[] }) {
  const [count, setCount] = useState(STEP)
  return (
    <>
      <ul className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {reviews.slice(0, count).map((review) => (
          <li key={review.id} className="flex flex-col rounded-3xl border border-white/10 bg-white/5 p-7">
            <p className="flex gap-0.5" role="img" aria-label={`${review.rating} out of 5 stars`}>
              {[1, 2, 3, 4, 5].map((value) => <Star key={value} className={`size-4 ${value <= review.rating ? 'fill-sand text-sand' : 'text-white/20'}`} aria-hidden />)}
            </p>
            <blockquote className="mt-5 flex-1 whitespace-pre-line break-words text-base leading-7 text-white/90">“{review.text}”</blockquote>
            <p className="mt-6 break-words font-semibold">{review.displayName}</p>
            <p className="text-xs text-white/60">{[review.experience, month.format(new Date(review.submittedAt))].filter(Boolean).join(' · ')}</p>
          </li>
        ))}
      </ul>
      {count < reviews.length && (
        <button type="button" onClick={() => setCount((n) => n + STEP)} className={`mt-8 inline-flex min-h-12 items-center rounded-full border border-white/40 px-7 text-sm font-semibold transition hover:bg-white hover:text-ink ${focusRing}`}>Show more reviews</button>
      )}
    </>
  )
}
