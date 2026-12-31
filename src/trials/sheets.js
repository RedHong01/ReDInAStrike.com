// How a booklet is bound together again between Sheet and Book, and which way its sheets go: to
// choose from (Red, 30 Dec 2026: 「有问题的是装订在一起的那种动作设计不够真实自然」, and 「我希望你给我考虑
// 不同方向的这种书页拆开和聚拢的动画」). A strip at the lower edge of the window, or at its side where that
// is wide and low; on the local server only. It comes with the first press of Book or Sheet (gate.js),
// and whatever is chosen on it is shown at once by the booklet above.
//
// What the ways are is in print-loose-model.js (BINDS, MANNERS); print-mockup.js asks for the choice
// as it sets out. Once Red has chosen, those become the only ones, and this file, its lines in gate.js
// and in trials.css go. (The pace is chosen: PACE there.)
const trials = window.__RED_TRIALS__
const BINDS = { now: "原来", fold: "对折" }
const MANNERS = { side: "左右", fan: "扇形", laid: "铺开", column: "上下" }

const strip = document.createElement("aside")
strip.className = "trial-sheets"
strip.setAttribute("aria-label", "试：怎样装订，书页怎样散开")
strip.innerHTML = `
  <div><span>装订</span>${Object.entries(BINDS).map(([name, label]) => `<button type="button" data-bind="${name}">${label}</button>`).join("")}</div>
  <div><span>书页去向</span>${Object.entries(MANNERS).map(([name, label]) => `<button type="button" data-manner="${name}">${label}</button>`).join("")}<button type="button" data-do="close" aria-label="收起">收起</button></div>`

const book = () => document.querySelector("[data-print-mockup]")?.printMockup
let open = false
function show() {
  const { sheets, bind } = trials.state
  strip.toggleAttribute("data-open", open)
  strip.inert = !open
  strip.querySelectorAll("[data-manner]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.manner === sheets)))
  strip.querySelectorAll("[data-bind]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.bind === bind)))
}
// What has been chosen is played: from the book to the page, or from the page to the book. While
// something still goes on there it is played after that.
let next = 0
function play() {
  cancelAnimationFrame(next)
  const live = book(); if (!live) return
  const { view, refitting, ready } = live.getState()
  if (refitting || !ready) { next = requestAnimationFrame(play); return }
  document.querySelector(`.pm-caption [data-view="${view === "book" ? "sheet" : "book"}"]`)?.click()
}
strip.addEventListener("click", (event) => {
  // A click beside an open project closes it; the strip is not beside it.
  event.stopPropagation()
  const button = event.target.closest("button"); if (!button) return
  const { manner, bind, do: what } = button.dataset
  if (what === "close") { cancelAnimationFrame(next); open = false; show(); return }
  trials.set(manner ? { sheets: manner } : { bind })
  play()
})
for (const type of ["pointerdown", "pointerup", "wheel", "touchmove"]) strip.addEventListener(type, (event) => event.stopPropagation(), { passive: true })

// (The gate brings the styles only when one of its own versions is on trial.)
const styles = new URL("trials.css", import.meta.url).href
if (![...document.styleSheets].some(({ href }) => href === styles)) await new Promise((done) => {
  const link = Object.assign(document.createElement("link"), { rel: "stylesheet", href: styles, onload: done, onerror: done })
  document.head.append(link)
})
document.body.append(strip)
trials.subscribe(show)
strip.inert = true
export function come() { requestAnimationFrame(() => requestAnimationFrame(() => { open = true; show() })) }
// Without a booklet there is nothing to choose.
new MutationObserver(() => { if (open && !document.querySelector("[data-print-mockup]")) { open = false; show() } }).observe(document.body, { childList: true, subtree: true })
show()
