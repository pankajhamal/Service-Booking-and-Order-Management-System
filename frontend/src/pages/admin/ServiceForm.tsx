import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Alert, Button, Input, Textarea } from '../../components/ui'
import type { Service, ServiceInput } from '../../types'
import { getErrorMessage } from '../../utils/errors'

// Same rules as the backend ServiceCreate schema.
const schema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(150),
  description: z.string().max(5000),
  price: z
    .number({ error: 'Enter a price' })
    .min(0, 'Price cannot be negative')
    .max(99_999_999.99, 'Price is too large')
    .refine((v) => Number.isInteger(Math.round(v * 100)) && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'Use at most 2 decimal places'),
  duration_minutes: z.number({ error: 'Enter a duration' }).int('Use whole minutes').min(1, 'Must be at least 1 minute').max(1440, 'Max 24 hours'),
  is_active: z.boolean(),
})

interface ServiceFormProps {
  service?: Service
  onSubmit: (data: ServiceInput) => Promise<void>
  onCancel: () => void
}

export function ServiceForm({ service, onSubmit, onCancel }: ServiceFormProps) {
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ServiceInput>({
    resolver: zodResolver(schema),
    defaultValues: service
      ? { name: service.name, description: service.description, price: service.price, duration_minutes: service.duration_minutes, is_active: service.is_active }
      : { name: '', description: '', is_active: true },
  })

  const submit = async (data: ServiceInput) => {
    setServerError(null)
    try {
      await onSubmit(data)
    } catch (err) {
      setServerError(getErrorMessage(err))
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
      {serverError && <Alert>{serverError}</Alert>}
      <Input id="name" label="Name" error={errors.name?.message} {...register('name')} />
      <Textarea id="description" label="Description" rows={4} error={errors.description?.message} {...register('description')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input id="price" label="Price (USD)" type="number" step="0.01" min={0} error={errors.price?.message} {...register('price', { valueAsNumber: true })} />
        <Input id="duration" label="Duration (minutes)" type="number" step="1" min={1} error={errors.duration_minutes?.message} {...register('duration_minutes', { valueAsNumber: true })} />
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-indigo-600" {...register('is_active')} />
        Active (visible and bookable by customers)
      </label>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {service ? 'Save changes' : 'Create service'}
        </Button>
      </div>
    </form>
  )
}
