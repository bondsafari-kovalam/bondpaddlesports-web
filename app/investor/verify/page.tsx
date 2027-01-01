import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { AuthShell } from '@/components/investor/auth-shell'
import { focusRing } from '@/components/locations/primitives'
import { getInvestorState } from '@/lib/investor/session'
import { logout } from '../actions'
import { PhoneForm } from './phone-form'

export const metadata: Metadata = { title: 'Your name and mobile number' }

/** After the shared user ID/password: name + mobile number, and an SMS code when the API asks for one (paused for now: INVESTOR_PORTAL_OTP_ENABLED). */
export default async function VerifyPage() {
  const state = await getInvestorState()
  if (state.kind === 'signed_in') redirect('/investor/dashboard')
  if (state.kind === 'signed_out') redirect('/investor/login')

  return (
    <AuthShell
      eyebrow="Step 2 of 2"
      title="Your name and mobile number"
      description={<p>So we know who is viewing the portal. If you have signed in before, use the same mobile number.</p>}
      action={
        <form action={logout}>
          <button type="submit" className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white hover:text-ink ${focusRing}`}><ArrowLeft className="size-4" aria-hidden />Back to sign in</button>
        </form>
      }
    >
      {state.kind === 'unavailable'
        ? <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger">Investor sign-in is not available right now. Please try again later.</p>
        : <PhoneForm />}
    </AuthShell>
  )
}
