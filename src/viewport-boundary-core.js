const PIN_EPSILON_PX = 1.5
const PREVIEW_HEADER_SEAM_EPSILON_PX = 2
const PREVIEW_ABOUT_SEAM_EPSILON_PX = 2
let cachedBoundaryFrame = null
let cachedBoundaryContext = null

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
  const rowSticky = getComputedStyle(expandedRow).position === "sticky"
  // The card pins itself as an article's lead, and as a preview where cards
  // stack (its row has no box there: stacked-project-bar.css).
  const cardSticky = Boolean(expandedCard) && getComputedStyle(expandedCard).position === "sticky"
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
  let top = boundaryContext.headerEdge
  if (
    boundaryContext.expandedBoundary !== null &&
    followingRow(boundaryContext.expandedRow, card, boundaryContext.expandedCard)
  ) {
    top = boundaryContext.expandedBoundary
  }

  return { top, bottom: boundaryContext.bottom }
}

export function boundaryMetrics(bounds) {
  const span = Math.max(1, bounds.bottom - bounds.top)
  return {
    depth: Math.min(
      BOUNDARY_DEPTH_MAX_PX,
      Math.max(BOUNDARY_DEPTH_MIN_PX, span * BOUNDARY_DEPTH_RATIO),
    ),
    hold: Math.min(
      BOUNDARY_HOLD_MAX_PX,
      Math.max(BOUNDARY_HOLD_MIN_PX, span * BOUNDARY_HOLD_RATIO),
    ),
  }
}

export function boundaryStrength(y, bounds, metrics, smooth = (value) => value) {
  const fromTop = y - bounds.top
  const fromBottom = bounds.bottom - y
  if (fromTop <= 0 || fromBottom <= 0) return 1

  const nearest = Math.min(fromTop, fromBottom)
  if (nearest <= metrics.hold) return 1
  if (nearest >= metrics.hold + metrics.depth) return 0
  return 1 - smooth((nearest - metrics.hold) / metrics.depth)
}

export function boundaryVisibility(y, bounds, metrics, smooth = (value) => value) {
  return 1 - boundaryStrength(y, bounds, metrics, smooth)
}
