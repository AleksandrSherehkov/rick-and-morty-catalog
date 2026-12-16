import { useEffect, useState } from 'react'

export function useDebouncedValue(value: string, delayMs: number): string {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebounced(value)
    }, delayMs)
    return () => {
      clearTimeout(timeoutId)
    }
  }, [value, delayMs])

  return debounced
}
