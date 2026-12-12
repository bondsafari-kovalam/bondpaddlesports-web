/**
 * SAMPLE REPORTS, NOTIFICATIONS AND PROFILE for the investor portal design preview. Fictional; not real documents.
 * The live portal's real documents stay in lib/investor/content.ts and /investor/documents.
 */

export type ReportCategory = 'Monthly Business Reports' | 'Weekly Business Reports' | 'Financial Statements' | 'Booking Reports' | 'Company Documents' | 'Investor Updates'
export const REPORT_CATEGORIES: ReportCategory[] = ['Monthly Business Reports', 'Weekly Business Reports', 'Financial Statements', 'Booking Reports', 'Company Documents', 'Investor Updates']

export type SampleReport = {
  id: string
  title: string
  description: string
  category: ReportCategory
  /** Human label of the reporting period, e.g. "November 2026". */
  period: string
  periodType: 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly' | 'Custom'
  uploadedAt: string
  fileType: 'PDF' | 'XLSX'
  sizeBytes: number
  pages: number | null
  isNew: boolean
}

export const SAMPLE_REPORTS: SampleReport[] = [
  { id: 'r-2026-11', title: 'November 2026 Business Report', description: 'Revenue, completed bookings, utilisation by location and the month’s operational highlights.', category: 'Monthly Business Reports', period: 'November 2026', periodType: 'Monthly', uploadedAt: '2026-12-02T10:25:00+05:30', fileType: 'PDF', sizeBytes: 2_412_000, pages: 14, isNew: true },
  { id: 'w-2026-48', title: 'Weekly Business Snapshot · 23–29 Nov', description: 'Seven-day revenue, bookings by activity and the week ahead.', category: 'Weekly Business Reports', period: '23 – 29 Nov 2026', periodType: 'Weekly', uploadedAt: '2026-11-30T09:06:00+05:30', fileType: 'PDF', sizeBytes: 684_000, pages: 4, isNew: true },
  { id: 'u-kovalam', title: 'Investor Update · Kovalam hub launch', description: 'Launch of the Kovalam hub, first-month numbers and the next two openings.', category: 'Investor Updates', period: '1 – 20 Nov 2026', periodType: 'Custom', uploadedAt: '2026-11-21T18:05:00+05:30', fileType: 'PDF', sizeBytes: 3_104_000, pages: 8, isNew: false },
  { id: 'w-2026-47', title: 'Weekly Business Snapshot · 16–22 Nov', description: 'Seven-day revenue, bookings by activity and the week ahead.', category: 'Weekly Business Reports', period: '16 – 22 Nov 2026', periodType: 'Weekly', uploadedAt: '2026-11-23T09:00:00+05:30', fileType: 'PDF', sizeBytes: 702_000, pages: 4, isNew: false },
  { id: 'fs-q2', title: 'Q2 FY27 Financial Statements', description: 'Unaudited profit & loss, balance sheet and cash flow for July–September 2026.', category: 'Financial Statements', period: 'Q2 FY27 (Jul – Sep 2026)', periodType: 'Quarterly', uploadedAt: '2026-11-15T14:10:00+05:30', fileType: 'PDF', sizeBytes: 1_960_000, pages: 22, isNew: false },
  { id: 'sha', title: 'Shareholders’ Agreement (executed)', description: 'Signed copy for the Friends & Family round.', category: 'Company Documents', period: 'October 2026', periodType: 'Custom', uploadedAt: '2026-11-08T12:45:00+05:30', fileType: 'PDF', sizeBytes: 5_220_000, pages: 36, isNew: false },
  { id: 'b-2026-10', title: 'Booking Report · October 2026', description: 'Bookings by status, channel and location, with cancellation and refund detail.', category: 'Booking Reports', period: 'October 2026', periodType: 'Monthly', uploadedAt: '2026-11-04T11:31:00+05:30', fileType: 'XLSX', sizeBytes: 418_000, pages: null, isNew: false },
  { id: 'r-2026-10', title: 'October 2026 Business Report', description: 'First full month of the 2026–27 season: revenue, bookings and the Academy pilot.', category: 'Monthly Business Reports', period: 'October 2026', periodType: 'Monthly', uploadedAt: '2026-11-03T10:00:00+05:30', fileType: 'PDF', sizeBytes: 2_180_000, pages: 12, isNew: false },
  { id: 'coi', title: 'Certificate of Incorporation & MoA', description: 'Company registration documents for Bond Safari Paddle Sports Pvt Ltd.', category: 'Company Documents', period: 'Company records', periodType: 'Custom', uploadedAt: '2026-10-12T15:00:00+05:30', fileType: 'PDF', sizeBytes: 1_340_000, pages: 18, isNew: false },
  { id: 'r-2026-09', title: 'September 2026 Business Report', description: 'Monsoon trading, pre-season maintenance and readiness for October.', category: 'Monthly Business Reports', period: 'September 2026', periodType: 'Monthly', uploadedAt: '2026-10-03T10:00:00+05:30', fileType: 'PDF', sizeBytes: 1_870_000, pages: 10, isNew: false },
]

export type SampleNotification = {
  id: string
  kind: 'report' | 'announcement' | 'account'
  title: string
  body: string
  at: string
  href?: string
  unread: boolean
}

export const SAMPLE_NOTIFICATIONS: SampleNotification[] = [
  { id: 'n1', kind: 'report', title: 'New monthly report: November 2026', body: 'The November 2026 Business Report is ready to read and download.', at: '2026-12-02T10:25:00+05:30', href: '/investor/reports?report=r-2026-11', unread: true },
  { id: 'n2', kind: 'report', title: 'Weekly snapshot for 23–29 Nov', body: 'Revenue and completed bookings for last week.', at: '2026-11-30T09:06:00+05:30', href: '/investor/reports?report=w-2026-48', unread: true },
  { id: 'n3', kind: 'announcement', title: 'Kovalam hub is open', body: 'Our first hub opened on 1 November. Read the investor update for the first three weeks.', at: '2026-11-21T18:05:00+05:30', href: '/investor/reports?report=u-kovalam', unread: false },
  { id: 'n4', kind: 'report', title: 'Q2 FY27 financial statements available', body: 'Unaudited statements for July–September 2026.', at: '2026-11-15T14:10:00+05:30', href: '/investor/reports?report=fs-q2', unread: false },
  { id: 'n5', kind: 'announcement', title: 'Investor call on 12 December', body: 'A 45-minute update with the founders at 6:30 pm IST. A calendar invite will follow by e-mail.', at: '2026-11-10T11:00:00+05:30', unread: false },
  { id: 'n6', kind: 'account', title: 'Your password was changed', body: 'If this wasn’t you, contact us right away.', at: '2026-10-09T08:12:00+05:30', unread: false },
]

export const SAMPLE_PROFILE = {
  fullName: 'Anita Menon',
  email: 'anita.menon@example.com',
  phone: '+91 98470 11223',
  organisation: '',
  investorSince: '2026-10-08',
  lastSignIn: '2026-12-02T19:41:00+05:30',
  devices: [
    { id: 'd1', name: 'Chrome on Windows', place: 'Thiruvananthapuram, IN', lastActive: 'Active now', current: true },
    { id: 'd2', name: 'Safari on iPhone', place: 'Kochi, IN', lastActive: '2 Dec 2026, 7:41 pm', current: false },
  ],
}
