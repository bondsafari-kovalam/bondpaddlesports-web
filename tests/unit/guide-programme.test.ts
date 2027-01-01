import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { careerProgrammes, getCourse } from '@/lib/academy'
import { toCourse } from '@/lib/mappers/academy.mapper'
import type { ApiAcademyCourse, ApiCourseDetails } from '@/types/academy'

const programme = (details: ApiCourseDetails) =>
  toCourse({
    slug: 'bond-paddle-guide-programme', name: 'Bond Paddle Guide Programme', level: 'programme', discipline: null, summary: 'S', description: null,
    price: null, depositAmount: null, currency: 'INR', status: 'launching_soon', availabilityNote: null, isProfessional: true, isFeatured: false,
    groupEnrolment: false, enquiryHref: '/academy/careers', details, metaTitle: null, metaDescription: null, category: { slug: 'programmes', name: 'Programmes' },
  } satisfies ApiAcademyCourse)

describe('guide programme from the admin panel', () => {
  it('keeps every outcome and placement in order, without pasted list marks', () => {
    const course = programme({ learningOutcomes: ['- Lead a group', '• Plan a route', 'Non-stop rescue drills'], placementOpportunities: ['* Mentoring days'] })
    assert.deepEqual(course.learningOutcomes, ['Lead a group', 'Plan a route', 'Non-stop rescue drills'])
    assert.deepEqual(course.placementOpportunities, ['Mentoring days'])
  })

  it('has neither list when the admin (or an older API) sends none, so the sections are hidden', () => {
    assert.ok(!programme({}).learningOutcomes?.length)
    assert.ok(!programme({ placementOpportunities: [] }).placementOpportunities?.length)
  })

  it('lists every course whose enquiry page is Careers, and no other programme', () => {
    const base = programme({})
    const list = [base, { ...base, slug: 'river-guide', enquiryHref: '/academy/careers/' }, { ...base, slug: 'schools', enquiryHref: '/academy/schools' }, { ...base, slug: 'paddle-start', enquiryHref: undefined }]
    assert.deepEqual(careerProgrammes(list).map(({ slug }) => slug), ['bond-paddle-guide-programme', 'river-guide'])
  })

  it('has no built-in copy that could stand in for an unpublished programme', () => {
    assert.equal(getCourse('bond-paddle-guide-programme'), undefined)
  })
})
