import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { adminApi } from '../../api/admin'
import { Alert, Button, Card, EmptyState, Input, Modal, PageHeader, PageLoader, Pagination, Select, StatusBadge } from '../../components/ui'
import { useFetch } from '../../hooks/useFetch'
import { BOOKING_STATUSES, type Booking, type BookingStatus, type SortOrder } from '../../types'
import { getErrorMessage } from '../../utils/errors'
import { formatDateTime, formatDuration, formatPrice, statusLabel } from '../../utils/format'

export default function AdminBookingsPage() {
  // Filters live in the URL so they survive refresh and can be linked to (e.g. from the dashboard).
  const [params, setParams] = useSearchParams()
  const status = (params.get('status') ?? '') as BookingStatus | ''
  const dateFrom = params.get('date_from') ?? ''
  const dateTo = params.get('date_to') ?? ''
  const sortOrder = (params.get('sort_order') ?? 'desc') as SortOrder
  const page = Number(params.get('page') ?? 1)

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }

  const dateError = dateFrom && dateTo && dateFrom > dateTo ? '“From” date must be before “To” date' : null
  const [selected, setSelected] = useState<Booking | null>(null)

  const { data, loading, error, reload } = useFetch(
    () =>
      dateError
        ? Promise.resolve(null)
        : adminApi.listBookings({ page, size: 10, status, date_from: dateFrom, date_to: dateTo, sort_by: 'scheduled_at', sort_order: sortOrder }),
    [page, status, dateFrom, dateTo, sortOrder, dateError],
  )

  const hasFilters = status || dateFrom || dateTo

  return (
    <>
      <PageHeader title="Manage bookings" description="Review customer bookings and move them through their lifecycle." />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Select id="status" label="Status" value={status} onChange={(e) => setFilter('status', e.target.value)}>
          <option value="">All statuses</option>
          {BOOKING_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
        </Select>
        <Input id="date_from" label="From" type="date" value={dateFrom} onChange={(e) => setFilter('date_from', e.target.value)} />
        <Input id="date_to" label="To" type="date" value={dateTo} onChange={(e) => setFilter('date_to', e.target.value)} />
        <Select id="sort" label="Scheduled" value={sortOrder} onChange={(e) => setFilter('sort_order', e.target.value)}>
          <option value="desc">Latest first</option>
          <option value="asc">Earliest first</option>
        </Select>
        <div className="flex items-end">
          {hasFilters && <Button variant="ghost" onClick={() => setParams({})}>Clear filters</Button>}
        </div>
      </div>

      {dateError ? (
        <Alert type="info">{dateError}</Alert>
      ) : loading ? (
        <PageLoader />
      ) : error ? (
        <Alert onRetry={reload}>{error}</Alert>
      ) : !data || data.items.length === 0 ? (
        <EmptyState title={hasFilters ? 'No bookings match these filters' : 'No bookings yet'} />
      ) : (
        <>
          <Card className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Scheduled</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 text-slate-500">{b.id}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{b.user.full_name}</p>
                      <p className="text-slate-500">{b.user.email}</p>
                    </td>
                    <td className="px-4 py-3">{b.service.name}</td>
                    <td className="whitespace-nowrap px-4 py-3">{formatDateTime(b.scheduled_at)}</td>
                    <td className="whitespace-nowrap px-4 py-3">{formatPrice(b.price_at_booking)}</td>
                    <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="secondary" onClick={() => setSelected(b)}>Manage</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={(p) => setFilter('page', String(p))} />
        </>
      )}

      <Modal open={selected !== null} title={`Booking #${selected?.id}`} onClose={() => setSelected(null)}>
        {selected && (
          <BookingDetail
            bookingId={selected.id}
            onUpdated={(b) => {
              setSelected(b)
              reload()
            }}
          />
        )}
      </Modal>
    </>
  )
}

function BookingDetail({ bookingId, onUpdated }: { bookingId: number; onUpdated: (b: Booking) => void }) {
  // Load fresh details: another admin may have changed the status since the list was fetched.
  const { data: booking, loading, error, reload, setData } = useFetch(() => adminApi.getBooking(bookingId), [bookingId])
  const [choice, setChoice] = useState<BookingStatus | ''>('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  if (loading) return <PageLoader />
  if (error || !booking) return <Alert onRetry={reload}>{error}</Alert>

  // Default to the first allowed status; drop a choice that is no longer allowed.
  const next = choice && booking.allowed_transitions.includes(choice) ? choice : (booking.allowed_transitions[0] ?? '')

  const save = async () => {
    if (!next) return
    setSaving(true)
    setMessage(null)
    try {
      const updated = await adminApi.updateBookingStatus(booking.id, next)
      setData(updated)
      onUpdated(updated)
      setMessage({ type: 'success', text: `Status changed to ${statusLabel(updated.status)}.` })
    } catch (err) {
      setMessage({ type: 'error', text: getErrorMessage(err) })
      reload() // show the current status if it changed underneath us
    } finally {
      setSaving(false)
    }
  }

  const rows: [string, ReactNode][] = [
    ['Status', <StatusBadge key="status" status={booking.status} />],
    ['Customer', <>{booking.user.full_name}<br /><span className="text-slate-500">{booking.user.email}</span></>],
    ['Service', `${booking.service.name} (${formatDuration(booking.service.duration_minutes)})`],
    ['Scheduled', formatDateTime(booking.scheduled_at)],
    ['Price', formatPrice(booking.price_at_booking)],
    ['Notes', booking.notes || <span className="text-slate-400">None</span>],
    ['Created', formatDateTime(booking.created_at)],
    ['Last updated', formatDateTime(booking.updated_at)],
  ]

  return (
    <div className="space-y-5">
      {message && <Alert type={message.type}>{message.text}</Alert>}
      <dl className="divide-y divide-slate-100 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-3 gap-4 py-2">
            <dt className="text-slate-500">{label}</dt>
            <dd className="col-span-2 whitespace-pre-line text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="rounded-md bg-slate-50 p-4">
        {booking.allowed_transitions.length === 0 ? (
          <p className="text-sm text-slate-600">This booking is {statusLabel(booking.status).toLowerCase()}. Its status can no longer change.</p>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Select id="next_status" label="Move to" value={next} onChange={(e) => setChoice(e.target.value as BookingStatus)}>
                {booking.allowed_transitions.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
              </Select>
            </div>
            <Button onClick={save} loading={saving} variant={next === 'CANCELLED' ? 'danger' : 'primary'}>
              Update status
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
