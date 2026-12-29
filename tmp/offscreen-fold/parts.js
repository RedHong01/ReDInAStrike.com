// What the three plans share: the opening, a sheet's way from the poster to its place,
// the pack closing, the staples, the book, and the poster's plan drawn as lines.
import { COLUMNS, PI, R, LEAF, STRIP, STAPLES, STAPLE_X, STAPLE_LENGTH, clamp, mix, smooth, smoother, span, home, airSheet, boundLeaf, flyingLeaf, moveInto, pileHeight, quat, turned } from "./model.js"
import { camera } from "./gl.js"

export const FIGURE = -0.235, FOV = 24
export const RAND = [[0.6, -0.4, 0.7], [-0.5, 0.7, -0.8], [0.3, 0.5, 0.5], [-0.7, -0.3, -0.4], [0.5, 0.2, 0.9], [-0.2, -0.6, -0.6]]

/* ---------- 0 · the whole poster, then closer ---------- */
// It lies there whole. Scrolling goes in to the figure; only then the knife comes, out from
// under the bar, and the view draws back again behind it.
export function opening(t, full, { near, tip, pull }) {
  const focus = span(t, ...near) * (1 - span(t, ...pull)), height = Math.exp(mix(Math.log(full), Math.log(1.42), focus)), y = FIGURE * focus
  // until the view is there, the cut waits out of sight, just above it
  return { focus, height, y, blade: t < tip[0] ? Math.max(0.55, y + height / 2 + 0.1) : mix(0.55, -3.5, clamp((t - tip[0]) / (tip[1] - tip[0]))), drawn: span(t, ...pull) }
}

// A camera that shows all of `points` in the middle of the stage, at any shape of screen:
// it finds the height of the view and the point to look at. room: free pixels at the sides,
// above and below.
export function fitted(points, { W, stage, top }, { tilt, yaw, side = 24, above = 22, below = 18 }) {
  let height = 7, target = [0, 0, 0]
  const right = [Math.cos(yaw), Math.sin(yaw), 0], up = [-Math.sin(yaw) * Math.cos(tilt), Math.cos(yaw) * Math.cos(tilt), Math.sin(tilt)]
  for (let n = 0; n < 6; n++) {
    const cam = camera({ target, height, tilt, yaw, fov: FOV }), b = [1e9, 1e9, -1e9, -1e9]
    for (const q of points) { const [x, y] = cam.project(q); b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y) }
    const dx = ((b[0] + b[2]) / 2 - W / 2) / cam.px, dy = ((b[1] + b[3]) / 2 - (top + above + (stage - above - below) / 2)) / cam.px
    target = target.map((v, i) => v + right[i] * dx - up[i] * dy); height *= Math.max((b[2] - b[0]) / (W - 2 * side), (b[3] - b[1]) / (stage - above - below))
  }
  return { target, height }
}

/* ---------- 1 · the first cut goes through the figure ---------- */
// tip: how far down the blade has come. ribs: 0 to 1, the two cuts that run out from
// that line to both sides. calm: 0 while cut, 1 once the paper lies still again.
export function cuts({ tip, ribs = 0, calm = 0 }) {
  const out = ribs * 2.5, live = 1 - calm
  const behind = (u) => (u <= 0 ? 0 : smooth(u / 0.3) * Math.exp(-u / 1.15)), open = (u) => (u <= 0 ? 0 : 0.009 * smooth(u / 0.4) + 0.024 * smooth(u / 3))
  return (k) => {
    const { x, y } = home(k)
    return {
      loose: smooth(ribs),
      wake: live > 0.001 ? (s, yy) => { const X = x + s, Y = y + yy, near = (e) => 0.045 * Math.exp(-Math.abs(e) / 0.17), h = behind(out - Math.abs(X)); return live * (near(X) * behind(Y - tip) + (y > -1 ? near(Y - 1) * h : 0) + (y < 1 ? near(Y + 1) * h : 0)) } : null,
      // loose, the six lie evenly apart
      gap: (X, Y) => [Math.sign(x) * mix(open(Y - tip), 0.026, calm), y ? Math.sign(y) * mix(open(out - Math.abs(X)), 0.026, calm) : 0],
    }
  }
}
export function lying(sheet, k, cut) {
  const { x, y } = home(k), c = cut(k); sheet.centre = [x * c.loose, y * c.loose, 0]
  return airSheet(sheet, { at: [x, y, 0], wake: c.wake, shift: (v, i) => { const [a, b] = c.gap(v[i], v[i + 1]); v[i] += a; v[i + 1] += b } })
}

// How a leaf hangs on the axis: a hair out of true, each in its own way.
const nod = (k) => { const [ra, rb, rc] = RAND[k]; return [0.016 * rb, 0.016 * ra, 0.005 * rc] }
export const hanging = (k) => { const [x, y, z] = nod(k); return quat.mul(quat.axis(0, 0, 1, z), quat.mul(quat.axis(0, 1, 0, y), quat.axis(1, 0, 0, x))) }
// since: how long it has hung there (0 to 1), c: how far the pack has closed.
export function hangingLeaf(sheet, k, z, { since = 1, c = 0, wind = 0, f = null, x = 0 } = {}) {
  sheet.centre = null
  const loose = 1 - c, soft = smooth(since) * loose
  flyingLeaf(sheet, { at: [leafAt(0)[0] - 0.5 + x, 0, z], turn: nod(k).map((v) => v * loose), cup: -0.05 * soft - 0.05 * wind * smooth(since), dip: 0.03 * RAND[k][2] * soft })
  return f ? moveInto(sheet, f) : sheet
}

/* ---------- 2 · from its place in the poster to its place on the axis ---------- */
// l: 0 lying in the poster, 1 a folded leaf at `slot` ({ at, q }). The edge that leads
// comes off first; the sheet arches, folds the way plan A folds, and glides in.
// wind: how hard the page is being scrolled just now; the paper trails a little.
// It gains height before it goes across, passes over what already hangs there, and comes
// down on its place along the axis (slot.up).
export function flow(sheet, k, l, slot, { cut, wind = 0, above = 0.55, side = [0, 0], fold = [0.14, 0.68], bank = 0.3, slide = null, reach = 0.9 } = {}) {
  sheet.centre = null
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
  if (sheet.box[2] < 0.003) { const m = (0.003 - sheet.box[2]) * (1 - smooth((l - 0.6) / 0.3)); for (let i = 2; i < sheet.v.length; i += 8) sheet.v[i] += m; sheet.box[2] += m; sheet.box[5] += m } // never through the table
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

// When the closing pack reaches each leaf, as a share of the closing.
export const pressed = (hang) => { const out = Array(6).fill(1); for (let i = 400; i >= 0; i--) pack(i / 400, hang).forEach((z, k) => { if (z < hang(k) - 0.004) out[k] = i / 400 }); return out }

/* ---------- the notes beside the leaves ---------- */
// a leaf's lower outer corner: the fold, at the foot
export const corner = ({ v }) => { const i = (COLUMNS / 2) * 8; return [v[i], v[i + 1], v[i + 2]] }
// They come when everything hangs still, one after another from the top, and each is gone
// again just before its own leaf is pressed down. out and gone count labels (0 to 6); the page lets
// them follow the scroll no faster than one can see (lab: PACE).
export const notes = (t, from, each, close, press) => ({ out: clamp((t - from) / each, 0, 6), gone: press.reduce((n, c) => n + clamp((t - mix(close[0], close[1], c) + 0.07) / 0.06), 0) })
// Where the page rests, they rest whole: no half-written number.
export const settled = ({ out, gone }) => ({ out: Math.round(out), gone: Math.ceil(gone - 1e-6) })
// list: [{ x, y, end }] from the first leaf to the last: the leaf's corner on the screen, where the line ends.
export function labels(list, { out, gone }) {
  let s = ""
  list.forEach(({ x, y, end }, k) => {
    const on = clamp(out - k) * (1 - clamp(gone - k)); if (on <= 0) return
    const line = smooth(on / 0.6), number = smooth((on - 0.4) / 0.6), n = (v) => v.toFixed(1), to = mix(x + 6, end, line)
    s += `<path d="M${n(x + 6)} ${n(y)}H${n(to)}" stroke="rgb(0 17 34 / .55)" fill="none"/>`
    if (number > 0) s += `<clipPath id="t${k}"><rect x="${n(end + 4)}" y="${n(y - 15)}" width="${n(58 * number)}" height="26"/></clipPath><text clip-path="url(#t${k})" x="${n(end + 10)}" y="${n(y + 5)}" fill="rgb(0 17 34)" font-size="16">${k * 2 + 1}<tspan dx="12" fill="rgb(0 17 34 / .55)">${k * 2 + 2}</tspan></text>`
  })
  return s
}
// The lowest point of the paper on the screen: the row of steps stays under it.
export function lowest(frame, H) {
  const m = frame.camera.vp; let low = 1e9
  for (const s of frame.sheets) for (let i = 0; i < s.v.length; i += 32) { const x = s.v[i], y = s.v[i + 1], z = s.v[i + 2], w = m[3] * x + m[7] * y + m[11] * z + m[15], Y = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w; if (Y < low) low = Y }
  let px = (1 - low) / 2 * H
  for (const q of frame.floor || []) px = Math.max(px, frame.camera.project(q)[1])
  return px
}

/* ---------- 4 and 5 · staples and book, built at the origin of a frame ---------- */
const SPINE = STRIP // the line the pages bend along lies at x = 0, the spine edge just left of it
export const leafAt = (z) => [0.5 - SPINE, 0, z]
export function bookLeaf(sheet, k, { staples, turn = 0, sink = 0, f = null }) {
  const held = (yy) => { let h = 0; STAPLES.forEach((sy, j) => { h = Math.max(h, smooth((staples * 4 - j - 0.8) / 0.2) * Math.exp(-(((yy - sy) / 0.3) ** 2))) }); return Math.max(h, smooth((staples - 0.7) / 0.3)) }
  const press = smooth(clamp((staples - 0.15) / 0.85)); sheet.centre = null
  boundLeaf(sheet, k, smoother(turn), { x: 0, press, sink, bound: staples >= 1 ? 1 : held, grip: [0.96, -0.55 + 0.25 * k], tilt: -0.34 * Math.sin(PI * turn) * (1 - 0.5 * turn) })
  return f ? moveInto(sheet, f) : sheet
}
// staples: 0 to 1, four of them, each coming down the axis in its own quarter.
const falling = (j, progress, high, sunk) => {
  const press = smooth(clamp((progress - 0.15) / 0.85)), q = clamp((progress * 4 - j) / 0.8)
  const rest = mix(0.0272, 0.0165, press) + 0.027 * (1 - smooth((progress * 4 - j - 0.8) / 0.2)) - 0.013 * sunk, h = high * (1 - q ** 1.35)
  return { q, h, z: rest + h }
}
export function stapleSet(progress, { f = null, high = 2.4, sunk = 0 } = {}) {
  const out = [], x = STAPLE_X - SPINE
  STAPLES.forEach((y, j) => {
    const { q, h, z } = falling(j, progress, high, sunk); if (q <= 0) return
    const air = smooth(h / 0.35) // against the light ground it is dark steel, on the red film bright
    if (!f) { out.push({ x, y, z, over: 0.05, air }); return }
    const m = f.m, p = f.point([x, y, z])
    out.push({ m: [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, p[0], p[1], p[2], 1], near: h < 0.1, air, x: p[0], y: p[1], z: p[2] })
  })
  return out
}

/* ---------- the way the staples will come ---------- */
// Red, 29 Dec: a dashed line that is going down, at the place of every staple and as wide
// as one: two hairlines each, the tracks of its two legs. They move with the scroll and only
// with it: run is how far they have come (world units, from the play's own time), so they
// stand when the page stands and go back up when it goes back. lo and hi: from where to where
// (numbers, or functions of a track's place along the spine); come: 0 to 1, how far they have
// come down; wide: 1 as wide as the real staple, more where it is too far off to be read.
// A staple takes its own track with it.
export function tracks({ lo, hi, come = 1, staples = 0, high = 2.4, f = null, x = 0, run = 0, wide = 1 }) {
  const out = [], X = STAPLE_X - SPINE + x, val = (v, y) => (typeof v === "function" ? v(X, y) : v), at = (q) => (f ? f.point(q) : q)
  STAPLES.forEach((y, j) => {
    const drawn = smooth((come * 1.3 - j * 0.1) / 1), down = falling(j, staples, high, 0); if (drawn <= 0 || down.q >= 1) return
    const a = val(lo, y), top = val(hi, y), b = staples > 0 && down.q > 0 ? Math.min(top, down.z) : top, foot = mix(top, a, drawn); if (b - foot < 0.004) return
    const h = STAPLE_LENGTH / 2 * wide
    out.push({ quad: [...at([X, y + h, foot]), ...at([X, y - h, foot]), ...at([X, y + h, b]), ...at([X, y - h, b])], ends: [foot, b], dash: { period: 0.15, on: 0.09, shift: run + j * 0.05 } })
  })
  return out
}

/* ---------- the poster's plan: cuts, folds, page numbers ---------- */
// Lines on the table, seen by the same camera as the paper.
const INK = "0 17 34", RED = "176 20 31"
// Which pages lie open while the leaves go over. A turning leaf sweeps the spread from right
// to left; what its edge has passed belongs to the next pair. cover: how much of page 1 is lit.
export function spread(turned, cover) {
  const lit = Array(12).fill(null), R = [0, 2, 4, 6], L = [null, 1, 3, 5]; let i = turned.findIndex((q) => q < 1); if (i < 0) i = 3
  if (i === 3) { lit[R[3]] = [0, 1]; lit[L[3]] = [0, 1]; return lit }
  const e = Math.cos(PI * smoother(turned[i])), first = i === 0 ? cover : 1
  lit[R[i]] = [0, Math.min(first, Math.max(e, 0))]; if (i || turned[0] > 0) lit[R[i + 1]] = [Math.max(e, 0), 1]
  lit[L[i + 1]] = [1 + Math.min(e, 0), 1]; if (i) lit[L[i]] = [0, 1 + Math.min(e, 0)]
  return lit
}
// lit: for each page, which part of its cell is lit, from its left edge to its right ([0, 1] all).
export function plan(cam, { ink = 1, extra = "", to = null, size = 0.2, reach = 3, half = 2, folds = 1, lit = null, pale = 0 } = {}) {
  const p = to || ((x, y) => cam.project([x, y, -0.018])), n = (v) => v.toFixed(1), pt = (x, y) => p(x, y).map(n).join(" ")
  const line = (x1, y1, x2, y2, a, dash) => (a > 0.01 ? `<path d="M${pt(x1, y1)}L${pt(x2, y2)}" stroke="rgb(${INK} / ${a.toFixed(2)})" fill="none"${dash ? ' stroke-dasharray="5 5"' : ""}/>` : "")
  const e = 0.012, r = reach - e, w = half - e, rolled = reach < 2.99 || half < 1.99, inner = 0.8 * ink * clamp((r - 1.15) / 0.15), place = (i) => [-1.5 + (i % 4), 2 - 2 * Math.floor(i / 4)]
  let out = "", over = ""
  // the pages lying open in the brochure
  if (lit) lit.forEach((f, i) => { if (!f || f[1] - f[0] < 0.004) return; const [x, y] = place(i), l = Math.max(-w, x - 0.5 + f[0]), q = Math.min(w, x - 0.5 + f[1]), t = Math.min(r, y + 1), d = Math.max(-r, y - 1); if (q <= l || t <= d) return; const shape = `M${pt(l, t)}L${pt(q, t)}L${pt(q, d)}L${pt(l, d)}Z`; out += `<path d="${shape}" fill="rgb(${RED})"/>`; over += `<clipPath id="lit${i}"><path d="${shape}"/></clipPath>` })
  out += over + line(-w, r, w, r, 0.8 * ink) + line(-w, -r, w, -r, 0.8 * ink) + line(-w, r, -w, -r, 0.8 * ink) + line(w, r, w, -r, 0.8 * ink)
  out += line(-w, 1, w, 1, inner) + line(-w, -1, w, -1, inner) + line(0, r, 0, -r, 0.8 * ink)
  // folds: how much of the middle row's fold lines is left; under the open brochure they would run along its edges
  if (w > 1.05) for (const x of [-1, 1]) { if (r > 1.01) out += line(x, r, x, 1, 0.5 * ink, true) + line(x, -1, x, -r, 0.5 * ink, true); if (folds > 0.01) { const m = Math.min(1, r) * folds; out += line(x, m, x, -m, 0.5 * ink, true) } }
  if (rolled) out += `<clipPath id="row"><path d="M${pt(-w, r)}L${pt(w, r)}L${pt(w, -r)}L${pt(-w, -r)}Z"/></clipPath><g clip-path="url(#row)">`
  for (let i = 0; i < 12; i++) {
    const [x, y] = place(i), o = p(x, y), a = p(x + 0.1, y), b = p(x, y - 0.1), s = 0.1, f = (v) => (v * s).toFixed(4)
    if (Math.abs(y) - 0.2 > r || Math.abs(x) - 0.2 > w) continue
    const text = (fill) => `<text transform="matrix(${f(a[0] - o[0])} ${f(a[1] - o[1])} ${f(b[0] - o[0])} ${f(b[1] - o[1])} ${n(o[0])} ${n(o[1])})" text-anchor="middle" dy=".34em" font-size="${(size * 100).toFixed(1)}" fill="${fill}">${i + 1}</text>`
    out += text(`rgb(${INK} / ${(mix(1, 0.45, pale) * ink).toFixed(2)})`); if (lit?.[i] && lit[i][1] - lit[i][0] > 0.004) out += `<g clip-path="url(#lit${i})">${text("rgb(236 236 236)")}</g>`
  }
  if (rolled) out += "</g>"
  return out + extra
}
