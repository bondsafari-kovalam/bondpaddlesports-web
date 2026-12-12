/**
 * Phone numbers in the E.164 form the Bond API requires (`+919876543210`).
 *
 * Visitors type numbers many ways; Indian mobiles are accepted without a country code ("98765 43210",
 * "098765 43210", "91 98765 43210"). Any other country needs its "+" code. Returns undefined if it can't be read.
 */
export function toE164(input: string): string | undefined {
  const raw = input.trim()
  if (!raw) return undefined
  const digits = raw.replace(/[\s().-]/g, '')
  let candidate: string
  if (digits.startsWith('+')) candidate = digits
  else if (digits.startsWith('00')) candidate = `+${digits.slice(2)}`
  else if (/^[6-9]\d{9}$/.test(digits)) candidate = `+91${digits}`
  else if (/^0[6-9]\d{9}$/.test(digits)) candidate = `+91${digits.slice(1)}`
  else if (/^91[6-9]\d{9}$/.test(digits)) candidate = `+${digits}`
  else return undefined
  return /^\+[1-9]\d{7,14}$/.test(candidate) ? candidate : undefined
}

export const isE164Phone = (input: string) => toE164(input) !== undefined
