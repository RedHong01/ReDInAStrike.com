// Exercise the renderer's real allocation and scheduling code against an
// instrumented WebGL2 interface: command counts, upload pacing, texture
// budget, shadow-mask reuse and resource release. This does not measure GPU
// time or pixels; the browser audit does that.
import assert from "node:assert/strict"
import { PaperRenderer } from "../src/print-paper-renderer.js"
import { bookLayout, bookCamera, leafPose, restingBend } from "../src/print-paper-model.js"
import { printPublications, paperStocks } from "../src/print-mockup-data.js"

const constants = new Map(), live = new Set()
let serial = 0, draws = 0, uploads = 0, writes = 0, errors = 0, framebufferBinds = 0, blending = false, blendedDraws = 0, opaqueDraws = 0, contextAttributes = null
const allocate = () => { const id = { id: ++serial }; live.add(id); return id }
const gl = new Proxy({
  getExtension: () => null,
  getParameter: () => 4096,
  getShaderParameter: () => true, getProgramParameter: () => true,
  getUniformLocation: (_, name) => name, getAttribLocation: (_, name) => ["aPosition", "aNormal", "aUV"].indexOf(name),
  checkFramebufferStatus: () => gl.FRAMEBUFFER_COMPLETE, getError: () => gl.NO_ERROR, isContextLost: () => false,
  drawElements: () => { draws++; if (blending) blendedDraws++; else opaqueDraws++ },
  texImage2D: () => uploads++, bufferSubData: () => writes++,
  enable: (cap) => { if (cap === gl.BLEND) blending = true }, disable: (cap) => { if (cap === gl.BLEND) blending = false },
  bindFramebuffer: (_, fb) => { if (fb) framebufferBinds++ },
}, { get(target, key) {
  if (key in target) return target[key]
  if (typeof key === "string" && key === key.toUpperCase()) { if (!constants.has(key)) constants.set(key, constants.size + 1); return constants.get(key) }
  if (key.startsWith("create")) return allocate
  if (key.startsWith("delete")) return (id) => live.delete(id)
  return () => {}
} })
let imageStarts = 0
globalThis.Image = class {
  naturalWidth = 1144; naturalHeight = 1500
  set src(value) { if (value) imageStarts++ }
  decode() { return Promise.resolve() }
}
globalThis.devicePixelRatio = 2
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {} }) }) }
const canvas = { width: 0, height: 0, getContext: (type, attributes) => { contextAttributes = attributes; return type === "webgl2" ? gl : null } }
const book = printPublications.specimen, stock = paperStocks.uncoated
const settings = { ...stock, tilt: 0, light: -0.52, lightElevation: 55, softness: 0.6, exposure: 1, quality: "auto" }
const layout = bookLayout(book, settings, stock)
const renderer = new PaperRenderer(canvas, { resolveUrl: (s) => s, invalidate: () => {}, onError: () => errors++ })
renderer.setSize(1300, 924)
const light = { direction: [-0.37, 0.44, 0.82], ambient: 0.45, key: 0.67, specular: 2.5, tint: [1, 1, 1] }
const withReverse = (stack) => ({ ...stack, reverse: book.pages[stack.pageIndex + (stack.side > 0 ? 1 : -1)] || null, cover: false })
async function render(spread, turn = null, overrides = {}) {
  const scene = layout.scene(spread, turn ? { direction: turn.direction } : null)
  const camera = bookCamera({ stageWidth: 1120, stageHeight: 660, aspect: book.aspect, center: scene.center, overscanX: 0.08, overscanY: 0.2 })
  let pose = null, key = ""
  if (turn) {
    const m = layout.mechanicsFor(scene.leaf.leafIndex)
    pose = leafPose({ theta: turn.theta, bend: restingBend(turn.theta, m), tilt: -0.2, grip: [1, -0.6], aspect: book.aspect, mech: m, side: scene.leaf.side, rise0: scene.leaf.rise0, rise1: scene.leaf.rise1, base0: scene.leaf.base0, base1: scene.leaf.base1 })
    key = `${spread}/${turn.direction}/${turn.theta}`
  }
  const before = renderer.totalUploads, beforeDraws = draws
  renderer.render({ camera, aspect: book.aspect, stacks: scene.stacks.map(withReverse), leaf: scene.leaf, leafPose: pose, leafKey: key, mech: layout.inner, settings: { ...settings, ...overrides }, stock, light, lighting: light, preload: book.pages.slice(Math.max(0, spread * 2 - 3), spread * 2 + 6), single: false })
  const stats = renderer.getStats()
  assert(renderer.totalUploads - before <= 1, "At most one artwork upload per frame")
  assert(stats.loadedTextures <= 10 && stats.textureBytes <= 112 * 1024 * 1024, "Bounded artwork pool")
  assert.equal(stats.drawCalls, draws - beforeDraws, "Reported draw count matches submitted commands")
  await new Promise((r) => setTimeout(r, 0))
  return stats
}
let stats
for (let i = 0; i < 16; i++) stats = await render(3)
assert(stats.ready && stats.pendingTextures === 0, "The visible spread and its neighbours finish loading")
const startsAtRest = imageStarts, writesAtRest = writes, masksAtRest = stats.maskPasses
for (let i = 0; i < 10; i++) stats = await render(3)
assert.equal(stats.drawCalls, 5, "A resting spread is one floor draw plus page and edge draws for two stacks")
assert.equal(imageStarts, startsAtRest, "No texture reload on a stationary spread")
assert.equal(writes, writesAtRest, "No geometry upload on a stationary spread")
assert.equal(stats.maskPasses, masksAtRest, "No shadow work without a turning leaf")
let maxDraws = 0
for (let frame = 1; frame <= 24; frame++) { stats = await render(3, { direction: 1, theta: Math.PI * frame / 25 }); maxDraws = Math.max(maxDraws, stats.drawCalls) }
assert(maxDraws <= 8, "A turn adds one shadow splat and two leaf draws")
const masks = stats.maskPasses, leafWrites = writes
stats = await render(3, { direction: 1, theta: Math.PI * 24 / 25 }, { grain: 0.9, roughness: 0.3 })
assert.equal(stats.maskPasses, masks, "Material-only changes reuse the shadow mask and the leaf mesh")
assert.equal(writes, leafWrites, "Material-only changes do not re-upload geometry")
for (let spread = 0; spread < layout.maxSpread; spread++) {
  for (let f = 1; f < 12; f++) await render(spread, { direction: 1, theta: Math.PI * f / 12 })
  for (let i = 0; i < 8; i++) stats = await render(spread + 1)
  assert(stats.ready, `Spread ${spread + 1} is texture-ready after its turn`)
}
assert.equal(errors, 0)
assert.equal(canvas.width, 2600, "Backing store at exact device pixels")
// No MSAA: a full-width canvas with room for the shadow would cost about
// 250 MB with it. Paper edges carry analytic coverage and are blended.
assert.equal(contextAttributes?.antialias, false, "The context has no MSAA")
assert(blendedDraws === draws && opaqueDraws === 0, "Every draw is blended: the floor, the paper (premultiplied coverage) and the shadow splat")
renderer.destroy()
assert.equal(live.size, 0, "Destroy releases programs, textures, buffers, the vertex array and the mask framebuffer")
console.log(`PASS instrumented WebGL2: no MSAA, blended paper, 5 draws at rest, <=${maxDraws} during a turn, <=1 upload per frame, mask and mesh reused for material edits, ${renderer.totalUploads} uploads across the booklet, everything released on destroy`)
