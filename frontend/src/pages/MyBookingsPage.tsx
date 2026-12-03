import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { bookingsApi } from '../api/bookings'
import { BookingCard } from '../components/BookingCard'
import { Alert, Button, ConfirmDialog, EmptyState, PageHeader, PageLoader, Pagination } from '../components/ui'
import { useFetch } from '../hooks/useFetch'
import { BOOKING_STATUSES, type Booking, type BookingStatus } from '../types'
import { getErrorMessage } from '../utils/errors'
import { formatDateTime, statusLabel } from '../utils/format'

const CANCELLABLE: BookingStatus[] = ['PENDING', 'CONFIRMED']

export default function MyBookingsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [status, setStatus] = useState<BookingStatus | ''>('')
  const [page, setPage] = useState(1)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(() => {
    const success = (location.state as { success?: string } | null)?.success
    return success ? { type: 'success', text: success } : null
  })
  const [toCancel, setToCancel] = useState<Booking | null>(null)
  const [cancelling, setCancelling] = useState(false)

  const { data, loading, error, reload } = useFetch(() => bookingsApi.listMine({ page, size: 10, status }), [page, status])

  const dismissMessage = () => {
    setMessage(null)
    navigate(location.pathname, { replace: true, state: null }) // don't show it again on refresh
  }

  const confirmCancel = async () => {
    if (!toCancel) return
    setCancelling(true)
    try {
      await bookingsApi.cancel(toCancel.id)
      setMessage({ type: 'success', text: `Booking #${toCancel.id} was cancelled.` })
      reload()
    } catch (err) {
      setMessage({ type: 'error', text: getErrorMessage(err) })
    } finally {
      setCancelling(false)
      setToCancel(null)
    }
  }

  const tabs: (BookingStatus | '')[] = ['', ...BOOKING_STATUSES]

  return (
    <>
      <PageHeader title="My bookings" description="Track and manage your service bookings." actions={<Link to="/services" className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">New booking</Link>} />

      <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Filter by status">
        {tabs.map((t) => (
          <button
            key={t || 'all'}
            role="tab"
            aria-selected={status === t}
            onClick={() => {
              setStatus(t)
              setPage(1)
            }}
            className={`whitespace-nowrap rounded-full px-3 py-1 text-sm font-medium ${status === t ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}
          >
            {t ? statusLabel(t) : 'All'}
          </button>
        ))}
      </div>

      {message && (
        <div className="mb-4">
          <Alert type={message.type} onClose={dismissMessage}>{message.text}</Alert>
        </div>
      )}

      {loading ? (
        <PageLoader />
      ) : error ? (
        <Alert onRetry={reload}>{error}</Alert>
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title={status ? `No ${statusLabel(status).toLowerCase()} bookings` : 'You have no bookings yet'}
          description={status ? 'Try another status filter.' : 'Find a service and book your first appointment.'}
          action={!status && <Link to="/services" className="text-sm font-medium text-indigo-600">Browse services →</Link>}
        />
      ) : (
        <>
          <div className="space-y-3">
            {data.items.map((b) => (
              <BookingCard
                key={b.id}
                booking={b}
                actions={CANCELLABLE.includes(b.status) && (
                  <Button variant="secondary" size="sm" onClick={() => setToCancel(b)}>
                    Cancel
                  </Button>
                )}
              />
            ))}
          </div>
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>
      )}

      <ConfirmDialog
        open={toCancel !== null}
        title="Cancel booking?"
        message={toCancel ? `Cancel ${toCancel.service.name} on ${formatDateTime(toCancel.scheduled_at)}? This cannot be undone.` : ''}
        confirmLabel="Cancel booking"
        loading={cancelling}
        onConfirm={confirmCancel}
        onCancel={() => setToCancel(null)}
      />
    </>
  )
}
