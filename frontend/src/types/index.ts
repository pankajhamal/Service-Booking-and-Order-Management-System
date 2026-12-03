// Mirrors the backend Pydantic schemas.

export type Role = 'CUSTOMER' | 'ADMIN'

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

export const BOOKING_STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']

export type SortOrder = 'asc' | 'desc'

export interface User {
  id: number
  email: string
  full_name: string
  role: Role
  is_active: boolean
  created_at: string
}

export interface TokenResponse {
  access_token: string
  token_type: string
  expires_in: number
  user: User
}

export interface Service {
  id: number
  name: string
  description: string
  price: number
  duration_minutes: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ServiceInput {
  name: string
  description: string
  price: number
  duration_minutes: number
  is_active: boolean
}

export interface Booking {
  id: number
  status: BookingStatus
  scheduled_at: string
  notes: string | null
  price_at_booking: number
  created_at: string
  updated_at: string
  service: Pick<Service, 'id' | 'name' | 'price' | 'duration_minutes'>
  user: Pick<User, 'id' | 'email' | 'full_name'>
  allowed_transitions: BookingStatus[]
}

export interface Page<T> {
  items: T[]
  total: number
  page: number
  size: number
  pages: number
}

export interface AdminStats {
  total_bookings: number
  bookings_by_status: Record<BookingStatus, number>
  total_services: number
  active_services: number
  total_customers: number
}

export interface ApiErrorBody {
  error: {
    code: string
    message: string
    details: unknown
  }
}
