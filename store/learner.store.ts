import { create } from 'zustand'
import { isUnauthorized, learnerService } from '@/services/learner.service'
import type { LearnerProfile } from '@/types/learner'

type LearnerState = {
  /** `unknown` until the first check; `error` when the Academy service couldn't be reached. */
  status: 'unknown' | 'loading' | 'signed-in' | 'signed-out' | 'error'
  profile: LearnerProfile | null
  /** Asks the website proxy who is signed in (the session itself lives in an HttpOnly cookie). */
  refresh: () => Promise<void>
  setProfile: (profile: LearnerProfile) => void
  signOut: () => Promise<void>
}

/**
 * The signed-in Academy learner, in memory only (nothing persisted in the browser). Separate from the investor portal
 * and the activity-booking flow, which have their own access.
 */
export const useLearner = create<LearnerState>((set) => ({
  status: 'unknown',
  profile: null,
  refresh: async () => {
    set((state) => ({ status: state.status === 'signed-in' ? 'signed-in' : 'loading' }))
    try {
      set({ status: 'signed-in', profile: await learnerService.profile() })
    } catch (error) {
      set(isUnauthorized(error) ? { status: 'signed-out', profile: null } : { status: 'error' })
    }
  },
  setProfile: (profile) => set({ status: 'signed-in', profile }),
  signOut: async () => {
    // The proxy clears the cookie even if the API call fails.
    await learnerService.logout().catch(() => undefined)
    set({ status: 'signed-out', profile: null })
  },
}))

/** A same-site path to return to after sign-in (never an absolute or protocol-relative URL). */
export function safeNext(value: string | null | undefined, fallback = '/account/courses') {
  return value && /^\/(?!\/)[\w\-./?=&%#]*$/.test(value) && !value.includes('\\') ? value : fallback
}
