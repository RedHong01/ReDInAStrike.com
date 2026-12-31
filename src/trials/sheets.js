// How a booklet is closed again between Sheet and Book: to choose from (Red, 30 Dec 2026: 「有问题的是装订在一起
// 的那种动作设计不够真实自然」, and 「每一个页面回来的这个部分还需要你修复一下，更有结构感一些，目前看起来还是
// 很机械僵硬」). A strip at the lower edge of the window, or at its side where that is wide and low; on the local
// server only. It comes with the first press of Book or Sheet (gate.js), and whatever is chosen on it is shown at once
// by the booklet above.
//
// And how far one steps back meanwhile (Red, 31 Dec 2026: 「探索少一些放大缩小的过程的方式……太多运镜会导致用户比较晕」): not at
// all, a little, or so far that all the sheets are in the window, as it was.
//
// What the new way is is in print-loose-model.js (BINDS, FOLDS_BACK, EYES); print-mockup.js asks for the choice as it sets out.
// Once Red has said yes, it becomes the only one, and this file, its lines in gate.js and in trials.css go.
// (Which way the sheets go and the pace are chosen: 「用左右」, PACE.)
const trials = window.__RED_TRIALS__
const ROWS = { closes: ["怎样合上", { now: "原来", fold: "新的" }], eye: ["镜头", { still: "不动", less: "退一小步", far: "退到全景" }] }

const strip = document.createElement("aside")
strip.className = "trial-sheets"
strip.setAttribute("aria-label", "试：怎样合上")
strip.innerHTML = Object.entries(ROWS).map(([row, [title, ways]]) => `<div><span>${title}</span>${Object.entries(ways).map(([name, label]) => `<button type="button" data-${row}="${name}">${label}</button>`).join("")}${row === "eye" ? `<button type="button" data-do="close" aria-label="收起">收起</button>` : ""}</div>`).join("")

const book = () => document.querySelector("[data-print-mockup]")?.printMockup
let open = false
function show() {
  const { state } = trials
  strip.toggleAttribute("data-open", open)
  strip.inert = !open
  // (The old way has no choice of how one looks at it.)
  for (const row of Object.keys(ROWS)) strip.querySelectorAll(`[data-${row}]`).forEach((button) => button.setAttribute("aria-pressed", String(button.dataset[row] === state[row] && (row === "closes" || state.closes !== "now"))))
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
  const { closes, eye, do: what } = button.dataset
  if (what === "close") { cancelAnimationFrame(next); open = false; show(); return }
  trials.set(eye ? { eye, closes: "fold" } : { closes })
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
