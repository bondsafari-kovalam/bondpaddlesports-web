'use client'

import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { DateOfBirthField, TextField, primaryButton } from '@/components/academy/form-kit'
import { toE164 } from '@/lib/phone'
import { fieldErrors, learnerErrorMessage, learnerService } from '@/services/learner.service'
import type { LearnerProfile, UpdateProfileBody } from '@/types/learner'

const text = (data: FormData, name: string) => String(data.get(name) ?? '').trim()

/** PATCH /academy/learners/profile with only the fields that changed. The email can't be changed here. */
export function LearnerProfileForm({ profile, onSaved }: { profile: LearnerProfile; onSaved: (profile: LearnerProfile) => void }) {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const fullName = text(data, 'fullName')
    const phoneRaw = text(data, 'phone')
    const dateOfBirth = text(data, 'dateOfBirth')
    const city = text(data, 'city')
    const ecName = text(data, 'emergencyName')
    const ecPhoneRaw = text(data, 'emergencyPhone')
    const phone = phoneRaw ? toE164(phoneRaw) : null
    const ecPhone = ecPhoneRaw ? toE164(ecPhoneRaw) : null
    const marketingOptIn = !!data.get('marketingOptIn')

    const e: Record<string, string> = {}
    if (fullName.length < 2) e.fullName = 'Enter your full name.'
    if (phoneRaw && !phone) e.phone = 'Enter a valid phone number with country code.'
    if (dateOfBirth && dateOfBirth >= new Date().toISOString().slice(0, 10)) e.dateOfBirth = 'Enter a date in the past.'
    if (ecName || ecPhoneRaw) {
      if (ecName.length < 2) e.emergencyName = 'Enter a name, or leave both fields empty.'
      if (!ecPhone) e.emergencyPhone = 'Enter a valid phone number, or leave both fields empty.'
    }
    setErrors(e)
    setMessage(null)
    if (Object.keys(e).length) return

    const body: UpdateProfileBody = {}
    if (fullName !== profile.fullName) body.fullName = fullName
    if ((phone ?? null) !== profile.phone) body.phone = phone ?? null
    if ((dateOfBirth || null) !== profile.dateOfBirth) body.dateOfBirth = dateOfBirth || null
    if ((city || null) !== profile.city) body.city = city || null
    const emergency = ecName && ecPhone ? { name: ecName, phone: ecPhone } : null
    if (JSON.stringify(emergency) !== JSON.stringify(profile.emergencyContact)) body.emergencyContact = emergency
    if (marketingOptIn !== profile.marketingOptIn) body.marketingOptIn = marketingOptIn
    if (!Object.keys(body).length) return setMessage({ tone: 'good', text: 'Nothing to change.' })

    setBusy(true)
    try {
      const saved = await learnerService.updateProfile(body)
      onSaved(saved)
      setMessage({ tone: 'good', text: 'Your details were saved.' })
    } catch (error) {
      const fields = fieldErrors(error)
      setErrors({ fullName: fields.fullName ?? '', phone: fields.phone ?? '', dateOfBirth: fields.dateOfBirth ?? '', city: fields.city ?? '', emergencyName: fields['emergencyContact.name'] ?? '', emergencyPhone: fields['emergencyContact.phone'] ?? '' })
      setMessage({ tone: 'bad', text: learnerErrorMessage(error, 'We couldn’t save your details.') })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-3xl bg-white p-6 ring-1 ring-ink/5" key={profile.id}>
      <p className="text-sm text-slate">Signed in as <strong className="text-ink">{profile.email}</strong></p>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Full name" name="fullName" autoComplete="name" maxLength={120} defaultValue={profile.fullName} error={errors.fullName || undefined} />
        <TextField label="Phone" name="phone" type="tel" autoComplete="tel" optional defaultValue={profile.phone ?? ''} error={errors.phone || undefined} />
        <DateOfBirthField label="Date of birth" name="dateOfBirth" optional defaultValue={profile.dateOfBirth ?? ''} error={errors.dateOfBirth || undefined} />
        <TextField label="City" name="city" autoComplete="address-level2" maxLength={120} optional defaultValue={profile.city ?? ''} error={errors.city || undefined} />
        <TextField label="Emergency contact name" name="emergencyName" optional maxLength={120} defaultValue={profile.emergencyContact?.name ?? ''} error={errors.emergencyName || undefined} />
        <TextField label="Emergency contact phone" name="emergencyPhone" type="tel" optional defaultValue={profile.emergencyContact?.phone ?? ''} error={errors.emergencyPhone || undefined} />
      </div>
      <label className="flex min-h-11 gap-3 text-sm leading-5 text-ink">
        <input type="checkbox" name="marketingOptIn" defaultChecked={profile.marketingOptIn} className="mt-0.5 size-5 shrink-0 accent-ink" />
        <span>Send me Academy news and course dates by email</span>
      </label>
      {message && <p role={message.tone === 'bad' ? 'alert' : 'status'} className={`rounded-xl p-3 text-sm font-semibold ${message.tone === 'bad' ? 'bg-danger-soft text-danger' : 'bg-success-soft text-success'}`}>{message.text}</p>}
      <button type="submit" disabled={busy} className={primaryButton}>{busy && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />}Save details</button>
    </form>
  )
}
