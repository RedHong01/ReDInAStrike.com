// The six sheets of the OFF SCREEN poster as film: pure geometry, no drawing. Used by
// print-fold-play.js (what happens when) and print-fold-renderer.js (how it is seen).
//
// Units are page widths (5½ in). x runs across, y up the sheet, z off the table.
// A sheet is 2 × 2 (11 × 11 in), printed on its upper side. s runs across it from
// the left cut edge (-1) over the fold (0) to the right cut edge (1). Folded, the
// left half is the front of a leaf and the right half its back; the fold is the
// fore-edge and the two cut edges are the spine.
import { leafPose, leafPoint, paperMechanics, restingBend, stackPose } from "./print-paper-model.js"

export const PI = Math.PI
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t) }
export const smoother = (t) => { t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10) }
export const span = (t, a, b, ease = smoother) => ease((t - a) / (b - a))

export const R = 0.0034        // half the gap between the two halves of a folded leaf
export const LEAF = 0.0094     // the height one folded leaf takes in the pile
export const STRIP = 0.036     // the staples hold this much of every leaf (print-staples.js: they stand at 0.026)
export const home = (k) => ({ x: k % 2 ? 1 : -1, y: 2 - 2 * Math.floor(k / 2) })

const NL = 22, NB = 12, NY = 24
export const COLUMNS = NL * 2 + NB, ROWS = NY

export function sheetIndices() {
  const out = new Uint16Array(COLUMNS * ROWS * 6)
  let i = 0
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLUMNS; c++) {
    const a = r * (COLUMNS + 1) + c, b = a + COLUMNS + 1
    out[i++] = a; out[i++] = a + 1; out[i++] = b; out[i++] = a + 1; out[i++] = b + 1; out[i++] = b
  }
  return out
}
export const newSheet = () => ({ v: new Float32Array((COLUMNS + 1) * (ROWS + 1) * 8), box: [0, 0, 0, 0, 0, 0] })

// Where the columns of the net stand: a third of them in the bend, the others evenly over the
// rest. bound: 0 to 1, how far they have gone together to where a bound page bends and dips into
// the binding. One stands just on either side of that line: a leaf that is turned goes back over
// itself there, and what is between the two columns looks sideways. flat: 1 all of them evenly, on a
// sheet that lies there: a small wave in the paper goes over all of it alike. live: 1 the first of them
// close together at the spine, where the closed brochure is round.
const S = new Float64Array(COLUMNS + 1), HINGE = 0.0012
function columns(b, bound = 0, flat = 0, live = 0) {
  const from = clamp(-b / 2, -1, 1), to = clamp(b / 2, -1, 1), even = (t) => t - 0.05 * Math.sin(2 * PI * t)
  const near = (i) => mix(i ? i === 1 ? STRIP - HINGE : mix(STRIP + HINGE, 1 + from, ((i - 2) / (NL - 2)) ** 1.7) : 0, (1 + from) * (i / NL) ** 1.9, live) // from the cut edge
  for (let i = 0; i <= NL; i++) { const s = mix(mix(-1, from, even(i / NL)), near(i) - 1, bound); S[i] = s; S[COLUMNS - i] = -s }
  for (let i = 1; i < NB; i++) S[NL + i] = mix(from, to, i / NB)
  if (flat > 0) for (let i = 0; i <= COLUMNS; i++) S[i] = mix(S[i], 2 * i / COLUMNS - 1, flat)
}

// Normals from the net itself, and the box round it.
function finish(sheet) {
  const { v, box } = sheet, w = COLUMNS + 1
  box[0] = box[1] = box[2] = 1e9; box[3] = box[4] = box[5] = -1e9
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLUMNS; c++) {
    const i = (r * w + c) * 8
    const l = (r * w + Math.max(0, c - 1)) * 8, q = (r * w + Math.min(COLUMNS, c + 1)) * 8
    const d = (Math.max(0, r - 1) * w + c) * 8, u = (Math.min(ROWS, r + 1) * w + c) * 8
    const ax = v[q] - v[l], ay = v[q + 1] - v[l + 1], az = v[q + 2] - v[l + 2]
    const bx = v[u] - v[d], by = v[u + 1] - v[d + 1], bz = v[u + 2] - v[d + 2]
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx
    const n = Math.hypot(nx, ny, nz) || 1
    v[i + 3] = nx / n; v[i + 4] = ny / n; v[i + 5] = nz / n
    for (let k = 0; k < 3; k++) { if (v[i + k] < box[k]) box[k] = v[i + k]; if (v[i + k] > box[3 + k]) box[3 + k] = v[i + k] }
  }
  return sheet
}

// A folded leaf that follows a surface: base(x, y, point, normal), x from the spine.
// meet: 0 to 1, how far its two halves come together at the cut edge. The lower one ends a hair
// further in: seen from beside the spine it would look out from under the other by less than a
// pixel, a row of dots.
const P = [0, 0, 0], N = [0, 0, 1], Q = [0, 0, 0], TUCK = 0.0026
export function leafSheet(sheet, base, r = R, bound = 0, meet = 1, live = 0) {
  sheet.closed = 1
  const bend = PI * r, h = bend / 2, end = 1 - h, w = COLUMNS + 1, v = sheet.v
  columns(bend, bound, 0, live)
  for (let j = 0; j <= ROWS; j++) {
    const y = -1 + 2 * j / ROWS
    base(end - 0.004, y, Q, null); base(end, y, P, N)
    let tx = P[0] - Q[0], ty = P[1] - Q[1], tz = P[2] - Q[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l
    const ex = P[0], ey = P[1], ez = P[2], nx = N[0], ny = N[1], nz = N[2]
    for (let c = 0; c <= COLUMNS; c++) {
      const s = S[c], i = (j * w + c) * 8
      if (Math.abs(s) < h) {
        const a = s / h * PI / 2, ca = Math.cos(a) * r, sa = -Math.sin(a) * r
        v[i] = ex + tx * ca + nx * sa; v[i + 1] = ey + ty * ca + ny * sa; v[i + 2] = ez + tz * ca + nz * sa
      } else {
        const u = 1 - Math.abs(s), d = (s < 0 ? r : -r) * mix(1 - 0.85 * meet, 1, smooth(u / 0.12))
        base(s < 0 ? u : u + meet * TUCK * (1 - smooth(u / 0.03)), y, P, N)
        v[i] = P[0] + N[0] * d; v[i + 1] = P[1] + N[1] * d; v[i + 2] = P[2] + N[2] * d
      }
      v[i + 6] = s; v[i + 7] = j / ROWS
    }
  }
  finish(sheet)
  // Closed, the fold is thinner than a pixel. As a round edge it would catch the light in some of
  // them and not in the next: a dashed line. So to the light its two halves lie like the pages.
  for (let j = 0; j <= ROWS; j++) for (let c = 1; c < NB; c++) { const to = (j * w + NL + c) * 8 + 3, from = (j * w + (c <= NB / 2 ? NL : NL + NB)) * 8 + 3; v[to] = v[from]; v[to + 1] = v[from + 1]; v[to + 2] = v[from + 2] }
  return sheet
}

// A leaf hanging in the air: stiff, a little cupped. It is turned about its own
// middle by three small angles. cup bends it across, dip along.
export function flyingLeaf(sheet, { at, turn = [0, 0, 0], cup = 0, dip = 0, r = R, meet = 1 }) {
  const [cx, cy, cz] = turn.map(Math.cos), [sx, sy, sz] = turn.map(Math.sin), o = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0]
  const surface = (x, y) => cup * ((x - 0.5) ** 2 - 0.0833) + dip * (y * y - 0.333) * 0.5
  const put = (v, x, y, z) => {
    x -= 0.5
    const y1 = y * cx - z * sx, z1 = y * sx + z * cx, x2 = x * cy + z1 * sy, z2 = -x * sy + z1 * cy
    v[0] = x2 * cz - y1 * sz + 0.5 + at[0]; v[1] = x2 * sz + y1 * cz + at[1]; v[2] = z2 + at[2]
  }
  return leafSheet(sheet, (x, y, p, n) => {
    put(p, x, y, surface(x, y))
    if (!n) return
    const e = 0.003
    put(o, x, y, surface(x, y)); put(a, x + e, y, surface(x + e, y)); put(b, x, y + e, surface(x, y + e))
    const ax = a[0] - o[0], ay = a[1] - o[1], az = a[2] - o[2], bx = b[0] - o[0], by = b[1] - o[1], bz = b[2] - o[2]
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz) || 1
    n[0] = nx / l; n[1] = ny / l; n[2] = nz / l
  }, r, 0, meet)
}

// How high the front of a leaf lies at s (-1 its spine edge, 0 its fold) and y.
export function heightAt({ v }, s, y) {
  const w = COLUMNS + 1, r = clamp((y + 1) / 2 * ROWS, 0, ROWS - 1e-6), j = Math.floor(r); let c = 0
  while (c < COLUMNS / 2 - 1 && v[(c + 1) * 8 + 6] < s) c++
  const f = clamp((s - v[c * 8 + 6]) / (v[(c + 1) * 8 + 6] - v[c * 8 + 6] || 1)), at = (j) => mix(v[(j * w + c) * 8 + 2], v[(j * w + c + 1) * 8 + 2], f)
  return mix(at(j), at(j + 1), r - j)
}

/* ---------- the bound brochure ---------- */

// The turning leaf of the site's own book (print-paper-model.js), two plies thick.
const paper = paperMechanics({ caliper: 248, gsm: 204, modulus: 2.3, curl: 0.5, pageWidthMm: 139.7 })
const profile = (h) => ({ rise: 0.011 + h * 0.6, base: h * 0.35 })

// Leaf k of six in a brochure bound at x = 0 (the line it bends along, STRIP from
// its spine). turned: 0 lies on the right, 1 on the left; back: it is on its way back,
// so the hand that has it pulls the other way. bound: 0 still loose in the pile, 1 held
// by the staples (or a function of y). grip: where it is held. live: 0 to 1, how far it lies
// as it does in the site's own mockup, which takes the brochure over from here; rest: how it
// lies there ({ side, rise, base }, from bookLayout in print-paper-model.js). lead: how much
// further its held edge has come than the rest of it, at most, on the way over. under: how many
// leaves lie on it. It is a hair shorter than they are: the way over the dip in the binding costs the
// uppermost the most, and a red edge under a silver page would blink with every pixel it moves.
// curl: how much further round (y: up the page) its outer edge has come there than the rest of the
// leaf. The hand has it by a corner: that one goes first and the other comes last, in a curve.
export function boundLeaf(sheet, k, turned, { bound = 1, grip = [0.96, -0.35], tilt = 0, press = 1, sink = 0, back = false, live = 0, rest = null, lead = 0, under = 0, curl = null } = {}) {
  // Loose, the leaves stand a little apart; the staples press them together.
  const step = LEAF * mix(1, 0.55, press), right = (6 - k) * step, left = (k + 1) * step
  const a = profile(right), b = profile(left), theta = clamp(turned) * PI
  const bend = back ? -restingBend(PI - theta, paper) : restingBend(theta, paper) + lead * Math.sin(theta) * (1 - 0.7 * theta / PI)
  const pose = leafPose({ theta, bend, tilt, grip, aspect: 2, mech: paper, side: 1, rise0: a.rise, rise1: b.rise, base0: a.base, base1: b.base })
  const loose = (6 - k) * LEAF - LEAF / 2, p = [0, 0, 0], n = [0, 0, 0], q = [0, 0, 0], m = [0, 0, 0]
  const lies = live > 0 && rest ? stackPose({ aspect: 2, mech: paper, ...rest }) : null
  return leafSheet(sheet, (s, yy, out, normal) => {
    const d = s - STRIP, held = typeof bound === "function" ? bound(yy) : bound
    if (d >= 0) {
      leafPoint(pose, d, yy, p, n)
      if (curl) { // bent evenly from the binding to the edge, and not stretched by it
        const a = curl(yy) * d, z0 = pose.bz[0], x = p[0] * (1 - a * a / 6), z = (p[2] - z0) * (1 - a * a / 6), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(2 * a), sb = Math.sin(2 * a), nx = n[0]
        p[0] = x * ca - z * sa; p[2] = z0 + x * sa + z * ca; n[0] = nx * cb - n[2] * sb; n[2] = nx * sb + n[2] * cb
      }
    } else {
      leafPoint(pose, 0, yy, p, n)
      const flat = 1 - sink // the strips go down together under the leaves that are turned over them, in their order
      const up = smooth(-d / 0.012) // round the line it bends along
      p[0] = d; p[2] = mix(0.0006 * (6 - k), p[2], flat); n[0] *= 1 - up; n[1] *= 1 - up; n[2] = mix(n[2], 1, up)
    }
    if (held < 1) { p[0] = mix(d, p[0], held); p[2] = mix(loose, p[2], held); n[0] *= held; n[1] *= held; n[2] = mix(1, n[2], held) }
    if (lies) {
      leafPoint(lies, Math.max(s, 0), yy, q, m)
      p[0] = mix(p[0], q[0] - STRIP, live); p[1] = mix(p[1], q[1], live); p[2] = mix(p[2], q[2], live)
      for (let i = 0; i < 3; i++) n[i] = mix(n[i], m[i] * rest.side, live) // turned, its front looks down
    }
    out[0] = p[0] * (1 - 0.0008 * under * (1 - live)); out[1] = p[1]; out[2] = p[2]
    if (normal) { const l = Math.hypot(n[0], n[1], n[2]) || 1; normal[0] = n[0] / l; normal[1] = n[1] / l; normal[2] = n[2] / l }
  }, mix(mix(R, 0.0022, press), 0.0006, live), press, 1, live)
}
export const pileHeight = (k) => (6 - k) * LEAF - LEAF / 2

/* ---------- the view ---------- */

// view: the canvas in CSS pixels (W, H) and the frame in it: `stage` pixels high, from
// `top` down. The rest is room for what leaves the frame, so that a sheet or a shadow is
// never cut at an edge nobody drew. height: how many units the frame shows. dist: how far
// away the eye is (else as through a lens of 24°); axis: the height on the canvas it looks at.
const LENS = Math.tan(12 * PI / 180) * 2
export function camera({ target, height, tilt = 0, yaw = 0, dist = height / LENS, axis = null }, { W, H, top = 0, stage }) {
  const t = 2 * dist / height * stage / H, dy = (2 * (axis ?? top + stage / 2) - H) / H
  const eye = [target[0] + dist * Math.sin(yaw) * Math.sin(tilt), target[1] - dist * Math.cos(yaw) * Math.sin(tilt), target[2] + dist * Math.cos(tilt)]
  const z = [eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]].map((a) => a / dist)
  const up = [-Math.sin(yaw) * Math.cos(tilt), Math.cos(yaw) * Math.cos(tilt), Math.sin(tilt)]
  const x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]]
  const back = (a) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2])
  const see = [x[0], up[0], z[0], 0, x[1], up[1], z[1], 0, x[2], up[2], z[2], 0, back(x), back(up), back(z), 1]
  const near = dist * 0.15, far = dist * 3 + 8, nf = 1 / (near - far)
  const lens = [t * H / W, 0, 0, 0, 0, t, 0, 0, 0, dy, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]
  const vp = new Float32Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += lens[k * 4 + r] * see[c * 4 + k]; vp[c * 4 + r] = s }
  // where a point stands on the canvas, in CSS pixels
  const project = ([a, b, c]) => {
    const w = vp[3] * a + vp[7] * b + vp[11] * c + vp[15]
    return [((vp[0] * a + vp[4] * b + vp[8] * c + vp[12]) / w + 1) / 2 * W, (1 - (vp[1] * a + vp[5] * b + vp[9] * c + vp[13]) / w) / 2 * H]
  }
  return { vp, eye, dist, px: stage / height, project }
}

/* ---------- turning in space ---------- */
export const quat = {
  id: [0, 0, 0, 1],
  axis: (x, y, z, a) => { const s = Math.sin(a / 2), l = Math.hypot(x, y, z) || 1; return [x / l * s, y / l * s, z / l * s, Math.cos(a / 2)] },
  mul: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  slerp: (a, b, t) => {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1; d = Math.abs(d)
    let x = 1 - t, y = t * s; if (d < 0.9995) { const o = Math.acos(d), q = Math.sin(o); x = Math.sin((1 - t) * o) / q; y = Math.sin(t * o) / q * s }
    const r = [0, 1, 2, 3].map((i) => a[i] * x + b[i] * y), l = Math.hypot(...r); return r.map((v) => v / l)
  },
  // rows of the matrix
  mat: ([x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
}

/* ---------- a sheet in the air ---------- */

// Red, 28 Dec: a sheet rolled under from its edge is 「太机械了」. So: the middle is drawn up,
// both halves hang from it in one soft arch; the arch tightens into a crease while the
// right half goes behind; the front comes back to lie flat. fold: 0 flat to 1 a leaf.
// The sheet turns about its own middle, as a loose thing does.
//
// On top of that it gives way to the air: bow is how much it is curved along `dir`
// (ends behind the middle), sweep an S along the same line (its leading edge lifts),
// twist one corner against the others. All of these bend it and never stretch it.
const LUT = 40, SPAN = 1.6
const Xs = new Float64Array((COLUMNS + 1) * (ROWS + 1)), Zs = new Float64Array((COLUMNS + 1) * (ROWS + 1))
const la = new Float64Array(LUT + 1), lz = new Float64Array(LUT + 1), lp = new Float64Array(LUT + 1)
export function airSheet(sheet, { fold = 0, pace = 1, at = [0, 0, 0], q = quat.id, dir = [1, 0], bow = 0, sweep = 0, peel = null, twist = 0, lead = 0.16, wake = null, shift = null, r = R } = {}) {
  sheet.closed = smooth((clamp(fold) - 0.6) / 0.4)
  const u = clamp(fold), f = (v) => PI * smoother(v) ** 1.02, turn = f(u), speed = (f(clamp(u + 0.01)) - f(clamp(u - 0.01))) / 0.02 * pace
  const rise = turn / 2 * (1 - smooth((turn / PI - 0.42) / 0.58))
  const bend = Math.max(PI * r, mix(1.15, PI * r, smooth(u / 0.86) ** 0.8)), h = bend / 2
  const sagR = clamp(speed * 0.05, 0, 0.5), sagL = -clamp(speed * 0.018, 0, 0.2), w = COLUMNS + 1
  columns(bend, 0, 1 - smooth(u / 0.12))
  let mx = 0, mz = 0, all = 0
  for (let j = 0; j <= ROWS; j++) {
    const y = -1 + 2 * j / ROWS, t = clamp(turn + lead * y * Math.sin(clamp(turn / PI) * PI), 0, PI)
    let x = 0, z = 0; Xs[j * w] = 0; Zs[j * w] = 0
    for (let c = 1; c <= COLUMNS; c++) {
      const a = S[c - 1], b = S[c], m = (a + b) / 2, ds = b - a, e = m <= -h ? 0 : m >= h ? 1 : (m + h) / bend
      const free = m < 0 ? sagL * clamp(-m - h) ** 1.6 : sagR * clamp(m - h) ** 1.6, psi = rise - t * e + free
      const part = Math.abs(m) < h ? t * ds / bend / 2 : 0, chord = part > 1e-4 ? Math.sin(part) / part : 1
      const px = x, pz = z
      x += ds * chord * Math.cos(psi); z += ds * chord * Math.sin(psi)
      Xs[j * w + c] = x; Zs[j * w + c] = z; mx += (x + px) / 2 * ds; mz += (z + pz) / 2 * ds; all += ds
    }
  }
  mx /= all; mz /= all
  // the curve the air gives it, as angles along `dir`, summed up so that its length stays
  // Half folded it is a stiff body and hardly gives.
  const give = 1 - 0.85 * Math.sin(PI * u), angle = (a) => give * (-bow * a + sweep * (a * a - 0.4)) + (peel ? peel[1] * smooth((a - peel[0]) / 1.1) : 0), half = LUT / 2, step = SPAN * 2 / LUT
  la[half] = 0; lz[half] = 0
  for (let i = 0; i <= LUT; i++) lp[i] = angle((i - half) * step)
  for (let i = half; i < LUT; i++) { const g = angle((i - half + 0.5) * step); la[i + 1] = la[i] + Math.cos(g) * step; lz[i + 1] = lz[i] + Math.sin(g) * step }
  for (let i = half; i > 0; i--) { const g = angle((i - half - 0.5) * step); la[i - 1] = la[i] - Math.cos(g) * step; lz[i - 1] = lz[i] - Math.sin(g) * step }
  let zm = 0; for (let i = half - 12; i <= half + 12; i++) zm += lz[i] / 25
  const m = quat.mat(q), v = sheet.v, [dx, dy] = dir
  for (let j = 0; j <= ROWS; j++) for (let c = 0; c <= COLUMNS; c++) {
    const k = j * w + c, i = k * 8, y = -1 + 2 * j / ROWS, x = Xs[k] - mx
    let z = Zs[k] - mz + (wake ? wake(S[c], y) : 0) + twist * x * y
    const a = x * dx + y * dy, b = -x * dy + y * dx, g = clamp(a / step + half, 0, LUT - 1e-6), n = Math.floor(g), o = g - n
    const A = la[n] + (la[n + 1] - la[n]) * o, H = lz[n] + (lz[n + 1] - lz[n]) * o - zm, p = lp[n] + (lp[n + 1] - lp[n]) * o
    const a2 = A - z * Math.sin(p); z = H + z * Math.cos(p)
    const X = a2 * dx - b * dy, Y = a2 * dy + b * dx
    v[i] = m[0] * X + m[1] * Y + m[2] * z + at[0]; v[i + 1] = m[3] * X + m[4] * Y + m[5] * z + at[1]; v[i + 2] = m[6] * X + m[7] * Y + m[8] * z + at[2]
    v[i + 6] = S[c]; v[i + 7] = j / ROWS
  }
  if (shift) for (let i = 0; i < v.length; i += 8) shift(v, i)
  return finish(sheet)
}

/* ---------- the whole poster in a hand ---------- */

// The six sheets are still one: 4 × 6 units, lying on the table. It is turned about a line
// through its middle, as a page is about its spine (print-fold-hand.js). side: [mx, my],
// 1 or -1: how it lay before (mirrored across, up and down). to: the direction, in the
// table's plane, of the edge that comes up; theta: how far it has come round, 0 to PI;
// bend: how much more of that the held edge has done than the one it stands on.
// The far edge stays on the table: that lifts the middle.
export const POSTER = [2, 3]
const TURN = 48, ta = new Float64Array(TURN + 1), tz = new Float64Array(TURN + 1), tp = new Float64Array(TURN + 1)
// The direction `to`, as a poster sees it that lies askew by `spin`.
export const askew = ([x, y], spin) => [x * Math.cos(spin) + y * Math.sin(spin), y * Math.cos(spin) - x * Math.sin(spin)]
// The section across the line: where a point `s` from the middle stands (along `to`, height).
// It reaches from corner to corner, so further when the poster lies askew.
export function posterSection({ to, theta, bend, spin = 0 }) {
  const on = askew(to, spin), half = Math.abs(on[0]) * POSTER[0] + Math.abs(on[1]) * POSTER[1], step = half * 2 / TURN, mid = TURN / 2
  const angle = (s) => theta + bend * 0.5 * (s / half)
  ta[mid] = 0; tz[mid] = 0
  for (let i = 0; i <= TURN; i++) tp[i] = angle((i - mid) * step)
  for (let i = mid; i < TURN; i++) { const a = angle((i - mid + 0.5) * step); ta[i + 1] = ta[i] + Math.cos(a) * step; tz[i + 1] = tz[i] + Math.sin(a) * step }
  for (let i = mid; i > 0; i--) { const a = angle((i - mid - 0.5) * step); ta[i - 1] = ta[i] - Math.cos(a) * step; tz[i - 1] = tz[i] - Math.sin(a) * step }
  let low = 0
  for (let i = 0; i <= TURN; i++) low = Math.min(low, tz[i])
  return { half, lift: -low, at: (s, out) => {
    const g = clamp(s / step + mid, 0, TURN - 1e-6), i = Math.floor(g), f = g - i
    out[0] = mix(ta[i], ta[i + 1], f); out[1] = mix(tz[i], tz[i + 1], f) - low; out[2] = mix(tp[i], tp[i + 1], f)
    return out
  } }
}
const T3 = [0, 0, 0]
// side: its front or its back up; spin: how far it lies askew on the table.
export function heldPoster(sheets, { side: [mx, my], to, theta, bend, spin = 0 }) {
  const section = posterSection({ to, theta, bend, spin }), [dx, dy] = to, cs = Math.cos(spin), sn = Math.sin(spin)
  columns(0.3)
  sheets.forEach((sheet, k) => {
    const { x: hx, y: hy } = home(k), { v, box } = sheet, w = COLUMNS + 1
    sheet.closed = 0; sheet.air = 0; sheet.centre = [0, 0, section.lift]
    box[0] = box[1] = box[2] = 1e9; box[3] = box[4] = box[5] = -1e9
    for (let j = 0; j <= ROWS; j++) for (let c = 0; c <= COLUMNS; c++) {
      const i = (j * w + c) * 8, x0 = mx * (hx + S[c]), y0 = my * (hy - 1 + 2 * j / ROWS), x = cs * x0 - sn * y0, y = sn * x0 + cs * y0, a = x * dx + y * dy, along = -x * dy + y * dx
      section.at(a, T3)
      const nx = -Math.sin(T3[2]), nz = Math.cos(T3[2]), up = mx * my // the printed side
      v[i] = T3[0] * dx - along * dy; v[i + 1] = T3[0] * dy + along * dx; v[i + 2] = T3[1]
      v[i + 3] = nx * dx * up; v[i + 4] = nx * dy * up; v[i + 5] = nz * up
      v[i + 6] = S[c]; v[i + 7] = j / ROWS
      for (let q = 0; q < 3; q++) { if (v[i + q] < box[q]) box[q] = v[i + q]; if (v[i + q] > box[3 + q]) box[3 + q] = v[i + q] }
    }
  })
}
