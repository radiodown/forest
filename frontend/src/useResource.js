import { useEffect, useState } from 'react'

export const complexUrl = '/api/complexes/forest'

export function useResource(url) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (!url) return
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      try {
        const response = await fetch(url, { signal })
        if (!response.ok) throw new Error('HTTP ' + response.status)
        const data = await response.json()
        if (!signal.aborted) setResult({ url, attempt, data })
      } catch {
        if (!signal.aborted) setResult({ url, attempt, error: true })
      }
    }
    load()
    return () => controller.abort()
  }, [url, attempt])

  const current = result?.url === url && result.attempt === attempt
  return {
    data: current ? result.data : null,
    loading: Boolean(url) && !current,
    error: current && result.error,
    retry: () => setAttempt(n => n + 1),
  }
}
