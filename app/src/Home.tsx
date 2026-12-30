import { useEffect, useLayoutEffect, useRef, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { scrollerOf } from './bars'
import { linkTo, type Navigate } from './navigation'
import { items, searchItems, type SearchResult } from './notes'

interface HomeProps {
  query: string
  onQueryChange(query: string): void
  navigate: Navigate
}

/** The state of the list when a topic was opened, to restore it when the reader returns. */
const lastView = { query: '', scrollTop: 0, directory: '' }

const isTextField = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable]') !== null

/** Keeps the order of the results, which are sorted by subject. The subject is "" for topics without one. */
function groupBySubject(results: SearchResult[]) {
  const groups = new Map<string, SearchResult[]>()
  for (const result of results) {
    const subject = result.item.fields.subject ?? ''
    const group = groups.get(subject)
    if (group) group.push(result)
    else groups.set(subject, [result])
  }
  return [...groups]
}

export function Home({ query, onQueryChange, navigate }: HomeProps) {
  const { t } = useTranslation()
  const main = useRef<HTMLElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const lastOpened = useRef<HTMLAnchorElement>(null)

  // Runs only when the view opens. The query is then the one of the history entry.
  useLayoutEffect(() => {
    if (main.current) scrollerOf(main.current).scrollTop = query === lastView.query ? lastView.scrollTop : 0
    lastOpened.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return
      if (isTextField(event.target) || document.querySelector('dialog[open]')) return
      event.preventDefault()
      search.current?.focus()
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [])

  if (items.length === 0) {
    return (
      <main className="message" tabIndex={-1}>
        {t('noTopics')}
      </main>
    )
  }

  const results = searchItems(query)
  const isFiltered = query.trim() !== ''

  const changeQuery = (next: string) => {
    if (main.current) scrollerOf(main.current).scrollTop = 0
    onQueryChange(next)
  }

  const clearSearch = () => {
    changeQuery('')
    search.current?.focus()
  }

  const open: Navigate = (path) => {
    lastView.query = query
    lastView.scrollTop = main.current ? scrollerOf(main.current).scrollTop : 0
    lastView.directory = items.find(({ notes }) => notes.some((note) => note.path === path))?.directory ?? ''
    navigate(path)
  }

  return (
    <main ref={main} className="home" tabIndex={-1}>
      <h1 className="visually-hidden">{t('topics')}</h1>
      <p className="intro">{t('intro')}</p>
      <p className="result-count" role="status">
        {results.length === 0
          ? t('noMatches', { query: query.trim() })
          : isFiltered
            ? t('filteredTopicCount', { shown: results.length, count: items.length })
            : t('topicCount', { count: items.length })}
      </p>
      <div className="search-bar">
        <input
          ref={search}
          type="search"
          className="search"
          placeholder={t('searchTopics')}
          aria-label={t('searchTopics')}
          aria-keyshortcuts="/"
          value={query}
          onChange={(event) => changeQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && isFiltered && results.length === 1) open(results[0]!.item.notes[0]!.path)
          }}
        />
      </div>
      {results.length === 0 ? (
        <p className="no-results">
          {t('searchHint')}{' '}
          <button type="button" className="text-button" onClick={clearSearch}>
            {t('clearSearch')}
          </button>
        </p>
      ) : (
        // Not a <table>: the rows are grids, and browsers may drop the semantics of a table with another display.
        <div className="topics" role="table" aria-label={t('topics')}>
          <div role="rowgroup">
            <div className="topic-row topic-header" role="row">
              <span role="columnheader">{t('name')}</span>
              <span role="columnheader">{t('description')}</span>
              <span role="columnheader">{t('testDate')}</span>
              <span role="columnheader">{t('pages')}</span>
            </div>
          </div>
          {groupBySubject(results).map(([subject, group]) => (
            <div key={subject} role="rowgroup" aria-label={subject || t('otherSubject')}>
              <div className="topic-subject" role="row">
                <span role="rowheader">{subject || t('otherSubject')}</span>
              </div>
              {group.map((result) => (
                <TopicRow
                  key={result.item.directory}
                  {...result}
                  open={open}
                  titleRef={result.item.directory === lastView.directory ? lastOpened : undefined}
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </main>
  )
}

interface TopicRowProps extends SearchResult {
  open: Navigate
  titleRef?: Ref<HTMLAnchorElement>
}

function TopicRow({ item: { notes, fields, testDate }, matches, open, titleRef }: TopicRowProps) {
  const { t } = useTranslation()
  const title = fields.title ?? t('untitled')
  return (
    <div className="topic-row topic" role="row">
      <span role="cell">
        <a ref={titleRef} className="topic-title" {...linkTo(notes[0]!.path, open)}>
          {title}
        </a>
      </span>
      <span role="cell">
        {fields.description}
        {matches.length > 0 && <span className="topic-matches">{t('contains', { matches: matches.join(', ') })}</span>}
      </span>
      <span role="cell" className="topic-date">
        {testDate && <span className="topic-date-label">{t('testDateShort')} </span>}
        {testDate}
      </span>
      <span role="cell" className="topic-pages">
        {notes.map(
          ({ path, kind }) =>
            kind && (
              <a key={path} aria-label={`${t(`kind.${kind}`)}: ${title}`} {...linkTo(path, open)}>
                {t(`kind.${kind}`)}
              </a>
            ),
        )}
      </span>
    </div>
  )
}
