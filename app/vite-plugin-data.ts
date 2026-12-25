import { createHash } from 'node:crypto'
import { createReadStream, existsSync, readdirSync, readFileSync } from 'node:fs'
import { extname, join, relative, sep } from 'node:path'
import type { Plugin } from 'vite'

const MODULE_ID = 'virtual:data'
const RESOLVED_ID = `\0${MODULE_ID}`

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

/**
 * The name under which an image is served. It is derived from the path, but is safe in a URL:
 * some static servers, `vite preview` among them, do not find files with `#` or `&` in the path.
 */
const toServedName = (path: string) =>
  createHash('sha256').update(path).digest('hex').slice(0, 16) + extensionOf(path)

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

  return {
    name: 'examnotes-data',

    resolveId: (id) => (id === MODULE_ID ? RESOLVED_ID : undefined),

    load(id) {
      if (id !== RESOLVED_ID) return
      const files = listFiles()
      const sources = files
        .filter((path) => extensionOf(path) === '.mdp')
        .map((path) => [path, readFileSync(join(dataDir, path), 'utf8')])
      return [
        `export const sources = ${JSON.stringify(sources)}`,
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
        const module = server.moduleGraph.getModuleById(RESOLVED_ID)
        if (module) server.moduleGraph.invalidateModule(module)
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
