import type { Metadata } from 'next'
import { AuthShell } from '@/components/investor/preview/auth-shell'
import { ResetPasswordForm } from '@/components/investor/preview/recovery-forms'

export const metadata: Metadata = { title: 'Choose a new password' }

export default function ResetPasswordPage() {
  return (
    <AuthShell eyebrow="Account recovery" title="Choose a new password" description="Use at least 10 characters. Your other devices are signed out once it’s changed.">
      <ResetPasswordForm />
    </AuthShell>
  )
}
