import type { Role } from '../types'

export const homePath = (role: Role) => (role === 'ADMIN' ? '/admin' : '/dashboard')

/** Where to go after logging in: the page that asked for login, if this role may open it. */
export function postLoginPath(role: Role, from?: string) {
  if (!from) return homePath(role)
  const isAdminPage = from.startsWith('/admin')
  return isAdminPage === (role === 'ADMIN') ? from : homePath(role)
}
