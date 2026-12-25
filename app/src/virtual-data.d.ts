declare module 'virtual:data' {
  /** Path and content of every `.mdp` file. Paths are relative to `data/`, with forward slashes. */
  export const sources: [path: string, source: string][]
  /** Path of every image file, in the same form, and the name under which it is served in `data/`. */
  export const images: [path: string, servedName: string][]
}
