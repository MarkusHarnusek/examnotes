import { useSyncExternalStore } from 'react'

/** The key is absent while the setting is off. */
const STORAGE_KEY = 'hide-bars'

/** Phones in both orientations, and narrow windows. */
const mobile = window.matchMedia('(max-width: 40rem), (pointer: coarse) and (max-height: 30rem)')

const root = document.documentElement
const listeners = new Set<() => void>()

let hidesBars = readChoice()

function readChoice() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on'
  } catch {
    // Storage is blocked: the default applies.
    return false
  }
}

function saveChoice(next: boolean) {
  try {
    if (next) localStorage.setItem(STORAGE_KEY, 'on')
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage is blocked: the choice lasts until the page is closed.
  }
}

const isPageScrolling = () => root.classList.contains('page-scroll')

/** The element that scrolls the content of a view: the view itself, or the whole page together with the bars. */
export const scrollerOf = (view: HTMLElement) => (isPageScrolling() ? root : view)

/** Applies the setting as the `page-scroll` class on <html>, and keeps the reading position. */
function apply() {
  const next = hidesBars && mobile.matches
  if (next !== isPageScrolling()) {
    const view = document.querySelector<HTMLElement>('.home, .viewer .markdown-frame')
    const barsHeight = () => (view ? view.getBoundingClientRect().top + root.scrollTop : 0)
    const position = next ? (view?.scrollTop ?? 0) : Math.max(0, root.scrollTop - barsHeight())
    root.classList.toggle('page-scroll', next)
    if (view) scrollerOf(view).scrollTop = next && position > 0 ? position + barsHeight() : position
  }
  for (const listener of listeners) listener()
}

// The views set the position of the page themselves. The browser would restore it before a note has loaded.
window.history.scrollRestoration = 'manual'
mobile.addEventListener('change', apply)
apply()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function setHidesBars(next: boolean) {
  hidesBars = next
  saveChoice(next)
  apply()
}

/** Whether the bars scroll away with the page. The setting has an effect on mobile devices only. */
export function useHidesBars() {
  const isOn = useSyncExternalStore(subscribe, () => hidesBars)
  const isMobile = useSyncExternalStore(subscribe, () => mobile.matches)
  return { hidesBars: isOn, isMobile, setHidesBars }
}
