export const BINARY_SURFACE_GRID_DEFAULTS = Object.freeze({
  referenceWidth: 604,
  minColumns: 176,
  maxColumns: 384,
  columnStep: 4,
  widthBucketPx: 16,
  scaleExponent: 0.58,
  minCellPx: 1.95,
  maxCellPx: 3.6,
  maxGridCells: 86000,
})

export const BINARY_DITHER_MODES = new Set([
  "bayer",
  "blue",
  "atkinson",
  "floyd",
])

export const BINARY_MOTION_DEFAULTS = Object.freeze({
  durationMs: 420,
  softness: 0.095,
  seed: 41,
  clusterSize: 3,
  clusterMix: 0.16,
})

const BINARY_ORDER_CACHE_LIMIT = 24
const binaryOrderCache = new Map()

let paperCacheKey = ""
let paperCacheValue = [248, 247, 245, 255]
let inkCacheKey = ""
let inkCacheValue = [69, 69, 69, 255]

export const clamp01 = (value) => Math.min(1, Math.max(0, value))

export function smooth01(value) {
  const t = clamp01(value)
  return t * t * (3 - 2 * t)
}

export function isBinaryDitherMode(mode) {
  return BINARY_DITHER_MODES.has(String(mode || ""))
}

function parseAspectRatio(value) {
  const match = String(value || "").match(/([0-9]*\.?[0-9]+)\s*\/\s*([0-9]*\.?[0-9]+)/)
  if (!match) return null
  const width = Number(match[1])
  const height = Number(match[2])
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null
  return width / height
}

function finiteNumber(value, fallback) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function roundToStep(value, step, mode = "round") {
  const safeStep = Math.max(1, Math.round(step))
  if (mode === "floor") return Math.max(safeStep, Math.floor(value / safeStep) * safeStep)
  if (mode === "ceil") return Math.max(safeStep, Math.ceil(value / safeStep) * safeStep)
  return Math.max(safeStep, Math.round(value / safeStep) * safeStep)
}

function resolveGridContract(config) {
  const defaults = BINARY_SURFACE_GRID_DEFAULTS
  const minColumns = Math.max(1, Math.round(finiteNumber(config?.adaptiveMinColumns, defaults.minColumns)))
  const minCellPx = Math.max(0.5, finiteNumber(config?.adaptiveMinCellPx, defaults.minCellPx))
  return {
    adaptive: config?.adaptiveColumns !== false,
    referenceWidth: Math.max(1, finiteNumber(config?.adaptiveReferenceWidth, defaults.referenceWidth)),
    minColumns,
    maxColumns: Math.max(minColumns, Math.round(finiteNumber(config?.adaptiveMaxColumns, defaults.maxColumns))),
    columnStep: Math.max(1, Math.round(finiteNumber(config?.adaptiveColumnStep, defaults.columnStep))),
    widthBucketPx: Math.max(1, finiteNumber(config?.adaptiveWidthBucketPx, defaults.widthBucketPx)),
    scaleExponent: Math.min(1, Math.max(0, finiteNumber(config?.adaptiveScaleExponent, defaults.scaleExponent))),
    minCellPx,
    maxCellPx: Math.max(minCellPx, finiteNumber(config?.adaptiveMaxCellPx, defaults.maxCellPx)),
    maxGridCells: Math.max(1, Math.round(finiteNumber(config?.adaptiveMaxGridCells, defaults.maxGridCells))),
  }
}

function mediaAspectRatio(media) {
  if (!media) return 16 / 9
  let ratio = null
  try {
    ratio = parseAspectRatio(getComputedStyle(media).aspectRatio)
  } catch {}
  if (ratio) return ratio

  const rect = media.getBoundingClientRect?.()
  const width = Math.max(1, Number(rect?.width) || 1)
  const height = Math.max(1, Number(rect?.height) || 1)
  return width / height
}

// The card beside an open project has no box as long as that is open. It comes back
// as wide as the other cards are, and its dots are made for that: made for the width
// all cards are drawn for, they were printed anew as soon as it was there.
function widthOfTheOthers(media) {
  for (const other of media.closest?.(".catalog")?.querySelectorAll(".project-card:not(.is-project-preview) .project-media") || []) {
    const { width } = other.getBoundingClientRect()
    if (width) return width
  }
  return 0
}

function mediaCssWidth(media, fallbackWidth) {
  if (!media) return fallbackWidth
  const rect = media.getBoundingClientRect?.()
  return Math.max(1, Number(rect?.width) || widthOfTheOthers(media) || fallbackWidth)
}

export function constrainBinaryGridSize(cols, rows, config = {}) {
  const contract = resolveGridContract(config)
  const step = contract.columnStep
  cols = Math.max(1, Math.round(cols))
  rows = Math.max(1, Math.round(rows))
  const aspect = cols / rows

  if (cols >= step) cols = roundToStep(cols, step)
  rows = Math.max(1, Math.round(cols / Math.max(0.0001, aspect)))

  if (cols * rows <= contract.maxGridCells) return { cols, rows }

  const maxColsForAspect = Math.sqrt(contract.maxGridCells * Math.max(0.0001, aspect))
  cols = roundToStep(maxColsForAspect, step, "floor")
  rows = Math.max(1, Math.round(cols / Math.max(0.0001, aspect)))

  while (cols > step && cols * rows > contract.maxGridCells) {
    cols -= step
    rows = Math.max(1, Math.round(cols / Math.max(0.0001, aspect)))
  }

  return { cols, rows }
}

// `width`: for a card that is going to be so wide.
export function resolveBinarySurfaceGrid(media, config = {}, width = 0) {
  const contract = resolveGridContract(config)
  const baseColumns = Math.max(1, Math.round(Number(config?.columns) || 240))
  const aspect = mediaAspectRatio(media)
  const cssWidth = width || mediaCssWidth(media, contract.referenceWidth)
  const bucketWidth = contract.adaptive
    ? Math.max(1, Math.round(cssWidth / contract.widthBucketPx) * contract.widthBucketPx)
    : cssWidth

  let cols = baseColumns
  if (contract.adaptive) {
    const baseCellPx = contract.referenceWidth / baseColumns
    const cellExponent = 1 - contract.scaleExponent
    const targetCellPx = Math.min(
      Math.max(
        baseCellPx * Math.pow(bucketWidth / contract.referenceWidth, cellExponent),
        contract.minCellPx,
      ),
      contract.maxCellPx,
    )
    const lowerFromMaxCell = bucketWidth / contract.maxCellPx
    const upperFromMinCell = bucketWidth / contract.minCellPx
    cols = Math.max(bucketWidth / targetCellPx, lowerFromMaxCell)
    cols = Math.min(cols, upperFromMinCell)
    cols = Math.min(Math.max(cols, contract.minColumns), contract.maxColumns)
    cols = roundToStep(cols, contract.columnStep)
  }

  const constrained = constrainBinaryGridSize(
    cols,
    cols / Math.max(0.0001, aspect),
    config,
  )

  return {
    ...constrained,
    cssWidth,
    cssHeight: media
      ? Math.max(1, Number(media.getBoundingClientRect?.()?.height) || cssWidth / aspect)
      : contract.referenceWidth / aspect,
    cellPx: cssWidth / constrained.cols,
    widthBucket: bucketWidth,
    columnStep: contract.columnStep,
    adaptive: contract.adaptive,
  }
}

export function logicalGridForMedia(media, config, width = 0) {
  const { cols, rows } = resolveBinarySurfaceGrid(media, config, width)
  return { cols, rows }
}

export function logicalGridFromCanvas(canvas) {
  const cols = Number(canvas?.dataset?.ditherColumns)
  const rows = Number(canvas?.dataset?.ditherRows)
  if (!Number.isFinite(cols) || cols <= 0 || !Number.isFinite(rows) || rows <= 0) return null
  return { cols: Math.round(cols), rows: Math.round(rows) }
}

// How a picture stands in its box. The number of cells does not tell: up to 700px
// a picture is shown whole, above that it fills its card, and a card has 220 x 124
// cells at 542px as well as at 1440px.
export function picturePlacement(img, style = getComputedStyle(img)) {
  return [
    style.objectFit || "fill",
    style.objectPosition || "50% 50%",
    style.getPropertyValue("--image-scale").trim() || "1",
  ].join("|")
}

export function binaryGridNeedsUpdate(canvas, media, config) {
  if (!canvas || canvas.dataset.active !== "true") return true
  const current = logicalGridFromCanvas(canvas)
  const next = logicalGridForMedia(media, config)
  return !current || current.cols !== next.cols || current.rows !== next.rows
}

function parseColor(css, fallback) {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 1
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) return fallback
  try {
    ctx.fillStyle = css
    ctx.fillRect(0, 0, 1, 1)
    return [...ctx.getImageData(0, 0, 1, 1).data]
  } catch {
    return fallback
  }
}

export function readBinaryColors() {
  const styles = getComputedStyle(document.documentElement)
  const paperValue = styles.getPropertyValue("--paper").trim() || "#f8f7f5"
  const inkValue = styles.getPropertyValue("--ink").trim() || "#454545"

  if (paperValue !== paperCacheKey) {
    paperCacheKey = paperValue
    paperCacheValue = parseColor(paperValue, [248, 247, 245, 255])
  }
  if (inkValue !== inkCacheKey) {
    inkCacheKey = inkValue
    inkCacheValue = parseColor(inkValue, [69, 69, 69, 255])
  }

  return { paper: paperCacheValue, ink: inkCacheValue }
}

function colorDistance(data, offset, rgba) {
  const dr = data[offset] - rgba[0]
  const dg = data[offset + 1] - rgba[1]
  const db = data[offset + 2] - rgba[2]
  return dr * dr + dg * dg + db * db
}

export function binaryBitsFromPixels(data, count, paper, ink) {
  if (!data || data.length < count * 4) return null
  const bits = new Uint8Array(count)
  // Nearly every cell is just the one or the other.
  const words = new Uint32Array(data.buffer, data.byteOffset, count)
  const [paperWord, inkWord] = new Uint32Array(new Uint8ClampedArray([...paper, ...ink]).buffer)
  for (let index = 0; index < count; index += 1) {
    const word = words[index]
    if (word === paperWord) continue
    if (word === inkWord) bits[index] = 1
    else {
      const offset = index * 4
      bits[index] = colorDistance(data, offset, ink) <= colorDistance(data, offset, paper) ? 1 : 0
    }
  }
  return bits
}

export function sampleBinaryCanvas(sourceCanvas, cols, rows, paper, ink) {
  if (!sourceCanvas || cols < 1 || rows < 1) return null
  const picture = keptPixels(sourceCanvas, cols, rows)
  if (picture) return binaryBitsFromPixels(picture.data, cols * rows, paper, ink)
  const sample = document.createElement("canvas")
  sample.width = cols
  sample.height = rows
  const ctx = sample.getContext("2d", { willReadFrequently: true })
  if (!ctx) return null
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = `rgba(${paper[0]}, ${paper[1]}, ${paper[2]}, 1)`
  ctx.fillRect(0, 0, cols, rows)

  try {
    ctx.drawImage(sourceCanvas, 0, 0, cols, rows)
    const data = ctx.getImageData(0, 0, cols, rows).data
    return binaryBitsFromPixels(data, cols * rows, paper, ink)
  } catch {
    return null
  }
}

export function binaryBitsEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) return false
  }
  return true
}

export function writeBinaryPixel(data, offset, bit, paper, ink) {
  const rgba = bit ? ink : paper
  data[offset] = rgba[0]
  data[offset + 1] = rgba[1]
  data[offset + 2] = rgba[2]
  data[offset + 3] = 255
}

export function drawBinaryBits(ctx, imageData, framePixels, bits, paper, ink) {
  const words = new Uint32Array(framePixels.buffer, framePixels.byteOffset, bits.length)
  const [inkWord, paperWord] = new Uint32Array(new Uint8ClampedArray([...ink.slice(0, 3), 255, ...paper.slice(0, 3), 255]).buffer)
  for (let index = 0; index < bits.length; index += 1) words[index] = bits[index] ? inkWord : paperWord
  ctx.putImageData(imageData, 0, 0)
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

export function hash01(seed, a = 0, b = 0, c = 0) {
  return hash32(
    (seed | 0) ^
    Math.imul((a | 0) + 1, 73856093) ^
    Math.imul((b | 0) + 1, 19349663) ^
    Math.imul((c | 0) + 1, 83492791),
  ) / 4294967295
}

export function buildBinaryOrder(cols, rows, seed = BINARY_MOTION_DEFAULTS.seed) {
  const safeCols = Math.max(1, Math.round(cols))
  const safeRows = Math.max(1, Math.round(rows))
  const safeSeed = Math.round(seed) | 0
  const clusterSize = Math.max(1, Math.round(BINARY_MOTION_DEFAULTS.clusterSize))
  const clusterMix = clamp01(BINARY_MOTION_DEFAULTS.clusterMix)
  const cacheKey = `${safeCols}x${safeRows}:${safeSeed}:${clusterSize}:${clusterMix}`
  const cached = binaryOrderCache.get(cacheKey)
  if (cached) {
    binaryOrderCache.delete(cacheKey)
    binaryOrderCache.set(cacheKey, cached)
    return cached
  }

  const order = new Float32Array(safeCols * safeRows)
  for (let row = 0; row < safeRows; row += 1) {
    for (let col = 0; col < safeCols; col += 1) {
      const local = hash01(safeSeed, col, row, 17)
      const cluster = hash01(
        safeSeed,
        Math.floor(col / clusterSize),
        Math.floor(row / clusterSize),
        31,
      )
      order[row * safeCols + col] = local * (1 - clusterMix) + cluster * clusterMix
    }
  }

  binaryOrderCache.set(cacheKey, order)
  while (binaryOrderCache.size > BINARY_ORDER_CACHE_LIMIT) {
    binaryOrderCache.delete(binaryOrderCache.keys().next().value)
  }

  return order
}

// The picture a small canvas was last painted with, kept by the one who paints it.
// Whoever wants to know what the canvas shows need not ask it: that waits for the
// graphics process, and in Safari until it has done everything it was given.
const keptPictures = new WeakMap()

export function keepPixels(canvas, picture) {
  keptPictures.set(canvas, picture)
}

export function keptPixels(canvas, cols, rows) {
  const picture = keptPictures.get(canvas)
  return picture?.width === cols && picture.height === rows && canvas.width === cols && canvas.height === rows ? picture : null
}

// Safari draws nothing of a picture that has come but is still being decoded, and does
// not say so. Whoever looked at one just then found an empty sheet and kept it: a card
// without dots, colours that were all paper, a card without its ground. So it is asked
// whether the picture was there, and if not, it is looked at again once it is decoded.
const MOST_LOOKS = 6
const looks = new WeakMap()
const looksAt = (img) => {
  const look = looks.get(img)
  return look?.src === img.currentSrc ? look : null
}

/**
 * Whether `draw` has left the picture on `ctx`. `data` is what was read from there. Only
 * if all of it is the ground the picture was drawn on, it is drawn once more on nothing.
 * One that is still empty after a few looks is taken as it is.
 */
export function pictureIsThere(img, ctx, data, draw) {
  const words = new Uint32Array(data.buffer, data.byteOffset, data.length >> 2)
  for (let index = 1; index < words.length; index += 1) if (words[index] !== words[0]) return true
  if (looksAt(img)?.count >= MOST_LOOKS) return true
  const { width, height } = ctx.canvas
  ctx.clearRect(0, 0, width, height)
  draw()
  const drawn = ctx.getImageData(0, 0, width, height).data
  for (let index = 3; index < drawn.length; index += 4) if (drawn[index]) return true
  return false
}

/** Calls `again` as soon as a picture that was not there may be, a few times at most. */
export function whenPictureIsThere(img, again) {
  const look = looksAt(img) || { src: img.currentSrc, count: 0, waiting: null }
  looks.set(img, look)
  if (look.waiting) {
    look.waiting.add(again)
    return
  }
  if (look.count >= MOST_LOOKS) return
  look.count += 1
  const waiting = (look.waiting = new Set([again]))
  const tell = () => window.setTimeout(() => {
    look.waiting = null
    for (const one of waiting) one()
  }, look.count * 16)
  if (img.decode) img.decode().then(tell, tell)
  else tell()
}

window.__RED_BINARY_SURFACE__ = Object.freeze({
  version: 3,
  defaults: BINARY_SURFACE_GRID_DEFAULTS,
  resolveGrid: resolveBinarySurfaceGrid,
  constrainGrid: constrainBinaryGridSize,
  gridForMedia: logicalGridForMedia,
  gridFromCanvas: logicalGridFromCanvas,
  gridNeedsUpdate: binaryGridNeedsUpdate,
  motionDefaults: BINARY_MOTION_DEFAULTS,
  get orderCacheSize() {
    return binaryOrderCache.size
  },
})
