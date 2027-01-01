import type { ReactNode } from 'react'
import { NotifyMeProvider } from '@/components/locations/notify-me'
import { RevealLines } from '@/components/motion/reveal'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'

/** Frame for the pages around /membership: joining, the card, the QR check and the account e-mail links. */
export function MembershipShell({ title, intro, narrow = false, children }: { title: string; intro?: ReactNode; narrow?: boolean; children: ReactNode }) {
  return (
    <NotifyMeProvider>
      <main className="min-h-screen overflow-x-clip bg-paper text-ink">
        <SiteHeader />
        <section className="relative isolate overflow-hidden bg-ink pb-10 pt-32 text-white lg:pb-14 lg:pt-40">
          <div className="absolute -right-32 -top-32 -z-10 size-[32rem] rounded-full bg-teal/20 blur-3xl" aria-hidden />
          <div className={`mx-auto px-5 ${narrow ? 'max-w-xl' : 'max-w-6xl'}`}>
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-white/65">
                <li><a href="/membership" className="hover:text-sand">Membership</a></li><li aria-hidden>›</li>
                <li aria-current="page" className="text-white">{title}</li>
              </ol>
            </nav>
            <h1 className="mt-6 font-display text-4xl font-black leading-[0.98] tracking-tight sm:text-5xl"><RevealLines>{title}</RevealLines></h1>
            {intro && <p className="mt-4 max-w-xl text-base leading-7 text-white/80">{intro}</p>}
          </div>
        </section>
        <section className={`mx-auto px-5 py-10 lg:py-14 ${narrow ? 'max-w-xl' : 'max-w-6xl'}`}>{children}</section>
        <SiteFooter />
      </main>
    </NotifyMeProvider>
  )
}
