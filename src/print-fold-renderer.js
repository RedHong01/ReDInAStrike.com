// Draws the OFF SCREEN poster on its way to the brochure (print-fold-play.js says what is
// where): six sheets of red film with one metallic silver, one key light from the upper left
// and the room round them. Maps of every sheet, seen from the light and from straight above,
// tell each point what lies between it and them, so a sheet's shadow is sharp where it nearly
// touches and soft where it is lifted. Nothing is random: the same frame is the same picture.
//
// The shadows (LIGHTING, TABLE, target and the maps in render) are to be brought in line with
// those of the site's own mockup (print-paper-shaders.js) and are kept together for that.
import { COLUMNS, ROWS, STRIP, sheetIndices } from "./print-fold-model.js"
import { softBox, studioLight } from "./print-paper-model.js"
import { floorFragment, surfaceVertex } from "./print-paper-shaders.js"
import { prepareShaders } from "./print-gl-prepare.js"
import { stapleFragment, stapleMesh, stapleVertex, steel } from "./print-staples.js"

const HEAD = `#version 300 es
precision highp float; precision highp int;
`
const COLOR = `
vec3 srgb(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
vec3 shoulder(vec3 c) { vec3 k = vec3(0.94); return mix(c, k + 0.06 * tanh((c - k) / 0.06), step(k, c)); }
`
const VERTEX = `${HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aS;
uniform mat4 uVP;
out vec3 vP; out vec3 vN; out vec2 vS;
void main() { vP = aP; vN = aN; vS = aS; gl_Position = uVP * vec4(vP, 1.0); }`
// A staple: thicker while it is in the air, put in its place, leaning with the paper it lies on.
const WIRE = `${HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aS;
uniform mat4 uVP; uniform vec3 uAt; uniform vec2 uLean; uniform float uFat;
out vec3 vP; out vec3 vN; out vec2 vS;
vec3 lean(vec3 p) { return vec3(p.x * uLean.x + p.z * uLean.y, p.y, p.z * uLean.x - p.x * uLean.y); }
void main() { vN = lean(aN); vP = lean(aP) + vN * uFat + uAt; vS = aS; gl_Position = uVP * vec4(vP, 1.0); }`

// Seen along the light (slope) or from above (slope 0): coverage and height.
const MAPV = `${HEAD}
layout(location=0) in vec3 aP;
uniform vec2 uSlope; uniform vec4 uRect; uniform float uTop;
out float vZ;
void main() { vZ = aP.z; vec2 q = (aP.xy - uSlope * aP.z - uRect.xy) * uRect.zw; gl_Position = vec4(q * 2.0 - 1.0, 1.0 - 2.0 * (aP.z + 0.1) / (uTop + 0.2), 1.0); }`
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
// uWhole: the poster is not cut yet. It is one sheet, in one layer, and shades itself no more
// than any other.
uniform float uWhole;
uniform vec3 uLight, uEye;
uniform float uMapSize, uSpread, uAmbient, uKey, uShade;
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
float shaded(highp sampler2DArray m, vec4 rect[6], vec2 q, float z, float slant, float spread, float turn) {
  float clear = 1.0;
  if (uWhole > 0.5 && uSelf >= 0) return 0.0;
  for (int k = 0; k < 6; k++) if (k != uSelf && uHigh[k] > z + 0.002) clear *= 1.0 - layer(m, rect[k], k, q, z, slant, spread, turn);
  return uShade * (1.0 - clear);
}
float keyShadow(vec3 p, vec3 n) { vec2 slope = uLight.xy / uLight.z; return shaded(uKeyMap, uKeyRect, p.xy - slope * p.z, p.z, steep(n, slope), uSpread, 0.4); }
float roomShadow(vec3 p, vec3 n) { return shaded(uSkyMap, uSkyRect, p.xy, p.z, steep(n, vec2(0.0)), 0.95, 1.0); }
`
// Red PET film printed with one metallic silver, the recipe of the site's own mockup
// (print-paper-shaders.js, filmShade; stock redPetSilver). The pages are the silver alone:
// how much of it lies there (assets/print-fold). Added here, because this film is also seen
// from low angles and from behind: a long light and a lit wall at the back of the room, the
// film's unprinted side (the silver is then a mirror behind red glass), and one open sheet
// over the light page, which is brighter than two plies in a book.
const FILM = `
uniform float uClosed; uniform vec3 uPass, uCentre;
float ggx(vec3 n, vec3 l, vec3 v, float a2) {
  vec3 h = normalize(l + v); float nh = max(dot(n, h), 0.0), nv = max(dot(n, v), 1e-3), nl = max(dot(n, l), 0.0);
  float d = a2 / (3.14159265 * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
  return d * nl * 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2) + 1e-4);
}
const vec3 BACK = vec3(0.12, 0.80, 0.588), WALL = vec3(-0.225, 0.935, -0.273), LEFT = vec3(-0.87, 0.12, 0.478), RIGHT = vec3(0.90, 0.15, 0.409), METAL = vec3(0.62, 0.63, 0.66);
float lobe(vec3 r, vec3 l, float spread) { return pow(max(dot(r, l), 0.0), spread); }
float ceiling(vec3 r) { return 0.07 + 0.2 * smoothstep(-0.2, 1.0, r.z); }
float studio(vec3 r, float spread, float room) {
  return (ceiling(r) + 0.5 * lobe(r, uLight, spread) + 0.42 * lobe(r, BACK, spread * 1.6) + 0.6 * lobe(r, WALL, spread * 1.5) + 0.36 * (lobe(r, LEFT, spread * 1.3) + lobe(r, RIGHT, spread * 1.3))) * room;
}
vec3 filmShade(float silver, float under, vec3 n, bool front, float key, float room) {
  vec3 T = uPass, T2 = T * T, v = normalize(uEye - vP), l = uLight;
  // No sheet is truly flat. Bent by a hair, it is never lit all at once: a light goes over it as a band.
  vec3 b = normalize(n + 0.075 * (vP - uCentre)), r = reflect(-v, b);
  float lit = uAmbient * (0.62 + 0.38 * n.z) * room + uKey * max(dot(n, l), 0.0) * key;
  vec3 d1 = dFdx(n), d2 = dFdy(n); float wide = min(2.0 * (dot(d1, d1) + dot(d2, d2)), 0.18), k = uKey * 2.5 * key;
  float nv = max(dot(n, v), 1e-3), hv = max(dot(normalize(l + v), v), 0.0);
  vec3 metalF = METAL + (1.0 - METAL) * pow(1.0 - hv, 5.0);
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
// The closed brochure as that mockup draws it, lying still (filmShade there, without a leaf
// in the air): it takes the brochure over from here, so the last picture has to be its own.
// s: how far from the spine. uSpine: 1 where it shades the binding (not folded, on a phone).
uniform float uSpine;
float box(vec3 r, float spread, float valley) { return (ceiling(r) + 0.85 * lobe(r, uLight, spread)) * valley; }
vec3 bookShade(float silver, float under, vec3 n, float s) {
  vec3 T2 = uPass * uPass, v = normalize(uEye - vP), l = uLight, r = reflect(-v, n);
  float valley = 1.0 - uSpine * 0.42 * exp(-s / 0.05), lit = uAmbient * (0.62 + 0.38 * n.z) * valley + uKey * max(dot(n, l), 0.0);
  vec3 d1 = dFdx(n), d2 = dFdy(n); float wide = min(2.0 * (dot(d1, d1) + dot(d2, d2)), 0.18) + 0.012, k = uKey * 2.5;
  float nv = max(dot(n, v), 1e-3), hv = max(dot(normalize(l + v), v), 0.0);
  vec3 metalF = METAL + (1.0 - METAL) * pow(1.0 - hv, 5.0);
  vec3 top = metalF * (box(r, 5.0, valley) + ggx(n, l, v, 0.0105 + wide) * k) + 0.07 * lit;
  float filmF = 0.059 + 0.941 * pow(1.0 - hv, 5.0);
  vec3 sheen = vec3(min(filmF * ggx(n, l, v, clamp(0.0001 + wide, 0.0006, 1.0)) * k, 2.0) + (0.059 + 0.941 * pow(1.0 - nv, 5.0)) * box(r, 40.0, valley) * 0.5);
  vec3 mirror = T2 * (metalF * (box(r, 14.0, valley) + ggx(n, l, v, clamp(0.0012 + wide, 0.0012, 1.0)) * k) + 0.05 * lit);
  return mix(sheen + T2 * mix(T2 * T2 * 0.5 * lit, mirror, under), top, silver);
}
`
const SHEET = `${HEAD}
in vec3 vP; in vec3 vN; in vec2 vS; out vec4 o;
uniform sampler2D uL, uR; uniform float uLive;
${COLOR}${LIGHTING}${FILM}
float art(float s, float v, vec2 g1, vec2 g2) {
  return s < 0.0 ? textureGrad(uL, vec2(clamp(1.0 + s, 0.0005, 0.9995), 1.0 - v), g1, g2).r : textureGrad(uR, vec2(clamp(s, 0.0005, 0.9995), 1.0 - v), g1, g2).r;
}
void main() {
  bool front = gl_FrontFacing; vec3 n = normalize(vN) * (front ? 1.0 : -1.0);
  vec2 g1 = vec2(dFdx(vS.x), dFdx(vS.y)) * 0.8, g2 = vec2(dFdy(vS.x), dFdy(vS.y)) * 0.8;
  float silver = art(vS.x, vS.y, g1, g2), behind = uClosed > 0.001 ? art(-vS.x, vS.y, 3.0 * vec2(-g1.x, g1.y), 3.0 * vec2(-g2.x, g2.y)) * uClosed : 0.0;
  if (!front && uClosed > 0.5) silver = art(vS.x, vS.y, g1 * 40.0, g2 * 40.0);
  vec3 c = vec3(0.0);
  if (uLive < 1.0) c = filmShade(silver, behind, n, front, dot(n, uLight) > 0.0 ? 1.0 - keyShadow(vP, n) : 0.0, 1.0 - 0.8 * pow(roomShadow(vP, n), 1.5));
  if (uLive > 0.0 && front) c = mix(c, bookShade(silver, art(-vS.x, vS.y, vec2(-g1.x, g1.y), vec2(-g2.x, g2.y)), n, 1.0 - abs(vS.x)), uLive);
  o = vec4(srgb(shoulder(c)), 1.0);
}`
const TABLE = `${HEAD}
in vec3 vP; in vec3 vN; in vec2 vS; out vec4 o; uniform float uDense;
${COLOR}${LIGHTING}
void main() {
  vec3 n = vec3(0.0, 0.0, 1.0);
  float light = 0.45 * (1.0 - 0.9 * roomShadow(vP, n)) + 0.55 * (1.0 - keyShadow(vP, n));
  float a = (1.0 - pow(clamp(light, 0.0, 1.0), 1.0 / 2.2)) * uDense;
  o = vec4(vec3(0.13, 0.07, 0.078) * a, a); // some red comes through the film
}`
// The closed brochure's shadow is the mockup's own, by its own program; uShare: how much of it.
const FLOOR = `${floorFragment.replace("void main()", "void floorShadow()")}
uniform float uShare;
void main() { floorShadow(); outColor *= uShare; }`
const STEEL = `${HEAD}
in vec3 vP; in vec3 vN; in vec2 vS; out vec4 o; uniform float uAir, uLive;
${COLOR}${LIGHTING}${steel}
void main() {
  vec3 n = normalize(vN), v = normalize(uEye - vP);
  // In the air it is dark against the light ground, but for one bright side.
  float lit = smoothstep(0.0, 0.8, dot(n, vec3(-0.62, 0.31, 0.72)));
  float key = uLive < 1.0 ? 1.0 - 0.8 * (1.0 - uLive) * keyShadow(vP + vec3(0.0, 0.0, 0.004), vec3(0.0, 0.0, 1.0)) : 1.0;
  vec3 c = mix(steelShade(n, v, uLight, key), mix(vec3(0.006, 0.013, 0.026), vec3(0.72, 0.74, 0.79), lit * lit), uAir);
  o = vec4(srgb(shoulder(c)), 1.0);
}`

// One track: a strip from leg to leg of a staple, with the two dashed hairlines on its edges,
// each one CSS pixel wide. Every dash is darkest at its lower end, so that even standing
// still it is going down. Rushing by, dashes run together, as they do for the eye (uDash.w:
// how much of a period they move in one frame). vU.x: from leg to leg, vU.y: up the track.
const TRACKV = `${HEAD}
uniform mat4 uVP; uniform vec3 uQ[4]; uniform vec2 uEnds; out vec2 vU;
void main() { vU = vec2(gl_VertexID % 2, gl_VertexID < 2 ? uEnds.x : uEnds.y); gl_Position = uVP * vec4(uQ[gl_VertexID], 1.0); }`
const TRACKF = `${HEAD}
in vec2 vU; uniform vec4 uDash; uniform float uWide; out vec4 o;
void main() {
  vec2 px = vec2(length(vec2(dFdx(vU.x), dFdy(vU.x))), length(vec2(dFdx(vU.y), dFdy(vU.y)))) + 1e-7;
  float f = mod(vU.y + uDash.z, uDash.x), leg = uDash.y, edge = min(vU.x, 1.0 - vU.x) / px.x;
  float dash = clamp(f / px.y + 0.5, 0.0, 1.0) * clamp((leg - f) / px.y + 0.5, 0.0, 1.0) * mix(1.0, 0.3, f / leg);
  float blur = max(smoothstep(0.3, 0.8, uDash.w), smoothstep(0.35, 0.8, px.y / uDash.x));
  float a = 0.85 * clamp(uWide - edge + 0.5, 0.0, 1.0) * mix(dash, 0.65 * leg / uDash.x, blur);
  o = vec4(vec3(0.0, 17.0, 34.0) / 255.0 * a, a);
}`

const PROGRAMS = { sheet: [VERTEX, SHEET], table: [VERTEX, TABLE], steel: [WIRE, STEEL], map: [MAPV, MAPF], track: [TRACKV, TRACKF], floor: [surfaceVertex, FLOOR] }
// The compiler gets them while the page is still at rest (print-gl-prepare.js), and with them
// the one the live book draws its staples with.
const PLACES = ["aPosition", "aNormal", "aUV"] // of the mockup's own vertex shader; ours say it themselves
let prepared = null
export const prepareFold = () => (prepared ||= prepareShaders([...Object.values(PROGRAMS), [stapleVertex, stapleFragment]], PLACES))

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
// The mockup's studio as it opens (print-mockup.js, defaults).
const STUDIO = studioLight({ light: -0.52, lightElevation: 55 }, [1, 1, 1]), SOFT = 0.6, L = STUDIO.direction, SPREAD = 0.31
const FLOOR_Z = -0.018, MAP = 512
const SHEET_BYTES = (COLUMNS + 1) * (ROWS + 1) * 32

export class FoldRenderer {
  // tint: one pass through the film, as sRGB.
  constructor(canvas, { tint }) {
    this.canvas = canvas; this.pass = tint.map(lin); this.pages = []
    const gl = this.gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true })
    if (!gl) throw new Error("WebGL2 is unavailable")
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no float targets")
    gl.getExtension("OES_texture_float_linear")
    this.aniso = gl.getExtension("EXT_texture_filter_anisotropic")
    for (const [name, sources] of Object.entries(PROGRAMS)) this[name] = this.program(...sources)
    this.none = gl.createVertexArray()
    this.idx = this.buffer(gl.ELEMENT_ARRAY_BUFFER, sheetIndices()); this.count = COLUMNS * ROWS * 6
    this.vbo = Array.from({ length: 6 }, () => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, SHEET_BYTES, gl.DYNAMIC_DRAW); return b })
    const st = stapleMesh(); this.stVbo = this.buffer(gl.ARRAY_BUFFER, st.v); this.stIdx = this.buffer(gl.ELEMENT_ARRAY_BUFFER, st.idx); this.stCount = st.idx.length
    const plane = (T, z) => this.buffer(gl.ARRAY_BUFFER, new Float32Array([-T, -T, z, 0, 0, 1, 0, 0, T, -T, z, 0, 0, 1, 1, 0, -T, T, z, 0, 0, 1, 0, 1, T, T, z, 0, 0, 1, 1, 1]))
    this.tbVbo = plane(40, FLOOR_Z); this.flVbo = plane(3, 0); this.tbIdx = this.buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 1, 3, 2]))
    this.keyMap = this.target(MAP); this.skyMap = this.target(MAP)
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL)
  }
  buffer(kind, data) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b }
  program(v, f) {
    const gl = this.gl, p = gl.createProgram()
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h)
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h))
      gl.attachShader(p, h); gl.deleteShader(h)
    }
    PLACES.forEach((name, i) => gl.bindAttribLocation(p, i, name))
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "context lost")
    const u = {}
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace("[0]", "")] = gl.getUniformLocation(p, a.name) }
    return { p, u }
  }
  target(size) {
    const gl = this.gl, tex = gl.createTexture(), levels = Math.floor(Math.log2(size)) + 1, fb = [], kind = gl.TEXTURE_2D_ARRAY
    gl.bindTexture(kind, tex); gl.texStorage3D(kind, levels, gl.RG16F, size, size, 6)
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    this.depth ||= (() => { const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, size, size); return rb })()
    for (let k = 0; k < 6; k++) {
      fb[k] = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb[k])
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, k); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth)
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("map target")
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { tex, fb }
  }
  // Page k of twelve: a picture of its silver alone, one byte a point.
  page(k, picture) {
    const gl = this.gl, tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, picture); gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 16)
    this.pages[k] = tex
  }
  // ratio: device pixels of the canvas for one CSS pixel (the hairlines are one wide).
  resize(width, height, ratio) {
    this.ratio = ratio
    if (this.canvas.width !== width || this.canvas.height !== height) { this.canvas.width = width; this.canvas.height = height }
  }
  bind(vbo, idx) {
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx)
    for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 2, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o) }
  }
  // frame: what the play says (print-fold-play.js, at), rush: how far the dashes have moved
  // since the last one, land: view.land (what the closed brochure lies like in the mockup).
  render(frame, { rush = 0, land = null } = {}) {
    const gl = this.gl; if (gl.isContextLost()) return
    const { width: W, height: H } = this.canvas, { sheets, staples, live = 0, whole = false } = frame, slope = [L[0] / L[2], L[1] / L[2]]
    let top = 0.04
    sheets.forEach((s, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo[k]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.v); top = Math.max(top, s.box[5] + 0.02) })
    for (const s of staples) if (s.z < 0.19) top = Math.max(top, s.z + 0.07)

    // The maps: a window round each sheet, as wide on each side as its shadow can grow soft.
    const keyRect = new Float32Array(24), skyRect = new Float32Array(24), high = new Float32Array(6)
    const rect = ({ box: q }, sl) => {
      const xs = [q[0] - sl[0] * q[2], q[0] - sl[0] * q[5], q[3] - sl[0] * q[2], q[3] - sl[0] * q[5]], ys = [q[1] - sl[1] * q[2], q[1] - sl[1] * q[5], q[4] - sl[1] * q[2], q[4] - sl[1] * q[5]]
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), s = Math.max(x1 - x0, y1 - y0) + 2 * (0.35 + q[5] * (sl[0] ? SPREAD * 1.5 : 0.8))
      return [(x0 + x1 - s) / 2, (y0 + y1 - s) / 2, 1 / s, 1 / s]
    }
    const casts = whole ? [{ box: [0, 1, 2, 3, 4, 5].map((i) => (i < 3 ? Math.min : Math.max)(...sheets.map((s) => s.box[i]))) }] : sheets
    high.fill(-1e6); casts.forEach((s, k) => { keyRect.set(rect(s, slope), k * 4); skyRect.set(rect(s, [0, 0]), k * 4); high[k] = s.box[5] })
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true)
    if (live < 1) {
      gl.useProgram(this.map.p); gl.viewport(0, 0, MAP, MAP); gl.clearColor(0, 0, 0, 0); gl.uniform1f(this.map.u.uTop, top)
      for (const [t, sl, r] of [[this.keyMap, slope, keyRect], [this.skyMap, [0, 0], skyRect]]) {
        gl.uniform2fv(this.map.u.uSlope, sl)
        for (let k = 0; k < 6; k++) {
          if (casts[k]) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb[k]); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform4fv(this.map.u.uRect, r.subarray(k * 4, k * 4 + 4)) }
          this.bind(this.vbo[k], this.idx); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0)
        }
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t.tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    const light = (p) => {
      gl.useProgram(p.p); const u = p.u
      gl.uniformMatrix4fv(u.uVP, false, frame.camera.vp)
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.keyMap.tex); gl.uniform1i(u.uKeyMap, 2)
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.skyMap.tex); gl.uniform1i(u.uSkyMap, 3)
      gl.uniform4fv(u.uKeyRect, keyRect); gl.uniform4fv(u.uSkyRect, skyRect); gl.uniform1fv(u.uHigh, high); gl.uniform1i(u.uSelf, -1); gl.uniform1f(u.uWhole, whole ? 1 : 0)
      gl.uniform3fv(u.uLight, L); gl.uniform3fv(u.uEye, frame.eye)
      gl.uniform1f(u.uMapSize, MAP); gl.uniform1f(u.uSpread, SPREAD); gl.uniform1f(u.uAmbient, STUDIO.ambient); gl.uniform1f(u.uKey, STUDIO.key); gl.uniform1f(u.uShade, p === this.table ? 1 : frame.shade)
      return u
    }

    // The table: shadows only.
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    if (live < 1) { const u = light(this.table); this.bind(this.tbVbo, this.tbIdx); gl.uniform1f(u.uDense, 1 - live); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0) }
    if (live > 0) this.lying(frame.camera, live, land)
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST)

    // The film.
    const u = light(this.sheet)
    gl.uniform1i(u.uL, 0); gl.uniform1i(u.uR, 1); gl.uniform3fv(u.uPass, this.pass); gl.uniform1f(u.uLive, live); gl.uniform1f(u.uSpine, land?.spine ?? 1)
    sheets.forEach((s, k) => {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.pages[k * 2]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.pages[k * 2 + 1])
      gl.uniform1f(u.uClosed, s.closed ?? 0); gl.uniform1i(u.uSelf, k); gl.uniform3fv(u.uCentre, s.centre || [0, 1, 2].map((i) => (s.box[i] + s.box[3 + i]) / 2))
      this.bind(this.vbo[k], this.idx); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0)
    })

    // The staples and their tracks, over everything that is drawn, behind whatever is in front of them.
    if (staples.length) {
      const u = light(this.steel); this.bind(this.stVbo, this.stIdx); gl.uniform1f(u.uLive, live)
      for (const s of staples) { gl.uniform3f(u.uAt, s.x, s.y, s.z); gl.uniform2f(u.uLean, Math.cos(s.lean), Math.sin(s.lean)); gl.uniform1f(u.uAir, s.air); gl.uniform1f(u.uFat, 0.0042 * s.air); gl.drawElements(gl.TRIANGLES, this.stCount, gl.UNSIGNED_SHORT, 0) }
    }
    this.lines(frame.tracks, frame.camera.vp, rush)
  }
  // The closed brochure's shadow, as the mockup draws it for a book with nothing on its left
  // (print-paper-renderer.js, "Table: shadows only"). Its spine lies at 0, ours at -STRIP.
  lying(camera, share, land) {
    const gl = this.gl, { p, u } = this.floor, vp = new Float32Array(camera.vp)
    for (let r = 0; r < 4; r++) vp[12 + r] -= STRIP * vp[r]
    gl.useProgram(p); gl.uniformMatrix4fv(u.uViewProjection, false, vp); gl.uniform3fv(u.uLight, L)
    gl.uniform2f(u.uSides, 0, 1); gl.uniform2f(u.uBlock, land.rest[0].base, land.rest[0].rise); gl.uniform1f(u.uAspect, 2); gl.uniform1f(u.uSoftBox, softBox(SOFT))
    const key = STUDIO.key * L[2]; gl.uniform1f(u.uKeyShare, key / (key + STUDIO.ambient)); gl.uniform1f(u.uShare, share)
    this.bind(this.flVbo, this.tbIdx); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0)
  }
  lines(list, vp, rush) {
    if (!list.length) return
    const gl = this.gl, { p, u } = this.track
    gl.useProgram(p); gl.bindVertexArray(this.none); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false)
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform1f(u.uWide, this.ratio)
    for (const { quad, ends, dash } of list) { gl.uniform3fv(u.uQ, quad); gl.uniform2fv(u.uEnds, ends); gl.uniform4f(u.uDash, dash.period, dash.on, dash.shift, Math.min(1, rush / dash.period)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
    gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true)
  }
  destroy() { this.gl.getExtension("WEBGL_lose_context")?.loseContext() }
}
