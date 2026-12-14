import type { Metadata } from 'next'
import { ArrowRight } from 'lucide-react'
import { PageIntro } from '@/components/investor/portal-ui'
import { BookingOverview, BookingPerformance } from '@/components/investor/preview/booking-overview'
import { KpiCards } from '@/components/investor/preview/kpi-cards'
import { Panel, SampleDataBanner, formatDateTime } from '@/components/investor/preview/preview-ui'
import { ReportLibrary } from '@/components/investor/preview/report-library'
import { ReportUpdates } from '@/components/investor/report-updates'
import { portalDocuments } from '@/lib/investor/api'
import { RevenueChart } from '@/components/investor/preview/revenue-chart'
import { getPerformanceSnapshot } from '@/lib/investor/mock/performance'
import { requireInvestorSession } from '@/lib/investor/session'

export const metadata: Metadata = { title: 'Business performance' }

const link = 'inline-flex items-center gap-1.5 text-sm font-semibold text-teal underline-offset-4 hover:underline'

export default async function PerformancePage() {
  const session = await requireInvestorSession()
  const reports = await portalDocuments(session.token, 10).catch(() => null)
  // SAMPLE DATA: swap for the investor analytics API when it exists (same PerformanceSnapshot shape).
  const snapshot = getPerformanceSnapshot()

  return (
    <>
      <PageIntro eyebrow="Business performance" title="How the business is doing">
        <p>Revenue from completed bookings today, this week and this month, with trends, booking status and where the business comes from.</p>
        <p className="mt-2 text-sm text-slate">Updated {formatDateTime(snapshot.generatedAt)} IST · figures are calculated automatically from bookings and payments.</p>
      </PageIntro>

      <div className="mt-8">
        <SampleDataBanner />
        <KpiCards kpis={snapshot.kpis} />
      </div>

      <div className="mt-6 space-y-6">
        <RevenueChart series={snapshot.series} />
        <BookingOverview overview={snapshot.overview} />
        <BookingPerformance byActivity={snapshot.byActivity} byLocation={snapshot.byLocation} averageTicket={snapshot.averageTicket} />
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Latest reports" actions={<a href="/investor/reports" className={link}>All reports<ArrowRight className="size-4" aria-hidden /></a>}>
            {reports === null ? <p className="text-sm text-slate">Reports can’t be loaded right now.</p> : <ReportLibrary reports={reports} compact />}
          </Panel>
          <Panel title="Updates" actions={<a href="/investor/notifications" className={link}>View all<ArrowRight className="size-4" aria-hidden /></a>}>
            <ReportUpdates documents={reports} limit={4} />
          </Panel>
        </div>
      </div>
    </>
  )
}
