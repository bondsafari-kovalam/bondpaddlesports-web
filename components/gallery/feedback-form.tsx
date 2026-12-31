'use client'

import { useState } from 'react'
import { Star } from 'lucide-react'
import { CheckboxField, SelectField, ServiceForm, SpamTrap, TextAreaField, TextField, isEmail } from '@/components/academy/form-kit'
import { activities } from '@/lib/activities'
import { locations } from '@/lib/locations'
import { enquiryService } from '@/services/enquiry.service'
import { SPAM_TRAP_FIELD, trapValue } from '@/lib/spam-trap'

/** The API's limits for POST /enquiries/feedback (it validates again; these only give earlier, clearer messages). */
const LIMITS = { name: 120, experience: 150, message: 5000 } as const

const text = (data: FormData, name: string) => String(data.get(name) ?? '').trim()

/**
 * Feedback goes to the team (Admin → Enquiries, type "Feedback"), not straight onto the site: nothing here is
 * published as a public review.
 */
function submitFeedback(data: FormData, rating: number) {
  return enquiryService.feedback({
    name: text(data, 'name') || undefined,
    email: text(data, 'email') || undefined,
    experience: text(data, 'experience') || undefined,
    rating: rating >= 1 && rating <= 5 ? rating : undefined,
    message: text(data, 'message'),
    consent: true,
    website: trapValue(data.get(SPAM_TRAP_FIELD)),
  })
}

const experienceOptions = [
  ...locations.filter((l) => l.status === 'operating').map((l) => l.name),
  ...activities.filter((a) => a.featured).map((a) => a.name),
  'Academy',
  'Group or corporate experience',
]

export function FeedbackForm() {
  const [rating, setRating] = useState(0)
  return (
    <ServiceForm
      submitLabel="Share your feedback"
      savedMessage="Thank you — your feedback has been received by the Bond Safari team."
      validate={(data) => {
        const e: Record<string, string> = {}
        const email = text(data, 'email')
        const message = text(data, 'message')
        if (text(data, 'name').length > LIMITS.name) e.name = `Keep your name under ${LIMITS.name} characters.`
        if (email && !isEmail(email)) e.email = 'Enter a valid email address, or leave it blank.'
        if (message.length < 10) e.message = 'Tell us a little more (at least 10 characters).'
        else if (message.length > LIMITS.message) e.message = `Keep your feedback under ${LIMITS.message.toLocaleString('en-IN')} characters.`
        if (!data.get('consent')) e.consent = 'Please confirm we may use your feedback as described.'
        return e
      }}
      submit={(data) => submitFeedback(data, rating)}
    >
      {(errors) => (
        <>
          <SpamTrap />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Name" name="name" autoComplete="name" optional error={errors.name} />
            <TextField label="Email" name="email" type="email" autoComplete="email" optional hint="Only if you’d like a reply." error={errors.email} />
          </div>
          <SelectField label="Activity or location" name="experience" options={experienceOptions} optional />
          <fieldset>
            <legend className="text-xs font-bold uppercase tracking-wider text-slate">Rating <span className="font-semibold normal-case tracking-normal">(optional)</span></legend>
            <div className="mt-2 flex gap-1">
              {[1, 2, 3, 4, 5].map((value) => (
                <label key={value} className="flex size-11 cursor-pointer items-center justify-center rounded-xl has-focus-visible:ring-2 has-focus-visible:ring-teal">
                  <input type="radio" name="rating" value={value} checked={rating === value} onChange={() => setRating(value)} className="sr-only" />
                  <Star className={`size-6 ${value <= rating ? 'fill-sand text-sand' : 'text-line'}`} aria-hidden />
                  <span className="sr-only">{value} star{value > 1 ? 's' : ''}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <TextAreaField label="Your feedback" name="message" error={errors.message} />
          <p className="text-xs leading-5 text-slate">Your feedback goes to the Bond Safari team to help us improve. It isn’t published automatically; we’d ask your permission before sharing any part of it publicly.</p>
          <CheckboxField name="consent" error={errors.consent}>I agree that Bond Safari may store and use this feedback to review and improve its experiences. <span className="text-slate">Required.</span></CheckboxField>
        </>
      )}
    </ServiceForm>
  )
}
