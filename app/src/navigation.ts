import { useEffect, useState, type MouseEvent } from 'react'

export interface Location {
  /** Path of the open note, or null in the Home view. */
  notePath: string | null
  /** Text of the heading to scroll to, or "" for the top of the note. */
  heading: string
  /** The search of the Home view. */
  query: string
}

export type Navigate = (notePath: string | null, heading?: string) => void

/** What the app stores in a history entry. */
interface EntryState {
  heading?: string
  /** The number of entries since the Home view. Absent when the note was not opened from there. */
  depth?: number
}

const readState = (): EntryState => window.history.state ?? {}

/** The view is stored in query parameters, so every URL works on a static host. */
export function toUrl(notePath: string | null, query = '') {
  const parameters = new URLSearchParams()
  if (notePath !== null) parameters.set('note', notePath)
  else if (query) parameters.set('q', query)
  const search = parameters.toString()
  return import.meta.env.BASE_URL + (search && `?${search}`)
}

function readLocation(): Location {
  const parameters = new URLSearchParams(window.location.search)
  return {
    notePath: parameters.get('note'),
    heading: readState().heading ?? '',
    query: parameters.get('q') ?? '',
  }
}

export function useLocation() {
  const [location, setLocation] = useState(readLocation)

  useEffect(() => {
    const update = () => setLocation(readLocation())
    window.addEventListener('popstate', update)
    return () => window.removeEventListener('popstate', update)
  }, [])

  const navigate: Navigate = (notePath, heading = '') => {
    // A second entry for the same view would make the browser's back button appear to do nothing.
    if (notePath === location.notePath && !heading && !location.query) return
    const depth = location.notePath === null ? 0 : readState().depth
    const state: EntryState = { heading }
    if (notePath !== null && depth !== undefined) state.depth = depth + 1
    window.history.pushState(state, '', toUrl(notePath))
    setLocation({ notePath, heading, query: '' })
  }

  /** Returns to the entry of the Home view, which keeps its search, or opens Home if there is none. */
  const goBack = () => {
    const { depth } = readState()
    if (depth) window.history.go(-depth)
    else navigate(null)
  }

  /** Replaces the current entry, so that typing does not fill the history. */
  const setQuery = (query: string) => {
    try {
      window.history.replaceState(window.history.state, '', toUrl(null, query))
    } catch {
      // Safari limits how often the URL changes. The search still works, and a later change updates the URL.
    }
    setLocation({ notePath: null, heading: '', query })
  }

  return { location, navigate, goBack, setQuery }
}

/** Props of a link that navigates in place, but still opens in a new tab on request. */
export const linkTo = (notePath: string | null, navigate: Navigate) => ({
  href: toUrl(notePath),
  onClick(event: MouseEvent) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(notePath)
  },
})
