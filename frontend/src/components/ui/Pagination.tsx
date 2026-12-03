import { Button } from './Button'

interface PaginationProps {
  page: number
  pages: number
  total: number
  onChange: (page: number) => void
}

export function Pagination({ page, pages, total, onChange }: PaginationProps) {
  if (pages <= 1) return null
  return (
    <nav className="flex items-center justify-between pt-4 text-sm" aria-label="Pagination">
      <p className="text-slate-500">
        Page <span className="font-medium text-slate-700">{page}</span> of {pages} · {total} results
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Previous
        </Button>
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  )
}
