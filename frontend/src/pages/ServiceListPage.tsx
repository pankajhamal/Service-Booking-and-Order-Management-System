import { useState } from 'react'
import { servicesApi, type ServiceFilters } from '../api/services'
import { ServiceCard } from '../components/ServiceCard'
import { Alert, Button, EmptyState, Input, PageHeader, PageLoader, Pagination, Select } from '../components/ui'
import { useDebounce } from '../hooks/useDebounce'
import { useFetch } from '../hooks/useFetch'

const SORTS: Record<string, Pick<ServiceFilters, 'sort_by' | 'sort_order'> & { label: string }> = {
  'name-asc': { sort_by: 'name', sort_order: 'asc', label: 'Name (A–Z)' },
  'price-asc': { sort_by: 'price', sort_order: 'asc', label: 'Price: low to high' },
  'price-desc': { sort_by: 'price', sort_order: 'desc', label: 'Price: high to low' },
  'created_at-desc': { sort_by: 'created_at', sort_order: 'desc', label: 'Newest' },
}

export default function ServiceListPage() {
  const [search, setSearch] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [sort, setSort] = useState('name-asc')
  const [page, setPage] = useState(1)

  // Debounce primitives (not an object) so typing doesn't fire a request per keystroke.
  const filters = {
    search: useDebounce(search, 350),
    minPrice: useDebounce(minPrice, 350),
    maxPrice: useDebounce(maxPrice, 350),
  }
  const priceError =
    filters.minPrice && filters.maxPrice && Number(filters.minPrice) > Number(filters.maxPrice)
      ? 'Minimum price cannot be higher than maximum price'
      : null

  const { data, loading, error, reload } = useFetch(
    () =>
      priceError
        ? Promise.resolve(null)
        : servicesApi.list({
            page,
            size: 9,
            search: filters.search.trim(),
            min_price: filters.minPrice === '' ? '' : Number(filters.minPrice),
            max_price: filters.maxPrice === '' ? '' : Number(filters.maxPrice),
            sort_by: SORTS[sort].sort_by,
            sort_order: SORTS[sort].sort_order,
          }),
    [page, filters.search, filters.minPrice, filters.maxPrice, sort, priceError],
  )

  // Any filter change goes back to page 1.
  const update = (setter: (v: string) => void) => (v: string) => {
    setter(v)
    setPage(1)
  }
  const hasFilters = search || minPrice || maxPrice
  const clearFilters = () => {
    setSearch('')
    setMinPrice('')
    setMaxPrice('')
    setPage(1)
  }

  return (
    <>
      <PageHeader title="Services" description="Browse our services and book a time that suits you." />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input id="search" type="search" placeholder="Search services…" aria-label="Search services" value={search} onChange={(e) => update(setSearch)(e.target.value)} />
        <Input id="min_price" type="number" min={0} placeholder="Min price" aria-label="Minimum price" value={minPrice} onChange={(e) => update(setMinPrice)(e.target.value)} />
        <Input id="max_price" type="number" min={0} placeholder="Max price" aria-label="Maximum price" value={maxPrice} onChange={(e) => update(setMaxPrice)(e.target.value)} />
        <Select id="sort" aria-label="Sort by" value={sort} onChange={(e) => update(setSort)(e.target.value)}>
          {Object.entries(SORTS).map(([key, s]) => (
            <option key={key} value={key}>
              {s.label}
            </option>
          ))}
        </Select>
      </div>

      {priceError ? (
        <Alert type="info">{priceError}</Alert>
      ) : loading ? (
        <PageLoader />
      ) : error ? (
        <Alert onRetry={reload}>{error}</Alert>
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title={hasFilters ? 'No services match your filters' : 'No services available yet'}
          description={hasFilters ? 'Try a different search or price range.' : 'Please check back later.'}
          action={hasFilters && <Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((s) => (
              <ServiceCard key={s.id} service={s} />
            ))}
          </div>
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>
      )}
    </>
  )
}
