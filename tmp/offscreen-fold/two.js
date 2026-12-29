// Two · The plan keeps its place on the left half, flat and legible, the way it is in the
// article; the axis stands on the right half. Every sheet crosses the page once, folds on
// the way and takes its place. In the end the drawing and the thing lie side by side.
import { clamp, mix, smooth, span, newSheet, quat, frame } from "./model.js"
import { camera } from "./gl.js"
import { FIGURE, FOV, cuts, lying, flow, hanging, hangingLeaf, pack, leafAt, bookLeaf, stapleSet, plan } from "./parts.js"

export const title = "左图右轴", screens = 6.25
export const steps = ["Cut 裁", "Fold 折", "Stack 叠", "Staple 订", "Open 翻"]
const nets = Array.from({ length: 6 }, newSheet)
const K = { tip: [0.06, 1.05], pull: [0.42, 1.4], ribs: [1.02, 1.4], calm: [1.38, 1.7], aside: [1.25, 1.95], first: 1.5, every: 0.33, long: 1.05, close: [4.58, 5.03], staple: [5.05, 5.43], face: [5.35, 5.88], turn: [[5.51, 0.36], [5.71, 0.3], [5.85, 0.3]] }
const START = [5, 4, 3, 2, 1, 0].map((n) => K.first + n * K.every)
// the lower rows go up and over, so that every sheet crosses the middle of the page
const OVER = [[0, -1.15], [0, -0.9], [0, 0.2], [0, 0.2], [0, 0.9], [0, 0.9]]
const GAP = 0.56, hang = (k) => (5 - k) * GAP
const axisAt = (t) => quat.mul(quat.axis(1, 0, 0, -0.96), quat.axis(0, 0, 1, 0.48 - 0.12 * clamp((t - 2) / 2.6))) // the leaves seen from the side, as an exploded drawing shows them; it turns on a little

export function at(p, { W, stage, wind = 0 }) {
  const t = p * screens, aspect = W / stage, wideScreen = aspect > 1.15, fit = (h, w) => Math.max(h, w / aspect)
  const pull = span(t, ...K.pull), aside = span(t, ...K.aside), full = wideScreen ? fit(6.9, 11.8) : fit(12.6, 5)
  const height = Math.exp(mix(mix(Math.log(1.42), Math.log(fit(6.9, 4.7)), pull), Math.log(full), aside)), half = height / 2 * aspect
  // the plan begins on the left edge of the text, the axis stands in the middle of the right half
  const left = wideScreen ? 87 * height / stage : 0, shift = wideScreen ? half - left - 2 : 0, drop = wideScreen ? 0 : -(full / 2 - 3.42)
  const cam = camera({ target: [shift * aside, mix(FIGURE * (1 - pull), drop, aside), 0], height, fov: FOV })
  const eye = cam.dist, near = (s) => eye * (1 - 1 / s), cx = shift, cy = drop
  const spot = (x, y, s) => [cx + x / s, cy + y / s, near(s)] // seen at (x, y) from the middle of the stage, s times as large
  const X = wideScreen ? half / 2 : 0, Y = wideScreen ? 0 : -full / 2 + 3.0
  const big = wideScreen ? 1.62 : 1.5, last = wideScreen ? Math.min(2.55, 5.6 / 2, half * 0.86 / 2.1) : Math.min(2.2, half * 1.75 / 2.1)
  const face = span(t, ...K.face), opened = span(t, K.turn[0][0], K.turn[0][0] + 0.36)
  const c = clamp((t - K.close[0]) / (K.close[1] - K.close[0])), zs = pack(c, hang), staples = clamp((t - K.staple[0]) / (K.staple[1] - K.staple[0]))
  const s = mix(big, last, face), low = mix(1.42, 0.35, smooth(c)), o = spot(X - mix(0.35, 0.46 * (1 - opened), face) * s, Y - low * s * (1 - face), s)
  const AXIS = quat.mul(quat.axis(0, 1, 0, -Math.atan((o[0] - cx) / (eye - o[2]))), axisAt(t)), F = frame(o, quat.slerp(AXIS, quat.id, face))
  const l = START.map((v) => clamp((t - v) / K.long)), cut = cuts({ tip: mix(0.55, -3.5, clamp((t - K.tip[0]) / (K.tip[1] - K.tip[0]))), ribs: span(t, ...K.ribs, smooth), calm: span(t, ...K.calm) })
  for (let k = 0; k < 6; k++) {
    if (l[k] <= 0) lying(nets[k], k, cut)
    else if (l[k] < 1) flow(nets[k], k, l[k], { at: F.point(leafAt(hang(k))), up: [F.m[2], F.m[5], F.m[8]], q: quat.mul(AXIS, hanging(k)) }, { cut, wind, above: 0.6, bank: 0.34, fold: [0.2, 0.8], side: wideScreen ? OVER[k] : [0, 0] })
    else if (staples <= 0) hangingLeaf(nets[k], k, zs[k], { since: (t - START[k] - K.long) / 0.3, c, wind, f: F })
    else { const v = K.turn[k]; bookLeaf(nets[k], k, { staples, turn: v ? clamp((t - v[0]) / v[1]) : 0, f: F }) }
  }
  // The axis is there before the first sheet comes, as tall as the plan beside it; the
  // closing pack takes it in.
  const d = [F.m[2], F.m[5], F.m[8]], level = (v) => { const y = o[1] - cy, D = eye; return (v * (D - o[2]) - y * D) / (d[1] * D + v * d[2]) } // where on the axis the height v of the page is seen
  const lo = wideScreen ? level(-3 - cy) : -0.35, hi = wideScreen ? level(3 - cy) : hang(0) + 0.5, drawn = span(t, 1.3, 1.95), q = smooth(c)
  const wires = drawn > 0 && staples <= 0 ? [{ a: F.point([0, 0, mix(lo, zs[5], q)]), b: F.point([0, 0, mix(lo, mix(hi, zs[0], q), drawn)]) }] : []
  const end = span(t, K.turn[2][0], K.turn[2][0] + 0.4)
  let ink = ""
  for (let k = 0; k < 6; k++) {
    const on = smooth((l[k] - 0.86) / 0.14) * (1 - span(t, K.close[0] - 0.12, K.close[0] + 0.05)); if (on <= 0) continue
    const q = cam.project(F.point([0.98, -0.5, hang(k)])), x1 = cam.project(F.point([0.98, -0.5, 0]))[0] + (wideScreen ? 84 : 26), x = mix(q[0] + 8, x1, on)
    ink += `<path d="M${(q[0] + 8).toFixed(1)} ${q[1].toFixed(1)}H${x.toFixed(1)}" stroke="rgb(0 17 34 / .55)" fill="none"/><text x="${(x1 + 10).toFixed(1)}" y="${(q[1] + 5).toFixed(1)}" opacity="${smooth((on - 0.55) / 0.45).toFixed(2)}" fill="rgb(0 17 34)" font-size="16">${k * 2 + 1}<tspan dx="12" fill="rgb(0 17 34 / .55)">${k * 2 + 2}</tspan></text>`
  }
  return {
    sheets: nets, camera: cam, wires, ink, light: { shade: mix(1, 0.8, aside) },
    under: pull > 0.5 ? plan(cam, { hot: (i) => 1 - end * (i === 5 || i === 6 ? 0 : 1) }) : "",
    tables: [{ z: 0 }, { z: o[2] - 0.0, dense: smooth((face - 0.25) / 0.75), fade: wideScreen ? [o[0] - 2.2, o[0] - 1.3] : undefined }],
    staples: stapleSet(staples, { f: F, high: 1.9, sunk: span(t, K.turn[0][0] + 0.18, K.turn[0][0] + 0.26) }),
    step: t < START[5] ? 0 : t < START[0] + 0.8 ? 1 : t < K.staple[0] ? 2 : t < K.turn[0][0] ? 3 : 4,
  }
}
