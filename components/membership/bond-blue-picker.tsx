'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { focusRing } from '@/components/locations/primitives'
import { EXPO } from '@/components/motion/reveal'
import { formatRupee, joinHref, type MembershipOption } from '@/lib/membership'

const OptionContext = createContext<[string | undefined, (id: string) => void]>([undefined, () => {}])

/** Shares the option picked on a plan card with that card's Join link. */
export function PlanOptionProvider({ initial, children }: { initial: string; children: ReactNode }) {
  const state = useState<string | undefined>(initial)
  return <OptionContext.Provider value={state}>{children}</OptionContext.Provider>
}

const JOIN_STYLES = {
  solid: 'bg-sand text-ink hover:bg-white',
  ink: 'bg-ink text-white hover:bg-ink-soft',
  outline: 'border border-ink/20 text-ink hover:border-ink hover:bg-ink hover:text-white',
}

/** Opens the join page for a plan, with the option picked on its card. */
export function JoinLink({ code, variant, className, children }: { code: string; variant: keyof typeof JOIN_STYLES; className?: string; children: ReactNode }) {
  const [option] = useContext(OptionContext)
  return <a href={joinHref({ code }, option)} className={`inline-flex min-h-12 items-center justify-center rounded-full px-5 text-sm font-semibold transition ${JOIN_STYLES[variant]} ${focusRing} ${className ?? ''}`}>{children}</a>
}

/** Switch between an annual plan's options (Individual / Family / Digital): one clear price at a time. */
export function BondBluePicker({ options, planName }: { options: MembershipOption[]; planName: string }) {
  const [selected, setSelected] = useContext(OptionContext)
  const option = options.find((item) => item.id === selected) ?? options[0]

  return (
    <div className="mt-6">
      <div role="radiogroup" aria-label={`${planName} option`} className={`grid gap-1 bg-white/10 p-1 ${options.length === 2 ? 'grid-cols-2' : 'grid-cols-3'} ${options.length > 3 ? 'rounded-3xl' : 'rounded-full'}`}>
        {options.map((item) => (
          <button key={item.id} type="button" role="radio" aria-checked={selected === item.id} onClick={() => setSelected(item.id)} className={`relative h-9 rounded-full text-xs font-semibold transition ${selected === item.id ? 'text-ink' : 'text-white/75 hover:text-white'} ${focusRing}`}>
            {selected === item.id && <motion.span layoutId={`${planName}-option`} className="absolute inset-0 rounded-full bg-white" transition={{ duration: 0.5, ease: EXPO }} />}
            <span className="relative">{item.name}</span>
          </button>
        ))}
      </div>
      <p className="mt-5 flex items-baseline gap-1" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={option.id} className="font-display text-5xl font-black" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.35, ease: EXPO }}>{formatRupee(option.price)}</motion.span>
        </AnimatePresence>
        <span className="text-sm text-white/60">/year · {option.name}</span>
      </p>
      {option.coverage && <p className="mt-2 text-sm leading-6 text-white/70">{option.coverage}</p>}
    </div>
  )
}
