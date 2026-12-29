declare module 'virtual:data' {
  import type { DocumentMeta } from '@markusharnusek/markdown-plus'

  export interface Page {
    /** Relative to `data/`, with forward slashes. */
    path: string
    /** Null when the file has no readable metadata. */
    meta: DocumentMeta | null
    headings: string[]
    loadSource(): Promise<string>
  }

  /** Every `.mdp` file. Its text is a separate chunk, which is loaded on request. */
  export const pages: Page[]
  /** Path of every image file, in the same form, and the name under which it is served in `data/`. */
  export const images: [path: string, servedName: string][]
}
