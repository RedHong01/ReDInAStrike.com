import {
  PUBLISHED_ACTIVE_COLOR_CONFIG,
  decodeActiveColorConfig,
  sanitizeActiveColorConfig,
} from "./active-color-default.js?v=20260905-perf1"
import { PUBLISHED_DITHER_CONFIG } from "./dither-default.js?v=20260905-perf1"
import {
  logicalGridForMedia,
  pictureIsThere,
  picturePlacement,
  whenPictureIsThere,
} from "./binary-surface-core.js?v=20260905-perf1"
import {
  activeBoundaryCanvas,
  sampleCurrentBinarySurface,
} from "./binary-visible-surface.js?v=20261228-place1"
import { dotsAtPlace, refreshViewportDitherReveals } from "./reveal-motion.js?v=20261228-place1"

const STYLE_ID = "red-active-color-snow-style"
const STYLE_VERSION = "8"
const CANVAS_CLASS = "active-color-snow-canvas"
const ROOT_ATTRIBUTE = "data-red-active-color-snow"
const RETURN_ATTRIBUTE = "data-active-color-return"
const MOTION_ATTRIBUTE = "data-active-color-motion"
const RESTORE_READY_ATTRIBUTE = "data-active-color-restore-ready"
// A booklet is open in the card's picture (print-card.js).
const HELD_SELECTOR = '[data-booklet-live="true"]'
// Its dots are still coming: laid over its picture as a project opens
// (binary-pixel-handoff.js), or printed in (dither-resize-snow.js).
const COMING_SELECTOR = "[data-binary-handoff], [data-dither-resize-motion]"
const EXIT_DURATION_ATTRIBUTE = "data-color-snow-exit-duration-ms"
const ENTER_DURATION_ATTRIBUTE = "data-color-snow-enter-duration-ms"
const ENTER_DEFER_ATTRIBUTE = "data-color-snow-enter-defer-ms"
const MAX_GRID_CELLS = 86000
// 250 KB each on a wide window: all cards in colour and as dots, at two widths (the
// cards are wider under the small header).
const MAX_PALETTE_CACHE = 96
const MAX_CATEGORY_MOTION_CACHE = 8
const MAX_SIGNAL_FIELD_CACHE = 8
// The order in which the cells change, in so many steps.
const ORDER_STEPS = 256
const VIEWPORT_MARGIN = 620
const TARGET_FRAME_MS = 1000 / 60
// A 60 Hz screen does not tick at exactly 16.67 ms: without this every other
// frame was left out there.
const FRAME_SLACK_MS = 4
const HOVER_SCROLL_SUPPRESS_MS = 260
const HOVER_SCROLL_RECONCILE_PAD_MS = 34
// A hand that has just clicked trembles; so many pixels are a way.
const TREMBLE_PX = 4
// A finger that has just come down may be about to pull the page: it lies there after
// so long, and as long as it has not gone further than this. And so long after it has
// gone the click of a tap is there.
const FINGER_RESTS_MS = 200
const FINGER_SLIPS_PX = 8
const CLICK_COMES_MS = 350
const CATEGORY_READY_DEFER_STEP_MS = 9
const CATEGORY_READY_DEFER_MAX_MS = 150
// The entry hold outlasts the ready deferral above at a sparse floor that
// matches the exit's resting snow (~3% ink); past it, an unloaded image
// ramps loading noise in instead of switching it on.
const CATEGORY_ENTER_PAPER_HOLD_MS = 360
const CATEGORY_ENTER_NOISE_RAMP_MS = 280
const CATEGORY_ENTER_HOLD_PRESENCE = 0.16
// Share of a binary card's ink cells kept as breathing residue behind the
// exit front (ink covers roughly half the cells, so this is ~3-4% overall).
const CATEGORY_SURFACE_REST_INK = 0.08
// Upper bound for holding that residue after the commit if a card's binary
// reveal never starts (e.g. it scrolled away or its image is still loading).
const CATEGORY_SURFACE_RESIDUE_MAX_MS = 1200
const CATEGORY_BREATH_HOLD_MAX_RATIO = 0.36
const HOVER_MOTION_DURATION_SCALE = 0.75
// The colour motion: over how much of it one cell changes, from where on the
// picture itself comes through the cells, and how softly each of them opens.
const COLOUR_SOFTNESS = 0.1
const COLOUR_PICTURE_FROM = 0.8
const COLOUR_PICTURE_SOFTNESS = 0.12
const RUNTIME_OVERLAY_CLASSES = [
  CANVAS_CLASS,
  "active-color-placeholder-canvas",
  "dither-preview-canvas",
  "dither-reveal-canvas",
  "dither-resize-snow-canvas",
  "binary-pixel-handoff-canvas",
]

const cardStates = new WeakMap()
const activeStates = new Set()
const paletteCache = new Map()
const categoryMotionCache = new Map()
const signalFieldCache = new Map()
const prewarmQueued = new Set()
// The cells of a picture whose colours are the next step (prewarmCard).
let sampled = null
// While a whole catalogue is set going: when that is, paper and ink, and what each
// card measures (by its media).
let together = null
const prewarmImageBound = new WeakSet()
const playImageBound = new WeakSet()
// The latest playCard's load handler per image. One listener is bound per
// image; it runs only the current owner's handler, so an exit that started
// while the image was loading cannot replay on the card after the entry.
const playImageHandlers = new WeakMap()
const motionReleaseFrames = new WeakMap()
// Reuse the animation snapshot buffer. A fresh spread of activeStates on every
// frame creates avoidable short-lived arrays while a category transition is
// painting several canvases at once. The snapshot semantics are intentional:
// drawState may remove a finished state (or enqueue another one), but those
// changes should apply on the next frame.
const activeStateFrameBuffer = []
const fineHoverQuery = window.matchMedia?.("(any-hover: hover) and (any-pointer: fine)")

let animationFrame = 0
let catalogObserver = null
let appObserver = null
let catalog = null
let lastPhase = ""
let hubLoadPromise = null
let panelWatchObserver = null
let prewarmHandle = 0
let prewarmResumeTimer = 0
let hoverScrollSuppressUntil = 0
let colourTimer = 0
let litCards = null
let lastFinePointerX = 0
let lastFinePointerY = 0
let finePointerKnown = false
let handCounts = false
let orderX = 0
let orderY = 0
let tabbing = false
// The finger on the glass, or the one that has just tapped: its place and, once it
// counts, its card.
let finger = null
let fingerTimer = 0
let paperCacheKey = ""
let paperCacheValue = [248, 247, 245, 255]
let inkCacheKey = ""
let inkCacheValue = [69, 69, 69, 255]
const TAU = Math.PI * 2

// The largest hash: a grain is the hash of its cell divided by it.
const HASH_MOST = 4294967295
// In the drawing loops a grain is a whole number of 30 bits. Two of them can be
// taken from each other without running over, and the sign says which is smaller.
const GRAIN_BITS = 30
const GRAIN_STEPS = 2 ** GRAIN_BITS
// A cell breathes by 0.26 + 0.17 + 0.055 at most, to either side of 0.5
// (categoryBreathingWave); taken twice, and a little more.
const BREATH_REACH = 0.971
// Sines to look up. Each stands for all within half a step of it, so a breath put
// together from three of them is never further than this from the true one.
const SINE_STEPS = 4096
const SINES = Float32Array.from({ length: SINE_STEPS }, (_, step) => Math.sin((step + 0.5) / SINE_STEPS * TAU))
const SINE_SCALE = SINE_STEPS / TAU
const SINE_LAST = SINE_STEPS - 1
const BREATH_SLACK = 0.0004

function configFromUrl() {
  const encoded = new URLSearchParams(location.search).get("activeColorConfig")
  return encoded ? decodeActiveColorConfig(encoded) : null
}

let runtimeConfig = sanitizeActiveColorConfig(configFromUrl() || PUBLISHED_ACTIVE_COLOR_CONFIG)
window.__RED_ACTIVE_COLOR_CONFIG__ = runtimeConfig

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value))
const smooth01 = (value) => {
  const t = clamp(value)
  return t * t * (3 - 2 * t)
}

function hash32(value) {
  let x = value | 0
  x ^= x >>> 16
  x = Math.imul(x, 0x7feb352d)
  x ^= x >>> 15
  x = Math.imul(x, 0x846ca68b)
  x ^= x >>> 16
  return x >>> 0
}

// A hash has two parts: which cell it is, and what it is for.
const hashPlace = (seed, a, b) => (seed | 0) ^ Math.imul((a | 0) + 1, 73856093) ^ Math.imul((b | 0) + 1, 19349663)
const hashChannel = (c) => Math.imul((c | 0) + 1, 83492791)

function hash01(seed, a = 0, b = 0, c = 0) {
  return hash32(hashPlace(seed, a, b) ^ hashChannel(c)) / HASH_MOST
}

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true
}

function pageIsVisible() {
  return document.visibilityState !== "hidden"
}

// Where the pointer is. True if that is news for the rule below: it has come, or
// the hand moves again after an order.
function rememberFinePointer(event) {
  if (event?.pointerType === "touch" || event?.isPrimary === false) return false
  // (An iPhone Duo speaks of a mouse at the place of the last tap: invert-cursor.js.)
  if (window.__RED_MOUSE__?.isLeftBehind?.(event)) return false
  const x = Number(event?.clientX)
  const y = Number(event?.clientY)
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false
  // (After the page has moved the browser speaks of a pointer that lies where it lay.)
  const goes = !finePointerKnown || event.type === "wheel" || Math.hypot(x - orderX, y - orderY) > TREMBLE_PX
  const news = !finePointerKnown || (goes && !handCounts)
  lastFinePointerX = x
  lastFinePointerY = y
  finePointerKnown = true
  if (!goes) return false
  handCounts = true
  if (event.type !== "wheel") tabbing = false
  return news
}

// The hand has given an order to the page, or the window is left: from here on it
// rests until it goes somewhere.
function restHand() {
  handCounts = false
  orderX = lastFinePointerX
  orderY = lastFinePointerY
}

/* ---------- which card shows its colours ---------- */
// One rule (Red, 2026-12-28): a card of dots shows its colours only while the
// pointer is on it. (For whoever goes from card to card with the Tab key, the
// focus is the pointer, until a mouse moves.) `settleColours()` is the only one
// that lights a card or sends one back, and this file the only one that sets or
// takes the marks of a lit card (but for a booklet that closes because its
// category leaves: backToDots, print-mockup-entry.js). Whatever happens (the
// pointer, the focus, a scroll, a booklet that has closed, dots that have come)
// only asks for the rule to be applied again. So nothing that moves the page can
// light a card.
//
// While the page scrolls no card is lit, the one the pointer was on goes back as
// soon as it has slid away, and once the page lies still the card under the
// resting pointer is lit.
//
// While a project opens or closes, or a category changes, the cards are on their
// way, and whatever is lit stays as it is until that is over. The click, the key
// (Enter, Escape) or the step back that did it was an order: what has come to
// lie under the hand since then is the page's doing, and stays dots until the
// hand moves or turns the wheel (`handCounts`; the booklets stay closed as long,
// print-mockup-entry.js).
function cardTakesColour(card) {
  return Boolean(
    catalog?.dataset.activeFilter &&
      !catalog.dataset.filterPhase &&
      card?.isConnected &&
      // The faces borrowed for an article are a catalogue of dots too, and stay it.
      card.closest(".catalog") === catalog &&
      card.classList.contains("is-filter-muted") &&
      !card.matches(COMING_SELECTOR) &&
      !card.classList.contains("is-project-preview") &&
      !card.classList.contains("project-preview-exit-ghost") &&
      !card.classList.contains("is-project-preview-exit-source-card"),
  )
}

const isLit = (card) => card.classList.contains("is-muted-restore-intent") && card.getAttribute(RESTORE_READY_ATTRIBUTE) === "true"

// They are made beforehand, in quiet moments (schedulePrewarm): no tap waits for them.
function hasItsColours(card) {
  const media = card.querySelector(".project-media")
  const img = media?.querySelector("img")
  const descriptor = img?.complete ? paletteDescriptor(img, media, runtimeConfig) : null
  return Boolean(descriptor && paletteCache.has(descriptor.key))
}

const cardUnderFinger = () => {
  const card = dotsCardAt(finger.x, finger.y)
  return card && hasItsColours(card) ? card : null
}

const dotsCardAt = (x, y) => {
  const card = document.elementFromPoint(x, y)?.closest?.(".project-card.is-filter-muted")
  return cardTakesColour(card) ? card : null
}

function pointerCard() {
  if (finger) return cardTakesColour(finger.card) ? finger.card : null
  if (!finePointerKnown || !fineHoverQuery?.matches) return null
  return dotsCardAt(lastFinePointerX, lastFinePointerY)
}

// A project that closes gives its card the focus back: that is not somebody
// going to it.
function focusedCard() {
  if (!tabbing) return null
  const card = document.activeElement?.closest?.(".project-card.is-filter-muted")
  return card && document.activeElement.matches(":focus-visible") && cardTakesColour(card) ? card : null
}

// A project opens or closes, or the page glides to a clicked card first (main.js);
// or a category changes.
function pageChanges() {
  const { projectPreviewTransition, projectPreviewScrollMotion } = document.documentElement.dataset
  return Boolean(projectPreviewTransition || projectPreviewScrollMotion || catalog?.dataset.filterPhase)
}

// The cards in colour or on the way there, a live list: no work while there are none.
function litCardsOf(targetCatalog = catalog) {
  if (!targetCatalog) return []
  if (litCards?.catalog !== targetCatalog) {
    litCards = { catalog: targetCatalog, list: targetCatalog.getElementsByClassName("is-muted-restore-intent") }
  }
  return litCards.list
}

// `order`: a finger has tapped a card. That counts while the page still changes for the card before
// it, too: whoever changes their mind sees which one it is now.
function settleColours({ light = true, order = false } = {}) {
  if (!catalog || !pageIsVisible() || (pageChanges() && !order)) return
  const lit = litCardsOf()
  const mayLight = light && (order || !hoverSnowSuppressedByScroll()) && Boolean(catalog.dataset.activeFilter)
  if (!lit.length && !mayLight) return
  const focused = focusedCard()
  const pointed = focused ? null : pointerCard()
  for (const card of [...lit]) {
    if (card !== pointed && card !== focused && !card.matches(HELD_SELECTOR)) sendBackToDots(card)
  }
  if (!mayLight) return
  if (pointed && (finger || handCounts)) bringColour(pointed)
  if (focused) bringColour(focused)
}

function settleColoursLater() {
  if (colourTimer || !catalog?.dataset.activeFilter) return
  const wait = Math.max(0, hoverScrollSuppressUntil - performance.now() + HOVER_SCROLL_RECONCILE_PAD_MS)
  colourTimer = window.setTimeout(() => {
    colourTimer = 0
    // One timer for a whole scroll: it looks again when the page has come to rest.
    if (hoverSnowSuppressedByScroll()) settleColoursLater()
    else settleColours()
  }, wait)
}

function resumePrewarmAfterScroll() {
  prewarmResumeTimer = 0
  const remaining = hoverScrollSuppressUntil - performance.now()
  if (remaining > 0) {
    prewarmResumeTimer = window.setTimeout(resumePrewarmAfterScroll, remaining)
    return
  }
  schedulePrewarm()
}

function handleScroll(event) {
  if (event?.type === "wheel") rememberFinePointer(event)
  hoverScrollSuppressUntil = performance.now() + HOVER_SCROLL_SUPPRESS_MS
  if (prewarmHandle || prewarmQueued.size) {
    cancelPrewarmHandle()
    if (!prewarmResumeTimer) {
      prewarmResumeTimer = window.setTimeout(
        resumePrewarmAfterScroll,
        HOVER_SCROLL_SUPPRESS_MS + HOVER_SCROLL_RECONCILE_PAD_MS,
      )
    }
  }
  if (!catalog?.isConnected || !catalog.dataset.activeFilter || catalog.dataset.filterPhase || !pageIsVisible()) return
  // A wheel turns before the page has moved: what it moves comes as a scroll.
  if (event?.type !== "wheel") settleColours({ light: false })
  if (finePointerKnown || tabbing) settleColoursLater()
}

function hoverSnowSuppressedByScroll() {
  return performance.now() < hoverScrollSuppressUntil
}

/* ---------- into colour and back ---------- */
// One motion with one number, `colour`: 0 is the card as dots, 1 its picture.
// Every cell goes straight from the one to the other, in one order, and back
// the same way from wherever it has got to.
//
// The dots are the card's dots at its place in this very frame (dotsAtPlace):
// a card that turns back beside the header comes back already thinned out
// there, also while the page moves, and the last frame is exactly what lies
// under the canvas. The canvas is taken away and nothing follows.
const colourWaits = new WeakSet() // cards without dots, whose dots have been asked for

function bringColour(card) {
  const state = cardStates.get(card)
  if (state?.mode === "restore") return true
  if (state?.mode === "restore-reverse") return turnColour(state, "restore")
  if (isLit(card)) return true
  card.classList.remove("is-muted-restore-return")
  card.classList.add("is-muted-restore-intent")
  if (!runtimeConfig.activeColorEnabled || prefersReducedMotion()) {
    cancelCard(card)
    markRestoreReady(card)
    return true
  }
  if (playCard(card, "in", 0, runtimeConfig, { mode: "restore", reason: "hover" })) return true
  // The native halftone has no cells to turn (the stylesheet fades it).
  if (!document.documentElement.hasAttribute("data-red-published-dither") && card.querySelector(".project-halftone")) {
    markRestoreReady(card)
    return true
  }
  // Its picture or its dots are still being made. They are asked for once, and
  // when they are there so is the rule (bindCatalog).
  card.classList.remove("is-muted-restore-intent")
  if (!colourWaits.has(card)) {
    colourWaits.add(card)
    requestBinaryRestoreSource()
  }
  return false
}

function sendBackToDots(card) {
  const state = cardStates.get(card)
  if (state?.mode === "restore-reverse") return true
  if (state?.mode === "restore") return turnColour(state, "restore-reverse")
  if (
    card.getAttribute(RESTORE_READY_ATTRIBUTE) === "true" &&
    cardTakesColour(card) &&
    playCard(card, "in", 0, runtimeConfig, { mode: "restore-reverse", reason: "hover-return" })
  ) return true
  if (state) cancelCard(card)
  leaveColour(card)
  refreshViewportDitherReveals({ linger: false })
  return false
}

// Nothing on the card says any more that it is lit, or on its way.
function leaveColour(card) {
  clearRestoreReady(card)
  card.classList.remove("is-muted-restore-intent", "is-muted-restore-return")
  card.removeAttribute(RETURN_ATTRIBUTE)
}

/**
 * The card is not one of the dots any more: its project has closed, or it has
 * become the bar. If it shows its picture, or is on the way to or from it, it
 * goes on to it from where it is, and no dots have to dissolve over it.
 */
function keepColour(card) {
  const state = cardStates.get(card)
  if (state?.mode === "restore" || state?.mode === "restore-reverse") {
    // Its plate is put away soon: from here on it turns from these dots.
    state.dots = dotsAtPlace(card) || state.dots
    state.free = true
    state.marks = ""
    // The rule has no say over it any more.
    card.classList.remove("is-muted-restore-intent", "is-muted-restore-return")
    if (state.mode === "restore-reverse") turnColour(state, "restore")
    return true
  }
  // (Its classes may have been written anew with those of its category.)
  if (card.getAttribute(RESTORE_READY_ATTRIBUTE) !== "true") return false
  leaveColour(card)
  return true
}

/** Whatever plays on the card ends now, a way into colour in its colours. */
function stopCard(card) {
  const state = cardStates.get(card)
  if (state?.mode === "restore" && state.reason !== "transition") finishColour(state)
  else if (!isLit(card)) cancelCard(card)
}

function durationScaleForReason(reason) {
  return String(reason || "").startsWith("hover")
    ? HOVER_MOTION_DURATION_SCALE
    : 1
}

function ensureStyles() {
  let style = document.getElementById(STYLE_ID)
  if (style?.dataset.version === STYLE_VERSION) return
  if (!style) {
    style = document.createElement("style")
    style.id = STYLE_ID
    document.head.appendChild(style)
  }
  style.dataset.version = STYLE_VERSION
  style.textContent = `
    html[${ROOT_ATTRIBUTE}="true"] .catalog[data-filter-phase] .project-card {
      opacity: 1 !important;
      transform: none !important;
      clip-path: inset(0 0 0 0) !important;
      transition: none !important;
      will-change: auto !important;
    }
    html[${ROOT_ATTRIBUTE}="true"] .catalog[data-filter-phase="color-snow"] .project-card {
      pointer-events: auto !important;
    }
    html[${ROOT_ATTRIBUTE}="true"] .catalog[data-filter-phase="exiting"]
      .project-card:not(.is-filter-muted) .project-meta {
      opacity: 0;
      transition: opacity 120ms ease !important;
    }
    html[${ROOT_ATTRIBUTE}="true"] .catalog[data-filter-phase="entering"]
      .project-card:not(.is-filter-muted) .project-meta {
      opacity: 0;
      transition: none !important;
    }
    html[${ROOT_ATTRIBUTE}="true"] .catalog[data-filter-phase="color-snow"]
      .project-card:not(.is-filter-muted) .project-meta {
      opacity: 1;
      transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1) 50ms !important;
    }
    html[${ROOT_ATTRIBUTE}="true"] .catalog[data-filter-phase="entering"]
      .project-card:not(.is-filter-muted) .project-media::after {
      content: "";
      position: absolute;
      inset: 0;
      z-index: 7;
      background: var(--media-bg, var(--media-surface));
      opacity: 1;
      pointer-events: none;
    }
    html[${ROOT_ATTRIBUTE}="true"] .catalog[data-filter-phase="entering"]
      .project-card:not(.is-filter-muted) .project-media:has(.${CANVAS_CLASS})::after {
      opacity: 0;
    }
    html[${ROOT_ATTRIBUTE}="true"] .catalog[data-active-filter]:not([data-filter-phase])
      .project-card.is-filter-muted.is-muted-restore-return[${RETURN_ATTRIBUTE}="true"]
      .project-media > img {
      opacity: 0 !important;
      visibility: hidden !important;
    }
    html[${ROOT_ATTRIBUTE}="true"] .project-card[${MOTION_ATTRIBUTE}="true"]:not([${RETURN_ATTRIBUTE}="true"])
      .dither-reveal-canvas {
      opacity: 0 !important;
      visibility: hidden !important;
    }
    html[${ROOT_ATTRIBUTE}="true"] .project-card[${MOTION_ATTRIBUTE}="true"]
      .dither-resize-snow-canvas {
      opacity: 0 !important;
      visibility: hidden !important;
    }
    .${CANVAS_CLASS} {
      position: absolute;
      inset: 0;
      z-index: 9 !important;
      display: block;
      width: 100% !important;
      height: 100% !important;
      max-width: none !important;
      max-height: none !important;
      opacity: 1;
      visibility: visible;
      pointer-events: none;
      image-rendering: pixelated;
      image-rendering: crisp-edges;
      contain: strict;
      transform: translateZ(0);
      backface-visibility: hidden;
    }
    @media (prefers-reduced-motion: reduce) {
      .${CANVAS_CLASS} { display: none !important; }
    }
  `
}

function applyEnabledState() {
  document.documentElement.setAttribute(
    ROOT_ATTRIBUTE,
    runtimeConfig.activeColorEnabled ? "true" : "false",
  )
}

function parseColor(css, fallback = [248, 247, 245, 255]) {
  const probe = document.createElement("canvas")
  probe.width = probe.height = 1
  const ctx = probe.getContext("2d", { willReadFrequently: true })
  if (!ctx) return fallback
  try {
    ctx.fillStyle = css
    ctx.fillRect(0, 0, 1, 1)
    return [...ctx.getImageData(0, 0, 1, 1).data]
  } catch {
    return fallback
  }
}

function readPaperColor() {
  if (together) return together.paper
  const value =
    getComputedStyle(document.documentElement).getPropertyValue("--paper").trim() ||
    "#f8f7f5"
  if (value === paperCacheKey) return paperCacheValue
  paperCacheKey = value
  paperCacheValue = parseColor(value)
  return paperCacheValue
}

function readInkColor() {
  if (together) return together.ink
  const value =
    getComputedStyle(document.documentElement).getPropertyValue("--ink").trim() ||
    "#454545"
  if (value === inkCacheKey) return inkCacheValue
  inkCacheKey = value
  inkCacheValue = parseColor(value, [69, 69, 69, 255])
  return inkCacheValue
}

function parseObjectPositionRatio(value) {
  const parts = String(value || "50% 50%").trim().split(/\s+/).filter(Boolean)
  let x = 0.5
  let y = 0.5

  const assign = (part, axis) => {
    const token = String(part || "").toLowerCase()
    if (token === "left") x = 0
    else if (token === "right") x = 1
    else if (token === "top") y = 0
    else if (token === "bottom") y = 1
    else if (token === "center") axis === "y" ? (y = 0.5) : (x = 0.5)
    else if (token.endsWith("%")) {
      const ratio = clamp(parseFloat(token) / 100)
      if (Number.isFinite(ratio)) axis === "y" ? (y = ratio) : (x = ratio)
    }
  }

  if (parts.length === 1) assign(parts[0], "x")
  else {
    const firstVertical = parts[0] === "top" || parts[0] === "bottom"
    assign(parts[0], firstVertical ? "y" : "x")
    assign(parts[1], firstVertical ? "x" : "y")
  }
  return { x, y }
}

function readImageDisplayScale(style) {
  const raw = style?.getPropertyValue?.("--image-scale")?.trim?.() || ""
  const scale = Number.parseFloat(raw)
  return Number.isFinite(scale) && scale > 0 ? scale : 1
}

function getImageRect(img, width, height, style = getComputedStyle(img)) {
  if (!img.naturalWidth || !img.naturalHeight) return null
  const fit = style.objectFit || "fill"
  const iw = img.naturalWidth
  const ih = img.naturalHeight
  let w = width
  let h = height

  if (fit === "cover" || fit === "contain" || fit === "scale-down") {
    const coverScale = Math.max(width / iw, height / ih)
    const containScale = Math.min(width / iw, height / ih)
    const scale =
      fit === "cover"
        ? coverScale
        : fit === "scale-down"
          ? Math.min(1, containScale)
          : containScale
    w = iw * scale
    h = ih * scale
  } else if (fit === "none") {
    w = iw
    h = ih
  }

  // Placed at full size, then made smaller round the middle of its box, as the
  // browser does it and as the dots are drawn (dither-engine.js).
  const displayScale = readImageDisplayScale(style)
  const pos = parseObjectPositionRatio(style.objectPosition)
  const place = (room, size, ratio) => room / 2 + ((room - size) * ratio - room / 2) * displayScale
  return {
    x: place(width, w, pos.x),
    y: place(height, h, pos.y),
    width: w * displayScale,
    height: h * displayScale,
  }
}

function constrainGridSize(cols, rows) {
  cols = Math.max(1, Math.round(cols))
  rows = Math.max(1, Math.round(rows))

  const count = cols * rows
  if (count > MAX_GRID_CELLS) {
    const scale = Math.sqrt(count / MAX_GRID_CELLS)
    cols = Math.max(1, Math.floor(cols / scale))
    rows = Math.max(1, Math.floor(rows / scale))
  }
  return { cols, rows }
}

function renderedDitherGridSize(media) {
  const source = media?.querySelector?.('.dither-preview-canvas[data-active="true"]')
  const cols = Number(source?.dataset.ditherColumns)
  const rows = Number(source?.dataset.ditherRows)
  if (
    Number.isFinite(cols) &&
    cols > 0 &&
    Number.isFinite(rows) &&
    rows > 0
  ) {
    return constrainGridSize(cols, rows)
  }
  return null
}

function publishedDitherGridSize(media) {
  if (!PUBLISHED_DITHER_CONFIG?.mode || PUBLISHED_DITHER_CONFIG.mode === "native") {
    return null
  }

  const grid = logicalGridForMedia(media, PUBLISHED_DITHER_CONFIG)
  return constrainGridSize(grid.cols, grid.rows)
}

function configuredSnowGridSize(media, config) {
  const rect = media.getBoundingClientRect()
  return constrainGridSize(
    Math.ceil(Math.max(1, rect.width) / Math.max(1, config.activeColorCellPx)),
    Math.ceil(Math.max(1, rect.height) / Math.max(1, config.activeColorCellPx)),
  )
}

function logicalGridSize(media, config) {
  return (
    together?.cards.get(media)?.size ||
    renderedDitherGridSize(media) ||
    publishedDitherGridSize(media) ||
    configuredSnowGridSize(media, config)
  )
}

// The same for every card with this many cells, whatever its picture: the order in
// which the cells change, and the part of their hash that says which cell it is.
function signalField(cols, rows, config) {
  const clusterSize = Math.max(1, Math.round(config.activeColorClusterSize))
  const clusterMix = clamp(config.activeColorClusterMix)
  const key = [cols, rows, config.activeColorSeed, clusterSize, clusterMix].join("|")
  const cached = signalFieldCache.get(key)
  if (cached) {
    signalFieldCache.delete(key)
    signalFieldCache.set(key, cached)
    return cached
  }

  const order = new Float32Array(cols * rows)
  const place = new Int32Array(cols * rows)
  const channel = hashChannel(1)
  const clusters = new Float64Array(Math.ceil(cols / clusterSize))
  for (let row = 0, cell = 0; row < rows; row += 1) {
    if (row % clusterSize === 0) {
      for (let cluster = 0; cluster < clusters.length; cluster += 1) {
        clusters[cluster] = hash01(config.activeColorSeed, cluster, row / clusterSize, 9)
      }
    }
    for (let col = 0; col < cols; col += 1, cell += 1) {
      place[cell] = hashPlace(config.activeColorSeed, col, row)
      const localRandom = hash32(place[cell] ^ channel) / HASH_MOST
      order[cell] = localRandom * (1 - clusterMix) + clusters[Math.floor(col / clusterSize)] * clusterMix
    }
  }

  const field = { order, place, waiting: null }
  signalFieldCache.set(key, field)
  while (signalFieldCache.size > MAX_SIGNAL_FIELD_CACHE) {
    signalFieldCache.delete(signalFieldCache.keys().next().value)
  }
  return field
}

function categoryMotionKey(grid, config) {
  return [
    `${grid.cols}x${grid.rows}`,
    config.activeColorSeed,
    config.activeColorClusterSize,
    config.activeColorClusterMix,
    config.activeColorBreathRate,
  ].join("|")
}

function categoryMotionFields(grid, config) {
  const key = categoryMotionKey(grid, config)
  const cached = categoryMotionCache.get(key)
  if (cached) {
    categoryMotionCache.delete(key)
    categoryMotionCache.set(key, cached)
    return cached
  }

  const { cols, rows, count } = grid
  const { order, place } = signalField(cols, rows, config)
  const step = new Uint8Array(count)
  const lowest = new Float64Array(ORDER_STEPS).fill(2)
  const highest = new Float64Array(ORDER_STEPS).fill(-1)
  const phase = new Float64Array(count)
  const rate = new Float64Array(count)
  const clusterSize = Math.max(1, Math.round(config.activeColorClusterSize))
  const clusterCols = Math.ceil(cols / clusterSize)
  const clusterRows = Math.ceil(rows / clusterSize)
  const groupPhase = new Float64Array(clusterCols * clusterRows)
  const groupRate = new Float64Array(clusterCols * clusterRows)
  const baseRate = Math.max(0.08, Number(config.activeColorBreathRate) || 0.42)
  const channel = hashChannel(3002)

  for (let clusterRow = 0; clusterRow < clusterRows; clusterRow += 1) {
    for (let clusterCol = 0; clusterCol < clusterCols; clusterCol += 1) {
      const groupIndex = clusterRow * clusterCols + clusterCol
      groupPhase[groupIndex] = hash01(config.activeColorSeed, clusterCol, clusterRow, 3001) * TAU
      groupRate[groupIndex] = baseRate * (0.86 + hash01(config.activeColorSeed, clusterCol, clusterRow, 3003) * 0.28)
    }
  }

  for (let row = 0, cell = 0; row < rows; row += 1) {
    const clusterStart = Math.floor(row / clusterSize) * clusterCols
    for (let col = 0; col < cols; col += 1, cell += 1) {
      const groupIndex = clusterStart + Math.floor(col / clusterSize)
      const own = order[cell]
      rate[cell] = groupRate[groupIndex]
      phase[cell] = groupPhase[groupIndex] + hash32(place[cell] ^ channel) / HASH_MOST * 0.76 + own * TAU * 0.19
      const at = Math.min(ORDER_STEPS - 1, Math.floor(own * ORDER_STEPS))
      step[cell] = at
      if (own < lowest[at]) lowest[at] = own
      if (own > highest[at]) highest[at] = own
    }
  }

  const fields = {
    order,
    place,
    step,
    lowest,
    highest,
    phase,
    rate,
    wave: new Float64Array(count),
    waveStamp: new Uint32Array(count),
    waveEpoch: 0,
    waveNow: Number.NaN,
    // The noise takes a step about 20 times a second, for all cards at once.
    grain: new Int32Array(count),
    grainTick: Number.NaN,
    rest: null,
    restTick: Number.NaN,
  }
  categoryMotionCache.set(key, fields)
  while (categoryMotionCache.size > MAX_CATEGORY_MOTION_CACHE) {
    categoryMotionCache.delete(categoryMotionCache.keys().next().value)
  }
  return fields
}

// Every cell's grain at this step of the noise.
function grainsAt(fields, frameTick) {
  const { place, grain } = fields
  if (fields.grainTick === frameTick) return grain
  fields.grainTick = frameTick
  const channel = hashChannel(1000 + frameTick)
  for (let cell = 0; cell < grain.length; cell += 1) grain[cell] = hash32(place[cell] ^ channel)
  return grain
}

// The few cells of a plate that are left behind the front, at half that pace:
// -1 for those, 0 for the others.
function restAt(fields, restTick) {
  const { place } = fields
  const rest = (fields.rest ||= new Int8Array(place.length))
  if (fields.restTick === restTick) return rest
  fields.restTick = restTick
  const channel = hashChannel(7000 + restTick)
  for (let cell = 0; cell < rest.length; cell += 1) {
    rest[cell] = hash32(place[cell] ^ channel) / HASH_MOST < CATEGORY_SURFACE_REST_INK ? -1 : 0
  }
  return rest
}

function buildPlaceholderGrid(media, config) {
  if (!media) return null
  const { cols, rows } = logicalGridSize(media, config)
  return {
    key: `placeholder|${cols}x${rows}|${config.activeColorSeed}`,
    cols,
    rows,
    count: cols * rows,
    order: signalField(cols, rows, config).order,
  }
}

function paletteDescriptor(img, media, config) {
  if (!img?.naturalWidth || !img?.naturalHeight || !media) return null
  const known = together?.cards.get(media)?.descriptor
  if (known) return known
  const { cols, rows } = logicalGridSize(media, config)
  const imgStyle = getComputedStyle(img)
  const mediaStyle = getComputedStyle(media)
  const background =
    mediaStyle.backgroundColor &&
    mediaStyle.backgroundColor !== "rgba(0, 0, 0, 0)"
      ? mediaStyle.backgroundColor
      : getComputedStyle(document.documentElement)
          .getPropertyValue("--paper")
          .trim() || "#f8f7f5"

  const key = [
    img.currentSrc || img.src || "",
    img.naturalWidth,
    img.naturalHeight,
    `${cols}x${rows}`,
    picturePlacement(img, imgStyle),
    background,
    config.activeColorPaletteLevels,
    config.activeColorNeighborRadius,
    config.activeColorNeighborMix,
    config.activeColorSaturation,
    config.activeColorClusterSize,
    config.activeColorClusterMix,
    config.activeColorSeed,
  ].join("|")

  return { key, cols, rows, rect: getImageRect(img, cols, rows, imgStyle), background }
}

// A card that starts gets a canvas and marks, and whatever is asked of the page
// after that costs a pass over its styles and its layout. So everything is asked
// first, and then all cards are set going, at one moment.
function startTogether(cards, config, starts) {
  const asked = new Map()
  for (const card of cards) {
    const media = card.querySelector(".project-media")
    if (media) asked.set(media, { size: logicalGridSize(media, config), descriptor: null })
  }
  together = { now: performance.now(), paper: readPaperColor(), ink: readInkColor(), cards: asked }
  try {
    for (const [media, known] of asked) known.descriptor = paletteDescriptor(media.querySelector("img"), media, config)
    return starts.filter((start) => start?.()).length
  } finally {
    together = null
  }
}

function ensureCanvas(card, cols, rows) {
  const media = card.querySelector(".project-media")
  if (!media) return null
  let canvas = media.querySelector(`:scope > .${CANVAS_CLASS}`)
  if (!canvas) {
    canvas = document.createElement("canvas")
    canvas.className = CANVAS_CLASS
    canvas.setAttribute("aria-hidden", "true")
    media.appendChild(canvas)
  }
  if (canvas.width !== cols) canvas.width = cols
  if (canvas.height !== rows) canvas.height = rows
  return canvas
}

// Every cell takes a colour of its surroundings, the one out of nine (its own and
// those `radius` cells away) that comes nearest to the mean of all the cells
// between them, and mixes it with its own, a little more saturated and in
// `levels` steps.
//
// Most pictures have plain parts. Where the nine are one colour nothing has to be
// compared, and a pair of colours that was mixed for the cell before is not mixed
// again.
function localPalette(source, cols, rows, config) {
  const cells = wordsOf(source)
  const palette = new Uint8ClampedArray(cols * rows * 4)
  const words = wordsOf(palette)
  const radius = Math.max(0, Math.round(config.activeColorNeighborRadius))
  const mix = clamp(config.activeColorNeighborMix)
  const saturation = config.activeColorSaturation
  const steps = Math.max(2, Math.round(config.activeColorPaletteLevels)) - 1
  const shades = new Uint8ClampedArray(steps + 1)
  for (let step = 0; step <= steps; step += 1) shades[step] = step / steps * 255
  const shade = (value) => shades[Math.round((value <= 0 ? 0 : value >= 255 ? 1 : value / 255) * steps)]

  // The mean is summed up on the way: columns that take in the next line and let
  // go of the last one, and a window that slides along them. Red and blue go side
  // by side in one number.
  const redBlue = new Int32Array(cols)
  const greens = new Int32Array(cols)
  const addLine = (row, sign) => {
    for (let col = 0, cell = row * cols; col < cols; col += 1, cell += 1) {
      redBlue[col] += sign * (cells[cell] & 0xff00ff)
      greens[col] += sign * ((cells[cell] >> 8) & 255)
    }
  }
  for (let row = 0; row < Math.min(radius, rows); row += 1) addLine(row, 1)

  const around = new Int32Array(9)
  let mixedOwn = 0
  let mixedNearest = 0
  let mixed = 0
  for (let row = 0, cell = 0; row < rows; row += 1) {
    if (row + radius < rows) addLine(row + radius, 1)
    if (row > radius) addLine(row - radius - 1, -1)
    const lines = Math.min(rows, row + radius + 1) - Math.max(0, row - radius)
    const above = (Math.max(0, row - radius) - row) * cols
    const below = (Math.min(rows - 1, row + radius) - row) * cols
    let sumRedBlue = 0
    let sumGreen = 0
    for (let col = 0; col < Math.min(radius, cols); col += 1) {
      sumRedBlue += redBlue[col]
      sumGreen += greens[col]
    }

    for (let col = 0; col < cols; col += 1, cell += 1) {
      if (col + radius < cols) {
        sumRedBlue += redBlue[col + radius]
        sumGreen += greens[col + radius]
      }
      if (col > radius) {
        sumRedBlue -= redBlue[col - radius - 1]
        sumGreen -= greens[col - radius - 1]
      }

      const from = col < radius ? -col : -radius
      const to = col + radius < cols ? radius : cols - 1 - col
      const own = cells[cell]
      const a = cells[cell + above + from]
      const b = cells[cell + above]
      const c = cells[cell + above + to]
      const d = cells[cell + from]
      const f = cells[cell + to]
      const g = cells[cell + below + from]
      const h = cells[cell + below]
      const i = cells[cell + below + to]
      let nearest = own
      if (((a ^ own) | (b ^ own) | (c ^ own) | (d ^ own) | (f ^ own) | (g ^ own) | (h ^ own) | (i ^ own)) !== 0) {
        const samples = lines * (to - from + 1)
        const avgR = (sumRedBlue & 0xffff) / samples
        const avgG = sumGreen / samples
        const avgB = (sumRedBlue >> 16) / samples
        around[0] = a
        around[1] = b
        around[2] = c
        around[3] = d
        around[4] = own
        around[5] = f
        around[6] = g
        around[7] = h
        around[8] = i
        // Line by line; of two that are equally near, the first.
        let least = Number.POSITIVE_INFINITY
        for (let one = 0; one < 9; one += 1) {
          const word = around[one]
          const dr = (word & 255) - avgR
          const dg = ((word >> 8) & 255) - avgG
          const db = ((word >> 16) & 255) - avgB
          const distance = dr * dr + dg * dg + db * db
          if (distance < least) {
            least = distance
            nearest = word
          }
        }
      }

      if (own !== mixedOwn || nearest !== mixedNearest || mixed === 0) {
        mixedOwn = own
        mixedNearest = nearest
        const red = (own & 255) * (1 - mix) + (nearest & 255) * mix
        const green = ((own >> 8) & 255) * (1 - mix) + ((nearest >> 8) & 255) * mix
        const blue = ((own >> 16) & 255) * (1 - mix) + ((nearest >> 16) & 255) * mix
        const luma = red * 0.2126 + green * 0.7152 + blue * 0.0722
        mixed = (255 << 24) |
          (shade(luma + (blue - luma) * saturation) << 16) |
          (shade(luma + (green - luma) * saturation) << 8) |
          shade(luma + (red - luma) * saturation)
      }
      words[cell] = mixed
    }
  }
  return palette
}

// The picture in the card's cells. Here the browser decodes it, if it has not yet.
function sampleCells(img, descriptor) {
  const { cols, rows, rect, background } = descriptor
  if (!rect) return null
  const sample = document.createElement("canvas")
  sample.width = cols
  sample.height = rows
  const ctx = sample.getContext("2d", { willReadFrequently: true })
  if (!ctx) return null
  ctx.imageSmoothingEnabled = true
  ctx.fillStyle = background
  ctx.fillRect(0, 0, cols, rows)

  const draw = () => ctx.drawImage(img, rect.x, rect.y, rect.width, rect.height)
  try {
    draw()
  } catch {
    return null
  }
  const { data } = ctx.getImageData(0, 0, cols, rows)
  return pictureIsThere(img, ctx, data, draw) ? data : null
}

function buildLocalPalette(img, media, config, descriptor = paletteDescriptor(img, media, config)) {
  if (!descriptor) return null
  const { key, cols, rows } = descriptor
  const cached = paletteCache.get(key)
  if (cached) {
    paletteCache.delete(key)
    paletteCache.set(key, cached)
    return cached
  }

  const source = sampled?.key === key ? sampled.source : sampleCells(img, descriptor)
  if (sampled?.key === key) sampled = null
  if (!source) return null
  const grid = {
    key,
    cols,
    rows,
    count: cols * rows,
    palette: localPalette(source, cols, rows, config),
    order: signalField(cols, rows, config).order,
  }
  paletteCache.set(key, grid)
  while (paletteCache.size > MAX_PALETTE_CACHE) {
    const oldestKey = paletteCache.keys().next().value
    paletteCache.delete(oldestKey)
  }
  return grid
}

// For a card that leaves. Nothing of it is covered before its turn comes, 26 ms after
// the card before it. Colours that are not there yet are made then, and not all of
// them in the click.
function leavingGrid(img, media, config, descriptor) {
  const { key, cols, rows } = descriptor
  return paletteCache.get(key) || {
    key,
    cols,
    rows,
    count: cols * rows,
    order: signalField(cols, rows, config).order,
    get palette() {
      return buildLocalPalette(img, media, config, descriptor)?.palette || new Uint8ClampedArray(cols * rows * 4)
    },
  }
}

// A pixel as one signed number, in the order in which a canvas keeps its bytes
// (little-endian, which is every platform the site runs on).
const wordOf = (rgba) => ((rgba[3] & 255) << 24) | ((rgba[2] & 255) << 16) | ((rgba[1] & 255) << 8) | (rgba[0] & 255)
const wordsOf = (pixels) => new Int32Array(pixels.buffer, pixels.byteOffset, pixels.length >> 2)

function buildCategoryExitSurface(card, config, paper = readPaperColor(), ink = readInkColor()) {
  const media = card?.querySelector?.(".project-media")
  // A lit card leaves like the ones that are in colour anyway.
  if (!media || (isLit(card) && !cardStates.has(card))) return null
  const { mode } = cardStates.get(card) || {}
  if (mode === "restore" || mode === "restore-reverse") return coveredSurface(card, media, config, paper, ink)

  const { cols, rows } = logicalGridSize(media, config)
  const currentSurface = sampleCurrentBinarySurface(card, {
    cols,
    rows,
    paper,
    ink,
    ditherConfig: PUBLISHED_DITHER_CONFIG,
    // Preserve the composited order that is on screen: dots that are being
    // printed in, the viewport reveal, the active Fine Signal layer, and dots
    // that are being laid over the card.
    overlayCanvases: [
      card.querySelector(".dither-resize-snow-canvas"),
      activeBoundaryCanvas(card),
      card.querySelector(`.${CANVAS_CLASS}`),
      card.querySelector(".binary-pixel-handoff-canvas"),
    ],
  })
  if (!currentSurface) return coveredSurface(card, media, config, paper, ink)

  const { bits } = currentSurface
  const paperWord = wordOf(paper)
  const inkWord = wordOf(ink)
  const leaving = new Int32Array(bits.length)
  for (let cell = 0; cell < bits.length; cell += 1) leaving[cell] = bits[cell] ? inkWord : paperWord
  return { cols: currentSurface.cols, rows: currentSurface.rows, leaving, paper, ink }
}

// (`leaving`: what a cell shows, one word each. One without ink is empty already, and
// is paper from the first frame on.)
//
// A picture with something over it: half way between dots and colours, the snow it
// comes in with, the last of the dots that dissolve over it. It leaves with what
// can be seen of both, cell by cell.
function coveredSurface(card, media, config, paper, ink) {
  const covers = [card.querySelector(`.${CANVAS_CLASS}`), card.querySelector(".binary-pixel-handoff-canvas")]
    .filter((canvas) => canvas?.width > 1 && getComputedStyle(canvas).visibility !== "hidden")
  const img = media.querySelector("img")
  const grid = covers.length && img?.complete && img.naturalWidth ? buildLocalPalette(img, media, config) : null
  if (!grid) return null
  const { cols, rows, palette } = grid
  const sheet = document.createElement("canvas")
  sheet.width = cols
  sheet.height = rows
  const ctx = sheet.getContext("2d", { willReadFrequently: true })
  if (!ctx) return null
  ctx.imageSmoothingEnabled = false
  ctx.putImageData(new ImageData(new Uint8ClampedArray(palette), cols, rows), 0, 0)
  for (const canvas of covers) ctx.drawImage(canvas, 0, 0, cols, rows)
  const leaving = wordsOf(ctx.getImageData(0, 0, cols, rows).data)
  const paperWord = wordOf(paper)
  for (let cell = 0; cell < leaving.length; cell += 1) {
    const word = leaving[cell]
    const away = Math.abs((word & 255) - paper[0]) + Math.abs(((word >> 8) & 255) - paper[1]) + Math.abs(((word >> 16) & 255) - paper[2])
    // As good as empty.
    if (away <= 24) leaving[cell] = paperWord
  }
  return { cols, rows, leaving, paper, ink }
}

function clearRestoreReady(card) {
  card?.removeAttribute?.(RESTORE_READY_ATTRIBUTE)
}

function markRestoreReady(card) {
  card?.setAttribute?.(RESTORE_READY_ATTRIBUTE, "true")
}

function requestBinaryRestoreSource() {
  window.__RED_DITHER_PUBLIC_RUNTIME__?.render?.()
}

function drawPlaceholderState(state, frameTick, now) {
  const { config } = state
  // A category entry follows a Fine Signal exit that rests on sparse
  // breathing snow (about 2-8% ink per card). Hold a matching sparse floor
  // through the ready deferral; only a genuinely slow image grows loading
  // noise back in. Drawing full noise here flashed a darker second wave
  // between the exit and the entry; pure paper read as a brief blank.
  const presence = state.reason === "category-enter"
    ? Math.max(
        CATEGORY_ENTER_HOLD_PRESENCE,
        clamp(
          (now - state.startTime - CATEGORY_ENTER_PAPER_HOLD_MS) /
            CATEGORY_ENTER_NOISE_RAMP_MS,
        ),
      )
    : 1
  const ditherThreshold = Number(PUBLISHED_DITHER_CONFIG?.threshold)
  const density = clamp(
    (1 - (Number.isFinite(ditherThreshold) ? ditherThreshold : 0.5)) * 0.78 +
      config.activeColorNoiseDensity * 0.22,
    0.2,
    0.62,
  ) * presence
  state.ctx.putImageData(waitingFrame(state, density, frameTick, now), 0, 0)
}

// Nothing in this frame comes from the card: all that wait show the same one. Its
// noise is worked out once a step, the frame once for as many cards as have come
// equally far.
function waitingFrame(state, density, frameTick, now) {
  const { grid, config } = state
  const { cols, rows, count } = grid
  const field = signalField(cols, rows, config)
  const { order, place } = field
  const clusterSize = Math.max(1, Math.round(config.activeColorClusterSize))
  const clusterMix = clamp(config.activeColorClusterMix)
  const waiting = (field.waiting ||= { signal: new Float64Array(count), tick: Number.NaN, image: new ImageData(cols, rows), key: "" })
  const { signal, image } = waiting
  if (waiting.tick !== frameTick) {
    waiting.tick = frameTick
    const channel = hashChannel(3000 + frameTick)
    const clusterChannel = 4000 + Math.floor(frameTick * 0.72)
    const clusters = new Float64Array(Math.ceil(cols / clusterSize))
    for (let row = 0, index = 0; row < rows; row += 1) {
      if (row % clusterSize === 0) {
        for (let cluster = 0; cluster < clusters.length; cluster += 1) {
          clusters[cluster] = hash01(config.activeColorSeed, cluster, row / clusterSize, clusterChannel) * clusterMix
        }
      }
      for (let col = 0; col < cols; col += 1, index += 1) {
        signal[index] = hash32(place[index] ^ channel) / HASH_MOST * (1 - clusterMix) + clusters[Math.floor(col / clusterSize)]
      }
    }
  }

  const ink = wordOf(state.ink)
  const paper = wordOf(state.paper)
  const key = [frameTick, now, density, ink, paper].join("|")
  if (waiting.key === key) return image
  waiting.key = key
  const words = wordsOf(image.data)
  const timeSeconds = now / 1000
  for (let index = 0; index < count; index += 1) {
    const over = signal[index] - density
    // Just over the density a cell comes and goes.
    const active = signal[index] < density || (
      Math.abs(over) < 0.055 &&
      0.5 + Math.sin(timeSeconds * 6.4 + order[index] * Math.PI * 2) * 0.5 > 0.78
    )
    words[index] = active ? ink : paper
  }
  return image
}

function cancelMotionRelease(card) {
  const frame = motionReleaseFrames.get(card)
  if (frame) cancelAnimationFrame(frame)
  motionReleaseFrames.delete(card)
}

function holdMotion(card) {
  if (!card) return
  cancelMotionRelease(card)
  window.__RED_DITHER_RESIZE_SNOW__?.cancel?.(card)
  card.setAttribute(MOTION_ATTRIBUTE, "true")
}

function releaseMotionAfterFrames(card, frames = 1) {
  if (!card) return
  cancelMotionRelease(card)

  let remaining = Math.max(0, Math.round(frames))
  const release = () => {
    if (!card.isConnected) {
      motionReleaseFrames.delete(card)
      return
    }
    if (remaining > 0) {
      remaining -= 1
      motionReleaseFrames.set(card, requestAnimationFrame(release))
      return
    }

    motionReleaseFrames.delete(card)
    if (!cardStates.has(card)) card.removeAttribute(MOTION_ATTRIBUTE)
  }

  motionReleaseFrames.set(card, requestAnimationFrame(release))
}

function cancelCard(card, { remove = true } = {}) {
  const pendingImg = card?.querySelector?.(".project-media img")
  if (pendingImg) playImageHandlers.delete(pendingImg)
  clearRestoreReady(card)
  const state = cardStates.get(card)
  if (state) {
    activeStates.delete(state)
    if (state.readyFrame) cancelAnimationFrame(state.readyFrame)
    if (state.readyTimer) window.clearTimeout(state.readyTimer)
  }
  cardStates.delete(card)
  card?.removeAttribute(RETURN_ATTRIBUTE)
  const canvas = card?.querySelector(`.${CANVAS_CLASS}`)
  if (canvas && remove) canvas.remove()
  if (state?.mode === "restore" || state?.mode === "restore-reverse") {
    // What lies under the colour is ready; nothing has to be waited for.
    cancelMotionRelease(card)
    card.removeAttribute(MOTION_ATTRIBUTE)
    return
  }
  releaseMotionAfterFrames(card, remove ? 1 : 0)
}

function rawFromCurvedProgress(progress, curve) {
  return 1 - Math.pow(1 - clamp(progress), 1 / Math.max(0.05, curve))
}

// The other way round of smooth01.
const unsmooth01 = (value) => 0.5 - Math.sin(Math.asin(1 - 2 * clamp(value)) / 3)

// Coming, the colour is quick off the mark; going, it lets go gently. Which
// cells are where at a given `colour` is the same both ways.
function colourAt(state, raw) {
  const progress = curvedActiveColorProgress(raw, state.config)
  return state.mode === "restore" ? progress : 1 - smooth01(progress)
}

function rawAtColour(state, colour) {
  return rawFromCurvedProgress(
    state.mode === "restore" ? colour : unsmooth01(1 - colour),
    state.config.activeColorCurve,
  )
}

function startColour(card, mode, index, config, options = {}) {
  const media = card.querySelector(".project-media")
  const img = media?.querySelector("img")
  if (!img?.complete || !img.naturalWidth) return false
  const now = performance.now()
  const grid = buildLocalPalette(img, media, config)
  const dots = dotsAtPlace(card, now)
  if (!grid || !dots || dots.cols !== grid.cols || dots.rows !== grid.rows) return false

  cancelCard(card)
  const canvas = ensureCanvas(card, grid.cols, grid.rows)
  const ctx = canvas?.getContext("2d", { alpha: true })
  if (!ctx) return false
  ctx.imageSmoothingEnabled = false
  canvas.style.transition = "none"
  canvas.style.opacity = "1"
  canvas.style.visibility = "visible"
  holdMotion(card)

  const framePixels = new Uint8ClampedArray(grid.count * 4)
  const state = {
    card,
    canvas,
    ctx,
    grid,
    config,
    direction: "in",
    mode,
    reason: options.reason || "transition",
    paper: readPaperColor(),
    framePixels,
    frameWords: new Uint32Array(framePixels.buffer),
    imageData: new ImageData(framePixels, grid.cols, grid.rows),
    duration: Math.max(1, Math.round(
      (Number(options.durationMs) > 0
        ? Number(options.durationMs)
        : config.activeColorDurationMs + config.activeColorSettleMs) *
        durationScaleForReason(options.reason),
    )),
    startTime: now + config.activeColorDelayMs + Math.max(0, index) * config.activeColorStaggerMs,
    restoreProgress: mode === "restore" ? 0 : 1,
    lastDraw: 0,
    onEnd: options.onEnd || null,
  }
  colourWaits.delete(card)
  cardStates.set(card, state)
  activeStates.add(state)
  drawColour(state, now)
  scheduleAnimationLoop()
  return true
}

/** The same motion the other way, from where it is. */
function turnColour(state, mode) {
  const now = performance.now()
  state.mode = mode
  state.startTime = now - rawAtColour(state, state.restoreProgress) * state.duration
  state.lastDraw = 0
  drawColour(state, now)
  scheduleAnimationLoop()
  return true
}

// What the stylesheets go by. While the picture comes through the cells it is
// shown under them; once every cell is closed the dots lie there instead, long
// before the canvas goes.
function markColour(state) {
  const { card } = state
  const picture = state.restoreProgress > COLOUR_PICTURE_FROM
  const back = state.mode === "restore-reverse" && !picture
  const marks = `${picture} ${back}`
  if (state.marks === marks) return
  state.marks = marks
  if (picture) markRestoreReady(card)
  else clearRestoreReady(card)
  if (back) card.setAttribute(RETURN_ATTRIBUTE, "true")
  else card.removeAttribute(RETURN_ATTRIBUTE)
  if (!card.classList.contains("is-filter-muted")) return
  card.classList.toggle("is-muted-restore-intent", !back)
  card.classList.toggle("is-muted-restore-return", back)
}

function finishColour(state) {
  const { card } = state
  activeStates.delete(state)
  if (cardStates.get(card) === state) cardStates.delete(card)
  if (state.mode === "restore" && !state.free) markRestoreReady(card)
  else leaveColour(card)
  state.canvas.remove()
  cancelMotionRelease(card)
  card.removeAttribute(MOTION_ATTRIBUTE)
  // Its dissolve breathes on by itself.
  if (state.mode === "restore-reverse") refreshViewportDitherReveals({ linger: false })
  state.onEnd?.()
}

// In which order the cells open for the picture, worked out once per grid.
function openingOrder(grid, config) {
  if (grid.opening) return grid.opening
  const opening = new Float32Array(grid.count)
  const clusterSize = Math.max(1, Math.round(config.activeColorClusterSize))
  const clusterMix = clamp(config.activeColorClusterMix)
  for (let index = 0; index < grid.count; index += 1) {
    const cluster = hash01(
      config.activeColorSeed,
      Math.floor((index % grid.cols) / clusterSize),
      Math.floor(Math.floor(index / grid.cols) / clusterSize),
      2400,
    )
    opening[index] = clamp(grid.order[index] * (1 - clusterMix) + cluster * clusterMix)
  }
  grid.opening = opening
  return opening
}

function drawColour(state, now) {
  const { card, grid, config, paper } = state
  const raw = clamp((now - state.startTime) / state.duration)
  const colour = colourAt(state, raw)
  state.restoreProgress = colour
  const dots = state.free ? state.dots : dotsAtPlace(card, now)
  if (raw >= 1 || !dots || dots.cols !== grid.cols || dots.rows !== grid.rows) {
    finishColour(state)
    return
  }
  markColour(state)

  const { cols, count, order, palette } = grid
  const seed = config.activeColorSeed
  const from = dots.words
  const fromPixels = dots.pixels
  const to = (grid.paletteWords ||= wordsOf(palette))
  const data = state.framePixels
  const words = state.frameWords
  const frameTick = Math.floor(now / Math.max(16, 92 - config.activeColorFlicker * 68))
  const density = clamp(config.activeColorNoiseDensity * (0.42 + Math.sin(Math.PI * colour) * 0.58))
  const colourChance = density * (1 - config.activeColorPaperRatio * 0.48)
  const snowShare = 0.24 + density * 0.24
  // Below `there` a cell has its colour, from `still` on it has its dots: only
  // the cells between them are worked out.
  const span = 1 - 2 * COLOUR_SOFTNESS
  const there = (colour - 2 * COLOUR_SOFTNESS) / span
  const still = colour / span
  // And while the picture comes through: at or below `open` a cell is gone, from
  // `closed` on it is whole.
  const picture = clamp((colour - COLOUR_PICTURE_FROM) / (1 - COLOUR_PICTURE_FROM))
  const opening = picture > 0 ? openingOrder(grid, config) : null
  const open = (picture - 0.025 - COLOUR_PICTURE_SOFTNESS) / 0.76
  const closed = (picture - 0.025 + COLOUR_PICTURE_SOFTNESS) / 0.76
  const sparkle = clamp(0.32 + config.activeColorFlicker * 0.46)

  for (let index = 0; index < count; index += 1) {
    if (opening && opening[index] <= open) {
      words[index] = 0
      continue
    }
    const place = order[index]
    if (place >= still) {
      words[index] = from[index]
    } else if (place <= there) {
      words[index] = to[index]
    } else {
      const offset = index * 4
      const share = smooth01((colour - place * span) / (2 * COLOUR_SOFTNESS))
      const band = 4 * share * (1 - share)
      const flicker = hash01(seed, index % cols, Math.floor(index / cols), 2100 + frameTick)
      const snow = flicker < clamp(colourChance + band * 0.3) ? palette : paper
      const mix = clamp(band * snowShare)
      data[offset] = (fromPixels[offset] * (1 - share) + palette[offset] * share) * (1 - mix) + snow[0] * mix
      data[offset + 1] = (fromPixels[offset + 1] * (1 - share) + palette[offset + 1] * share) * (1 - mix) + snow[1] * mix
      data[offset + 2] = (fromPixels[offset + 2] * (1 - share) + palette[offset + 2] * share) * (1 - mix) + snow[2] * mix
      data[offset + 3] = 255
    }
    if (!opening || opening[index] >= closed) continue
    const gone = smooth01((closed - opening[index]) * 0.76 / (COLOUR_PICTURE_SOFTNESS * 2))
    const clear = hash01(seed, index % cols, Math.floor(index / cols), 2450 + frameTick) < gone * sparkle
    data[index * 4 + 3] = clear ? 0 : Math.round(255 * (1 - gone))
  }

  state.ctx.putImageData(state.imageData, 0, 0)
}

function curvedActiveColorProgress(raw, config) {
  return 1 - Math.pow(1 - clamp(raw), Math.max(0.05, config.activeColorCurve))
}

function categorySnowState(state) {
  return state.reason === "category-exit" || state.reason === "category-enter"
}

function categoryBreathAmount(config) {
  return clamp(Number(config?.activeColorBreathAmount) || 0)
}

function categoryBreathHoldRatio(state, duration) {
  if (!categorySnowState(state)) return 0
  const holdMs = Math.max(0, Number(state.config?.activeColorBreathHoldMs) || 0)
  if (!holdMs) return 0
  return clamp(holdMs / Math.max(1, duration), 0, CATEGORY_BREATH_HOLD_MAX_RATIO)
}

function categorySnowProgress(state, raw, duration) {
  const holdRatio = categoryBreathHoldRatio(state, duration)
  if (!holdRatio) return { progress: curvedActiveColorProgress(raw, state.config), holdRatio }

  const scanSpan = Math.max(0.08, 1 - holdRatio)
  const scanRaw = state.direction === "out"
    ? raw / scanSpan
    : (raw - holdRatio) / scanSpan
  return {
    progress: curvedActiveColorProgress(scanRaw, state.config),
    holdRatio,
  }
}

function categoryHoldPresence(state, raw, holdRatio) {
  if (!holdRatio) return 0
  const fade = Math.max(0.001, holdRatio * 0.34)
  if (state.direction === "out") {
    return smooth01((raw - (1 - holdRatio)) / fade)
  }

  const fadeIn = smooth01(raw / fade)
  const fadeOut = 1 - smooth01((raw - holdRatio * 0.72) / Math.max(0.001, holdRatio * 0.28))
  return clamp(fadeIn * fadeOut)
}

// How far the front reaches to either side of where it stands.
const categorySoftness = (config) => 0.07 + clamp(config.activeColorFlicker) * 0.105

// How far a cell has breathed in or out by `now`; 0.5 is the middle.
function categoryBreathingWave(fields, cell, now) {
  if (fields.waveNow !== now) {
    fields.waveNow = now
    fields.waveEpoch = (fields.waveEpoch + 1) >>> 0
    if (!fields.waveEpoch) {
      fields.waveStamp.fill(0)
      fields.waveEpoch = 1
    }
  }
  if (fields.waveStamp[cell] === fields.waveEpoch) return fields.wave[cell]

  const turn = now / 1000 * TAU * fields.rate[cell]
  const phase = fields.phase[cell]
  const primary = Math.sin(turn + phase)
  const drift = Math.sin(turn * 0.37 + phase * 0.61 + 1.13)
  const secondary = Math.sin(turn * 1.61 + phase * 1.37 - 0.47)
  const value = clamp(0.5 + primary * 0.26 + drift * 0.17 + secondary * 0.055)
  fields.wave[cell] = value
  fields.waveStamp[cell] = fields.waveEpoch
  return value
}

// The same, looked up: never further than BREATH_SLACK from it, at a twentieth of the cost.
function nearBreath(turn, phase) {
  return 0.5 +
    SINES[((turn + phase) * SINE_SCALE) & SINE_LAST] * 0.26 +
    SINES[((turn * 0.37 + phase * 0.61 + 1.13) * SINE_SCALE) & SINE_LAST] * 0.17 +
    SINES[((turn * 1.61 + phase * 1.37 - 0.47) * SINE_SCALE + SINE_STEPS) & SINE_LAST] * 0.055
}

// What holds for all cells of one step of the order in this frame.
const stepColour = new Int32Array(ORDER_STEPS)
const stepOpen = new Int32Array(ORDER_STEPS)
const stepShown = new Int32Array(ORDER_STEPS)

// And what its open cells are reckoned with. Out of a list like this one a number is
// a fraction to the browser from the first time on, also when it happens to be 0 or
// 1. Without it Safari compiled the loop for whole numbers, and in every fourth visit
// it did not recover from the first fraction: four times the work in every frame.
const PROGRESS = 0
const HOLD = 1
const AMOUNT = 2
const CHANCE = 3
const SOFTNESS = 4
const FRONT = 5
const NOW = 6
const TURN = 7
const DENSITY = 8
const STILL = 9
const reckoned = new Float64Array(10)

function reckonWith(progress, hold, amount, chance, softness, hasFront, now, density) {
  reckoned[PROGRESS] = progress
  reckoned[HOLD] = hold
  reckoned[AMOUNT] = amount
  reckoned[CHANCE] = chance
  reckoned[SOFTNESS] = softness
  reckoned[FRONT] = hasFront ? 1 : 0
  reckoned[NOW] = now
  reckoned[TURN] = now / 1000 * TAU
  reckoned[DENSITY] = density
}

// Pictures that dissolve into grains of their own colours, or come out of them.
//
// Every cell has its place in an order, and the front goes through that order.
// Round about the front, and all over the card while it holds its breath, the
// cells breathe: that moves them to and fro in the order and changes how likely
// they are to be a colour and not paper.
//
// A frame has 63 000 cells on a wide window, for up to six cards. So first it is
// asked for each of the 256 steps of the order what holds for all its cells,
// however far they breathe: bare, or covered, with a colour below one grain and
// paper from another one on. Most cells are written from that alone, line by line
// and without a branch, which costs more than the arithmetic (snowCells). Those in
// between are open, and are worked out one by one: from a breath that is looked up,
// and only if that is not near enough to decide, from the true one. The picture is
// the one that working out every cell would give, byte for byte
// (scripts/audit-category-raster.mjs does that).
function drawCategorySnow(state, progress, hold, amount, density, frameTick, now) {
  const { config, grid } = state
  const fields = state.categoryMotion
  const words = state.frameWords
  const leaves = state.direction === "out"
  const softness = categorySoftness(config)
  const hasFront = progress > 0.012 && progress < 0.988
  let chance = density * (1 - config.activeColorPaperRatio * 0.72)
  if (leaves) chance *= 1 - progress * 0.34

  let shown = 0
  for (let at = 0; at < ORDER_STEPS; at += 1) {
    const low = fields.lowest[at]
    const high = fields.highest[at]
    const away = low > progress ? low - progress : high < progress ? progress - high : 0
    const front = hasFront ? smooth01((softness - away) / softness) + 1e-9 : 0
    const pulse = Math.max(hold, front)
    const moves = pulse > 0.001
    const reach = moves ? BREATH_REACH * amount * (hold * 0.036 + front * 0.065) + 1e-9 : 0
    const bare = leaves ? low - reach > progress : high + reach < progress
    const covered = leaves ? high + reach < progress : low - reach > progress
    stepShown[at] = bare ? 0 : -1
    shown |= stepShown[at]
    if (!covered) {
      stepColour[at] = 0
      stepOpen[at] = bare ? 0 : GRAIN_STEPS
      continue
    }
    const least = moves ? chance - amount * pulse * (BREATH_REACH * 0.18 - 0.07) : chance
    const most = moves ? chance + amount * pulse * (BREATH_REACH * 0.18 + 0.07) : chance
    stepColour[at] = Math.max(0, Math.floor(clamp(least) * GRAIN_STEPS) - 2)
    stepOpen[at] = Math.floor(clamp(most) * GRAIN_STEPS) + 3
  }

  // Before its turn has come a leaving card shows nothing, nor does one that has come in.
  if (!shown) {
    words.fill(0)
    return false
  }

  reckonWith(progress, hold, amount, chance, softness, hasFront, now, density)
  const colours = (grid.paletteWords ||= wordsOf(grid.palette))
  // Coming in, the cells ahead of the front are covered; leaving, those behind it.
  snowCells(fields, grainsAt(fields, frameTick), words, colours, wordOf(state.paper), leaves ? -1 : 0)
  return true
}

function snowCells(fields, grain, words, colours, paper, turned) {
  const { step, order, phase, rate } = fields
  const progress = reckoned[PROGRESS]
  const hold = reckoned[HOLD]
  const chance = reckoned[CHANCE]
  const softness = reckoned[SOFTNESS]
  const count = words.length
  for (let cell = 0; cell < count; cell += 1) {
    const at = step[cell]
    const own = grain[cell] >>> (32 - GRAIN_BITS)
    const isColour = (own - stepColour[at]) >> 31
    const isOpen = ((own - stepOpen[at]) >> 31) & ~isColour
    words[cell] = (paper ^ ((paper ^ colours[cell]) & isColour)) & stepShown[at]
    if (isOpen === 0) continue

    const place = order[cell]
    const flicker = (grain[cell] >>> 0) / HASH_MOST
    const front = smooth01((softness - Math.abs(place - progress)) / softness) * reckoned[FRONT]
    const pulse = Math.max(hold, front)
    // (A cell that hardly breathes does not breathe.)
    const amount = pulse > 0.001 ? reckoned[AMOUNT] : reckoned[STILL]
    const reach = hold * 0.036 + front * 0.065
    const lean = pulse * amount * 0.07
    const near = (nearBreath(reckoned[TURN] * rate[cell], phase[cell]) - 0.5) * 2 * amount
    const slack = BREATH_SLACK * 2 * amount
    // Each answer as -1 or 0. (`-false` would be -0, which is no whole number.)
    let ahead = 0 - (clamp(place + (near - slack) * reach) > progress)
    let coloured = 0 - (flicker < clamp(chance + (near - slack) * pulse * 0.18 + lean))
    // Both ends of the slack agree on it, or it is asked again: ten cells of a card in a frame.
    if (
      ahead !== 0 - (clamp(place + (near + slack) * reach) > progress) ||
      coloured !== 0 - (flicker < clamp(chance + (near + slack) * pulse * 0.18 + lean))
    ) {
      const shift = (categoryBreathingWave(fields, cell, reckoned[NOW]) - 0.5) * 2 * amount
      ahead = 0 - (clamp(place + shift * reach) > progress)
      coloured = 0 - (flicker < clamp(chance + shift * pulse * 0.18 + lean))
    }
    words[cell] = (paper ^ ((paper ^ colours[cell]) & coloured)) & (ahead ^ turned)
  }
}

// A plate of dots that leaves. The same front in the same order: its ink stays as
// it is until the front comes, and behind it a few cells of it are left.
function drawCategoryExitSurface(state, progress, categoryHold, categoryAmount, frameTick, now) {
  const { config, leaving, frameWords: words } = state
  const fields = state.categoryMotion
  const softness = categorySoftness(config)
  const density = clamp(config.activeColorNoiseDensity * (0.42 + Math.sin(Math.PI * progress) * 0.58))
  const chance = density * (1 - config.activeColorPaperRatio * 0.72)
  const hasFront = categoryAmount > 0 && progress > 0.012 && progress < 0.988

  // For all cells of a step: is their ink still there, is the front through, or is it on them?
  let whole = true
  for (let at = 0; at < ORDER_STEPS; at += 1) {
    const low = fields.lowest[at]
    const high = fields.highest[at]
    const away = low > progress ? low - progress : high < progress ? progress - high : 0
    const front = hasFront ? smooth01((softness - away) / softness) + 1e-9 : 0
    const reach = BREATH_REACH * categoryAmount * (categoryHold * 0.036 + front * 0.065) + 1e-9
    const stays = low - reach > progress
    const gone = high + reach < progress - softness - 1e-9
    stepShown[at] = stays ? -1 : 0
    stepColour[at] = gone ? -1 : 0
    stepOpen[at] = stays || gone ? 0 : 1
    if (!stays) whole = false
  }
  if (whole) {
    words.set(leaving)
    return
  }

  reckonWith(progress, categoryHold, categoryAmount, chance, softness, hasFront, now, density)
  // Behind the front the card rests on sparse breathing residue of its
  // own ink (about 3-4% of the card, like the colour exit's resting
  // snow) instead of pure paper, so a binary card does not go blank
  // while it waits for the rearrange.
  plateCells(state, grainsAt(fields, frameTick), restAt(fields, Math.floor(frameTick * 0.5)), wordOf(state.paper))
}

function plateCells(state, grain, rest, paperWord) {
  const { leaving, frameWords: words, framePixels: data, categoryMotion: fields } = state
  const { step, order, phase, rate } = fields
  const [paperR, paperG, paperB] = state.paper
  const [colourR, colourG, colourB] = state.grid.palette
  const progress = reckoned[PROGRESS]
  const hold = reckoned[HOLD]
  const softness = reckoned[SOFTNESS]
  const count = words.length
  for (let cell = 0; cell < count; cell += 1) {
    const at = step[cell]
    const ink = leaving[cell]
    words[cell] = paperWord ^ ((paperWord ^ ink) & (stepShown[at] | (stepColour[at] & rest[cell])))
    // (A cell without ink is paper and stays it.)
    if (stepOpen[at] === 0 || ink === paperWord) continue

    const place = order[cell]
    const front = smooth01((softness - Math.abs(place - progress)) / softness) * reckoned[FRONT]
    const amount = front > 0.001 || hold > 0.001 ? reckoned[AMOUNT] : reckoned[STILL]
    const reach = hold * 0.036 + front * 0.065
    // For many it is enough to know the breath nearly: certainly still there, or certainly gone.
    const near = nearBreath(reckoned[TURN] * rate[cell], phase[cell]) - 0.5
    if (clamp(place + (near - BREATH_SLACK) * 2 * amount * reach) > progress) {
      words[cell] = ink
      continue
    }
    if (clamp(place + (near + BREATH_SLACK) * 2 * amount * reach) < progress - softness) {
      if (rest[cell] !== 0) words[cell] = ink
      continue
    }

    const breath = categoryBreathingWave(fields, cell, reckoned[NOW])
    const effectiveOrder = clamp(place + (breath - 0.5) * 2 * amount * reach)
    if (effectiveOrder > progress) {
      words[cell] = ink
      continue
    }
    const edge = smooth01((softness - Math.abs(effectiveOrder - progress)) / softness)
    if (edge <= 0.001) {
      if (rest[cell] !== 0) words[cell] = ink
      continue
    }

    const pulse = (breath - 0.5) * 2
    const colorChance = clamp(
      reckoned[CHANCE] +
        edge * (0.16 + hold * 0.08) +
        pulse * amount * edge * 0.18,
    )
    const usePalette = (grain[cell] >>> 0) / HASH_MOST < colorChance
    const motionMix = clamp(edge * (0.32 + reckoned[DENSITY] * 0.42))
    const offset = cell * 4
    // Composite the fading cell over the paper base (the frame is opaque).
    data[offset] = paperR + ((ink & 255) * (1 - motionMix) + (usePalette ? colourR : paperR) * motionMix - paperR) * edge
    data[offset + 1] = paperG + (((ink >> 8) & 255) * (1 - motionMix) + (usePalette ? colourG : paperG) * motionMix - paperG) * edge
    data[offset + 2] = paperB + (((ink >> 16) & 255) * (1 - motionMix) + (usePalette ? colourB : paperB) * motionMix - paperB) * edge
    data[offset + 3] = 255
  }
}

function finishState(state) {
  activeStates.delete(state)
  if (cardStates.get(state.card) !== state) return

  if (state.direction === "out") {
    state.finished = true
    return
  }

  state.ctx.clearRect(0, 0, state.canvas.width, state.canvas.height)
  state.canvas.style.opacity = "0"
  cardStates.delete(state.card)
  state.canvas.remove()
  releaseMotionAfterFrames(state.card, 1)
}

function drawState(state, now, pageMoves = false) {
  const { card, canvas, ctx, config, startTime, direction } = state
  if (!card.isConnected || !canvas.isConnected) {
    cancelCard(card)
    return
  }
  const turns = state.mode === "restore" || state.mode === "restore-reverse"
  const quality = Math.max(0.55, Math.min(1, window.__RED_RENDER_KERNEL__?.quality || 1))
  // Dots that go with the page have to be drawn whenever it moves.
  if (!(turns && pageMoves) && state.lastDraw && now - state.lastDraw < TARGET_FRAME_MS / quality - FRAME_SLACK_MS) return
  state.lastDraw = now

  if (turns) {
    // A card that somebody else has taken over belongs to them.
    if (state.reason !== "transition" && !state.free && !cardTakesColour(card)) cancelCard(card)
    else drawColour(state, now)
    return
  }

  // The noise takes a step this often.
  const frameTick = Math.floor(now / Math.max(16, 92 - config.activeColorFlicker * 68))
  if (state.mode === "placeholder") {
    drawPlaceholderState(state, frameTick, now)
    return
  }

  const elapsed = now - startTime
  const duration =
    direction === "out"
      ? config.activeColorExitDurationMs
      : config.activeColorDurationMs
  const raw = clamp(
    (elapsed - config.activeColorDelayMs) / Math.max(1, duration),
  )
  const isCategorySnow = categorySnowState(state)
  const categoryProgress = isCategorySnow
    ? categorySnowProgress(state, raw, duration)
    : null
  const progress = categoryProgress
    ? categoryProgress.progress
    : curvedActiveColorProgress(raw, config)
  const categoryHold = categoryProgress
    ? categoryHoldPresence(state, raw, categoryProgress.holdRatio)
    : 0
  const breath = isCategorySnow ? categoryBreathAmount(config) : 0
  const categoryAmount = breath > 0.001 ? breath : 0

  let paints = true
  if (state.mode === "category-surface") {
    // The exit owns the whole card: every cell of the frame is painted, with
    // paper where nothing is left. Leaving dissolved cells transparent exposed
    // the card's own binary surface underneath, so a muted card never visibly
    // left before the rearrange.
    drawCategoryExitSurface(
      state,
      progress,
      categoryHold,
      categoryAmount,
      frameTick,
      now,
    )
  } else {
    const envelope = 0.42 + Math.sin(Math.PI * progress) * 0.58
    const density = clamp(config.activeColorNoiseDensity * envelope)
    const shows = drawCategorySnow(state, progress, categoryHold, categoryAmount, density, frameTick, now)
    // A new canvas is as empty as such a frame, and the first thing painted on it costs
    // Safari 2 ms: at the beginning that would be all cards in the click.
    paints = shows || !state.untouched
  }

  if (paints) {
    ctx.putImageData(state.imageData, 0, 0)
    state.untouched = false
  }
  if (raw >= 1) finishState(state)
}

function drawActiveStates(now, pageMoves) {
  activeStateFrameBuffer.length = 0
  activeStates.forEach((state) => activeStateFrameBuffer.push(state))
  for (const state of activeStateFrameBuffer) drawState(state, now, pageMoves)
}

function animationLoop(now) {
  animationFrame = 0
  // In a frame of a scroll they are drawn after the header and the bar have moved.
  if (!window.__RED_SCROLL_FRAME__?.pending) drawActiveStates(now, false)
  if (activeStates.size) animationFrame = requestAnimationFrame(animationLoop)
}

function scheduleAnimationLoop() {
  if (!animationFrame && activeStates.size) {
    animationFrame = requestAnimationFrame(animationLoop)
  }
}

function cardNearViewport(card) {
  const rect = card?.getBoundingClientRect?.()
  if (!rect) return false
  const viewportHeight = Math.max(
    window.innerHeight || 0,
    document.documentElement.clientHeight || 0,
  )
  return (
    rect.bottom >= -VIEWPORT_MARGIN &&
    rect.top <= viewportHeight + VIEWPORT_MARGIN
  )
}

function playCard(card, direction, index, inputConfig, options) {
  return prepareCard(card, direction, index, inputConfig, options)?.() || false
}

// The first half of it: what the card shows is read, and what played on it ends.
// Answers what sets it going, or nothing if it shall not play.
function prepareCard(card, direction = "in", index = 0, inputConfig = runtimeConfig, options = {}) {
  const config = sanitizeActiveColorConfig(inputConfig)

  if (
    !config.activeColorEnabled ||
    prefersReducedMotion() ||
    (!options.includeOffscreen && !options.viewportChecked && !cardNearViewport(card))
  ) {
    cancelCard(card)
    return null
  }
  if (options.mode === "restore" || options.mode === "restore-reverse") {
    return () => startColour(card, options.mode, index, config, options)
  }

  const media = card.querySelector(".project-media")
  const img = media?.querySelector("img")
  if (!media || !img) return null

  // Capture the live binary surface before cancelCard removes a previous
  // Fine Signal canvas. Category exit then dissolves this exact frame instead
  // of rebuilding a full image-sized pattern from the source photo.
  const categoryExitSurface =
    direction === "out" && options.reason === "category-exit"
      ? buildCategoryExitSurface(card, config)
      : null
  const leavesInColour = direction === "out" && !categoryExitSurface && isLit(card)

  cancelCard(card)
  // What was still coming has been taken over as it stood.
  if (direction === "out") window.__RED_BINARY_PIXEL_HANDOFF__?.cancel?.(card)
  // Its picture stays under the snow that covers it, until the cards are arranged anew.
  if (leavesInColour) markRestoreReady(card)

  const startPlaceholder = () => {
    if (options.placeholder === false) return null
    const grid = buildPlaceholderGrid(media, config)
    if (!grid) return null
    const canvas = ensureCanvas(card, grid.cols, grid.rows)
    const ctx = canvas?.getContext("2d", { alpha: true })
    if (!canvas || !ctx) return null

    holdMotion(card)
    ctx.imageSmoothingEnabled = false
    canvas.style.transition = "none"
    canvas.style.opacity = "1"
    canvas.style.visibility = "visible"

    const state = {
      card,
      canvas,
      ctx,
      grid,
      config,
      direction,
      mode: "placeholder",
      reason: options.reason || "loading",
      paper: readPaperColor(),
      ink: readInkColor(),
      startTime: together?.now ?? performance.now(),
      lastDraw: 0,
      finished: false,
    }

    cardStates.set(card, state)
    activeStates.add(state)
    drawState(state, state.startTime)
    scheduleAnimationLoop()
    return state
  }

  const run = () => {
    if (!card.isConnected || !img.complete || !img.naturalWidth) return false

    const descriptor = paletteDescriptor(img, media, config)
    if (!descriptor) return false
    const grid = direction === "out"
      ? leavingGrid(img, media, config, descriptor)
      : buildLocalPalette(img, media, config, descriptor)
    if (!grid) return false

    const paper = categoryExitSurface?.paper || readPaperColor()
    const ink = categoryExitSurface?.ink || readInkColor()
    const categorySurface =
      categoryExitSurface &&
      categoryExitSurface.cols === grid.cols &&
      categoryExitSurface.rows === grid.rows
        ? categoryExitSurface
        : null

    const untouched = !media.querySelector(`:scope > .${CANVAS_CLASS}`)
    const canvas = ensureCanvas(card, grid.cols, grid.rows)
    const ctx = canvas?.getContext("2d", { alpha: true })
    if (!canvas || !ctx) return false
    canvas.dataset.activeColorSource = categorySurface ? "live-binary" : "generated-image"

    holdMotion(card)

    ctx.imageSmoothingEnabled = false
    canvas.style.transition = "none"
    canvas.style.opacity = "1"
    canvas.style.visibility = "visible"

    const framePixels = new Uint8ClampedArray(grid.count * 4)
    const imageData = new ImageData(framePixels, grid.cols, grid.rows)
    const previous = cardStates.get(card)
    if (previous) activeStates.delete(previous)
    const durationOverride = Number(options.durationMs)
    const hasDurationOverride =
      Number.isFinite(durationOverride) && durationOverride > 0
    const durationScale = durationScaleForReason(options.reason)
    const scaledDuration = (duration) =>
      Math.max(1, Math.round(Math.max(1, duration) * durationScale))
    const localConfig = {
      ...config,
      activeColorExitDurationMs:
        direction === "out" && hasDurationOverride
          ? Math.max(1, durationOverride)
          : scaledDuration(config.activeColorExitDurationMs),
      activeColorDurationMs:
        direction !== "out" && hasDurationOverride
          ? Math.max(1, durationOverride)
          : scaledDuration(config.activeColorDurationMs),
      activeColorDelayMs:
        config.activeColorDelayMs +
        Math.max(0, index) * config.activeColorStaggerMs,
    }
    const categoryMotion = categoryMotionFields(grid, localConfig)
    const state = {
      card,
      canvas,
      ctx,
      grid,
      config: localConfig,
      direction,
      mode: categorySurface ? "category-surface" : "snow",
      reason: options.reason || "transition",
      paper,
      ink,
      categoryMotion,
      leaving: categorySurface?.leaving || null,
      framePixels,
      frameWords: wordsOf(framePixels),
      imageData,
      untouched,
      startTime: together?.now ?? performance.now(),
      lastDraw: 0,
      finished: false,
    }
    cardStates.set(card, state)
    activeStates.add(state)
    drawState(state, state.startTime)
    scheduleAnimationLoop()
    return true
  }

  const scheduleDeferredRun = (placeholderState = null) => {
    const baseDelay = Math.max(0, Number(options.deferBaseMs) || 0)
    const stepDelay = Math.max(0, Number(options.deferStepMs) || 0)
    const maxDelay = Math.max(0, Number(options.deferMaxMs) || 0)
    const indexedDelay = baseDelay + Math.max(0, index) * stepDelay
    const delay = maxDelay > 0 ? Math.min(indexedDelay, maxDelay) : indexedDelay
    const targetState = placeholderState || cardStates.get(card)

    const begin = () => {
      const state = cardStates.get(card)
      if (state) {
        state.readyFrame = 0
        state.readyTimer = 0
      }
      // Its picture may not be there yet, though it has come: it goes on waiting.
      if (!run() && card.isConnected && state && cardStates.get(card) === state) whenPictureIsThere(img, begin)
    }

    const frame = requestAnimationFrame(() => {
      const state = cardStates.get(card)
      if (state) state.readyFrame = 0

      if (delay > 0) {
        const timer = window.setTimeout(begin, delay)
        const latestState = cardStates.get(card)
        if (latestState) latestState.readyTimer = timer
        return
      }

      begin()
    })

    if (targetState) targetState.readyFrame = frame
  }

  return () => {
    if (img.complete && img.naturalWidth) {
      if (options.deferReady) {
        const placeholderState = startPlaceholder()
        if (placeholderState) {
          scheduleDeferredRun(placeholderState)
          return true
        }
      }
      return run()
    }

    const placeholderStarted = startPlaceholder()
    playImageHandlers.set(img, () => {
      if (!card.isConnected) return
      prewarmQueued.add(card)
      schedulePrewarm()
      const placeholderState = cardStates.get(card)
      if (options.deferReady && placeholderState) {
        scheduleDeferredRun(placeholderState)
      } else {
        run()
      }
    })
    if (!playImageBound.has(img)) {
      playImageBound.add(img)
      img.addEventListener(
        "load",
        () => {
          playImageBound.delete(img)
          const handler = playImageHandlers.get(img)
          playImageHandlers.delete(img)
          handler?.()
        },
        { once: true, passive: true },
      )
    }
    return Boolean(placeholderStarted)
  }
}

function allCards(targetCatalog = catalog) {
  return [...targetCatalog?.querySelectorAll(".project-card") || []]
}

function playableCards(targetCatalog = catalog, { includeMuted = false } = {}) {
  return includeMuted
    ? allCards(targetCatalog)
    : [
        ...targetCatalog?.querySelectorAll(
          ".project-card:not(.is-filter-muted)",
        ) || [],
      ]
}

function readDurationAttribute(targetCatalog, attribute) {
  const value = Number(targetCatalog?.getAttribute?.(attribute))
  return Number.isFinite(value) && value > 0 ? value : null
}

function catalogPlaybackOptions(targetCatalog, direction, options = {}) {
  const durationMs = readDurationAttribute(
    targetCatalog,
    direction === "out" ? EXIT_DURATION_ATTRIBUTE : ENTER_DURATION_ATTRIBUTE,
  )
  if (direction !== "in") return { ...options, durationMs }

  return {
    ...options,
    durationMs,
    deferReady: options.deferReady ?? durationMs !== null,
    deferBaseMs:
      readDurationAttribute(targetCatalog, ENTER_DEFER_ATTRIBUTE) ??
      options.deferBaseMs ??
      0,
    deferStepMs: options.deferStepMs ?? CATEGORY_READY_DEFER_STEP_MS,
    deferMaxMs: options.deferMaxMs ?? CATEGORY_READY_DEFER_MAX_MS,
  }
}

function playCatalog(
  targetCatalog,
  direction,
  {
    force = false,
    includeMuted = false,
    includeOffscreen = false,
    ...options
  } = {},
) {
  if (
    !targetCatalog ||
    !runtimeConfig.activeColorEnabled ||
    prefersReducedMotion()
  ) {
    return
  }
  if (
    direction === "in" &&
    !targetCatalog.dataset.activeFilter &&
    !force
  ) {
    return
  }

  const playbackOptions = catalogPlaybackOptions(targetCatalog, direction, {
    ...options,
    includeOffscreen,
    viewportChecked: !includeOffscreen,
  })
  const cards = playableCards(targetCatalog, { includeMuted })
    .filter((card) => includeOffscreen || cardNearViewport(card))
  return startTogether(cards, runtimeConfig, cards.map((card, index) =>
    prepareCard(card, direction, index, runtimeConfig, playbackOptions)))
}

function stopCatalogStates(targetCatalog = catalog, { keepMutedResidue = false } = {}) {
  targetCatalog?.querySelectorAll(`.${CANVAS_CLASS}`).forEach((canvas) => {
    const card = canvas.closest(".project-card")
    if (!card) {
      canvas.remove()
      return
    }
    const state = cardStates.get(card)
    if (
      keepMutedResidue &&
      state?.mode === "category-surface" &&
      card.classList.contains("is-filter-muted")
    ) {
      holdResidueUntilDitherReveal(card, state)
      return
    }
    cancelCard(card)
  })
}

// A card that stays muted across the rearrange keeps its own exit residue
// (it moves with the card to the new slot) until the binary runtime starts
// that card's category-enter reveal. Removing every exit canvas at commit
// left a fully muted view as blank paper for ~440ms.
function holdResidueUntilDitherReveal(card, state) {
  const media = card.querySelector(".project-media")
  let observer = null
  let timer = 0
  const release = () => {
    observer?.disconnect()
    window.clearTimeout(timer)
    if (cardStates.get(card) === state) cancelCard(card)
  }
  if (!media || media.getAttribute("data-dither-ready") === "true") {
    release()
    return
  }
  observer = new MutationObserver(() => {
    if (media.getAttribute("data-dither-ready") === "true") release()
  })
  observer.observe(media, { attributes: true, attributeFilter: ["data-dither-ready"] })
  timer = window.setTimeout(release, CATEGORY_SURFACE_RESIDUE_MAX_MS)
  // Only the residue canvas stays; hand ownership back so the binary runtime
  // renders this card now (it skips cards whose motion attribute is set).
  cancelMotionRelease(card)
  card.removeAttribute(MOTION_ATTRIBUTE)
}

// Answers "whole" if the colours have been made, "half" if they are the next step,
// and nothing if there was nothing to do.
function prewarmCard(card, config = runtimeConfig, { inSteps = false } = {}) {
  const media = card?.querySelector(".project-media")
  const img = media?.querySelector("img")
  // (An open project's own picture stands otherwise, and is none of the dots.)
  if (!media || !img || card.classList.contains("is-project-preview")) return ""

  if (!img.complete || !img.naturalWidth) {
    if (prewarmImageBound.has(img)) return ""
    prewarmImageBound.add(img)
    img.addEventListener(
      "load",
      () => {
        prewarmImageBound.delete(img)
        if (card.isConnected) {
          prewarmQueued.add(card)
          schedulePrewarm()
        }
      },
      { once: true, passive: true },
    )
    return ""
  }

  const descriptor = paletteDescriptor(img, media, config)
  if (!descriptor || paletteCache.has(descriptor.key)) return ""
  if (inSteps && sampled?.key !== descriptor.key) {
    const source = sampleCells(img, descriptor)
    if (source) sampled = { key: descriptor.key, source }
    else whenPictureIsThere(img, () => {
      if (!card.isConnected) return
      prewarmQueued.add(card)
      schedulePrewarm()
    })
    return source ? "half" : ""
  }
  const grid = buildLocalPalette(img, media, config, descriptor)
  if (grid) categoryMotionFields(grid, config)
  // Paper and ink too: to read them for the first time takes a canvas each.
  readPaperColor()
  readInkColor()
  return "whole"
}

// While a category is on its way, or a project opens or closes, every frame counts,
// and the colours of a card that rests are wanted at the earliest when the pointer
// comes to it. Until it is over only those are made that a card is waiting for.
function nextToPrewarm() {
  for (const card of prewarmQueued) if (cardStates.get(card)?.mode === "placeholder") return card
  return pageChanges() ? null : prewarmQueued.values().next().value || null
}

// One picture takes two steps, and each has a slice of time to itself: its cells,
// for which the browser may have to decode it, and then their colours.
function runPrewarm() {
  prewarmHandle = 0
  if (!pageIsVisible()) return
  if (performance.now() < hoverScrollSuppressUntil) {
    schedulePrewarm()
    return
  }

  let done = ""
  for (let card = nextToPrewarm(); card && !done; card = nextToPrewarm()) {
    done = card.isConnected ? prewarmCard(card, runtimeConfig, { inSteps: true }) : ""
    if (done !== "half") prewarmQueued.delete(card)
  }
  schedulePrewarm()
}

// Those in the window first, then what lies next to it.
function cardsFromTheMiddle(targetCatalog) {
  const middle = window.innerHeight / 2
  return allCards(targetCatalog)
    .map((card) => {
      const { top, bottom } = card.getBoundingClientRect()
      return { card, away: Math.max(0, top - middle, middle - bottom) }
    })
    .sort((a, b) => a.away - b.away)
    .map(({ card }) => card)
}

// An omitted catalog resumes the remaining queue; it must not enqueue it again.
function schedulePrewarm(targetCatalog = null) {
  if (targetCatalog) {
    prewarmQueued.clear()
    for (const card of cardsFromTheMiddle(targetCatalog)) prewarmQueued.add(card)
  }
  if (prewarmHandle || !pageIsVisible() || !nextToPrewarm()) return
  const scrollWait = hoverScrollSuppressUntil - performance.now()
  if (scrollWait > 0) {
    if (!prewarmResumeTimer) {
      prewarmResumeTimer = window.setTimeout(
        resumePrewarmAfterScroll,
        scrollWait + HOVER_SCROLL_RECONCILE_PAD_MS,
      )
    }
    return
  }

  if ("requestIdleCallback" in window) {
    prewarmHandle = window.requestIdleCallback(runPrewarm, { timeout: 700 })
  } else {
    prewarmHandle = window.setTimeout(runPrewarm, 16)
  }
}

function cancelPrewarmHandle() {
  if (!prewarmHandle) return
  if ("cancelIdleCallback" in window) window.cancelIdleCallback(prewarmHandle)
  else window.clearTimeout(prewarmHandle)
  prewarmHandle = 0
}

function handleVisibilityChange() {
  if (!pageIsVisible()) {
    cancelPrewarmHandle()
    window.clearTimeout(prewarmResumeTimer)
    prewarmResumeTimer = 0
    return
  }
  schedulePrewarm(catalog)
  settleColoursLater()
}

const cardOf = (node) => (node instanceof Element ? node.closest(".project-card") : null)

function handlePointerOver(event) {
  if (event.pointerType === "touch") return
  if (!rememberFinePointer(event) && cardOf(event.target) === cardOf(event.relatedTarget)) return
  settleColours()
  if (hoverSnowSuppressedByScroll()) settleColoursLater()
}

function handlePointerMove(event) {
  if (event.pointerType === "touch") handleFinger(event)
  else if (rememberFinePointer(event)) settleColours()
}

function handlePointerUp(event) {
  if (event.pointerType === "touch") handleFinger(event)
}

// On a touch screen the finger is the pointer: the card it lies on shows its colours for
// as long as it lies there, and the one it has tapped until that has become the bar (a
// project that opens keeps what is lit: pageChanges). A finger that pulls the page lights
// nothing, and what it had lit goes back: the browser takes it over then (pointercancel).
function handleFinger({ type, pointerId, isPrimary, clientX, clientY }) {
  if (type === "pointerdown") {
    letFingerGo()
    if (!isPrimary) return
    finger = { id: pointerId, x: clientX, y: clientY, card: null }
    fingerTimer = window.setTimeout(() => {
      finger.card = cardUnderFinger()
      settleColours()
      // It has just stopped the page.
      if (hoverSnowSuppressedByScroll()) settleColoursLater()
    }, FINGER_RESTS_MS)
    return
  }
  if (pointerId !== finger?.id || finger.tapped) return
  if (type === "pointermove" && Math.hypot(clientX - finger.x, clientY - finger.y) <= FINGER_SLIPS_PX) return
  // (A tap that stops the page is no order. One while the site itself moves it is.)
  if (type !== "pointerup" || (hoverSnowSuppressedByScroll() && !pageChanges())) {
    letFingerGo()
    return
  }
  window.clearTimeout(fingerTimer)
  finger.tapped = true
  finger.card ||= cardUnderFinger()
  settleColours({ order: Boolean(finger.card) })
  fingerTimer = window.setTimeout(tapIsOver, CLICK_COMES_MS)
}

// Its article goes back before the project of the tapped card opens.
function tapIsOver() {
  if (document.querySelector('.project-detail-drawer[data-drawer-state="closing"]')) fingerTimer = window.setTimeout(tapIsOver, 60)
  else letFingerGo()
}

function letFingerGo() {
  window.clearTimeout(fingerTimer)
  if (!finger) return
  finger = null
  settleColours()
}

// (A key that scrolls the page is a scroll, not an order.)
function handleKey(event) {
  if (event.key === "Tab") tabbing = true
  if (event.key === "Tab" || event.key === "Enter" || event.key === "Escape") restHand()
}

function handlePointerGone(event) {
  if (event.relatedTarget || event.pointerType === "touch") return
  finePointerKnown = false
  settleColours()
}

// Whoever drags a card away is on it no longer. (Not every browser says where the
// pointer is meanwhile. A finger that Safari has let lift a card is no pointer afterwards.)
let draggedByPointer = false
function handleDrag(event) {
  if (event.type === "dragstart") {
    draggedByPointer = finePointerKnown
    finePointerKnown = false
  } else if (draggedByPointer) rememberFinePointer(event)
  settleColours()
}

function handleFocusChange() {
  // A focus that moves scrolls the page to it: the card is lit at rest.
  settleColours()
  if (hoverSnowSuppressedByScroll()) settleColoursLater()
}

function clearPaletteCache() {
  paletteCache.clear()
  categoryMotionCache.clear()
  signalFieldCache.clear()
  prewarmQueued.clear()
}

function isRuntimeOverlayNode(node) {
  return node instanceof Element &&
    RUNTIME_OVERLAY_CLASSES.some((className) => node.classList.contains(className))
}

function runtimeOverlayMutationOnly(mutation) {
  if (mutation.type !== "childList") return false
  const nodes = [...mutation.addedNodes, ...mutation.removedNodes]
  return Boolean(nodes.length) && nodes.every(isRuntimeOverlayNode)
}

function cardMediaMutation(mutation) {
  if (mutation.type !== "childList" || runtimeOverlayMutationOnly(mutation)) return false
  const selector = ".project-card, .project-media, img"
  return [...mutation.addedNodes, ...mutation.removedNodes].some((node) =>
    node instanceof Element && (node.matches(selector) || node.querySelector(selector)),
  )
}

// On a first visit most pictures of a category have not been loaded. They are asked
// for while the old one leaves, and not when their cards already stand there.
function askForPictures(targetCatalog) {
  const { activeFilter } = targetCatalog.dataset
  for (const card of activeFilter ? allCards(targetCatalog) : []) {
    if (!card.dataset.section?.split(" ").includes(activeFilter)) continue
    const img = card.querySelector(".project-media img")
    if (img && !img.complete) img.loading = "eager"
  }
}

function handleCatalogPhase(targetCatalog) {
  if (!targetCatalog || !runtimeConfig.activeColorEnabled) return
  const phase = targetCatalog.dataset.filterPhase || ""
  if (phase === lastPhase) return
  lastPhase = phase
  // A new category lies still: the pointer may have been on a card all along, and
  // what was put off for the motion can be made.
  if (!phase) {
    settleColoursLater()
    schedulePrewarm()
  }

  if (phase === "exiting") {
    askForPictures(targetCatalog)
    playCatalog(targetCatalog, "out", {
      force: true,
      includeMuted: true,
      includeOffscreen: false,
      reason: "category-exit",
    })
    return
  }

  if (phase === "entering") {
    stopCatalogStates(targetCatalog, { keepMutedResidue: !prefersReducedMotion() })
    targetCatalog.querySelectorAll(
      `.is-muted-restore-intent, .is-muted-restore-return, [${RESTORE_READY_ATTRIBUTE}], [${RETURN_ATTRIBUTE}]`,
    ).forEach(leaveColour)
    schedulePrewarm(targetCatalog)
    playCatalog(targetCatalog, "in", {
      force: true,
      includeMuted: false,
      includeOffscreen: false,
      reason: "category-enter",
    })
    // First those that wait.
    schedulePrewarm()
    return
  }

  if (phase === "settling") {
    targetCatalog.dataset.filterPhase = "color-snow"
    delete targetCatalog.dataset.halftonePhase
  }
}

// A booklet has closed; dots that were coming have come, or those that somebody
// waited for are there; a project has opened or closed without a motion.
function asksForTheRule({ attributeName, target }) {
  if (!attributeName || attributeName === "data-filter-phase") return false
  if (attributeName === "data-dither-ready") return colourWaits.has(cardOf(target))
  return !target.hasAttribute(attributeName) || attributeName === "data-project-preview"
}

function bindCatalog(nextCatalog) {
  if (catalog === nextCatalog && catalogObserver) {
    schedulePrewarm(catalog)
    return
  }

  catalogObserver?.disconnect()
  catalogObserver = null
  catalog = nextCatalog || null
  lastPhase = catalog?.dataset.filterPhase || ""

  if (!catalog || !("MutationObserver" in window)) return

  catalogObserver = new MutationObserver((mutations) => {
    if (mutations.some(cardMediaMutation)) schedulePrewarm(catalog)
    // Dots that have been made anew may have another number of cells, and a card's
    // colours go by it.
    for (const { attributeName, target } of mutations) {
      if (attributeName === "data-dither-ready" && cardOf(target)) prewarmQueued.add(cardOf(target))
    }
    schedulePrewarm()
    if (mutations.some(asksForTheRule)) settleColoursLater()
    handleCatalogPhase(catalog)
  })

  catalogObserver.observe(catalog, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      "data-filter-phase", "data-project-preview", "data-booklet-live",
      "data-binary-handoff", "data-dither-resize-motion", "data-dither-ready",
    ],
  })

  schedulePrewarm(catalog)
  handleCatalogPhase(catalog)
}

function bindApp() {
  const app = document.querySelector("#app")
  if (!app || !("MutationObserver" in window)) return

  appObserver?.disconnect()
  appObserver = new MutationObserver(() => {
    bindCatalog(document.querySelector(".catalog"))
  })
  appObserver.observe(app, { childList: true, subtree: false })
  bindCatalog(document.querySelector(".catalog"))
}

function replayActiveColorSnow(inputConfig = runtimeConfig) {
  runtimeConfig = sanitizeActiveColorConfig(inputConfig)
  window.__RED_ACTIVE_COLOR_CONFIG__ = runtimeConfig
  applyEnabledState()

  clearPaletteCache()
  schedulePrewarm(catalog)
  if (!catalog?.dataset.activeFilter) return
  playCatalog(catalog, "in", { force: true })
}

function ensureHubExtension() {
  if (!document.querySelector(".dither-lab")) return false
  if (!hubLoadPromise) {
    hubLoadPromise = import("./active-color-hub.js?v=20260905-perf1")
  }
  // The hub is mounted directly under body. Once it exists, no later body
  // mutation can make this loader discover anything new, so release the
  // observer immediately instead of keeping a global subtree watch alive.
  panelWatchObserver?.disconnect()
  panelWatchObserver = null
  return true
}

function watchForHub() {
  if (ensureHubExtension()) return
  if (
    !("MutationObserver" in window) ||
    panelWatchObserver ||
    !document.body
  ) {
    return
  }
  panelWatchObserver = new MutationObserver((mutations) => {
    const panelAdded = mutations.some((mutation) => [...mutation.addedNodes].some(
      (node) => node instanceof Element && (
        node.matches?.(".dither-lab") || node.querySelector?.(".dither-lab")
      ),
    ))
    if (panelAdded) ensureHubExtension()
  })
  // dither-hub-core.mountPanel() appends the panel directly to body. Watch
  // only that child list; observing every descendant made unrelated catalog
  // and canvas mutations wake this loader on every frame.
  panelWatchObserver.observe(document.body, { childList: true })
}

window.addEventListener("red:active-color-config", (event) => {
  runtimeConfig = sanitizeActiveColorConfig(
    event.detail || PUBLISHED_ACTIVE_COLOR_CONFIG,
  )
  window.__RED_ACTIVE_COLOR_CONFIG__ = runtimeConfig
  applyEnabledState()
  clearPaletteCache()
  schedulePrewarm(catalog)

  if (document.querySelector(".dither-lab")?.dataset.open === "true") {
    replayActiveColorSnow(runtimeConfig)
  }
})

window.addEventListener(
  "resize",
  () => {
    window.clearTimeout(window.__redActiveColorPrewarmResizeTimer)
    window.__redActiveColorPrewarmResizeTimer = window.setTimeout(() => {
      schedulePrewarm(catalog)
    }, 160)
  },
  { passive: true },
)
// Under the small header the cards are wider and have more cells. Their colours are
// made anew once it stands, and not when somebody chooses a category there.
window.addEventListener("red:header-motion", (event) => {
  if (!event.detail?.moving) schedulePrewarm(catalog)
})
if (window.__RED_SCROLL_FRAME__?.subscribe) {
  window.__RED_SCROLL_FRAME__.subscribe((snapshot) => {
    if (snapshot.windowScroll) handleScroll()
  }, { priority: 20 })
  window.__RED_SCROLL_FRAME__.subscribe(({ now }) => {
    if (activeStates.size) drawActiveStates(now, true)
  }, { priority: 25 })
} else {
  window.addEventListener("scroll", handleScroll, { passive: true, capture: true })
}
window.addEventListener("wheel", handleScroll, { passive: true, capture: true })
window.addEventListener("pointermove", handlePointerMove, { passive: true, capture: true })
window.addEventListener("pointerdown", handlePointerMove, { passive: true, capture: true })
window.addEventListener("pointerup", handlePointerUp, { passive: true, capture: true })
window.addEventListener("pointercancel", handlePointerUp, { passive: true, capture: true })
window.addEventListener("keydown", handleKey, { passive: true, capture: true })
window.addEventListener("pointerover", handlePointerOver, { passive: true, capture: true })
window.addEventListener("pointerout", handlePointerGone, { passive: true, capture: true })
window.addEventListener("dragstart", handleDrag, { passive: true, capture: true })
window.addEventListener("dragend", handleDrag, { passive: true, capture: true })
window.addEventListener("click", restHand, { passive: true, capture: true })
window.addEventListener("popstate", restHand, { passive: true })
window.addEventListener("blur", restHand, { passive: true })
document.addEventListener("focusin", handleFocusChange)
document.addEventListener("focusout", handleFocusChange)
document.addEventListener("visibilitychange", handleVisibilityChange)
// A project has opened or closed, or the page has glided to one.
new MutationObserver(() => {
  if (pageChanges()) return
  settleColoursLater()
  schedulePrewarm()
}).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-project-preview-transition", "data-project-preview-scroll-motion"],
})

document.addEventListener(
  "DOMContentLoaded",
  () => {
    bindApp()
    watchForHub()
  },
  { once: true },
)

ensureStyles()
applyEnabledState()

if (document.readyState !== "loading") {
  bindApp()
  watchForHub()
}

window.__RED_ACTIVE_COLOR_SNOW__ = {
  replay: replayActiveColorSnow,
  play: playCard,
  stopCard,
  playCatalog,
  stop: stopCatalogStates,
  prewarm: () => schedulePrewarm(catalog),
  // Build one card's palette for its current geometry ahead of a transition
  // that will need it (e.g. a preview retracting into a category exit).
  prewarmCard: (card) => prewarmCard(card),
  // A card stops being one of the dots (binary-pixel-handoff.js).
  keepColour,
  // A booklet has closed on its card (print-mockup-entry.js): the rule again.
  returnHover: () => settleColours(),
  getConfig: () => runtimeConfig,
}
