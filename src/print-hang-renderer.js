// WebGL2 renderer for the hanging print scenes (src/print-hang.js). Demand
// driven like the book's renderer: a frame only when the controller asks.
//
// - The scene is drawn into a multisampled buffer (2× on the site) and
//   resolved into the canvas, so cords, straps and the pole's edges are
//   smooth while printed type stays exactly as sharp as its texture
//   (multisampling never blurs the inside of a surface). The controller keeps
//   the buffer within a pixel budget and releases it while the scene is far
//   off screen.
// - The page is the wall: only shadows are drawn on it, premultiplied, so the
//   site's background shows through and nothing frames the scene.
// - Shadows are counted ray by ray from a light of a certain size, as the book's
//   are (see print-hang-shaders.js), never by a depth comparison, so they cannot
//   crawl as a badge swings.
import { surfaceVertex, surfaceFragment, wallVertex, wallFragment, maskVertex, maskFragment } from "./print-hang-shaders.js"
import { fibreTile, loadPicture, makePaperFibre, primeFibre } from "./print-paper-renderer.js"
import { lightRays, KEY_RAYS } from "./print-paper-model.js"
import { prepareShaders } from "./print-gl-prepare.js"

const MASK_SIZE = 1024
const SAMPLES = 4
const SURFACE_UNIFORMS = ["ViewProjection", "Model", "NormalMatrix", "Material", "Base", "Rough", "Metal", "Sheen", "Art", "Fibre", "ArtOn", "FlipU", "FibreScale", "Grain", "ArtLod", "InkBlack", "Size", "Eye", "Light", "Key", "Ambient", "Exposure", "Holes", "HoleRadius", "RingShade", "Contact", "ContactShade", "Seams", "Stitch", "Hex"]

// Asking how a shader does waits for the compiler, in the middle of the scroll that
// brings the scene in. So all of them are only started, and finished once the driver
// says that they are done (compiled, below), as in print-paper-renderer.js.
function startProgram(gl, vertexSource, fragmentSource, uniforms) {
  const shader = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); return s }
  const handle = gl.createProgram(), shaders = [shader(gl.VERTEX_SHADER, vertexSource), shader(gl.FRAGMENT_SHADER, fragmentSource)]
  shaders.forEach((s) => gl.attachShader(handle, s))
  gl.bindAttribLocation(handle, 0, "aPosition"); gl.bindAttribLocation(handle, 1, "aNormal"); gl.bindAttribLocation(handle, 2, "aUV")
  gl.linkProgram(handle)
  return { handle, shaders, uniforms }
}
function finishProgram(gl, { handle, shaders, uniforms }) {
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) throw new Error(shaders.map((s) => gl.getShaderInfoLog(s)).find(Boolean) || gl.getProgramInfoLog(handle) || "Hang shader could not link")
  shaders.forEach((s) => gl.deleteShader(s))
  return { handle, u: Object.fromEntries(uniforms.map((name) => [name, gl.getUniformLocation(handle, `u${name}`)])) }
}

// Before a scene is there: its programs, and the fibre of its card, made away from the main thread.
let prepared
export const prepareHang = () => (prepared ||= Promise.all([prepareShaders(
  [[surfaceVertex, surfaceFragment], [wallVertex, wallFragment], [maskVertex, maskFragment]],
  ["aPosition", "aNormal", "aUV"],
), primeFibre("pulp")]))

export class HangRenderer {
  constructor(canvas, { invalidate = () => {}, onError = () => {}, onCompiled = () => {}, resolveUrl = (url) => url } = {}) {
    Object.assign(this, { canvas, invalidate, onError, onCompiled, resolveUrl })
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false, powerPreference: "default", preserveDrawingBuffer: false })
    if (!gl) throw new Error("WebGL2 is unavailable")
    this.gl = gl
    this.destroyed = false
    this.lost = false
    this.textures = new Map()
    this.meshes = new Set()
    this.size = { width: 0, height: 0 }
    this.stats = { drawCalls: 0, triangles: 0, textureBytes: 0, pendingTextures: 0, samples: 0, frames: 0 }
    this.maxTextureSize = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE))
    this.maxSamples = gl.getParameter(gl.MAX_SAMPLES) || 1
    this.samples = Math.min(SAMPLES, this.maxSamples)
    this.anisotropy = gl.getExtension("EXT_texture_filter_anisotropic")
    this.anisotropyLevel = this.anisotropy ? Math.min(16, gl.getParameter(this.anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1
    this.compiler = gl.getExtension("KHR_parallel_shader_compile")
    this.starting = {
      surface: startProgram(gl, surfaceVertex, surfaceFragment, SURFACE_UNIFORMS),
      wall: startProgram(gl, wallVertex, wallFragment, ["ViewProjection", "Wall", "Mask", "MaskMin", "MaskSize", "MaskCells", "MaskSoft", "KeyShare"]),
      mask: startProgram(gl, maskVertex, maskFragment, ["Model", "Rays", "MaskMin", "MaskSize", "MaskCells", "MaskZ", "Wall", "Depth"]),
    }
    this.onLost = (event) => { event.preventDefault(); this.lost = true; this.onError(new Error("WebGL context lost")) }
    canvas.addEventListener("webglcontextlost", this.onLost)
    this.blank = this.makeTexture(false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]))
    // The pulp fibre tile of the book's paper, 4.2 tiles across 216 mm.
    this.fibre = this.makeTexture(true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, fibreTile("pulp") || makePaperFibre(256))
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
    gl.generateMipmap(gl.TEXTURE_2D)
    this.fibreScale = 215.9 / 4.2
    this.createMask()
    this.wallQuad = this.mesh({ vertices: new Float32Array([-1e5, -1e5, 0, 0, 0, 1, 0, 0, 1e5, -1e5, 0, 0, 0, 1, 1, 0, 1e5, 1e5, 0, 0, 0, 1, 1, 1, -1e5, 1e5, 0, 0, 0, 1, 0, 1]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) })
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    // The first picture is drawn as soon as the programs are there, also while the stage is not in sight yet.
    const look = () => {
      if (this.destroyed || this.lost) return
      try { if (!this.compiled()) { this.waiting = setTimeout(look, 24); return } } catch (error) { this.lost = true; this.onError(error); return }
      this.onCompiled()
    }
    this.waiting = setTimeout(look, 0)
  }

  // Whether the programs can be used without waiting for the compiler.
  compiled() {
    if (!this.starting) return true
    const gl = this.gl, all = Object.entries(this.starting)
    if (this.compiler && !gl.isContextLost() && !all.every(([, { handle }]) => gl.getProgramParameter(handle, this.compiler.COMPLETION_STATUS_KHR))) return false
    this.starting = null
    for (const [name, started] of all) this[name] = finishProgram(gl, started)
    return true
  }

  makeTexture(mipmapped) {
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
    this.maskTexture = this.makeTexture(false)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST)
    gl.texStorage2D(gl.TEXTURE_2D, Math.log2(MASK_SIZE) + 1, gl.RG8, MASK_SIZE, MASK_SIZE)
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

  // The multisampled target at the canvas's size; freed by release().
  resize(width, height, samples = SAMPLES) {
    const gl = this.gl
    width = Math.max(1, Math.round(width)); height = Math.max(1, Math.round(height))
    samples = Math.max(1, Math.min(samples, this.maxSamples))
    if (this.canvas.width !== width) this.canvas.width = width
    if (this.canvas.height !== height) this.canvas.height = height
    if (this.target && this.size.width === width && this.size.height === height && this.samples === samples) return
    this.releaseTarget()
    this.size = { width, height }
    this.samples = samples
    const target = { framebuffer: gl.createFramebuffer(), color: gl.createRenderbuffer(), depth: gl.createRenderbuffer() }
    gl.bindRenderbuffer(gl.RENDERBUFFER, target.color)
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, gl.RGBA8, width, height)
    gl.bindRenderbuffer(gl.RENDERBUFFER, target.depth)
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, gl.DEPTH_COMPONENT24, width, height)
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, target.color)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, target.depth)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      this.releaseTarget()
      throw new Error("Multisampled target unavailable")
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    this.target = target
    this.stats.samples = this.samples
  }
  releaseTarget() {
    const gl = this.gl, target = this.target
    if (!target) return
    gl.deleteFramebuffer(target.framebuffer); gl.deleteRenderbuffer(target.color); gl.deleteRenderbuffer(target.depth)
    this.target = null
  }
  // While the scene is far from the viewport: no multisampled buffer and a
  // one-pixel canvas. resize() brings both back before the next frame.
  release() {
    this.releaseTarget()
    this.canvas.width = 1; this.canvas.height = 1
    this.size = { width: 0, height: 0 }
  }

  /* ---------------- meshes ---------------- */
  mesh(mesh, dynamic = false) {
    const gl = this.gl
    const handle = { vao: gl.createVertexArray(), vbo: gl.createBuffer(), ibo: gl.createBuffer(), count: mesh.indices.length, parts: mesh.parts || {} }
    gl.bindVertexArray(handle.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, handle.vbo)
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, handle.ibo)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0)
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12)
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24)
    gl.bindVertexArray(null)
    this.meshes.add(handle)
    return handle
  }
  update(handle, mesh) {
    const gl = this.gl
    gl.bindBuffer(gl.ARRAY_BUFFER, handle.vbo)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.vertices)
  }

  /* ---------------- textures ---------------- */
  // An artwork texture: loaded once, mipmapped, anisotropic. Until it is
  // ready the surface draws its plain stock colour (and the controller keeps
  // the scene hidden until every texture it needs is ready).
  texture(src) {
    if (!src) return null
    let entry = this.textures.get(src)
    if (entry) return entry
    entry = { src, state: "loading", texture: null, width: 0, height: 0, bytes: 0 }
    this.textures.set(src, entry)
    loadPicture(this.resolveUrl(src)).ready.then((image) => {
      if (this.destroyed || this.textures.get(src) !== entry) { image.close?.(); return }
      const gl = this.gl
      let source = image, w = image.naturalWidth || image.width, h = image.naturalHeight || image.height
      const scale = Math.min(1, this.maxTextureSize / Math.max(w, h))
      if (scale < 1) {
        const canvas = document.createElement("canvas")
        canvas.width = Math.floor(w * scale); canvas.height = Math.floor(h * scale)
        const ctx = canvas.getContext("2d"); ctx.imageSmoothingQuality = "high"; ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
        source = canvas; w = canvas.width; h = canvas.height
      }
      gl.activeTexture(gl.TEXTURE0)
      entry.texture = this.makeTexture(true)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source)
      gl.generateMipmap(gl.TEXTURE_2D)
      image.close?.()
      entry.width = w; entry.height = h; entry.bytes = Math.ceil(w * h * 4 * 4 / 3); entry.state = "ready"
      this.invalidate()
    }, () => {
      if (this.destroyed || this.textures.get(src) !== entry) return
      entry.state = "failed"
      this.invalidate()
    })
    return entry
  }
  // Everything a whole picture of the scene needs is there.
  get texturesReady() { return !this.starting && [...this.textures.values()].every((t) => t.state !== "loading") }

  /* ---------------- frames ---------------- */
  render(frame) {
    if (this.destroyed || this.lost || !this.target) return
    if (this.starting) return // (and hidden so long: print-hang.js, ready; onCompiled draws it)
    const gl = this.gl, started = performance.now()
    let drawCalls = 0, triangles = 0
    const { camera, light, wall } = frame
    const casters = frame.draws.filter((d) => d.cast)
    // 1. The wall's shadow mask, in wall coordinates: every caster along every ray.
    const shadow = wall && wall.softBox > 0 && this.maskAvailable && casters.length
    if (shadow) {
      const rays = KEY_RAYS, key = [...light.direction, wall.softBox].join(",")
      if (this.rays?.key !== key) this.rays = { key, list: lightRays(light.direction, wall.softBox).subarray(0, rays * 2) }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.maskFramebuffer)
      gl.viewport(0, 0, MASK_SIZE, MASK_SIZE)
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true)
      gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST)
      gl.clearColor(0, 0, 0, 0); gl.clearDepth(1)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
      const p = this.mask, step = 1.96 / (casters.length * rays)
      gl.useProgram(p.handle)
      gl.uniform2fv(p.u.Rays, this.rays.list)
      gl.uniform2fv(p.u.MaskMin, wall.maskMin)
      gl.uniform2fv(p.u.MaskSize, wall.maskSize)
      gl.uniform1f(p.u.MaskCells, MASK_SIZE)
      gl.uniform1f(p.u.Wall, wall.z)
      gl.uniform1f(p.u.MaskZ, wall.maskZ)
      casters.forEach((d, i) => {
        gl.uniformMatrix4fv(p.u.Model, false, d.model)
        gl.uniform2f(p.u.Depth, 0.98 - i * rays * step, step)
        drawCalls += this.drawPart(d, rays)
      })
      gl.depthFunc(gl.LEQUAL)
      gl.disable(gl.BLEND)
      gl.bindTexture(gl.TEXTURE_2D, this.maskTexture)
      gl.generateMipmap(gl.TEXTURE_2D)
    }
    // 2. The scene, multisampled. A draw is kept inside frame.clip (device
    // px from the canvas's top left; none: the whole canvas), inside
    // frame.stageClip if it is marked clip: "stage" (and so is the wall), or
    // inside frame.ruleClip (below the rule, otherwise free) if "rule".
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target.framebuffer)
    gl.viewport(0, 0, this.size.width, this.size.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clearDepth(1)
    gl.depthMask(true)
    gl.disable(gl.SCISSOR_TEST)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    let scissor = undefined
    const clipTo = (c) => {
      if (c === scissor) return
      scissor = c
      if (!c) { gl.disable(gl.SCISSOR_TEST); return }
      const x0 = Math.max(0, Math.floor(c.left)), x1 = Math.min(this.size.width, Math.ceil(c.right))
      const y0 = Math.max(0, Math.floor(this.size.height - c.bottom)), y1 = Math.min(this.size.height, Math.ceil(this.size.height - c.top))
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0))
    }
    clipTo(frame.stageClip || frame.clip || null)
    if (shadow) {
      const p = this.wall
      gl.useProgram(p.handle)
      gl.depthMask(false)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.uniformMatrix4fv(p.u.ViewProjection, false, camera.viewProjection)
      gl.uniform1f(p.u.Wall, wall.z)
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.maskTexture); gl.uniform1i(p.u.Mask, 3)
      gl.uniform2fv(p.u.MaskMin, wall.maskMin)
      gl.uniform2fv(p.u.MaskSize, wall.maskSize)
      // The wall is lit as the badges are; wall.dark says how much of that a
      // shadow shows. (A cord is thin: its lines lie further apart than a card's.)
      const keyed = light.key * light.direction[2]
      gl.uniform1f(p.u.MaskCells, MASK_SIZE)
      gl.uniform1f(p.u.MaskSoft, wall.maskZ * wall.softBox / (Math.max(...wall.maskSize) / MASK_SIZE) * 0.5)
      gl.uniform1f(p.u.KeyShare, keyed / (keyed + light.ambient) * wall.dark)
      gl.bindVertexArray(this.wallQuad.vao)
      gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_INT, 0)
      drawCalls++
      gl.disable(gl.BLEND)
      gl.depthMask(true)
    }
    const p = this.surface
    gl.useProgram(p.handle)
    gl.uniformMatrix4fv(p.u.ViewProjection, false, camera.viewProjection)
    gl.uniform3fv(p.u.Eye, camera.eye)
    gl.uniform3fv(p.u.Light, light.direction)
    gl.uniform1f(p.u.Key, light.key)
    gl.uniform1f(p.u.Ambient, light.ambient)
    gl.uniform1f(p.u.Exposure, light.exposure)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.fibre); gl.uniform1i(p.u.Fibre, 1)
    gl.uniform1f(p.u.FibreScale, this.fibreScale)
    gl.uniform1i(p.u.Art, 0)
    for (const d of frame.draws) {
      if (d.visible === false) continue
      clipTo((d.clip === "stage" ? frame.stageClip : d.clip === "rule" ? frame.ruleClip : frame.clip) || null)
      const m = d.material
      gl.uniformMatrix4fv(p.u.Model, false, d.model)
      gl.uniformMatrix3fv(p.u.NormalMatrix, false, d.normal)
      gl.uniform1i(p.u.Material, m.type)
      gl.uniform3fv(p.u.Base, m.base || [1, 1, 1])
      gl.uniform1f(p.u.Rough, m.rough ?? 0.6)
      gl.uniform1f(p.u.Metal, m.metal ?? 0)
      gl.uniform1f(p.u.Sheen, m.sheen ?? 1)
      const art = m.art?.state === "ready" ? m.art.texture : null
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, art || this.blank)
      gl.uniform1f(p.u.ArtOn, art ? 1 : 0)
      gl.uniform1f(p.u.ArtLod, m.lod ?? -0.35)
      gl.uniform1f(p.u.FlipU, m.flipU ? 1 : 0)
      gl.uniform1f(p.u.Grain, m.grain ?? 0)
      gl.uniform1f(p.u.InkBlack, m.inkBlack ?? 0)
      gl.uniform2fv(p.u.Size, m.size || [1, 1])
      gl.uniform4fv(p.u.Holes, m.holes || [0, 0, 0, 0])
      gl.uniform1f(p.u.HoleRadius, m.holeRadius || 0)
      gl.uniform4fv(p.u.RingShade, m.ringShade || [0, 0, 0, 0])
      gl.uniform4fv(p.u.Contact, m.contact || [0, 0, 0, 0])
      gl.uniform1f(p.u.ContactShade, m.contactShade || 0)
      gl.uniform4fv(p.u.Seams, m.seams || [0, 0, 0, 0])
      gl.uniform1f(p.u.Stitch, m.stitch ? 1 : 0)
      gl.uniform1f(p.u.Hex, m.hex || 0)
      if (d.cull === false) gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK) }
      const n = this.drawPart(d)
      drawCalls += n
      triangles += (d.count ?? d.handle.count) / 3
    }
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.SCISSOR_TEST)
    gl.bindVertexArray(null)
    // 3. Resolve into the canvas.
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.target.framebuffer)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null)
    gl.blitFramebuffer(0, 0, this.size.width, this.size.height, 0, 0, this.size.width, this.size.height, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    Object.assign(this.stats, {
      drawCalls, triangles: Math.round(triangles), frames: this.stats.frames + 1, cpuMs: performance.now() - started,
      textureBytes: [...this.textures.values()].reduce((s, t) => s + t.bytes, 0),
      pendingTextures: [...this.textures.values()].filter((t) => t.state === "loading").length,
      pixels: this.size.width * this.size.height,
    })
  }

  // instances: once for every ray of the light (the shadow mask).
  drawPart(d, instances = 0) {
    const gl = this.gl
    gl.bindVertexArray(d.handle.vao)
    const part = typeof d.part === "string" ? d.handle.parts[d.part] : null
    const ranges = part ? (part.ranges || [[part.start, part.count]]) : [[d.start ?? 0, d.count ?? d.handle.count]]
    for (const [start, count] of ranges) if (instances) gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_INT, start * 4, instances); else gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, start * 4)
    return ranges.length
  }

  destroy() {
    if (this.destroyed) return
    this.destroyed = true
    clearTimeout(this.waiting)
    const gl = this.gl
    this.canvas.removeEventListener("webglcontextlost", this.onLost)
    this.releaseTarget()
    for (const handle of this.meshes) { gl.deleteVertexArray(handle.vao); gl.deleteBuffer(handle.vbo); gl.deleteBuffer(handle.ibo) }
    this.meshes.clear()
    for (const entry of this.textures.values()) if (entry.texture) gl.deleteTexture(entry.texture)
    this.textures.clear()
    gl.deleteTexture(this.blank); gl.deleteTexture(this.fibre); gl.deleteTexture(this.maskTexture)
    gl.deleteFramebuffer(this.maskFramebuffer); gl.deleteRenderbuffer(this.maskDepth)
    for (const program of [this.surface, this.wall, this.mask, ...Object.values(this.starting || {})]) if (program) gl.deleteProgram(program.handle)
    // Hand the context back now rather than at garbage collection.
    gl.getExtension("WEBGL_lose_context")?.loseContext()
  }
}
