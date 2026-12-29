// Geometry and motion invariants of the print mockup's paper model. Pure math:
// no browser, no GPU. Run with `npm run audit:print-physics`.
import assert from "node:assert/strict"
import { performance } from "node:perf_hooks"
import { printPublications, paperStocks } from "../src/print-mockup-data.js"
import {
  paperMechanics, restingBend, foldTilt, leafPose, leafPoint, stackPose, bookLayout, heldPose, solveGrip, turnCenter,
  springStep, bookCamera, cameraRay, projectToStage, rayAtHeight, hitStack, createGrid, fillLeaf, framebufferSize, framebufferBudget, fitOverscan,
  leafLanding, leafRest, liftWeight, wrapperFaces, foldPoint, foldReach, foldRadius, stackFoldAt, stackFoldPose, fillFold, glide, glideAt, smoothstep,
} from "../src/print-paper-model.js"
import { makePaperFibre, makeKozoFibre, makeGroundwoodFibre, makeRiceFibre, artworkSize } from "../src/print-paper-renderer.js"

const PI = Math.PI
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/* Material: the bending length orders the stocks the way they feel in hand. */
const mech = Object.fromEntries(Object.entries(paperStocks).map(([id, s]) => [id, paperMechanics({ ...s, pageWidthMm: 215.9 })]))
assert(mech.newsprint.bendLength < mech.coated.bendLength && mech.coated.bendLength < mech.uncoated.bendLength && mech.uncoated.bendLength < mech.card.bendLength, "Stocks order from floppy to stiff")
const thin = paperMechanics({ caliper: 100, gsm: 120 }), thick = paperMechanics({ caliper: 200, gsm: 120 })
assert(Math.abs(thick.stiffness / thin.stiffness - 8) < 1e-9, "Bending stiffness grows with the cube of thickness")
const light = paperMechanics({ caliper: 150, gsm: 80 }), heavy = paperMechanics({ caliper: 150, gsm: 240 })
assert(light.stiffness === heavy.stiffness && heavy.bendLength < light.bendLength, "Weight changes the bending length, not the stiffness")
assert(heavy.omegaFollow < light.omegaFollow, "Heavier stock follows the hand with more inertia")
// The 70 gsm washi is thin and soft but has more body than newsprint.
assert(mech.newsprint.bendLength < mech.washi.bendLength && mech.washi.bendLength < mech.coated.bendLength, "Washi drapes between newsprint and silk coated")
// 28 lb colour-copy bond is crisper than washi and softer than 120 gsm uncoated.
assert(mech.washi.bendLength < mech.laserBond.bendLength && mech.laserBond.bendLength < mech.uncoated.bendLength, "Laser bond sits between washi and uncoated")
console.log(`PASS material: bending length newsprint ${mech.newsprint.bendLengthMm.toFixed(0)} mm < washi ${mech.washi.bendLengthMm.toFixed(0)} < coated ${mech.coated.bendLengthMm.toFixed(0)}, laser bond ${mech.laserBond.bendLengthMm.toFixed(0)} < uncoated ${mech.uncoated.bendLengthMm.toFixed(0)} < card ${mech.card.bendLengthMm.toFixed(0)} mm`)

/* Geometry: length-preserving, never below the paper it lies on, continuous at both ends. */
let worstLength = 0, worstGap = Infinity, worstEndpoint = 0, poses = 0, samples = 0, worstGapAt = null
const p = [0, 0, 0], q = [0, 0, 0], n = [0, 0, 0]
for (const [bookId, book] of Object.entries(printPublications)) for (const stockId of Object.keys(paperStocks)) {
  const settings = { ...paperStocks[stockId] }
  const layout = bookLayout(book, settings, paperStocks[stockId])
  const A = book.aspect
  for (let spread = 0; spread <= layout.maxSpread; spread++) for (const direction of [-1, 1]) {
    if (spread + direction < 0 || spread + direction > layout.maxSpread) continue
    const scene = layout.scene(spread, { direction }), leaf = scene.leaf, m = layout.mechanicsFor(leaf.leafIndex)
    const under = scene.stacks.find((s) => s.side === leaf.side)
    const landing = layout.scene(spread + direction).stacks.find((s) => s.side === -leaf.side)
    const start = layout.scene(spread).stacks.find((s) => s.side === leaf.side)
    for (const grip of [[1, -A / 2], [1, 0], [1, A / 2], [0.5, -A / 4], [0.2, 0]]) for (const drag of [null, [0.2, grip[1] + 0.4], [0.2, grip[1] - 0.4]]) {
      for (let k = 0; k <= 24; k++) for (const extra of [0, 0.5, -0.5]) {
        const theta = PI * k / 24
        const tilt = foldTilt(grip, A, m, theta, drag)
        const pose = leafPose({ theta, bend: restingBend(theta, m) + extra, tilt, grip, aspect: A, mech: m, side: leaf.side, rise0: leaf.rise0, rise1: leaf.rise1, base0: leaf.base0, base1: leaf.base1 })
        poses++
        for (const y of [-A / 2, 0, A / 2]) { let L = 0; leafPoint(pose, 0, y, p); for (let j = 1; j <= 120; j++) { leafPoint(pose, j / 120, y, q); L += dist(p, q); p.splice(0, 3, ...q) } worstLength = Math.max(worstLength, Math.abs(L - 1)) }
        for (const s of [0.3, 1]) { let L = 0; leafPoint(pose, s, -A / 2, p); for (let j = 1; j <= 120; j++) { leafPoint(pose, s, -A / 2 + A * j / 120, q); L += dist(p, q); p.splice(0, 3, ...q) } worstLength = Math.max(worstLength, Math.abs(L / A - 1)) }
        // Clearance above the stack the leaf is leaving and the one it lands on.
        for (const stack of scene.stacks) {
          const sp = stackPose({ side: stack.side, aspect: A, mech: m, rise: stack.rise, base: stack.base })
          for (let a = 0; a <= 10; a++) for (let b = 0; b <= 6; b++) {
            leafPoint(pose, a / 10, (b / 6 - 0.5) * A, p, n); samples++
            assert(p.every(Number.isFinite) && n.every(Number.isFinite), "Finite geometry")
            assert(Math.abs(Math.hypot(...n) - 1) < 1e-9, "Unit normals")
            const s = stack.side * p[0]
            if (s <= 0.001 || s >= 1 || Math.abs(p[1]) >= A / 2) continue
            leafPoint(sp, s, p[1], q)
            const gap = p[2] - q[2]
            if (gap < worstGap) { worstGap = gap; worstGapAt = { bookId, stockId, spread, direction, grip, theta, extra } }
          }
        }
        if (extra === 0 && (k === 0 || k === 24) && !drag) {
          const restPose = k === 0 ? stackPose({ side: leaf.side, aspect: A, mech: m, rise: leaf.rise0, base: leaf.base0 }) : stackPose({ side: -leaf.side, aspect: A, mech: m, rise: leaf.rise1, base: leaf.base1 })
          for (let a = 0; a <= 10; a++) for (const y of [-A / 2, 0, A / 2]) {
            leafPoint(pose, a / 10, y, p); leafPoint(restPose, a / 10, y, q)
            worstEndpoint = Math.max(worstEndpoint, dist(p, q))
          }
        }
      }
    }
    assert((!under || start.top > under.top) && landing.top > 0, "Stacks rise by the leaf they gain")
  }
}
assert(worstLength < 0.002, `Paper keeps its dimensions (worst ${(worstLength * 100).toFixed(3)}%)`)
assert(worstGap > 0, `The turning leaf never dips into the stack below: ${JSON.stringify(worstGapAt)}`)
assert(worstEndpoint < 1e-6, `No snap where a turn starts or lands (${worstEndpoint})`)
console.log(`PASS ${poses.toLocaleString()} poses / ${samples.toLocaleString()} clearance samples: length error ${(worstLength * 100).toFixed(3)}%, min clearance ${worstGap.toFixed(5)} page widths, endpoint error ${worstEndpoint.toExponential(1)}`)

/* The grip is the focus of the fold. */
{
  const book = printPublications.pitchfork, A = book.aspect, layout = bookLayout(book, paperStocks.coated, paperStocks.coated)
  const leaf = layout.scene(2, { direction: 1 }).leaf, m = layout.mechanicsFor(leaf.leafIndex)
  const at = (grip, theta, s, y) => leafPoint(heldPose(leaf, layout, grip, foldTilt(grip, A, m, theta), theta), s, y, [0, 0, 0])
  const bottom = at([1, -A / 2], 0.9, 1, -A / 2), bottomTop = at([1, -A / 2], 0.9, 1, A / 2)
  const top = at([1, A / 2], 0.9, 1, A / 2), topBottom = at([1, A / 2], 0.9, 1, -A / 2)
  assert(bottom[2] > bottomTop[2] + 0.05, "A bottom-corner grip lifts the bottom corner first")
  assert(top[2] > topBottom[2] + 0.05, "A top-corner grip lifts the top corner first")
  const middle = at([1, 0], 0.9, 1, -A / 2), middleTop = at([1, 0], 0.9, 1, A / 2)
  assert(Math.abs(middle[2] - middleTop[2]) < 0.01, "A mid-edge grip lifts the fore-edge evenly")
  const inner = heldPose(leaf, layout, [0.3, 0], 0, 0.9), outer = heldPose(leaf, layout, [1, 0], 0, 0.9)
  assert(inner.alpha > outer.alpha + 0.1 && Math.abs(inner.beta) < Math.abs(outer.beta), "A grip near the spine swings the leaf instead of curling it")
  const card = bookLayout(book, paperStocks.card, paperStocks.card), news = bookLayout(book, paperStocks.newsprint, paperStocks.newsprint)
  const cardLeaf = card.scene(2, { direction: 1 }).leaf, newsLeaf = news.scene(2, { direction: 1 }).leaf
  const cardPose = heldPose(cardLeaf, card, [1, 0], 0, 0.9), newsPose = heldPose(newsLeaf, news, [1, 0], 0, 0.9)
  assert(Math.abs(newsPose.k) > 2 * Math.abs(cardPose.k), "Light stock bends tighter than card under the same pull")
  // Inverse grip path: the solved angle puts the held point back under the pointer.
  const coverLeaf = layout.scene(0, { direction: 1 }).leaf
  let worst = 0
  for (const grip of [[1, -A / 2], [0.7, 0.2], [0.35, 0]]) for (let i = 1; i < 40; i++) {
    const theta = PI * i / 40
    const pose = heldPose(coverLeaf, layout, grip, -0.2, theta)
    const x = leafPoint(pose, grip[0], grip[1], [0, 0, 0])[0]
    const solved = solveGrip(coverLeaf, layout, grip, -0.2, x, 160)
    const back = leafPoint(heldPose(coverLeaf, layout, grip, -0.2, solved), grip[0], grip[1], [0, 0, 0])[0]
    worst = Math.max(worst, Math.abs(back - x))
  }
  assert(worst < 0.004, `The held point stays under the pointer (worst ${worst.toFixed(4)} page widths)`)
  console.log(`PASS grip focus: corner grips lift their own corner, a mid-edge grip lifts evenly, an inner grip swings, newsprint curls ${(Math.abs(newsPose.k) / Math.abs(cardPose.k)).toFixed(1)}x tighter than card; pointer pinning error ${worst.toFixed(4)} page widths`)
}

/* Motion is independent of the display's refresh rate. */
{
  const reference = (() => { let x = 0.4, v = 3; for (let i = 0; i < 240; i++) [x, v] = springStep(x, v, PI, 11, 1, 1 / 480); return x })()
  for (const hz of [30, 60, 120, 144]) {
    let x = 0.4, v = 3
    for (let i = 0; i < hz / 2; i++) [x, v] = springStep(x, v, PI, 11, 1, 1 / hz)
    assert(Math.abs(x - reference) < 0.003, `${hz} Hz matches the reference trajectory`)
  }
  console.log("PASS release motion matches at 30, 60, 120 and 144 Hz")
}

/* The book moves over when its cover opens or closes: softly, whatever sends it
   there, and with the page still in the hand. */
{
  const dt = 1 / 120
  const film = (g, goalAt, seconds, over) => { const x = []; for (let t = 0; t < over; t += dt) { glide(g, goalAt(t), dt, seconds); x.push(g.x) } return x }
  const steps = (x) => x.slice(1).map((v, i) => (v - x[i]) / dt)
  const peak = (v) => v.reduce((m, q) => Math.max(m, Math.abs(q)), 0)
  // A click: half a page width in 1.1 s, from rest to rest.
  const g = glideAt(0.5), x = film(g, () => 0, 1.1, 1.3), v = steps(x), a = steps(v)
  assert(g.x === 0 && g.left === 0 && g.v === 0, "The book ends exactly where it is bound for, and lies still")
  assert(x.every((q, i) => i === 0 || q <= x[i - 1] + 1e-12), "It goes there without swinging past")
  assert(peak(v) < 0.5 * 1.9 / 1.1 && peak(a) < 0.5 * 5.9 / 1.1 ** 2 && Math.abs(x[0] - 0.5) < 1e-5, "It sets off softly: no faster and no harder than the smoothest way there is")
  // The same way at any refresh rate.
  const after = (hz) => { const q = glideAt(0.5); for (let i = 0; i < hz / 2; i++) glide(q, 0, 1 / hz, 1.1); return q.x }
  for (const hz of [30, 60, 144]) assert(Math.abs(after(hz) - after(120)) < 1e-6, `${hz} Hz: the book goes the same way`)
  // Sent back half way it turns round: its speed never jumps.
  const back = steps(film(glideAt(0.5), (t) => (t < 0.5 ? 0 : 0.5), 1.1, 2.2))
  assert(peak(steps(back)) < 4.5 && Math.abs(back.at(-1)) < 1e-9, "Sent back half way, it slows down and turns round")
  // A hand that trembles does not shake the book.
  const shake = film(glideAt(0.25), (t) => 0.25 + 0.03 * Math.sin(2 * PI * 6 * t), 0.8, 2)
  assert(Math.max(...shake) - Math.min(...shake) < 0.06 * 0.06, `A trembling hand moves the book by less than a sixteenth of its own way (${(Math.max(...shake) - Math.min(...shake)).toFixed(4)})`)
  // Where it is bound for.
  const scene = { center: 0.5, centerTo: 0 }, sheet = { ...scene, centerSpan: [0.55, 0.95] }
  assert(turnCenter(scene, 0, 1) === 0 && turnCenter(scene, PI, -1) === 0.5 && turnCenter(scene, 0.1 * PI) === 0.5 && turnCenter(scene, 0.9 * PI) === 0, "A click sends the book off at once, a page falling back sends it back, a page in the hand takes it along")
  assert(turnCenter(sheet, 0.5 * PI, 1) === 0.5 && turnCenter(sheet, 0.56 * PI, 1) === 0, "Under a wrapper's sheet the book lies still until the sheet is clear of its cover")
  // A page held still half way over, the book moving over under it: the leaf
  // follows (omegaFollow) and aims for where the book will be by then.
  const layout = bookLayout(printPublications.pitchfork, paperStocks.laserBond, paperStocks.laserBond), turn = layout.scene(0, { direction: 1 })
  const mech = layout.mechanicsFor(0), grip = [0.95, -0.2], book = glideAt(0.5), p = [0, 0, 0]
  let theta = 0, speed = 0, slip = 0
  for (let t = 0; t < 2.5; t += dt) {
    glide(book, turnCenter(turn, theta), dt, 0.8)
    const pointer = 0.45 - 0.75 * smoothstep(0, 0.6, t)
    ;[theta, speed] = springStep(theta, speed, solveGrip(turn.leaf, layout, grip, 0, pointer + book.x + book.v * 2 / mech.omegaFollow), mech.omegaFollow, 1, dt)
    leafPoint(heldPose(turn.leaf, layout, grip, 0, theta), ...grip, p)
    if (t > 0.9) slip = Math.max(slip, Math.abs(p[0] - book.x - pointer))
  }
  assert(slip < 0.008, `A page held still stays under the hand while the book moves over (worst ${slip.toFixed(4)} page widths)`)
  console.log(`PASS the book moves over softly: peak ${(peak(v)).toFixed(2)} page widths/s, the same at every refresh rate, no swing, no shake; a held page slips ${slip.toFixed(4)} page widths at most while it moves`)
}

/* Camera: pointer rays and stack hits return true material coordinates, with
   a canvas that overscans the stage by a different amount on each side. */
{
  const book = printPublications.specimen, A = book.aspect, layout = bookLayout(book, paperStocks.uncoated, paperStocks.uncoated)
  const stacks = layout.scene(3).stacks
  const clip = (m, p) => { const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [x / w, y / w] }
  const W = 1100, H = 660
  for (const overscan of [{ left: 0.08, right: 0.08, top: 0.2, bottom: 0.2 }, { left: 0.044, right: 0.051, top: 0.3, bottom: 0.7 }]) for (const tilt of [0, 20]) {
    const camera = bookCamera({ stageWidth: W, stageHeight: H, aspect: A, center: 0, tilt, overscan })
    for (const [s, y, side] of [[0.9, -0.5, 1], [0.4, 0.3, -1], [0.05, 0, 1]]) {
      const stack = stacks.find((st) => st.side === side)
      const world = leafPoint(stackPose({ side, aspect: A, mech: layout.inner, rise: stack.rise, base: stack.base }), s, y, [0, 0, 0])
      const [px, py] = projectToStage(camera, world, W, H)
      const hit = hitStack(cameraRay(camera, px, py, W, H), stacks, A, layout.inner)
      assert(hit?.side === side && Math.abs(hit.s - s) < 1e-3 && Math.abs(hit.y - y) < 1e-3, `tilt ${tilt}: pointer hit returns the material point`)
      // The canvas projection keeps every stage pixel where the stage puts it.
      const [nx, ny] = clip(camera.viewProjection, world)
      const cw = W * (1 + overscan.left + overscan.right), ch = H * (1 + overscan.top + overscan.bottom)
      const canvasX = (nx + 1) / 2 * cw - W * overscan.left, canvasY = (1 - ny) / 2 * ch - H * overscan.top
      assert(Math.abs(canvasX - px) < 1e-6 && Math.abs(canvasY - py) < 1e-6, "Off-centre canvas frustum lines up with the stage")
    }
    assert(rayAtHeight(cameraRay(camera, W / 2, H / 2, W, H), 0) !== null, "Centre ray meets the table")
  }
  // The legacy symmetric arguments still describe the same camera.
  const a = bookCamera({ stageWidth: W, stageHeight: H, aspect: A, overscanX: 0.08, overscanY: 0.2 }).viewProjection
  const b = bookCamera({ stageWidth: W, stageHeight: H, aspect: A, overscan: { left: 0.08, right: 0.08, top: 0.2, bottom: 0.2 } }).viewProjection
  assert(a.every((v, i) => Math.abs(v - b[i]) < 1e-12), "Symmetric overscan arguments agree")
  console.log("PASS pointer rays and gutter-aware hits at 0° and 20°, symmetric and off-centre canvas frusta")
}

/* Hand-over: a leaf at rest on either stack casts no shadow of its own and
   belongs wholly to that side, so nothing switches when a turn starts or ends;
   in between, the shares change continuously. */
{
  let worstStep = 0, worstFrame = 0, checked = 0
  for (const book of Object.values(printPublications)) for (const stockId of Object.keys(paperStocks)) {
    const layout = bookLayout(book, paperStocks[stockId], paperStocks[stockId]), A = book.aspect
    for (let spread = 0; spread <= layout.maxSpread; spread++) for (const direction of [-1, 1]) {
      if (spread + direction < 0 || spread + direction > layout.maxSpread) continue
      const leaf = layout.scene(spread, { direction }).leaf, m = layout.mechanicsFor(leaf.leafIndex)
      const pose = (theta, bend = 0) => leafPose({ theta, bend, tilt: foldTilt([1, -A / 2], A, m, theta), grip: [1, -A / 2], aspect: A, mech: m, side: leaf.side, rise0: leaf.rise0, rise1: leaf.rise1, base0: leaf.base0, base1: leaf.base1 })
      const start = leafLanding(pose(0), leaf), end = leafLanding(pose(PI), leaf)
      assert(start.from === 1 && start.to === 0 && end.from === 0 && end.to === 1, "A leaf at rest belongs wholly to its stack")
      const p = [0, 0, 0]
      for (const theta of [0, PI]) for (let a = 0; a <= 20; a++) for (let b = 0; b <= 6; b++) {
        leafPoint(pose(theta), a / 20, (b / 6 - 0.5) * A, p)
        assert(liftWeight(p[2] - leafRest(leaf, theta)) === 0, "A resting leaf casts no shadow of its own")
      }
      // Continuous in the angle (fine steps), and gradual in time on the real
      // release spring at 60 Hz, where the landing share rises over the last
      // few degrees of travel.
      let previous = start
      for (let k = 1; k <= 4000; k++) {
        const theta = PI * k / 4000, now = leafLanding(pose(theta, restingBend(theta, m)), leaf)
        worstStep = Math.max(worstStep, Math.abs(now.from - previous.from), Math.abs(now.to - previous.to))
        previous = now; checked++
      }
      let theta = 1.9, velocity = 0, last = leafLanding(pose(theta, restingBend(theta, m)), leaf)
      for (let frame = 0; frame < 90; frame++) {
        ;[theta, velocity] = springStep(theta, velocity, PI, m.omegaRelease, 1, 1 / 60)
        const now = leafLanding(pose(theta, restingBend(theta, m)), leaf)
        worstFrame = Math.max(worstFrame, Math.abs(now.to - last.to), Math.abs(now.from - last.from))
        last = now
      }
    }
  }
  // No jumps: the steepest change is the last ~1.6° of a landing (the leaf's
  // edge falling the last 3% of a page width), which halves as the step does.
  assert(worstStep < 0.12, `Shadow hand-over is continuous in the angle (worst step ${worstStep.toFixed(3)} per 0.045°)`)
  assert(worstFrame < 0.3, `Shadow hand-over is gradual on a real landing (worst ${worstFrame.toFixed(3)} per frame)`)
  console.log(`PASS hand-over: a resting leaf casts nothing and belongs to its stack at both ends; ${checked.toLocaleString()} turn samples, worst share step ${worstStep.toFixed(3)} per 0.045°, ${worstFrame.toFixed(3)} per frame on a 60 Hz landing`)
}

/* Budgets and determinism. */
for (const [w, h] of [[320, 240], [1120, 660], [1440, 1400], [2560, 1440], [5120, 2880]]) for (const quality of ["auto", "high", "economy"]) for (const dpr of [1, 1.5, 2, 3]) {
  const [bw, bh, s] = framebufferSize(w, h, dpr, quality)
  const { cap, pixels } = framebufferBudget(quality), device = Math.min(dpr, cap)
  // Exact device pixels within budget; over it, a whole fraction of the device
  // scale (never a fractional resample), and never below one pixel per CSS px.
  assert(bw * bh <= pixels + bw + bh || s === Math.min(1, device), "Framebuffer within budget")
  assert(s === device || s === Math.min(1, device) || Number.isInteger(Math.round(device / s * 1e9) / 1e9), "Over budget, the scale is a whole fraction of the device scale")
}
const [nw, nh, scale] = framebufferSize(1223, 660, 2, "auto")
assert(nw === 2446 && nh === 1320 && scale === 2, "Typical stage renders at exact device pixels")
// The full-width drawer canvas at 1440×900 (1325×700 stage, 30% above and
// 70% below) fits the default budget at 2× without shrinking.
const lead = fitOverscan(1325, 700, { left: 57.6, right: 57.4, top: 210, bottom: 490 }, 2, "auto")
assert(lead.fitted === 1 && lead.scale === 2, "Drawer canvas at 1440 px fits at exact device pixels")
for (const [w, h, dpr, quality] of [[1764, 820, 2, "auto"], [2404, 820, 2, "auto"], [1325, 700, 3, "economy"], [5000, 3000, 2, "auto"]]) {
  const want = { left: 78, right: 78, top: h * 0.3, bottom: h * 0.7 }
  const fit = fitOverscan(w, h, want, dpr, quality)
  const cw = w + fit.left + fit.right, ch = h + fit.top + fit.bottom
  assert(["left", "right", "top", "bottom"].every((k) => fit[k] >= 0 && fit[k] <= want[k] + 1e-9), "Overscan only ever shrinks")
  assert(fit.fitted === 0 || cw * ch * fit.scale ** 2 <= framebufferBudget(quality).pixels * 1.0001, "Fitted canvas within budget at device pixels")
  assert(fit.fitted < 1 || cw * ch * fit.scale ** 2 <= framebufferBudget(quality).pixels, "Unfitted canvas was within budget")
}
for (const dims of [[1700, 1100], [5000, 8000]]) { const [w, h] = artworkSize(...dims, 4096); assert(w * h * 4 * 4 / 3 <= 112 * 1024 * 1024 / 10 + 1) }
assert.deepEqual(makePaperFibre(64), makePaperFibre(64), "Paper fibre is deterministic")
assert.deepEqual(makeKozoFibre(64), makeKozoFibre(64), "Kozo fibre is deterministic")
{
  // Rough newsprint: deterministic, with its pits a few per cent of the sheet
  // and its specks rare, and a French-folded leaf stiffer than one ply.
  const a = makeGroundwoodFibre(128), b = makeGroundwoodFibre(128)
  assert.deepEqual(a, b, "Groundwood fibre is deterministic")
  let pits = 0, specks = 0
  for (let i = 0; i < 128 * 128; i++) { if (a.marks[i * 4 + 1] > 127) pits++; if (a.marks[i * 4] > 127) specks++ }
  assert(pits / 128 ** 2 > 0.01 && pits / 128 ** 2 < 0.06, `Newsprint pits cover a few per cent of the sheet (${(pits / 128 ** 2 * 100).toFixed(1)} %)`)
  assert(specks / 128 ** 2 < 0.002, "Newsprint specks are rare")
  assert.deepEqual(makeRiceFibre(64), makeRiceFibre(64), "Rice fibre is deterministic")
  // Enlargements' rice paper wrapper: a leaf of its own stock at each end,
  // see-through, limper than the newsprint it wraps, and no heavier cover.
  const book = printPublications.enlargements, rice = paperStocks[book.wrapper?.stock]
  assert(rice?.seeThrough > 0 && rice.seeThrough < 1, "Enlargements' wrapper is a see-through stock")
  const faces = wrapperFaces(book.pages, book.wrapper, rice)
  assert(faces.length === book.pages.length + 4 && faces[1].blank && faces.at(-2).blank && faces[0].paper === rice && faces.at(-1).paper === rice && !faces[2].paper, "The wrapper adds a leaf at each end, blank inside")
  const wrapped = bookLayout({ ...book, pages: faces }, paperStocks.newsprintRough, paperStocks.newsprintRough)
  assert(wrapped.leafCount === 10 && [0, 1, 8, 9].every((leaf) => !wrapped.isCover(leaf)), "A wrapped booklet has no heavier cover")
  assert(wrapped.mechanicsFor(0) === wrapped.mechanicsFor(9) && wrapped.mechanicsFor(1) === wrapped.inner && wrapped.mechanicsFor(0).bendLength < wrapped.inner.bendLength, "The wrapper bends as rice paper, limper than the newsprint")
  // The wrapper lifts off its cover without moving the book; the cover's own
  // turn re-centres it. An unwrapped book centres as before.
  assert.deepEqual([0, 1, 2, 8, 9, 10].map(wrapped.centerFor), [0.5, 0.5, 0, 0, -0.5, -0.5], "A wrapper turns over a still cover")
  // Where the book must move for the open flap, it moves while the flap is
  // clear of the cover: late when lifting off it, early when laying down.
  const spans = [[0, 1], [1, -1], [10, -1], [9, 1]].map(([s, d]) => wrapped.scene(s, { direction: d }).centerSpan)
  assert.deepEqual(spans, [[0.55, 0.95], [0.05, 0.45], [0.55, 0.95], [0.05, 0.45]], "The wrapper's turn moves the book only away from its cover")
  assert(!wrapped.scene(1, { direction: 1 }).centerSpan && turnCenter({ center: 0.5, centerTo: 0.3, centerSpan: [0.55, 0.95] }, Math.PI * 0.5) === 0.5, "Other turns move the book over as usual")
  const plain = bookLayout(book, paperStocks.newsprintRough, paperStocks.newsprintRough)
  assert.deepEqual([0, 1, 7, 8].map(plain.centerFor), [0.5, 0, 0, -0.5], "An unwrapped book centres on its cover and its spine")
  const one = bookLayout({ ...printPublications.offscreen, plies: 1 }, paperStocks.inkjetMatte, paperStocks.inkjetMatte).inner
  const folded = bookLayout(printPublications.offscreen, paperStocks.inkjetMatte, paperStocks.inkjetMatte).inner
  assert(printPublications.offscreen.plies === 2 && folded.bendLength > one.bendLength * 1.2 && folded.bendLength < one.bendLength * 1.35 && Math.abs(folded.thickness / one.thickness - 2) < 1e-9, "A French-folded leaf is two plies thick and bends between loose and bonded plies")
}
{
  // Every fibre tile tiles, and the kozo sheet keeps the average density of
  // the pulp sheet (its strands are centred, so the look-through averages 1).
  const alphaMean = (bytes) => { let sum = 0; for (let i = 3; i < bytes.length; i += 4) sum += bytes[i]; return sum / (bytes.length / 4) / 255 }
  const kozo = makeKozoFibre(128)
  assert(Math.abs(alphaMean(kozo) - 0.5) < 0.02, "Kozo density centred on 0.5")
  for (const bytes of [makePaperFibre(64), kozo]) assert(bytes.every((value) => Number.isFinite(value)) && bytes.some((value, i) => i % 4 === 3 && value !== bytes[3]), "Fibre tile is finite and varies")
}
console.log("PASS native-pixel framebuffer within budget (no fractional resample), overscan fitted to the budget, bounded artwork textures, deterministic fibre (pulp, kozo, groundwood and rice), newsprint pits and specks in range, rice paper wrapper, French-folded leaves")

{
  // A folded book (bookLayout's fold: a phone). The curl: flat on the left at
  // fold 0, face down under the page at 1, standing out its radius at the spine.
  const p = [0, 0, 0], n = [0, 0, 0], r = 0.08, z0 = 0.01, near = (a, b, e = 1e-9) => Math.abs(a - b) < e
  foldPoint(0, r, z0, 0.7, 0.2, p, n)
  assert(near(p[0], -0.7) && near(p[2], z0) && near(n[2], 1), "Unfolded, the sheet lies flat on the left, face up")
  foldPoint(1, r, z0, 1, 0, p, n)
  assert(near(p[0], 1 - PI * r) && near(p[2], z0 - 2 * r) && near(n[2], -1), "Folded, it lies face down under the page, short by the curl")
  foldPoint(0.5, r, z0, PI * r / 2, 0, p, n)
  assert(near(p[0], -r) && near(n[0], -1) && near(foldReach(1, r), r) && near(foldReach(0, r), 1), "The curl stands out its radius from the spine")
  for (let i = 1; i <= 64; i++) { const s = i / 64, h = 1e-6, q = [0, 0, 0]; foldPoint(0.6, r, z0, s, 0, q); foldPoint(0.6, r, z0, s - h, 0, p); assert(Math.abs(Math.hypot(q[0] - p[0], q[2] - p[2]) / h - 1) < 1e-4, "Folding never stretches the sheet") }
  assert(stackFoldAt({ fold: 1, foldTo: 0 }, 0) === 1 && stackFoldAt({ fold: 1, foldTo: 0 }, PI * 0.6) === 0 && stackFoldAt({ fold: 0, foldTo: 1 }, PI * 0.4) === 0 && stackFoldAt({ fold: 0, foldTo: 1 }, PI) === 1, "The pages behind unfold early in a turn onto the back cover and fold late in one from it")
  for (const [id, stock] of [["pitchfork", "laserBond"], ["enlargements", "newsprintRough"], ["offscreen", "inkjetMatte"], ["hohhot", "uncoated"]]) {
    const pub = printPublications[id], pages = id === "enlargements" ? wrapperFaces(pub.pages, pub.wrapper, paperStocks[pub.wrapper.stock]) : pub.pages
    const L = bookLayout({ ...pub, pages }, paperStocks[stock], paperStocks[stock], { fold: true }), max = L.maxSpread, closed = pages.length % 2 === 0
    const open = bookLayout({ ...pub, pages }, paperStocks[stock], paperStocks[stock]), flat = bookLayout({ ...pub, pages }, paperStocks[stock], paperStocks[stock], { fold: false })
    assert(L.fold && !open.fold && JSON.stringify(open.scene(2)) === JSON.stringify(flat.scene(2)), `${id}: only fold folds`)
    for (let s = 0; s <= max; s++) {
      assert(L.centerFor(s) === (closed && s === max ? -0.5 : 0.5), `${id}: folded, the camera stays on the page`)
      const rest = L.scene(s), left = rest.stacks.find((x) => x.side < 0), right = rest.stacks.find((x) => x.side > 0)
      if (left && right) assert(left.fold === 1 && left.foldTop === right.top && right.rise === 0, `${id} ${s}: the pages behind curl from the page's own height, the binding flat`)
      if (s < max) {
        // A turn on wraps its leaf exactly onto the next spread's curl; a turn
        // back unwraps it from this spread's: no step at either hand-over.
        const on = L.scene(s, { direction: 1 }), after = L.scene(s + 1).stacks.find((x) => x.side < 0)
        if (on.wrap) assert(after && near(on.foldRadius, after.radius) && near(on.foldTop, after.foldTop) && near(on.leaf.endTop, on.foldTop), `${id} ${s}: the wrap ends on the next spread's curl`)
        else assert(closed && s === max - 1 && on.stacks[0].fold === 1 && on.stacks[0].foldTo === 0, `${id} ${s}: only the turn onto the back cover lands open`)
        const back = L.scene(s + 1, { direction: -1 }), here = rest.stacks.find((x) => x.side < 0)
        if (back.unwrap) assert(s > 0 ? here && near(back.foldRadius, after.radius) && near(back.foldTop, after.foldTop) : true, `${id} ${s}: the unwrap starts from the curl`)
        if (here && after) assert(after.radius > here.radius, `${id} ${s}: each leaf wrapped round lies outside the ones before`)
      }
    }
    const mesh = fillFold(createGrid(16, 4), stackFoldPose(L.scene(2).stacks[0], 1, L.aspect))
    assert(mesh.vertices.every(Number.isFinite), `${id}: the folded mesh is finite`)
  }
  assert(foldRadius(0) > 0.05 && foldRadius(0) < 0.1, "The curl is a loose fold, a few per cent of the page width")
  const phone = bookCamera({ stageWidth: 350, stageHeight: 437, aspect: printPublications.pitchfork.aspect, center: 0.5, fold: true })
  const spread = bookCamera({ stageWidth: 350, stageHeight: 437, aspect: printPublications.pitchfork.aspect, center: 0 })
  const width = (camera, a, b) => projectToStage(camera, [b, 0, 0], 350, 437)[0] - projectToStage(camera, [a, 0, 0], 350, 437)[0]
  assert(width(phone, 0, 1) > width(spread, 0, 1) * 1.7 && projectToStage(phone, [-foldRadius(0.01), 0, 0], 350, 437)[0] > 0 && projectToStage(phone, [1, 0, 0], 350, 437)[0] < 350, "On a phone the folded page is near twice an open spread's, its curl and fore-edge on the stage")
}
console.log("PASS folded book: the curl never stretches the sheet, wraps and unwraps hand over without a step, the camera stays on the page, the page twice the size on a phone")

{
  const book = printPublications.pitchfork, A = book.aspect, m = paperMechanics(paperStocks.coated)
  const grid = createGrid(64, 26), start = performance.now()
  for (let i = 0; i < 300; i++) fillLeaf(grid, leafPose({ theta: (i % 60) / 60 * PI, bend: 0.5, tilt: -0.3, grip: [1, -A / 2], aspect: A, mech: m }))
  console.log(`CPU leaf rebuild: ${((performance.now() - start) / 300).toFixed(3)} ms for ${grid.vertices.length / 8} vertices`)
}
