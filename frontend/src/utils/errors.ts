import { isAxiosError } from 'axios'
import type { ApiErrorBody } from '../types'

interface FieldError {
  field: string
  message: string
}

/** Turn any thrown error into a message a user can read. */
export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (isAxiosError<ApiErrorBody>(error)) {
    if (!error.response) return 'Cannot reach the server. Check your connection and try again.'
    const body = error.response.data?.error
    if (body?.code === 'validation_error' && Array.isArray(body.details) && body.details.length) {
      return (body.details as FieldError[])
        .map((d) => (d.field && d.field !== 'query' ? `${d.field}: ${d.message}` : d.message))
        .join('. ')
    }
    if (body?.message) return body.message
  }
  return fallback
}

export function getErrorStatus(error: unknown): number | undefined {
  return isAxiosError(error) ? error.response?.status : undefined
}
