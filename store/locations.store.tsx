'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { useStore } from 'zustand'
import { createStore, type StoreApi } from 'zustand/vanilla'
import { ApiError } from '@/lib/api/client'
import type { Location } from '@/lib/locations'
import { toLocation } from '@/lib/mappers/location.mapper'
import { locationService } from '@/services/location.service'

export type LocationsStatus = 'ready' | 'loading' | 'error'

type LocationsState = {
  /** API locations in the Admin Panel's recommended order, mapped to the shape the location components render. */
  locations: Location[]
  status: LocationsStatus
  error: string | null
  /** Fetches the directory again (GET /locations); used to retry when the server-side load failed. */
  load: () => Promise<void>
}

export type LocationsInit = { locations: Location[]; error: string | null }

/** Message shown on the page; the technical cause is logged, never shown. */
export const LOCATIONS_ERROR = 'We couldn’t load our locations just now. Please check your connection and try again.'

function createLocationsStore(init: LocationsInit) {
  return createStore<LocationsState>()((set, get) => ({
    locations: init.locations,
    status: init.error ? 'error' : 'ready',
    error: init.error,
    load: async () => {
      if (get().status === 'loading') return // one request at a time
      set({ status: 'loading', error: null })
      try {
        const rows = await locationService.listDirectory()
        set({ locations: rows.map(toLocation), status: 'ready' })
      } catch (error) {
        console.error('[locations] GET /locations failed:', error instanceof ApiError ? `${error.status ?? ''} ${error.code ?? ''} ${error.message}` : error)
        // Keep what is already on screen; only report the failure.
        set({ status: 'error', error: LOCATIONS_ERROR })
      }
    },
  }))
}

const LocationsStoreContext = createContext<StoreApi<LocationsState> | null>(null)

/**
 * One store per page render, filled with the locations the server fetched. A module-level store would be shared
 * between visitors' requests on the server, so the store lives in React state instead (the zustand pattern for
 * Next.js App Router).
 */
export function LocationsStoreProvider({ initial, children }: { initial: LocationsInit; children: ReactNode }) {
  const [store] = useState(() => createLocationsStore(initial))
  return <LocationsStoreContext.Provider value={store}>{children}</LocationsStoreContext.Provider>
}

export function useLocationsStore<T>(selector: (state: LocationsState) => T): T {
  const store = useContext(LocationsStoreContext)
  if (!store) throw new Error('useLocationsStore must be used inside <LocationsStoreProvider>')
  return useStore(store, selector)
}
