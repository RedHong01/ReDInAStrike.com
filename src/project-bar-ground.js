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
// Scrolled down it is the other way round. The bar is as long as it was a frame or two ago
// and lies over what has come up under it, and over the rule: there was none in every other
// frame on an Android phone, and in most of them on a tablet. So the upper edge of what is
// under the bar, its rule and the first of its ground, is in the bar once more, over all that
// is printed on it (`over`, in the card's markup, main.js), and comes up in it by the scroll's
// clock. The bar is cut off at its own end: as long as it should be, it shows nothing of it.
//
// Behind the site header, too, the slot goes by with the page. That is opaque as long as a
// bar is folded under it (styles.css), or the bar's colour would shine through.
import { hasScrollClock, scrollWay } from "./scroll-clock.js"
import { alignSideBar, AWAY, laySideBar, raiseSideBar, sideBar, sizeSideBar, takeSideBar, THERE } from "./side-strip.js"

const root = document.documentElement
// As thick as a rule is (--rule-weight).
const RULE = 1
// The next rule that comes up to a small bar has the place once it is this near (main.js,
// PROJECT_DETAIL_SEAM_HANDOVER_PX): the two would stand on rows side by side.
const NEAR = 1.5

let ground = null
let over = null
let of = null
let sheet = null
let about = false
// The bar last seen with About right under it, and nothing in between.
let last = null
let under = null
let place = ""
let ways = []
// Its upper and its lower rule by the scroll. And how far it still is from its place while it is
// carried up to the site header (0: it is not): the page stands by then as it will, and by the
// scroll the bar had come to the header and had no upper rule. It was without one all the way.
// "up": it has its rule. "there", as good as, or landed a moment ago: it has none, wherever the
// scroll is. Landing, the page takes another length, and in Safari a way by the scroll is in
// another place for a frame or two (scroll-clock.js): the rule was seen once more, under the
// header's.
const LANDED_MS = 120
let rules = null
let away = 0
let stage = ""
let landing = 0
const rulesNow = () => (stage ? { ...rules, upper: [[0, stage === "up" ? THERE : AWAY]] } : rules)

// From here on by the scroll again.
function endCarry() {
  clearTimeout(landing)
  landing = 0
  stage = ""
  if (!rules) return
  ways[0]?.set(rules.upper)
  laySideBar({ rules })
}

// The page rests on a whole pixel, and what lies in it stands up to 2 px higher then than the bar
// that is pinned: under the header nobody sees that. Carried, the bar had the upper edge of its
// ground over its own, and two rules. So long the ground begins where the bar does.
function trimGround() {
  // (Under a mouse there is none, nor any more once a wheel was turned: main.js, headerTouchFold.)
  if (!of) return
  const [bar, slot] = away > 0 ? [of, ground].map((element) => element.getClientRects()[0]?.top) : []
  ground.style.clipPath = bar > slot ? `inset(${(bar - slot).toFixed(2)}px 0px -2px)` : ""
  alignSideBar(bar)
}

// A bar on its way in or out has its own ground (project-bar-motion.js). Once that has
// landed, it stands here, though its type is still to come.
const stands = (card) => card.isConnected && card.classList.contains("is-project-preview") &&
  !card.hasAttribute("data-project-bar-seams") &&
  (card.hasAttribute("data-project-bar-push") || card.getAttribute("data-project-preview-ready") === "true" &&
    !card.hasAttribute("data-project-preview-motion") && !root.dataset.projectPreviewTransition)

const watcher = new MutationObserver(() => {
  if (of && !stands(of)) takeProjectBarGround()
})

// The bar's colour and that of its rules. A picture that came late has given it them only now.
export function paintProjectBarGround() {
  if (!of) return
  const { backgroundColor, backgroundImage } = getComputedStyle(of)
  ground.style.background = backgroundImage === "none" ? backgroundColor : `${backgroundImage} ${backgroundColor}`
  ground.style.color = getComputedStyle(of, "::after").backgroundColor
  under = null
}

// The article's ground. While it comes out or goes back that is painted by its inside
// (project-drawer-motion.js).
function groundOf(article) {
  for (const element of [article, article.firstElementChild]) {
    const { backgroundColor } = element ? getComputedStyle(element) : {}
    if (backgroundColor && !/[,/] ?0\)$/.test(backgroundColor)) return backgroundColor
  }
  return "var(--paper)"
}

/**
 * `card` stands open or folded: its slot reaches from `top`, down the page, for `height`,
 * and `progress` (0 to 1) of the way down to `compact` it is itself, its lower edge being at
 * `edge` (0 to 1, to the last fraction). It stands under a site header that is `header` px
 * high when it is small and `headerFull` when it is large, and is carried off at `end` on
 * the page: there the rule that ends the `article` under it comes, or the list's end.
 */
export function layProjectBarGround(card, { top, height, compact, header, headerFull, end, progress, edge, article = null }) {
  if (!stands(card)) {
    takeProjectBarGround()
    return
  }
  if (of !== card) {
    takeProjectBarGround()
    of = card
    ground = document.createElement("div")
    ground.className = "project-bar-ground"
    ground.setAttribute("aria-hidden", "true")
    paintProjectBarGround()
    document.body.append(ground)
    over = hasScrollClock ? card.querySelector(":scope > .project-bar-over") : null
    root.style.setProperty("--device-pixel", `${1 / (devicePixelRatio || 1)}px`)
    root.setAttribute("data-project-bar-ground", "")
    root.toggleAttribute("data-project-bar-unclocked", !hasScrollClock)
    watcher.observe(root, { subtree: true, attributes: true, attributeFilter: ["data-project-preview-transition", "data-project-preview-motion", "data-project-preview-ready", "data-project-bar-seams"] })
  }
  if (stage && !away && (!landing || window.scrollY < top - header - NEAR)) endCarry()
  root.toggleAttribute("data-project-bar-folded", progress > 0)
  root.toggleAttribute("data-project-bar-small", progress >= 1)
  // Under the last row About begins, with a rule of its own, and its article comes out between the two.
  // (The first time this ground is laid before the bar is said to stand there, and not again until the article is there:
  // the line was the bar's own, a light one, as long as that came out.)
  const overAbout = card.hasAttribute("data-project-preview-about-seam") || Boolean(article) && (last === card || article.hasAttribute("data-meets-about"))
  if (overAbout || !article) last = overAbout ? card : null
  if (!under || sheet !== article || about !== overAbout) {
    sheet = article
    about = overAbout
    // (With an article or without, the line under a bar has one colour. With one it was a dark one under every bar: under a
    // dark bar, which has a light one, the bar's edge jumped by a line's thickness as the article set out, and once more as
    // it had gone back. And under the last one, which stands on About's, it is that: dark under a dark bar as well.)
    under = { color: overAbout ? "var(--rule)" : ground.style.color, backgroundColor: article ? groundOf(article) : "var(--paper)" }
    root.style.setProperty("--project-bar-rule", under.color)
    if (over) Object.assign(over.style, under)
    place = ""
  }
  const size = () => sizeSideBar(height + (compact - height) * edge)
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
  // How far the page is scrolled when the bar has come to the header, and when it is small:
  // when the rule under it has come to its lower edge. That is drawn on a whole row of the
  // screen's pixels, and what goes with it here goes by that row. Between two of them it was
  // a paler and thicker line.
  const dots = devicePixelRatio || 1
  const meets = Math.max(0, top - header)
  const small = Math.max(0, Math.round((top + height) * dots) / dots - compact - header)
  // And when the article's own last rule comes to its lower edge and pushes it up, or the end
  // of the list does.
  const leaves = Math.max(meets, end - compact - header)
  const upper = meets > 0 && !atHeader ? [[0, THERE], [meets, THERE], [meets, AWAY]] : [[0, AWAY]]
  // The bar's own lower rule comes in from below its edge while the one on the page goes in
  // under the bar. Put in its place at once it was a second line for a pixel or two, right
  // over the other. (Nor does it wait there: in Safari half a row of it was seen beside the
  // page, a grey line under a black bar.) An article's last rule takes its place in the end,
  // or About's. (A script that said so was a frame late, and on the way back there was none.)
  const own = small + RULE
  const gone = leaves - NEAR
  const lower = small <= 0 ? [[0, THERE]] : gone < own ? [[0, AWAY]] : [
    [small, AWAY], [small, { translate: `0px ${RULE}px` }], [own, THERE], [gone, THERE], [gone, AWAY],
  ]
  const rise = [[meets, { translate: `0px ${small + compact - meets}px` }], [small, { translate: `0px ${compact}px` }]]
  rules = { upper, lower }
  laySideBar({ top, from: meets, to: leaves, compact, loose: card.hasAttribute("data-project-bar-loose"), rules: rulesNow(), ground: ground.style.background, rule: ground.style.color, over: { rise, height, ...under } })
  size()
  if (away > 0) trimGround()
  if (!over) return
  over.style.height = `${height}px`
  const { upper: above } = rulesNow()
  if (ways.length) [above, lower, rise].forEach((stops, index) => ways[index].set(stops))
  else ways = [scrollWay(card, above, "::before"), scrollWay(card, lower, "::after"), scrollWay(over, rise)]
}

/** What lies in the page at the bar's place, and goes with it when that is carried. */
export const barGroundParts = () => [ground, sideBar()].filter((part) => of && part)

/**
 * The bar stands `by` px further up than the scroll has it, and is as much longer
 * (letOutMovingSheet(), main.js): what comes up in it is as much further down.
 */
export function raiseProjectBarGround(by) {
  if (over) over.style.top = `${by}px`
  raiseSideBar(by)
}

/**
 * The bar is carried, and `off` px further down than it stands in the page (playDrawerOpening);
 * 0 once it is not, and `landed` when it has come there.
 */
export function carryProjectBarGround(off, landed = false) {
  if (!(off > 0) && !away) return
  away = Math.max(0, off)
  trimGround()
  clearTimeout(landing)
  landing = !away && landed ? setTimeout(endCarry, LANDED_MS) : 0
  const next = away > NEAR ? "up" : away || landed ? "there" : ""
  if (next === stage) return
  stage = next
  if (!rules) return
  ways[0]?.set(rulesNow().upper)
  laySideBar({ rules: rulesNow() })
}

/** Have the page laid out once more, by something nobody can see. */
export function nudgeProjectBarGround() {
  if (ground) ground.style.paddingTop = ground.style.paddingTop ? "" : "0.02px"
}

/** The bar is on its way, or gone. */
export function takeProjectBarGround() {
  if (!of) return
  watcher.disconnect()
  for (const way of ways) way.drop()
  ground.remove()
  over?.removeAttribute("style")
  takeSideBar()
  clearTimeout(landing)
  of = ground = over = sheet = under = rules = null
  about = false
  away = landing = 0
  stage = ""
  place = ""
  ways = []
  root.removeAttribute("data-project-bar-ground")
  root.removeAttribute("data-project-bar-unclocked")
  root.removeAttribute("data-project-bar-folded")
  root.removeAttribute("data-project-bar-small")
  root.style.removeProperty("--project-bar-rule")
}
