'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Download, Eye, FileSpreadsheet, FileText, Loader2, Minus, Plus, Search, X } from 'lucide-react'
import { REPORT_CATEGORIES, SAMPLE_REPORTS, type ReportCategory, type SampleReport } from '@/lib/investor/mock/reports'
import { samplePdf } from '@/lib/investor/mock/sample-pdf'
import { SegmentedControl, formatBytes, formatDay } from './preview-ui'

type DownloadState = 'idle' | 'working' | 'done'

/** Simulated download: a short wait, then a placeholder file (PDF for PDFs, CSV for spreadsheets). */
function useDownload() {
  const [states, setStates] = useState<Record<string, DownloadState>>({})
  const start = (report: SampleReport) => {
    setStates((s) => ({ ...s, [report.id]: 'working' }))
    setTimeout(() => {
      const blob = report.fileType === 'PDF'
        ? samplePdf(report.title, [report.description, '', `Category: ${report.category}`, `Reporting period: ${report.period}`, `Uploaded: ${formatDay(report.uploadedAt)}`])
        : new Blob([`Sample spreadsheet for "${report.title}"\nThis is placeholder data from the investor portal design preview.\n`], { type: 'text/csv' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${report.id}-sample.${report.fileType === 'PDF' ? 'pdf' : 'csv'}`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setStates((s) => ({ ...s, [report.id]: 'done' }))
      setTimeout(() => setStates((s) => ({ ...s, [report.id]: 'idle' })), 2500)
    }, 900)
  }
  return { states, start }
}

function DownloadButton({ report, state, onClick, variant = 'ghost' }: { report: SampleReport; state: DownloadState; onClick: () => void; variant?: 'ghost' | 'solid' }) {
  const base = 'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal disabled:opacity-70'
  const look = variant === 'solid' ? 'bg-sand text-ink hover:bg-white' : 'border border-line text-ink hover:border-ink'
  return (
    <button type="button" onClick={onClick} disabled={state === 'working'} className={`${base} ${look}`} aria-label={`Download ${report.title}`}>
      {state === 'working' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : state === 'done' ? <Check className="size-4" aria-hidden /> : <Download className="size-4" aria-hidden />}
      <span aria-live="polite">{state === 'working' ? 'Preparing…' : state === 'done' ? 'Downloaded' : 'Download'}</span>
    </button>
  )
}

const FileGlyph = ({ type, className = '' }: { type: SampleReport['fileType']; className?: string }) => {
  const Icon = type === 'PDF' ? FileText : FileSpreadsheet
  return <span aria-hidden className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${type === 'PDF' ? 'bg-sand-soft text-sand-ink' : 'bg-teal/10 text-teal-strong'} ${className}`}><Icon className="size-5" /></span>
}

/** Viewer for a report: a drawn page layout standing in for the PDF, with page and zoom controls. */
function ReportViewer({ report, onClose, download }: { report: SampleReport; onClose: () => void; download: { state: DownloadState; start: () => void } }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [page, setPage] = useState(1)
  const [zoom, setZoom] = useState(100)
  const pages = report.pages ?? 1
  useEffect(() => { const d = dialog.current; if (d && !d.open) d.showModal() }, [])
  const bars = [38, 52, 47, 63, 71, 58, 77, 82, 74, 88, 69, 92]

  return (
    <dialog ref={dialog} onClose={onClose} onCancel={(e) => { e.preventDefault(); onClose() }} aria-labelledby="viewer-title"
      className="m-auto h-[min(92dvh,56rem)] w-[min(96vw,64rem)] overflow-hidden rounded-3xl bg-ink p-0 text-white shadow-2xl backdrop:bg-ink-deep/70 backdrop:backdrop-blur-sm">
      <div className="flex h-full flex-col">
        <header className="flex flex-wrap items-center gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
          <FileGlyph type={report.fileType} className="hidden sm:flex" />
          <div className="min-w-0 flex-1">
            <h2 id="viewer-title" className="truncate font-display text-lg font-bold">{report.title}</h2>
            <p className="truncate text-xs text-white/60">{report.category} · {report.period} · {report.fileType}{report.pages ? ` · ${report.pages} pages` : ''} · {formatBytes(report.sizeBytes)}</p>
          </div>
          <DownloadButton report={report} state={download.state} onClick={download.start} variant="solid" />
          <button type="button" onClick={onClose} aria-label="Close viewer" className="inline-flex size-10 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-teal-pale"><X className="size-5" /></button>
        </header>

        {report.fileType === 'PDF' ? (
          <>
            <div className="flex items-center justify-center gap-6 border-b border-white/10 px-4 py-2 text-sm">
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setPage((p) => p - 1)} disabled={page <= 1} aria-label="Previous page" className="rounded-full p-2 hover:bg-white/10 disabled:opacity-40"><ChevronLeft className="size-4" /></button>
                <span className="min-w-24 text-center tabular-nums">Page {page} of {pages}</span>
                <button type="button" onClick={() => setPage((p) => p + 1)} disabled={page >= pages} aria-label="Next page" className="rounded-full p-2 hover:bg-white/10 disabled:opacity-40"><ChevronRight className="size-4" /></button>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setZoom((z) => z - 25)} disabled={zoom <= 75} aria-label="Zoom out" className="rounded-full p-2 hover:bg-white/10 disabled:opacity-40"><Minus className="size-4" /></button>
                <span className="w-12 text-center tabular-nums">{zoom}%</span>
                <button type="button" onClick={() => setZoom((z) => z + 25)} disabled={zoom >= 175} aria-label="Zoom in" className="rounded-full p-2 hover:bg-white/10 disabled:opacity-40"><Plus className="size-4" /></button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-ink-deep/60 p-4 sm:p-8">
              <div className="mx-auto" style={{ width: `min(100%, ${Math.round(5.6 * zoom)}px)`, fontSize: `${zoom}%` }}>
                <div aria-label={`Page ${page} preview`} role="img" className="aspect-[1/1.414] w-full bg-white p-[8%] text-ink shadow-2xl">
                  <div className="flex items-center justify-between border-b-2 border-ink pb-[3%]"><span className="text-[0.7em] font-extrabold uppercase tracking-[0.2em]">Bond Paddle Sports</span><span className="text-[0.6em] text-slate">Confidential · {page}/{pages}</span></div>
                  {page === 1 ? (
                    <>
                      <p className="mt-[9%] text-[0.65em] font-extrabold uppercase tracking-[0.2em] text-teal-strong">{report.category}</p>
                      <p className="mt-[2%] font-display text-[1.6em] font-black leading-tight">{report.title}</p>
                      <p className="mt-[2%] text-[0.8em] text-slate">{report.period}</p>
                      <div className="mt-[8%] grid grid-cols-3 gap-[3%]">{['Revenue', 'Completed bookings', 'Average booking'].map((l) => <div key={l} className="rounded-lg bg-mist p-[7%]"><p className="text-[0.55em] text-slate">{l}</p><p className="text-[1em] font-bold">•••••</p></div>)}</div>
                      <div className="mt-[8%] flex h-[24%] items-end gap-[2%] border-b border-line">{bars.map((h, i) => <span key={i} className="flex-1 rounded-t-[3px]" style={{ height: `${h}%`, background: '#008a78' }} />)}</div>
                      <div className="mt-[6%] space-y-[2.5%]">{[92, 85, 88, 60].map((w, i) => <span key={i} className="block h-[0.55em] rounded bg-mist" style={{ width: `${w}%` }} />)}</div>
                    </>
                  ) : (
                    <div className="mt-[8%] space-y-[3%]">
                      <span className="block h-[0.9em] w-1/2 rounded bg-teal/20" />
                      {Array.from({ length: 16 }, (_, i) => <span key={i} className="block h-[0.55em] rounded bg-mist" style={{ width: `${68 + ((i * 37 + page * 11) % 30)}%` }} />)}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <p className="border-t border-white/10 px-4 py-2 text-center text-[11px] text-white/55">Preview of the viewer. With live data the actual PDF is rendered here and served only to your signed-in session.</p>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <FileGlyph type={report.fileType} />
            <p className="font-display text-xl font-bold">Spreadsheets open in Excel or Google Sheets</p>
            <p className="max-w-sm text-sm text-white/65">Download the file to see every sheet and filter the data yourself.</p>
          </div>
        )}
      </div>
    </dialog>
  )
}

const ALL = 'All'
type CategoryFilter = ReportCategory | typeof ALL

export function ReportLibrary({ initialReportId, compact = false }: { initialReportId?: string; compact?: boolean }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<CategoryFilter>(ALL)
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest')
  const [open, setOpen] = useState<SampleReport | null>(() => SAMPLE_REPORTS.find((r) => r.id === initialReportId) ?? null)
  const downloads = useDownload()

  const reports = compact ? SAMPLE_REPORTS.slice(0, 3) : SAMPLE_REPORTS
    .filter((r) => (category === ALL || r.category === category) && `${r.title} ${r.description} ${r.period}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (sort === 'newest' ? b.uploadedAt.localeCompare(a.uploadedAt) : a.uploadedAt.localeCompare(b.uploadedAt)))
  const counts = Object.fromEntries(REPORT_CATEGORIES.map((c) => [c, SAMPLE_REPORTS.filter((r) => r.category === c).length]))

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
            {[ALL, ...REPORT_CATEGORIES].map((c) => {
              const active = c === category
              return (
                <button key={c} type="button" role="radio" aria-checked={active} onClick={() => setCategory(c as CategoryFilter)}
                  className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal ${active ? 'border-ink bg-ink text-white' : 'border-line bg-paper-bright text-slate-strong hover:border-ink hover:text-ink'}`}>
                  {c}<span className={`ml-1.5 tabular-nums ${active ? 'text-white/60' : 'text-slate-light'}`}>{c === ALL ? SAMPLE_REPORTS.length : counts[c]}</span>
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
                <FileGlyph type={report.fileType} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.15em] text-teal-strong">{report.category}</span>
                    {report.isNew && <span className="rounded-full bg-sand-soft px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-sand-ink">New</span>}
                  </div>
                  <h3 className="mt-1 font-display text-lg font-bold leading-snug tracking-tight">{report.title}</h3>
                  {!compact && <p className="mt-1.5 text-sm leading-6 text-slate-strong">{report.description}</p>}
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4 text-xs">
                <div><dt className="text-slate">Period</dt><dd className="mt-0.5 font-semibold">{report.period}</dd></div>
                <div><dt className="text-slate">Uploaded</dt><dd className="mt-0.5 font-semibold">{formatDay(report.uploadedAt)}</dd></div>
                <div><dt className="text-slate">File</dt><dd className="mt-0.5 font-semibold">{report.fileType} · {formatBytes(report.sizeBytes)}</dd></div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => setOpen(report)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-semibold text-white transition hover:bg-ink-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal">
                  <Eye className="size-4" aria-hidden />{report.fileType === 'PDF' ? 'Preview' : 'View details'}
                </button>
                <DownloadButton report={report} state={downloads.states[report.id] ?? 'idle'} onClick={() => downloads.start(report)} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {open && <ReportViewer report={open} onClose={() => setOpen(null)} download={{ state: downloads.states[open.id] ?? 'idle', start: () => downloads.start(open) }} />}
    </div>
  )
}
