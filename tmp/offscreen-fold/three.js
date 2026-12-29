// Three · One line all the way. Scrolling is the knife: the cut that goes through the
// figure runs on down the page. The poster moves up as the page would; its sheets leave it
// in reading order, row by row, and slide onto the line one under the other. The line draws
// them together, and in the end it is the gutter of the brochure. The plan goes up with the
// poster and stays on as a small page map in the corner.
import { clamp, mix, smooth, span, newSheet, quat, frame } from "./model.js"
import { camera } from "./gl.js"
import { FIGURE, FOV, cuts, lying, flow, hanging, hangingLeaf, pack, leafAt, bookLeaf, stapleSet, plan } from "./parts.js"

export const title = "一刀到底", screens = 5.45
export const steps = ["Cut 裁", "Fold 折", "Stack 叠", "Staple 订", "Open 翻"]
const nets = Array.from({ length: 6 }, newSheet)
const K = { tip: [0.06, 0.95], pull: [0.38, 1.25], ribs: [0.9, 1.25], calm: [1.2, 1.5], ride: [1.22, 3.47], first: 1.3, every: 0.25, long: 1.0, close: [3.98, 4.43], staple: [4.43, 4.77], face: [4.67, 5.12], turn: [[4.79, 0.32], [4.97, 0.27], [5.1, 0.26]], mini: [2.95, 3.4] }
const START = [0, 1, 2, 3, 4, 5].map((n) => K.first + n * K.every) // the first sheet goes first: read down the line, the pages are in order
const GAP = 0.5, hang = (k) => (5 - k) * GAP
const axisAt = (t) => quat.mul(quat.axis(1, 0, 0, -1.0), quat.axis(0, 0, 1, 0.5 - 0.12 * clamp((t - 1.8) / 2.2)))

export function at(p, { W, stage, top, wind = 0 }) {
  const t = p * screens, aspect = W / stage, fit = (h, w) => Math.max(h, w / aspect), slim = aspect < 1
  const pull = span(t, ...K.pull), full = fit(6.9, 4.7), height = Math.exp(mix(Math.log(1.42), Math.log(full), pull)), px = stage / full
  // the page goes by at an even pace, soft at both ends
  const [a, b] = K.ride, e = 0.2, go = (v) => { v = clamp(v, a - e, b + e); return v < a + e ? (v - a + e) ** 2 / (4 * e) : v > b - e ? (b - a) - (b + e - v) ** 2 / (4 * e) : v - a }
  const RIDE = full * 0.93, down = go(t) / (b - a) * RIDE, cam = camera({ target: [0, FIGURE * (1 - pull) - down, 0], height, fov: FOV }), eye = cam.dist
  const near = (s) => eye * (1 - 1 / s), here = -down
  const face = span(t, ...K.face), c = clamp((t - K.close[0]) / (K.close[1] - K.close[0])), zs = pack(c, hang), staples = clamp((t - K.staple[0]) / (K.staple[1] - K.staple[0]))
  const big = slim ? Math.min(1.7, W / px / 4.3) : 1.7, small = W < 700 ? 15 : slim ? 20 : 29, last = Math.min(2.45, 0.92 * W / px / 2, slim ? (stage / 2 - 26 - 6 * small - 16) / px : full * 0.43), s = mix(big, last, face)
  // The place of the last leaf, as seen on the page: it comes up with the page, too.
  const foot = mix(-2.4 * full / 6.9 - (RIDE - down) * 0.55, -0.5 * big, smooth(c))
  const AXIS = axisAt(t), F = frame([0, here + foot * (1 - face) / s, near(s)], quat.slerp(AXIS, quat.id, face)), across = [F.m[0], F.m[3], F.m[6]]
  const l = START.map((v) => clamp((t - v) / K.long)), tipOnPage = here - full * mix(0.2, 0.5, smooth((t - 1.0) / 0.8)) - full * 0.12
  const blade = mix(0.55, -3.5, clamp((t - K.tip[0]) / (K.tip[1] - K.tip[0]))), cut = cuts({ tip: blade, ribs: span(t, ...K.ribs, smooth), calm: span(t, ...K.calm) })
  for (let k = 0; k < 6; k++) {
    const from = (k % 2 ? 1 : -1) * (slim ? 1.3 : 1.4) // the right column comes in from the right, the left one from the left
    if (l[k] <= 0) lying(nets[k], k, cut)
    else if (l[k] < 1) flow(nets[k], k, l[k], { at: F.point(leafAt(hang(k))), up: [F.m[2], F.m[5], F.m[8]], q: quat.mul(AXIS, hanging(k)) }, { cut, wind, above: 0, slide: across.map((v) => v * from), bank: 0.3, reach: 0.74, side: [from * (slim ? 0.1 : 0.45), 0], fold: slim ? [0.12, 0.62] : [0.16, 0.7] })
    else if (staples <= 0) hangingLeaf(nets[k], k, zs[k], { since: (t - START[k] - K.long) / 0.3, c, wind, f: F })
    else { const v = K.turn[k]; bookLeaf(nets[k], k, { staples, turn: v ? clamp((t - v[0]) / v[1]) : 0, f: F }) }
  }
  // The line: under the poster it is the cut; below it, it goes on down the page.
  const n = (v) => v.toFixed(1)
  let line = ""
  if (blade <= -3 && tipOnPage < -3) { const q = cam.project([0, -3, -0.018]), r = cam.project([0, tipOnPage, -0.018]); line = `<path d="M${n(q[0])} ${n(Math.max(q[1], top - 40))}V${n(r[1])}" stroke="rgb(0 17 34 / .8)" fill="none"/>` }
  // and it goes through every leaf that hangs on it
  const on = l.map((v) => v > 0.8), first = on.indexOf(true), final = on.lastIndexOf(true)
  const wires = first >= 0 && staples <= 0 ? [{ a: F.point([0, 0, zs[final] - 0.5 * (1 - c)]), b: F.point([0, 0, zs[first] + 0.5 * (1 - c)]) }] : []
  // The plan rides up with the page, then folds into a small map under the bar.
  const m = span(t, ...K.mini), end = span(t, K.turn[2][0], K.turn[2][0] + 0.35), edge = W < 700 ? 18 : 87
  const to = m > 0 ? (x, y) => { const c0 = cam.project([0, 0, -0.018]), sc = mix(cam.px, small, m), cx = mix(c0[0], edge + 2 * small, m), cy = mix(Math.max(c0[1], top - 3 * cam.px), top + 26 + 3 * small, m); return [cx + x * sc, cy - y * sc] } : null
  const hot = (i) => 1 - end * (i === 5 || i === 6 ? 0 : 1)
  const under = pull > 0.5 ? plan(cam, { to, hot, extra: line, size: mix(0.2, 0.42, m) }) : ""
  let ink = ""
  for (let k = 0; k < 6; k++) {
    const on = smooth((l[k] - 0.86) / 0.14) * (1 - span(t, K.close[0] - 0.1, K.close[0] + 0.05)); if (on <= 0) continue
    const q = cam.project(F.point([0.98, -0.5, hang(k)])), x1 = Math.min(W - 58, cam.project(F.point([0.98, -0.5, 0]))[0] + 96), x = mix(q[0] + 8, x1, on)
    if (x1 > q[0] + 14) ink += `<path d="M${n(q[0] + 8)} ${n(q[1])}H${n(x)}" stroke="rgb(0 17 34 / .55)" fill="none"/>`
    ink += `<text x="${n(Math.max(x1, q[0] + 4) + 10)}" y="${n(q[1] + 5)}" opacity="${smooth((on - 0.55) / 0.45).toFixed(2)}" fill="rgb(0 17 34)" font-size="16">${k * 2 + 1}<tspan dx="12" fill="rgb(0 17 34 / .55)">${k * 2 + 2}</tspan></text>`
  }
  return {
    sheets: nets, camera: cam, wires, under, ink, light: { shade: mix(1, 0.8, span(t, 1.3, 1.9)) },
    tables: [{ z: 0 }, { z: F.at[2], dense: smooth((face - 0.25) / 0.75) }],
    staples: stapleSet(staples, { f: F, high: 1.9, sunk: span(t, K.turn[0][0] + 0.16, K.turn[0][0] + 0.23) }),
    step: t < START[0] ? 0 : t < START[5] + 0.7 ? 1 : t < K.staple[0] ? 2 : t < K.turn[0][0] ? 3 : 4,
  }
}
