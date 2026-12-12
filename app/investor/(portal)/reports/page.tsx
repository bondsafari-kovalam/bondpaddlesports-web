import type { Metadata } from 'next'
import { PageIntro } from '@/components/investor/portal-ui'
import { SampleDataBanner } from '@/components/investor/preview/preview-ui'
import { ReportLibrary } from '@/components/investor/preview/report-library'
import { requireInvestorSession } from '@/lib/investor/session'

export const metadata: Metadata = { title: 'Reports' }

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireInvestorSession()
  const { report } = await searchParams
  return (
    <>
      <PageIntro eyebrow="Documents & reports" title="Business reports">
        <p>Monthly and weekly business reports, financial statements, booking reports and company documents shared with you. Preview them here or download a copy.</p>
      </PageIntro>
      <div className="mt-8">
        <SampleDataBanner>The reports below are sample entries; downloads produce a placeholder file. The round documents are under <a href="/investor/documents" className="font-semibold underline underline-offset-4">Documents</a>.</SampleDataBanner>
        <ReportLibrary initialReportId={typeof report === 'string' ? report : undefined} />
      </div>
    </>
  )
}
