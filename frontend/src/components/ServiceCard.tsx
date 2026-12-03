import { Link } from 'react-router'
import type { Service } from '../types'
import { formatDuration, formatPrice } from '../utils/format'
import { Card } from './ui'

export function ServiceCard({ service }: { service: Service }) {
  return (
    <Link to={`/services/${service.id}`} className="group block focus-visible:outline-none">
      <Card className="flex h-full flex-col p-5 transition group-hover:shadow-md group-hover:ring-indigo-300 group-focus-visible:ring-2 group-focus-visible:ring-indigo-500">
        <h3 className="font-semibold text-slate-900 group-hover:text-indigo-700">{service.name}</h3>
        <p className="mt-2 line-clamp-3 flex-1 text-sm text-slate-500">{service.description || 'No description.'}</p>
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-lg font-semibold text-slate-900">{formatPrice(service.price)}</span>
          <span className="text-slate-500">{formatDuration(service.duration_minutes)}</span>
        </div>
      </Card>
    </Link>
  )
}
