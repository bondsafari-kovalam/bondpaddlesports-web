import type { ReactNode } from 'react'
import { focusRing } from '@/components/locations/primitives'
import { imageSrc } from '@/lib/content/api'
import type { ContentImage, DocNode } from '@/lib/content/types'

/**
 * Renders an article's structured document with the site's typography. The document is data, never HTML: only
 * the node types below produce markup, and links are re-checked here as a second line of defence.
 */

const SAFE_LINK = /^(https?:\/\/|mailto:|tel:|#|\/(?!\/))/i

function Inline({ node }: { node: DocNode }) {
  if (node.type === 'hardBreak') return <br />
  let content: ReactNode = node.text ?? ''
  for (const mark of node.marks ?? []) {
    if (mark.type === 'bold') content = <strong className="font-bold text-ink">{content}</strong>
    else if (mark.type === 'italic') content = <em>{content}</em>
    else if (mark.type === 'underline') content = <u>{content}</u>
    else if (mark.type === 'strike') content = <s>{content}</s>
    else if (mark.type === 'code') content = <code className="rounded bg-mist px-1.5 py-0.5 text-[0.9em]">{content}</code>
    else if (mark.type === 'link' && mark.attrs && SAFE_LINK.test(mark.attrs.href)) {
      const external = /^https?:/i.test(mark.attrs.href)
      content = <a href={mark.attrs.href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className={`font-semibold text-teal underline underline-offset-4 hover:text-teal-strong ${focusRing}`}>{content}</a>
    }
  }
  return <>{content}</>
}

const inline = (node: DocNode) => (node.content ?? []).map((child, i) => <Inline key={i} node={child} />)

function Block({ node, media }: { node: DocNode; media: Record<string, ContentImage> }) {
  const blocks = () => (node.content ?? []).map((child, i) => <Block key={i} node={child} media={media} />)
  switch (node.type) {
    case 'paragraph':
      return node.content?.length ? <p>{inline(node)}</p> : null
    case 'heading':
      return node.attrs?.level === 3
        ? <h3 className="pt-3 font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">{inline(node)}</h3>
        : <h2 className="pt-6 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">{inline(node)}</h2>
    case 'bulletList':
      return <ul className="list-disc space-y-2 pl-6 marker:text-teal">{blocks()}</ul>
    case 'orderedList':
      return <ol className="list-decimal space-y-2 pl-6 marker:font-bold marker:text-teal-strong">{blocks()}</ol>
    case 'listItem':
      return <li className="space-y-2">{blocks()}</li>
    case 'blockquote':
      return <blockquote className="space-y-4 border-l-4 border-sand pl-5 italic text-ink">{blocks()}</blockquote>
    case 'horizontalRule':
      return <hr className="border-line" />
    case 'image': {
      const image = media[String(node.attrs?.mediaId)]
      if (!image) return null
      const alt = String(node.attrs?.alt || image.alt)
      return (
        <figure>
          {/* Plain <img>: uploaded images are served by the Bond API and storage, at their own size. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageSrc(image)} alt={alt} width={image.width ?? undefined} height={image.height ?? undefined} loading="lazy" className="h-auto w-full rounded-3xl" />
        </figure>
      )
    }
    case 'youtube': {
      const id = String(node.attrs?.videoId ?? '')
      if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return null
      return (
        <div className="aspect-video overflow-hidden rounded-3xl bg-ink">
          <iframe src={`https://www.youtube-nocookie.com/embed/${id}`} title={String(node.attrs?.title || 'YouTube video')} loading="lazy" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen className="size-full" />
        </div>
      )
    }
    default:
      return null
  }
}

export function ArticleBody({ nodes, media }: { nodes: DocNode[]; media: Record<string, ContentImage> }) {
  return (
    <div className="space-y-5 break-words text-base leading-8 text-slate-strong sm:text-[17px]">
      {nodes.map((node, i) => <Block key={i} node={node} media={media} />)}
    </div>
  )
}
