'use client'

import { usePathname } from 'next/navigation'
import { Bell, UserRound } from 'lucide-react'
import { focusRing } from '@/components/locations/primitives'

/** Updates (with the number of reports published in the last 14 days) and your details, beside Sign out. */
export function AccountLinks({ newCount }: { newCount: number }) {
  const pathname = usePathname()
  const item = (active: boolean) => `relative inline-flex size-10 items-center justify-center rounded-full border transition ${active ? 'border-white bg-white text-ink' : 'border-white/25 text-white hover:bg-white hover:text-ink'} ${focusRing}`
  return (
    <>
      <a href="/investor/notifications" aria-current={pathname === '/investor/notifications' ? 'page' : undefined} aria-label={newCount ? `Updates, ${newCount} new` : 'Updates'} className={item(pathname === '/investor/notifications')}>
        <Bell className="size-4" aria-hidden />
        {newCount > 0 && <span aria-hidden className="absolute -right-1 -top-1 min-w-5 rounded-full bg-sand px-1 text-center text-[11px] font-extrabold leading-5 text-ink ring-2 ring-ink tabular-nums">{newCount}</span>}
      </a>
      <a href="/investor/profile" aria-current={pathname === '/investor/profile' ? 'page' : undefined} aria-label="Your details" className={item(pathname === '/investor/profile')}>
        <UserRound className="size-4" aria-hidden />
      </a>
    </>
  )
}
