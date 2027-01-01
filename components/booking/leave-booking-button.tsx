'use client'

import { ArrowLeft } from 'lucide-react'
import { focusRing } from '@/components/locations/primitives'

/** Leaves a booking page for the page the guest came from (home if they landed here directly). */
export function leaveBooking() {
  if (document.referrer.startsWith(window.location.origin) && window.history.length > 1) window.history.back()
  else window.location.assign(new URL('/', window.location.origin))
}

/** Back button for the dark hero of the booking pages. */
export function LeaveBookingButton() {
  return <button type="button" onClick={leaveBooking} aria-label="Back to the previous page" className={`mb-8 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 text-xs font-bold uppercase tracking-widest text-white backdrop-blur-sm transition hover:bg-white hover:text-ink ${focusRing}`}><ArrowLeft className="size-4" aria-hidden />Back</button>
}
