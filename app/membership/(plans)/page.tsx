import type { Metadata } from 'next'
import { NotifyMeProvider } from '@/components/locations/notify-me'
import {
  ComparisonTable,
  CardSection,
  FamilySection,
  HowToJoin,
  MembershipFAQ,
  MembershipFinalCTA,
  MembershipHero,
  MembershipMobileBar,
  MembershipNav,
  PearlsSection,
  PlanCards,
  TierProgression,
} from '@/components/membership/membership-sections'
import { PEARLS_LIVE, planPriceLabel } from '@/lib/membership'
import { getMembership } from '@/services/membership.service'
import { SiteFooter } from '@/components/site/site-footer'
import { SiteHeader } from '@/components/site/site-header'

// Plans, prices, comparison, Pearl rules and tiers come from Admin → Membership.
export const revalidate = 60

export async function generateMetadata(): Promise<Metadata> {
  const { plans } = await getMembership()
  const description = `Bond Safari membership: ${plans.map((plan) => `${plan.name} (${planPriceLabel(plan)})`).join(', ')}. Unlock member benefits and carry your digital membership card.`
  return {
    title: 'Membership | Bond Safari Paddle Sports',
    description,
    alternates: { canonical: '/membership' },
    openGraph: { title: 'Bond Safari Membership', description, url: '/membership', type: 'website' },
  }
}

export default async function MembershipPage() {
  const catalogue = await getMembership()
  const { plans, comparison, pearlRules, tiers } = catalogue
  return (
    <NotifyMeProvider>
      <main className="min-h-screen overflow-x-clip bg-paper text-ink">
        <SiteHeader />
        <MembershipHero plans={plans} />
        <MembershipNav plans={plans} comparison={comparison} />
        <PlanCards {...catalogue} />
        <ComparisonTable plans={plans} comparison={comparison} />
        {PEARLS_LIVE && <PearlsSection pearlRules={pearlRules} />}
        {PEARLS_LIVE && <TierProgression plans={plans} tiers={tiers} />}
        <CardSection plans={plans} />
        <FamilySection plans={plans} />
        <HowToJoin plans={plans} />
        <MembershipFAQ catalogue={catalogue} />
        <MembershipFinalCTA plans={plans} />
        <SiteFooter />
        <MembershipMobileBar />
      </main>
    </NotifyMeProvider>
  )
}
