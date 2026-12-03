import { Link } from 'react-router'
import { adminApi } from '../../api/admin'
import { Alert, Card, EmptyState, PageHeader, PageLoader, StatusBadge } from '../../components/ui'
import { useFetch } from '../../hooks/useFetch'
import { BOOKING_STATUSES } from '../../types'
import { formatDateTime, formatPrice, statusLabel } from '../../utils/format'

function StatCard({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold text-slate-900">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </Card>
  )
}

const BAR_COLORS: Record<string, string> = {
  PENDING: 'bg-amber-400',
  CONFIRMED: 'bg-sky-500',
  IN_PROGRESS: 'bg-violet-500',
  COMPLETED: 'bg-emerald-500',
  CANCELLED: 'bg-slate-400',
}

export default function AdminDashboard() {
  const stats = useFetch(() => adminApi.stats(), [])
  const recent = useFetch(() => adminApi.listBookings({ size: 5, sort_by: 'created_at', sort_order: 'desc' }), [])

  if (stats.loading) return <PageLoader />
  if (stats.error || !stats.data) return <Alert onRetry={stats.reload}>{stats.error}</Alert>
  const s = stats.data
  const max = Math.max(1, ...Object.values(s.bookings_by_status))

  return (
    <>
      <PageHeader title="Admin dashboard" description="Overview of services and bookings." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total bookings" value={s.total_bookings} />
        <StatCard label="Awaiting confirmation" value={s.bookings_by_status.PENDING} sub="Pending bookings" />
        <StatCard label="Active services" value={s.active_services} sub={`${s.total_services} in total`} />
        <StatCard label="Customers" value={s.total_customers} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <h2 className="font-semibold text-slate-900">Bookings by status</h2>
          <ul className="mt-4 space-y-3">
            {BOOKING_STATUSES.map((st) => (
              <li key={st}>
                <Link to={`/admin/bookings?status=${st}`} className="block text-sm hover:opacity-80">
                  <div className="mb-1 flex justify-between">
                    <span className="text-slate-600">{statusLabel(st)}</span>
                    <span className="font-medium tabular-nums">{s.bookings_by_status[st]}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100">
                    <div className={`h-2 rounded-full ${BAR_COLORS[st]}`} style={{ width: `${(s.bookings_by_status[st] / max) * 100}%` }} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Latest bookings</h2>
            <Link to="/admin/bookings" className="text-sm font-medium text-indigo-600">Manage bookings →</Link>
          </div>
          {recent.loading ? (
            <PageLoader />
          ) : recent.error ? (
            <div className="mt-4"><Alert onRetry={recent.reload}>{recent.error}</Alert></div>
          ) : !recent.data?.items.length ? (
            <div className="mt-4"><EmptyState title="No bookings yet" /></div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {recent.data.items.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{b.service.name} · {b.user.full_name}</p>
                    <p className="text-slate-500">{formatDateTime(b.scheduled_at)} · {formatPrice(b.price_at_booking)}</p>
                  </div>
                  <StatusBadge status={b.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
