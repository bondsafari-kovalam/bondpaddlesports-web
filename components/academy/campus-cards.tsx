import { CampusCards } from '@/components/academy/academy-sections'
import { getAcademyReferenceData } from '@/services/academy.service'

/** Server component: the campus list from GET /academy/campuses (built-in list if the API is unreachable). */
export async function LiveCampusCards() {
  const { campuses } = await getAcademyReferenceData()
  return <CampusCards campuses={campuses} />
}
