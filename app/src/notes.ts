import { readMeta, type DocumentMeta } from '@markusharnusek/markdown-converter'
import { images, sources } from 'virtual:data'

export interface Note {
  /** Path of the `.mdp` file, relative to `data/`. Identifies the note; it is not displayed. */
  path: string
  source: string
  title: string
  /** The metadata as display text, by field name. Only fields that the file sets. */
  fields: Record<string, string>
}

/** A directory that directly contains `.mdp` files. */
export interface Item {
  directory: string
  notes: Note[]
  /** Display text by field name; the distinct values of all notes. */
  fields: Record<string, string>
}

const UNTITLED = 'Untitled'

const compare = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare

const directoryOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf('/')))

function toFields({ extra, tags, ...standard }: DocumentMeta): Record<string, string> {
  const entries = Object.entries({ ...extra, ...standard, tags: tags.join(', ') })
  return Object.fromEntries(entries.map(([name, value]) => [name, String(value ?? '')]).filter(([, value]) => value))
}

function readNote(path: string, source: string): Note {
  let fields: Record<string, string> = {}
  try {
    const { meta, issues } = readMeta(source)
    if (meta) fields = toFields(meta)
    else if (issues.length === 0) console.warn(`${path}: The file has no #meta section.`)
    for (const { message } of issues) console.warn(`${path}: ${message}`)
  } catch (error) {
    console.error(`${path}: The metadata cannot be read.`, error)
  }
  return { path, source, title: fields.title ?? UNTITLED, fields }
}

function toItem(directory: string, notes: Note[]): Item {
  const names = new Set(notes.flatMap(({ fields }) => Object.keys(fields)))
  const fields: Record<string, string> = {}
  for (const name of names) {
    const values = notes.flatMap(({ fields }) => {
      const value = fields[name]
      if (value === undefined) return []
      return name === 'tags' ? value.split(', ') : [value]
    })
    fields[name] = [...new Set(values)].join(', ')
  }
  fields.title ??= UNTITLED
  return { directory, notes, fields }
}

function groupByDirectory(notes: Note[]): Item[] {
  const groups = new Map<string, Note[]>()
  for (const note of notes) {
    const directory = directoryOf(note.path)
    const group = groups.get(directory)
    if (group) group.push(note)
    else groups.set(directory, [note])
  }
  return [...groups].map(([directory, group]) => toItem(directory, group))
}

const notes = sources
  .map(([path, source]) => readNote(path, source))
  .sort((a, b) => compare(a.path, b.path))

/** Sorted by subject, then title. Items without a subject come last. */
export const items = groupByDirectory(notes).sort(
  (a, b) =>
    Number(!a.fields.subject) - Number(!b.fields.subject) ||
    compare(a.fields.subject ?? '', b.fields.subject ?? '') ||
    compare(a.fields.title!, b.fields.title!),
)

/** The items whose metadata contains every word of `query`. */
export function searchItems(query: string): Item[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return items.filter(({ fields }) => {
    const text = Object.values(fields).join('\n').toLowerCase()
    return words.every((word) => text.includes(word))
  })
}

export const findNote = (path: string) => notes.find((note) => note.path === path)

export const findItemOf = (note: Note) => items.find((item) => item.notes.includes(note))

/**
 * The note that a `[[Title]]` link in `from` points to. Notes of the same directory take precedence.
 * A link never points to `from` itself: the pages of an exam note share their title.
 */
export function findLinkedNote(title: string, from: Note): Note | undefined {
  const matches = notes.filter((note) => note !== from && compare(note.title, title) === 0)
  return matches.find((note) => directoryOf(note.path) === directoryOf(from.path)) ?? matches[0]
}

const servedNames = new Map(images)

/** Whether `src` has a scheme or a host, and so does not point into `data/`. */
const isAbsolute = (src: string) => /^([a-z][a-z\d+.-]*:|\/\/)/i.test(src)

/**
 * The URL of an image that `note` refers to, resolved against the note's directory.
 * Null when there is no such file.
 */
export function resolveImage(src: string, note: Note): string | null {
  if (isAbsolute(src)) return src
  const candidates = [src]
  try {
    candidates.push(decodeURIComponent(src))
  } catch {
    // Not percent-encoded: the path is used as written.
  }
  for (const candidate of candidates) {
    const segments = directoryOf(note.path).split('/').filter(Boolean)
    for (const segment of candidate.trim().split(/[\\/]/)) {
      if (segment === '..') segments.pop()
      else if (segment !== '.' && segment !== '') segments.push(segment)
    }
    const servedName = servedNames.get(segments.join('/'))
    if (servedName) return `${import.meta.env.BASE_URL}data/${servedName}`
  }
  return null
}
