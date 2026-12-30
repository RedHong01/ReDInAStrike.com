// The panel in which the trials are looked at (gate.js: Shift+T). It is set the
// way the site is: one size of type, two inks, the hairline, and it stands on the
// very grid it is about. An opaque slab that comes up from the lower edge.
const trials = window.__RED_TRIALS__
const root = document.documentElement

const VERSIONS = {
  now: ["现在的网站", "列表的栏宽跟着 logo 变，往下滚时图片会变大。"],
  grid: ["八列网格", "列表、项目条、文章共用同一组栏。往下滚图片大小不变；标题、右列卡片和中文从同一条线开始。"],
  sheet: ["八列网格，项目收成一张纸", "打开的项目不再铺满窗口：条和文章是一张与网格同宽的纸，两边各留一个页边。"],
  late: ["点阵脚本晚一点加载", "画面应该和现在完全一样。点阵的脚本等第一屏出来以后再加载；鼠标碰到卡片或分类时提前加载。"],
}
const NAMES = Object.keys(VERSIONS)

const panel = document.createElement("aside")
panel.className = "trial-panel"
panel.setAttribute("aria-label", "试验")
panel.innerHTML = `
  <div class="trial-name"><h2>试验</h2><p>Shift T 开合</p></div>
  <ol class="trial-versions">${NAMES.map((name, index) => `<li><button type="button" data-version="${name}"><span>${index + 1}</span>${VERSIONS[name][0]}</button></li>`).join("")}</ol>
  <div class="trial-measures">
    <div class="trial-line trial-paired" data-for="grid"><span>内容占</span><span class="trial-choice"><button type="button" data-span="6">6 栏</button><button type="button" data-span="8">8 栏</button></span></div>
    <label class="trial-line" data-for="grid sheet"><span>栏间距</span><input type="range" min="8" max="64" step="1" data-measure="gutter" /><output></output></label>
    <label class="trial-line" data-for="grid sheet"><span>页边</span><input type="range" min="12" max="96" step="1" data-measure="margin" /><output></output></label>
    <div class="trial-line" data-for="late"><span>第一屏</span><span data-out="first"></span></div>
    <div class="trial-line" data-for="late"><span>页面忙</span><span data-out="busy"></span></div>
    <div class="trial-line" data-for="late"><span></span><span class="trial-choice"><button type="button" data-do="race">两种各加载五次来比</button></span></div>
    <div class="trial-line" data-for="now grid sheet"><span>网格线</span><span class="trial-choice"><button type="button" data-guide="true">显示</button><button type="button" data-guide="false">隐藏</button></span></div>
  </div>
  <div class="trial-note"><p data-out="note"></p><p class="trial-choice"><span data-out="size"></span><button type="button" data-do="copy" data-for="grid sheet">复制这组数</button><button type="button" data-do="reset" data-for="grid sheet">还原</button></p></div>`

const guide = document.createElement("div")
guide.className = "trial-guide"
guide.setAttribute("aria-hidden", "true")
guide.innerHTML = "<i></i>".repeat(8)
guide.hidden = true

const out = (name) => panel.querySelector(`[data-out="${name}"]`)
const tidy = (value) => String(Math.round(value))

// ---- What is on the screen, in numbers ----
function painted() {
  const row = [...document.querySelectorAll(".project-row:not(.has-project-preview)")].find((element) => element.getClientRects()[0]?.width > 0)
  if (!row) return ""
  const cards = [...row.querySelectorAll("[data-project-card]")]
  const picture = cards[0]?.querySelector(".project-media")?.getClientRects()[0]
  const edges = [...new Set(cards.map((card) => tidy(card.getClientRects()[0]?.left ?? 0)))]
  return picture ? `图片 ${tidy(picture.width)} × ${tidy(picture.height)}，左边线 ${edges.join(" / ")}` : ""
}

// ---- How the page loads: both ways, in turns, each from an empty page ----
const RACE = "red-trials-race"
const readRace = () => { try { return JSON.parse(sessionStorage.getItem(RACE)) || { left: [], runs: [] } } catch { return { left: [], runs: [] } } }
const writeRace = (race) => { try { sessionStorage.setItem(RACE, JSON.stringify(race)) } catch {} }
const middle = (values) => { const sorted = values.toSorted((a, b) => a - b); return sorted.length ? sorted[Math.floor(sorted.length / 2)] : null }

function seen(type) {
  return new Promise((done) => {
    const found = []
    try {
      const observer = new PerformanceObserver((list) => found.push(...list.getEntries()))
      observer.observe({ type, buffered: true })
      setTimeout(() => { found.push(...observer.takeRecords()); observer.disconnect(); done(found) }, 60)
    } catch { done(found) }
  })
}
async function thisLoad() {
  const [paints, tasks] = await Promise.all([seen("largest-contentful-paint"), seen("longtask")])
  const first = paints.at(-1)?.startTime ?? performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null
  return { version: trials.state.version, first, busy: tasks.filter((task) => task.startTime < (first ?? 0) + 400).reduce((sum, task) => sum + task.duration, 0) }
}
async function runRace() {
  const race = readRace()
  if (!race.left.length) return
  if (document.readyState !== "complete") await new Promise((done) => window.addEventListener("load", done, { once: true }))
  await new Promise((done) => setTimeout(done, 1200))
  race.runs.push(await thisLoad())
  race.left.shift()
  writeRace(race)
  if (race.left.length) trials.set({ version: race.left[0] }, { reload: true })
  else if (trials.state.version !== "late") trials.set({ version: "late" }, { reload: true })
  else show()
}
function startRace() {
  const left = Array.from({ length: 10 }, (_, index) => index % 2 ? "late" : "now")
  writeRace({ left, runs: [] })
  trials.set({ version: left[0] }, { reload: true })
}
function showRace() {
  const { left, runs } = readRace()
  const of = (version, name) => middle(runs.filter((run) => run.version === version && Number.isFinite(run[name])).map((run) => run[name]))
  for (const name of ["first", "busy"]) {
    const [now, late] = [of("now", name), of("late", name)]
    out(name).textContent = left.length ? `正在比，还剩 ${left.length} 次`
      : now === null || late === null ? "还没比过" : `现在 ${tidy(now)}，晚加载 ${tidy(late)} 毫秒`
  }
}

// ---- The panel ----
function show() {
  const state = trials.state
  panel.toggleAttribute("data-open", state.open)
  panel.inert = !state.open
  guide.hidden = !state.guide
  panel.querySelectorAll("[data-version]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.version === state.version)))
  panel.querySelectorAll("[data-span]").forEach((button) => button.setAttribute("aria-pressed", String(Number(button.dataset.span) === Number(state.span))))
  panel.querySelectorAll("[data-guide]").forEach((button) => button.setAttribute("aria-pressed", String((button.dataset.guide === "true") === state.guide)))
  panel.querySelectorAll("[data-for]").forEach((element) => { element.hidden = !element.dataset.for.split(" ").includes(state.version) })
  panel.querySelectorAll("[data-measure]").forEach((input) => {
    input.value = state[input.dataset.measure]
    input.nextElementSibling.textContent = state[input.dataset.measure]
  })
  out("note").textContent = VERSIONS[state.version][1]
  showRace()
  measureSoon()
}
let measuring = 0
function measureSoon() {
  clearTimeout(measuring)
  out("size").textContent = trials.state.version === "late" ? "" : painted()
  // Again when the columns have arrived.
  measuring = setTimeout(() => { if (trials.state.open && trials.state.version !== "late") out("size").textContent = painted() }, 720)
}
const choose = (version) => { if (version && version !== trials.state.version) trials.set({ version }) }

panel.addEventListener("click", (event) => {
  // A click beside an open project closes it; the panel is not beside it.
  event.stopPropagation()
  const button = event.target.closest("button")
  if (!button) return
  const { version, span, guide: lines, do: what } = button.dataset
  if (version) choose(version)
  else if (span) trials.set({ span: Number(span) })
  else if (lines) trials.set({ guide: lines === "true" })
  else if (what === "reset") trials.set({ span: trials.defaults.span, gutter: trials.defaults.gutter, margin: trials.defaults.margin })
  else if (what === "race") startRace()
  else if (what === "copy") {
    const state = trials.state
    const text = `${VERSIONS[state.version][0]}：${state.version === "grid" ? `内容占 ${state.span} 栏，` : ""}栏间距 ${state.gutter}，页边 ${state.margin}（窗口宽 ${window.innerWidth}）`
    navigator.clipboard?.writeText(text).then(() => {
      button.textContent = "已复制"
      setTimeout(() => { button.textContent = "复制这组数" }, 1400)
    }, () => {})
  }
})
panel.addEventListener("input", (event) => {
  const name = event.target.dataset.measure
  if (name) trials.set({ [name]: Number(event.target.value) })
})
for (const type of ["pointerdown", "pointerup", "wheel", "touchmove"]) panel.addEventListener(type, (event) => event.stopPropagation(), { passive: true })

window.addEventListener("keydown", (event) => {
  if (!trials.state.open || event.metaKey || event.ctrlKey || event.altKey) return
  if (event.target.closest?.("input:not([type=range]), textarea, select, [contenteditable]")) return
  const digit = /^(?:Digit|Numpad)([1-4])$/.exec(event.code)?.[1]
  if (digit && !event.shiftKey) choose(NAMES[digit - 1])
  else if (event.code === "KeyG" && !event.shiftKey) trials.set({ guide: !trials.state.guide })
  else if (event.key === "Escape" && panel.contains(document.activeElement)) trials.set({ open: false })
  else return
  event.preventDefault()
  event.stopImmediatePropagation()
}, { capture: true })
window.addEventListener("scroll", () => { if (trials.state.open) measureSoon() }, { passive: true })
window.addEventListener("resize", () => { if (trials.state.open) measureSoon() })

document.body.append(guide, panel)
trials.subscribe(show)
// It comes up from the edge: closed for one frame first.
panel.inert = true
requestAnimationFrame(() => requestAnimationFrame(show))
runRace()
