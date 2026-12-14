import { ListingPage, listingMetadata, type ListingParams } from '@/components/content/listing-page'

type Props = { searchParams: ListingParams }

export function generateMetadata({ searchParams }: Props) {
  return listingMetadata('blog', searchParams)
}

export default function BlogPage({ searchParams }: Props) {
  return <ListingPage section="blog" searchParams={searchParams} />
}
