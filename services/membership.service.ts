import { cache } from 'react'
import { api } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import { builtInMembership, toMembershipCatalogue, type MembershipCatalogue } from '@/lib/membership'
import type { ApiSuccess } from '@/types/api'
import type { ApiMembershipCatalogue } from '@/types/membership'

/** The admin's last plans this server loaded, so a short API outage never swaps real prices for the built-in ones. */
let lastLoaded: MembershipCatalogue | undefined

/**
 * GET /membership, once per request: the one source of plans and prices for the Home, About and Membership pages.
 * Built-in copy is used only where the admin has nothing yet or the API can't be reached, and every use is logged.
 */
export const getMembership = cache(async (): Promise<MembershipCatalogue> => {
  try {
    const { data } = await api.get<ApiSuccess<ApiMembershipCatalogue>>(endpoints.membership.catalogue())
    const catalogue = toMembershipCatalogue(data.data)
    if (catalogue.builtIn.length) console.warn(`[membership] not set up in Admin → Membership, showing built-in: ${catalogue.builtIn.join(', ')}`)
    lastLoaded = catalogue
    return catalogue
  } catch (error) {
    const kept = lastLoaded?.source === 'api' ? lastLoaded : undefined
    console.error(`[membership] GET /membership failed; showing ${kept ? 'the last loaded plans' : 'the built-in plans'}:`, error)
    return kept ?? builtInMembership('unavailable')
  }
})
