import { useEffect, useRef } from 'react'
import { Home } from './Home'
import { NavBar } from './NavBar'
import { linkTo, useLocation } from './navigation'
import { findNote } from './notes'
import { Viewer } from './Viewer'

export default function App() {
  const { location, navigate, goBack, setQuery } = useLocation()
  const { notePath, query } = location
  const isHome = notePath === null
  const note = isHome ? undefined : findNote(notePath)

  useEffect(() => {
    document.title = note ? `${[note.title, note.kind].filter(Boolean).join(' – ')} | examnotes` : 'examnotes'
  }, [note])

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
          This note does not exist. It may have been moved or deleted. <a {...linkTo(null, navigate)}>Show all topics</a>
        </main>
      )}
    </>
  )
}
