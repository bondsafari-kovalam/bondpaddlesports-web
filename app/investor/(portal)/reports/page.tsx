import type { Metadata } from 'next'
import { PageIntro } from '@/components/investor/portal-ui'
import { ReportLibrary } from '@/components/investor/preview/report-library'
import { portalReports } from '@/lib/investor/api'
import { requireInvestorSession } from '@/lib/investor/session'

export const metadata: Metadata = { title: 'Reports' }

export default async function ReportsPage() {
  const session = await requireInvestorSession()
  // Feasibility studies and Documents page entries have pages of their own.
  const reports = await portalReports(session.token).catch(() => null)
  return (
    <>
      <PageIntro eyebrow="Documents & reports" title="Business reports">
        <p>Monthly and weekly business reports, financial statements, booking reports and company documents. Open them here or download a copy. The round documents are under <a href="/investor/documents" className="font-semibold text-teal underline underline-offset-4">Documents</a>.</p>
      </PageIntro>
      <div className="mt-8">
        {reports === null
          ? <p role="alert" className="rounded-2xl bg-danger-soft p-4 text-sm font-semibold text-danger">Reports can’t be loaded right now. Please try again later.</p>
          : <ReportLibrary reports={reports} />}
      </div>
    </>
  )
}
