import type { Metadata } from 'next'
import { ArrowLeft, ArrowRight, Search } from 'lucide-react'
import { PostCard } from '@/components/content/post-card'
import { Eyebrow, focusRing } from '@/components/locations/primitives'
import { RevealGroup, RevealLines } from '@/components/motion/reveal'
import { HeroBackdrop } from '@/components/site/hero-backdrop'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'
import { getCategories, getPosts } from '@/lib/content/api'
import { SECTIONS, type SectionKey } from '@/lib/content/sections'
import { SITE_URL } from '@/lib/site'

export type ListingParams = Promise<Record<string, string | string[] | undefined>>

const PAGE_SIZE = 9

async function readParams(searchParams: ListingParams) {
  const params = await searchParams
  const one = (key: string) => (typeof params[key] === 'string' ? (params[key] as string) : '')
  const page = Number(one('page'))
  const category = one('category')
  return {
    page: Number.isInteger(page) && page > 1 && page <= 10_000 ? page : 1,
    category: /^[a-z0-9]+(-[a-z0-9]+)*$/.test(category) && category.length <= 80 ? category : '',
    search: one('q').trim().slice(0, 100),
  }
}

function href(path: string, params: { page?: number; category?: string; search?: string }) {
  const query = new URLSearchParams()
  if (params.search) query.set('q', params.search)
  if (params.category) query.set('category', params.category)
  if (params.page && params.page > 1) query.set('page', String(params.page))
  const text = query.toString()
  return text ? `${path}?${text}` : path
}

export async function listingMetadata(key: SectionKey, searchParams: ListingParams): Promise<Metadata> {
  const section = SECTIONS[key]
  const { page, category, search } = await readParams(searchParams)
  const title = page > 1 ? `${section.title} – page ${page}` : section.title
  const url = href(section.path, { page, category })
  return {
    title,
    description: section.description,
    alternates: { canonical: url },
    openGraph: { title, description: section.description, url, type: 'website', images: [{ url: section.hero }] },
    twitter: { card: 'summary_large_image', title, description: section.description, images: [section.hero] },
    // Search results are not pages of their own.
    ...(search ? { robots: { index: false, follow: true } } : {}),
  }
}

const chip = (active: boolean) =>
  `inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition ${active ? 'border-ink bg-ink text-white' : 'border-ink/20 text-ink hover:border-ink'} ${focusRing}`

export async function ListingPage({ section: key, searchParams }: { section: SectionKey; searchParams: ListingParams }) {
  const section = SECTIONS[key]
  const { page, category, search } = await readParams(searchParams)
  const filtered = !!(category || search)
  const [posts, categories, featured] = await Promise.all([
    getPosts({ type: section.types, page, limit: PAGE_SIZE, category, search }),
    getCategories(section.types),
    // Featured posts lead the first, unfiltered page.
    !filtered && page === 1 ? getPosts({ type: section.types, featured: true, limit: 2 }) : null,
  ])
  const highlights = featured?.ok ? featured.data : []
  const pagination = posts.ok ? posts.pagination : undefined
  const breadcrumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: section.label, item: `${SITE_URL}${section.path}` },
    ],
  }

  return (
    <main className="min-h-screen overflow-x-clip bg-paper text-ink">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs).replace(/</g, '\\u003c') }} />
      <SiteHeader />
      <section className="relative overflow-hidden bg-ink pb-16 pt-36 text-white lg:pb-20 lg:pt-44">
        <HeroBackdrop src={section.hero} />
        <div className="relative mx-auto max-w-7xl px-5 lg:px-8">
          <p className="mb-5 text-xs font-bold uppercase tracking-[0.25em] text-teal-pale">{section.eyebrow}</p>
          <h1 className="max-w-3xl font-display text-5xl font-black leading-[.95] tracking-tight sm:text-7xl"><RevealLines>{section.heading[0]}<br /><span className="text-sand">{section.heading[1]}</span></RevealLines></h1>
          <p className="mt-7 max-w-xl text-base leading-7 text-white/80 sm:text-lg">{section.intro}</p>
        </div>
      </section>

      {highlights.length > 0 && (
        <section className="px-5 pt-16 lg:px-8 lg:pt-24" aria-labelledby="featured-title">
          <div className="mx-auto max-w-7xl">
            <h2 id="featured-title"><Eyebrow>Featured</Eyebrow></h2>
            <div className={`mt-6 grid gap-8 ${highlights.length > 1 ? 'lg:grid-cols-2' : 'lg:max-w-3xl'}`}>
              {highlights.map((post) => <PostCard key={post.id} post={post} large />)}
            </div>
          </div>
        </section>
      )}

      <section id="articles" className="scroll-mt-24 px-5 py-16 lg:px-8 lg:py-24" aria-labelledby="articles-title">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col gap-5 border-b border-line pb-8 lg:flex-row lg:items-end lg:justify-between">
            <h2 id="articles-title" className="font-display text-4xl font-black tracking-tight sm:text-5xl">
              {search ? `Results for “${search}”` : section.all}
            </h2>
            <form action={section.path} method="get" role="search" className="flex w-full max-w-md gap-2">
              {category && <input type="hidden" name="category" value={category} />}
              <label htmlFor="content-search" className="sr-only">Search {section.label.toLowerCase()}</label>
              <input id="content-search" name="q" type="search" defaultValue={search} maxLength={100} placeholder={`Search ${section.label.toLowerCase()}`} className={`min-h-12 min-w-0 flex-1 rounded-full border border-line bg-paper-bright px-5 text-sm text-ink placeholder:text-slate-light ${focusRing}`} />
              <button type="submit" className={`inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white transition hover:bg-ink-soft ${focusRing}`}><Search className="size-4" aria-hidden /> Search</button>
            </form>
          </div>

          {categories.ok && categories.data.length > 0 && (
            <nav aria-label="Categories" className="mt-6">
              <ul className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none]">
                <li><a href={href(section.path, { search })} aria-current={category ? undefined : 'page'} className={chip(!category)}>All</a></li>
                {categories.data.map((item) => (
                  <li key={item.slug}><a href={href(section.path, { category: item.slug, search })} aria-current={category === item.slug ? 'page' : undefined} className={chip(category === item.slug)}>{item.name}</a></li>
                ))}
              </ul>
            </nav>
          )}

          {!posts.ok ? (
            <p role="status" className="py-20 text-center text-slate">We couldn’t load this page’s articles just now. Please try again in a few minutes.</p>
          ) : posts.data.length === 0 ? (
            <div className="py-20 text-center">
              <p className="font-display text-2xl font-bold">{filtered || page > 1 ? 'Nothing matches that yet' : section.empty}</p>
              {(filtered || page > 1) && <a href={section.path} className={`mt-5 inline-flex min-h-12 items-center rounded-full bg-ink px-6 text-sm font-semibold text-white ${focusRing}`}>{section.all}</a>}
            </div>
          ) : (
            <RevealGroup className="mt-10 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
              {posts.data.map((post) => <PostCard key={post.id} post={post} />)}
            </RevealGroup>
          )}

          {pagination && pagination.totalPages > 1 && (
            <nav aria-label="Pagination" className="mt-14 flex items-center justify-between gap-4 border-t border-line pt-6">
              {pagination.page > 1
                ? <a href={`${href(section.path, { category, search, page: pagination.page - 1 })}#articles`} rel="prev" className={chip(false)}><ArrowLeft className="mr-2 size-4" aria-hidden /> Newer</a>
                : <span />}
              <p className="text-sm font-semibold text-slate">Page {pagination.page} of {pagination.totalPages}</p>
              {pagination.page < pagination.totalPages
                ? <a href={`${href(section.path, { category, search, page: pagination.page + 1 })}#articles`} rel="next" className={chip(false)}>Older <ArrowRight className="ml-2 size-4" aria-hidden /></a>
                : <span />}
            </nav>
          )}
        </div>
      </section>
      <SiteFooter />
    </main>
  )
}
