import type { ReactNode } from 'react'
import Image from 'next/image'
import { ArrowLeft, FlaskConical } from 'lucide-react'
import { focusRing } from '@/components/locations/primitives'
import { BrandMark } from '@/components/site/brand-mark'

/** Same full-bleed photo and floating card as the investor sign-in page, for the password recovery screens. */
export function AuthShell({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children: ReactNode }) {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-ink text-white">
      <Image src="/images/bond/touring-kayaks-at-the-waters-edge.jpg" alt="" fill priority sizes="100vw" quality={75} className="-z-20 object-cover" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,color-mix(in_oklab,var(--color-ink)_55%,transparent)_0%,color-mix(in_oklab,var(--color-ink-deep)_88%,transparent)_70%)]" />
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 pt-4 sm:px-8 lg:pt-6">
        <div className="flex items-center gap-3">
          <BrandMark className="h-10 lg:h-11" />
          <span className="hidden text-xs font-extrabold uppercase tracking-[0.2em] text-teal-pale sm:block">Investor Portal</span>
        </div>
        <a href="/investor/login" className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white hover:text-ink ${focusRing}`}><ArrowLeft className="size-4" aria-hidden />Back to sign in</a>
      </header>
      <div className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-5 py-8 sm:px-8">
        <div className="w-full max-w-md rounded-3xl bg-paper-bright/95 p-6 text-ink shadow-[0_40px_80px_-30px_rgb(8_20_15/0.6)] ring-1 ring-white/40 backdrop-blur-xl sm:p-8">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">{eyebrow}</p>
          <h1 className="mt-2 font-display text-2xl font-black tracking-tight">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-slate">{description}</p>
          <div className="mt-6">{children}</div>
          <p className="mt-6 flex gap-2 border-t border-line pt-4 text-xs leading-5 text-slate"><FlaskConical className="mt-0.5 size-3.5 shrink-0 text-sand-ink" aria-hidden />Design preview: no e-mail is sent and no password is changed.</p>
        </div>
      </div>
    </main>
  )
}
