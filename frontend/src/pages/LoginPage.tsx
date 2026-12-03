import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { Alert, Button, Card, Input } from '../components/ui'
import { useAuth } from '../context/auth-context'
import { getErrorMessage } from '../utils/errors'

const schema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})
type FormValues = z.infer<typeof schema>

const DEMO_ACCOUNTS = [
  { label: 'Customer', email: 'customer@example.com', password: 'Customer@123' },
  { label: 'Admin', email: 'admin@example.com', password: 'Admin@123' },
]

export default function LoginPage() {
  const { login } = useAuth()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const onSubmit = async ({ email, password }: FormValues) => {
    setServerError(null)
    try {
      await login(email, password) // GuestRoute then redirects to the right page
    } catch (err) {
      setServerError(getErrorMessage(err))
    }
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-6 text-center text-2xl font-bold text-slate-900">Log in to your account</h1>
      <Card className="p-6">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {serverError && <Alert>{serverError}</Alert>}
          <Input id="email" label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          <Input
            id="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            error={errors.password?.message}
            {...register('password')}
          />
          <Button type="submit" className="w-full" loading={isSubmitting}>
            Log in
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          No account?{' '}
          <Link to="/register" className="font-medium text-indigo-600 hover:text-indigo-500">
            Sign up
          </Link>
        </p>
      </Card>

      <div className="mt-6 rounded-md bg-slate-100 p-4 text-sm text-slate-600">
        <p className="mb-2 font-medium text-slate-700">Demo accounts</p>
        <div className="flex gap-2">
          {DEMO_ACCOUNTS.map((a) => (
            <Button
              key={a.label}
              variant="secondary"
              size="sm"
              type="button"
              onClick={() => {
                setValue('email', a.email, { shouldValidate: true })
                setValue('password', a.password, { shouldValidate: true })
              }}
            >
              Fill {a.label}
            </Button>
          ))}
        </div>
      </div>
    </div>
  )
}
