// The fold of an open project's bar, as it is held by the card: one for the
// bar's whole life, whether it is a first-click preview or an article's lead,
// and in both layouts. The edge is the scroll's (main.js works out how far it
// is and shortens the card), the inside follows it on the site's one curve, and
// where the bar gets too small for one arrangement of its parts it turns to the
// next (scroll-fold.js). Which arrangements there are, at which height it turns
// (`plan.turnsAt`) and where each part stands is the layout's own module's
// business.
import { clearProjectBarParts, projectBarColumn } from "./project-bar-parts.js"
import { isStackedProjectBar, paintStackedProjectBar, planStackedProjectBar, refitStackedProjectBar } from "./stacked-project-bar.js"
import { paintPairedProjectBar, planPairedProjectBar } from "./paired-project-bar.js"
import { createScrollFold, createScrollTurn } from "./scroll-fold.js"

/** The mini bar's height, for the preview and the article's lead alike. */
export function projectBarCompactHeight(openHeight) {
  return Math.min(openHeight, window.innerWidth < 560 ? 76 : window.innerWidth < 980 ? 84 : 92)
}

const bars = new WeakMap()

// Once turned, the edge has to come back by this much: a hand resting on the
// spot must not send the bar to and fro.
const TURN_SLACK = 12

function barOf(card) {
  let bar = bars.get(card)
  if (!bar) {
    bar = { plan: null, crossed: false, progress: 0, openHeight: 0, compactHeight: 0, home: null }
    bar.fold = createScrollFold((inside) => paint(card, bar, inside))
    const paintAgain = () => {
      if (Number.isFinite(bar.fold.value)) paint(card, bar, bar.fold.value)
    }
    bar.turns = [createScrollTurn(paintAgain), createScrollTurn(paintAgain)]
    bars.set(card, bar)
  }
  return bar
}

const edgeHeight = (bar, progress = bar.progress) => bar.openHeight + (bar.compactHeight - bar.openHeight) * progress

// On which side of each of its turns the bar stands with its edge there.
function setTurns(card, bar, progress, how) {
  const plan = projectBarPlan(card)
  if (!plan) return
  const height = edgeHeight(bar, progress)
  bar.turns.forEach((turn, index) => {
    const at = plan.turnsAt[index]
    turn[how](at === undefined ? 0 : Number(height < at + (how === "to" && turn.target ? TURN_SLACK : 0)))
  })
}

function paint(card, bar, inside) {
  if (!card.isConnected || !card.classList.contains("is-project-preview")) {
    bar.fold.clear()
    bar.turns.forEach((turn) => turn.jump(0))
    return
  }
  const plan = projectBarPlan(card)
  if (plan) {
    const height = edgeHeight(bar)
    const turns = bar.turns.map((turn) => turn.value)
    if (plan.stacked) paintStackedProjectBar(card, plan, height, inside, turns)
    else paintPairedProjectBar(card, plan, height, inside, turns)
  }
  // Open again and still: the card may go back to the preview's own rules.
  if (bar.progress <= 0 && inside <= 0 && !bar.fold.moving && bar.turns.every((turn) => !turn.value)) bar.home?.()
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
  // other parts, and would leave what this one has cut and shown. Its turns are
  // others too. Nobody has scrolled through them, so the bar is at once where it
  // belongs there; and so it is until the next frame, because the page finds its
  // place again only after the first of these updates (holdReadingPlace, main.js).
  if (bar.plan && !cached) {
    bar.plan = null
    bar.crossed = true
    requestAnimationFrame(() => { bar.crossed = false })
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

/** Whether anything in the bar is away from its place in the open one. */
export function isProjectBarAway(card, least = 0) {
  const bar = bars.get(card)
  return Boolean(bar && (bar.fold.value > least || bar.turns.some((turn) => turn.value > 0)))
}

/** Where its inside is and at what pace, for `resumeProjectBar()`; null while it rests. */
export function projectBarMoment(card) {
  const bar = bars.get(card)
  return bar && Number.isFinite(bar.fold.value) ? { value: bar.fold.value, speed: bar.fold.speed, turns: bar.turns.map((turn) => turn.value) } : null
}

/**
 * The scroll has the bar's edge at `progress` of its way from `openHeight` to
 * `compactHeight`. `from`: where the inside begins if it was at rest.
 * `home()` is called once the bar is open again and nothing in it moves. `turns`: whether it
 * turns to another arrangement on the way. One that is to leave was caught half-way through that.
 */
export function foldProjectBar(card, { progress, openHeight, compactHeight, from = progress, home = null, turns = true }) {
  const bar = barOf(card)
  Object.assign(bar, { progress, openHeight, compactHeight, home })
  if (!Number.isFinite(bar.fold.value)) {
    bar.fold.from(from)
    setTurns(card, bar, from, "jump")
  }
  if (turns) setTurns(card, bar, progress, bar.crossed ? "jump" : "to")
  bar.fold.to(progress)
}

/** Its inside goes on from that moment: the bar has changed hands. */
export function resumeProjectBar(card, { value, speed, turns }) {
  const bar = barOf(card)
  bar.fold.from(value, speed)
  bar.turns.forEach((turn, index) => turn.jump(turns[index]))
}

/** The bar at rest: nothing is left on its parts, and its inside is home. */
export function restProjectBar(card, { keepInside = false } = {}) {
  const bar = bars.get(card)
  if (bar) {
    bar.home = null
    if (!keepInside) {
      bar.fold.clear()
      bar.turns.forEach((turn) => turn.jump(0))
    }
  }
  clearProjectBarParts(card)
}

/** The bar is no more: its measures go with it. */
export function dropProjectBar(card) {
  restProjectBar(card)
  bars.delete(card)
}

export { projectBarColumn }
