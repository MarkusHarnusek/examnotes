import { LANGUAGES } from '@markusharnusek/markdown-plus'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useHidesBars } from './bars'
import { Icon } from './Icon'
import { LANGUAGE_NAMES, useLanguageChoice, type LanguageChoice } from './i18n'
import type { Theme } from './theme'

interface SettingsProps {
  theme: Theme
  onThemeChange(theme: Theme): void
}

const THEMES: Theme[] = ['system', 'light', 'dark']
const LANGUAGE_CHOICES: LanguageChoice[] = ['system', ...LANGUAGES]
const SWITCH_STATES = ['off', 'on'] as const

/** The settings button and the window that it opens above the current page. Changes apply immediately. */
export function Settings({ theme, onThemeChange }: SettingsProps) {
  const { t } = useTranslation()
  const [language, setLanguage] = useLanguageChoice()
  const { hidesBars, isMobile, setHidesBars } = useHidesBars()
  const dialog = useRef<HTMLDialogElement>(null)
  const close = () => dialog.current?.close()

  return (
    <>
      <button
        type="button"
        className="icon-button"
        aria-label={t('settings')}
        aria-haspopup="dialog"
        title={t('settings')}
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
            <h2 id="settings-title">{t('settings')}</h2>
            <button type="button" className="icon-button" aria-label={t('close')} title={t('close')} onClick={close}>
              <Icon path="M6 6l12 12M18 6 6 18" />
            </button>
          </header>
          <Setting
            name="theme"
            label={t('theme')}
            options={THEMES.map((value) => ({ value, label: t(`themes.${value}`) }))}
            value={theme}
            onChange={onThemeChange}
          />
          <Setting
            name="language"
            label={t('language')}
            options={LANGUAGE_CHOICES.map((value) =>
              value === 'system' ? { value, label: t('systemLanguage') } : { value, label: LANGUAGE_NAMES[value], lang: value },
            )}
            value={language}
            onChange={setLanguage}
          />
          {isMobile && (
            <Setting
              name="hide-bars"
              label={t('hideBars')}
              options={SWITCH_STATES.map((value) => ({ value, label: t(value) }))}
              value={hidesBars ? 'on' : 'off'}
              onChange={(value) => setHidesBars(value === 'on')}
            />
          )}
        </div>
      </dialog>
    </>
  )
}

interface SettingProps<Value extends string> {
  name: string
  label: string
  /** `lang` is the language of the label, when it differs from the one of the interface. */
  options: { value: Value; label: string; lang?: string }[]
  value: Value
  onChange(value: Value): void
}

function Setting<Value extends string>({ name, label, options, value, onChange }: SettingProps<Value>) {
  const labelId = `settings-${name}`
  return (
    <div className="setting" role="radiogroup" aria-labelledby={labelId}>
      <span id={labelId}>{label}</span>
      <div className="options">
        {options.map((option) => (
          <label key={option.value} lang={option.lang}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </div>
  )
}
