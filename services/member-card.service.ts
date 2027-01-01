import 'server-only'
import { ApiError, api } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import type { ApiSuccess } from '@/types/api'
import type { MemberCard } from '@/types/membership'

/** Loaded on the website server, so the code in the address is never sent on by the browser. Codes stay out of the logs. */

/** The customer's private card; null for an unknown, replaced or malformed link. Throws when the API can't be reached. */
export async function getMemberCard(code: string): Promise<MemberCard | null> {
  try {
    return (await api.get<ApiSuccess<MemberCard>>(endpoints.membership.card(code))).data.data
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null
    throw new Error('The membership card could not be loaded')
  }
}

/** What anyone who scans the QR may know: valid or not. Null when the API can't be reached. */
export async function checkCard(code: string): Promise<boolean | null> {
  try {
    return (await api.get<ApiSuccess<{ valid: boolean }>>(endpoints.membership.verify(code))).data.data.valid
  } catch (error) {
    return error instanceof ApiError && (error.status === 404 || error.status === 400) ? false : null
  }
}
