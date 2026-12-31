// What grows and shrinks with the scroll does so on one path, for the whole
// site, and is in order wherever the scroll stops (Red, 2026-12-22 and 28;
// src/scroll-fold.js). Checked here:
//
//   bars    an open project's bar at every height, in steps of 2px, painted
//           directly. Wherever it stops it is one whole arrangement: its lines on
//           one left edge, or everything about one axis and level with the bar's
//           middle; the name over the subtitle and larger; nothing half there,
//           nothing cut, nothing touching, and nothing near the bar's edges. And
//           on every way from one arrangement to the next, also with the edge far
//           ahead, no two parts touch and nothing leaves the bar.
//   header  the site header scrolled in steps of 4px, both ways, with and without
//           a chosen word: its menu goes from its column to its row with the
//           scroll and stands where the scroll stands (Red, 2026-12-29). No two
//           words touch, nothing leaves the header, nothing jumps, and up is the
//           same way as down. After a flick, a leap, a change of height or one of
//           the page's own scrolls it is home soon, at that very place, and does
//           not go on by itself.
//   page    after one step of the page nothing outside the header moves any
//           more, and an open bar's inside is home soon.
//   resize  a bar that is open, or folded, stays where it is when the window
//           takes another width or a phone is turned; and so does it against the
//           header, on every frame. It does not change its arrangement on the way.
//   widths  the header itself glides to its height at the new width, and ends as a
//           page opened at that width shows it.
//
//   coast   a page that still coasts after a flick when the window takes another
//           width, or a phone is turned, stays about where the reader is, and does
//           not go back to where the reader was before the flick.
//
//   node scripts/audit-scroll-fold.mjs [origin] [--only=bars,header,page,resize,widths,coast]
//     [--sizes=1440x900,390x844] [--projects=0,1,2]
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { graphicsCard } from "./graphics-card.mjs"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const args = process.argv.slice(2)
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3).split(",") || fallback
const origin = args.find((arg) => !arg.startsWith("--")) || "http://127.0.0.1:5173"
const only = option("only", ["bars", "header", "page", "resize", "widths", "coast"])
const sizes = option("sizes", ["1440x900", "1180x820", "834x1194", "390x844"])
const projects = option("projects", null)
// Per step of the scroll, while the arrangement stays the same.
const LONGEST_STEP = 6
// Per step of 4px, a word of the menu on its way from the column to the row.
const LONGEST_WAY = 32
// How long after the scroll the menu is home, in frames, and how near.
const HOME_FRAMES = 15
const HOME = 0.75
// What everything keeps to the upper and the lower edge of a bar.
const LEAST_ROOM = 11.5
const PAGES = 4

// On the real graphics card: painted in software this takes five times as long.
const browser = await playwright.chromium.launch({ headless: true, args: graphicsCard })
const failures = []
const say = (good, line) => {
  if (!good) failures.push(line)
  console.log(`${good ? "PASS" : "FAIL"} ${line}`)
}

// `still`: with reduced motion everything is at once where it comes to rest.
async function open(size, { still = false } = {}) {
  const [width, height] = size.split("x").map(Number)
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: still ? "reduce" : "no-preference" })
  page.on("pageerror", (error) => say(false, `${size}: ${error.message}`))
  await page.goto(`${origin}/`, { waitUntil: "domcontentloaded" })
  await page.waitForSelector("[data-project-card]")
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
  await page.evaluate(() => {
    window.__frames = async (count = 1) => { for (let i = 0; i < count; i += 1) await new Promise((next) => requestAnimationFrame(next)) }
    window.__go = (top) => window.scrollTo({ top, behavior: "instant" })
    // How much of a line's box lies over and under its letters.
    const pen = document.createElement("canvas").getContext("2d")
    window.__ink = (element) => {
      const style = getComputedStyle(element)
      pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      const text = pen.measureText(style.textTransform === "uppercase" ? element.textContent.toUpperCase() : element.textContent)
      const all = text.fontBoundingBoxAscent + text.fontBoundingBoxDescent
      return { over: (text.fontBoundingBoxAscent - text.actualBoundingBoxAscent) / all, under: (text.fontBoundingBoxDescent - text.actualBoundingBoxDescent) / all }
    }
  })
  return page
}

// Until the header and an open bar have come to rest, however long that takes
// on a busy machine.
const rest = (page) => page.evaluate(async () => {
  const places = () => [...document.querySelectorAll(".brand-logo, .nav-title, .is-project-preview, .is-project-preview .project-media, .is-project-preview .project-preview-meta-subtitle")]
    .map((part) => { const box = part.getClientRects()[0]; return box ? [box.left, box.top, box.height] : [] }).join()
  for (let i = 0, same = 0, last = ""; i < 600 && same < 10; i += 1) {
    await window.__frames()
    const now = places()
    same = now === last ? same + 1 : 0
    last = now
  }
})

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

const checkBar = ({ leastRoom }) => (async () => {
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
  await window.__frames(8)
  window.scrollBy({ top: 60, behavior: "instant" })
  await window.__frames(20)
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
  const named = (card.dataset.pictureName || "").split(" ").map(Number)

  const ink = Object.fromEntries(Object.entries(lines).map(([key, element]) => [key, element && window.__ink(element)]))
  const text = (element) => {
    const range = document.createRange()
    range.selectNodeContents(element)
    const rows = [...range.getClientRects()].filter((row) => row.width > 0)
    if (!rows.length) return null
    const box = { l: Math.min(...rows.map((r) => r.left)), r: Math.max(...rows.map((r) => r.right)), t: Math.min(...rows.map((r) => r.top)), b: Math.max(...rows.map((r) => r.bottom)) }
    return { ...box, line: Math.min(...rows.map((r) => r.height)) }
  }
  // What an element's clip leaves of it, on the screen.
  const openingOf = (element) => {
    const cut = /inset\(([^)]+)\)/.exec(element.style.clipPath)?.[1].trim().split(/\s+/)
    if (!cut) return { l: -1e6, r: 1e6, t: -1e6, b: 1e6 }
    const box = element.getClientRects()[0]
    const [top, right = top, bottom = top, left = right] = cut
    const scale = box.width / (element.offsetWidth || box.width)
    const px = (value, size) => value.endsWith("%") ? size * Number.parseFloat(value) / 100 : Number.parseFloat(value) * scale
    return { l: box.left + px(left, box.width), r: box.right - px(right, box.width), t: box.top + px(top, box.height), b: box.bottom - px(bottom, box.height) }
  }
  const seenOf = (box, hole) => {
    const seen = { l: Math.max(box.l, hole.l), r: Math.min(box.r, hole.r), t: Math.max(box.t, hole.t), b: Math.min(box.b, hole.b) }
    return seen.r - seen.l > 0.5 && seen.b - seen.t > 0.5 ? seen : null
  }

  // Every part that can be seen, from the bar's corner, and how much of it.
  const read = () => {
    const bar = card.getClientRects()[0]
    const parts = {}
    const share = {}
    const tops = {}
    const put = (key, whole, seen) => {
      if (!seen) return
      parts[key] = { l: seen.l - bar.left, r: seen.r - bar.left, t: seen.t - bar.top, b: seen.b - bar.top }
      share[key] = ((seen.r - seen.l) * (seen.b - seen.t)) / ((whole.r - whole.l) * (whole.b - whole.t))
    }
    for (const [key, element] of Object.entries(lines)) {
      const box = element && text(element)
      if (!box) continue
      const whole = { l: box.l, r: box.r, t: box.t + box.line * ink[key].over, b: box.b - box.line * ink[key].under }
      tops[key] = box.t
      put(key, whole, seenOf(whole, openingOf(element)))
    }
    const mark = logo && getComputedStyle(logo).display !== "none" ? logo.getClientRects()[0] : null
    if (mark?.height > 0.5) {
      const whole = { l: mark.left, r: mark.right, t: mark.top, b: mark.bottom }
      put("logo", whole, seenOf(whole, openingOf(logo)))
    }
    const box = image.getClientRects()[0]
    const scale = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight)
    const w = image.naturalWidth * scale
    const h = image.naturalHeight * scale
    const left = box.left + (box.width - w) / 2
    const top = box.top + (box.height - h) / 2
    const region = (shares) => shares.length === 4
      ? { l: left + w * shares[0], r: left + w * (shares[0] + shares[2]), t: top + h * shares[1], b: top + h * (shares[1] + shares[3]) }
      : { l: left, r: left + w, t: top, b: top + h }
    const hole = openingOf(media)
    const seen = seenOf(region(drawn), hole)
    const only = named.length === 4 && seenOf(region(named), hole)
    // The ground has closed in on the name that the picture draws.
    if (only && seen.b - seen.t - (only.b - only.t) < 1.5) put("logo", region(named), only)
    else put("picture", region(drawn), seen)
    return { parts, share, tops }
  }

  const faults = {}
  const steps = {}
  const note = (box, key, by, at) => { if (!box[key] || by > box[key].by) box[key] = { by, at } }
  const show = (height, turns) => {
    const edge = (plan.height - height) / (plan.height - plan.compact)
    card.style.setProperty("--project-detail-header-progress", String(edge))
    paint(card, plan, height, edge, turns)
    return read()
  }
  const touching = (parts, room, where, at) => {
    const keys = Object.keys(parts)
    for (let i = 0; i < keys.length; i += 1) for (let j = i + 1; j < keys.length; j += 1) {
      const a = parts[keys[i]]
      const b = parts[keys[j]]
      const over = Math.min(Math.min(a.r, b.r) - Math.max(a.l, b.l), Math.min(a.b, b.b) - Math.max(a.t, b.t))
      if (over > room) note(faults, `${where}: ${keys[i]} and ${keys[j]} touch`, over, at)
    }
  }
  const axis = document.documentElement.clientWidth / 2 - card.getClientRects()[0].left
  const names = plan.turnsAt.length === 1 ? ["open", "mini"] : ["open", "gathered", "mini"]

  // 1. Wherever the scroll may stop, coming from above and from below.
  let before = null
  const heights = []
  for (let height = Math.floor(plan.height) - 1; height > plan.compact; height -= 2) heights.push(height)
  // The mini bar itself, which a step of 2px may pass over.
  heights.push(plan.compact)
  for (const height of heights) {
    const down = plan.turnsAt.map((at) => Number(height < at))
    const up = plan.turnsAt.map((at) => Number(height < at + 12))
    for (const turns of down.join() === up.join() ? [down] : [up, down]) {
      const where = names[turns.reduce((sum, turn) => sum + turn, 0)]
      const at = `${height}px`
      const { parts, share, tops } = show(height, turns)
      const keys = Object.keys(parts)
      const says = (fault, by = 0) => note(faults, `${where}: ${fault}`, by, at)
      touching(parts, 0.5, where, at)
      for (const key of keys) if (share[key] < 0.985) says(`only part of the ${key} is there`, 100 * (1 - share[key]))
      const over = Math.min(...keys.map((key) => parts[key].t))
      const under = height - Math.max(...keys.map((key) => parts[key].b))
      if (Math.min(over, under) < leastRoom) says("close to an edge of the bar, px left", Math.min(over, under))
      for (const key of keys) if (parts[key].l < 8 || parts[key].r > innerWidth - 8) says(`${key} at the side of the window`)
      const name = parts.title || parts.logo || (plan.drawn && parts.picture)
      if (plan.title && !parts.title) says("the name is missing")
      if (where === "open") {
        if (!parts.picture || (plan.summary && !parts.summary)) says("something is missing")
        const beside = parts.date && Math.abs(tops.date - tops.subtitle) < 1
        for (const key of ["title", "date", "summary"]) {
          const off = parts[key] && !(key === "date" && beside) ? Math.abs(parts[key].l - parts.subtitle.l) : 0
          if (off > 1) says(`${key} not on the subtitle's left edge`, off)
        }
      } else {
        const row = { l: Math.min(parts.subtitle.l, parts.date?.l ?? Infinity), r: Math.max(parts.subtitle.r, parts.date?.r ?? -Infinity) }
        for (const [key, part] of [["title", parts.title], ["logo", parts.logo], ["picture", parts.picture], ["subtitle with its date", row]]) {
          const off = part ? Math.abs((part.l + part.r) / 2 - axis) : 0
          if (off > 1) says(`${key} off the axis`, off)
        }
        if (parts.date && Math.abs(tops.date - tops.subtitle) > 0.6) says("date not on the subtitle's line", Math.abs(tops.date - tops.subtitle))
        if (parts.summary) says("the summary is still there")
        if (Math.abs(over - under) > 10) says("not in the middle of the bar", Math.abs(over - under))
      }
      if (where === "mini") {
        if (!plan.drawn && parts.picture) says("the picture is still there")
        if (!name) says("no name")
        else if (name.b > parts.subtitle.t) says("the name does not stand over the subtitle", name.b - parts.subtitle.t)
        else if (name.b - name.t < 1.15 * (parts.subtitle.b - parts.subtitle.t)) says("the name is no larger than the subtitle")
      }
      if (turns !== down) continue
      if (before?.where === where) {
        for (const key of keys) for (const side of ["l", "t"]) {
          if (before.parts[key]) note(steps, key, Math.abs(parts[key][side] - before.parts[key][side]), at)
        }
      }
      before = { where, parts }
    }
  }

  // 2. Every way from one arrangement to the next: where it begins, with the edge
  // further and further ahead of it, and back up in a bar that is open again.
  plan.turnsAt.forEach((begins, turn) => {
    const edges = [begins + 11, plan.height - 0.5, ...[1, 25, 50, 90, 140, 1000].map((past) => Math.max(plan.compact, begins - past))]
    const others = plan.turnsAt.length > 1 ? [turn === 1 ? 1 : 0, "together"] : [0]
    for (const height of new Set(edges)) for (const other of others) for (let step = 0; step <= 58; step += 1) {
      const way = step / 58
      const at = `${Math.round(height)}px, ${Math.round(way * 100)}% of the way`
      const { parts } = show(height, plan.turnsAt.map((_, index) => index === turn || other === "together" ? way : other))
      touching(parts, 1.5, `turn ${turn + 1}`, at)
      for (const [key, part] of Object.entries(parts)) {
        // The summary is on its way out, and the edge may be faster.
        const out = key === "summary" ? 0 : Math.max(-part.t, part.b - height)
        if (out > 0.5) note(faults, `turn ${turn + 1}: ${key} leaves the bar`, out, at)
        const aside = Math.max(2 - part.l, part.r - innerWidth + 2)
        if (aside > 0) note(faults, `turn ${turn + 1}: ${key} goes out through the side of the window`, aside, at)
      }
    }
  })
  card.style.removeProperty("--project-detail-header-progress")
  window.scrollBy({ top: -80, behavior: "instant" })
  return { name, steps, faults: Object.entries(faults).map(([what, { by, at }]) => `${what}${by ? ` ${by.toFixed(1)}` : ""} at ${at}`) }
})()

async function bars(size) {
  const page = await open(size, { still: true })
  const all = projects || await page.locator("[data-project-card]").evaluateAll((cards) => cards.map((card) => card.dataset.index))
  await page.close()
  const queue = [...all]
  await Promise.all(Array.from({ length: PAGES }, async () => {
    const page = await open(size, { still: true })
    for (let index = queue.shift(); index !== undefined; index = queue.shift()) {
      await openPreview(page, index)
      const { name, steps, faults } = await page.evaluate(checkBar, { leastRoom: LEAST_ROOM })
      const far = Object.entries(steps).sort((a, b) => b[1].by - a[1].by)[0]
      if (far && far[1].by > LONGEST_STEP) faults.push(`${far[0]} jumps ${far[1].by.toFixed(1)}px at ${far[1].at}`)
      say(!faults.length, `${size} ${name}: ${faults.join("; ") || `in order at every height, ${far?.[0]} ${far?.[1].by.toFixed(1)}px a step at most`}`)
      await page.keyboard.press("Escape")
      await page.waitForFunction(() => !document.documentElement.hasAttribute("data-project-preview-transition") && !document.querySelector(".is-project-preview, .project-preview-exit-ghost"), null, { timeout: 20000 })
    }
    await page.close()
  }))
}

// The menu as it is painted: its words, a chosen one's line, and the logo.
const installMenu = (page) => page.evaluate(() => {
  const range = document.createRange()
  const inks = {}
  window.__menu = () => {
    const edge = document.querySelector(".site-header").getClientRects()[0].bottom
    const mark = document.querySelector(".brand-logo").getClientRects()[0]
    const logo = { name: "the logo", l: mark.left, r: mark.right, t: mark.top, b: mark.bottom }
    const words = [...document.querySelectorAll(".nav-title")].map((title) => {
      range.selectNodeContents(title)
      const box = range.getBoundingClientRect()
      const ink = (inks[title.textContent] ||= window.__ink(title))
      return { name: title.textContent, l: box.left, r: box.right, t: box.top + box.height * ink.over, b: box.bottom - box.height * ink.under, foot: box.bottom }
    })
    const chosen = [...document.querySelectorAll(".nav-detail.is-typewriter-visible")].filter((detail) => detail.textContent).map((detail) => {
      const box = detail.getBoundingClientRect()
      // What the fold (in %) or the spacing guard (in px) has cut off its ends.
      const [, right = 0, unit, left = 0] = /inset\(\S+ ([\d.]+)(%|px) \S+ ([-\d.]+)px/.exec(detail.style.clipPath) || []
      const pad = box.height * 0.12
      return { name: "the chosen line", l: box.left + Math.max(0, left), r: box.right - (unit === "%" ? box.width / 100 : 1) * right, t: box.top + pad, b: box.bottom - pad }
    }).filter((line) => line.r - line.l > 1)
    const parts = [logo, ...words, ...chosen]
    const faults = []
    parts.forEach((part, k) => {
      if (part.t < -0.5 || part.b > edge + 0.5) faults.push(`${part.name} leaves the header`)
      for (const other of parts.slice(k + 1)) {
        const over = Math.min(Math.min(part.r, other.r) - Math.max(part.l, other.l), Math.min(part.b, other.b) - Math.max(part.t, other.t))
        if (over > 2) faults.push(`${part.name} touches ${other.name} by ${over.toFixed(0)}px`)
      }
    })
    return { faults, words }
  }
})

async function header(size) {
  const page = await open(size, { still: true })
  const moving = await open(size)
  const [width, height] = size.split("x").map(Number)
  for (const chosen of ["", "Game", "Graphic"]) {
    await Promise.all([page, moving].map(async (one) => {
      await installMenu(one)
      if (!chosen) return
      await one.locator(".nav-title", { hasText: chosen }).first().click()
      await one.mouse.move(width / 2, height - 12)
      await one.waitForTimeout(1500)
    }))
    // Wherever it stops.
    const stops = await page.evaluate(async () => {
      const faults = []
      const down = new Map()
      let far = { by: 0 }
      let apart = { by: 0 }
      let before = null
      for (const way of [1, -1]) for (let i = 0; i <= 40; i += 1) {
        const y = way > 0 ? i * 4 : 160 - i * 4
        window.__go(y)
        await window.__frames(2)
        const now = window.__menu()
        faults.push(...now.faults.map((fault) => `${fault} at ${y}`))
        if (way > 0) down.set(y, now)
        now.words.forEach((word, k) => {
          for (const side of ["l", "t"]) {
            const by = before ? Math.abs(word[side] - before.words[k][side]) : 0
            if (by > far.by) far = { by, name: word.name, y }
            const off = Math.abs(word[side] - down.get(y).words[k][side])
            if (off > apart.by) apart = { by: off, name: word.name, y }
          }
        })
        before = now
      }
      return { faults: [...new Set(faults)], far, apart, places: Object.fromEntries([...down].map(([y, menu]) => [y, menu.words.map(({ l, t }) => [l, t])])) }
    })
    // And with motion: a scroll, a leap, just after the window has taken another
    // height, as it does when a phone's browser folds its own bars away, and one of
    // the page's own scrolls, on a slow screen. The page's clock is moved by hand,
    // so that no frame is left out on a busy machine.
    const ways = await moving.evaluate(async ({ places, soon, near }) => {
      const { requestAnimationFrame, cancelAnimationFrame } = window
      const frame = () => new Promise((done) => requestAnimationFrame.call(window, done))
      const due = new Map()
      let id = 1e6
      let time = performance.now()
      window.requestAnimationFrame = (run) => { due.set(id += 1, run); return id }
      window.cancelAnimationFrame = (which) => due.delete(which)
      const tick = (ms = 1000 / 60) => {
        const now = [...due.values()]
        due.clear()
        time += ms
        now.forEach((run) => run(time))
      }
      const faults = []
      const off = (menu, y) => Math.max(...menu.words.map((word, k) => Math.max(Math.abs(word.l - places[y][k][0]), Math.abs(word.t - places[y][k][1]))))
      const ways = [[0, 60], [60, 100], [100, 40], [0, 160], [160, 0], [28, 80, "after a change of height"], [0, "About", "in the page's own scroll"]]
      for (const [from, to, how = ""] of ways) {
        window.__go(from)
        await frame()
        await frame()
        for (let i = 0; i < 60; i += 1) tick()
        const own = to === "About"
        if (how && !own) {
          window.dispatchEvent(new Event("resize"))
          await frame()
        }
        if (own) {
          time = performance.now()
          // A press takes the focus along, and with it the line of the word before.
          const about = document.querySelector('.nav-item[href$="#resume"]')
          about.focus({ preventScroll: true })
          about.click()
        } else {
          window.__go(to)
          await frame()
          await frame()
        }
        const on = `on the way from ${from} to ${to}${how && ` ${how}`}`
        for (let i = 1; i <= 45; i += 1) {
          tick(own ? 1000 / 30 : undefined)
          if (own) await frame()
          const now = window.__menu()
          faults.push(...now.faults.map((fault) => `${fault} ${on}, frame ${i}`))
          if (!own && i >= soon && off(now, to) > near) faults.push(`${off(now, to).toFixed(1)}px from where the scroll stands ${on}, frame ${i}`)
        }
        // At rest means at rest: the page's own scroll runs in real frames, and the words glide aside for a chosen
        // word's line in real time. On a busy machine both can take longer than the frames counted above.
        for (let i = 0; own && i < 180 && window.__RED_HEADER_MOTION__?.isMoving(); i += 1) {
          tick(1000 / 30)
          await frame()
        }
      }
      // A phone's browser folds its own bars away in the middle of the first scroll. That is another height and no
      // new layout: the words go on behind the scroll and do not hop to it.
      const longest = []
      for (const folds of [false, true]) {
        window.__go(0)
        await frame()
        await frame()
        for (let i = 0; i < 60; i += 1) tick()
        let before = window.__menu()
        let by = 0
        for (let i = 1; i <= 30; i += 1) {
          window.__go(Math.min(i * 6, 102))
          await frame()
          if (folds && i === 9) window.dispatchEvent(new Event("resize"))
          tick()
          const now = window.__menu()
          now.words.forEach((word, k) => { by = Math.max(by, Math.hypot(word.l - before.words[k].l, word.t - before.words[k].t)) })
          before = now
        }
        longest.push(by)
      }
      if (longest[1] > longest[0] * 1.2 + 1) faults.push(`a word hops ${longest[1].toFixed(1)}px as the window's height changes on the way, ${longest[0].toFixed(1)}px without`)
      Object.assign(window, { requestAnimationFrame, cancelAnimationFrame })
      due.forEach((run) => window.requestAnimationFrame(run))
      return [...new Set(faults)]
    }, { places: stops.places, soon: HOME_FRAMES, near: HOME })
    const faults = [...stops.faults, ...ways]
    if (stops.far.by > LONGEST_WAY) faults.push(`${stops.far.name} jumps ${stops.far.by.toFixed(1)}px at ${stops.far.y}`)
    if (stops.apart.by > HOME) faults.push(`${stops.apart.name} is ${stops.apart.by.toFixed(1)}px elsewhere on the way back at ${stops.apart.y}`)
    say(!faults.length, `${size} header${chosen ? `, ${chosen} chosen` : ""}: ${faults.slice(0, 4).join("; ") || `the menu stands where the scroll stands, ${stops.far.name} ${stops.far.by.toFixed(1)}px a step at most`}`)
  }
  await page.close()
  await moving.close()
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
    const { projectBarInside, projectBarMoment } = await import("/src/project-bar-fold.js")
    const card = document.querySelector(".is-project-preview")
    window.__go(320)
    await window.__frames(2)
    const start = projectBarInside(card)
    for (let i = 0; i < 300 && (i < 50 || projectBarMoment(card).turns.some((turn) => turn % 1)); i += 1) await window.__frames()
    return { start, end: projectBarInside(card), turns: projectBarMoment(card).turns, edge: Number(card.style.getPropertyValue("--project-detail-header-progress")) }
  })
  say(Math.abs(inside.end - inside.edge) < 0.001 && inside.turns.every(Number.isInteger), `${size} bar: its inside is home with its edge (${inside.edge.toFixed(2)}), its turns are over (${inside.turns.join(", ")})`)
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
    const frames = await page.evaluate(() => window.__film)
    const gaps = frames.map((frame) => frame.gap)
    const after = await read()
    const good = folded ? Math.abs(after.gap) < 1.5 && after.height < 110 : Math.abs(after.gap - before.gap) < 3
    if (folded) {
      const apart = Math.max(...gaps.map(Math.abs))
      say(apart < 3, `${from} to ${to}, folded: ${apart < 3 ? "never away from the header's edge" : `${apart.toFixed(1)}px away from the header's edge on the way`}`)
    }
    // Nobody has scrolled: a bar that crosses over to the other layout is at once
    // in the arrangement that belongs there.
    const turning = frames.filter((frame) => frame.turning).length
    say(!turning, `${from} to ${to}, ${folded ? "folded" : "open"}: ${turning ? `the bar is between two arrangements for ${turning} frames` : "the bar turns to nothing by itself"}`)
    say(good, `${from} to ${to}, ${folded ? "folded" : "open"}: the bar ${good ? "stays" : `goes from ${before.gap.toFixed(0)}px under the header, ${before.height.toFixed(0)}px high, to ${after.gap.toFixed(0)}px, ${after.height.toFixed(0)}px high`}`)
    await page.close()
  }
}

// Every painted frame: the header's edge, its logo and the bar's distance, and
// whether the bar is on its way from one arrangement to another.
const film = (page) => page.evaluate(async () => {
  const { projectBarMoment } = await import("/src/project-bar-fold.js")
  window.__film = []
  const next = () => {
    const observer = new ResizeObserver(() => {
      observer.disconnect()
      const edge = document.querySelector(".site-header").getClientRects()[0].bottom
      const card = document.querySelector(".is-project-preview")
      const bar = card?.getClientRects()[0]
      const turning = Boolean(card && projectBarMoment(card)?.turns.some((turn) => turn % 1))
      window.__film.push({ edge, logo: document.querySelector(".brand-logo").getClientRects()[0].bottom, gap: bar ? bar.top - edge : 0, turning })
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
    await rest(page)
    const { frames, y } = await page.evaluate(() => ({ frames: window.__film, y: scrollY }))
    const fresh = await open(`${to}x850`)
    await fresh.evaluate((at) => window.__go(at), y)
    await rest(fresh)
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

const COASTS = [["", "390x844", "844x390"], ["service-game-ui/", "390x844", "844x390"], ["", "1440x900", "1000x900"], ["service-game-ui/", "1440x900", "900x900"]]
async function coast([path, from, to]) {
  const [size, next] = [from, to].map((value) => value.split("x").map(Number))
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } })
  page.on("pageerror", (error) => say(false, `/${path} ${from}: ${error.message}`))
  await page.goto(`${origin}/${path}`, { waitUntil: "load" })
  await page.waitForTimeout(path ? 2600 : 900)
  await page.evaluate(() => window.scrollTo({ top: 1800, behavior: "instant" }))
  await page.waitForTimeout(900)
  // The flick: 4px a millisecond, slowing down, until the width changes. The line in view is the first one under
  // the header, or under the open bar.
  await page.evaluate(() => {
    const lines = [...document.querySelectorAll(document.querySelector(".project-detail-drawer") ? ".project-detail-drawer :is(h1, h2, h3, p, li, figure)" : "[data-project-card]")]
    const seen = () => {
      const header = document.querySelector(".site-header").getBoundingClientRect().bottom, bar = document.querySelector(".is-project-preview")?.getBoundingClientRect()
      const edge = Math.max(header, bar && bar.top < innerHeight && bar.bottom > 0 ? bar.bottom : 0)
      return lines.find((line) => { const box = line.getClientRects()[0]; return box?.height > 4 && box.bottom > edge + 2 })
    }
    let speed = 4, y = scrollY, last = performance.now(), on = true
    addEventListener("resize", () => { on = false }, { capture: true, once: true })
    const step = (now) => {
      if (!on) return
      window.scrollTo({ top: y += speed * Math.min(40, now - last), behavior: "instant" })
      speed *= 0.985
      last = now
      window.__line = seen() || window.__line
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  })
  await page.waitForTimeout(620)
  await page.setViewportSize({ width: next[0], height: next[1] })
  await page.waitForTimeout(1900)
  const off = await page.evaluate(() => window.__line.getClientRects()[0].top / innerHeight)
  say(Math.abs(off) < 1.2, `/${path} ${from} to ${to} while it coasts: the line in view ends ${Math.abs(off).toFixed(1)} screens from the top`)
  await page.close()
}

const checks = { bars, header, page: still }
for (const name of only) {
  if (name === "resize") await Promise.all(TURNS.map(resize))
  else if (name === "widths") await Promise.all(WIDTHS.map(headerResize))
  else if (name === "coast") for (const turn of COASTS) await coast(turn)
  else await Promise.all(sizes.map((size) => checks[name](size)))
}
await browser.close()
assert.deepEqual(failures, [], failures.join("\n"))
