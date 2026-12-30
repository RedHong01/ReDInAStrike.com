import {
  keepPixels,
  isBinaryDitherMode,
  resolveBinarySurfaceGrid,
  logicalGridForMedia,
  pictureIsThere,
  picturePlacement,
} from "./binary-surface-core.js?v=20260905-perf1"

export const DITHER_MODES = [
  ["native", "Native Dot"],
  ["dot", "Dot Remix"],
  ["bayer", "Bayer 8×8"],
  ["blue", "Blue Noise"],
  ["atkinson", "Atkinson"],
  ["floyd", "Floyd–Steinberg"],
  ["screen", "Screen"],
  ["line", "Line"],
]

export const CONTROL_GROUPS = [
  {
    title: "Sampling",
    description: "How finely the source image is sampled before it becomes paper / ink.",
    controls: [
      { key: "columns", label: "Base columns", min: 48, max: 240, step: 4, decimals: 0 },
    ],
  },
  {
    title: "Tone",
    description: "The shared luminance → ink mapping used by every generated mode.",
    controls: [
      { key: "inkGain", label: "Ink gain", min: 0.5, max: 2, step: 0.01, decimals: 2 },
      { key: "inkBias", label: "Ink bias", min: -0.35, max: 0.35, step: 0.005, decimals: 3 },
      { key: "contrast", label: "Contrast", min: 0.5, max: 2.2, step: 0.01, decimals: 2 },
      { key: "threshold", label: "Threshold", min: 0.2, max: 0.8, step: 0.005, decimals: 3 },
    ],
  },
  {
    title: "Dot / Ordered",
    description: "Geometry for the dot remix and ordered threshold patterns.",
    controls: [
      { key: "dotScale", label: "Dot scale", min: 0.45, max: 1.6, step: 0.01, decimals: 2 },
      { key: "bayerScale", label: "Bayer scale", min: 1, max: 4, step: 1, decimals: 0 },
      { key: "blueScale", label: "Noise scale", min: 0.5, max: 4, step: 0.05, decimals: 2 },
      { key: "blueMix", label: "Blue mix", min: 0, max: 1, step: 0.01, decimals: 2 },
    ],
  },
  {
    title: "Screen",
    description: "Angle and spatial frequency of the monochrome screen pattern.",
    controls: [
      { key: "screenAngle", label: "Angle", min: -90, max: 90, step: 1, decimals: 0, suffix: "°" },
      { key: "screenFrequency", label: "Frequency", min: 1.4, max: 7, step: 0.05, decimals: 2 },
    ],
  },
  {
    title: "Line",
    description: "Shape of each ink mark in the line renderer.",
    controls: [
      { key: "lineAngle", label: "Angle", min: -90, max: 90, step: 1, decimals: 0, suffix: "°" },
      { key: "lineLength", label: "Length", min: 0.3, max: 2, step: 0.01, decimals: 2 },
      { key: "lineWeight", label: "Weight", min: 0.35, max: 2.2, step: 0.01, decimals: 2 },
    ],
  },
]

export const PARAM_META = new Map(
  CONTROL_GROUPS.flatMap((group) => group.controls.map((control) => [control.key, control])),
)

const MODE_IDS = new Set(DITHER_MODES.map(([id]) => id))
// Every project has to be recognisable as dots (Red, 2026-12-22). The published
// curve is right for a picture that has both lights and darks. A white page
// with small grey type fell under its first step and left nothing; a dark
// screenshot lay over its last one and left one even field. So the share of the
// picture that is ink is kept between these two, by moving the curve's ends to
// the lights or the darks the picture really has (toneOf).
const INK_LEAST = 0.15
const INK_MOST = 0.57
// And what is small keeps its edge against what lies round it: so many cells
// far, so strongly. A cell that is like its neighbours belongs to a plain
// ground, and that keeps its tone however dark the thing beside it is.
const DETAIL_RADIUS = 7
const DETAIL_AMOUNT = 0.7
const NEIGHBOUR_RADIUS = 2
const PLAIN_BELOW = 0.05
const TONE_STEPS = 512
const SAMPLE_CACHE_LIMIT = 96
const BINARY_MAP_CACHE_LIMIT = 128
const BAYER_8 = [
  [0, 48, 12, 60, 3, 51, 15, 63],
  [32, 16, 44, 28, 35, 19, 47, 31],
  [8, 56, 4, 52, 11, 59, 7, 55],
  [40, 24, 36, 20, 43, 27, 39, 23],
  [2, 50, 14, 62, 1, 49, 13, 61],
  [34, 18, 46, 30, 33, 17, 45, 29],
  [10, 58, 6, 54, 9, 57, 5, 53],
  [42, 26, 38, 22, 41, 25, 37, 21],
]

let sampleCache = new Map()
let binaryMapCache = new Map()

export function clamp(value, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value))
}

function roundToStep(value, step) {
  if (!Number.isFinite(step) || step <= 0) return value
  const precision = Math.max(0, String(step).split(".")[1]?.length || 0)
  return Number((Math.round(value / step) * step).toFixed(precision))
}

export function sanitizeConfig(input, published) {
  const config = { ...published, ...(input || {}) }
  if (!MODE_IDS.has(config.mode)) config.mode = published.mode
  for (const [key, meta] of PARAM_META) {
    const fallback = published[key]
    const raw = Number(config[key])
    const value = Number.isFinite(raw) ? raw : fallback
    config[key] = roundToStep(clamp(value, meta.min, meta.max), meta.step)
  }
  config.version = 3
  return config
}

export function cloneConfig(config, published) {
  return sanitizeConfig(JSON.parse(JSON.stringify(config)), published)
}

export function configsEqual(a, b, published) {
  return JSON.stringify(sanitizeConfig(a, published)) === JSON.stringify(sanitizeConfig(b, published))
}

export function encodeConfig(config, published) {
  const json = JSON.stringify(sanitizeConfig(config, published))
  const bytes = new TextEncoder().encode(json)
  let binary = ""
  bytes.forEach((byte) => { binary += String.fromCharCode(byte) })
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "")
}

export function decodeConfig(encoded, published) {
  try {
    const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/")
    const padded = base64 + "=".repeat((4 - base64.length % 4) % 4)
    const binary = atob(padded)
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    return sanitizeConfig(JSON.parse(new TextDecoder().decode(bytes)), published)
  } catch {
    return null
  }
}

export function resetSampleCache() {
  sampleCache = new Map()
  binaryMapCache = new Map()
}

function remember(cache, key, value, limit) {
  if (cache.has(key)) cache.delete(key)
  cache.set(key, value)
  while (cache.size > limit) cache.delete(cache.keys().next().value)
  return value
}

function parseObjectPositionRatio(value) {
  const parts = String(value || "50% 50%").trim().split(/\s+/).filter(Boolean)
  let x = 0.5
  let y = 0.5
  const assign = (part, axis) => {
    const token = part.toLowerCase()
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
    const firstIsVertical = parts[0] === "top" || parts[0] === "bottom"
    assign(parts[0], firstIsVertical ? "y" : "x")
    assign(parts[1], firstIsVertical ? "x" : "y")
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
    const scale = fit === "cover" ? coverScale : fit === "scale-down" ? Math.min(1, containScale) : containScale
    w = iw * scale
    h = ih * scale
  } else if (fit === "none") {
    w = iw
    h = ih
  }
  // In the browser's order: fitted and placed at full size, then made smaller
  // round the middle of its box (styles.css, --image-scale). Placed after it had
  // been made smaller, a picture that stands at the top of its box had its dots
  // 24px above it, and dropped by that when the pointer brought the picture back.
  const displayScale = readImageDisplayScale(style)
  const pos = parseObjectPositionRatio(style.objectPosition)
  const place = (room, size, ratio) => room / 2 + ((room - size) * ratio - room / 2) * displayScale
  return { x: place(width, w, pos.x), y: place(height, h, pos.y), width: w * displayScale, height: h * displayScale }
}

function readColors() {
  const style = getComputedStyle(document.documentElement)
  return {
    paper: style.getPropertyValue("--paper").trim() || "#f8f7f5",
    ink: style.getPropertyValue("--ink").trim() || "rgb(69, 69, 69)",
  }
}

function configSignature(config) {
  return [
    config.mode,
    config.columns,
    config.inkGain,
    config.inkBias,
    config.contrast,
    config.threshold,
    config.dotScale,
    config.bayerScale,
    config.blueScale,
    config.blueMix,
    config.screenAngle,
    config.screenFrequency,
    config.lineAngle,
    config.lineLength,
    config.lineWeight,
    config.adaptiveColumns,
    config.adaptiveReferenceWidth,
    config.adaptiveMinColumns,
    config.adaptiveMaxColumns,
    config.adaptiveColumnStep,
    config.adaptiveWidthBucketPx,
    config.adaptiveScaleExponent,
    config.adaptiveMinCellPx,
    config.adaptiveMaxCellPx,
    config.adaptiveMaxGridCells,
  ].join("|")
}

function sampleKey(img, style, cols, rows) {
  return [
    img.currentSrc || img.src,
    img.naturalWidth,
    img.naturalHeight,
    cols,
    rows,
    picturePlacement(img, style),
  ].join("|")
}

function sampleImage(img, media, config, width = 0) {
  const style = getComputedStyle(img)
  const { cols, rows } = logicalGridForMedia(media, config, width)
  const key = sampleKey(img, style, cols, rows)
  const cached = sampleCache.get(key)
  if (cached) return cached

  const canvas = document.createElement("canvas")
  canvas.width = cols
  canvas.height = rows
  const ctx = canvas.getContext("2d", { willReadFrequently: true })
  if (!ctx) return null
  // One dot stands for up to twenty pixels of the picture each way, all of them
  // together. Safari otherwise takes a few of them, and small type and thin
  // lines are there or not as it happens to hit them.
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "high"
  const { paper } = readColors()
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, cols, rows)
  const rect = getImageRect(img, cols, rows, style)
  if (!rect) return null

  const draw = () => ctx.drawImage(img, rect.x, rect.y, rect.width, rect.height)
  try {
    draw()
    const data = ctx.getImageData(0, 0, cols, rows).data
    if (!pictureIsThere(img, ctx, data, draw)) return null
    const luminance = new Float32Array(cols * rows)
    for (let i = 0; i < cols * rows; i += 1) {
      const j = i * 4
      luminance[i] = (data[j] * 0.2126 + data[j + 1] * 0.7152 + data[j + 2] * 0.0722) / 255
    }
    const picture = {
      left: clamp(Math.round(rect.x), 0, cols),
      top: clamp(Math.round(rect.y), 0, rows),
      right: clamp(Math.round(rect.x + rect.width), 0, cols),
      bottom: clamp(Math.round(rect.y + rect.height), 0, rows),
    }
    const sheet = isSheet(ctx, img, rect, picture, cols, rows)
    return remember(sampleCache, key, { key, cols, rows, luminance, picture, sheet, tones: new Map() }, SAMPLE_CACHE_LIMIT)
  } catch {
    return null
  }
}

// A cover, a poster or a page: opaque to all four edges, with the card's paper
// round it. A logo on a transparent ground is none, nor is a picture that fills
// its card.
function isSheet(ctx, img, rect, picture, cols, rows) {
  const { left, top, right, bottom } = picture
  const width = right - left
  const height = bottom - top
  const free = (left > cols * 0.05 && cols - right > cols * 0.05) || (top > rows * 0.05 && rows - bottom > rows * 0.05)
  if (!free || width < 8 || height < 8) return false
  ctx.clearRect(0, 0, cols, rows)
  ctx.drawImage(img, rect.x, rect.y, rect.width, rect.height)
  // One cell in: the outermost may be half covered.
  return [[left + 1, top + 1, width - 2, 1], [left + 1, bottom - 2, width - 2, 1], [left + 1, top + 1, 1, height - 2], [right - 2, top + 1, 1, height - 2]]
    .every(([x, y, w, h]) => {
      const { data } = ctx.getImageData(x, y, w, h)
      let solid = 0
      for (let i = 3; i < data.length; i += 4) solid += data[i] > 200 ? 1 : 0
      return solid > (data.length / 4) * 0.9
    })
}

/**
 * The curve for one picture: `from` is the darkness that begins to be ink, `to`
 * the one that is all ink, `bend` lifts (below 1) or holds back (above 1) what
 * lies between. It is the published curve wherever that leaves enough of the
 * picture and not too much.
 */
function toneOf(sample, config) {
  const key = [config.contrast, config.inkGain, config.inkBias].join("|")
  const cached = sample.tones.get(key)
  if (cached) return cached
  const { cols, luminance, picture } = sample
  const steps = new Float32Array(TONE_STEPS)
  const width = Math.max(0, picture.right - picture.left)
  for (let y = picture.top; y < picture.bottom; y += 1) {
    const end = y * cols + picture.left + width
    for (let i = end - width; i < end; i += 1) {
      const step = Math.floor((1 - luminance[i]) * TONE_STEPS)
      steps[step <= 0 ? 0 : step >= TONE_STEPS ? TONE_STEPS - 1 : step] += 1
    }
  }
  const count = width * Math.max(0, picture.bottom - picture.top)
  const published = { from: 0.5 - 0.5 / config.contrast, to: 0.5 + 0.5 / config.contrast, bend: 1 }
  const keep = (tone) => {
    sample.tones.set(key, tone)
    return tone
  }
  if (!count) return keep(published)
  // The darkness that `share` of the picture stays under.
  const level = (share) => {
    let seen = 0
    for (let i = 0; i < TONE_STEPS; i += 1) {
      seen += steps[i]
      if (seen >= share * count) return (i + 0.5) / TONE_STEPS
    }
    return 1
  }
  const inked = (tone) => {
    let sum = 0
    for (let i = 0; i < TONE_STEPS; i += 1) if (steps[i]) sum += steps[i] * inkOf((i + 0.5) / TONE_STEPS, tone, config)
    return sum / count
  }
  const now = inked(published)
  if (now >= INK_LEAST && now <= INK_MOST) return keep(published)
  const light = now < INK_LEAST
  const enough = (tone) => light ? inked(tone) >= INK_LEAST : inked(tone) <= INK_MOST
  // As little of the way as it takes, first with the ends, then with the bend.
  const least = (toneAt) => {
    let low = 0
    let high = 1
    for (let i = 0; i < 10; i += 1) {
      const middle = (low + high) / 2
      if (enough(toneAt(middle))) high = middle
      else low = middle
    }
    return toneAt(high)
  }
  const ends = light
    // Paper stays paper.
    ? { from: Math.min(published.from, level(0.02) + 0.02), to: Math.min(published.to, Math.max(level(0.985), level(0.02) + 0.12)) }
    : { from: Math.max(published.from, level(0.05)), to: Math.max(published.to, level(0.97)) }
  if (ends.to - ends.from < 0.1) {
    if (light) ends.to = ends.from + 0.1
    else ends.from = ends.to - 0.1
  }
  const mix = (a, b, share) => a + (b - a) * share
  const moved = (share) => ({ from: mix(published.from, ends.from, share), to: mix(published.to, ends.to, share), bend: 1 })
  if (enough(moved(1))) return keep(least(moved))
  return keep(least((share) => ({ ...moved(1), bend: mix(1, light ? 0.5 : 2.4, share) })))
}

function inkOf(darkness, tone, config) {
  return clamp(bent(clamp((darkness - tone.from) / (tone.to - tone.from)), tone.bend) * config.inkGain + config.inkBias)
}

// Paper and full ink are where they were, whatever the bend: most cells of a page.
const bent = (share, bend) => bend === 1 || share <= 0 || share >= 1 ? share : share ** bend

// Room for the sums below, kept from card to card. Eight arrays of the plate's size
// for every card were most of what the first bar that opened left to be collected.
const room = { count: 0, darkness: null, round: null, near: null, between: null, sums: null }

function roomFor(count, cols) {
  if (room.count < count) {
    room.count = count
    for (const name of ["darkness", "round", "near", "between"]) room[name] = new Float32Array(count)
  }
  if (!(room.sums?.length >= cols)) room.sums = new Float64Array(cols)
  return room
}

// The box along the rows, and along the columns. In every line of cells what comes
// in is added first, then what goes out is taken off, one cell after the other: the
// sums are the same to the last bit however the memory is walked through. Along
// the columns all of them go down together, row after row.
function meanAlongRows(source, result, cols, picture, radius) {
  const length = picture.right - picture.left
  for (let y = picture.top; y < picture.bottom; y += 1) {
    const start = y * cols + picture.left
    let sum = 0
    let seen = Math.min(radius, length)
    for (let i = 0; i < seen; i += 1) sum += source[start + i]
    for (let i = 0; i < length; i += 1) {
      if (i + radius < length) { sum += source[start + i + radius]; seen += 1 }
      if (i > radius) { sum -= source[start + i - radius - 1]; seen -= 1 }
      result[start + i] = sum / seen
    }
  }
}

function meanAlongColumns(source, result, cols, picture, radius, sums) {
  const width = picture.right - picture.left
  const length = picture.bottom - picture.top
  const corner = picture.top * cols + picture.left
  let seen = Math.min(radius, length)
  sums.fill(0, 0, width)
  for (let i = 0; i < seen; i += 1) {
    const from = corner + i * cols
    for (let x = 0; x < width; x += 1) sums[x] += source[from + x]
  }
  for (let i = 0; i < length; i += 1) {
    const to = corner + i * cols
    const comes = i + radius < length
    const goes = i > radius
    const next = to + radius * cols
    const last = to - (radius + 1) * cols
    if (comes) seen += 1
    if (goes) seen -= 1
    for (let x = 0; x < width; x += 1) {
      let sum = sums[x]
      if (comes) sum += source[next + x]
      if (goes) sum -= source[last + x]
      sums[x] = sum
      result[to + x] = sum / seen
    }
  }
}

// The mean of what lies round every cell, inside the picture: a box, twice.
function surroundings(values, result, cols, picture, radius) {
  const { between, sums } = room
  meanAlongRows(values, between, cols, picture, radius)
  meanAlongColumns(between, result, cols, picture, radius, sums)
  meanAlongRows(result, between, cols, picture, radius)
  meanAlongColumns(between, result, cols, picture, radius, sums)
}

function buildInk(sample, config) {
  const { cols, luminance, picture } = sample
  const ink = new Float32Array(luminance.length)
  const tone = toneOf(sample, config)
  const { darkness, round, near } = roomFor(luminance.length, cols)
  for (let i = 0; i < luminance.length; i += 1) darkness[i] = 1 - luminance[i]
  surroundings(darkness, round, cols, picture, DETAIL_RADIUS)
  surroundings(darkness, near, cols, picture, NEIGHBOUR_RADIUS)
  // inkOf(), written out: it is asked for every cell of every card.
  const { from, bend } = tone
  const span = tone.to - tone.from
  const { inkGain, inkBias } = config
  for (let y = picture.top; y < picture.bottom; y += 1) {
    const end = y * cols + picture.right
    for (let i = y * cols + picture.left; i < end; i += 1) {
      const dark = darkness[i]
      const differs = Math.abs(dark - near[i]) / PLAIN_BELOW
      const own = differs > 1 ? 1 : differs
      const value = dark + (dark - round[i]) * DETAIL_AMOUNT * own
      const step = ((value < 0 ? 0 : value > 1 ? 1 : value) - from) / span
      const share = step < 0 ? 0 : step > 1 ? 1 : step
      const amount = bent(share, bend) * inkGain + inkBias
      ink[i] = amount < 0 ? 0 : amount > 1 ? 1 : amount
    }
  }
  if (sample.sheet) {
    // A pale sheet on the card's paper ends where nothing is drawn. Every other
    // cell of its edge is, wherever its own tone would leave it out: counted
    // from the corners, so that all four are closed.
    const line = (length, at) => {
      for (let i = 0; i < length; i += 1) {
        const cell = at(i)
        if (ink[cell] < 0.3) ink[cell] = Math.min(i, length - 1 - i) % 2 ? 0 : 1
      }
    }
    const { left, top, right, bottom } = picture
    for (const y of [top, bottom - 1]) line(right - left, (i) => y * cols + left + i)
    for (const x of [left, right - 1]) line(bottom - top, (i) => (top + i) * cols + x)
  }
  return ink
}

function hashNoise(x, y) {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123
  return value - Math.floor(value)
}

function blueNoiseThreshold(x, y, config) {
  const scale = Math.max(0.01, config.blueScale)
  const px = x / scale
  const py = y / scale
  const a = hashNoise(px, py)
  const b = hashNoise(px + 19.19, py + 47.77)
  const c = hashNoise(px * 0.5 + 73.3, py * 0.5 + 11.9)
  const structured = clamp(a * 0.55 + Math.abs(a - b) * 0.30 + c * 0.15)
  const random = hashNoise(px * 3.17 + 5.9, py * 2.73 + 9.4)
  return structured * config.blueMix + random * (1 - config.blueMix)
}

function shiftedThreshold(value, config) {
  return clamp(value + (config.threshold - 0.5))
}

// `ink` is used up: the errors are handed on in it.
function buildDiffusionMap(sample, ink, config, type) {
  const { cols, rows } = sample
  const work = ink
  const output = new Uint8Array(cols * rows)
  const { threshold } = config
  if (type !== "atkinson") {
    for (let y = 0; y < rows; y += 1) {
      const below = y + 1 < rows
      const start = y * cols
      const last = start + cols - 1
      for (let i = start; i <= last; i += 1) {
        const held = work[i]
        const value = held < 0 ? 0 : held > 1 ? 1 : held
        const dot = value >= threshold ? 1 : 0
        output[i] = dot
        const error = value - dot
        if (i < last) work[i + 1] += error * 7 / 16
        if (!below) continue
        if (i > start) work[i + cols - 1] += error * 3 / 16
        work[i + cols] += error * 5 / 16
        if (i < last) work[i + cols + 1] += error / 16
      }
    }
    return output
  }
  const add = (x, y, amount) => {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return
    work[y * cols + x] += amount
  }
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const i = y * cols + x
      const oldValue = clamp(work[i])
      const newValue = oldValue >= threshold ? 1 : 0
      output[i] = newValue
      const e = (oldValue - newValue) / 8
      add(x + 1, y, e); add(x + 2, y, e); add(x - 1, y + 1, e)
      add(x, y + 1, e); add(x + 1, y + 1, e); add(x, y + 2, e)
    }
  }
  return output
}

function diffusionKey(sample, config, type) {
  return [
    sample.key,
    type,
    config.inkGain,
    config.inkBias,
    config.contrast,
    config.threshold,
  ].join("|")
}

function cachedDiffusionMap(sample, config, type) {
  const key = diffusionKey(sample, config, type)
  const cached = binaryMapCache.get(key)
  if (cached) return cached
  return remember(
    binaryMapCache,
    key,
    buildDiffusionMap(sample, buildInk(sample, config), config, type),
    BINARY_MAP_CACHE_LIMIT,
  )
}

/** Whether a card's picture can be looked at yet. What is found is there for renderCard(). */
export function canSample(card, config) {
  const media = card.querySelector(".project-media")
  const img = media?.querySelector("img")
  return Boolean(img && sampleImage(img, media, config))
}

/**
 * A card's dots worked out before anybody asks for them: nothing is drawn, and
 * nothing in the page changes. One step at a time, the picture on the grid first,
 * the dots after it, so that whoever calls can stop between them. Answers whether
 * there was anything to do. `width`: for a card that is going to be so wide.
 */
export function prepareCard(card, config, width = 0) {
  const media = card?.querySelector?.(".project-media")
  const img = media?.querySelector("img")
  const type = config.mode === "floyd" || config.mode === "atkinson" ? config.mode : null
  if (!type || !img?.complete || !img.naturalWidth) return false
  const { cols, rows } = logicalGridForMedia(media, config, width)
  const key = sampleKey(img, getComputedStyle(img), cols, rows)
  const sample = sampleCache.get(key)
  if (!sample) return Boolean(sampleImage(img, media, config, width))
  if (binaryMapCache.has(diffusionKey(sample, config, type))) return false
  cachedDiffusionMap(sample, config, type)
  return true
}

function ensureCanvas(card) {
  const media = card.querySelector(".project-media")
  if (!media) return null
  let canvas = media.querySelector(":scope > .dither-preview-canvas")
  if (!canvas) {
    canvas = document.createElement("canvas")
    canvas.className = "dither-preview-canvas"
    canvas.setAttribute("aria-hidden", "true")
    media.appendChild(canvas)
  }
  return { media, canvas }
}

// The bytes of a CSS colour in the order a canvas keeps them.
function pixelWord(ctx, css) {
  ctx.fillStyle = css
  const hex = /^#([0-9a-f]{6})$/i.exec(ctx.fillStyle)?.[1]
  if (!hex) return null
  const [red, green, blue] = [0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16))
  return ((255 << 24) | (blue << 16) | (green << 8) | red) >>> 0
}

// One cell is one pixel of the canvas. A rectangle for each of its 20 000 or so
// dots took Safari 5 to 10 ms a card; this is the same picture, byte for byte.
function paintPlateAtOnce(ctx, sample, cells) {
  const colors = readColors()
  const paper = pixelWord(ctx, colors.paper)
  const ink = pixelWord(ctx, colors.ink)
  if (paper === null || ink === null) return false
  const image = ctx.createImageData(sample.cols, sample.rows)
  const words = new Uint32Array(image.data.buffer)
  for (let i = 0; i < words.length; i += 1) words[i] = cells[i] ? ink : paper
  ctx.putImageData(image, 0, 0)
  keepPixels(ctx.canvas, image)
  return true
}

function paintBinaryCells(ctx, sample, ink, width, height, predicate) {
  const sx = width / sample.cols
  const sy = height / sample.rows
  if (sx === 1 && sy === 1) {
    const cells = new Uint8Array(sample.cols * sample.rows)
    for (let i = 0; i < cells.length; i += 1) cells[i] = predicate(i, i % sample.cols, Math.floor(i / sample.cols)) ? 1 : 0
    if (paintPlateAtOnce(ctx, sample, cells)) return
  }
  for (let i = 0; i < ink.length; i += 1) {
    const x = i % sample.cols
    const y = Math.floor(i / sample.cols)
    if (!predicate(i, x, y)) continue
    ctx.fillRect(Math.floor(x * sx), Math.floor(y * sy), Math.ceil(sx), Math.ceil(sy))
  }
}

function renderDot(ctx, sample, ink, width, height, config) {
  const sx = width / sample.cols
  const sy = height / sample.rows
  const cell = Math.min(sx, sy)
  let hasDots = false
  ctx.beginPath()
  for (let i = 0; i < ink.length; i += 1) {
    const radius = Math.sqrt(ink[i]) * 0.54 * cell * config.dotScale
    if (radius < 0.08) continue
    const x = (i % sample.cols + 0.5) * sx
    const y = (Math.floor(i / sample.cols) + 0.5) * sy
    ctx.moveTo(x + radius, y)
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    hasDots = true
  }
  if (hasDots) ctx.fill()
}

function renderBayer(ctx, sample, ink, width, height, config) {
  const scale = Math.max(1, Math.round(config.bayerScale))
  paintBinaryCells(ctx, sample, ink, width, height, (i, x, y) => {
    const bx = Math.floor(x / scale) % 8
    const by = Math.floor(y / scale) % 8
    return ink[i] > shiftedThreshold((BAYER_8[by][bx] + 0.5) / 64, config)
  })
}

function renderBlue(ctx, sample, ink, width, height, config) {
  paintBinaryCells(ctx, sample, ink, width, height, (i, x, y) => ink[i] > shiftedThreshold(blueNoiseThreshold(x, y, config), config))
}

function renderDiffusion(ctx, sample, width, height, config, type) {
  const map = cachedDiffusionMap(sample, config, type)
  if (width === sample.cols && height === sample.rows && paintPlateAtOnce(ctx, sample, map)) return
  paintBinaryCells(ctx, sample, map, width, height, (i) => map[i] === 1)
}

function renderScreen(ctx, sample, ink, width, height, config) {
  const sx = width / sample.cols
  const sy = height / sample.rows
  const cell = Math.min(sx, sy)
  const angle = config.screenAngle * Math.PI / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const frequency = Math.max(0.1, config.screenFrequency)
  for (let i = 0; i < ink.length; i += 1) {
    const amount = ink[i]
    if (amount < 0.01) continue
    const x = (i % sample.cols + 0.5) * sx
    const y = (Math.floor(i / sample.cols + 0.5)) * sy
    const divisor = Math.max(1, cell * frequency)
    const u = (x * cos + y * sin) / divisor
    const v = (-x * sin + y * cos) / divisor
    const pattern = (Math.sin(u * Math.PI * 2) + Math.sin(v * Math.PI * 2)) * 0.25 + 0.5
    if (amount > shiftedThreshold(pattern, config)) {
      ctx.fillRect(Math.floor(x - sx * 0.5), Math.floor(y - sy * 0.5), Math.ceil(sx), Math.ceil(sy))
    }
  }
}

function renderLine(ctx, sample, ink, width, height, config) {
  const sx = width / sample.cols
  const sy = height / sample.rows
  const cell = Math.min(sx, sy)
  const angle = config.lineAngle * Math.PI / 180
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  const minimum = clamp((config.threshold - 0.5) * 0.2 + 0.03, 0, 0.18)
  ctx.lineCap = "round"
  for (let i = 0; i < ink.length; i += 1) {
    const amount = ink[i]
    if (amount < minimum) continue
    const x = (i % sample.cols + 0.5) * sx
    const y = (Math.floor(i / sample.cols) + 0.5) * sy
    const half = cell * (0.18 + amount * 0.55) * config.lineLength
    ctx.lineWidth = Math.max(0.55, cell * (0.10 + amount * 0.22) * config.lineWeight)
    ctx.beginPath()
    ctx.moveTo(x - dx * half, y - dy * half)
    ctx.lineTo(x + dx * half, y + dy * half)
    ctx.stroke()
  }
}

export function renderCard(card, config) {
  const overlay = ensureCanvas(card)
  if (!overlay) return
  const { media, canvas } = overlay
  const img = media.querySelector("img")
  // The catalog decides a card is muted through the active category filter.
  // Anything else that wants this exact surface -- a booklet plate held behind
  // an opened plate, say -- opts in explicitly rather than pretending to be a
  // filtered card.
  const active = config.mode !== "native" && (
    card.dataset.ditherMuted === "true" ||
    (card.classList.contains("is-filter-muted") && !!card.closest(".catalog")?.dataset.activeFilter)
  )
  canvas.dataset.active = active ? "true" : "false"
  if (!active || !img?.complete || !img.naturalWidth) return

  const rect = media.getBoundingClientRect()
  const cssWidth = Math.max(1, Math.round(rect.width))
  const cssHeight = Math.max(1, Math.round(rect.height))
  const surfaceGrid = resolveBinarySurfaceGrid(media, config)
  const sample = sampleImage(img, media, config)
  if (!sample) return

  const sourceKey = img.currentSrc || img.src || ""
  const binaryMode = isBinaryDitherMode(config.mode)
  const dpr = binaryMode ? 1 : Math.min(devicePixelRatio || 1, 2)
  const renderWidth = binaryMode ? sample.cols : cssWidth
  const renderHeight = binaryMode ? sample.rows : cssHeight
  const targetWidth = binaryMode ? sample.cols : Math.max(1, Math.round(cssWidth * dpr))
  const targetHeight = binaryMode ? sample.rows : Math.max(1, Math.round(cssHeight * dpr))
  const signature = [
    binaryMode ? "logical-binary-v1" : "raster-v1",
    configSignature(config),
    sourceKey,
    img.naturalWidth,
    img.naturalHeight,
    sample.key,
    binaryMode ? `${surfaceGrid.cols}x${surfaceGrid.rows}` : "",
    binaryMode ? "" : `${cssWidth}x${cssHeight}@${dpr}`,
  ].join("|")

  canvas.dataset.ditherColumns = String(sample.cols)
  canvas.dataset.ditherRows = String(sample.rows)
  canvas.dataset.ditherMode = config.mode || "native"
  canvas.dataset.ditherCssWidth = String(cssWidth)
  canvas.dataset.ditherCssHeight = String(cssHeight)
  canvas.dataset.ditherCellPx = binaryMode ? surfaceGrid.cellPx.toFixed(3) : ""
  canvas.dataset.ditherGridBucket = binaryMode ? String(Math.round(surfaceGrid.widthBucket)) : ""
  canvas.dataset.ditherAdaptive = binaryMode ? String(surfaceGrid.adaptive) : "false"
  canvas.dataset.ditherSource = sourceKey
  canvas.dataset.ditherPlacement = picturePlacement(img)
  canvas.dataset.ditherSurfaceVersion = binaryMode ? "1" : "0"
  canvas.dataset.ditherPixelScale = binaryMode ? "1" : String(dpr)

  canvas.style.width = "100%"
  canvas.style.height = "100%"

  if (
    canvas.dataset.ditherRenderSignature === signature &&
    canvas.width === targetWidth &&
    canvas.height === targetHeight
  ) {
    return
  }

  if (canvas.width !== targetWidth) canvas.width = targetWidth
  if (canvas.height !== targetHeight) canvas.height = targetHeight
  canvas.dataset.ditherRenderSignature = signature

  const ctx = canvas.getContext("2d")
  keepPixels(canvas, null)
  if (!ctx) return
  const { paper, ink } = readColors()
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, renderWidth, renderHeight)
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, renderWidth, renderHeight)
  ctx.fillStyle = ink
  ctx.strokeStyle = ink

  if (config.mode === "atkinson") {
    renderDiffusion(ctx, sample, renderWidth, renderHeight, config, "atkinson")
    return
  }
  if (config.mode === "floyd") {
    renderDiffusion(ctx, sample, renderWidth, renderHeight, config, "floyd")
    return
  }

  const inkValues = buildInk(sample, config)
  if (config.mode === "dot") renderDot(ctx, sample, inkValues, renderWidth, renderHeight, config)
  else if (config.mode === "bayer") renderBayer(ctx, sample, inkValues, renderWidth, renderHeight, config)
  else if (config.mode === "blue") renderBlue(ctx, sample, inkValues, renderWidth, renderHeight, config)
  else if (config.mode === "screen") renderScreen(ctx, sample, inkValues, renderWidth, renderHeight, config)
  else if (config.mode === "line") renderLine(ctx, sample, inkValues, renderWidth, renderHeight, config)
}
