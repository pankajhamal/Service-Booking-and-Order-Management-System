import type { Page, Service, ServiceInput, SortOrder } from '../types'
import { api, cleanParams } from './client'

export interface ServiceFilters {
  page?: number
  size?: number
  search?: string
  min_price?: number | ''
  max_price?: number | ''
  include_inactive?: boolean
  sort_by?: 'name' | 'price' | 'created_at'
  sort_order?: SortOrder
}

export const servicesApi = {
  list: (filters: ServiceFilters = {}) =>
    api.get<Page<Service>>('/services', { params: cleanParams(filters) }).then((r) => r.data),
  get: (id: number) => api.get<Service>(`/services/${id}`).then((r) => r.data),
  create: (data: ServiceInput) => api.post<Service>('/services', data).then((r) => r.data),
  update: (id: number, data: Partial<ServiceInput>) =>
    api.patch<Service>(`/services/${id}`, data).then((r) => r.data),
  deactivate: (id: number) => api.delete(`/services/${id}`),
}
