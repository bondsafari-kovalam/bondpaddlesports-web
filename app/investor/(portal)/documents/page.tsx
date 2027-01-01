import type { Metadata } from 'next'
import { BookOpen, Clock, Download, FileText, Mail } from 'lucide-react'
import { PageIntro } from '@/components/investor/portal-ui'
import { focusRing } from '@/components/locations/primitives'
import { portalDocuments } from '@/lib/investor/api'
import { LIBRARY_SECTIONS, READABLE_FILE_TYPES, type LibraryAccess, type LibraryDetails, type LibrarySection, type PortalDocument } from '@/lib/investor/portal'
import { INVESTOR_CONTACT } from '@/lib/investor/round-data'
import { requireInvestorSession } from '@/lib/investor/session'

export const metadata: Metadata = { title: 'Documents' }

const statusStyle: Record<LibraryAccess, string> = { download: 'bg-success-soft text-success', view_only: 'bg-teal/10 text-teal-strong', on_request: 'bg-sand-soft text-sand-ink', forthcoming: 'bg-mist text-slate-strong' }
const statusLabel: Record<LibraryAccess, string> = { download: 'Available', view_only: 'View only', on_request: 'On request', forthcoming: 'Forthcoming' }
const monthYear = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })

type Entry = PortalDocument & { library: LibraryDetails }

/**
 * The entries are library documents (category "Documents page (library)") that staff upload and publish in the admin
 * panel: Investors → Documents. "Download" and "View only" files are only served to a signed-in session.
 */
function bySection(documents: PortalDocument[]) {
  const entries = documents
    .filter((d): d is Entry => d.category === 'library_document' && d.library !== null)
    .sort((a, b) => a.library.sortOrder - b.library.sortOrder || a.title.localeCompare(b.title))
  const sections = new Map<LibrarySection, Entry[]>()
  for (const entry of entries) sections.set(entry.library.section, [...(sections.get(entry.library.section) ?? []), entry])
  return sections
}

/**
 * How investors get an entry; a file-type access without a file shows as forthcoming. A "View only" file the portal
 * can't show online (Excel, Word) is offered on request instead of a reader link that would not open.
 */
const accessOf = (d: Entry): LibraryAccess => {
  if (!d.file) return d.library.access === 'on_request' ? 'on_request' : 'forthcoming'
  if (d.library.access === 'view_only' && !READABLE_FILE_TYPES.includes(d.file.type)) return 'on_request'
  return d.library.access
}

export default async function InvestorDocuments() {
  const session = await requireInvestorSession()
  const documents = await portalDocuments(session.token, 500, 'library_document').catch(() => null)
  const sections = documents ? bySection(documents) : new Map<LibrarySection, Entry[]>()

  return (
    <>
      <PageIntro eyebrow="Document library" title="Investor documents">
        <p>Documents marked Available can be downloaded, and those marked View only are read here in the portal. Both are only served to a signed-in session. Documents on request are shared by the Bond team.</p>
      </PageIntro>

      {documents === null && <p role="alert" className="mt-10 rounded-2xl bg-danger-soft p-4 text-sm font-semibold text-danger">The documents can’t be loaded right now. Please try again later.</p>}

      <div className="mt-10 space-y-10">
        {LIBRARY_SECTIONS.map(({ key, label }) => {
          const docs = sections.get(key) ?? []
          if (!docs.length) return null
          const headingId = `cat-${key.replace(/_/g, '-')}`
          return (
            <section key={key} aria-labelledby={headingId}>
              <h2 id={headingId} className="text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">{label}</h2>
              <ul className="mt-4 grid gap-4 md:grid-cols-2">
                {docs.map((doc) => {
                  const access = accessOf(doc)
                  const dated = access === 'download' || access === 'view_only'
                  return (
                    <li key={doc.id} className={`relative flex flex-col rounded-2xl border border-line bg-paper-bright p-5 ${access === 'view_only' ? 'transition hover:border-ink' : ''}`}>
                      <div className="flex items-start justify-between gap-3">
                        <p className="flex gap-2 font-display text-lg font-bold tracking-tight"><FileText className="mt-1 size-4 shrink-0 text-teal" aria-hidden />{doc.title}</p>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${statusStyle[access]}`}>{statusLabel[access]}</span>
                      </div>
                      {doc.description && <p className="mt-2 text-sm leading-6 text-slate-strong">{doc.description}</p>}
                      <dl className="mt-4 grid grid-cols-3 gap-2 text-xs">
                        <div><dt className="text-slate">Published</dt><dd className="font-semibold">{dated ? monthYear(doc.periodStart) : '—'}</dd></div>
                        <div><dt className="text-slate">Period</dt><dd className="font-semibold">{doc.library.periodLabel ?? '—'}</dd></div>
                        <div><dt className="text-slate">Version</dt><dd className="font-semibold">{doc.library.version ?? '—'}</dd></div>
                      </dl>
                      <div className="mt-auto pt-5">
                        {access === 'download' && <a href={`/investor/documents/${doc.id}/download`} className={`inline-flex min-h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-white transition hover:bg-ink-soft ${focusRing}`}><Download className="size-4" aria-hidden />Download</a>}
                        {access === 'view_only' && <a href={`/investor/documents/${doc.id}`} className={`inline-flex min-h-10 after:absolute after:inset-0 after:rounded-2xl items-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-white transition hover:bg-ink-soft ${focusRing}`}><BookOpen className="size-4" aria-hidden />Read online</a>}
                        {access === 'on_request' && <a href={`mailto:${INVESTOR_CONTACT.email}?subject=${encodeURIComponent(`Request: ${doc.title}`)}`} className={`inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-teal hover:underline ${focusRing}`}><Mail className="size-4" aria-hidden />Request from the Bond team</a>}
                        {access === 'forthcoming' && <p className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-slate"><Clock className="size-4" aria-hidden />Shared when it is ready</p>}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
    </>
  )
}
