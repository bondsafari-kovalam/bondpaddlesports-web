import type { MembershipPlan } from '@/lib/membership'
import type { CurrentMembership, JoinedMembership, MemberAccount } from '@/types/membership'

/** Where a visitor is on the join page (/membership/join/[plan]). Everything is decided from what the API answers. */
export type JoinStage =
  /** Create an account or sign in. */
  | 'account'
  /** Open the link in the confirmation e-mail. */
  | 'verify'
  | 'details'
  | 'review'
  /** An application made earlier is waiting for its payment. */
  | 'resume'
  /** Paid, but the API hasn't confirmed it yet. */
  | 'confirming'
  /** Just joined. */
  | 'joined'
  /** Already holds a membership that rules this one out. */
  | 'member'

const live = (membership: JoinedMembership | null | undefined) => (membership && (membership.status === 'active' || membership.status === 'upcoming') ? membership : null)

/** Only a free membership can be exchanged for a paid one; the API enforces the same rule. */
export const canUpgrade = (membership: JoinedMembership, plan: Pick<MembershipPlan, 'type'>) => membership.amountMinor === '0' && plan.type !== 'free'

export function stageFor(plan: Pick<MembershipPlan, 'code' | 'type'>, account: MemberAccount | null, current: CurrentMembership | null): JoinStage {
  if (!account) return 'account'
  if (!account.emailVerified) return 'verify'
  const held = live(current?.membership)
  if (held && !canUpgrade(held, plan)) return 'member'
  return current?.pending?.planCode === plan.code ? 'resume' : 'details'
}

/** The free membership that ends when this plan is paid. */
export function upgradeFrom(plan: Pick<MembershipPlan, 'type'>, current: CurrentMembership | null) {
  const held = live(current?.membership)
  return held && canUpgrade(held, plan) ? held : null
}

/** A name can't change once a card exists; staff correct mistakes. */
export const fixedName = (current: CurrentMembership | null) => (current?.membership?.memberNumber ? current.membership.memberName : undefined)

const KEY = 'bond-membership-join'

/** The page someone left to open the confirmation e-mail, so the e-mail's page can lead back to it. */
export function rememberJoin(href: string) {
  try { localStorage.setItem(KEY, href) } catch {} // private mode: the e-mail page then links to the plans
}
export function rememberedJoin() {
  try {
    const href = localStorage.getItem(KEY)
    return href && /^\/membership\/join\/[a-z0-9-]+(\?option=[a-z0-9-]+)?$/.test(href) ? href : null
  } catch {
    return null
  }
}
