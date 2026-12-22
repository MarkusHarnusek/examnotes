import { MarkdownFrame } from '@markusharnusek/markdown-converter/react'
import sample from './notes/sample.mdp?raw'

export default function App() {
  return (
    <main>
      <h1>Exam Notes</h1>
      <p>Deployment test page.</p>
      <div className="note-frame">
        <MarkdownFrame source={sample} theme="inherit" aria-label="Sample note" />
      </div>
    </main>
  )
}
