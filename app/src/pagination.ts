/*
 * Divides a converted note into pages. The build runs `paginate` in a browser, and the reader
 * applies the result, so this file must not import anything.
 *
 * The note stays one DOM tree, and blocks outside the shown pages are hidden: the runtime of the
 * notes looks up the questions of an exam inside one element.
 */

/** Hides a block, or a container without a visible block. */
const OFF_PAGE = 'data-off-page'
/** The first block of a page, which has no space above it. */
const PAGE_TOP = 'data-page-top'
/** The first block of the second page, when two are shown. */
const SECOND_PAGE = 'data-second-page'
/** The part of a table or list that `splitAtBreaks` created. */
const PART = 'data-part'

const childrenOf = (body: Element) => [...body.children].filter((child): child is HTMLElement => child.tagName !== 'BR')

const isDivisibleList = (block: Element) => block.matches('.markdown-list, .markdown-ordered-list')
const isDivisibleTable = (block: Element): block is HTMLTableElement => block.matches('table.markdown-table')

function unitsOfBlock(block: HTMLElement): HTMLElement[] {
  const selector = isDivisibleList(block)
    ? ':scope > li'
    : isDivisibleTable(block)
      ? ':scope > tbody > tr'
      : block.matches('.markdown-exam:not([data-paged])')
        ? ':scope > .markdown-exam-page'
        : null
  const units = selector ? [...block.querySelectorAll<HTMLElement>(selector)] : []
  return units.length > 0 ? units : [block]
}

/**
 * The smallest pieces that a page break can separate, in document order: blocks, the items of
 * lists, the rows of tables, and the questions of exams that do not show one at a time.
 */
export const unitsOf = (body: Element) => childrenOf(body).flatMap(unitsOfBlock)

/** The index of the page that contains `target`, or null when it is outside of the units. */
export function pageOf(body: Element, breaks: number[], target: Element): number | null {
  const unit = unitsOf(body).findIndex((unit) => unit.contains(target) || target.contains(unit))
  return unit < 0 ? null : breaks.filter((start) => start <= unit).length - 1
}

function showUnits(body: Element, start: number, end: number, secondStart?: number) {
  let index = 0
  let blanks: Element[] = []
  for (const child of body.children) {
    if (child.tagName === 'BR') {
      blanks.push(child)
      continue
    }
    const block = child as HTMLElement
    let isVisible = false
    let isTop = false
    let isSecondTop = false
    for (const [i, unit] of unitsOfBlock(block).entries()) {
      const isOnPage = index >= start && index < end
      const isSecond = isOnPage && index === secondStart
      const isFirst = isOnPage && index === start
      unit.toggleAttribute(OFF_PAGE, !isOnPage)
      unit.toggleAttribute(PAGE_TOP, isFirst || isSecond)
      unit.toggleAttribute(SECOND_PAGE, isSecond)
      isTop ||= isFirst
      // The header of a table or an exam moves to the second page together with its first unit.
      isSecondTop ||= isSecond && i === 0
      isVisible ||= isOnPage
      index++
    }
    block.toggleAttribute(OFF_PAGE, !isVisible)
    block.toggleAttribute(PAGE_TOP, isTop || isSecondTop)
    if (isSecondTop) for (const unit of block.querySelectorAll(`[${SECOND_PAGE}]`)) unit.removeAttribute(SECOND_PAGE)
    block.toggleAttribute(SECOND_PAGE, isSecondTop)
    // Blank lines belong to the block below them, and do not start a page.
    for (const blank of blanks) blank.toggleAttribute(OFF_PAGE, !isVisible || isTop || isSecondTop)
    blanks = []
  }
  for (const blank of blanks) blank.setAttribute(OFF_PAGE, '')
}

/** Shows `count` pages from the page with the index `first`. The note must be split at its breaks. */
export function showPages(body: Element, breaks: number[], first: number, count: number) {
  const secondStart = count > 1 ? breaks[first + 1] : undefined
  showUnits(body, breaks[first] ?? 0, breaks[first + count] ?? Infinity, secondStart)
}

/** Shows the whole note as it was before the division. */
export function showAll(body: Element) {
  for (const name of [OFF_PAGE, PAGE_TOP, SECOND_PAGE]) {
    for (const element of body.querySelectorAll(`[${name}]`)) element.removeAttribute(name)
  }
  for (const part of body.querySelectorAll(`:scope > [${PART}]`)) {
    // The parts before this one are already gone, so the sibling is the original.
    const original = part.previousElementSibling as HTMLElement
    const items = unitsOfBlock(part as HTMLElement)
    unitsOfBlock(original).at(-1)!.after(...items)
    part.remove()
  }
}

/**
 * Divides the lists and tables that continue on another page, because browsers do not divide
 * a table that can scroll. The items move, so they keep their state.
 */
export function splitAtBreaks(body: Element, breaks: number[]) {
  const units = unitsOf(body)
  for (const start of breaks) {
    const unit = units[start]
    const list = unit?.parentElement
    const block = list?.closest<HTMLElement>('ul, ol, table')
    if (!unit || !list || block?.parentElement !== body || !unit.previousElementSibling) continue

    const siblings = unitsOfBlock(block)
    const position = siblings.indexOf(unit)
    const part = block.cloneNode(false) as HTMLElement
    part.setAttribute(PART, '')
    if (part instanceof HTMLOListElement) part.start = (block as HTMLOListElement).start + position
    let target = part
    if (isDivisibleTable(block)) {
      if (block.tHead) part.append(block.tHead.cloneNode(true))
      target = part.appendChild(document.createElement('tbody'))
    }
    target.append(...siblings.slice(position))
    block.after(part)
  }
}

/** Whether a unit introduces the next one, and so must not end a page. */
const isLeadIn = (unit: HTMLElement | undefined) =>
  unit !== undefined &&
  (unit.matches('.markdown-heading') || (unit.matches('.markdown-paragraph') && unit.textContent!.trimEnd().endsWith(':')))

/**
 * Finds the unit with which each page starts. A page is as high as the `min-height` of the body.
 * A unit that is higher gets a page of its own, which grows.
 */
export function paginate(body: HTMLElement): number[] {
  const height = Number.parseFloat(getComputedStyle(body).minHeight)
  const units = unitsOf(body)
  const fits = (start: number, end: number) => {
    showUnits(body, start, end)
    // Tolerates the rounding of fractional heights.
    return body.getBoundingClientRect().height <= height + 0.5
  }

  body.style.minHeight = '0'
  const breaks: number[] = []
  for (let start = 0; start < units.length; ) {
    breaks.push(start)
    let end = start + 1
    while (end < units.length && fits(start, end + 1)) end++
    if (end < units.length) {
      let last = end
      while (last > start && isLeadIn(units[last - 1])) last--
      // A page of nothing but headings also takes the block that did not fit.
      end = last > start ? last : end + 1
    }
    start = end
  }
  body.style.minHeight = ''
  showAll(body)
  return breaks
}
