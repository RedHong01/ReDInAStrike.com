import {
  BINARY_MOTION_DEFAULTS,
  buildBinaryOrder,
  drawBinaryBits,
  hash01,
  logicalGridForMedia,
  picturePlacement,
  readBinaryColors,
  sampleBinaryCanvas,
  smooth01,
} from "./binary-surface-core.js?v=20260905-perf1"

const STYLE_ID = "red-dither-resize-snow-style"
const STYLE_VERSION = "3"
export const DITHER_RESIZE_SNOW_CLASS = "dither-resize-snow-canvas"
export const DITHER_RESIZE_MOTION_ATTRIBUTE = "data-dither-resize-motion"

const TARGET_FRAME_MS = 1000 / 60
// A 60 Hz screen does not tick at exactly 16.67 ms.
const FRAME_SLACK_MS = 4
const VIEWPORT_MARGIN = 180
const RESIZE_DURATION_MS = BINARY_MOTION_DEFAULTS.durationMs
const INITIAL_DURATION_MS = 560
// Share of a card's final ink cells the category-enter reveal starts from:
// the same sparse residue the category exit rests on (~3-4% of the card).
const CATEGORY_ENTER_RESIDUE_INK = 0.08
const RESIZE_SOFTNESS = BINARY_MOTION_DEFAULTS.softness
// The order in which the cells turn, in so many steps.
const ORDER_STEPS = 256

const resizeStates = new WeakMap()
const stepsOfOrders = new WeakMap()
const activeStates = new Set()
let animationFrame = 0

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value))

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
  // Between the plate and the dissolve (reveal-motion.js): this motion is from
  // plate to plate, and what a card's place takes away lies over it all along.
  style.textContent = `
    .${DITHER_RESIZE_SNOW_CLASS} {
      position: absolute;
      inset: 0;
      z-index: 7 !important;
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
      .${DITHER_RESIZE_SNOW_CLASS} { display: none !important; }
    }
  `
}

function cardNearViewport(card) {
  const rect = card?.getBoundingClientRect?.()
  if (!rect) return false
  const viewportHeight = Math.max(
    window.innerHeight || 0,
    document.documentElement.clientHeight || 0,
  )
  return rect.bottom >= -VIEWPORT_MARGIN && rect.top <= viewportHeight + VIEWPORT_MARGIN
}

function gridForMedia(media, config) {
  const grid = logicalGridForMedia(media, config)
  const rect = media.getBoundingClientRect()
  return {
    ...grid,
    cssWidth: Math.max(1, Math.round(rect.width)),
    cssHeight: Math.max(1, Math.round(rect.height)),
  }
}

function imageSource(img) {
  return img?.currentSrc || img?.src || ""
}

function canTransitionFromCurrentCanvas(img, canvas, grid, config, force) {
  if (force) return true
  if (canvas.dataset.active !== "true") return false
  if (canvas.dataset.ditherSource !== imageSource(img)) return false
  if ((canvas.dataset.ditherMode || "native") !== (config?.mode || "native")) return false

  const oldCols = Number(canvas.dataset.ditherColumns)
  const oldRows = Number(canvas.dataset.ditherRows)
  return oldCols !== grid.cols || oldRows !== grid.rows || canvas.dataset.ditherPlacement !== picturePlacement(img)
}

function ensureCanvas(card, cols, rows) {
  const media = card?.querySelector(".project-media")
  if (!media) return null
  let canvas = media.querySelector(`:scope > .${DITHER_RESIZE_SNOW_CLASS}`)
  if (!canvas) {
    canvas = document.createElement("canvas")
    canvas.className = DITHER_RESIZE_SNOW_CLASS
    canvas.setAttribute("aria-hidden", "true")
    media.appendChild(canvas)
  }
  if (canvas.width !== cols) canvas.width = cols
  if (canvas.height !== rows) canvas.height = rows
  return canvas
}

// The cells of a grid step by step in the order in which they turn. (An order is made
// once per grid, binary-surface-core.js.)
function stepsOf(order) {
  const cached = stepsOfOrders.get(order)
  if (cached) return cached
  const stepAt = (cell) => Math.min(ORDER_STEPS - 1, Math.floor(order[cell] * ORDER_STEPS))
  const offsets = new Uint32Array(ORDER_STEPS + 1)
  const lowest = new Float64Array(ORDER_STEPS).fill(2)
  const highest = new Float64Array(ORDER_STEPS).fill(-1)
  for (let cell = 0; cell < order.length; cell += 1) {
    const step = stepAt(cell)
    offsets[step + 1] += 1
    lowest[step] = Math.min(lowest[step], order[cell])
    highest[step] = Math.max(highest[step], order[cell])
  }
  for (let step = 0; step < ORDER_STEPS; step += 1) offsets[step + 1] += offsets[step]
  const cursors = offsets.slice()
  const cells = new Uint32Array(order.length)
  for (let cell = 0; cell < order.length; cell += 1) cells[cursors[stepAt(cell)]++] = cell
  const steps = { cells, offsets, lowest, highest }
  stepsOfOrders.set(order, steps)
  return steps
}

// Those of them that turn on this card.
function changedCells(oldBits, newBits, order) {
  const { cells, offsets, lowest, highest } = stepsOf(order)
  const changed = new Uint32Array(cells.length)
  const from = new Uint32Array(ORDER_STEPS + 1)
  let count = 0
  for (let step = 0; step < ORDER_STEPS; step += 1) {
    for (let at = offsets[step]; at < offsets[step + 1]; at += 1) {
      const cell = cells[at]
      if (oldBits[cell] !== newBits[cell]) changed[count++] = cell
    }
    from[step + 1] = count
  }
  return { cells: changed.subarray(0, count), from, lowest, highest }
}

// How far a cell with this place in the order has got: 0 before its turn, 1 after it.
const turnAt = (progress, order) => {
  const threshold = 0.035 + order * 0.93
  return (progress - threshold + RESIZE_SOFTNESS) / (RESIZE_SOFTNESS * 2)
}

// The last frame is the plate that lies under it.
function finishState(state) {
  activeStates.delete(state)
  resizeStates.delete(state.card)
  state.canvas.remove()
  state.card.removeAttribute(DITHER_RESIZE_MOTION_ATTRIBUTE)
}

function cancelState(card, remove = true) {
  const state = resizeStates.get(card)
  if (state) activeStates.delete(state)
  resizeStates.delete(card)
  const canvas = card?.querySelector(`.${DITHER_RESIZE_SNOW_CLASS}`)
  if (canvas && remove) canvas.remove()
  card?.removeAttribute(DITHER_RESIZE_MOTION_ATTRIBUTE)
}

export function cancelDitherResizeSnow(card, options = {}) {
  cancelState(card, options.remove !== false)
}

export function prepareDitherResizeSnow(card, config, options = {}) {
  ensureStyles()
  if (prefersReducedMotion() || !cardNearViewport(card)) return null
  if (card?.getAttribute?.("data-active-color-motion") === "true") return null
  if (card?.classList?.contains("is-muted-restore-intent")) return null

  const media = card?.querySelector(".project-media")
  const img = media?.querySelector("img")
  const sourceCanvas = media?.querySelector('.dither-preview-canvas[data-active="true"]')
  if (!media || !img?.complete || !img.naturalWidth || !sourceCanvas) return null
  if (sourceCanvas.width < 2 || sourceCanvas.height < 2) return null

  const grid = gridForMedia(media, config)
  if (!canTransitionFromCurrentCanvas(
    img,
    sourceCanvas,
    grid,
    config,
    options.force === true,
  )) return null

  const { paper, ink } = readBinaryColors()
  const oldBits = sampleBinaryCanvas(sourceCanvas, grid.cols, grid.rows, paper, ink)
  if (!oldBits) return null

  cancelState(card)
  const canvas = ensureCanvas(card, grid.cols, grid.rows)
  const ctx = canvas?.getContext("2d", { alpha: true })
  if (!canvas || !ctx) return null

  ctx.imageSmoothingEnabled = false
  canvas.style.transition = "none"
  canvas.style.opacity = "1"
  canvas.style.visibility = "visible"
  card.setAttribute(DITHER_RESIZE_MOTION_ATTRIBUTE, "true")

  const framePixels = new Uint8ClampedArray(oldBits.length * 4)
  const imageData = new ImageData(framePixels, grid.cols, grid.rows)
  drawBinaryBits(ctx, imageData, framePixels, oldBits, paper, ink)

  return {
    card,
    canvas,
    ctx,
    cols: grid.cols,
    rows: grid.rows,
    oldBits,
    paper,
    ink,
    config,
    framePixels,
    imageData,
    reason: options.reason || "resize",
    durationMs: Number(options.durationMs) || RESIZE_DURATION_MS,
  }
}

export function prepareDitherInitialSnow(card, config, options = {}) {
  ensureStyles()
  if (prefersReducedMotion() || !cardNearViewport(card)) return null
  if (card?.getAttribute?.("data-active-color-motion") === "true") return null
  if (card?.classList?.contains("is-muted-restore-intent")) return null

  const media = card?.querySelector(".project-media")
  const img = media?.querySelector("img")
  const sourceCanvas = media?.querySelector('.dither-preview-canvas[data-active="true"]')
  if (!media || !img?.complete || !img.naturalWidth) return null
  if (sourceCanvas && options.force !== true) return null

  const grid = gridForMedia(media, config)
  const { paper, ink } = readBinaryColors()
  const oldBits = new Uint8Array(grid.cols * grid.rows)

  cancelState(card)
  const canvas = ensureCanvas(card, grid.cols, grid.rows)
  const ctx = canvas?.getContext("2d", { alpha: true })
  if (!canvas || !ctx) return null

  ctx.imageSmoothingEnabled = false
  canvas.style.transition = "none"
  canvas.style.opacity = "1"
  canvas.style.visibility = "visible"
  card.setAttribute(DITHER_RESIZE_MOTION_ATTRIBUTE, "true")

  const framePixels = new Uint8ClampedArray(oldBits.length * 4)
  const imageData = new ImageData(framePixels, grid.cols, grid.rows)
  drawBinaryBits(ctx, imageData, framePixels, oldBits, paper, ink)

  return {
    card,
    canvas,
    ctx,
    cols: grid.cols,
    rows: grid.rows,
    oldBits,
    paper,
    ink,
    config,
    framePixels,
    imageData,
    reason: options.reason || "initial",
    durationMs: Number(options.durationMs) || INITIAL_DURATION_MS,
  }
}

function drawState(state, now) {
  const { card, canvas, ctx, cols, oldBits, newBits, order, imageData, startTime, seed, changed } = state

  if (!card.isConnected || !canvas.isConnected) {
    cancelState(card)
    return
  }
  const quality = Math.max(0.55, Math.min(1, window.__RED_RENDER_KERNEL__?.quality || 1))
  if (state.lastDraw && now - state.lastDraw < TARGET_FRAME_MS / quality - FRAME_SLACK_MS) return
  state.lastDraw = now

  const raw = clamp((now - startTime) / Math.max(1, state.durationMs || RESIZE_DURATION_MS))
  const progress = smooth01(raw)
  const frameTick = Math.floor(now / 46)
  const { words, inkWord, paperWord } = state
  const { cells, from, lowest, highest } = changed

  // The front goes through the order and never back. What it has not reached is as it
  // was, what it has left behind has been painted for good: only the cells it stands on
  // are asked, one by one.
  for (let step = state.turned; step < ORDER_STEPS; step += 1) {
    if (from[step] === from[step + 1]) {
      if (step === state.turned) state.turned += 1
      continue
    }
    if (turnAt(progress, lowest[step]) <= 0) break
    if (turnAt(progress, highest[step]) >= 1) {
      for (let at = from[step]; at < from[step + 1]; at += 1) words[cells[at]] = newBits[cells[at]] ? inkWord : paperWord
      if (step === state.turned) state.turned += 1
      continue
    }
    for (let at = from[step]; at < from[step + 1]; at += 1) {
      const cell = cells[at]
      const local = smooth01(turnAt(progress, order[cell]))
      const turns = local >= 0.999 || (
        local > 0.001 &&
        hash01(seed, cell % cols, Math.floor(cell / cols), 9000 + frameTick) < local
      )
      words[cell] = (turns ? newBits : oldBits)[cell] ? inkWord : paperWord
    }
  }

  ctx.putImageData(imageData, 0, 0)

  if (raw >= 1) {
    finishState(state)
  }
}

function animationLoop(now) {
  animationFrame = 0
  // drawState only removes finished/cancelled entries; iterate the Set
  // directly to avoid allocating a snapshot on every animation frame.
  for (const state of activeStates) drawState(state, now)
  if (activeStates.size) animationFrame = requestAnimationFrame(animationLoop)
}

function scheduleAnimationLoop() {
  if (!animationFrame && activeStates.size) animationFrame = requestAnimationFrame(animationLoop)
}

export function playPreparedDitherResizeSnow(prepared) {
  if (!prepared?.card?.isConnected) return false
  const finalCanvas = prepared.card.querySelector('.dither-preview-canvas[data-active="true"]')
  if (!finalCanvas || finalCanvas.width < 2 || finalCanvas.height < 2) {
    cancelState(prepared.card)
    return false
  }

  const newBits = sampleBinaryCanvas(
    finalCanvas,
    prepared.cols,
    prepared.rows,
    prepared.paper,
    prepared.ink,
  )
  if (!newBits) {
    cancelState(prepared.card)
    return false
  }

  // A category entry follows an exit that rests on a sparse residue of each
  // card's ink. Start the reveal from the same density (a fixed share of the
  // card's own final ink cells) instead of empty paper, whose slow first
  // fifth read as a blank beat after the rearrange.
  if (prepared.reason === "category-enter") {
    const residueSeed = BINARY_MOTION_DEFAULTS.seed + prepared.cols * 7 + prepared.rows * 11
    for (let index = 0; index < newBits.length; index += 1) {
      if (!newBits[index]) continue
      const col = index % prepared.cols
      const row = Math.floor(index / prepared.cols)
      if (hash01(residueSeed, col, row, 7000) < CATEGORY_ENTER_RESIDUE_INK) prepared.oldBits[index] = 1
    }
    drawBinaryBits(prepared.ctx, prepared.imageData, prepared.framePixels, prepared.oldBits, prepared.paper, prepared.ink)
  }

  const seed = BINARY_MOTION_DEFAULTS.seed + prepared.cols * 3 + prepared.rows * 5
  const order = buildBinaryOrder(prepared.cols, prepared.rows, seed)
  const colours = new Uint32Array(new Uint8ClampedArray([
    ...prepared.ink.slice(0, 3), 255,
    ...prepared.paper.slice(0, 3), 255,
  ]).buffer)
  const state = {
    ...prepared,
    newBits,
    changed: changedCells(prepared.oldBits, newBits, order),
    turned: 0,
    order,
    words: new Uint32Array(prepared.framePixels.buffer),
    inkWord: colours[0],
    paperWord: colours[1],
    startTime: performance.now(),
    lastDraw: 0,
    seed,
  }

  if (!state.changed.cells.length) {
    resizeStates.set(prepared.card, state)
    finishState(state)
    return true
  }

  resizeStates.set(prepared.card, state)
  activeStates.add(state)
  drawState(state, state.startTime)
  scheduleAnimationLoop()
  return true
}

ensureStyles()

window.__RED_DITHER_RESIZE_SNOW__ = {
  cancel: cancelDitherResizeSnow,
  prepareInitial: prepareDitherInitialSnow,
  prepare: prepareDitherResizeSnow,
  playPrepared: playPreparedDitherResizeSnow,
}
