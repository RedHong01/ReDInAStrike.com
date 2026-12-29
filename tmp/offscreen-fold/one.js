// One · The plan is the floor. The camera leaves the figure, leans over, and the sheets
// rise one by one from their places in the plan and gather on the line of the first cut.
// The brochure comes down on the same line and opens on its own two cells, 6 and 7.
import { clamp, mix, smooth, span, newSheet } from "./model.js"
import { camera } from "./gl.js"
import { FIGURE, FOV, cuts, lying, flow, hanging, hangingLeaf, pack, leafAt, bookLeaf, stapleSet, plan } from "./parts.js"

export const title = "图纸上升起", screens = 6.45, column = true
export const steps = ["Cut 裁", "Fold 折", "Stack 叠", "Staple 订", "Open 翻"]
const nets = Array.from({ length: 6 }, newSheet)
const K = { tip: [0.06, 1.05], pull: [0.42, 1.4], ribs: [1.02, 1.42], calm: [1.4, 1.75], lean: [1.3, 2.3], first: 1.55, every: 0.33, long: 1.0, close: [4.65, 5.15], staple: [5.2, 5.6], back: [5.45, 6.05], turn: [[5.6, 0.38], [5.8, 0.32], [5.96, 0.34]] }
const START = [5, 4, 3, 2, 1, 0].map((n) => K.first + n * K.every) // the last sheet goes first: the cover has to end on top
// The tower stands over sheet D's own place: D has to go round it to get on top.
const AROUND = [[-0.45, 0.35], [0.75, 0.75], [-0.75, 0], [1.75, -0.55, 0.55], [-0.3, -0.2], [0.35, -0.1]]
const hang = (k) => 1.05 + (5 - k) * 0.48

export function at(p, { W, stage, wind = 0 }) {
  const t = p * screens, aspect = W / stage, fit = (h, w) => Math.max(h, w / aspect), slim = aspect < 1.1
  const cut = cuts({ tip: mix(0.55, -3.5, clamp((t - K.tip[0]) / (K.tip[1] - K.tip[0]))), ribs: span(t, ...K.ribs, smooth), calm: span(t, ...K.calm) })
  const c = clamp((t - K.close[0]) / (K.close[1] - K.close[0])), zs = pack(c, hang), staples = clamp((t - K.staple[0]) / (K.staple[1] - K.staple[0]))
  const l = START.map((s) => clamp((t - s) / K.long))
  for (let k = 0; k < 6; k++) {
    if (l[k] <= 0) lying(nets[k], k, cut)
    else if (l[k] < 1) flow(nets[k], k, l[k], { at: leafAt(hang(k)), q: hanging(k) }, { cut, wind, above: 0.6, bank: 0.26, side: slim && k === 3 ? [0.3, -2.7, 0.5] : AROUND[k] })
    else if (staples <= 0) hangingLeaf(nets[k], k, zs[k], { since: (t - START[k] - K.long) / 0.3, c, wind })
    else { const s = K.turn[k]; bookLeaf(nets[k], k, { staples, turn: s ? clamp((t - s[0]) / s[1]) : 0 }) }
  }
  const grown = span(t, 1.8, 3.7, smooth), pull = span(t, ...K.pull), lean = span(t, ...K.lean), near = span(t, 4.8, 5.35), drift = clamp((t - 2.2) / 2.6), back = span(t, ...K.back)
  const height = Math.exp(mix(mix(mix(mix(Math.log(1.42), Math.log(fit(6.9, 4.7)), pull), mix(Math.log(fit(5.9, slim ? 5.9 : 5.4)), Math.log(fit(6.6, slim ? 6.2 : 5.4)), grown), lean), Math.log(fit(4.4, slim ? 5.9 : 4.4)), near), Math.log(slim ? fit(6.9, 4.4) : fit(3, 4.4)), back))
  const cam = camera({ target: [mix(mix(0, slim ? 0.22 : 0.15, lean), 0, back), mix(mix(FIGURE * (1 - pull), 0.1, lean), 0, back), mix(mix(mix(0, mix(0.45, 1.33, grown), lean), 0.35, near), 0, back)], height, tilt: mix(mix(0, 0.98, lean), 0, back), yaw: mix(mix(0, (slim ? -0.3 : -0.5) + 0.12 * drift, lean), 0, back), fov: FOV })
  // the axis: the line of the first cut, standing up before the first sheet comes; the closing pack takes it in
  const top = mix(mix(2.2, hang(0) + 0.36, grown), zs[0], smooth(c)) * span(t, 1.5, 2.15), wires = top > 0.02 && staples <= 0 ? [{ a: [0, 0, 0], b: [0, 0, top] }] : []
  const under = pull > 0.5 ? plan(cam) : ""
  // page numbers beside the leaves, once they are there
  let ink = ""
  for (let k = 0; k < 6; k++) {
    const on = smooth((l[k] - 0.86) / 0.14) * (1 - span(t, K.close[0] - 0.12, K.close[0] + 0.06)); if (on <= 0) continue
    const q = cam.project([0.98, -0.5, hang(k)]), x1 = Math.min(W - 62, cam.project([2.1, -0.5, 2.4])[0] + 10), x = mix(q[0] + 8, x1, on)
    ink += `<path d="M${(q[0] + 8).toFixed(1)} ${q[1].toFixed(1)}H${x.toFixed(1)}" stroke="rgb(0 17 34 / .55)" fill="none"/><text x="${(x1 + 10).toFixed(1)}" y="${(q[1] + 5).toFixed(1)}" opacity="${smooth((on - 0.55) / 0.45).toFixed(2)}" fill="rgb(0 17 34)" font-size="16">${k * 2 + 1}<tspan dx="12" fill="rgb(0 17 34 / .55)">${k * 2 + 2}</tspan></text>`
  }
  return {
    sheets: nets, camera: cam, wires, under, ink, light: { shade: mix(1, 0.72, lean * (1 - near)) },
    staples: stapleSet(staples, { high: 2.2, sunk: span(t, K.turn[0][0] + 0.2, K.turn[0][0] + 0.28) }),
    step: t < START[5] ? 0 : t < START[0] + 0.8 ? 1 : t < K.staple[0] ? 2 : t < K.turn[0][0] ? 3 : 4,
  }
}
