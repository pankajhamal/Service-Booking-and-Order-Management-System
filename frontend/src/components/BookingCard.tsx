import type { ReactNode } from 'react'
import type { Booking } from '../types'
import { formatDateTime, formatDuration, formatPrice } from '../utils/format'
import { Card, StatusBadge } from './ui'

export function BookingCard({ booking, actions }: { booking: Booking; actions?: ReactNode }) {
  return (
    <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold text-slate-900">{booking.service.name}</h3>
          <StatusBadge status={booking.status} />
        </div>
        <p className="text-sm text-slate-600">
          {formatDateTime(booking.scheduled_at)} · {formatDuration(booking.service.duration_minutes)} · {formatPrice(booking.price_at_booking)}
        </p>
        {booking.notes && <p className="truncate text-sm text-slate-500">“{booking.notes}”</p>}
        <p className="text-xs text-slate-400">Booking #{booking.id}</p>
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </Card>
  )
}
