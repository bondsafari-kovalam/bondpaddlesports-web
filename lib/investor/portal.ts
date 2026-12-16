/**
 * Investor portal: shapes of the Bond API's shared sign-in endpoints (/api/v1/investor-portal, see
 * bondpaddlesports-backend src/modules/investors/portal-access.service.ts) and display helpers.
 * No server-only imports, so unit tests can load it.
 */

export type DocumentCategory = 'monthly_report' | 'weekly_report' | 'financial_statement' | 'booking_report' | 'company_document' | 'investor_update' | 'feasibility_study' | 'library_document' | 'other'
export type ReportingPeriod = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'custom'
export type DocumentFileType = 'pdf' | 'xlsx' | 'docx' | 'csv'

/** File types the portal can show in its view-only readers; other "View only" files can't be opened online. */
export const READABLE_FILE_TYPES: readonly DocumentFileType[] = ['pdf', 'csv']

/** The signed-in person: the name they gave and their confirmed mobile number, masked ("+91••••••1223"). */
export type PortalPerson = { fullName: string; phone: string; verifiedAt: string; visitCount: number }

/** POST /investor-portal/sign-in */
export type SignInResult = { token: string; expiresAt: string }

/** GET /investor-portal/session */
export type SessionInfo = { verified: boolean; person: PortalPerson | null; expiresAt: string }

/** POST /investor-portal/phone/start */
export type StartResult =
  | { status: 'verified'; person: PortalPerson }
  | {
      status: 'otp_sent'
      phone: string
      expiresAt: string
      resendAfterSeconds: number
      /** Development only (API flag INVESTOR_PORTAL_DEV_OTP, no SMS provider yet): the code itself. Never in production. */
      devCode?: string
    }

/** POST /investor-portal/phone/verify */
export type VerifyResult = { person: PortalPerson; deviceToken: string; deviceExpiresAt: string }

/** Stage of a location in the rollout (feasibility studies). */
export type FeasibilityStage = 'hub' | 'live' | 'wave_1' | 'wave_2' | 'deferred'

/** The card of a feasibility study, entered by staff in the admin panel with the study's file. */
export type FeasibilityDetails = {
  hub: string
  hubArea: string | null
  location: string
  stage: FeasibilityStage
  verdict: string
  stats: { value: string; label: string }[]
  /** Lowest first; hubs appear in the order of their first study. */
  sortOrder: number
}

export const STAGE_LABELS: Record<FeasibilityStage, string> = { hub: 'Hub', live: 'Live', wave_1: 'Wave 1', wave_2: 'Wave 2', deferred: 'Deferred' }

/** The Documents page (category `library_document`): which section lists an entry, and how investors get it. */
export type LibrarySection = 'investment_round' | 'strategy' | 'academy' | 'legal'
/** download: open and download · view_only: the portal viewer only · on_request / forthcoming: listed, no file served. */
export type LibraryAccess = 'download' | 'view_only' | 'on_request' | 'forthcoming'
export type LibraryDetails = { section: LibrarySection; access: LibraryAccess; version: string | null; periodLabel: string | null; sortOrder: number }

/** Sections of the Documents page, in page order. */
export const LIBRARY_SECTIONS: { key: LibrarySection; label: string }[] = [
  { key: 'investment_round', label: 'Investment Round' },
  { key: 'strategy', label: 'Strategy & Business Plans' },
  { key: 'academy', label: 'Academy' },
  { key: 'legal', label: 'Legal' },
]

/** A business report: always has a file. */
export type PortalReport = PortalDocument & { file: NonNullable<PortalDocument['file']> }

/** Business reports: not a feasibility study or a Documents page entry, which have pages of their own. */
export const isReport = (document: PortalDocument) => document.category !== 'feasibility_study' && document.category !== 'library_document'

/** GET /investor-portal/documents: the same list for every investor. */
export type PortalDocument = {
  id: string
  title: string
  description: string | null
  category: DocumentCategory
  period: ReportingPeriod
  periodStart: string
  periodEnd: string
  publishedAt: string
  /** Null only for a Documents page entry listed "on request" or "forthcoming" without a file. */
  file: { name: string; type: DocumentFileType; sizeBytes: number; pages: number | null } | null
  /** Set for category `feasibility_study` only. */
  feasibility: FeasibilityDetails | null
  /** Set for category `library_document` only. */
  library: LibraryDetails | null
  /** Published in the last 14 days. */
  isNew: boolean
}

/** GET /investor-portal/updates: announcements staff publish in the admin panel (Investors → Updates). */
export type PortalUpdate = {
  id: string
  kind: 'company_update' | 'location_development' | 'investment_round' | 'expansion'
  title: string
  summary: string
  /** YYYY-MM-DD; newest first. */
  date: string
  /** Shown instead of the date when set, e.g. "Oct 2026". */
  dateLabel: string | null
}

export const UPDATE_KIND_LABELS: Record<PortalUpdate['kind'], string> = {
  company_update: 'Company update',
  location_development: 'Location development',
  investment_round: 'Investment round',
  expansion: 'Expansion',
}

/** "9 Nov 2026", or the label staff set (e.g. "Oct 2026"). */
export const updateWhen = (update: PortalUpdate) => update.dateLabel ?? dayMonthYear.format(day(update.date))

/** Opaque token shape (base64url, 256 bits): anything else in a cookie is ignored. */
export const OPAQUE_TOKEN = /^[A-Za-z0-9_-]{43}$/

export const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  monthly_report: 'Monthly Business Reports',
  weekly_report: 'Weekly Business Reports',
  financial_statement: 'Financial Statements',
  booking_report: 'Booking Reports',
  company_document: 'Company Documents',
  investor_update: 'Investor Updates',
  feasibility_study: 'Feasibility Studies',
  library_document: 'Documents',
  other: 'Other',
}

const day = (iso: string) => new Date(`${iso}T00:00:00Z`)
const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', ...options })
const dayMonthYear = fmt({ day: 'numeric', month: 'short', year: 'numeric' })
const monthYear = fmt({ month: 'long', year: 'numeric' })
const dayOnly = fmt({ day: 'numeric' })
const dayMonth = fmt({ day: 'numeric', month: 'short' })
const shortMonth = fmt({ month: 'short' })
const shortMonthYear = fmt({ month: 'short', year: 'numeric' })

/** Human label for a reporting period: "November 2026", "23 – 29 Nov 2026", "Jul – Sep 2026", "2 Dec 2026". */
export function periodLabel(document: Pick<PortalDocument, 'period' | 'periodStart' | 'periodEnd'>): string {
  const start = day(document.periodStart)
  const end = day(document.periodEnd)
  const sameMonth = start.getUTCFullYear() === end.getUTCFullYear() && start.getUTCMonth() === end.getUTCMonth()
  const sameYear = start.getUTCFullYear() === end.getUTCFullYear()
  if (document.periodStart === document.periodEnd) return dayMonthYear.format(start)
  if (document.period === 'monthly' && sameMonth) return monthYear.format(start)
  if (document.period === 'quarterly') return sameYear ? `${shortMonth.format(start)} – ${shortMonthYear.format(end)}` : `${shortMonthYear.format(start)} – ${shortMonthYear.format(end)}`
  if (sameMonth) return `${dayOnly.format(start)} – ${dayMonthYear.format(end)}`
  if (sameYear) return `${dayMonth.format(start)} – ${dayMonthYear.format(end)}`
  return `${dayMonthYear.format(start)} – ${dayMonthYear.format(end)}`
}

export const isSpreadsheet = (type: DocumentFileType) => type === 'xlsx' || type === 'csv'

/**
 * A mobile number as the API accepts it (same rule as its mobilePhoneSchema): a 10-digit Indian number becomes
 * +91…, anything else must be +<country><number>. Null when it can't be a mobile number. The API checks again.
 */
export function normaliseMobile(value: string): string | null {
  const compact = value.replace(/[\s().-]/g, '')
  const withCountry = /^\d{10}$/.test(compact) ? `+91${compact}` : /^0\d{10}$/.test(compact) ? `+91${compact.slice(1)}` : compact
  if (!/^\+[1-9]\d{7,14}$/.test(withCountry)) return null
  if (withCountry.startsWith('+91') && !/^\+91[6-9]\d{9}$/.test(withCountry)) return null
  return withCountry
}

/** An API failure: status, the API's error code and message, and its details. */
export class InvestorApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
    readonly retryAfterSeconds?: number,
  ) {
    super(message)
    this.name = 'InvestorApiError'
  }
}

const UNAVAILABLE = 'Investor sign-in is not available right now. Please try again later.'

/** What to tell the investor after a failed sign-in step. Never says which part of the login was wrong. */
export function signInMessage(error: unknown): string {
  if (!(error instanceof InvestorApiError)) return UNAVAILABLE
  switch (error.code) {
    case 'INVALID_CREDENTIALS':
      return 'The user ID or password is not correct. Check them and try again.'
    case 'RATE_LIMITED':
      return `Too many attempts. Please wait${waitText(error.retryAfterSeconds ?? retryAfterDetail(error))} and try again.`
    case 'SMS_NOT_CONFIGURED':
      return 'We can’t send text messages right now. Please try again later.'
    case 'OTP_INVALID': {
      const remaining = (error.details as { attemptsRemaining?: unknown } | undefined)?.attemptsRemaining
      return typeof remaining === 'number' ? `That code is incorrect. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} left.` : 'That code is incorrect.'
    }
    case 'OTP_EXPIRED':
      return 'This code has expired or can no longer be used. Request a new code.'
    case 'UNAUTHORIZED':
    case 'OTP_REQUIRED':
      return 'Your sign-in has expired. Please sign in again.'
    default:
      return UNAVAILABLE
  }
}

function retryAfterDetail(error: InvestorApiError) {
  const seconds = (error.details as { retryAfterSeconds?: unknown } | undefined)?.retryAfterSeconds
  return typeof seconds === 'number' ? seconds : undefined
}

function waitText(seconds: number | undefined) {
  if (!seconds || seconds <= 0) return ' a moment'
  if (seconds < 90) return ` ${seconds} seconds`
  return ` ${Math.ceil(seconds / 60)} minutes`
}
