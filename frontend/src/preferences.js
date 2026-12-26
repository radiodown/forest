import { useEffect, useState } from 'react'

export function readPreference(key) {
  try { return JSON.parse(localStorage.getItem(key)) }
  catch { return null }
}

export function writePreference(key, value) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch { return false }
}

export function usePreference(key, fallback) {
  const [value, setValue] = useState(() =>
    readPreference(key) ?? (typeof fallback === 'function' ? fallback() : fallback))
  useEffect(() => { writePreference(key, value) }, [key, value])
  return [value, setValue]
}
