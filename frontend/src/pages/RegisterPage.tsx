import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { Alert, Button, Card, Input } from '../components/ui'
import { useAuth } from '../context/auth-context'
import { getErrorMessage } from '../utils/errors'

// Same rules as the backend UserCreate schema.
const schema = z
  .object({
    full_name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
    email: z.email('Enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password must be at most 72 characters')
      .regex(/[A-Za-z]/, 'Password must contain a letter')
      .regex(/\d/, 'Password must contain a number'),
    confirm_password: z.string(),
  })
  .refine((v) => v.password === v.confirm_password, { message: 'Passwords do not match', path: ['confirm_password'] })
type FormValues = z.infer<typeof schema>

export default function RegisterPage() {
  const { register: registerUser } = useAuth()
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const onSubmit = async ({ full_name, email, password }: FormValues) => {
    setServerError(null)
    try {
      await registerUser({ full_name, email, password }) // GuestRoute then redirects to the dashboard
    } catch (err) {
      setServerError(getErrorMessage(err))
    }
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-6 text-center text-2xl font-bold text-slate-900">Create an account</h1>
      <Card className="p-6">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {serverError && <Alert>{serverError}</Alert>}
          <Input id="full_name" label="Full name" autoComplete="name" error={errors.full_name?.message} {...register('full_name')} />
          <Input id="email" label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          <Input
            id="password"
            label="Password"
            type="password"
            autoComplete="new-password"
            hint="At least 8 characters, with a letter and a number"
            error={errors.password?.message}
            {...register('password')}
          />
          <Input
            id="confirm_password"
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            error={errors.confirm_password?.message}
            {...register('confirm_password')}
          />
          <Button type="submit" className="w-full" loading={isSubmitting}>
            Sign up
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-500">
            Log in
          </Link>
        </p>
      </Card>
    </div>
  )
}
