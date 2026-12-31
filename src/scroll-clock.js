// Ways that the browser goes by itself, by the page's own scroll (Red, 30 December 2026:
// 「给触摸屏端的放大和缩小做一下单独的优化，包括通用的安卓机型等」).
//
// A finger moves the page by itself: the phone draws the page's new place at once and
// tells this page's script later, a frame or many. Whatever the script then puts right has
// been seen wrong. A way that has been handed to the browser beforehand, as an animation
// whose clock is the scroll, is gone on the thread that moves the page: what goes it is
// where the finger has it in every frame, however busy the script is.
//
// Chrome and the browsers made from it can do this since 115, and Safari since 26.4: its
// earlier scroll clock ran in the script's own time. Firefox has had one for years that must
// be switched on, but it cannot be told from where to where (`rangeStart`): it took the
// whole page for the way, and the header stood wrong all along it. It has to be a matter of
// moving, scaling or fading; everything else is late like a script.

const root = document.documentElement
// GestureEvent is Safari's alone, and grid lanes came with the same version of it.
const BESIDE_SCRIPT = typeof ScrollTimeline === "function" && "rangeStart" in Animation.prototype &&
  (typeof GestureEvent === "undefined" || CSS.supports("display", "grid-lanes"))

/** Whether there is such a clock here. */
export const hasScrollClock = BESIDE_SCRIPT
const clock = BESIDE_SCRIPT ? new ScrollTimeline({ source: root, axis: "block" }) : null

// Longer than any page here. Most ways are over soon, but the animations go on, standing
// still, as far as this: one that had come to its end was no longer moved beside the
// script in Chrome, and the way back began without it.
const REACH_PX = 100000
// Nothing has moved for so long: the page lies still.
const AT_REST_MS = 200
// And so long after a pinch it has sprung back.
const PINCH_ENDS_MS = 400

const ways = new Set()

const pageLength = () => Math.max(1, root.scrollHeight - innerHeight)

// Safari turns the pixels of a way into a share of the page when it is handed over, and
// stays with that. But the page gets another length with an article, and at every turn of a
// pull: Safari's own bar goes or comes, and what it leaves free counts. A header stood with
// a logo a quarter too large, and what is held in the window stood up to 8 pt beside its
// place until the page lay still. Now and then it was shown a frame late as well, 10 pt off.
// So the ways that matter where the scroll stands are handed over again in every frame in
// which the page moves, whether anything has changed or not: all of 1086 frames were right
// then on an iPhone Duo's simulator, with a script that took 70 ms for each of its own, too.
// Done only when the length had changed 27 of them were wrong, and at the window's `resize`
// 230. The others get theirs when the page lies still.
// (Chrome goes by the page's length as it is, and shows a way that is set anew in the middle
// of a pull where the script last had it.)
const SAFARI = typeof GestureEvent !== "undefined"
const enlarged = () => Math.abs((visualViewport?.scale ?? 1) - 1) > 0.002
let movedAt = 0
let moving = false

function handOver(all) {
  const now = pageLength()
  for (const way of ways) {
    const off = way.length ? Math.abs(now / way.length - 1) : 1
    const matters = ([from, to]) => scrollY > from * (1 - off) - innerHeight && scrollY < to * (1 + off) + innerHeight
    if (all ? off === 0 : !way.spans.some(matters)) continue
    way.length = now
    way.animation.effect.setKeyframes(way.frames)
  }
}

function handOverInEveryFrame() {
  movedAt = performance.now()
  if (moving || !ways.size) return
  moving = true
  const step = () => {
    moving = performance.now() - movedAt < AT_REST_MS
    if (!enlarged()) handOver(!moving)
    if (moving) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

if (BESIDE_SCRIPT && SAFARI) {
  addEventListener("scroll", handOverInEveryFrame, { passive: true })
  addEventListener("resize", handOverInEveryFrame, { passive: true })
  new ResizeObserver(() => {
    if (!ways.size) return
    if (!enlarged()) handOver(false)
    handOverInEveryFrame()
  }).observe(document.body)
  // Enlarged with two fingers the page is another length for Safari, since less of it is
  // seen at a time; pinched beyond its own size, as far as that gives, more. What had been
  // handed over in between stood up to 15 px beside its place in the next pull. So all of
  // it is handed over again when the page lies still, and once more before that pull.
  let pinched = false
  let settling = 0
  const handAllOver = () => {
    if (enlarged()) return
    for (const way of ways) way.length = 0
    handOver(true)
  }
  visualViewport?.addEventListener("resize", () => {
    pinched ||= enlarged()
    if (!pinched) { handOverInEveryFrame(); return }
    clearTimeout(settling)
    settling = setTimeout(handAllOver, PINCH_ENDS_MS)
  }, { passive: true })
  addEventListener("touchstart", ({ touches }) => {
    if (!pinched || touches.length > 1 || enlarged()) return
    pinched = false
    handAllOver()
  }, { passive: true, capture: true })
}

function framesOf(stops) {
  const frames = stops.map(([at, look]) => ({ ...look, offset: Math.min(1, Math.max(0, at / REACH_PX)) }))
  if (frames[0].offset > 0) frames.unshift({ ...stops[0][1], offset: 0 })
  if (frames.at(-1).offset < 1) frames.push({ ...stops.at(-1)[1], offset: 1 })
  return frames
}

/**
 * `element` goes through `stops`, [[scroll in px, { how it looks there }], …], as the page
 * is scrolled; before the first it is as at the first, after the last as at the last.
 * `pseudo`: its "::before" or "::after" instead.
 */
export function scrollWay(element, stops, pseudo) {
  const of = pseudo ? { pseudoElement: pseudo } : {}
  let held = null
  const letGo = () => {
    held?.cancel()
    held = null
  }
  const way = {
    length: 0,
    // From where to where it changes its look, a jump being of no length.
    spans: [],
    frames: [],
    /** All that has the element just now. */
    get animations() { return held ? [way.animation, held] : [way.animation] },
    set(next) {
      way.frames = framesOf(next)
      way.spans = next.slice(1).map(([at], index) => [next[index][0], at]).filter((_, index) => JSON.stringify(next[index][1]) !== JSON.stringify(next[index + 1][1]))
      way.length = pageLength()
      way.animation?.effect.setKeyframes(way.frames)
      held?.effect.setKeyframes(way.frames)
    },
    drop() {
      ways.delete(way)
      letGo()
      way.animation.cancel()
    },
  }
  way.set(stops)
  way.animation = element.animate(way.frames, {
    ...of,
    timeline: clock,
    rangeStart: "0px",
    rangeEnd: `${REACH_PX}px`,
    fill: "both",
  })
  // In the frame it is made in Safari shows nothing of a way yet. So long the element is
  // held where the scroll has it: at that point of the same way.
  if (SAFARI) {
    held = element.animate(way.frames, { ...of, duration: REACH_PX, fill: "both" })
    held.pause()
    held.currentTime = Math.min(REACH_PX, Math.max(0, scrollY))
    way.animation.ready.then(letGo, letGo)
  }
  ways.add(way)
  return way
}

/** Goes with the page, but is held in the window from `from` px of its scroll to `to`. */
export const heldBetween = (from, to = REACH_PX) => [
  [0, { transform: "translateY(0px)" }],
  [from, { transform: "translateY(0px)" }],
  [to, { transform: `translateY(${(to - from).toFixed(2)}px)` }],
]
