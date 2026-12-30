import { PUBLISHED_DITHER_CONFIG } from "./dither-default.js?v=20260905-perf1"
import { canSample, prepareCard, renderCard } from "./dither-engine.js?v=20261222-tone1"
import { boundaryRevealMotionConfig } from "./motion-default.js?v=20260905-perf1"
import {
  binaryGridNeedsUpdate,
  logicalGridForMedia,
  picturePlacement,
  whenPictureIsThere,
} from "./binary-surface-core.js?v=20260905-perf1"
import {
  cancelReveal,
  colourHoldsCard,
  paintViewportDitherRevealNow,
  prepareBoundaryNoise,
  refreshViewportDitherReveals,
  resetViewportDitherRevealSequence,
  trackViewportDitherReveal,
} from "./reveal-motion.js?v=20261228-place1"
import {
  DITHER_RESIZE_SNOW_CLASS,
  cancelDitherResizeSnow,
  playPreparedDitherResizeSnow,
  prepareDitherInitialSnow,
  prepareDitherResizeSnow,
} from "./dither-resize-snow.js?v=20261228-place1"

const PUBLIC_STYLE_ID = "red-dither-public-runtime-style"
// One more each time the styles below change.
const PUBLIC_STYLE_VERSION = "13"
const ROOT_MODE_ATTRIBUTE = "data-red-published-dither"
const ACTIVE_COLOR_MOTION_ATTRIBUTE = "data-active-color-motion"
const ACTIVE_COLOR_RESTORE_READY_ATTRIBUTE = "data-active-color-restore-ready"
const CATEGORY_ENTER_DITHER_ATTRIBUTE = "data-dither-category-enter-reveal"
const ONGOING_GAME_PROJECT_PATH = "/ongoing-game-project"
const PRIORITY_MARGIN = 760
const REVEAL_MARGIN = 920
const TOUCH_PRIORITY_VIEWPORTS = 1.45
const TOUCH_CATEGORY_PRIORITY_VIEWPORTS = 1.85
const DESKTOP_PRIORITY_VIEWPORTS = 1.05
const DESKTOP_CATEGORY_PRIORITY_VIEWPORTS = 1.35
const TOUCH_REVEAL_VIEWPORTS = 1.7
const DESKTOP_REVEAL_VIEWPORTS = 1.35
const PRIORITY_FRAME_BUDGET_MS = 5.25
const IDLE_TIMEOUT_MS = 650
// Where a browser does not say when it is idle (Safari): from card to card, and between
// the steps of one.
const IDLE_CARD_GAP_MS = 48
const IDLE_STEP_GAP_MS = 12
// Where it does: so much of the moment has to be left for the next step.
const IDLE_STEP_ROOM_MS = 5
const RESIZE_SETTLE_MS = 90
const TOUCH_CATEGORY_PRELOAD_VIEWPORTS = 4.2
const DESKTOP_CATEGORY_PRELOAD_VIEWPORTS = 2.6
const TOUCH_SCROLL_REFRESH_MS = 64
const DESKTOP_SCROLL_REFRESH_MS = 96
const SCROLL_SETTLE_MS = 180
// How soon it is asked again whether the bar has landed.
const BAR_WAIT_MS = 80
// Dots made beforehand (prepareStep): not before the page has been still so long, nor
// in the first moments of a visit; in Safari one small step at a time with room
// between them.
const PREPARE_REST_MS = 360
const PREPARE_FIRST_MS = 1600
const PREPARE_GAP_MS = 60
const PREPARE_SLICE_MS = 4

const state = {
  destroyed: false,
  renderFrame: 0,
  revealRefreshFrame: 0,
  scrollUnsubscribe: null,
  priorityFrame: 0,
  scrollFrame: 0,
  scrollTimer: 0,
  scrollSettleTimer: 0,
  scrollActiveUntil: 0,
  lastScrollRefreshAt: 0,
  idleHandle: 0,
  idleWaitTimer: 0,
  idleGap: IDLE_CARD_GAP_MS,
  prepareTimer: 0,
  prepareHandle: 0,
  prepareFrom: 0,
  prepareList: null,
  preparing: "",
  prepared: "",
  resizeTimer: 0,
  resizedInMotion: false,
  layoutSettleTimers: new Set(),
  generation: 0,
  priorityQueue: [],
  idleQueue: [],
  pendingCards: new WeakMap(),
  appObserver: null,
  catalogObserver: null,
  resizeObserver: null,
  cardObserver: null,
  observedMedia: new Set(),
  observedCards: new Set(),
  boundImages: new WeakSet(),
  revealSignatures: new WeakMap(),
  revealSequenceKey: "",
  lastModeBroadcast: "",
  perf: {
    priorityRendered: 0,
    idleRendered: 0,
    maxCardRenderMs: 0,
    lastCardRenderMs: 0,
    skippedCssResize: 0,
    logicalResizeRenders: 0,
    skippedUpToDate: 0,
    enqueued: 0,
    revealRefreshes: 0,
  },
}

function currentSequenceKey(catalog) {
  return `${catalog?.dataset.activeFilter || ""}|${publishedMode()}`
}

function catalogIsEnteringFilter(catalog) {
  const phase = catalog?.dataset?.filterPhase || ""
  return Boolean(
    catalog?.dataset?.activeFilter &&
    (phase === "entering" || phase === "settling" || phase === "color-snow")
  )
}

function allowCategoryEnterDitherSnow(card, catalog, activeCanvas) {
  return Boolean(
    !activeCanvas &&
    isMutedByActiveFilter(card, catalog) &&
    (catalogIsEnteringFilter(catalog) || card?.hasAttribute?.(CATEGORY_ENTER_DITHER_ATTRIBUTE))
  )
}

function initialDitherSnowDuration(catalog, tier, reason) {
  const fallback = tier === "priority" ? 560 : 460
  if (reason !== "category-enter") return fallback

  const planned = Number(catalog?.dataset?.colorSnowEnterDurationMs)
  if (!Number.isFinite(planned) || planned <= 0) return tier === "priority" ? 660 : 540
  return Math.round(Math.min(920, Math.max(fallback, planned * 0.72)))
}

function publishedMode() {
  return PUBLISHED_DITHER_CONFIG?.mode || "native"
}

function publishedIsGenerated() {
  return publishedMode() !== "native"
}

function imageSource(img) {
  return img?.currentSrc || img?.src || ""
}

function ensurePublicStyles() {
  let style = document.getElementById(PUBLIC_STYLE_ID)
  if (style?.dataset.version === PUBLIC_STYLE_VERSION) return
  if (!style) {
    style = document.createElement("style")
    style.id = PUBLIC_STYLE_ID
    document.head.appendChild(style)
  }
  style.dataset.version = PUBLIC_STYLE_VERSION
  style.textContent = `
    .project-media { overflow: hidden; }
    .dither-preview-canvas {
      position: absolute;
      inset: 0;
      z-index: 6 !important;
      display: block;
      width: 100% !important;
      height: 100% !important;
      max-width: none !important;
      max-height: none !important;
      background: transparent;
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      image-rendering: pixelated;
      image-rendering: crisp-edges;
      transition: opacity var(--catalog-muted-hover-ms, 475ms) cubic-bezier(0.22, 1, 0.36, 1);
    }
    /* A card of dots never shows its picture unless somebody asks for it: the
       pointer (is-muted-restore-intent, active-color-snow.js), or a project
       that opens and to which it is just giving way (data-binary-handoff,
       below), when its picture stays until the dots lie over it. One whose
       dots are not made yet is paper, and is printed in when they are. */
    html[${ROOT_MODE_ATTRIBUTE}]:not([${ROOT_MODE_ATTRIBUTE}="native"])
      .catalog[data-active-filter] .project-card.is-filter-muted .project-media > img {
      opacity: 0 !important;
      visibility: hidden !important;
    }
    html[${ROOT_MODE_ATTRIBUTE}]:not([${ROOT_MODE_ATTRIBUTE}="native"])
      .catalog[data-active-filter] .project-card.is-filter-muted.is-muted-restore-intent[${ACTIVE_COLOR_RESTORE_READY_ATTRIBUTE}="true"]
      .project-media > img {
      opacity: 1 !important;
      visibility: visible !important;
    }
    html[${ROOT_MODE_ATTRIBUTE}]:not([${ROOT_MODE_ATTRIBUTE}="native"])
      .catalog[data-active-filter] .project-card.is-filter-muted .project-halftone {
      opacity: 0 !important;
      visibility: hidden !important;
      display: none !important;
    }
    html[${ROOT_MODE_ATTRIBUTE}]:not([${ROOT_MODE_ATTRIBUTE}="native"])
      .catalog[data-active-filter] .project-card.is-filter-muted
      .dither-preview-canvas[data-active="true"] {
      opacity: 1 !important;
      visibility: visible !important;
    }
    html[${ROOT_MODE_ATTRIBUTE}]:not([${ROOT_MODE_ATTRIBUTE}="native"])
      .catalog[data-active-filter] .project-card.is-filter-muted.is-muted-restore-intent[${ACTIVE_COLOR_RESTORE_READY_ATTRIBUTE}="true"]
      .dither-preview-canvas[data-active="true"] {
      opacity: 0 !important;
    }
    html[${ROOT_MODE_ATTRIBUTE}]:not([${ROOT_MODE_ATTRIBUTE}="native"])
      .catalog[data-active-filter] .project-card.is-filter-muted.is-muted-restore-return
      .dither-preview-canvas[data-active="true"] {
      opacity: 1 !important;
    }
    /* Giving way to an open project, a card turns to dots the way it comes back
       from them: the plate is laid over the picture dot by dot
       (binary-pixel-handoff.js), and until it is complete the picture stays
       under it, not the finished dots. */
    html[${ROOT_MODE_ATTRIBUTE}]:not([${ROOT_MODE_ATTRIBUTE}="native"])
      .catalog[data-active-filter][data-project-preview-filter="true"]
      .project-card.is-filter-muted[data-binary-handoff^="in"] .project-media > img {
      opacity: 1 !important;
      visibility: visible !important;
    }
    html[${ROOT_MODE_ATTRIBUTE}]:not([${ROOT_MODE_ATTRIBUTE}="native"])
      .catalog[data-active-filter][data-project-preview-filter="true"]
      .project-card.is-filter-muted[data-binary-handoff^="in"]
      :is(.dither-preview-canvas[data-active="true"], .dither-reveal-canvas) {
      opacity: 0 !important;
      visibility: hidden !important;
    }
  `
}

function applyPublishedModeState() {
  const mode = publishedMode()
  document.documentElement.setAttribute(ROOT_MODE_ATTRIBUTE, mode)
  if (state.lastModeBroadcast === mode) return
  state.lastModeBroadcast = mode
  window.dispatchEvent(new CustomEvent("red:public-dither-ready", {
    detail: { mode, generated: mode !== "native" },
  }))
}

function activeCatalog() {
  return document.querySelector(".catalog")
}

function pageIsVisible() {
  return document.visibilityState !== "hidden"
}

function viewportHeight() {
  return Math.max(
    window.innerHeight || 0,
    document.documentElement.clientHeight || 0,
    window.visualViewport?.height || 0,
    1,
  )
}

function usesTouchViewport() {
  return (
    (navigator.maxTouchPoints || 0) > 0 ||
    window.matchMedia?.("(pointer: coarse)")?.matches === true
  )
}

function headerLayoutInMotion() {
  return document.documentElement.dataset.headerMotion === "moving"
}

function scrollIsActive() {
  return performance.now() < state.scrollActiveUntil
}

function resamplingIsDeferred() {
  return headerLayoutInMotion() || scrollIsActive()
}

function clearScrollSettleTimer() {
  if (!state.scrollSettleTimer) return
  clearTimeout(state.scrollSettleTimer)
  state.scrollSettleTimer = 0
}

function scheduleSettledDitherWork() {
  if (state.destroyed || !pageIsVisible() || state.scrollSettleTimer) return
  const waitForScroll = Math.max(0, state.scrollActiveUntil - performance.now())
  const wait = headerLayoutInMotion() ? Math.max(50, waitForScroll) : waitForScroll
  state.scrollSettleTimer = window.setTimeout(() => {
    state.scrollSettleTimer = 0
    if (resamplingIsDeferred()) {
      scheduleSettledDitherWork()
      return
    }
    const everyCard = state.resizedInMotion
    state.resizedInMotion = false
    const catalog = activeCatalog()
    if (!catalog?.dataset?.activeFilter || !publishedIsGenerated()) return
    queueMutedCards(catalog, everyCard ? [...catalog.querySelectorAll(".project-card.is-filter-muted")] : visibleMutedCardsForWork(catalog))
    requestRevealRefresh()
  }, wait)
}

function priorityMargin(catalog) {
  const touch = usesTouchViewport()
  const factor = catalogIsEnteringFilter(catalog)
    ? touch ? TOUCH_CATEGORY_PRIORITY_VIEWPORTS : DESKTOP_CATEGORY_PRIORITY_VIEWPORTS
    : touch ? TOUCH_PRIORITY_VIEWPORTS : DESKTOP_PRIORITY_VIEWPORTS
  return Math.max(PRIORITY_MARGIN, Math.round(viewportHeight() * factor))
}

function revealMargin() {
  const factor = usesTouchViewport() ? TOUCH_REVEAL_VIEWPORTS : DESKTOP_REVEAL_VIEWPORTS
  return Math.max(REVEAL_MARGIN, Math.round(viewportHeight() * factor))
}

function categoryPreloadMargin(catalog) {
  const activeFilter = Boolean(catalog?.dataset?.activeFilter)
  if (!activeFilter) return priorityMargin(catalog)
  const factor = usesTouchViewport()
    ? TOUCH_CATEGORY_PRELOAD_VIEWPORTS
    : DESKTOP_CATEGORY_PRELOAD_VIEWPORTS
  return Math.max(priorityMargin(catalog), Math.round(viewportHeight() * factor))
}

function applyCategoryAliases(catalog) {
  if (!catalog || catalog.dataset.activeFilter !== "game") return
  const ongoingGameLink = [...catalog.querySelectorAll("a.project-card[href]")]
    .find((link) => {
      try {
        const pathname = new URL(link.href, window.location.href).pathname.replace(/\/+$/, "")
        return pathname.endsWith(ONGOING_GAME_PROJECT_PATH)
      } catch {
        return String(link.getAttribute("href") || "").includes("ongoing-game-project")
      }
    })
  const card = ongoingGameLink?.closest(".project-card")
  if (!card) return
  card.dataset.categoryAlias = "game"
  card.classList.remove("is-filter-muted", "is-muted-restore-intent", "is-muted-restore-return")
}

function isMutedByActiveFilter(card, catalog) {
  return Boolean(
    publishedIsGenerated() &&
    catalog?.dataset.activeFilter &&
    card?.classList.contains("is-filter-muted")
  )
}

function activeColorOwnsCard(card) {
  return (
    card?.getAttribute?.(ACTIVE_COLOR_MOTION_ATTRIBUTE) === "true" ||
    (
      card?.classList?.contains("is-muted-restore-intent") &&
      card?.getAttribute?.(ACTIVE_COLOR_RESTORE_READY_ATTRIBUTE) === "true"
    )
  )
}

// The card beside an open project has no box as long as that is open. One without a
// box says it lies at the window's upper edge, and came first: its dots held up those
// of the cards that can be seen. It is the next one after them, for it comes back as
// soon as the project closes, and comes back as dots.
const BESIDE_THE_WINDOW_PX = 1
const hasNoBox = (card) => !card?.getClientRects?.().length

function viewportDistance(card) {
  const rect = card?.getBoundingClientRect?.()
  if (!rect) return Number.POSITIVE_INFINITY
  if (!rect.width && !rect.height) return BESIDE_THE_WINDOW_PX
  const height = viewportHeight()
  if (rect.bottom >= 0 && rect.top <= height) return 0
  if (rect.top > height) return rect.top - height
  return Math.max(0, -rect.bottom)
}

function revealSignature(card, catalog, canvas) {
  const img = card.querySelector(".project-media img")
  return [
    catalog?.dataset.activeFilter || "",
    publishedMode(),
    img?.currentSrc || img?.src || "",
    canvas?.dataset?.ditherRenderSignature || "",
    `${canvas?.dataset?.ditherColumns || canvas?.width || 0}x${canvas?.dataset?.ditherRows || canvas?.height || 0}`,
  ].join("|")
}

function armReveal(card, catalog) {
  if (!isMutedByActiveFilter(card, catalog)) return false
  if (activeColorOwnsCard(card)) {
    releaseUnlessHeld(card)
    return false
  }
  const img = card.querySelector(".project-media img")
  const canvas = card.querySelector('.dither-preview-canvas[data-active="true"]')
  if (!img?.complete || img.naturalWidth <= 0 || !canvas || canvas.width <= 1 || canvas.height <= 1) return false
  const signature = revealSignature(card, catalog, canvas)
  const existing = card.querySelector(".dither-reveal-canvas")
  if (state.revealSignatures.get(card) === signature && existing) return true
  state.revealSignatures.set(card, signature)
  const revealConfig = boundaryRevealMotionConfig()
  if (existing) {
    const painted = paintViewportDitherRevealNow(card, canvas, revealConfig)
    if (painted?.ready === true) return true
  }
  return trackViewportDitherReveal(card, canvas, revealConfig)
}

function releaseReveal(card, { forgetSignature = true } = {}) {
  cancelReveal(card, { remove: true })
  if (forgetSignature) state.revealSignatures.delete(card)
}

// A card in the pointer's colour goes back to these very dots: they stay.
function releaseUnlessHeld(card) {
  if (!colourHoldsCard(card)) releaseReveal(card, { forgetSignature: false })
}

function requestRevealRefresh(options = {}) {
  if (state.destroyed || state.revealRefreshFrame || !pageIsVisible()) return
  state.revealRefreshFrame = requestAnimationFrame(() => {
    state.revealRefreshFrame = 0
    if (state.destroyed || !pageIsVisible()) return
    state.perf.revealRefreshes += 1
    refreshViewportDitherReveals({ linger: false, ...options })
  })
}

function ditherCanvasIsCurrent(card, catalog) {
  if (!isMutedByActiveFilter(card, catalog)) return false
  const media = card?.querySelector?.(".project-media")
  const img = media?.querySelector?.("img")
  const canvas = media?.querySelector?.('.dither-preview-canvas[data-active="true"]')
  if (!img?.complete || img.naturalWidth <= 0 || !canvas || canvas.width <= 1 || canvas.height <= 1) return false
  if ((canvas.dataset.ditherMode || "native") !== publishedMode()) return false
  if (canvas.dataset.ditherSource !== imageSource(img)) return false
  if (canvas.dataset.ditherPlacement !== picturePlacement(img)) return false
  if (canvas.dataset.ditherSurfaceVersion !== "1" && publishedIsGenerated()) return false
  return !binaryGridNeedsUpdate(canvas, media, PUBLISHED_DITHER_CONFIG)
}

// The card shows its picture under the pointer, and the dots under it are old: the
// window has another width since it was lit. They are made anew there, where nobody
// sees it, and the card goes back to the right ones.
function oldDotsLieUnseen(card, catalog) {
  return (
    card.getAttribute(ACTIVE_COLOR_RESTORE_READY_ATTRIBUTE) === "true" &&
    card.getAttribute(ACTIVE_COLOR_MOTION_ATTRIBUTE) !== "true" &&
    !ditherCanvasIsCurrent(card, catalog)
  )
}

function cancelScheduledWork() {
  state.generation += 1
  state.priorityQueue.length = 0
  state.idleQueue.length = 0
  state.pendingCards = new WeakMap()
  if (state.priorityFrame) cancelAnimationFrame(state.priorityFrame)
  state.priorityFrame = 0
  if (state.idleHandle) {
    if ("cancelIdleCallback" in window) window.cancelIdleCallback(state.idleHandle)
    else clearTimeout(state.idleHandle)
  }
  state.idleHandle = 0
}

function visibleMutedCardsForWork(catalog) {
  if (!catalog?.dataset?.activeFilter || !publishedIsGenerated()) return []
  const margin = categoryPreloadMargin(catalog)
  return [...catalog.querySelectorAll(".project-card.is-filter-muted")]
    .filter((card) => viewportDistance(card) <= margin)
}

function refreshViewportDitherWork() {
  const catalog = activeCatalog()
  if (!catalog?.dataset?.activeFilter || !publishedIsGenerated()) return false
  // Header compaction changes the card width every frame. Wait for its final
  // geometry before resampling, otherwise resize snow briefly hides the
  // viewport-boundary snow during an otherwise continuous scroll.
  if (resamplingIsDeferred()) return false
  const cards = visibleMutedCardsForWork(catalog)
  if (!cards.length) return false
  queueMutedCards(catalog, cards)
  return true
}

function clearPendingCard(card) {
  if (!card) return
  state.pendingCards.delete(card)
  card.removeAttribute("data-dither-pending")
}

// Its picture has come, or can be looked at at last.
function askAgain(card) {
  if (state.destroyed) return
  clearPendingCard(card)
  const catalog = card?.closest?.(".catalog")
  if (card?.isConnected && catalog) queueMutedCards(catalog, [card])
  else requestRender()
  requestRevealRefresh()
}

function bindImageLoad(img, card = null) {
  if (!img || img.complete || state.boundImages.has(img)) return
  state.boundImages.add(img)
  const handleReady = () => {
    img.removeEventListener("load", handleReady)
    img.removeEventListener("error", handleReady)
    // Whoever waits for it the next time (Safari loads the picture of a card
    // that was moved again) has to be heard too, or the card stays without dots.
    state.boundImages.delete(img)
    askAgain(card)
  }
  img.addEventListener("load", handleReady, { passive: true })
  img.addEventListener("error", handleReady, { passive: true })
}

function primeImageForDither(img, distance, catalog) {
  if (!img || !catalog?.dataset?.activeFilter) return
  if (distance > categoryPreloadMargin(catalog)) return

  img.loading = "eager"
  if ("fetchPriority" in img) {
    img.fetchPriority = distance <= priorityMargin(catalog) ? "high" : "auto"
  }
}

function renderOne(card, catalog, generation, tier) {
  // Its turn has come, whatever comes of it. Left as pending, a card that is none of
  // the dots just now (its project has been opened meanwhile) was never asked for
  // again, and came home without them.
  clearPendingCard(card)
  if (
    state.destroyed ||
    generation !== state.generation ||
    !card?.isConnected ||
    !isMutedByActiveFilter(card, catalog)
  ) return false
  if (activeColorOwnsCard(card) && !oldDotsLieUnseen(card, catalog)) return false

  const img = card.querySelector(".project-media img")
  bindImageLoad(img, card)
  if (!img?.complete || img.naturalWidth <= 0) return false
  if (!canSample(card, PUBLISHED_DITHER_CONFIG)) {
    whenPictureIsThere(img, () => askAgain(card))
    return false
  }

  const media = card.querySelector(".project-media")
  const activeCanvas = media?.querySelector('.dither-preview-canvas[data-active="true"]')
  // Printed in from blank paper, a card that was in colour a moment ago would
  // lose its picture in one frame: beside an open project the plate alone does
  // it (see the styles above).
  const givesWay = catalog?.dataset.projectPreviewFilter === "true" && card.hasAttribute("data-binary-handoff")
  const initialSnowReason = givesWay
    ? ""
    : allowCategoryEnterDitherSnow(card, catalog, activeCanvas)
      ? "category-enter"
      : "initial"
  const preparedSnow = activeCanvas
    ? prepareDitherResizeSnow(card, PUBLISHED_DITHER_CONFIG)
    : initialSnowReason
      ? prepareDitherInitialSnow(card, PUBLISHED_DITHER_CONFIG, {
          reason: initialSnowReason,
          durationMs: initialDitherSnowDuration(catalog, tier, initialSnowReason),
        })
      : null
  const started = performance.now()
  renderCard(card, PUBLISHED_DITHER_CONFIG)
  const elapsed = performance.now() - started
  state.perf.lastCardRenderMs = elapsed
  state.perf.maxCardRenderMs = Math.max(state.perf.maxCardRenderMs, elapsed)
  if (tier === "idle") state.perf.idleRendered += 1
  else state.perf.priorityRendered += 1

  const canvas = card.querySelector(".dither-preview-canvas")
  if (!canvas) {
    media?.removeAttribute("data-dither-ready")
    cancelDitherResizeSnow(card)
    return false
  }
  // The canvas has an opacity transition for hover restores.  During the
  // initial image → dither handoff that transition would start from 0 while
  // the source image is hidden, exposing a blank/paper frame.  Disable it for
  // this single atomic commit, then restore the normal transition on the next
  // frame so later interactions keep their easing.
  canvas.style.transition = "none"
  canvas.dataset.active = "true"
  canvas.dataset.publishedMode = publishedMode()
  media?.setAttribute("data-dither-ready", "true")
  card.removeAttribute(CATEGORY_ENTER_DITHER_ATTRIBUTE)
  playPreparedDitherResizeSnow(preparedSnow)
  requestAnimationFrame(() => {
    if (!canvas.isConnected || canvas.dataset.active !== "true") return
    canvas.style.removeProperty("transition")
  })

  const distance = viewportDistance(card)
  if (hasNoBox(card)) window.__RED_BINARY_PIXEL_HANDOFF__?.prepare?.(canvas.width, canvas.height)
  if (distance <= revealMargin()) {
    if (armReveal(card, catalog)) requestRevealRefresh()
  }
  return true
}

// A project's bar is on its way, or the page glides to a clicked card first
// (main.js). What cannot be seen yet waits until it has landed: a card's dots take
// longer than what a frame of the bar leaves over.
function barIsUnderWay() {
  const { projectPreviewTransition, projectPreviewScrollMotion, projectPreviewAnchor } = document.documentElement.dataset
  return Boolean(projectPreviewTransition || projectPreviewScrollMotion || projectPreviewAnchor)
}

function processPriorityQueue() {
  state.priorityFrame = 0
  if (state.destroyed || !pageIsVisible()) return
  const catalog = activeCatalog()
  if (!catalog) return
  const generation = state.generation
  const started = performance.now()
  let rendered = 0

  while (state.priorityQueue.length) {
    const card = state.priorityQueue.shift()
    const pending = state.pendingCards.get(card)
    if (!pending || pending.generation !== generation || pending.tier !== "priority") continue
    renderOne(card, catalog, generation, "priority")
    rendered += 1
    if (rendered >= 1 || performance.now() - started >= PRIORITY_FRAME_BUDGET_MS) break
  }

  if (state.priorityQueue.length && pageIsVisible()) {
    state.priorityFrame = requestAnimationFrame(processPriorityQueue)
  }
  else scheduleIdleQueue()
}

function schedulePriorityQueue() {
  if (state.destroyed || state.priorityFrame || !pageIsVisible() || !state.priorityQueue.length) return
  state.priorityFrame = requestAnimationFrame(processPriorityQueue)
}

function processIdleQueue(deadline) {
  state.idleHandle = 0
  if (state.destroyed || !pageIsVisible()) return
  if (scrollIsActive()) {
    scheduleSettledDitherWork()
    return
  }
  if (barIsUnderWay()) {
    scheduleIdleQueue()
    return
  }
  const catalog = activeCatalog()
  if (!catalog) return
  const generation = state.generation
  let rendered = 0
  state.idleGap = IDLE_CARD_GAP_MS

  while (state.idleQueue.length) {
    const card = state.idleQueue.shift()
    const pending = state.pendingCards.get(card)
    if (!pending || pending.generation !== generation || pending.tier !== "idle") continue

    const lowTime = deadline?.timeRemaining && deadline.timeRemaining() < 5 && !deadline.didTimeout
    if (lowTime && rendered > 0) {
      state.idleQueue.unshift(card)
      break
    }

    // Its picture on the grid, its dots, and then the plate, as far as the moment goes.
    if (prepareCard(card, PUBLISHED_DITHER_CONFIG)) {
      state.idleQueue.unshift(card)
      state.idleGap = IDLE_STEP_GAP_MS
      if (deadline && !deadline.didTimeout && deadline.timeRemaining() > IDLE_STEP_ROOM_MS) continue
      break
    }
    renderOne(card, catalog, generation, "idle")
    rendered += 1
    if (rendered >= 1) break
  }

  if (state.idleQueue.length) scheduleIdleQueue()
}

function scheduleIdleQueue() {
  if (
    state.destroyed ||
    state.idleHandle ||
    state.priorityFrame ||
    !pageIsVisible() ||
    state.priorityQueue.length ||
    !state.idleQueue.length ||
    scrollIsActive()
  ) return
  if (barIsUnderWay()) {
    state.idleWaitTimer ||= window.setTimeout(() => {
      state.idleWaitTimer = 0
      scheduleIdleQueue()
    }, BAR_WAIT_MS)
    return
  }

  if ("requestIdleCallback" in window) {
    state.idleHandle = window.requestIdleCallback(processIdleQueue, { timeout: IDLE_TIMEOUT_MS })
  } else {
    state.idleHandle = window.setTimeout(
      () => processIdleQueue({ timeRemaining: () => 8, didTimeout: true }),
      state.idleGap,
    )
  }
}

// Whoever opens a project turns all other cards into dots, and nobody needs them
// before. Worked out only then, they held up the first quarter of a second of the
// bar's way, a frame for every card. So they are made beforehand, in moments in which
// nothing else goes on, the nearest first: for the width the cards have now, and for
// the one they have as soon as the header has folded, because the page glides to a
// card that is clicked further down and folds it on the way.
function widthOnceFolded(media) {
  if (!window.matchMedia?.("(min-width: 981px) and (orientation: landscape)")?.matches) return 0
  // The column stands beside the logo on both sides (performance.css), and two cards
  // share it. The small logo is 48px (readHeaderMetrics, main.js).
  const logo = Number.parseFloat(getComputedStyle(document.body).getPropertyValue("--perf-layout-logo-size"))
  const more = (logo - 48) * 0.7776
  return more > 1 ? media.getBoundingClientRect().width + more : 0
}

// What the last look found: as long as the cards are as wide and no other picture has
// come, there is nothing new to be made.
function preparedFor(catalog) {
  const first = catalog.querySelector(".project-card:not(.is-project-preview) .project-media")
  let there = 0
  for (const img of catalog.querySelectorAll(".project-media > img")) there += img.complete && img.naturalWidth ? 1 : 0
  return `${catalog.dataset.activeFilter || ""}|${catalog.childElementCount}|${there}|${window.innerWidth}|${first?.getBoundingClientRect().width.toFixed(1)}`
}

function listToPrepare(catalog) {
  const height = viewportHeight()
  const list = []
  const grids = new Map()
  for (const card of catalog.querySelectorAll(".project-card")) {
    const media = card.querySelector(".project-media")
    const img = media?.querySelector("img")
    const distance = viewportDistance(card)
    // An open project's own picture stands otherwise, and it is none of the dots.
    if (!img?.complete || !img.naturalWidth || hasNoBox(card) || card.classList.contains("is-project-preview")) continue
    for (const width of [0, widthOnceFolded(media)]) {
      if (width === 0 && list.at(-1)?.card === card) continue
      const { cols, rows } = logicalGridForMedia(media, PUBLISHED_DITHER_CONFIG, width)
      grids.set(`${cols}x${rows}`, { cols, rows })
      list.push({ card, img, width, distance: distance + (width ? height : 0) })
    }
  }
  list.sort((a, b) => a.distance - b.distance)
  // The noise first: every card with the same grid shares it.
  return [...grids.values(), ...list]
}

const decodedForDots = new WeakSet()

// One small step. Answers whether there was anything to do.
function prepareOne(item) {
  if (item.card) return item.card.isConnected && prepareCard(item.card, PUBLISHED_DITHER_CONFIG, item.width)
  prepareBoundaryNoise(item.cols, item.rows)
  window.__RED_BINARY_PIXEL_HANDOFF__?.prepare?.(item.cols, item.rows)
  return true
}

function prepareStep() {
  state.prepareHandle = 0
  if (state.destroyed || !pageIsVisible() || !publishedIsGenerated()) return
  const catalog = activeCatalog()
  if (!catalog) return
  if (
    performance.now() < state.prepareFrom || barIsUnderWay() || resamplingIsDeferred() ||
    catalog.dataset.filterPhase || state.priorityQueue.length || state.idleQueue.length
  ) {
    schedulePrepare()
    return
  }
  if (!state.prepareList) {
    const now = preparedFor(catalog)
    if (now === state.prepared) return
    state.prepareList = listToPrepare(catalog)
    state.preparing = now
  }
  const list = state.prepareList
  const started = performance.now()
  let worked = false
  // An idle moment may be fifty long, and somebody may begin to scroll in it.
  while (list.length && !(worked && performance.now() - started > PREPARE_SLICE_MS)) {
    const { card, img } = list[0]
    if (img?.decode && !decodedForDots.has(img)) {
      // Off the page's own thread; the next step finds it done.
      decodedForDots.add(img)
      img.decode().then(askToPrepare, askToPrepare)
      return
    }
    const did = prepareOne(list[0])
    worked ||= did
    // A card has two steps, and is asked once more whether there is a third.
    if (!did || !card) list.shift()
  }
  if (list.length) {
    askToPrepare()
    return
  }
  state.prepareList = null
  state.prepared = state.preparing
}

function askToPrepare() {
  if (state.prepareHandle) return
  if ("requestIdleCallback" in window) state.prepareHandle = window.requestIdleCallback(prepareStep)
  else state.prepareHandle = window.setTimeout(prepareStep, PREPARE_GAP_MS)
}

// The page has another width, another place, another picture: after a rest it is
// looked over again. What is there already costs nothing.
function schedulePrepare(rest = PREPARE_REST_MS) {
  if (state.destroyed || !publishedIsGenerated()) return
  state.prepareFrom = Math.max(state.prepareFrom, performance.now() + rest)
  state.prepareList = null
  if (state.prepareTimer || state.prepareHandle) return
  const wait = () => {
    state.prepareTimer = 0
    const left = state.prepareFrom - performance.now()
    if (left > 4) state.prepareTimer = window.setTimeout(wait, left)
    else askToPrepare()
  }
  state.prepareTimer = window.setTimeout(wait, rest)
}

function promoteCard(card) {
  const pending = state.pendingCards.get(card)
  if (!pending || pending.generation !== state.generation || pending.tier === "priority") return
  pending.tier = "priority"
  state.priorityQueue.push(card)
  schedulePriorityQueue()
}

function handleCardIntersections(entries) {
  if (state.destroyed) return
  const catalog = activeCatalog()
  if (!catalog) return

  for (const entry of entries) {
    const card = entry.target
    if (!card?.isConnected || !isMutedByActiveFilter(card, catalog)) {
      releaseReveal(card)
      continue
    }
    if (activeColorOwnsCard(card)) {
      releaseUnlessHeld(card)
      continue
    }
    if (!entry.isIntersecting) continue
    if (!state.pendingCards.has(card) && !ditherCanvasIsCurrent(card, catalog)) {
      queueMutedCards(catalog, [card])
    } else {
      promoteCard(card)
    }
    if (card.querySelector('.dither-preview-canvas[data-active="true"]')) {
      if (armReveal(card, catalog)) requestRevealRefresh()
    }
  }
  requestRevealRefresh()
}

function syncCardTargets(catalog) {
  if (!state.cardObserver) return
  const next = new Set(catalog?.querySelectorAll(".project-card.is-filter-muted") || [])
  for (const card of [...state.observedCards]) {
    if (next.has(card)) continue
    state.cardObserver.unobserve(card)
    state.observedCards.delete(card)
    releaseReveal(card)
  }
  for (const card of next) {
    if (state.observedCards.has(card)) continue
    state.observedCards.add(card)
    state.cardObserver.observe(card)
  }
}

function syncResizeTargets(catalog) {
  if (!state.resizeObserver) return
  const next = new Set(catalog?.querySelectorAll(".project-card.is-filter-muted .project-media") || [])
  for (const media of [...state.observedMedia]) {
    if (next.has(media)) continue
    state.resizeObserver.unobserve(media)
    state.observedMedia.delete(media)
  }
  for (const media of next) {
    if (state.observedMedia.has(media)) continue
    state.observedMedia.add(media)
    state.resizeObserver.observe(media)
  }
}

function queueMutedCards(catalog, cards, { restart = false } = {}) {
  if (restart) cancelScheduledWork()
  const generation = state.generation
  const markCategoryEnterReveal = catalogIsEnteringFilter(catalog)
  const ranked = []
  let shouldRefreshReveal = false

  for (const card of cards) {
    const img = card.querySelector(".project-media img")

    if (!isMutedByActiveFilter(card, catalog)) {
      const canvas = card.querySelector(".dither-preview-canvas")
      if (canvas) canvas.dataset.active = "false"
      card.querySelector(".project-media")?.removeAttribute("data-dither-ready")
      clearPendingCard(card)
      card.removeAttribute(CATEGORY_ENTER_DITHER_ATTRIBUTE)
      cancelDitherResizeSnow(card)
      releaseReveal(card)
      continue
    }

    if (resamplingIsDeferred() && card.querySelector('.dither-preview-canvas[data-active="true"]')) {
      clearPendingCard(card)
      continue
    }

    const distance = viewportDistance(card)
    primeImageForDither(img, distance, catalog)
    bindImageLoad(img, card)

    if (markCategoryEnterReveal && !card.querySelector('.dither-preview-canvas[data-active="true"]')) {
      card.setAttribute(CATEGORY_ENTER_DITHER_ATTRIBUTE, "true")
    }

    if (activeColorOwnsCard(card) && !oldDotsLieUnseen(card, catalog)) {
      card.removeAttribute("data-dither-pending")
      releaseUnlessHeld(card)
      continue
    }

    if (ditherCanvasIsCurrent(card, catalog)) {
      card.removeAttribute("data-dither-pending")
      state.pendingCards.delete(card)
      card.querySelector(".project-media")?.setAttribute("data-dither-ready", "true")
      state.perf.skippedUpToDate += 1
      // Reuse the distance measured above; no card geometry changes during
      // this queue pass, so a second synchronous layout read is redundant.
      if (distance <= revealMargin() && armReveal(card, catalog)) {
        shouldRefreshReveal = true
      }
      continue
    }

    ranked.push({ card, distance })
  }

  ranked.sort((a, b) => a.distance - b.distance)
  for (const { card, distance } of ranked) {
    const tier = distance <= priorityMargin(catalog) ? "priority" : "idle"
    const pending = state.pendingCards.get(card)
    if (pending?.generation === generation) {
      if (pending.tier !== "priority" && tier === "priority") {
        pending.tier = "priority"
        card.setAttribute("data-dither-pending", "priority")
        state.priorityQueue.push(card)
      }
      continue
    }
    card.setAttribute("data-dither-pending", tier)
    state.pendingCards.set(card, { generation, tier })
    state.perf.enqueued += 1
    if (tier === "priority") state.priorityQueue.push(card)
    else state.idleQueue.push(card)
  }

  schedulePriorityQueue()
  scheduleIdleQueue()
  if (shouldRefreshReveal) requestRevealRefresh()
}

function renderPublishedDither() {
  state.renderFrame = 0
  if (state.destroyed || !pageIsVisible()) return
  applyPublishedModeState()
  ensurePublicStyles()

  const catalog = activeCatalog()
  if (!catalog) return
  applyCategoryAliases(catalog)
  if (!publishedIsGenerated()) return

  syncResizeTargets(catalog)
  syncCardTargets(catalog)

  const sequenceKey = currentSequenceKey(catalog)
  const sequenceChanged = sequenceKey !== state.revealSequenceKey
  if (sequenceChanged) {
    resetViewportDitherRevealSequence()
    state.revealSequenceKey = sequenceKey
  }

  queueMutedCards(catalog, [...catalog.querySelectorAll(".project-card")], {
    restart: sequenceChanged,
  })
}

function requestRender() {
  if (state.destroyed || state.renderFrame || !pageIsVisible()) return
  state.renderFrame = requestAnimationFrame(renderPublishedDither)
}

function handleVisibilityChange() {
  if (state.destroyed) return
  if (!pageIsVisible()) {
    cancelScheduledWork()
    if (state.renderFrame) cancelAnimationFrame(state.renderFrame)
    state.renderFrame = 0
    if (state.revealRefreshFrame) cancelAnimationFrame(state.revealRefreshFrame)
    state.revealRefreshFrame = 0
    return
  }
  requestRender()
  requestRevealRefresh()
  schedulePrepare()
}

function handleViewportScroll() {
  if (state.destroyed || !pageIsVisible()) return
  schedulePrepare()
  const catalog = activeCatalog()
  if (!catalog?.dataset?.activeFilter || !publishedIsGenerated()) return
  state.scrollActiveUntil = performance.now() + SCROLL_SETTLE_MS
  if (state.idleHandle) {
    if ("cancelIdleCallback" in window) window.cancelIdleCallback(state.idleHandle)
    else window.clearTimeout(state.idleHandle)
    state.idleHandle = 0
  }
  scheduleSettledDitherWork()
  if (state.scrollFrame || state.scrollTimer) return

  const now = performance.now()
  const wait = Math.max(
    0,
    (usesTouchViewport() ? TOUCH_SCROLL_REFRESH_MS : DESKTOP_SCROLL_REFRESH_MS) -
      (now - state.lastScrollRefreshAt),
  )

  const run = () => {
    state.scrollFrame = 0
    state.lastScrollRefreshAt = performance.now()
    refreshViewportDitherWork()
    requestRevealRefresh()
  }

  if (wait > 0) {
    state.scrollTimer = window.setTimeout(() => {
      state.scrollTimer = 0
      if (!state.scrollFrame) state.scrollFrame = requestAnimationFrame(run)
    }, wait)
    return
  }

  state.scrollFrame = requestAnimationFrame(run)
}

function handleHeaderMotion(event) {
  if (event?.detail?.moving || headerLayoutInMotion()) return
  if (scrollIsActive()) {
    scheduleSettledDitherWork()
    return
  }
  const catalog = activeCatalog()
  if (!catalog?.dataset?.activeFilter || !publishedIsGenerated()) return
  queueMutedCards(catalog, visibleMutedCardsForWork(catalog))
  requestRevealRefresh()
}

function mediaNeedsLogicalResize(media) {
  const card = media?.closest?.(".project-card")
  const catalog = card?.closest?.(".catalog")
  if (!card || !isMutedByActiveFilter(card, catalog)) return false
  if (state.pendingCards.get(card)?.generation === state.generation) return false
  return !ditherCanvasIsCurrent(card, catalog)
}

function requestSettledResizeRender(entries = null) {
  if (state.destroyed) return
  const targets = Array.isArray(entries)
    ? entries.map((entry) => entry?.target).filter(Boolean)
    : entries && typeof entries.length === "number"
      ? [...entries].map((entry) => entry?.target).filter(Boolean)
      : [...state.observedMedia]

  const needsRender = targets.some(mediaNeedsLogicalResize)
  if (!needsRender) {
    state.perf.skippedCssResize += Math.max(1, targets.length)
    return
  }

  clearTimeout(state.resizeTimer)
  state.resizeTimer = window.setTimeout(() => {
    state.resizeTimer = 0
    state.perf.logicalResizeRenders += 1
    requestRender()
    // While the header glides to its height for the new width, a card keeps the dots
    // it has. They are all asked for again once it stands, not only those near the
    // window: nobody shall come to a card whose dots still change.
    if (resamplingIsDeferred()) {
      state.resizedInMotion = true
      scheduleSettledDitherWork()
    }
  }, RESIZE_SETTLE_MS)
}

function requestLayoutSettleRender() {
  if (state.destroyed || !pageIsVisible() || !publishedIsGenerated()) return
  // ResizeObserver already maintains the current media set. Reusing it here
  // avoids a full catalog query and array allocation on each delayed settle
  // check after a layout transition.
  let needsRender = false
  for (const media of state.observedMedia) {
    if (mediaNeedsLogicalResize(media)) {
      needsRender = true
      break
    }
  }
  if (needsRender) requestRender()
}

function scheduleInitialLayoutSettleChecks() {
  if (state.destroyed || state.layoutSettleTimers.size || !publishedIsGenerated()) return
  ;[180, 520, 980].forEach((delay) => {
    const timer = window.setTimeout(() => {
      state.layoutSettleTimers.delete(timer)
      requestLayoutSettleRender()
    }, delay)
    state.layoutSettleTimers.add(timer)
  })
}

function mutedClassChanged(mutation) {
  const target = mutation.target
  if (!(target instanceof Element) || !target.classList.contains("project-card")) return false
  const before = new Set(String(mutation.oldValue || "").split(/\s+/).filter(Boolean))
  return before.has("is-filter-muted") !== target.classList.contains("is-filter-muted")
}

function motionAttributeChanged(mutation) {
  return (
    mutation.target instanceof Element &&
    mutation.target.classList.contains("project-card") &&
    (
      mutation.attributeName === ACTIVE_COLOR_MOTION_ATTRIBUTE ||
      mutation.attributeName === ACTIVE_COLOR_RESTORE_READY_ATTRIBUTE
    )
  )
}

function motionAttributeShouldRender(mutation) {
  return motionAttributeChanged(mutation) && !activeColorOwnsCard(mutation.target)
}

function generatedCanvasMutationOnly(mutation) {
  if (mutation.type !== "childList") return false
  const nodes = [...mutation.addedNodes, ...mutation.removedNodes]
  if (!nodes.length) return false
  return nodes.every((node) =>
    node instanceof Element && (
      node.classList.contains("dither-preview-canvas") ||
      node.classList.contains("dither-reveal-canvas") ||
      node.classList.contains("active-color-snow-canvas") ||
      node.classList.contains(DITHER_RESIZE_SNOW_CLASS) ||
      node.classList.contains("card-book")
    )
  )
}

function bindCatalogObserver() {
  state.catalogObserver?.disconnect()
  state.catalogObserver = null
  const catalog = activeCatalog()
  if (!catalog || !("MutationObserver" in window)) return

  state.catalogObserver = new MutationObserver((mutations) => {
    if (state.destroyed) return
    mutations.forEach((mutation) => {
      if (motionAttributeChanged(mutation) && activeColorOwnsCard(mutation.target)) releaseUnlessHeld(mutation.target)
    })
    if (mutations.some((mutation) =>
      mutation.type === "childList" ||
      (mutation.type === "attributes" && mutation.target === catalog && mutation.attributeName === "data-active-filter"),
    )) applyCategoryAliases(catalog)

    let shouldRender = false
    const motionCards = new Set()
    for (const mutation of mutations) {
      if (mutation.type === "childList") {
        if (!generatedCanvasMutationOnly(mutation)) shouldRender = true
        continue
      }
      if (mutation.type !== "attributes") continue
      if (motionAttributeChanged(mutation)) {
        if (motionAttributeShouldRender(mutation)) motionCards.add(mutation.target)
        continue
      }
      if (mutation.target === catalog && mutation.attributeName === "data-active-filter") {
        shouldRender = true
        continue
      }
      if (mutation.attributeName === "class" && mutedClassChanged(mutation)) {
        shouldRender = true
      }
    }

    if (shouldRender) {
      requestRender()
    } else if (motionCards.size) {
      queueMutedCards(catalog, [...motionCards])
    }
  })

  state.catalogObserver.observe(catalog, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: [
      "class",
      "data-active-filter",
      ACTIVE_COLOR_MOTION_ATTRIBUTE,
      ACTIVE_COLOR_RESTORE_READY_ATTRIBUTE,
    ],
  })
}

function bindAppObserver() {
  if (!("MutationObserver" in window)) return
  const app = document.querySelector("#app")
  if (!app) return
  state.appObserver?.disconnect()
  state.appObserver = new MutationObserver((mutations) => {
    if (state.destroyed) return
    if (!mutations.some((mutation) => mutation.type === "childList" && mutation.target === app)) return
    bindCatalogObserver()
    requestRender()
  })
  state.appObserver.observe(app, { childList: true })
}

function boot() {
  applyPublishedModeState()
  ensurePublicStyles()
  document.addEventListener("visibilitychange", handleVisibilityChange)
  if (window.__RED_SCROLL_FRAME__?.subscribe) {
    state.scrollUnsubscribe = window.__RED_SCROLL_FRAME__.subscribe(handleViewportScroll, { priority: 40 })
  } else {
    window.addEventListener("scroll", handleViewportScroll, { passive: true })
    window.visualViewport?.addEventListener?.("scroll", handleViewportScroll, { passive: true })
  }
  window.visualViewport?.addEventListener?.("resize", handleViewportScroll, { passive: true })
  window.addEventListener("red:header-motion", handleHeaderMotion)
  bindAppObserver()
  bindCatalogObserver()

  if (!publishedIsGenerated()) return

  if ("ResizeObserver" in window) {
    state.resizeObserver = new ResizeObserver(requestSettledResizeRender)
  } else {
    window.addEventListener("resize", requestRender, { passive: true })
  }

  if ("IntersectionObserver" in window) {
    state.cardObserver = new IntersectionObserver(handleCardIntersections, {
      root: null,
      rootMargin: `${revealMargin()}px 0px`,
      threshold: 0,
    })
  }

  requestRender()
  scheduleInitialLayoutSettleChecks()
  schedulePrepare(PREPARE_FIRST_MS)
  window.addEventListener("resize", handleResizeForDots, { passive: true })
  // A picture further down has come: it does not bubble, so it is caught.
  document.addEventListener("load", handlePictureForDots, { capture: true, passive: true })
}

const handleResizeForDots = () => schedulePrepare()

const handlePictureForDots = (event) => {
  if (event.target instanceof HTMLImageElement && event.target.closest(".catalog .project-media")) schedulePrepare()
}

export function destroyPublicDitherRuntime() {
  if (state.destroyed) return
  state.destroyed = true
  cancelScheduledWork()
  if (state.renderFrame) cancelAnimationFrame(state.renderFrame)
  state.renderFrame = 0
  if (state.revealRefreshFrame) cancelAnimationFrame(state.revealRefreshFrame)
  state.revealRefreshFrame = 0
  if (state.scrollFrame) cancelAnimationFrame(state.scrollFrame)
  state.scrollFrame = 0
  clearTimeout(state.scrollTimer)
  state.scrollTimer = 0
  clearScrollSettleTimer()
  clearTimeout(state.resizeTimer)
  state.resizeTimer = 0
  clearTimeout(state.idleWaitTimer)
  state.idleWaitTimer = 0
  clearTimeout(state.prepareTimer)
  state.prepareTimer = 0
  if ("cancelIdleCallback" in window) window.cancelIdleCallback(state.prepareHandle)
  else clearTimeout(state.prepareHandle)
  state.prepareHandle = 0
  window.removeEventListener("resize", handleResizeForDots)
  document.removeEventListener("load", handlePictureForDots, { capture: true })
  for (const timer of state.layoutSettleTimers) window.clearTimeout(timer)
  state.layoutSettleTimers.clear()
  state.appObserver?.disconnect()
  state.catalogObserver?.disconnect()
  state.resizeObserver?.disconnect()
  state.cardObserver?.disconnect()
  state.observedMedia.clear()
  state.observedCards.clear()
  document.querySelectorAll(".project-card").forEach((card) => releaseReveal(card))
  window.removeEventListener("resize", requestRender)
  state.scrollUnsubscribe?.()
  state.scrollUnsubscribe = null
  window.removeEventListener("scroll", handleViewportScroll)
  window.visualViewport?.removeEventListener?.("scroll", handleViewportScroll)
  window.visualViewport?.removeEventListener?.("resize", handleViewportScroll)
  window.removeEventListener("red:header-motion", handleHeaderMotion)
  document.removeEventListener("visibilitychange", handleVisibilityChange)
  document.documentElement.removeAttribute(ROOT_MODE_ATTRIBUTE)
  document.getElementById(PUBLIC_STYLE_ID)?.remove()
}

boot()

window.__RED_DITHER_PUBLIC_RUNTIME__ = {
  destroy: destroyPublicDitherRuntime,
  render: requestRender,
  mode: publishedMode(),
  perf: state.perf,
}
