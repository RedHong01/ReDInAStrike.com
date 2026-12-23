// The fold of an open project's bar, as it is held by the card: one for the
// bar's whole life, whether it is a first-click preview or an article's lead,
// and in both layouts. The edge is the scroll's (main.js works out how far it
// is and shortens the card), the inside follows it on the site's one curve
// (scroll-fold.js), and the layout's own module says where each part is on the
// way.
import { clearProjectBarParts, projectBarColumn } from "./project-bar-parts.js"
import { isStackedProjectBar, paintStackedProjectBar, planStackedProjectBar, refitStackedProjectBar } from "./stacked-project-bar.js"
import { paintPairedProjectBar, planPairedProjectBar } from "./paired-project-bar.js"
import { createScrollFold } from "./scroll-fold.js"

/** The mini bar's height, for the preview and the article's lead alike. */
export function projectBarCompactHeight(openHeight) {
  return Math.min(openHeight, window.innerWidth < 560 ? 76 : window.innerWidth < 980 ? 84 : 92)
}

const bars = new WeakMap()

function barOf(card) {
  let bar = bars.get(card)
  if (!bar) {
    bar = { plan: null, progress: 0, openHeight: 0, compactHeight: 0, home: null }
    bar.fold = createScrollFold((inside) => paint(card, bar, inside))
    bars.set(card, bar)
  }
  return bar
}

function paint(card, bar, inside) {
  if (!card.isConnected || !card.classList.contains("is-project-preview")) {
    bar.fold.clear()
    return
  }
  const plan = projectBarPlan(card)
  if (plan) {
    const height = bar.openHeight + (bar.compactHeight - bar.openHeight) * bar.progress
    if (plan.stacked) paintStackedProjectBar(card, plan, height, inside)
    else paintPairedProjectBar(card, plan, height, inside)
  }
  // Open again and still: the card may go back to the preview's own rules.
  if (bar.progress <= 0 && inside <= 0 && !bar.fold.moving) bar.home?.()
}

const isTyping = (card) => Boolean(card.querySelector('.project-preview-copy [data-typewriter-body="typing"]'))

/**
 * The bar's parts at rest and in the mini bar, measured once per size of the
 * window (a stacked bar's picture is limited by its height) and width of the
 * column it stands in (`column`, where the caller has read it). While its type
 * is still typing in, the last full measure of the lines stands. `measure`: the
 * bar stands at rest, or can be read as if it did.
 */
export function projectBarPlan(card, { measure = false, column } = {}) {
  const bar = barOf(card)
  const stacked = isStackedProjectBar()
  const cached = bar.plan?.stacked === stacked ? bar.plan : null
  // The window has crossed over to the other layout: that one cuts and shows
  // other parts, and would leave what this one has cut and shown.
  if (bar.plan && !cached) {
    bar.plan = null
    clearProjectBarParts(card)
  }
  if (cached && !measure && cached.width === window.innerWidth && cached.tall === window.innerHeight &&
      (column === undefined || cached.column === column)) return cached
  // A paired bar is only ever measured by whoever has put it at rest.
  if (cached && !measure && !stacked) return cached
  const typing = cached && isTyping(card)
  let plan
  if (stacked) plan = typing && !measure ? (cached.width === window.innerWidth ? refitStackedProjectBar(card, cached) : cached) : planStackedProjectBar(card, projectBarCompactHeight)
  else plan = planPairedProjectBar(card, projectBarCompactHeight, typing ? cached : null)
  if (plan) bar.plan = { ...plan, stacked, tall: window.innerHeight }
  return bar.plan?.stacked === stacked ? bar.plan : null
}

/** Its lines are no longer what was measured (a face has arrived). */
export function staleProjectBarPlan(card) {
  const bar = bars.get(card)
  if (bar?.plan) bar.plan = { ...bar.plan, width: Number.NaN }
  return Boolean(bar?.plan)
}

/** Where the bar's inside is, 0 open to 1 folded; NaN while it rests. */
export function projectBarInside(card) {
  return bars.get(card)?.fold.value ?? Number.NaN
}

/** The same with its pace, for `resumeProjectBar()`; null while it rests. */
export function projectBarMoment(card) {
  const fold = bars.get(card)?.fold
  return fold && Number.isFinite(fold.value) ? { value: fold.value, speed: fold.speed } : null
}

/**
 * The scroll has the bar's edge at `progress` of its way from `openHeight` to
 * `compactHeight`. `from`: where the inside begins if it was at rest.
 * `home()` is called once the bar is open again and nothing in it moves.
 */
export function foldProjectBar(card, { progress, openHeight, compactHeight, from = progress, home = null }) {
  const bar = barOf(card)
  Object.assign(bar, { progress, openHeight, compactHeight, home })
  if (!Number.isFinite(bar.fold.value)) bar.fold.from(from)
  bar.fold.to(progress)
}

/** Its inside goes on from that moment: the bar has changed hands. */
export function resumeProjectBar(card, { value, speed }) {
  barOf(card).fold.from(value, speed)
}

/** The bar at rest: nothing is left on its parts, and its inside is home. */
export function restProjectBar(card, { keepInside = false } = {}) {
  const bar = bars.get(card)
  if (bar) {
    bar.home = null
    if (!keepInside) bar.fold.clear()
  }
  clearProjectBarParts(card)
}

/** The bar is no more: its measures go with it. */
export function dropProjectBar(card) {
  restProjectBar(card)
  bars.delete(card)
}

export { projectBarColumn }
