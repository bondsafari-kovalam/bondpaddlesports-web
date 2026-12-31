import { ArrowRight, Compass, Waves } from 'lucide-react'
import { focusRing } from '@/components/locations/primitives'
import { whatsappHref } from '@/lib/contact'
import { ROUTES } from '@/lib/site'

/** Dark card that completes a row of location or activity cards and offers help choosing. */
export function HelpCard({ title = 'Not sure where to paddle?', className = '' }: { title?: string; className?: string }) {
  return (
    <aside className={`relative flex flex-col justify-between gap-10 overflow-hidden rounded-3xl bg-ink p-6 text-white ${className}`}>
      <Waves className="absolute -right-8 -top-8 size-44 text-teal-bright/15" strokeWidth={1} aria-hidden />
      <span className="flex size-12 items-center justify-center rounded-full bg-white/10"><Compass className="size-6 text-teal-pale" aria-hidden /></span>
      <div>
        <h3 className="max-w-xs font-display text-2xl font-bold leading-tight tracking-tight">{title}</h3>
        <p className="mt-3 max-w-sm text-sm leading-6 text-white/75">Tell us your date and who’s coming. We’ll help you choose the right water and activity.</p>
        <a href={whatsappHref() ?? ROUTES.contact} className={`mt-6 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 px-5 text-xs font-extrabold uppercase tracking-[0.1em] transition hover:bg-white hover:text-ink ${focusRing}`}>Ask our team <ArrowRight className="size-4" aria-hidden /></a>
      </div>
    </aside>
  )
}
