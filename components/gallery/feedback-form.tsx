'use client'

import { useState } from 'react'
import { Globe, Lock, Star } from 'lucide-react'
import { CheckboxField, ChoiceField, ServiceForm, SpamTrap, TextAreaField, TextField, isEmail } from '@/components/academy/form-kit'
import { enquiryService } from '@/services/enquiry.service'
import { SPAM_TRAP_FIELD, trapValue } from '@/lib/spam-trap'

/** The API's limits for feedback and reviews (it validates again; these only give earlier, clearer messages). */
const LIMITS = { name: 120, message: 5000, review: 2000 } as const

const text = (data: FormData, name: string) => String(data.get(name) ?? '').trim()

const mayPublish = (data: FormData) => data.get('kind') === 'review'

/**
 * The guest chooses at the top of the form. A review (the default; its consent box gives permission to publish) is
 * saved for approval in Admin → Guest reviews, and on the site only once the team publishes it. Otherwise it is private feedback for the team (Admin → Enquiries, type "Feedback").
 */
function submitFeedback(data: FormData, rating: number) {
  if (mayPublish(data)) {
    return enquiryService.review({
      name: text(data, 'name'),
      email: text(data, 'email') || undefined,
      experience: text(data, 'experience') || undefined,
      rating,
      text: text(data, 'message'),
      publishConsent: true,
      website: trapValue(data.get(SPAM_TRAP_FIELD)),
    })
  }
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

const KINDS = [
  { value: 'review', icon: Globe, title: 'Guest review', text: 'Shown on this website once our team approves it.' },
  { value: 'private', icon: Lock, title: 'Private feedback', text: 'Only our team reads it. Never published.' },
] as const

/** `experienceOptions`: published locations and activities (see getFeedbackOptions). */
export function FeedbackForm({ experienceOptions }: { experienceOptions: string[] }) {
  const [rating, setRating] = useState(0)
  const [publish, setPublish] = useState(true)
  return (
    <ServiceForm
      submitLabel={publish ? 'Send review' : 'Send feedback'}
      savedMessage={publish ? 'Thank you — your review has been received. It appears on this page once our team has approved it.' : 'Thank you — your feedback has been received by the Bond Safari team.'}
      validate={(data) => {
        const e: Record<string, string> = {}
        const email = text(data, 'email')
        const message = text(data, 'message')
        const review = mayPublish(data)
        const limit = review ? LIMITS.review : LIMITS.message
        if (review && !text(data, 'name')) e.name = 'Enter the name to show with your review.'
        else if (text(data, 'name').length > LIMITS.name) e.name = `Keep your name under ${LIMITS.name} characters.`
        if (email && !isEmail(email)) e.email = 'Enter a valid email address, or leave it blank.'
        if (message.length < 10) e.message = 'Tell us a little more (at least 10 characters).'
        else if (message.length > limit) e.message = `Keep it under ${limit.toLocaleString('en-IN')} characters.`
        if (review && !rating) e.rating = 'Choose a star rating for your review.'
        if (!data.get('consent')) e.consent = review ? 'Please agree before we can publish your review.' : 'Please confirm we may use your feedback as described.'
        return e
      }}
      submit={(data) => submitFeedback(data, rating)}
    >
      {(errors) => (
        <>
          <SpamTrap />
          <fieldset>
            <legend className="text-xs font-bold uppercase tracking-wider text-slate">What would you like to send?</legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {KINDS.map(({ value, icon: Icon, title, text }) => (
                <label key={value} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line p-4 transition has-checked:border-teal has-checked:bg-sand-soft has-focus-visible:ring-2 has-focus-visible:ring-teal">
                  <input type="radio" name="kind" value={value} checked={publish === (value === 'review')} onChange={() => setPublish(value === 'review')} className="mt-1 size-4 shrink-0 accent-teal" />
                  <span className="min-w-0 text-sm leading-5">
                    <span className="flex items-center gap-1.5 font-bold"><Icon className="size-4 shrink-0" aria-hidden />{title}</span>
                    <span className="mt-1 block text-slate">{text}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Name" name="name" autoComplete="name" optional={!publish} hint={publish ? 'Shown with your review. A first name is fine.' : undefined} error={errors.name} />
            <TextField label="Email" name="email" type="email" autoComplete="email" optional hint="Only if you’d like a reply. Never published." error={errors.email} />
          </div>
          <ChoiceField label="Activity or location" name="experience" options={experienceOptions} optional />
          <fieldset>
            <legend className="text-xs font-bold uppercase tracking-wider text-slate">Rating {!publish && <span className="font-semibold normal-case tracking-normal">(optional)</span>}</legend>
            <div className="mt-2 flex gap-1">
              {[1, 2, 3, 4, 5].map((value) => (
                <label key={value} className="flex size-11 cursor-pointer items-center justify-center rounded-xl has-focus-visible:ring-2 has-focus-visible:ring-teal">
                  <input type="radio" name="rating" value={value} checked={rating === value} onChange={() => setRating(value)} aria-describedby={errors.rating ? 'rating-error' : undefined} className="sr-only" />
                  <Star className={`size-6 ${value <= rating ? 'fill-sand text-sand' : 'text-line'}`} aria-hidden />
                  <span className="sr-only">{value} star{value > 1 ? 's' : ''}</span>
                </label>
              ))}
            </div>
            {errors.rating && <p id="rating-error" role="alert" className="mt-1 text-xs font-semibold text-danger">{errors.rating}</p>}
          </fieldset>
          <TextAreaField label={publish ? 'Your review' : 'Your feedback'} name="message" error={errors.message} />
          {/* Keyed: a tick given for one wording must not carry over to the other. */}
          <CheckboxField key={publish ? 'review' : 'private'} name="consent" error={errors.consent}>
            {publish
              ? 'I agree that Bond Safari may store this review and show my name, rating, chosen activity or location, and words on this website after the team has read them.'
              : 'I agree that Bond Safari may store and use this feedback to review and improve its experiences.'}{' '}
            <span className="text-slate">Required.</span>
          </CheckboxField>
        </>
      )}
    </ServiceForm>
  )
}
