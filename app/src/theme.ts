import { useLayoutEffect, useState, useSyncExternalStore } from 'react'

/** The choice "system" follows the setting of the operating system. */
export type Theme = 'system' | 'light' | 'dark'

/** The script in index.html reads the same key. It is absent for "system". */
const STORAGE_KEY = 'theme'

const systemDark = window.matchMedia('(prefers-color-scheme: dark)')

function subscribeToSystem(onChange: () => void) {
  systemDark.addEventListener('change', onChange)
  return () => systemDark.removeEventListener('change', onChange)
}

function readTheme(): Theme {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // Storage is blocked: the system setting applies.
  }
  return 'system'
}

function saveTheme(theme: Theme) {
  try {
    if (theme === 'system') localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Storage is blocked: the choice lasts until the page is closed.
  }
}

/**
 * The saved theme, and whether it is currently dark. Applies the theme as the `dark-mode` class
 * on <html>, which the script in index.html sets before the first paint.
 */
export function useTheme() {
  const [theme, setThemeState] = useState(readTheme)
  const isSystemDark = useSyncExternalStore(subscribeToSystem, () => systemDark.matches)
  const isDark = theme === 'system' ? isSystemDark : theme === 'dark'

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark-mode', isDark)
  }, [isDark])

  const setTheme = (next: Theme) => {
    saveTheme(next)
    setThemeState(next)
  }
  /** Switches between light and dark. Follows the system again when that has the same result. */
  const toggleTheme = () => setTheme(isDark !== isSystemDark ? 'system' : isDark ? 'light' : 'dark')

  return { theme, isDark, setTheme, toggleTheme }
}
