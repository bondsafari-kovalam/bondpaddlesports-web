'use client'

import { useEffect, useState } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import { ProtectedContent } from '@/components/investor/protected-content'
import { focusRing } from '@/components/locations/primitives'

type Status = 'loading' | 'ready' | 'expired' | 'error'
type Sheet = { head: string[]; rows: string[][]; notes: string[] }

/** RFC 4180 CSV: quoted fields, "" inside quotes, commas and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i += 1 }
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i += 1
      row.push(field); rows.push(row); row = []; field = ''
    } else field += c
  }
  if (field || row.length) { row.push(field); rows.push(row) }
  return rows
}

/**
 * The first block of rows is the table, its first row the header. What follows the first blank line is read as notes,
 * one per line: the export puts the basis and the confidentiality line there.
 */
function toSheet(text: string): Sheet {
  const rows = parseCsv(text.replace(/^﻿/, ''))
  const blank = (r: string[]) => r.every((cell) => !cell.trim())
  const end = rows.findIndex(blank)
  const table = (end === -1 ? rows : rows.slice(0, end)).filter((r) => !blank(r))
  const notes = (end === -1 ? [] : rows.slice(end)).filter((r) => !blank(r)).map((r) => r.filter((cell) => cell.trim()).join(' · '))
  const [head = [], ...body] = table
  return { head, rows: body, notes }
}

/**
 * Reads a CSV inside the portal as a table. The file is fetched from its session-checked route; ProtectedContent adds
 * the watermark and the copy, print and capture deterrents used for the other view-only documents.
 */
export function CsvReader({ src, title, viewer }: { src: string; title: string; viewer?: string }) {
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const abort = new AbortController()
    ;(async () => {
      setStatus('loading')
      try {
        const response = await fetch(src, { cache: 'no-cache', signal: abort.signal })
        if (response.status === 401) return setStatus('expired')
        if (!response.ok) throw new Error(`Document request failed: ${response.status}`)
        setSheet(toSheet(new TextDecoder('utf-8').decode(await response.arrayBuffer())))
        setStatus('ready')
      } catch {
        if (!abort.signal.aborted) setStatus('error')
      }
    })()
    return () => abort.abort()
  }, [src, attempt])

  return (
    <div className="overflow-hidden rounded-2xl border border-line">
      <ProtectedContent viewer={viewer}>
        <div className="min-h-64 bg-paper-bright">
          {status === 'loading' && <p role="status" className="flex min-h-64 items-center justify-center gap-2 text-sm font-semibold text-slate-strong"><Loader2 className="size-5 animate-spin text-teal motion-reduce:animate-none" aria-hidden />Opening the document</p>}
          {status === 'expired' && <Notice text="Your session has ended. Sign in again to keep reading."><a href="/investor/login" className={`mt-4 inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-white transition hover:bg-ink-soft ${focusRing}`}>Sign in</a></Notice>}
          {status === 'error' && <Notice text="The document couldn’t be opened."><button type="button" onClick={() => setAttempt((n) => n + 1)} className={`mt-4 inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-white transition hover:bg-ink-soft ${focusRing}`}>Try again</button></Notice>}
          {status === 'ready' && sheet && (
            <div className="p-4 sm:p-6">
              <div className="overflow-x-auto rounded-xl border border-line" tabIndex={0} role="region" aria-label={title}>
                <table className="w-full min-w-max border-collapse text-sm">
                  <caption className="sr-only">{title}</caption>
                  <thead>
                    <tr className="bg-ink text-white">
                      {sheet.head.map((cell, i) => <th key={i} scope="col" className={`px-4 py-3 font-semibold ${i === 0 ? 'text-left' : 'text-right'}`}>{cell}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {sheet.rows.map((row, r) => (
                      <tr key={r} className="border-t border-line even:bg-mist/40">
                        {row.map((cell, i) => i === 0
                          ? <th key={i} scope="row" className="px-4 py-2.5 text-left font-semibold text-ink">{cell}</th>
                          : <td key={i} className="px-4 py-2.5 text-right tabular-nums text-slate-strong">{cell}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {sheet.notes.map((note) => <p key={note} className="mt-4 text-xs leading-5 text-slate">{note}</p>)}
            </div>
          )}
        </div>
      </ProtectedContent>
    </div>
  )
}

function Notice({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center p-6 text-center" role="alert">
      <AlertCircle className="size-7 text-teal" aria-hidden />
      <p className="mt-3 text-sm font-semibold text-ink">{text}</p>
      {children}
    </div>
  )
}
