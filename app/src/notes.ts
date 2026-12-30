import type { DocumentMeta } from '@markusharnusek/markdown-plus'
import { images, pages } from 'virtual:data'

export interface Note {
  /** Path of the `.mdp` file, relative to `data/`. Identifies the note; it is not displayed. */
  path: string
  /** Loads the text of the file. */
  loadSource(): Promise<string>
  /** Absent when the metadata has none. */
  title?: string
  /** Distinguishes the pages of a topic, which share their title. */
  kind?: 'summary' | 'exam'
  /** The metadata as display text, by field name. Only fields that the file sets. */
  fields: Record<string, string>
  headings: string[]
  /** The start of each page: see pagination.ts. Empty when the note has no pages. */
  breaks: number[]
}

/** A directory that directly contains `.mdp` files. */
export interface Item {
  directory: string
  notes: Note[]
  /** Display text by field name; the distinct values of all notes. */
  fields: Record<string, string>
  /** The date of the test as DD.MM.YYYY, or "". */
  testDate: string
  /** The pages of all notes, or 0 when they are unknown. */
  pageCount: number
}

export interface SearchResult {
  item: Item
  /** The tags, headings and other hidden values that explain why the item matches. */
  matches: string[]
}

const compare = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare

const directoryOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf('/')))

function toFields({ extra, tags, ...standard }: DocumentMeta): Record<string, string> {
  const entries = Object.entries({ ...extra, ...standard, tags: tags.join(', ') })
  return Object.fromEntries(entries.map(([name, value]) => [name, String(value ?? '')]).filter(([, value]) => value))
}

/** The kind that a file name such as `1-SUMMARY.mdp` or `2-EXAM.mdp` states. */
function kindOf(path: string): Note['kind'] {
  const kind = /(?:^|\/)(?:\d+-)?(summary|exam)\.mdp$/i.exec(path)?.[1]?.toLowerCase()
  return kind === 'summary' || kind === 'exam' ? kind : undefined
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
  const testDate = (fields.exam ?? '').replace(/(\d{4})-(\d{2})-(\d{2})/g, '$3.$2.$1')
  const pageCount = notes.reduce((sum, { breaks }) => sum + breaks.length, 0)
  return { directory, notes, fields, testDate, pageCount }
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

const notes = pages
  .map(({ path, meta, headings, breaks, loadSource }): Note => {
    const fields = meta ? toFields(meta) : {}
    return { path, loadSource, title: fields.title, kind: kindOf(path), fields, headings, breaks }
  })
  .sort((a, b) => compare(a.path, b.path))

/** Sorted by subject, then from the latest test to the earliest, then by title. Items without a subject come last. */
export const items = groupByDirectory(notes).sort(
  (a, b) =>
    Number(!a.fields.subject) - Number(!b.fields.subject) ||
    compare(a.fields.subject ?? '', b.fields.subject ?? '') ||
    compare(b.fields.exam ?? '', a.fields.exam ?? '') ||
    compare(a.fields.title ?? '', b.fields.title ?? ''),
)

const VISIBLE_FIELDS = ['title', 'subject', 'description']
/** Tags and the exam date are searched in another form. The other fields would match most topics by accident. */
const SKIPPED_FIELDS = ['tags', 'exam', 'language', 'created', 'updated', 'difficulty']

const withoutMarks = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ß', 'ss')

/** The spellings of `text` to compare: umlauts as plain vowels (u), and written out (ue). */
function toSpellings(text: string): [string, string] {
  const lower = text.toLowerCase().normalize('NFC')
  return [withoutMarks(lower), withoutMarks(lower.replace(/[äöü]/g, '$&e'))]
}

interface SearchText {
  text: string
  spellings: [string, string]
}

const toSearchTexts = (texts: string[]): SearchText[] =>
  [...new Set(texts)].map((text) => ({ text, spellings: toSpellings(text) }))

const searchTexts = new Map(
  items.map((item) => {
    const { fields, notes, testDate } = item
    const others = Object.keys(fields).filter((name) => ![...VISIBLE_FIELDS, ...SKIPPED_FIELDS].includes(name))
    const hidden = [
      ...(fields.tags?.split(', ') ?? []),
      ...others.map((name) => fields[name]!),
      ...notes.flatMap(({ headings }) => headings),
    ]
    const visible = [...VISIBLE_FIELDS.map((name) => fields[name] ?? ''), testDate]
    return [item, { visible: toSearchTexts(visible), hidden: toSearchTexts(hidden) }]
  }),
)

/** Whether a text contains the word. A number matches only as a whole: "3" does not match "2023". */
function createMatcher(word: string) {
  const [plain, writtenOut] = toSpellings(word)
  const number = /^\d+$/.test(word) ? new RegExp(`(?<!\\d)${word}(?!\\d)`) : null
  return ({ text, spellings }: SearchText) =>
    number ? number.test(text) : spellings[0].includes(plain) || spellings[1].includes(writtenOut)
}

/** The items that contain every word of `query` in their metadata or headings. */
export function searchItems(query: string): SearchResult[] {
  const matchers = query.split(/\s+/).filter(Boolean).map(createMatcher)
  return items.flatMap((item) => {
    const { visible, hidden } = searchTexts.get(item)!
    const matches = new Set<string>()
    for (const isMatch of matchers) {
      if (visible.some(isMatch)) continue
      const match = hidden.find(isMatch)
      if (!match) return []
      matches.add(match.text)
    }
    return [{ item, matches: [...matches] }]
  })
}

export const findNote = (path: string) => notes.find((note) => note.path === path)

export const findItemOf = (note: Note) => items.find((item) => item.notes.includes(note))

/**
 * The note that a `[[Title]]` link in `from` points to. Notes of the same directory take precedence.
 * A link never points to `from` itself: the pages of an exam note share their title.
 */
export function findLinkedNote(title: string, from: Note): Note | undefined {
  const matches = notes.filter((note) => note !== from && note.title !== undefined && compare(note.title, title) === 0)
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
