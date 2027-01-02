import { QRCodeSVG } from 'qrcode.react'
import { Ripples } from '@/components/membership/ripples'
import { cardValidity } from '@/lib/membership'

export type CardFace = {
  memberName: string
  memberNumber: string
  planName: string
  optionName: string | null
  status: string
  validFrom: string | null
  validUntil: string | null
  qrUrl: string
}

const STATUS: Record<string, string> = { active: 'Active', upcoming: 'Starts soon', expired: 'Expired', cancelled: 'Cancelled', refunded: 'Ended', upgraded: 'Ended' }

/** The Digital Membership Card. The QR opens a page that says only "valid" or "not valid"; staff scan it in Admin. */
export function MembershipCard({ card, sample = false }: { card: CardFace; sample?: boolean }) {
  const usable = card.status === 'active' || card.status === 'upcoming'
  return (
    <div role="group" aria-label={sample ? 'Sample membership card' : 'Membership card'} className="relative isolate overflow-hidden rounded-3xl bg-ink p-6 text-white shadow-[0_24px_60px_-24px_rgba(16,36,31,.65)] ring-1 ring-white/10 sm:p-8">
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-ink-muted via-ink to-ink-deep" aria-hidden />
      <Ripples className="absolute -right-24 -top-28 -z-10 size-80" />
      <div className="flex items-start justify-between gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- the site logo, as in BrandMark */}
        <img src="/logo-288.webp" alt="Bond Safari Paddle Sports" width={299} height={288} className="h-14 w-auto" />
        <span className={`rounded-full px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider ${sample ? 'bg-sand text-ink' : usable ? 'bg-teal-pale text-ink' : 'bg-white/15 text-white'}`}>{sample ? 'Sample card' : STATUS[card.status] ?? card.status}</span>
      </div>
      <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-sand">{card.planName}{card.optionName && ` · ${card.optionName}`}</p>
          <p className="mt-2 break-words font-display text-3xl font-black leading-tight tracking-tight">{card.memberName}</p>
          <dl className="mt-5 space-y-3 text-sm">
            <div><dt className="text-xs text-white/60">Member ID</dt><dd className="mt-0.5 font-mono text-base font-semibold tracking-wide">{card.memberNumber}</dd></div>
            <div><dt className="text-xs text-white/60">Validity</dt><dd className="mt-0.5 font-semibold">{sample ? 'Your membership dates' : cardValidity(card)}</dd></div>
          </dl>
        </div>
        <div className={`w-fit shrink-0 self-center rounded-2xl bg-white p-4 sm:self-end ${usable ? '' : 'opacity-30'}`}>
          <QRCodeSVG value={card.qrUrl} size={168} level="M" marginSize={0} fgColor="#10241f" title={sample ? 'Sample QR code' : 'Membership QR code for Bond Safari staff'} className="block" />
        </div>
      </div>
    </div>
  )
}
