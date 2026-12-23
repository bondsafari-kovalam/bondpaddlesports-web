'use client'

import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { bookingService } from '@/services/booking.service'
import type { PublicCancellationPolicy } from '@/types/booking'

/** "More than 60 days", "30–60 days", … from the tiers the API returns (highest first). */
function periods(charges: PublicCancellationPolicy['charges']) {
  const tiers = [...charges].sort((a, b) => b.minDaysBefore - a.minDaysBefore)
  return tiers.map((tier, index) => {
    const upper = index === 0 ? null : tiers[index - 1]!.minDaysBefore - 1
    const period = tier.minDaysBefore === 0 ? 'Same day' : upper === null ? `More than ${tier.minDaysBefore - 1} days before` : `${tier.minDaysBefore}–${upper} days before`
    return { period, charge: `${tier.chargeBasisPoints / 100}%` }
  })
}

/**
 * B-005: the cancellation & refund policy shown before the guest confirms. Every figure comes from the API (the one
 * policy the backend holds), so the website keeps no copy of its own. If it cannot be loaded, the guest gets the
 * links to the published policy pages instead.
 */
export function CancellationPolicySummary() {
  const [policy, setPolicy] = useState<PublicCancellationPolicy | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let current = true
    bookingService.cancellationPolicy().then(
      (data) => {
        if (current) setPolicy(data)
      },
      () => {
        if (current) setFailed(true)
      },
    )
    return () => {
      current = false
    }
  }, [])

  if (failed || !policy) {
    return failed ? (
      <p className="text-xs leading-5 text-slate">
        Please read our{' '}
        <a className="font-bold text-teal underline" href="https://www.bondsafarikovalam.com/cancellation-policy" target="_blank" rel="noreferrer">cancellation policy</a> and{' '}
        <a className="font-bold text-teal underline" href="https://www.bondsafarikovalam.com/refund-policy" target="_blank" rel="noreferrer">refund policy</a> before confirming.
      </p>
    ) : null
  }

  const days = policy.refundProcessingBusinessDays
  return (
    <details className="group rounded-2xl border border-line bg-white p-4 text-sm leading-6 text-slate-strong">
      <summary className="flex cursor-pointer list-none items-center gap-3 font-bold text-ink">
        <ShieldCheck className="size-5 shrink-0 text-teal" aria-hidden />
        Cancellation &amp; refund policy
        <span className="ml-auto text-xs font-bold text-teal group-open:hidden">Show</span>
        <span className="ml-auto hidden text-xs font-bold text-teal group-open:inline">Hide</span>
      </summary>
      <div className="mt-3 space-y-3">
        <table className="w-full text-sm">
          <caption className="mb-1 text-left text-xs text-slate">Cancellation charge, as a share of the activity fee</caption>
          <tbody>
            {periods(policy.charges).map((row) => (
              <tr key={row.period} className="border-b border-line">
                <td className="py-1">{row.period}</td>
                <td className="py-1 text-right font-bold tabular-nums">{row.charge}</td>
              </tr>
            ))}
            <tr className="border-b border-line">
              <td className="py-1">No-show</td>
              <td className="py-1 text-right font-bold tabular-nums">{policy.noShowChargeBasisPoints / 100}%</td>
            </tr>
          </tbody>
        </table>
        <ul className="list-disc space-y-1 pl-5 text-xs leading-5">
          <li>Refund = amount paid − cancellation charge − any non-refundable charges disclosed to you.</li>
          <li>Same-day cancellations and no-shows are non-refundable.</li>
          {policy.trainingNonRefundableOnceCommenced && <li>Training programmes are non-refundable once training has started (including the briefing and in-water training).</li>}
          <li>If we cancel for weather or operational reasons, we offer an alternative date or the applicable refund.</li>
          <li>Rescheduling depends on availability and management approval.</li>
          <li>Refunds are reviewed by our team and processed within {days.min}–{days.max} business days.</li>
        </ul>
        <p className="text-xs text-slate">
          Full terms:{' '}
          <a className="font-bold text-teal underline" href={policy.source.cancellationPolicyUrl} target="_blank" rel="noreferrer">cancellation policy</a> ·{' '}
          <a className="font-bold text-teal underline" href={policy.source.refundPolicyUrl} target="_blank" rel="noreferrer">refund policy</a>
        </p>
      </div>
    </details>
  )
}
