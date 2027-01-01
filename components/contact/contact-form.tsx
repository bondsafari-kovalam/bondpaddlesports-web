'use client'

import { useEffect, useState } from 'react'
import { CheckboxField, ServiceForm, SpamTrap, TextAreaField, TextField, isEmail } from '@/components/academy/form-kit'
import { SelectMenu } from '@/components/ui/select-menu'
import { CONTACT_ENQUIRY_TYPES, NEEDS_BOOKING_REFERENCE, submitContactEnquiry, type ContactEnquiryType } from '@/lib/contact'
import { isE164Phone } from '@/lib/phone'

/** `locations`: names from the admin panel, for "Preferred location". */
export function ContactForm({ locations }: { locations: string[] }) {
  const [type, setType] = useState('')
  const [location, setLocation] = useState('')
  const needsReference = NEEDS_BOOKING_REFERENCE.includes(type as ContactEnquiryType)

  // Other pages can link to /contact?type=Membership to preselect the enquiry type.
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('type')
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read after mount (window, storage, URL or today’s date) so server and browser render the same HTML
    if (requested && (CONTACT_ENQUIRY_TYPES as readonly string[]).includes(requested)) setType(requested)
  }, [])

  return (
    <ServiceForm
      submitLabel="Send message"
      savedMessage="Thank you. We’ve received your message and our team will get back to you."
      validate={(data) => {
        const value = (key: string) => String(data.get(key) ?? '').trim()
        const e: Record<string, string> = {}
        if (!value('name')) e.name = 'Enter your name.'
        else if (value('name').length > 120) e.name = 'Keep your name under 120 characters.'
        if (!isEmail(value('email'))) e.email = 'Enter a valid email address.'
        if (value('phone') && !isE164Phone(value('phone'))) e.phone = 'Enter a valid phone number, with the country code if outside India.'
        if (!value('type')) e.type = 'Choose what your message is about.'
        if (value('bookingReference').length > 40) e.bookingReference = 'Check the booking reference.'
        if (!value('message')) e.message = 'Tell us how we can help.'
        else if (value('message').length > 5000) e.message = 'Keep your message under 5,000 characters.'
        if (!data.get('consent')) e.consent = 'Please agree so we can use your details to reply.'
        return e
      }}
      submit={(data) => submitContactEnquiry(Object.fromEntries(data.entries()))}
    >
      {(errors) => (
        <>
          <SpamTrap />
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
            <TextField label="Name" name="name" autoComplete="name" error={errors.name} />
            <TextField label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
            <TextField label="Phone" name="phone" type="tel" autoComplete="tel" optional error={errors.phone} />
            <SelectMenu variant="field" label="What is it about?" name="type" value={type} onChange={setType} error={errors.type} options={[{ value: '', label: 'Select…' }, ...CONTACT_ENQUIRY_TYPES.map((item) => ({ value: item, label: item }))]} />
          </div>
          {needsReference
            ? <TextField label="Booking reference" name="bookingReference" optional placeholder="BPS-XXXXX-XXXXX" hint="It’s in your booking confirmation." error={errors.bookingReference} />
            : locations.length > 1 && <SelectMenu variant="field" label="Location" name="location" optional value={location} onChange={setLocation} options={[{ value: '', label: 'Any location' }, ...locations.map((item) => ({ value: item, label: item }))]} />}
          <TextAreaField label="Message" name="message" placeholder="How can we help?" error={errors.message} />
          <div className="pt-1">
            <CheckboxField name="consent" error={errors.consent}>Use my details to reply to this message. <span className="text-slate">Required.</span></CheckboxField>
            <CheckboxField name="marketing">Send me occasional news and offers. <span className="text-slate">Optional.</span></CheckboxField>
          </div>
        </>
      )}
    </ServiceForm>
  )
}
