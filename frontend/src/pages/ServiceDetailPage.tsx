import { Link, useParams } from 'react-router'
import { servicesApi } from '../api/services'
import { Alert, Card, EmptyState, PageLoader } from '../components/ui'
import { useAuth } from '../context/auth-context'
import { useFetch } from '../hooks/useFetch'
import { formatDuration, formatPrice } from '../utils/format'

export default function ServiceDetailPage() {
  const id = Number(useParams().id)
  const { user, isAdmin } = useAuth()
  const { data: service, loading, error, status, reload } = useFetch(() => servicesApi.get(id), [id])

  if (loading) return <PageLoader />
  if (status === 404 || Number.isNaN(id))
    return <EmptyState title="Service not found" description="It may have been removed or is no longer available." action={<Link className="text-sm font-medium text-indigo-600" to="/services">← Back to services</Link>} />
  if (error || !service) return <Alert onRetry={reload}>{error}</Alert>

  const bookPath = `/services/${service.id}/book`

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/services" className="text-sm font-medium text-indigo-600 hover:text-indigo-500">
        ← All services
      </Link>
      <Card className="mt-4 p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{service.name}</h1>
            {!service.is_active && <p className="mt-1 text-sm font-medium text-amber-700">This service is inactive (visible to admins only).</p>}
          </div>
          <div className="text-left sm:text-right">
            <p className="text-3xl font-bold text-slate-900">{formatPrice(service.price)}</p>
            <p className="text-sm text-slate-500">{formatDuration(service.duration_minutes)}</p>
          </div>
        </div>
        <p className="mt-6 whitespace-pre-line text-slate-600">{service.description || 'No description provided.'}</p>
        <div className="mt-8 border-t border-slate-100 pt-6">
          {isAdmin ? (
            <Link to="/admin/services" className="text-sm font-medium text-indigo-600">
              Manage this service →
            </Link>
          ) : (
            <Link
              to={user ? bookPath : '/login'}
              state={user ? undefined : { from: bookPath }}
              className="inline-flex rounded-md bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
              {user ? 'Book this service' : 'Log in to book'}
            </Link>
          )}
        </div>
      </Card>
    </div>
  )
}
