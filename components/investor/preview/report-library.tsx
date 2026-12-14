'use client'

import { useState } from 'react'
import { Download, ExternalLink, FileSpreadsheet, FileText, Search } from 'lucide-react'
import { CATEGORY_LABELS, isSpreadsheet, periodLabel, type DocumentCategory, type DocumentFileType, type PortalDocument } from '@/lib/investor/portal'
import { SegmentedControl, formatBytes, formatDay } from './preview-ui'

const FileGlyph = ({ type, className = '' }: { type: DocumentFileType; className?: string }) => {
  const sheet = isSpreadsheet(type)
  const Icon = sheet ? FileSpreadsheet : FileText
  return <span aria-hidden className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${sheet ? 'bg-teal/10 text-teal-strong' : 'bg-sand-soft text-sand-ink'} ${className}`}><Icon className="size-5" /></span>
}

const action = 'inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal'
const fileUrl = (id: string, disposition: 'inline' | 'attachment') => `/investor/reports/${id}/file${disposition === 'attachment' ? '?disposition=attachment' : ''}`

const ALL = 'all'
type CategoryFilter = DocumentCategory | typeof ALL

/**
 * Reports and documents shared with every investor (GET /investor-portal/documents). Open and Download go through
 * this site's /investor/reports/{id}/file, which asks the API for a short-lived link to the file.
 */
export function ReportLibrary({ reports: all, compact = false }: { reports: PortalDocument[]; compact?: boolean }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<CategoryFilter>(ALL)
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest')

  const present = (Object.keys(CATEGORY_LABELS) as DocumentCategory[]).filter((c) => all.some((r) => r.category === c))
  const reports = compact ? all.slice(0, 3) : all
    .filter((r) => (category === ALL || r.category === category) && `${r.title} ${r.description ?? ''} ${periodLabel(r)}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (sort === 'newest' ? b.publishedAt.localeCompare(a.publishedAt) : a.publishedAt.localeCompare(b.publishedAt)))

  if (all.length === 0) {
    return (
      <div className={`${compact ? '' : 'mt-6'} rounded-3xl border border-dashed border-line px-6 py-14 text-center`}>
        <p className="font-display text-lg font-bold">No reports yet</p>
        <p className="mt-1 text-sm text-slate">Reports and documents Bond Paddle Sports publishes for investors will appear here.</p>
      </div>
    )
  }

  return (
    <div>
      {!compact && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative min-w-0 flex-1 basis-64">
              <span className="sr-only">Search reports</span>
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate" aria-hidden />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search title, description or period" className="min-h-11 w-full rounded-full border border-line bg-paper-bright pl-11 pr-4 text-sm outline-none transition placeholder:text-slate-light focus:border-teal focus:ring-2 focus:ring-teal/25" />
            </label>
            <SegmentedControl label="Sort" value={sort} onChange={setSort} options={[{ value: 'newest', label: 'Newest' }, { value: 'oldest', label: 'Oldest' }]} />
          </div>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="Category">
            {([ALL, ...present] as CategoryFilter[]).map((c) => {
              const active = c === category
              return (
                <button key={c} type="button" role="radio" aria-checked={active} onClick={() => setCategory(c)}
                  className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal ${active ? 'border-ink bg-ink text-white' : 'border-line bg-paper-bright text-slate-strong hover:border-ink hover:text-ink'}`}>
                  {c === ALL ? 'All' : CATEGORY_LABELS[c]}<span className={`ml-1.5 tabular-nums ${active ? 'text-white/60' : 'text-slate-light'}`}>{c === ALL ? all.length : all.filter((r) => r.category === c).length}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {reports.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed border-line px-6 py-14 text-center">
          <p className="font-display text-lg font-bold">No reports match</p>
          <p className="mt-1 text-sm text-slate">Try another search or category.</p>
          <button type="button" onClick={() => { setQuery(''); setCategory(ALL) }} className="mt-4 text-sm font-semibold text-teal underline-offset-4 hover:underline">Clear filters</button>
        </div>
      ) : (
        <ul className={`${compact ? '' : 'mt-6'} grid gap-4 ${compact ? '' : 'md:grid-cols-2'}`}>
          {reports.map((report) => (
            <li key={report.id} className="flex flex-col rounded-3xl border border-line bg-paper-bright p-5 transition hover:border-ink/40 hover:shadow-[0_18px_40px_-28px_rgb(16_36_31/0.45)]">
              <div className="flex items-start gap-4">
                <FileGlyph type={report.file.type} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.15em] text-teal-strong">{CATEGORY_LABELS[report.category]}</span>
                    {report.isNew && <span className="rounded-full bg-sand-soft px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-sand-ink">New</span>}
                  </div>
                  <h3 className="mt-1 font-display text-lg font-bold leading-snug tracking-tight">{report.title}</h3>
                  {!compact && report.description && <p className="mt-1.5 text-sm leading-6 text-slate-strong">{report.description}</p>}
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4 text-xs">
                <div><dt className="text-slate">Period</dt><dd className="mt-0.5 font-semibold">{periodLabel(report)}</dd></div>
                <div><dt className="text-slate">Published</dt><dd className="mt-0.5 font-semibold">{formatDay(report.publishedAt)}</dd></div>
                <div><dt className="text-slate">File</dt><dd className="mt-0.5 font-semibold">{report.file.type.toUpperCase()} · {formatBytes(report.file.sizeBytes)}</dd></div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                {!isSpreadsheet(report.file.type) && (
                  <a href={fileUrl(report.id, 'inline')} target="_blank" rel="noopener" className={`${action} bg-ink text-white hover:bg-ink-soft`} aria-label={`Open ${report.title} in a new tab`}>
                    <ExternalLink className="size-4" aria-hidden />Open
                  </a>
                )}
                <a href={fileUrl(report.id, 'attachment')} className={`${action} border border-line text-ink hover:border-ink`} aria-label={`Download ${report.title}`}>
                  <Download className="size-4" aria-hidden />Download
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
