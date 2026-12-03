import { Link } from 'react-router'
import { EmptyState } from '../components/ui'

export default function NotFoundPage() {
  return <EmptyState title="Page not found" description="The page you're looking for doesn't exist." action={<Link to="/" className="text-sm font-medium text-indigo-600">Go home →</Link>} />
}
