// Three · Down the page. The poster moves up as the page would; its sheets leave it in
// reading order, row by row, and gather one under the other on the way down. The plan goes
// up with the poster and stays on as a page map in the corner: what is open in the brochure
// is lit in it.
import { STRIP, clamp, mix, smooth, span, newSheet, quat, frame } from "./model.js"
import { camera } from "./gl.js"
import { FOV, opening, cuts, lying, flow, hanging, hangingLeaf, pack, pressed, leafAt, bookLeaf, stapleSet, tracks, plan, spread, notes, labels, corner } from "./parts.js"

export const title = "顺页而下", screens = 9.02
export const steps = ["Cut 裁", "Fold 折", "Stack 叠", "Staple 订", "Open 翻"]
const nets = Array.from({ length: 6 }, newSheet)
const K = { near: [0.1, 0.8], tip: [0.9, 1.75], pull: [1.2, 2.05], ribs: [1.95, 2.36], calm: [2.3, 2.54], ride: [2.98, 4.95], first: 2.55, every: 0.25, long: 1.0, mini: [4.25, 4.72], notes: [5.0, 0.09], close: [5.88, 6.34], staple: [6.38, 7.2], face: [7.1, 7.56], turn: [[7.42, 0.4], [7.88, 0.4], [8.34, 0.4]], rest: [8.62, 8.96] }
const START = [0, 1, 2, 3, 4, 5].map((n) => K.first + n * K.every) // the first sheet goes first: read downwards, the pages are in order
export const RUN = 1.7
const hang = (k) => (5 - k) * 0.5, PRESS = pressed(hang)
const axisAt = (t) => quat.mul(quat.axis(1, 0, 0, -1.0), quat.axis(0, 0, 1, 0.5 - 0.12 * clamp((t - 3.05) / 2.6)))
// the same moments in every way: whoever changes over stays where they are in the play
export const marks = [0, K.tip[0], K.pull[1], K.first, K.notes[0], K.close[0], K.staple[0], ...K.turn.map(([a]) => a), screens]
export const notesAt = (p) => notes(p * screens, K.notes[0], K.notes[1], K.close, PRESS)

export function at(p, { W, stage, top, wind = 0, tags = notesAt(p), axis = "before" }) {
  const t = p * screens, aspect = W / stage, fit = (h, w) => Math.max(h, w / aspect), slim = aspect < 1, full = fit(6.9, 4.7), px = stage / full, o = opening(t, full, K), edge = W < 700 ? 18 : 87
  // the page goes by at an even pace, soft at both ends
  const [a, b] = K.ride, e = 0.2, go = (v) => { v = clamp(v, a - e, b + e); return v < a + e ? (v - a + e) ** 2 / (4 * e) : v > b - e ? (b - a) - (b + e - v) ** 2 / (4 * e) : v - a }
  const RIDE = full * 0.93, down = go(t) / (b - a) * RIDE, cam = camera({ target: [0, o.y - down, 0], height: o.height, fov: FOV }), eye = cam.dist
  const near = (s) => eye * (1 - 1 / s), here = -down
  const face = span(t, ...K.face), turned = K.turn.map(([a, b]) => clamp((t - a) / b)), sink = smooth(turned[0] / 0.4), c = clamp((t - K.close[0]) / (K.close[1] - K.close[0])), zs = pack(c, hang), staples = clamp((t - K.staple[0]) / (K.staple[1] - K.staple[0]))
  // the page map, and under it the open brochure: on a slim screen as wide as the text, in the middle of what is left
  const small = W < 700 ? Math.min(24, stage / 19) : slim ? 27 : 29, map = 22 + 6 * small, last = slim ? mix(Math.min((W - 2 * edge) / 2, (stage - map - 34) / 2.52), Math.min((W - 2 * edge) / 2, (stage - map - 34) / 2), span(t, ...K.rest)) / px : Math.min(2.45, full * 0.43), rest = slim ? -(map / 2) / px : 0
  const big = slim ? Math.min(1.6, W / px / 4.25) : 1.6, s = mix(mix(big, slim ? big * 1.3 : 2.15, smooth(c)), last, face) // closing, it comes nearer: the staples are small
  // The place of the last leaf, as seen on the page: it comes up with the page, too. On a slim screen to the left of the middle, so that the numbers have room.
  const foot = mix(-2.05 * full / 6.9 - (RIDE - down) * (slim ? 0.36 : 0.33), -0.5 * big, smooth(c)), left = slim ? -0.6 : 0
  const AXIS = axisAt(t), F = frame([left * (1 - face) / s, here + mix(foot, rest, face) / s, near(s)], quat.slerp(AXIS, quat.id, face)), across = [F.m[0], F.m[3], F.m[6]]
  const l = START.map((v) => clamp((t - v) / K.long)), cut = cuts({ tip: o.blade, ribs: span(t, ...K.ribs, smooth), calm: span(t, ...K.calm) })
  for (let k = 0; k < 6; k++) {
    const from = k % 2 ? (slim ? 1.05 : 1.4) : -(slim ? 1.38 : 1.4) // the right column comes in from the right, the left one from the left
    if (l[k] <= 0) lying(nets[k], k, cut)
    else if (l[k] < 1) flow(nets[k], k, l[k], { at: F.point(leafAt(hang(k))), up: [F.m[2], F.m[5], F.m[8]], q: quat.mul(AXIS, hanging(k)) }, { cut, wind, above: k % 2 ? 0 : k === 4 ? 0.47 : slim ? 0.3 : 0.38, slide: across.map((v) => v * from), bank: 0.3, reach: 0.74, side: [from * (slim ? (k === 4 ? 0.32 : 0.1) : 0.45), k === 4 ? (slim ? 1.0 : 1.62) : k === 5 ? 1.0 : k > 1 ? (slim ? 0 : 0.4) : 0], fold: slim ? (k === 4 ? [0.05, 0.46] : [0.12, 0.62]) : [0.16, 0.7] })
    else if (staples <= 0) hangingLeaf(nets[k], k, zs[k], { since: (t - START[k] - K.long) / 0.3, c, wind, f: F })
    else bookLeaf(nets[k], k, { staples, turn: turned[k] || 0, sink, f: F })
  }
  // The plan rides up with the page, then folds into the page map under the bar.
  const m = span(t, ...K.mini), cover = span(t, 7.14, 7.42)
  const to = m > 0 ? (x, y) => { const c0 = cam.project([0, 0, -0.018]), sc = mix(cam.px, small, m), cx = mix(c0[0], edge + 2 * small, m), cy = mix(Math.max(c0[1], top - 3 * cam.px), top + 22 + 3 * small, m); return [cx + x * sc, cy - y * sc] } : null
  const under = o.drawn > 0.5 ? plan(cam, { to, size: mix(0.2, Math.max(0.42, 10.5 / small), m), lit: cover > 0 ? spread(turned.slice(0, 3), cover) : null, pale: cover }) : ""
  const right = Math.max(...[0, 5].map((k) => cam.project(F.point([1 - STRIP, -1, hang(k)]))[0])), stop = Math.min(W - (slim ? edge + 46 : 62), right + (slim ? 34 : 88))
  const ink = tags.out > 0 ? labels(nets.map((net) => { const q = cam.project(corner(net)); return { x: q[0], y: q[1], end: stop } }), tags) : ""
  // The tracks of the staples. Always there: they come when the first leaf does.
  const q = smooth(c), come = axis === "always" ? (t - 3.3) / 0.5 : axis === "before" ? (t - K.close[0]) / 0.3 : 0, d = [F.m[2], F.m[5], F.m[8]]
  const level = (v) => (u, y) => { const g = F.point([u, y, 0]), r = g[1] - here; return (v * (eye - g[2]) - r * eye) / (d[1] * eye + v * d[2]) } // where on a track the lower edge of the stage is
  const wires = come > 0 && staples < 1 ? tracks({ lo: (u, y) => Math.max(mix(-0.3, 0, q), level(-full * 0.485)(u, y)), hi: mix(hang(0) + 0.42, 1.94, q), come: clamp(come), staples, high: 1.9, f: F, run: t * RUN }) : []
  return {
    sheets: nets, camera: cam, wires, under, ink, light: { shade: mix(1, 0.8, span(t, 2.55, 3.15)) },
    tables: [{ z: 0, dense: 1 - face }, { z: F.at[2], dense: smooth((face - 0.25) / 0.75) }],
    staples: stapleSet(staples, { f: F, high: 1.9, sunk: span(t, K.turn[0][0] + 0.16, K.turn[0][0] + 0.23) }),
    step: t < K.tip[0] ? -1 : t < START[0] ? 0 : t < START[5] + 0.7 ? 1 : t < K.staple[0] ? 2 : t < K.turn[0][0] ? 3 : 4,
  }
}
