import 'server-only'
import { CAPITAL_TIMELINE, ROUND_SOURCE } from '@/lib/investor/round-data'

/**
 * Where a block's content comes from, shown as a badge so investors can tell the difference:
 * `deck`: the approved Friends & Family deck; `pathway`: the 2027 Academy price guide;
 * `network`: the Hub-and-Spoke Network plan (28 Oct 2026), preliminary and not yet in the financial model;
 * `pending`: nothing verified to show yet (e.g. actual results before operations start).
 */
export type ContentSource = 'deck' | 'pathway' | 'network' | 'pending'

/** Dated round milestones from the deck, shown as upcoming until their month has passed. */
export function upcomingMilestones(now = new Date()) {
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
  return [
    ...CAPITAL_TIMELINE.filter((c) => c.when !== 'FY28–FY31').map((c) => ({ when: c.when, date: c.date, title: `${c.text}: ${c.amount}` })),
    { when: 'Jan 2027', date: '2027-01-01', title: 'Phase 1 operations begin' },
    { when: 'Apr 2027', date: '2027-04-01', title: 'Gate 1 review' },
  ].filter((m) => m.date >= thisMonth).sort((a, b) => a.date.localeCompare(b.date))
}

export { ROUND_SOURCE }
