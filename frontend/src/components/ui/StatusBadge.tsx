import type { BookingStatus } from '../../types'
import { statusLabel } from '../../utils/format'

const colors: Record<BookingStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  CONFIRMED: 'bg-sky-50 text-sky-800 ring-sky-600/20',
  IN_PROGRESS: 'bg-violet-50 text-violet-800 ring-violet-600/20',
  COMPLETED: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  CANCELLED: 'bg-slate-100 text-slate-600 ring-slate-500/20',
}

export function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${colors[status]}`}>
      {statusLabel(status)}
    </span>
  )
}

export function ActiveBadge({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
        active ? 'bg-emerald-50 text-emerald-800 ring-emerald-600/20' : 'bg-slate-100 text-slate-600 ring-slate-500/20'
      }`}
    >
      {active ? 'Active' : 'Inactive'}
    </span>
  )
}
