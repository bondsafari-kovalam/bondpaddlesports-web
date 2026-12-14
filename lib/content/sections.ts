/** The two sections of the site. Announcements are listed with the news. */

import type { ContentType, PostSummary } from '@/lib/content/types'
import { HERO_IMAGES } from '@/lib/hero-images'

export type SectionKey = 'blog' | 'news'

export const SECTIONS: Record<
  SectionKey,
  {
    path: '/blog' | '/news'
    types: ContentType[]
    label: string
    eyebrow: string
    heading: [string, string]
    intro: string
    title: string
    description: string
    hero: string
    all: string
    empty: string
    schema: 'BlogPosting' | 'NewsArticle'
  }
> = {
  blog: {
    path: '/blog',
    types: ['blog'],
    label: 'Blog',
    eyebrow: 'The Bond paddle journal',
    heading: ['Stories from', 'the water.'],
    intro: 'Paddling guides, backwater routes and notes from the team on Kerala’s waters.',
    title: 'Paddling Blog | Bond Safari Paddle Sports',
    description: 'Paddling guides, backwater routes and stories from Bond Safari Paddle Sports in Kerala.',
    hero: HERO_IMAGES.gallery,
    all: 'All articles',
    empty: 'The first stories are on their way.',
    schema: 'BlogPosting',
  },
  news: {
    path: '/news',
    types: ['news', 'announcement'],
    label: 'News',
    eyebrow: 'News & announcements',
    heading: ['What’s happening', 'on the water.'],
    intro: 'Announcements, new locations and coverage of Bond Safari Paddle Sports.',
    title: 'News & Announcements | Bond Safari Paddle Sports',
    description: 'News and announcements from Bond Safari Paddle Sports in Kerala.',
    hero: HERO_IMAGES.groups,
    all: 'All news',
    empty: 'There is no news to share just yet.',
    schema: 'NewsArticle',
  },
}

export const sectionFor = (type: ContentType): SectionKey => (type === 'blog' ? 'blog' : 'news')

export const postHref = (post: { type: ContentType; slug: string }) => `${SECTIONS[sectionFor(post.type)].path}/${post.slug}`

export function formatPostDate(post: Pick<PostSummary, 'date' | 'datePrecision'>): string {
  if (!post.date) return ''
  const [year, month, day] = post.date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-IN', {
    timeZone: 'UTC',
    ...(post.datePrecision === 'month' ? {} : { day: 'numeric' }),
    month: 'short',
    year: 'numeric',
  })
}

/** Cut at a word for search snippets. */
export function snippet(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).replace(/\s+\S*$/, '')}…`
}
