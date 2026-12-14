import type { Metadata } from 'next'
import { ArrowRight, Clock3, TriangleAlert } from 'lucide-react'
import { PageIntro } from '@/components/investor/portal-ui'
import { BookingOverview, BookingPerformance } from '@/components/investor/preview/booking-overview'
import { KpiCards } from '@/components/investor/preview/kpi-cards'
import { Panel, formatDateTime } from '@/components/investor/preview/preview-ui'
import { ReportLibrary } from '@/components/investor/preview/report-library'
import { ReportUpdates } from '@/components/investor/report-updates'
import { portalDocuments, portalPerformance } from '@/lib/investor/api'
import { RevenueChart } from '@/components/investor/preview/revenue-chart'
import { requireInvestorSession } from '@/lib/investor/session'

export const metadata: Metadata = { title: 'Business performance' }

const link = 'inline-flex items-center gap-1.5 text-sm font-semibold text-teal underline-offset-4 hover:underline'

/** Shown instead of the figures: not shared yet, or the API could not be reached. */
function FiguresNotice({ unavailable }: { unavailable: boolean }) {
  const Icon = unavailable ? TriangleAlert : Clock3
  return (
    <section role="status" className="flex items-start gap-4 rounded-3xl border border-line bg-paper-bright p-6 sm:p-8">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-sand-soft text-sand-ink"><Icon className="size-5" aria-hidden /></span>
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight">{unavailable ? 'Figures can’t be loaded right now' : 'Figures not shared yet'}</h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-strong">
          {unavailable
            ? 'Please try again in a few minutes. Your reports and updates below are still available.'
            : 'Bond Paddle Sports will publish live business figures here. Until then, the reports and documents shared with investors are below.'}
        </p>
      </div>
    </section>
  )
}

export default async function PerformancePage() {
  const session = await requireInvestorSession()
  const [view, reports] = await Promise.all([
    portalPerformance(session.token).catch(() => null),
    portalDocuments(session.token, 10).catch(() => null),
  ])
  const snapshot = view?.snapshot ?? null

  return (
    <>
      <PageIntro eyebrow="Business performance" title="How the business is doing">
        <p>Revenue from completed bookings today, this week and this month, with trends, booking status and where the business comes from.</p>
        {snapshot && (
          <p className="mt-2 text-sm text-slate">Updated {formatDateTime(snapshot.generatedAt)} IST · calculated from bookings and payments, plus bookings the team records outside the booking system.</p>
        )}
      </PageIntro>

      <div className="mt-8">
        {snapshot ? <KpiCards kpis={snapshot.kpis} /> : <FiguresNotice unavailable={view === null} />}
      </div>

      <div className="mt-6 space-y-6">
        {snapshot && (
          <>
            <RevenueChart series={snapshot.series} />
            <BookingOverview overview={snapshot.overview} />
            <BookingPerformance byActivity={snapshot.byActivity} byLocation={snapshot.byLocation} averageTicket={snapshot.averageTicket} />
          </>
        )}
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
