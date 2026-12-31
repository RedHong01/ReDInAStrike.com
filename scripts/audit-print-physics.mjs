// Geometry and motion invariants of the print mockup's paper model. Pure math:
// no browser, no GPU. Run with `npm run audit:print-physics`.
import assert from "node:assert/strict"
import { performance } from "node:perf_hooks"
import { printPublications, paperStocks } from "../src/print-mockup-data.js"
import {
  paperMechanics, restingBend, foldTilt, leafPose, leafPoint, stackPose, bookLayout, heldPose, solveGrip, turnCenter,
  springStep, bookCamera, cameraRay, projectToStage, rayAtHeight, hitStack, createGrid, fillLeaf, framebufferSize, framebufferBudget, fitOverscan,
  leafLanding, leafRest, heightOf, liftWeight, wrapperFaces, foldPoint, rollReach, rollFrame, rollOutline, sheetRoll, sheetLies, fanShares, fanOutline, hitFan, fanStrip, FAN_STRIP, FOLD_GRID, stackFoldAt, fillFold, freeFold, glide, glideAt, smoothstep,
  landingAngle, landingBrake, carried, mix, stepLeaf, liftGoal, LIFT_SECONDS, GLIDE_SECONDS, FOLDED_GLIDE_SECONDS,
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
let worstLength = 0, worstArched = 0, worstGap = Infinity, worstEndpoint = 0, poses = 0, samples = 0, worstGapAt = null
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
        const pose = leafPose({ theta, bend: restingBend(theta, m) + extra, tilt, grip, aspect: A, mech: m, side: leaf.side, rise0: leaf.rise0, rise1: leaf.rise1, base0: leaf.base0, base1: leaf.base1, lies0: leaf.lies0, lies1: leaf.lies1 })
        poses++
        // (Bent over the arch in which a stapled booklet's page lies, it is a little longer or shorter: a page let go or
        // held by its edge a few tenths of a per cent.)
        const stretch = (off) => { if (leaf.lies0) worstArched = Math.max(worstArched, Math.abs(off)); else worstLength = Math.max(worstLength, Math.abs(off)) }
        for (const y of [-A / 2, 0, A / 2]) { let L = 0; leafPoint(pose, 0, y, p); for (let j = 1; j <= 120; j++) { leafPoint(pose, j / 120, y, q); L += dist(p, q); p.splice(0, 3, ...q) } stretch(L - 1) }
        for (const s of [0.3, 1]) { let L = 0; leafPoint(pose, s, -A / 2, p); for (let j = 1; j <= 120; j++) { leafPoint(pose, s, -A / 2 + A * j / 120, q); L += dist(p, q); p.splice(0, 3, ...q) } stretch(L / A - 1) }
        // Clearance above the stack the leaf is leaving and the one it lands on.
        for (const stack of scene.stacks) {
          const sp = stackPose({ side: stack.side, aspect: A, mech: m, rise: stack.rise, base: stack.base, lies: stack.lies })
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
          const restPose = k === 0 ? stackPose({ side: leaf.side, aspect: A, mech: m, rise: leaf.rise0, base: leaf.base0, lies: leaf.lies0 }) : stackPose({ side: -leaf.side, aspect: A, mech: m, rise: leaf.rise1, base: leaf.base1, lies: leaf.lies1 })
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
assert(worstLength < 0.002 && worstArched < 0.02, `Paper keeps its dimensions (worst ${(worstLength * 100).toFixed(3)}%, over an arch ${(worstArched * 100).toFixed(3)}%)`)
assert(worstGap > 0, `The turning leaf never dips into the stack below: ${JSON.stringify(worstGapAt)}`)
assert(worstEndpoint < 1e-6, `No snap where a turn starts or lands (${worstEndpoint})`)
console.log(`PASS ${poses.toLocaleString()} poses / ${samples.toLocaleString()} clearance samples: length error ${(worstLength * 100).toFixed(3)}% (over an arch ${(worstArched * 100).toFixed(1)}%), min clearance ${worstGap.toFixed(5)} page widths, endpoint error ${worstEndpoint.toExponential(1)}`)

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

/* A page that a finger carries over (the booklets on the cards) is paper: bent one way at a time, hardly stretched,
   its edge one bow and no wave, its far end not far behind. As a piece of cloth, which it was once, its edge waved
   by 7 hundredths of a page, it was stretched by a third and its far end came 1.8 radians late. */
{
  const papers = { hohhot: "uncoated", pitchfork: "laserBond", enlargements: "newsprintRough", rice: "ricePaper" }, most = { wave: 0, stretch: 0, late: 0, gap: Infinity }, bends = []
  for (const [id, stock] of Object.entries(papers)) {
    const book = printPublications[id] || printPublications.enlargements, A = book.aspect, layout = bookLayout({ ...book, wrapper: null }, { ...paperStocks[stock] }, paperStocks[stock]), scene = layout.scene(1, { direction: 1 }), { leaf } = scene, m = layout.mechanicsFor(leaf.leafIndex)
    let bend = 0
    for (const at of [-0.8, -0.66, -0.4, -0.26, 0.5]) for (let i = 0; i <= 50; i++) {
      const hand = carried(i / 50, at, m), held = { ...hand, curl: { much: hand.curl, at }, grip: [0.97, at * A / 2], aspect: A, mech: m, side: leaf.side }, alone = leafPose(held), pose = leafPose({ ...held, rise0: leaf.rise0, rise1: leaf.rise1, base0: leaf.base0, base1: leaf.base1, lies0: leaf.lies0, lies1: leaf.lies1 })
      const point = (s, y) => leafPoint(pose, s, y * A / 2, [0, 0, 0]), facing = (y) => { const out = [0, 0, 0]; leafPoint(pose, 1, y * A / 2, [0, 0, 0], out); return out }
      bend = Math.max(bend, pose.beta)
      // Its edge beside the straight line from corner to corner: to one side only.
      const edge = Array.from({ length: 41 }, (_, j) => point(1, j / 20 - 1)), off = edge.map((e, j) => [0, 2].map((k) => e[k] - mix(edge[0][k], edge[40][k], j / 40))), bow = off.reduce((a, b) => (Math.hypot(...b) > Math.hypot(...a) ? b : a)), far = Math.hypot(...bow) || 1
      most.wave = Math.max(most.wave, -Math.min(...off.map((o) => (o[0] * bow[0] + o[1] * bow[1]) / far)))
      const [near, end] = [facing(at), facing(-Math.sign(at))]
      most.late = Math.max(most.late, Math.acos(Math.min(1, near[0] * end[0] + near[1] * end[1] + near[2] * end[2])))
      // (Without the arch it lies in, which has its own share: above.)
      const spot = (a, b) => leafPoint(alone, a / 24, b * A / 24, [0, 0, 0])
      for (let a = 3; a < 24; a++) for (let b = -12; b < 12; b++) { const here = spot(a, b); for (const [c, d] of [[1, 0], [0, 1], [1, 1]]) most.stretch = Math.max(most.stretch, Math.abs(dist(here, spot(a + c, b + d)) / Math.hypot(c / 24, d * A / 24) - 1)) }
      for (const stack of scene.stacks) {
        const lies = stackPose({ side: stack.side, aspect: A, mech: m, rise: stack.rise, base: stack.base, lies: stack.lies })
        for (let a = 1; a <= 20; a++) for (let b = -4; b <= 4; b++) { const here = point(a / 20, b / 4), s = stack.side * here[0]; if (s > 0.001 && s < 1 && Math.abs(here[1]) < A / 2) most.gap = Math.min(most.gap, here[2] - leafPoint(lies, s, here[1], [0, 0, 0])[2]) }
      }
      if (i === 0 || i === 50) for (const y of [-1, 0, 1]) for (const s of [0, 0.5, 1]) assert(dist(point(s, y), leafPoint(leafPose({ theta: i ? PI : 0, grip: [1, 0], aspect: A, mech: m, side: leaf.side, rise0: leaf.rise0, rise1: leaf.rise1, base0: leaf.base0, base1: leaf.base1, lies0: leaf.lies0, lies1: leaf.lies1 }), s, y * A / 2, [0, 0, 0])) < 1e-6, "Carried from rest to rest")
    }
    bends.push(bend)
  }
  assert(most.wave < 0.02, `The edge of a carried page is one bow (it waves by ${most.wave.toFixed(3)} page widths)`)
  assert(most.stretch < 0.08, `A carried page is bent, not stretched (${(most.stretch * 100).toFixed(1)} %)`)
  assert(most.late < 0.9, `The far end of a carried page follows closely (${most.late.toFixed(2)} radians behind)`)
  assert(most.gap > -1e-4, `A carried page does not go into the pile (${most.gap.toFixed(4)})`)
  assert(bends.every((b, i) => !i || b > bends[i - 1] + 0.02), `The stiffer the paper, the less it is bent (${bends.map((b) => b.toFixed(2))})`)
  console.log(`PASS a page carried over by a finger is paper: its edge one bow (waves ${most.wave.toFixed(3)} page widths), stretched by ${(most.stretch * 100).toFixed(1)} % at most, its far end ${most.late.toFixed(2)} radians behind; bent by ${bends.map((b) => b.toFixed(2)).join(" < ")} (uncoated, bond, newsprint, rice paper)`)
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
  // A click: half a page width, from rest to rest.
  const all = GLIDE_SECONDS.auto, g = glideAt(0.5), x = film(g, () => 0, all, all + 0.2), v = steps(x), a = steps(v)
  assert(g.x === 0 && g.left === 0 && g.v === 0, "The book ends exactly where it is bound for, and lies still")
  assert(x.every((q, i) => i === 0 || q <= x[i - 1] + 1e-12), "It goes there without swinging past")
  assert(peak(v) < 0.5 * 1.9 / all && peak(a) < 0.5 * 5.9 / all ** 2 && Math.abs(x[0] - 0.5) < 1e-5, "It sets off softly: no faster and no harder than the smoothest way there is")
  // The same way at any refresh rate.
  const after = (hz) => { const q = glideAt(0.5); for (let i = 0; i < hz / 2; i++) glide(q, 0, 1 / hz, all); return q.x }
  for (const hz of [30, 60, 144]) assert(Math.abs(after(hz) - after(120)) < 1e-6, `${hz} Hz: the book goes the same way`)
  // Sent back half way it turns round: its speed never jumps.
  const back = steps(film(glideAt(0.5), (t) => (t < all * 0.45 ? 0 : 0.5), all, all * 2))
  assert(peak(steps(back)) < 5.4 / all ** 2 && Math.abs(back.at(-1)) < 1e-9, "Sent back half way, it slows down and turns round")
  // A hand that trembles does not shake the book.
  const shake = film(glideAt(0.25), (t) => 0.25 + 0.03 * Math.sin(2 * PI * 6 * t), GLIDE_SECONDS.held, 2)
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
    glide(book, turnCenter(turn, theta), dt, GLIDE_SECONDS.held)
    const pointer = 0.45 - 0.75 * smoothstep(0, 0.6, t)
    ;[theta, speed] = springStep(theta, speed, solveGrip(turn.leaf, layout, grip, 0, pointer + book.x + book.v * 2 / mech.omegaFollow), mech.omegaFollow, 1, dt)
    leafPoint(heldPose(turn.leaf, layout, grip, 0, theta), ...grip, p)
    if (t > 0.9) slip = Math.max(slip, Math.abs(p[0] - book.x - pointer))
  }
  assert(slip < 0.008, `A page held still stays under the hand while the book moves over (worst ${slip.toFixed(4)} page widths)`)
  // In a window that is not wide the page needs the room the book still lies in:
  // it comes down as the book clears it, and stays inside the window.
  const F = 1 / 60, sizes = { "1512": [1337, 660, 87], "1024": [877, 501, 73], "820": [760, 434, 30], "a phone": [354, 443, 18] }
  let farthest = 0, latest = 0
  for (const [name, [width, height, bleed]] of Object.entries(sizes)) for (const id of Object.keys(printPublications)) {
    const book = printPublications[id], version = book.versions?.[0], stock = paperStocks[version?.stock || book.stock], fold = height >= width * 0.9
    const pages = wrapperFaces(version?.pages || book.pages, book.wrapper, book.wrapper && paperStocks[book.wrapper.stock]), layout = bookLayout({ ...book, pages }, stock, stock, { fold }), { aspect, maxSpread } = layout
    const camera = bookCamera({ stageWidth: width, stageHeight: height, aspect, fold }), half = camera.halfH * width / height * (1 + 2 * bleed / width), room = { left: half, right: half, distance: camera.distance }
    for (const [spread, direction] of fold ? [[maxSpread - 1, 1], [maxSpread, -1]] : book.wrapper ? [[1, 1], [maxSpread - 1, -1]] : [[0, 1], [maxSpread, -1]]) for (const flick of [false, true]) {
      const scene = layout.scene(spread, { direction }), { leaf } = scene, own = layout.mechanicsFor(leaf.leafIndex), grip = [0.95, -aspect * 0.3], place = glideAt(scene.center)
      const t = { theta: flick ? 0.5 : 0, thetaVel: flick ? 9 : 0, bend: 0, bendVel: 0, tilt: 0, tiltVel: 0, grip, target: PI }
      let clock = flick ? 1 : 0, time = 0, out = 0, laid = 0, rose = 0
      for (; time < 4 && t.theta < PI * 0.99; time += F) {
        glide(place, turnCenter(scene, t.theta, 1), F, (fold ? FOLDED_GLIDE_SECONDS : GLIDE_SECONDS)[flick ? "free" : "auto"])
        clock += F
        const held = clock < LIFT_SECONDS
        if (!held) laid = Math.max(laid, t.theta)
        const down = Math.max(landingAngle(leaf, layout, grip, true, place.x, scene.centerTo, room), laid, Math.min(PI, PI * ((scene.centerSpan?.[0] ?? 0) + 0.05)))
        const omega = held ? 26 : down === PI ? own.omegaRelease : landingBrake(own.omegaRelease, t.thetaVel, down - t.theta)
        stepLeaf(t, { goal: held ? Math.min(liftGoal(clock), down) : down, omega, held }, own, aspect, F)
        if (!held) rose = Math.max(rose, laid - t.theta)
        const pose = leafPose({ theta: t.theta, bend: t.bend, tilt: t.tilt, grip, aspect, mech: own, side: leaf.side, rise0: leaf.rise0, rise1: leaf.rise1, base0: leaf.base0, base1: leaf.base1, lies0: leaf.lies0, lies1: leaf.lies1 })
        for (const y of [aspect / 2, -aspect / 2]) { leafPoint(pose, 1, y, p); out = Math.max(out, Math.abs(p[0] - place.x) / (1 - p[2] / camera.distance) - half) }
      }
      assert(rose < 0.02, `${id}, ${name}: a page that has come down does not rise again (${(rose * 180 / PI).toFixed(0)}°)`)
      assert(time < 2.2, `${id}, ${name}: the page and its book do not wait for each other for ever (${time.toFixed(2)} s)`)
      // (Rice paper swings a little wider.)
      assert(out < (own.drape ? 0.2 : 0.07), `${id}, ${name}, ${flick ? "flick" : "click"} at spread ${spread}: the page stays inside the window (${(out * 100).toFixed(0)} % of a page outside)`)
      farthest = Math.max(farthest, out); latest = Math.max(latest, time)
    }
  }
  console.log(`PASS a page comes down as its book makes room for it: at four window sizes never more than ${(farthest * 100).toFixed(0)} % of a page past the edge, down after ${latest.toFixed(1)} s at the latest`)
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
      const world = leafPoint(stackPose({ side, aspect: A, mech: layout.inner, rise: stack.rise, base: stack.base, lies: stack.lies }), s, y, [0, 0, 0])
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
      const pose = (theta, bend = 0) => leafPose({ theta, bend, tilt: foldTilt([1, -A / 2], A, m, theta), grip: [1, -A / 2], aspect: A, mech: m, side: leaf.side, rise0: leaf.rise0, rise1: leaf.rise1, base0: leaf.base0, base1: leaf.base1, lies0: leaf.lies0, lies1: leaf.lies1 })
      const start = leafLanding(pose(0), leaf), end = leafLanding(pose(PI), leaf)
      assert(start.from === 1 && start.to === 0 && end.from === 0 && end.to === 1, "A leaf at rest belongs wholly to its stack")
      const p = [0, 0, 0]
      for (const theta of [0, PI]) for (let a = 0; a <= 20; a++) for (let b = 0; b <= 6; b++) {
        leafPoint(pose(theta), a / 20, (b / 6 - 0.5) * A, p)
        const lies = theta ? leaf.lies1 : leaf.lies0 // (a stapled booklet's page in its arch)
        assert(liftWeight(p[2] - (lies ? heightOf(lies, Math.abs(p[0])) : leafRest(leaf, theta))) === 0, "A resting leaf casts no shadow of its own")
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
  // A folded book (bookLayout's fold: a phone). The pages before the one that
  // faces the viewer are rolled back round the spine, loosely: each comes out
  // behind that page turned a little further than the one inside it.
  const p = [0, 0, 0], q = [0, 0, 0], n = [0, 0, 0], near = (a, b, e = 1e-9) => Math.abs(a - b) < e, A = 1.3, z0 = 0.01
  const roll = sheetRoll({ foot: 0.05, head: 0.19, aspect: A })
  foldPoint(roll, 0, z0, 0.7, 0.2, p, n)
  assert(near(p[0], -0.7) && near(p[1], 0.2) && near(p[2], z0) && near(n[2], 1), "Unfolded, the sheet lies flat on the left, face up")
  foldPoint(roll, 1, z0, 1, A / 2, p, n)
  assert(n[2] < -0.98 && near(n[0], 0, 1e-6) && p[2] < z0 - 0.1 && p[1] > A / 2 + 0.12 && p[0] > 0.3 && p[0] < 0.7, "Folded, it lies face down behind the page, its head above the page's")
  foldPoint(roll, 1, z0, 1, -A / 2, p)
  assert(p[1] > -A / 2 + 0.1, "At the foot nothing of it shows")
  for (const [y, asked] of [[-A / 2, 0.05], [A / 2, 0.19]]) {
    let far = 0
    for (let i = 0; i <= 800; i++) { foldPoint(roll, 1, z0, i / 800, y, p); far = Math.max(far, -p[0]) }
    assert(near(far, asked, 0.004) && near(rollReach(roll, y), asked), `The roll stands out as far as asked, narrow at the foot and wide at the head (${far.toFixed(3)})`)
  }
  let stretch = 0
  for (const fold of [0, 0.3, 0.55, 1]) for (const lift of [0, 0.4]) for (let i = 0; i < 1500; i++) {
    const h = 1e-5, s = 0.02 + 0.96 * ((i * 0.618034) % 1), y = (((i * 0.414214) % 1) - 0.5) * A * 0.98, t = i * 2.4
    foldPoint(roll, fold, z0, s, y, p, null, lift); foldPoint(roll, fold, z0, s + Math.cos(t) * h, y + Math.sin(t) * h, q, null, lift)
    stretch = Math.max(stretch, Math.abs(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / h - 1))
  }
  assert(stretch < 1e-6, `Rolling never stretches the sheet (${stretch.toExponential(1)})`)
  {
    // A leaf that comes down beside the page goes on into its roll: near the spine
    // the two are the same sheet, however far it still stands off the page.
    const m = paperMechanics({ ...paperStocks.laserBond })
    for (const [side, theta] of [[1, PI - 0.45], [1, PI - 0.1], [-1, 0.3]]) for (const s of [0, 0.1, 0.3]) for (const y of [-0.6, 0, 0.6]) {
      const pose = leafPose({ theta, aspect: A, mech: m, side, rise0: 0, rise1: 0, base0: z0, base1: z0 })
      leafPoint(pose, s, y, p); foldPoint(roll, 0, z0, s, y, q, null, side > 0 ? PI - pose.alpha : pose.alpha)
      assert(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-9, "The leaf goes over into its roll without a step")
    }
    // Its outline on the screen is one line of the cone, where it faces past the eye.
    const eye = [0.4, 0.09, 2.7], line = rollOutline({ roll, fold: 1, z0 }, eye), at = (k) => line[0].map((v, i) => v + (line[1][i] - v) * k)
    assert(rollOutline({ roll, fold: 0.2, z0 }, eye) === null, "A sheet that has hardly begun to fold has no outline but its edges")
    for (const k of [0, 0.4, 1]) { const v = at(k); let best = 1; for (let i = 0; i <= 4000; i++) { foldPoint(roll, 1, z0, i / 4000 * 0.5, -A / 2 + A * k, p, n); if (Math.hypot(p[0] - v[0], p[1] - v[1], p[2] - v[2]) < 0.004) best = Math.min(best, Math.abs(n[0] * (eye[0] - p[0]) + n[1] * (eye[1] - p[1]) + n[2] * (eye[2] - p[2])) / Math.hypot(...eye.map((e, j) => e - p[j]))) } assert(best < 0.02, "The roll's outline is where the paper turns away from the eye") }
  }
  for (let count = 0; count <= 14; count++) {
    const now = fanShares(count), then = fanShares(count + 1)
    assert(now.length === count && (!count || now.at(-1) === 1) && now.every((v, i) => v > 0.05 && v <= 1 && (!i || v > now[i - 1] + 0.005)), `${count} sheets: each turned further than the one inside it, the outermost all the way`)
    assert(now.every((v, i) => then[i] < v), "A new sheet takes the outside, and those inside close up")
  }
  assert(stackFoldAt({ fold: 1, foldTo: 0 }, 0) === 1 && stackFoldAt({ fold: 1, foldTo: 0 }, PI * 0.6) === 0 && stackFoldAt({ fold: 0, foldTo: 1 }, PI * 0.4) === 0 && stackFoldAt({ fold: 0, foldTo: 1 }, PI) === 1, "A hand takes the pages behind along: they unfold early in a turn onto the back cover and fold late in one from it")
  let deepest = 0, least = 1, sheets = 0
  for (const [id, stock] of [["pitchfork", "laserBond"], ["specimen", "laserBond"], ["enlargements", "newsprintRough"], ["offscreen", "inkjetMatte"], ["offscreen", "redPetSilver"], ["hohhot", "uncoated"]]) {
    const pub = printPublications[id], pages = id === "enlargements" ? wrapperFaces(pub.pages, pub.wrapper, paperStocks[pub.wrapper.stock]) : pub.pages
    const L = bookLayout({ ...pub, pages }, paperStocks[stock], paperStocks[stock], { fold: true }), max = L.maxSpread, closed = pages.length % 2 === 0, a = L.aspect
    const open = bookLayout({ ...pub, pages }, paperStocks[stock], paperStocks[stock]), flat = bookLayout({ ...pub, pages }, paperStocks[stock], paperStocks[stock], { fold: false })
    assert(L.fold && !open.fold && JSON.stringify(open.scene(2)) === JSON.stringify(flat.scene(2)), `${id}: only fold folds`)
    for (let s = 0; s <= max; s++) {
      assert(L.centerFor(s) === (closed && s === max ? -0.5 : s === 0 ? 0.5 : L.centerFor(1)), `${id}: folded, the camera stays on the page and its roll`)
      const rest = L.scene(s), left = rest.stacks.find((x) => x.side < 0), right = rest.stacks.find((x) => x.side > 0)
      if (left && right) assert(left.fold === 1 && left.foldTop === right.top && right.rise === 0, `${id} ${s}: the pages behind roll back from the page's own height, the binding flat`)
      if (left && right) {
        // The sheets as they lie: one round the other, all behind the pages in
        // front, and seen no further down than their strip of artwork reaches.
        const fan = L.fan(s).map((sheet) => ({ ...sheet, fold: 1, z0: left.foldTop - sheet.drop, over: left.foldTop })), c = L.centerFor(s)
        assert(fan.length === s && fan[0]?.down === pages[0] && fan.at(-1).up === left.page, `${id} ${s}: the front cover lies inside, the page turned last outside`)
        for (let i = 0; i < fan.length; i++) for (const y of [-a / 2, 0, a / 2]) {
          const [h0, k0] = sheetLies(fan[i]), high = h0 + k0 * y
          assert(high < -0.004, `${id} ${s}: every sheet lies clear behind the pages in front (${high.toFixed(4)})`)
          if (i) { const [h1, k1] = sheetLies(fan[i - 1]); assert(h1 + k1 * y > high + 0.0004 && rollReach(fan[i].roll, y) > rollReach(fan[i - 1].roll, y), `${id} ${s}: the sheets lie one round the other`) }
        }
        for (const [w, h] of [[354, 442.5], [280, 350], [600, 560]]) {
          const camera = bookCamera({ stageWidth: w, stageHeight: h, aspect: a, center: c, rise: L.riseFor(c), fold: true }), seen = (v) => projectToStage(camera, v, w, h)
          const page = seen([1, 0, 0])[0] - seen([0, 0, 0])[0], top = seen([0.5, a / 2, left.foldTop])[1]
          const crest = seen(foldPoint(fan.at(-1).roll, 1, fan.at(-1).z0, 1, a / 2, [0, 0, 0])), rise = (top - crest[1]) / page
          least = Math.min(least, rise)
          const [ends] = [rollOutline(fan.at(-1), camera.eye).map(seen)]
          assert(rise > 0.07 && crest[1] > 0 && ends.every(([x]) => x > 0) && seen([1, 0, 0])[0] < w && seen([0, -a / 2, 0])[1] <= h + 0.01, `${id} ${s} at ${w}: the page, its roll and the heads above it lie on the stage (${rise.toFixed(3)} of a page shows)`)
          for (const more of [0, 0.5, 1]) for (const sheet of L.fan(s, more)) for (let x = 0; x <= 1; x += 0.05) {
            // A ray over the page's head, on to the sheet behind it.
            const one = { ...sheet, fold: 1, z0: left.foldTop - sheet.drop }, eye = camera.eye, d = [x - eye[0], a / 2 - eye[1], left.foldTop - eye[2]], [g, t, face] = rollFrame(one.roll, 1, one.roll.taken), dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], tip = [0, -one.roll.tip, one.z0]
            const k = dot(tip.map((v, i) => v - eye[i]), face) / dot(d, face), v = eye.map((e, i) => e + d[i] * k - tip[i]), u1 = dot(v, g), u2 = dot(v, t), ss = u1 * Math.sin(one.roll.taken) + u2 * Math.cos(one.roll.taken), yy = u1 * Math.cos(one.roll.taken) - u2 * Math.sin(one.roll.taken) - one.roll.tip
            if (ss > 0 && ss < 1) deepest = Math.max(deepest, a / 2 - yy)
          }
          if (w === 354) {
            const ray = (point) => { const [x, y] = seen(point); return cameraRay(camera, x, y, w, h) }
            for (const sheet of fan) assert(hitFan(ray(foldPoint(sheet.roll, 1, sheet.z0, 0.97, a / 2 - 0.02, [0, 0, 0])), fan), `${id} ${s}: a press on a page that shows behind meets it`)
            assert(hitFan(ray([-rollReach(fan.at(-1).roll, 0) * 0.5, 0, 0]), fan) && !hitFan(ray([0.99, a / 2 + 0.1, 0]), fan) && fanOutline(fan).every((v) => v.every(Number.isFinite)), `${id} ${s}: so does one on the roll, and none beside them`)
            for (const y of [-0.4, 0, 0.4]) assert(!hitFan(ray([-rollReach(fan.at(-1).roll, y * a) - 0.1, y * a, 0]), fan), `${id} ${s}: the bare table left of the roll is no page`)
          }
        }
        L.fan(s, 0.001).forEach((sheet, i) => assert(Math.abs(sheet.share - fan[i].share) < 0.002 && Math.abs(sheet.drop - fan[i].drop) < 1e-5 && Math.abs(sheet.roll.taken - fan[i].roll.taken) < 0.002, `${id} ${s}: they close up from where they lie as one more comes round`))
        sheets += fan.length
      }
      if (s < max) {
        // A turn on wraps its leaf round to become the outermost sheet of the next
        // spread; a turn back takes this spread's from there: no step at either end.
        const on = L.scene(s, { direction: 1 }), after = L.scene(s + 1).stacks.find((x) => x.side < 0), near2 = (u, v) => u.length === v.length && u.every((x, i) => near(x, v[i]))
        if (on.wrap) assert(after && near(on.foldTop, after.foldTop) && near(on.leaf.endTop, on.foldTop) && near2(L.fan(s, 1).flatMap((x) => [x.share, x.drop]), L.fan(s + 1).slice(0, -1).flatMap((x) => [x.share, x.drop])), `${id} ${s}: the wrap ends as the next spread lies`)
        else assert(closed && s === max - 1 && on.stacks[0].fold === 1 && on.stacks[0].foldTo === 0, `${id} ${s}: only the turn onto the back cover lands open`)
        const back = L.scene(s + 1, { direction: -1 }), here = rest.stacks.find((x) => x.side < 0), tops = (scene) => scene.stacks.find((x) => x.side < 0)?.foldTops
        if (back.unwrap) assert(near(back.foldTop, after.foldTop), `${id} ${s}: the unwrap starts from there`)
        if (here && right) assert(near(tops(on)[0], here.foldTop) && (!on.wrap || near(tops(on)[1], after.foldTop)) && (!back.unwrap || near(tops(back)[1], here.foldTop)), `${id} ${s}: the pages behind sink and rise by a leaf as it leaves and lands`)
      }
    }
    const mesh = fillFold(createGrid(...FOLD_GRID), { ...L.fan(2)[1], fold: 1, z0, from: FAN_STRIP.head })
    assert(mesh.vertices.every(Number.isFinite) && Math.abs(Math.min(...Array.from({ length: mesh.vertices.length / 8 }, (_, i) => mesh.vertices[i * 8 + 7])) - (1 - FAN_STRIP.head / a)) < 1e-6, `${id}: a strip's mesh is the head of its sheet`)
    // What is drawn is what all this was asked of: each corner of the mesh lies where
    // foldPoint has it (but for the hair beyond the spine), and one that is a turning
    // leaf in part goes all the way from the one to the other.
    for (const fold of [0, 0.4, 1]) for (const lift of [0, 0.3]) {
      const one = { ...L.fan(2)[1], fold, lift, z0 }, grid = fillFold(createGrid(...FOLD_GRID), one), was = Float32Array.from(grid.vertices), q = [0, 0, 0], m = [0, 0, 0]
      const pose = leafPose({ theta: PI - lift, bend: 0.2, tilt: 0.1, aspect: a, mech: L.inner, side: 1, rise0: 0, rise1: 0, base0: z0, base1: z0 })
      const off = (vertices, at, sign) => { let most = 0; for (let i = 0; i < vertices.length; i += 8) { const s = vertices[i + 6]; if (s < 0) continue; at(s, (vertices[i + 7] - 0.5) * a); most = Math.max(most, Math.hypot(vertices[i] - q[0], vertices[i + 1] - q[1], vertices[i + 2] - q[2]), Math.hypot(...m.map((v, k) => vertices[i + 3 + k] - sign * v))) } return most }
      assert(off(was, (s, y) => foldPoint(one.roll, fold, z0, s, y, q, m, lift), 1) < 1e-5, `${id}: the sheet that is drawn is the one that was worked out (fold ${fold}, lift ${lift})`)
      assert(off(freeFold(grid, pose, 1).vertices, (s, y) => leafPoint(pose, s, y, q, m), -1) < 1e-5, `${id}: a leaf that begins to go round is drawn as it hangs in the air`)
    }
    const cells = pages.map((_, i) => fanStrip(i, pages.length)), [sw, sh] = cells[0].sheet
    assert(cells.every((v, i) => v.x >= v.pad && v.y >= v.pad && v.x + v.width + v.pad <= sw && v.y + v.height + v.pad <= sh && cells.every((o, j) => i === j || Math.abs(o.x - v.x) >= v.width + v.pad * 2 || Math.abs(o.y - v.y) >= v.height + v.pad * 2)) && sw * sh * 16 / 3 <= 112 / 10 * 1024 * 1024, `${id}: every page's head has its place in the picture, and that takes one page's memory`)
  }
  assert(deepest < FAN_STRIP.head - 0.02, `No sheet behind is seen further down than its strip reaches (${deepest.toFixed(3)} of ${FAN_STRIP.head})`)
  const L = bookLayout(printPublications.pitchfork, paperStocks.laserBond, paperStocks.laserBond, { fold: true }), a = L.aspect, c = L.centerFor(2)
  const phone = bookCamera({ stageWidth: 350, stageHeight: 437, aspect: a, center: c, rise: L.riseFor(c), fold: true }), spread = bookCamera({ stageWidth: 350, stageHeight: 437, aspect: a, center: 0 })
  const width = (camera, from, to) => projectToStage(camera, [to, 0, 0], 350, 437)[0] - projectToStage(camera, [from, 0, 0], 350, 437)[0]
  assert(width(phone, 0, 1) > width(spread, 0, 1) * 1.7, "On a phone the folded page is near twice an open spread's")
  console.log(`PASS folded book: ${sheets} sheets behind the pages of five booklets, none stretched (${stretch.toExponential(1)}), each round the one inside it, at least ${(least * 100).toFixed(0)} % of a page showing above the head and nothing at the foot, seen no further down than ${deepest.toFixed(3)} of their ${FAN_STRIP.head}; wraps and unwraps hand over without a step; the page twice the size on a phone`)
}

/* A page in the hand, a finger's or a mouse's (Red's films of a phone, 30 December 2026; 「电脑上也改」): it is where the
   hand is. Pulled quickly it stood up as a board first, shot past the hand and came back, by up to a third of its width. */
{
  const at3 = [0, 0, 0]
  let back = 0, late = 0
  for (const book of Object.values(printPublications)) for (const fold of [true, false]) for (const hz of [60, 30]) for (const spread of book.wrapper ? [0, 3] : [3]) {
    const version = book.versions?.[0], stock = paperStocks[version?.stock || book.stock], pages = wrapperFaces(version?.pages || book.pages, book.wrapper, book.wrapper && paperStocks[book.wrapper.stock])
    const layout = bookLayout({ ...book, pages }, stock, stock, { fold }), { leaf } = layout.scene(spread, { direction: 1 }), own = layout.mechanicsFor(leaf.leafIndex), A = book.aspect
    for (const grip of [[0.95, -0.45 * A], [0.9, -0.3 * A], [0.7, 0.2 * A]]) for (const [way, time] of [[0.53, 0.12], [0.28, 0.15], [0.84, 0.5]]) {
      const t = { theta: 0, thetaVel: 0, bend: 0, bendVel: 0, tilt: foldTilt(grip, A, own, 0), tiltVel: 0, grip, target: 0 }, x = []
      for (let i = 1; i <= hz * (time + 0.8); i++) {
        const hand = grip[0] - way * smoothstep(0, 1, Math.min(1, i / hz / time)), drag = [hand, grip[1]]
        stepLeaf(t, { goal: solveGrip(leaf, layout, grip, foldTilt(grip, A, own, t.theta, drag), leaf.side * hand), omega: own.omegaFollow, held: true, hand: true, drag }, own, A, 1 / hz)
        leafPoint(leafPose({ ...t, aspect: A, mech: own, side: leaf.side, rise0: leaf.rise0, rise1: leaf.rise1, base0: leaf.base0, base1: leaf.base1, lies0: leaf.lies0, lies1: leaf.lies1 }), ...grip, at3); x.push(leaf.side * at3[0])
      }
      let low = Infinity
      for (const [i, v] of x.entries()) { low = Math.min(low, v); back = Math.max(back, v - low); if ((i + 1) / hz > time + 0.25) late = Math.max(late, Math.abs(v - x.at(-1))) }
    }
  }
  assert(back < 0.04, `A page in the hand does not swing back from it (${back.toFixed(3)} page widths)`)
  assert(late < 0.01, `A page in the hand lies still when the hand does (${late.toFixed(3)} page widths off 0.25 s later)`)
  console.log(`PASS a page in the hand is where the hand is: pulled over in 0.12 s it swings back by ${back.toFixed(3)} page widths at most, and lies still when the hand does`)
}

{
  const book = printPublications.pitchfork, A = book.aspect, m = paperMechanics(paperStocks.coated)
  const grid = createGrid(64, 26), start = performance.now()
  for (let i = 0; i < 300; i++) fillLeaf(grid, leafPose({ theta: (i % 60) / 60 * PI, bend: 0.5, tilt: -0.3, grip: [1, -A / 2], aspect: A, mech: m }))
  console.log(`CPU leaf rebuild: ${((performance.now() - start) / 300).toFixed(3)} ms for ${grid.vertices.length / 8} vertices`)
}
