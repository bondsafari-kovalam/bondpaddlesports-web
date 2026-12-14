'use client'

import { ContentError } from '@/components/content/content-error'

export default function BlogError({ reset }: { error: Error; reset: () => void }) {
  return <ContentError reset={reset} backHref="/blog" backLabel="All articles" />
}
