'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { useStore } from 'zustand'
import { createStore, type StoreApi } from 'zustand/vanilla'
import { ApiError } from '@/lib/api/client'
import type { Activity } from '@/lib/activities'
import { getActivityDirectory } from '@/services/activity.service'

/** `api`: the Admin Panel's list. `fallback`: the built-in catalogue shown while the API is unreachable. */
export type ActivitiesSource = 'api' | 'fallback'

type ActivitiesState = {
  activities: Activity[]
  categories: string[]
  source: ActivitiesSource
  /** True while a retry is in flight. */
  loading: boolean
  /** Set when the last retry failed too. */
  retryFailed: boolean
  /** Loads the Admin Panel list again (retry from the fallback notice). */
  load: () => Promise<void>
}

export type ActivitiesInit = { activities: Activity[]; categories: string[]; source: ActivitiesSource }

function createActivitiesStore(init: ActivitiesInit) {
  return createStore<ActivitiesState>()((set, get) => ({
    ...init,
    loading: false,
    retryFailed: false,
    load: async () => {
      if (get().loading) return // one request at a time
      set({ loading: true, retryFailed: false })
      try {
        const directory = await getActivityDirectory()
        set({ ...directory, source: 'api', loading: false })
      } catch (error) {
        console.error('[activities] reloading the activity list failed:', error instanceof ApiError ? `${error.status ?? ''} ${error.code ?? ''} ${error.message}` : error)
        // Keep the fallback on screen; only report that the retry failed.
        set({ loading: false, retryFailed: true })
      }
    },
  }))
}

const ActivitiesStoreContext = createContext<StoreApi<ActivitiesState> | null>(null)

/**
 * One store per page render, filled with what the server loaded (the same pattern as store/locations.store.tsx):
 * a module-level store would be shared between visitors' requests on the server.
 */
export function ActivitiesStoreProvider({ initial, children }: { initial: ActivitiesInit; children: ReactNode }) {
  const [store] = useState(() => createActivitiesStore(initial))
  return <ActivitiesStoreContext.Provider value={store}>{children}</ActivitiesStoreContext.Provider>
}

export function useActivitiesStore<T>(selector: (state: ActivitiesState) => T): T {
  const store = useContext(ActivitiesStoreContext)
  if (!store) throw new Error('useActivitiesStore must be used inside <ActivitiesStoreProvider>')
  return useStore(store, selector)
}
