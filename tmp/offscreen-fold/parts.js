// What the three plans share: the opening, a sheet's way from the poster to its place,
// the pack closing, the staples, the book, and the poster's plan drawn as lines.
import { PI, R, LEAF, STRIP, STAPLES, STAPLE_X, clamp, mix, smooth, smoother, span, easeIn, home, airSheet, boundLeaf, flyingLeaf, moveInto, pileHeight, quat, turned } from "./model.js"

export const FIGURE = -0.235, FOV = 24
export const RAND = [[0.6, -0.4, 0.7], [-0.5, 0.7, -0.8], [0.3, 0.5, 0.5], [-0.7, -0.3, -0.4], [0.5, 0.2, 0.9], [-0.2, -0.6, -0.6]]

/* ---------- 1 · the first cut goes through the figure ---------- */
// tip: how far down the blade has come. ribs: 0 to 1, the two cuts that run out from
// that line to both sides. calm: 0 while cut, 1 once the paper lies still again.
export function cuts({ tip, ribs = 0, calm = 0 }) {
  const out = ribs * 2.5, live = 1 - calm
  const behind = (u) => (u <= 0 ? 0 : smooth(u / 0.3) * Math.exp(-u / 1.15)), open = (u) => (u <= 0 ? 0 : 0.0065 * smooth(u / 0.5) + 0.02 * smooth(u / 3.4))
  return (k) => {
    const { x, y } = home(k)
    return {
      wake: live > 0.001 ? (s, yy) => { const X = x + s, Y = y + yy, near = (e) => 0.045 * Math.exp(-Math.abs(e) / 0.17), h = behind(out - Math.abs(X)); return live * (near(X) * behind(Y - tip) + (y > -1 ? near(Y - 1) * h : 0) + (y < 1 ? near(Y + 1) * h : 0)) } : null,
      gap: (X, Y) => [Math.sign(x) * open(Y - tip), y ? Math.sign(y) * open(out - Math.abs(X)) * 0.8 : 0],
    }
  }
}
export function lying(sheet, k, cut) {
  const { x, y } = home(k), c = cut(k)
  return airSheet(sheet, { at: [x, y, 0], wake: c.wake, shift: (v, i) => { const [a, b] = c.gap(v[i], v[i + 1]); v[i] += a; v[i + 1] += b } })
}

// How a leaf hangs on the axis: a hair out of true, each in its own way.
const nod = (k) => { const [ra, rb, rc] = RAND[k]; return [0.02 * rb, 0.02 * ra, 0.014 * rc] }
export const hanging = (k) => { const [x, y, z] = nod(k); return quat.mul(quat.axis(0, 0, 1, z), quat.mul(quat.axis(0, 1, 0, y), quat.axis(1, 0, 0, x))) }
// since: how long it has hung there (0 to 1), c: how far the pack has closed.
export function hangingLeaf(sheet, k, z, { since = 1, c = 0, wind = 0, f = null } = {}) {
  const loose = 1 - c, soft = smooth(since) * loose
  flyingLeaf(sheet, { at: [leafAt(0)[0] - 0.5, 0, z], turn: nod(k).map((v) => v * loose), cup: -0.05 * soft - 0.05 * wind * smooth(since), dip: 0.03 * RAND[k][2] * soft })
  return f ? moveInto(sheet, f) : sheet
}

/* ---------- 2 · from its place in the poster to its place on the axis ---------- */
// l: 0 lying in the poster, 1 a folded leaf at `slot` ({ at, q }). The edge that leads
// comes off first; the sheet arches, folds the way plan A folds, and glides in.
// wind: how hard the page is being scrolled just now; the paper trails a little.
// It gains height before it goes across, passes over what already hangs there, and comes
// down on its place along the axis (slot.up).
export function flow(sheet, k, l, slot, { cut, wind = 0, above = 0.55, side = [0, 0], fold = [0.14, 0.68], bank = 0.3, slide = null, reach = 0.9 } = {}) {
  const c = home(k), start = [c.x, c.y, 0], up = slot.up || [0, 0, 1], rest = 1 - smooth((l - 0.7) / 0.3), over = above * rest
  const goal = slot.at.map((v, i) => v + up[i] * over + (slide ? slide[i] * rest : 0)), xy = smoother((l - 0.1) / reach), rise = smoother(l / 0.74), round = Math.sin(PI * xy ** (side[2] || 1)), n = 1 - xy
  const at = [mix(start[0], goal[0], xy) + side[0] * round, mix(start[1], goal[1], xy) + side[1] * round, mix(start[2], goal[2], rise)]
  let dx = slot.at[0] - start[0], dy = slot.at[1] - start[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d
  const air = Math.sin(PI * clamp(l)), [ra, rb, rc] = RAND[k], still = 1 - smooth((l - 0.72) / 0.28), gust = wind * still * smooth(l / 0.15); void ra
  // it leans into its way, then levels out
  const lean = quat.axis(-dy, dx, 0, -bank * air * (1 - 1.5 * smooth((l - 0.35) / 0.5)) - 0.06 * gust)
  const q = quat.mul(quat.mul(lean, quat.axis(0, 0, 1, 0.09 * rc * air)), quat.slerp(quat.id, slot.q || quat.id, smoother((l - 0.08) / 0.84)))
  const off = clamp(l / 0.34), front = mix(1.25, -1.7, smooth(off)), curl = 0.55 * smooth(off / 0.4) * (1 - smooth((l - 0.12) / 0.3))
  const mine = cut ? cut(k) : null, g = mine ? mine.gap(c.x, c.y) : [0, 0], calm = 1 - smooth(l / 0.2), wake = mine?.wake && calm > 0 ? (s, yy) => calm * mine.wake(s, yy) : null
  airSheet(sheet, {
    fold: clamp((l - fold[0]) / (fold[1] - fold[0])), at: [at[0] + g[0] * n, at[1] + g[1] * n, at[2]], q, dir: [dx, dy], peel: curl > 0.002 ? [front, curl] : null,
    bow: 0.24 * Math.sin(PI * clamp(l / 0.55)) - 0.12 * Math.sin(PI * clamp((l - 0.5) / 0.5)) + 0.16 * gust, sweep: 0.1 * air + 0.05 * gust, twist: 0.05 * rb * air, wake,
  })
  // While it comes off, the rest of it still lies there.
  const hold = 1 - smooth(l / 0.32)
  if (hold > 0) { const low = sheet.box[2], z = start[2] + (at[2] - start[2]) * smooth(l / 0.5), m = (z - low) * hold; for (let i = 2; i < sheet.v.length; i += 8) sheet.v[i] += m; sheet.box[2] += m; sheet.box[5] += m }
  if (sheet.box[2] < 0.003) { const m = 0.003 - sheet.box[2]; for (let i = 2; i < sheet.v.length; i += 8) sheet.v[i] += m; sheet.box[2] += m; sheet.box[5] += m } // never through the table
  return at
}

/* ---------- 3 · the pack closes ---------- */
// The top leaf comes down; a leaf waits until the one above reaches it.
const softMin = (a, b, w = 0.03) => { const h = clamp(0.5 + 0.5 * (b - a) / w); return mix(b, a, h) - w * h * (1 - h) }
export function pack(c, hang) {
  const z = [mix(hang(0), pileHeight(0), smoother(c))]
  for (let k = 1; k < 6; k++) z[k] = Math.max(pileHeight(k), softMin(hang(k), z[k - 1] - LEAF))
  return z
}

/* ---------- 4 and 5 · staples and book, built at the origin of a frame ---------- */
const SPINE = STRIP // the line the pages bend along lies at x = 0, the spine edge just left of it
export const leafAt = (z) => [0.5 - SPINE, 0, z]
export function bookLeaf(sheet, k, { staples, turn = 0, f = null }) {
  const held = (yy) => { let h = 0; STAPLES.forEach((sy, j) => { h = Math.max(h, smooth(staples * 4 - j - 0.62) * Math.exp(-(((yy - sy) / 0.3) ** 2))) }); return Math.max(h, smooth((staples - 0.7) / 0.3)) }
  const press = smooth(clamp((staples - 0.15) / 0.85))
  boundLeaf(sheet, k, smoother(turn), { x: 0, press, bound: staples >= 1 ? 1 : held, grip: [0.96, -0.55 + 0.25 * k], tilt: -0.34 * Math.sin(PI * turn) * (1 - 0.5 * turn) })
  return f ? moveInto(sheet, f) : sheet
}
// staples: 0 to 1, four of them, each coming down the axis in its own quarter.
export function stapleSet(progress, { f = null, high = 2.4, sunk = 0, over = null } = {}) {
  const press = smooth(clamp((progress - 0.15) / 0.85)), out = []
  STAPLES.forEach((y, j) => {
    const q = clamp((progress * 4 - j) / 0.62); if (q <= 0) return
    const rest = mix(0.0272, 0.0165, press) + 0.027 * (1 - smooth((progress * 4 - j - 0.62) / 0.3)) - 0.013 * sunk, h = high * (1 - easeIn(q) ** 0.7), z = rest + h
    const x = STAPLE_X - SPINE
    if (over && !f) { const k = h / (over[2] - rest); out.push({ x: mix(x, over[0], k), y: mix(y, over[1], k), z, over: 0.05 }); return }
    if (!f) { out.push({ x, y, z, over: 0.05 }); return }
    const m = f.m, p = f.point([x, y, z])
    out.push({ m: [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, p[0], p[1], p[2], 1], near: h < 0.1, x: p[0], y: p[1], z: p[2] })
  })
  return out
}

/* ---------- the poster's plan: cuts, folds, page numbers ---------- */
// Lines on the table, seen by the same camera as the paper.
const INK = "0 17 34"
export function plan(cam, { ink = 1, hot = null, extra = "", to = null, size = 0.2 } = {}) {
  const p = to || ((x, y) => cam.project([x, y, -0.018])), n = (v) => v.toFixed(1)
  const line = (x1, y1, x2, y2, a, dash) => { const [q, r] = [p(x1, y1), p(x2, y2)]; return `<path d="M${n(q[0])} ${n(q[1])}L${n(r[0])} ${n(r[1])}" stroke="rgb(${INK} / ${a})" fill="none"${dash ? ' stroke-dasharray="5 5"' : ""}/>` }
  const e = 0.012
  let out = line(-2 + e, 3 - e, 2 - e, 3 - e, 0.8 * ink) + line(-2 + e, -3 + e, 2 - e, -3 + e, 0.8 * ink) + line(-2 + e, 3 - e, -2 + e, -3 + e, 0.8 * ink) + line(2 - e, 3 - e, 2 - e, -3 + e, 0.8 * ink)
  out += line(-2, 1, 2, 1, 0.8 * ink) + line(-2, -1, 2, -1, 0.8 * ink) + line(0, 3, 0, -3, 0.8 * ink) + line(-1, 3, -1, -3, 0.5 * ink, true) + line(1, 3, 1, -3, 0.5 * ink, true)
  for (let i = 0; i < 12; i++) {
    const x = -1.5 + (i % 4), y = 2 - 2 * Math.floor(i / 4), o = p(x, y), a = p(x + 0.1, y), b = p(x, y - 0.1), s = 0.1
    const strong = hot ? hot(i) : 1
    const f = (v) => (v * s).toFixed(4)
    out += `<text transform="matrix(${f(a[0] - o[0])} ${f(a[1] - o[1])} ${f(b[0] - o[0])} ${f(b[1] - o[1])} ${n(o[0])} ${n(o[1])})" text-anchor="middle" dy=".34em" font-size="${(size * 100).toFixed(1)}" fill="rgb(${INK} / ${(mix(0.42, 1, strong) * ink).toFixed(2)})">${i + 1}</text>`
  }
  return out + extra
}
