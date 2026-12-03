import type { TokenResponse, User } from '../types'
import { api } from './client'

export interface RegisterInput {
  email: string
  full_name: string
  password: string
}

export const authApi = {
  login: (email: string, password: string) =>
    api.post<TokenResponse>('/auth/login', { email, password }).then((r) => r.data),
  register: (data: RegisterInput) => api.post<User>('/auth/register', data).then((r) => r.data),
  me: () => api.get<User>('/auth/me').then((r) => r.data),
}
