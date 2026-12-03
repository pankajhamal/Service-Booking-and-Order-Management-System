import { useState } from 'react'
import { servicesApi } from '../../api/services'
import { ActiveBadge, Alert, Button, Card, ConfirmDialog, EmptyState, Input, Modal, PageHeader, PageLoader, Pagination } from '../../components/ui'
import { useDebounce } from '../../hooks/useDebounce'
import { useFetch } from '../../hooks/useFetch'
import type { Service, ServiceInput } from '../../types'
import { getErrorMessage } from '../../utils/errors'
import { formatDuration, formatPrice } from '../../utils/format'
import { ServiceForm } from './ServiceForm'

type FormState = { mode: 'create' } | { mode: 'edit'; service: Service } | null

export default function AdminServicesPage() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(search, 350)
  const [form, setForm] = useState<FormState>(null)
  const [toDeactivate, setToDeactivate] = useState<Service | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const { data, loading, error, reload } = useFetch(
    () => servicesApi.list({ page, size: 10, search: debouncedSearch.trim(), include_inactive: true, sort_by: 'name' }),
    [page, debouncedSearch],
  )

  const handleSave = async (input: ServiceInput) => {
    if (form?.mode === 'edit') {
      await servicesApi.update(form.service.id, input)
      setMessage({ type: 'success', text: `“${input.name}” was updated.` })
    } else {
      await servicesApi.create(input)
      setMessage({ type: 'success', text: `“${input.name}” was created.` })
    }
    setForm(null)
    reload()
  }

  const run = async (service: Service, action: () => Promise<unknown>, text: string) => {
    setBusyId(service.id)
    try {
      await action()
      setMessage({ type: 'success', text })
      reload()
    } catch (err) {
      setMessage({ type: 'error', text: getErrorMessage(err) })
    } finally {
      setBusyId(null)
    }
  }

  const deactivate = async () => {
    if (!toDeactivate) return
    const s = toDeactivate
    setToDeactivate(null)
    await run(s, () => servicesApi.deactivate(s.id), `“${s.name}” was deactivated. Existing bookings are kept.`)
  }

  return (
    <>
      <PageHeader title="Manage services" description="Create services, set prices and control availability." actions={<Button onClick={() => setForm({ mode: 'create' })}>New service</Button>} />

      <div className="mb-4 max-w-sm">
        <Input id="search" type="search" placeholder="Search services…" aria-label="Search services" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
      </div>

      {message && <div className="mb-4"><Alert type={message.type} onClose={() => setMessage(null)}>{message.text}</Alert></div>}

      {loading ? (
        <PageLoader />
      ) : error ? (
        <Alert onRetry={reload}>{error}</Alert>
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title={search ? 'No services match your search' : 'No services yet'}
          action={!search && <Button onClick={() => setForm({ mode: 'create' })}>Create the first service</Button>}
        />
      ) : (
        <>
          <Card className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((s) => (
                  <tr key={s.id} className={s.is_active ? '' : 'bg-slate-50/60 text-slate-500'}>
                    <td className="max-w-xs px-4 py-3">
                      <p className="font-medium text-slate-900">{s.name}</p>
                      <p className="truncate text-slate-500">{s.description}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{formatPrice(s.price)}</td>
                    <td className="whitespace-nowrap px-4 py-3">{formatDuration(s.duration_minutes)}</td>
                    <td className="px-4 py-3"><ActiveBadge active={s.is_active} /></td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="secondary" onClick={() => setForm({ mode: 'edit', service: s })}>Edit</Button>
                        {s.is_active ? (
                          <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50" loading={busyId === s.id} onClick={() => setToDeactivate(s)}>
                            Deactivate
                          </Button>
                        ) : (
                          <Button size="sm" variant="ghost" loading={busyId === s.id} onClick={() => run(s, () => servicesApi.update(s.id, { is_active: true }), `“${s.name}” is active again.`)}>
                            Activate
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>
      )}

      <Modal open={form !== null} title={form?.mode === 'edit' ? 'Edit service' : 'New service'} onClose={() => setForm(null)}>
        {form && (
          <ServiceForm
            key={form.mode === 'edit' ? form.service.id : 'new'}
            service={form.mode === 'edit' ? form.service : undefined}
            onSubmit={handleSave}
            onCancel={() => setForm(null)}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={toDeactivate !== null}
        title="Deactivate service?"
        message={`“${toDeactivate?.name}” will be hidden from customers and can't be booked. Existing bookings are not affected, and you can activate it again later.`}
        confirmLabel="Deactivate"
        onConfirm={deactivate}
        onCancel={() => setToDeactivate(null)}
      />
    </>
  )
}
