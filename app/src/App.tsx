import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Home } from './Home'
import { NavBar } from './NavBar'
import { linkTo, useLocation } from './navigation'
import { findNote } from './notes'
import { Viewer } from './Viewer'

export default function App() {
  const { t } = useTranslation()
  const { location, navigate, goBack, setQuery } = useLocation()
  const { notePath, query } = location
  const isHome = notePath === null
  const note = isHome ? undefined : findNote(notePath)

  useEffect(() => {
    if (!note) {
      document.title = 'examnotes'
      return
    }
    const title = note.title ?? t('untitled')
    document.title = `${note.kind ? `${title} – ${t(`kind.${note.kind}`)}` : title} | examnotes`
  }, [note, t])

  // The link that had the focus is gone after a change of view. Home may already have focused the last topic.
  const focusedPath = useRef(notePath)
  useEffect(() => {
    if (focusedPath.current === notePath) return
    focusedPath.current = notePath
    const main = document.querySelector('main')
    if (!main?.contains(document.activeElement)) main?.focus({ preventScroll: true })
  }, [notePath])

  return (
    <>
      <NavBar onBack={isHome ? undefined : goBack} navigate={navigate} />
      {isHome ? (
        <Home query={query} onQueryChange={setQuery} navigate={navigate} />
      ) : note ? (
        <Viewer key={note.path} note={note} location={location} navigate={navigate} />
      ) : (
        <main className="message" tabIndex={-1}>
          {t('noteMissing')} <a {...linkTo(null, navigate)}>{t('showAllTopics')}</a>
        </main>
      )}
    </>
  )
}
