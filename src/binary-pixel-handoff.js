import { ACTIVE_COLOR_PRESETS, PUBLISHED_ACTIVE_COLOR_CONFIG } from "./active-color-default.js?v=20260905-perf1"
import { PUBLISHED_DITHER_CONFIG } from "./dither-default.js?v=20260905-perf1"
import {
  logicalGridForMedia,
  logicalGridFromCanvas,
} from "./binary-surface-core.js?v=20260905-perf1"
import {
  pixelsFromBinaryBits,
  sampleCurrentBinarySurface,
} from "./binary-visible-surface.js?v=20261228-place1"
import { dotsAtPlace } from "./reveal-motion.js?v=20261228-place1"
import { boundaryRevealMotionConfig } from "./motion-default.js?v=20260905-perf1"

const STYLE_ID = "red-binary-pixel-handoff-style"
const STYLE_VERSION = "4"
const CANVAS_CLASS = "binary-pixel-handoff-canvas"
const HANDOFF_ATTR = "data-binary-handoff"
const TARGET_FRAME_MS = 1000 / 60
// A 60 Hz screen does not tick at exactly 16.67 ms.
const FRAME_SLACK_MS = 4
const FINE_SIGNAL = ACTIVE_COLOR_PRESETS.find((preset) => preset.id === "fine-signal")?.values || PUBLISHED_ACTIVE_COLOR_CONFIG
const CLUSTER_SIZE = Math.max(1, Math.round(Number(FINE_SIGNAL.activeColorClusterSize) || 3))
const CLUSTER_MIX = clampNumber(Number(FINE_SIGNAL.activeColorClusterMix), 0, 1, 0.16)
const SIGNAL_FLICKER = clampNumber(Number(FINE_SIGNAL.activeColorFlicker), 0, 1, 0.62)
const IN_DURATION_MS = Number(FINE_SIGNAL.activeColorDurationMs) || 660
const OUT_DURATION_MS = Number(FINE_SIGNAL.activeColorExitDurationMs) || 350
const MAX_WAIT_MS = 1800
const TAU = Math.PI * 2

const states = new WeakMap()
const activeStates = new Set()
const pending = new WeakMap()
let animationFrame = 0
let catalogObserver = null
let appObserver = null
let catalog = null

function clampNumber(value, min, max, fallback) {
  if (!Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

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

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true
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
    .dither-preview-canvas {
      transition: none !important;
    }
    .project-card[${HANDOFF_ATTR}] .dither-preview-canvas {
      opacity: 0 !important;
      visibility: hidden !important;
    }
    .project-card[${HANDOFF_ATTR}]:not([${HANDOFF_ATTR}="in-pending"]) .active-color-snow-canvas {
      opacity: 0 !important;
      visibility: hidden !important;
    }
    .${CANVAS_CLASS} {
      position: absolute;
      inset: 0;
      z-index: 10 !important;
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

function nearViewport(card, margin = 260) {
  const rect = card?.getBoundingClientRect?.()
  // The card beside an open project has no box as long as that is open, and one
  // without a box says it lies at the window's upper edge. As the project closes it
  // comes back from beyond the window's side, longer than its dots take to go.
  if (!rect || (!rect.width && !rect.height)) return false
  const height = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0)
  const width = Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0)
  return rect.bottom >= -margin && rect.top <= height + margin && rect.right > 0 && rect.left < width
}

function gridSize(media, finalCanvas) {
  return logicalGridFromCanvas(finalCanvas) || logicalGridForMedia(media, PUBLISHED_DITHER_CONFIG)
}

function ensureCanvas(card, cols, rows) {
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

function buildGrid(card, finalCanvas) {
  const media = card?.querySelector(".project-media")
  if (!media || !finalCanvas || finalCanvas.width < 2 || finalCanvas.height < 2) return null
  const { cols, rows } = gridSize(media, finalCanvas)
  // The dots as they are on screen, thinned out towards the window's edges: a
  // plate of all of them had to lose those in one frame when it was taken off.
  const dots = dotsAtPlace(card)
  const surface = dots?.cols === cols && dots.rows === rows ? null : sampleCurrentBinarySurface(card, {
    baseCanvas: finalCanvas,
    cols,
    rows,
    ditherConfig: PUBLISHED_DITHER_CONFIG,
    motionConfig: boundaryRevealMotionConfig(),
  })
  const pixels = surface
    ? pixelsFromBinaryBits(surface.bits, cols, rows, surface.paper, surface.ink)
    : dots?.pixels.slice()
  if (!pixels || pixels.length !== cols * rows * 4) return null
  const fields = noiseFields(cols, rows)
  const count = cols * rows
  const order = new Float32Array(count)
  for (let index = 0; index < count; index += 1) {
    const offset = index * 4
    const luma = (
      pixels[offset] * 0.2126 +
      pixels[offset + 1] * 0.7152 +
      pixels[offset + 2] * 0.0722
    ) / 255
    order[index] = clamp(fields.order[index] - (1 - luma) * 0.075)
  }
  return { cols, rows, count, pixels, words: new Uint32Array(pixels.buffer, pixels.byteOffset, count), order, fields }
}

// The order the cells go in and how they breathe on the way: the same for every
// card with the same grid, and all of them turn at once when a project opens.
const NOISE_STEP_MS = 1000 / 30
const fieldCache = new Map()

function noiseFields(cols, rows) {
  const key = `${cols}x${rows}`
  const cached = fieldCache.get(key)
  if (cached) return cached
  const count = cols * rows
  const order = new Float64Array(count)
  const phase = new Float32Array(count)
  const rate = new Float32Array(count)
  const seed = Number(FINE_SIGNAL.activeColorSeed) || 41
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const index = row * cols + col
      const groupCol = Math.floor(col / CLUSTER_SIZE)
      const groupRow = Math.floor(row / CLUSTER_SIZE)
      order[index] = hash01(seed, col, row, 1) * (1 - CLUSTER_MIX) + hash01(seed, groupCol, groupRow, 11) * CLUSTER_MIX
      phase[index] = hash01(seed, groupCol, groupRow, 17) * TAU + (hash01(seed, row, col, 23) - 0.5) * 0.82
      rate[index] = 0.18 + hash01(seed, groupRow, groupCol, 31) * 0.22
    }
  }
  const fields = { order, phase, rate, wave: new Float32Array(count), stamp: new Uint32Array(count), step: -1, epoch: 0 }
  if (fieldCache.size > 5) fieldCache.delete(fieldCache.keys().next().value)
  fieldCache.set(key, fields)
  return fields
}

function breathingWave(timeSeconds, phase, rate) {
  const primary = Math.sin(timeSeconds * TAU * rate + phase)
  const drift = Math.sin(timeSeconds * TAU * rate * 0.41 + phase * 0.63 + 1.07)
  const secondary = Math.sin(timeSeconds * TAU * rate * 1.47 + phase * 1.29 - 0.62)
  return clamp(0.5 + primary * 0.25 + drift * 0.16 + secondary * 0.045)
}

function cancelState(card, { removeCanvas = true, keepAttribute = false } = {}) {
  const state = states.get(card)
  if (state) activeStates.delete(state)
  states.delete(card)
  if (!keepAttribute) card?.removeAttribute(HANDOFF_ATTR)
  if (removeCanvas) card?.querySelector(`.${CANVAS_CLASS}`)?.remove()
  return state || null
}

function renderState(state, now, pageMoves = false) {
  const { card, canvas, ctx, grid } = state
  if (!card.isConnected || !canvas.isConnected) {
    cancelState(card)
    return
  }
  const quality = Math.max(0.55, Math.min(1, window.__RED_RENDER_KERNEL__?.quality || 1))
  // Dots that go with the page have to be drawn whenever it moves.
  if (!pageMoves && state.lastDraw && now - state.lastDraw < TARGET_FRAME_MS / quality - FRAME_SLACK_MS) return
  state.lastDraw = now

  const elapsed = now - state.startTime
  const raw = clamp(elapsed / Math.max(1, state.duration))
  const eased = 1 - Math.pow(1 - raw, 1.42)
  state.coverage = state.fromCoverage + (state.toCoverage - state.fromCoverage) * eased
  const coverage = clamp(state.coverage)
  const { fields, order } = grid
  const step = Math.floor(now / NOISE_STEP_MS)
  if (fields.step !== step) {
    fields.step = step
    fields.epoch += 1
  }
  const timeSeconds = (step * NOISE_STEP_MS) / 1000
  const data = state.framePixels
  const frame = state.frameWords
  // Towards the dots of the place the card has now, also while the page moves.
  const dots = state.direction === "in" ? dotsAtPlace(card, now) : null
  const words = dots?.cols === grid.cols && dots.rows === grid.rows ? dots.words : grid.words

  const softness = 0.092
  const breatheAmount = 0.045 + SIGNAL_FLICKER * 0.035
  // At or below `there` a cell is covered, from `open` on it is not yet.
  const there = (coverage - softness - 0.035) / 0.93
  const open = (coverage + softness - 0.035) / 0.93
  for (let index = 0; index < grid.count; index += 1) {
    const place = order[index]
    if (place >= open) {
      frame[index] = 0
      continue
    }
    frame[index] = words[index]
    if (place <= there) continue
    let alpha = smooth01((coverage - 0.035 - place * 0.93 + softness) / (softness * 2))
    const transitionBand = 4 * alpha * (1 - alpha)
    if (transitionBand > 0.001) {
      if (fields.stamp[index] !== fields.epoch) {
        fields.stamp[index] = fields.epoch
        fields.wave[index] = breathingWave(timeSeconds, fields.phase[index], fields.rate[index])
      }
      alpha = clamp(alpha + (fields.wave[index] - 0.5) * 2 * breatheAmount * transitionBand)
    }
    data[index * 4 + 3] = Math.round(255 * alpha)
  }

  ctx.putImageData(state.imageData, 0, 0)
  if (raw < 1) return

  activeStates.delete(state)
  states.delete(card)
  state.coverage = state.toCoverage

  if (state.direction === "in") {
    card.removeAttribute(HANDOFF_ATTR)
    requestAnimationFrame(() => {
      if (canvas.isConnected) canvas.remove()
      window.dispatchEvent(new CustomEvent("red:binary-handoff-complete", { detail: { card, direction: "in" } }))
    })
  } else {
    card.removeAttribute(HANDOFF_ATTR)
    canvas.remove()
    window.dispatchEvent(new CustomEvent("red:binary-handoff-complete", { detail: { card, direction: "out" } }))
  }
}

function animationLoop(now) {
  animationFrame = 0
  // In a frame of a scroll they are drawn after the header and the bar have moved.
  if (!window.__RED_SCROLL_FRAME__?.pending) for (const state of [...activeStates]) renderState(state, now)
  if (activeStates.size) animationFrame = requestAnimationFrame(animationLoop)
}

window.__RED_SCROLL_FRAME__?.subscribe?.(({ now }) => {
  for (const state of [...activeStates]) renderState(state, now, true)
}, { priority: 25 })

function scheduleLoop() {
  if (!animationFrame && activeStates.size) animationFrame = requestAnimationFrame(animationLoop)
}

function startHandoff(card, direction, finalCanvas) {
  if (!card?.isConnected || !nearViewport(card) || prefersReducedMotion()) {
    card?.removeAttribute(HANDOFF_ATTR)
    return false
  }
  const grid = buildGrid(card, finalCanvas)
  if (!grid) return false

  const previous = states.get(card)
  const fromCoverage = previous?.coverage ?? (direction === "in" ? 0 : 1)
  if (previous) activeStates.delete(previous)

  const canvas = ensureCanvas(card, grid.cols, grid.rows)
  const ctx = canvas?.getContext("2d", { alpha: true })
  if (!canvas || !ctx) return false
  ctx.imageSmoothingEnabled = false

  const framePixels = new Uint8ClampedArray(grid.count * 4)
  const state = {
    card,
    direction,
    canvas,
    ctx,
    grid,
    framePixels,
    frameWords: new Uint32Array(framePixels.buffer),
    imageData: new ImageData(framePixels, grid.cols, grid.rows),
    fromCoverage,
    toCoverage: direction === "in" ? 1 : 0,
    coverage: fromCoverage,
    duration: direction === "in" ? IN_DURATION_MS : OUT_DURATION_MS,
    startTime: performance.now(),
    lastDraw: 0,
  }
  card.setAttribute(HANDOFF_ATTR, direction)
  states.set(card, state)
  activeStates.add(state)
  renderState(state, state.startTime)
  scheduleLoop()
  return true
}

function finalCanvasFor(card) {
  return card?.querySelector(".dither-preview-canvas") || null
}

function clearPending(card) {
  const ticket = pending.get(card)
  if (ticket?.timer) clearTimeout(ticket.timer)
  pending.delete(card)
}

function waitForBinary(card, direction, startedAt = performance.now()) {
  clearPending(card)
  if (!card?.isConnected) return

  if (direction === "out") {
    const finalCanvas = finalCanvasFor(card)
    if (finalCanvas?.width > 1 && finalCanvas.height > 1) {
      startHandoff(card, direction, finalCanvas)
      return
    }
    card.removeAttribute(HANDOFF_ATTR)
    return
  }

  card.setAttribute(HANDOFF_ATTR, "in-pending")
  const attempt = () => {
    if (!card.isConnected || !card.classList.contains("is-filter-muted")) {
      clearPending(card)
      card.removeAttribute(HANDOFF_ATTR)
      return
    }
    const finalCanvas = finalCanvasFor(card)
    if (
      finalCanvas?.dataset.active === "true" &&
      finalCanvas.width > 1 &&
      finalCanvas.height > 1 &&
      // One motion at a time: a booklet that is still closing on it (print-card.js),
      // or the snow its picture comes in with, first.
      !card.hasAttribute("data-booklet-live") &&
      card.getAttribute("data-active-color-motion") !== "true"
    ) {
      clearPending(card)
      startHandoff(card, "in", finalCanvas)
      return
    }
    // However long its dots take: until they lie over it, the picture that can be
    // seen stays.
    const late = performance.now() - startedAt >= MAX_WAIT_MS
    if (late && !nearViewport(card)) {
      clearPending(card)
      card.removeAttribute(HANDOFF_ATTR)
      return
    }
    const timer = window.setTimeout(attempt, late ? 200 : 54)
    pending.set(card, { direction, timer })
  }
  attempt()
}

function handleMutedChange(card, oldClassName) {
  if (!(card instanceof Element) || !card.classList.contains("project-card")) return
  const wasMuted = String(oldClassName || "").split(/\s+/).includes("is-filter-muted")
  const isMuted = card.classList.contains("is-filter-muted")
  if (wasMuted === isMuted) return

  // It comes home among dots, as dots (main.js, bringHomeAsDots): no picture has to give way.
  if (isMuted && card.hasAttribute("data-dots-come-home")) {
    clearPending(card)
    cancelState(card)
    return
  }

  // In colour already, or on the way there or back: no dots have to dissolve
  // over it, whether it has become the bar or its project has closed.
  if (!isMuted && window.__RED_ACTIVE_COLOR_SNOW__?.keepColour?.(card)) {
    clearPending(card)
    cancelState(card)
    return
  }

  // A category entry already reveals the incoming cards with Fine Signal
  // snow. An unmute "out" handoff here would hide that snow and flash the
  // stale binary plate first, so the list appeared to refresh twice.
  if (!isMuted && card.closest(".catalog")?.dataset.filterPhase === "entering") {
    clearPending(card)
    cancelState(card)
    return
  }

  const previous = states.get(card)
  if (previous) {
    const finalCanvas = finalCanvasFor(card)
    if (finalCanvas?.width > 1 && finalCanvas.height > 1) {
      startHandoff(card, isMuted ? "in" : "out", finalCanvas)
      return
    }
  }
  waitForBinary(card, isMuted ? "in" : "out")
}

function bindCatalog(nextCatalog) {
  if (catalog === nextCatalog && catalogObserver) return
  catalogObserver?.disconnect()
  catalogObserver = null
  catalog = nextCatalog || null
  if (!catalog || !("MutationObserver" in window)) return

  catalogObserver = new MutationObserver((mutations) => {
    const changedCards = new Map()
    for (const mutation of mutations) {
      if (mutation.type !== "attributes" || mutation.attributeName !== "class") continue
      if (!changedCards.has(mutation.target)) {
        changedCards.set(mutation.target, mutation.oldValue)
      }
    }
    for (const [card, oldClassName] of changedCards) {
      handleMutedChange(card, oldClassName)
    }
  })
  catalogObserver.observe(catalog, {
    subtree: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: ["class"],
  })
}

function boot() {
  ensureStyles()
  const app = document.querySelector("#app")
  bindCatalog(document.querySelector(".catalog"))
  if (!app || !("MutationObserver" in window)) return
  appObserver?.disconnect()
  appObserver = new MutationObserver(() => bindCatalog(document.querySelector(".catalog")))
  appObserver.observe(app, { childList: true, subtree: false })
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true })
} else {
  boot()
}

window.__RED_BINARY_PIXEL_HANDOFF__ = {
  enabled: true,
  preset: "fine-signal",
  play(card, direction = "in") {
    const finalCanvas = finalCanvasFor(card)
    if (!finalCanvas) return false
    return startHandoff(card, direction, finalCanvas)
  },
  cancel(card) {
    clearPending(card)
    cancelState(card)
  },
  /** The noise of a grid, before the first card needs it. */
  prepare: noiseFields,
}
