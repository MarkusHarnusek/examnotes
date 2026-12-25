import { useEffect, useState, type MouseEvent } from 'react'

export interface Location {
  /** Path of the open note, or null in the Home view. */
  notePath: string | null
  /** Text of the heading to scroll to, or "" for the top of the note. */
  heading: string
}

export type Navigate = (notePath: string | null, heading?: string) => void

/** The note is a query parameter, so every URL works on a static host. */
export const toUrl = (notePath: string | null) =>
  import.meta.env.BASE_URL + (notePath === null ? '' : `?${new URLSearchParams({ note: notePath })}`)

const readLocation = (): Location => ({
  notePath: new URLSearchParams(window.location.search).get('note'),
  heading: window.history.state?.heading ?? '',
})

export function useLocation(): [Location, Navigate] {
  const [location, setLocation] = useState(readLocation)

  useEffect(() => {
    const update = () => setLocation(readLocation())
    window.addEventListener('popstate', update)
    return () => window.removeEventListener('popstate', update)
  }, [])

  const navigate: Navigate = (notePath, heading = '') => {
    window.history.pushState({ heading }, '', toUrl(notePath))
    setLocation({ notePath, heading })
  }
  return [location, navigate]
}

/** Props of a link that navigates in place, but still opens in a new tab on request. */
export const linkTo = (notePath: string | null, navigate: Navigate) => ({
  href: toUrl(notePath),
  onClick(event: MouseEvent) {
    event.stopPropagation()
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(notePath)
  },
})
