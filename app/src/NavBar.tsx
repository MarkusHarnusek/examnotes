import { useTranslation } from 'react-i18next'
import { Icon } from './Icon'
import { Logo } from './Logo'
import { linkTo, type Navigate } from './navigation'
import { Settings } from './Settings'
import { useTheme } from './theme'

interface NavBarProps {
  /** Absent in the Home view, which has no back button. */
  onBack?(): void
  navigate: Navigate
}

export function NavBar({ onBack, navigate }: NavBarProps) {
  const { t } = useTranslation()
  const { theme, isDark, setTheme, toggleTheme } = useTheme()

  return (
    <header className="nav">
      <a className="nav-logo" aria-label={t('home')} {...linkTo(null, navigate)}>
        <Logo />
      </a>
      {onBack && (
        <button type="button" className="icon-button" aria-label={t('back')} title={t('back')} onClick={onBack}>
          <Icon path="M19 12H5m7-7-7 7 7 7" />
        </button>
      )}
      <div className="nav-actions">
        <ThemeToggle isDark={isDark} onToggle={toggleTheme} />
        <Settings theme={theme} onThemeChange={setTheme} />
      </div>
    </header>
  )
}

interface ThemeToggleProps {
  isDark: boolean
  onToggle(): void
}

function ThemeToggle({ isDark, onToggle }: ThemeToggleProps) {
  const { t } = useTranslation()
  const label = t(isDark ? 'switchToLight' : 'switchToDark')
  return (
    <button type="button" className="icon-button" aria-label={label} title={label} onClick={onToggle}>
      {isDark ? (
        <Icon path="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      ) : (
        <Icon path="M20.5 14A8.5 8.5 0 1 1 10 3.5a6.6 6.6 0 0 0 10.5 10.5Z" />
      )}
    </button>
  )
}
