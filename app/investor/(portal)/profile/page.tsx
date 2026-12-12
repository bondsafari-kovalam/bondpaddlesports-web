import type { Metadata } from 'next'
import { PageIntro } from '@/components/investor/portal-ui'
import { SampleDataBanner } from '@/components/investor/preview/preview-ui'
import { ProfileSettings } from '@/components/investor/preview/profile-settings'
import { requireInvestorSession } from '@/lib/investor/session'

export const metadata: Metadata = { title: 'Profile & settings' }

export default async function ProfilePage() {
  await requireInvestorSession()
  return (
    <>
      <PageIntro eyebrow="Your account" title="Profile & settings">
        <p>Your contact details, password, e-mail preferences and signed-in devices.</p>
      </PageIntro>
      <div className="mt-8">
        <SampleDataBanner>This profile is a sample: changes here are not saved and your real password is not changed.</SampleDataBanner>
        <ProfileSettings />
      </div>
    </>
  )
}
