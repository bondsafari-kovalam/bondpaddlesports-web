import type { GalleryCategoryId } from '@/lib/gallery'

/**
 * GET /gallery — one published photo, exactly as the backend sends it
 * (bondpaddlesports-backend/src/modules/gallery/gallery.dto.ts, PublicGalleryPhotoDto).
 */
export type ApiGalleryPhoto = {
  id: string
  title: string
  description: string | null
  /** Never empty: the API falls back to the title. */
  altText: string
  category: GalleryCategoryId
  locationSlug: string | null
  dateLabel: string | null
  /** `api`: `url` is absolute (CDN, or presigned and valid about an hour). `site`: `url` is a path on this website. */
  kind: 'api' | 'site'
  url: string
  width: number
  height: number
}
