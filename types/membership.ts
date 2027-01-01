/** GET /membership (retired plans are left out by the API). Money is a decimal string. */
export type ApiMembershipPlan = {
  code: string
  name: string
  tagline: string | null
  description: string | null
  planType: 'free' | 'annual' | 'season'
  status: 'active' | 'coming_soon'
  benefits: string[]
  ctaLabel: string | null
  seasonLabel: string | null
  /** Null unless the offer is switched on. */
  earlyBird: { price: string | null; window: string | null } | null
  currency: string
  /** The fields below come with online sign-up; an API without it leaves them out. */
  fullDescription?: string | null
  features?: string[]
  terms?: string | null
  termsVersion?: number
  seasonStartDate?: string | null
  seasonEndDate?: string | null
  /** Customers can join online now. */
  signupOpen?: boolean
  options: { code: string; name: string; price: string; isHighlighted: boolean; coverage: string | null; maxMembers?: number | null; signupOpen?: boolean }[]
}

export type ApiMembershipCatalogue = {
  plans: ApiMembershipPlan[]
  tiers: { code: string; name: string; description: string | null; threshold: string | null }[]
  pearlRules: string[]
  /** `values` by plan code. */
  comparison: { benefit: string; values: Record<string, string> }[]
  familyRelationships?: string[]
}

// ---- joining (/membership/account, /membership/purchase) and the card ----------------------------------------------

export type MemberAccount = { email: string; emailVerified: boolean; fullName: string; phone: string | null }

export type MembershipStatus = 'pending_payment' | 'active' | 'upcoming' | 'expired' | 'upgraded' | 'cancelled' | 'refunded'

export type JoinedMembership = {
  id: string
  reference: string
  status: MembershipStatus
  planCode: string
  planName: string
  optionCode: string | null
  optionName: string | null
  memberName: string
  /** Null until the membership has started. */
  memberNumber: string | null
  dependants: { fullName: string; relationship: string }[]
  currency: string
  amountMinor: string
  validFrom: string | null
  validUntil: string | null
  refundRequired: boolean
  /** The private card page and the address inside the QR; only while the membership can be used. */
  card: { url: string; qrUrl: string } | null
}

export type CurrentMembership = { pending: JoinedMembership | null; membership: JoinedMembership | null }

export type PurchaseBody = {
  planCode: string
  optionCode?: string
  fullName: string
  phone: string
  dependants?: { fullName: string; relationship: string; dateOfBirth?: string }[]
  acceptTerms: true
  termsVersion: number
}

/** GET /membership/card/:code: what the customer's private link shows. */
export type MemberCard = {
  memberName: string
  memberNumber: string
  planCode: string
  planName: string
  optionName: string | null
  status: MembershipStatus
  validFrom: string | null
  validUntil: string | null
  qrUrl: string
}
