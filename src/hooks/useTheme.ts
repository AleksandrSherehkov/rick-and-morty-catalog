import { useEffect, useState } from 'react'
import { applyTheme, readStoredTheme, storeTheme, type Theme } from '../theme/theme'

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readStoredTheme)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  function toggleTheme() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    storeTheme(next)
  }

  return { theme, toggleTheme }
}
