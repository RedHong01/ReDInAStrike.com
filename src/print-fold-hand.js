// The whole poster in a hand, before the scroll begins (Red, 29 Dec 2026: 「如果不 scroll，也可以
// 拖拽它旋转它等，具体的交互逻辑和拖拽页面进行翻页的逻辑差不多」).
//
// So it is a page of the site's own book once more, with that book's paper and its rules
// (print-paper-model.js, print-mockup.js): the point that is held stays under the hand; let
// go past the middle the poster goes over and lies on its back, short of it it falls back,
// and a flick carries it over from anywhere; a mouse that rests near an edge lifts that edge
// a little; ← and → turn it too. It turns about a line through its own middle, square to the
// way the hand goes. Up and down it only lifts: it always lies the right way up.
//
// Everything here is in the poster's units (print-fold-model.js): x across, y up, from its
// middle, on the table.
import { LIFT_SECONDS, liftGoal, paperMechanics, stepLeaf } from "./print-paper-model.js"
import { PI, POSTER, clamp, mix, posterSection, smooth } from "./print-fold-model.js"

// One sheet of the film; the page that turns is half of it, 11 in wide.
const mech = paperMechanics({ caliper: 100, gsm: 139, modulus: 4.6, curl: 0.5, pageWidthMm: 279.4 })
const LEVER = 1.1 //   held nearer to its middle than this it turns as if held there
const LIFTS = 1.05 //  how far it can be lifted up or down (radians)
const HOVER = 0.05
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const between = (a, b, x) => smooth((x - a) / (b - a))

export function createHand() {
  let back = false, turn = null // back: it lies on its back
  const begin = (mode, phi, grip) => (turn = { mode, phi, grip, hand: grip, goal: 0, target: 0, clock: 0, theta: 0, thetaVel: 0, bend: 0, bendVel: 0, tilt: 0, tiltVel: 0, still: false })
  const way = (phi) => [Math.cos(phi), Math.sin(phi)] // the direction of the edge that comes up
  // Turned right round it is square to its own sides, whichever way the hand went.
  const square = (t) => (Math.cos(t.phi) >= 0 ? 0 : PI)
  const flat = (t) => Math.abs(Math.sin(t.phi)) > 0.86 // the hand goes up or down

  // The angle at which the held point is under the hand, as seen from `eye` above the table.
  function heldGoal(t, eye) {
    const gone = [t.hand[0] - t.grip[0], t.hand[1] - t.grip[1]], far = Math.hypot(...gone)
    if (far < 1e-4) return { goal: 0, phi: t.phi }
    const phi = Math.atan2(-gone[1], -gone[0]), to = way(phi), lever = Math.max(LEVER, t.grip[0] * to[0] + t.grip[1] * to[1]), want = lever - far, out = [0, 0, 0]
    const seen = (theta) => { posterSection({ to, theta, bend: restingBend(theta) }).at(lever, out); return out[0] * eye / (eye - out[1]) }
    let before = Infinity, goal = PI
    for (let i = 0; i <= 32; i++) {
      const now = Math.min(before, seen(PI * i / 32))
      if (now <= want) { goal = i ? PI * (i - 1 + clamp((before - want) / Math.max(1e-9, before - now))) / 32 : 0; break }
      before = now
    }
    // Up and down it gives way less and less.
    const lifts = between(0.8, 0.92, Math.abs(Math.sin(phi)))
    return { goal: mix(goal, LIFTS * (1 - Math.exp(-goal / LIFTS)), lifts), phi }
  }
  const restingBend = (theta) => { const q = theta / PI; return Math.min(theta, 1.55 * mech.softness * theta * (1 - q * q)) }

  const hand = {
    get back() { return back },
    get mode() { return turn?.mode ?? null },
    get theta() { return turn?.theta ?? 0 },
    // A mouse rests over it at (x, y).
    over(x, y) {
      if (turn && turn.mode !== "hover") return
      const e = [Math.abs(x) / POSTER[0], Math.abs(y) / POSTER[1]], band = Math.max(...e) > 1 ? 0 : between(0.7, 0.97, Math.max(...e))
      if (!band) { hand.leave(); return }
      const phi = Math.atan2(Math.sign(y) * e[1] ** 6 * POSTER[1], Math.sign(x) * e[0] ** 6 * POSTER[0])
      if (!turn) begin("hover", phi, [x, y])
      // it does not change edges with the paper up
      if (Math.abs(wrap(phi - turn.phi)) < 1 || turn.theta < 0.004) { turn.phi += wrap(phi - turn.phi) * 0.3; turn.goal = HOVER * band } else turn.goal = 0
      turn.still = false
    },
    leave() { if (turn?.mode === "hover") { turn.goal = 0; turn.still = false } },
    // Is there paper to take at (x, y)?
    hit: (x, y) => Math.abs(x) <= POSTER[0] && Math.abs(y) <= POSTER[1],
    take(x, y) {
      if (turn && turn.mode !== "hover") return false
      const t = turn || begin("held", 0, [x, y])
      Object.assign(t, { mode: "held", grip: [x, y], hand: [x, y], fresh: true, still: false })
      return true
    },
    move(x, y) { if (turn?.mode === "held") { turn.hand = [x, y]; turn.still = false } },
    letGo(cancel = false) {
      if (turn?.mode !== "held") return
      // how far the held point has gone, of the way to where it would lie turned over
      const t = turn, to = way(t.phi), travel = Math.hypot(t.hand[0] - t.grip[0], t.hand[1] - t.grip[1]) / 2 / Math.max(LEVER, t.grip[0] * to[0] + t.grip[1] * to[1]), v = t.thetaVel
      const over = !cancel && !flat(t) && (travel > 0.5 ? v > -3 : v > 2.6 && travel > 0.03)
      Object.assign(t, { mode: "free", target: over ? PI : 0, still: false })
    },
    // A key turns it over: 1 the right edge comes up, -1 the left.
    key(direction) { if (!turn || turn.mode === "hover") { if (turn && turn.theta < 0.02) turn = null; const t = turn || begin("auto", direction > 0 ? 0 : PI, [direction * 1.9, 0]); Object.assign(t, { mode: "auto", clock: LIFT_SECONDS * Math.sqrt(clamp(t.theta / (PI * 0.62))), still: false }) } },
    // The scroll has begun: it goes back to lie as it did, face up.
    home() {
      if (turn) { if (turn.mode === "free" && turn.target === (back ? PI : 0)) return; if (turn.mode === "auto" && back) return; Object.assign(turn, { mode: "free", target: back ? PI : 0, still: false }) }
      else if (back) begin("auto", 0, [1.9, 0])
    },
    // At once (out of sight, or no motion wanted).
    reset() { back = false; turn = null },
    // Whether it moves; eye: how high the view stands above the table.
    step(dt, eye) {
      const t = turn; if (!t || t.still) return false
      let goal, omega = 15
      if (t.mode === "held") {
        const { goal: want, phi } = heldGoal(t, eye), turned = wrap(phi - t.phi)
        // Taken back past where it was held, it comes down first and then comes up on the other side.
        if (Math.abs(turned) > 2 && t.theta > 0.03 && !t.fresh) goal = 0
        else {
          if (t.fresh && Math.hypot(t.hand[0] - t.grip[0], t.hand[1] - t.grip[1]) > 1e-3) { if (t.theta < 0.02) t.phi = phi; t.fresh = false }
          else if (t.theta <= 0.03 && Math.abs(turned) > 1) t.phi = phi
          else t.phi += turned * (1 - Math.exp(-dt * 14)) * (1 - 0.9 * between(0.25 * PI, 0.75 * PI, t.theta))
          goal = want
        }
        omega = mech.omegaFollow
      } else if (t.mode === "hover") goal = t.goal
      else if (t.mode === "auto") { t.clock += dt; goal = liftGoal(t.clock); omega = 26; if (t.clock >= LIFT_SECONDS) Object.assign(t, { mode: "free", target: PI }) }
      else { goal = t.target; omega = mech.omegaRelease }
      if (t.mode !== "hover") t.phi += wrap(square(t) - t.phi) * (1 - Math.exp(-dt * 9)) * between(0.3 * PI, 0.8 * PI, t.theta) * (flat(t) ? 0 : 1)
      const { still, settled } = stepLeaf(t, { goal, omega, held: t.mode !== "free" }, mech, 1, dt)
      if (t.mode === "free" && settled) { if (t.target === PI) back = !back; turn = null }
      else if (t.mode === "hover" && t.goal === 0 && t.theta < 2e-4) turn = null
      else t.still = still && t.mode !== "auto" && t.mode !== "free"
      return true
    },
    // How it lies, or null when it lies as it was printed. left: 1, or how much of all this
    // is left while the scroll takes it back (0 none).
    pose(left = 1) {
      if (left <= 0 || (!turn && !back)) return null
      if (!turn) return { side: [1, 1], to: [1, 0], theta: PI * left, bend: 0 }
      const phi = turn.phi
      if (!back) return { side: [1, 1], to: way(phi), theta: turn.theta * left, bend: turn.bend * left }
      // on its back it goes on round to its face
      return { side: [-1, 1], to: way(mix(0, wrap(phi - square(turn)), left) + square(turn)), theta: PI - (PI - turn.theta) * left, bend: turn.bend * left }
    },
  }
  return hand
}
