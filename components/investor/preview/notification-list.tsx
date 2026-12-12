'use client'

import { useState } from 'react'
import { ArrowRight, BellOff, CheckCheck, FileText, Megaphone, ShieldCheck } from 'lucide-react'
import { SAMPLE_NOTIFICATIONS, type SampleNotification } from '@/lib/investor/mock/reports'
import { useReadNotifications } from './notification-store'
import { SegmentedControl, formatDateTime } from './preview-ui'

const KIND = {
  report: { icon: FileText, label: 'Report', style: 'bg-teal/10 text-teal-strong' },
  announcement: { icon: Megaphone, label: 'Announcement', style: 'bg-sand-soft text-sand-ink' },
  account: { icon: ShieldCheck, label: 'Account', style: 'bg-mist text-slate-strong' },
} as const

function groupOf(iso: string, today: string) {
  const day = iso.slice(0, 10)
  if (day === today) return 'Today'
  const diff = (new Date(today).getTime() - new Date(day).getTime()) / 86_400_000
  if (diff < 7) return 'This week'
  if (diff < 31) return 'This month'
  return 'Earlier'
}

/** Full notification centre, or a short list (`limit`) for the dashboard. */
export function NotificationList({ today, limit }: { today: string; limit?: number }) {
  const { readIds, unreadCount, markRead, markUnread, markAllRead } = useReadNotifications()
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const unread = (n: SampleNotification) => !readIds.includes(n.id)
  const items = SAMPLE_NOTIFICATIONS.filter((n) => filter === 'all' || unread(n)).slice(0, limit)
  const groups = limit ? [['', items] as const] : (['Today', 'This week', 'This month', 'Earlier'] as const).map((g) => [g, items.filter((n) => groupOf(n.at, today) === g)] as const).filter(([, list]) => list.length)

  return (
    <div>
      {!limit && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <SegmentedControl label="Show" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'unread', label: `Unread (${unreadCount})` }]} />
          <button type="button" onClick={markAllRead} disabled={unreadCount === 0} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-semibold transition hover:border-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal"><CheckCheck className="size-4" aria-hidden />Mark all as read</button>
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line px-6 py-14 text-center">
          <BellOff className="mx-auto size-8 text-slate-light" aria-hidden />
          <p className="mt-3 font-display text-lg font-bold">You’re all caught up</p>
          <p className="mt-1 text-sm text-slate">New reports and announcements will appear here.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {groups.map(([group, list]) => (
            <section key={group || 'latest'} aria-label={group || 'Latest notifications'}>
              {group && <h2 className="mb-3 text-xs font-extrabold uppercase tracking-[0.2em] text-teal-strong">{group}</h2>}
              <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-paper-bright">
                {list.map((n) => {
                  const kind = KIND[n.kind]
                  const Icon = kind.icon
                  const isUnread = unread(n)
                  return (
                    <li key={n.id} className={`relative flex gap-4 p-4 sm:p-5 ${isUnread ? 'bg-sand-soft/35' : ''}`}>
                      <span aria-hidden className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${kind.style}`}><Icon className="size-5" /></span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          {isUnread && <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-teal-strong"><span aria-hidden className="size-2 rounded-full bg-teal" />New</span>}
                          <p className={`text-sm ${isUnread ? 'font-bold' : 'font-semibold'}`}>{n.title}</p>
                        </div>
                        <p className="mt-0.5 text-sm leading-6 text-slate-strong">{n.body}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                          <span className="text-slate">{kind.label} · {formatDateTime(n.at)}</span>
                          {n.href && <a href={n.href} onClick={() => markRead(n.id)} className="inline-flex items-center gap-1 font-semibold text-teal underline-offset-4 hover:underline">Open report<ArrowRight className="size-3.5" aria-hidden /></a>}
                          {!limit && <button type="button" onClick={() => (isUnread ? markRead(n.id) : markUnread(n.id))} className="font-semibold text-slate-strong underline-offset-4 hover:text-ink hover:underline">{isUnread ? 'Mark as read' : 'Mark as unread'}</button>}
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
