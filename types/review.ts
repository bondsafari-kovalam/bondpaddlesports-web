/** GET /reviews — one published guest review (bondpaddlesports-backend/src/modules/reviews/reviews.dto.ts, PublicReviewDto). */
export type ApiReview = {
  id: string
  displayName: string
  /** Activity or location the guest chose. */
  experience: string | null
  /** Whole stars, 1 to 5. */
  rating: number
  text: string
  /** ISO date and time. */
  submittedAt: string
}

/** POST /reviews. Strict: blank optional fields must be left out. */
export type ReviewBody = {
  /** Shown with the review (max 120). */
  name: string
  /** Never published. */
  email?: string
  experience?: string
  rating: number
  /** 1 to 2,000 characters. */
  text: string
  /** Permission to publish the name, rating and text. */
  publishConsent: true
  website?: string
}
