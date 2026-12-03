import type { Metadata } from 'next'
import { AuthShell } from '@/components/investor/preview/auth-shell'
import { ForgotPasswordForm } from '@/components/investor/preview/recovery-forms'

export const metadata: Metadata = { title: 'Forgot password' }

export default function ForgotPasswordPage() {
  return (
    <AuthShell eyebrow="Account recovery" title="Forgot your password?" description="Enter the e-mail address you sign in with and we’ll send you a secure link to choose a new password.">
      <ForgotPasswordForm />
    </AuthShell>
  )
}
