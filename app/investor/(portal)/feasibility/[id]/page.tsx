import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArrowLeft, Lock, MapPin } from 'lucide-react'
import { DocumentReader } from '@/components/investor/document-reader'
import { PageIntro } from '@/components/investor/portal-ui'
import { focusRing } from '@/components/locations/primitives'
import { portalDocuments } from '@/lib/investor/api'
import { STAGE_LABELS, type PortalPerson } from '@/lib/investor/portal'
import { getInvestorSession, requireInvestorSession } from '@/lib/investor/session'
import Link from 'next/link'

type Props = { params: Promise<{ id: string }> }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** A published feasibility study with a PDF; null for anything else. */
async function study(token: string, id: string) {
  if (!UUID.test(id)) return null
  const documents = await portalDocuments(token, 500, 'feasibility_study').catch(() => [])
  const doc = documents.find((d) => d.id === id)
  return doc?.feasibility && doc.file?.type === 'pdf' ? { ...doc, feasibility: doc.feasibility } : null
}

/** "Name · ••••••1234": printed in the watermark, so a photo of the screen shows who was reading. */
const viewerMark = (person: PortalPerson) => {
  const digits = person.phone.replace(/\D/g, '')
  return `${person.fullName} · ••••••${digits.slice(-4)}`
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const session = await getInvestorSession()
  const doc = session ? await study(session.token, (await params).id) : null
  return { title: doc ? doc.title : 'Feasibility studies' }
}

/**
 * A feasibility study, read inside the portal only: drawn page by page by the document reader, with no download,
 * print or copy, and the reader's name in the watermark. The file itself is never linked from the page.
 */
export default async function FeasibilityStudyReader({ params }: Props) {
  const session = await requireInvestorSession()
  const doc = await study(session.token, (await params).id)
  if (!doc) notFound()

  return (
    <>
      <Link href="/investor/feasibility" className={`mb-8 inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-paper-bright px-4 text-sm font-semibold text-ink transition hover:border-ink ${focusRing}`}><ArrowLeft className="size-4" aria-hidden />Back to feasibility studies</Link>
      <PageIntro eyebrow={doc.feasibility.hub} title={doc.title}>
        <p className="flex items-center gap-2 font-semibold text-teal-strong"><MapPin className="size-4 shrink-0" aria-hidden />{doc.feasibility.location} · {STAGE_LABELS[doc.feasibility.stage] ?? doc.feasibility.stage}</p>
        {doc.description && <p>{doc.description}</p>}
      </PageIntro>
      <p className="mt-5 flex w-fit items-center gap-2 rounded-full bg-sand-soft px-3.5 py-1.5 text-xs font-bold text-ink"><Lock className="size-3.5 shrink-0" aria-hidden />View only. This study cannot be downloaded, copied or printed.</p>
      <div className="mt-8"><DocumentReader src={`/investor/documents/${doc.id}/file`} title={doc.title} viewer={viewerMark(session.person)} /></div>
    </>
  )
}
