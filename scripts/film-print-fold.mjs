// Films OFF SCREEN's page as a reader sees it: the poster turned over by hand, the whole piece
// in one steady scroll, two pages of the booklet turned, and on to the text and the bus shelter.
//
//   node scripts/film-print-fold.mjs out/desktop.mp4                     1536×960 at 2×, 60 fps
//   node scripts/film-print-fold.mjs out/phone.mp4 --size=390x844@3
//   --fps=12 --keep     a rough take (it may miss the second page: the first one is still coming
//                       down); the single frames are kept beside the film
//
// It is the real page (http://127.0.0.1:5173, BASE=… for another) on a clock of its own: every
// frame is drawn, however long it takes. Some 48 s of film take about three minutes.
// Needs ffmpeg. The film carries the sRGB curve, so that a Mac shows the page's own colours.
import { spawn } from "node:child_process"
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { homedir, tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { graphicsCard } from "./graphics-card.mjs"

const args = process.argv.slice(2), option = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback
const size = option("size", "1536x960@2"), [WH, dpr = "2"] = size.split("@"), [W, H] = WH.split("x").map(Number), F = Number(option("fps", "60")), phone = W < 700
const base = process.env.BASE || "http://127.0.0.1:5173", part = option("part", null)
const run = (command, list) => new Promise((done, fail) => { const child = spawn(command, list, { stdio: ["ignore", "pipe", "inherit"] }); let said = ""; child.stdout.on("data", (text) => { said += text }); child.on("error", fail); child.on("close", (code) => (code ? fail(new Error(`${command} ended with ${code}`)) : done(said.trim()))) })

// The film is made in parts, four at a time. A part begins in the plain scroll (0, or 5.7 to 28.6 s) or,
// after that, where everything lies still: it has to have turned the booklet's pages first.
const PARTS = [[37.3, 48.4], [0, 9], [9, 13], [13, 17], [17, 21], [21, 25], [25, 28.6], [28.6, 33.7], [33.7, 37.3]], END = 48.4

if (!part) {
  const film = resolve(args.find((a) => !a.startsWith("--")) || "off-screen.mp4"), frames = args.includes("--keep") ? `${film.replace(/\.\w+$/, "")}-frames` : mkdtempSync(join(tmpdir(), "print-fold-"))
  mkdirSync(frames, { recursive: true }); mkdirSync(dirname(film), { recursive: true })
  const waiting = [...PARTS], tops = [], worker = async () => { for (let p; (p = waiting.shift());) tops.push(await run(process.execPath, [fileURLToPath(import.meta.url), frames, `--part=${p.join("-")}`, `--size=${size}`, `--fps=${F}`])) }
  await Promise.all(Array.from({ length: 4 }, worker))
  // Every part is a page of its own: they fit together only if the header came out the same in each.
  if (new Set(tops).size > 1) throw new Error(`the parts do not fit together, the stage begins at ${[...new Set(tops)].join(" and ")} px`)
  const want = Math.round(END * F), got = readdirSync(frames).length; if (got !== want) throw new Error(`${got} frames of ${want}`)
  await run("ffmpeg", ["-y", "-v", "error", "-framerate", String(F), "-i", join(frames, "%05d.png"), "-vf", "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p,setparams=color_primaries=bt709:color_trc=iec61966-2-1:colorspace=bt709:range=tv", "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-x264-params", "aq-mode=3:deblock=-1,-1", "-tag:v", "avc1", "-movflags", "+faststart", "-an", film])
  if (!args.includes("--keep")) rmSync(frames, { recursive: true })
  console.log(film)
} else {
  const require = createRequire(import.meta.url), out = args[0], [begin, stop] = part.split("-").map(Number)
  let playwright
  try { playwright = require("playwright") } catch { playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright")) }
  const browser = await playwright.chromium.launch({ args: [...graphicsCard, "--force-color-profile=srgb", `--force-device-scale-factor=${dpr}`] })
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: Number(dpr), ...(phone ? { hasTouch: true, isMobile: true } : {}) }), page = await context.newPage(), errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.goto(`${base}/off-screen`); await page.waitForFunction(() => document.querySelector("[data-print-fold]")?.dataset.state === "live", null, { timeout: 60000 })
  // The card the project was opened from slides off to the right; on a phone the page is wider until it is
  // gone, and the header would keep the size it took for that width.
  await page.waitForFunction(() => !document.querySelector(".project-preview-source-layer") && innerWidth - document.documentElement.clientWidth < 24, null, { timeout: 60000 })
  await page.evaluate(() => dispatchEvent(new Event("resize")))
  await page.waitForTimeout(6000) // every program is built, the live book is ready

  // From here on time is what __tick says.
  const at = await page.evaluate(() => {
    let now = performance.now(), next = [], id = 1; const real = requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (f) => { next.push([++id, f]); return id }; window.cancelAnimationFrame = (n) => { next = next.filter(([m]) => m !== n) }; performance.now = () => now
    // (first a frame of the browser's own: it tells the page of the scroll before its frames, as always)
    window.__tick = (ms) => new Promise((done) => real(() => { now += ms; const list = next; next = []; list.forEach(([, f]) => f(now)); real(() => done()) }))
    const h = document.querySelector(".pf"), s = h.querySelector(".pf-stage"), top = parseFloat(getComputedStyle(s).top), start = scrollY + h.getBoundingClientRect().top - top, view = h.printFold.test.state().view
    // The booklet rests a little further on, if there is room over it, so that the line under it is whole.
    const done = start + h.offsetHeight - s.offsetHeight, end = done + Math.max(2, Math.min(view.land.clear - 10, scrollY + document.querySelector(".pm-caption").getBoundingClientRect().bottom - innerHeight - done))
    const box = (what) => (typeof what === "string" ? document.querySelector(what) : what).getBoundingClientRect(), article = box(".project-article").bottom, heard = box(document.querySelector("page-map").previousElementSibling || "page-map").top
    const scene = box("[data-print-scene]"), figure = box(document.querySelector("[data-print-scene]").closest("figure") || "[data-print-scene]"), book = document.querySelector("[data-print-mockup] .pm-stage, [data-print-mockup] .print-lead-stage").offsetHeight
    // The stops: the first words just under the bar; what is heard, with its pages; the scene with its line, and
    // no half line above it, nor anything of what comes after it.
    const last = scene.height > (innerHeight - top) * 0.8 ? figure.bottom + 20 - innerHeight : box("page-map").bottom - top + 1
    return { open: scrollY, start, end, top, book, poster: view.poster, text: scrollY + box(".pa-lead").top - top - 44, heard: scrollY + heard - top - 36, scene: scrollY + Math.min(last, article - innerHeight - 14) }
  })
  const ease = (q) => { q = Math.min(1, Math.max(0, q)); return q * q * (3 - 2 * q) }, E = 0.05
  const steady = (q) => (q < E ? q * q / (2 * E) : q > 1 - E ? 1 - E - (1 - q) ** 2 / (2 * E) : q - E / 2) / (1 - E)
  // The page: [seconds, how far down, how it gets there].
  const keys = [[0, at.open], [0.7, at.open], [1.9, at.start, ease], [5.7, at.start], [30.3, at.end, steady], [37.5, at.end], [38.7, at.text, ease], [40.8, at.text], [42.1, at.heard, ease], [44, at.heard], [46, at.scene, ease], [48.4, at.scene]]
  const where = (t) => { const i = keys.findIndex(([k]) => k > t); if (i < 1) return (i ? keys.at(-1) : keys[0])[1]; const [a, u] = keys[i - 1], [b, v, how = (q) => q] = keys[i]; return u + (v - u) * how((t - a) / (b - a)) }
  // The hand: it pulls from a to b, in page widths from the middle of the poster, or of the booklet's stage.
  const { px } = at.poster, onPoster = ([x, y]) => [at.poster.x + x * px, at.top + at.poster.y - y * px], onBook = ([x, y]) => [W / 2 + x * at.book * 0.45, at.top + at.book * (0.5 - y * 0.45)]
  const pulls = [
    { a: 2.3, b: 3.5, from: onPoster([1.82, 0.5]), to: onPoster([-1.5, 0.75]) },
    { a: 4.25, b: 5.2, from: onPoster([1.7, -0.6]), to: onPoster([-1.45, -0.2]) },
    { a: 31.1, b: 32.5, from: onBook([0.44, -0.3]), to: onBook([-0.84, -0.12]) },
    { a: 34.6, b: 36, from: onBook([phone ? 0.42 : 0.94, -0.35]), to: onBook([-0.84, -0.16]) },
  ]
  const along = (p, q, k) => [0, 1].map((i) => p[i] + (q[i] - p[i]) * k)
  // The mouse comes in from the right, pulls, goes on to the next pull and out on the left (null:
  // it is not there). The site draws its own pointer; a finger is shown as a disc.
  const [p1, p2, p3, p4] = pulls, right = ([, y]) => [W + 24, y], left = ([, y]) => [-24, y], gone = ([x]) => x < 0 || x > W
  const stops = [
    [p1.a - 0.5, right(p1.from)], [p1.a, p1.from], [p1.b, p1.to], [p1.b + 0.2, p1.to], [p2.a, p2.from], [p2.b, p2.to], [p2.b + 0.05, p2.to], [p2.b + 0.5, left(p2.to)],
    [p3.a - 0.6, right(p3.from)], [p3.a, p3.from], [p3.b, p3.to], [p4.a - 0.8, p3.to], [p4.a, p4.from], [p4.b, p4.to], [p4.b + 0.3, p4.to], [p4.b + 0.9, left(p4.to)],
  ]
  const mouse = (t) => { const i = stops.findIndex(([k]) => k > t); if (i < 1 || (gone(stops[i - 1][1]) && gone(stops[i][1]))) return null; const [a, p] = stops[i - 1], [b, q] = stops[i], m = along(p, q, ease((t - a) / (b - a))); return gone(m) ? null : m }
  const tools = await context.newCDPSession(page), touch = phone ? tools : null
  if (phone) await page.evaluate(() => {
    const disc = document.createElement("div"); disc.id = "film-finger"
    disc.style.cssText = "position:fixed;left:-23px;top:-23px;width:46px;height:46px;border-radius:50%;z-index:2147483647;pointer-events:none;opacity:0;background:rgb(0 17 34/.28);box-shadow:0 0 0 1.5px rgb(255 255 255/.75)"
    document.documentElement.append(disc)
  })
  const press = async (what, [x, y]) => {
    if (touch) return touch.send("Input.dispatchTouchEvent", { type: { down: "touchStart", move: "touchMove", up: "touchEnd" }[what], touchPoints: what === "up" ? [] : [{ x, y }] })
    await page.mouse.move(x, y); if (what === "down") await page.mouse.down(); if (what === "up") await page.mouse.up()
  }

  const lead = begin > 28.6 ? begin - 28.6 : begin ? 2.5 : 0; let inside = false
  for (let n = Math.round((begin - lead) * F); n < Math.round(stop * F); n++) {
    const t = n / F; await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), where(t))
    if (!phone) {
      const m = mouse(t); if (m && !pulls.some((q) => q.down && !q.done)) await page.mouse.move(...m)
      if (!m && inside) await page.evaluate(() => document.documentElement.dispatchEvent(new MouseEvent("mouseleave")))
      inside = !!m
    }
    for (const q of pulls) {
      const k = ease((t - q.a) / (q.b - q.a)), now = along(q.from, q.to, k)
      if (phone && t >= q.a - 0.4 && t <= q.b + 0.4 + 2 / F) {
        const there = Math.min(ease((t - q.a + 0.4) / 0.4), 1 - ease((t - q.b) / 0.4))
        await page.evaluate(([x, y, there]) => { const { style } = document.getElementById("film-finger"); style.opacity = there; style.transform = `translate(${x}px,${y}px) scale(${1.25 - 0.25 * there})` }, [...now, there])
      }
      if (t < q.a || q.done || q.a < begin - lead) continue
      if (!q.down) { q.down = true; await press("down", q.from) }
      if (k > 0) await press("move", now)
      if (t >= q.b) { q.done = true; await press("up", q.to) }
    }
    await page.evaluate((ms) => window.__tick(ms), 1000 / F)
    if (n >= Math.round(begin * F)) writeFileSync(join(out, `${String(n).padStart(5, "0")}.png`), Buffer.from((await tools.send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true })).data, "base64"))
  }
  await browser.close(); if (errors.length) throw new Error(errors[0])
  console.log(at.top)
}
