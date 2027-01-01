/** Public content API of the Bond backend (GET /content/*). Mirrors its public-content.service.ts. */

export type ContentType = 'blog' | 'news' | 'announcement'

export type ContentImage = {
  /** `api`: path under the API base. `site`: path on this website. `external`: absolute (previews). */
  kind: 'api' | 'site' | 'external'
  url: string
  alt: string
  width: number | null
  height: number | null
  position: string | null
}

export type Term = { name: string; slug: string }

export type PostSummary = {
  id: string
  type: ContentType
  title: string
  slug: string
  excerpt: string
  /** YYYY-MM-DD; null for undated items. */
  date: string | null
  datePrecision: 'day' | 'month' | null
  publishedAt: string
  updatedAt: string
  authorName: string | null
  source: { name: string; url: string | null } | null
  readMinutes: number
  isFeatured: boolean
  categories: Term[]
  image: ContentImage | null
}

export type DocNode = {
  type: string
  attrs?: Record<string, string | number>
  content?: DocNode[]
  text?: string
  marks?: { type: string; attrs?: { href: string } }[]
}

export type Post = PostSummary & {
  body: { type: 'doc'; content: DocNode[] }
  media: Record<string, ContentImage>
  gallery: ContentImage[]
  tags: Term[]
  seo: { title: string | null; description: string | null; keywords: string[] }
  cta: { label: string; href: string } | null
}

export type Category = Term & { description: string | null; postCount: number }

export type Pagination = { page: number; limit: number; total: number; totalPages: number }
