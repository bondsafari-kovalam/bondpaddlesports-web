/**
 * Formats an API amount in minor units (a string, e.g. "112500" paise) as currency, e.g. "₹1,125".
 * Paise are shown only when there are any. Rupees and paise are split with BigInt and formatted separately, so the
 * result is exact for any amount (no floating-point rounding).
 */
export function formatMinor(minor: string, currency = 'INR'): string {
  if (!/^-?\d+$/.test(minor.trim())) return '—'
  const value = BigInt(minor.trim())
  const negative = value < BigInt(0)
  const abs = negative ? -value : value
  const hundred = BigInt(100)
  const major = abs / hundred
  const cents = Number(abs % hundred)
  const formatted = new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(major)
  const withCents = cents ? `${formatted}.${String(cents).padStart(2, '0')}` : formatted
  return negative ? `-${withCents}` : withCents
}
