import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

type BookingSearchState = {
  /** Location slug, '' until the guest picks one (the first listed location is then shown). */
  location: string
  /** Activity slug, '' = any activity. */
  activity: string
  /** Local calendar day as YYYY-MM-DD, or null when no date is picked. */
  date: string | null
  setLocation: (location: string) => void
  setActivity: (activity: string) => void
  setDate: (date: string | null) => void
  reset: () => void
}

const initial = { location: '', activity: '', date: null as string | null }

const today = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const slug = (value: unknown) => (typeof value === 'string' && /^[a-z0-9-]{1,80}$/.test(value) ? value : '')

/**
 * The home page "Where will you go?" search: location, activity and date.
 *
 * Kept in sessionStorage (this tab only) so a reload on a flaky connection doesn't wipe it.
 * Only non-personal search choices live here: never names, contact details or payment data.
 * The choices themselves come from the API, so saved slugs are checked against them where they are shown
 * (components/home/home-booking.tsx); here they are only checked for shape.
 * `skipHydration` keeps the server and first client render identical; call
 * `useBookingSearchStore.persist.rehydrate()` in an effect to load the saved values.
 */
export const useBookingSearchStore = create<BookingSearchState>()(
  persist(
    (set) => ({
      ...initial,
      // A new location may not offer the chosen activity; the panel then shows "Any activity".
      setLocation: (location) => set({ location }),
      setActivity: (activity) => set({ activity }),
      setDate: (date) => set({ date }),
      reset: () => set(initial),
    }),
    {
      name: 'bond:booking-search',
      // v1 saved display names; v2 saves slugs. Older saves are dropped (migrate returns the defaults).
      version: 2,
      migrate: () => initial,
      storage: createJSONStorage(() => sessionStorage),
      skipHydration: true,
      partialize: ({ location, activity, date }) => ({ location, activity, date }),
      // Ignore malformed values and dates already in the past.
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<typeof initial>
        return {
          ...current,
          location: slug(saved.location),
          activity: slug(saved.activity),
          date: typeof saved.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(saved.date) && saved.date >= today() ? saved.date : null,
        }
      },
    },
  ),
)
