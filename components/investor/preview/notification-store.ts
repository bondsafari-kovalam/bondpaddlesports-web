'use client'

/**
 * Read/unread state for the SAMPLE notifications, kept in this browser (localStorage) so the nav badge and the
 * notifications page agree. Replace with the API's notification endpoints when they exist.
 */
import { useSyncExternalStore } from 'react'
import { SAMPLE_NOTIFICATIONS } from '@/lib/investor/mock/reports'

const KEY = 'bond-investor-preview:read-notifications'
const DEFAULT_READ = SAMPLE_NOTIFICATIONS.filter((n) => !n.unread).map((n) => n.id)
const listeners = new Set<() => void>()
let cache: string[] | null = null

function read(): string[] {
  if (cache) return cache
  try {
    const stored = window.localStorage.getItem(KEY)
    cache = stored ? (JSON.parse(stored) as string[]) : DEFAULT_READ
  } catch {
    cache = DEFAULT_READ
  }
  return cache
}

function write(ids: string[]) {
  cache = ids
  try { window.localStorage.setItem(KEY, JSON.stringify(ids)) } catch { /* private mode: keep in memory */ }
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }

export function useReadNotifications() {
  const readIds = useSyncExternalStore(subscribe, read, () => DEFAULT_READ)
  return {
    readIds,
    unreadCount: SAMPLE_NOTIFICATIONS.filter((n) => !readIds.includes(n.id)).length,
    markRead: (id: string) => { if (!readIds.includes(id)) write([...readIds, id]) },
    markUnread: (id: string) => write(readIds.filter((x) => x !== id)),
    markAllRead: () => write(SAMPLE_NOTIFICATIONS.map((n) => n.id)),
  }
}
