// The site menu between its column (large header) and its row (small header).
//
// Both are ordinary layouts (styles.css, by data-nav-density and
// data-header-compact), with their own hover and their own detail lines. Until
// 22 December 2026 the five words changed from the one to the other in a
// single frame, half way through the fold. Now each word has one path from its
// place in the column to its place in the row, and is painted on it: which of
// the two layouts lies underneath still changes on the way, and nobody can see
// it, because each word is moved from wherever that layout has it.
//
// Nobody touches anybody. Going straight, the words ran into each other in the
// middle, so they first go apart sideways while they are still well above one
// another, and then close in on the line: the column leans over into the row.
// The numbers below keep at least 3px between any two of them at every width
// (measured, 390 to 1440px).
const SIDEWAYS_UNTIL = 0.75
const sideways = (fold) => (fold >= SIDEWAYS_UNTIL ? 1 : 1 - (1 - fold / SIDEWAYS_UNTIL) ** 1.5)
const together = (fold) => fold * fold
const lerp = (from, to, t) => from + (to - from) * t

const list = () => document.querySelector(".nav-list")
const items = (nav) => [...nav.querySelectorAll(".nav-item")]

function read(nav) {
  const inner = nav.closest(".header-inner")?.getClientRects()[0]
  if (!inner) return null
  const range = document.createRange()
  const matrix = new DOMMatrixReadOnly(getComputedStyle(nav).transform)
  const scale = matrix.a || 1
  const middle = inner.top + inner.height / 2
  return items(nav).map((item) => {
    const title = item.querySelector(".nav-title")
    const detail = item.querySelector(".nav-detail")
    range.selectNodeContents(title)
    const text = range.getBoundingClientRect()
    const box = item.getClientRects()[0]
    // In the row the words make room for the detail line of a chosen one
    // (nav-spacing-guard.js). That is part of where they go, and not of where
    // the layout has them.
    const aside = (window.__RED_NAV_SPACING__?.shift(item) || 0) * scale
    return {
      right: text.right - inner.right,
      lies: text.right - inner.right - aside,
      top: text.top - middle,
      size: parseFloat(getComputedStyle(title).fontSize) * scale,
      detail: detail ? parseFloat(getComputedStyle(detail).fontSize) * scale : 0,
      scale,
      // Shrunk about the text's own upper right corner.
      origin: `calc(100% - ${((box.right - text.right) / scale).toFixed(2)}px) ${((text.top - box.top) / scale).toFixed(2)}px`,
    }
  })
}

/**
 * `setLayout(small)` puts the menu's column or row into effect, for the
 * measuring as for the page.
 */
export function createHeaderNavFold(setLayout) {
  let plan = null
  let wasSmall = null

  const key = (nav) => [
    window.innerWidth,
    // A detail line that is still being typed goes on taking room in the row.
    ...items(nav).map((item) => `${item.className}:${item.querySelector(".nav-title")?.textContent}:${item.querySelector(".nav-detail")?.textContent.length || 0}`),
  ].join("|")

  const release = (nav) => {
    if (!nav?.hasAttribute("data-nav-folding")) return
    nav.removeAttribute("data-nav-folding")
    for (const item of items(nav)) {
      for (const name of ["translate", "scale", "transform-origin", "--nav-detail-fold"]) item.style.removeProperty(name)
    }
  }

  // Both layouts are read in one task, without their transitions and without
  // the moves of a fold under way; nothing of it is painted.
  const measure = (nav, small) => {
    const folding = nav.hasAttribute("data-nav-folding")
    release(nav)
    nav.setAttribute("data-nav-measuring", "")
    const settled = (layout) => {
      setLayout(layout)
      window.__RED_NAV_SPACING__?.settle()
      return read(nav)
    }
    const other = settled(!small)
    const here = settled(small)
    nav.removeAttribute("data-nav-measuring")
    if (folding) nav.setAttribute("data-nav-folding", "")
    if (!here || !other) return null
    return { key: key(nav), large: small ? other : here, small: small ? here : other }
  }

  return {
    /** The words at `fold` (0 column, 1 row); `small`: which layout is in effect. */
    paint(fold, small) {
      const nav = list()
      if (!nav) return
      if (fold <= 0 || fold >= 1) {
        release(nav)
        wasSmall = null
        return
      }
      if (plan?.key !== key(nav)) plan = measure(nav, small)
      if (!plan) return
      const aside = sideways(fold)
      const closing = together(fold)
      const base = small ? plan.small : plan.large
      nav.setAttribute("data-nav-folding", "")
      // The column needs no room for a detail line: nothing of it is left on
      // the words when they are home.
      if (!small && wasSmall !== false) window.__RED_NAV_SPACING__?.clear()
      wasSmall = small
      items(nav).forEach((item, index) => {
        const from = plan.large[index]
        const to = plan.small[index]
        const lies = base[index]
        if (!from || !to || !lies) return
        const size = lerp(from.size, to.size, aside)
        const x = (lerp(from.right, to.right, aside) - lies.lies) / lies.scale
        const y = (lerp(from.top, to.top, closing) - lies.top) / lies.scale
        item.style.transformOrigin = lies.origin
        item.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`
        item.style.scale = (size / lies.size).toFixed(4)
        // A detail line keeps its own, smaller way of shrinking.
        if (lies.detail) {
          item.style.setProperty("--nav-detail-fold", ((lerp(from.detail, to.detail, aside) / lies.detail) / (size / lies.size)).toFixed(4))
        }
      })
    },
    /** Measure ahead of the first scroll, while nothing else is going on. */
    prepare(small) {
      const nav = list()
      if (nav && plan?.key !== key(nav)) plan = measure(nav, small)
    },
    forget() { plan = null },
  }
}
