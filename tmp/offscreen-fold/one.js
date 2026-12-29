// One · The plan is the floor. The whole poster lies there; the view goes in to the figure,
// the knife goes through it, the view draws back and leans over, and the sheets rise one by
// one from their places in the plan. The brochure comes down on its own cell and opens on
// the two cells it came from, 6 and 7.
import { STRIP, clamp, mix, smooth, span, newSheet } from "./model.js"
import { camera } from "./gl.js"
import { FOV, opening, fitted, cuts, lying, flow, hanging, hangingLeaf, pack, pressed, leafAt, bookLeaf, stapleSet, tracks, plan, spread, notes, labels, corner } from "./parts.js"

export const title = "图纸上升起", screens = 10.2
export const steps = ["Cut 裁", "Fold 折", "Stack 叠", "Staple 订", "Open 翻"]
const nets = Array.from({ length: 6 }, newSheet)
const K = { near: [0.1, 0.8], tip: [0.9, 1.86], pull: [1.26, 2.2], ribs: [2.1, 2.54], calm: [2.48, 2.74], lean: [2.55, 3.45], first: 2.75, every: 0.33, long: 1.0, notes: [5.5, 0.09], close: [6.38, 6.86], near2: [6.46, 7.02], staple: [7.08, 7.9], back: [7.82, 8.42], turn: [[8.3, 0.4], [8.76, 0.4], [9.22, 0.4]], last: [9.66, 10.12] }
const START = [5, 4, 3, 2, 1, 0].map((n) => K.first + n * K.every) // the last sheet goes first: the cover has to end on top
// The tower stands over sheet D's own place: D has to go round it to get on top. B, from the
// far row, comes round on the open side, where one can see it fold.
const AROUND = [[-0.45, 0.35], [1.5, -0.1, 0.6], [-0.75, 0], [1.75, -0.55, 0.55], [-0.3, -0.2], [0.35, -0.1]]
export const RUN = 2.4 // how far the dashes go in one screen of the play: about a third of the scroll itself
const hang = (k) => 1.05 + (5 - k) * 0.48, PRESS = pressed(hang)
// the same moments in every way: whoever changes over stays where they are in the play
export const marks = [0, K.tip[0], K.pull[1], K.first, K.notes[0], K.close[0], K.staple[0], ...K.turn.map(([a]) => a), screens]
export const notesAt = (p) => notes(p * screens, K.notes[0], K.notes[1], K.close, PRESS)

export function at(p, { W, stage, top, wind = 0, tags = notesAt(p), axis = "before" }) {
  const t = p * screens, aspect = W / stage, fit = (h, w) => Math.max(h, w / aspect), slim = aspect < 1.1
  const o = opening(t, fit(6.9, 4.7), K), cut = cuts({ tip: o.blade, ribs: span(t, ...K.ribs, smooth), calm: span(t, ...K.calm) })
  const c = clamp((t - K.close[0]) / (K.close[1] - K.close[0])), zs = pack(c, hang), staples = clamp((t - K.staple[0]) / (K.staple[1] - K.staple[0]))
  const l = START.map((s) => clamp((t - s) / K.long)), x = STRIP * (1 - smooth(c)) // hanging, the leaves stand exactly over cell 7
  const turned = K.turn.map(([a, b]) => clamp((t - a) / b)), sink = smooth(turned[0] / 0.4)
  for (let k = 0; k < 6; k++) {
    if (l[k] <= 0) lying(nets[k], k, cut)
    else if (l[k] < 1) flow(nets[k], k, l[k], { at: [leafAt(0)[0] + x, 0, hang(k)], q: hanging(k) }, { cut, wind, above: k < 2 ? 0.4 : 0.6, bank: 0.26, side: slim && k === 3 ? [0.3, -2.7, 0.5] : AROUND[k] })
    else if (staples <= 0) hangingLeaf(nets[k], k, zs[k], { since: (t - START[k] - K.long) / 0.3, c, wind, x })
    else bookLeaf(nets[k], k, { staples, turn: turned[k] || 0, sink })
  }
  // For the staples the plan rolls in to the row the brochure lies on. Then it is all there
  // again: page after page is turned, and in the plan one sees where each of them was. Last it
  // rolls in once more, on an upright screen all the way, and the brochure has the picture.
  const last = span(t, ...K.last), roll = Math.max(span(t, 6.5, 7.05) * (1 - span(t, 7.86, 8.4)), last), reach = mix(3, 1, roll), half = slim ? mix(2, 1, last) : 2
  // At every lean the view holds the whole plan and as much of the tower as there is to be,
  // so nothing runs off the stage; the opening only goes in from there and comes back.
  const lean = span(t, ...K.lean), near = span(t, ...K.near2), drift = clamp((t - 3.4) / 2.95), back = span(t, ...K.back), log = Math.log, upright = (1 - back) * lean
  const tilt = 0.98 * upright, yaw = ((slim ? -0.3 : -0.5) + 0.12 * drift) * upright, box = { W, stage, top }, edge = slim ? 20 : 87
  const grown = span(t, 3.0, 4.9, smooth), head = mix(mix(0.1, 1.9, lean), hang(0) + 0.62, span(t, 3.3, 4.7, smooth)) - 0.24 * span(t, 5.1, 5.55, smooth)
  const high = fitted([[-2, 3, 0], [2, 3, 0], [2, -3, 0], [-2, -3, 0], [0, 1, head * lean], [1, 1, head * lean], [1, -1, head * lean]], box, { tilt, yaw, side: edge, above: mix(44, 22, lean), below: mix(44, 18, lean) })
  const air = (whole, row) => mix(row, whole, (reach - 1) / 2) // free room above and below: little for the whole plan, more for the row, whose pages stand up
  const row = fitted([[-half, reach, 0], [half, reach, 0], [half, -reach, 0], [-half, -reach, 0]], box, { tilt, yaw, side: slim ? mix(20, W < 700 ? 22 : 87, last) : mix(180, 40, back), above: air(26, mix(slim ? 90 : 70, 0.13 * stage, back)), below: air(24, mix(60, 0.13 * stage, back)) })
  const zoom = o.focus
  const cam = camera({ target: zoom > 0 ? [high.target[0] * (1 - zoom), mix(high.target[1], -0.235, zoom), high.target[2] * (1 - zoom)] : high.target.map((v, i) => mix(v, row.target[i], near)), height: Math.exp(mix(mix(log(high.height), log(row.height), near), log(1.42), zoom)), tilt, yaw, fov: FOV })
  const open = turned.slice(0, 3), cover = span(t, 7.95, 8.28)
  const under = o.drawn > 0.5 ? plan(cam, { reach, half, folds: 1 - span(t, K.turn[0][0] - 0.1, K.turn[0][0] + 0.35), lit: cover > 0 ? spread(open, cover).map((v, i) => (i === 5 || i === 6 ? null : v)) : null, pale: cover }) : ""
  // The notes, on the corners of the leaves themselves; the numbers stand on bare ground,
  // clear of the plan's own edge.
  const right = Math.max(...[0, 5].map((k) => cam.project([1, -1, hang(k)])[0])), low = cam.project([1, -1, hang(5)])[1] + 14, u = cam.project([2, 3, 0]), v = cam.project([2, -3, 0]), rim = low > u[1] && low < v[1] ? mix(u[0], v[0], (low - u[1]) / (v[1] - u[1])) : 0
  const stop = Math.min(W - 58, Math.max(right + (slim ? 34 : 88), rim + 2))
  const ink = tags.out > 0 ? labels(nets.map((s) => { const q = cam.project(corner(s)); return { x: q[0], y: q[1], end: stop } }), tags) : ""
  // The tracks of the staples. Always there: they come down when the first leaf is on its way,
  // and the sheets thread themselves on. Or only before the staples: down through the open
  // stack the moment it starts to close.
  const come = axis === "always" ? (t - 3.3) / 0.6 : axis === "before" ? (t - K.close[0]) / 0.32 : 0
  const wires = come > 0 && staples < 1 ? tracks({ lo: 0, hi: mix(mix(1.6, hang(0) + 0.34, grown), 2.24, smooth(c)), come: clamp(come), staples, high: 2.2, x, run: t * RUN, wide: mix(1.6, 1, near) }) : []
  return {
    sheets: nets, camera: cam, wires, under, ink, light: { shade: mix(1, 0.72, lean * (1 - near)) }, floor: under ? [[-half, -reach, 0], [half, -reach, 0]] : [],
    staples: stapleSet(staples, { high: 2.2, sunk: span(t, K.turn[0][0] + 0.2, K.turn[0][0] + 0.28) }),
    step: t < K.tip[0] ? -1 : t < START[5] ? 0 : t < START[0] + 0.8 ? 1 : t < K.staple[0] ? 2 : t < K.turn[0][0] ? 3 : 4,
  }
}
