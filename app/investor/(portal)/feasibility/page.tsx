import type { Metadata } from 'next'
import { ArrowRight, MapPin } from 'lucide-react'
import { PageIntro } from '@/components/investor/portal-ui'
import { portalDocuments } from '@/lib/investor/api'
import { STAGE_LABELS, type FeasibilityDetails, type FeasibilityStage, type PortalDocument } from '@/lib/investor/portal'
import { requireInvestorSession } from '@/lib/investor/session'

export const metadata: Metadata = { title: 'Feasibility studies' }

const stageStyle: Record<FeasibilityStage, string> = {
  hub: 'bg-ink text-white',
  live: 'bg-success-soft text-success',
  wave_1: 'bg-teal/10 text-teal-strong',
  wave_2: 'bg-mist text-slate-strong',
  deferred: 'bg-sand-soft text-sand-ink',
}

type Study = PortalDocument & { feasibility: FeasibilityDetails }
type Hub = { name: string; area: string | null; studies: Study[] }

/**
 * Studies are uploaded and published by staff in the admin panel (Investors → Documents, category "Feasibility
 * study"), with the card shown here. Hubs appear in the order of their first study; studies by their order, then
 * newest first.
 */
function byHub(documents: PortalDocument[]): Hub[] {
  const studies = documents
    .filter((d): d is Study => d.category === 'feasibility_study' && d.feasibility !== null)
    .sort((a, b) => a.feasibility.sortOrder - b.feasibility.sortOrder || b.publishedAt.localeCompare(a.publishedAt))
  const hubs = new Map<string, Hub>()
  for (const study of studies) {
    const hub = hubs.get(study.feasibility.hub) ?? { name: study.feasibility.hub, area: null, studies: [] }
    hub.area ??= study.feasibility.hubArea
    hub.studies.push(study)
    hubs.set(hub.name, hub)
  }
  return [...hubs.values()]
}

const headingId = (name: string) => `hub-${name.replace(/\W+/g, '-').toLowerCase()}`

export default async function InvestorFeasibility() {
  const session = await requireInvestorSession()
  const documents = await portalDocuments(session.token, 500, 'feasibility_study').catch(() => null)
  const hubs = documents ? byHub(documents) : []

  return (
    <>
      <PageIntro eyebrow="Feasibility studies" title="Location feasibility studies">
        <p>Site-by-site studies of demand, competition, operating models and financials. They are shared with signed-in investors only and are confidential.</p>
      </PageIntro>

      {documents === null && <p role="alert" className="mt-10 rounded-2xl bg-danger-soft p-4 text-sm font-semibold text-danger">The studies can’t be loaded right now. Please try again later.</p>}
      {documents !== null && hubs.length === 0 && <p className="mt-10 rounded-2xl border border-line bg-paper-bright p-6 text-sm text-slate-strong">No feasibility studies have been published yet.</p>}

      <div className="mt-10 space-y-12">
        {hubs.map((hub) => (
          <section key={hub.name} aria-labelledby={headingId(hub.name)}>
            <h2 id={headingId(hub.name)} className="font-display text-2xl font-black tracking-tight">{hub.name}</h2>
            {hub.area && <p className="mt-1 text-sm text-slate">{hub.area}</p>}
            <ul className="mt-5 grid gap-5 lg:grid-cols-2">
              {hub.studies.map((s) => (
                <li key={s.id} className="flex flex-col rounded-2xl border border-line bg-paper-bright p-6">
                  <div className="flex items-start justify-between gap-3">
                    <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong"><MapPin className="size-4 shrink-0" aria-hidden />{s.feasibility.location}</p>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${stageStyle[s.feasibility.stage] ?? stageStyle.wave_2}`}>{STAGE_LABELS[s.feasibility.stage] ?? s.feasibility.stage}</span>
                  </div>
                  <h3 className="mt-2 font-display text-xl font-bold tracking-tight">{s.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-strong">{s.feasibility.verdict}</p>
                  {s.feasibility.stats.length > 0 && (
                    <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                      {s.feasibility.stats.map((stat) => <div key={`${stat.label}-${stat.value}`} className="flex flex-col"><dt className="text-xs text-slate">{stat.label}</dt><dd className="order-first font-display text-xl font-black tracking-tight">{stat.value}</dd></div>)}
                    </dl>
                  )}
                  <p className="mt-4 text-xs leading-5 text-slate">Bond estimates for decision-making, not guarantees.</p>
                  <a href={`/investor/feasibility/${s.id}`} className="mt-auto inline-flex min-h-11 items-center gap-1.5 pt-3 text-sm font-semibold text-teal underline-offset-4 hover:underline">Read the study <ArrowRight className="size-4" aria-hidden /></a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
