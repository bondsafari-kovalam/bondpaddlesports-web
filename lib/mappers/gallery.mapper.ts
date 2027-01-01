import { GALLERY_CATEGORIES, type GalleryItem } from '@/lib/gallery'
import type { ApiGalleryPhoto } from '@/types/gallery'

const KNOWN_CATEGORIES = new Set<string>(GALLERY_CATEGORIES.map((category) => category.id))

/**
 * A published API photo as a gallery tile. Photos the page could not render (a category this site does not know yet,
 * an unusable size or URL) are left out rather than shown broken.
 */
export function toGalleryItem(photo: ApiGalleryPhoto): GalleryItem | null {
  if (!KNOWN_CATEGORIES.has(photo.category)) return null
  if (!(photo.width > 0 && photo.height > 0)) return null
  const src = photo.kind === 'site' ? (photo.url.startsWith('/') ? photo.url : null) : /^https?:\/\//.test(photo.url) ? photo.url : null
  if (!src) return null
  return {
    id: photo.id,
    src,
    width: photo.width,
    height: photo.height,
    alt: photo.altText || photo.title,
    caption: photo.title,
    description: photo.description ?? undefined,
    category: photo.category,
    locationSlug: photo.locationSlug ?? undefined,
    dateLabel: photo.dateLabel ?? undefined,
  }
}

export function toGalleryItems(photos: ApiGalleryPhoto[]): GalleryItem[] {
  return photos.map(toGalleryItem).filter((item): item is GalleryItem => item !== null)
}
