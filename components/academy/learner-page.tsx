import type { ReactNode } from 'react'
import { AcademyShell } from '@/components/academy/academy-sections'
import { RevealLines } from '@/components/motion/reveal'

/** Page frame for the learner account pages: the same dark header band as My courses. */
export function LearnerPage({ eyebrow = 'My account', title, children }: { eyebrow?: string; title: string; children: ReactNode }) {
  return (
    <AcademyShell>
      <section className="bg-ink pb-12 pt-32 text-white lg:pt-36">
        <div className="mx-auto max-w-5xl px-5">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-pale">{eyebrow}</p>
          <h1 className="mt-2 font-display text-4xl font-black sm:text-5xl"><RevealLines>{title}</RevealLines></h1>
        </div>
      </section>
      <section className="mx-auto max-w-5xl px-5 py-12 lg:py-16">{children}</section>
    </AcademyShell>
  )
}
