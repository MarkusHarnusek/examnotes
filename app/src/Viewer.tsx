import { attachMarkdown, convertMarkdown, findHeading, scrollToHeading } from '@markusharnusek/markdown-plus'
import i18n from 'i18next'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { linkTo, type Location, type Navigate } from './navigation'
import { findItemOf, findLinkedNote, resolveImage, type Note } from './notes'

interface ViewerProps {
  note: Note
  location: Location
  navigate: Navigate
}

function createMissingImage(image: HTMLImageElement): HTMLElement {
  const box = document.createElement('span')
  box.className = 'missing-image'
  const name = image.alt || image.dataset.source || image.getAttribute('src')
  box.textContent = i18n.t('imageMissing', { image: name })
  return box
}

/** Converts the note, and points its images to their files. Returns null when the conversion fails. */
function render(note: Note, source: string) {
  try {
    const { html, codeBlocks, headings } = convertMarkdown(source)
    // Images inside a template are not loaded, so the unresolved paths cause no requests.
    const template = document.createElement('template')
    template.innerHTML = html
    for (const image of template.content.querySelectorAll('img')) {
      const source = image.getAttribute('src') ?? ''
      const url = resolveImage(source, note)
      image.dataset.source = source
      if (url === null) image.replaceWith(createMissingImage(image))
      else image.src = url
    }
    return { html: { __html: template.innerHTML }, codeBlocks, headings }
  } catch (error) {
    console.error(`${note.path}: The note cannot be displayed.`, error)
    return null
  }
}

/** The text of the note: undefined while it loads, and null when it cannot be loaded. */
function useSource(note: Note) {
  const [source, setSource] = useState<string | null>()

  useEffect(() => {
    let isCurrent = true
    note.loadSource().then(
      (text) => {
        if (isCurrent) setSource(text)
      },
      (error) => {
        console.error(`${note.path}: The note cannot be loaded.`, error)
        if (isCurrent) setSource(null)
      },
    )
    return () => {
      isCurrent = false
    }
  }, [note])
  return source
}

export function Viewer({ note, location, navigate }: ViewerProps) {
  const { t, i18n: { language } } = useTranslation()
  const source = useSource(note)
  // The memo also keeps the identity of `html`: a new object would make React reset the note's controls.
  // The controls contain texts of the current language, so a change of language converts the note again.
  const page = useMemo(() => (source ? render(note, source) : null), [note, source, language])
  const frame = useRef<HTMLDivElement>(null)
  const navigateRef = useRef(navigate)
  navigateRef.current = navigate

  useLayoutEffect(() => {
    const element = frame.current
    if (!element || !page) return

    const detach = attachMarkdown(element, {
      getCode: (index) => page.codeBlocks[index],
      onOpenNote({ page: title, heading }) {
        const target = findLinkedNote(title, note)
        if (target) navigateRef.current(target.path, heading)
        else console.warn(`${note.path}: No note has the title "${title}".`)
      },
    })
    // Error events do not bubble, but they can be captured.
    const replaceBrokenImage = ({ target }: Event) => {
      if (target instanceof HTMLImageElement) target.replaceWith(createMissingImage(target))
    }
    element.addEventListener('error', replaceBrokenImage, true)
    return () => {
      detach()
      element.removeEventListener('error', replaceBrokenImage, true)
    }
  }, [note, page])

  // A note opens at its top. The page would keep the position of the previous view when it scrolls as a whole.
  useLayoutEffect(() => {
    document.documentElement.scrollTop = 0
  }, [])

  // A change of language must not scroll back to the heading.
  const scrolledLocation = useRef<Location>(null)
  useEffect(() => {
    if (!page || scrolledLocation.current === location) return
    scrolledLocation.current = location
    const heading = location.heading ? findHeading(page.headings, location.heading) : null
    if (heading && frame.current) scrollToHeading(frame.current, heading.id)
  }, [page, location])

  const siblings = findItemOf(note)?.notes ?? []
  return (
    <main className="viewer" aria-busy={source === undefined} tabIndex={-1}>
      {siblings.length > 1 && (
        <nav className="siblings" aria-label={t('topicPages')}>
          {siblings.map((sibling) => (
            <a
              key={sibling.path}
              aria-current={sibling === note ? 'page' : undefined}
              {...linkTo(sibling.path, navigate)}
            >
              {sibling.kind ? t(`kind.${sibling.kind}`) : (sibling.title ?? t('untitled'))}
            </a>
          ))}
        </nav>
      )}
      {source === undefined ? (
        <p className="message loading" role="status">
          {t('loading')}
        </p>
      ) : source === null ? (
        <p className="message" role="alert">
          {t('noteNotLoaded')}
        </p>
      ) : source.trim() === '' ? (
        <p className="message">{t('noteEmpty')}</p>
      ) : page ? (
        <div
          ref={frame}
          className="markdown-frame markdown-theme"
          role="region"
          aria-label={note.title ?? t('untitled')}
          lang={note.fields.language}
          tabIndex={0}
          dangerouslySetInnerHTML={page.html}
        />
      ) : (
        <p className="message">{t('noteMalformed')}</p>
      )}
    </main>
  )
}
