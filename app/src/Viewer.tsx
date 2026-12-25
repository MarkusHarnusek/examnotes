import { attachMarkdown, convertMarkdown, findHeading, scrollToHeading } from '@markusharnusek/markdown-converter'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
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
  box.textContent = `Image not found: ${image.alt || image.dataset.source || image.getAttribute('src')}`
  return box
}

/** Converts the note, and points its images to their files. Returns null when the conversion fails. */
function render(note: Note) {
  try {
    const { html, codeBlocks, headings } = convertMarkdown(note.source)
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

export function Viewer({ note, location, navigate }: ViewerProps) {
  // The memo also keeps the identity of `html`: a new object would make React reset the note's controls.
  const page = useMemo(() => render(note), [note])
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

  useEffect(() => {
    const heading = page && location.heading ? findHeading(page.headings, location.heading) : null
    if (heading && frame.current) scrollToHeading(frame.current, heading.id)
  }, [page, location])

  const siblings = findItemOf(note)?.notes ?? []
  return (
    <main className="viewer">
      {siblings.length > 1 && (
        <nav className="siblings" aria-label="Notes in this folder">
          {siblings.map((sibling) => (
            <a
              key={sibling.path}
              aria-current={sibling === note ? 'page' : undefined}
              {...linkTo(sibling.path, navigate)}
            >
              {sibling.title}
            </a>
          ))}
        </nav>
      )}
      {note.source.trim() === '' ? (
        <p className="message">This note is empty.</p>
      ) : page ? (
        <div
          ref={frame}
          className="markdown-frame markdown-theme"
          role="region"
          aria-label={note.title}
          tabIndex={0}
          dangerouslySetInnerHTML={page.html}
        />
      ) : (
        <p className="message">This note cannot be displayed. Its file is malformed.</p>
      )}
    </main>
  )
}
