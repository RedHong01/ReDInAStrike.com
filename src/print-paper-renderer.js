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
// - While a page turns, the rows the page's sticky chrome covers are handed to
//   an overlay above that chrome (frame.rise): the part of the leaf risen
//   above the book, then the whole frame under it. The main frame is
//   unchanged.
// - Every texture lookup on the paper is mipmapped, anisotropic and in page
//   coordinates; nothing samples per screen pixel noise.
import { createGrid, fillLeaf, stackEdges, stackPose, framebufferSize, leafLanding, leafRest, mix } from "./print-paper-model.js"
import { surfaceVertex, paperFragment, edgeFragment, floorFragment, maskVertex, maskFragment } from "./print-paper-shaders.js"

const MIB = 1024 * 1024
const TEXTURE_LIMIT = 10
const TEXTURE_BUDGET = 112 * MIB
const MASK_SIZE = 512
// One tessellation for the turning leaf and the stack tops. A leaf lying on
// its stack is then the very same triangles as the stack top it hands over
// to, so the first resting frame repeats the last turning frame exactly
// (a coarser stack grid shifted type by a fraction of a pixel).
const PAGE_GRID = [64, 26]
let cachedFibre

function compile(gl, type, source) {
  const shader = gl.createShader(type)
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const reason = gl.getShaderInfoLog(shader)
    gl.deleteShader(shader)
    throw new Error(reason || "Paper shader could not compile")
  }
  return shader
}

function program(gl, vertexSource, fragmentSource, uniforms) {
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource)
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource)
  const handle = gl.createProgram()
  gl.attachShader(handle, vertex); gl.attachShader(handle, fragment)
  gl.linkProgram(handle)
  gl.deleteShader(vertex); gl.deleteShader(fragment)
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
    const reason = gl.getProgramInfoLog(handle)
    gl.deleteProgram(handle)
    throw new Error(reason || "Paper shader could not link")
  }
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
  const result = new Uint8Array(size * size * 4)
  const byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const gx = (heights[at(x + 1, y)] - heights[at(x - 1, y)]) * 2.2, gy = (heights[at(x, y + 1)] - heights[at(x, y - 1)]) * 2.2
    const l = Math.hypot(gx, gy, 1)
    const i = (y * size + x) * 4
    result[i] = byte(0.5 - gx / l * 0.5); result[i + 1] = byte(0.5 - gy / l * 0.5); result[i + 2] = byte(0.5 + 0.5 / l)
    result[i + 3] = byte(0.5 + heights[y * size + x] * 0.9)
  }
  return result
}

// Upload sizing is a hard memory bound, independent of the number of pages.
export function artworkSize(width, height, maxSize, budget = TEXTURE_BUDGET / TEXTURE_LIMIT) {
  const scale = Math.min(1, maxSize / Math.max(width, height), Math.sqrt(budget / (width * height * 4 * 4 / 3)))
  return [Math.max(1, Math.floor(width * scale)), Math.max(1, Math.floor(height * scale))]
}

export class PaperRenderer {
  constructor(canvas, { resolveUrl, invalidate, onError }) {
    Object.assign(this, { canvas, resolveUrl, invalidate, onError })
    this.textures = new Map()
    this.urls = new Map()
    this.queue = []
    this.destroyed = false
    this.size = { width: 0, height: 0 }
    this.stats = { drawCalls: 0, triangles: 0, textureBytes: 0, loadedTextures: 0, pendingTextures: 0, maskPasses: 0, pixels: 0, ready: false, cpuMs: 0 }
    this.maskPasses = 0
    this.totalUploads = 0
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, depth: true, stencil: false, powerPreference: "default", preserveDrawingBuffer: false })
    if (!gl) throw new Error("WebGL2 is unavailable")
    this.gl = gl
    this.maxTextureSize = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE))
    this.anisotropy = gl.getExtension("EXT_texture_filter_anisotropic")
    this.anisotropyLevel = this.anisotropy ? Math.min(16, gl.getParameter(this.anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1
    const shadow = ["Mask", "Light", "MaskMin", "MaskSize", "MaskOn", "MaskTexel", "MaskZ", "Penumbra", "ShadowStrength"]
    this.paper = program(gl, surfaceVertex, paperFragment, ["ViewProjection", ...shadow, "Face", "Reverse", "Fiber", "FaceCrop", "FaceFit", "ReverseCrop", "ReverseFit", "FiberScale", "FlipU", "NormalSign", "Aspect", "Tint", "Eye", "Grain", "Roughness", "InkGloss", "ShowThrough", "InkBlack", "InkSaturation", "Key", "Ambient", "Specular", "Exposure", "SpineShade", "Receive", "Transmit", "Softness", "Inset", "Rise"])
    this.edge = program(gl, surfaceVertex, edgeFragment, ["ViewProjection", ...shadow, "Tint", "Leaves", "Key", "Ambient", "Exposure"])
    this.floor = program(gl, surfaceVertex, floorFragment, ["ViewProjection", ...shadow, "Sides", "BookHeight", "Softness", "Aspect"])
    this.mask = program(gl, maskVertex, maskFragment, ["Light", "MaskMin", "MaskSize", "MaskZ", "Rest"])
    this.vao = gl.createVertexArray()
    gl.bindVertexArray(this.vao)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    this.blank = this.makeTexture()
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]))
    this.fibre = this.makeTexture(true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, cachedFibre ??= makePaperFibre())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
    gl.generateMipmap(gl.TEXTURE_2D)
    this.createMask()
    this.leafGrid = createGrid(...PAGE_GRID)
    this.leafBuffer = this.createBuffer(this.leafGrid, gl.DYNAMIC_DRAW)
    this.stackBuffers = new Map()
    const floor = { vertices: new Float32Array([-9, -9, 0, 0, 0, 1, 0, 0, 9, -9, 0, 0, 0, 1, 1, 0, -9, 9, 0, 0, 0, 1, 0, 1, 9, 9, 0, 0, 0, 1, 1, 1]), indices: new Uint16Array([0, 1, 2, 1, 3, 2]) }
    this.floorBuffer = this.createBuffer(floor, gl.STATIC_DRAW)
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

  /* ---------------- textures ---------------- */
  url(page) {
    if (!page?.src) return null
    if (!this.urls.has(page.src)) this.urls.set(page.src, this.resolveUrl(page.src))
    return this.urls.get(page.src)
  }
  entry(page) { return this.textures.get(this.url(page)) }
  texture(page) { return this.entry(page)?.texture || this.blank }
  removeTexture(url, item) {
    if (item.image) { item.image.onload = null; item.image.onerror = null; item.image.src = "" }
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
      const image = item.image = new Image()
      if (!/^(data|blob):/.test(url)) image.crossOrigin = "anonymous"
      image.decoding = "async"
      image.src = url
      image.decode().then(() => {
        if (this.destroyed || this.textures.get(url) !== item) return
        item.width = image.naturalWidth; item.height = image.naturalHeight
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
      if (gl.getError() !== gl.NO_ERROR) throw new Error("Page texture upload failed")
      item.bytes = Math.ceil(w * h * 4 * 4 / 3); item.state = "ready"; this.totalUploads++
    } catch {
      if (item.texture) gl.deleteTexture(item.texture)
      item.texture = null; item.state = "failed"; this.onError(item.page)
    } finally { item.image = null }
    this.pump()
    if ([...this.textures.values()].some((i) => i.state === "decoded" || i.state === "loading")) this.invalidate()
  }
  retry() {
    for (const item of this.textures.values()) if (item.state === "failed") item.state = "queued"
    this.pump(); this.invalidate()
  }
  areReady(pages) { return pages.filter(Boolean).every((page) => ["ready", "failed"].includes(this.entry(page)?.state)) }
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
    const f = this.entry(face), r = this.entry(reverse)
    gl.uniform2fv(u.FaceCrop, face?.crop || [0, 1]); gl.uniform2fv(u.FaceFit, pageTextureFit(f?.width, f?.height, face?.crop, aspect))
    gl.uniform2fv(u.ReverseCrop, reverse?.crop || [0, 1]); gl.uniform2fv(u.ReverseFit, pageTextureFit(r?.width, r?.height, reverse?.crop, aspect))
  }

  // frame: { camera, aspect, stacks, leaf, leafPose, mech, settings, stock, light, preload, single, rise }
  // rise: { rows, copy(source, rowsPx), under(source, rowsPx) } – rows (CSS
  // px) at the top of the canvas that the page's sticky chrome covers. The
  // risen part of the leaf is drawn into those rows first and handed to copy()
  // for an overlay above the chrome; then the frame is drawn as usual and its
  // top rows are handed to under(), which the overlay puts beneath the leaf.
  render(frame) {
    if (this.destroyed || this.gl.isContextLost()) return false
    const started = performance.now()
    const gl = this.gl
    const { width, height } = this.size
    if (width < 1 || height < 1) return false
    const settings = frame.settings, stock = frame.stock, aspect = frame.aspect
    const [w, h] = framebufferSize(width, height, globalThis.devicePixelRatio || 1, settings.quality)
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h }
    const required = [...frame.stacks.flatMap((s) => [s.page, s.reverse]), ...(frame.leaf ? [frame.leaf.up, frame.leaf.down] : [])].filter(Boolean)
    this.prepareTextures(required, frame.preload || [])
    this.uploadOne(required)
    this.stats.drawCalls = 0; this.stats.triangles = 0
    const camera = frame.camera

    // Leaf geometry, then its shadow mask. The light always comes from above
    // the book (light.y > 0), so shadows only fall towards the foot: the mask
    // reaches well below the book, where the canvas does, and only a little
    // above it.
    const span = 1.9, below = aspect / 2 + 1.35, above = aspect / 2 + 0.35
    frame.mask = { on: false, min: [frame.camera.center - span, -below], size: [span * 2, below + above], texel: span * 2 / MASK_SIZE, z: 1.25, penumbra: 0.06 + settings.softness * 0.42, strength: 0.42 + 0.2 * (1 - settings.softness) }
    if (frame.leafPose) {
      const key = frame.leafKey
      if (this.leafBuffer.key !== key) { fillLeaf(this.leafGrid, frame.leafPose); this.updateBuffer(this.leafBuffer, this.leafGrid); this.leafBuffer.key = key; this.maskKey = "" }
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
    const paperCommon = () => {
      gl.uniformMatrix4fv(u.ViewProjection, false, camera.viewProjection)
      this.shadowUniforms(p, frame)
      gl.uniform1i(u.Face, 0); gl.uniform1i(u.Reverse, 1); gl.uniform1i(u.Fiber, 2)
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.fibre)
      gl.uniform2f(u.FiberScale, 4.2, 4.2); gl.uniform1f(u.Aspect, aspect)
      gl.uniform3fv(u.Tint, lighting.tint); gl.uniform3fv(u.Eye, camera.eye)
      gl.uniform1f(u.Grain, settings.grain); gl.uniform1f(u.Roughness, settings.roughness); gl.uniform1f(u.InkGloss, settings.inkGloss)
      gl.uniform1f(u.InkBlack, stock.inkBlack ?? 0.02); gl.uniform1f(u.InkSaturation, stock.inkSaturation ?? 1)
      gl.uniform1f(u.Key, lighting.key); gl.uniform1f(u.Ambient, lighting.ambient); gl.uniform1f(u.Specular, lighting.specular)
      gl.uniform1f(u.Exposure, settings.exposure); gl.uniform1f(u.Softness, settings.softness)
      gl.uniform2f(u.Rise, 0, 0)
    }
    // The turning leaf, whole (plane null) or only its part above a plane.
    const drawLeaf = (plane) => {
      const leaf = frame.leaf
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE)
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2)
      gl.frontFace(leaf.side > 0 ? gl.CCW : gl.CW)
      this.bind(p, this.leafBuffer); paperCommon()
      const thin = settings.showThrough * (leaf.cover ? 0.2 : 1)
      // The binding shade belongs to a leaf lying in the binding, on either
      // side: full at the start and the end of a turn, as on the stacks.
      const hinge = Math.min(frame.leafPose.alpha, Math.PI - frame.leafPose.alpha)
      const spine = Math.max(0, 1 - hinge / 0.35) * Math.max(0, 1 - Math.abs(frame.leafPose.beta) / 0.6)
      gl.uniform1f(u.Receive, 0); gl.uniform1f(u.SpineShade, spine); gl.uniform1f(u.Inset, 0)
      if (plane !== null) gl.uniform2f(u.Rise, 1, plane)
      for (const [cull, face, reverse, flip, sign] of [[gl.BACK, leaf.up, leaf.down, leaf.side < 0, 1], [gl.FRONT, leaf.down, leaf.up, leaf.side > 0, -1]]) {
        gl.cullFace(cull)
        this.faceUniforms(u, face, reverse, aspect)
        gl.uniform1f(u.FlipU, flip ? 1 : 0); gl.uniform1f(u.NormalSign, sign)
        gl.uniform1f(u.ShowThrough, thin); gl.uniform1f(u.Transmit, Math.min(0.5, thin * 4))
        this.draw(this.leafBuffer)
      }
      gl.disable(gl.POLYGON_OFFSET_FILL)
    }

    // Rising pass: the leaf above the book's top surface, in the rows the
    // page's sticky chrome covers, handed over for an overlay above it. At the
    // start and the end of a turn nothing is above that plane, so the overlay
    // is empty and appears or goes without a visible change.
    let riseRows = 0
    if (frame.rise) {
      riseRows = frame.leafPose && frame.leaf ? Math.max(0, Math.min(h, Math.round(frame.rise.rows * h / height))) : 0
      if (riseRows > 0) {
        gl.viewport(0, 0, w, h)
        gl.enable(gl.SCISSOR_TEST); gl.scissor(0, h - riseRows, w, riseRows)
        gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        drawLeaf(Math.max(frame.leaf.startZ, frame.leaf.endZ) + 0.003)
        gl.disable(gl.SCISSOR_TEST)
      }
      frame.rise.copy(riseRows > 0 ? this.canvas : null, riseRows)
    }
    this.stats.riseRows = riseRows

    gl.viewport(0, 0, w, h)
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1)
    gl.depthMask(true)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

    // Hand-over between the turning leaf and the resting book. While the leaf
    // lies on a side it belongs to that side's block: its static shadow, its
    // height, and its edge (the stack below insets its edge fade under it).
    const landing = frame.leafPose && frame.leaf ? leafLanding(frame.leafPose, frame.leaf) : null
    const weight = { [-1]: 0, [1]: 0 }, block = { [-1]: 0, [1]: 0 }
    for (const stack of frame.stacks) { weight[stack.side] = 1; block[stack.side] = stack.top }
    if (landing) {
      const leaf = frame.leaf
      for (const [side, share, top] of [[leaf.side, landing.from, leaf.startTop], [-leaf.side, landing.to, leaf.endTop]]) {
        block[side] = weight[side] ? mix(block[side], top, share) : top
        weight[side] = Math.max(weight[side], share)
      }
    }
    const inset = (side) => (!landing ? 0 : side === frame.leaf.side ? landing.from : landing.to)
    this.stats.sides = [weight[-1], weight[1]]

    // Table: shadows only.
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    this.bind(this.floor, this.floorBuffer)
    gl.uniformMatrix4fv(this.floor.u.ViewProjection, false, camera.viewProjection)
    this.shadowUniforms(this.floor, frame)
    gl.uniform2f(this.floor.u.Sides, weight[-1], weight[1])
    gl.uniform1f(this.floor.u.BookHeight, Math.max(weight[-1] * block[-1], weight[1] * block[1]))
    gl.uniform1f(this.floor.u.Softness, settings.softness); gl.uniform1f(this.floor.u.Aspect, aspect)
    this.draw(this.floorBuffer)
    // Paper stays blended (premultiplied): its edges carry analytic coverage.
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE)

    for (const stack of frame.stacks) {
      const mesh = this.stackMesh(stack, aspect, frame.mech)
      gl.frontFace(stack.side > 0 ? gl.CCW : gl.CW); gl.cullFace(gl.BACK)
      // Edges first, so the top page's anti-aliased rim blends over them.
      const e = this.edge
      this.bind(e, mesh.edges)
      gl.uniformMatrix4fv(e.u.ViewProjection, false, camera.viewProjection)
      this.shadowUniforms(e, frame)
      gl.uniform3fv(e.u.Tint, lighting.tint); gl.uniform1f(e.u.Leaves, stack.leaves)
      gl.uniform1f(e.u.Key, lighting.key); gl.uniform1f(e.u.Ambient, lighting.ambient); gl.uniform1f(e.u.Exposure, settings.exposure)
      this.draw(mesh.edges)
      this.bind(p, mesh.top); paperCommon()
      this.faceUniforms(u, stack.page, frame.single ? null : stack.reverse, aspect)
      gl.uniform1f(u.FlipU, stack.side < 0 ? 1 : 0); gl.uniform1f(u.NormalSign, 1)
      gl.uniform1f(u.ShowThrough, frame.single || !stack.reverse ? 0 : settings.showThrough * (stack.cover ? 0.2 : 1))
      gl.uniform1f(u.SpineShade, frame.single ? 0 : 1); gl.uniform1f(u.Receive, 1); gl.uniform1f(u.Transmit, 0)
      gl.uniform1f(u.Inset, inset(stack.side))
      this.draw(mesh.top)
    }
    if (frame.leafPose && frame.leaf) drawLeaf(null)
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND)

    if (riseRows > 0) frame.rise.under?.(this.canvas, riseRows)

    const items = [...this.textures.values()]
    const ready = required.every((page) => this.entry(page)?.state === "ready")
    Object.assign(this.stats, {
      textureBytes: items.reduce((sum, i) => sum + i.bytes, 0), loadedTextures: items.filter((i) => i.state === "ready").length,
      pendingTextures: items.filter((i) => ["queued", "loading", "decoded"].includes(i.state)).length,
      maskPasses: this.maskPasses, pixels: w * h, totalUploads: this.totalUploads, webgl: 2, ready, cpuMs: performance.now() - started,
      backing: [w, h], anisotropy: this.anisotropyLevel,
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
    this.urls.clear()
    for (const entry of this.stackBuffers.values()) { this.deleteBuffer(entry.top); this.deleteBuffer(entry.edges) }
    this.deleteBuffer(this.leafBuffer); this.deleteBuffer(this.floorBuffer)
    for (const texture of [this.blank, this.fibre, this.maskTexture]) gl.deleteTexture(texture)
    gl.deleteFramebuffer(this.maskFramebuffer)
    gl.deleteVertexArray(this.vao)
    for (const p of [this.paper, this.edge, this.floor, this.mask]) gl.deleteProgram(p.handle)
    if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext()
  }
}
