import { redirect } from 'next/navigation'

/** Schools moved to the Activities page; old links and bookmarks still arrive there. */
export default function SchoolsPage() {
  redirect('/activities#schools')
}
