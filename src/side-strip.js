// The column beside the page on the iPhone Duo's outer screen (Red, 30 December 2026:
// 「我是希望这个橘色的部分包括rules也都能铺过去」).
//
// Safari has its buttons, the clock and the camera in 84 pt to the right of the page there,
// and fills them with the page's one background colour. A bar, a sheet or a rule that runs
// from edge to edge everywhere else stopped short of the phone's edge. What Safari does not
// say: it shows in that column whatever the page paints past its own right edge, as long as
//   - the page is wide enough to be scrolled there (`room`; styles.css keeps a finger from
//     doing it, and `keepStraight` brings back what has got there otherwise), and
//   - nothing that is fixed or sticky stands at the page's right edge half way down the
//     screen. If something does, it takes the whole column back. An overlay as large as the
//     window counts, seen or not.
// And it does not show there what is itself fixed or sticky. So an open project's bar, which
// is pinned, ends `SHORT` px before the edge and its ground, which lies in the page, goes on
// under it (project-bar-ground.js). What has to stay in its place in the column, the
// header's end and that of a small bar, lies in the page, too, and is held in the window by
// the scroll's own clock (scroll-clock.js).
//
// None of it is promised: WebKit wrote on 23 October 2026 that pages cannot go under those
// buttons yet and that it is looking for a way to let them. Should Safari change, the
// column is of one colour again, as it was.
import { hasScrollClock, heldBetween, scrollWay } from "./scroll-clock.js"

// How far past the page's edge everything goes (styles.css, --side-past): the column and
// a little more. And how much a pinned bar keeps from that edge (--side-short).
const SHORT = 8

/** A rule in its place, and out of the box that clips it. */
export const THERE = { translate: "0px 0px" }
export const AWAY = { translate: "0px -200vh" }

const root = document.documentElement
const parts = new Map()
let on = false
let column = 0

// Beside the page and no window's frame: only that column is so wide, on a phone held
// upright. Unfolded, or lying on its side, the page has the screen to itself. (A window
// on an iPad may be as much narrower than its screen, but not as narrow as a phone.)
function look() {
  const beside = screen.width - innerWidth
  if ((visualViewport?.scale || 1) !== 1) return on
  column = beside
  return hasScrollClock && typeof GestureEvent !== "undefined" &&
    matchMedia("(hover: none) and (pointer: coarse)").matches && innerWidth < 500 && beside > 60 && beside < 120
}

function part(name) {
  let found = parts.get(name)
  if (!found) {
    const element = document.createElement("div")
    element.className = `side-strip side-strip--${name}`
    element.setAttribute("aria-hidden", "true")
    parts.set(name, (found = { element, way: null }))
  }
  if (!found.element.isConnected) document.body.append(found.element)
  return found
}

function drop(name) {
  const found = parts.get(name)
  if (!found) return
  found.way?.drop()
  for (const { way } of Object.values(found.rules || {})) way.drop()
  found.element.remove()
  parts.delete(name)
}

function hold(found, from, to) {
  const stops = heldBetween(Math.max(0, from), to)
  if (found.way) found.way.set(stops)
  else found.way = scrollWay(found.held || found.element, stops)
}

// A pull that begins on somebody else's page in a frame (a film) may still move the page to
// the side, and so may a reader who has looked closer and gone back.
function keepStraight() {
  if (on && scrollX > 0 && (visualViewport?.scale || 1) === 1) scrollTo({ left: 0, top: scrollY, behavior: "smooth" })
}
addEventListener("scrollend", keepStraight, { passive: true })

// Enlarged with two fingers the page may be moved to the side as ever. That is said when
// the pinch is over, and everything painted again after it, or Safari does not take it in
// (styles.css).
const inFrames = (count, task) => { count ? requestAnimationFrame(() => inFrames(count - 1, task)) : task() }
function setFree(free) {
  if (root.hasAttribute("data-side-strip-free") === free) return
  root.toggleAttribute("data-side-strip-free", free)
  inFrames(2, () => root.setAttribute("data-side-strip-again", ""))
  inFrames(5, () => root.removeAttribute("data-side-strip-again"))
}
let settling = 0
visualViewport?.addEventListener("resize", () => {
  if (!on) return
  clearTimeout(settling)
  settling = setTimeout(() => {
    setFree(on && visualViewport.scale > 1.002)
    keepStraight()
  }, 240)
}, { passive: true })

/** Whether there is such a column now. `metrics`: the site header's two heights. */
export function syncSideStrip({ fullHeight, compactHeight }) {
  on = look()
  root.toggleAttribute("data-side-strip", on)
  if (on) root.style.setProperty("--side-column", `${column}px`)
  else root.style.removeProperty("--side-column")
  if (!on) {
    setFree(false)
    for (const name of [...parts.keys()]) drop(name)
    return false
  }
  part("room")
  const head = part("head")
  head.element.style.height = `${fullHeight}px`
  hold(head, fullHeight - compactHeight)
  return true
}

/** How far the column reaches past a pinned bar; 0 where there is none. */
export const pastPinnedBar = () => (on ? column + SHORT : 0)

// Where a bar stands right under the site header the rule between them is that one's, and
// the bar has none of its own.
let shared = false
export function shareSideBar(header) {
  shared = header
  parts.get("bar")?.element.toggleAttribute("data-header-seam", header)
}

/**
 * The end of a pinned bar, `top` px down the page: held in the window between `from` and
 * `to` px of its scroll. `rules`: when it has its "upper" and its "lower" one, as the bar.
 * `over`: what comes up in the bar, as it `rise`s there (project-bar-ground.js).
 *
 * When its article opens, the bar is carried up to the header, and its end beside the page
 * with it (sideBar()). That is the outer one of two elements, and the inner one is held by the
 * scroll's clock: one that had both, Safari moved a frame late, up to 13 pt behind the bar.
 */
export function laySideBar({ top, from, to, rules, ground, rule, over: { rise, height, color, backgroundColor } }) {
  if (!on) return
  const bar = part("bar")
  bar.held ||= bar.element.appendChild(document.createElement("b"))
  shareSideBar(shared)
  bar.element.style.top = `${top}px`
  bar.held.style.background = ground
  hold(bar, from, Math.max(from, to))
  for (const [name, stops] of Object.entries({ ...rules, over: rise })) {
    let own = bar.rules?.[name]
    if (!own) {
      const element = document.createElement("i")
      element.dataset.rule = name
      bar.held.append(element)
      own = { element, way: scrollWay(element, stops) }
      bar.rules = { ...bar.rules, [name]: own }
    } else own.way.set(stops)
    if (name === "over") Object.assign(own.element.style, { height: `${height}px`, color, backgroundColor })
    else own.element.style.background = rule
  }
}

/** It is as high as the bar itself, from the same frame on. */
export function sizeSideBar(height) {
  const bar = parts.get("bar")
  if (bar) bar.held.style.height = `${height}px`
}

/** The bar is `by` px further up than the scroll has it, and as much longer. */
export function raiseSideBar(by) {
  const bar = parts.get("bar")
  if (!bar) return
  bar.element.style.translate = by ? `0px ${(-by).toFixed(2)}px` : ""
  bar.rules.over.element.style.top = `${by}px`
}

/** It itself, to be carried with the bar. */
export const sideBar = () => parts.get("bar")?.element

export const takeSideBar = () => drop("bar")

/** The bar goes home by `distance` px, and its end beside the page with it. */
export function carrySideBar(distance, timing) {
  parts.get("bar")?.element.animate([{ translate: `0px ${distance.toFixed(2)}px` }, { translate: "0px 0px" }], timing)
}

/**
 * The ground of a `bar` that is on its way in or out, as it goes on in the column
 * (project-bar-motion.js): `paint(share, lower, side)`. Null where there is none.
 */
export function sideGround(bar) {
  if (!on) return null
  const element = document.createElement("div")
  element.className = "side-strip side-strip--ground"
  element.setAttribute("aria-hidden", "true")
  const { backgroundColor, position } = getComputedStyle(bar)
  element.style.background = backgroundColor
  document.body.append(element)
  // A small bar that leaves is held in the window while the page goes to another card.
  const held = position === "fixed" ? scrollWay(element, heldBetween(0)) : null
  return {
    paint(share, lower, side) {
      const box = bar.getClientRects()[0]
      if (!box) return
      element.style.top = `${box.top + (held ? 0 : scrollY)}px`
      element.style.height = `${Math.max(0, box.height - lower)}px`
      // From where the bar ends to the screen's edge.
      const width = column + SHORT
      const whole = box.width + width
      const gone = side === "right" ? Math.max(0, whole * share - box.width) : Math.min(width, whole * share)
      element.style.clipPath = side === "right" ? `inset(0px 0px 0px ${gone.toFixed(2)}px)` : `inset(0px ${(element.offsetWidth - width + gone).toFixed(2)}px 0px 0px)`
    },
    remove() {
      held?.drop()
      element.remove()
    },
  }
}
