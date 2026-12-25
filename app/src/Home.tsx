import { linkTo, type Navigate } from './navigation'
import { items, searchItems } from './notes'

interface HomeProps {
  query: string
  onQueryChange(query: string): void
  navigate: Navigate
}

/** The metadata that the table shows. The search covers all fields. */
const COLUMNS = [
  { field: 'title', label: 'Name' },
  { field: 'subject', label: 'Subject' },
  { field: 'description', label: 'Description' },
]

export function Home({ query, onQueryChange, navigate }: HomeProps) {
  if (items.length === 0) {
    return (
      <main className="message">
        There are no notes yet. 
      </main>
    )
  }

  const results = searchItems(query)
  return (
    <main className="home">
      <input
        type="search"
        className="search"
        placeholder="Search notes"
        aria-label="Search notes"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
      />
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {COLUMNS.map(({ field, label }) => (
                <th key={field} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {results.map(({ directory, notes, fields }) => {
              const { path } = notes[0]!
              return (
                <tr key={directory} onClick={() => navigate(path)}>
                  {COLUMNS.map(({ field }) => (
                    <td key={field} data-field={field}>
                      {field === 'title' ? <a {...linkTo(path, navigate)}>{fields.title}</a> : fields[field]}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="no-results" role="status">
        {results.length === 0 && `No notes match “${query.trim()}”.`}
      </p>
    </main>
  )
}
