// What grows and shrinks with the scroll does so on one path, for the whole
// site (Red, 2026-12-22; src/scroll-fold.js). Checked here:
//
//   bars    every state of an open project's bar, painted directly: the edge in
//           steps of 2px, the inside with it, and behind and ahead of it as far
//           as it may be. No two parts touch, nothing leaves the bar, nothing
//           jumps from one step to the next.
//   header  the site header scrolled in steps of 2px, both ways: no two words
//           of the menu touch, nothing leaves the header, nothing jumps.
//   page    after one step of the page nothing outside the header moves any
//           more, and an open bar's inside is home soon.
//   resize  a bar that is open, or folded, stays where it is when the window
//           takes another width or a phone is turned; and so does it against the
//           header, on every frame. The header itself glides to its height at
//           the new width, and ends as a page opened at that width shows it.
//
//   node scripts/audit-scroll-fold.mjs [origin] [--only=bars,header,page,resize]
//     [--sizes=1440x900,390x844] [--projects=0,1,2]
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const args = process.argv.slice(2)
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3).split(",") || fallback
const origin = args.find((arg) => !arg.startsWith("--")) || "http://127.0.0.1:5173"
const only = option("only", ["bars", "header", "page", "resize"])
const sizes = option("sizes", ["1440x900", "1180x820", "834x1194", "390x844"])
const projects = option("projects", null)
// Per 2px of scroll. Sideways a line has further to go than the scroll is long.
const LONGEST_STEP = 24
const PAGES = 4

const browser = await playwright.chromium.launch({ headless: true })
const failures = []
const say = (good, line) => {
  if (!good) failures.push(line)
  console.log(`${good ? "PASS" : "FAIL"} ${line}`)
}

async function open(size) {
  const [width, height] = size.split("x").map(Number)
  const page = await browser.newPage({ viewport: { width, height } })
  page.on("pageerror", (error) => say(false, `${size}: ${error.message}`))
  await page.goto(`${origin}/`, { waitUntil: "domcontentloaded" })
  await page.waitForSelector("[data-project-card]")
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
  await page.evaluate(() => {
    window.__frames = async (count = 1) => { for (let i = 0; i < count; i += 1) await new Promise((next) => requestAnimationFrame(next)) }
    window.__go = (top) => window.scrollTo({ top, behavior: "instant" })
  })
  return page
}

async function openPreview(page, index) {
  await page.evaluate(() => window.__go(0))
  const card = page.locator(`[data-project-card][data-index="${index}"]`)
  await card.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }))
  await page.waitForTimeout(250)
  await card.evaluate((element) => element.click())
  await page.waitForFunction((at) => document.querySelector(`.is-project-preview[data-index="${at}"][data-project-preview-ready="true"]`) &&
    !document.documentElement.hasAttribute("data-project-preview-transition"), index, { timeout: 20000 })
  await page.waitForTimeout(200)
}

const checkBar = () => (async () => {
  const card = document.querySelector('.is-project-preview[data-project-preview-ready="true"]')
  const name = card.querySelector("h2").textContent.trim()
  const header = () => document.querySelector(".site-header").getClientRects()[0].bottom
  // Under the header and a little folded, so that the bar knows its way.
  for (let i = 0; i < 90; i += 1) {
    const distance = card.getClientRects()[0].top - header()
    if (distance <= 0.5) break
    window.scrollBy({ top: Math.max(1, Math.min(distance, 60)), behavior: "instant" })
    await window.__frames()
  }
  await window.__frames(12)
  window.scrollBy({ top: 60, behavior: "instant" })
  await window.__frames(30)
  const { projectBarPlan } = await import("/src/project-bar-fold.js")
  const { paintPairedProjectBar } = await import("/src/paired-project-bar.js")
  const { paintStackedProjectBar } = await import("/src/stacked-project-bar.js")
  const plan = projectBarPlan(card)
  if (!plan) return { name, faults: ["the bar has no plan"], steps: {} }
  const paint = plan.stacked ? paintStackedProjectBar : paintPairedProjectBar
  const find = (selector) => card.querySelector(selector)
  const lines = {
    title: find(".project-preview-head > h2:not(.has-project-logo)"),
    subtitle: find(".project-preview-meta-subtitle"),
    date: find(".project-preview-meta-date"),
    summary: find(".project-preview-summary"),
  }
  const logo = find(".project-preview-logo")
  const image = find(".project-media > img")
  const media = find(".project-media")
  const drawn = (card.dataset.pictureLogo || "").split(" ").map(Number)
  const text = (element) => {
    const range = document.createRange()
    range.selectNodeContents(element)
    const rows = [...range.getClientRects()].filter((row) => row.width > 0)
    return rows.length ? { l: Math.min(...rows.map((r) => r.left)), r: Math.max(...rows.map((r) => r.right)), t: Math.min(...rows.map((r) => r.top)), b: Math.max(...rows.map((r) => r.bottom)) } : null
  }
  // The letters themselves, not their line box.
  const letters = { title: 0.14, subtitle: 0.1, date: 0.1, summary: 0 }
  const read = () => {
    const bar = card.getClientRects()[0]
    const parts = {}
    for (const [key, element] of Object.entries(lines)) {
      const box = element && text(element)
      if (!box) continue
      const pad = (box.b - box.t) * letters[key]
      parts[key] = { l: box.l - bar.left, r: box.r - bar.left, t: box.t - bar.top + pad, b: box.b - bar.top - pad }
    }
    if (parts.summary) {
      const cut = Number(/inset\(0(?:px)? [^ ]+ ([\d.]+)%/.exec(lines.summary.style.clipPath)?.[1] || 0) / 100
      const box = lines.summary.getClientRects()[0]
      parts.summary.b = Math.min(parts.summary.b, box.bottom - bar.top - box.height * cut)
      if (parts.summary.b <= parts.summary.t + 0.5) delete parts.summary
    }
    const mark = logo?.getClientRects()[0]
    if (mark?.height > 0.5) {
      const cut = Number(/inset\(([\d.]+)%/.exec(logo.style.clipPath)?.[1] || 0) / 100
      const box = { l: mark.left - bar.left, r: mark.right - bar.left, t: mark.top - bar.top + mark.height * cut, b: mark.bottom - bar.top }
      if (box.b - box.t > 0.5) parts.logo = box
    }
    const box = image.getClientRects()[0]
    const scale = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight)
    const w = image.naturalWidth * scale, h = image.naturalHeight * scale
    const [x, y, dw, dh] = drawn.length === 4 ? drawn : [0, 0, 1, 1]
    const left = box.left + (box.width - w) / 2 - bar.left + w * x
    const top = box.top + (box.height - h) / 2 - bar.top + h * y
    const picture = { l: left, t: top, r: left + w * dw, b: top + h * dh }
    const cover = /inset\(([\d.]+)px 0px ([\d.]+)px/.exec(media.style.clipPath)
    if (cover) {
      const whole = media.getClientRects()[0]
      const size = whole.height / plan.media.h
      picture.t = Math.max(picture.t, whole.top - bar.top + cover[1] * size)
      picture.b = Math.min(picture.b, whole.bottom - bar.top - cover[2] * size)
    }
    picture.t = Math.max(0, picture.t)
    if (picture.b > picture.t + 0.5) parts.picture = picture
    return parts
  }
  const faults = {}
  const steps = {}
  const note = (box, key, by, at) => { if (!box[key] || by > box[key].by) box[key] = { by, at } }
  let before = {}
  for (const behind of [0, -0.22, 0.22, -0.1, 0.1]) {
    for (let height = Math.round(plan.height); height >= Math.round(plan.compact); height -= 2) {
      const edge = (plan.height - height) / (plan.height - plan.compact)
      card.style.setProperty("--project-detail-header-progress", String(edge))
      paint(card, plan, height, Math.min(1, Math.max(0, edge + behind)))
      const parts = read()
      const keys = Object.keys(parts)
      // On its way after a flick the inside may stand a little closer.
      const room = behind ? 2 : 0.75
      for (let i = 0; i < keys.length; i += 1) for (let j = i + 1; j < keys.length; j += 1) {
        const a = parts[keys[i]], b = parts[keys[j]]
        const over = Math.min(Math.min(a.r, b.r) - Math.max(a.l, b.l), Math.min(a.b, b.b) - Math.max(a.t, b.t))
        if (over > room) note(faults, `${keys[i]} and ${keys[j]} touch`, over, height)
      }
      // A name that grows under the picture keeps clear of it.
      const { logo, picture } = parts
      if (!behind && logo && picture && Math.min(logo.r, picture.r) > Math.max(logo.l, picture.l) && logo.t - picture.b < 3) {
        note(faults, "logo stands on the picture's edge", 3 - logo.t + picture.b, height)
      }
      for (const key of keys) {
        const part = parts[key]
        if (key !== "summary" && part.b > height + room) note(faults, `${key} reaches under the bar`, part.b - height, height)
        if (key !== "picture" && key !== "summary" && part.t < -room) note(faults, `${key} reaches over the bar`, -part.t, height)
        if (key !== "summary" && (part.l < 2 || part.r > innerWidth - 2)) note(faults, `${key} reaches the side`, Math.max(2 - part.l, part.r - innerWidth + 2), height)
        if (behind || !before[key]) continue
        const edges = key === "picture" && (part.t <= 0 || before[key].t <= 0) ? ["l", "r"] : ["l", "t"]
        note(steps, key, Math.max(...edges.map((side) => Math.abs(part[side] - before[key][side]))), height)
      }
      if (!behind) before = parts
    }
  }
  card.style.removeProperty("--project-detail-header-progress")
  window.scrollBy({ top: -80, behavior: "instant" })
  return { name, steps, faults: Object.entries(faults).map(([what, { by, at }]) => `${what} by ${by.toFixed(1)}px at ${at}px`) }
})()

async function bars(size) {
  const page = await open(size)
  const all = projects || await page.locator("[data-project-card]").evaluateAll((cards) => cards.map((card) => card.dataset.index))
  await page.close()
  const queue = [...all]
  await Promise.all(Array.from({ length: PAGES }, async () => {
    const page = await open(size)
    for (let index = queue.shift(); index !== undefined; index = queue.shift()) {
      await openPreview(page, index)
      const { name, steps, faults } = await page.evaluate(checkBar)
      const far = Object.entries(steps).sort((a, b) => b[1].by - a[1].by)[0]
      if (far && far[1].by > LONGEST_STEP) faults.push(`${far[0]} jumps ${far[1].by.toFixed(1)}px at ${far[1].at}px`)
      say(!faults.length, `${size} ${name}: ${faults.join("; ") || `one way all along, ${far?.[0]} ${far?.[1].by.toFixed(1)}px a step at most`}`)
      await page.keyboard.press("Escape")
      await page.waitForFunction(() => !document.documentElement.hasAttribute("data-project-preview-transition") && !document.querySelector(".is-project-preview, .project-preview-exit-ghost"), null, { timeout: 20000 })
    }
    await page.close()
  }))
}

async function header(size) {
  const page = await open(size)
  const result = await page.evaluate(async () => {
    const range = document.createRange()
    const read = () => {
      const edge = document.querySelector(".site-header").getClientRects()[0].bottom
      const logo = document.querySelector(".brand-logo").getClientRects()[0]
      const words = [...document.querySelectorAll(".nav-title")].map((title) => {
        range.selectNodeContents(title)
        const box = range.getBoundingClientRect()
        const pad = box.height * 0.16
        return { name: title.textContent, l: box.left, r: box.right, t: box.top + pad, b: box.bottom - pad }
      })
      return { edge, parts: [{ name: "the logo", l: logo.left, r: logo.right, t: logo.top, b: logo.bottom }, ...words] }
    }
    const faults = []
    let far = { by: 0 }
    let before = null
    for (const way of [1, -1]) for (let i = 0; i <= 80; i += 1) {
      const y = way > 0 ? i * 2 : 160 - i * 2
      window.__go(y)
      await window.__frames(2)
      const now = read()
      now.parts.forEach((part, k) => {
        if (part.t < -0.5 || part.b > now.edge + 0.5) faults.push(`${part.name} leaves the header at ${y}`)
        for (const other of now.parts.slice(k + 1)) {
          if (Math.min(Math.min(part.r, other.r) - Math.max(part.l, other.l), Math.min(part.b, other.b) - Math.max(part.t, other.t)) > 0) faults.push(`${part.name} touches ${other.name} at ${y}`)
        }
        if (before) for (const side of ["l", "t"]) {
          const by = Math.abs(part[side] - before.parts[k][side])
          if (by > far.by) far = { by, name: part.name, y }
        }
      })
      before = now
    }
    return { faults: [...new Set(faults)], far }
  })
  if (result.far.by > LONGEST_STEP) result.faults.push(`${result.far.name} jumps ${result.far.by.toFixed(1)}px at ${result.far.y}`)
  say(!result.faults.length, `${size} header: ${result.faults.slice(0, 4).join("; ") || `one way all along, ${result.far.name} ${result.far.by.toFixed(1)}px a step at most`}`)
  await page.close()
}

async function still(size) {
  const page = await open(size)
  await openPreview(page, 0)
  for (const [from, to] of [[0, 120], [120, 0], [0, 600], [600, 0]]) {
    await page.evaluate((top) => window.__go(top), from)
    await page.waitForTimeout(700)
    const moved = await page.evaluate(async (top) => {
      const painted = () => new Promise((done) => { const observer = new ResizeObserver(() => { observer.disconnect(); done() }); observer.observe(document.body) })
      const places = () => [...document.querySelectorAll("[data-project-card]")].slice(0, 8).map((card) => card.getClientRects()[0]).map((box) => box ? [box.top, box.height] : [0, 0]).flat()
      window.__go(top)
      const frames = []
      for (let i = 0; i < 30; i += 1) { await window.__frames(); await painted(); frames.push(places()) }
      return Math.max(...frames.map((frame) => Math.max(...frame.map((value, k) => Math.abs(value - frames.at(-1)[k])))))
    }, to)
    say(moved < 0.6, `${size} page ${from} to ${to}: ${moved < 0.6 ? "still from the first frame on" : `goes on moving ${moved.toFixed(1)}px after the scroll`}`)
  }
  await page.waitForTimeout(600)
  const inside = await page.evaluate(async () => {
    const { projectBarInside } = await import("/src/project-bar-fold.js")
    const card = document.querySelector(".is-project-preview")
    window.__go(320)
    await window.__frames(2)
    const start = projectBarInside(card)
    await new Promise((done) => setTimeout(done, 900))
    return { start, end: projectBarInside(card), edge: Number(card.style.getPropertyValue("--project-detail-header-progress")) }
  })
  say(Math.abs(inside.end - inside.edge) < 0.001, `${size} bar: its inside is home with its edge (${inside.edge.toFixed(2)})`)
  await page.close()
}

// The sizes to change to are part of the check, not of `--sizes`.
const TURNS = [["1440x900", "900x820"], ["900x820", "1440x900"], ["1440x900", "1180x820"], ["390x844", "844x390"], ["1194x834", "834x1194"]]
async function resize([from, to]) {
  for (const folded of [false, true]) {
    const page = await open(from)
    await openPreview(page, 4)
    const read = () => page.evaluate(() => {
      const bar = document.querySelector(".is-project-preview").getClientRects()[0]
      return { gap: bar.top - document.querySelector(".site-header").getClientRects()[0].bottom, height: bar.height }
    })
    await page.evaluate(async (fold) => {
      const card = document.querySelector(".is-project-preview")
      const gap = () => card.getClientRects()[0].top - document.querySelector(".site-header").getClientRects()[0].bottom
      window.scrollBy({ top: gap() - 60, behavior: "instant" })
      await window.__frames(4)
      for (let i = 0; fold && i < 90 && card.getClientRects()[0].height > 93; i += 1) { window.scrollBy({ top: 30, behavior: "instant" }); await window.__frames() }
    }, folded)
    await page.waitForTimeout(700)
    const before = await read()
    const [width, height] = to.split("x").map(Number)
    await film(page)
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(1100)
    const gaps = (await page.evaluate(() => window.__film)).map((frame) => frame.gap)
    const after = await read()
    const good = folded ? Math.abs(after.gap) < 1.5 && after.height < 110 : Math.abs(after.gap - before.gap) < 3
    if (folded) {
      const apart = Math.max(...gaps.map(Math.abs))
      say(apart < 3, `${from} to ${to}, folded: ${apart < 3 ? "never away from the header's edge" : `${apart.toFixed(1)}px away from the header's edge on the way`}`)
    }
    say(good, `${from} to ${to}, ${folded ? "folded" : "open"}: the bar ${good ? "stays" : `goes from ${before.gap.toFixed(0)}px under the header, ${before.height.toFixed(0)}px high, to ${after.gap.toFixed(0)}px, ${after.height.toFixed(0)}px high`}`)
    await page.close()
  }
}

// Every painted frame: the header's edge, its logo and the bar's distance.
const film = (page) => page.evaluate(() => {
  window.__film = []
  const next = () => {
    const observer = new ResizeObserver(() => {
      observer.disconnect()
      const edge = document.querySelector(".site-header").getClientRects()[0].bottom
      const bar = document.querySelector(".is-project-preview")?.getClientRects()[0]
      window.__film.push({ edge, logo: document.querySelector(".brand-logo").getClientRects()[0].bottom, gap: bar ? bar.top - edge : 0 })
    })
    observer.observe(document.body)
    requestAnimationFrame(next)
  }
  requestAnimationFrame(next)
})

// At the top, half way through the fold, and past it.
const WIDTHS = [[1440, 1100], [1100, 740], [740, 1100], [1100, 390], [390, 1440]]
async function headerResize([from, to]) {
  const read = (page) => page.evaluate(() => {
    const range = document.createRange()
    const boxes = [...document.querySelectorAll(".nav-title")].map((title) => { range.selectNodeContents(title); return range.getBoundingClientRect() })
    return [document.querySelector(".site-header").getClientRects()[0].bottom, document.querySelector(".brand-logo").getClientRects()[0].bottom,
      ...boxes.flatMap((box) => [box.left, box.right, box.top])]
  })
  for (const top of [0, 60, 900]) {
    const page = await open(`${from}x850`)
    await page.evaluate((y) => window.__go(y), top)
    await page.waitForTimeout(900)
    await film(page)
    await page.waitForTimeout(100)
    await page.setViewportSize({ width: to, height: 850 })
    await page.waitForTimeout(1700)
    const { frames, y } = await page.evaluate(() => ({ frames: window.__film, y: scrollY }))
    const fresh = await open(`${to}x850`)
    await fresh.evaluate((at) => window.__go(at), y)
    await fresh.waitForTimeout(900)
    const want = await read(fresh)
    const off = Math.max(...(await read(page)).map((value, k) => Math.abs(value - want[k])))
    const jump = Math.max(...frames.slice(1).map((frame, k) => Math.max(Math.abs(frame.edge - frames[k].edge), Math.abs(frame.logo - frames[k].logo))))
    // The whole change is 24px at most; a busy machine leaves out frames.
    const good = off < 1.5 && jump < 24
    say(good, `${from} to ${to} at ${top}: the header ${good ? "glides to its place" : `ends ${off.toFixed(1)}px off, jumps ${jump.toFixed(1)}px`}`)
    await page.close()
    await fresh.close()
  }
}

const checks = { bars, header, page: still }
for (const name of only) {
  if (name === "resize") await Promise.all([...TURNS.map(resize), ...WIDTHS.map(headerResize)])
  else await Promise.all(sizes.map((size) => checks[name](size)))
}
await browser.close()
assert.deepEqual(failures, [], failures.join("\n"))
