'use client'

import { AlertCircle } from 'lucide-react'
import { Stepper } from '@/components/booking/stepper'
import { maxUnits, optionPriceLabel, placesOf, quantityOf, setQuantity, unavailableNote, type OptionLimits } from '@/lib/booking-options'
import { cn } from '@/lib/utils'
import type { OptionItem } from '@/types/booking'

/** Which forms of an activity to book in the chosen session, and how many of each. */
export function OptionChoices({ name, items, limits, error, onChange }: {
  name: string
  items: OptionItem[]
  limits: OptionLimits
  error?: string
  onChange: (items: OptionItem[]) => void
}) {
  const places = placesOf(items, limits.options)
  return (
    <fieldset className="mt-4 min-w-0 px-1" aria-invalid={!!error}>
      <legend className="text-xs font-bold uppercase tracking-wider text-slate">Options for {name}</legend>
      <ul className="mt-2 grid gap-2">
        {limits.options.map((option) => {
          const quantity = quantityOf(items, option.id)
          const max = maxUnits(option, items, limits)
          const note = unavailableNote(option, limits)
          return (
            <li key={option.id} className={cn('flex items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-3 transition', quantity > 0 ? 'border-ink' : 'border-line')}>
              <div className={cn('min-w-0', note && !quantity && 'opacity-60')}>
                <p className="font-display text-base font-bold">{option.name}</p>
                <p className="text-xs leading-5 text-teal-strong">{optionPriceLabel(option)} · {option.minutes} min</p>
                {option.description && <p className="text-xs leading-5 text-slate">{option.description}</p>}
                {note && <p className="text-xs font-semibold leading-5 text-slate-strong">{note}</p>}
              </div>
              <Stepper
                label={option.name}
                value={quantity}
                max={Math.max(max, quantity)}
                // The first + adds the option's minimum, and going below it removes the option.
                onChange={(next) => onChange(setQuantity(items, option.id, next >= option.minQuantity ? next : next > quantity ? option.minQuantity : 0))}
              />
            </li>
          )
        })}
      </ul>
      {places > 0 && (
        <p role="status" className="mt-2 text-xs leading-5 text-slate-strong">
          {places > limits.group ? `${places} places for your group of ${limits.group}` : `Places for ${places} of ${limits.group}`}
        </p>
      )}
      {error && <span className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-danger"><AlertCircle className="size-3.5 shrink-0" aria-hidden />{error}</span>}
    </fieldset>
  )
}
