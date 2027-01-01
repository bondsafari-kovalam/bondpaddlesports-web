import { ArticlePage, articleMetadata } from '@/components/content/article-page'

type Props = { params: Promise<{ slug: string }> }

// Generated on first visit, then refreshed at most once a minute (keep in sync with CONTENT_REVALIDATE_SECONDS).
export const revalidate = 60

export function generateStaticParams() {
  return []
}

export async function generateMetadata({ params }: Props) {
  return articleMetadata((await params).slug)
}

export default async function NewsArticlePage({ params }: Props) {
  return <ArticlePage section="news" slug={(await params).slug} />
}
