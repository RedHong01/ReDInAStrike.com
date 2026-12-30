// The true light on a frame of the OFF SCREEN fold (src/print-fold-play.js), by brute force: for
// a grid of places in the picture, how much of the soft box and of the room is free, ray by ray,
// the sheets taken as they are drawn and as if nothing got through them (or, for the red light, as
// if they were bare film). Slow, and with nothing in common with src/print-fold-light.js but the
// paper and the light: scripts/audit-print-fold-light.mjs compares the two.
import { cpus } from "node:os"
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads"

// The triangles in boxes within boxes, so that a ray meets few of them. sheets: the nets, eight
// numbers a point (print-fold-model.js).
function boxes(sheets, columns, rows) {
  const wide = columns + 1, tris = []
  sheets.forEach((_, k) => { for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) { const a = r * wide + c, b = a + wide; tris.push([k, a, a + 1, b], [k, a + 1, b + 1, b]) } })
  const n = tris.length, points = new Float64Array(n * 9), ids = new Int32Array(n * 4), middle = new Float64Array(n * 3), order = Int32Array.from({ length: n }, (_, i) => i), nodes = []
  tris.forEach(([k, ...abc], i) => { ids.set([k, ...abc], i * 4); abc.forEach((q, j) => { for (let x = 0; x < 3; x++) { points[i * 9 + j * 3 + x] = sheets[k][q * 8 + x]; middle[i * 3 + x] += sheets[k][q * 8 + x] / 3 } }) })
  const make = (from, to) => {
    const box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], mid = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]
    for (let i = from; i < to; i++) {
      const o = order[i]
      for (let j = 0; j < 9; j++) { const v = points[o * 9 + j], x = j % 3; box[x] = Math.min(box[x], v); box[3 + x] = Math.max(box[3 + x], v) }
      for (let x = 0; x < 3; x++) { const v = middle[o * 3 + x]; mid[x] = Math.min(mid[x], v); mid[3 + x] = Math.max(mid[3 + x], v) }
    }
    const me = nodes.length; nodes.push({ box, from, to, left: -1, right: -1 }); if (to - from <= 4) return me
    const axis = [0, 1, 2].reduce((m, x) => (mid[3 + x] - mid[x] > mid[3 + m] - mid[m] ? x : m), 0), half = (from + to) >> 1
    order.set(order.slice(from, to).sort((p, q) => middle[p * 3 + axis] - middle[q * 3 + axis]), from)
    nodes[me].left = make(from, half); nodes[me].right = make(half, to); return me
  }
  make(0, n)
  const bounds = new Float64Array(nodes.length * 6), links = new Int32Array(nodes.length * 4)
  nodes.forEach((o, i) => { bounds.set(o.box, i * 6); links.set([o.left, o.right, o.from, o.to], i * 4) })
  return { points, ids, order, bounds, links }
}
// The nearest triangle a ray meets, or (any) the first that comes along; each: told of every one.
function shooter({ points: P, order, bounds, links }) {
  const stack = new Int32Array(64)
  return (o, d, any, each = null) => {
    const inv = d.map((x) => 1 / (x || 1e-12)); let best = 1e30, hit = null, top = 0; stack[top++] = 0
    while (top) {
      const n = stack[--top]; let near = 0, far = best
      for (let x = 0; x < 3; x++) { let a = (bounds[n * 6 + x] - o[x]) * inv[x], b = (bounds[n * 6 + 3 + x] - o[x]) * inv[x]; if (a > b) [a, b] = [b, a]; if (a > near) near = a; if (b < far) far = b }
      if (near > far) continue
      if (links[n * 4] >= 0) { stack[top++] = links[n * 4]; stack[top++] = links[n * 4 + 1]; continue }
      for (let i = links[n * 4 + 2]; i < links[n * 4 + 3]; i++) {
        const t = order[i], p = t * 9, ax = P[p + 3] - P[p], ay = P[p + 4] - P[p + 1], az = P[p + 5] - P[p + 2], bx = P[p + 6] - P[p], by = P[p + 7] - P[p + 1], bz = P[p + 8] - P[p + 2]
        const qx = d[1] * bz - d[2] * by, qy = d[2] * bx - d[0] * bz, qz = d[0] * by - d[1] * bx, det = ax * qx + ay * qy + az * qz; if (Math.abs(det) < 1e-14) continue
        const sx = o[0] - P[p], sy = o[1] - P[p + 1], sz = o[2] - P[p + 2], u = (sx * qx + sy * qy + sz * qz) / det; if (u < 0 || u > 1) continue
        const rx = sy * az - sz * ay, ry = sz * ax - sx * az, rz = sx * ay - sy * ax, v = (d[0] * rx + d[1] * ry + d[2] * rz) / det; if (v < 0 || u + v > 1) continue
        const far = (bx * rx + by * ry + bz * rz) / det; if (each) { if (far > 1e-5) each(Math.abs(det) / Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx)); continue }
        if (far > 1e-5 && far < best) { best = far; hit = { far, t, u, v }; if (any) return hit }
      }
    }
    return hit
  }
}
const spiral = (i, n) => { const r = Math.sqrt((i + 0.5) / n), a = i * 2.399963229728653; return [r * Math.cos(a), r * Math.sin(a)] }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l) }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

if (!isMainThread) {
  const { sheets, columns, rows, eye, back, floor, light, radius, width, height, step, lines, keys, room, film } = workerData, tree = boxes(sheets, columns, rows), shoot = shooter(tree)
  const a = unit([-light[1], light[0], 0]), b = cross(light, a), box = Array.from({ length: keys }, (_, i) => { const [u, v] = spiral(i, keys).map((x) => x * radius); return unit(light.map((x, j) => x + u * a[j] + v * b[j])) }), out = []
  // places on the sheets, instead of places in a picture: less than nothing where nobody sees them
  if (workerData.places) for (const [x, y, z, ...n] of workerData.places) { const from = [x, y, z].map((v, i) => v + n[i] * 4e-4), to = unit(eye.map((e, i) => e - from[i])); out.push(dot(n, to) <= 0 || shoot(from, to, true) ? -1 : dot(n, light) > 0 ? box.reduce((s, q) => s + (shoot(from, q, true) ? 0 : 1), 0) / keys : 0) }
  else for (const y of lines) for (let x = step >> 1; x < width; x += step) {
    const nx = (x + 0.5) / width * 2 - 1, ny = 1 - (y + 0.5) / height * 2, w = [0, 1, 2, 3].map((r) => back[r] * nx + back[4 + r] * ny + back[8 + r] + back[12 + r]), d = unit([0, 1, 2].map((i) => w[i] / w[3] - eye[i])), hit = shoot(eye, d, false)
    let p, n = [0, 0, 1], sheet = -1
    if (hit) {
      sheet = tree.ids[hit.t * 4]; const v = sheets[sheet], [i, j, k] = [1, 2, 3].map((q) => tree.ids[hit.t * 4 + q] * 8)
      p = eye.map((e, x) => e + d[x] * hit.far); n = unit([3, 4, 5].map((x) => v[i + x] * (1 - hit.u - hit.v) + v[j + x] * hit.u + v[k + x] * hit.v)); if (dot(n, d) > 0) n = n.map((x) => -x)
    } else { const far = (floor - eye[2]) / d[2]; if (!(far > 0)) continue; p = eye.map((e, x) => e + d[x] * far) }
    const from = p.map((v, i) => v + n[i] * 4e-4), falls = dot(n, light), t = unit(Math.abs(n[2]) < 0.9 ? [n[1], -n[0], 0] : [0, n[2], -n[1]]), s = cross(n, t); let key = 0, sky = 0, red = 0
    if (falls > 0) for (const q of box) if (!shoot(from, q, true)) key++
    // through bare film: each ply lets `film` of the light through, less what its two faces send back
    if (film && falls > 0) for (const q of box) { let through = 1; shoot(from, q, false, (cos) => { through *= film * (1 - 0.05 - 0.95 * (1 - Math.min(cos, 1)) ** 5) ** 2 }); red += through }
    for (let i = 0; i < room; i++) { const [u, v] = spiral(i, room), up = Math.sqrt(Math.max(0, 1 - u * u - v * v)); if (!shoot(from, [0, 1, 2].map((j) => t[j] * u + s[j] * v + n[j] * up), true)) sky++ }
    out.push([x, y, sheet, key / keys, sky / room, falls, red / keys])
  }
  parentPort.postMessage(out)
}

// The inverse of a 4 × 4 matrix, column by column.
function inverse(m) {
  const a = Array.from({ length: 4 }, (_, r) => [...[0, 1, 2, 3].map((c) => m[c * 4 + r]), ...[0, 1, 2, 3].map((c) => +(c === r))])
  for (let i = 0; i < 4; i++) {
    let q = i; for (let r = i; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[q][i])) q = r
    [a[i], a[q]] = [a[q], a[i]]; const d = a[i][i]; a[i] = a[i].map((x) => x / d)
    for (let r = 0; r < 4; r++) if (r !== i) { const f = a[r][i]; a[r] = a[r].map((x, c) => x - f * a[i][c]) }
  }
  return [0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3].map((r) => a[r][4 + c]))
}
// Every `step` pixels of a picture `width` × `height`: [x, y, sheet or -1 for the table, how much
// of the soft box is free, how much of the room, how steeply the key light falls there, how much of
// its red arrives through the sheets if they are bare film (film: the share one ply lets through)].
export async function trace({ sheets, columns, rows, vp, eye, floor, light, radius, width, height, step = 14, keys = 160, room = 260, film = 0 }) {
  const all = []; for (let y = step >> 1; y < height; y += step) all.push(y)
  const n = Math.max(2, Math.min(8, cpus().length - 2)), data = { sheets, columns, rows, eye, back: inverse(vp), floor, light, radius, width, height, step, keys, room, film }
  return (await Promise.all(Array.from({ length: n }, (_, i) => new Promise((done, fail) => { const w = new Worker(new URL(import.meta.url), { workerData: { ...data, lines: all.filter((_, j) => j % n === i) } }); w.on("message", done); w.on("error", fail) })))).flat()
}
// How much of the soft box is free from places on the sheets ([x, y, z, and the way it faces there]);
// less than nothing where the eye does not see them.
export async function free({ sheets, columns, rows, eye, light, radius, places, keys = 48 }) {
  const n = Math.max(2, Math.min(8, cpus().length - 2)), size = Math.ceil(places.length / n)
  return (await Promise.all(Array.from({ length: n }, (_, i) => new Promise((done, fail) => { const w = new Worker(new URL(import.meta.url), { workerData: { sheets, columns, rows, eye, light, radius, keys, places: places.slice(i * size, (i + 1) * size) } }); w.on("message", done); w.on("error", fail) })))).flat()
}
