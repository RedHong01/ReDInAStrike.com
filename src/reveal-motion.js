// The dissolve. Where a card of dots comes near the header, the lower edge of a
// pinned project bar or the lower edge of the window, its dots thin out.
//
// One rule (Red, 2026-12-28: 「depends on its location and rules」): how much of a
// row is gone is worked out from where the row is on the screen, now. There is
// no clock in it and no memory of where the card was, so it is right in the
// first frame a card shows its dots, it moves with the page and it lies still
// when the page does. Only the noise breathes.
//
// `dotsAtPlace()` is what a card of dots looks like at its place, for whoever
// turns a card into dots or out of them (active-color-snow.js).
import { PUBLISHED_MOTION_CONFIG, boundaryRevealMotionConfig, sanitizeMotionConfig } from "./motion-default.js?v=20260905-perf1"
import {
  keepPixels,
  constrainBinaryGridSize,
  logicalGridFromCanvas,
  keptPixels,
} from "./binary-surface-core.js?v=20260905-perf1"
import {
  BOUNDARY_DEPTH_MAX_PX,
  BOUNDARY_HOLD_MAX_PX,
  boundaryMetrics,
  boundaryStrength,
  readViewportBoundaryContext,
  viewportBoundsForCard,
} from "./viewport-boundary-core.js?v=20261228-place1"

const STYLE_ID = "red-dither-reveal-motion-style"
const CANVAS_CLASS = "dither-reveal-canvas"
const ACTIVE_COLOR_MOTION_ATTRIBUTE = "data-active-color-motion"
const ACTIVE_COLOR_RETURN_ATTRIBUTE = "data-active-color-return"
const TARGET_FRAME_MS = 1000 / 60
// A 60 Hz screen does not tick at exactly 16.67 ms.
const FRAME_SLACK_MS = 4
const IDLE_FLICKER_FRAME_MS = 1000 / 30
// The noise takes a step this often, also while the page moves.
const NOISE_STEP_MS = 1000 / 30
const VIEWPORT_LINGER_MS = 220
const VIEWPORT_PROGRESS_EPSILON = 0.0025
const MAX_GRID_CACHE_PER_CANVAS = 6
const MAX_MOTION_FIELD_CACHE = 12
const BOUNDARY_STRENGTH_EPSILON = 0.0005
// The one thing that is not a place: a project's bar opens, closes or is
// changed for another one, and with it the edge a card goes under. The dots go
// from the one edge's to the other's in this time.
const EDGE_CHANGE_MS = 260
// Ink on the plate, by how dark a cell is (paper 0.03, ink 0.73).
const PLATE_INK = 0.38
const BOUNDARY_ROW_CLEAR = 0
const BOUNDARY_ROW_PAPER = 1
const BOUNDARY_ROW_TRANSITION = 2

const VIEWPORT_OBSERVER_MARGIN_PX = BOUNDARY_DEPTH_MAX_PX + BOUNDARY_HOLD_MAX_PX
const PIXEL_THRESHOLD_MIN = 0.08
const PIXEL_THRESHOLD_SPAN = 0.84
const TAU = Math.PI * 2

const animationStates = new WeakMap()
const activeStates = new Set()
const viewportStates = new Set()
const viewportVisibleStates = new Set()
const canvasViewportStates = new WeakMap()
const gridCache = new WeakMap()
// Geometry and noise are independent of image pixels. Share these immutable
// fields across cards, while retaining image-dependent darkness per canvas.
const motionFieldCache = new Map()

let animationFrame = 0
let viewportFrame = 0
let viewportActiveUntil = 0
let viewportTimer = 0
let viewportObserver = null
let layoutObserver = null
let observedCatalog = null
let replayFrame = 0
let lastRevealConfigKey = ""

const REVEAL_KEYS = [
  "revealEnabled", "revealMode", "revealDirection", "revealDurationMs",
  "revealDelayMs", "revealStaggerMs", "revealSettleMs", "revealCurve",
  "revealSeed", "revealCellPx", "revealNoisePeak", "revealNoiseFlicker",
  "revealNoisePersistence", "revealThresholdBias", "revealClusterSize",
  "revealClusterCount", "revealClusterSpread", "revealClusterJitter",
  "revealScanFeather", "revealScanNoiseMix", "revealScanOvershoot",
]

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

function hash01(seed, a = 0, b = 0, c = 0) {
  return hash32(
    (seed | 0) ^
    Math.imul((a | 0) + 1, 73856093) ^
    Math.imul((b | 0) + 1, 19349663) ^
    Math.imul((c | 0) + 1, 83492791),
  ) / 4294967295
}

function revealConfigKey(config) {
  return REVEAL_KEYS.map((key) => `${key}:${config[key]}`).join("|")
}

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true
}

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return
  const style = document.createElement("style")
  style.id = STYLE_ID
  style.textContent = `
    .${CANVAS_CLASS} {
      position: absolute;
      inset: 0;
      z-index: 8 !important;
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
    .project-card.is-muted-restore-intent .${CANVAS_CLASS} {
      opacity: 0 !important;
      visibility: hidden !important;
    }
    .project-card[${ACTIVE_COLOR_MOTION_ATTRIBUTE}="true"]:not([${ACTIVE_COLOR_RETURN_ATTRIBUTE}="true"]) .${CANVAS_CLASS} {
      opacity: 0 !important;
      visibility: hidden !important;
    }
    @media (prefers-reduced-motion: reduce) {
      .${CANVAS_CLASS} { display: none !important; }
    }
  `
  document.head.appendChild(style)
}

function parseColor(css) {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 1
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) return [0, 0, 0, 255]
  ctx.clearRect(0, 0, 1, 1)
  ctx.fillStyle = css
  ctx.fillRect(0, 0, 1, 1)
  return [...ctx.getImageData(0, 0, 1, 1).data]
}

let colorCacheKey = ""
let colorCacheValue = null

function readColors() {
  const styles = getComputedStyle(document.documentElement)
  const paper = styles.getPropertyValue("--paper").trim() || "#fff"
  const ink = styles.getPropertyValue("--ink").trim() || "#111"
  const key = `${paper}|${ink}`
  if (key === colorCacheKey && colorCacheValue) return colorCacheValue
  colorCacheKey = key
  colorCacheValue = { paper: parseColor(paper), ink: parseColor(ink) }
  return colorCacheValue
}

function isRectNearViewport(rect) {
  const viewportBottom = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0)
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.bottom >= -VIEWPORT_OBSERVER_MARGIN_PX &&
    rect.top <= viewportBottom + VIEWPORT_OBSERVER_MARGIN_PX
  )
}

function resetBoundaryField(state) {
  state.painted = null
  state.boundaryStrengths?.fill(0)
  state.boundaryRowKinds?.fill(BOUNDARY_ROW_CLEAR)
  state.boundaryUploadRanges && (state.boundaryUploadRanges.length = 0)
  state.framePixels?.fill(0)
}

function hideViewportOverlay(state, { resetField = true } = {}) {
  if (!state?.canvas?.isConnected) return
  if (state.boundaryVisible !== false) {
    state.ctx.clearRect(0, 0, state.canvas.width, state.canvas.height)
    state.canvas.style.opacity = "0"
    state.canvas.style.visibility = "hidden"
  }
  if (resetField) resetBoundaryField(state)
  state.boundaryVisible = false
  state.hasBoundaryTransition = false
  state.lastBoundaryStrength = 0
}

// What the edges were when a card was last seen says nothing when it comes back.
function forgetEdge(state) {
  state.bounds = null
  state.edgeChange = null
}

function handleViewportObserverEntries(entries) {
  let shouldRefresh = false

  for (const entry of entries) {
    const state = canvasViewportStates.get(entry.target)
    if (!state || !viewportStates.has(state) || !state.canvas?.isConnected) {
      viewportObserver?.unobserve(entry.target)
      continue
    }

    if (entry.isIntersecting) {
      viewportVisibleStates.add(state)
      shouldRefresh = true
    } else {
      viewportVisibleStates.delete(state)
      hideViewportOverlay(state)
      forgetEdge(state)
    }
  }

  if (shouldRefresh) refreshViewportDitherReveals({ linger: false })
}

function ensureViewportObserver() {
  if (viewportObserver || !("IntersectionObserver" in window)) return viewportObserver

  viewportObserver = new IntersectionObserver(handleViewportObserverEntries, {
    root: null,
    rootMargin: `${VIEWPORT_OBSERVER_MARGIN_PX}px 0px`,
    threshold: 0,
  })
  return viewportObserver
}

// A bar that opens where cards stack is not as tall as its card was: what comes
// after it lies elsewhere, and nobody has scrolled.
function watchLayout(card) {
  const catalog = card.closest?.(".catalog")
  if (!catalog || catalog === observedCatalog || !("ResizeObserver" in window)) return
  observedCatalog = catalog
  layoutObserver?.disconnect()
  layoutObserver = new ResizeObserver(() => refreshViewportDitherReveals())
  layoutObserver.observe(catalog)
}

function trackViewportVisibility(state) {
  watchLayout(state.card)
  const observer = ensureViewportObserver()
  if (!observer) {
    viewportVisibleStates.add(state)
    return
  }

  canvasViewportStates.set(state.canvas, state)
  observer.observe(state.canvas)
  if (isRectNearViewport(state.canvas.getBoundingClientRect())) {
    viewportVisibleStates.add(state)
  }
}

function untrackViewportVisibility(state) {
  if (!state) return
  viewportVisibleStates.delete(state)
  if (state.canvas) {
    viewportObserver?.unobserve(state.canvas)
    if (canvasViewportStates.get(state.canvas) === state) {
      canvasViewportStates.delete(state.canvas)
    }
  }
}

export function cancelReveal(card, { remove = false } = {}) {
  const current = animationStates.get(card)
  if (current?.settleTimer) clearTimeout(current.settleTimer)
  if (current) {
    activeStates.delete(current)
    viewportStates.delete(current)
    untrackViewportVisibility(current)
  }
  if (!viewportStates.size) clearViewportTimer()
  animationStates.delete(card)
  const canvas = card?.querySelector(`.${CANVAS_CLASS}`)
  if (!canvas) return
  canvas.style.transition = "none"
  canvas.style.opacity = "1"
  canvas.style.visibility = "visible"
  if (remove) canvas.remove()
}

// The pointer's colour lies over the dots, and they are kept as they are under
// it: it goes back to them (active-color-snow.js).
export function colourHoldsCard(card) {
  return (
    card?.classList?.contains("is-muted-restore-intent") === true ||
    card?.getAttribute?.(ACTIVE_COLOR_RETURN_ATTRIBUTE) === "true"
  )
}

// A category's snow paints the card itself; the field starts anew after it.
function otherMotionOwnsCard(card) {
  return !colourHoldsCard(card) && card?.getAttribute?.(ACTIVE_COLOR_MOTION_ATTRIBUTE) === "true"
}

function activeFinalCanvas(card) {
  return card?.querySelector?.('.dither-preview-canvas[data-active="true"]') || null
}

function finalCanvasSignature(finalCanvas) {
  if (!finalCanvas) return ""
  return [
    finalCanvas.width,
    finalCanvas.height,
    finalCanvas.dataset.ditherRenderSignature || "",
    finalCanvas.dataset.ditherSource || "",
    finalCanvas.dataset.ditherMode || "",
    finalCanvas.dataset.publishedMode || "",
  ].join("|")
}

function viewportStateMatches(state, finalCanvas, config = null) {
  return Boolean(
    state?.mode === "viewport" &&
    state.finalCanvas === finalCanvas &&
    state.sourceSignature === finalCanvasSignature(finalCanvas) &&
    (!config || state.configKey === revealConfigKey(config)),
  )
}

function retargetViewportState(state, finalCanvas, config) {
  if (!state || state.mode !== "viewport") return false
  const grid = buildGrid(finalCanvas, config)
  if (!grid) return false
  const canvas = ensureRevealCanvas(state.card, grid.cols, grid.rows)
  const ctx = canvas?.getContext("2d", { alpha: true })
  if (!canvas || !ctx) return false

  if (state.canvas !== canvas) {
    untrackViewportVisibility(state)
    state.canvas = canvas
    trackViewportVisibility(state)
  }

  ctx.imageSmoothingEnabled = false
  canvas.style.transition = "none"
  canvas.style.opacity = "1"
  canvas.style.visibility = "visible"

  state.ctx = ctx
  state.finalCanvas = finalCanvas
  state.grid = grid
  state.config = config
  state.colors = readColors()
  state.framePixels = new Uint8ClampedArray(grid.count * 4)
  state.frameWords = new Uint32Array(state.framePixels.buffer)
  state.imageData = new ImageData(state.framePixels, grid.cols, grid.rows)
  // As long as it is seen, the canvas shows just what lies here.
  keepPixels(canvas, state.imageData)
  state.sourceSignature = finalCanvasSignature(finalCanvas)
  state.configKey = revealConfigKey(config)
  state.boundaryRowKinds = new Uint8Array(grid.rows)
  state.boundaryUploadRanges = []
  state.boundaryVisible = null
  state.hasBoundaryTransition = false
  state.lastBoundaryStrength = 0
  state.lastViewportDraw = 0
  state.boundaryStrengths = new Float32Array(grid.rows)
  state.edgeChange = null
  state.painted = null
  return true
}

function constrainGridSize(cols, rows) {
  return constrainBinaryGridSize(cols, rows)
}

function logicalGridSize(finalCanvas, config) {
  const ditherGrid = logicalGridFromCanvas(finalCanvas)
  if (ditherGrid) return constrainGridSize(ditherGrid.cols, ditherGrid.rows)

  const rect = finalCanvas.getBoundingClientRect()
  const cssWidth = Math.max(1, rect.width)
  const cssHeight = Math.max(1, rect.height)
  return constrainGridSize(
    Math.ceil(cssWidth / Math.max(1, config.revealCellPx)),
    Math.ceil(cssHeight / Math.max(1, config.revealCellPx)),
  )
}

function ensureRevealCanvas(card, cols, rows) {
  const media = card?.querySelector(".project-media")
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

// The cells are those of what is drawn on the plate, not of a plate of this size
// with this picture: the dots of a wide window came up under the pointer in a narrow
// one, where the same picture stands otherwise in as many cells.
function gridCacheKey(finalCanvas, config, cols, rows) {
  return [
    finalCanvasSignature(finalCanvas),
    `${cols}x${rows}`,
    config.revealSeed,
    config.revealDirection,
    config.revealThresholdBias,
    config.revealClusterSize,
    config.revealClusterCount,
    config.revealClusterSpread,
    config.revealClusterJitter,
    config.revealScanNoiseMix,
  ].join("|")
}

// A field that is worked out when somebody asks for it.
function later(target, name, make) {
  let value = null
  Object.defineProperty(target, name, { enumerable: true, configurable: true, get: () => (value ||= make()) })
}

function motionFields(cols, rows, config) {
  const key = [cols, rows, config.revealSeed, config.revealDirection,
    config.revealClusterSize, config.revealClusterCount, config.revealClusterSpread,
    config.revealClusterJitter, config.revealScanNoiseMix].join("|")
  const cached = motionFieldCache.get(key)
  if (cached) {
    motionFieldCache.delete(key)
    motionFieldCache.set(key, cached)
    return cached
  }
  const count = cols * rows
  const pixelOrder = new Float32Array(count)
  const flickerPhase = new Float32Array(count)
  const breathRate = new Float32Array(count)
  // Three by three cells breathe together.
  const groups = Math.ceil(cols / 3)
  const groupPhase = new Float64Array(groups)
  const groupRate = new Float64Array(groups)

  for (let row = 0; row < rows; row += 1) {
    if (row % 3 === 0) {
      const groupRow = row / 3
      for (let group = 0; group < groups; group += 1) {
        groupPhase[group] = hash01(config.revealSeed, group, groupRow, 211)
        groupRate[group] = hash01(config.revealSeed, groupRow, group, 313)
      }
    }
    for (let col = 0; col < cols; col += 1) {
      const index = row * cols + col
      const random = hash01(config.revealSeed, col, row, 1)
      const randomB = hash01(config.revealSeed, row, col, 73)
      const group = (col / 3) | 0
      pixelOrder[index] = random
      flickerPhase[index] = groupPhase[group] * TAU + (random - 0.5) * 0.72
      breathRate[index] = 0.22 + groupRate[group] * 0.24 + (randomB - 0.5) * 0.028
    }
  }

  const fields = {
    pixelOrder, flickerPhase, breathRate,
    // How each cell breathes at the present step of the noise. Cards with the
    // same grid breathe alike, so it is worked out once for all of them.
    noise: { wave: new Float64Array(count), stamp: new Uint32Array(count), step: -1, epoch: 0 },
  }
  // Only a reveal played from the Dither Hub goes by these two. Worked out for
  // everybody, they were four fifths of what the first dots of a visit waited for.
  later(fields, "clusterOrder", () => clusterOrderOf(cols, rows, config))
  later(fields, "scanOrder", () => scanOrderOf(cols, rows, config))
  motionFieldCache.set(key, fields)
  while (motionFieldCache.size > MAX_MOTION_FIELD_CACHE) {
    motionFieldCache.delete(motionFieldCache.keys().next().value)
  }
  return fields
}

function clusterOrderOf(cols, rows, config) {
  const order = new Float32Array(cols * rows)
  const centers = Array.from({ length: config.revealClusterCount }, (_, index) => ({
    x: hash01(config.revealSeed, index, 91, 7),
    y: hash01(config.revealSeed, index, 37, 11),
  }))
  const clusterScale = 5.5 / Math.max(1, config.revealClusterSize)
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const nx = (col + 0.5) / cols
      const ny = (row + 0.5) / rows
      let nearest = 1
      for (const center of centers) {
        nearest = Math.min(nearest, Math.hypot(nx - center.x, ny - center.y) / Math.SQRT2)
      }
      order[row * cols + col] = clamp(
        nearest * clusterScale * (1.25 - config.revealClusterSpread * 0.55) +
          (hash01(config.revealSeed, col, row, 1) - 0.5) * config.revealClusterJitter * 0.38,
      )
    }
  }
  return order
}

function scanOrderOf(cols, rows, config) {
  const order = new Float32Array(cols * rows)
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const nx = (col + 0.5) / cols
      const ny = (row + 0.5) / rows
      let scanPosition = ny
      if (config.revealDirection === "bottom") scanPosition = 1 - ny
      else if (config.revealDirection === "left") scanPosition = nx
      else if (config.revealDirection === "right") scanPosition = 1 - nx
      else if (config.revealDirection === "center") {
        scanPosition = Math.max(Math.abs(nx - 0.5) * 2, Math.abs(ny - 0.5) * 2)
      }
      order[row * cols + col] = clamp(
        scanPosition * (1 - config.revealScanNoiseMix * 0.32) +
          hash01(config.revealSeed, col, row, 1) * config.revealScanNoiseMix * 0.32,
      )
    }
  }
  return order
}

/** The noise of a grid, before the first card needs it (dither-public-scheduler.js). */
export function prepareBoundaryNoise(cols, rows) {
  const grid = constrainGridSize(cols, rows)
  motionFields(grid.cols, grid.rows, boundaryRevealMotionConfig())
}

// What a plate shows, cell by cell: from the one who painted it, or read back.
function plateData(finalCanvas, cols, rows) {
  const picture = keptPixels(finalCanvas, cols, rows)
  if (picture) return picture.data
  const sample = document.createElement("canvas")
  sample.width = cols
  sample.height = rows
  const sampleCtx = sample.getContext("2d", { willReadFrequently: true })
  if (!sampleCtx) return null
  sampleCtx.imageSmoothingEnabled = false
  sampleCtx.drawImage(finalCanvas, 0, 0, cols, rows)
  return sampleCtx.getImageData(0, 0, cols, rows).data
}

function buildGrid(finalCanvas, config) {
  const { cols, rows } = logicalGridSize(finalCanvas, config)
  const cacheKey = gridCacheKey(finalCanvas, config, cols, rows)
  let perCanvas = gridCache.get(finalCanvas)
  if (perCanvas?.has(cacheKey)) return perCanvas.get(cacheKey)

  const sampled = plateData(finalCanvas, cols, rows)
  if (!sampled) return null
  const count = cols * rows
  const darkAt = (index) => 1 - (
    sampled[index * 4] * 0.2126 + sampled[index * 4 + 1] * 0.7152 + sampled[index * 4 + 2] * 0.0722
  ) / 255
  const fields = motionFields(cols, rows, config)
  const { pixelOrder, flickerPhase, breathRate, noise } = fields
  const darkness = new Float32Array(count)
  for (let index = 0; index < count; index += 1) darkness[index] = darkAt(index)

  const grid = { cols, rows, count, darkness, pixelOrder, flickerPhase, breathRate, noise }
  // As in motionFields(): for a reveal played from the Dither Hub.
  later(grid, "thresholdOrder", () => {
    const order = new Float32Array(count)
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const index = row * cols + col
        // Preserve the original double precision before storing Float32 values.
        const random = hash01(config.revealSeed, col, row, 1)
        order[index] = clamp((1 - darkAt(index) + config.revealThresholdBias) * 0.68 + random * 0.32)
      }
    }
    return order
  })
  later(grid, "clusterOrder", () => fields.clusterOrder)
  later(grid, "scanOrder", () => fields.scanOrder)
  if (!perCanvas) {
    perCanvas = new Map()
    gridCache.set(finalCanvas, perCanvas)
  }
  perCanvas.set(cacheKey, grid)
  while (perCanvas.size > MAX_GRID_CACHE_PER_CANVAS) {
    const oldestKey = perCanvas.keys().next().value
    perCanvas.delete(oldestKey)
  }
  return grid
}

function orderArray(grid, mode) {
  if (mode === "threshold-sweep") return grid.thresholdOrder
  if (mode === "cluster-bloom") return grid.clusterOrder
  if (mode === "scan-lock") return grid.scanOrder
  return grid.pixelOrder
}

function writePaperPixel(data, offset, paper, alpha = 1) {
  data[offset] = paper[0]
  data[offset + 1] = paper[1]
  data[offset + 2] = paper[2]
  data[offset + 3] = Math.round(clamp(alpha) * paper[3])
}

function writeMixedPixel(data, offset, paper, ink, inkMix, alpha) {
  const mix = clamp(inkMix)
  data[offset] = Math.round(paper[0] + (ink[0] - paper[0]) * mix)
  data[offset + 1] = Math.round(paper[1] + (ink[1] - paper[1]) * mix)
  data[offset + 2] = Math.round(paper[2] + (ink[2] - paper[2]) * mix)
  data[offset + 3] = Math.round(clamp(alpha) * 255)
}

function writePaperFrame(state) {
  const { grid, colors, framePixels, ctx } = state
  for (let index = 0; index < grid.count; index += 1) {
    writePaperPixel(framePixels, index * 4, colors.paper, 1)
  }
  ctx.putImageData(state.imageData, 0, 0)
}

function pixelSoftness(config, mode = "pixel-snow") {
  const base = 0.052 + config.revealNoisePersistence * 0.052
  if (mode === "scan-lock") return Math.max(base, config.revealScanFeather * 0.72)
  return base
}

function breathingWave(timeSeconds, cellPhase, rate) {
  const primary = Math.sin(timeSeconds * TAU * rate + cellPhase)
  const drift = Math.sin(timeSeconds * TAU * rate * 0.37 + cellPhase * 0.61 + 1.13)
  const secondary = Math.sin(timeSeconds * TAU * rate * 1.61 + cellPhase * 1.37 - 0.47)
  return clamp(0.5 + primary * 0.26 + drift * 0.17 + secondary * 0.055)
}

function transitionPresence(value) {
  const progress = clamp(value)
  return smooth01(progress / 0.12) * (1 - smooth01((progress - 0.88) / 0.12))
}

function renderProgress(state, rawProgress, now) {
  const { canvas, grid, config, colors } = state
  const raw = clamp(rawProgress)
  canvas.style.transition = "none"
  canvas.style.opacity = "1"
  canvas.style.visibility = "visible"

  if (raw >= 1 - VIEWPORT_PROGRESS_EPSILON) {
    state.ctx.clearRect(0, 0, canvas.width, canvas.height)
    canvas.style.opacity = "0"
    canvas.style.visibility = "hidden"
    state.lastProgress = 1
    return
  }

  if (raw <= VIEWPORT_PROGRESS_EPSILON) {
    if (state.lastProgress !== 0) writePaperFrame(state)
    state.lastProgress = 0
    return
  }

  const progress = 1 - Math.pow(1 - raw, Math.max(0.05, config.revealCurve))
  const scanProgress = clamp(progress * (1 + config.revealScanOvershoot))
  const order = orderArray(grid, config.revealMode)
  const softness = pixelSoftness(config, config.revealMode)
  const data = state.framePixels
  const timeSeconds = now / 1000
  const breathAmount = 0.024 + config.revealNoiseFlicker * 0.058
  data.fill(0)

  for (let index = 0; index < grid.count; index += 1) {
    const baseOrder = config.revealMode === "scan-lock" ? grid.scanOrder[index] : order[index]
    const threshold = PIXEL_THRESHOLD_MIN + baseOrder * PIXEL_THRESHOLD_SPAN
    const localProgress = config.revealMode === "scan-lock" ? scanProgress : progress
    const revealT = smooth01((localProgress - threshold + softness) / (softness * 2))
    let overlayAlpha = 1 - revealT
    if (overlayAlpha <= 0.001) continue

    const transitionBand = 4 * overlayAlpha * (1 - overlayAlpha)
    const breath = breathingWave(timeSeconds, grid.flickerPhase[index], grid.breathRate[index])
    overlayAlpha = clamp(
      overlayAlpha + (breath - 0.5) * 2 * breathAmount * transitionBand,
    )

    const inkPulse = 0.28 + breath * 0.72
    const inkMix = transitionBand *
      inkPulse *
      config.revealNoisePeak *
      0.24 *
      (0.24 + grid.darkness[index] * 0.34)

    writeMixedPixel(
      data,
      index * 4,
      colors.paper,
      colors.ink,
      inkMix,
      overlayAlpha,
    )
  }

  state.ctx.putImageData(state.imageData, 0, 0)
  state.lastProgress = raw
}

function finishReveal(state) {
  activeStates.delete(state)
  const { card, canvas } = state
  state.ctx.clearRect(0, 0, canvas.width, canvas.height)
  canvas.style.transition = "none"
  canvas.style.opacity = "0"
  canvas.style.visibility = "hidden"
  if (animationStates.get(card) === state) animationStates.delete(card)
  canvas.remove()
}

function drawState(state, now) {
  const { card, finalCanvas, canvas, config, startTime } = state
  if (colourHoldsCard(card) || otherMotionOwnsCard(card)) {
    cancelReveal(card, { remove: true })
    return
  }
  if (!card.isConnected || !finalCanvas.isConnected || !canvas.isConnected) {
    cancelReveal(card, { remove: true })
    return
  }
  const quality = Math.max(0.55, Math.min(1, window.__RED_RENDER_KERNEL__?.quality || 1))
  if (state.lastDraw && now - state.lastDraw < TARGET_FRAME_MS / quality - FRAME_SLACK_MS) return
  state.lastDraw = now
  const elapsed = now - startTime
  const raw = clamp((elapsed - config.revealDelayMs) / Math.max(1, config.revealDurationMs))
  renderProgress(state, raw, now)
  if (raw >= 1) finishReveal(state)
}

function animationLoop(now) {
  animationFrame = 0
  // drawState only removes finished/cancelled entries; Set iteration remains
  // valid while deleting the current item and avoids a per-frame snapshot.
  for (const state of activeStates) drawState(state, now)
  if (activeStates.size) animationFrame = requestAnimationFrame(animationLoop)
}

function scheduleAnimationLoop() {
  if (!animationFrame && activeStates.size) animationFrame = requestAnimationFrame(animationLoop)
}

function clearViewportTimer() {
  if (!viewportTimer) return
  window.clearTimeout(viewportTimer)
  viewportTimer = 0
}

function scheduleViewportLoop(delay = 0) {
  if (viewportFrame || viewportTimer || !viewportStates.size || document.hidden) return

  if (delay > 0) {
    viewportTimer = window.setTimeout(() => {
      viewportTimer = 0
      if (!viewportFrame && viewportStates.size && !document.hidden) {
        viewportFrame = requestAnimationFrame(viewportLoop)
      }
    }, delay)
    return
  }

  viewportFrame = requestAnimationFrame(viewportLoop)
}

function appendBoundaryUploadRow(ranges, row) {
  const last = ranges.length - 2
  if (last >= 0 && ranges[last + 1] === row) {
    ranges[last + 1] = row + 1
    return
  }
  ranges.push(row, row + 1)
}

function ensureBoundaryBuffers(state) {
  const rows = state.grid.rows
  if (state.boundaryStrengths?.length === rows && state.boundaryRowKinds?.length === rows) return
  state.boundaryStrengths = new Float32Array(rows)
  state.boundaryRowKinds = new Uint8Array(rows)
  state.boundaryUploadRanges = []
  state.painted = null
}

// The noise takes a step 30 times a second, and a card that gives way or turns back
// asks for its field in every frame. At the same step and in the same place the field
// is the one that lies there already.
function fieldLiesThere(state, step, config) {
  const { painted, boundaryStrengths: strengths } = state
  if (!painted || state.boundaryVisible !== true || painted.step !== step) return false
  if (painted.flicker !== config.revealNoiseFlicker || painted.peak !== config.revealNoisePeak ||
      painted.persistence !== config.revealNoisePersistence) return false
  for (let row = 0; row < strengths.length; row += 1) if (painted.strengths[row] !== strengths[row]) return false
  return true
}

function rememberField(state, step, config, hasTransition) {
  const { boundaryStrengths: strengths } = state
  const kept = state.painted?.strengths
  state.painted = {
    step,
    flicker: config.revealNoiseFlicker,
    peak: config.revealNoisePeak,
    persistence: config.revealNoisePersistence,
    hasTransition,
    strengths: kept?.length === strengths.length ? kept : new Float32Array(strengths.length),
  }
  state.painted.strengths.set(strengths)
}

// What the card's place asks of every row.
function strengthsAtPlace(target, rect, bounds) {
  const metrics = boundaryMetrics(bounds)
  target.fill(0)
  if (rect.top >= metrics.clearFrom && rect.bottom <= metrics.clearTo) return
  const rows = target.length
  for (let row = 0; row < rows; row += 1) {
    const strength = boundaryStrength(rect.top + ((row + 0.5) / rows) * rect.height, bounds, metrics, smooth01)
    if (strength > BOUNDARY_STRENGTH_EPSILON) target[row] = strength
  }
}

// A project's bar comes, goes or is changed for another one between two frames,
// and the dots take a moment for it (EDGE_CHANGE_MS): from what the card's place
// would ask with the old edge to what it asks with the new one. Both are worked
// out for where the card is now, so nothing of it trails the page; and where the
// two agree (a bar that merely pins) there is nothing to do.
function updateStrengths(state, now, rect, bounds) {
  const strengths = state.boundaryStrengths
  if (state.bounds && state.bounds.edge !== bounds.edge) state.edgeChange = { from: state.bounds, at: now }
  state.bounds = bounds
  strengthsAtPlace(strengths, rect, bounds)
  const change = state.edgeChange
  if (!change) return false
  const share = smooth01((now - change.at) / EDGE_CHANGE_MS)
  let differs = false
  if (share < 1) {
    if (state.edgeStrengths?.length !== strengths.length) state.edgeStrengths = new Float32Array(strengths.length)
    const before = state.edgeStrengths
    strengthsAtPlace(before, rect, change.from)
    for (let row = 0; row < strengths.length; row += 1) {
      const missing = before[row] - strengths[row]
      if (Math.abs(missing) <= BOUNDARY_STRENGTH_EPSILON) continue
      differs = true
      strengths[row] += missing * (1 - share)
    }
  }
  if (!differs) state.edgeChange = null
  return differs
}

function showField(canvas) {
  canvas.style.transition = "none"
  canvas.style.opacity = "1"
  canvas.style.visibility = "visible"
}

function renderBoundaryField(state, now, bounds) {
  const { card, finalCanvas, canvas, grid, config, colors } = state
  if (!card.isConnected || !finalCanvas.isConnected || !canvas.isConnected) {
    cancelReveal(card, { remove: true })
    return false
  }

  const rect = canvas.getBoundingClientRect()
  if (rect.height <= 0 || rect.width <= 0) return false
  if (!isRectNearViewport(rect)) {
    hideViewportOverlay(state)
    forgetEdge(state)
    return false
  }

  ensureBoundaryBuffers(state)
  const changing = updateStrengths(state, now, rect, bounds)
  const softness = pixelSoftness(config, "pixel-snow")
  const breathAmount = 0.07 + config.revealNoiseFlicker * 0.16
  const { darkness, pixelOrder, flickerPhase, breathRate, noise } = grid
  const step = Math.floor(now / NOISE_STEP_MS)
  if (fieldLiesThere(state, step, config)) {
    state.boundaryUploadRanges.length = 0
    showField(canvas)
    return changing || state.painted.hasTransition
  }
  if (noise.step !== step) {
    noise.step = step
    noise.epoch = (noise.epoch + 1) >>> 0
    if (!noise.epoch) {
      noise.stamp.fill(0)
      noise.epoch = 1
    }
  }
  const timeSeconds = (step * NOISE_STEP_MS) / 1000
  state.noiseTime = timeSeconds
  const { wave, stamp, epoch } = noise
  const { paper, ink } = colors
  const paperWord = wordOf([paper[0], paper[1], paper[2]])
  const breathInk = config.revealNoisePeak * 0.34
  const data = state.framePixels
  const words = state.frameWords
  const rowKinds = state.boundaryRowKinds
  const uploadRanges = state.boundaryUploadRanges
  uploadRanges.length = 0

  let hasInfluence = false
  let hasTransition = false
  let maxStrength = 0

  for (let row = 0; row < grid.rows; row += 1) {
    const strength = state.boundaryStrengths[row]
    let rowKind = BOUNDARY_ROW_CLEAR
    if (strength > BOUNDARY_STRENGTH_EPSILON) {
      hasInfluence = true
      maxStrength = Math.max(maxStrength, strength)
      rowKind = strength >= 0.9995 ? BOUNDARY_ROW_PAPER : BOUNDARY_ROW_TRANSITION
    }
    if (rowKind === BOUNDARY_ROW_TRANSITION) hasTransition = true

    const previousKind = rowKinds[row]
    const needsPaint = rowKind === BOUNDARY_ROW_TRANSITION || rowKind !== previousKind
    if (!needsPaint) continue

    const rowStart = row * grid.cols
    const rowEnd = rowStart + grid.cols
    const byteStart = rowStart * 4
    const byteEnd = rowEnd * 4
    data.fill(0, byteStart, byteEnd)

    if (rowKind === BOUNDARY_ROW_PAPER) {
      words.fill(paperWord, rowStart, rowEnd)
    } else if (rowKind === BOUNDARY_ROW_TRANSITION) {
      const presence = transitionPresence(strength)
      const maxBreathShift = breathAmount * presence
      const clearThreshold = strength + maxBreathShift + softness
      const paperThreshold = strength - maxBreathShift - softness

      for (let index = rowStart; index < rowEnd; index += 1) {
        const threshold = PIXEL_THRESHOLD_MIN + pixelOrder[index] * PIXEL_THRESHOLD_SPAN
        // Outside the entire breathing envelope this pixel is always clear or
        // paper. Keep the exact waveform only for pixels that can transition.
        if (threshold >= clearThreshold) continue
        if (threshold <= paperThreshold) {
          words[index] = paperWord
          continue
        }
        let breath
        if (stamp[index] === epoch) breath = wave[index]
        else {
          breath = breathingWave(timeSeconds, flickerPhase[index], breathRate[index])
          wave[index] = breath
          stamp[index] = epoch
        }
        const swing = (breath - 0.5) * 2 * breathAmount
        const reach = (strength + swing * presence - threshold + softness) / (softness * 2)
        if (reach <= 0) continue
        const cover = reach >= 1 ? 1 : reach * reach * (3 - 2 * reach)
        if (cover <= 0.001) continue

        const band = 4 * cover * (1 - cover)
        const alpha = Math.min(1, Math.max(0, cover + swing * 0.58 * band))
        const mix = Math.min(1, band * (0.25 + breath * 0.75) * breathInk * (0.32 + darkness[index] * 0.46))
        const offset = index * 4
        data[offset] = Math.round(paper[0] + (ink[0] - paper[0]) * mix)
        data[offset + 1] = Math.round(paper[1] + (ink[1] - paper[1]) * mix)
        data[offset + 2] = Math.round(paper[2] + (ink[2] - paper[2]) * mix)
        data[offset + 3] = Math.round(alpha * 255)
      }
    }
    rowKinds[row] = rowKind
    appendBoundaryUploadRow(uploadRanges, row)
  }

  state.fieldVersion = (state.fieldVersion || 0) + 1
  if (!hasInfluence) {
    state.painted = null
    hideViewportOverlay(state, { resetField: false })
    return changing
  }
  rememberField(state, step, config, hasTransition)

  showField(canvas)
  for (let index = 0; index < uploadRanges.length; index += 2) {
    const from = uploadRanges[index]
    const to = uploadRanges[index + 1]
    state.ctx.putImageData(state.imageData, 0, 0, 0, from, grid.cols, to - from)
  }
  state.boundaryVisible = true
  state.lastBoundaryStrength = maxStrength

  return changing || hasTransition
}

function drawViewportState(state, now, forceScrollFrame, boundaryContext) {
  // In colour nobody sees it, and a card on its way back asks for it itself.
  if (colourHoldsCard(state.card)) return false
  if (otherMotionOwnsCard(state.card)) {
    hideViewportOverlay(state)
    return false
  }
  // In this frame somebody has asked for it already (dotsAtPlace).
  if (state.lastViewportDraw === now) return state.hasBoundaryTransition === true
  if (!forceScrollFrame && !state.edgeChange && state.lastViewportDraw && now - state.lastViewportDraw < IDLE_FLICKER_FRAME_MS) {
    return state.hasBoundaryTransition === true
  }
  state.lastViewportDraw = now
  state.hasBoundaryTransition = renderBoundaryField(
    state,
    now,
    viewportBoundsForCard(state.card, boundaryContext),
  )
  return state.hasBoundaryTransition
}

// Every card's field, for this moment. Answers whether any of them still has
// something to do by itself: 0 nothing, 1 it breathes, 2 its edge changes.
function drawField(now, boundaryContext, force) {
  let busy = 0
  const states = force || !viewportObserver ? viewportStates : viewportVisibleStates

  // drawViewportState can remove the current state, but does not add new
  // states; direct Set iteration avoids another per-frame snapshot allocation.
  for (const state of states) {
    if (!viewportStates.has(state)) {
      viewportVisibleStates.delete(state)
      continue
    }
    if (drawViewportState(state, now, force, boundaryContext)) {
      busy = Math.max(busy, state.edgeChange ? 2 : 1)
    }
  }
  return busy
}

function viewportLoop(now) {
  viewportFrame = 0
  // In a frame of a scroll everything is drawn once, after the header and the bar
  // have moved (drawFieldWithScroll).
  if (!viewportStates.size || document.hidden || window.__RED_SCROLL_FRAME__?.pending) return
  const force = now < viewportActiveUntil
  const busy = drawField(now, readViewportBoundaryContext(now), force)
  if (force || busy) scheduleViewportLoop(force || busy === 2 ? 0 : IDLE_FLICKER_FRAME_MS)
}

// In the scroll's own frame, and after the header and the bar have taken their
// places in it (main.js): the field lies where the edges are, not where they
// were. When the page stops, it stops; only the noise goes on.
function drawFieldWithScroll(snapshot) {
  if (!viewportStates.size || document.hidden) return
  if (viewportFrame) cancelAnimationFrame(viewportFrame)
  viewportFrame = 0
  clearViewportTimer()
  const now = snapshot?.now ?? performance.now()
  const busy = drawField(now, readViewportBoundaryContext(now), true)
  if (busy || now < viewportActiveUntil) scheduleViewportLoop(busy === 1 && now >= viewportActiveUntil ? IDLE_FLICKER_FRAME_MS : 0)
}

export function resetViewportDitherRevealSequence() {
  // Public reveal is spatial now: the viewport rules are the only origins.
  // Keep this export for runtime compatibility; there is no row-timed sequence to reset.
}

export function refreshViewportDitherReveals({ linger = true } = {}) {
  if (!viewportStates.size || document.hidden) return
  if (linger) {
    viewportActiveUntil = Math.max(viewportActiveUntil, performance.now() + VIEWPORT_LINGER_MS)
    clearViewportTimer()
  }
  scheduleViewportLoop(0)
}

export function paintViewportDitherRevealNow(card, finalCanvas = null, inputConfig = null) {
  ensureStyles()
  const targetCanvas = finalCanvas || activeFinalCanvas(card)
  const config = sanitizeMotionConfig(inputConfig || window.__RED_MOTION_CONFIG__ || PUBLISHED_MOTION_CONFIG)
  const fallback = {
    tracked: false,
    ready: false,
    visible: false,
    hasTransition: false,
    strength: 0,
  }

  if (!card?.isConnected || !targetCanvas?.isConnected) {
    return { ...fallback, reason: "missing-card-or-canvas" }
  }
  if (
    !config.revealEnabled ||
    config.revealMode === "none" ||
    prefersReducedMotion() ||
    targetCanvas.width < 2 ||
    targetCanvas.height < 2
  ) {
    return { ...fallback, ready: true, reason: "disabled" }
  }
  if (colourHoldsCard(card)) return { ...fallback, reason: "active-color" }
  if (otherMotionOwnsCard(card)) {
    cancelReveal(card, { remove: true })
    return { ...fallback, reason: "other-motion" }
  }

  let state = animationStates.get(card)
  if (
    state?.mode === "viewport" &&
    state.canvas?.isConnected &&
    !viewportStateMatches(state, targetCanvas, config)
  ) {
    if (!retargetViewportState(state, targetCanvas, config)) {
      return { ...fallback, reason: "retarget-failed" }
    }
  } else if (!viewportStateMatches(state, targetCanvas, config)) {
    if (!trackViewportDitherReveal(card, targetCanvas, config)) {
      return { ...fallback, reason: "track-failed" }
    }
    state = animationStates.get(card)
  }
  if (!state || !viewportStates.has(state)) {
    return { ...fallback, reason: "state-missing" }
  }

  const now = performance.now()
  const hasTransition = renderBoundaryField(
    state,
    now,
    viewportBoundsForCard(card, readViewportBoundaryContext()),
  )
  if (animationStates.get(card) !== state) {
    return { ...fallback, reason: "state-cancelled" }
  }
  state.lastViewportDraw = now
  state.hasBoundaryTransition = hasTransition

  return {
    tracked: true,
    ready: true,
    visible: state.boundaryVisible === true,
    hasTransition,
    strength: state.lastBoundaryStrength || 0,
    reason: state.boundaryVisible === true ? "painted" : "outside-boundary",
  }
}

function createState(card, finalCanvas, config, grid, canvas, ctx, mode) {
  const framePixels = new Uint8ClampedArray(grid.count * 4)
  const imageData = new ImageData(framePixels, grid.cols, grid.rows)
  keepPixels(canvas, imageData)
  return {
    mode, card, finalCanvas, canvas, ctx, grid, config,
    sourceSignature: finalCanvasSignature(finalCanvas),
    configKey: revealConfigKey(config),
    colors: readColors(),
    lastProgress: -1,
    framePixels,
    frameWords: new Uint32Array(framePixels.buffer),
    imageData,
    settleTimer: 0,
    lastViewportDraw: 0,
    hasBoundaryTransition: false,
    boundaryVisible: null,
    boundaryStrengths: new Float32Array(grid.rows),
    boundaryRowKinds: new Uint8Array(grid.rows),
    boundaryUploadRanges: [],
    bounds: null,
    edgeChange: null,
    edgeStrengths: null,
  }
}

export function trackViewportDitherReveal(card, finalCanvas, inputConfig = null) {
  ensureStyles()
  const config = sanitizeMotionConfig(inputConfig || window.__RED_MOTION_CONFIG__ || PUBLISHED_MOTION_CONFIG)
  if (otherMotionOwnsCard(card)) {
    cancelReveal(card, { remove: true })
    return false
  }
  if (
    !card || !finalCanvas || !config.revealEnabled || config.revealMode === "none" ||
    prefersReducedMotion() || finalCanvas.width < 2 || finalCanvas.height < 2
  ) return false

  const existing = animationStates.get(card)
  if (existing?.mode === "viewport" && existing.canvas?.isConnected) {
    if (
      viewportStateMatches(existing, finalCanvas, config) ||
      retargetViewportState(existing, finalCanvas, config)
    ) {
      activeStates.delete(existing)
      viewportStates.add(existing)
      trackViewportVisibility(existing)
      refreshViewportDitherReveals({ linger: false })
      return true
    }
  }

  cancelReveal(card, { remove: true })

  const grid = buildGrid(finalCanvas, config)
  if (!grid) return false
  const canvas = ensureRevealCanvas(card, grid.cols, grid.rows)
  const ctx = canvas?.getContext("2d", { alpha: true })
  if (!canvas || !ctx) return false
  ctx.imageSmoothingEnabled = false
  canvas.style.transition = "none"
  canvas.style.opacity = "1"
  canvas.style.visibility = "visible"

  const state = createState(card, finalCanvas, config, grid, canvas, ctx, "viewport")
  animationStates.set(card, state)
  viewportStates.add(state)
  trackViewportVisibility(state)
  // With the dots, not after them: the first frame they are seen in has it.
  const now = performance.now()
  state.lastViewportDraw = now
  state.hasBoundaryTransition = renderBoundaryField(
    state,
    now,
    viewportBoundsForCard(card, readViewportBoundaryContext()),
  )
  refreshViewportDitherReveals({ linger: false })
  return true
}

/* ---------- a card of dots at its place ---------- */

const wordOf = ([red, green, blue]) => (((255 << 24) | (blue << 16) | (green << 8) | red) >>> 0)

function plateWords(grid, colors) {
  const paper = wordOf(colors.paper)
  const ink = wordOf(colors.ink)
  if (grid.plate?.paper === paper && grid.plate.ink === ink) return grid.plate.words
  const words = new Uint32Array(grid.count)
  for (let index = 0; index < grid.count; index += 1) {
    words[index] = grid.darkness[index] > PLATE_INK ? ink : paper
  }
  grid.plate = { paper, ink, words }
  return words
}

function layFieldOver(dots, state) {
  const { cols, rows } = dots
  const over = state.framePixels
  const paper = wordOf(state.colors.paper)
  for (let row = 0; row < rows; row += 1) {
    const kind = state.boundaryRowKinds[row]
    if (kind === BOUNDARY_ROW_CLEAR) continue
    const start = row * cols
    if (kind === BOUNDARY_ROW_PAPER) {
      dots.words.fill(paper, start, start + cols)
      continue
    }
    for (let offset = start * 4, end = offset + cols * 4; offset < end; offset += 4) {
      const share = over[offset + 3] / 255
      if (!share) continue
      dots.pixels[offset] = over[offset] * share + dots.pixels[offset] * (1 - share)
      dots.pixels[offset + 1] = over[offset + 1] * share + dots.pixels[offset + 1] * (1 - share)
      dots.pixels[offset + 2] = over[offset + 2] * share + dots.pixels[offset + 2] * (1 - share)
    }
  }
}

/**
 * What a card looks like as dots, where it is on the screen at `now`: its plate
 * with the dissolve over it, cell by cell. The card's own field is painted for
 * the same moment, so whoever draws these pixels over the card may take them
 * away again in that very frame: what lies under them is the same picture.
 * The buffer belongs to the card and is written anew by the next call.
 */
export function dotsAtPlace(card, now = performance.now()) {
  const plate = activeFinalCanvas(card)
  if (!plate || plate.width < 2 || plate.height < 2) return null
  let state = animationStates.get(card)
  if (!viewportStateMatches(state, plate)) {
    // A page of a booklet is dots too, without a place in the catalogue.
    state = card.classList.contains("is-filter-muted") && trackViewportDitherReveal(card, plate, boundaryRevealMotionConfig())
      ? animationStates.get(card)
      : null
  }
  const grid = state?.grid || buildGrid(plate, boundaryRevealMotionConfig())
  if (!grid) return null
  let dots = grid.dots
  if (!dots) {
    const words = new Uint32Array(grid.count)
    dots = grid.dots = { cols: grid.cols, rows: grid.rows, words, pixels: new Uint8ClampedArray(words.buffer) }
  }
  const whole = plateWords(grid, state?.colors || readColors())
  if (state) {
    state.hasBoundaryTransition = renderBoundaryField(state, now, viewportBoundsForCard(card, readViewportBoundaryContext(now)))
    state.lastViewportDraw = now
  }
  // As they were at the last call: the same plate under the same field.
  const field = state?.boundaryVisible ? state.fieldVersion : 0
  if (dots.whole === whole && dots.owner === state && dots.field === field) return dots
  dots.whole = whole
  dots.owner = state
  dots.field = field
  dots.words.set(whole)
  if (field) layFieldOver(dots, state)
  return dots
}

export function playDitherReveal(card, finalCanvas, inputConfig = null, options = {}) {
  ensureStyles()
  const config = sanitizeMotionConfig(inputConfig || window.__RED_MOTION_CONFIG__ || PUBLISHED_MOTION_CONFIG)
  if (colourHoldsCard(card) || otherMotionOwnsCard(card)) return false
  cancelReveal(card, { remove: true })
  if (
    !card || !finalCanvas || !config.revealEnabled || config.revealMode === "none" ||
    prefersReducedMotion() || finalCanvas.width < 2 || finalCanvas.height < 2
  ) return false

  const runtimeConfig = {
    ...config,
    revealDelayMs: config.revealDelayMs + Math.max(0, Number(options.index) || 0) * config.revealStaggerMs,
  }
  const grid = buildGrid(finalCanvas, runtimeConfig)
  if (!grid) return false
  const canvas = ensureRevealCanvas(card, grid.cols, grid.rows)
  const ctx = canvas?.getContext("2d", { alpha: true })
  if (!canvas || !ctx) return false
  ctx.imageSmoothingEnabled = false
  canvas.style.transition = "none"
  canvas.style.opacity = "1"
  canvas.style.visibility = "visible"

  const state = createState(card, finalCanvas, runtimeConfig, grid, canvas, ctx, "time")
  state.startTime = performance.now()
  state.lastDraw = 0
  animationStates.set(card, state)
  activeStates.add(state)
  renderProgress(state, 0, state.startTime)
  scheduleAnimationLoop()
  return true
}

export function replayAllDitherReveals(inputConfig = null) {
  const config = sanitizeMotionConfig(inputConfig || window.__RED_MOTION_CONFIG__ || PUBLISHED_MOTION_CONFIG)
  const cards = [...document.querySelectorAll(".catalog[data-active-filter] .project-card.is-filter-muted")]
  cards.forEach((card, index) => {
    if (colourHoldsCard(card) || otherMotionOwnsCard(card)) return
    const finalCanvas = card.querySelector('.dither-preview-canvas[data-active="true"]')
    if (finalCanvas) playDitherReveal(card, finalCanvas, config, { index })
  })
}

function requestHubReplay(config) {
  if (replayFrame) cancelAnimationFrame(replayFrame)
  replayFrame = requestAnimationFrame(() => {
    replayFrame = 0
    requestAnimationFrame(() => replayAllDitherReveals(config))
  })
}

if (window.__RED_SCROLL_FRAME__?.subscribe) {
  window.__RED_SCROLL_FRAME__.subscribe(drawFieldWithScroll, { priority: 30 })
} else {
  window.addEventListener("scroll", () => drawFieldWithScroll(), { passive: true })
  window.visualViewport?.addEventListener?.("scroll", () => drawFieldWithScroll(), { passive: true })
}
window.addEventListener("resize", () => refreshViewportDitherReveals(), { passive: true })
window.visualViewport?.addEventListener?.("resize", () => refreshViewportDitherReveals(), { passive: true })
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    clearViewportTimer()
    if (viewportFrame) cancelAnimationFrame(viewportFrame)
    viewportFrame = 0
    return
  }
  refreshViewportDitherReveals({ linger: false })
})
window.addEventListener("red:motion-config", (event) => {
  const config = sanitizeMotionConfig(event.detail || PUBLISHED_MOTION_CONFIG)
  const key = revealConfigKey(config)
  const panelOpen = document.querySelector(".dither-lab")?.dataset.open === "true"
  if (panelOpen && key !== lastRevealConfigKey) requestHubReplay(config)
  lastRevealConfigKey = key
})

ensureStyles()
lastRevealConfigKey = revealConfigKey(sanitizeMotionConfig(window.__RED_MOTION_CONFIG__ || PUBLISHED_MOTION_CONFIG))
window.__RED_REVEAL_MOTION__ = {
  play: playDitherReveal,
  trackViewport: trackViewportDitherReveal,
  refreshViewport: refreshViewportDitherReveals,
  paintViewportNow: paintViewportDitherRevealNow,
  resetViewportSequence: resetViewportDitherRevealSequence,
  replay: replayAllDitherReveals,
  cancel: cancelReveal,
  get viewportStates() { return viewportStates.size },
  get visibleViewportStates() { return viewportVisibleStates.size },
}
