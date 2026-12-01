import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Runs an async function and tracks its state.
 * - `run` never throws; failures land in `error`.
 * - Responses from outdated calls are ignored.
 * - Pass deps to re-run automatically when they change.
 */
export function useAsync(fn, deps = [], { immediate = true } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: immediate })
  const fnRef = useRef(fn)
  const latest = useRef(0)

  useEffect(() => {
    fnRef.current = fn
  })

  const run = useCallback(async (...args) => {
    const id = ++latest.current
    setState((s) => ({ ...s, loading: true, error: null }))
    try {
      const data = await fnRef.current(...args)
      if (id === latest.current) setState({ data, error: null, loading: false })
      return data
    } catch (error) {
      if (id === latest.current) setState((s) => ({ ...s, error, loading: false }))
      return undefined
    }
  }, [])

  useEffect(() => {
    if (immediate) run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  const setData = useCallback((updater) => {
    setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater }))
  }, [])

  return { ...state, reload: run, setData }
}
