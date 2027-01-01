'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/**
 * A <details> that opens and scrolls into view when the URL points to its id (e.g. #instructor), on arrival as well
 * as on a click. The browser alone leaves it closed, and does not scroll when the page is still streaming in.
 */
export function LinkedDetails({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const open = () => {
      if (window.location.hash !== `#${id}` || !ref.current) return
      ref.current.open = true
      ref.current.scrollIntoView()
    }
    open()
    window.addEventListener('hashchange', open)
    return () => window.removeEventListener('hashchange', open)
  }, [id])
  return <details ref={ref} id={id} className={className}>{children}</details>
}
