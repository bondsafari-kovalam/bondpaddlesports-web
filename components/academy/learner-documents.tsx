'use client'

import { useState } from 'react'
import { ExternalLink, FileText, Loader2, Trash2 } from 'lucide-react'
import { DocumentUpload } from '@/components/academy/enrolment'
import { inputClass, primaryButton } from '@/components/academy/form-kit'
import { focusRing } from '@/components/locations/primitives'
import { DOCUMENT_KIND_LABELS } from '@/lib/academy-service'
import { learnerErrorMessage, learnerService, uploadLearnerDocument } from '@/services/learner.service'
import { LEARNER_DOCUMENT_KINDS, type LearnerDocument, type LearnerDocumentKind, type LearnerEnrolment } from '@/types/learner'

const VERIFICATION: Record<string, { label: string; tone: string }> = {
  pending: { label: 'Awaiting review', tone: 'bg-sand-soft text-sand-ink' },
  approved: { label: 'Approved', tone: 'bg-success-soft text-success' },
  rejected: { label: 'Needs replacing', tone: 'bg-danger-soft text-danger' },
}

function size(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/** The learner's documents: view (short-lived signed link), delete (not once approved) and upload to private storage. */
export function LearnerDocuments({ documents, enrolments, missing, onChange }: {
  documents: LearnerDocument[]
  enrolments: LearnerEnrolment[]
  missing: LearnerDocumentKind[]
  onChange: () => Promise<void>
}) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [kind, setKind] = useState<LearnerDocumentKind>(missing[0] ?? 'identity_proof')
  const [enrolmentId, setEnrolmentId] = useState('')
  const [file, setFile] = useState<File>()
  const [uploaded, setUploaded] = useState('')
  const active = enrolments.filter((item) => ['pending', 'payment_pending', 'confirmed'].includes(item.status))

  async function view(document: LearnerDocument) {
    // Open the tab synchronously so pop-up blockers allow it, then point it at the signed link.
    const tab = window.open('', '_blank')
    setBusy(`view-${document.id}`)
    setError('')
    try {
      const link = await learnerService.documentLink(document.id)
      if (tab) {
        tab.opener = null
        tab.location.href = link.url
      } else window.location.assign(link.url)
    } catch (failure) {
      tab?.close()
      setError(learnerErrorMessage(failure, 'We couldn’t open this document.'))
    } finally {
      setBusy('')
    }
  }

  async function remove(document: LearnerDocument) {
    if (!window.confirm(`Delete ${document.file.name}?`)) return
    setBusy(`delete-${document.id}`)
    setError('')
    try {
      await learnerService.deleteDocument(document.id)
      await onChange()
    } catch (failure) {
      setError(learnerErrorMessage(failure, 'We couldn’t delete this document.'))
    } finally {
      setBusy('')
    }
  }

  async function upload() {
    if (!file || busy) return
    setBusy('upload')
    setError('')
    setUploaded('')
    try {
      const document = await uploadLearnerDocument(file, kind, enrolmentId || undefined)
      setFile(undefined)
      setUploaded(`${document.file.name} uploaded. The Academy team will review it.`)
      await onChange()
    } catch (failure) {
      setError(learnerErrorMessage(failure, 'The file couldn’t be uploaded. Please try again.'))
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="space-y-4">
      {missing.length > 0 && <p className="rounded-xl bg-sand-soft p-3 text-sm text-sand-ink">Still needed for your enrolments: <strong>{missing.map((item) => DOCUMENT_KIND_LABELS[item]).join(', ')}</strong></p>}
      {error && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger">{error}</p>}
      {uploaded && <p role="status" className="rounded-xl bg-success-soft p-3 text-sm text-success">{uploaded}</p>}
      {documents.length ? (
        <ul className="divide-y divide-mist rounded-3xl bg-white px-6 ring-1 ring-ink/5">
          {documents.map((document) => {
            const status = VERIFICATION[document.verification.status] ?? { label: document.verification.status, tone: 'bg-mist text-slate-strong' }
            return (
              <li key={document.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="flex min-w-0 items-start gap-3">
                  <FileText className="mt-0.5 size-5 shrink-0 text-teal" aria-hidden />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{document.file.name}</p>
                    <p className="text-xs text-slate">{DOCUMENT_KIND_LABELS[document.kind] ?? document.kind} · {size(document.file.sizeBytes)} · {new Date(document.uploadedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                    {document.verification.note && <p className="mt-1 text-xs text-slate-strong">Note from the Academy: {document.verification.note}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider ${status.tone}`}>{status.label}</span>
                  <button type="button" onClick={() => void view(document)} disabled={!!busy} className={`flex size-11 items-center justify-center rounded-full ${focusRing}`} aria-label={`View ${document.file.name}`}>{busy === `view-${document.id}` ? <Loader2 className="size-4 animate-spin" /> : <ExternalLink className="size-4" />}</button>
                  {document.verification.status !== 'approved' && <button type="button" onClick={() => void remove(document)} disabled={!!busy} className={`flex size-11 items-center justify-center rounded-full text-danger ${focusRing}`} aria-label={`Delete ${document.file.name}`}>{busy === `delete-${document.id}` ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}</button>}
                </div>
              </li>
            )
          })}
        </ul>
      ) : <p className="text-sm text-slate">No documents uploaded yet.</p>}

      <div className="rounded-3xl bg-white p-6 ring-1 ring-ink/5">
        <h3 className="font-display text-lg font-bold">Upload a document</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate">Document type
            <select value={kind} onChange={(event) => setKind(event.target.value as LearnerDocumentKind)} className={inputClass}>
              {LEARNER_DOCUMENT_KINDS.map((item) => <option key={item} value={item}>{DOCUMENT_KIND_LABELS[item]}</option>)}
            </select>
          </label>
          <label className="text-xs font-bold uppercase tracking-wider text-slate">For enrolment <span className="font-semibold normal-case tracking-normal">(optional)</span>
            <select value={enrolmentId} onChange={(event) => setEnrolmentId(event.target.value)} className={inputClass}>
              <option value="">Not linked to one enrolment</option>
              {active.map((item) => <option key={item.id} value={item.id}>{item.course?.name ?? 'Course'} · {item.reference}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-4"><DocumentUpload kind={kind} label="File" file={file} onChange={setFile} /></div>
        <button type="button" onClick={() => void upload()} disabled={!file || !!busy} className={`mt-4 ${primaryButton}`}>{busy === 'upload' && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />}Upload</button>
        <p className="mt-2 text-xs text-slate">Files go to private storage; only you and the Academy team can open them.</p>
      </div>
    </div>
  )
}
