import { ListingPage, listingMetadata, type ListingParams } from '@/components/content/listing-page'

type Props = { searchParams: ListingParams }

export function generateMetadata({ searchParams }: Props) {
  return listingMetadata('news', searchParams)
}

export default function NewsPage({ searchParams }: Props) {
  return <ListingPage section="news" searchParams={searchParams} />
}
