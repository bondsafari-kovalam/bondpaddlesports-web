import { BellOff, FileText } from 'lucide-react'
import { formatDateTime } from '@/components/investor/preview/preview-ui'
import { CATEGORY_LABELS, periodLabel, type PortalDocument } from '@/lib/investor/portal'

/**
 * Investor updates: reports and documents as Bond Paddle Sports publishes them, newest first. The portal has one
 * shared sign-in, so everyone sees the same list; "New" marks the last 14 days.
 */
export function ReportUpdates({ documents, limit }: { documents: PortalDocument[] | null; limit?: number }) {
  if (documents === null) {
    return <p role="alert" className="rounded-2xl bg-danger-soft p-4 text-sm font-semibold text-danger">Updates can’t be loaded right now. Please try again later.</p>
  }
  const items = documents.slice(0, limit)
  if (items.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-line px-6 py-12 text-center">
        <BellOff className="mx-auto size-6 text-slate" aria-hidden />
        <p className="mt-3 font-display text-lg font-bold">No updates yet</p>
        <p className="mt-1 text-sm text-slate">New reports and documents will be listed here when they are published.</p>
      </div>
    )
  }
  return (
    <ul className="divide-y divide-line rounded-3xl border border-line bg-paper-bright">
      {items.map((document) => (
        <li key={document.id} className="flex gap-4 p-4 sm:p-5">
          <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-teal/10 text-teal-strong"><FileText className="size-4" /></span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold">New in {CATEGORY_LABELS[document.category]}</p>
              {document.isNew && <span className="rounded-full bg-sand-soft px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-sand-ink">New</span>}
            </div>
            <p className="mt-0.5 text-sm text-slate-strong">{document.title} · {periodLabel(document)}</p>
            <p className="mt-1 text-xs text-slate">{formatDateTime(document.publishedAt)} IST</p>
          </div>
          <a href={`/investor/reports/${document.id}/file`} target="_blank" rel="noopener" className="self-center whitespace-nowrap rounded text-sm font-semibold text-teal underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal" aria-label={`Open ${document.title} in a new tab`}>Open</a>
        </li>
      ))}
    </ul>
  )
}
