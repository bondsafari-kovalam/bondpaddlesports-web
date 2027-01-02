import { createProxy } from '@/lib/learner/proxy'
import { matchMembershipRoute } from '@/lib/learner/routes'
import { MEMBERSHIP_SESSION } from '@/lib/learner/session'

/** Joining a membership: /api/membership/<path> → API /membership/<path> (lib/learner/proxy.ts). */
const handle = createProxy({ area: 'membership', service: 'the membership service', session: MEMBERSHIP_SESSION, match: matchMembershipRoute })

export const GET = handle
export const POST = handle
export const dynamic = 'force-dynamic'
