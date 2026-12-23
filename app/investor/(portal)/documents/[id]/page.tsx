import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArrowLeft, Lock } from 'lucide-react'
import { CsvReader } from '@/components/investor/csv-reader'
import { DocumentReader } from '@/components/investor/document-reader'
import { PageIntro } from '@/components/investor/portal-ui'
import { focusRing } from '@/components/locations/primitives'
import { portalDocuments } from '@/lib/investor/api'
import { LIBRARY_SECTIONS, READABLE_FILE_TYPES, type PortalPerson } from '@/lib/investor/portal'
import { getInvestorSession, requireInvestorSession } from '@/lib/investor/session'
import Link from 'next/link'

type Props = { params: Promise<{ id: string }> }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** A published "View only" PDF or CSV from the Documents page; null for anything else. */
async function readable(token: string, id: string) {
  if (!UUID.test(id)) return null
  const documents = await portalDocuments(token, 500, 'library_document').catch(() => [])
  const doc = documents.find((d) => d.id === id)
  return doc?.library?.access === 'view_only' && doc.file && READABLE_FILE_TYPES.includes(doc.file.type) ? { ...doc, library: doc.library, file: doc.file } : null
}

/** "Name · ••••••1234": printed in the watermark, so a photo of the screen shows who was reading. */
const viewerMark = (person: PortalPerson) => `${person.fullName} · ••••••${person.phone.replace(/\D/g, '').slice(-4)}`

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const session = await getInvestorSession()
  const doc = session ? await readable(session.token, (await params).id) : null
  return { title: doc ? doc.title : 'Documents' }
}

export default async function InvestorDocumentReader({ params }: Props) {
  const session = await requireInvestorSession()
  const doc = await readable(session.token, (await params).id)
  if (!doc) notFound()
  const section = LIBRARY_SECTIONS.find((s) => s.key === doc.library.section)?.label ?? 'Documents'

  return (
    <>
      <Link href="/investor/documents" className={`mb-8 inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-paper-bright px-4 text-sm font-semibold text-ink transition hover:border-ink ${focusRing}`}><ArrowLeft className="size-4" aria-hidden />Back to documents</Link>
      <PageIntro eyebrow={section} title={doc.title}>{doc.description && <p>{doc.description}</p>}</PageIntro>
      <p className="mt-5 flex w-fit items-center gap-2 rounded-full bg-sand-soft px-3.5 py-1.5 text-xs font-bold text-ink"><Lock className="size-3.5 shrink-0" aria-hidden />View only</p>
      <div className="mt-8">
        {doc.file.type === 'csv'
          ? <CsvReader src={`/investor/documents/${doc.id}/file`} title={doc.title} viewer={viewerMark(session.person)} />
          : <DocumentReader src={`/investor/documents/${doc.id}/file`} title={doc.title} viewer={viewerMark(session.person)} />}
      </div>
    </>
  )
}
