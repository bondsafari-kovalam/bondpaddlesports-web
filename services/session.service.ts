import { api } from '@/lib/api/client'
import { endpoints } from '@/lib/api/endpoints'
import type { ApiPaged, ApiSuccess } from '@/types/api'
import type { ApiSession, SessionQuery } from '@/types/session'

/**
 * Public bookable sessions: GET /sessions and GET /sessions/{id}.
 * The API lists only sessions guests can book right now (open, in the future, priced, with seats), ordered by start time.
 */
export const sessionService = {
  list: async (query: SessionQuery = {}) => {
    const { data } = await api.get<ApiPaged<ApiSession>>(endpoints.sessions.list(), { params: query })
    return { items: data.data, pagination: data.meta.pagination }
  },

  getById: async (id: string) => {
    const { data } = await api.get<ApiSuccess<ApiSession>>(endpoints.sessions.detail(id))
    return data.data
  },
}
