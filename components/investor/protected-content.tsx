'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { EyeOff } from 'lucide-react'

const escapeXml = (text: string) => text.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`)

function watermark(viewer?: string) {
  const line = (y: number, text: string, size: number) =>
    `<text x='310' y='${y}' text-anchor='middle' transform='rotate(-35 310 220)' font-family='sans-serif' font-size='${size}' font-weight='700' fill='#6b7a80' fill-opacity='0.16'>${escapeXml(text)}</text>`
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='620' height='440'>${line(viewer ? 208 : 220, 'CONFIDENTIAL by BOND PADDLE SPORTS PVT. LTD.', 22)}${viewer ? line(238, viewer, 16) : ''}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

/**
 * View-only wrapper: blocks selecting, copying, dragging, the context menu, the save/print/view-source shortcuts and
 * printing, and stamps a watermark, with the reader's name when given so a photo of the screen can be traced. The
 * content is also covered while the window is not in front (another app, a screen-capture tool, developer tools) and
 * after the Print Screen key, whose capture is cleared from the clipboard where the browser allows it.
 *
 * This deters copying only. No web page can stop a screenshot or a photo of the screen, so what really protects the
 * content is the signed-in session and the traceable watermark.
 */
export function ProtectedContent({ children, viewer }: { children: ReactNode; viewer?: string }) {
  const [covered, setCovered] = useState(false)

  useEffect(() => {
    const block = (e: Event) => e.preventDefault()
    const blockShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && /^[acpsux]$/i.test(e.key)) e.preventDefault()
      // Ctrl+Shift+I/J/C and F12: developer tools.
      if (e.key === 'F12' || ((e.ctrlKey || e.metaKey) && e.shiftKey && /^[ijc]$/i.test(e.key))) e.preventDefault()
    }
    const onPrintScreen = (e: KeyboardEvent) => {
      if (e.key !== 'PrintScreen') return
      setCovered(true)
      navigator.clipboard?.writeText('').catch(() => {})
    }
    const cover = () => setCovered(true)
    const uncoverIfVisible = () => { if (document.visibilityState === 'visible' && document.hasFocus()) setCovered(false) }
    const onVisibility = () => { if (document.visibilityState === 'hidden') setCovered(true) }

    const events = ['copy', 'cut', 'contextmenu', 'dragstart']
    events.forEach((name) => document.addEventListener(name, block))
    document.addEventListener('keydown', blockShortcut)
    document.addEventListener('keyup', onPrintScreen)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', cover)
    window.addEventListener('focus', uncoverIfVisible)
    return () => {
      events.forEach((name) => document.removeEventListener(name, block))
      document.removeEventListener('keydown', blockShortcut)
      document.removeEventListener('keyup', onPrintScreen)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', cover)
      window.removeEventListener('focus', uncoverIfVisible)
    }
  }, [])

  return (
    <>
      <div className="relative select-none [-webkit-touch-callout:none] print:hidden">
        <div className={covered ? 'blur-xl' : undefined} aria-hidden={covered || undefined}>{children}</div>
        <div className="pointer-events-none absolute inset-0 z-10" style={{ backgroundImage: watermark(viewer) }} aria-hidden />
        {covered && (
          <button
            type="button"
            onClick={() => setCovered(false)}
            className="absolute inset-0 z-30 flex cursor-pointer flex-col items-center justify-center gap-2 bg-paper-bright/80 px-6 text-center text-sm font-semibold text-ink"
          >
            <EyeOff className="size-6 text-teal" aria-hidden />
            Hidden while this window is not in use.
            <span className="font-normal text-slate-strong">Click to keep reading.</span>
          </button>
        )}
      </div>
      <p className="hidden text-sm print:block">This document can only be read in the investor portal. Printing is disabled.</p>
    </>
  )
}
