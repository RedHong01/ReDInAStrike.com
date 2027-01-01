// The column beside the page on the iPhone Duo's outer screen (Red, 30 December 2026:
// 「我是希望这个橘色的部分包括rules也都能铺过去」, and that evening, of a recording: 「bleed out的
// 区域的rules和色块滑动的时候，没有紧密跟随内里的」).
//
// Safari has its buttons, the clock and the camera in 84 pt to the right of the page there,
// and fills them with the page's one background colour. A bar, a sheet or a rule that runs
// from edge to edge everywhere else stopped short of the phone's edge. What Safari does not
// say: it shows in that column whatever the page paints past its own right edge, as long as
//   - the page is wide enough to be scrolled there (this file's box is; styles.css keeps a
//     finger from doing it, and `keepStraight` brings back what has got there otherwise);
//   - what paints there is not pinned (sticky) in the page's own layer. That it cuts off at the
//     page's edge. Pinned in a box that is a layer of its own (will-change: transform) it goes
//     on; `fixed` is cut off always;
//   - it finds nothing pinned at the page's right edge half way down the window. If it does,
//     that has the whole column for its colour, and keeps it for as long as it is in the page,
//     wherever it has gone since. It looks at one point there, and takes what is on top, seen
//     or not; but it passes over whatever has nothing pinned in it. So a guard lies on the page
//     that is not pinned itself, with something pinned in it that is of no size: over all of
//     the page but the header. (At the foot of the screen, round its address bar, Safari does
//     the same; and at the page's upper edge, where it has its bar above that on the unfolded
//     screen. There it has to find the header, or an open project's colour is seen in the bar
//     as it goes by behind it.)
// (WebKit: RenderLayerCompositor::viewportConstrainedSublayers, LocalFrameView::
// fixedContainerEdges, RenderLayer::hitTestLayer, Page::updateFixedContainerEdges. Looked at
// on 30 December 2026, iOS 27.1.)
//
// The guard is there on the other screen, too. (Red: 「目前这种bleed的效果在我展开内屏再回到外屏
// 之后就又回退了」. Folded again, the phone told the page of its width 0.7 s late. So long an open
// bar was as wide as the page, half way down it, and the column was its own from then on.)
//
// So what has to stay in its place there, the header's end and the bar's, is pinned by Safari
// itself, in one box beside the page, by the very numbers that pin the header and the bar. It
// is in line with them in every frame, however the page is pulled and however busy it is.
// (Until that evening they were moved by the scroll's clock, scroll-clock.js. Safari's bar
// comes and goes with a pull, and they stood up to 23 rows of pixels off.)
//
// None of it is promised: WebKit wrote on 23 October 2026 that pages cannot go under those
// buttons yet and that it is looking for a way to let them. Should Safari change, the
// column is of one colour again, as it was.
import { hasScrollClock, scrollWay } from "./scroll-clock.js"

// How far past the page's edge everything goes (styles.css, --side-past): the column and
// a little more. And how much a pinned bar keeps from that edge (--side-short).
const SHORT = 8
// No longer than this after its last step a script is moving the page.
const MOVED_MS = 80

/** A rule in its place, and out of the box that clips it. */
export const THERE = { translate: "0px 0px" }
export const AWAY = { translate: "0px -200vh" }

const root = document.documentElement
const parts = new Map()
const grounds = new Set()
let box = null
// The header's end, in a box of its own on the header's level (styles.css).
let above = null
let on = false
// How wide the column is, and how high the screen.
let column = 0
let high = 0
// What was last said of the bar, also while there is no column.
let said = null

const fingers = matchMedia("(hover: none) and (pointer: coarse)")
const mayBe = () => hasScrollClock && typeof GestureEvent !== "undefined" && fingers.matches

// Beside the page and no window's frame: only that column is so wide, on a phone held
// upright. Unfolded, or lying on its side, the page has the screen to itself. (A window
// on an iPad may be as much narrower than its screen, but not as narrow as a phone.)
// The page's own width is the first to be right when the phone is folded, and the window's
// outer one is: the screen's may still be that of the other screen.
function look() {
  const wide = root.clientWidth
  if (!mayBe() || wide >= 500) return [0, 0]
  const whole = [[outerWidth, outerHeight], [screen.width, screen.height]].find(([all]) => all - wide > 60 && all - wide < 120)
  return whole ? [whole[0] - wide, whole[1]] : [0, 0]
}

// A phone whose screen is as square as that unfolds. (An iPad's is larger.)
function unfolds() {
  const [short, long] = [screen.width, screen.height].sort((a, b) => a - b)
  return long < 1000 && short / long > 0.6
}
let guard = null
function keepGuard() {
  if (!mayBe() || !(on || unfolds())) return
  if (!guard) {
    guard = document.createElement("div")
    guard.className = "side-guard"
    guard.setAttribute("aria-hidden", "true")
    guard.append(document.createElement("i"))
  }
  root.setAttribute("data-side-guard", "")
  // After what is held beside the page, or it would lie under that (styles.css).
  if (!guard.isConnected || (box?.isConnected && box.compareDocumentPosition(guard) & Node.DOCUMENT_POSITION_PRECEDING)) document.body.append(guard)
}

/** A way down the page beside it, and in it the one element that is `held` there. */
function wayFor(name) {
  if (!box) {
    [box, above] = ["side-strip", "side-strip side-strip--over"].map((names) => {
      const made = document.createElement("div")
      made.className = names
      made.setAttribute("aria-hidden", "true")
      return made
    })
  }
  if (!box.isConnected) document.body.append(box, above)
  const element = (name === "head" ? above : box).appendChild(document.createElement("div")), held = element.appendChild(document.createElement("b"))
  element.className = `side-strip--${name}`
  return { element, held }
}

function part(name) {
  if (!parts.has(name)) parts.set(name, wayFor(name))
  return parts.get(name)
}

function drop(name) {
  const found = parts.get(name)
  if (!found) return
  for (const { way } of Object.values(found.rules || {})) way.drop()
  found.element.remove()
  parts.delete(name)
}

// A pull that begins on somebody else's page in a frame (a film) may still move the page to
// the side, and so may a reader who has looked closer and gone back.
function keepStraight() {
  if (on && scrollX > 0 && (visualViewport?.scale || 1) === 1) scrollTo({ left: 0, top: scrollY, behavior: "smooth" })
}
addEventListener("scrollend", keepStraight, { passive: true })

// Turned upright again, the outer screen keeps room for its buttons on both sides for a third of
// a second. A script that scrolls the page just then (it brings back the reader's place) has it
// 84 px to the right for good: Safari takes the room away and leaves the page where it was.
let straight = 0
function straighten(until) {
  cancelAnimationFrame(straight)
  if (scrollX < 0 && (visualViewport?.scale || 1) === 1) scrollTo({ left: 0, top: scrollY, behavior: "instant" })
  if (performance.now() < until) straight = requestAnimationFrame(() => straighten(until))
}

// Where a script moves the page last, Safari leaves what is pinned here a step behind until the next scroll: folded
// again, the phone had the header's rule 1 px higher in the column than in the page, for good. So once the page lies
// still it is laid anew, by something nobody can see (--side-hair, styles.css).
const LIES_STILL_MS = 160
let still = 0
addEventListener("scroll", () => {
  if (!on) return
  clearTimeout(still)
  still = setTimeout(() => {
    for (const { style } of [box, above]) style.setProperty("--side-hair", style.getPropertyValue("--side-hair") ? "" : "0.02px")
  }, LIES_STILL_MS)
}, { passive: true })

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

// The header's end is as high as the header, and pinned where that is, in every state it has
// (styles.css): it goes by what is written on the header itself, in the same frame.
const OF_THE_HEADER = ["--header-height", "--header-full-height", "--header-compact-height", "--header-rule-alpha"]
let header = null
const headerWatch = new MutationObserver(copyHeader)
function copyHeader() {
  for (const name of OF_THE_HEADER) {
    const value = header.style.getPropertyValue(name)
    for (const { style } of [box, above]) if (style.getPropertyValue(name) !== value) style.setProperty(name, value)
  }
}
function followHeader() {
  part("head")
  const now = document.querySelector(".site-header")
  if (now && now !== header) {
    headerWatch.disconnect()
    header = now
    headerWatch.observe(header, { attributes: true, attributeFilter: ["style"] })
  }
  if (header) copyHeader()
}

/** Whether there is such a column now. */
export function syncSideStrip() {
  const was = on, [beside, screenHigh] = look()
  column = beside
  high = screenHigh
  on = column > 0
  root.toggleAttribute("data-side-strip", on)
  for (const [name, size] of [["--side-column", column], ["--side-high", high]]) if (on) root.style.setProperty(name, `${size}px`); else root.style.removeProperty(name)
  keepGuard()
  if (on) {
    followHeader()
    keepGuard()
    if (!was && said) laySideBar(said)
  } else if (was) {
    headerWatch.disconnect()
    header = null
    setFree(false)
    for (const name of [...parts.keys()]) drop(name)
    for (const { element } of grounds) element.remove()
    box?.remove()
    above?.remove()
  }
  return on
}
// Folded again, the phone gives the page its new width first and says so 0.7 s later. The
// column is there in that first frame.
if (mayBe()) {
  const again = () => {
    straighten(performance.now() + 1200)
    if (!box && !guard) return
    if (look().join() !== [column, high].join()) syncSideStrip()
    else keepGuard()
  }
  new ResizeObserver(again).observe(root)
  visualViewport?.addEventListener("resize", again, { passive: true })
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
 * `to` px of its scroll, where it is `compact` px high. `rules`: when it has its "upper" and
 * its "lower" one, as the bar. `over`: what comes up in the bar, as it `rise`s there
 * (project-bar-ground.js). `loose`: the bar is not pinned yet (looseSideBar()).
 *
 * It is pinned in its way as the bar is in its row: at the same place in the window, until the
 * way ends. When its article opens, the bar is carried up to the header, and that way with it
 * (sideBar()).
 */
export function laySideBar(bars) {
  said = { ...said, ...bars }
  if (!on) return
  const { top, from, to, compact, rules, ground, rule, over: { rise, height, color, backgroundColor } } = said
  const bar = part("bar")
  shareSideBar(shared)
  looseSideBar(said.loose)
  Object.assign(bar.element.style, { top: `${top}px`, height: `${Math.max(from, to) - from + compact}px` })
  Object.assign(bar.held.style, { top: `calc(${top - from}px + var(--side-hair, 0px))`, background: ground })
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
  sizeSideBar(said.size ?? height)
}

/** The bar goes with the page as long as not all of it is on the screen (main.js, loosenProjectBar), and so does its end. */
export function looseSideBar(loose) {
  if (said) said.loose = Boolean(loose)
  parts.get("bar")?.element.toggleAttribute("data-loose", Boolean(loose))
}

/** Not pinned yet, it begins in the window where the bar does, `top` px down, if that is carried: its place in the page may be up to a pixel higher. */
export function alignSideBar(top) {
  const way = parts.get("bar")?.element
  if (way) way.style.setProperty("--loose-by", `${(Number.isFinite(top) ? top - way.getClientRects()[0].top : 0).toFixed(3)}px`)
}

/** It is as high as the bar itself, from the same frame on. */
export function sizeSideBar(size) {
  if (said) said.size = size
  const bar = parts.get("bar")
  if (bar) bar.held.style.height = `${size}px`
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

export function takeSideBar() {
  said = null
  drop("bar")
}

/** The bar goes home by `distance` px, and its end beside the page with it. */
export function carrySideBar(distance, timing) {
  return parts.get("bar")?.element.animate([{ translate: `0px ${distance.toFixed(2)}px` }, { translate: "0px 0px" }], timing)
}

/**
 * The ground of a `bar` that is on its way in or out, as it goes on in the column
 * (project-bar-motion.js): `paint(share, lower, side)`. Null where there is none.
 */
export function sideGround(bar, flowTop = Number.NaN) {
  if (!on) return null
  const ground = wayFor("ground"), { element, held } = ground
  const { backgroundColor, position } = getComputedStyle(bar)
  // A small bar that leaves is held in the window while the page goes to another card. One that comes in on a
  // phone does so at its pin, and is held there by the page: a finger may pull that meanwhile.
  const fixed = position === "fixed", sticks = position === "sticky"
  grounds.add(ground)
  held.style.background = backgroundColor
  held.style.position = fixed || sticks ? "sticky" : "absolute"
  // Where a script moves the page, Safari has what is pinned one step behind, and what is fixed not: this piece ended up
  // to 2 px over the bar's own, another way in every frame. So long it lies on the page, and is laid anew after each step.
  let moved = -Infinity
  const lay = (at) => {
    const carried = fixed && performance.now() - moved < MOVED_MS
    if (fixed) held.style.position = carried ? "absolute" : "sticky"
    held.style.top = `${at.top + (fixed && !carried ? 0 : scrollY)}px`
  }
  return {
    paint(share, lower, side) {
      const at = bar.getClientRects()[0]
      if (!at) return
      // (Its piece here begins where the bar lies in the page, so that both are held and let go together.)
      if (sticks) { element.style.top ||= `${(Number.isFinite(flowTop) ? flowTop : at.top) + scrollY}px`; held.style.top = "var(--project-preview-sticky-top)" }
      else lay(at)
      held.style.height = `${Math.max(0, at.height - lower)}px`
      // From where the bar ends to the screen's edge.
      const width = column + SHORT
      const whole = at.width + width
      const gone = side === "right" ? Math.max(0, whole * share - at.width) : Math.min(width, whole * share)
      held.style.clipPath = side === "right" ? `inset(0px 0px 0px ${gone.toFixed(2)}px)` : `inset(0px ${(held.offsetWidth - width + gone).toFixed(2)}px 0px 0px)`
    },
    /** A script has moved the page by a step, in this frame. */
    follow() {
      const at = fixed && bar.getClientRects()[0]
      if (!at) return
      moved = performance.now()
      lay(at)
    },
    remove() {
      grounds.delete(ground)
      element.remove()
    },
  }
}
