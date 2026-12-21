import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { toCourse } from '@/lib/mappers/academy.mapper'
import type { ApiAcademyCourse } from '@/types/academy'

const apiCourse = (extra: Partial<ApiAcademyCourse> = {}): ApiAcademyCourse => ({
  slug: 'paddle-start',
  name: 'Paddle Start',
  level: 'personal_award',
  discipline: null,
  summary: 'A first step.',
  description: null,
  price: '1200.00',
  depositAmount: null,
  currency: 'INR',
  status: 'enrolment_open',
  availabilityNote: null,
  isProfessional: false,
  isFeatured: false,
  groupEnrolment: false,
  enquiryHref: null,
  details: {},
  metaTitle: null,
  metaDescription: null,
  category: { slug: 'start-paddling', name: 'Start Paddling' },
  ...extra,
})

describe('course cover image from the admin panel', () => {
  it('uses the uploaded cover with its alt text', () => {
    const course = toCourse(
      apiCourse({ coverImage: { url: 'https://bucket.s3.ap-south-1.amazonaws.com/courses/a.webp?sig=1', alt: 'Kayaks at dawn', width: 1600, height: 900 } }),
    )
    assert.deepEqual(course.cover, { src: 'https://bucket.s3.ap-south-1.amazonaws.com/courses/a.webp?sig=1', alt: 'Kayaks at dawn' })
  })

  it('falls back to the course name for an empty alt text', () => {
    const course = toCourse(apiCourse({ coverImage: { url: 'https://x.s3.ap-south-1.amazonaws.com/c.png', alt: '  ', width: 1, height: 1 } }))
    assert.equal(course.cover?.alt, 'Paddle Start')
  })

  it('has no cover when the API sends none (or an older API omits the field)', () => {
    assert.equal(toCourse(apiCourse({ coverImage: null })).cover, undefined)
    assert.equal(toCourse(apiCourse()).cover, undefined)
  })

  it('a group-enrolment or enquiry-link course is shown as enquiry-only, as the API refuses online enrolment', () => {
    assert.equal(toCourse(apiCourse()).status, 'enrolment-open')
    assert.equal(toCourse(apiCourse({ groupEnrolment: true })).status, 'enquiry')
    assert.equal(toCourse(apiCourse({ enquiryHref: '/academy/schools' })).status, 'enquiry')
    assert.equal(toCourse(apiCourse({ groupEnrolment: true, status: 'launching_soon' })).status, 'launching-soon')
  })
})
