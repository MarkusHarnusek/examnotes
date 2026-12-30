import { createHash } from 'node:crypto'
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative, sep } from 'node:path'
import { convertMarkdown, readMeta } from '@markusharnusek/markdown-plus'
import type { Plugin } from 'vite'
import { layoutFiles, measurePages } from './measure-pages'

const MODULE_ID = 'virtual:data'
const RESOLVED_ID = `\0${MODULE_ID}`
/** Followed by the ID of a note: the module that contains its text. */
const SOURCE_PREFIX = `${MODULE_ID}/`

const IMAGE_TYPES: Record<string, string> = {
  '.apng': 'image/apng',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
}

const extensionOf = (path: string) => extname(path).toLowerCase()
const isImage = (path: string) => extensionOf(path) in IMAGE_TYPES

const toId = (path: string) => createHash('sha256').update(path).digest('hex').slice(0, 16)

/**
 * The name under which an image is served. It is derived from the path, but is safe in a URL:
 * some static servers, `vite preview` among them, do not find files with `#` or `&` in the path.
 */
const toServedName = (path: string) => toId(path) + extensionOf(path)

/** Reads what the Home view needs, so that the browser loads the text of a note only when it opens. */
function readPage(path: string, source: string) {
  let meta: ReturnType<typeof readMeta>['meta'] = null
  let headings: string[] = []
  try {
    const result = readMeta(source)
    meta = result.meta
    if (!meta && result.issues.length === 0) console.warn(`${path}: The file has no #meta section.`)
    for (const { message } of result.issues) console.warn(`${path}: ${message}`)
    headings = convertMarkdown(source).headings.map(({ text }) => text)
  } catch (error) {
    console.error(`${path}: The metadata or the headings cannot be read.`, error)
  }
  return { path, meta, headings }
}

/**
 * Provides the notes of `dataDir` as `virtual:data`, and serves the images next to them under
 * `data/`. `import.meta.glob` is not an option: it cannot import paths that contain `#`, `?`
 * or `%`, such as a folder named "C#".
 */
export function dataPlugin(dataDir: string): Plugin {
  /** Paths of all files, relative to `dataDir`, with forward slashes. */
  const listFiles = () => {
    if (!existsSync(dataDir)) return []
    return readdirSync(dataDir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(dataDir, join(entry.parentPath, entry.name)).split(sep).join('/'))
  }

  let isBuild = false

  /** The page breaks of each note. Empty lists when they cannot be measured during development. */
  async function readBreaks(notes: { path: string; source: string; language?: string }[], imagePaths: string[]) {
    const imageVersion = imagePaths.map((path) => {
      const { size, mtimeMs } = statSync(join(dataDir, path))
      return [path, size, mtimeMs]
    })
    try {
      return await measurePages(
        notes.map(({ path, ...note }) => ({ ...note, file: join(dataDir, path) })),
        dataDir,
        JSON.stringify(imageVersion),
      )
    } catch (error) {
      if (isBuild) throw error
      console.warn('The notes have no pages, because their page breaks cannot be measured.', error)
      return notes.map(() => [])
    }
  }

  return {
    name: 'examnotes-data',

    configResolved(config) {
      isBuild = config.command === 'build'
    },

    resolveId: (id) => (id === MODULE_ID || id.startsWith(SOURCE_PREFIX) ? `\0${id}` : undefined),

    async load(id) {
      if (!id.startsWith(RESOLVED_ID)) return
      const files = listFiles()
      const notes = files.filter((path) => extensionOf(path) === '.mdp')
      const readSource = (path: string) => readFileSync(join(dataDir, path), 'utf8')

      if (id !== RESOLVED_ID) {
        const path = notes.find((note) => id === `\0${SOURCE_PREFIX}${toId(note)}`)
        return path && `export default ${JSON.stringify(readSource(path))}`
      }

      for (const file of layoutFiles) this.addWatchFile(file)
      const sources = notes.map((path) => ({ path, source: readSource(path) }))
      const infos = sources.map(({ path, source }) => readPage(path, source))
      const breaks = await readBreaks(
        sources.map((note, i) => ({ ...note, language: infos[i]!.meta?.language ?? undefined })),
        files.filter(isImage),
      )
      const pages = infos.map((info, i) => {
        const loadSource = `() => import('${SOURCE_PREFIX}${toId(info.path)}').then((module) => module.default)`
        return `{ ...${JSON.stringify({ ...info, breaks: breaks[i] })}, loadSource: ${loadSource} }`
      })
      return [
        `export const pages = [${pages.join(',\n')}]`,
        `export const images = ${JSON.stringify(files.filter(isImage).map((path) => [path, toServedName(path)]))}`,
      ].join('\n')
    },

    generateBundle() {
      for (const path of listFiles().filter(isImage)) {
        this.emitFile({ type: 'asset', fileName: `data/${toServedName(path)}`, source: readFileSync(join(dataDir, path)) })
      }
    },

    configureServer(server) {
      server.watcher.add(dataDir)
      server.watcher.on('all', (_event, path) => {
        if (!path.startsWith(dataDir + sep)) return
        for (const [id, module] of server.moduleGraph.idToModuleMap) {
          if (id.startsWith(RESOLVED_ID)) server.moduleGraph.invalidateModule(module)
        }
        server.ws.send({ type: 'full-reload' })
      })

      const prefix = `${server.config.base}data/`
      server.middlewares.use((request, response, next) => {
        const url = request.url?.split('?')[0] ?? ''
        if (!url.startsWith(prefix)) return next()
        const name = url.slice(prefix.length)
        const path = listFiles().find((file) => isImage(file) && toServedName(file) === name)
        if (path === undefined) return next()
        response.setHeader('Content-Type', IMAGE_TYPES[extensionOf(path)]!)
        createReadStream(join(dataDir, path)).on('error', next).pipe(response)
      })
    },
  }
}
