// Demand-driven WebGL2 renderer for the print mockup. It draws a frame only
// when the controller asks for one; geometry, light, shadow mask and page
// textures have independent lifetimes.
//
// Stability rules this file follows (each one fixes a visible artefact of the
// first version):
// - The backing store is the canvas at native device pixels, never a
//   fractional resample of it. There is no MSAA (a full-width canvas with
//   room for the shadow would cost about 250 MB with it); paper edges are
//   anti-aliased analytically in the shader and blended premultiplied.
// - A turning leaf is one surface drawn twice with opposite face culling, so
//   its two printed faces can never fight for the same pixel.
// - The leaf's shadow is counted, ray by ray, from a light of a certain size
//   (KEY_RAYS, ROOM_RAYS), into a mask that lies on the paper. There is no depth
//   comparison, so no acne bands crawl across curved paper, and no blur.
// - Nothing switches in one frame when a turn starts or ends: the leaf's own
//   shadow, the book's static shadow, the binding shade and the edge
//   coverage all hand over continuously as the leaf lifts and lands.
// - Every texture lookup on the paper is mipmapped, anisotropic and in page
//   coordinates; nothing samples per screen pixel noise.
import { createGrid, fillLeaf, fillPly, plyGap, fillFold, foldPoint, freeFold, LEAF_LIP, FOLD_GRID, FAN_SHEETS, FAN_STRIP, fanStrip, rollOutline, sheetLies, stackEdges, stackPose, framebufferSize, leafLanding, leafPoint, leafLoose, leafRest, mix, pageLies, smoothstep, softBox, lightRays, shadowField, KEY_RAYS, ROOM_RAYS, SADDLE, TABLE, mixLies, saddleLies } from "./print-paper-model.js"
import { surfaceVertex, paperFragment, coverFragment, edgeFragment, floorFragment, maskVertex, maskFragment, LOOSE_SHEETS } from "./print-paper-shaders.js"
import { STAPLES, STAPLE_LIES, STAPLE_X, stapleFragment, stapleMesh, stapleVertex } from "./print-staples.js"

const MIB = 1024 * 1024
const TEXTURE_LIMIT = 10
const TEXTURE_BUDGET = 112 * MIB
// Detail textures (page.hd): sharper copies of the pages on screen, apart
// from the budget above. A few at a time (fewer on a phone), each at most
// 48 MiB with its mips: a 3072 px page or a 3400 × 2200 spread.
const DETAIL_LIMIT = 4, DETAIL_LIMIT_COARSE = 2
const DETAIL_BUDGET = 48 * MIB
// It comes in over the page's base picture in this time (ms). Put in its place in one
// frame, the page turned sharp all at once, on a slow line just after it had landed.
// A frame that comes late counts for no more than DETAIL_STEP of it, or the page would
// do the same on a busy machine.
const DETAIL_FADE = 260, DETAIL_STEP = 34
// The leaf's shadow mask: about half a millimetre to a texel on a letter page.
const MASK_SIZE = 1024
// One tessellation for the turning leaf and the stack tops. A leaf lying on
// its stack is then the very same triangles as the stack top it hands over
// to, so the first resting frame repeats the last turning frame exactly
// (a coarser stack grid shifted type by a fraction of a pixel).
const PAGE_GRID = [64, 26]
// Fibre tiles, named by a stock's `fibre`. scale is tiles across the page
// width, chosen so each keeps about 5 texels per millimetre on a 216 mm page:
// the kozo tile is larger so its long strands and clouds do not repeat.
// Each tile is generated once per page load and uploaded on first use.
export const FIBRES = {
  pulp: { size: 256, scale: 4.2, make: (size) => makePaperFibre(size) },
  kozo: { size: 512, scale: 2.1, make: (size) => makeKozoFibre(size) },
  // Rough newsprint; it also makes the sheet's marks (specks and pits).
  groundwood: { size: 512, scale: 2.1, make: (size) => makeGroundwoodFibre(size) },
  // Rice paper: cloudy kozo with long wandering strands.
  rice: { size: 512, scale: 2.1, make: (size) => makeRiceFibre(size) },
}
// Programs whose pipelines this page has built before: the next book need not
// wait for them.
const builtBefore = new Set()
const fibreCache = new Map(), fibreJobs = new Map()
let fibreWorker, fibreWorkerFailed = false
// The bytes of a fibre tile, made once per page load and away from the main
// thread (pulp takes 16 to 70 ms there, groundwood 130 to 340). Resolves when
// they are in the cache; without workers they are made here.
export function primeFibre(id) {
  const key = Object.hasOwn(FIBRES, id) ? id : "pulp"
  if (fibreCache.has(key)) return Promise.resolve()
  if (!fibreJobs.has(key)) fibreJobs.set(key, new Promise((resolve) => {
    const here = () => { if (!fibreCache.has(key)) fibreCache.set(key, FIBRES[key].make(FIBRES[key].size)); resolve() }
    // A worker that could not start says so once, to whoever waits then; one
    // that never answers says nothing.
    if (fibreWorkerFailed) { here(); return }
    setTimeout(() => { if (!fibreCache.has(key)) { fibreWorkerFailed = true; here() } }, 2500)
    try {
      fibreWorker ||= new Worker(new URL("./print-fibre-worker.js", import.meta.url), { type: "module" })
      fibreWorker.addEventListener("message", function done({ data }) {
        if (data.key !== key) return
        fibreWorker.removeEventListener("message", done)
        fibreCache.set(key, data.made)
        resolve()
      })
      fibreWorker.addEventListener("error", () => { fibreWorkerFailed = true; here() }, { once: true })
      fibreWorker.postMessage(key)
    } catch { fibreWorkerFailed = true; here() }
  }))
  return fibreJobs.get(key)
}
// Whether they are made there, and not on the page's own thread.
export const fibresElsewhere = () => Boolean(fibreWorker) && !fibreWorkerFailed
const fibreReady = (id) => fibreCache.has(Object.hasOwn(FIBRES, id) ? id : "pulp")
// The bytes of a tile, once primeFibre has made them (print-hang-renderer.js uses the pulp one too).
export const fibreTile = (id) => fibreCache.get(Object.hasOwn(FIBRES, id) ? id : "pulp")

// Uploading an <img> decodes it again on the main thread in Chromium (10 to
// 50 ms a page); an ImageBitmap is decoded once, elsewhere, and goes up in 1.5.
// In WebKit it is the other way round (6 ms against 17, and the bitmap is made
// on the main thread), so Safari keeps the <img>. Same pixels either way.
const APPLE = /^Apple/.test(globalThis.navigator?.vendor || "")
const IMG_UPLOADS = APPLE || typeof createImageBitmap !== "function"
export function loadPicture(url, priority = "auto") {
  if (IMG_UPLOADS || /^(data|blob):/.test(url)) {
    const image = new Image()
    if (!/^(data|blob):/.test(url)) image.crossOrigin = "anonymous"
    image.decoding = "async"
    image.src = url
    return { ready: image.decode().then(() => image), cancel() { image.src = "" } }
  }
  const stop = new AbortController()
  return {
    ready: fetch(url, { signal: stop.signal, priority }).then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.blob() }).then((blob) => createImageBitmap(blob, { premultiplyAlpha: "none" })),
    cancel() { stop.abort() },
  }
}
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)

// Asking for a shader's status waits for the compiler: 580 ms (Chromium) to
// 750 ms (WebKit) for the four programs on a machine that has not met them.
// So they are all started first, and finished once the driver reports them
// done (KHR_parallel_shader_compile; without it, finishing waits as before).
function startProgram(gl, vertexSource, fragmentSource, uniforms) {
  const shader = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); return s }
  const vertex = shader(gl.VERTEX_SHADER, vertexSource), fragment = shader(gl.FRAGMENT_SHADER, fragmentSource), handle = gl.createProgram()
  gl.attachShader(handle, vertex); gl.attachShader(handle, fragment)
  gl.linkProgram(handle)
  return { handle, vertex, fragment, uniforms }
}
function finishProgram(gl, { handle, vertex, fragment, uniforms }) {
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
    const reason = gl.getShaderInfoLog(vertex) || gl.getShaderInfoLog(fragment) || gl.getProgramInfoLog(handle)
    gl.deleteShader(vertex); gl.deleteShader(fragment); gl.deleteProgram(handle)
    throw new Error(reason || "Paper shader could not compile")
  }
  gl.deleteShader(vertex); gl.deleteShader(fragment)
  return {
    handle,
    u: Object.fromEntries(uniforms.map((name) => [name, gl.getUniformLocation(handle, `u${name}`)])),
    a: ["Position", "Normal", "UV"].map((name) => gl.getAttribLocation(handle, `a${name}`)),
  }
}

// Never stretch letterforms to make mismatched exports fill a paper format.
export function pageTextureFit(width, height, crop, paperAspect) {
  if (!width || !height) return [1, 1]
  const artworkAspect = height / (width * (crop?.[1] || 1))
  return artworkAspect > paperAspect ? [paperAspect / artworkAspect, 1] : [1, artworkAspect / paperAspect]
}

// Deterministic, tileable paper formation: a soft cloud of flocs plus short
// oriented fibres. Stored as unit normals (RGB) and density (A) so the mip
// chain carries the variance the shader turns into roughness.
export function makePaperFibre(size = 256) {
  const heights = new Float32Array(size * size)
  let seed = 0x8f31a927
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
  const at = (x, y) => ((y % size + size) % size) * size + ((x % size + size) % size)
  // Flocs: a few octaves of smooth value noise.
  for (const [cells, amp] of [[8, 0.5], [16, 0.32], [32, 0.2], [64, 0.12]]) {
    const grid = Array.from({ length: cells * cells }, random)
    const g = (x, y) => grid[((y % cells + cells) % cells) * cells + ((x % cells + cells) % cells)]
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = x / size * cells, fy = y / size * cells, ix = Math.floor(fx), iy = Math.floor(fy)
      let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty)
      const v = (g(ix, iy) * (1 - tx) + g(ix + 1, iy) * tx) * (1 - ty) + (g(ix, iy + 1) * (1 - tx) + g(ix + 1, iy + 1) * tx) * ty
      heights[y * size + x] += (v - 0.5) * amp
    }
  }
  // Fibres: short strokes, mostly along the machine direction.
  for (let i = 0; i < size * size / 5; i++) {
    const x = random() * size, y = random() * size
    const angle = (random() - 0.5) * 1.4, length = 3 + random() * 10, value = (random() - 0.5) * 0.35
    for (let j = 0; j < length; j++) heights[at(Math.round(x + Math.cos(angle) * j), Math.round(y + Math.sin(angle) * j))] += value * Math.sin(Math.PI * (j + 0.5) / length)
  }
  return fibreBytes(heights, size)
}

// Washi (kozo and wood pulp, machine-made). Kozo's bast fibres run from a
// few millimetres to over 20, wood pulp's a few at most, so the sheet flocculates into
// larger, stronger clouds, the cloudy look-through of a sheet held to the
// light, and long strands lie in its surface. Three layers: the formation,
// the pulp share as short strokes, and long, thin, gently curving kozo
// strands oriented more freely than pulp on a paper machine. Strands are
// splatted bilinearly so a one-texel line stays continuous at any angle.
// Strands lie flat in a pressed sheet: they show far more in the light
// through it (density) than in its surface relief.
export function makeKozoFibre(size = 512) {
  const heights = new Float32Array(size * size), density = new Float32Array(size * size)
  let seed = 0x5d2c41b7
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
  const at = (x, y) => ((y % size + size) % size) * size + ((x % size + size) % size)
  const splat = (x, y, value, relief = 1) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy
    for (const [i, w] of [[at(ix, iy), (1 - fx) * (1 - fy)], [at(ix + 1, iy), fx * (1 - fy)], [at(ix, iy + 1), (1 - fx) * fy], [at(ix + 1, iy + 1), fx * fy]]) {
      heights[i] += value * w * relief; density[i] += value * w
    }
  }
  for (const [cells, amp] of [[4, 0.34], [8, 0.3], [16, 0.18], [32, 0.1], [64, 0.05]]) {
    const grid = Array.from({ length: cells * cells }, random)
    const g = (x, y) => grid[((y % cells + cells) % cells) * cells + ((x % cells + cells) % cells)]
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = x / size * cells, fy = y / size * cells, ix = Math.floor(fx), iy = Math.floor(fy)
      let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty)
      const v = (g(ix, iy) * (1 - tx) + g(ix + 1, iy) * tx) * (1 - ty) + (g(ix, iy + 1) * (1 - tx) + g(ix + 1, iy + 1) * tx) * ty
      heights[y * size + x] += (v - 0.5) * amp
      density[y * size + x] += (v - 0.5) * amp
    }
  }
  for (let i = 0; i < size * size / 8; i++) {
    const x = random() * size, y = random() * size
    const angle = (random() - 0.5) * 1.6, length = 2 + random() * 7, value = (random() - 0.5) * 0.24
    for (let j = 0; j < length; j++) splat(x + Math.cos(angle) * j, y + Math.sin(angle) * j, value * Math.sin(Math.PI * (j + 0.5) / length))
  }
  for (let i = 0; i < size * size / 200; i++) {
    let x = random() * size, y = random() * size, angle = (random() - 0.5) * 2.6
    const length = 25 + random() * 75, value = 0.08 + random() * 0.18, drift = (random() - 0.5) * 0.024
    for (let j = 0; j < length; j++) {
      splat(x, y, value * Math.sqrt(Math.max(0, Math.sin(Math.PI * (j + 0.5) / length))), 0.45)
      x += Math.cos(angle); y += Math.sin(angle); angle += drift + (random() - 0.5) * 0.035
    }
  }
  // Strands only add: centre both fields so the sheet's average stays 0.5.
  for (const field of [heights, density]) {
    let mean = 0
    for (const h of field) mean += h
    mean /= field.length
    for (let i = 0; i < field.length; i++) field[i] -= mean
  }
  return fibreBytes(heights, size, density)
}

// Rough newsprint (after Strathmore 300 Series Newsprint, Rough). Groundwood
// is short, stiff fibre and fines; seen close, the sheet is a fine felt of
// fibre fragments a millimetre or two long, crinkled at the scale of the
// fibres (a few tenths of a millimetre), with a few dark specks of bark and
// shives. Its formation is flocculated: soft clouds of a few millimetres that
// show in the light through it far more than in its surface. Layers: smooth
// noise, the formation in the density and the fine tooth in the relief; the
// fibres as thin short strokes, loosely along the machine direction; grit;
// rare shives and specks. Splatted bilinearly. Returns { fibre, marks }:
// marks R is how dark the specks are, G the deepest hollows of the tooth (its
// lowest 1.5 %), where toner does not reach.
export function makeGroundwoodFibre(size = 512) {
  const n = size * size
  const heights = new Float32Array(n), density = new Float32Array(n), speck = new Float32Array(n)
  let seed = 0x3b9e17c5
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
  const wrap = (v) => ((v % size) + size) % size
  const splat = (x, y, value, relief, dense, dark = 0) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy
    const x0 = wrap(ix), x1 = wrap(ix + 1), y0 = wrap(iy) * size, y1 = wrap(iy + 1) * size
    const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy
    heights[y0 + x0] += value * relief * w00; heights[y0 + x1] += value * relief * w10; heights[y1 + x0] += value * relief * w01; heights[y1 + x1] += value * relief * w11
    density[y0 + x0] += value * dense * w00; density[y0 + x1] += value * dense * w10; density[y1 + x0] += value * dense * w01; density[y1 + x1] += value * dense * w11
    if (dark) { speck[y0 + x0] += dark * w00; speck[y0 + x1] += dark * w10; speck[y1 + x0] += dark * w01; speck[y1 + x1] += dark * w11 }
  }
  // Tileable value noise: [cells across the tile, amplitude, share in the
  // relief, share in the density]. Flocs, most about 3 mm (TMP newsprint's
  // flocculation), are density only; the tooth, under a millimetre, is relief.
  for (const [cells, amp, relief, dense] of [[8, 0.08, 0.04, 1], [16, 0.18, 0.06, 1], [32, 0.2, 0.1, 0.9], [64, 0.1, 0.3, 0.55], [128, 0.05, 0.85, 0.25], [256, 0.045, 1, 0.15]]) {
    const grid = new Float32Array(cells * cells)
    for (let i = 0; i < grid.length; i++) grid[i] = random() - 0.5
    for (let y = 0; y < size; y++) {
      const fy = y / size * cells, iy = Math.floor(fy); let ty = fy - iy; ty = ty * ty * (3 - 2 * ty)
      const r0 = (iy % cells) * cells, r1 = ((iy + 1) % cells) * cells
      for (let x = 0; x < size; x++) {
        const fx = x / size * cells, ix = Math.floor(fx); let tx = fx - ix; tx = tx * tx * (3 - 2 * tx)
        const c0 = ix % cells, c1 = (ix + 1) % cells
        const v = (grid[r0 + c0] * (1 - tx) + grid[r0 + c1] * tx) * (1 - ty) + (grid[r1 + c0] * (1 - tx) + grid[r1 + c1] * tx) * ty
        heights[y * size + x] += v * amp * relief; density[y * size + x] += v * amp * dense
      }
    }
  }
  // Fibres: thin, 0.6 to 2.4 mm, felted loosely along the machine direction.
  for (let i = 0; i < n / 5; i++) {
    let x = random() * size, y = random() * size, angle = (random() - 0.5) * 2.2
    const length = 3 + random() * 9, value = (random() - 0.5) * 0.26, bend = (random() - 0.5) * 0.6
    for (let j = 0; j < length; j++) {
      splat(x, y, value * Math.max(0, Math.sin(Math.PI * (j + 0.5) / length)), 0.75, 0.45)
      x += Math.cos(angle); y += Math.sin(angle); angle += bend / length
    }
  }
  // Fines: grit at the scale of a texel.
  for (let i = 0; i < n; i++) heights[i] += (random() - 0.5) * 0.07
  // Shives: bundles the grinder did not separate, 2 to 4 mm, rare and darker.
  for (let i = 0; i < n / 7000; i++) {
    let x = random() * size, y = random() * size, angle = (random() - 0.5) * 2
    const length = 10 + random() * 10, value = 0.1 + random() * 0.08, dark = 0.1 + random() * 0.14
    for (let j = 0; j < length; j++) {
      const taper = Math.sqrt(Math.max(0, Math.sin(Math.PI * (j + 0.5) / length)))
      splat(x, y, value * taper, 0.8, 0.6, dark * taper)
      x += Math.cos(angle); y += Math.sin(angle); angle += (random() - 0.5) * 0.08
    }
  }
  // Specks: 0.1 to 0.3 mm, about one in four square centimetres.
  for (let i = 0; i < n / 9000; i++) {
    const x = random() * size, y = random() * size, dark = 0.45 + random() * 0.4, r = 0.4 + random() * 0.8
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const w = Math.max(0, 1 - Math.hypot(dx, dy) / (r + 0.5))
      if (w > 0) splat(x + dx, y + dy, 0.02 * w, 1, 1, dark * w)
    }
  }
  // Centre both fields so the sheet's average stays 0.5.
  for (const field of [heights, density]) {
    let mean = 0
    for (let i = 0; i < n; i++) mean += field[i]
    mean /= n
    for (let i = 0; i < n; i++) field[i] -= mean
  }
  // Hollows: from the lowest 4 % of the surface (their rim) to its lowest
  // 1.5 % (wholly out of reach).
  const sorted = Float32Array.from(heights).sort()
  const deep = sorted[Math.floor(n * 0.015)], shallow = sorted[Math.floor(n * 0.04)]
  const marks = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) {
    const pit = Math.min(1, Math.max(0, (shallow - heights[i]) / (shallow - deep)))
    marks[i * 4] = Math.round(Math.min(1, speck[i]) * 255)
    marks[i * 4 + 1] = Math.round(pit * pit * (3 - 2 * pit) * 255)
    marks[i * 4 + 3] = 255
  }
  return { fibre: fibreBytes(heights, size, density), marks }
}

// Rice paper (kozo, the unryu kind sold as rice paper): a thin sheet whose
// look-through is all formation, flocs from a few millimetres to a few
// centimetres, crossed by long kozo strands, 8 to 30 mm, that wander and
// curl. The strands lie flat in the sheet and are denser than it: whiter and
// more opaque in the light through it, hardly raised. A fine felt of short
// pulp between them. Splatted bilinearly, so a one-texel strand stays
// continuous at any angle.
export function makeRiceFibre(size = 512) {
  const n = size * size
  const heights = new Float32Array(n), density = new Float32Array(n)
  let seed = 0x6a09e667
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
  const wrap = (v) => ((v % size) + size) % size
  const splat = (x, y, value, relief) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy
    const x0 = wrap(ix), x1 = wrap(ix + 1), y0 = wrap(iy) * size, y1 = wrap(iy + 1) * size
    const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy
    heights[y0 + x0] += value * relief * w00; heights[y0 + x1] += value * relief * w10; heights[y1 + x0] += value * relief * w01; heights[y1 + x1] += value * relief * w11
    density[y0 + x0] += value * w00; density[y0 + x1] += value * w10; density[y1 + x0] += value * w01; density[y1 + x1] += value * w11
  }
  // [cells across the tile, amplitude, share in the relief]
  for (const [cells, amp, relief] of [[4, 0.14, 0.2], [8, 0.22, 0.2], [16, 0.16, 0.25], [32, 0.09, 0.4], [64, 0.05, 0.6]]) {
    const grid = new Float32Array(cells * cells)
    for (let i = 0; i < grid.length; i++) grid[i] = random() - 0.5
    for (let y = 0; y < size; y++) {
      const fy = y / size * cells, iy = Math.floor(fy); let ty = fy - iy; ty = ty * ty * (3 - 2 * ty)
      const r0 = (iy % cells) * cells, r1 = ((iy + 1) % cells) * cells
      for (let x = 0; x < size; x++) {
        const fx = x / size * cells, ix = Math.floor(fx); let tx = fx - ix; tx = tx * tx * (3 - 2 * tx)
        const c0 = ix % cells, c1 = (ix + 1) % cells
        const v = (grid[r0 + c0] * (1 - tx) + grid[r0 + c1] * tx) * (1 - ty) + (grid[r1 + c0] * (1 - tx) + grid[r1 + c1] * tx) * ty
        heights[y * size + x] += v * amp * relief; density[y * size + x] += v * amp
      }
    }
  }
  for (let i = 0; i < n / 10; i++) {
    let x = random() * size, y = random() * size
    const angle = random() * Math.PI * 2, length = 2 + random() * 6, value = (random() - 0.5) * 0.14
    for (let j = 0; j < length; j++) { splat(x, y, value * Math.sin(Math.PI * (j + 0.5) / length), 0.6); x += Math.cos(angle); y += Math.sin(angle) }
  }
  for (let i = 0; i < n / 1300; i++) {
    let x = random() * size, y = random() * size, angle = random() * Math.PI * 2, turn = (random() - 0.5) * 0.05
    const length = 40 + random() * 110, value = 0.18 + random() * 0.2
    for (let j = 0; j < length; j++) {
      splat(x, y, value * Math.sqrt(Math.max(0, Math.sin(Math.PI * (j + 0.5) / length))), 0.12)
      x += Math.cos(angle); y += Math.sin(angle)
      turn += (random() - 0.5) * 0.03; turn *= 0.97; angle += turn
    }
  }
  for (const field of [heights, density]) {
    let mean = 0
    for (let i = 0; i < n; i++) mean += field[i]
    mean /= n
    for (let i = 0; i < n; i++) field[i] -= mean
  }
  return fibreBytes(heights, size, density)
}

// Heights to tileable unit normals (RGB); density (A), the heights themselves
// unless a separate field is given.
function fibreBytes(heights, size, density = heights) {
  const at = (x, y) => ((y % size + size) % size) * size + ((x % size + size) % size)
  const result = new Uint8Array(size * size * 4)
  const byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const gx = (heights[at(x + 1, y)] - heights[at(x - 1, y)]) * 2.2, gy = (heights[at(x, y + 1)] - heights[at(x, y - 1)]) * 2.2
    const l = Math.hypot(gx, gy, 1)
    const i = (y * size + x) * 4
    result[i] = byte(0.5 - gx / l * 0.5); result[i + 1] = byte(0.5 - gy / l * 0.5); result[i + 2] = byte(0.5 + 0.5 / l)
    result[i + 3] = byte(0.5 + density[y * size + x] * 0.9)
  }
  return result
}

// Upload sizing is a hard memory bound, independent of the number of pages.
export function artworkSize(width, height, maxSize, budget = TEXTURE_BUDGET / TEXTURE_LIMIT) {
  const scale = Math.min(1, maxSize / Math.max(width, height), Math.sqrt(budget / (width * height * 4 * 4 / 3)))
  return [Math.max(1, Math.floor(width * scale)), Math.max(1, Math.floor(height * scale))]
}

// How much of the room's light is missed on the pages left and right of a
// leaf in the air. It takes part of the sky away and, being paper, gives back
// what falls on it: on its lit side as much as it takes, on its dark side less.
function roomBeside({ leaf, leafPose, light: { direction: [x, , z] } }) {
  if (!leaf || !leafPose) return [0, 0]
  const at = leaf.side > 0 ? leafPose.theta : Math.PI - leafPose.theta, lit = Math.cos(at) * z - Math.sin(at) * x
  return [lit, -lit].map((face) => 0.3 * (1 - smoothstep(0, 0.4, face)))
}

export class PaperRenderer {
  // preserve: keep the last frame readable after it has been shown (a catalogue
  // card's canvas is copied with its card, see print-card.js).
  constructor(canvas, { resolveUrl, invalidate, onError, preserve = false }) {
    Object.assign(this, { canvas, resolveUrl, invalidate, onError })
    this.textures = new Map()
    this.urls = new Map()
    this.detail = new Map()
    this.detailUrls = new Map()
    this.detailClock = 0
    this.detailLimit = globalThis.matchMedia?.("(pointer: coarse)").matches ? DETAIL_LIMIT_COARSE : DETAIL_LIMIT
    this.queue = []
    this.destroyed = false
    this.size = { width: 0, height: 0 }
    this.stats = { drawCalls: 0, triangles: 0, textureBytes: 0, loadedTextures: 0, pendingTextures: 0, maskPasses: 0, pixels: 0, ready: false, cpuMs: 0 }
    this.maskPasses = 0
    this.totalUploads = 0
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, depth: true, stencil: false, powerPreference: "default", preserveDrawingBuffer: preserve })
    if (!gl) throw new Error("WebGL2 is unavailable")
    this.gl = gl
    this.maxTextureSize = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE))
    this.anisotropy = gl.getExtension("EXT_texture_filter_anisotropic")
    this.anisotropyLevel = this.anisotropy ? Math.min(16, gl.getParameter(this.anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1
    this.compiler = gl.getExtension("KHR_parallel_shader_compile")
    const shadow = ["Mask", "Light", "MaskMin", "MaskSize", "MaskOn", "MaskCells", "MaskSoft", "Through", "Room", "LooseSheets", "LoosePlace", "LooseLies", "LooseSize", "LooseRest", "LooseSoft", "LooseMuch"]
    this.starting = {}
    this.starting.paper = startProgram(gl, surfaceVertex, paperFragment, ["ViewProjection", ...shadow, "Face", "Reverse", "Fiber", "FaceCrop", "FaceFit", "ReverseCrop", "ReverseFit", "FiberScale", "FlipU", "NormalSign", "Aspect", "Tint", "Eye", "Lies", "Piles", "Saddle", "Grain", "Roughness", "InkGloss", "ShowThrough", "InkBlack", "InkSaturation", "Formation", "Toner", "Marks", "Flecks", "Pits", "Spread", "Key", "Ambient", "Specular", "Exposure", "SpineShade", "Receive", "Transmit", "Softness", "Inset", "Film", "SeeThrough", "Rest", "Under", "Cockle", "KeyShare", "Behind", "OverPage", "OverSheet", "OverGap", "Slant", "Outline", "Shown", "Seam", "FaceFiner", "ReverseFiner", "Finer", "FinerFit", "Plies", "Join", "Freed", "Shows"])
    this.starting.edge = startProgram(gl, surfaceVertex, edgeFragment, ["ViewProjection", ...shadow, "Tint", "Eye", "Leaves", "Stair", "Higher", "Ply", "Count", "Low", "Lies", "Piles", "Saddle", "Key", "Ambient", "Exposure"])
    this.starting.floor = startProgram(gl, surfaceVertex, floorFragment, ["ViewProjection", ...shadow, "Sides", "Block", "Lies", "Piles", "Saddle", "Ends", "Short", "Reach", "Left", "SoftBox", "KeyShare", "Loose", "Aspect", "Eye", "Ground", "Roll", "Sheets", "Sheet", "SheetHigh", "LooseGround", "LooseShare"])
    this.starting.mask = startProgram(gl, maskVertex, maskFragment, ["Rays", "MaskMin", "MaskSize", "MaskCells", "Bed", "Hinge", "Lies", "Piles", "Saddle"])
    this.vao = gl.createVertexArray()
    gl.bindVertexArray(this.vao)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    this.blank = this.makeTexture()
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]))
    this.fibres = new Map()
    this.createMask()
    this.leafGrid = createGrid(...PAGE_GRID)
    this.leafBuffer = this.createBuffer(this.leafGrid, gl.DYNAMIC_DRAW)
    // Its two plies, if it is folded (fillPly): made when there is such a leaf.
    this.plyBuffers = null
    // The leaf as the light sees it: every other line of its mesh is enough.
    this.leafOutline = { ...this.leafBuffer, ibo: gl.createBuffer(), count: 0 }
    {
      const [columns, rows] = PAGE_GRID, half = createGrid(columns / 2, rows / 2).indices
      const indices = half.map((i) => { const c = i % (columns / 2 + 1), r = (i - c) / (columns / 2 + 1); return r * 2 * (columns + 1) + c * 2 })
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.leafOutline.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
      this.leafOutline.count = indices.length
    }
    this.stackBuffers = new Map()
    // The sheets behind a folded book's page (fanMesh), from the inside out.
    this.foldGrid = createGrid(...FOLD_GRID)
    this.fanBuffers = []
    // The nets of a book in the air (frame.loose), by sheet.
    this.looseBuffers = new Map()
    this.floorBuffer = this.createBuffer({ vertices: new Float32Array(32), indices: new Uint16Array([0, 1, 2, 1, 3, 2]) }, gl.DYNAMIC_DRAW)
    this.layTable(-1, 1, -1, 1)
  }

  // Whether the programs can be used without waiting for the compiler.
  compiled() {
    if (!this.starting) return true
    const gl = this.gl, ext = this.compiler, all = Object.values(this.starting)
    if (ext && !all.every((p) => gl.getProgramParameter(p.handle, ext.COMPLETION_STATUS_KHR))) return false
    for (const [name, started] of Object.entries(this.starting)) this[name] = finishProgram(gl, started)
    this.starting = null
    this.toPrime = ["floor", "edge", "paper", "mask"]
    return true
  }
  // Metal builds a program's pipeline on its first draw (the first time a
  // machine meets it: 150 ms for the paper, 27 to 47 for the others), whatever
  // is drawn. So each is built on its own, with a triangle of no area, and the
  // next one only once the GPU is done with it (the fence): asked for
  // together they hold the page's own frames up for a quarter of a second.
  primed() {
    const gl = this.gl
    if (this.primeUntil) {
      if (performance.now() < this.primeUntil) return false
      this.primeUntil = 0
    }
    if (this.fence) {
      if (gl.getSyncParameter(this.fence, gl.SYNC_STATUS) !== gl.SIGNALED) return false
      gl.deleteSync(this.fence); this.fence = null
    }
    if (!this.toPrime?.length) return true
    const name = this.toPrime.shift(), mask = name === "mask"
    if ((mask && !this.maskAvailable) || (APPLE && builtBefore.has(name))) return this.primed()
    builtBefore.add(name)
    gl.bindFramebuffer(gl.FRAMEBUFFER, mask ? this.maskFramebuffer : null)
    gl.viewport(0, 0, 1, 1)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, mask ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA)
    if (name === "floor") gl.disable(gl.DEPTH_TEST); else gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(mask ? gl.LESS : gl.LEQUAL)
    this.bind(this[name], this.floorBuffer)
    gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0)
    this.stats.drawCalls = 1
    gl.depthFunc(gl.LEQUAL); gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    // In WebKit the fence itself waits for the GPU process: give the build
    // its time instead, with no call that would wait for it.
    if (APPLE) this.primeUntil = performance.now() + (name === "paper" ? 190 : 70)
    else { this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush() }
    return false
  }

  makeTexture(mipmapped = false) {
    const gl = this.gl, texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmapped ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (mipmapped && this.anisotropy) gl.texParameterf(gl.TEXTURE_2D, this.anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, this.anisotropyLevel)
    return texture
  }

  // A stock's fibre tile (FIBRES), uploaded the first time a stock uses it.
  fibreTexture(id) {
    const key = Object.hasOwn(FIBRES, id) ? id : "pulp"
    let entry = this.fibres.get(key)
    if (!entry) {
      const gl = this.gl, recipe = FIBRES[key]
      if (!fibreCache.has(key)) fibreCache.set(key, recipe.make(recipe.size))
      // A recipe makes the fibre bytes, or { fibre, marks } for a sheet with
      // specks and pits. Uploaded on the fibre's own unit, so a first use
      // never displaces the shadow mask bound to unit 3.
      const made = fibreCache.get(key)
      const upload = (bytes) => {
        const texture = this.makeTexture(true)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, recipe.size, recipe.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
        gl.generateMipmap(gl.TEXTURE_2D)
        return texture
      }
      gl.activeTexture(gl.TEXTURE2)
      entry = { texture: upload(made.fibre ?? made), marks: made.marks ? upload(made.marks) : null, scale: recipe.scale }
      this.fibres.set(key, entry)
    }
    return entry
  }

  createMask() {
    const gl = this.gl
    this.maskTexture = this.makeTexture()
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST)
    gl.texStorage2D(gl.TEXTURE_2D, Math.log2(MASK_SIZE) + 1, gl.RGBA8, MASK_SIZE, MASK_SIZE)
    this.maskDepth = gl.createRenderbuffer()
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.maskDepth)
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, MASK_SIZE, MASK_SIZE)
    this.maskFramebuffer = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.maskFramebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.maskTexture, 0)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.maskDepth)
    this.maskAvailable = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }
  // The studio's light as rays, and the ground their shadows can reach.
  raysFor(direction, softness, aspect) {
    const key = [...direction, softness, aspect].join(",")
    if (this.rays?.key !== key) { const rays = lightRays(direction, softBox(softness)); this.rays = { key, rays, ...shadowField(rays, aspect) } }
    return this.rays
  }

  createBuffer(mesh, usage) {
    const gl = this.gl
    const vbo = gl.createBuffer(), ibo = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, usage)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW)
    return { vbo, ibo, count: mesh.indices.length, key: "" }
  }
  // The table: only as much of it as a shadow can fall on.
  layTable(x0, x1, y0, y1) {
    const key = [x0, x1, y0, y1].join("/")
    if (this.floorBuffer.key === key) return
    this.floorBuffer.key = key
    this.updateBuffer(this.floorBuffer, { vertices: new Float32Array([[x0, y0], [x1, y0], [x0, y1], [x1, y1]].flatMap(([x, y]) => [x, y, 0, 0, 0, 1, 0, 0])) })
  }
  updateBuffer(buffer, mesh) {
    const gl = this.gl
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer.vbo)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.vertices)
  }
  // How the pages of a booklet stapled through the fold lie, left and right (saddleLies; null: another binding),
  // how far its open sheets reach out under them, and how far under it the table is.
  lieUniforms(u, lie, table = 0, stairs = null, lamp = 0) {
    const gl = this.gl
    if (!lie) { gl.uniform4f(u.Saddle, 0, 0, 0, 0); if (stairs !== null) { gl.uniform2f(u.Short, 0, 0); gl.uniform3f(u.Ends, 0, 0, 0) } return }
    const [a, b] = lie; gl.uniform4fv(u.Lies, [...a.of, ...b.of]); gl.uniform4f(u.Piles, a.top, a.reach, b.top, b.reach); gl.uniform4f(u.Saddle, 1, stairs?.[-1].out ?? 0, stairs?.[1].out ?? 0, table)
    // (lamp: how far its light throws a shadow sideways, for a height of one. So far the sheets reach out from under it.)
    const end = ({ top }, { out, ply }) => Math.max(Math.min(ply, top), top - out / Math.max(1e-3, Math.abs(lamp)))
    if (stairs) { gl.uniform3f(u.Ends, end(a, stairs[-1]), end(b, stairs[1]), 1 - table / TABLE); gl.uniform2f(u.Short, 1 - a.wide, 1 - b.wide) }
  }
  deleteBuffer(buffer) { this.gl.deleteBuffer(buffer.vbo); this.gl.deleteBuffer(buffer.ibo) }

  // Stacks only change when a spread or a material setting changes.
  stackMesh(stack, aspect, mech) {
    const key = [stack.side, stack.top, stack.rise, stack.base, stack.leaves, aspect, stack.lies?.angle, stack.lies?.l].join("/")
    let entry = this.stackBuffers.get(stack.side)
    if (entry?.key === key) return entry
    if (entry) { this.deleteBuffer(entry.top); this.deleteBuffer(entry.edges) }
    const pose = stackPose({ side: stack.side, aspect, mech, rise: stack.rise, base: stack.base, lies: stack.lies })
    const grid = fillLeaf(createGrid(...PAGE_GRID), pose)
    const edges = stackEdges(pose, stack.top, stack.leaves, { lap: stack.lies ? 0.006 : 0 })
    entry = { key, top: this.createBuffer(grid, this.gl.STATIC_DRAW), edges: this.createBuffer(edges, this.gl.STATIC_DRAW) }
    this.stackBuffers.set(stack.side, entry)
    return entry
  }
  // A sheet rolled back behind a folded book's page (bookLayout's fan), refilled
  // only while its roll or its fold moves. frame: given for the leaf on its way to
  // them or from them, which is still a turning leaf in part (sheet.free).
  fanMesh(index, sheet, frame = null) {
    let buffer = this.fanBuffers[index]
    if (!buffer) buffer = this.fanBuffers[index] = this.createBuffer(this.foldGrid, this.gl.DYNAMIC_DRAW)
    const { roll, fold, z0, lift = 0, from = roll.aspect, hair, dip, lies = null } = sheet, free = frame?.leafPose ? sheet.free || 0 : 0
    const key = [roll.foot, roll.head, roll.aspect, fold, z0, lift, from, hair, dip, lies ? `${lies.key}/${lies.share}` : "", free, free ? frame.leafKey : ""].join("/")
    if (buffer.key !== key) {
      fillFold(this.foldGrid, sheet); if (free) freeFold(this.foldGrid, frame.leafPose, free)
      this.updateBuffer(buffer, this.foldGrid); buffer.key = key
    }
    return buffer
  }

  // A sheet of a book that is taken apart (print-loose-model.js): its net is another one in
  // every frame. Each leaf keeps its buffer until the book is whole again.
  looseMesh(name, { grid }) {
    let buffer = this.looseBuffers.get(name)
    if (buffer && buffer.count !== grid.indices.length) { this.deleteBuffer(buffer); buffer = null }
    if (buffer) this.updateBuffer(buffer, grid)
    else this.looseBuffers.set(name, buffer = this.createBuffer(grid, this.gl.DYNAMIC_DRAW))
    return buffer
  }
  // The program that only a book in the air needs (render, hide). Metal builds it on its first draw:
  // that is done with a triangle of no area, while the book still lies there (frame.near).
  coverProgram(first = false) {
    if (this.cover) return this.cover
    const gl = this.gl
    this.cover = finishProgram(gl, startProgram(gl, surfaceVertex, coverFragment, ["ViewProjection", "Inset", "Freed", "Outline"]))
    if (first) {
      this.bind(this.cover, this.floorBuffer); gl.colorMask(false, false, false, false); gl.depthMask(false)
      gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0); gl.colorMask(true, true, true, true); gl.depthMask(true)
    }
    return this.cover
  }
  // The same for the staples (drawStaples; frame.stitched): of a booklet stapled through the fold one sees them first as a
  // page comes down on its middle spread, and there it would halt for that. (Drawn as they are, but nowhere.)
  stapleProgram(first = false) {
    if (this.staple) return this.staple
    const gl = this.gl
    this.staple = finishProgram(gl, startProgram(gl, stapleVertex, stapleFragment, ["ViewProjection", "At", "Eye", "Light", "Air", "Fat"]));
    // (Driven in, one sees the wire alone; drawn out, its legs too.)
    [this.stapleBuffer, this.drawnStaple] = [false, true].map((legs) => { const { v, idx } = stapleMesh({ legs }); return this.createBuffer({ vertices: v, indices: idx }, gl.STATIC_DRAW) })
    if (first) { this.bind(this.staple, this.stapleBuffer); gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0) }
    return this.staple
  }
  // The sheets that lie over what is drawn next, as its light sees them.
  // much: how much of that counts. (A sheet that is still rolled up behind a folded book's page has the
  // light it has there; and at rest one side of a book throws no shadow on the other, however much
  // lower that lies: it comes as the sheets come off, loose.casts.)
  looseLight(u, over, much = 1) {
    const gl = this.gl, few = over.slice(0, LOOSE_SHEETS)
    gl.uniform1i(u.LooseSheets, few.length); gl.uniform1f(u.LooseMuch, much)
    if (few.length) for (const [name, key] of [[u.LoosePlace, "place"], [u.LooseLies, "lies"], [u.LooseSize, "size"], [u.LooseRest, "rest"]]) gl.uniform4fv(name, few.flatMap((light) => light[key]))
  }

  /* ---------------- textures ---------------- */
  url(page) {
    if (!page?.src) return null
    if (!this.urls.has(page.src)) this.urls.set(page.src, this.resolveUrl(page.src))
    return this.urls.get(page.src)
  }
  entry(page) { return this.textures.get(this.url(page)) }
  texture(page) { return this.detailEntry(page)?.texture || this.entry(page)?.texture || this.blank }
  // The detail texture of a page once it is ready, else null.
  detailUrl(page) {
    if (!page?.hd) return null
    if (!this.detailUrls.has(page.hd)) this.detailUrls.set(page.hd, this.resolveUrl(page.hd))
    return this.detailUrls.get(page.hd)
  }
  detailEntry(page) {
    const url = this.detailUrl(page), item = url && this.detail.get(url)
    return item?.state === "ready" ? item : null
  }
  // How far it has come in over the base picture, from the first frame that draws it.
  // With no base to come in over it is there at once.
  detailShare(item, base) {
    if (!item) return 0
    if (base?.state !== "ready") item.faded = Infinity
    item.faded ??= 0
    const share = smoothstep(0, DETAIL_FADE, item.faded)
    if (share < 1) this.invalidate()
    return share
  }
  // Detail for the pages being drawn that want it (frame.detail): while
  // zoomed in, or where a page is drawn larger than its base image. The base
  // texture stays underneath until the detail has come in (detailShare) and stays
  // loaded, so nothing ever goes blank; the least recently wanted detail goes first.
  prepareDetail(pages, mayUpload = true) {
    const wanted = new Set(pages.map((p) => this.detailUrl(p)).filter(Boolean))
    const now = ++this.detailClock
    for (const url of wanted) {
      let item = this.detail.get(url)
      if (!item) { item = { state: "queued", texture: null, image: null, width: 0, height: 0, bytes: 0, used: now }; this.detail.set(url, item) }
      item.used = now
    }
    const spare = [...this.detail].filter(([url]) => !wanted.has(url)).sort((a, b) => a[1].used - b[1].used)
    while (this.detail.size > this.detailLimit && spare.length) this.removeDetail(...spare.shift())
    const busy = [...this.detail.values()].some((i) => i.state === "loading")
    const next = busy ? null : [...this.detail].find(([url, i]) => wanted.has(url) && i.state === "queued")
    if (next) this.loadDetail(...next)
    const decoded = mayUpload && [...this.detail.values()].find((i) => i.state === "decoded")
    if (decoded) this.uploadDetail(decoded)
    else if (!mayUpload && [...this.detail.values()].some((i) => i.state === "decoded")) this.invalidate()
  }
  loadDetail(url, item) {
    item.state = "loading"
    const picture = item.picture = loadPicture(url, "low")
    picture.ready.then((image) => {
      if (this.destroyed || this.detail.get(url) !== item) { image.close?.(); return }
      item.image = image
      item.width = image.naturalWidth || image.width; item.height = image.naturalHeight || image.height; item.state = "decoded"
      this.invalidate()
    }, () => {
      // A detail image that cannot load just leaves the base texture.
      if (this.destroyed || this.detail.get(url) !== item) return
      item.state = "failed"; item.image = null
    })
  }
  uploadDetail(item) {
    const gl = this.gl
    try {
      const [w, h] = artworkSize(item.width, item.height, this.maxTextureSize, DETAIL_BUDGET)
      let source = item.image
      if (w !== item.width || h !== item.height) {
        const resized = document.createElement("canvas"); resized.width = w; resized.height = h
        const ctx = resized.getContext("2d"); ctx.imageSmoothingQuality = "high"; ctx.drawImage(source, 0, 0, w, h); source = resized
      }
      gl.activeTexture(gl.TEXTURE0)
      item.texture = this.makeTexture(true)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source)
      gl.generateMipmap(gl.TEXTURE_2D)
      item.width = w; item.height = h; item.bytes = Math.ceil(w * h * 4 * 4 / 3); item.state = "ready"
    } catch {
      if (item.texture) gl.deleteTexture(item.texture)
      item.texture = null; item.state = "failed"
    } finally { item.image?.close?.(); item.image = null }
    this.invalidate()
  }
  removeDetail(url, item) {
    if (item.state === "loading") item.picture?.cancel()
    item.image?.close?.()
    if (item.texture) this.gl.deleteTexture(item.texture)
    this.detail.delete(url)
  }
  removeTexture(url, item) {
    if (item.state === "loading") item.picture?.cancel()
    item.image?.close?.()
    if (item.texture) this.gl.deleteTexture(item.texture)
    this.textures.delete(url)
  }
  // Required pages first, then the pages one turn away in either direction,
  // then the wider neighbourhood. The working set is chosen before anything is
  // evicted so two halves of one spread file never evict each other.
  // aside: one picture more, or several, that take none of them its place.
  prepareTextures(required, preload, aside = null) {
    const ordered = new Map()
    for (const page of [...required, ...preload]) { const url = this.url(page); if (url && !ordered.has(url)) ordered.set(url, page) }
    const requiredCount = new Set(required.map((p) => this.url(p)).filter(Boolean)).size
    const selected = new Map([...ordered].slice(0, Math.max(TEXTURE_LIMIT, requiredCount)))
    for (const page of [aside].flat()) if (this.url(page) && !selected.has(this.url(page))) selected.set(this.url(page), page)
    for (const [url, item] of this.textures) if (!selected.has(url)) this.removeTexture(url, item)
    for (const [url, page] of selected) if (!this.textures.has(url)) this.textures.set(url, { page, state: "queued", texture: null, width: 0, height: 0, bytes: 0 })
    this.queue = [...selected.keys()]
    this.pump()
  }
  pump() {
    if (this.destroyed) return
    let inFlight = [...this.textures.values()].filter((i) => i.state === "loading").length
    for (const url of this.queue) {
      if (inFlight >= 3) break
      const item = this.textures.get(url)
      if (!item || item.state !== "queued") continue
      inFlight++
      item.state = "loading"
      const picture = item.picture = loadPicture(url)
      picture.ready.then((image) => {
        if (this.destroyed || this.textures.get(url) !== item) { image.close?.(); return }
        item.image = image
        item.width = image.naturalWidth || image.width; item.height = image.naturalHeight || image.height
        item.state = "decoded"
        this.invalidate()
      }, () => {
        if (this.destroyed || this.textures.get(url) !== item) return
        item.state = "failed"; item.image = null
        if (!item.page.spare) this.onError(item.page)
        this.pump(); this.invalidate()
      })
    }
  }
  // One upload per frame keeps a turn from hitching while neighbours load.
  uploadOne(priority) {
    const gl = this.gl
    const ordered = [...priority.map((p) => this.url(p)), ...this.queue]
    const item = ordered.map((url) => this.textures.get(url)).find((i) => i?.state === "decoded")
    if (!item) return
    try {
      const [w, h] = artworkSize(item.width, item.height, this.maxTextureSize)
      let source = item.image
      if (w !== item.width || h !== item.height) {
        const resized = document.createElement("canvas"); resized.width = w; resized.height = h
        const ctx = resized.getContext("2d"); ctx.imageSmoothingQuality = "high"; ctx.drawImage(source, 0, 0, w, h); source = resized
      }
      gl.activeTexture(gl.TEXTURE0)
      item.texture = this.makeTexture(true)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source)
      gl.generateMipmap(gl.TEXTURE_2D)
      item.bytes = Math.ceil(w * h * 4 * 4 / 3); item.state = "ready"; this.totalUploads++
    } catch {
      if (item.texture) gl.deleteTexture(item.texture)
      item.texture = null; item.state = "failed"; this.onError(item.page)
    } finally { item.image?.close?.(); item.image = null }
    this.pump()
    if ([...this.textures.values()].some((i) => i.state === "decoded" || i.state === "loading")) this.invalidate()
  }
  retry() {
    for (const item of this.textures.values()) if (item.state === "failed") item.state = "queued"
    this.pump(); this.invalidate()
  }
  // Whether the picture of a page is really there (areReady also counts one that failed).
  has(page) { return Boolean(page) && (!this.url(page) || this.entry(page)?.state === "ready") }
  areReady(pages) { return pages.filter(Boolean).every((page) => !this.url(page) || ["ready", "failed"].includes(this.entry(page)?.state)) }
  setSize(width, height) { this.size = { width, height }; this.invalidate() }

  /* ---------------- drawing ---------------- */
  bind(program, buffer) {
    const gl = this.gl
    gl.useProgram(program.handle)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer.vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer.ibo)
    for (let i = 0; i < 4; i++) gl.disableVertexAttribArray(i)
    program.a.forEach((location, i) => {
      if (location < 0) return
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, [3, 3, 2][i], gl.FLOAT, false, 32, [0, 12, 24][i])
    })
  }
  draw(buffer) {
    this.gl.drawElements(this.gl.TRIANGLES, buffer.count, this.gl.UNSIGNED_SHORT, 0)
    this.stats.drawCalls++; this.stats.triangles += buffer.count / 3
  }
  // What holds a folded book up, for its shadow on the table (floorFragment).
  // raised: how far a hand has taken it off that table. The answer: how high that is, under the middle of the page.
  floorFan(fan, camera, aspect, raised = 0) {
    const gl = this.gl, u = this.floor.u, shown = fan.slice(-FAN_SHEETS), outer = fan.at(-1)
    gl.uniform1i(u.Sheets, shown.length)
    if (!outer) return
    // Under the outermost sheet as it lies once it is round; it comes to lie so.
    const held = Math.max(...fan.map((sheet) => sheet.fold)), round = (sheet) => ({ ...sheet, fold: 1 }), [low, slope] = sheetLies(round(outer))
    const { foot, head } = outer.roll
    gl.uniform3fv(u.Eye, camera.eye); gl.uniform2f(u.Ground, held * low - raised, held * slope)
    gl.uniform3f(u.Roll, held * (foot + head) / 2, held * (head - foot) / aspect, held)
    // A sheet still on its way round has its shadow where it is seen, not yet where
    // it will lie: turned about its tip, and smaller, as far as its upper corner is.
    const seen = ({ roll, fold, z0 }) => {
      if (fold >= 1) return [Math.cos(roll.taken), Math.sin(roll.taken)]
      const [ex, ey, ez] = camera.eye, [to, at] = [1, fold].map((f) => foldPoint(roll, f, z0, 1, aspect / 2, [0, 0, 0])), k = (ez - to[2]) / (ez - at[2])
      const x = ex + (at[0] - ex) * k, y = ey + (at[1] - ey) * k + roll.tip, x1 = to[0], y1 = to[1] + roll.tip
      const angle = roll.taken + Math.atan2(x1, y1) - Math.atan2(x, y), size = Math.hypot(x1, y1) / Math.hypot(x, y)
      return [Math.cos(angle) * size, Math.sin(angle) * size]
    }
    gl.uniform4fv(u.Sheet, shown.flatMap((sheet) => [...seen(sheet), sheet.roll.tip, smoothstep(0.86, 1, sheet.fold)]))
    gl.uniform2fv(u.SheetHigh, shown.flatMap((sheet) => { const [z, k] = sheetLies(round(sheet)); return [z + TABLE, k] }))
    return held * low - raised
  }
  shadowUniforms(p, frame) {
    const gl = this.gl, u = p.u
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.maskTexture)
    gl.uniform1i(u.Mask, 3)
    gl.uniform3fv(u.Light, frame.light.direction)
    gl.uniform2fv(u.MaskMin, frame.mask.min); gl.uniform2fv(u.MaskSize, frame.mask.size)
    gl.uniform1f(u.MaskOn, frame.mask.on ? 1 : 0); gl.uniform1f(u.MaskCells, MASK_SIZE); gl.uniform1f(u.MaskSoft, frame.mask.soft)
    gl.uniform3fv(u.Through, frame.mask.through); gl.uniform2fv(u.Room, frame.mask.room)
    gl.uniform1i(u.LooseSheets, 0); gl.uniform1f(u.LooseSoft, softBox(frame.settings.softness))
  }
  faceUniforms(u, face, reverse, aspect) {
    const gl = this.gl, finer = [], finerFit = []
    for (const [page, unit, over, crop, fit] of [[face, gl.TEXTURE0, gl.TEXTURE5, u.FaceCrop, u.FaceFit], [reverse, gl.TEXTURE1, gl.TEXTURE6, u.ReverseCrop, u.ReverseFit]]) {
      const base = this.entry(page), detail = this.detailEntry(page), share = this.detailShare(detail, base), coming = share > 0 && share < 1, item = share < 1 ? base : detail
      gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D, item?.texture || this.blank)
      gl.uniform4f(crop, ...(page?.crop || [0, 1]), 0, 1); gl.uniform2fv(fit, pageTextureFit(item?.width, item?.height, page?.crop, aspect))
      if (coming) { gl.activeTexture(over); gl.bindTexture(gl.TEXTURE_2D, detail.texture) }
      finer.push(coming ? share : 0); finerFit.push(...pageTextureFit(detail?.width, detail?.height, page?.crop, aspect))
    }
    gl.uniform2fv(u.Finer, finer); gl.uniform4fv(u.FinerFit, finerFit)
    gl.uniform1f(u.Shown, 1)
  }
  // The same for a sheet of which only the head is seen: both its faces lie in one
  // picture (fanStrip).
  stripUniforms(u, art, face, reverse, aspect) {
    const gl = this.gl, texture = this.texture(art.page)
    for (const [unit, crop, fit, index] of [[gl.TEXTURE0, u.FaceCrop, u.FaceFit, face], [gl.TEXTURE1, u.ReverseCrop, u.ReverseFit, reverse]]) {
      const cell = fanStrip(index, art.count), [w, h] = cell.sheet
      gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.uniform4f(crop, cell.x / w, cell.width / w, cell.y / h, cell.width * aspect / h); gl.uniform2f(fit, 1, 1)
    }
    gl.uniform1f(u.Shown, FAN_STRIP.head / aspect)
  }

  // frame: { camera, aspect, stacks, leaf, leafPose, plies, fan, mech, settings, stock, light, preload, single, fold }
  // fold: the book is folded (bookLayout's fold); fan: the sheets behind its
  // page, from the inside out: { up, down, cover, roll, fold, lift, z0, over,
  // shadowOnly: the table without the booklet that throws its shadow there. reach: how far from a
  // stapled booklet the shade round it goes (page widths).
  // strip }. strip: only its head is drawn, from fanArt ({ page, count }: the one
  // picture of all the pages' heads, and how many there are).
  // dips: how far its pages still dip into the binding, as an open book's do, on
  // the way from the one layout to the other (pageLies).
  // raised: how far (page widths) the book is off the table while it folds or opens.
  // rounding: the last of them is the leaf, on its way round to them or from
  // them; leaf and leafPose say how it stands beside the page.
  // loose: the book is taken apart or put together (print-loose-model.js, looseAt): its sheets in
  // the air, each with the page it shows; stacks are what is still in its pile, and bound says how
  // the book lies whose shadow it has at the nearer end of the way: { stacks, fan, single }.
  // seen: which part of the canvas is in the window, from its top, 0 to 1. near: it may be taken apart
  // any moment.
  render(frame) {
    if (this.destroyed || this.gl.isContextLost()) return false
    const started = performance.now()
    const gl = this.gl
    const { width, height } = this.size
    if (width < 1 || height < 1) return false
    const beat = Math.min(DETAIL_STEP, started - (this.drawnAt ?? started))
    this.drawnAt = started
    for (const item of this.detail.values()) if (item.faded !== undefined) item.faded += beat
    const settings = frame.settings, stock = frame.stock, aspect = frame.aspect
    const [w, h] = framebufferSize(width, height, globalThis.devicePixelRatio || 1, settings.quality, Boolean(frame.loupe))
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h }
    // (Without the picture of the heads the book does without those sheets.)
    const loose = frame.loose || null, bound = loose ? 1 - loose.release : 1
    const heads = this.entry(frame.fanArt?.page)?.state !== "failed", fan = heads ? frame.fan || [] : (frame.fan || []).filter((sheet) => !sheet.strip), asFolded = frame.fold ? 1 - (frame.dips ?? 0) : 0
    // How far under the book the table lies: folded back on itself it is held up by its own sheets, but closed it lies on it.
    const table = TABLE * asFolded * (1 - (frame.shut ?? 0))
    const required = [...frame.stacks.flatMap((s) => [s.page, s.reverse, s.under]), ...(frame.leaf ? [frame.leaf.up, frame.leaf.down] : []), ...(loose ? loose.sheets.flatMap((s) => [s.page, s.reverse]) : []), ...fan.flatMap((s) => (s.strip ? [frame.fanArt?.page] : [s.down, s.up]))].filter(Boolean)
    this.prepareTextures(required, frame.preload || [], frame.aside)
    this.stats.drawCalls = 0; this.stats.triangles = 0
    // Before the first complete frame nothing is drawn: no blank page is ever
    // seen, and each frame does one thing (a tile, a program or one upload).
    const papers = [stock.fibre, ...required.map((page) => page.paper?.fibre).filter(Boolean)]
    const missing = papers.filter((id) => !fibreReady(id))
    if (missing.length) { missing.forEach((id) => primeFibre(id).then(() => this.invalidate())); if (!this.drawn) return false }
    if (!this.compiled() || (!this.drawn && !this.primed())) { this.invalidate(); return false }
    const uploads = this.totalUploads
    this.uploadOne(required)
    // frame.detail: device px across one page as drawn, and whether zoomed.
    if (frame.detail) {
      // The faces seen, not the reverses that only show through.
      const seen = [...frame.stacks.flatMap((stack) => [stack.page, stack.under]), ...(frame.leaf ? [frame.leaf.up, frame.leaf.down] : []), fan.at(-1)?.up].filter(Boolean)
      const want = seen.filter((page) => {
        const base = this.entry(page)
        if (!page.hd || base?.state !== "ready") return false
        return frame.detail.zoomed || frame.detail.pagePixels > base.width * (page.crop?.[1] ?? 1) * 1.05
      })
      // Still one upload per frame: a detail waits for a frame without a base one.
      this.prepareDetail(want, this.totalUploads === uploads)
    }
    if (!this.drawn) {
      if (!required.every((page) => !this.url(page) || this.entry(page)?.state === "ready" || (page.spare && this.entry(page)?.state === "failed"))) return false
      // The last upload and the first drawing are two frames' work.
      if (this.totalUploads !== uploads) { this.invalidate(); return false }
      this.drawn = true
    }
    this.stats.drawCalls = 0; this.stats.triangles = 0
    const camera = frame.camera

    // Leaf geometry, then its shadow mask: the leaf laid down on the pages along
    // every ray of the light (maskVertex), each ray nearer than the one before,
    // so that none counts twice. The mask lies on the paper, wherever the book
    // is on the stage.
    const light = this.raysFor(frame.light.direction, settings.softness, aspect)
    // Some light comes through the sheet itself, the less the thicker it is. Red
    // film lets red through, where its two plies carry no silver (about a third).
    const leafLook = frame.leaf ? frame.leaf.up?.paper || frame.leaf.down?.paper || null : null
    const through = leafLook?.transmit ?? Math.min(0.5, settings.showThrough * 4)
    const lets = stock.film && !leafLook ? stock.tint.map((c) => 0.3 * linear(c) ** 2) : [through, through, through]
    // soft: how much coarser the mask is read for every unit of height (keptKey):
    // a small part of the way from the middle of a soft edge to its end.
    const soft = softBox(settings.softness) / frame.light.direction[2] ** 2 / (light.size[0] / MASK_SIZE) * 0.08
    frame.mask = { on: false, min: light.min, size: light.size, soft, through: lets, room: loose ? [1, 1] : roomBeside(frame) }
    if (frame.leafPose) {
      const key = frame.leafKey
      if (this.leafBuffer.key !== key && !frame.rounding) {
        // (The lip is there once the leaf leans to the left: then it points down under
        // the page. Before, it would show above the sheets behind; and a back cover has
        // no page beside it that would hide it.)
        const { alpha, side } = frame.leafPose, over = side > 0 ? alpha : Math.PI - alpha, page = frame.stacks.some((s) => s.side > 0)
        fillLeaf(this.leafGrid, frame.leafPose, frame.fold && page ? LEAF_LIP * smoothstep(1.6, 1.9, over) : 0)
        this.updateBuffer(this.leafBuffer, this.leafGrid); this.leafBuffer.key = key; this.maskKey = ""
        if (frame.plies > 1) {
          this.plyGrids ||= [1, -1].map(() => createGrid(...PAGE_GRID)); this.plyBuffers ||= this.plyGrids.map((grid) => this.createBuffer(grid, gl.DYNAMIC_DRAW))
          this.plyGrids.forEach((grid, i) => this.updateBuffer(this.plyBuffers[i], fillPly(grid, this.leafGrid, frame.leafPose, i ? -1 : 1)))
        }
      }
      const casts = frame.rounding ? this.fanMesh(fan.length - 1, fan.at(-1), frame) : this.leafOutline
      const maskKey = `${key}|${light.key}`
      if (this.maskAvailable) {
        frame.mask.on = true
        if (this.maskKey !== maskKey) {
          const { leaf } = frame, from = [leaf.base0, leaf.rise0], to = [leaf.base1, leaf.rise1]
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.maskFramebuffer)
          gl.viewport(0, 0, MASK_SIZE, MASK_SIZE)
          gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
          gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.CULL_FACE)
          gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
          this.bind(this.mask, casts)
          const u = this.mask.u
          gl.uniform2fv(u.Rays, light.rays); gl.uniform2fv(u.MaskMin, light.min); gl.uniform2fv(u.MaskSize, light.size); gl.uniform1f(u.MaskCells, MASK_SIZE)
          gl.uniform4fv(u.Bed, leaf.side > 0 ? [...to, ...from] : [...from, ...to]); this.lieUniforms(u, leaf.lies0 ? (leaf.side > 0 ? [leaf.lies1, leaf.lies0] : [leaf.lies0, leaf.lies1]) : null, table)
          gl.uniform1f(u.Hinge, Math.sin(frame.leafPose.alpha) * 0.02)
          gl.drawElementsInstanced(gl.TRIANGLES, casts.count, gl.UNSIGNED_SHORT, 0, KEY_RAYS * 2 + ROOM_RAYS)
          this.stats.drawCalls++; this.stats.triangles += casts.count / 3 * (KEY_RAYS * 2 + ROOM_RAYS)
          gl.depthFunc(gl.LEQUAL)
          gl.bindFramebuffer(gl.FRAMEBUFFER, null)
          gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.maskTexture); gl.generateMipmap(gl.TEXTURE_2D)
          this.maskKey = maskKey; this.maskPasses++
        }
      }
    }

    // Paper.
    const p = this.paper, u = p.u
    const lighting = frame.lighting
    const keyed = lighting.key * frame.light.direction[2], keyShare = keyed / (keyed + lighting.ambient)
    // own: a face of its own stock (page.paper, a wrapper sheet) is drawn as
    // that stock throughout, not as the studio's settings for the book's paper.
    const paperCommon = (own = null) => {
      const st = own || stock, se = own || settings
      gl.uniformMatrix4fv(u.ViewProjection, false, camera.viewProjection)
      this.shadowUniforms(p, frame)
      gl.uniform1i(u.Face, 0); gl.uniform1i(u.Reverse, 1); gl.uniform1i(u.Fiber, 2)
      for (const [name, unit] of [[u.FaceFiner, 5], [u.ReverseFiner, 6]]) { gl.uniform1i(name, unit); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, this.blank) }
      gl.uniform2f(u.Finer, 0, 0)
      const fibre = this.fibreTexture(st.fibre)
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, fibre.texture)
      // A rough sheet's specks and pits (stock.flecks, stock.pits; only with a
      // fibre that has marks) and ink spreading into an absorbent one
      // (stock.spread). All 0 elsewhere.
      gl.uniform1i(u.Marks, 4); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, fibre.marks || this.blank)
      gl.uniform1f(u.Flecks, fibre.marks ? st.flecks ?? 0 : 0); gl.uniform1f(u.Pits, fibre.marks ? st.pits ?? 0 : 0); gl.uniform1f(u.Spread, st.spread ?? 0)
      gl.uniform2f(u.FiberScale, fibre.scale, fibre.scale); gl.uniform1f(u.Aspect, aspect)
      gl.uniform3fv(u.Tint, own ? own.tint.map(linear) : lighting.tint); gl.uniform3fv(u.Eye, camera.eye)
      gl.uniform1f(u.Grain, se.grain); gl.uniform1f(u.Roughness, se.roughness); gl.uniform1f(u.InkGloss, se.inkGloss)
      gl.uniform1f(u.InkBlack, st.inkBlack ?? 0.02); gl.uniform1f(u.InkSaturation, st.inkSaturation ?? 1)
      gl.uniform1f(u.Formation, st.formation ?? 0); gl.uniform1f(u.Toner, st.toner ?? 0)
      // Red PET film with one metallic silver: the shader's film path (filmShade).
      gl.uniform1f(u.Film, st.film ? 1 : 0)
      // A see-through sheet (stock.seeThrough: rice paper) shows the page it
      // lies on; uRest stays far above everything (lying on it) except on a
      // turning leaf.
      gl.uniform1f(u.SeeThrough, st.seeThrough ?? 0); gl.uniform1f(u.Rest, 10); gl.uniform2f(u.Under, 0, 0)
      gl.uniform1f(u.Cockle, st.cockle ?? 0); gl.uniform1f(u.Behind, 0); gl.uniform3f(u.Plies, 0, 0, 0); gl.uniform3f(u.Outline, 0, 0, 1); gl.uniform1f(u.Seam, 0.65 * asFolded * bound)
      // (A page alone, and a sheet out of the binding, have an edge where the spine was.)
      gl.uniform1f(u.Freed, frame.single ? 1 : 1 - bound); gl.uniform1f(u.Shows, 1)
      gl.uniform1f(u.Key, lighting.key); gl.uniform1f(u.Ambient, lighting.ambient); gl.uniform1f(u.Specular, lighting.specular); gl.uniform1f(u.KeyShare, keyShare)
      gl.uniform1f(u.Exposure, settings.exposure); gl.uniform1f(u.Softness, settings.softness)
    }
    // A two-sided sheet (stock.back) shows its rougher side on versos: pages
    // drawn mirrored (FlipU), on the left of a spread or the back of a leaf.
    const side = (verso, own = null) => {
      const back = (own || stock).back, se = own || settings
      if (!back) return
      gl.uniform1f(u.Grain, Math.min(1, se.grain * (verso ? back.grain ?? 1 : 1)))
      gl.uniform1f(u.Roughness, Math.min(1, se.roughness * (verso ? back.roughness ?? 1 : 1)))
    }
    // The binding shade belongs to a leaf lying in the binding, on either side:
    // full at the start and the end of a turn, as on the stacks.
    const leafSpine = () => {
      const hinge = Math.min(frame.leafPose.alpha, Math.PI - frame.leafPose.alpha)
      return Math.max(0, 1 - hinge / 0.35) * Math.max(0, 1 - Math.abs(frame.leafPose.beta) / 0.6) * valley.leaf
    }
    // The turning leaf: one surface, its two faces culled apart. Of a folded one each face is on a
    // ply of its own (fillPly).
    const drawLeaf = () => {
      const leaf = frame.leaf, { most, grip } = plyGap(frame.leafPose), apart = frame.plies > 1 && most > 1e-4
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE)
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2)
      gl.frontFace(leaf.side > 0 ? gl.CCW : gl.CW)
      const faces = [[gl.BACK, leaf.up, leaf.down, leaf.side < 0, 1], [gl.FRONT, leaf.down, leaf.up, leaf.side > 0, -1]]
      // how far a ply faces the eye at the fold, in nine places from the foot up
      const facing = (ply) => Array.from({ length: 9 }, (_, i) => {
        const { columns, rows, vertices: v } = this.plyGrids[ply], o = (Math.round(i / 8 * rows) * (columns + 1) + columns - 1) * 8, to = [0, 1, 2].map((n) => camera.eye[n] - v[o + n])
        return (to[0] * v[o + 3] + to[1] * v[o + 4] + to[2] * v[o + 5]) / Math.hypot(...to) * (ply ? -1 : 1)
      })
      // (Not brought forward as steeply as it stands: a ply that is all but edge on would come through the other.)
      if (apart) gl.polygonOffset(smoothstep(0, 0.006, most) - 1, -2); else this.bind(p, this.leafBuffer)
      for (const [i, [cull, face, reverse, flip, sign]] of faces.entries()) {
        // Each face is drawn as its own paper: they are the same sheet's, but
        // for several leaves turned as one, whose outside may be a wrapper's.
        const own = face?.paper || null, thin = (own || settings).showThrough * (leaf.cover ? 0.2 : 1)
        if (apart) this.bind(p, this.plyBuffers[i])
        paperCommon(own)
        gl.uniform1f(u.Receive, 0); gl.uniform1f(u.SpineShade, leafSpine()); gl.uniform1f(u.Inset, 0)
        if (apart) { gl.uniform3f(u.Plies, most, ...grip); gl.uniform1fv(u.Join, facing(1 - i)) }
        // A see-through leaf shows the page under it only where it still lies on
        // it, on a side of the spine that has pages.
        gl.uniform1f(u.Rest, saddle ? 0 : leafRest(leaf, frame.leafPose.theta))
        if ((own || stock).seeThrough) this.lieUniforms(u, saddle ? [lie[-1], lie[1]] : null)
        // (Pages that begin to fold away are still there for a while.)
        gl.uniform2f(u.Under, frame.stacks.some((s) => s.side < 0) ? 1 : fan.length ? 1 - smoothstep(0, 0.15, fan.at(-1).fold) : 0, frame.stacks.some((s) => s.side > 0) ? 1 : 0)
        gl.cullFace(cull)
        this.faceUniforms(u, face, reverse, aspect)
        gl.uniform1f(u.FlipU, flip ? 1 : 0); gl.uniform1f(u.NormalSign, sign); side(flip, own)
        gl.uniform1f(u.ShowThrough, thin); gl.uniform1f(u.Transmit, own?.transmit ?? Math.min(0.5, thin * 4))
        this.draw(apart ? this.plyBuffers[i] : this.leafBuffer)
      }
      gl.disable(gl.POLYGON_OFFSET_FILL)
    }

    // The sheets behind a folded book's page: from the outermost, the furthest
    // back, to the front cover, right behind the page. Each is two faces of one
    // surface, as a leaf; the outside of a roll is seen only on the outermost.
    // A roll's outline as a line on the canvas: how far inside it a pixel lies.
    // (sheet.outlined: how much of it is left; as it goes the line moves off, by three pixels.)
    const outlineOf = (sheet) => {
      const m = camera.viewProjection, ends = rollOutline(sheet.shape ? { ...sheet, roll: sheet.shape } : sheet, camera.eye)?.map(([x, y, z]) => {
        const k = m[3] * x + m[7] * y + m[11] * z + m[15]
        return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / k + 1) / 2 * w, ((m[1] * x + m[5] * y + m[9] * z + m[13]) / k + 1) / 2 * h]
      })
      if (!ends) return [0, 0, 1]
      const [[x0, y0], [x1, y1]] = ends, l = Math.hypot(x1 - x0, y1 - y0), a = (y1 - y0) / l, b = (x0 - x1) / l
      return [a, b, -a * x0 - b * y0 + 3 * (1 - (sheet.outlined ?? 1))]
    }
    // At the spine leaf, page and sheets begin at heights that differ by a hair, and
    // seen from the right that hair is open. A leaf that leans over the page leaves it
    // to the sheets to fill it: theirs lies level then. Else it dips under the page,
    // or it would lie on it as a dark line. With no page there (the turn onto the back
    // cover, once the leaf has passed upright) there is no such hair to be seen.
    const leaf = frame.leafPose, level = Boolean(leaf) && !frame.rounding && (leaf.side > 0 ? leaf.alpha : Math.PI - leaf.alpha) < Math.PI / 2
    const hair = level ? { dip: 0 } : leaf && !frame.rounding && !frame.stacks.some((s) => s.side > 0) ? { hair: 0 } : null
    const drawFan = () => {
      gl.frontFace(gl.CW)
      // (From the lowest up. Those that have not gone round yet lie the other way on each other, over all that have:
      // print-loose-model.js, FOLDS_BACK. Else the edge of the one had nothing under it, a light line along the next.)
      const waits = fan.filter((sheet) => sheet.shape && sheet.fold < 0.5)
      ;[...fan.filter((sheet) => !waits.includes(sheet)).reverse(), ...waits].forEach((sheet) => {
        const index = fan.indexOf(sheet), back = fan.length - 1 - index, inner = fan[index - 1], round = frame.rounding && back === 0, buffer = nets?.get(sheet) || this.fanMesh(index, hair ? { ...sheet, ...hair } : sheet, round ? frame : null), outline = loose && !sheet.outlined ? [0, 0, 1] : outlineOf(sheet)
        for (const [cull, face, reverse, flip, sign] of [[gl.BACK, sheet.up, sheet.down, true, 1], [gl.FRONT, sheet.down, sheet.up, false, -1]]) {
          if (flip && back > 0 && sheet.fold === 1) continue
          const own = face?.paper || null, there = sheet.strip || (reverse || !sheet.shape ? !reverse?.src || this.entry(reverse)?.state === "ready" : false)
          const thin = there ? (own || settings).showThrough * (sheet.cover ? 0.2 : 1) * (sheet.shows ?? 1) : 0
          this.bind(p, buffer); paperCommon(own)
          // The leaf's own shadow is no shadow on the leaf.
          gl.uniform1f(u.Receive, round ? -1 : 1); gl.uniform1f(u.SpineShade, round ? leafSpine() : mix(sheet.crease ?? 0, valley[-1], sheet.spine ?? 1)); gl.uniform1f(u.Inset, (flip ? sheet.tucked : null) ?? sheet.inset ?? 0)
          gl.uniform1f(u.Rest, 0); gl.uniform2f(u.Under, 0, 0)
          gl.cullFace(cull)
          if (sheet.strip) this.stripUniforms(u, frame.fanArt, flip ? sheet.upIndex : sheet.downIndex, flip ? sheet.downIndex : sheet.upIndex, aspect)
          else this.faceUniforms(u, face, reverse, aspect)
          gl.uniform1f(u.FlipU, flip ? 1 : 0); gl.uniform1f(u.NormalSign, sign); side(flip, own)
          gl.uniform1f(u.ShowThrough, thin); gl.uniform1f(u.Transmit, own?.transmit ?? Math.min(0.5, thin * 4))
          // What lies over it and how high: the page, and the next sheet in.
          gl.uniform1f(u.Behind, sheet.fold); gl.uniform3fv(u.Outline, outline)
          if (loose) { this.looseLight(u, sheet.above, 1 - sheet.fold); gl.uniform1f(u.Freed, sheet.free); gl.uniform1f(u.Shows, sheet.shows) }
          const [z, slope] = sheetLies(sheet), over = inner && sheetLies(inner)
          gl.uniform4f(u.OverPage, valley.page, 1, 0, 0)
          gl.uniform4f(u.OverSheet, inner ? inner.fold : 0, inner ? Math.cos(inner.roll.taken) : 1, inner ? Math.sin(inner.roll.taken) : 0, inner ? inner.roll.tip : 0)
          gl.uniform4f(u.OverGap, sheet.over - z, -slope, inner ? over[0] - z : 1, inner ? over[1] - slope : 0); gl.uniform1f(u.Slant, inner ? Math.hypot(1, over[1]) : 1)
          this.draw(buffer)
        }
      })
    }

    gl.viewport(0, 0, w, h)
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1)
    gl.depthMask(true)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    if (loose) { const [from, to] = loose.seen.map((y) => Math.round((1 - y) * h)); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, to, w, Math.max(0, from - to)) }

    // Hand-over between the turning leaf and the resting book. While the leaf
    // lies on a side it belongs to that side's block: its static shadow, its
    // height, and its edge (the stack below insets its edge fade under it).
    // (still, stillFan: the book as it lies bound, or the page alone (single), at the nearer end of the way:
    // loose.bound.)
    const still = loose ? loose.bound.stacks : frame.stacks, stillFan = loose ? loose.bound.fan : fan, single = frame.single || Boolean(loose?.bound.single)
    const landing = frame.leafPose && frame.leaf ? leafLanding(frame.leafPose, frame.leaf) : null
    const weight = { [-1]: 0, [1]: 0 }, block = { [-1]: 0, [1]: 0 }
    // A sheet going round behind the page shadows the table as a page lying open
    // only while it still lies almost flat: folding, it goes down behind the page,
    // where its footprint on the table is no longer under it as seen, so that
    // shadow would stand out beside it. It comes back where the sheet comes out
    // above the page's head (behind).
    const flat = (sheet) => 1 - smoothstep(0, 0.15, sheet.fold)
    for (const sheet of frame.rounding ? fan.slice(0, -1) : stillFan) if (flat(sheet) > weight[-1]) { weight[-1] = flat(sheet); block[-1] = sheet.z0 }
    // (sweep: the left half of a book that is folded back goes round just now, and has a shadow of its own.)
    const sweep = loose?.sweep; if (sweep) weight[-1] = 0
    for (const stack of still) { weight[stack.side] = 1; block[stack.side] = stack.top }
    if (landing) {
      const leaf = frame.leaf
      for (const [side, lies, top] of [[leaf.side, landing.from, leaf.startTop], [-leaf.side, landing.to, leaf.endTop]]) {
        const share = frame.rounding && side < 0 ? lies * flat(fan.at(-1)) : lies
        block[side] = weight[side] ? mix(block[side], top, share) : top
        weight[side] = Math.max(weight[side], share)
      }
    }
    const inset = (side) => (!landing ? 0 : side === frame.leaf.side ? landing.from : landing.to)
    this.stats.sides = [weight[-1], weight[1]]
    // The binding's shade (SpineShade) is the valley between the two sides. Open,
    // it is always there; a folded book has it as far as there is paper on both
    // sides of the spine, lying open or rolled back: none on a closed cover. It
    // comes and goes with the leaf that lands there or leaves, never in one frame.
    const valley = { [-1]: 1, [1]: 1, leaf: 1, page: 1 }
    // A booklet stapled through the fold: how its pages lie on either side, and how far its open sheets reach
    // out under them. A leaf that lands on a side, or leaves it, brings it to the way it is with that leaf.
    // (On a phone, with its last page in the air, there is no pile left, only that page and the sheets behind.)
    const saddle = still.some((s) => s.lies) || Boolean(frame.leaf?.lies0), lie = {}, stairs = {}
    // (rolled: the pages on the left as they begin to go round behind, or have just come back. They still lie as a
    // pile then; its open sheets are gone from under it before the first of them has lifted by its thickness.)
    const { pile, share: open } = stillFan.at(-1)?.lies || {}, rolled = saddle && pile ? { ...pile, lies: mixLies(saddleLies({ bendLength: pile.lies.l }, 0, pile.top), pile.lies, open), stair: { ...pile.stair, out: pile.stair.out * (1 - smoothstep(0, 0.03, stillFan.at(-1).fold)) } } : null
    if (saddle) {
      const stackOn = (side) => still.find((s) => s.side === side) || (side < 0 ? rolled : null), leaf = landing && frame.leaf
      // (First the sides where pages lie: where there are none yet the table is as far under the book as at its spine.
      // Nor any on the other, as a closed booklet is turned over as one: as far as under that. With nothing there
      // the cover stood without a shadow for a tenth of a second.)
      for (const side of [-1, 1].sort((a, b) => !stackOn(a) - !stackOn(b))) {
        const own = stackOn(side), from = leaf && side === leaf.side, share = leaf ? (from ? landing.from : landing.to) : 0
        const theirs = leaf && (from ? leaf.lies0 : leaf.lies1), stair = leaf && (from ? leaf.stair0 : leaf.stair1), bare = own?.lies || saddleLies({ bendLength: theirs?.l ?? 1 }, 0, lie[-side]?.top ?? (leaf ? Math.max(leaf.startTop, leaf.endTop) : 0)), steps = own?.stair || { out: 0, steps: 0, ply: 0, low: 0 }
        lie[side] = theirs ? mixLies(bare, theirs, share) : bare
        stairs[side] = stair ? { out: mix(steps.out, stair.out, share), steps: mix(steps.steps, stair.steps, share), ply: Math.max(steps.ply, stair.ply), low: mix(steps.low, stair.low, share) } : steps
      }
    }
    if (frame.fold || saddle) {
      const leaf = frame.leafPose ? frame.leaf : null
      const open = { [-1]: stillFan.length > (frame.rounding ? 1 : 0) || still.some((s) => s.side < 0) ? 1 : 0, [1]: still.some((s) => s.side > 0) ? 1 : 0 }
      const onLeft = leaf ? (leaf.side > 0 ? landing.to : landing.from) : 0, onRight = leaf ? (leaf.side > 0 ? landing.from : landing.to) : 0
      valley[1] = Math.max(open[-1], onLeft)
      // (page: how much of a page lies on the right, over the sheets behind it.)
      valley.page = Math.max(open[1], onRight); valley[-1] = open[-1] * valley.page
      if (leaf) valley.leaf = (leaf.side > 0) === (frame.leafPose.theta > Math.PI / 2) ? open[1] : open[-1]
      // A booklet stapled through the fold is lit as its pages come up out of it, so less of the shade is needed; but
      // a closed cover keeps its own, always (Red, 2026-12-29: 「每一个booklet的正侧方阴影也应该保持一直存在」).
      for (const place of [-1, 1, "leaf"]) valley[place] = saddle ? mix(SADDLE.shut, SADDLE.open, valley[place]) : mix(1, valley[place], asFolded)
    }

    // What of the book is in the air, from the lowest sheet up. One sees the one side of each, and
    // none is turned over on the way.
    const drawLoose = (sheets) => {
      for (const sheet of sheets) {
        const own = sheet.page?.paper || null, verso = sheet.side < 0, buffer = nets.get(sheet)
        gl.frontFace(verso ? gl.CW : gl.CCW); gl.cullFace(gl.BACK)
        this.bind(p, buffer); paperCommon(own); this.looseLight(u, sheet.above, loose.casts)
        this.faceUniforms(u, sheet.page, sheet.reverse, aspect)
        gl.uniform1f(u.FlipU, verso ? 1 : 0); gl.uniform1f(u.NormalSign, 1); side(verso, own)
        gl.uniform1f(u.ShowThrough, sheet.reverse ? (own || settings).showThrough * (sheet.cover ? 0.2 : 1) * (stock.film && !own ? 1 : sheet.shows) : 0); gl.uniform1f(u.Shows, sheet.shows)
        gl.uniform1f(u.SpineShade, mix(sheet.crease, valley[sheet.side], sheet.spine)); gl.uniform1f(u.Receive, 1); gl.uniform1f(u.Transmit, 0) // (crease: what a folded sheet has of it along its own fold)
        gl.uniform1f(u.Inset, sheet.inset ?? 0); gl.uniform1f(u.Freed, sheet.free)
        // (Rice paper shows what it lay on only as long as it lies there.)
        gl.uniform1f(u.Rest, sheet.rest); gl.uniform2f(u.Under, sheet.under, sheet.under); if (sheet.under) this.lieUniforms(u, null)
        this.draw(buffer)
      }
    }

    // A book in the air lies many sheets deep: first the depth alone, of each where it hides all
    // that is under it. (By a hair further back than it is drawn afterwards. Rice paper hides nothing.)
    const hide = () => {
      const c = this.coverProgram(), clear = (page) => (page?.paper || stock).seeThrough, hides = (buffer, front, cull, { inset = 0, free = 0, outline = [0, 0, 1] }) => {
        this.bind(c, buffer); gl.frontFace(front); gl.cullFace(cull)
        gl.uniformMatrix4fv(c.u.ViewProjection, false, camera.viewProjection); gl.uniform1f(c.u.Inset, inset); gl.uniform1f(c.u.Freed, free); gl.uniform3fv(c.u.Outline, outline)
        this.draw(buffer)
      }
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.colorMask(false, false, false, false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 2)
      fan.forEach((sheet, i) => {
        if (clear(sheet.down)) return
        const buffer = nets.get(sheet) || this.fanMesh(i, sheet), outline = sheet.outlined ? outlineOf(sheet) : undefined, { free, inset } = sheet
        hides(buffer, gl.CW, gl.FRONT, { free, inset, outline }); if (i === fan.length - 1 || sheet.fold !== 1) hides(buffer, gl.CW, gl.BACK, { free, inset: sheet.tucked ?? inset, outline })
      })
      for (const stack of frame.stacks) if (!clear(stack.page)) hides(this.stackMesh(stack, aspect, frame.mech).top, stack.side > 0 ? gl.CCW : gl.CW, gl.BACK, { inset: stack.inset, free: 1 - bound })
      for (const sheet of loose.sheets) if (!clear(sheet.page)) hides(nets.get(sheet), sheet.side < 0 ? gl.CW : gl.CCW, gl.BACK, { inset: sheet.inset, free: sheet.free })
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true)
    }
    // The nets of what is in the air, once in a frame.
    const nets = loose && new Map([...loose.sheets.map((sheet) => [sheet, this.looseMesh(sheet.leaf, sheet.net)]), ...fan.filter((sheet) => sheet.net).map((sheet) => [sheet, this.looseMesh(`behind ${sheet.leafIndex}`, sheet.net)])])

    // Table: shadows only. (Under a book in the air it is as far back as anything can be, and only
    // drawn where nothing hides it.)
    if (loose) { hide(); gl.depthMask(false); gl.depthRange(1, 1) } else gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    const around = 0.3, half = aspect / 2 + around
    if (frame.mask.on) this.layTable(light.min[0], light.min[0] + light.size[0], light.min[1], light.min[1] + light.size[1])
    else if (loose) this.layTable(...loose.table)
    else this.layTable(-1 - around, 1 + around, -half, half)
    this.bind(this.floor, this.floorBuffer)
    gl.uniformMatrix4fv(this.floor.u.ViewProjection, false, camera.viewProjection)
    this.shadowUniforms(this.floor, frame)
    gl.uniform2f(this.floor.u.Sides, weight[-1], weight[1])
    const under = this.floorFan(stillFan, camera, aspect, frame.raised) || 0
    // (As far as one sees it reach on the table: further down than that it looks smaller.)
    const [foot, head] = sweep ? sweep.ends.map(([wide, z]) => (wide + camera.eye[0]) * (camera.eye[2] - under) / (camera.eye[2] - z) - camera.eye[0]) : [0, 0]
    gl.uniform4f(this.floor.u.Left, (foot + head) / 2, (head - foot) / aspect, sweep ? (sweep.ends[0][1] + sweep.ends[1][1]) / 2 : 0, sweep ? sweep.much : 0)
    // How the pages lie on a book that high.
    const lies = pageLies(Math.max(weight[-1] * block[-1], weight[1] * block[1]), single ? 0 : 1 - asFolded)
    if (loose) { this.looseLight(this.floor.u, loose.lights); gl.uniform1f(this.floor.u.LooseGround, loose.ground); gl.uniform1f(this.floor.u.LooseShare, loose.share); gl.uniform3fv(this.floor.u.Eye, camera.eye) }
    gl.uniform2f(this.floor.u.Block, lies.base, lies.rise)
    this.lieUniforms(this.floor.u, saddle ? [lie[-1], lie[1]] : null, table, stairs, frame.light.direction[0] / frame.light.direction[2])
    gl.uniform1f(this.floor.u.Reach, frame.reach ?? 0.13)
    gl.uniform1f(this.floor.u.SoftBox, softBox(settings.softness)); gl.uniform1f(this.floor.u.Aspect, aspect)
    gl.uniform1f(this.floor.u.KeyShare, keyShare); gl.uniform1f(this.floor.u.Loose, frame.leafPose && frame.leaf ? leafLoose(frame.leafPose, frame.leaf) : 0)
    this.draw(this.floorBuffer)
    if (loose) { gl.depthMask(true); gl.depthRange(0, 1) }
    // Paper stays blended (premultiplied): its edges carry analytic coverage.
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE)

    // Edges first, so the top page's anti-aliased rim blends over them.
    const higher = ({ side, top }) => (!saddle || loose || !landing ? 0 : side === frame.leaf.side ? landing.from * (frame.leaf.startTop - top) : landing.to * (frame.leaf.endTop - top))
    const drawEdges = (stack, mesh) => {
      const e = this.edge
      if (!mesh.edges) return
      gl.frontFace(stack.side > 0 ? gl.CCW : gl.CW); gl.cullFace(gl.BACK)
      this.bind(e, mesh.edges)
      gl.uniformMatrix4fv(e.u.ViewProjection, false, camera.viewProjection)
      this.shadowUniforms(e, frame)
      // (In the air a pile has its own way to lie: print-loose-model.js, pressed.)
      const own = loose ? stack.stair : saddle ? stairs[stack.side] : null, stair = own?.out > 1e-6 ? own : { out: 0, steps: stack.leaves, ply: 0 }
      this.lieUniforms(e.u, loose ? stack.lies && [stack.lies, stack.lies] : saddle ? [lie[-1], lie[1]] : null); gl.uniform1f(e.u.Count, stack.leaves); gl.uniform1f(e.u.Low, own?.low ?? 0)
      gl.uniform3fv(e.u.Tint, lighting.tint); gl.uniform3fv(e.u.Eye, camera.eye); gl.uniform1f(e.u.Leaves, stair.steps); gl.uniform1f(e.u.Stair, stair.out); gl.uniform1f(e.u.Higher, higher(stack)); gl.uniform1f(e.u.Ply, stair.ply)
      gl.uniform1f(e.u.Key, lighting.key); gl.uniform1f(e.u.Ambient, lighting.ambient); gl.uniform1f(e.u.Exposure, settings.exposure)
      this.draw(mesh.edges)
    }
    if (!loose && rolled?.stair.out > 1e-6) drawEdges(rolled, this.stackMesh(rolled, aspect, frame.mech))
    // (A pile that goes over as one leaf, as a card's booklet closes, still has its open sheets under it as it lifts:
    // without them the table's shadow lay bare there from one frame to the next, a dark line down the whole edge.)
    if (landing && saddle && !frame.rounding && !frame.shadowOnly) for (const on of [-1, 1]) if (stairs[on].out > 1e-6 && !still.some((s) => s.side === on) && !(on < 0 && rolled)) {
      const pile = { side: on, leaves: stairs[on].steps, top: lie[on].top, base: lie[on].top, rise: 0, lies: lie[on] }
      drawEdges(pile, this.stackMesh(pile, aspect, frame.mech))
    }
    drawFan()
    const drawStack = (stack) => {
      const mesh = this.stackMesh(stack, aspect, frame.mech)
      gl.frontFace(stack.side > 0 ? gl.CCW : gl.CW); gl.cullFace(gl.BACK)
      drawEdges(stack, mesh)
      // A see-through top sheet (rice paper) lies on the next page of its
      // stack (stack.under): that page first, then the sheet over it.
      for (const face of stack.under ? [stack.under, stack.page] : [stack.page]) {
        const own = face.paper || null, top = face === stack.page
        this.bind(p, mesh.top); paperCommon(own)
        this.faceUniforms(u, face, frame.single || !top ? null : stack.reverse, aspect)
        gl.uniform1f(u.FlipU, stack.side < 0 ? 1 : 0); gl.uniform1f(u.NormalSign, 1); side(stack.side < 0, own)
        gl.uniform1f(u.ShowThrough, frame.single || !top || !stack.reverse ? 0 : (own || settings).showThrough * (stack.cover ? 0.2 : 1))
        gl.uniform1f(u.SpineShade, frame.single ? 0 : valley[stack.side] * bound); gl.uniform1f(u.Receive, 1); gl.uniform1f(u.Transmit, 0)
        // (Under a see-through sheet the page keeps inside its edge, as it does
        // under one that is just landing; else that edge would step at the end.)
        gl.uniform1f(u.Inset, stack.inset ?? (top ? inset(stack.side) : mix(inset(stack.side), 1, asFolded)))
        if (top && stack.under) gl.uniform2f(u.Under, 1, 1)
        if (loose) this.looseLight(u, stack.above, loose.casts)
        this.draw(mesh.top)
      }
    }
    // (In the air each side by itself, first its pile and then what has left it, and the page that is
    // read last: print-loose-model.js. Sheets of four pages lie across the spine, and one that is shut may lie over that page:
    // these from the lowest up.)
    if (loose && !frame.stacks.length && loose.sheets.every((sheet) => sheet.level !== undefined)) drawLoose([...loose.sheets].sort((a, b) => a.level - b.level))
    else if (loose) {
      for (const on of [-1, 1]) { frame.stacks.filter((stack) => stack.side === on).forEach(drawStack); drawLoose(loose.sheets.filter((sheet) => sheet.side === on && !sheet.read)) }
      drawLoose(loose.sheets.filter((sheet) => sheet.read))
    } else if (!frame.shadowOnly) frame.stacks.forEach(drawStack)
    if (frame.leafPose && frame.leaf && !frame.rounding) drawLeaf()
    if (!loose && this.looseBuffers.size) { this.looseBuffers.forEach((buffer) => this.deleteBuffer(buffer)); this.looseBuffers.clear() }
    if (frame.staples || frame.legs?.length || loose?.legs?.length) this.drawStaples(frame)
    else if (frame.near && frame.stitched) this.stapleProgram(true)
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); if (loose) gl.disable(gl.SCISSOR_TEST)
    if (frame.near) this.coverProgram(true)


    const items = [...this.textures.values()]
    // A blank face (no src: the inside of a wrapper) has nothing to load.
    const ready = required.every((page) => !this.url(page) || this.entry(page)?.state === "ready")
    Object.assign(this.stats, {
      textureBytes: items.reduce((sum, i) => sum + i.bytes, 0), loadedTextures: items.filter((i) => i.state === "ready").length,
      pendingTextures: items.filter((i) => ["queued", "loading", "decoded"].includes(i.state)).length,
      maskPasses: this.maskPasses, pixels: w * h, totalUploads: this.totalUploads, webgl: 2, ready, cpuMs: performance.now() - started,
      backing: [w, h], anisotropy: this.anisotropyLevel,
      detailTextures: [...this.detail.values()].filter((i) => i.state === "ready").length,
      detailBytes: [...this.detail.values()].reduce((sum, i) => sum + i.bytes, 0),
      detailPending: [...this.detail.values()].filter((i) => ["queued", "loading", "decoded"].includes(i.state)).length,
    })
    return ready
  }

  // The staples of a book that is held by them (publication.staples), on a cover that is up:
  // lying on its side, or on its way over. frame.lastPage: the back cover's index.
  // loose.staples: where they are while the book is taken apart (print-loose-model.js, staplesAt).
  // legs, loose.legs: what is seen of the staples of a booklet stapled through the fold (print-staples.js, legsAt).
  drawStaples({ stacks, leaf, leafPose: pose, rounding, lastPage, aspect, mech, camera, light, loose, staples, legs: still = [] }) {
    const cover = (index) => Boolean(staples) && (index === 0 || index === lastPage), faces = [], wires = loose?.staples || [], legs = loose ? loose.legs || [] : still
    if (!loose) for (const stack of stacks) if (cover(stack.pageIndex)) faces.push([stackPose({ side: stack.side, aspect, mech, rise: stack.rise, base: stack.base, lies: stack.lies }), 1])
    if (leaf && pose && !rounding) for (const [index, sign] of [[leaf.upIndex, 1], [leaf.downIndex, -1]]) if (cover(index)) faces.push([pose, sign])
    if (!faces.length && !wires.length && !legs.length) return
    const gl = this.gl
    const { u } = this.stapleProgram(), p = [0, 0, 0], n = [0, 0, 0]
    this.bind(this.staple, wires.length ? this.drawnStaple : this.stapleBuffer); gl.disable(gl.CULL_FACE)
    gl.uniformMatrix4fv(u.ViewProjection, false, camera.viewProjection); gl.uniform3fv(u.Eye, camera.eye); gl.uniform3fv(u.Light, light.direction); gl.uniform1f(u.Air, 0); gl.uniform1f(u.Fat, 0)
    for (const [lies, sign] of faces) for (const y of STAPLES) {
      leafPoint(lies, STAPLE_X, y * aspect / 2, p, n)
      const [a, b, c] = n.map((value) => value * sign); if (c < 0.05) continue // its face is turned away
      // across the wire, along it, up from the paper
      gl.uniformMatrix4fv(u.At, false, [c, 0, -a, 0, 0, 1, 0, 0, a, b, c, 0, p[0] + a * STAPLE_LIES, p[1], p[2] + c * STAPLE_LIES, 1])
      this.draw(this.stapleBuffer)
    }
    // (On white paper bare steel would be as white as that. It is as grey as in the air, and as thin.)
    if (legs.length) { this.bind(this.staple, this.stapleBuffer); gl.uniform1f(u.Air, 0.7); for (const lies of legs) { gl.uniformMatrix4fv(u.At, false, lies); this.draw(this.stapleBuffer) } }
    for (const { at, face: [a, b, c], air, fat } of wires) {
      gl.uniform1f(u.Air, air); gl.uniform1f(u.Fat, fat)
      gl.uniformMatrix4fv(u.At, false, [c, 0, -a, 0, 0, 1, 0, 0, a, b, c, 0, at[0] + a * STAPLE_LIES, at[1], at[2] + c * STAPLE_LIES, 1]); this.draw(this.drawnStaple)
    }
  }

  // Deterministic pixel probe for audits: renders must be exact repeats.
  readPixels(x, y, width, height) {
    const out = new Uint8Array(width * height * 4)
    this.gl.readPixels(x, y, width, height, this.gl.RGBA, this.gl.UNSIGNED_BYTE, out)
    return out
  }
  getStats() { return { ...this.stats } }
  destroy() {
    if (this.destroyed) return
    this.destroyed = true
    const gl = this.gl
    for (const [url, item] of this.textures) this.removeTexture(url, item)
    for (const [url, item] of this.detail) this.removeDetail(url, item)
    this.urls.clear(); this.detailUrls.clear()
    for (const entry of this.stackBuffers.values()) { this.deleteBuffer(entry.top); this.deleteBuffer(entry.edges) }
    this.deleteBuffer(this.leafBuffer); this.deleteBuffer(this.floorBuffer); [...this.fanBuffers, ...this.looseBuffers.values(), ...(this.plyBuffers || [])].forEach((buffer) => this.deleteBuffer(buffer))
    for (const texture of [this.blank, ...[...this.fibres.values()].flatMap((entry) => [entry.texture, entry.marks].filter(Boolean)), this.maskTexture]) gl.deleteTexture(texture)
    gl.deleteFramebuffer(this.maskFramebuffer); gl.deleteRenderbuffer(this.maskDepth); gl.deleteBuffer(this.leafOutline.ibo)
    gl.deleteVertexArray(this.vao)
    if (this.fence) gl.deleteSync(this.fence)
    if (this.cover) gl.deleteProgram(this.cover.handle)
    if (this.staple) { gl.deleteProgram(this.staple.handle); this.deleteBuffer(this.stapleBuffer); this.deleteBuffer(this.drawnStaple) }
    for (const p of Object.values(this.starting || { paper: this.paper, edge: this.edge, floor: this.floor, mask: this.mask })) { if (p.vertex) { gl.deleteShader(p.vertex); gl.deleteShader(p.fragment) } gl.deleteProgram(p.handle) }
    if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext()
  }
}
