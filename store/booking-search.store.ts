import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { groupLocations } from '@/lib/group-booking'

export const SEARCH_LOCATIONS = groupLocations().map((item) => item.name)
export const SEARCH_ACTIVITIES = ['Any activity', 'Kayaking', 'Canoeing', 'Stand-up paddleboarding']

type BookingSearchState = {
  location: string
  activity: string
  /** Local calendar day as YYYY-MM-DD, or null when no date is picked. */
  date: string | null
  setLocation: (location: string) => void
  setActivity: (activity: string) => void
  setDate: (date: string | null) => void
  reset: () => void
}

const initial = { location: SEARCH_LOCATIONS[0], activity: SEARCH_ACTIVITIES[0], date: null as string | null }

const today = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

/**
 * The home page "Where will you go?" search: location, activity and date.
 *
 * Kept in sessionStorage (this tab only) so a reload on a flaky connection doesn't wipe it.
 * Only non-personal search choices live here: never names, contact details or payment data.
 * `skipHydration` keeps the server and first client render identical; call
 * `useBookingSearchStore.persist.rehydrate()` in an effect to load the saved values.
 */
export const useBookingSearchStore = create<BookingSearchState>()(
  persist(
    (set) => ({
      ...initial,
      setLocation: (location) => set({ location }),
      setActivity: (activity) => set({ activity }),
      setDate: (date) => set({ date }),
      reset: () => set(initial),
    }),
    {
      name: 'bond:booking-search',
      version: 1,
      storage: createJSONStorage(() => sessionStorage),
      skipHydration: true,
      partialize: ({ location, activity, date }) => ({ location, activity, date }),
      // Ignore saved values that no longer exist, and dates already in the past.
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<typeof initial>
        return {
          ...current,
          location: saved.location && SEARCH_LOCATIONS.includes(saved.location) ? saved.location : current.location,
          activity: saved.activity && SEARCH_ACTIVITIES.includes(saved.activity) ? saved.activity : current.activity,
          date: saved.date && saved.date >= today() ? saved.date : null,
        }
      },
    },
  ),
)
