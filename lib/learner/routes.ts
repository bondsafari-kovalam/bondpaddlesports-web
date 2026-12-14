/**
 * The Academy learner calls the website server forwards to the API (app/api/academy/[...path]/route.ts).
 *
 * Only these method + path pairs are forwarded; anything else gets 404 from the website server and never reaches the
 * API. The payment webhook is deliberately absent: only Razorpay calls it, directly on the API.
 */

export type LearnerRoute = {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  pattern: RegExp
  /** `none`: public form (register, forgot password…). `required`: needs the learner session cookie. */
  auth: 'none' | 'required'
  /** login / register answer with a session token: the website keeps it in the cookie and strips it from the reply. */
  session?: 'start' | 'end'
}

const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'
const r = (path: string) => new RegExp(`^${path.replaceAll(':id', UUID)}$`)

export const LEARNER_ROUTES: LearnerRoute[] = [
  { method: 'POST', pattern: r('learners/register'), auth: 'none', session: 'start' },
  { method: 'POST', pattern: r('learners/login'), auth: 'none', session: 'start' },
  { method: 'POST', pattern: r('learners/logout'), auth: 'required', session: 'end' },
  { method: 'POST', pattern: r('learners/forgot-password'), auth: 'none' },
  { method: 'POST', pattern: r('learners/reset-password'), auth: 'none' },
  { method: 'POST', pattern: r('learners/verify-email'), auth: 'none' },
  { method: 'POST', pattern: r('learners/resend-verification'), auth: 'required' },
  { method: 'GET', pattern: r('learners/profile'), auth: 'required' },
  { method: 'PATCH', pattern: r('learners/profile'), auth: 'required' },
  { method: 'GET', pattern: r('learners/(dashboard|my-courses|course-progress|my-enrolments|payment-history|documents)'), auth: 'required' },
  { method: 'POST', pattern: r('enrolments'), auth: 'required' },
  { method: 'GET', pattern: r('enrolments/:id'), auth: 'required' },
  { method: 'GET', pattern: r('enrolments/:id/status'), auth: 'required' },
  { method: 'PATCH', pattern: r('enrolments/:id/cancel'), auth: 'required' },
  { method: 'POST', pattern: r('payments/create-order'), auth: 'required' },
  { method: 'POST', pattern: r('payments/verify'), auth: 'required' },
  { method: 'GET', pattern: r('payments/:id'), auth: 'required' },
  { method: 'POST', pattern: r('documents/upload-url'), auth: 'required' },
  { method: 'POST', pattern: r('documents/confirm'), auth: 'required' },
  { method: 'GET', pattern: r('documents/:id'), auth: 'required' },
  { method: 'GET', pattern: r('documents/:id/file'), auth: 'required' },
  { method: 'DELETE', pattern: r('documents/:id'), auth: 'required' },
]

/** The allowed route for a request, or undefined. `path` is relative to /academy, without a leading slash. */
export function matchLearnerRoute(method: string, path: string): LearnerRoute | undefined {
  return LEARNER_ROUTES.find((route) => route.method === method && route.pattern.test(path))
}

/**
 * Same-origin check for state-changing requests: the browser's Origin must be this site. Blocks other sites from
 * posting to the proxy with the visitor's cookie (the cookie is also SameSite=Lax).
 */
export function isSameOrigin(origin: string | null, host: string | null, fetchSite: string | null) {
  if (fetchSite && fetchSite !== 'same-origin') return false
  if (!origin || !host) return false
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

/** The visitor's IP from the hosting proxy's headers (the first X-Forwarded-For entry), if it looks like one. */
export function visitorIp(forwardedFor: string | null, realIp: string | null) {
  const candidate = (forwardedFor?.split(',')[0] ?? realIp ?? '').trim()
  return /^[0-9a-fA-F:.]{2,64}$/.test(candidate) ? candidate : undefined
}
