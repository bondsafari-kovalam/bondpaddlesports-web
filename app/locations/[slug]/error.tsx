'use client'

import { useEffect } from 'react'
import { RotateCcw } from 'lucide-react'
import Link from 'next/link'

/** The location API failed (not a missing location: that is the 404 page). */
export default function LocationError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error) }, [error])

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-5 text-ink">
      <div className="max-w-md text-center">
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">Something went wrong</p>
        <h1 className="mt-3 font-display text-3xl font-black">We couldn’t load this location</h1>
        <p className="mt-3 text-sm leading-6 text-slate">Please try again in a moment. If it keeps happening, browse all our locations instead.</p>
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" onClick={reset} className="inline-flex min-h-12 items-center rounded-full bg-ink px-6 text-sm font-bold text-white"><RotateCcw className="mr-2 size-4" aria-hidden /> Try again</button>
          <Link href="/locations" className="inline-flex min-h-12 items-center rounded-full border border-ink/20 px-6 text-sm font-bold">All locations</Link>
        </div>
      </div>
    </main>
  )
}
