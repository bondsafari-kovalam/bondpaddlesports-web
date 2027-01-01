/**
 * Guest booking access, kept in this browser.
 *
 * POST /bookings and POST /bookings/group return an access token ONCE; it is what lets the guest read, pay and
 * cancel the booking (sent as X-Booking-Token). It is stored in localStorage per reference so the booking page
 * still works after a reload or a return visit, and never placed in a URL the server sees. A group stores the list
 * of its booking references under its group reference (BPG-…).
 */

const TOKEN_PREFIX = 'bond:booking-token:'
const GROUP_PREFIX = 'bond:booking-group:'
const SUBMISSION_KEY = 'bond:booking-submission'

/** Group references start BPG- (POST /bookings/group); single bookings BPS-. The API validates the rest. */
export const isGroupReference = (reference: string) => reference.startsWith('BPG-')

function store() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function saveBookingAccess(reference: string, accessToken: string, members?: string[]) {
  const storage = store()
  if (!storage) return
  try {
    storage.setItem(TOKEN_PREFIX + reference, accessToken)
    if (members) {
      storage.setItem(GROUP_PREFIX + reference, JSON.stringify(members))
      for (const member of members) storage.setItem(TOKEN_PREFIX + member, accessToken)
    }
  } catch {
    // Storage full or blocked: the booking page then asks the guest to use the link from their confirmation.
  }
}

export function readBookingToken(reference: string): string | null {
  return store()?.getItem(TOKEN_PREFIX + reference) ?? null
}

export function readGroupMembers(groupReference: string): string[] | null {
  try {
    const members = JSON.parse(store()?.getItem(GROUP_PREFIX + groupReference) ?? 'null')
    return Array.isArray(members) && members.every((member) => typeof member === 'string') ? members : null
  } catch {
    return null
  }
}

/**
 * The Idempotency-Key for a booking request body. The same body gets the same key for the rest of this tab's
 * session, even after a reload: if a Confirm timed out but the booking was created, sending it again returns that
 * booking instead of holding the seats twice. A changed body gets a new key (the API rejects one key with two bodies).
 */
export function idempotencyKeyFor(bodySignature: string): string {
  // Only a hash of the body is kept: it holds the guest's contact details.
  const body = hash(bodySignature)
  let storage: Storage | null = null
  try {
    storage = window.sessionStorage
    const saved = JSON.parse(storage.getItem(SUBMISSION_KEY) ?? 'null')
    if (saved?.body === body && typeof saved.key === 'string') return saved.key
  } catch {
    // Unreadable or blocked: fall through to a new key.
  }
  const key = newIdempotencyKey()
  try {
    storage?.setItem(SUBMISSION_KEY, JSON.stringify({ body, key }))
  } catch {
    // Storage blocked: the key still protects retries within this page.
  }
  return key
}

/** cyrb53: a small 53-bit string hash. Not for security, only to recognise the same body again. */
export function hash(input: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

/** Forget the last submission once its booking exists, so a new booking gets a fresh key. */
export function clearSubmission() {
  try {
    window.sessionStorage.removeItem(SUBMISSION_KEY)
  } catch {
    // Nothing to clear.
  }
}

/**
 * A random UUID v4 for the Idempotency-Key header. `crypto.randomUUID` only exists on HTTPS and localhost, so on a
 * plain-HTTP preview (e.g. a LAN address) it is built from `crypto.getRandomValues`, which works everywhere.
 */
export function newIdempotencyKey(): string {
  if (typeof crypto.randomUUID === 'function') {
    try {
      return crypto.randomUUID()
    } catch {
      // Insecure context: fall through.
    }
  }
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
