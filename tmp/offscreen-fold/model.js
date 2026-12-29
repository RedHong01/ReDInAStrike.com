// The six sheets of the OFF SCREEN poster as paper: pure geometry, no drawing.
//
// Units are page widths (5½ in). x runs across, y up the sheet, z off the table.
// A sheet is 2 × 2 (11 × 11 in), printed on its upper side. s runs across it from
// the left cut edge (-1) over the fold (0) to the right cut edge (1). Folded, the
// left half is the front of a leaf and the right half its back; the fold is the
// fore-edge and the two cut edges are the spine.
import { leafPose, leafPoint, paperMechanics, restingBend } from "./lib/print-paper-model.js"

export const PI = Math.PI
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t) }
export const smoother = (t) => { t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10) }
export const span = (t, a, b, ease = smoother) => ease((t - a) / (b - a))
export const easeOut = (t) => 1 - (1 - clamp(t)) ** 3
export const easeIn = (t) => clamp(t) ** 3

export const R = 0.0034        // half the gap between the two halves of a folded leaf
export const LEAF = 0.0094     // the height one folded leaf takes in the pile
export const STRIP = 0.036     // the staples hold this much of every leaf
export const STAPLES = [0.06, 0.353, 0.683, 0.945].map((f) => 1 - 2 * f) // measured on the real brochure
export const STAPLE_X = 0.026, STAPLE_LENGTH = 0.0909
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

// Where the columns of the net stand: a third of them in the bend.
const S = new Float64Array(COLUMNS + 1)
// The bend may stand anywhere (centre): a sheet can be rolled under from its free edge.
function columns(b, centre = 0) {
  const from = clamp(centre - b / 2, -1, 1), to = clamp(centre + b / 2, -1, 1), even = (t) => t - 0.05 * Math.sin(2 * PI * t)
  for (let i = 0; i <= NL; i++) S[i] = mix(-1, from, even(i / NL))
  for (let i = 1; i < NB; i++) S[NL + i] = mix(from, to, i / NB)
  for (let i = 0; i <= NL; i++) S[NL + NB + i] = mix(to, 1, even(i / NL))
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

// A turn about the point (px, py, pz), then a move: [rx, ry, rz] small angles or large.
function placer(p) {
  const [rx, ry, rz] = p.turn || [0, 0, 0], [px, py, pz] = p.about || [0, 0, 0], [x, y, z] = p.at || [0, 0, 0]
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz)
  return (v, i, a, b, c) => {
    a -= px; b -= py; c -= pz
    const b1 = b * cx - c * sx, c1 = b * sx + c * cx, a2 = a * cy + c1 * sy, c2 = -a * sy + c1 * cy
    v[i] = a2 * cz - b1 * sz + px + x; v[i + 1] = a2 * sz + b1 * cz + py + y; v[i + 2] = c2 + pz + z
  }
}

// A sheet being folded, print side out. fold: 0 flat to PI closed. rise: how
// steeply the left half climbs towards the fold. bend: how much of the sheet the
// bend takes (a loose arch at first, a crease in the end). sagL, sagR: how far the
// free cut edges trail behind. centre: where the bend stands (0 the fold line). lead: the head of the sheet is ahead of its foot.
// wake: (x, y) => height, a ripple. The lowest point of the sheet lies at `lift`.
// Its left cut edge starts at x = 0; `at` places it.
const Xs = new Float64Array((COLUMNS + 1) * (ROWS + 1)), Zs = new Float64Array((COLUMNS + 1) * (ROWS + 1))
export function foldSheet(sheet, p) {
  const fold = p.fold || 0, rise = p.rise || 0, bend = Math.max(PI * R, p.bend ?? PI * R), centre = p.centre || 0
  columns(bend, centre)
  const w = COLUMNS + 1, h = bend / 2
  let low = 1e9
  for (let r = 0; r <= ROWS; r++) {
    const y = -1 + 2 * r / ROWS, lead = (p.lead || 0) * y
    const f = clamp(fold + lead * Math.sin(clamp(fold / PI) * PI), 0, PI), up = rise
    let x = 0, z = 0
    Xs[r * w] = 0; Zs[r * w] = 0
    for (let c = 1; c <= COLUMNS; c++) {
      const a = S[c - 1], b = S[c], m = (a + b) / 2 - centre, ds = b - a
      const turned = m <= -h ? 0 : m >= h ? 1 : (m + h) / bend
      const free = m < 0 ? (p.sagL || 0) * clamp(-m - h) ** 1.6 : (p.sagR || 0) * clamp(m - h) ** 1.6
      const psi = up - f * turned + free
      const part = Math.abs(m) < h ? f * ds / bend / 2 : 0, chord = part > 1e-4 ? Math.sin(part) / part : 1
      x += ds * chord * Math.cos(psi); z += ds * chord * Math.sin(psi)
      Xs[r * w + c] = x; Zs[r * w + c] = z
    }
    for (let c = 0; c <= COLUMNS; c++) if (Zs[r * w + c] < low) low = Zs[r * w + c]
  }
  const at = p.about || [0, 0, 0], put = placer({ ...p, about: [at[0], at[1], p.lift || 0] }), v = sheet.v, lift = (p.lift || 0) - low
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLUMNS; c++) {
    const k = r * w + c, i = k * 8, y = -1 + 2 * r / ROWS
    put(v, i, Xs[k], y, Zs[k] + lift + (p.wake ? p.wake(S[c], y) : 0))
    v[i + 6] = S[c]; v[i + 7] = r / ROWS
  }
  if (p.shift) for (let i = 0; i < v.length; i += 8) p.shift(v, i)
  return finish(sheet)
}

// A folded leaf that follows a surface: base(x, y, point, normal), x from the spine.
const P = [0, 0, 0], N = [0, 0, 1], Q = [0, 0, 0]
export function leafSheet(sheet, base, r = R) {
  sheet.closed = 1
  const bend = PI * r, h = bend / 2, end = 1 - h, w = COLUMNS + 1, v = sheet.v
  columns(bend)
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
        base(1 - Math.abs(s), y, P, N)
        const d = s < 0 ? r : -r
        v[i] = P[0] + N[0] * d; v[i + 1] = P[1] + N[1] * d; v[i + 2] = P[2] + N[2] * d
      }
      v[i + 6] = s; v[i + 7] = j / ROWS
    }
  }
  return finish(sheet)
}

// A leaf in the air: stiff, a little cupped. cup bends it across, dip along.
export function flyingLeaf(sheet, { at, turn = [0, 0, 0], cup = 0, dip = 0, r = R }) {
  const put = placer({ at, turn, about: [0.5, 0, 0] }), o = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0]
  const surface = (x, y) => cup * ((x - 0.5) ** 2 - 0.0833) + dip * (y * y - 0.333) * 0.5
  return leafSheet(sheet, (x, y, p, n) => {
    put(p, 0, x, y, surface(x, y))
    if (!n) return
    const e = 0.003
    put(o, 0, x, y, surface(x, y)); put(a, 0, x + e, y, surface(x + e, y)); put(b, 0, x, y + e, surface(x, y + e))
    const ax = a[0] - o[0], ay = a[1] - o[1], az = a[2] - o[2], bx = b[0] - o[0], by = b[1] - o[1], bz = b[2] - o[2]
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz) || 1
    n[0] = nx / l; n[1] = ny / l; n[2] = nz / l
  }, r)
}

/* ---------- the bound brochure ---------- */

// The same stock and the same turning leaf as the site's book (inkjet matte, 102 gsm, two plies).
export const paper = paperMechanics({ caliper: 248, gsm: 204, modulus: 2.3, curl: 0.5, pageWidthMm: 139.7 })
const profile = (h) => ({ rise: 0.011 + h * 0.6, base: h * 0.35 })

// Leaf k of six in a brochure bound at x = 0 (the line it bends along, STRIP from
// its spine). turned: 0 lies on the right, 1 on the left. bound: 0 still loose in
// the pile, 1 held by the staples (or a function of y). grip: where it is held.
export function boundLeaf(sheet, k, turned, { x = 0, y = 0, z = 0, bound = 1, grip = [0.96, -0.35], lag = 0, tilt = 0, press = 1, sink = 0 } = {}) {
  // Loose, the leaves stand a little apart; the staples press them together.
  const step = LEAF * mix(1, 0.55, press), right = (6 - k) * step, left = (k + 1) * step
  const a = profile(right), b = profile(left), theta = clamp(turned) * PI
  const pose = leafPose({ theta, bend: restingBend(theta, paper) + lag, tilt, grip, aspect: 2, mech: paper, side: 1, rise0: a.rise, rise1: b.rise, base0: a.base, base1: b.base })
  const loose = (6 - k) * LEAF - LEAF / 2, p = [0, 0, 0], n = [0, 0, 0]
  return leafSheet(sheet, (s, yy, out, normal) => {
    const d = s - STRIP, held = typeof bound === "function" ? bound(yy) : bound
    if (d >= 0) leafPoint(pose, d, yy, p, n)
    else {
      leafPoint(pose, 0, yy, p, n)
      const flat = 1 - sink // the strips go down together under the leaves that are turned over them, in their order
      p[0] = d; p[2] = mix(0.0006 * (6 - k), p[2], flat); n[0] = 0; n[1] = 0; n[2] = 1
    }
    if (held < 1) { p[0] = mix(d, p[0], held); p[2] = mix(loose, p[2], held); n[0] *= held; n[1] *= held; n[2] = mix(1, n[2], held) }
    out[0] = p[0] + x; out[1] = p[1] + y; out[2] = p[2] + z
    if (normal) { const l = Math.hypot(n[0], n[1], n[2]) || 1; normal[0] = n[0] / l; normal[1] = n[1] / l; normal[2] = n[2] / l }
  }, mix(R, 0.0022, press))
}
export const pileHeight = (k) => (6 - k) * LEAF - LEAF / 2

/* ---------- a staple: a wire along the spine, its legs down ---------- */
const WIRE = 0.0028, RING = 8
export function stapleMesh() {
  const path = [], half = STAPLE_LENGTH / 2, leg = 0.05, r = 0.007
  path.push([-half, -leg], [-half, -r * 1.2])
  for (let i = 1; i <= 4; i++) { const a = PI / 2 * i / 4; path.push([-half + r - r * Math.cos(a), -r + r * Math.sin(a)]) }
  for (let i = 1; i <= 6; i++) path.push([mix(-half + r, half - r, i / 6), 0])
  for (let i = 1; i <= 4; i++) { const a = PI / 2 * i / 4; path.push([half - r + r * Math.sin(a), -r + r * Math.cos(a)]) }
  path.push([half, -leg])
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

// The staples come down the line of sight, one after another: each stays over its
// own place all the way. sunk: under the pages once the cover has gone over them.
export function dropStaples(t, T, cam, book, { sunk = 0, from = 2.3, base = 0, line = true } = {}) {
  const press = span(t, T.staple + T.drop, T.staple + 3 * T.every + T.drop + 0.35, smooth)
  return STAPLES.flatMap((y, j) => {
    const start = T.staple + j * T.every, q = clamp((t - start) / T.drop)
    if (q <= 0) return []
    const x = book - STRIP + STAPLE_X, down = 1 - span(t, start + T.drop, start + T.drop + 0.1)
    const z = base + mix(0.0272, 0.0165, press) + down * 0.027 - 0.013 * sunk, h = q < 1 ? from * (1 - easeIn(q) ** 0.72) : 0, k = line ? h / (cam.eye[2] - z) : 0
    return [{ x: mix(x, cam.eye[0], k), y: mix(y, cam.eye[1], k), z: z + h, over: base + 0.05 }]
  })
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
export const turned = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]]

// A place in space: where its origin is and how it is turned. Everything built in it moves with it.
export const frame = (at = [0, 0, 0], q = quat.id) => { const m = quat.mat(q); return { at, q, m, point: (p) => { const r = turned(m, p); return [r[0] + at[0], r[1] + at[1], r[2] + at[2]] } } }
export function moveInto(sheet, f) {
  const { v, box } = sheet, m = f.m, [x, y, z] = f.at
  box[0] = box[1] = box[2] = 1e9; box[3] = box[4] = box[5] = -1e9
  for (let i = 0; i < v.length; i += 8) {
    const a = v[i], b = v[i + 1], c = v[i + 2], d = v[i + 3], e = v[i + 4], g = v[i + 5]
    v[i] = m[0] * a + m[1] * b + m[2] * c + x; v[i + 1] = m[3] * a + m[4] * b + m[5] * c + y; v[i + 2] = m[6] * a + m[7] * b + m[8] * c + z
    v[i + 3] = m[0] * d + m[1] * e + m[2] * g; v[i + 4] = m[3] * d + m[4] * e + m[5] * g; v[i + 5] = m[6] * d + m[7] * e + m[8] * g
    for (let k = 0; k < 3; k++) { if (v[i + k] < box[k]) box[k] = v[i + k]; if (v[i + k] > box[3 + k]) box[3 + k] = v[i + k] }
  }
  return sheet
}

/* ---------- a sheet in the air ---------- */

// Folded the way plan A folds it (Red: 案例 A 的折法更自然). The middle is drawn up,
// both halves hang from it in one soft arch; the arch tightens into a crease while the
// right half goes behind; the front comes back to lie flat. fold: 0 flat to 1 a leaf.
// The sheet turns about its own middle, as a loose thing does.
//
// On top of that it gives way to the air: bow is how much it is curved along `dir`
// (ends behind the middle), sweep an S along the same line (its leading edge lifts),
// twist one corner against the others. All of these bend it and never stretch it.
const LUT = 40, SPAN = 1.6
const la = new Float64Array(LUT + 1), lz = new Float64Array(LUT + 1), lp = new Float64Array(LUT + 1)
export function airSheet(sheet, { fold = 0, pace = 1, at = [0, 0, 0], q = quat.id, dir = [1, 0], bow = 0, sweep = 0, peel = null, twist = 0, lead = 0.16, wake = null, shift = null, r = R } = {}) {
  sheet.closed = smooth((clamp(fold) - 0.6) / 0.4)
  const u = clamp(fold), f = (v) => PI * smoother(v) ** 1.02, turn = f(u), speed = (f(clamp(u + 0.01)) - f(clamp(u - 0.01))) / 0.02 * pace
  const rise = turn / 2 * (1 - smooth((turn / PI - 0.42) / 0.58))
  const bend = Math.max(PI * r, mix(1.15, PI * r, smooth(u / 0.86) ** 0.8)), h = bend / 2
  const sagR = clamp(speed * 0.05, 0, 0.5), sagL = -clamp(speed * 0.018, 0, 0.2), w = COLUMNS + 1
  columns(bend)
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
