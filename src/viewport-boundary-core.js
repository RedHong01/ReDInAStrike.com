const PIN_EPSILON_PX = 1.5
const PREVIEW_HEADER_SEAM_EPSILON_PX = 2
const PREVIEW_ABOUT_SEAM_EPSILON_PX = 2
let cachedBoundaryFrame = null
let cachedBoundaryContext = null
// In a frame of a scroll the header and the bar take their places first (main.js,
// priority 10): what somebody read before that no longer holds.
globalThis.__RED_SCROLL_FRAME__?.subscribe?.(() => { cachedBoundaryFrame = null }, { priority: 15 })

// Shorten the fade window so rules stay full length deeper into the viewport
// and only begin shrinking when they are visibly close to a boundary.
export const BOUNDARY_DEPTH_RATIO = 0.12
// Keep the rule fully readable until it is closer to the viewport boundary.
// The previous 132px minimum made the top catalogue rule begin shrinking
// while it was still visibly part of the page's main composition.
export const BOUNDARY_DEPTH_MIN_PX = 96
export const BOUNDARY_DEPTH_MAX_PX = 310
export const BOUNDARY_HOLD_RATIO = 0.012
export const BOUNDARY_HOLD_MIN_PX = 6
export const BOUNDARY_HOLD_MAX_PX = 18

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value))

function viewportHeight() {
  return Math.max(
    window.innerHeight || 0,
    document.documentElement.clientHeight || 0,
    window.visualViewport?.height || 0,
    1,
  )
}

function headerBottom(viewportBottom) {
  // The painted edge owns the clipping window. A motion snapshot contains
  // the last requested height, which can differ from the live bottom while
  // CSS layout settles or the header changes its viewport position.
  const header = document.querySelector(".site-header")
  const rect = header?.getBoundingClientRect?.()
  if (rect && Number.isFinite(rect.bottom) && rect.height > 0) {
    return clamp(rect.bottom, 0, viewportBottom)
  }
  const visualBottom = window.__RED_HEADER_MOTION__?.snapshot?.()?.visualBottom
  if (Number.isFinite(visualBottom) && visualBottom > 0) {
    return clamp(visualBottom, 0, viewportBottom)
  }
  return 0
}

function followingRow(expandedRow, targetCard, expandedCard = null) {
  const targetRow = targetCard?.closest?.(".project-row")
  if (!expandedRow || !targetRow) return false
  // Where cards stack, the bar pins by itself and the other card of its own
  // row scrolls under it like any later one.
  if (expandedRow === targetRow) {
    for (let card = expandedCard?.nextElementSibling; card; card = card.nextElementSibling) {
      if (card === targetCard) return true
    }
    return false
  }

  // Some embedded WebKit/page-evaluation contexts do not expose
  // compareDocumentPosition. The catalog rows are sibling sections, so walk
  // the same sibling chain instead of relying on that optional DOM API.
  if (expandedRow.parentElement !== targetRow.parentElement) return false
  for (let row = expandedRow.nextElementSibling; row; row = row.nextElementSibling) {
    if (row === targetRow) return true
  }
  return false
}

function livePreviewRect(expandedCard) {
  const rect = expandedCard?.getBoundingClientRect?.()
  if (!rect || rect.width <= 0 || rect.height <= 0) return null
  return rect
}

/**
 * True once the expanded preview's own top edge has reached the header's
 * painted bottom edge. The header already draws a rule there, so the card must
 * not draw a second one directly under it.
 * Deliberately independent of the sticky test below: below the two-column
 * breakpoint the expanded row stays in normal flow and scrolls its top edge
 * under the header instead of pinning against it.
 */
function previewMeetsHeaderEdge(cardRect, headerEdge) {
  if (!cardRect || cardRect.width <= 0 || cardRect.height <= 0) return false

  // A card that has already scrolled above the header is no longer sharing
  // the header seam.  The previous `top <= edge + epsilon` test treated that
  // entire region as shared, so the card kept its top rule hidden long after
  // it had detached (and could also hide it while the card was still below the
  // header on a non-sticky breakpoint).  Only suppress the card rule while
  // the two painted edges are actually touching.
  const topGap = cardRect.top - headerEdge
  return Math.abs(topGap) <= PREVIEW_HEADER_SEAM_EPSILON_PX &&
    cardRect.bottom >= headerEdge - PREVIEW_HEADER_SEAM_EPSILON_PX
}

function pinnedPreviewBoundary(expandedRow, cardRect, headerEdge, viewportBottom, expandedCard = null) {
  if (!expandedRow || !cardRect) return null
  // On a phone a bar comes in at its pin (main.js, projectPreviewCardCenterTargetY). It is taller
  // than its card, and until it is in, the next card is still on its way down by that much: it lies
  // higher than the bar will end, but not under it, and keeps its dots.
  if (expandedCard?.hasAttribute("data-project-bar-seams") && window.matchMedia?.("(hover: none) and (pointer: coarse)").matches) return null
  // (Or lies where it is pinned, while a phone is being turned: header-touch-fold.js.)
  const sticks = (element) => getComputedStyle(element).position === "sticky" || Boolean(element.hasAttribute?.("data-lies"))
  const rowSticky = sticks(expandedRow)
  // The card pins itself as an article's lead, and as a preview where cards
  // stack (its row has no box there: stacked-project-bar.css).
  const cardSticky = Boolean(expandedCard) && sticks(expandedCard)
  if (!rowSticky && !cardSticky) return null

  const rowRect = expandedRow.getBoundingClientRect?.()
  if (!cardSticky && (!rowRect || rowRect.width <= 0 || rowRect.height <= 0)) return null

  const pinned = cardSticky
    ? cardRect.top <= headerEdge + PIN_EPSILON_PX && cardRect.bottom > headerEdge + PIN_EPSILON_PX
    : rowRect.top <= headerEdge + PIN_EPSILON_PX &&
      rowRect.bottom > headerEdge + PIN_EPSILON_PX &&
      cardRect.top <= headerEdge + PIN_EPSILON_PX &&
      cardRect.bottom > headerEdge + PIN_EPSILON_PX
  if (!pinned) return null

  return clamp(cardSticky ? cardRect.bottom : Math.max(rowRect.bottom, cardRect.bottom), 0, viewportBottom)
}

function firstAfter(element, selector) {
  let next = element?.nextElementSibling
  while (next && !next.matches(selector)) next = next.nextElementSibling
  return next || null
}

/**
 * How far the list has gone under the pinned bar's lower edge. At rest, and
 * while the bar still folds, the next row begins exactly at that edge; only then
 * does it slide under it. (An open article lies between the two: it is not dots,
 * and the row comes after it.)
 */
function slidUnder(expandedCard, expandedRow, edge) {
  if (edge === null) return 0
  // Where cards stack, the other card of the bar's own row comes first.
  let next = firstAfter(expandedCard, ".project-card")
  if (!next?.getClientRects().length) {
    const row = firstAfter(expandedRow, ".project-row")
    next = row?.getClientRects().length ? row : row?.querySelector(".project-card")
  }
  const top = next?.getClientRects()[0]?.top
  return Number.isFinite(top) ? Math.max(0, edge - top) : 0
}

/**
 * Return the live paper/ink clipping window for one card.
 * Later cards use the pinned expanded preview's lower edge as their upper
 * occlusion line, so every binary surface agrees on what is physically hidden.
 */
export function readViewportBoundaryContext(frameTime = null) {
  if (
    Number.isFinite(frameTime) &&
    frameTime === cachedBoundaryFrame &&
    cachedBoundaryContext
  ) {
    return cachedBoundaryContext
  }

  const bottom = viewportHeight()
  const headerEdge = headerBottom(bottom)
  const expandedCard = document.querySelector(".project-card.is-project-preview:not(.project-preview-exit-ghost)")
  const expandedRow = expandedCard?.closest?.(".project-row")
  const expandedRect = livePreviewRect(expandedCard)
  const aboutCard = expandedCard ? document.querySelector(".about-card") : null
  const aboutRect = livePreviewRect(aboutCard)
  const expandedBoundary = pinnedPreviewBoundary(
    expandedRow,
    expandedRect,
    headerEdge,
    bottom,
    expandedCard,
  )

  const context = {
    bottom,
    headerEdge,
    expandedCard,
    expandedRow,
    expandedBoundary,
    expandedReach: slidUnder(expandedCard, expandedRow, expandedBoundary),
    expandedMeetsHeader: previewMeetsHeaderEdge(expandedRect, headerEdge),
    expandedMeetsAbout: Boolean(
      expandedRect &&
      aboutRect &&
      Math.abs(expandedRect.bottom - aboutRect.top) <= PREVIEW_ABOUT_SEAM_EPSILON_PX,
    ),
  }
  if (Number.isFinite(frameTime)) {
    cachedBoundaryFrame = frameTime
    cachedBoundaryContext = context
  }
  return context
}

export function viewportBoundsForCard(card = null, context = null) {
  const boundaryContext = context || readViewportBoundaryContext()
  const { headerEdge: windowTop, bottom } = boundaryContext
  if (
    boundaryContext.expandedBoundary !== null &&
    followingRow(boundaryContext.expandedRow, card, boundaryContext.expandedCard)
  ) {
    return {
      top: boundaryContext.expandedBoundary,
      bottom,
      windowTop,
      reach: boundaryContext.expandedReach,
      edge: boundaryContext.expandedCard,
    }
  }

  return { top: windowTop, bottom, windowTop, reach: 0, edge: null }
}

function zoneOf(span) {
  return {
    depth: Math.min(BOUNDARY_DEPTH_MAX_PX, Math.max(BOUNDARY_DEPTH_MIN_PX, span * BOUNDARY_DEPTH_RATIO)),
    hold: Math.min(BOUNDARY_HOLD_MAX_PX, Math.max(BOUNDARY_HOLD_MIN_PX, span * BOUNDARY_HOLD_RATIO)),
  }
}

/**
 * Where dots thin out. The header's edge and the window's lower one are always
 * there, and so is their zone (`hold`, `depth`), for every card. A project's bar
 * pins in the middle of the page, folds, and is pushed out by what comes after
 * it: its zone (`bar`) is only as deep as the cards have gone under it, so that
 * it opens and closes with the page. All of it depends on nothing but where
 * things are, and there is no step in it anywhere.
 * Between `clearFrom` and `clearTo` nothing is gone.
 */
export function boundaryMetrics(bounds) {
  const windowTop = bounds.windowTop ?? bounds.top
  const zone = zoneOf(Math.max(1, bounds.bottom - windowTop))
  let bar = null
  if (bounds.reach > 0) {
    const full = zoneOf(Math.max(1, bounds.bottom - bounds.top))
    const open = Math.min(1, bounds.reach / (full.hold + full.depth))
    bar = { hold: full.hold * open, depth: full.depth * open }
  }
  return {
    ...zone,
    bar,
    clearFrom: Math.max(windowTop + zone.hold + zone.depth, bar ? bounds.top + bar.hold + bar.depth : 0),
    clearTo: bounds.bottom - zone.hold - zone.depth,
  }
}

function strengthFromEdge(distance, { hold, depth }, smooth) {
  if (distance <= hold) return 1
  if (distance >= hold + depth) return 0
  return 1 - smooth((distance - hold) / depth)
}

/** How much of what lies at `y` is gone, 0 to 1. */
export function boundaryStrength(y, bounds, metrics, smooth = (value) => value) {
  if (y <= bounds.top || y >= bounds.bottom) return 1
  return Math.max(
    strengthFromEdge(y - (bounds.windowTop ?? bounds.top), metrics, smooth),
    strengthFromEdge(bounds.bottom - y, metrics, smooth),
    metrics.bar ? strengthFromEdge(y - bounds.top, metrics.bar, smooth) : 0,
  )
}

export function boundaryVisibility(y, bounds, metrics, smooth = (value) => value) {
  return 1 - boundaryStrength(y, bounds, metrics, smooth)
}
