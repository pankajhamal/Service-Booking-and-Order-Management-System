import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { z } from 'zod'
import { bookingsApi } from '../api/bookings'
import { servicesApi } from '../api/services'
import { Alert, Button, Card, EmptyState, Input, PageLoader, Select, Textarea } from '../components/ui'
import { useFetch } from '../hooks/useFetch'
import { getErrorMessage } from '../utils/errors'
import { formatDuration, formatPrice, toLocalDateInput } from '../utils/format'

// Bookable slots: every 30 minutes from 08:00 to 18:00 (local time).
const TIME_SLOTS = Array.from({ length: 21 }, (_, i) => {
  const minutes = 8 * 60 + i * 30
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
})

const toDate = (date: string, time: string) => new Date(`${date}T${time}`)

const schema = z
  .object({
    date: z.string().min(1, 'Choose a date'),
    time: z.string().min(1, 'Choose a time'),
    notes: z.string().max(1000, 'Notes must be 1000 characters or fewer'),
  })
  .refine((v) => !v.date || !v.time || toDate(v.date, v.time) > new Date(), {
    message: 'Choose a time in the future',
    path: ['time'],
  })
type FormValues = z.infer<typeof schema>

export default function CreateBookingPage() {
  const serviceId = Number(useParams().id)
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)
  const { data: service, loading, error, status, reload } = useFetch(() => servicesApi.get(serviceId), [serviceId])

  const [today] = useState(() => toLocalDateInput(new Date()))
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { date: '', time: '', notes: '' } })

  const selectedDate = useWatch({ control, name: 'date' })
  const notesLength = useWatch({ control, name: 'notes' })?.length ?? 0
  // For today, hide slots that have already passed.
  const slots = useMemo(
    () => (selectedDate === today ? TIME_SLOTS.filter((t) => toDate(today, t) > new Date()) : TIME_SLOTS),
    [selectedDate, today],
  )

  const onSubmit = async ({ date, time, notes }: FormValues) => {
    setServerError(null)
    try {
      const booking = await bookingsApi.create({
        service_id: serviceId,
        scheduled_at: toDate(date, time).toISOString(),
        notes: notes.trim() || undefined,
      })
      navigate('/my-bookings', { state: { success: `Booking #${booking.id} for ${booking.service.name} was created.` } })
    } catch (err) {
      setServerError(getErrorMessage(err))
    }
  }

  if (loading) return <PageLoader />
  if (status === 404)
    return <EmptyState title="Service not available" description="This service can't be booked right now." action={<Link className="text-sm font-medium text-indigo-600" to="/services">← Back to services</Link>} />
  if (error || !service) return <Alert onRetry={reload}>{error}</Alert>

  return (
    <div className="mx-auto max-w-3xl">
      <Link to={`/services/${service.id}`} className="text-sm font-medium text-indigo-600 hover:text-indigo-500">
        ← Back to service
      </Link>
      <h1 className="mt-4 text-2xl font-bold text-slate-900">Book {service.name}</h1>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <Card className="p-6 md:col-span-2">
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {serverError && <Alert>{serverError}</Alert>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Input id="date" label="Date" type="date" min={today} error={errors.date?.message} {...register('date')} />
              <Select id="time" label="Time" error={errors.time?.message} disabled={!selectedDate} {...register('time')}>
                <option value="">{selectedDate ? 'Select a time' : 'Pick a date first'}</option>
                {slots.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </div>
            {selectedDate === today && slots.length === 0 && <Alert type="info">No more slots today. Please pick another date.</Alert>}
            <Textarea
              id="notes"
              label="Notes (optional)"
              placeholder="Address details, access instructions, anything we should know…"
              hint={`${notesLength}/1000`}
              error={errors.notes?.message}
              {...register('notes')}
            />
            <Button type="submit" loading={isSubmitting} className="w-full sm:w-auto">
              Confirm booking
            </Button>
          </form>
        </Card>

        <Card className="h-fit p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Summary</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Service</dt><dd className="font-medium">{service.name}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Duration</dt><dd>{formatDuration(service.duration_minutes)}</dd></div>
            <div className="flex justify-between border-t border-slate-100 pt-3"><dt className="font-medium">Price</dt><dd className="text-lg font-semibold">{formatPrice(service.price)}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-slate-500">Your booking starts as Pending until an admin confirms it. You can cancel while it is Pending or Confirmed.</p>
        </Card>
      </div>
    </div>
  )
}
