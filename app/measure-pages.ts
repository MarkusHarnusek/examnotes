import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { convertMarkdown, withLanguage } from '@markusharnusek/markdown-plus'
import type { Browser, Page, Route } from 'playwright-core'
import { transformWithEsbuild } from 'vite'

export interface MeasuredNote {
  /** Absolute path of the `.mdp` file. */
  file: string
  source: string
  /** The language of the note, for the controls inside it. */
  language?: string
}

const inApp = (path: string) => resolve(import.meta.dirname, path)
const packageStyles = fileURLToPath(import.meta.resolve('@markusharnusek/markdown-plus/styles.css'))
const appStyles = inApp('src/index.css')
const paginationScript = inApp('src/pagination.ts')

/** The files besides the notes that determine the page breaks. */
export const layoutFiles = [packageStyles, appStyles, paginationScript]

/** Not a real host: every request to it is answered from the disk. */
const ORIGIN = 'http://examnotes.invalid'

/** Mirrors the elements around a note in Viewer.tsx. */
const DOCUMENT = `<!doctype html>
<html class="markdown-theme">
  <head>
    <link rel="stylesheet" href="/package/styles.css">
    <link rel="stylesheet" href="/index.css">
  </head>
  <body>
    <div id="root"><main class="viewer" data-pages="1"><div class="markdown-frame markdown-theme"></div></main></div>
  </body>
</html>`

async function launchBrowser(): Promise<Browser> {
  const { chromium } = await import('playwright-core')
  const errors: unknown[] = []
  for (const channel of ['chrome', 'msedge']) {
    try {
      return await chromium.launch({ channel })
    } catch (error) {
      errors.push(error)
    }
  }
  throw new AggregateError(errors, 'The page breaks cannot be measured: neither Chrome nor Edge can be started.')
}

/** Reads an image as Viewer.tsx resolves it: relative to the note, and possibly percent-encoded. */
function readImage(source: string, noteFile: string, dataDir: string) {
  const candidates = [source]
  try {
    candidates.push(decodeURIComponent(source))
  } catch {
    // Not percent-encoded: the path is used as written.
  }
  for (const candidate of candidates) {
    const path = resolve(dirname(noteFile), candidate.trim())
    if (!path.startsWith(dataDir + sep)) continue
    try {
      return readFileSync(path)
    } catch {
      // The next candidate may exist. Without one, the note shows a box in place of the image.
    }
  }
  return null
}

async function measure(page: Page, { source, language }: MeasuredNote): Promise<number[]> {
  const { html } = withLanguage(language, () => convertMarkdown(source))
  return page.evaluate(async (html) => {
    const template = document.createElement('template')
    template.innerHTML = html
    const images = [...template.content.querySelectorAll('img')]
    const loaded = images.map((image) => {
      const source = image.getAttribute('src') ?? ''
      if (!/^([a-z][a-z\d+.-]*:|\/\/)/i.test(source)) image.src = `/image?${new URLSearchParams({ source })}`
      image.loading = 'eager'
      return new Promise<void>((resolve) => {
        image.onload = () => resolve()
        image.onerror = () => {
          const box = document.createElement('span')
          box.className = 'missing-image'
          box.textContent = image.alt
          image.replaceWith(box)
          resolve()
        }
      })
    })
    const frame = document.querySelector('.markdown-frame')!
    frame.replaceChildren(template.content)
    await Promise.all(loaded)
    await document.fonts.ready
    const { pagination } = globalThis as unknown as { pagination: typeof import('./src/pagination') }
    return pagination.paginate(frame.querySelector<HTMLElement>('.markdown-body')!)
  }, html)
}

const cache = new Map<string, number[]>()

/**
 * The page breaks of each note, as indexes of the units in `src/pagination.ts`. `imageVersion`
 * must change whenever an image changes. Throws when no browser is installed.
 */
export async function measurePages(notes: MeasuredNote[], dataDir: string, imageVersion: string): Promise<number[][]> {
  const layout = layoutFiles.map((file) => readFileSync(file, 'utf8'))
  const keys = notes.map((note) =>
    createHash('sha256')
      .update(JSON.stringify([note, imageVersion, layout]))
      .digest('hex'),
  )
  if (keys.some((key) => !cache.has(key))) {
    const { code } = await transformWithEsbuild(readFileSync(paginationScript, 'utf8'), paginationScript, {
      format: 'iife',
      globalName: 'pagination',
      sourcemap: false,
    })
    const browser = await launchBrowser()
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 1280 } })
      let current: MeasuredNote | undefined
      await page.route(`${ORIGIN}/**`, (route: Route) => {
        const { pathname, searchParams } = new URL(route.request().url())
        if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: DOCUMENT })
        if (pathname === '/index.css') return route.fulfill({ path: appStyles })
        if (pathname.startsWith('/package/')) {
          return route.fulfill({ path: resolve(dirname(packageStyles), pathname.slice('/package/'.length)) })
        }
        const image = current && readImage(searchParams.get('source') ?? '', current.file, dataDir)
        // SVG is the only image type that browsers do not detect.
        const isSvg = /\.svg$/i.test(searchParams.get('source') ?? '')
        return image ? route.fulfill({ body: image, contentType: isSvg ? 'image/svg+xml' : undefined }) : route.fulfill({ status: 404 })
      })
      await page.goto(`${ORIGIN}/`)
      await page.addScriptTag({ content: code })
      for (const [i, key] of keys.entries()) {
        if (cache.has(key)) continue
        current = notes[i]!
        cache.set(key, await measure(page, current))
      }
    } finally {
      await browser.close()
    }
  }
  return keys.map((key) => cache.get(key)!)
}
