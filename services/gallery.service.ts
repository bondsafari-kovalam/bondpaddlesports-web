import { api } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import type { GalleryItem } from '@/lib/gallery'
import { toGalleryItems } from '@/lib/mappers/gallery.mapper'
import type { ApiSuccess } from '@/types/api'
import type { ApiGalleryPhoto } from '@/types/gallery'

export type GalleryResult = { ok: true; items: GalleryItem[] } | { ok: false }

/**
 * GET /gallery: every published photo, in the order set in Admin → Gallery. Called on the server while rendering.
 * Uploaded photos have presigned URLs that expire after about an hour, so the page revalidates well within that.
 * Never throws: an unreachable API gives `{ ok: false }` and the page shows its error state, not an empty gallery.
 */
export async function getGalleryPhotos(): Promise<GalleryResult> {
  try {
    const { data } = await api.get<ApiSuccess<ApiGalleryPhoto[]>>(endpoints.gallery.list())
    return { ok: true, items: toGalleryItems(data.data) }
  } catch (error) {
    console.error('Gallery photos unavailable.', error)
    return { ok: false }
  }
}
