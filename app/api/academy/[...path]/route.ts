import { createProxy } from '@/lib/learner/proxy'
import { matchLearnerRoute } from '@/lib/learner/routes'
import { ACADEMY_SESSION } from '@/lib/learner/session'

/** Academy learner calls: /api/academy/<path> → API /academy/<path> (lib/learner/proxy.ts). */
const handle = createProxy({ area: 'academy', service: 'the Academy service', session: ACADEMY_SESSION, match: matchLearnerRoute })

export const GET = handle
export const POST = handle
export const PATCH = handle
export const DELETE = handle
export const dynamic = 'force-dynamic'
