// One thickness for every rule on the site (Red, 2026-12-28: 「整个网站的所有 rules
// 只有一种 thickness，都用主页 rules 的粗细」). It is `--rule-weight` in styles.css, the
// hairline between the home page's rows.
//
//   npm run audit:rules                 the stylesheets, then the pages as painted
//   npm run audit:rules -- --words      the stylesheets only
//   npm run audit:rules -- --only=/hohhot/ --widths=1512
//   BASE=http://127.0.0.1:5173          the one that is always running
//
// The first part reads the stylesheets: a border, a line drawn as a box, an
// underline or a focus ring may not have a number of its own. The second opens the
// pages and measures every line that is really there, borders, boxes and
// pseudo-elements, and looks where two of them meet: one line, not two. And no line
// between two projects may be missing while the window takes another width, or after it.
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { readdir, readFile } from "node:fs/promises"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { graphicsCard } from "./graphics-card.mjs"

const flag = (name) => process.argv.find((a) => a.startsWith(`--${name}`))?.split("=")[1]
const has = (name) => process.argv.includes(`--${name}`)

/* ---------- the stylesheets ---------- */
// What is not a rule: the frames of the developer's own tools, and lines inside a
// drawing.
const TOOLS = new Set(["dither-lab.css"])
const token = /var\(--rule-weight(, *1px)?\)/
const offences = []
for (const file of (await readdir("src")).filter((name) => name.endsWith(".css") && !/ \d+\.css$/.test(name) && !TOOLS.has(name))) {
  const css = (await readFile(join("src", file), "utf8")).replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "))
  for (const [, body, at] of [...css.matchAll(/\{([^{}]*)\}/g)].map((m) => [0, m[1], m.index])) {
    const line = (index) => css.slice(0, at + 1 + index).split("\n").length
    for (const d of body.matchAll(/(?:^|[;\s])((?:border(?:-(?:top|bottom|left|right|block|inline)(?:-(?:start|end))?)?(?:-width)?|text-decoration(?:-thickness)?|column-rule(?:-width)?|outline(?:-width)?))\s*:\s*([^;]+)/g)) {
      const [, name, value] = d
      if (/^(0|none|inherit|initial|unset|transparent)\b/.test(value.trim()) || token.test(value)) continue
      if (/(^|\s)(\d*\.?\d+(px|em|rem)|thin|medium|thick)\b/.test(value)) offences.push(`src/${file}:${line(d.index)}  ${name}: ${value.trim()}`)
    }
    // A box a few pixels tall with ink in it is a line.
    const height = /(?:^|[;\s])(?:block-size|height)\s*:\s*([0-4](?:\.\d+)?)px/.exec(body)
    if (height && Number(height[1]) > 0 && /(?:^|[;\s])background(?:-color)?\s*:\s*(?!none|transparent)/.test(body)) offences.push(`src/${file}:${line(height.index)}  height: ${height[1]}px with a background`)
  }
}
const root = await readFile("src/styles.css", "utf8")
assert.match(root, /--rule-weight: 1px;/, "styles.css sets the one thickness")
assert.equal(root.match(/--rule-weight\s*:/g).length, 1, "and sets it once")
assert.deepEqual(offences, [], `Every rule takes its thickness from --rule-weight:\n${offences.join("\n")}`)
console.log("PASS stylesheets: no rule has a thickness of its own")
if (has("words")) process.exit(0)

/* ---------- the pages ---------- */
const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch { playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright")) }
const port = 5236
let server = null
let base = process.env.BASE
if (!base) {
  server = spawn(process.execPath, ["server.mjs", ".", String(port)], { stdio: "ignore" })
  base = `http://127.0.0.1:${port}`
  for (let i = 0; i < 60; i += 1) { try { if ((await fetch(base)).ok) break } catch { await new Promise((r) => setTimeout(r, 100)) } }
}
const widths = (flag("widths") || "390,834,1512").split(",").map(Number)
const pages = flag("only") ? [flag("only")] : ["/", "/#graphic", "/#resume", "/hohhot/", "/pitchfork/", "/analog-game/", "/service-game-ui/"]

// Every line painted in the page: where, how thick, and what draws it.
const measure = () => {
  const lines = []
  const shown = (color) => color && color !== "transparent" && !/rgba\([^)]*, 0\)|\/ 0\)$/.test(color)
  const name = (el) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${[...el.classList].slice(0, 2).map((c) => `.${c}`).join("")}`
  for (const el of document.querySelectorAll("body, body *")) {
    if (el.closest("svg, .dither-lab, iframe, dialog, .pm-controls")) continue
    const box = el.getBoundingClientRect()
    const visible = el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true
    if (!visible) continue
    for (const pseudo of [null, "::before", "::after"]) {
      const style = getComputedStyle(el, pseudo)
      if (pseudo && (style.content === "none" || style.content === "normal" || style.display === "none")) continue
      const width = pseudo ? Number.parseFloat(style.width) || 0 : box.width
      const height = pseudo ? Number.parseFloat(style.height) || 0 : box.height
      const where = `${name(el)}${pseudo || ""}`
      if (width < 24) continue
      for (const side of ["Top", "Bottom"]) {
        const weight = Number.parseFloat(style[`border${side}Width`]) || 0
        if (weight > 0 && style[`border${side}Style`] !== "none" && shown(style[`border${side}Color`])) lines.push([where, `border-${side.toLowerCase()}`, weight])
      }
      // The custom cursor and the caret are marks, not rules.
      if (height > 0 && height <= 5 && width >= 40 && shown(style.backgroundColor) && !/cursor|caret/.test(where)) lines.push([where, "box", height])
      for (const size of (style.backgroundImage.includes("linear-gradient") ? style.backgroundSize : "").split(",")) {
        const thick = /^\s*\S+ ([\d.]+)px\s*$/.exec(size)
        if (thick && Number(thick[1]) > 0 && Number(thick[1]) <= 5) lines.push([where, "background", Number(thick[1])])
      }
    }
  }
  return { token: getComputedStyle(document.documentElement).getPropertyValue("--rule-weight").trim(), lines }
}

const browser = await playwright.chromium.launch({ headless: true, args: graphicsCard })
const failures = []
let seen = 0
try {
  await Promise.all(widths.map(async (width) => {
    const context = await browser.newContext({ viewport: { width, height: 860 }, deviceScaleFactor: 1 })
    for (const path of pages) {
      const page = await context.newPage()
      await page.goto(base + path, { waitUntil: "load" })
      const inside = /^\/[a-z]/.test(path)
      if (inside) await page.waitForFunction(() => document.querySelector(".project-detail-drawer")?.dataset.drawerState === "settled", null, { timeout: 45000 })
      await page.waitForTimeout(inside ? 700 : 1500)
      const result = await page.evaluate(measure)
      seen += result.lines.length
      if (!result.token) failures.push(`${width}px ${path}: --rule-weight is not set`)
      const wrong = result.lines.filter(([, , weight]) => Math.abs(weight - (Number.parseFloat(result.token) || 1)) > 0.02)
      for (const [where, kind, weight] of wrong) failures.push(`${width}px ${path}  ${where} ${kind}: ${weight}px`)
      if (!result.lines.length) failures.push(`${width}px ${path}: no line found at all`)
      await page.close()
    }
    // Where two rules meet there is one: under the header when About has been
    // reached, and at the foot of the last article, where About begins.
    if (!flag("only")) {
      const page = await context.newPage()
      await page.goto(`${base}/`, { waitUntil: "load" })
      await page.waitForTimeout(1500)
      await page.evaluate(() => document.querySelector('.nav-item[data-nav-category="resume"]').click())
      await page.waitForTimeout(3200)
      const gap = await page.evaluate(() => document.querySelector(".site-header").getBoundingClientRect().bottom - document.querySelector(".about-card").getBoundingClientRect().top)
      if (!(gap >= 1 && gap <= 2)) failures.push(`${width}px About at rest: its rule lies ${(1 - gap).toFixed(2)}px beside the header's`)
      await page.goto(`${base}/hohhot/`, { waitUntil: "load" })
      await page.waitForFunction(() => document.querySelector(".project-detail-drawer")?.dataset.drawerState === "settled", null, { timeout: 45000 })
      await page.evaluate(() => scrollTo({ top: document.querySelector(".about-card").getBoundingClientRect().top + scrollY - innerHeight * 0.6, behavior: "instant" }))
      await page.waitForTimeout(900)
      const foot = await page.evaluate(() => { const drawer = document.querySelector(".project-detail-drawer"); return [document.querySelector(".about-card").getBoundingClientRect().top - drawer.getBoundingClientRect().bottom, Number(getComputedStyle(drawer, "::after").opacity)] })
      if (Math.abs(foot[0]) < 2 && foot[1] > 0) failures.push(`${width}px the foot of the last article: its rule and About's lie on each other`)
      await page.close()
    }
    await context.close()
  }))
  if (!flag("only")) for (const [from, to] of [[1440, 900], [900, 1440]]) {
    const page = await browser.newPage({ viewport: { width: from, height: 900 } })
    await page.goto(`${base}/`, { waitUntil: "load" })
    await page.waitForTimeout(1500)
    await page.mouse.move(3, 450)
    for (let i = 0; i < 14; i += 1) { await page.mouse.wheel(0, 300); await page.waitForTimeout(40) }
    await page.waitForTimeout(900)
    // Looked at when a frame has been painted. Between 220 and 760 px a line has its whole length.
    // (The window can be another one already before the page is told. Nothing is painted in between.)
    await page.evaluate(() => {
      const short = window.shortRules = [], channel = new MessageChannel()
      let told = innerWidth
      addEventListener("resize", () => { told = innerWidth })
      const look = (element, name, y) => {
        if (!(y > 220 && y < 760)) return
        window.rulesSeen = (window.rulesSeen || 0) + 1
        const weight = Number(element.style.getPropertyValue(name) || 1)
        if (weight < 0.98) short.push(`${Math.round(y)} px down, ${weight} of its length, ${Math.round(performance.now() - start)} ms`)
      }
      const start = performance.now()
      channel.port1.onmessage = () => {
        if (innerWidth === told) for (const row of document.querySelectorAll(".catalog .project-row")) {
          look(row, "--project-rule-weight", row.getClientRects()[0].bottom)
          for (const card of row.querySelectorAll(":scope > .project-card + .project-card")) if (getComputedStyle(card, "::before").content !== "none") look(card, "--card-rule-weight", card.getClientRects()[0].top)
        }
        requestAnimationFrame(() => channel.port2.postMessage(0))
      }
      requestAnimationFrame(() => channel.port2.postMessage(0))
    })
    for (let i = 1; i <= 12; i += 1) await page.setViewportSize({ width: Math.round(from + ((to - from) * i) / 12), height: 900 })
    await page.waitForTimeout(1500)
    const { short, rules } = await page.evaluate(() => ({ short: window.shortRules, rules: window.rulesSeen || 0 }))
    if (!rules) failures.push(`${from} to ${to}px: no line between two projects was seen`)
    if (short.length) failures.push(`${from} to ${to}px: a line between two projects is missing or short in ${short.length} of ${rules} looks: ${short[0]} ... ${short.at(-1)}`)
    await page.close()
  }
} finally {
  await browser.close()
  server?.kill()
}
assert.deepEqual([...new Set(failures)], [], `Every line as painted has the home page's thickness:\n${[...new Set(failures)].join("\n")}`)
console.log(`PASS pages: ${seen} lines on ${pages.length} pages at ${widths.join(", ")} px, all of one thickness`)
