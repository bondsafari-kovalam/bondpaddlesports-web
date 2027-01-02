import { PathwayTimeline } from '@/components/academy/pathway-timeline'
import { pathwaySteps } from '@/lib/academy'
import { getAcademyCatalogue } from '@/services/academy.service'

/** The six-stage pathway with the courses published in the admin panel. Server component: pages using it need `revalidate`. */
export async function QualificationPathway({ tone }: { tone?: 'dark' | 'light' }) {
  const { courses } = await getAcademyCatalogue()
  return <PathwayTimeline steps={pathwaySteps(courses)} tone={tone} />
}
