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
// - The leaf's shadow is a blurred coverage mask, not a depth comparison, so
//   it cannot produce acne bands that crawl across curved paper.
// - Nothing switches in one frame when a turn starts or ends: the leaf's own
//   shadow, the book's static shadow, the binding shade and the edge
//   coverage all hand over continuously as the leaf lifts and lands.
// - Every texture lookup on the paper is mipmapped, anisotropic and in page
//   coordinates; nothing samples per screen pixel noise.
import { createGrid, fillLeaf, fillFold, stackFoldPose, stackEdges, stackPose, framebufferSize, leafLanding, leafRest, mix, smoothstep } from "./print-paper-model.js"
import { surfaceVertex, paperFragment, edgeFragment, floorFragment, maskVertex, maskFragment } from "./print-paper-shaders.js"

const MIB = 1024 * 1024
const TEXTURE_LIMIT = 10
const TEXTURE_BUDGET = 112 * MIB
// Detail textures (page.hd): sharper copies of the pages on screen, apart
// from the budget above. A few at a time (fewer on a phone), each at most
// 48 MiB with its mips: a 3072 px page or a 3400 × 2200 spread.
const DETAIL_LIMIT = 4, DETAIL_LIMIT_COARSE = 2
const DETAIL_BUDGET = 48 * MIB
const MASK_SIZE = 512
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
const fibreReady = (id) => fibreCache.has(Object.hasOwn(FIBRES, id) ? id : "pulp")

// Uploading an <img> decodes it again on the main thread in Chromium (10 to
// 50 ms a page); an ImageBitmap is decoded once, elsewhere, and goes up in 1.5.
// In WebKit it is the other way round (6 ms against 17, and the bitmap is made
// on the main thread), so Safari keeps the <img>. Same pixels either way.
const APPLE = /^Apple/.test(globalThis.navigator?.vendor || "")
const IMG_UPLOADS = APPLE || typeof createImageBitmap !== "function"
function loadPicture(url, priority = "auto") {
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
    const shadow = ["Mask", "Light", "MaskMin", "MaskSize", "MaskOn", "MaskTexel", "MaskZ", "Penumbra", "ShadowStrength"]
    this.starting = {}
    this.starting.paper = startProgram(gl, surfaceVertex, paperFragment, ["ViewProjection", ...shadow, "Face", "Reverse", "Fiber", "FaceCrop", "FaceFit", "ReverseCrop", "ReverseFit", "FiberScale", "FlipU", "NormalSign", "Aspect", "Tint", "Eye", "Grain", "Roughness", "InkGloss", "ShowThrough", "InkBlack", "InkSaturation", "Formation", "Toner", "Marks", "Flecks", "Pits", "Spread", "Key", "Ambient", "Specular", "Exposure", "SpineShade", "Receive", "Transmit", "Softness", "Inset", "Film", "SeeThrough", "Rest", "Under", "Cockle"])
    this.starting.edge = startProgram(gl, surfaceVertex, edgeFragment, ["ViewProjection", ...shadow, "Tint", "Leaves", "Key", "Ambient", "Exposure"])
    this.starting.floor = startProgram(gl, surfaceVertex, floorFragment, ["ViewProjection", ...shadow, "Sides", "BookHeight", "Softness", "Aspect", "Curl"])
    this.starting.mask = startProgram(gl, maskVertex, maskFragment, ["Light", "MaskMin", "MaskSize", "MaskZ", "Rest"])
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
    this.stackBuffers = new Map()
    this.foldGrid = createGrid(...PAGE_GRID)
    this.foldBuffer = this.createBuffer(this.foldGrid, gl.DYNAMIC_DRAW)
    const floor = { vertices: new Float32Array([-9, -9, 0, 0, 0, 1, 0, 0, 9, -9, 0, 0, 0, 1, 1, 0, -9, 9, 0, 0, 0, 1, 0, 1, 9, 9, 0, 0, 0, 1, 1, 1]), indices: new Uint16Array([0, 1, 2, 1, 3, 2]) }
    this.floorBuffer = this.createBuffer(floor, gl.STATIC_DRAW)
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
    gl.enable(gl.BLEND); gl.blendEquation(mask ? gl.MAX : gl.FUNC_ADD); gl.blendFunc(gl.ONE, mask ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA)
    if (mask || name === "floor") gl.disable(gl.DEPTH_TEST); else gl.enable(gl.DEPTH_TEST)
    this.bind(this[name], this.floorBuffer)
    gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0)
    this.stats.drawCalls = 1
    gl.blendEquation(gl.FUNC_ADD); gl.bindFramebuffer(gl.FRAMEBUFFER, null)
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
    this.maskTexture = this.makeTexture(true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, MASK_SIZE, MASK_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.generateMipmap(gl.TEXTURE_2D)
    this.maskFramebuffer = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.maskFramebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.maskTexture, 0)
    this.maskAvailable = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  createBuffer(mesh, usage) {
    const gl = this.gl
    const vbo = gl.createBuffer(), ibo = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, usage)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW)
    return { vbo, ibo, count: mesh.indices.length, key: "" }
  }
  updateBuffer(buffer, mesh) {
    const gl = this.gl
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer.vbo)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.vertices)
  }
  deleteBuffer(buffer) { this.gl.deleteBuffer(buffer.vbo); this.gl.deleteBuffer(buffer.ibo) }

  // Stacks only change when a spread or a material setting changes.
  stackMesh(stack, aspect, mech) {
    const key = [stack.side, stack.top, stack.rise, stack.base, stack.leaves, aspect].join("/")
    let entry = this.stackBuffers.get(stack.side)
    if (entry?.key === key) return entry
    if (entry) { this.deleteBuffer(entry.top); this.deleteBuffer(entry.edges) }
    const pose = stackPose({ side: stack.side, aspect, mech, rise: stack.rise, base: stack.base })
    const grid = fillLeaf(createGrid(...PAGE_GRID), pose)
    const edges = stackEdges(pose, stack.top, stack.leaves)
    entry = { key, top: this.createBuffer(grid, this.gl.STATIC_DRAW), edges: this.createBuffer(edges, this.gl.STATIC_DRAW) }
    this.stackBuffers.set(stack.side, entry)
    return entry
  }
  // The pages folded behind a folded book (bookLayout's fold): their top
  // sheet round the curl and on under the page, with no block of edges (it
  // is behind the page). Refilled only when the fold moves, on a turn onto
  // or from a closed back cover.
  foldMesh(stack, aspect) {
    const pose = stackFoldPose(stack, stack.fold, aspect)
    const key = [pose.fold, pose.radius, pose.z0, aspect].join("/")
    if (this.foldBuffer.key !== key) { fillFold(this.foldGrid, pose); this.updateBuffer(this.foldBuffer, this.foldGrid); this.foldBuffer.key = key }
    return { top: this.foldBuffer, edges: null }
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
  // Detail for the pages being drawn that want it (frame.detail): while
  // zoomed in, or where a page is drawn larger than its base image. The base
  // texture stays underneath until the detail is ready and stays loaded, so
  // nothing ever goes blank; the least recently wanted detail goes first.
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
  prepareTextures(required, preload) {
    const ordered = new Map()
    for (const page of [...required, ...preload]) { const url = this.url(page); if (url && !ordered.has(url)) ordered.set(url, page) }
    const requiredCount = new Set(required.map((p) => this.url(p)).filter(Boolean)).size
    const selected = new Map([...ordered].slice(0, Math.max(TEXTURE_LIMIT, requiredCount)))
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
        this.onError(item.page); this.pump(); this.invalidate()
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
  shadowUniforms(p, frame) {
    const gl = this.gl, u = p.u
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.maskTexture)
    gl.uniform1i(u.Mask, 3)
    gl.uniform3fv(u.Light, frame.light.direction)
    gl.uniform2fv(u.MaskMin, frame.mask.min); gl.uniform2fv(u.MaskSize, frame.mask.size)
    gl.uniform1f(u.MaskOn, frame.mask.on ? 1 : 0); gl.uniform1f(u.MaskTexel, frame.mask.texel); gl.uniform1f(u.MaskZ, frame.mask.z)
    gl.uniform1f(u.Penumbra, frame.mask.penumbra); gl.uniform1f(u.ShadowStrength, frame.mask.strength)
  }
  faceUniforms(u, face, reverse, aspect) {
    const gl = this.gl
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texture(face))
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.texture(reverse))
    const f = this.detailEntry(face) || this.entry(face), r = this.detailEntry(reverse) || this.entry(reverse)
    gl.uniform2fv(u.FaceCrop, face?.crop || [0, 1]); gl.uniform2fv(u.FaceFit, pageTextureFit(f?.width, f?.height, face?.crop, aspect))
    gl.uniform2fv(u.ReverseCrop, reverse?.crop || [0, 1]); gl.uniform2fv(u.ReverseFit, pageTextureFit(r?.width, r?.height, reverse?.crop, aspect))
  }

  // frame: { camera, aspect, stacks, leaf, leafPose, leafFold, mech, settings, stock, light, preload, single, fold }
  // fold: the book is folded (bookLayout's fold); leafFold: the turning leaf
  // wraps round behind the page or comes back round (a fillFold pose).
  render(frame) {
    if (this.destroyed || this.gl.isContextLost()) return false
    const started = performance.now()
    const gl = this.gl
    const { width, height } = this.size
    if (width < 1 || height < 1) return false
    const settings = frame.settings, stock = frame.stock, aspect = frame.aspect
    const [w, h] = framebufferSize(width, height, globalThis.devicePixelRatio || 1, settings.quality, Boolean(frame.loupe))
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h }
    const required = [...frame.stacks.flatMap((s) => [s.page, s.reverse, s.under]), ...(frame.leaf ? [frame.leaf.up, frame.leaf.down] : [])].filter(Boolean)
    this.prepareTextures(required, frame.preload || [])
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
      const seen = [...frame.stacks.flatMap((stack) => [stack.page, stack.under]), ...(frame.leaf ? [frame.leaf.up, frame.leaf.down] : [])].filter(Boolean)
      const want = seen.filter((page) => {
        const base = this.entry(page)
        if (!page.hd || base?.state !== "ready") return false
        return frame.detail.zoomed || frame.detail.pagePixels > base.width * (page.crop?.[1] ?? 1) * 1.05
      })
      // Still one upload per frame: a detail waits for a frame without a base one.
      this.prepareDetail(want, this.totalUploads === uploads)
    }
    if (!this.drawn) {
      if (!required.every((page) => !this.url(page) || this.entry(page)?.state === "ready")) return false
      // The last upload and the first drawing are two frames' work.
      if (this.totalUploads !== uploads) { this.invalidate(); return false }
      this.drawn = true
    }
    this.stats.drawCalls = 0; this.stats.triangles = 0
    const camera = frame.camera

    // Leaf geometry, then its shadow mask. The light always comes from above
    // the book (light.y > 0), so shadows only fall towards the foot: the mask
    // reaches well below the book, where the canvas does, and only a little
    // above it.
    // It goes along with a book that moves over in whole blocks of its coarsest
    // blur level (64 texels): its texels stay where they were on the paper, so
    // the edge of a shadow does not crawl while the book glides.
    const span = 1.9, below = aspect / 2 + 1.35, above = aspect / 2 + 0.35, block64 = span * 2 / MASK_SIZE * 64
    frame.mask = { on: false, min: [Math.round((frame.camera.center - span) / block64) * block64, -below], size: [span * 2, below + above], texel: span * 2 / MASK_SIZE, z: 1.25, penumbra: 0.06 + settings.softness * 0.42, strength: 0.42 + 0.2 * (1 - settings.softness) }
    // A see-through leaf (rice paper) lets much of the light through: a paler shadow.
    const leafLook = frame.leaf ? frame.leaf.up?.paper || frame.leaf.down?.paper || stock : null
    if (leafLook?.seeThrough) frame.mask.strength *= 1 - 0.6 * (leafLook.transmit ?? 0.5)
    if (frame.leafPose) {
      const key = frame.leafKey
      if (this.leafBuffer.key !== key) {
        if (frame.leafFold) fillFold(this.leafGrid, frame.leafFold, frame.leaf.side > 0)
        else fillLeaf(this.leafGrid, frame.leafPose)
        this.updateBuffer(this.leafBuffer, this.leafGrid); this.leafBuffer.key = key; this.maskKey = ""
      }
      const maskKey = `${key}|${frame.light.direction.join(",")}|${frame.mask.min.join(",")}`
      if (this.maskAvailable) {
        frame.mask.on = true
        if (this.maskKey !== maskKey) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.maskFramebuffer)
          gl.viewport(0, 0, MASK_SIZE, MASK_SIZE)
          gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
          gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE)
          gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE)
          this.bind(this.mask, this.leafBuffer)
          const u = this.mask.u
          gl.uniform3fv(u.Light, frame.light.direction); gl.uniform2fv(u.MaskMin, frame.mask.min); gl.uniform2fv(u.MaskSize, frame.mask.size); gl.uniform1f(u.MaskZ, frame.mask.z)
          gl.uniform1f(u.Rest, frame.leaf ? leafRest(frame.leaf, frame.leafPose.theta) : 0)
          this.draw(this.leafBuffer)
          gl.blendEquation(gl.FUNC_ADD)
          gl.bindFramebuffer(gl.FRAMEBUFFER, null)
          gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.maskTexture); gl.generateMipmap(gl.TEXTURE_2D)
          this.maskKey = maskKey; this.maskPasses++
        }
      }
    }

    // Paper.
    const p = this.paper, u = p.u
    const lighting = frame.lighting
    // own: a face of its own stock (page.paper, a wrapper sheet) is drawn as
    // that stock throughout, not as the studio's settings for the book's paper.
    const paperCommon = (own = null) => {
      const st = own || stock, se = own || settings
      gl.uniformMatrix4fv(u.ViewProjection, false, camera.viewProjection)
      this.shadowUniforms(p, frame)
      gl.uniform1i(u.Face, 0); gl.uniform1i(u.Reverse, 1); gl.uniform1i(u.Fiber, 2)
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
      gl.uniform1f(u.Cockle, st.cockle ?? 0)
      gl.uniform1f(u.Key, lighting.key); gl.uniform1f(u.Ambient, lighting.ambient); gl.uniform1f(u.Specular, lighting.specular)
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
    // The turning leaf: one surface, its two faces culled apart.
    const drawLeaf = () => {
      const leaf = frame.leaf
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE)
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2)
      gl.frontFace(leaf.side > 0 ? gl.CCW : gl.CW)
      this.bind(p, this.leafBuffer)
      // The binding shade belongs to a leaf lying in the binding, on either
      // side: full at the start and the end of a turn, as on the stacks.
      const hinge = Math.min(frame.leafPose.alpha, Math.PI - frame.leafPose.alpha)
      const spine = Math.max(0, 1 - hinge / 0.35) * Math.max(0, 1 - Math.abs(frame.leafPose.beta) / 0.6)
      for (const [cull, face, reverse, flip, sign] of [[gl.BACK, leaf.up, leaf.down, leaf.side < 0, 1], [gl.FRONT, leaf.down, leaf.up, leaf.side > 0, -1]]) {
        // Each face is drawn as its own paper: they are the same sheet's, but
        // for several leaves turned as one, whose outside may be a wrapper's.
        const own = face?.paper || null, thin = (own || settings).showThrough * (leaf.cover ? 0.2 : 1)
        paperCommon(own)
        gl.uniform1f(u.Receive, 0); gl.uniform1f(u.SpineShade, spine * valley.leaf); gl.uniform1f(u.Inset, 0)
        // A see-through leaf shows the page under it only where it still lies on
        // it, on a side of the spine that has pages.
        gl.uniform1f(u.Rest, leafRest(leaf, frame.leafPose.theta))
        gl.uniform2f(u.Under, frame.stacks.some((s) => s.side < 0 && !(s.fold > 0)) ? 1 : 0, frame.stacks.some((s) => s.side > 0) ? 1 : 0)
        gl.cullFace(cull)
        this.faceUniforms(u, face, reverse, aspect)
        gl.uniform1f(u.FlipU, flip ? 1 : 0); gl.uniform1f(u.NormalSign, sign); side(flip, own)
        gl.uniform1f(u.ShowThrough, thin); gl.uniform1f(u.Transmit, own?.transmit ?? Math.min(0.5, thin * 4))
        this.draw(this.leafBuffer)
      }
      gl.disable(gl.POLYGON_OFFSET_FILL)
    }

    gl.viewport(0, 0, w, h)
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1)
    gl.depthMask(true)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

    // Hand-over between the turning leaf and the resting book. While the leaf
    // lies on a side it belongs to that side's block: its static shadow, its
    // height, and its edge (the stack below insets its edge fade under it).
    // Folded, a leaf wrapping round behind the page or coming back round lies
    // flat on neither side, and the pages behind the page shadow the table as
    // far as their curl reaches (curl), not as a page would.
    const landing = frame.leafPose && frame.leaf ? (frame.leafFold ? { from: 0, to: 0 } : leafLanding(frame.leafPose, frame.leaf)) : null
    const weight = { [-1]: 0, [1]: 0 }, block = { [-1]: 0, [1]: 0 }
    // A sheet folding (the pages behind, unfolding or folding away; a leaf
    // going round) shadows the table as a curl as far as its roll reaches,
    // and as a page lying open only while it still lies almost flat: folding,
    // it goes down behind the page, where its footprint on the table is no
    // longer under it as seen, so that shadow would stand out beside it.
    let curl = 0
    const folding = (fold, radius, top) => {
      curl = Math.max(curl, radius * Math.sin(Math.min(fold, 0.5) * Math.PI))
      const flat = 1 - smoothstep(0, 0.15, fold)
      if (flat > weight[-1]) { weight[-1] = flat; block[-1] = top }
    }
    for (const stack of frame.stacks) {
      if (stack.fold > 0) { folding(stack.fold, stack.radius, stack.top); continue }
      weight[stack.side] = 1; block[stack.side] = stack.top
    }
    if (frame.leafFold) folding(frame.leafFold.fold, frame.leafFold.radius, frame.leafFold.z0)
    if (landing) {
      const leaf = frame.leaf
      for (const [side, share, top] of [[leaf.side, landing.from, leaf.startTop], [-leaf.side, landing.to, leaf.endTop]]) {
        block[side] = weight[side] ? mix(block[side], top, share) : top
        weight[side] = Math.max(weight[side], share)
      }
    }
    const inset = (side) => (!landing ? 0 : side === frame.leaf.side ? landing.from : landing.to)
    this.stats.sides = [weight[-1], weight[1]]
    // The binding's shade (SpineShade) is the valley between two pages lying
    // open, always there on an open book. Folded, a page lies in a valley only
    // as far as paper lies flat beside it across the spine, and the curl round
    // the spine is no valley at all: it comes with the leaf landing beside the
    // page and goes as the leaf wraps round behind, never in one frame.
    const valley = { [-1]: 1, [1]: 1, leaf: 1 }
    if (frame.fold) {
      const left = frame.stacks.find((s) => s.side < 0), right = frame.stacks.find((s) => s.side > 0), leaf = frame.leafPose ? frame.leaf : null
      const open = { [-1]: left ? 1 - (left.fold ?? 0) : 0, [1]: right ? 1 : 0 }
      const onLeft = leaf ? (frame.leafFold ? 1 - frame.leafFold.fold : leaf.side > 0 ? landing.to : landing.from) : 0
      const onRight = leaf && !frame.leafFold ? (leaf.side > 0 ? landing.from : landing.to) : 0
      valley[1] = Math.max(open[-1], onLeft)
      valley[-1] = open[-1] * Math.max(open[1], onRight)
      if (leaf) {
        const there = (leaf.side > 0) === (frame.leafPose.theta > Math.PI / 2)
        valley.leaf = (there ? open[1] : open[-1]) * (frame.leafFold ? 1 - frame.leafFold.fold : 1)
      }
    }

    // Table: shadows only.
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    this.bind(this.floor, this.floorBuffer)
    gl.uniformMatrix4fv(this.floor.u.ViewProjection, false, camera.viewProjection)
    this.shadowUniforms(this.floor, frame)
    gl.uniform2f(this.floor.u.Sides, weight[-1], weight[1])
    gl.uniform2f(this.floor.u.Curl, curl > 0 ? 1 : 0, curl)
    gl.uniform1f(this.floor.u.BookHeight, Math.max(weight[-1] * block[-1], weight[1] * block[1]))
    gl.uniform1f(this.floor.u.Softness, settings.softness); gl.uniform1f(this.floor.u.Aspect, aspect)
    this.draw(this.floorBuffer)
    // Paper stays blended (premultiplied): its edges carry analytic coverage.
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE)

    for (const stack of frame.stacks) {
      const mesh = stack.fold > 0 ? this.foldMesh(stack, aspect) : this.stackMesh(stack, aspect, frame.mech)
      gl.frontFace(stack.side > 0 ? gl.CCW : gl.CW); gl.cullFace(gl.BACK)
      // Edges first, so the top page's anti-aliased rim blends over them.
      const e = this.edge
      if (mesh.edges) {
        this.bind(e, mesh.edges)
        gl.uniformMatrix4fv(e.u.ViewProjection, false, camera.viewProjection)
        this.shadowUniforms(e, frame)
        gl.uniform3fv(e.u.Tint, lighting.tint); gl.uniform1f(e.u.Leaves, stack.leaves)
        gl.uniform1f(e.u.Key, lighting.key); gl.uniform1f(e.u.Ambient, lighting.ambient); gl.uniform1f(e.u.Exposure, settings.exposure)
        this.draw(mesh.edges)
      }
      // A see-through top sheet (rice paper) lies on the next page of its
      // stack (stack.under): that page first, then the sheet over it.
      for (const face of stack.under ? [stack.under, stack.page] : [stack.page]) {
        const own = face.paper || null, top = face === stack.page
        this.bind(p, mesh.top); paperCommon(own)
        this.faceUniforms(u, face, frame.single || !top ? null : stack.reverse, aspect)
        gl.uniform1f(u.FlipU, stack.side < 0 ? 1 : 0); gl.uniform1f(u.NormalSign, 1); side(stack.side < 0, own)
        gl.uniform1f(u.ShowThrough, frame.single || !top || !stack.reverse ? 0 : (own || settings).showThrough * (stack.cover ? 0.2 : 1))
        gl.uniform1f(u.SpineShade, frame.single ? 0 : valley[stack.side]); gl.uniform1f(u.Receive, 1); gl.uniform1f(u.Transmit, 0)
        gl.uniform1f(u.Inset, inset(stack.side))
        if (top && stack.under) gl.uniform2f(u.Under, 1, 1)
        this.draw(mesh.top)
      }
    }
    if (frame.leafPose && frame.leaf) drawLeaf()
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND)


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
    this.deleteBuffer(this.leafBuffer); this.deleteBuffer(this.floorBuffer); this.deleteBuffer(this.foldBuffer)
    for (const texture of [this.blank, ...[...this.fibres.values()].flatMap((entry) => [entry.texture, entry.marks].filter(Boolean)), this.maskTexture]) gl.deleteTexture(texture)
    gl.deleteFramebuffer(this.maskFramebuffer)
    gl.deleteVertexArray(this.vao)
    if (this.fence) gl.deleteSync(this.fence)
    for (const p of Object.values(this.starting || { paper: this.paper, edge: this.edge, floor: this.floor, mask: this.mask })) { if (p.vertex) { gl.deleteShader(p.vertex); gl.deleteShader(p.fragment) } gl.deleteProgram(p.handle) }
    if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext()
  }
}
