import {
  LANGUAGES,
  LANGUAGE_STORAGE_KEY,
  readStoredLanguage,
  setLanguage as setNoteLanguage,
  storeLanguage,
  type Language,
} from '@markusharnusek/markdown-plus'
import i18n from 'i18next'
import { useState } from 'react'
import { initReactI18next } from 'react-i18next'
import { de } from './locales/de'
import { en } from './locales/en'

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: typeof en }
  }
}

/** The choice "system" follows the languages of the browser. */
export type LanguageChoice = 'system' | Language

/** Each language is written in itself, so that its readers recognize it. */
export const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', de: 'Deutsch' }

/** The first language of the browser that the app supports, or else English. */
function systemLanguage(): Language {
  for (const code of navigator.languages) {
    const language = LANGUAGES.find((language) => language === code.slice(0, 2).toLowerCase())
    if (language) return language
  }
  return 'en'
}

/** The package stores the choice, because its notes read the same key. It is absent for "system". */
let choice: LanguageChoice = readStoredLanguage() ?? 'system'

const currentLanguage = () => (choice === 'system' ? systemLanguage() : choice)

/** Switches the notes before the interface: the change of the interface makes an open note convert again. */
function applyLanguage() {
  const language = currentLanguage()
  setNoteLanguage(language)
  document.documentElement.lang = language
  void i18n.changeLanguage(language)
}

function saveChoice(next: LanguageChoice) {
  if (next !== 'system') return storeLanguage(next)
  try {
    localStorage.removeItem(LANGUAGE_STORAGE_KEY)
  } catch {
    // Storage is blocked: the choice lasts until the page is closed.
  }
}

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, de: { translation: de } },
  lng: currentLanguage(),
  fallbackLng: 'en',
  initAsync: false,
  interpolation: { escapeValue: false }, // React escapes the texts
})
applyLanguage()
window.addEventListener('languagechange', applyLanguage)

export function useLanguageChoice() {
  const [state, setState] = useState(choice)

  const setChoice = (next: LanguageChoice) => {
    choice = next
    saveChoice(next)
    applyLanguage()
    setState(next)
  }

  return [state, setChoice] as const
}
