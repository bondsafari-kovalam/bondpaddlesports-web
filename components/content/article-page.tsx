import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { ArticleBody } from '@/components/content/article-body'
import { PostCard, PostMeta, PostPhoto } from '@/components/content/post-card'
import { ShareLinks } from '@/components/content/share-links'
import { focusRing } from '@/components/locations/primitives'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'
import { absoluteImageUrl, getPost, getRelated, imageSrc } from '@/lib/content/api'
import { postHref, SECTIONS, sectionFor, snippet, type SectionKey } from '@/lib/content/sections'
import type { Post, PostSummary } from '@/lib/content/types'
import { SITE_NAME, SITE_URL } from '@/lib/site'

/** The published post, or a 404. A backend problem throws, so the error page shows instead of a false 404. */
async function loadPost(slug: string): Promise<Post> {
  const result = await getPost(slug)
  if (result.ok) return result.data
  if (result.notFound) notFound()
  throw new Error('The content service is unavailable')
}

export async function articleMetadata(slug: string): Promise<Metadata> {
  const result = await getPost(slug)
  if (!result.ok) return {}
  const post = result.data
  const title = post.seo.title ?? `${post.title} | ${SITE_NAME}`
  const description = snippet(post.seo.description ?? post.excerpt)
  const url = postHref(post)
  const images = post.image ? [{ url: absoluteImageUrl(post.image), alt: post.image.alt }] : undefined
  return {
    title,
    description,
    keywords: post.seo.keywords.length ? post.seo.keywords : undefined,
    authors: post.authorName ? [{ name: post.authorName }] : undefined,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: 'article', siteName: SITE_NAME, publishedTime: post.publishedAt, modifiedTime: post.updatedAt, images },
    twitter: { card: images ? 'summary_large_image' : 'summary', title, description, images: images?.map((image) => image.url) },
  }
}

function structuredData(post: Post) {
  const section = SECTIONS[sectionFor(post.type)]
  const url = `${SITE_URL}${postHref(post)}`
  return [
    {
      '@context': 'https://schema.org',
      '@type': section.schema,
      headline: post.title,
      description: snippet(post.seo.description ?? post.excerpt),
      mainEntityOfPage: url,
      ...(post.date ? { datePublished: post.date, dateModified: post.updatedAt } : {}),
      ...(post.image ? { image: absoluteImageUrl(post.image) } : {}),
      ...(post.authorName ? { author: { '@type': 'Person', name: post.authorName } } : {}),
      publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: section.label, item: `${SITE_URL}${section.path}` },
        { '@type': 'ListItem', position: 3, name: post.title, item: url },
      ],
    },
  ]
}

/** The article itself; also used by the draft preview. */
export function ArticleView({ post, related }: { post: Post; related: PostSummary[] }) {
  const key = sectionFor(post.type)
  const section = SECTIONS[key]
  return (
    <>
      <section className="relative flex min-h-[62svh] items-end overflow-hidden bg-ink pb-12 pt-36 text-white lg:pb-16 lg:pt-44">
        <PostPhoto image={post.image} sizes="100vw" priority />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,color-mix(in_srgb,var(--color-ink)_95%,transparent)_0%,color-mix(in_srgb,var(--color-ink)_65%,transparent)_55%,color-mix(in_srgb,var(--color-ink)_45%,transparent)_100%)]" />
        <div className="relative mx-auto w-full max-w-4xl px-5 lg:px-8">
          <a href={section.path} className={`inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-white/80 transition hover:text-sand ${focusRing}`}><ArrowLeft className="size-4" aria-hidden /> {section.all}</a>
          {post.categories[0] && <p className="mt-4 text-xs font-bold uppercase tracking-[0.25em] text-teal-pale">{post.categories[0].name}</p>}
          <h1 className="mt-3 font-display text-4xl font-black leading-[1.02] tracking-tight break-words sm:text-6xl">{post.title}</h1>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1">
            {post.authorName && <p className="text-xs font-semibold text-white/90">By {post.authorName}</p>}
            <PostMeta post={post} light />
          </div>
        </div>
      </section>

      <article className="mx-auto max-w-3xl px-5 py-14 lg:py-20">
        {post.source && (
          <p className="mb-6 text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">
            As covered by {post.source.url
              ? <a href={post.source.url} target="_blank" rel="noopener noreferrer" className={`underline underline-offset-4 ${focusRing}`}>{post.source.name}</a>
              : post.source.name}
          </p>
        )}
        {post.excerpt && <p className="mb-8 font-display text-xl leading-8 text-ink sm:text-2xl sm:leading-9">{post.excerpt}</p>}
        <ArticleBody nodes={post.body.content} media={post.media} />

        {post.gallery.length > 0 && (
          <ul aria-label="Photos" className="mt-10 grid gap-4 sm:grid-cols-2">
            {post.gallery.map((image) => (
              <li key={image.url}>
                <figure>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageSrc(image)} alt={image.alt} width={image.width ?? undefined} height={image.height ?? undefined} loading="lazy" className="aspect-[4/3] w-full rounded-3xl object-cover" />
                </figure>
              </li>
            ))}
          </ul>
        )}

        {post.cta && (
          <a href={post.cta.href} className={`mt-10 inline-flex min-h-12 items-center gap-2 rounded-full bg-sand px-7 text-sm font-semibold text-ink transition hover:bg-ink hover:text-white ${focusRing}`}>{post.cta.label} <ArrowRight className="size-4" aria-hidden /></a>
        )}

        <div className="mt-12 space-y-8 border-t border-line pt-8">
          {post.tags.length > 0 && (
            <ul aria-label="Tags" className="flex flex-wrap gap-2">
              {post.tags.map((tag) => <li key={tag.slug} className="rounded-full bg-mist px-3 py-1.5 text-xs font-semibold text-slate-strong">{tag.name}</li>)}
            </ul>
          )}
          <ShareLinks url={`${SITE_URL}${postHref(post)}`} title={post.title} />
        </div>
      </article>

      {related.length > 0 && (
        <section className="bg-mist px-5 py-16 lg:px-8 lg:py-24" aria-labelledby="related-title">
          <div className="mx-auto max-w-7xl">
            <h2 id="related-title" className="font-display text-3xl font-black tracking-tight sm:text-4xl">{key === 'blog' ? 'Related blogs' : 'More news'}</h2>
            <div className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => <PostCard key={item.id} post={item} />)}
            </div>
          </div>
        </section>
      )}
    </>
  )
}

export async function ArticlePage({ section, slug }: { section: SectionKey; slug: string }) {
  const post = await loadPost(slug)
  // A news item opened under /blog (or the reverse) moves to its own section.
  if (sectionFor(post.type) !== section) permanentRedirect(postHref(post))
  const related = await getRelated(post.slug)
  return (
    <main className="min-h-screen overflow-x-clip bg-paper text-ink">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(post)).replace(/</g, '\\u003c') }} />
      <SiteHeader />
      <ArticleView post={post} related={related.ok ? related.data : []} />
      <SiteFooter />
    </main>
  )
}
