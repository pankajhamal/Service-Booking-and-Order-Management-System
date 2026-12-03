import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'

const control =
  'block w-full rounded-md border-0 px-3 py-2 text-sm text-slate-900 shadow-sm ring-1 ring-inset placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 disabled:bg-slate-100'

const ring = (error?: string) => (error ? 'ring-red-400' : 'ring-slate-300')

interface FieldProps {
  label?: string
  error?: string
  hint?: string
  id: string
  children: ReactNode
}

function Field({ label, error, hint, id, children }: FieldProps) {
  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-slate-700">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-red-600">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-slate-500">{hint}</p>
      )}
    </div>
  )
}

type Common = { label?: string; error?: string; hint?: string; id: string }

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & Common>(
  ({ label, error, hint, id, className = '', ...props }, ref) => (
    <Field label={label} error={error} hint={hint} id={id}>
      <input
        ref={ref}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${control} ${ring(error)} ${className}`}
        {...props}
      />
    </Field>
  ),
)
Input.displayName = 'Input'

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & Common>(
  ({ label, error, hint, id, className = '', ...props }, ref) => (
    <Field label={label} error={error} hint={hint} id={id}>
      <textarea
        ref={ref}
        id={id}
        rows={3}
        aria-invalid={Boolean(error)}
        className={`${control} ${ring(error)} ${className}`}
        {...props}
      />
    </Field>
  ),
)
Textarea.displayName = 'Textarea'

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & Common>(
  ({ label, error, hint, id, className = '', children, ...props }, ref) => (
    <Field label={label} error={error} hint={hint} id={id}>
      <select
        ref={ref}
        id={id}
        aria-invalid={Boolean(error)}
        className={`${control} ${ring(error)} bg-white ${className}`}
        {...props}
      >
        {children}
      </select>
    </Field>
  ),
)
Select.displayName = 'Select'
