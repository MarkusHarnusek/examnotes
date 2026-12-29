import { useRef } from 'react'
import { Icon } from './Icon'
import type { Theme } from './theme'

interface SettingsProps {
  theme: Theme
  onThemeChange(theme: Theme): void
}

const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

/** The settings button and the window that it opens above the current page. Changes apply immediately. */
export function Settings({ theme, onThemeChange }: SettingsProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const close = () => dialog.current?.close()

  return (
    <>
      <button
        type="button"
        className="icon-button"
        aria-label="Settings"
        aria-haspopup="dialog"
        title="Settings"
        onClick={() => dialog.current?.showModal()}
      >
        <Icon path="M3 6h9m4 0h5M14 4v4M3 12h3m4 0h11M8 10v4M3 18h11m4 0h3M16 16v4" />
      </button>
      <dialog
        ref={dialog}
        className="settings"
        aria-labelledby="settings-title"
        // The content covers the dialog, so only clicks on the backdrop target the dialog itself.
        onClick={(event) => event.target === event.currentTarget && close()}
      >
        <div className="settings-content">
          <header className="settings-header">
            <h2 id="settings-title">Settings</h2>
            <button type="button" className="icon-button" aria-label="Close" title="Close" onClick={close}>
              <Icon path="M6 6l12 12M18 6 6 18" />
            </button>
          </header>
          <div className="setting" role="radiogroup" aria-labelledby="settings-theme">
            <span id="settings-theme">Theme</span>
            <div className="options">
              {THEMES.map(({ value, label }) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="theme"
                    value={value}
                    checked={theme === value}
                    onChange={() => onThemeChange(value)}
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
        </div>
      </dialog>
    </>
  )
}
