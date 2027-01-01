import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArticleView } from '@/components/content/article-page'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'
import { getPreview, WEBSITE_KEY } from '@/lib/content/api'

// Opened from the admin panel's Preview button with a signed 15-minute token. Never cached or indexed.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Preview',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default async function PreviewPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams
  if (typeof token !== 'string' || !/^[A-Za-z0-9_.-]{20,4200}$/.test(token)) notFound()
  const result = await getPreview(token)
  if (!result.ok || result.data.website !== WEBSITE_KEY) notFound()
  return (
    <main className="min-h-screen overflow-x-clip bg-paper text-ink">
      <SiteHeader />
      <ArticleView post={result.data} related={[]} />
      <p role="status" className="fixed inset-x-0 bottom-0 z-40 bg-sand px-5 py-3 text-center text-sm font-bold text-ink">
        Preview only: visitors cannot see this version.
      </p>
      <SiteFooter />
    </main>
  )
}
