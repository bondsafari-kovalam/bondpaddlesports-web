import type { Metadata } from 'next'
import { PageIntro } from '@/components/investor/portal-ui'
import { NotificationList } from '@/components/investor/preview/notification-list'
import { SampleDataBanner } from '@/components/investor/preview/preview-ui'
import { requireInvestorSession } from '@/lib/investor/session'

export const metadata: Metadata = { title: 'Notifications' }

export default async function NotificationsPage() {
  await requireInvestorSession()
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
  return (
    <>
      <PageIntro eyebrow="Notifications" title="Updates for you">
        <p>New reports, company announcements and account alerts.</p>
      </PageIntro>
      <div className="mt-8 max-w-3xl">
        <SampleDataBanner>These are sample notifications; read and unread are remembered in this browser only.</SampleDataBanner>
        <NotificationList today={today} />
      </div>
    </>
  )
}
