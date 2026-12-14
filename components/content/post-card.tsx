import { ArrowRight, Waves } from 'lucide-react'
import { focusRing } from '@/components/locations/primitives'
import { SmartImage } from '@/components/site/smart-image'
import { imageSrc } from '@/lib/content/api'
import { formatPostDate, postHref } from '@/lib/content/sections'
import type { ContentImage, PostSummary } from '@/lib/content/types'

/** A post photo that fills its box. Uploaded images come straight from storage, so Next does not re-encode them. */
export function PostPhoto({ image, sizes, priority = false, className = '' }: { image: ContentImage | null; sizes: string; priority?: boolean; className?: string }) {
  if (!image) {
    return (
      <span className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_30%_20%,var(--color-ink-muted),var(--color-ink)_70%)]" aria-hidden>
        <Waves className="size-10 text-teal-bright/70" strokeWidth={1.2} />
      </span>
    )
  }
  return (
    <SmartImage
      src={imageSrc(image)}
      alt={image.alt}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized={image.kind !== 'site'}
      style={{ objectPosition: image.position ?? undefined }}
      className={`object-cover ${className}`}
    />
  )
}

export function PostMeta({ post, light = false }: { post: PostSummary; light?: boolean }) {
  const parts = [post.type === 'announcement' ? 'Announcement' : null, post.source?.name, formatPostDate(post), `${post.readMinutes} min read`].filter(Boolean)
  return <p className={`text-xs font-semibold ${light ? 'text-white/70' : 'text-slate'}`}>{parts.join(' · ')}</p>
}

export function PostCard({ post, large = false }: { post: PostSummary; large?: boolean }) {
  const href = postHref(post)
  return (
    <article className="group flex flex-col">
      <a href={href} tabIndex={-1} aria-hidden className="relative block aspect-[16/11] overflow-hidden rounded-3xl bg-mist">
        <PostPhoto image={post.image} sizes={large ? '(min-width: 1024px) 50vw, 100vw' : '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw'} className="transition duration-700 group-hover:scale-105" />
      </a>
      <div className="flex flex-1 flex-col pt-5">
        {post.categories[0] && <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-strong">{post.categories[0].name}</p>}
        <h3 className={`mt-2 font-display font-bold tracking-tight ${large ? 'text-3xl' : 'text-2xl'}`}>
          <a href={href} className={`rounded transition hover:text-teal ${focusRing}`}>{post.title}</a>
        </h3>
        <p className="mb-4 mt-2 line-clamp-3 text-sm leading-6 text-slate-strong">{post.excerpt}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <PostMeta post={post} />
          <a href={href} className={`inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink transition hover:text-teal ${focusRing}`} aria-label={`Read ${post.title}`}>
            Read <ArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden />
          </a>
        </div>
      </div>
    </article>
  )
}
