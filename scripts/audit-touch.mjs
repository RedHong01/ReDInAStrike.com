// The page under a finger (Red, 30 December 2026: 「给触摸屏端的放大和缩小做一下单独的优化，
// 包括通用的安卓机型等」; src/scroll-clock.js, header-touch-fold.js, project-bar-ground.js,
// side-strip.js). A finger moves the page before a script hears of it, so what grows and
// shrinks with the scroll is drawn by the browser itself. Checked here:
//
//   columns  one or two columns is asked in the same words everywhere, and comes out right
//            for phones, tablets, unfolded phones and small windows on a computer.
//   width    the header is measured by the page's width, not by a window that Android
//            reports wider while something still hangs out of it.
//   header   at every stop of the fold the browser has the logo and each word where the
//            script has them for a mouse; also with a chosen word and its line.
//   pull     quick pulls with a real finger's scroll on a phone four times slower than this
//            computer: in every frame shown the logo is where the header's rule says, and
//            no paper lies between an open bar and what is under it.
//   column   the iPhone Duo's outer screen: the header, the bar with its rules and the sheet
//            go on past the page's edge, row for row, and nothing there keeps Safari from
//            showing it. (Whether it does is only seen on the phone or in its simulator.)
//   mouse    no cursor and no caret of the site's own before there is a mouse.
//
//   node scripts/audit-touch.mjs [origin] [--only=columns,width,header,pull,column,mouse]
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { readFileSync, readdirSync } from "node:fs"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const args = process.argv.slice(2)
const origin = (args.find((arg) => !arg.startsWith("--")) || "http://127.0.0.1:5173").replace(/\/$/, "")
const only = args.find((arg) => arg.startsWith("--only="))?.slice(7).split(",")
const wanted = (name) => !only || only.includes(name)
const src = new URL("../src/", import.meta.url)
const PHONE = "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36"
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const pass = (text) => console.log(`PASS ${text}`)

const browsers = {}
const launch = async (engine) => (browsers[engine] ||= await playwright[engine].launch())
async function open(engine, [width, height], options = {}) {
  const { touch = true, before, ...rest } = options
  const context = await (await launch(engine)).newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch && engine !== "firefox", ...rest })
  const page = await context.newPage(), errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  if (before) await page.addInitScript(before)
  await page.goto(`${origin}/`, { waitUntil: "load", timeout: 60000 })
  await page.waitForFunction(() => document.querySelector(".nav-title") && document.fonts.status === "loaded")
  await sleep(1500)
  return { context, page, errors, to: async (y, wait = 450) => { await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y); await sleep(wait) } }
}

// ---------- columns ----------
if (wanted("columns")) {
  const tidy = (list) => list.split(",").map((query) => query.replace(/\s+/g, " ").trim()).filter(Boolean).join(", ")
  const js = readFileSync(new URL("stacked-project-bar.js", src), "utf8").match(/STACKED_QUERY = \[([\s\S]*?)\]/)[1].replace(/["\n]/g, " ")
  const stacked = tidy(js), seen = { stacked: 0, paired: 0 }
  let paired = ""
  for (const file of readdirSync(src).filter((name) => name.endsWith(".css") && !/ \d\./.test(name))) {
    for (const [, list] of readFileSync(new URL(file, src), "utf8").matchAll(/@media\s+([^{]*orientation[^{]*)\{/g)) {
      const query = tidy(list)
      if (query.startsWith("(max-width: 639.98px)")) { assert.equal(query, stacked, `${file}: one column, in other words`); seen.stacked += 1 }
      else if (query.startsWith("(min-width: 981px) and (orientation: landscape)")) { paired ||= query; assert.equal(query, paired, `${file}: two columns, in other words`); seen.paired += 1 }
    }
  }
  assert(seen.stacked > 5 && seen.paired > 5, `found ${JSON.stringify(seen)}`)
  for (const [name, size, touch, two] of [
    ["phone", [390, 700], true, false], ["phone lying down", [844, 340], true, false], ["iPhone Duo, outer screen", [382, 580], true, false],
    ["iPhone Duo, unfolded", [951, 585], true, true], ["iPhone Duo, unfolded and upright", [669, 867], true, true], ["iPhone Duo, two windows", [385, 571], true, false],
    ["folding phone, unfolded", [841, 700], true, true], ["folding phone, unfolded and upright", [707, 760], true, true],
    ["small tablet upright", [744, 1059], true, false], ["tablet upright", [820, 1106], true, false], ["old tablet upright", [810, 1006], true, false], ["tablet lying down", [1180, 746], true, true],
    ["small window on a computer", [900, 760], false, false], ["computer", [1440, 900], false, true],
  ]) {
    const context = await (await launch("chromium")).newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: touch, isMobile: touch }), page = await context.newPage()
    await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1">')
    const [one, both] = await page.evaluate((lists) => lists.map((list) => matchMedia(list).matches), [stacked, paired])
    assert.equal(both, two, `${name} ${size.join("x")}: ${two ? "two columns" : "one column"}`)
    assert.equal(one, !two, `${name} ${size.join("x")}: one or the other, never both or none`)
    await context.close()
  }
  pass(`columns: ${seen.stacked + seen.paired} places ask in the same words, and 14 windows get what they should`)
}

// ---------- width ----------
if (wanted("width")) {
  const { page, context } = await open("chromium", [390, 700], { before: () => {
    // What Android does while the menu still hangs out of a page that is being set.
    const real = Object.getOwnPropertyDescriptor(window, "innerWidth")
    Object.defineProperty(window, "innerWidth", { configurable: true, get: () => (document.body?.dataset.navDensity ? real.get.call(window) : 560) })
  } })
  const compact = await page.evaluate(() => document.querySelector(".site-header").style.getPropertyValue("--header-compact-height"))
  assert.equal(compact, "84px", "a phone of 390 px has a phone's header")
  pass("width: a window that reports 560 px while it is being set still gets a phone's header")
  await context.close()
}

// ---------- header ----------
const readHeader = (page) => page.evaluate(() => {
  const range = document.createRange(), box = (r) => [r.left, r.top, r.right, r.bottom]
  return {
    logo: box(document.querySelector(".brand-logo").getBoundingClientRect()),
    words: [...document.querySelectorAll(".nav-title")].map((title) => { range.selectNodeContents(title); return box(range.getBoundingClientRect()) }),
    line: (() => { const line = document.querySelector(".nav-detail.is-typewriter-visible"); return line ? box(line.getBoundingClientRect()) : null })(),
    rule: document.querySelector(".header-rule").getBoundingClientRect().bottom,
    fold: document.documentElement.dataset.headerFold || "",
  }
})
// Home, however long a busy machine takes: with a mouse the inside follows a beat behind.
async function settled(page) {
  let last = ""
  for (let k = 0; k < 40; k += 1) {
    const now = JSON.stringify(await readHeader(page))
    if (now === last && await page.evaluate(() => document.documentElement.dataset.headerMotion !== "moving")) break
    last = now; await sleep(160)
  }
  return readHeader(page)
}
if (wanted("header")) {
  for (const [engine, size, chosen] of [["webkit", [382, 580]], ["chromium", [360, 640]], ["chromium", [412, 780], "graphic"], ["webkit", [820, 1106]], ["webkit", [951, 585]], ["firefox", [390, 700]]]) {
    const read = []
    for (const touch of [true, false]) {
      const { page, context, errors, to } = await open(engine, size, { touch })
      if (chosen) { await page.evaluate((name) => document.querySelector(`.nav-item[data-nav-category="${name}"]`).click(), chosen); await sleep(3200); await to(0, 1200) }
      const [full, compact] = await page.evaluate(() => ["--header-full-height", "--header-compact-height"].map((name) => parseFloat(document.querySelector(".site-header").style.getPropertyValue(name))))
      const stops = []
      for (const at of [0, 0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1, 1.5, 0.8, 0.3, 0]) { await to(Math.round(at * (full - compact)), 250); stops.push({ at, ...(await settled(page)) }) }
      read.push({ stops, errors }); await context.close()
    }
    const [finger, mouse] = read, far = (a, b) => Math.max(...a.map((value, index) => Math.abs(value - b[index])))
    if (engine !== "firefox" || finger.stops[0].fold) assert(finger.stops.every((stop) => stop.fold === "touch"), `${engine} ${size.join("x")}: the browser draws it`)
    assert(mouse.stops.every((stop) => stop.fold === ""), `${engine} ${size.join("x")}: with a mouse the script does`)
    let most = 0
    finger.stops.forEach((stop, index) => {
      const other = mouse.stops[index], off = Math.max(far(stop.logo, other.logo), Math.abs(stop.rule - other.rule), ...stop.words.map((word, k) => far(word, other.words[k])))
      most = Math.max(most, off)
      assert(off < (stop.at === 0 || stop.at >= 1 ? 0.75 : 1), `${engine} ${size.join("x")} at ${stop.at}: ${off.toFixed(2)} px from where a mouse has it`)
      if (stop.line && other.line && (stop.at === 0 || stop.at >= 1)) assert(far(stop.line, other.line) < 1, `${engine} ${size.join("x")} at ${stop.at}: the detail line`)
    })
    assert.deepEqual(finger.errors, [], "no errors")
    pass(`header ${engine} ${size.join("x")}${chosen ? `, ${chosen} chosen` : ""}: as with a mouse, ${most.toFixed(2)} px off at most${finger.stops[0].fold ? "" : " (drawn by the script: no scroll clock here)"}`)
  }
}

// ---------- pull ----------
// What is in a picture of the page: the header's rule, the logo's rows, and what stands down
// the left margin, all in CSS px.
const measure = (paper, frames, width) => paper.evaluate(async ({ frames, width }) => {
  const out = [], canvas = new OffscreenCanvas(1, 1), ink = canvas.getContext("2d", { willReadFrequently: true })
  for (const data of frames) {
    const image = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${data}`)).blob())
    canvas.width = image.width; canvas.height = image.height; ink.drawImage(image, 0, 0)
    const { data: px } = ink.getImageData(0, 0, image.width, image.height), s = image.width / width, W = image.width
    const light = (x, y) => (px[(y * W + x) * 4] + px[(y * W + x) * 4 + 1] + px[(y * W + x) * 4 + 2]) / 3
    const share = (y) => { let n = 0; for (let x = 0; x < W; x += 3) n += light(x, y) < 165; return n / Math.ceil(W / 3) }
    let rule = null
    for (let y = Math.min(image.height, Math.round(215 * s)) - 1; y > 60 * s; y -= 1) if (share(y) > 0.93 && Math.max(share(y - 4), share(y - 5)) < 0.75) { rule = y; break }
    let first = null, last = null
    for (let y = 0; y < (rule ? rule - 3 : 80 * s); y += 1) { let n = 0; for (let x = Math.round(12 * s); x < 140 * s; x += 1) n += light(x, y) < 140; if (n > 1) { first ??= y; last = y } }
    const margin = []; for (let y = 0; y < image.height; y += 1) { const k = (y * W + Math.round(5 * s)) * 4; margin.push([px[k], px[k + 1], px[k + 2]]) }
    out.push({ rule: rule && rule / s, logo: first === null ? null : [first / s, last / s], margin, s })
  }
  return out
}, { frames, width })
if (wanted("pull")) {
  const paper = await (await launch("chromium")).newPage()
  const pulls = async (page, list) => {
    const cdp = await page.context().newCDPSession(page), frames = []
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 })
    cdp.on("Page.screencastFrame", ({ data, sessionId }) => { frames.push(data); cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}) })
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, everyNthFrame: 1 })
    const { width, height } = page.viewportSize()
    for (const [yDistance, speed] of list) { await cdp.send("Input.synthesizeScrollGesture", { x: Math.round(width * 0.4), y: Math.round(height * (yDistance < 0 ? 0.85 : 0.4)), yDistance, speed, gestureSourceType: "touch", preventFling: true }); await sleep(450) }
    await cdp.send("Page.stopScreencast"); return frames
  }
  for (const size of [[412, 780], [360, 640]]) {
    const { page, context } = await open("chromium", size, { userAgent: PHONE, deviceScaleFactor: 2 })
    const seen = await measure(paper, await pulls(page, [[-420, 2600], [420, 2600], [-420, 1200], [420, 1200]]), size[0])
    const rest = seen.find((frame) => frame.rule && Math.abs(frame.rule - 185.5) < 1.5 && frame.logo), high = rest.logo[1] - rest.logo[0], middle = (rest.logo[0] + rest.logo[1]) / 2 - rest.rule / 2
    let moving = 0, most = 0
    for (const { rule, logo } of seen) {
      if (!rule || rule < 82 || rule > 187) continue
      const at = Math.min(1, Math.max(0, (185.5 - rule) / 102)), scale = (150 - 98 * at) / 150
      if (at > 0.02 && at < 0.98) moving += 1
      assert(logo, `${size.join("x")}: the logo is there with the rule at ${rule}`)
      const off = Math.max(Math.abs((logo[0] + logo[1]) / 2 - rule / 2 - middle * scale), Math.abs(logo[1] - logo[0] - high * scale) / 2)
      most = Math.max(most, off); assert(off < 3, `${size.join("x")}: the logo is ${off.toFixed(1)} px from where the rule at ${rule} says`)
    }
    assert(moving > 6, `enough frames on the way (${moving})`)
    pass(`pull ${size.join("x")}: ${seen.length} frames, ${moving} on the way, the logo ${most.toFixed(1)} px off at most`)
    await context.close()
  }
  for (const [name, size, x] of [["phone", [412, 780], 206], ["unfolded phone", [951, 585], 240], ["tablet lying down", [1180, 746], 400]]) {
    const { page, context } = await open("chromium", size, { userAgent: PHONE })
    const tap = async () => { const y = await page.evaluate(() => { const r = (document.querySelector(".project-card.is-project-preview") || document.querySelector(".project-card")).getBoundingClientRect(); return r.top + 90 }); await page.touchscreen.tap(x, y) }
    await tap(); await sleep(2600); await tap(); await sleep(3800)
    const colours = await page.evaluate(() => [".project-card.is-project-preview", ".project-detail-drawer"].map((name) => { const c = new OffscreenCanvas(1, 1).getContext("2d"); c.fillStyle = getComputedStyle(document.querySelector(name)).backgroundColor; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3) }))
    const seen = await measure(paper, await pulls(page, [[-420, 1600], [420, 1600], [-420, 2800], [420, 2800]]), size[0]), near = (a, b) => Math.max(...a.map((value, k) => Math.abs(value - b[k]))) < 26
    let most = 0, with_ = 0
    for (const { margin, s } of seen) {
      const bar = margin.map((colour, y) => (near(colour, colours[0]) ? y : -1)).filter((y) => y > 60 * s); if (!bar.length) continue
      const end = bar.at(-1), sheet = margin.findIndex((colour, y) => y > end && near(colour, colours[1])); with_ += 1
      if (sheet > 0) most = Math.max(most, (sheet - end - 1) / s)
    }
    assert(with_ > 20, `${name}: enough frames with the bar (${with_})`)
    assert(most <= 6, `${name}: ${most} px of paper between the bar and its article`)
    pass(`pull ${name} ${size.join("x")}: the bar reaches its article in all of ${with_} frames`)
    await context.close()
  }
}

// ---------- column ----------
if (wanted("column")) {
  const look = (page) => page.evaluate(() => {
    const box = (name) => { const element = document.querySelector(name); if (!element?.getClientRects().length) return null; const r = element.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom] }
    const middle = innerHeight / 2, edge = innerWidth - 5, stands = []
    for (const element of document.querySelectorAll("*")) {
      const style = getComputedStyle(element)
      if (element.matches(":popover-open, dialog[open]")) stands.push(`${element.className || element.tagName} in the top layer`)
      if (style.position !== "fixed" && style.position !== "sticky" || style.display === "none") continue
      const r = element.getBoundingClientRect()
      if (r.width && r.right > edge && r.left < innerWidth && r.top <= middle && r.bottom >= middle) stands.push(`${style.position} ${element.className}`)
    }
    return {
      on: document.documentElement.hasAttribute("data-side-strip"), stands, wide: document.documentElement.scrollWidth, side: scrollX,
      header: box(".site-header"), head: box(".side-strip--head"), card: box(".project-card.is-project-preview"), bar: box(".side-strip--bar"), sheet: box(".project-detail-drawer"),
      free: [...document.querySelectorAll("body, body *")].filter((element) => ["auto", "manipulation", "pan-x"].includes(getComputedStyle(element).touchAction)).length,
    }
  })
  const { page, context, errors, to } = await open("webkit", [382, 580], { screen: { width: 466, height: 678 }, deviceScaleFactor: 2 })
  const same = (a, b, what) => { assert(Math.abs(a[1] - b[1]) < 0.6 && Math.abs(a[3] - b[3]) < 0.6, `${what}: ${a[1].toFixed(1)}..${a[3].toFixed(1)} beside ${b[1].toFixed(1)}..${b[3].toFixed(1)}`) }
  const check = (now, what) => {
    assert(now.on && now.wide >= 466, `${what}: the page goes on past its edge`)
    assert.deepEqual(now.stands, [], `${what}: nothing pinned at the page's edge, half way down`)
    assert.equal(now.free, 0, `${what}: no finger can push the page to the side`)
    same(now.head, now.header, `${what}: the header's end`)
    if (now.card) { same(now.bar, now.card, `${what}: the bar's end`); assert(now.bar[0] <= now.card[2] && now.bar[2] >= 466, `${what}: the bar reaches the screen's edge`) }
  }
  check(await look(page), "list")
  await to(300); check(await look(page), "list, scrolled"); await to(0)
  await page.touchscreen.tap(190, 260); await sleep(2800); check(await look(page), "bar")
  for (const y of [60, 160, 260, 500]) { await to(y); check(await look(page), `bar at ${y}`) }
  await to(0); await page.touchscreen.tap(190, 260); await sleep(4200); check(await look(page), "article")
  for (const y of [180, 320, 800]) { await to(y, 700); check(await look(page), `article at ${y}`) }
  await page.setViewportSize({ width: 669, height: 867 }); await sleep(1200)
  const unfolded = await look(page)
  assert(!unfolded.on && !unfolded.head && unfolded.wide <= 670, "unfolded, nothing of it is left")
  assert.deepEqual(errors, [], "no errors"); await context.close()
  const plain = await open("webkit", [390, 664], { screen: { width: 390, height: 844 } })
  assert.equal((await look(plain.page)).on, false, "no other phone has it"); await plain.context.close()
  pass("column: header, bar and sheet go on to the edge of the Duo's outer screen in every state, and only there")
}

// ---------- mouse ----------
if (wanted("mouse")) {
  // An iPhone Duo and phones with a pen say that a fine pointer could hover.
  const { page, context } = await open("webkit", [382, 580], { before: () => {
    const real = matchMedia.bind(window)
    window.matchMedia = (query) => real(query.replace(/\(any-hover: hover\)|\(any-pointer: fine\)/g, "(min-width: 0px)"))
  } })
  const own = () => page.evaluate(() => document.querySelectorAll(".red-invert-cursor, [data-paragraph-hover-caret]").length)
  await page.touchscreen.tap(190, 500); await sleep(400)
  assert.equal(await own(), 0, "nothing under a finger")
  await sleep(1200)
  await page.mouse.move(150, 300); await page.mouse.move(160, 310); await sleep(300)
  assert.equal(await own(), 2, "both, once a mouse has moved")
  await context.close()
  pass("mouse: the site's cursor and caret wait for a mouse")
}

for (const browser of Object.values(browsers)) await browser.close()
