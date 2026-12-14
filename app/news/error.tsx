'use client'

import { ContentError } from '@/components/content/content-error'

export default function NewsError({ reset }: { error: Error; reset: () => void }) {
  return <ContentError reset={reset} backHref="/news" backLabel="All news" />
}
