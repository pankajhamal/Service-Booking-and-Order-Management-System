export function Spinner({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const dims = size === 'sm' ? 'h-4 w-4 border-2' : 'h-8 w-8 border-[3px]'
  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block animate-spin rounded-full border-current border-t-transparent ${dims}`}
    />
  )
}

export function PageLoader() {
  return (
    <div className="flex justify-center py-16 text-indigo-600">
      <Spinner />
    </div>
  )
}
