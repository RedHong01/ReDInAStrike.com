// Draws the paper: one key light from the upper left and the room round it. Two
// maps, seen from the light and from straight above, tell every point what lies
// between it and them, so a sheet's shadow is sharp where it nearly touches and
// soft where it is lifted. Nothing is random: the same frame is the same picture.
import { COLUMNS, ROWS, sheetIndices, stapleMesh } from "./model.js"

const HEAD = `#version 300 es
precision highp float; precision highp int;
`
const COLOR = `
vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
vec3 srgb(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
vec3 shoulder(vec3 c) { vec3 k = vec3(0.94); return mix(c, k + 0.06 * tanh((c - k) / 0.06), step(k, c)); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`
const VERTEX = `${HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aS;
uniform mat4 uVP; uniform mat4 uM;
out vec3 vP; out vec3 vN; out vec2 vS;
void main() { vec4 p = uM * vec4(aP, 1.0); vP = p.xyz; vN = mat3(uM) * aN; vS = aS; gl_Position = uVP * p; }`

// Seen along the light (slope) or from above (slope 0): coverage and height.
const MAPV = `${HEAD}
layout(location=0) in vec3 aP;
uniform mat4 uM; uniform vec2 uSlope; uniform vec4 uRect; uniform float uTop;
out float vZ;
void main() { vec3 p = (uM * vec4(aP, 1.0)).xyz; vZ = p.z; vec2 q = (p.xy - uSlope * p.z - uRect.xy) * uRect.zw; gl_Position = vec4(q * 2.0 - 1.0, 1.0 - 2.0 * (p.z + 0.1) / (uTop + 0.2), 1.0); }`
const MAPF = `${HEAD}
in float vZ; out vec4 o; void main() { o = vec4(1.0, vZ, 0.0, 1.0); }`

const LIGHTING = `
uniform sampler2D uKeyMap, uSkyMap;
uniform vec4 uKeyRect, uSkyRect;
uniform vec3 uLight, uEye;
uniform float uMapSize, uTop, uSpread, uAmbient, uKey, uGain, uShade;
const float GA = 2.39996323;
vec2 cz(sampler2D m, vec2 uv, float lod) { vec4 t = textureLod(m, uv, lod); return vec2(t.r, t.g / max(t.r, 1e-4)); }
// How the height of the surface itself changes across the map, so that it never shades itself.
vec2 plane(vec3 n, vec2 slope) { float k = dot(n.xy, slope) + n.z; k = abs(k) < 0.12 ? (k < 0.0 ? -0.12 : 0.12) : k; return clamp(-n.xy / k, -6.0, 6.0); }
float inside(vec2 uv) { vec2 e = min(uv, 1.0 - uv); return smoothstep(0.0, 0.09, min(e.x, e.y)); }
float keyShadow(vec3 p, vec3 n) {
  vec2 slope = uLight.xy / uLight.z, q = p.xy - slope * p.z, uv = (q - uKeyRect.xy) * uKeyRect.zw, g = plane(n, slope);
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 0.0;
  float texel = 1.0 / (uKeyRect.z * uMapSize);
  float reach = clamp((uTop - p.z) * uSpread, 0.02, 1.6), lod = max(0.0, log2(reach * 0.5 / texel));
  float w = 0.0, d = 0.0;
  for (int i = 0; i < 12; i++) {
    float r = sqrt((float(i) + 0.5) / 12.0), a = float(i) * GA; vec2 o = r * reach * vec2(cos(a), sin(a));
    vec2 s = cz(uKeyMap, uv + o * uKeyRect.zw, lod); float h = s.y - (p.z + dot(g, o));
    float k = s.x * smoothstep(0.004, 0.02, h); w += k; d += k * h;
  }
  if (w < 1e-3) return 0.0;
  float gap = d / w, radius = gap * uSpread + texel * 1.2; lod = max(0.0, log2(radius * 0.42 / texel));
  float sum = 0.0, all = 0.0;
  for (int i = 0; i < 24; i++) {
    float r = sqrt((float(i) + 0.5) / 24.0), a = float(i) * GA; vec2 o = r * radius * vec2(cos(a), sin(a));
    vec2 s = cz(uKeyMap, uv + o * uKeyRect.zw, lod); float h = s.y - (p.z + dot(g, o)), k = 1.0 - 0.55 * r * r;
    sum += k * s.x * smoothstep(0.003, 0.016, h); all += k;
  }
  return uShade * inside(uv) * sum / all;
}
// What of the room above is hidden: at every width, whatever hangs about as high as that width.
float roomShadow(vec3 p, vec3 n) {
  vec2 uv = (p.xy - uSkyRect.xy) * uSkyRect.zw, g = plane(n, vec2(0.0));
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 0.0;
  float texel = 1.0 / (uSkyRect.z * uMapSize), hidden = 0.0, r = 0.022;
  for (int i = 0; i < 5; i++) {
    float lod = max(0.0, log2(r * 0.8 / texel));
    for (int k = 0; k < 4; k++) {
      float a = 0.6 + float(i) * 0.7 + float(k) * 1.5708; vec2 o = r * 0.75 * vec2(cos(a), sin(a));
      vec2 s = cz(uSkyMap, uv + o * uSkyRect.zw, lod); float h = s.y - (p.z + dot(g, o));
      float w = i == 0 && h < r ? smoothstep(0.004, 0.014, h) : max(0.0, 1.0 - abs(log2(max(h, 1e-4) / r) / 1.585));
      hidden += 0.25 * s.x * w * step(0.003, h);
    }
    r *= 3.0;
  }
  return uShade * inside(uv) * min(hidden, 1.0);
}
`
const SHEET = `${HEAD}
in vec3 vP; in vec3 vN; in vec2 vS; out vec4 o;
uniform sampler2D uL, uR; uniform vec3 uTint; uniform float uBlank, uReveal; uniform vec4 uWipe;
${COLOR}${LIGHTING}
vec3 art(float s, float v, vec2 g1, vec2 g2) {
  return s < 0.0 ? textureGrad(uL, vec2(clamp(1.0 + s, 0.0005, 0.9995), 1.0 - v), g1, g2).rgb : textureGrad(uR, vec2(clamp(s, 0.0005, 0.9995), 1.0 - v), g1, g2).rgb;
}
void main() {
  bool front = gl_FrontFacing; vec3 n = normalize(vN) * (front ? 1.0 : -1.0);
  vec2 g1 = vec2(dFdx(vS.x), dFdx(vS.y)) * 0.8, g2 = vec2(dFdy(vS.x), dFdy(vS.y)) * 0.8;
  vec3 a = art(vS.x, vS.y, g1, g2);
  float ink = clamp((1.0 - luma(a)) * 1.04, 0.0, 1.0);
  vec3 print = lin(a); print = 0.005 + 0.995 * print;
  if (!front) { print = vec3(1.0 - 0.05 * (1.0 - luma(lin(a)))); ink = 0.0; }
  print = mix(print, vec3(1.0), uBlank);
  vec3 albedo = print * uTint;
  float ndl = dot(n, uLight), key = ndl > 0.0 ? 1.0 - keyShadow(vP, n) : 0.0, room = 1.0 - 0.88 * pow(roomShadow(vP, n), 1.5);
  vec3 c = albedo * (uAmbient * (0.62 + 0.38 * n.z) * room + uKey * max(ndl, 0.0) * key);
  c += 0.16 * max(-ndl, 0.0) * uKey * uTint * (1.0 - 0.6 * ink) * (front ? 0.25 : 1.0) * room;
  vec3 v = normalize(uEye - vP), h = normalize(uLight + v); float nh = max(dot(n, h), 0.0), nv = max(dot(n, v), 1e-3), nl = max(ndl, 0.0);
  float a2 = 0.46, d = a2 / (3.14159 * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0)), vis = 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2) + 1e-4);
  float f = 0.035 + 0.965 * pow(1.0 - max(dot(h, v), 0.0), 5.0);
  c += min(d * vis * f * nl * uKey * 1.1 * key, 0.3);
  o = vec4(srgb(shoulder(c * uGain)), 1.0);
}`
const TABLE = `${HEAD}
in vec3 vP; in vec3 vN; in vec2 vS; out vec4 o;
uniform vec2 uFade; uniform float uDense;
${COLOR}${LIGHTING}
void main() {
  vec3 n = vec3(0.0, 0.0, 1.0);
  float light = 0.45 * (1.0 - 0.9 * roomShadow(vP, n)) + 0.55 * (1.0 - keyShadow(vP, n));
  float a = (1.0 - pow(clamp(light, 0.0, 1.0), 1.0 / 2.2)) * uDense * smoothstep(uFade.x, uFade.y, vP.x);
  o = vec4(vec3(0.085, 0.085, 0.095) * a, a);
}`
const STEEL = `${HEAD}
in vec3 vP; in vec3 vN; in vec2 vS; out vec4 o;
${COLOR}${LIGHTING}
void main() {
  vec3 n = normalize(vN), v = normalize(uEye - vP), r = reflect(-v, n);
  float key = 1.0 - 0.8 * keyShadow(vP + vec3(0.0, 0.0, 0.004), vec3(0.0, 0.0, 1.0)), sky = 0.16 + 0.5 * smoothstep(-0.3, 1.0, r.z);
  float box = pow(max(dot(r, uLight), 0.0), 7.0) * 1.5 * key;
  vec3 c = vec3(0.78, 0.79, 0.82) * (sky + box) + 0.05;
  o = vec4(srgb(shoulder(c * uGain)), 1.0);
}`

// A hairline in space, always one CSS pixel wide; the paper hides it where it is in front.
const WIREV = `${HEAD}
uniform mat4 uVP; uniform vec3 uA, uB; uniform vec2 uView; uniform float uWide;
void main() {
  vec4 a = uVP * vec4(uA, 1.0), b = uVP * vec4(uB, 1.0); vec2 d = (b.xy / b.w - a.xy / a.w) * uView; float l = length(d);
  vec2 n = l > 1e-4 ? vec2(-d.y, d.x) / l * uWide / uView : vec2(0.0); vec4 p = gl_VertexID < 2 ? a : b;
  p.xy += n * (gl_VertexID % 2 == 0 ? 1.0 : -1.0) * p.w; gl_Position = p;
}`
const WIREF = `${HEAD}
uniform vec4 uInk; out vec4 o; void main() { o = uInk; }`

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const I4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])

// The scene is framed to the stage; the canvas may be taller than it, so that what
// leaves the stage (a sheet, a shadow) is not cut at an edge nobody drew.
let box = { W: 1440, H: 900, top: 170, stage: 730 }
export const setBox = (b) => { box = b }
const stageBox = () => box
export function camera({ target = [0, 0, 0], height = 7, tilt = 0, yaw = 0, roll = 0, fov = 26 }) {
  const f0 = fov * Math.PI / 180, dist = height / 2 / Math.tan(f0 / 2), f = 2 * Math.atan(Math.tan(f0 / 2) * box.H / box.stage), aspect = box.W / box.H, dx = 0, dy = ((box.top + box.stage / 2) * 2 - box.H) / box.H
  const eye = [target[0] + dist * Math.sin(yaw) * Math.sin(tilt), target[1] - dist * Math.cos(yaw) * Math.sin(tilt), target[2] + dist * Math.cos(tilt)]
  const z = [eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]].map((a) => a / dist)
  let up = [-Math.sin(yaw) * Math.cos(tilt), Math.cos(yaw) * Math.cos(tilt), Math.sin(tilt)]
  let x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]]
  if (roll) { const c = Math.cos(roll), s = Math.sin(roll), x2 = x.map((a, i) => a * c + up[i] * s); up = up.map((a, i) => a * c - x[i] * s); x = x2 }
  const view = [x[0], up[0], z[0], 0, x[1], up[1], z[1], 0, x[2], up[2], z[2], 0, -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]), -(up[0] * eye[0] + up[1] * eye[1] + up[2] * eye[2]), -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]), 1]
  const near = dist * 0.15, far = dist * 3 + 8, t = 1 / Math.tan(f / 2), nf = 1 / (near - far)
  const proj = [t / aspect, 0, 0, 0, 0, t, 0, 0, dx, dy, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]
  const vp = new Float32Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += proj[k * 4 + r] * view[c * 4 + k]; vp[c * 4 + r] = s }
  return { vp, eye, dist, px: box.stage / height, project: (p, w = box.W, h = box.H) => { const q = [0, 1, 2, 3].map((r) => vp[r] * p[0] + vp[4 + r] * p[1] + vp[8 + r] * p[2] + vp[12 + r]); return [(q[0] / q[3] + 1) / 2 * w, (1 - q[1] / q[3]) / 2 * h] } }
}

export class Paper {
  constructor(canvas, { mapSize = 2048 } = {}) {
    const gl = this.gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true })
    this.canvas = canvas; this.mapSize = mapSize
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no float targets")
    gl.getExtension("OES_texture_float_linear")
    this.aniso = gl.getExtension("EXT_texture_filter_anisotropic")
    this.sheet = this.program(VERTEX, SHEET); this.table = this.program(VERTEX, TABLE); this.steel = this.program(VERTEX, STEEL); this.map = this.program(MAPV, MAPF); this.wire = this.program(WIREV, WIREF); this.none = gl.createVertexArray()
    this.idx = this.buffer(gl.ELEMENT_ARRAY_BUFFER, sheetIndices()); this.count = COLUMNS * ROWS * 6
    this.vbo = Array.from({ length: 6 }, () => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, (COLUMNS + 1) * (ROWS + 1) * 32, gl.DYNAMIC_DRAW); return b })
    const st = stapleMesh(); this.stVbo = this.buffer(gl.ARRAY_BUFFER, st.v); this.stIdx = this.buffer(gl.ELEMENT_ARRAY_BUFFER, st.idx); this.stCount = st.idx.length
    const T = 40, z = -0.018
    this.tbVbo = this.buffer(gl.ARRAY_BUFFER, new Float32Array([-T, -T, z, 0, 0, 1, 0, 0, T, -T, z, 0, 0, 1, 1, 0, -T, T, z, 0, 0, 1, 0, 1, T, T, z, 0, 0, 1, 1, 1])); this.tbIdx = this.buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 1, 3, 2]))
    this.keyMap = this.target(mapSize); this.skyMap = this.target(mapSize)
    this.pages = []
    this.tint = [0.975, 0.977, 0.985].map(lin)
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL)
  }
  buffer(kind, data) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b }
  program(v, f) {
    const gl = this.gl, p = gl.createProgram()
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h) }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name) }
    return { p, u }
  }
  target(size) {
    const gl = this.gl, tex = gl.createTexture(), fb = gl.createFramebuffer(), rb = gl.createRenderbuffer(), levels = Math.floor(Math.log2(size)) + 1
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RG16F, size, size)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, size, size)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("map target")
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { tex, fb }
  }
  async load(urls) {
    const gl = this.gl
    this.pages = await Promise.all(urls.map(async (url) => {
      const bitmap = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: "none" }), tex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap); gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 16)
      return tex
    }))
  }
  bind(vbo, idx) {
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx)
    for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 2, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o) }
  }
  // frame: { camera, sheets: [net or null × 6], staples: [{x, y, z, turn}], light: { direction, spread, ambient, gain }, blank: [0..1 × 6] }
  render(frame) {
    const gl = this.gl, { width: W, height: H } = this.canvas, L = frame.light?.direction || [-0.369, 0.439, 0.819], spread = frame.light?.spread ?? 0.31
    const ambient = frame.light?.ambient ?? 0.45, gain = frame.light?.gain ?? 1, slope = [L[0] / L[2], L[1] / L[2]]
    const box2 = stageBox(), drawn = frame.sheets.map((s, k) => [s, k]).filter(([s]) => s)
    const box = [1e9, 1e9, 0, -1e9, -1e9, 0.02]
    for (const [s, k] of drawn) { gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo[k]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.v); for (let i = 0; i < 2; i++) { box[i] = Math.min(box[i], s.box[i]); box[3 + i] = Math.max(box[3 + i], s.box[3 + i]) } box[5] = Math.max(box[5], s.box[5]) }
    const staples = (frame.staples || []).map((s) => { const c = Math.cos(s.turn || 0), n = Math.sin(s.turn || 0), rx = s.tip || 0, cx = Math.cos(rx), sx = Math.sin(rx); if (!s.m && s.z - (s.over ?? 0) < 0.14) box[5] = Math.max(box[5], s.z + 0.05); if (s.m) { const m = new Float32Array(s.m); m.near = s.near; return m }
      const m = new Float32Array([c, n, 0, 0, -n * cx, c * cx, sx, 0, n * sx, -c * sx, cx, 0, s.x, s.y, s.z, 1]); m.near = s.z - (s.over ?? 0) < 0.14; return m })
    const top = box[5] + 0.02
    const rect = (sl) => {
      const xs = [box[0], box[3], box[0] - sl[0] * top, box[3] - sl[0] * top], ys = [box[1], box[4], box[1] - sl[1] * top, box[4] - sl[1] * top], m = 0.3 + top * (spread + 0.35)
      const x0 = Math.min(...xs) - m, x1 = Math.max(...xs) + m, y0 = Math.min(...ys) - m, y1 = Math.max(...ys) + m, s = Math.max(x1 - x0, y1 - y0)
      return [(x0 + x1 - s) / 2, (y0 + y1 - s) / 2, 1 / s, 1 / s]
    }
    const keyRect = rect(slope), skyRect = rect([0, 0])
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true)
    gl.useProgram(this.map.p)
    for (const [t, sl, r] of [[this.keyMap, slope, keyRect], [this.skyMap, [0, 0], skyRect]]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, this.mapSize, this.mapSize); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform2fv(this.map.u.uSlope, sl); gl.uniform4fv(this.map.u.uRect, r); gl.uniform1f(this.map.u.uTop, top); gl.uniformMatrix4fv(this.map.u.uM, false, I4)
      for (const [, k] of drawn) { this.bind(this.vbo[k], this.idx); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0) }
      if (staples.length) { this.bind(this.stVbo, this.stIdx); for (const m of staples) { if (!m.near) continue; gl.uniformMatrix4fv(this.map.u.uM, false, m); gl.drawElements(gl.TRIANGLES, this.stCount, gl.UNSIGNED_SHORT, 0) } }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.generateMipmap(gl.TEXTURE_2D)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    const light = (p) => {
      gl.useProgram(p.p); const u = p.u
      gl.uniformMatrix4fv(u.uVP, false, frame.camera.vp); gl.uniformMatrix4fv(u.uM, false, I4)
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.keyMap.tex); gl.uniform1i(u.uKeyMap, 2)
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.skyMap.tex); gl.uniform1i(u.uSkyMap, 3)
      gl.uniform4fv(u.uKeyRect, keyRect); gl.uniform4fv(u.uSkyRect, skyRect); gl.uniform3fv(u.uLight, L); gl.uniform3fv(u.uEye, frame.camera.eye)
      gl.uniform1f(u.uMapSize, this.mapSize); gl.uniform1f(u.uTop, top); gl.uniform1f(u.uSpread, spread); gl.uniform1f(u.uAmbient, ambient); gl.uniform1f(u.uKey, (1 - ambient) / L[2]); gl.uniform1f(u.uGain, gain); gl.uniform1f(u.uShade, p === this.table ? 1 : frame.light?.shade ?? 1)
      return u
    }
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    const tu = light(this.table); this.bind(this.tbVbo, this.tbIdx)
    for (const table of frame.tables || [{ z: 0 }]) {
      const m = new Float32Array(I4); m[14] = table.z; gl.uniformMatrix4fv(tu.uM, false, m); gl.uniform2fv(tu.uFade, table.fade || [-1e6, -1e5]); gl.uniform1f(tu.uDense, table.dense ?? 1)
      gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0)
    }
    gl.disable(gl.BLEND)
    gl.enable(gl.DEPTH_TEST)
    const u = light(this.sheet); gl.uniform1i(u.uL, 0); gl.uniform1i(u.uR, 1); gl.uniform3fv(u.uTint, this.tint)
    for (const [, k] of drawn) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.pages[k * 2]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.pages[k * 2 + 1])
      gl.uniform1f(u.uBlank, frame.blank?.[k] || 0); this.bind(this.vbo[k], this.idx); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0)
    }
    if (frame.wires?.length) {
      const w = this.wire; gl.useProgram(w.p); gl.bindVertexArray(this.none); gl.enable(gl.BLEND); gl.depthMask(false)
      gl.uniformMatrix4fv(w.u.uVP, false, frame.camera.vp); gl.uniform2f(w.u.uView, W, H); gl.uniform1f(w.u.uWide, W / box2.W)
      for (const { a, b, alpha = 0.8 } of frame.wires) { gl.uniform3fv(w.u.uA, a); gl.uniform3fv(w.u.uB, b); gl.uniform4f(w.u.uInk, 0, 17 / 255 * alpha, 34 / 255 * alpha, alpha); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
      gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true)
    }
    if (staples.length) { const s = light(this.steel); this.bind(this.stVbo, this.stIdx); for (const m of staples) { gl.uniformMatrix4fv(s.uM, false, m); gl.drawElements(gl.TRIANGLES, this.stCount, gl.UNSIGNED_SHORT, 0) } }
    return { top, drawn: drawn.length }
  }
}
