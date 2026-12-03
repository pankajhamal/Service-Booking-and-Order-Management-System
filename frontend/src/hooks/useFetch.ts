import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage, getErrorStatus } from '../utils/errors'

interface FetchState<T> {
  data: T | null
  loading: boolean
  error: string | null
  status?: number
}

/**
 * Load data when `deps` change, tracking loading and error state.
 * Responses that arrive after a newer request started are ignored.
 */
export function useFetch<T>(fetcher: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<FetchState<T>>({ data: null, loading: true, error: null })
  const [reloadKey, setReloadKey] = useState(0)

  // The caller supplies the dependency list, like useEffect itself.
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    let ignore = false
    // Intentional: mark the start of a new request (the fetch is the external system being synced).
    // oxlint-disable-next-line react/set-state-in-effect
    setState((s) => ({ ...s, loading: true, error: null }))
    fetcher()
      .then((data) => !ignore && setState({ data, loading: false, error: null }))
      .catch(
        (err) =>
          !ignore &&
          setState({ data: null, loading: false, error: getErrorMessage(err), status: getErrorStatus(err) }),
      )
    return () => {
      ignore = true
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, reloadKey])

  const reload = useCallback(() => setReloadKey((k) => k + 1), [])
  return { ...state, reload, setData: (data: T) => setState((s) => ({ ...s, data })) }
}
