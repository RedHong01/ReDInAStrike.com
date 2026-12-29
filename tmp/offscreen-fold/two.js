// Two · The plan keeps its place on the left, flat and legible, the way it is in the article;
// the brochure comes together on the right. Every sheet crosses the page once, folds on the
// way and takes its place. In the end the drawing and the thing lie side by side, equally
// high, and what is open in the one is lit in the other.
import { STRIP, clamp, mix, smooth, span, newSheet, quat, frame } from "./model.js"
import { camera } from "./gl.js"
import { FOV, opening, cuts, lying, flow, hanging, hangingLeaf, pack, pressed, leafAt, bookLeaf, stapleSet, tracks, plan, spread, notes, labels, corner } from "./parts.js"

export const title = "左图右轴", screens = 9.62
export const steps = ["Cut 裁", "Fold 折", "Stack 叠", "Staple 订", "Open 翻"]
const nets = Array.from({ length: 6 }, newSheet)
const K = { near: [0.1, 0.8], tip: [0.9, 1.86], pull: [1.26, 2.2], ribs: [2.1, 2.54], calm: [2.48, 2.74], aside: [2.5, 3.2], first: 2.75, every: 0.33, long: 1.05, notes: [5.55, 0.09], close: [6.43, 6.9], staple: [6.94, 7.76], face: [7.64, 8.16], turn: [[8.0, 0.4], [8.46, 0.4], [8.92, 0.4]], rest: [9.2, 9.56] }
const START = [5, 4, 3, 2, 1, 0].map((n) => K.first + n * K.every)
// the lower rows go up and over, so that every sheet crosses the middle of the page
const OVER = [[0, -1.15], [0, -0.9], [0, 0.2], [0, 0.2], [0, 0.9], [0, 0.9]]
export const RUN = 1.7
const hang = (k) => 0.3 + (5 - k) * 0.52, PRESS = pressed(hang)
const axisAt = (t) => quat.mul(quat.axis(1, 0, 0, -0.96), quat.axis(0, 0, 1, 0.48 - 0.12 * clamp((t - 3.25) / 3))) // the leaves seen from the side, as an exploded drawing shows them; it turns on a little
// the same moments in every way: whoever changes over stays where they are in the play
export const marks = [0, K.tip[0], K.pull[1], K.first, K.notes[0], K.close[0], K.staple[0], ...K.turn.map(([a]) => a), screens]
export const notesAt = (p) => notes(p * screens, K.notes[0], K.notes[1], K.close, PRESS)

export function at(p, { W, stage, wind = 0, tags = notesAt(p), axis = "before" }) {
  const t = p * screens, aspect = W / stage, wide = aspect > 1.15, pad = !wide && aspect > 0.72, fit = (h, w) => Math.max(h, w / aspect), o = opening(t, fit(6.9, 4.7), K)
  const aside = span(t, ...K.aside), full = wide ? fit(6.9, 11.8) : pad ? fit(10.4, 9) : fit(12.6, 5), height = Math.exp(mix(Math.log(o.height), Math.log(full), aside)), half = height / 2 * aspect, rim = 87 * height / stage
  // Wide: the plan begins on the left edge of the text, the brochure has the right half. On
  // an upright screen the plan is above it; on a tablet both reach past the middle.
  const shift = wide || pad ? half - rim - 2 : 0, drop = wide ? 0 : -(full / 2 - 3.42)
  const cam = camera({ target: [shift * aside, mix(o.y, drop, aside), 0], height, fov: FOV })
  const eye = cam.dist, near = (s) => eye * (1 - 1 / s), cx = shift, cy = drop
  const spot = (x, y, s) => [cx + x / s, cy + y / s, near(s)] // seen at (x, y) from the middle of the stage, s times as large
  const X = wide ? half / 2 : pad ? half - rim - 2.1 : 0, Y = wide ? 0 : -full / 2 + 3.05
  const big = wide ? 1.55 : 1.4, close = wide ? 2.15 : 1.75
  // the open brochure: as high as the plan beside it, and flush with the right edge of the text
  // (while its pages stand up it keeps a little smaller: they need the room above and below)
  const last = mix(0.87, 1, span(t, ...K.rest)) * (wide ? Math.min(3, (2 * half - 2 * rim - 4.7) / 2) : pad ? Math.min(2.5, half - rim - 1.2) : Math.min(2.2, half * 1.75 / 2.1)), lastX = wide || pad ? half - rim - last : 0
  const face = span(t, ...K.face), opened = span(t, K.turn[0][0], K.turn[0][0] + 0.4), turned = K.turn.map(([a, b]) => clamp((t - a) / b)), sink = smooth(turned[0] / 0.4)
  const c = clamp((t - K.close[0]) / (K.close[1] - K.close[0])), zs = pack(c, hang), staples = clamp((t - K.staple[0]) / (K.staple[1] - K.staple[0]))
  const s = mix(mix(big, close, smooth(c)), last, face), low = mix(wide ? 1.36 : 1.5, 0.35, smooth(c)), at0 = spot(mix(X - (wide ? 0.62 : 0.42) * mix(big, close, smooth(c)), lastX - 0.46 * (1 - opened) * s, face), Y - low * s * (1 - face), s) // closing, it comes nearer: the staples are small
  const AXIS = quat.mul(quat.axis(0, 1, 0, -Math.atan((at0[0] - cx) / (eye - at0[2]))), axisAt(t)), F = frame(at0, quat.slerp(AXIS, quat.id, face)) // upright, wherever on the page it stands
  const l = START.map((v) => clamp((t - v) / K.long)), cut = cuts({ tip: o.blade, ribs: span(t, ...K.ribs, smooth), calm: span(t, ...K.calm) }), x = STRIP * (1 - smooth(c))
  for (let k = 0; k < 6; k++) {
    if (l[k] <= 0) lying(nets[k], k, cut)
    else if (l[k] < 1) flow(nets[k], k, l[k], { at: F.point([leafAt(0)[0] + x, 0, hang(k)]), up: [F.m[2], F.m[5], F.m[8]], q: quat.mul(AXIS, hanging(k)) }, { cut, wind, above: 0.6, bank: 0.34, fold: [0.2, 0.8], side: wide ? OVER[k] : [0, 0] })
    else if (staples <= 0) hangingLeaf(nets[k], k, zs[k], { since: (t - START[k] - K.long) / 0.3, c, wind, f: F, x })
    else bookLeaf(nets[k], k, { staples, turn: turned[k] || 0, sink, f: F })
  }
  const right = Math.max(...[0, 5].map((k) => cam.project(F.point([1, -1, hang(k)]))[0])), stop = Math.min(W - (wide ? 141 : 62), right + (wide ? 74 : 40)) // the numbers end on the right edge of the text
  const ink = tags.out > 0 ? labels(nets.map((net) => { const q = cam.project(corner(net)); return { x: q[0], y: q[1], end: stop } }), tags) : ""
  // The tracks of the staples: from the upper edge of the plan down to its lower edge.
  const d = [F.m[2], F.m[5], F.m[8]], level = (v) => (u, y) => { const q = F.point([u, y, 0]), h = q[1] - cy; return (v * (eye - q[2]) - h * eye) / (d[1] * eye + v * d[2]) }, q = smooth(c)
  const come = axis === "always" ? (t - 3.22) / 0.5 : axis === "before" ? (t - K.close[0]) / 0.3 : 0, up = wide ? level(3 - cy) : () => hang(0) + 0.5, foot = wide ? level(-3 - cy) : () => 0
  const wires = come > 0 && staples < 1 ? tracks({ lo: (u, y) => mix(Math.min(hang(5) - 0.12, foot(u, y)), 0, q), hi: (u, y) => mix(up(u, y), 1.94, q), come: clamp(come), staples, high: 1.9, f: F, x, run: t * RUN }) : []
  const cover = span(t, 7.74, 8.0), under = o.drawn > 0.5 ? plan(cam, { lit: cover > 0 ? spread(turned.slice(0, 3), cover) : null, pale: cover }) : ""
  return {
    sheets: nets, camera: cam, wires, under, ink, light: { shade: mix(1, 0.8, aside) }, floor: under ? [[-2, -3, 0], [2, -3, 0]] : [],
    tables: [{ z: 0, dense: 1 - face }, { z: at0[2], dense: smooth((face - 0.25) / 0.75), fade: wide ? [at0[0] - 2.2, at0[0] - 1.3] : undefined }],
    staples: stapleSet(staples, { f: F, high: 1.9, sunk: span(t, K.turn[0][0] + 0.18, K.turn[0][0] + 0.26) }),
    step: t < K.tip[0] ? -1 : t < START[5] ? 0 : t < START[0] + 0.8 ? 1 : t < K.staple[0] ? 2 : t < K.turn[0][0] ? 3 : 4,
  }
}
