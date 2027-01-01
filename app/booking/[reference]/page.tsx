import type { Metadata } from 'next'
import { BookingManage } from '@/components/booking/booking-manage'
import { LeaveBookingButton } from '@/components/booking/leave-booking-button'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'

type Props = { params: Promise<{ reference: string }> }

/** A malformed escape (e.g. a stray "%") would throw; show the raw text instead and let the API reject it. */
function safeDecode(value: string) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

// Private to the guest: never indexed, and read in the browser with the booking's access token.
export const metadata: Metadata = { title: 'Your booking | Bond Safari Paddle Sports', robots: { index: false, follow: false } }

export default async function BookingPage({ params }: Props) {
  // Used as given (the API decides what a valid reference is); 30 characters is the API's own limit for references.
  const reference = safeDecode((await params).reference).trim().slice(0, 30)
  return (
    <main className="min-h-screen bg-paper text-ink">
      <SiteHeader />
      <section className="bg-ink pb-12 pt-28 text-white lg:pt-32">
        <div className="mx-auto max-w-3xl px-5 lg:px-8">
          <LeaveBookingButton />
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-teal-pale">Your booking</p>
          <h1 className="mt-4 font-display text-4xl font-black tracking-tight sm:text-5xl">{reference}</h1>
        </div>
      </section>
      <div className="mx-auto max-w-3xl px-5 py-12 lg:px-8">
        <BookingManage reference={reference} />
      </div>
      <SiteFooter />
    </main>
  )
}
