import type { Booking, BookingStatus, Page, SortOrder } from '../types'
import { api, cleanParams } from './client'

export interface BookingFilters {
  page?: number
  size?: number
  status?: BookingStatus | ''
  date_from?: string
  date_to?: string
  sort_by?: 'scheduled_at' | 'created_at'
  sort_order?: SortOrder
}

export interface BookingInput {
  service_id: number
  scheduled_at: string // ISO 8601 with timezone
  notes?: string
}

export const bookingsApi = {
  create: (data: BookingInput) => api.post<Booking>('/bookings', data).then((r) => r.data),
  listMine: (filters: BookingFilters = {}) =>
    api.get<Page<Booking>>('/bookings', { params: cleanParams(filters) }).then((r) => r.data),
  get: (id: number) => api.get<Booking>(`/bookings/${id}`).then((r) => r.data),
  cancel: (id: number) => api.post<Booking>(`/bookings/${id}/cancel`).then((r) => r.data),
}
