// The six sheets of the OFF SCREEN poster as film: pure geometry, no drawing. Used by
// print-fold-play.js (what happens when) and print-fold-renderer.js (how it is seen).
//
// Red, 29 Dec 2026: two pages folded together looked as if they had no thickness; it is to be
// what it really is. The film is 0.1 mm thick, a folded leaf 0.2 mm, the brochure 1.2 mm where the
// staples hold it: less than half a pixel a leaf. What one sees of a folded leaf is something
// else: its crease springs open. So its two halves are two surfaces here, each with its own cut
// edge (print-fold-renderer.js, edge), and how far they stand apart in the pile comes from the film's
// stiffness and from the weight that lies on them (piled).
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

export const PLY = 0.1 / 139.7 // the film: 0.1 mm (print-mockup-data.js, redPetSilver) on a page of 139.7 mm
export const R = 0.0034        // half the gap between the two halves at the fold, freshly folded
export const LEAF = 0.0094     // the height one folded leaf takes in the loose pile: 1.3 mm, most of it air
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
  const { v, box } = sheet, w = (COLUMNS + 1) * 8, right = COLUMNS * 8
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9
  for (let r = 0; r <= ROWS; r++) {
    const row = r * w, below = r ? -w : 0, above = r < ROWS ? w : 0
    for (let o = 0; o <= right; o += 8) {
      const i = row + o, l = o ? i - 8 : i, q = o < right ? i + 8 : i, d = i + below, u = i + above, x = v[i], y = v[i + 1], z = v[i + 2]
      const ax = v[q] - v[l], ay = v[q + 1] - v[l + 1], az = v[q + 2] - v[l + 2]
      const bx = v[u] - v[d], by = v[u + 1] - v[d + 1], bz = v[u + 2] - v[d + 2]
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, n = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
      v[i + 3] = nx / n; v[i + 4] = ny / n; v[i + 5] = nz / n
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z
    }
  }
  box[0] = x0; box[1] = y0; box[2] = z0; box[3] = x1; box[4] = y1; box[5] = z1
  return sheet
}

// A folded leaf that follows a surface: base(x, y, point, normal), x from the spine. Its upper half
// lies r over that, the lower one r under it: so round is the fold.
// gape: how much further apart they are than there, or less: a function of how far a place is from
// the fold (0 to 1) and, if it takes a second value, of y. The lower half takes `lower` of it (0 to 1), the upper one the rest. A
// half that stands off is bent and never stretched: its cut edge ends so much further in.
// tuck: 0 to 1. The lower half ends a hair further in: pressed together, and seen from beside the
// spine, it would look out from under the other by less than a pixel, a row of dots. turned: 0 to 1, how
// far it is the upper half that lies underneath, for the leaf has gone over; else there is a black line
// in the gutter, where the half that is seen begins too late.
// even: true if neither the surface nor the gape changes up the page (a leaf that lies there, or hangs in
// no curve): then every row is the first one, only further up, and is copied from it.
const P = [0, 0, 0], N = [0, 0, 1], Q = [0, 0, 0], TUCK = 0.0026
const G = new Float64Array(COLUMNS + 1), SHORT = new Float64Array(COLUMNS + 1)
export function leafSheet(sheet, base, { r = R, bound = 0, live = 0, gape = null, lower = 1, tuck = 0, turned = 0, even = false } = {}) {
  sheet.closed = 1
  const bend = PI * r, h = bend / 2, end = 1 - h, w = COLUMNS + 1, v = sheet.v, L = NL + NB
  columns(bend, bound, 0, live); G.fill(0); SHORT.fill(0)
  let slope = 0
  for (let j = 0; j <= ROWS; j++) {
    const y = -1 + 2 * j / ROWS
    if (even && j) { const o = j * w * 8; v.copyWithin(o, 0, w * 8); for (let i = o + 1; i < o + w * 8; i += 8) { v[i] = y; v[i + 6] = j / ROWS } continue }
    if (gape && (!j || gape.length > 1)) {
      slope = gape(2e-3, y) / 2e-3
      for (let c = L; c <= COLUMNS; c++) { G[c] = gape(S[c] - h, y); if (c > L) SHORT[c] = SHORT[c - 1] + (G[c] - G[c - 1]) ** 2 / (2 * (S[c] - S[c - 1])) }
    }
    base(end - 0.004, y, Q, null); base(end, y, P, N)
    let tx = P[0] - Q[0], ty = P[1] - Q[1], tz = P[2] - Q[2]; const l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= l; ty /= l; tz /= l
    const ex = P[0], ey = P[1], ez = P[2], nx = N[0], ny = N[1], nz = N[2]
    // The bend: from the way the upper half comes in to the way the lower one goes back.
    const up = Math.atan(slope * (1 - lower)), down = Math.atan(slope * lower), round = PI - up - down, q = bend / round, dx = q * (Math.sin(down) - Math.sin(up)), dz = q * (Math.cos(down) + Math.cos(up)) - r
    for (let c = 0; c <= COLUMNS; c++) {
      const s = S[c], i = (j * w + c) * 8
      if (Math.abs(s) < h) {
        const a = up + round * (s + h) / bend, ca = q * (Math.sin(a) - Math.sin(up)), sa = r + q * (Math.cos(a) - Math.cos(up))
        v[i] = ex + tx * ca + nx * sa; v[i + 1] = ey + ty * ca + ny * sa; v[i + 2] = ez + tz * ca + nz * sa
      } else {
        const u = 1 - Math.abs(s), front = s < 0, m = front ? COLUMNS - c : c, part = front ? 1 - lower : lower, d = front ? r + part * G[m] : -dz - part * G[m]
        base(u + part * part * SHORT[m] + (front ? 0 : dx) + tuck * TUCK * (front ? turned : 1 - turned) * (1 - smooth(u / 0.03)), y, P, N)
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
// over: how much higher than that it is at x from the spine (piled).
const FROM = new Float64Array(COLUMNS + 4), HIGH_AT = new Float64Array(COLUMNS + 4)
export function flyingLeaf(sheet, { at, turn = [0, 0, 0], cup = 0, dip = 0, over = null, ...folded }) {
  const [cx, cy, cz] = turn.map(Math.cos), [sx, sy, sz] = turn.map(Math.sin)
  // (leafSheet asks for the same places across in every row, in the same order.)
  let row = NaN, n0 = 0; FROM.fill(NaN)
  const climbs = (x, y) => { if (y !== row) { row = y; n0 = 0 } const i = n0++; if (FROM[i] !== x) { FROM[i] = x; HIGH_AT[i] = over(x) } return HIGH_AT[i] }
  const turned = (v, x, y, z) => { const y1 = y * cx - z * sx, z1 = y * sx + z * cx, x2 = x * cy + z1 * sy; v[0] = x2 * cz - y1 * sz; v[1] = x2 * sz + y1 * cz; v[2] = -x * sy + z1 * cy }
  return leafSheet(sheet, (x, y, p, n) => {
    turned(p, x - 0.5, y, cup * ((x - 0.5) ** 2 - 0.0833) + dip * (y * y - 0.333) * 0.5 + (over ? climbs(x, y) : 0)); p[0] += 0.5 + at[0]; p[1] += at[1]; p[2] += at[2]
    if (!n) return
    // square to it: from how it climbs across and up (how high it lies on the others is measured upright)
    const a = 2 * cup * (x - 0.5), b = dip * y, l = Math.sqrt(1 + a * a + b * b)
    turned(n, -a / l, -b / l, 1 / l)
  }, folded)
}

// The middle of all its paper, as airSheet turns a sheet about it.
export function middle({ v }) {
  const w = COLUMNS + 1, sum = [0, 0, 0]; let all = 0
  for (let j = 0; j <= ROWS; j++) for (let c = 1; c <= COLUMNS; c++) { const i = (j * w + c) * 8, d = v[i + 6] - v[i - 2]; for (let k = 0; k < 3; k++) sum[k] += (v[i + k] + v[i + k - 8]) / 2 * d; all += d }
  return sum.map((x) => x / all)
}

// How high the front of a leaf lies at s (-1 its spine edge, 0 its fold) and y.
export function heightAt({ v }, s, y) {
  const w = COLUMNS + 1, r = clamp((y + 1) / 2 * ROWS, 0, ROWS - 1e-6), j = Math.floor(r); let c = 0
  while (c < COLUMNS / 2 - 1 && v[(c + 1) * 8 + 6] < s) c++
  const f = clamp((s - v[c * 8 + 6]) / (v[(c + 1) * 8 + 6] - v[c * 8 + 6] || 1)), at = (j) => mix(v[(j * w + c) * 8 + 2], v[(j * w + c + 1) * 8 + 2], f)
  return mix(at(j), at(j + 1), r - j)
}

/* ---------- the bound brochure ---------- */

// The turning leaf of the site's own book (print-paper-model.js), as thick, heavy and stiff as two plies of
// its film are (print-mockup-data.js, redPetSilver: 0.1 mm, 139 g/m2, 4.6 GPa; print-mockup.js, layout).
const paper = paperMechanics({ caliper: 200, gsm: 278, modulus: 2.3, curl: 0.5, pageWidthMm: 139.7 })
const profile = (h) => ({ rise: 0.011 + h * 0.6, base: h * 0.35 })

// Leaf k of six in a brochure bound at x = 0 (the line it bends along, STRIP from
// its spine). turned: 0 lies on the right, 1 on the left; back: it is on its way back,
// so the hand that has it pulls the other way. bound(y): 0 loose there, 1 held
// by a staple. grip: where it is held. live: 0 to 1, how far it lies
// as it does in the site's own mockup, which takes the brochure over from here; rest: how it
// lies there ({ side, rise, base }, from bookLayout in print-paper-model.js). lead: how much
// further its held edge has come than the rest of it, at most, on the way over. under: how many
// leaves lie on it. It is a hair shorter than they are: the way over the dip in the binding costs the
// uppermost the most, and a red edge under a silver page would blink with every pixel it moves.
// curl: how much further round (y: up the page) its outer edge has come there than the rest of the
// leaf. The hand has it by a corner: that one goes first and the other comes last, in a curve.
// spine: 0 to 1, how far it is bound at its very edge, as the live book's leaves are, and not beside the
// strips: also one that is on its way over then, or the leaf under it would look out in the gutter.
// lain: 1 as long as it lies in the pile as it was put down there, 0 as it does in a brochure that has
// been opened. bulge: how far apart its halves are in the middle of the page, at most, while it goes over.
// over: 0 to PI, how far the stapled strips have gone over themselves. They lie still while leaves are
// turned over them; but the last leaf is one flat sheet with them and takes them along (rootAngle): the
// binding rolls over (cutEdge). In the end no leaf is bent beside the strips any more (whole), and the
// brochure lies closed on its back, as the site's own book does. Coming back that leaf goes first.
const boundPose = (k, turned, { grip = [0.96, -0.35], tilt = 0, press = 1, back = false, lead = 0 }) => {
  // Loose, the leaves stand a little apart; the staples press them together.
  const step = LEAF * mix(1, 0.55, press), a = profile((6 - k) * step), b = profile((k + 1) * step), theta = clamp(turned) * PI
  const bend = back ? -restingBend(PI - theta, paper) : restingBend(theta, paper) + lead * Math.sin(theta) * (1 - 0.7 * theta / PI)
  return leafPose({ theta, bend, tilt, grip, aspect: 2, mech: paper, side: 1, rise0: a.rise, rise1: b.rise, base0: a.base, base1: b.base })
}
// Where the cut edges are while the strips go over: on the left of the line the pages bend along, then
// under it. As the last leaf comes down the brochure is drawn to the left by the width of the strips
// (drawn: 0 to 1), so that closed on its back it lies just where the left-hand pages belong, and its
// spine on that line.
const TABLE = 0.018 // the table lies this far under everything (print-fold-light.js, FLOOR_Z)
const drawn = (over) => smooth(over / PI * 2 - 1)
export const cutEdge = (over) => -STRIP * (Math.cos(over) + drawn(over))
// A page on its way is bent: how far round leaf k has come where it is bound.
export const rootAngle = (k, turned, how) => boundPose(k, turned, how).alpha
export function boundLeaf(sheet, k, turned, how = {}) {
  const { bound = null, press = 1, sink = 0, live = 0, spine = 0, rest = null, under = 0, curl = null, lain = 0, bulge = 0, over = 0 } = how
  const pose = boundPose(k, turned, how), { theta, alpha } = pose, co = Math.cos(over), so = Math.sin(over), hinge = -STRIP * drawn(over)
  // The last leaf is one flat sheet with the strips as they go over. The others are bent beside them, and
  // the strips draw them up, for stapled together they are one block; until they come down on them.
  const gone = smooth(over / PI), whole = k < 5 ? smooth((gone - 0.9) / 0.1) : gone
  // Standing up beside the bare table the binding is on the table itself: else light would come under it.
  const step = LEAF * mix(1, 0.55, press), foot = (mix(profile(step).base, profile(6 * step).base, over / PI) + TABLE) * so * so
  // bent evenly from the binding to the edge, and not stretched by it
  const round = (d, yy, p, n) => {
    const a = curl(yy) * d, z0 = pose.bz[0], x = p[0] * (1 - a * a / 6), z = (p[2] - z0) * (1 - a * a / 6), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(2 * a), sb = Math.sin(2 * a), nx = n[0]
    p[0] = x * ca - z * sa; p[2] = z0 + x * sa + z * ca; n[0] = nx * cb - n[2] * sb; n[2] = nx * sb + n[2] * cb
  }
  const p = [0, 0, 0], n = [0, 0, 0], q = [0, 0, 0], m = [0, 0, 0]
  // How far apart its halves are: held at the spine they lie on each other there; to that comes what the
  // air does to it on its way over (bulge).
  const r = mix(CREASE, 0.0006, live), half = mix(0.0022, 0.0006, live), loose = LOOSE[k], tied = HELD[k]
  let asked = NaN, answer = 0; const holds = (yy) => { if (yy !== asked) { asked = yy; answer = bound(yy) } return answer } // (once a row)
  const own = (xi) => mix(2 * r, 2 * half * mix(0.15, 1, smooth((1 - xi - PI * r / 2) / 0.12)), smooth(xi / 0.06)) - 2 * r + bulge * bulges(xi)
  // As it was put down it lies as the pile does, loose or held.
  const gape = lain > 0 ? (xi, yy) => mix(own(xi), mix(loose.gape(xi), tied.gape(xi), holds(yy)), lain) : own
  const lower = mix(0.5, 1, lain * (1 - press)) // hanging, its lower half was the one that hung open
  const lying = (s, yy) => { const h = holds(yy); return mix(loose.middle(s), tied.middle(s), h) + (lower > 0.5 ? (lower - 0.5) * mix(loose.gape(1 - s), tied.gape(1 - s), h) : 0) }
  const lies = live > 0 && rest ? stackPose({ aspect: 2, mech: paper, ...rest }) : null
  return leafSheet(sheet, (s, yy, out, normal) => {
    const d = s - STRIP
    if (lain >= 1) { out[0] = d * (1 - 0.0008 * under); out[1] = yy; out[2] = lying(s, yy); if (normal) { normal[0] = normal[1] = 0; normal[2] = 1 } return }
    if (whole < 1 && d >= 0) {
      leafPoint(pose, d, yy, p, n)
      if (curl) round(d, yy, p, n)
      if (over) { p[0] += hinge; p[2] += STRIP * so * (1 - smooth(d / 0.6)) } // the strip it hangs on stands up under it
    } else if (whole < 1) {
      leafPoint(pose, 0, yy, p, n)
      const flat = 1 - sink // the strips go down together under the leaves that are turned over them, in their order
      const up = smooth(-d / 0.012) // round the line it bends along
      p[0] = d; p[2] = mix(0.0006 * (6 - k), p[2], flat); n[0] = mix(n[0], -so, up); n[1] *= 1 - up; n[2] = mix(n[2], co, up)
      if (over) { p[0] = d * co + hinge; p[2] = s * so + p[2] * Math.abs(co) }
    }
    if (whole > 0) {
      leafPoint(pose, s, yy, q, m); if (curl) round(s, yy, q, m); q[0] += hinge - STRIP * Math.cos(alpha)
      if (k < 5) q[2] += (d < 0 ? s : STRIP * (1 - smooth(d / 0.6))) * so
      else if (d < 0 && whole < 1) q[0] = mix(p[0], q[0], smooth((whole - 0.6) / 0.4))
      for (let i = 0; i < 3; i++) { p[i] = whole < 1 ? mix(p[i], q[i], whole) : q[i]; n[i] = whole < 1 ? mix(n[i], m[i], whole) : m[i] }
    }
    if (spine > 0) {
      leafPoint(pose, s, yy, q, m); if (curl) round(s, yy, q, m); q[0] += cutEdge(over)
      for (let i = 0; i < 3; i++) { p[i] = mix(p[i], q[i], spine); n[i] = mix(n[i], m[i], spine) }
    }
    if (foot > 0) p[2] -= foot * (k === 5 ? 1 : 1 - smooth(d / 0.3))
    if (bulge) { const by = bulge * bulges(1 - s) * Math.cos(theta) / 2; for (let i = 0; i < 3; i++) p[i] += n[i] * by } // away from the pile it leaves, and from the one it comes to
    if (lain > 0) { p[0] = mix(p[0], d, lain); p[2] = mix(p[2], lying(s, yy), lain); n[0] *= 1 - lain; n[1] *= 1 - lain; n[2] = mix(n[2], 1, lain) }
    if (lies) {
      leafPoint(lies, Math.max(s, 0), yy, q, m)
      p[0] = mix(p[0], q[0] + cutEdge(over), live); p[1] = mix(p[1], q[1], live); p[2] = mix(p[2], q[2], live)
      for (let i = 0; i < 3; i++) n[i] = mix(n[i], m[i] * rest.side, live) // turned, its front looks down
    }
    out[0] = p[0] * (1 - 0.0008 * under * (1 - live)); out[1] = p[1]; out[2] = p[2]
    if (normal) { const l = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1; normal[0] = n[0] / l; normal[1] = n[1] / l; normal[2] = n[2] / l }
  }, { r, bound: press * (1 - lain), live, gape, lower, tuck: press, turned: smooth((turned - 0.4) / 0.2),
    // Not on its way over, it does not curl and is held square: the same all the way up.
    even: !curl && !(lain > 0) && Math.abs(pose.sphi) < 1e-12 }) // (as long as it lies there it is curved at the fold)
}
export const pileHeight = (k) => (6 - k) * LEAF - LEAF / 2
// The place on a sheet at s (from cut edge to cut edge, -1 to 1) and y, and the way its printed side faces there.
export function placeOn({ v }, s, y) {
  const w = COLUMNS + 1, r = clamp((y + 1) / 2 * ROWS, 0, ROWS - 1e-6), j = Math.floor(r); let c = 0
  while (c < COLUMNS - 1 && v[(c + 1) * 8 + 6] < s) c++
  const f = clamp((s - v[c * 8 + 6]) / (v[(c + 1) * 8 + 6] - v[c * 8 + 6] || 1)), at = (i) => { const a = (j * w + c) * 8 + i, b = a + w * 8; return mix(mix(v[a], v[a + 8], f), mix(v[b], v[b + 8], f), r - j) }
  const n = [at(3), at(4), at(5)], l = Math.hypot(...n) || 1
  return { p: [at(0), at(1), at(2)], n: n.map((a) => a / l) }
}

/* ---------- a pile of folded leaves ---------- */

// Lying loose, a leaf's crease springs open: the upper half comes away from the fold at an angle, stands
// off most a little way in, and comes down again where the weight on it has bent it back. Reckoned as
// beams that lie on one another (0.1 mm, 4.6 GPa, 139 g/m2, creases that open by 10 degrees), one leaf
// alone stands 2 mm off, a fifth of the page from its fold, and touches down four fifths from it; under n
// times the weight both are n ** -1/3 as much. So six of them make a wedge: 7 to 8 mm at the folds,
// and at the cut edges hardly more than their film. So is the real brochure. (Quite flat they do not
// lie before the staples hold them: CREASE.)
// Past the place where the leaves under it stand highest a leaf goes on level: each fold comes out by
// itself, clear of the next.
const CREASE = 0.0012 // half the gap at the fold once there is weight on it, and at least as much all over a loose leaf
const AIR = 1.25 * PLY // from one leaf to the next, the film itself among it
const SPRING = [1, 3, 5, 7, 9, 11].map((n) => n ** (-1 / 3)), REACH = SPRING.map((v) => 0.8 * v), arch = (u) => (u < 1 ? 256 / 27 * u * (1 - u) ** 3 : 0) // 1 at its highest, a quarter of the way
const HIGH = 6 * (LEAF - AIR - 2 * CREASE) / SPRING.reduce((a, b) => a + b)
const springs = (k, xi) => HIGH * SPRING[k] * arch(xi / REACH[k])
// How each of the six lies on those under it. rests: for each, how much it does (0 it hangs free, 1 it
// lies on the next one, the last on the table). Answers { r, over, gape, middle }: half the gap at its fold; how
// much higher than on a flat leaf its upper half is at x from the spine; how much further than at the
// fold its halves are apart; the height half way between them.
export function piled(rests) {
  const out = []; let level = 0
  for (let k = 5; k >= 0; k--) {
    const s = rests[k], base = level = s * (level + AIR + 2 * CREASE - LEAF + (k === 5 ? 0.0008 : 0)), r = mix(R, CREASE, s), gape = (xi) => s * springs(k, xi)
    const over = (x) => { let z = base + gape(1 - x); for (let j = k + 1; j < 6; j++) z += s * rests[j] * springs(j, Math.max(1 - x, REACH[j] / 4)); return z }
    out[k] = { r, over, gape, middle: (x) => pileHeight(k) + R + over(x) - r - gape(1 - x) / 2 }
  }
  return out
}
// (Once the staples come, that is asked for every place of the net: so it is reckoned beforehand.)
const table = (f) => { const v = Float64Array.from({ length: 258 }, (_, i) => f(i / 256)); return (x) => { const g = clamp(x) * 256, i = Math.floor(g); return v[i] + (v[i + 1] - v[i]) * (g - i) } }
const tabled = ({ gape, middle }) => ({ gape: table(gape), middle: table(middle) })
const LOOSE = piled([1, 1, 1, 1, 1, 1]).map(tabled)
// The staples press the strip they stand in together, to its twelve films; from there the leaves come
// up to lie as before, folds and all.
const HELD = LOOSE.map(({ gape, middle }, k) => {
  const near = (xi) => smooth((xi - 0.5) / (0.5 - STRIP))
  return tabled({ gape: (xi) => mix(gape(xi), PLY - 2 * CREASE, near(xi)), middle: (x) => mix(middle(x), 0.35 * 0.55 * LEAF * (6 - k), near(1 - x)) })
})
// On its way over a leaf is bent, and its inner half, which has the shorter way, comes away from the
// outer one; at the fold and in the binding they are one.
const bulges = (xi) => (1 - (1 - clamp(xi / 0.2)) ** 2) * smooth((1 - xi) / 0.35)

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
export function airSheet(sheet, { fold = 0, pace = 1, at = [0, 0, 0], q = quat.id, dir = [1, 0], bow = 0, sweep = 0, peel = null, twist = 0, lead = 0.16, wake = null, shift = null, r = R, open = 0 } = {}) {
  sheet.closed = smooth((clamp(fold) - 0.6) / 0.4)
  const u = clamp(fold), f = (v) => (PI - open) * smoother(v) ** 1.02, turn = f(u), speed = (f(clamp(u + 0.01)) - f(clamp(u - 0.01))) / 0.02 * pace
  const done = turn / (PI - open), rise = turn / 2 * (1 - smooth((done - 0.42) / 0.58))
  const bend = Math.max(PI * r, mix(1.15, PI * r, smooth(u / 0.86) ** 0.8)), h = bend / 2
  const sagR = clamp(speed * 0.05, 0, 0.5), sagL = -clamp(speed * 0.018, 0, 0.2), w = COLUMNS + 1
  columns(bend, 0, 1 - smooth(u / 0.12))
  let mx = 0, mz = 0, all = 0; const lag = Math.sin(clamp(done) * PI)
  for (let j = 0; j <= ROWS; j++) {
    // (Lying flat, or folded shut, it is folded as far in every row: each is the first one again.)
    if (j && lag === 0) {
      const o = j * w; Xs.copyWithin(o, 0, w); Zs.copyWithin(o, 0, w)
      for (let c = 1; c <= COLUMNS; c++) { const ds = S[c] - S[c - 1]; mx += (Xs[c] + Xs[c - 1]) / 2 * ds; mz += (Zs[c] + Zs[c - 1]) / 2 * ds; all += ds }
      continue
    }
    const y = -1 + 2 * j / ROWS, t = clamp(turn + lead * y * lag, 0, PI)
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
    const a2 = A - z * (p === 0 ? p : Math.sin(p)); z = H + z * (p === 0 ? 1 : Math.cos(p))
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
