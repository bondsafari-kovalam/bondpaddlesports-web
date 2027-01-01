'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { ShieldCheck } from 'lucide-react'
import { SpamTrap, CheckboxField, ChoiceField, ServiceForm, TextAreaField, TextField } from '@/components/academy/form-kit'
import { focusRing } from '@/components/locations/primitives'
import { SelectMenu } from '@/components/ui/select-menu'
import { cn } from '@/lib/utils'
import { BUDGET_OPTIONS, ENQUIRY_TYPES, GROUP_LIMITS, OPEN_TO_RECOMMENDATIONS, TIME_OPTIONS, activityOptionsFor, submitGroupEnquiry, validateGroupEnquiry, type EnquiryType, type GroupFormOptions } from '@/lib/groups'
import { STATUS_LABELS } from '@/lib/locations'

type Preset = { type?: EnquiryType; activity?: string; location?: string }
type Ctx = { preset: Preset; choose: (preset: Preset) => void }

const EnquiryContext = createContext<Ctx>({ preset: {}, choose: () => {} })
export const ENQUIRY_ID = 'enquiry'

export function GroupEnquiryProvider({ children }: { children: ReactNode }) {
  const [preset, setPreset] = useState<Preset>({})
  return <EnquiryContext.Provider value={{ preset, choose: (next) => setPreset((current) => ({ ...current, ...next })) }}>{children}</EnquiryContext.Provider>
}

/** Scrolls to the enquiry form and preselects the matching enquiry type, activity or location. */
export function EnquiryButton({ children, preset = {}, className = '' }: { children: ReactNode; preset?: Preset; className?: string }) {
  const { choose } = useContext(EnquiryContext)
  return (
    <a
      href={`#${ENQUIRY_ID}`}
      onClick={() => {
        choose(preset)
        // Move focus to the form heading after the smooth scroll so keyboard users land there too.
        window.setTimeout(() => document.getElementById('enquiry-title')?.focus({ preventScroll: true }), 400)
      }}
      className={cn(focusRing, className)}
    >
      {children}
    </a>
  )
}

const menuOptions = (values: readonly string[]) => [{ value: '', label: 'Select…' }, ...values.map((value) => ({ value, label: value }))]

function todayISO() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

/** `options`: the admin panel's activities and locations (services/group.service.ts). */
export function GroupEnquiryForm({ options }: { options: GroupFormOptions }) {
  const { preset, choose } = useContext(EnquiryContext)
  const [today, setToday] = useState('')
  const [preferredDate, setPreferredDate] = useState('')
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read after mount (window, storage, URL or today’s date) so server and browser render the same HTML
  useEffect(() => setToday(todayISO()), [])

  const location = options.locations.find((l) => l.slug === preset.location)
  const activityOptions = [...activityOptionsFor(options, preset.location), OPEN_TO_RECOMMENDATIONS]
  const activity = preset.activity && activityOptions.includes(preset.activity) ? preset.activity : ''

  return (
    <ServiceForm
      submitLabel="Submit group enquiry"
      savedMessage="Thank you for your enquiry. The Bond Safari team has received your request and will review the details."
      validate={(data) => validateGroupEnquiry(Object.fromEntries(data), todayISO())}
      submit={(data) => submitGroupEnquiry(Object.fromEntries(data))}
    >
      {(errors) => (
        <>
          <fieldset className="space-y-4">
            <legend className="font-display text-lg font-bold">Contact details</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Full name" name="name" autoComplete="name" maxLength={GROUP_LIMITS.name} error={errors.name} />
              <TextField label="Organisation or group name" name="organisation" autoComplete="organization" maxLength={GROUP_LIMITS.organisation} optional />
              <TextField label="Work or contact email" name="email" type="email" autoComplete="email" maxLength={GROUP_LIMITS.email} error={errors.email} />
              <TextField label="Phone number" name="phone" type="tel" autoComplete="tel" placeholder="+91 98765 43210" error={errors.phone} />
            </div>
          </fieldset>

          <fieldset className="space-y-4 border-t border-mist pt-6">
            <legend className="font-display text-lg font-bold">Group details</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectMenu variant="field" label="Enquiry type" name="type" options={menuOptions(ENQUIRY_TYPES)} value={preset.type ?? ''} onChange={(value) => choose({ type: (value || undefined) as EnquiryType | undefined })} error={errors.type} />
              <TextField label="Estimated number of participants" name="participants" inputMode="numeric" error={errors.participants} />
              <SelectMenu
                variant="field"
                label="Preferred location"
                name="location"
                optional
                options={[{ value: '', label: 'Select…' }, ...options.locations.map((l) => ({ value: l.name, label: l.name, note: l.status === 'operating' ? undefined : STATUS_LABELS[l.status].toLowerCase() }))]}
                value={location?.name ?? ''}
                onChange={(value) => choose({ location: options.locations.find((l) => l.name === value)?.slug, activity: undefined })}
                hint={location && location.status !== 'operating' ? `${location.name} isn’t open yet${location.plannedOpening ? ` (planned ${location.plannedOpening})` : ''}. We can note your interest.` : undefined}
              />
              <SelectMenu variant="field" label="Preferred activity" name="activity" optional options={menuOptions(activityOptions)} value={activity} onChange={(value) => choose({ activity: value || undefined })} hint="The team confirms which activities run at each location." />
              <TextField label="Preferred date" name="date" type="date" min={today || undefined} optional value={preferredDate} onChange={(e) => setPreferredDate(e.target.value)} error={errors.date} />
              <TextField label="Alternative date" name="altDate" type="date" min={preferredDate || today || undefined} optional error={errors.altDate} />
              <ChoiceField label="Preferred time" name="time" optional options={TIME_OPTIONS} />
              <ChoiceField label="Approximate budget per person" name="budget" optional options={BUDGET_OPTIONS} />
            </div>
            <TextAreaField label="Additional requirements" name="requirements" optional maxLength={GROUP_LIMITS.requirements} hint="For example: student or corporate event details, accessibility needs, participant age ranges, swimming ability questions, transport or timing." />
          </fieldset>

          {/* Spam trap, hidden from people and assistive tech; the API drops a submission that fills it. */}
          <SpamTrap />

          <div className="space-y-3 border-t border-mist pt-6">
            <p className="flex gap-2 text-xs leading-5 text-slate"><ShieldCheck className="size-4 shrink-0 text-success" aria-hidden />We use these details only to respond to your group enquiry and plan your experience. An enquiry is not a booking.</p>
            <CheckboxField name="consent" error={errors.consent}>I agree that Bond Safari may use my details to respond to this enquiry. <span className="text-slate">Required.</span></CheckboxField>
            <CheckboxField name="marketing">Send me occasional Bond Safari news and offers. <span className="text-slate">Optional.</span></CheckboxField>
          </div>
        </>
      )}
    </ServiceForm>
  )
}
