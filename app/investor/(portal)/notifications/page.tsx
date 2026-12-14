import type { Metadata } from 'next'
import { PageIntro } from '@/components/investor/portal-ui'
import { ReportUpdates } from '@/components/investor/report-updates'
import { portalDocuments } from '@/lib/investor/api'
import { requireInvestorSession } from '@/lib/investor/session'

export const metadata: Metadata = { title: 'Updates' }

export default async function NotificationsPage() {
  const session = await requireInvestorSession()
  const documents = await portalDocuments(session.token, 50).catch(() => null)
  return (
    <>
      <PageIntro eyebrow="Updates" title="What’s new">
        <p>Reports and documents as they are published, newest first.</p>
      </PageIntro>
      <div className="mt-8 max-w-3xl"><ReportUpdates documents={documents} /></div>
    </>
  )
}
