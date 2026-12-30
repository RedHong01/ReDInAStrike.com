// One way of growing and shrinking with the scroll, for the whole site (Red,
// 2026-12-22: 「整个网站的过渡逻辑应该是一致的」).
//
// Whatever folds has an edge and an inside. The edge is the scroll itself: one
// pixel for one pixel, in the same frame, so it never leaves what stands
// against it. The inside goes the same way on one curve, a beat behind: every
// part has a continuous path from its large place and size to its small ones,
// and this file says how far along it is. Nothing flips and nothing fades;
// scrolling back runs the same path backwards, and soon after the scroll has
// stopped everything lies still.
//
// What the scroll may do is change the size of an arrangement, never turn one
// into another: stopped half way between two, nothing stood in line and nobody
// could tell what came first (Red, 2026-12-28: 「有很多半成品的moment……between一个phase
// 到另一个phase」, 「保持每一个尺度下，header中的内容不会出现这种misalign」). So there are a few
// arrangements, each in order at every size it is used at. Going from one to
// the next is a turn (`createScrollTurn()`): the scroll only says on which side
// of it the page stands, and a short clock runs the way to its end, or back.
// That is for a project's bar. The site's menu has no turn: its words stand
// where the scroll has brought them, also half way (Red, 2026-12-29:
// 「scroll到哪里，定点到哪里」).
//
// The follower is used by the site header (main.js, header-nav-fold.js), and
// both by an open project's bar in every layout, with an article under it or
// without (main.js, project-bar-fold.js, paired-project-bar.js,
// stacked-project-bar.js).

// The follower is a spring without a swing. It starts softly after a wheel
// notch, keeps the pace of an even scroll and is home, to the eye, 0.15s after
// the scroll has stopped: long enough to be soft, too short to be seen as
// something that goes on moving by itself.
const STIFFNESS = 30
// No further behind than this share of the way: a flick moves the edge faster
// than the inside can follow, and what is laid out for a tall bar has no room
// in one that has already closed.
const LONGEST_TRAIL = 0.16
const HOME = 0.0008
const LONGEST_STEP_S = 0.05

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

/**
 * `paint(value)` draws the inside at `value` (0 large, 1 small) and is called
 * at once with every `to()`, and in every frame until the inside is home.
 */
export function createScrollFold(paint) {
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)")
  let value = Number.NaN
  let target = Number.NaN
  let speed = 0
  let frame = 0
  let last = 0

  const stop = () => {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    last = 0
    speed = 0
  }
  const step = (time) => {
    frame = 0
    const dt = last ? Math.min(LONGEST_STEP_S, Math.max(0, (time - last) / 1000)) : 1 / 60
    last = time
    const away = value - target
    const pull = speed + STIFFNESS * away
    const left = Math.exp(-STIFFNESS * dt)
    value = target + (away + pull * dt) * left
    speed = (speed - STIFFNESS * pull * dt) * left
    if (Math.abs(value - target) < HOME && Math.abs(speed) < HOME * STIFFNESS) {
      value = target
      stop()
    } else {
      frame = requestAnimationFrame(step)
    }
    paint(value)
  }

  return {
    /** The scroll has moved the edge to `progress`. */
    to(progress) {
      target = progress
      if (still?.matches || !Number.isFinite(value)) {
        this.jump(progress)
        return
      }
      const held = clamp(value, target - LONGEST_TRAIL, target + LONGEST_TRAIL)
      if (held !== value) {
        // Carried along by the edge: from here on it comes home without
        // slowing down first.
        value = held
        speed = STIFFNESS * (target - value)
      }
      // Sent the other way, it turns round here and now.
      if (speed * (target - value) < 0) speed = 0
      if (!frame && value !== target) frame = requestAnimationFrame(step)
      paint(value)
    },
    /** Be there, without a way: a page that opens in the middle, a new width. */
    jump(progress) {
      stop()
      target = progress
      value = progress
      paint(value)
    },
    /** Forget where it was. The next `to()` begins where it is sent. */
    clear() {
      stop()
      value = Number.NaN
      target = Number.NaN
    },
    /** Take up another fold's place and pace, for a bar that changes hands. */
    from(progress, pace = 0) {
      stop()
      value = progress
      speed = pace
    },
    get value() { return value },
    get speed() { return speed },
    get target() { return target },
    get moving() { return Boolean(frame) },
  }
}

// How long a turn takes: a little less than a bar's ground takes to come in.
const TURN_MS = 480

/**
 * The way from one arrangement to the next. `paint()` draws it at `value`, 0
 * before and 1 after, evenly in time: the parts have their own soft stretches of
 * it. Sent back half way, it goes back from there.
 */
export function createScrollTurn(paint) {
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)")
  let value = 0
  let target = 0
  let frame = 0
  let last = 0

  const stop = () => {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    last = 0
  }
  const step = (time) => {
    frame = 0
    const by = (last ? Math.min(LONGEST_STEP_S * 1000, Math.max(0, time - last)) : 1000 / 60) / TURN_MS
    last = time
    value = target > value ? Math.min(target, value + by) : Math.max(target, value - by)
    if (value === target) stop()
    else frame = requestAnimationFrame(step)
    paint()
  }
  return {
    /** The scroll stands on that side of it, 0 or 1. The caller paints. */
    to(side) {
      target = side
      if (still?.matches) value = side
      if (value === target) stop()
      else if (!frame) frame = requestAnimationFrame(step)
    },
    /** Be there, or go on from there. */
    jump(at) {
      stop()
      value = at
      target = Math.round(at)
    },
    get value() { return value },
    get target() { return target },
    get moving() { return Boolean(frame) },
  }
}
