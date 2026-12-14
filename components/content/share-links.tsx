'use client'

import { useState } from 'react'
import { Check, Link2 } from 'lucide-react'
import { focusRing } from '@/components/locations/primitives'

const pill = `inline-flex min-h-11 items-center gap-2 rounded-full border border-ink/20 px-4 text-sm font-semibold text-ink transition hover:border-ink hover:bg-ink hover:text-white ${focusRing}`

/** Plain share links (no third-party scripts or tracking) and a copy-link button. */
export function ShareLinks({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false)
  const u = encodeURIComponent(url)
  const t = encodeURIComponent(title)
  const targets = [
    ['WhatsApp', `https://wa.me/?text=${t}%20${u}`],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ['X', `https://twitter.com/intent/tweet?url=${u}&text=${t}`],
    ['LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
  ]
  return (
    <div>
      <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">Share</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {targets.map(([label, href]) => (
          <li key={label}><a href={href} target="_blank" rel="noopener noreferrer" className={pill} aria-label={`Share on ${label} (opens in a new tab)`}>{label}</a></li>
        ))}
        <li>
          <button
            type="button"
            className={pill}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              } catch {
                window.prompt('Copy this link', url)
              }
            }}
          >
            {copied ? <Check className="size-4" aria-hidden /> : <Link2 className="size-4" aria-hidden />}
            <span aria-live="polite">{copied ? 'Link copied' : 'Copy link'}</span>
          </button>
        </li>
      </ul>
    </div>
  )
}
