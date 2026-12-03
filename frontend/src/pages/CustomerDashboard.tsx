import { Link } from 'react-router'
import { bookingsApi } from '../api/bookings'
import { servicesApi } from '../api/services'
import { BookingCard } from '../components/BookingCard'
import { ServiceCard } from '../components/ServiceCard'
import { Alert, EmptyState, PageHeader, PageLoader } from '../components/ui'
import { useAuth } from '../context/auth-context'
import { useFetch } from '../hooks/useFetch'
import { toLocalDateInput } from '../utils/format'

export default function CustomerDashboard() {
  const { user } = useAuth()

  const upcoming = useFetch(
    () =>
      bookingsApi
        .listMine({ date_from: toLocalDateInput(new Date()), sort_by: 'scheduled_at', sort_order: 'asc', size: 20 })
        .then((p) => p.items.filter((b) => ['PENDING', 'CONFIRMED', 'IN_PROGRESS'].includes(b.status)).slice(0, 3)),
    [],
  )
  const services = useFetch(() => servicesApi.list({ size: 3, sort_by: 'created_at', sort_order: 'desc' }), [])

  return (
    <>
      <PageHeader title={`Welcome, ${user?.full_name.split(' ')[0]}`} description="Here's what's coming up." />

      <section className="mb-10">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Upcoming bookings</h2>
          <Link to="/my-bookings" className="text-sm font-medium text-indigo-600">View all →</Link>
        </div>
        {upcoming.loading ? (
          <PageLoader />
        ) : upcoming.error ? (
          <Alert onRetry={upcoming.reload}>{upcoming.error}</Alert>
        ) : !upcoming.data?.length ? (
          <EmptyState title="No upcoming bookings" description="Book a service to see it here." action={<Link to="/services" className="text-sm font-medium text-indigo-600">Browse services →</Link>} />
        ) : (
          <div className="space-y-3">
            {upcoming.data.map((b) => <BookingCard key={b.id} booking={b} />)}
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Latest services</h2>
          <Link to="/services" className="text-sm font-medium text-indigo-600">See all →</Link>
        </div>
        {services.loading ? (
          <PageLoader />
        ) : services.error ? (
          <Alert onRetry={services.reload}>{services.error}</Alert>
        ) : !services.data?.items.length ? (
          <EmptyState title="No services available yet" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.data.items.map((s) => <ServiceCard key={s.id} service={s} />)}
          </div>
        )}
      </section>
    </>
  )
}
