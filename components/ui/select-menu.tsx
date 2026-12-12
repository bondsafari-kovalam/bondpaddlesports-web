'use client'

import type { RefObject } from 'react'
import { Select } from '@base-ui/react/select'
import { Check, ChevronDown } from 'lucide-react'

export type SelectMenuOption = {
  value: string
  label: string
  /** Matching results, shown right-aligned in the list (not in the closed control). */
  count?: number
  disabled?: boolean
  /** Short note after the label, e.g. "awaiting data". */
  note?: string
}

/**
 * Site-styled replacement for a native <select>. The browser draws native option lists itself (dark on a dark-mode
 * OS, unreadable on this light site); this list is drawn by the page, so it always matches the design. Base UI
 * provides the keyboard, typeahead and screen-reader behaviour of a real listbox.
 *
 * `variant`: `card` is the labelled box used in filter dialogs, `pill` the rounded toolbar control.
 * `container`: render the list inside this element, needed inside a modal <dialog> (the top layer would hide it).
 */
export function SelectMenu({
  label,
  value,
  onChange,
  options,
  variant = 'card',
  container,
  hideLabel = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: SelectMenuOption[]
  variant?: 'card' | 'pill'
  container?: RefObject<HTMLElement | null>
  hideLabel?: boolean
}) {
  const items = Object.fromEntries(options.map((option) => [option.value, option.label]))

  const trigger = (
    <Select.Trigger
      className={
        variant === 'card'
          ? 'group mt-1.5 flex min-h-8 w-full items-center justify-between gap-2 rounded-lg text-left text-sm font-semibold normal-case tracking-normal text-ink outline-none'
          : 'group inline-flex h-11 w-full items-center justify-between gap-2 rounded-full border border-line bg-white pl-4 pr-3 text-left text-sm font-semibold text-ink outline-none transition hover:border-ink focus-visible:ring-2 focus-visible:ring-teal data-[popup-open]:border-ink'
      }
    >
      <Select.Value className="min-w-0 truncate" />
      <Select.Icon className="shrink-0 text-slate transition-transform duration-200 group-data-[popup-open]:rotate-180">
        <ChevronDown className="size-4" aria-hidden />
      </Select.Icon>
    </Select.Trigger>
  )

  return (
    <Select.Root items={items} value={value} onValueChange={(next) => onChange((next as string | null) ?? '')} modal={false}>
      {variant === 'card' ? (
        <div className="rounded-2xl border border-line bg-paper-bright px-4 py-3 transition-colors focus-within:border-teal focus-within:ring-2 focus-within:ring-teal/30 has-[[data-popup-open]]:border-teal">
          <Select.Label className={`text-xs font-bold uppercase tracking-wider text-slate ${hideLabel ? 'sr-only' : ''}`}>{label}</Select.Label>
          {trigger}
        </div>
      ) : (
        <>
          <Select.Label className="sr-only">{label}</Select.Label>
          {trigger}
        </>
      )}

      <Select.Portal container={container}>
        <Select.Positioner sideOffset={8} align="start" alignItemWithTrigger={false} collisionPadding={12} className="z-[60] outline-none">
          <Select.Popup
            className="max-h-[min(var(--available-height),20rem)] min-w-[max(var(--anchor-width),12rem)] origin-[var(--transform-origin)] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-1.5 text-ink shadow-[0_24px_60px_-20px_color-mix(in_srgb,var(--color-ink)_35%,transparent)] outline-none transition-[opacity,transform] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0"
          >
            {options.map((option) => (
              <Select.Item
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                className="grid min-h-11 cursor-pointer grid-cols-[1rem_1fr_auto] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-sand-soft data-[selected]:font-semibold"
              >
                <Select.ItemIndicator className="text-teal-strong">
                  <Check className="size-4" aria-hidden />
                </Select.ItemIndicator>
                <Select.ItemText className="col-start-2 min-w-0">
                  {option.label}
                  {option.note && <span className="ml-1.5 text-xs font-medium text-slate">({option.note})</span>}
                </Select.ItemText>
                {option.count !== undefined && <span className="text-xs font-semibold text-slate tabular-nums">{option.count}</span>}
              </Select.Item>
            ))}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
