// The four staples of the OFF SCREEN brochure: driven through the whole pile from the front,
// close to the spine, one over the other (side-stapled). Measured on the real one, in page
// widths (5½ in): x from the spine, y from the middle of the page up.
// Drawn by the site's mockup on its covers (print-paper-renderer.js) and by the piece that
// shows how the brochure is made (print-fold-renderer.js), which hands it over to it.
export const STAPLE_X = 0.026, STAPLE_LENGTH = 0.0909
export const STAPLES = [0.06, 0.353, 0.683, 0.945].map((from) => 1 - 2 * from)

// How high the middle of the wire lies over the paper it is driven into.
export const STAPLE_LIES = 0.0022

// A booklet stapled through the fold: two staples, driven in from outside, a quarter of the height from its head and
// from its foot. All one ever sees of them, on the middle spread alone, are their legs, which come up out of the fold
// and are bent flat along it, towards each other. (A No. 26/6 staple: 12.7 mm wide, its legs 5.5 mm long once they are
// through the paper.) up: how much of a leg has come through; flat: how far it is bent down. The answer for each leg: a
// matrix that lays the wire of stapleMesh along it.
export const STITCHES = [0.5, -0.5], CROWN_MM = 12.7, LEG_MM = 5.5
export function legsAt({ y, x = 0, z, up = 1, flat = 1, pageWidthMm = 215.9 }) {
  const half = CROWN_MM / 2 / pageWidthMm, long = LEG_MM / pageWidthMm * up, a = flat * Math.PI / 2, s = Math.sin(a), c = Math.cos(a), k = long / STAPLE_LENGTH
  return up <= 0 ? [] : [1, -1].map((end) => [1, 0, 0, 0, 0, -end * s * k, c * k, 0, 0, end * c, s, 0, x, y + end * half - end * s * long / 2, z + c * long / 2 + STAPLE_LIES * s - 0.008 * (1 - up), 1])
}

export const WIRE = 0.0028 // half as thick as the wire is
const PI = Math.PI, RING = 8, LEG = 0.05, CORNER = 0.007
// One staple about its own middle: a wire along y, its legs down (z). legs: false, the wire
// alone, as one sees it driven in. Eight numbers a point: place, normal, along, round.
export function stapleMesh({ legs = true } = {}) {
  const path = [], half = STAPLE_LENGTH / 2, r = CORNER, foot = legs ? LEG : r * 1.2
  if (legs) path.push([-half, -foot])
  path.push([-half, -r * 1.2])
  for (let i = 1; i <= 4; i++) { const a = PI / 2 * i / 4; path.push([-half + r - r * Math.cos(a), -r + r * Math.sin(a)]) }
  for (let i = 1; i <= 6; i++) path.push([-half + r + (2 * half - 2 * r) * i / 6, 0])
  for (let i = 1; i <= 4; i++) { const a = PI / 2 * i / 4; path.push([half - r + r * Math.sin(a), -r + r * Math.cos(a)]) }
  path.push([half, -foot])
  const v = [], idx = []
  path.forEach(([y, z], i) => {
    const q = path[Math.max(0, i - 1)], n = path[Math.min(path.length - 1, i + 1)]
    let ty = n[0] - q[0], tz = n[1] - q[1]; const l = Math.hypot(ty, tz); ty /= l; tz /= l
    for (let k = 0; k <= RING; k++) {
      const a = 2 * PI * k / RING, u = Math.cos(a), w = Math.sin(a) // u along x, w along the path's normal
      v.push(u * WIRE * 1.25, y - tz * w * WIRE, z + ty * w * WIRE, u, -tz * w, ty * w, i / path.length, k / RING)
      if (i && k) { const c = (i * (RING + 1)) + k; idx.push(c - RING - 2, c - 1, c - RING - 1, c - RING - 1, c - 1, c) }
    }
  })
  return { v: new Float32Array(v), idx: new Uint16Array(idx) }
}

// Its steel, linear: n the wire's normal, v towards the eye, l towards the light, key how
// much of the light reaches it.
export const steel = `
vec3 steelShade(vec3 n, vec3 v, vec3 l, float key) {
  vec3 r = reflect(-v, n); float sky = 0.16 + 0.5 * smoothstep(-0.3, 1.0, r.z);
  return vec3(0.78, 0.79, 0.82) * (sky + 1.5 * pow(max(dot(r, l), 0.0), 7.0) * key) + 0.05;
}
// In the air it stands against the light ground: grey steel, dark where it turns from the light,
// with one bright line along the wire and a fainter one down each leg.
vec3 steelInAir(vec3 n) {
  float up = dot(n, vec3(-0.45, 0.25, 0.857)), side = max(dot(n, vec3(-0.92, -0.37, 0.13)), 0.0);
  return mix(vec3(0.01, 0.018, 0.032), vec3(0.17, 0.18, 0.2), smoothstep(-0.35, 0.95, up)) + 0.6 * pow(max(up, 0.0), 18.0) + 0.22 * pow(side, 9.0);
}`

// On a cover of the site's mockup (print-paper-renderer.js, drawStaples), and in the air while that
// is taken apart (uAir; uFat: how much thicker, for a wire of less than a pixel or two is not seen
// there). uAt puts the wire on the paper. Its edge is as soft as one pixel, as the paper's is:
// there is no other smoothing.
export const stapleVertex = `#version 300 es
precision highp float;
in vec3 aPosition; in vec3 aNormal;
uniform mat4 uViewProjection, uAt; uniform float uFat;
out vec3 vWorld; out vec3 vNormal;
void main() { vec4 p = uAt * vec4(aPosition + aNormal * uFat, 1.0); vWorld = p.xyz; vNormal = mat3(uAt) * aNormal; gl_Position = uViewProjection * p; }`
export const stapleFragment = `#version 300 es
precision highp float;
in vec3 vWorld; in vec3 vNormal; out vec4 outColor;
uniform vec3 uEye, uLight; uniform float uAir;
${steel}
void main() {
  vec3 n = normalize(vNormal), v = normalize(uEye - vWorld);
  float facing = dot(n, v), cover = clamp(facing / max(fwidth(facing), 1e-4), 0.0, 1.0);
  vec3 c = min(mix(steelShade(n, v, uLight, 1.0), steelInAir(n), uAir), 1.0);
  outColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)) * cover, cover);
}`
