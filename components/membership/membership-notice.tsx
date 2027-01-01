import { Info } from 'lucide-react'
import type { MembershipCatalogue } from '@/lib/membership'

/** Shown under the plans when the live ones couldn't be loaded, so the standard prices aren't taken as confirmed. */
export function MembershipNotice({ source, className = 'mt-6' }: { source: MembershipCatalogue['source']; className?: string }) {
  if (source !== 'unavailable') return null
  return (
    <p role="status" className={`flex gap-2 rounded-2xl border border-sand/60 bg-sand-soft px-4 py-3 text-sm leading-6 text-sand-ink ${className}`}>
      <Info className="mt-1 size-4 shrink-0" aria-hidden />
      <span>Live membership details couldn’t be loaded, so you’re seeing our standard plans. Prices and benefits may differ.</span>
    </p>
  )
}
