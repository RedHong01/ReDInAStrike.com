// What an open project's bar stands on, on a touch screen (Red, 30 December 2026:
// 「给触摸屏端的放大和缩小做一下单独的优化」).
//
// The scroll shortens and lengthens the bar, and that is a script's work (main.js). A finger
// has already moved the page by then. Pulled back down, what stands under the bar was a
// frame or more ahead of it, and up to 140 px of bare paper lay between the two on a slow
// phone. So the slot the whole bar stands in keeps the bar's own colour, down to its lower
// edge. It lies in the page and goes with it: the bar's ground reaches what is under it in
// every frame, and only its picture and its lines come a moment later. Nothing of it is seen
// while the bar is where it belongs.
//
// The rules go the same way. The lower one is what is under the bar's own upper edge (here,
// and .project-detail-drawer::before in styles.css), so it is always where the two meet.
// The bar's own is shown only while the bar is as small as it gets and covers that edge; and
// its upper one only until the bar has come to the site header, which has one there already.
// Both are moved out of the bar and in again by the scroll's clock (scroll-clock.js).
//
// (Where a row holds two cards the open bar's upper and lower edge are not two rules but
// part of its ground, styles.css, and stay as they are: `plain`.)
//
// Behind the site header, too, the slot goes by with the page. That is opaque as long as a
// bar is folded under it (styles.css), or the bar's colour would shine through.
import { hasScrollClock, scrollWay } from "./scroll-clock.js"
import { AWAY, laySideBar, sizeSideBar, takeSideBar, THERE } from "./side-strip.js"

const root = document.documentElement

let ground = null
let of = null
let place = ""
let ways = []

// A bar on its way in or out has its own ground (project-bar-motion.js). Once that has
// landed, it stands here, though its type is still to come.
const stands = (card) => card.isConnected && card.classList.contains("is-project-preview") &&
  !card.hasAttribute("data-project-bar-seams") &&
  (card.hasAttribute("data-project-bar-push") || card.getAttribute("data-project-preview-ready") === "true" &&
    !card.hasAttribute("data-project-preview-motion") && !root.dataset.projectPreviewTransition)

const watcher = new MutationObserver(() => {
  if (of && !stands(of)) takeProjectBarGround()
})

/**
 * `card` stands open or folded: its slot reaches from `top`, down the page, for `height`,
 * and `progress` (0 to 1) of the way down to `compact` it is itself. It stands under a site
 * header that is `header` px high when it is small and `headerFull` when it is large, and is
 * carried off at `end` on the page.
 */
export function layProjectBarGround(card, { top, height, compact, header, headerFull, end, progress, plain }) {
  if (!stands(card)) {
    takeProjectBarGround()
    return
  }
  if (of !== card || plain !== root.dataset.projectBarGround.startsWith("p")) {
    takeProjectBarGround()
    of = card
    ground = document.createElement("div")
    ground.className = "project-bar-ground"
    ground.setAttribute("aria-hidden", "true")
    const { backgroundColor, backgroundImage } = getComputedStyle(card)
    ground.style.background = backgroundImage === "none" ? backgroundColor : `${backgroundImage} ${backgroundColor}`
    ground.style.color = getComputedStyle(card, "::after").backgroundColor
    document.body.append(ground)
    root.style.setProperty("--device-pixel", `${1 / (devicePixelRatio || 1)}px`)
    root.dataset.projectBarGround = plain ? "plain" : "ruled"
    root.toggleAttribute("data-project-bar-unclocked", !hasScrollClock)
    watcher.observe(root, { subtree: true, attributes: true, attributeFilter: ["data-project-preview-transition", "data-project-preview-motion", "data-project-preview-ready", "data-project-bar-seams"] })
  }
  root.toggleAttribute("data-project-bar-folded", progress > 0)
  root.toggleAttribute("data-project-bar-small", progress >= 1)
  const size = () => sizeSideBar(height + (compact - height) * progress)
  const next = [top, height, compact, header, end].map((value) => value.toFixed(3)).join()
  if (next === place) {
    size()
    return
  }
  place = next
  // To the last fraction as the bar has them: rounded, the two could end a row of the
  // screen's pixels apart.
  ground.style.top = `${top}px`
  ground.style.height = `${height}px`
  // The first card stands at the header from the start.
  const atHeader = top <= headerFull + 1
  ground.toggleAttribute("data-at-header", atHeader)
  // How far the page is scrolled when the bar has come to the header, and when it is small.
  const meets = Math.max(0, top - header)
  const small = Math.max(0, top + height - compact - header)
  const upper = meets > 0 && !atHeader ? [[0, THERE], [meets, THERE], [meets, AWAY]] : [[0, AWAY]]
  const lower = small > 0 ? [[0, AWAY], [small, AWAY], [small, THERE]] : [[0, THERE]]
  laySideBar({ top, from: meets, to: end - compact - header, rules: { upper, lower }, ground: ground.style.background, rule: ground.style.color })
  size()
  if (!hasScrollClock || plain) return
  const stops = { "::before": upper, "::after": lower }
  if (ways.length) ways.forEach(([pseudo, way]) => way.set(stops[pseudo]))
  else ways = Object.entries(stops).map(([pseudo, way]) => [pseudo, scrollWay(card, way, pseudo)])
}

/** The bar is on its way, or gone. */
export function takeProjectBarGround() {
  if (!of) return
  watcher.disconnect()
  for (const [, way] of ways) way.drop()
  ground.remove()
  takeSideBar()
  of = null
  place = ""
  ways = []
  root.removeAttribute("data-project-bar-ground")
  root.removeAttribute("data-project-bar-unclocked")
  root.removeAttribute("data-project-bar-folded")
  root.removeAttribute("data-project-bar-small")
}
