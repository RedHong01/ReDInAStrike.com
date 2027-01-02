import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { mkdir, writeFile } from "node:fs/promises"
import { homedir, tmpdir } from "node:os"
import { join } from "node:path"

const require = createRequire(import.meta.url)
function dependency(name) {
  try { return require(name) } catch {
    return require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules", name))
  }
}
const { chromium } = dependency("playwright")
const { PNG } = dependency("pngjs")
const origin = process.argv.slice(2).find((arg) => !arg.startsWith("--")) || "http://127.0.0.1:5173"
const motionOnly = process.argv.includes("--motion-only")
const rulesOnly = process.argv.includes("--rules-only")
const detailsOnly = process.argv.includes("--details-only")
const resizeOnly = process.argv.includes("--resize-only")
const lettersOnly = process.argv.includes("--letters-only")
const typedOnly = process.argv.includes("--typed-only")
// Run part of the widths, e.g. --widths=430,940, so parts can run side by side.
const onlyWidths = process.argv.find((arg) => arg.startsWith("--widths="))?.slice("--widths=".length).split(",").map(Number)
const wanted = (width) => !onlyWidths || onlyWidths.includes(width)
const motionRepeats = Math.max(1, Number(process.env.AUDIT_MOTION_REPEATS) || 1)
const output = process.env.AUDIT_OUTPUT_DIR || join(tmpdir(), "red-responsive-audit")
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true })
const results = []
const errors = []
const viewports = [
  [320, 850], [430, 932], [640, 900], [641, 900], [700, 900],
  [701, 900], [940, 820], [980, 820], [981, 820], [1180, 820],
  [1280, 900], [1440, 900], [1024, 1366], [1366, 1024], [1180, 1366],
]

async function open(viewport, path = "/", options = {}) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, ...options })
  page.on("pageerror", (error) => errors.push(`${viewport.width} ${path}: ${error.message}`))
  // Geometry assertions must not accidentally validate a projected cache entry.
  await page.addInitScript(() => {
    window.__auditRect = Element.prototype.getBoundingClientRect
  })
  await page.goto(new URL(path, origin).href, { waitUntil: "domcontentloaded" })
  await page.locator(".site-main").waitFor()
  await page.evaluate(() => document.fonts.ready)
  return page
}

async function settlePreview(page) {
  await page.waitForFunction(() =>
    !document.documentElement.hasAttribute("data-project-preview-transition") &&
    !document.querySelector(".project-preview-exit-ghost"),
  )
}

// Click a card and wait until its bar is fully open: the click glides the card
// into place before the push begins, so settlePreview alone returns too early.
async function openPreview(page, card) {
  await card.click({ position: { x: 100, y: 100 } })
  const index = await card.getAttribute("data-index")
  await page.waitForFunction((i) =>
    document.querySelector(`[data-project-card][data-index="${i}"]`)?.getAttribute("data-project-preview-ready") === "true", index)
  await settlePreview(page)
}

async function previewSnapshot(card) {
  return card.evaluate((element) => {
    const rect = window.__auditRect.call(element)
    const row = element.closest(".project-row")
    const copy = element.querySelector(".project-preview-copy")
    // A project's own logo is its title; the set name stays for screen readers.
    const text = [...copy.querySelectorAll("h2, p, span")].filter((node) => !node.closest(".has-project-logo, .project-tap-hint")).map((node) => {
      const style = getComputedStyle(node)
      const r = window.__auditRect.call(node)
      return {
        className: node.className, tag: node.tagName, text: node.textContent,
        size: parseFloat(style.fontSize), leading: parseFloat(style.lineHeight),
        font: style.fontFamily, spacing: parseFloat(style.letterSpacing) || 0,
        overflow: node.clientWidth > 0 && node.scrollWidth > node.clientWidth + 1,
        outside: r.left < rect.left - 1 || r.right > rect.right + 1,
      }
    })
    const rules = ["::before", "::after"].map((pseudo) => {
      const style = getComputedStyle(element, pseudo)
      return {
        width: parseFloat(style.width), height: parseFloat(style.height),
        left: style.left, right: style.right, top: style.top, bottom: style.bottom,
        content: style.content, display: style.display,
        color: style.backgroundColor,
      }
    })
    const sibling = [...row.children].find((node) => node !== element)
    const siblingRect = sibling && window.__auditRect.call(sibling)
    return {
      width: innerWidth, left: rect.left, right: rect.right,
      top: rect.top, bottom: rect.bottom, padding: getComputedStyle(element).paddingTop,
      background: getComputedStyle(element).backgroundColor,
      single: matchMedia("(max-width: 980px), (orientation: portrait)").matches,
      rowPosition: getComputedStyle(row).position,
      rowDisplay: getComputedStyle(row).display,
      cardPosition: getComputedStyle(element).position,
      folded: element.hasAttribute("data-project-preview-lead"),
      // Where the picture is drawn: a flat one is centred in its box, and a
      // logo may have empty PNG under it.
      mediaBottom: (() => {
        const image = element.querySelector(".project-media > img")
        const box = window.__auditRect.call(image)
        const height = Math.min(box.height, box.width * (image.naturalHeight / image.naturalWidth))
        const empty = Number.parseFloat(getComputedStyle(element).getPropertyValue("--picture-empty-below")) || 0
        return box.top + (box.height + height) / 2 - height * empty
      })(),
      copyTop: window.__auditRect.call(copy).top,
      typeSystem: element.dataset.typeSystem || "",
      siblingVisible: sibling && getComputedStyle(sibling).display !== "none",
      followingSiblingTop: element.nextElementSibling === sibling ? siblingRect.top : null,
      rules, text,
      order: [...document.querySelectorAll("[data-project-card]")].map((node) => node.dataset.index),
      active: document.querySelectorAll("[data-project-card].is-project-preview").length,
      ghosts: document.querySelectorAll(".project-preview-exit-ghost").length,
      duration: getComputedStyle(element).getPropertyValue("--project-preview-duration").trim(),
    }
  })
}

function luminance(color) {
  const channels = color.match(/[\d.]+/g).slice(0, 3).map(Number).map((channel) => {
    const value = channel / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
}

function contrast(first, second) {
  const a = luminance(first)
  const b = luminance(second)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

function checkPreview(snapshot, label) {
  assert(Math.abs(snapshot.left) < 1 && Math.abs(snapshot.right - snapshot.width) < 1, `${label}: full bleed bounds`)
  // Two columns: the picture runs to the bar's rules. One column: the stack
  // (stacked-project-bar.css) keeps one gap of its own all round.
  const padding = Number.parseFloat(snapshot.padding)
  if (snapshot.single) assert(padding >= 16 && padding <= 24, `${label}: stack gap above the picture`)
  else assert.equal(padding, 0, `${label}: preview has no sibling-divider inset`)
  for (const [index, rule] of snapshot.rules.entries()) {
    assert.equal(rule.display, "block", `${label}: rule ${index} display`)
    assert(Math.abs(rule.width - snapshot.width) < 1, `${label}: rule ${index} width`)
    assert.equal(rule.height, 1, `${label}: rule ${index} thickness`)
    assert.equal(index ? rule.bottom : rule.top, "0px", `${label}: rule ${index} edge`)
    const white = contrast("rgb(255, 255, 255)", snapshot.background)
    // The dark rule is the site's rich black (`--rich-black`).
    const dark = contrast("rgb(0, 17, 34)", snapshot.background)
    assert.equal(rule.color, white > dark ? "rgb(255, 255, 255)" : "rgb(0, 17, 34)", `${label}: highest-contrast rule ${index}`)
    assert(contrast(rule.color, snapshot.background) >= 3, `${label}: visible rule ${index} contrast`)
  }
  assert.equal(snapshot.active, 1, `${label}: one active preview`)
  assert.equal(snapshot.ghosts, 0, `${label}: no outgoing snapshot`)
  assert.equal(snapshot.duration, "280ms", `${label}: one-third-faster preview timing`)
  assert.equal(snapshot.siblingVisible, snapshot.single, `${label}: sibling visibility`)
  // A row of two pins as one. Stacked cards share a row too, so there the bar
  // pins by itself and its row steps out of the layout.
  if (snapshot.single) {
    assert.equal(snapshot.rowDisplay, "contents", `${label}: the row steps out of the layout`)
    assert.equal(snapshot.cardPosition, "sticky", `${label}: pin policy`)
    if (!snapshot.folded) assert(snapshot.copyTop >= snapshot.mediaBottom - 1, `${label}: the type stands under the picture`)
  } else assert.equal(snapshot.rowPosition, "sticky", `${label}: pin policy`)
  assert(snapshot.order.length > 1, `${label}: the catalogue has its cards`)
  assert.deepEqual(snapshot.order, snapshot.order.map((_, i) => String(i)), `${label}: order`)
  if (snapshot.single && snapshot.followingSiblingTop !== null) {
    const gap = snapshot.followingSiblingTop - snapshot.bottom
    assert(gap >= -0.5, `${label}: next card follows preview (${gap.toFixed(2)}px)`)
  }
  for (const text of snapshot.text) {
    // A folding bar paints its type away from where it is laid out.
    if (!snapshot.folded) assert(!text.overflow && !text.outside, `${label}: text overflow: ${text.text.trim()}`)
    if (text.tag === "H2") {
      // One line at any width where cards stack, so the size follows the name. Hohhot's is the
      // word in its own typeface, in the two sizes that put its edges on whole pixels.
      if (snapshot.typeSystem === "hohhot") assert([48, 72].includes(text.size), `${label}: title scale (${text.size})`)
      else if (snapshot.single) assert(text.size > 18 && text.size <= 44, `${label}: title scale (${text.size})`)
      else assert([34, 42, 48].includes(text.size), `${label}: title scale`)
      // A project with its own typefaces sets its name in them
      // (project-type-systems.css).
      if (!snapshot.typeSystem) {
        assert.equal(text.spacing, 0, `${label}: tracking`)
        assert(text.font.includes("Red EB Garamond"), `${label}: serif title`)
      }
    } else {
      assert.equal(text.spacing, 0, `${label}: tracking`)
      // --type-body-leading and --type-subtitle-leading (styles.css).
      const lead = text.className.includes("project-preview-summary") ? 3 : 2
      assert(Math.abs(text.leading - text.size - lead) < 0.1, `${label}: caption/body leading: ${text.text}`)
    }
  }
}

function checkRulePixels(buffer, controlBuffer, label, edge) {
  const png = PNG.sync.read(buffer)
  const baseline = PNG.sync.read(controlBuffer)
  let painted = 0
  const count = png.width - 8
  for (let x = 4; x < png.width - 4; x++) {
    const hit = [edge - 2, edge - 1, edge, edge + 1, edge + 2].some((y) => {
      if (y < 0 || y >= png.height) return false
      const offset = (y * png.width + x) * 4
      return [0, 1, 2].some((channel) => Math.abs(png.data[offset + channel] - baseline.data[offset + channel]) > 12)
    })
    if (hit) painted++
  }
  assert(painted / count > 0.95, `${label}: painted edge ${edge} covers ${(100 * painted / count).toFixed(1)}%`)
}

async function checkPaintedRules(page, card, label) {
  for (const edge of ["top", "bottom"]) {
    await card.evaluate((element, edge) => {
      const rect = window.__auditRect.call(element)
      window.scrollTo({ top: scrollY + rect[edge] - innerHeight * 0.6, behavior: "instant" })
    }, edge)
    await page.waitForTimeout(350)
    await page.waitForFunction(() => document.documentElement.dataset.headerMotion !== "moving")
    await page.waitForTimeout(120)
    // The bar folds in the frame after a scroll. On a busy machine that frame
    // can still be to come; measured before it, the bar has its old height.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const y = await card.evaluate((element, edge) => window.__auditRect.call(element)[edge], edge)
    const buffer = await page.screenshot()
    await writeFile(join(output, `${label}-${edge}.png`), buffer)
    const seam = await card.evaluate((element) => {
      const headerRule = document.querySelector(".header-rule")
      const headerStyle = headerRule ? getComputedStyle(headerRule) : null
      return {
        shared: element.hasAttribute("data-project-preview-header-seam"),
        aboutShared: element.hasAttribute("data-project-preview-about-seam"),
        previewOpacity: getComputedStyle(element, "::before").opacity,
        headerHeight: Number.parseFloat(headerStyle?.height || "0"),
        headerOpacity: Number.parseFloat(headerStyle?.opacity || "0"),
      }
    })
    if (edge === "top" && seam.shared) {
      assert.equal(seam.previewOpacity, "0", `${label}: preview yields shared header seam`)
      assert.equal(seam.headerHeight, 1, `${label}: header keeps its 1px rule`)
      assert(seam.headerOpacity > 0, `${label}: header rule remains visible`)
      continue
    }
    if (edge === "bottom" && seam.aboutShared) {
      const about = await page.locator(".about-card").first().evaluate((element) => {
        const rule = getComputedStyle(element, "::before")
        const rect = window.__auditRect.call(element)
        return {
          borderTop: rule.borderTopWidth,
          top: rect.top,
        }
      })
      assert.equal(about.borderTop, "1px", `${label}: About owns shared lower seam`)
      assert(Math.abs(about.top - y) < 2, `${label}: About shared seam geometry`)
      continue
    }
    // Repaint only the rule in its opposite color. This proves its full width
    // even where an image edge happens to match the intended rule color.
    const previous = await card.evaluate((element) => {
      const value = element.style.getPropertyValue("--preview-rule")
      const color = getComputedStyle(element, "::before").backgroundColor
      element.style.setProperty("--preview-rule", color === "rgb(255, 255, 255)" ? "rgb(0, 17, 34)" : "#ffffff")
      return value
    })
    try {
      const controlBuffer = await page.screenshot()
      checkRulePixels(buffer, controlBuffer, label, Math.round(y))
    } finally {
      await card.evaluate((element, value) => {
        if (value) element.style.setProperty("--preview-rule", value)
        else element.style.removeProperty("--preview-rule")
      }, previous)
    }
  }
}

async function auditAllCardRules() {
  for (const [width, height] of [[430, 932], [940, 820], [1280, 900]].filter(([width]) => wanted(width))) {
    const page = await open({ width, height })
    const count = await page.locator("[data-project-card]").count()
    const all = Array.from({ length: count }, (_, i) => i)
    const indices = [...all.filter((i) => i % 2 === 0), ...all.filter((i) => i % 2)]
    for (const index of indices) {
      const card = page.locator("[data-project-card]").nth(index)
      await openPreview(page, card)
      const label = `${width}x${height}-card${index}`
      const snapshot = await previewSnapshot(card)
      checkPreview(snapshot, label)
      await checkPaintedRules(page, card, label)
      results.push({ label, ...snapshot })
    }
    await page.close()
    console.log(`PASS all ${count} card rules ${width}x${height}`)
  }
}

async function auditLayoutSystems() {
  for (const [width, height] of viewports.filter(([width]) => wanted(width))) {
    const page = await open({ width, height })
    const indices = [0, 2, 1, ...([430, 940].includes(width) ? [6, 15] : [])]
    for (const index of indices) {
      const card = page.locator("[data-project-card]").nth(index)
      await openPreview(page, card)
      const label = `${width}x${height}-card${index}`
      const snapshot = await previewSnapshot(card)
      checkPreview(snapshot, label)
      await checkPaintedRules(page, card, label)
      results.push({ label, ...snapshot })
    }
    await page.close()
    console.log(`PASS previews ${width}x${height}`)
  }
}

async function auditResize() {
  const resizing = await open({ width: 1280, height: 900 })
  const resizingCard = resizing.locator("[data-project-card]").first()
  await openPreview(resizing, resizingCard)
  for (const [width, height] of [[940, 820], [430, 932], [1024, 1366], [1366, 1024]]) {
    await resizing.setViewportSize({ width, height })
    await resizing.waitForTimeout(800)
    const label = `resize-${width}x${height}`
    checkPreview(await previewSnapshot(resizingCard), label)
    await checkPaintedRules(resizing, resizingCard, label)
  }
  await resizing.close()
  console.log("PASS live breakpoint / orientation changes")
}

// Text that is being typed (typewriter.js) has the size, the place and the line ends of the finished text in every frame,
// also when the window takes another width meanwhile. It kept those of the old one: in a narrower window the English
// stood 184 px out of its column, over the Chinese beside it, until it was done, and then the pictures under it jumped.
async function auditTypedText() {
  const article = ["/serialdeminer/", ".pa-column"], resume = ["/", ".resume-detail"]
  await Promise.all([
    [article, 1440], [article, 1440, 900], [article, 900, 1440], [article, 1180, 430],
    // About and Resume glide to their new width when the window has it already.
    [resume, 900, 1000, 1100, 1200], [resume, 1000, 990, 980, 970],
  ].map(async ([[path, what], from, ...widths]) => {
    const name = `${path} ${[from, ...widths].join(" to ")}`, page = await open({ width: from, height: 900 }, path)
    if (path !== "/") await page.waitForFunction(() => document.querySelector(".project-detail-drawer")?.dataset.drawerState === "settled")
    await page.waitForTimeout(2500)
    const begun = await page.evaluate((what) => {
      const rect = (element) => window.__auditRect.call(element), frames = [], channel = new MessageChannel()
      const blocks = [...document.querySelectorAll(`${what} [data-typewriter-body]`)], longest = blocks.reduce((a, b) => (b.textContent.length > a.textContent.length ? b : a))
      scrollBy({ top: rect(longest).top - innerHeight * 0.4, behavior: "instant" })
      const typed = blocks.filter((block) => rect(block).bottom > 0 && rect(block).top < innerHeight).filter((block) => window.__redTypewriter.retype(block))
      // How far down in its block the letter stands that is typed as the count-th.
      const line = (block, count) => {
        const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT), range = document.createRange()
        let left = count
        while (walker.nextNode()) for (const { index } of walker.currentNode.nodeValue.matchAll(/\S/g)) {
          if (left -= 1) continue
          range.setStart(walker.currentNode, index)
          range.setEnd(walker.currentNode, index + 1)
          return range.getBoundingClientRect().top - rect(block).top
        }
        return 0
      }
      let told = innerWidth // (before the page has been told of a width nothing is painted at it)
      addEventListener("resize", () => { told = innerWidth })
      channel.port1.onmessage = () => { // (after the frame has been laid out, not before)
        if (innerWidth === told) for (const block of typed) if (block.dataset.typewriterBody === "typing") {
          const { left, width, height } = rect(block), count = block.textContent.replace(/\s/g, "").length
          frames.push({ block, count, left, width, height, line: line(block, count), at: innerWidth, glides: document.body.dataset.layoutTransition === "true" })
        }
        requestAnimationFrame(() => channel.port2.postMessage(0))
      }
      requestAnimationFrame(() => channel.port2.postMessage(0))
      window.__typedText = {
        done: () => typed.every((block) => block.dataset.typewriterBody === "done"),
        // Every frame at the last width, in Resume once it has glided there, beside the finished text.
        compare: (glides) => {
          const odd = new Set(), seen = frames.filter((frame) => frame.at === innerWidth && !(glides && frame.glides))
          for (const { block, count, left, width, height, line: down } of seen) {
            const box = rect(block), say = (px, how) => { if (Math.abs(px) > 1) odd.add(`${Math.round(px)} px ${how}: ${block.textContent.trim().slice(0, 30)}`) }
            say(left - box.left, "beside its place")
            say(width - box.width, "wider than when it is done")
            say(height - box.height, "higher than when it is done")
            if (count) say(down - line(block, count), "under the line its last letter belongs in")
          }
          return { odd: [...odd], seen: seen.length, held: typed.filter((block) => block.style.minWidth || block.style.minHeight || block.style.whiteSpace).length }
        },
      }
      return typed.length
    }, what)
    assert(begun > 1, `${name}: something is being typed`)
    for (const width of widths) await page.setViewportSize({ width, height: 900 })
    await page.waitForFunction(() => window.__typedText.done())
    await page.waitForTimeout(700)
    const { odd, seen, held } = await page.evaluate((glides) => window.__typedText.compare(glides), path === "/")
    assert(seen > 10, `${name}: it was still being typed at the last width (${seen} looks)`)
    assert.deepEqual(odd, [], `${name}: text that is being typed is where the finished text is`)
    assert.equal(held, 0, `${name}: nothing holds it once it is done`)
    await page.close()
  }))
  console.log("PASS text that is being typed stands as the finished text does, also at another width")
}

// A project address opens that project on the home page: its card becomes the
// article's bar and the drawer follows it, edge to edge.
async function auditDetails() {
  for (const width of [320, 430, 641, 700, 701, 940, 1280].filter(wanted)) {
    const viewport = { width, height: 932 }
    for (const path of ["/serialdeminer/", "/pitchfork/", "/ongoing-game-project/"]) {
      const page = await open(viewport, path)
      await page.waitForFunction(() => document.querySelector(".project-detail-drawer")?.dataset.drawerState === "settled")
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(500)
      const detail = await page.evaluate(() => {
        const drawer = document.querySelector(".project-detail-drawer")
        const lead = document.querySelector(".project-card.is-project-preview")
        const shell = drawer.querySelector(".project-article")
        const leadRect = window.__auditRect.call(lead)
        const spills = (e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && !e.closest(".has-project-logo")
        return {
          url: location.pathname,
          width: window.__auditRect.call(shell).width,
          // The article is as wide as the window; its words, facts and pictures
          // stand between two margins.
          left: window.__auditRect.call(shell.querySelector(".pa-facts")).left,
          right: innerWidth - window.__auditRect.call(shell.querySelector(".pa-facts")).right,
          barWords: window.__auditRect.call(lead.querySelector(".project-preview-summary")).left,
          drawerGap: window.__auditRect.call(drawer).top - leadRect.bottom,
          leadLeft: leadRect.left, leadRight: leadRect.right,
          leadHeight: leadRect.height, leadSide: lead.dataset.cardSide,
          leadPath: new URL(lead.href).pathname,
          leadOverflow: [...lead.querySelectorAll("h2,p,span")].filter(spills).map((e) => e.textContent),
          columns: [...shell.querySelectorAll(".pa-intro > .pa-lead")].map((e) => window.__auditRect.call(e).left),
          overflow: [...shell.querySelectorAll("h1,h2,p,li")].filter(spills).map((e) => e.textContent),
        }
      })
      assert.equal(detail.url, "/", `${width} ${path}: the address is traded for home`)
      assert.equal(detail.leadPath, path, `${width} ${path}: the project's own card leads`)
      assert(Math.abs(detail.width - width) < 1 && detail.left >= 15.5 && Math.abs(detail.left - detail.right) < 1, `${width} ${path}: the article stands centred, clear of both edges`)
      assert(Math.abs(detail.leadLeft) < 1 && Math.abs(detail.leadRight - width) < 1, `${width} ${path}: shared lead full bleed`)
      assert(detail.leadHeight > 0 && ["left", "right"].includes(detail.leadSide), `${width} ${path}: shared lead geometry`)
      assert(Math.abs(detail.drawerGap) <= 1.5, `${width} ${path}: the article starts at the bar's edge`)
      assert(!detail.leadOverflow.length && !detail.overflow.length, `${width} ${path}: text overflow ${[...detail.leadOverflow, ...detail.overflow]}`)
      const [english, chinese] = detail.columns
      assert(Math.abs(english - detail.left) < 1, `${width} ${path}: words and facts share one left edge`)
      if (width <= 980 || detail.leadSide === "right") assert(Math.abs(english - detail.barWords) < 1, `${width} ${path}: the article starts on the edge of the bar's words (${english}, ${detail.barWords})`)
      if (width <= 700) assert(Math.abs(english - chinese) < 1, `${width} ${path}: the two languages stand under each other`)
      else assert(chinese > width / 2 && chinese < width / 2 + 16, `${width} ${path}: Chinese starts on the middle line`)
      results.push({ label: `${width}-${path}`, ...detail })
      await page.close()
    }
    console.log(`PASS detail systems ${width}`)
  }
}

// About and Resume are revealed by a clip. Once they are, it may take nothing away:
// type reaches out of its box (the last e of "Resume" was cut up to 700px, where the
// box ends with the word; Red, 30 Dec 2026).
async function auditAboutLetters() {
  const revealed = ".about-copy, .contact-copy, .profile-portrait, .profile-card, .resume-word, .resume-detail"
  await Promise.all([320, 430, 700, 701, 1280].filter(wanted).map(async (width) => {
    const page = await open({ width, height: 932 })
    await page.waitForTimeout(1300) // the opening
    const show = (share) => page.evaluate((share) => scrollBy({ top: document.querySelector(".resume-word").getBoundingClientRect().top - innerHeight * share, behavior: "instant" }), share)
    await show(0.95)
    await page.waitForTimeout(300)
    await show(0.55)
    // Its texts are typed in when they are first reached.
    await page.waitForFunction(() => document.querySelector('.resume-word[data-typewriter-body="done"]') && !document.querySelector('.about-section [data-typewriter-body="typing"]'))
    await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; animation: none !important }" })
    const painted = async () => PNG.sync.read(await page.screenshot())
    const clipped = await painted()
    await page.addStyleTag({ content: `:is(${revealed}) { clip-path: none !important }` })
    const whole = await painted()
    let lost = 0
    for (let at = 0; at < whole.data.length; at += 4) {
      if ([0, 1, 2].some((channel) => Math.abs(whole.data[at + channel] - clipped.data[at + channel]) > 10)) lost += 1
    }
    assert.equal(lost, 0, `${width}: a clip takes ${lost} pixels of About away`)
    await page.close()
    console.log(`PASS nothing of About is cut ${width}`)
  }))
}

async function auditCatalogMotion(width, repeat) {
    const page = await open({ width, height: 932 })
    await page.locator('[data-nav-category="graphic"]').click()
    await page.waitForFunction(() => document.querySelector(".active-color-snow-canvas"))
    await page.waitForFunction(() => !document.querySelector(".catalog[data-filter-phase]"))
    await page.waitForTimeout(650)
    const card = page.locator(".project-card.is-filter-muted").first()
    await card.scrollIntoViewIfNeeded()
    await page.mouse.move(0, 0)
    await page.waitForTimeout(500)
    await card.hover()
    await page.waitForFunction(() => document.querySelector('[data-active-color-motion="true"] .active-color-snow-canvas'))
    await page.mouse.move(0, 0)
    await page.waitForTimeout(1200)
    const traces = []
    for (const delta of [...Array(8).fill(80), ...Array(6).fill(-80)]) {
      await page.mouse.wheel(0, delta)
      await page.waitForTimeout(45)
      traces.push(await page.evaluate(async () => {
        // Those that lie where dots thin out. A card in the middle of the window
        // has nothing to give away, and its canvas is hidden.
        const { boundaryMetrics, boundaryStrength, viewportBoundsForCard } = await import("/src/viewport-boundary-core.js?v=20261228-place1")
        const visible = [...document.querySelectorAll(".dither-reveal-canvas")].filter((el) => {
          const r = el.getBoundingClientRect()
          if (r.bottom <= 0 || r.top >= innerHeight) return false
          const bounds = viewportBoundsForCard(el.closest(".project-card"))
          const zone = boundaryMetrics(bounds)
          return [r.top, r.bottom].some((y) => boundaryStrength(Math.min(bounds.bottom - 1, Math.max(bounds.top + 1, y)), bounds, zone) > 0.05)
        })
        return {
          visible: visible.length,
          hidden: visible.filter((el) => getComputedStyle(el).opacity === "0" || getComputedStyle(el).visibility === "hidden").length,
          hiddenCards: visible.filter((el) => getComputedStyle(el).opacity === "0" || getComputedStyle(el).visibility === "hidden").map((el) => ({
            index: el.closest(".project-card").dataset.index,
            card: { ...el.closest(".project-card").dataset },
            rect: window.__auditRect.call(el).toJSON(),
            headerBottom: window.__auditRect.call(document.querySelector(".site-header")).bottom,
            hover: el.closest(".project-card").matches(":hover"),
          })),
          invalidGrid: [...document.querySelectorAll('.dither-preview-canvas[data-active="true"]')].filter((c) =>
            c.width !== Number(c.dataset.ditherColumns) || c.height !== Number(c.dataset.ditherRows),
          ).length,
        }
      }))
    }
    results.push({ label: `${width}-motion-${repeat}`, traces })
    assert(traces.some((trace) => trace.visible > 0), `${width}: boundary canvases present`)
    assert(traces.every((trace) => !trace.hidden && !trace.invalidGrid), `${width}: continuous boundary/grid ownership`)
    await page.close()
    console.log(`PASS category, hover, scroll ${width}`)
}

try {
  if (rulesOnly) await auditAllCardRules()
  else if (detailsOnly) await auditDetails()
  else if (resizeOnly) await auditResize()
  else if (lettersOnly) await auditAboutLetters()
  else if (typedOnly) await auditTypedText()
  else {
    if (!motionOnly) {
      await auditLayoutSystems()
      if (!onlyWidths) await auditResize()
      if (!onlyWidths) await auditTypedText()
      await auditDetails()
      await auditAboutLetters()
    }
    for (let repeat = 0; repeat < motionRepeats; repeat++) {
      for (const width of [430, 940, 1280].filter(wanted)) await auditCatalogMotion(width, repeat)
    }
  }

  const reduced = await open({ width: 430, height: 932 }, "/", { reducedMotion: "reduce", isMobile: true, hasTouch: true })
  await reduced.locator("[data-project-card]").first().tap({ position: { x: 100, y: 100 } })
  await reduced.waitForFunction(() => document.querySelector('[data-project-preview-ready="true"]'))
  await settlePreview(reduced)
  checkPreview(await previewSnapshot(reduced.locator("[data-project-card]").first()), "reduced-motion-touch")
  await reduced.keyboard.press("Escape")
  assert.equal(await reduced.locator(".project-preview-exit-ghost").count(), 0)
  await reduced.close()
  assert.deepEqual(errors, [], "page errors")
  console.log(`PASS reduced motion / touch; ${results.length} checks; screenshots: ${output}`)
} finally {
  await writeFile(join(output, "results.json"), JSON.stringify({ results, errors }, null, 2))
  await browser.close()
}
