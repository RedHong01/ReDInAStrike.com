// How an article comes out from under its project's bar, and goes back (Red,
// 2026-12-20: every drawer, long or short, opens at one speed, smoothly, and
// nothing flies up and down).
//
// The article is one sheet in a slot under the bar. Pulled out, it slides down
// with its own content on it, and its leading edge pushes what stands there
// off the bottom of the screen; if the bar is not at the site header yet, it
// rises there on the same clock. Going back is the same motion played
// backwards. The travel is measured on the screen, never on the article, so
// the length of an article cannot change its speed.
//
// Nothing is laid out or scrolled while it moves. The page takes its final
// arrangement first, in one task; then every part that is on screen is carried
// from where it was painted to where it now stands by a transform. The
// compositor plays those on its own thread, on one shared clock, so a busy
// page cannot make them stutter or drift apart.

// Room kept under the screen's edge, so what was pushed off is truly gone
// (rules, shadows, fractional pixels).
const OFF_SCREEN = 4

const SAFARI = typeof GestureEvent !== "undefined"
const rectOf = (element) => element?.getClientRects()[0] || null
const move = (y) => `translate3d(0, ${y.toFixed(2)}px, 0)`

const inFlow = (element) => {
  const position = getComputedStyle(element).position
  return position !== "fixed" && position !== "absolute"
}

/**
 * The parts of the page that stand after the bar, in order: the cards after it
 * in its own row where cards stack, the rows after it, and what follows the
 * catalogue. Ends with the first one that starts below `limit`.
 */
function partsAfter(card, limit) {
  const row = card.closest(".project-row")
  const parts = []
  for (const from of [card, row, row?.closest(".catalog")]) {
    for (let node = from?.nextElementSibling; node; node = node.nextElementSibling) {
      if (node.matches(".project-detail-drawer, .project-detail-sticky-tail, script, style")) continue
      const rect = rectOf(node)
      if (!rect || !(rect.height > 0) || !inFlow(node)) continue
      if (rect.top >= limit) return parts
      parts.push({ element: node, top: rect.top, bottom: rect.bottom })
    }
  }
  return parts
}

/**
 * Where everything on screen is painted, before anything changes, and what
 * stands a screen further: a reader may scroll there while the sheet moves.
 */
export function captureDrawerScene(card) {
  const bar = rectOf(card)
  const screen = window.innerHeight
  const above = []
  for (const from of [card, card.closest(".project-row")]) {
    for (let node = from?.previousElementSibling; node; node = node.previousElementSibling) {
      const rect = rectOf(node)
      if (!rect || !(rect.height > 0)) continue
      if (rect.bottom <= -screen) break
      above.push({ element: node, top: rect.top })
    }
  }
  return {
    scrollY: window.scrollY || window.pageYOffset || 0,
    screen,
    bar: { top: bar.top, bottom: bar.bottom },
    above,
    below: partsAfter(card, screen * 2).filter(({ bottom }) => bottom > bar.bottom),
  }
}

// The sheet's leading edge: one rule across the screen, carried with it.
function drawEdge(drawer, sheet) {
  const edge = document.createElement("div")
  edge.className = "project-detail-drawer-edge"
  edge.setAttribute("aria-hidden", "true")
  edge.style.top = `${(sheet - 1).toFixed(2)}px`
  drawer.append(edge)
  return edge
}

/**
 * Give the drawer the sheet's box: as tall as what will be seen of the
 * article, holding the article's `from`.. `from + sheet` px. The rest of it is
 * cut off on the sheet itself, so it travels with the sheet and is not drawn
 * over what lies beyond the edge.
 */
export function boundDrawer(drawer, sheet, from = 0) {
  drawer.style.setProperty("--drawer-sheet", `${sheet.toFixed(2)}px`)
  drawer.style.setProperty("--drawer-from", `${from.toFixed(2)}px`)
  drawer.setAttribute("data-drawer-motion", "true")
}

/** Let out more of the sheet, or take some in, while it is under way. */
export function resizeDrawer(drawer, sheet) {
  drawer.style.setProperty("--drawer-sheet", `${sheet.toFixed(2)}px`)
  const edge = drawer.querySelector(":scope > .project-detail-drawer-edge")
  if (edge) edge.style.top = `${(sheet - 1).toFixed(2)}px`
}

export function unboundDrawer(drawer) {
  drawer.removeAttribute("data-drawer-motion")
  drawer.style.removeProperty("--drawer-sheet")
  drawer.style.removeProperty("--drawer-from")
  drawer.querySelector(":scope > .project-detail-drawer-edge")?.remove()
}

// One set of transforms on one clock, held at their ends until the caller has
// put the layout in order and calls clear(). The start is also written as the
// plain style, so a browser that takes a frame to start its animations
// (Safari) still paints the first frame where the last one was.
function play(movers, { duration, easing }) {
  const set = ({ element, from, to }) => {
    // Not !important: that would outrank the animation itself.
    element.style.setProperty("transform", move(from))
    element.style.setProperty("will-change", "transform")
    element.style.setProperty("transition", "none", "important")
    const animation = element.animate([{ transform: move(from) }, { transform: move(to) }], { duration, easing, fill: "both" })
    animation.pause()
    return animation
  }
  const animations = movers.map(set)
  let landed
  const finished = new Promise((resolve) => { landed = resolve })
  const clear = () => {
    movers.forEach(({ element }) => {
      element.style.removeProperty("transform")
      element.style.removeProperty("translate")
      element.style.removeProperty("will-change")
    })
    animations.forEach((animation) => animation.cancel())
    // A card has a transition of its own on transform. It is held off until
    // the browser has seen the part without one, or it plays the way back.
    movers.forEach(({ element }) => void getComputedStyle(element).transitionDuration)
    movers.forEach(({ element }) => element.style.removeProperty("transition"))
    landed(false)
  }
  Promise.all(animations.map((animation) => animation.finished)).then(() => landed(true), () => {})
  // The new arrangement is laid out and painted first, at the old places; the
  // clock starts after that frame, the same for every part. Started right
  // away, Safari counts that work as time passed and skips the beginning.
  const start = () => {
    if (motion.driven || animations[0].playState !== "paused") return
    // Called back before it set off: it is where it came from.
    if (motion.reversed) { landed(true); return }
    const now = document.timeline.currentTime
    animations.forEach((animation) => {
      animation.play()
      animation.startTime = now
    })
  }
  requestAnimationFrame(() => requestAnimationFrame(start))
  const rate = () => (motion.reversed ? -1 : 1)
  /** Send every part back the way it came, from where it is. */
  const reverse = () => {
    motion.reversed = !motion.reversed
    // The rate is turned round by hand. reverse() starts from the far end when
    // it is called in the first frame, and Safari, which keeps the old start
    // time, was at the end of the way back at once. Chrome showed one frame of
    // quite another moment after it, everything 120 px off, unless it may turn
    // round in its own time (updatePlaybackRate).
    if (animations[0].playState !== "running") return
    for (const animation of animations) {
      if (SAFARI) animation.playbackRate = rate()
      else animation.updatePlaybackRate(rate())
    }
  }
  /** One more part on the same clock: a row the reader has scrolled to. */
  const join = (mover) => {
    const [first] = animations
    const animation = set(mover)
    // (Until its animation has begun it stands by its style: where the others are by now.)
    mover.element.style.setProperty("transform", move(mover.from + (mover.to - mover.from) * progress()))
    movers.push(mover)
    animations.push(animation)
    if (first.playState === "paused") { animation.currentTime = first.currentTime; return }
    animation.playbackRate = rate()
    animation.play()
    // (Turning round, the first one has no start for a frame.)
    if (first.startTime === null) animation.currentTime = first.currentTime
    else animation.startTime = first.startTime
  }
  /** End at once, where the motion was going (a hidden tab lost its frames). */
  const settle = () => landed(true)
  /** How far the parts are, 0 to 1, as they are painted. */
  const progress = () => animations[0].effect.getComputedTiming().progress ?? 0
  // `finished` settles once: true when the parts have arrived (back at their
  // start, if they were sent back), false when the motion was dropped.
  const motion = { animations, clear, finished, join, landed, progress, reverse, settle, reversed: false, driven: false }
  /** How far the bar is from where it stands in the page. */
  motion.off = () => 0
  /** And how much further the article still is. */
  motion.lap = () => 0
  /** Every part `by` px further down than it is carried. */
  motion.even = (by) => {
    for (const { element } of movers) element.style.setProperty("translate", `0 ${by.toFixed(3)}px`)
  }
  return motion
}

/**
 * Take the motion over from the compositor: for the one case in which the page
 * has to be scrolled at the same time, every part is moved in the frame that
 * scrolls, or the two would shake against each other on a busy page. `step`
 * gets the share of the travel covered, in each frame, and 1 in the last.
 */
export function driveDrawerMotion(motion, step) {
  const { animations } = motion
  motion.driven = true
  const { duration } = animations[0].effect.getTiming()
  // On its way already, it goes on from where it is. (Paused only, it ran on until the next frame, and was
  // set back in the one after.)
  const going = animations[0].playState === "running"
  let at = Number(animations[0].currentTime) || 0
  let last = going ? document.timeline.currentTime : null
  if (going) animations.forEach((animation) => { animation.pause(); animation.currentTime = at })
  const frame = (time) => {
    if (animations[0].playState !== "paused") return
    // The clock runs on painted frames; a stalled one does not skip the rest.
    at += last === null ? 0 : Math.min(time - last, 50) * (motion.reversed ? -1 : 1)
    last = time
    const done = motion.reversed ? at <= 0 : at >= duration
    if (done) {
      step(motion.reversed ? 0 : 1)
      motion.landed(true)
      return
    }
    animations.forEach((animation) => { animation.currentTime = at })
    step(motion.progress())
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(going ? frame : () => requestAnimationFrame(frame))
}

/**
 * Pull the sheet out. The page already stands in its final arrangement, with
 * the drawer bounded to `sheet` px; everything on screen starts where `scene`
 * saw it. `along`: what goes with the bar, and `bring()` what is there with it only later.
 */
export function playDrawerOpening({ card, drawer, inner, scene, sheet, along = [], duration, easing }) {
  const movers = []
  // Every final place is read before the first transform is written.
  const slot = rectOf(drawer).top, stands = rectOf(card)
  // Less than a pixel is rounding, not a way to go: carried, the bar's rule
  // would stand between two rows of pixels until it lands.
  const own = scene.bar.top - stands.top
  const rise = Math.abs(own) < 1 && Math.abs(scene.bar.bottom - stands.bottom) < 1 ? 0 : scene.bar.bottom - slot
  // (Pinned at the end, the bar lies up to a pixel over the article, and its end beside the page with it: they have that
  // much less to go, or they began with a jump of as much.)
  const wayOf = (element) => (element.matches(".side-strip--bar") ? own : rise)
  if (rise) {
    for (const { element, top } of scene.above) {
      const from = top - (rectOf(element)?.top ?? top)
      if (Math.abs(from) >= 1) movers.push({ element, from, to: 0 })
    }
    movers.push({ element: card, from: own, to: 0 })
    for (const element of [drawer, ...along]) movers.push({ element, from: wayOf(element), to: 0 })
  }
  const below = scene.below.map(({ element, top }) => ({ element, from: top - (rectOf(element)?.top ?? top), to: 0 }))
  // What stands under the bar moves as one with the sheet's edge. Where a part
  // of it had been scrolled up under the mini bar, that comes out again first
  // and the sheet right behind it.
  const travel = slot + sheet - scene.bar.bottom
  const behind = below.length ? Math.max(0, -below[0].from - travel) : 0
  const edge = drawEdge(drawer, sheet)
  // First, so the clock others read belongs to a part that always moves.
  movers.unshift({ element: inner, from: -sheet - behind, to: 0 }, { element: edge, from: -sheet - behind, to: 0 })
  const motion = play([...movers, ...below], { duration, easing })
  motion.off = () => rise * (1 - motion.progress())
  motion.lap = () => (rise ? (rise - own) * (1 - motion.progress()) : 0)
  const carried = new Set([...below.map(({ element }) => element), ...along])
  motion.bring = (parts) => {
    for (const element of parts) if (rise && !carried.has(element)) {
      carried.add(element)
      motion.join({ element, from: wayOf(element), to: 0 })
    }
  }
  /** The reader has scrolled on: the rows that come up go with the others. */
  motion.follow = () => {
    const from = below.at(-1)?.from ?? -travel
    partsAfter(card, scene.screen * 2).forEach(({ element }) => {
      if (carried.has(element)) return
      carried.add(element)
      motion.join({ element, from, to: 0 })
    })
  }
  return motion
}

/**
 * Put the sheet back. The page stands as after the closing, the drawer bounded
 * to what is seen of it (`from`.. `from + sheet`); the sheet goes up under the
 * bar and what is below follows its edge. The final places are held until the
 * caller has taken the drawer out.
 */
export function playDrawerClosing({ card, drawer, inner, from, sheet, screen, duration, easing }) {
  const carried = new Set()
  // A screen more than can be seen on the way.
  const reached = () => partsAfter(card, screen * 2 + sheet)
    .filter(({ element }) => !carried.has(element) && carried.add(element))
    .map(({ element }) => ({ element, from: 0, to: -sheet }))
  const below = reached()
  const edge = drawEdge(drawer, sheet)
  const motion = play([
    { element: inner, from: -from, to: -from - sheet },
    { element: edge, from: 0, to: -sheet },
    ...below,
  ], { duration, easing })
  /** The reader has scrolled on: the rows that come up go with the others. */
  motion.follow = () => reached().forEach(motion.join)
  return motion
}

/**
 * How much of the article will be seen under a bar that ends at `barBottom`. (A little of it also where the bar ends
 * below the screen, on a phone held sideways: without, the bar had no room to be pinned in, and lay up to a pixel higher
 * until it landed.)
 */
export function drawerSheetLength(inner, barBottom, screen) {
  const natural = inner.offsetHeight
  return Math.max(0, Math.min(natural, Math.max(0, screen - barBottom) + OFF_SCREEN))
}
