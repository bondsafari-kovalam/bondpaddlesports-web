import { Fragment } from 'react'
import { cn } from '@/lib/utils'
import type { RichBlock } from '@/lib/rich-text'

/** "some **bold** words" → bold spans. */
function Inline({ text }: { text: string }) {
  return text.split(/\*\*([^*]+)\*\*/).map((part, i) => (i % 2 ? <strong key={i} className="font-semibold">{part}</strong> : <Fragment key={i}>{part}</Fragment>))
}

/** Text typed by an admin, parsed by lib/rich-text. Colours follow the surrounding text, so it works on dark panels. */
export function RichText({ blocks, className = '' }: { blocks: RichBlock[]; className?: string }) {
  return (
    <div className={cn('space-y-4', className)}>
      {blocks.map((block, i) => {
        if ('text' in block) {
          if (block.type === 'paragraph') return <p key={i} className="whitespace-pre-line"><Inline text={block.text} /></p>
          return <p key={i} className="pt-2 font-display text-base font-bold first:pt-0">{block.text}</p>
        }
        const List = block.type === 'steps' ? 'ol' : 'ul'
        return (
          <List key={i} className={cn('space-y-2 pl-5 marker:text-teal', block.type === 'steps' ? 'list-decimal' : 'list-disc')}>
            {block.items.map((item, j) => <li key={j} className="pl-1"><Inline text={item} /></li>)}
          </List>
        )
      })}
    </div>
  )
}
