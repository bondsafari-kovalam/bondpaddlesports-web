/**
 * Blog & News from the Bond backend (server only). Every request names this website, so it only ever receives
 * what is published here. Reads are cached for CONTENT_REVALIDATE_SECONDS, so admin changes appear within a
 * minute without a rebuild.
 *
 * BOND_API_URL  backend base URL including /api/v1 (server-side; an absolute NEXT_PUBLIC_BOND_API_URL also works).
 */

import { cache } from 'react'
import type { Category, ContentImage, ContentType, Pagination, Post, PostSummary } from '@/lib/content/types'
import { SITE_URL } from '@/lib/site'

export const WEBSITE_KEY = 'bondpaddlesports'
export const CONTENT_REVALIDATE_SECONDS = 60

const trim = (value: string | undefined) => (value ?? '').replace(/\/+$/, '')
const absolute = (value: string) => (/^https?:\/\//i.test(value) ? value : '')
const SERVER_API = absolute(trim(process.env.BOND_API_URL)) || absolute(trim(process.env.NEXT_PUBLIC_BOND_API_URL))
/** What a visitor's browser uses for images; may be a same-origin path such as /api/v1 behind a proxy. */
const BROWSER_API = trim(process.env.NEXT_PUBLIC_BOND_API_URL) || SERVER_API

export function imageSrc(image: ContentImage): string {
  return image.kind === 'api' ? `${BROWSER_API}${image.url}` : image.url
}

/** Full address, for social share cards and structured data. */
export function absoluteImageUrl(image: ContentImage): string {
  const src = imageSrc(image)
  return /^https?:\/\//i.test(src) ? src : `${SITE_URL}${src}`
}

export type ContentResult<T> = { ok: true; data: T; pagination?: Pagination } | { ok: false; notFound: boolean }

async function read<T>(path: string, init: RequestInit & { next?: { revalidate: number } } = {}): Promise<ContentResult<T>> {
  if (!SERVER_API) return { ok: false, notFound: false }
  try {
    const response = await fetch(`${SERVER_API}${path}`, {
      next: { revalidate: CONTENT_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(10_000),
      ...init,
      headers: { accept: 'application/json', ...init.headers },
    })
    if (!response.ok) return { ok: false, notFound: response.status === 404 }
    const body = (await response.json()) as { data: T; meta?: { pagination?: Pagination } }
    return { ok: true, data: body.data, pagination: body.meta?.pagination }
  } catch (error) {
    console.warn(`Content API unavailable (${error instanceof Error ? error.message : error})`)
    return { ok: false, notFound: false }
  }
}

function query(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams({ website: WEBSITE_KEY })
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') search.set(key, String(value))
  return `?${search}`
}

export const getPosts = (params: {
  type: readonly ContentType[]
  page?: number
  limit?: number
  category?: string
  tag?: string
  search?: string
  featured?: boolean
}) =>
  read<PostSummary[]>(
    `/content/posts${query({ ...params, type: params.type.join(',') })}`,
    // Free-text searches are not cached: every phrase would otherwise create a cache entry.
    params.search ? { cache: 'no-store', next: undefined } : {},
  )

export const getCategories = (type: readonly ContentType[]) =>
  read<Category[]>(`/content/categories${query({ type: type.join(',') })}`)

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

// cache(): the page and its metadata share one read per request (the timeout signal switches off React's own
// request de-duplication).
export const getPost = cache(async (slug: string): Promise<ContentResult<Post>> => {
  if (!SLUG.test(slug)) return { ok: false, notFound: true }
  return read<Post>(`/content/posts/${slug}${query({})}`)
})

export const getRelated = (slug: string) => read<PostSummary[]>(`/content/posts/${slug}/related${query({ limit: 3 })}`)

/** A draft, for a signed 15-minute token. Never cached. */
export const getPreview = (token: string) =>
  read<Post & { website: string }>('/content/preview', {
    cache: 'no-store',
    next: undefined,
    headers: { 'X-Preview-Token': token },
  })

/** Every published post (for the sitemap), at most 1,000. */
export async function getAllPosts(): Promise<PostSummary[]> {
  const posts: PostSummary[] = []
  for (let page = 1; page <= 10; page++) {
    const result = await getPosts({ type: ['blog', 'news', 'announcement'], page, limit: 100 })
    if (!result.ok) break
    posts.push(...result.data)
    if (result.data.length < 100) break
  }
  return posts
}
