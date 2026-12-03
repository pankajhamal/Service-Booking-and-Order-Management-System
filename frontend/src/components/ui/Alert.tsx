import type { ReactNode } from 'react'

const styles = {
  error: 'bg-red-50 text-red-800 ring-red-200',
  success: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  info: 'bg-sky-50 text-sky-800 ring-sky-200',
}

interface AlertProps {
  type?: keyof typeof styles
  children: ReactNode
  onRetry?: () => void
  onClose?: () => void
}

export function Alert({ type = 'error', children, onRetry, onClose }: AlertProps) {
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`flex items-start gap-3 rounded-md p-3 text-sm ring-1 ${styles[type]}`}>
      <div className="flex-1">{children}</div>
      {onRetry && (
        <button onClick={onRetry} className="font-medium underline underline-offset-2">
          Try again
        </button>
      )}
      {onClose && (
        <button onClick={onClose} aria-label="Dismiss" className="font-medium opacity-70 hover:opacity-100">
          ✕
        </button>
      )}
    </div>
  )
}
