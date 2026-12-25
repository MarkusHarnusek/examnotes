import { useState } from 'react'
import { Logo } from './Logo'
import { linkTo, type Navigate } from './navigation'

interface NavBarProps {
  showBack: boolean
  navigate: Navigate
}

export function NavBar({ showBack, navigate }: NavBarProps) {
  return (
    <header className="nav">
      <a className="nav-logo" aria-label="examnotes, home" {...linkTo(null, navigate)}>
        <Logo />
      </a>
      {showBack && (
        <button type="button" className="icon-button" aria-label="Back" title="Back" onClick={() => navigate(null)}>
          <Icon path="M19 12H5m7-7-7 7 7 7" />
        </button>
      )}
      <ThemeToggle />
    </header>
  )
}

/** The `dark-mode` class on <html> is the theme. The script in index.html sets it before the first paint. */
function ThemeToggle() {
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark-mode'))

  const toggle = () => {
    document.documentElement.classList.toggle('dark-mode', !isDark)
    setIsDark(!isDark)
    try {
      localStorage.setItem('theme', isDark ? 'light' : 'dark')
    } catch {
      // Storage is blocked: the choice lasts until the page is closed.
    }
  }

  const label = isDark ? 'Switch to light theme' : 'Switch to dark theme'
  return (
    <button type="button" className="icon-button theme-toggle" aria-label={label} title={label} onClick={toggle}>
      {isDark ? (
        <Icon path="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      ) : (
        <Icon path="M20.5 14A8.5 8.5 0 1 1 10 3.5a6.6 6.6 0 0 0 10.5 10.5Z" />
      )}
    </button>
  )
}

function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
