import { api } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import type { ApiSuccess } from '@/types/api'
import type { ApiReview } from '@/types/review'

/**
 * GET /reviews: guest reviews the team has published, newest first. Called on the server while rendering. Never
 * throws: an unreachable API gives `{ ok: false }`, so the page doesn't claim there are no reviews.
 */
export async function getReviews(): Promise<{ ok: true; items: ApiReview[] } | { ok: false }> {
  try {
    const { data } = await api.get<ApiSuccess<ApiReview[]>>(endpoints.reviews.list())
    return { ok: true, items: data.data }
  } catch (error) {
    console.error('Guest reviews unavailable.', error)
    return { ok: false }
  }
}
