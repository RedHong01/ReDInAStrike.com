// Draws the paper: one key light from the upper left and the room round it. Maps of every
// sheet, seen from the light and from straight above, tell each point what lies between it
// and them, so a sheet's shadow is sharp where it nearly touches and soft where it is lifted. Nothing is random: the same frame is the same picture.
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
// Every sheet has a layer of its own in both maps (seen from the light, and from straight
// above): coverage and height. So the edge of one is never averaged with the face of
// another, a sheet never shades itself by mistake, and each shadow is as soft as the
// distance to the very sheet that throws it.
uniform highp sampler2DArray uKeyMap, uSkyMap;
uniform vec4 uKeyRect[6], uSkyRect[6];
uniform float uHigh[6];
uniform int uSelf;
uniform vec3 uLight, uEye;
uniform float uMapSize, uSpread, uAmbient, uKey, uGain, uShade;
// How the height of the receiving surface itself changes across the map.
float steep(vec3 n, vec2 slope) { float k = dot(n.xy, slope) + n.z; k = abs(k) < 0.2 ? 0.2 : abs(k); return min(length(n.xy) / k, 5.0); }
float layer(highp sampler2DArray m, vec4 rect, int k, vec2 q, float z, float slant, float spread, float turn) {
  vec2 uv = (q - rect.xy) * rect.zw, e = min(uv, 1.0 - uv); float side = min(e.x, e.y); if (side <= 0.0) return 0.0;
  // How high the sheet hangs here: read right above this point where it covers it, from
  // wider and wider round about where it does not. The wider, the less sure: a slanted
  // surface must not take the sheet under it for one above.
  float texel = 1.0 / (rect.z * uMapSize), wide = 1.0; vec3 at = vec3(uv, float(k));
  vec2 s = textureLod(m, at, log2(uMapSize)).rg; if (s.r < 1e-5) return 0.0;
  float h = s.g / s.r;
  for (int i = 0; i < 3; i++) { float w = i == 0 ? 1.0 : i == 1 ? 0.2 : 0.035; s = textureLod(m, at, max(0.0, log2(w / texel))).rg; float in_ = smoothstep(0.0, i == 2 ? 0.8 : 0.3, s.r); h = mix(h, s.g / max(s.r, 1e-5), in_); wide = mix(wide, w, in_); }
  h -= z; float least = 0.003 + 0.0035 * max(z, 0.0) + 0.5 * slant * wide; if (h < least) return 0.0;
  float r = h * spread + texel * 0.8, lod = max(0.0, log2(r * 0.8 / texel)), sum = textureLod(m, at, lod).r;
  for (int i = 0; i < 5; i++) { float t = turn + float(i) * 1.2566; sum += textureLod(m, vec3(uv + r * 0.66 * vec2(cos(t), sin(t)) * rect.zw, float(k)), lod).r; }
  return sum / 6.0 * smoothstep(least, least * 1.6 + 0.012, h) * exp(-0.1 * h) * smoothstep(0.0, 0.14, side);
}
float keyShadow(vec3 p, vec3 n) {
  vec2 slope = uLight.xy / uLight.z, q = p.xy - slope * p.z; float clear = 1.0, slant = steep(n, slope);
  for (int k = 0; k < 6; k++) if (k != uSelf && uHigh[k] > p.z + 0.002) clear *= 1.0 - layer(uKeyMap, uKeyRect[k], k, q, p.z, slant, uSpread, 0.4);
  return uShade * (1.0 - clear);
}
float roomShadow(vec3 p, vec3 n) {
  float clear = 1.0, slant = steep(n, vec2(0.0));
  for (int k = 0; k < 6; k++) if (k != uSelf && uHigh[k] > p.z + 0.002) clear *= 1.0 - layer(uSkyMap, uSkyRect[k], k, p.xy, p.z, slant, 0.95, 1.0);
  return uShade * (1.0 - clear);
}
`
// Red PET film printed with one metallic silver, the recipe of the site's own mockup
// (print-paper-shaders.js, filmShade; stock redPetSilver). The pages are silver coverage:
// their green runs from bare film to full silver. Added here, because this film is also
// seen from low angles and from behind: a long light and a lit wall at the back of the room, the film's
// unprinted side (the silver is then a mirror behind red glass), and one open sheet over
// the light page, which is brighter than two plies in a book.
const FILM = `
uniform float uFilm, uClosed; uniform vec3 uPass, uCentre;
const float FILM_G = 20.0 / 255.0, SILVER_G = 198.0 / 255.0;
float silverOf(vec3 c) { return clamp((c.g - FILM_G) / (SILVER_G - FILM_G), 0.0, 1.0); }
float ggx(vec3 n, vec3 l, vec3 v, float a2) {
  vec3 h = normalize(l + v); float nh = max(dot(n, h), 0.0), nv = max(dot(n, v), 1e-3), nl = max(dot(n, l), 0.0);
  float d = a2 / (3.14159265 * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
  return d * nl * 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2) + 1e-4);
}
const vec3 BACK = vec3(0.12, 0.80, 0.588), WALL = vec3(-0.225, 0.935, -0.273), LEFT = vec3(-0.87, 0.12, 0.478), RIGHT = vec3(0.90, 0.15, 0.409);
float lobe(vec3 r, vec3 l, float spread) { return pow(max(dot(r, l), 0.0), spread); }
float studio(vec3 r, float spread, float room) {
  float ceiling = 0.07 + 0.2 * smoothstep(-0.2, 1.0, r.z);
  return (ceiling + 0.5 * lobe(r, uLight, spread) + 0.42 * lobe(r, BACK, spread * 1.6) + 0.6 * lobe(r, WALL, spread * 1.5) + 0.36 * (lobe(r, LEFT, spread * 1.3) + lobe(r, RIGHT, spread * 1.3))) * room;
}
vec3 filmShade(float silver, float under, vec3 n, bool front, float key, float room) {
  vec3 T = uPass, T2 = T * T, v = normalize(uEye - vP), l = uLight;
  // No sheet is truly flat. Bent by a hair, it is never lit all at once: a light goes over it as a band.
  vec3 b = normalize(n + 0.075 * (vP - uCentre)), r = reflect(-v, b);
  float lit = uAmbient * (0.62 + 0.38 * n.z) * room + uKey * max(dot(n, l), 0.0) * key;
  vec3 d1 = dFdx(n), d2 = dFdy(n); float wide = min(2.0 * (dot(d1, d1) + dot(d2, d2)), 0.18), k = uKey * 2.5 * key;
  float nv = max(dot(n, v), 1e-3), hv = max(dot(normalize(l + v), v), 0.0);
  vec3 metal = vec3(0.62, 0.63, 0.66), metalF = metal + (1.0 - metal) * pow(1.0 - hv, 5.0);
  vec3 top = metalF * (studio(r, 5.0, room) + 0.3 * min(ggx(b, l, v, 0.007 + wide) * k, 2.0)) + 0.07 * lit;
  float filmF = 0.059 + 0.941 * pow(1.0 - hv, 5.0);
  vec3 sheen = vec3(min(filmF * ggx(b, l, v, 0.0016 + wide) * k, 0.2) + (0.059 + 0.941 * pow(1.0 - nv, 5.0)) * studio(r, 40.0, room) * 0.3);
  vec3 mirror = metalF * (studio(r, 14.0, room) + 0.3 * min(ggx(b, l, v, 0.004 + wide) * k, 1.6)) + 0.05 * lit;
  vec3 open = vec3(0.36) * lit, book = T2 * T2 * 0.5 * lit;
  vec3 through = T2 * mix(mix(open, book, uClosed), T2 * mirror, under);
  through += max(-dot(n, l), 0.0) * uKey * T * (1.0 - under) * (1.0 - 0.6 * uClosed) * 0.6 * room;
  top = 1.0 - exp(-1.5 * top); // the highlight rolls off long before it is white: it stays a metal
  return front ? mix(sheen + through, top, silver) : sheen + mix(through, T2 * mirror, silver);
}
`
const SHEET = `${HEAD}
in vec3 vP; in vec3 vN; in vec2 vS; out vec4 o;
uniform sampler2D uL, uR; uniform vec3 uTint; uniform float uBlank, uReveal; uniform vec4 uWipe;
${COLOR}${LIGHTING}${FILM}
vec3 art(float s, float v, vec2 g1, vec2 g2) {
  return s < 0.0 ? textureGrad(uL, vec2(clamp(1.0 + s, 0.0005, 0.9995), 1.0 - v), g1, g2).rgb : textureGrad(uR, vec2(clamp(s, 0.0005, 0.9995), 1.0 - v), g1, g2).rgb;
}
void main() {
  bool front = gl_FrontFacing; vec3 n = normalize(vN) * (front ? 1.0 : -1.0);
  vec2 g1 = vec2(dFdx(vS.x), dFdx(vS.y)) * 0.8, g2 = vec2(dFdy(vS.x), dFdy(vS.y)) * 0.8;
  vec3 a = art(vS.x, vS.y, g1, g2);
  if (uFilm > 0.5) {
    float under = uClosed > 0.001 ? silverOf(art(-vS.x, vS.y, 3.0 * vec2(-g1.x, g1.y), 3.0 * vec2(-g2.x, g2.y))) * uClosed : 0.0, nl = dot(n, uLight);
    if (!front && uClosed > 0.5) a = art(vS.x, vS.y, g1 * 40.0, g2 * 40.0);
    vec3 f = filmShade(silverOf(a), under, n, front, nl > 0.0 ? 1.0 - keyShadow(vP, n) : 0.0, 1.0 - 0.8 * pow(roomShadow(vP, n), 1.5));
    o = vec4(srgb(shoulder(f * uGain)), 1.0); return;
  }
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
uniform vec2 uFade; uniform float uDense; uniform vec3 uShadow;
${COLOR}${LIGHTING}
void main() {
  vec3 n = vec3(0.0, 0.0, 1.0);
  float light = 0.45 * (1.0 - 0.9 * roomShadow(vP, n)) + 0.55 * (1.0 - keyShadow(vP, n));
  float a = (1.0 - pow(clamp(light, 0.0, 1.0), 1.0 / 2.2)) * uDense * smoothstep(uFade.x, uFade.y, vP.x);
  o = vec4(uShadow * a, a);
}`
const STEEL = `${HEAD}
in vec3 vP; in vec3 vN; in vec2 vS; out vec4 o; uniform float uAir;
${COLOR}${LIGHTING}
void main() {
  vec3 n = normalize(vN), v = normalize(uEye - vP), r = reflect(-v, n);
  float key = 1.0 - 0.8 * keyShadow(vP + vec3(0.0, 0.0, 0.004), vec3(0.0, 0.0, 1.0)), sky = 0.16 + 0.5 * smoothstep(-0.3, 1.0, r.z);
  float box = pow(max(dot(r, uLight), 0.0), 7.0) * 1.5 * key;
  float lit = smoothstep(0.0, 0.8, dot(n, vec3(-0.62, 0.31, 0.72)));
  vec3 c = mix(vec3(0.78, 0.79, 0.82) * (sky + box) + 0.05, mix(vec3(0.006, 0.013, 0.026), vec3(0.72, 0.74, 0.79), lit * lit), uAir);
  o = vec4(srgb(shoulder(c * uGain)), 1.0);
}`

// One track: a strip from leg to leg of a staple, with the two dashed hairlines on its edges,
// each one CSS pixel wide. Every dash is darkest at its lower end, so that even standing
// still it is going down. Rushing by, dashes run together, as they do for the eye (uDash.w:
// how much of a period they move in one frame). vU.x: from leg to leg, vU.y: up the track.
const TRACKV = `${HEAD}
uniform mat4 uVP; uniform vec3 uQ[4]; uniform vec2 uEnds; out vec2 vU;
void main() { vU = vec2(gl_VertexID % 2, gl_VertexID < 2 ? uEnds.x : uEnds.y); gl_Position = uVP * vec4(uQ[gl_VertexID], 1.0); }`
const TRACKF = `${HEAD}
in vec2 vU; uniform vec4 uDash; uniform float uAlpha, uWide; out vec4 o;
void main() {
  vec2 px = vec2(length(vec2(dFdx(vU.x), dFdy(vU.x))), length(vec2(dFdx(vU.y), dFdy(vU.y)))) + 1e-7;
  float f = mod(vU.y + uDash.z, uDash.x), leg = uDash.y, edge = min(vU.x, 1.0 - vU.x) / px.x;
  float dash = clamp(f / px.y + 0.5, 0.0, 1.0) * clamp((leg - f) / px.y + 0.5, 0.0, 1.0) * mix(1.0, 0.3, f / leg);
  float blur = max(smoothstep(0.3, 0.8, uDash.w), smoothstep(0.35, 0.8, px.y / uDash.x));
  float a = uAlpha * clamp(uWide - edge + 0.5, 0.0, 1.0) * mix(dash, 0.65 * leg / uDash.x, blur);
  o = vec4(vec3(0.0, 17.0, 34.0) / 255.0 * a, a);
}`

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const I4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])

// The scene is framed to the stage; the canvas may be taller than it, so that what
// leaves the stage (a sheet, a shadow) is not cut at an edge nobody drew.
let box = { W: 1440, H: 900, top: 170, stage: 730 }
export const setBox = (b) => { box = b }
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
  constructor(canvas, { mapSize = 2048, film = false } = {}) {
    this.film = film; this.pass = [0.95, 0.38, 0.42].map(lin) // one pass through the film (redPetSilver.tint)
    const gl = this.gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true })
    this.canvas = canvas; this.mapSize = mapSize
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no float targets")
    gl.getExtension("OES_texture_float_linear")
    this.aniso = gl.getExtension("EXT_texture_filter_anisotropic")
    this.sheet = this.program(VERTEX, SHEET); this.table = this.program(VERTEX, TABLE); this.steel = this.program(VERTEX.replace("uniform mat4 uVP;", "uniform mat4 uVP; uniform float uFat;").replace("vec4(aP, 1.0)", "vec4(aP + aN * uFat, 1.0)"), STEEL); this.map = this.program(MAPV, MAPF); this.track = this.program(TRACKV, TRACKF); this.none = gl.createVertexArray()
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
    const gl = this.gl, tex = gl.createTexture(), levels = Math.floor(Math.log2(size)) + 1, fb = []
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RG16F, size, size, 6)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    this.depth ||= (() => { const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, size, size); return rb })()
    for (let k = 0; k < 6; k++) {
      fb[k] = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb[k]); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, k); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth)
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("map target")
    }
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
    const drawn = frame.sheets.map((s, k) => [s, k]).filter(([s]) => s)
    const box = [1e9, 1e9, 0, -1e9, -1e9, 0.02]
    for (const [s, k] of drawn) { gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo[k]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.v); for (let i = 0; i < 2; i++) { box[i] = Math.min(box[i], s.box[i]); box[3 + i] = Math.max(box[3 + i], s.box[3 + i]) } box[5] = Math.max(box[5], s.box[5]) }
    const staples = (frame.staples || []).map((s) => { const c = Math.cos(s.turn || 0), n = Math.sin(s.turn || 0), rx = s.tip || 0, cx = Math.cos(rx), sx = Math.sin(rx); if (!s.m && s.z - (s.over ?? 0) < 0.14) box[5] = Math.max(box[5], s.z + 0.05); if (s.m) { const m = new Float32Array(s.m); m.near = s.near; m.air = s.air || 0; return m }
      const m = new Float32Array([c, n, 0, 0, -n * cx, c * cx, sx, 0, n * sx, -c * sx, cx, 0, s.x, s.y, s.z, 1]); m.near = s.z - (s.over ?? 0) < 0.14; m.air = s.air || 0; return m })
    const top = box[5] + 0.02, keyRect = new Float32Array(24), skyRect = new Float32Array(24), high = new Float32Array(6).fill(-1e6)
    // a window round one sheet, as wide on each side as its shadow can grow soft
    const rect = ({ box: q }, sl) => {
      const xs = [q[0] - sl[0] * q[2], q[0] - sl[0] * q[5], q[3] - sl[0] * q[2], q[3] - sl[0] * q[5]], ys = [q[1] - sl[1] * q[2], q[1] - sl[1] * q[5], q[4] - sl[1] * q[2], q[4] - sl[1] * q[5]]
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), s = Math.max(x1 - x0, y1 - y0) + 2 * (0.35 + q[5] * (sl[0] ? spread * 1.5 : 0.8))
      return [(x0 + x1 - s) / 2, (y0 + y1 - s) / 2, 1 / s, 1 / s]
    }
    for (const [s, k] of drawn) { keyRect.set(rect(s, slope), k * 4); skyRect.set(rect(s, [0, 0]), k * 4); high[k] = s.box[5] }
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true)
    gl.useProgram(this.map.p); gl.viewport(0, 0, this.mapSize, this.mapSize); gl.clearColor(0, 0, 0, 0); gl.uniform1f(this.map.u.uTop, top); gl.uniformMatrix4fv(this.map.u.uM, false, I4)
    for (const [t, sl, r] of [[this.keyMap, slope, keyRect], [this.skyMap, [0, 0], skyRect]]) {
      gl.uniform2fv(this.map.u.uSlope, sl)
      for (const [, k] of drawn) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb[k]); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform4fv(this.map.u.uRect, r.subarray(k * 4, k * 4 + 4)); this.bind(this.vbo[k], this.idx); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0) }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t.tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    const light = (p) => {
      gl.useProgram(p.p); const u = p.u
      gl.uniformMatrix4fv(u.uVP, false, frame.camera.vp); gl.uniformMatrix4fv(u.uM, false, I4)
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.keyMap.tex); gl.uniform1i(u.uKeyMap, 2)
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.skyMap.tex); gl.uniform1i(u.uSkyMap, 3)
      gl.uniform4fv(u["uKeyRect[0]"], keyRect); gl.uniform4fv(u["uSkyRect[0]"], skyRect); gl.uniform1fv(u["uHigh[0]"], high); gl.uniform1i(u.uSelf, -1); gl.uniform3fv(u.uLight, L); gl.uniform3fv(u.uEye, frame.camera.eye)
      gl.uniform1f(u.uMapSize, this.mapSize); gl.uniform1f(u.uSpread, spread); gl.uniform1f(u.uAmbient, ambient); gl.uniform1f(u.uKey, (1 - ambient) / L[2]); gl.uniform1f(u.uGain, gain); gl.uniform1f(u.uShade, p === this.table ? 1 : frame.light?.shade ?? 1)
      return u
    }
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    const tu = light(this.table); this.bind(this.tbVbo, this.tbIdx)
    for (const table of frame.tables || [{ z: 0 }]) {
      const m = new Float32Array(I4); m[14] = table.z; gl.uniformMatrix4fv(tu.uM, false, m); gl.uniform2fv(tu.uFade, table.fade || [-1e6, -1e5]); gl.uniform1f(tu.uDense, table.dense ?? 1); gl.uniform3fv(tu.uShadow, this.film ? [0.13, 0.07, 0.078] : [0.085, 0.085, 0.095])
      gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0)
    }
    gl.disable(gl.BLEND)
    gl.enable(gl.DEPTH_TEST)
    const u = light(this.sheet); gl.uniform1i(u.uL, 0); gl.uniform1i(u.uR, 1); gl.uniform3fv(u.uTint, this.tint); gl.uniform1f(u.uFilm, this.film ? 1 : 0); gl.uniform3fv(u.uPass, this.pass)
    for (const [, k] of drawn) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.pages[k * 2]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.pages[k * 2 + 1])
      gl.uniform1f(u.uBlank, frame.blank?.[k] || 0); gl.uniform1f(u.uClosed, frame.sheets[k].closed ?? 0); gl.uniform1i(u.uSelf, k); { const s = frame.sheets[k], c = s.centre || [0, 1, 2].map((i) => (s.box[i] + s.box[3 + i]) / 2); gl.uniform3fv(u.uCentre, c) } this.bind(this.vbo[k], this.idx); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0)
    }
    if (staples.length) { const s = light(this.steel); this.bind(this.stVbo, this.stIdx); for (const m of staples) { gl.uniformMatrix4fv(s.uM, false, m); gl.uniform1f(s.uAir, m.air); gl.uniform1f(s.uFat, 0.0042 * m.air); gl.drawElements(gl.TRIANGLES, this.stCount, gl.UNSIGNED_SHORT, 0) } }
    this.lines(frame.wires || [], frame.camera.vp, frame.rush || 0)
    return { top, drawn: drawn.length }
  }
  // The tracks, over everything that is drawn, behind whatever paper is in front of them.
  lines(list, vp, rush) {
    if (!list.length) return
    const gl = this.gl, t = this.track; gl.useProgram(t.p); gl.bindVertexArray(this.none); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthMask(false)
    gl.uniformMatrix4fv(t.u.uVP, false, vp); gl.uniform1f(t.u.uWide, this.canvas.width / box.W)
    for (const { quad, ends, dash, alpha = 0.85 } of list) { gl.uniform3fv(t.u["uQ[0]"], quad); gl.uniform2fv(t.u.uEnds, ends); gl.uniform1f(t.u.uAlpha, alpha); gl.uniform4f(t.u.uDash, dash.period, dash.on, dash.shift, Math.min(1, rush / dash.period)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
    gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true)
  }
}
