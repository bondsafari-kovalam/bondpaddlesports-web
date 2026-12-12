import { cache } from 'react'
import { ApiError, api } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import type { ApiPaged, ApiSuccess } from '@/types/api'
import type { LocationDetail, LocationOffering, LocationQuery, LocationSummary } from '@/types/location'

const paths = endpoints.locations

/** Largest page the API serves; enough for every location on one request. */
const ALL = 100

/** Public locations: GET /locations, GET /locations/{slug}, GET /locations/{slug}/activities. */
export const locationService = {
  list: async (query: LocationQuery = {}) => {
    const { data } = await api.get<ApiPaged<LocationSummary>>(paths.list(), { params: query })
    return { items: data.data, pagination: data.meta.pagination }
  },

  /** Every published location, for pages that link to all of them. */
  listAll: async () => (await locationService.list({ limit: ALL })).items,

  /** The /locations directory: every published location in the Admin Panel's recommended order. */
  listDirectory: async () => (await locationService.list({ page: 1, limit: ALL, sort: 'recommended', order: 'asc' })).items,

  getBySlug: async (slug: string) => {
    const { data } = await api.get<ApiSuccess<LocationDetail>>(paths.detail(slug))
    return data.data
  },

  /** Activities offered at a location, with that location's price and duration. */
  getActivities: async (slug: string) => {
    const { data } = await api.get<ApiSuccess<LocationOffering[]>>(paths.activities(slug))
    return data.data
  },
}

/**
 * GET /locations/{slug} once per request, shared by generateMetadata and the page.
 * Resolves to null when the API says the location doesn't exist; other failures throw.
 */
export const getLocationDetail = cache(async (slug: string) => {
  try {
    return await locationService.getBySlug(slug)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
})
