import { useEffect, useState } from 'react'
import { Home } from './Home'
import { NavBar } from './NavBar'
import { useLocation } from './navigation'
import { findNote } from './notes'
import { Viewer } from './Viewer'

export default function App() {
  const [location, navigate] = useLocation()
  const [query, setQuery] = useState('')
  const isHome = location.notePath === null
  const note = location.notePath === null ? undefined : findNote(location.notePath)

  useEffect(() => {
    document.title = note ? `${note.title} | examnotes` : 'examnotes'
  }, [note])

  return (
    <>
      <NavBar showBack={!isHome} navigate={navigate} />
      {isHome ? (
        <Home query={query} onQueryChange={setQuery} navigate={navigate} />
      ) : note ? (
        <Viewer key={note.path} note={note} location={location} navigate={navigate} />
      ) : (
        <main className="message">This note does not exist. It may have been moved or deleted.</main>
      )}
    </>
  )
}
