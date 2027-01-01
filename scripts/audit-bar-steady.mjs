// An open project's bar while its article comes out from under it and goes back (Red, 31 December
// 2026: 「在我点击展开卡片时内页和关闭它自动缩小的时候，会有抖动，导致他的rules和她里面的颜色区域出现没有
// 完全贴合，甚至是颤动跳变的情况」). It was a matter of single pixels: a page that went on by one, for a
// hair of the layout's; a bar that was a pixel shorter for less than a pixel of scroll; a bar measured
// before what lies under it. Looked at in every painted frame, in eight ways to open an article and to
// put it back (from the list, from the top of the page, folded, small, read a while, pulled down):
//
//   start    the first frame shows the bar where the last one had it, both of its edges;
//   way      each edge goes one way, and never back;
//   landing  it lands where it was going;
//   paper    nothing pale lies between the header's rule and the bar, nor between the bar and its article;
//   rule     the rule under a bar has one colour, with an article or without, and where the bar meets
//            the header there is one rule, not two;
//   beside   the bar's end in the column beside the iPhone Duo's page stands where the bar does;
//   scroll   nor does paper come between bar and article where the reader scrolls on meanwhile, or
//            calls the article back;
//   about    the last project's bar leaves About its rule (with a mouse), and the line under it is
//            About's with its article as well (under a finger), also where the bar is dark;
//   leaving  a bar that goes after its article sets out from where it lies, its rule along its edge;
//   on       from an article to the next project the rows go their way evenly, and not back and forth
//            (the page can only stand on whole pixels in Safari and Firefox);
//   next     a project chosen with a mouse glides to the middle of the window, over places where the
//            page can stand, and it does not go on by one more pixel as its bar sets out there;
//   motion   with reduced motion a bar is as high as its place.
//
// (That the rule has all of its rows wherever the page stands is `audit:touch --only=seam`.)
//
//   node scripts/audit-bar-steady.mjs [origin] [--only=duo,phone,android,inner,lying,low,pad,pane,chrome,safari,firefox,still,next]
//                                     [--self-test]   breaks the site on purpose, in one place after
//                                                     another, and has to find each of them
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { spawn } from "node:child_process"
import { homedir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { readFileSync } from "node:fs"

const require = createRequire(import.meta.url)
const dependency = (name) => { try { return require(name) } catch { return require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules", name)) } }
const playwright = dependency("playwright")
const args = process.argv.slice(2), flag = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3)
const origin = (args.find((arg) => !arg.startsWith("--")) || "http://127.0.0.1:5173").replace(/\/$/, ""), only = flag("only")?.split(",")
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
// So many windows at a time.
const LANES = 3
// More than this is seen: a third of a pixel is a row on a phone.
const SEEN = 0.34

const WINDOWS = {
  duo: ["webkit", 382, 580, { touch: true, screen: [466, 678] }], // the iPhone Duo's outer screen
  phone: ["webkit", 393, 740, { touch: true }],
  android: ["chromium", 412, 780, { touch: true }],
  inner: ["webkit", 669, 830, { touch: true }], // unfolded, upright and lying
  lying: ["webkit", 950, 600, { touch: true }],
  low: ["webkit", 594, 368, { touch: true }], // a phone on its side
  pad: ["webkit", 820, 1106, { touch: true }],
  pane: ["chromium", 541, 900, {}],
  chrome: ["chromium", 1512, 900, {}], // the page is scrolled by half pixels, and a last one counts
  safari: ["webkit", 1440, 900, {}],
  firefox: ["firefox", 1280, 800, {}],
}
// Which card; how far the page is scrolled before its article is opened ("top": from the top of the page), and how far
// that is read before it is put back.
const WAYS = [
  ["a dark bar from the list", 5, 0, 0],
  ["a light one", 6, 0, 0],
  ["the first project, from the top of the page", 0, "top", 0],
  ["a bar that is folded a while", 8, 90, 0],
  ["a small bar", 9, 700, 0],
  ["an article read for a while", 3, 0, 260.4],
  ["an article read for two screens", 7, 0, 900],
  ["a bar pulled down from the header", 5, -40, 0],
]

const MAIN = "main.js"
const BREAKS = {
  "the page goes on by a pixel for a hair": { part: "duo", says: /paper under the header|at the start/, source: [MAIN, "  if (flowTop < header + A_HAIR && Math.abs(way) < 0.5) return clamp(scrollY, 0, pageMaxScrollY())\n  // Up to where the page can stand: stopping short leaves a hairline of paper\n  // between the header and the bar.\n  return clamp(nextPagePlace(scrollY + way)", "  return clamp(Math.ceil(scrollY + way + 0.3)"] },
  "less than a pixel is a scroll as it goes back": { part: "pane", says: /goes back: .*(paper under the header|at the start)/, source: [MAIN, "from = under < 1 ? 0 : scrollY - nextPagePlace(scrollY - under)", "from = Math.max(0, under)"], also: [MAIN, "  if (from) setPageScrollTop(scrollY - from)", "  setPageScrollTop(scrollY - from)"] },
  "the bar is measured before what lies under it": { part: "safari", says: /header folding/, source: [MAIN, "        drawerRect = drawerState.element.getClientRects()[0] || drawerRect\n", ""] },
  "the bar sets out from where its article does": { part: "pane", says: /at the start/, source: ["project-drawer-motion.js", "movers.push({ element: card, from: own, to: 0 })", "movers.push({ element: card, from: rise, to: 0 })"] },
  "the bar keeps its rule at the header": { part: "pane", says: /two rules/, source: [MAIN, "    shareHeaderRuleOnTheWay(state)\n", ""] },
  "the article's place is told by its own motion": { part: "inner", says: /scrolled on/, source: [MAIN, "runway?.matches(\".project-detail-sticky-tail\") ? runway.getClientRects()[0].top - rect.height : rect.top", "rect.top - (runway && activeProjectDetailDrawer()?.motion?.off() || 0)"] },
  "the bar folds as if its article were no further off": { part: "pane", says: /scrolled on/, source: [MAIN, "const lap = barHasGround() ? 0 : drawerState.motion?.lap() || 0", "const lap = 0"] },
  "what is carried does not make up for the page": { part: "safari", says: /rows go back/, source: [MAIN, "  state.motion?.even((window.scrollY || window.pageYOffset || 0) - exact)\n", ""] },
  "the glide to the next project ends between two places of the page": { part: "next", says: /between two/, source: [MAIN, "nearPagePlace(scrollY + centre)", "scrollY + centre"], also: [MAIN, "nearPagePlace(now + drawn * (1 - eased) + (liveTarget - now) * eased)", "now + drawn * (1 - eased) + (liveTarget - now) * eased"] },
  "the bar's end beside the page goes with the article": { part: "duo", says: /beside the page/, source: ["project-drawer-motion.js", 'element.matches(".side-strip--bar") ? own : rise', "rise"] },
  "the last project's bar lies over About's rule": { part: "pane", says: /About's rule/, source: ["styles.css", "clip-path: inset(-1px 0 var(--project-bar-past, 0px) 0) !important", "clip-path: inset(-1px 0 0 0) !important"] },
  "a bar that goes has its rule higher at once": { part: "pane", says: /sets out from/, source: [MAIN, "ruleUnderBar() ? over : over * gone", "over"] },
  "a bar that ends below the screen has no room to be pinned": { part: "low", says: /at landing|at the start/, source: ["project-drawer-motion.js", "Math.max(0, screen - barBottom) + OFF_SCREEN", "screen - barBottom + OFF_SCREEN"] },
  "a small header's column is taken for the large one's": { part: "still", says: /its place/, source: [MAIN, "  card.__detailHeaderRestColumn = projectBarColumn(card)\n  const travel", "  delete card.__detailHeaderRestWidth\n  const travel"] },
  "with a mouse the last project's bar has its own line with its article": { part: "pane", says: /no line like About's/, source: [MAIN, "  card.toggleAttribute(PROJECT_BAR_OVER_ABOUT_ATTRIBUTE, overAbout)\n", ""] },
  "About is said to meet an article that it only passes": { part: "pane", says: /taken for the last one/, source: [MAIN, 'const end = drawer.querySelector(":scope > .project-detail-drawer-edge") || drawer', "const end = drawer"] },
  "the line under the last project's bar lies behind the article's sheet": { part: "pane", says: /no line like About's/, source: ["styles.css", "+ .project-detail-drawer::before {\n  z-index: 3;", "+ .project-detail-drawer::before {\n  z-index: -1;"] },
  "the last project's dark bar has a light line with its article": { part: "duo", says: /the line under the last project's bar is not About's/, source: ["project-bar-ground.js", 'card.hasAttribute("data-project-preview-about-seam") || Boolean(article) && (last === card || article.hasAttribute("data-meets-about"))', '!article && card.hasAttribute("data-project-preview-about-seam")'] },
  "the last project's dark bar has a light line while its article comes out": { part: "duo", says: /comes out, the first time, the line/, source: ["project-bar-ground.js", 'const overAbout = card.hasAttribute("data-project-preview-about-seam") || Boolean(article)', 'const overAbout = !article && card.hasAttribute("data-project-preview-about-seam") || Boolean(article)'] },
  "a dark bar has a dark rule with an article": { part: "duo", says: /another colour/, source: ["styles.css", "  background: var(--project-bar-rule, var(--rule));", "  background: var(--rule);"] },
}
const broken = BREAKS[flag("broken")]
if (args.includes("--self-test")) {
  let missed = 0
  const names = Object.keys(BREAKS).filter((name) => !only || only.includes(BREAKS[name].part))
  const work = async () => {
    for (let name; (name = names.shift());) {
      const { part, says } = BREAKS[name], run = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), origin, `--only=${part}`, `--broken=${name}`], { stdio: ["ignore", "ignore", "pipe"] })
      let said = ""
      run.stderr.on("data", (data) => { said += data })
      const code = await new Promise((done) => run.on("close", done)), found = code !== 0 && says.test(said.match(/AssertionError[^:]*: ([^\n]*)/)?.[1] || "")
      if (!found) missed += 1
      console.log(`${found ? "FOUND " : "MISSED"} ${part.padEnd(8)} ${name}${found ? "" : ` (exit ${code}) ${said.match(/AssertionError[^:]*: ([^\n]*)/)?.[1]?.slice(0, 200) || said.trim().split("\n").at(-1)}`}`)
    }
  }
  await Promise.all(Array.from({ length: LANES }, work))
  console.log(missed ? `${missed} of the damages were not found` : "every damage was found")
  process.exit(missed ? 1 : 0)
}

// The damage that is to be found, if any.
async function damage(page) {
  const damages = [broken?.source, broken?.also].filter(Boolean)
  if (!damages.length) return
  await page.route(new RegExp(`/src/(${damages.map(([name]) => name.replace(".", "\\.")).join("|")})`), async (route) => {
    // (LAB: a folder with a draft of src/, for whoever works on one.)
    const name = new URL(route.request().url()).pathname.replace("/src/", ""), answer = await route.fetch()
    let text = process.env.LAB ? readFileSync(join(process.env.LAB, name), "utf8") : await answer.text()
    for (const [file, from, to] of damages) if (file === name) { assert(text.includes(from), `nothing to break: ${from}`); text = text.replace(from, to) }
    await route.fulfill({ response: answer, body: text })
  })
}

async function open(browser, [engine, width, height, { touch = false, screen = [width, touch ? height + 98 : height] }]) {
  const context = await browser.newContext({ viewport: { width, height }, screen: { width: screen[0], height: screen[1] }, deviceScaleFactor: touch ? 3 : 2, ...(touch ? { hasTouch: true, isMobile: engine !== "firefox" } : {}) })
  const page = await context.newPage(), errors = []; page.on("pageerror", (error) => errors.push(error.message))
  await damage(page)
  await page.goto(`${origin}/`, { waitUntil: "load", timeout: 60000 })
  await page.waitForFunction(() => document.querySelectorAll("[data-project-card]").length > 15 && document.fonts.status === "loaded"); await sleep(1500)
  if (touch) await page.touchscreen.tap(5, 60)
  await page.evaluate(() => {
    const box = (element) => element?.getClientRects()[0], moved = (element) => new DOMMatrixReadOnly(getComputedStyle(element).transform).m42
    const shown = (style) => style.content !== "none" && style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0"
    // A bar as it is seen: under a finger its colour goes on in the ground behind it. `by`: how far it is carried just now,
    // and `from`: how far it was when it set out.
    window.__bar = () => {
      const card = document.querySelector(".project-card.is-project-preview:not(.project-preview-exit-ghost)"), article = document.querySelector(".project-detail-drawer"), ground = document.querySelector(".project-bar-ground")
      if (!box(card)) return null
      // (Laid out by now. Safari tells where a thing that moves is as of the moment it is asked: all at once, then.)
      const at = box(card), by = moved(card), under = box(ground)?.bottom ?? -1e9
      const past = ground && parseFloat(card.style.getPropertyValue("--project-bar-past")) || 0
      return {
        y: scrollY, high: innerHeight, header: box(document.querySelector(".site-header")).bottom, top: at.top, end: Math.max(at.bottom - past, under), article: box(article)?.top ?? null,
        by, from: parseFloat(/translate3d\(0(?:px)?, (-?[\d.]+)px/.exec(card.style.transform)?.[1]) || 0, state: article?.dataset.drawerState || "none",
        beside: box(document.querySelector(".side-strip--bar > b"))?.top ?? null,
        // The bar's own upper rule, and the one that lies under it.
        upper: !ground && shown(getComputedStyle(card, "::before")), rule: ground ? getComputedStyle(article || ground, article ? "::before" : "::after").backgroundColor : null,
      }
    }
    // Every frame as it has been painted, until the article has landed or is gone, and a few more. (A busy machine takes its time.)
    window.__watch = () => new Promise((done) => {
      const seen = window.__seen = [], { port1, port2 } = new MessageChannel(), since = performance.now()
      const over = () => { const now = seen.at(-1)?.state; return now !== seen[0]?.state && (now === "settled" || now === "none") && seen.length > 10 && seen.slice(-10).every(({ state }) => state === now) }
      const step = () => { port2.postMessage(0); if (!over() && performance.now() - since < 9000) requestAnimationFrame(step); else setTimeout(() => done(seen), 50) }
      port1.onmessage = () => { const now = window.__bar(); if (now) seen.push(now) }
      requestAnimationFrame(step)
    })
  })
  return { page, errors, close: () => context.close() }
}

// What is wrong with a bar in these frames, in words.
function faults(seen) {
  const told = [], px = (value) => value.toFixed(2), first = seen.findIndex((now, i) => i && now.state !== seen[i - 1].state), land = seen.findLastIndex((now, i) => i && now.state !== seen[i - 1].state)
  // (Below the window's foot, on a phone held sideways, it goes at once.)
  if (first > 0 && land === first && seen[first].state === "none" && seen[first - 1].article > seen[first - 1].high - 3) return ["top", "end"].map((edge) => [edge, seen[first][edge] - seen[first - 1][edge]]).filter(([, by]) => Math.abs(by) > SEEN).map(([edge, by]) => `its ${edge} jumps by ${px(by)} px as the article goes`)
  if (first < 1 || land <= first) return [`the article did not move (${seen.length} frames, ${[...new Set(seen.map(({ state }) => state))].join(", ")})`]
  const before = seen[first - 1], going = seen[first], last = seen[land - 1], after = seen[land]
  for (const edge of ["top", "end"]) {
    const name = edge === "top" ? "upper" : "lower"
    // (Below the window's foot nobody sees it.)
    if (edge === "end" && Math.min(before.end, last.end, after.end) > after.high) continue
    const set = going[edge] - going.by + going.from - before[edge], came = after[edge] - (last[edge] - last.by)
    if (Math.abs(set) > SEEN) told.push(`at the start its ${name} edge jumps by ${px(set)} px`)
    // (Scrolled there by a script, page and all, it is not carried: on a busy machine its last step is a longer one.)
    const goes = !last.by && !last.from && Math.abs(last[edge] - seen[Math.max(first, land - 3)][edge]) > 0.05 && Math.sign(came) === Math.sign(last[edge] - going[edge])
    if (Math.abs(came) > SEEN && !goes) told.push(`at landing its ${name} edge jumps by ${px(came)} px`)
    const way = seen.slice(first), sign = Math.sign(Math.round((way.at(-1)[edge] - way[0][edge]) * 2)); let back = 0
    for (let i = 1; i < way.length; i++) back = Math.max(back, sign ? -sign * (way[i][edge] - way[i - 1][edge]) : Math.abs(way[i][edge] - way[0][edge]))
    if (back > SEEN) told.push(`its ${name} edge goes ${sign ? "back" : "away and back"} by ${px(back)} px`)
  }
  const off = seen.filter(({ top, header }) => top - header > 0.05); if (before.top - before.header < 0.05 && off.length) told.push(`paper under the header, ${px(Math.max(...off.map(({ top, header }) => top - header)))} px in ${off.length} frames`)
  const open = seen.filter(({ article, end }) => article !== null && article - end > 0.05); if (open.length) told.push(`paper over the article, ${px(Math.max(...open.map(({ article, end }) => article - end)))} px in ${open.length} frames`)
  const apart = Math.max(0, ...seen.map(({ beside, top }) => beside === null ? 0 : Math.abs(beside - top))); if (apart > SEEN) told.push(`its end beside the page stands ${px(apart)} px off`)
  const colours = [...new Set(seen.map(({ rule }) => rule))]; if (colours.length > 1) told.push(`the rule under it takes another colour: ${colours.join(", then ")}`)
  const two = seen.filter(({ upper, top, header, state }) => upper && state !== "none" && Math.abs(top - header) < 1); if (two.length > 1) told.push(`two rules at the header in ${two.length} frames`)
  return told
}

async function look(name) {
  const [engine, width, height, { touch }] = WINDOWS[name], browser = await playwright[engine].launch(), { page, errors, close } = await open(browser, WINDOWS[name]), where = `${name}, ${engine} ${width}x${height} ${touch ? "under a finger" : "with a mouse"}`
  const press = (card) => page.evaluate((index) => document.querySelectorAll("[data-project-card]")[index].click(), card), by = (px) => page.evaluate((top) => scrollBy({ top, behavior: "instant" }), px)
  let frames = 0
  const watch = async (card, what) => {
    await page.evaluate(() => { window.__seen = null })
    const film = page.evaluate(() => window.__watch()); await page.waitForFunction(() => window.__seen?.length > 2); await press(card)
    const seen = await film, wrong = faults(seen); frames += seen.length
    assert.deepEqual(wrong, [], `${where}: ${what}: ${wrong.join("; ")}`)
  }
  for (const [what, card, before, read] of WAYS) {
    await page.keyboard.press("Escape"); await sleep(100)
    await page.waitForFunction(() => !document.querySelector(".is-project-preview, .project-preview-exit-ghost, .project-detail-drawer"), null, { timeout: 20000 })
    if (before === "top") await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }))
    else await page.evaluate((index) => { const r = document.querySelectorAll("[data-project-card]")[index].getBoundingClientRect(); scrollBy({ top: r.top + r.height / 2 - innerHeight / 2, behavior: "instant" }) }, card)
    await sleep(350); await press(card)
    await page.waitForFunction(() => document.querySelector('.project-card[data-project-preview-ready="true"]') && !document.documentElement.dataset.projectPreviewTransition, null, { timeout: 20000 }); await sleep(450)
    if (typeof before === "number" && before) { await by(before); await sleep(450) }
    await watch(card, `${what}: its article comes out`); await sleep(350)
    if (read) { await by(read); await sleep(400) }
    await watch(card, `${what}: its article goes back`)
  }
  // (From here on the page or the bar is on its way by itself as well: only what lies between the two is looked at.)
  const fresh = async (card) => { await page.keyboard.press("Escape"); await page.waitForFunction(() => !document.querySelector(".is-project-preview, .project-preview-exit-ghost, .project-detail-drawer"), null, { timeout: 20000 }); await page.evaluate((index) => { const r = document.querySelectorAll("[data-project-card]")[index].getBoundingClientRect(); scrollBy({ top: r.top + r.height / 2 - innerHeight / 2, behavior: "instant" }) }, card); await sleep(350); await press(card); await page.waitForFunction(() => document.querySelector('.project-card[data-project-preview-ready="true"]') && !document.documentElement.dataset.projectPreviewTransition, null, { timeout: 20000 }); await sleep(450) }
  for (const [what, meanwhile] of [["scrolled on as it comes out", () => page.evaluate(() => new Promise((done) => { let left = 16; const step = () => { scrollBy({ top: 7, behavior: "instant" }); if (--left) requestAnimationFrame(step); else done() }; requestAnimationFrame(step) }))], ["scrolled on and called back", async () => { await page.evaluate(() => new Promise((done) => { let left = 10; const step = () => { scrollBy({ top: 7, behavior: "instant" }); if (--left) requestAnimationFrame(step); else done() }; requestAnimationFrame(step) })); await press(6) }]]) {
    await fresh(6); await page.evaluate(() => { window.__seen = null }); const film = page.evaluate(() => window.__watch()); await page.waitForFunction(() => window.__seen?.length > 2); await press(6); await sleep(130); await meanwhile()
    // (A step of the page may be seen one frame before the script has answered it.)
    const seen = (await film).filter(({ state }) => state !== "none"), open = seen.filter(({ article, end }) => article - end > 0.3), least = Math.max(0, ...open.map(({ article, end }) => article - end)); frames += seen.length
    assert(seen.length > 20 && open.length < 4, `${where}: ${what}: paper over the article, up to ${least.toFixed(2)} px in ${open.length} of ${seen.length} frames`)
  }
  if (!touch && width > 980) {
    // With its article open the first project's bar grows as the header folds, and both with the column.
    await page.keyboard.press("Escape"); await page.waitForFunction(() => !document.querySelector(".is-project-preview, .project-preview-exit-ghost, .project-detail-drawer"), null, { timeout: 20000 }); await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); await sleep(400)
    for (const wait of [1700, 1700]) { await press(0); await sleep(wait) }
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); await sleep(700)
    const short = await page.evaluate(() => new Promise((done) => { const short = [], { port1, port2 } = new MessageChannel(); let left = 30; port1.onmessage = () => { const now = window.__bar(); short.push(now.article - now.end) }; const step = () => { scrollBy({ top: 5, behavior: "instant" }); port2.postMessage(0); if (--left) requestAnimationFrame(step); else setTimeout(() => done(short), 60) }; requestAnimationFrame(step) }))
    const open = short.filter((by) => by > SEEN); assert(open.length < 2, `${where}: with its article open and the header folding paper lies under the first project's bar, up to ${Math.max(0, ...open).toFixed(2)} px in ${open.length} of ${short.length} frames`)
  }
  if (!["duo", "phone", "android", "low", "lying"].includes(name)) {
    // (A phone, where bars open at the header, never goes back with its page.)
    await fresh(4); await press(4); await sleep(1500)
    const after = await page.evaluate(() => { const cards = [...document.querySelectorAll("[data-project-card]")], end = document.querySelector(".project-detail-drawer"), index = cards.findIndex((card) => end.compareDocumentPosition(card) & 4 && card.getClientRects()[0]?.height > 0); scrollBy({ top: cards[index].getClientRects()[0].top - innerHeight * 0.55, behavior: "instant" }); return index }); await sleep(700)
    const going = page.evaluate((after) => new Promise((done) => { const tops = [], { port1, port2 } = new MessageChannel(), next = document.querySelectorAll("[data-project-card]")[after]; let gone = 0
      port1.onmessage = () => { if (document.querySelector('.project-detail-drawer[data-drawer-state="closing"]')) tops.push([next.getClientRects()[0].top, scrollY]) }
      const step = () => { port2.postMessage(0); if (tops.length && !document.querySelector(".project-detail-drawer") || ++gone > 900) setTimeout(() => done(tops), 50); else requestAnimationFrame(step) }; requestAnimationFrame(step) }), after)
    await sleep(40); await press(after); const tops = await going, steps = tops.slice(1).map(([top], i) => top - tops[i][0]), way = Math.sign(tops.at(-1)?.[0] - tops[0]?.[0]), back = Math.max(0, ...steps.map((by) => -way * by)), by = Math.abs(tops.at(-1)?.[1] - tops[0]?.[1])
    assert(tops.length > 8, `${where}: enough frames of an article that leaves for another project (${tops.length})`)
    assert(back <= SEEN, `${where}: from an article to the next project the rows go back by up to ${back.toFixed(2)} px on their way (the page goes ${by.toFixed(0)} px)`)
    await sleep(2200)
  }
  if (!touch) {
    // The last project, and About right under it.
    const last = await page.evaluate(() => document.querySelectorAll("[data-project-card]").length - 1)
    await fresh(last); for (const wait of [1500, 1500]) { await press(last); await sleep(wait) }
    const [seam, past] = await page.evaluate(() => { const card = document.querySelector(".project-card.is-project-preview"), cut = parseFloat(/inset\(\S+ \S+ (-?[\d.]+)px/.exec(getComputedStyle(card).clipPath)?.[1]) || 0; return [card.hasAttribute("data-project-preview-about-seam"), card.getBoundingClientRect().bottom - cut - document.querySelector(".about-card").getBoundingClientRect().top] })
    if (seam) assert(past < 0.05, `${where}: the last project's bar lies ${past.toFixed(2)} px over About's rule`)
    // And that rule, or one like it, stays under it as the article comes out and goes back. At rest it is looked for in the
    // picture itself: all of the styles were right once, and the line was not there. On the way the article has it.
    if (seam) {
      const { PNG } = dependency("pngjs"), seen = []
      const ends = async (when) => {
        const { top, bottom, line } = await page.evaluate(() => { const box = document.querySelector(".project-card.is-project-preview").getBoundingClientRect(); return { top: box.top, bottom: box.bottom, line: getComputedStyle(document.querySelector(".about-card"), "::before").borderTopColor.match(/[\d.]+/g).slice(0, 3).map(Number) } })
        const from = Math.floor(bottom) - 4, { data, width: wide, height: rows } = PNG.sync.read(await page.screenshot({ clip: { x: 3, y: from, width: 2, height: 9 } })), dots = rows / 9
        let last = -1; for (let y = 0; y < rows; y += 1) if (line.every((value, i) => Math.abs(data[y * wide * 4 + i] - value) < 12)) last = y
        seen.push([when, last < 0 ? -1 : from + (last + 1) / dots - top])
      }
      const way = async (when) => {
        const there = await page.evaluate(() => {
          const drawer = document.querySelector(".project-detail-drawer"), edge = drawer?.querySelector(":scope > .project-detail-drawer-edge"), line = drawer && getComputedStyle(drawer, "::before")
          // (Over the sheet, which comes out from under the bar, and over that one's own edge.)
          return Boolean(line && /gradient/.test(line.backgroundImage) && Number(line.zIndex) > (edge ? Number(getComputedStyle(edge).zIndex) : 0) && Number(getComputedStyle(document.querySelector(".project-card.is-project-preview"), "::after").opacity) === 0)
        })
        assert(there, `${where}: ${when} the last project's bar has no line like About's under it`)
      }
      await press(last); await sleep(300); await way("as its article comes out"); await sleep(1500); await ends("with its article")
      await press(last); await sleep(300); await way("as that goes back"); await sleep(1500); await ends("once that is put away")
      const [[, open], [, shut]] = seen; assert(open > 0 && Math.abs(open - shut) < 0.6, `${where}: the line under the last project's bar ends ${open.toFixed(2)} px under its top with its article, and ${shut.toFixed(2)} once that is put away`)
    }
    if (name === "pane") {
      // Nor is the one before it taken for the last, because About went by its article's end while that came out and the page
      // was being scrolled. (Slowly here, or the two meet between two frames.)
      await fresh(last - 1); await page.evaluate(() => document.documentElement.style.setProperty("--project-detail-duration", "3600ms")); await press(last - 1)
      const met = await page.evaluate(() => new Promise((done) => { let met = 0, left = 210; const step = () => { scrollBy({ top: left % 2 ? 1 : -1, behavior: "instant" }); if (document.querySelector(".project-detail-drawer")?.hasAttribute("data-meets-about")) met += 1; if (--left) requestAnimationFrame(step); else done(met) }; requestAnimationFrame(step) })); await sleep(1400)
      const taken = await page.evaluate(() => { document.documentElement.style.removeProperty("--project-detail-duration"); return document.querySelector(".project-card.is-project-preview").hasAttribute("data-project-bar-over-about") })
      assert(!met && !taken, `${where}: the project before the last is taken for the last one (${met} frames${taken ? ", and for good" : ""})`)
    }
    // A bar goes after its article.
    await fresh(11); for (const wait of [1500, 1500]) { await press(11); await sleep(wait) }
    const [rest, first] = await page.evaluate(async () => {
      const end = (bar) => { const cut = parseFloat(/inset\(\S+ \S+ (-?[\d.]+)px/.exec(getComputedStyle(bar).clipPath)?.[1]) || 0; return bar.getBoundingClientRect().bottom - cut }, rest = end(document.querySelector(".project-card.is-project-preview"))
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }))
      for (let i = 0; i < 60; i++) { const ghost = document.querySelector(".project-preview-exit-ghost"), rule = document.querySelector('.project-bar-seams [data-seam="bar-lower"]'); if (ghost && rule) return [rest, { end: end(ghost), rule: rule.getBoundingClientRect().bottom }]; await new Promise(requestAnimationFrame) }
      return [rest, null]
    })
    assert(first && Math.abs(first.end - rest) <= 0.55 && Math.abs(first.rule - first.end) <= 0.55, `${where}: a bar that goes after its article sets out from ${rest.toFixed(2)}: its edge at ${first?.end.toFixed(2)}, its rule at ${first?.rule.toFixed(2)}`)
  }
  if (["duo", "android"].includes(name)) {
    // Under the last project's bar lies About's line, which is dark, also where the bar is dark and has a light one otherwise.
    // With its article between the two it is that one's upper edge, and has to look the same: as the article comes out, the
    // first time above all, as it lies there, and as it goes back.
    const last = await page.evaluate(() => document.querySelectorAll("[data-project-card]").length - 1), seen = []
    const line = async (when) => seen.push({ when, ...await page.evaluate(() => {
      const card = document.querySelector(".project-card.is-project-preview"), drawer = document.querySelector(".project-detail-drawer"), about = getComputedStyle(document.querySelector(".about-card"), "::before").borderTopColor
      return { about, over: card.hasAttribute("data-project-preview-about-seam"), inside: drawer ? getComputedStyle(card.querySelector(":scope > .project-bar-over")).color : about, under: drawer ? getComputedStyle(drawer, "::before").backgroundColor : about, article: Boolean(drawer) }
    }) })
    await fresh(last); await sleep(600); await line("at rest"); const stands = seen[0].over
    for (const time of ["the first time", "the second time"]) for (const [way, when] of [["as its article comes out", "with its article"], ["as that goes back", "once that is put away"]]) { await press(last); await sleep(300); await line(`${way}, ${time}`); await sleep(1400); await line(`${when}, ${time}`) }
    assert(seen.filter(({ article }) => article).length > 5, `${where}: the last project's article was there to be looked at`)
    const odd = stands && seen.find(({ about, inside, under }) => inside !== about || under !== about); assert(!odd, `${where}: ${odd?.when}, the line under the last project's bar is not About's (${odd?.about}): ${odd?.inside} in the bar, ${odd?.under} under it`)
  }
  assert.deepEqual(errors, [], `${where}: no errors`)
  console.log(`PASS ${where}: ${WAYS.length} ways there and back, ${frames} frames, the bar stands and goes as one with its rules and its article`)
  await close(); await browser.close()
}

// With reduced motion the header is small at once, and the column another before the bar's first update.
async function stillOnes() {
  const browser = await playwright.chromium.launch(), context = await browser.newContext({ viewport: { width: 1512, height: 900 }, deviceScaleFactor: 2, reducedMotion: "reduce" }), page = await context.newPage(); await damage(page)
  await page.goto(`${origin}/`, { waitUntil: "load", timeout: 60000 }); await page.waitForFunction(() => document.querySelectorAll("[data-project-card]").length > 15 && document.fonts.status === "loaded"); await sleep(1200)
  const press = () => page.evaluate(() => document.querySelector("[data-project-card]").click())
  await press(); await sleep(700)
  for (const time of ["first", "second"]) {
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); await sleep(500); await press(); await sleep(700)
    const high = () => page.evaluate(() => document.querySelector(".project-card.is-project-preview").getBoundingClientRect().height), open = await high(); await press(); await sleep(500); const shut = await high()
    assert(Math.abs(open - shut) < 1, `reduced motion: opened the ${time} time, the first project's bar is ${open.toFixed(1)} px high with its article, its place ${shut.toFixed(1)}`)
  }
  console.log("PASS reduced motion: the first project's bar is as high as its place"); await browser.close()
}

// On a screen of whole pixels: where the chosen card's place in the middle is a fraction, the page made that good at the end.
async function nextOnes() {
  const browser = await playwright.chromium.launch()
  const told = await Promise.all([[0, 4, 0.62], [0, 5, 0.45], [2, 6, 0.58], [8, 12, 0.5]].map(async ([from, to, at]) => {
    const context = await browser.newContext({ viewport: { width: 1512, height: 850 } }), page = await context.newPage(); await damage(page)
    await page.goto(`${origin}/`, { waitUntil: "load", timeout: 60000 }); await page.waitForFunction(() => document.querySelectorAll("[data-project-card]").length > 15 && document.fonts.status === "loaded"); await sleep(1300)
    const press = (index) => page.evaluate((index) => document.querySelectorAll("[data-project-card]")[index].click(), index)
    await page.evaluate((index) => scrollTo({ top: Math.max(0, document.querySelectorAll("[data-project-card]")[index].getClientRects()[0].top + scrollY - 260), behavior: "instant" }), from); await sleep(500)
    await press(from); await page.waitForFunction(() => document.querySelector('.project-card.is-project-preview[data-project-preview-ready="true"]'), null, { timeout: 20000 }); await sleep(600)
    await press(from); await page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'), null, { timeout: 60000 }); await sleep(700)
    await page.evaluate(([index, at]) => scrollBy({ top: document.querySelectorAll("[data-project-card]")[index].querySelector(".project-media").getClientRects()[0].top - innerHeight * at, behavior: "instant" }), [to, at]); await sleep(900)
    const film = page.evaluate((index) => new Promise((done) => {
      const card = document.querySelectorAll("[data-project-card]")[index], stands = [], { port1, port2 } = new MessageChannel(), go = window.scrollTo; let out = 0, frames = 0, asked = 0, between = 0
      window.scrollTo = (...to) => { const top = to[0]?.top ?? to[1]; if (!card.classList.contains("is-project-preview")) { asked += 1; if (Math.abs(top - Math.round(top)) > 0.01) between += 1 }; go.apply(window, to) }
      port1.onmessage = () => { stands.push(scrollY); if (card.classList.contains("is-project-preview")) out += 1; if (out || frames > 900) { window.scrollTo = go; done([stands, asked, between]) } else requestAnimationFrame(step) }
      const step = () => { frames += 1; port2.postMessage(0) }; requestAnimationFrame(step)
    }), to)
    await press(to); const [stands, asked, between] = await film, [slow, slower, set] = stands.slice(-3); await context.close()
    return { asked, between, way: Math.abs(stands.at(-1) - stands[0]), last: Math.abs(set - slower), before: Math.abs(slower - slow), name: `${from} to ${to}` }
  }))
  await browser.close()
  assert(told.every(({ way }) => way > 30), `next: the page glides to each project (${told.map(({ way }) => way.toFixed(0)).join(", ")} px)`)
  // (The article that goes back asks once by itself, and makes up for it: takePageBack.)
  const loose = told.find(({ asked, between }) => between > asked * 0.3); assert(!loose, `next: from project ${loose?.name} the page is asked ${loose?.between} of ${loose?.asked} times to stand between two of the screen's pixels`)
  // (The glide slows down to its end: a last step larger than the one before is none of it.)
  const odd = told.find(({ last, before }) => last > before + 0.01); assert(!odd, `next: from project ${odd?.name}, as its bar sets out the page goes on by ${odd?.last.toFixed(2)} px, and by ${odd?.before.toFixed(2)} in the frame before`)
  console.log("PASS next: a chosen project glides to the middle of the window, and the page stands as its bar sets out")
}

const names = Object.keys(WINDOWS).filter((name) => !only || only.includes(name))
if (!only || only.includes("still")) await stillOnes()
if (!only || only.includes("next")) await nextOnes()
await Promise.all(Array.from({ length: LANES }, async () => { for (let name; (name = names.shift());) await look(name) }))
process.exit(0)
