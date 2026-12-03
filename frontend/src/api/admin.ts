import type { AdminStats, Booking, BookingStatus, Page, Role, User } from '../types'
import type { BookingFilters } from './bookings'
import { api, cleanParams } from './client'

export interface AdminBookingFilters extends BookingFilters {
  user_id?: number
  service_id?: number
}

export const adminApi = {
  stats: () => api.get<AdminStats>('/admin/stats').then((r) => r.data),
  listBookings: (filters: AdminBookingFilters = {}) =>
    api.get<Page<Booking>>('/admin/bookings', { params: cleanParams(filters) }).then((r) => r.data),
  getBooking: (id: number) => api.get<Booking>(`/admin/bookings/${id}`).then((r) => r.data),
  updateBookingStatus: (id: number, status: BookingStatus) =>
    api.patch<Booking>(`/admin/bookings/${id}/status`, { status }).then((r) => r.data),
  listUsers: (filters: { page?: number; size?: number; role?: Role | ''; search?: string } = {}) =>
    api.get<Page<User>>('/admin/users', { params: cleanParams(filters) }).then((r) => r.data),
}
