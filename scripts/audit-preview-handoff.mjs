import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"

const require = createRequire(import.meta.url)
let chromium
let webkit
try { ({ chromium, webkit } = require("playwright")) } catch {
  ({ chromium, webkit } = require(join(
    homedir(),
    ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright",
  )))
}

const args = process.argv.slice(2)
const origin = args.find((arg) => !arg.startsWith("--")) || "http://127.0.0.1:5173"
// Run part of the suite, e.g. --only=seams,stack (the groups at the end).
const only = args.find((arg) => arg.startsWith("--only="))?.slice("--only=".length).split(",")
const browser = await chromium.launch({ headless: true })
let safari = null
const errors = []

async function open(width, height = 932, { engine = "chromium" } = {}) {
  if (engine === "webkit") safari ||= await webkit.launch({ headless: true })
  const page = await (engine === "webkit" ? safari : browser).newPage({ viewport: { width, height } })
  page.on("pageerror", (error) => errors.push(`${width}: ${error.message}`))
  await page.goto(new URL("/", origin).href, { waitUntil: "domcontentloaded" })
  await page.evaluate(() => document.fonts.ready)
  return page
}

async function settlePreview(page) {
  await page.waitForFunction(() =>
    !document.documentElement.hasAttribute("data-project-preview-transition") &&
    !document.querySelector(".project-preview-exit-ghost"),
  )
}

async function placePreviewTop(page, card, offset) {
  await card.evaluate((element, targetOffset) => {
    const header = document.querySelector(".site-header").getBoundingClientRect()
    const rect = element.getBoundingClientRect()
    window.scrollTo({
      top: Math.max(0, scrollY + rect.top - header.bottom - targetOffset),
      behavior: "instant",
    })
  }, offset)
  await page.waitForTimeout(100)
}

// In braces: newer browsers answer scrollBy with a promise that is kept when
// the scroll ends, and one that is cut short never ends.
async function scrollToAboutSeam(page, card) {
  for (let step = 0; step < 24; step += 1) {
    const snapshot = await seamSnapshot(card)
    if (Math.abs(snapshot.aboutGap) <= 2) return snapshot
    await page.evaluate(() => { window.scrollBy(0, Math.max(120, innerHeight * 0.42)) })
    await page.waitForTimeout(100)
  }
  return seamSnapshot(card)
}

async function scrollAwayFromAbout(page, card) {
  for (let step = 0; step < 12; step += 1) {
    const snapshot = await seamSnapshot(card)
    if (snapshot.aboutGap > 2) return snapshot
    await page.evaluate(() => { window.scrollBy(0, -Math.max(120, innerHeight * 0.42)) })
    await page.waitForTimeout(100)
  }
  return seamSnapshot(card)
}

async function seamSnapshot(card) {
  return card.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    const header = document.querySelector(".site-header").getBoundingClientRect()
    const about = document.querySelector(".about-card")?.getBoundingClientRect()
    const rule = getComputedStyle(element, "::before")
    return {
      gap: rect.top - header.bottom,
      aboutGap: about ? about.top - rect.bottom : null,
      shared: element.hasAttribute("data-project-preview-header-seam"),
      opacity: rule.opacity,
      color: rule.backgroundColor,
      aboutShared: element.hasAttribute("data-project-preview-about-seam"),
      aboutOpacity: getComputedStyle(element, "::after").opacity,
    }
  })
}

// The first card whose bar takes the white rule: which project that is changes
// with the catalogue.
async function darkCard(page) {
  const index = await page.evaluate(() =>
    [...document.querySelectorAll("[data-project-card]")]
      .find((card) => ["#fff", "#ffffff", "white", "rgb(255, 255, 255)"].includes(card.style.getPropertyValue("--preview-rule").trim()))
      ?.dataset.index,
  )
  assert(index, "the catalogue has a dark card")
  return index
}

async function checkHeaderSeam(width) {
  const page = await open(width)
  const card = await openPreviewFully(page, await darkCard(page))

  await placePreviewTop(page, card, 72)
  const separated = await seamSnapshot(card)
  assert(separated.gap > 2, `${width}: preview separates from header`)
  assert.equal(separated.shared, false, `${width}: separate preview owns top rule`)
  assert.equal(separated.opacity, "1", `${width}: separate top rule is visible`)
  assert.equal(separated.color, "rgb(255, 255, 255)", `${width}: dark preview keeps white rule`)

  await placePreviewTop(page, card, 0)
  const shared = await seamSnapshot(card)
  assert(shared.gap <= 2, `${width}: preview reaches header`)
  assert.equal(shared.shared, true, `${width}: header owns shared seam`)
  assert.equal(shared.opacity, "0", `${width}: preview top rule is removed at header`)

  await placePreviewTop(page, card, 72)
  const restored = await seamSnapshot(card)
  assert(restored.gap > 2, `${width}: preview leaves header again`)
  assert.equal(restored.shared, false, `${width}: preview retakes separated seam`)
  assert.equal(restored.opacity, "1", `${width}: preview top rule returns`)
  await page.close()
  console.log(`PASS header seam ${width}`)
}

async function checkAboutSeam(width) {
  const page = await open(width)
  if (width <= 980) {
    const last = await page.locator("[data-project-card]").last().getAttribute("data-index")
    const card = await openPreviewFully(page, last)
    // A bar runs from rule to rule at every width, so the last one meets the
    // About section and leaves it the seam, as in the two-column catalogue. (In the frame after the one it
    // has landed in: refreshAfterProjectPreviewChange, main.js. Looked at in between, it was not there yet.)
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
    const shared = await seamSnapshot(card)
    assert(Math.abs(shared.aboutGap) <= 2, `${width}: the last bar meets About (${shared.aboutGap})`)
    assert.equal(shared.aboutShared, true, `${width}: About owns the shared seam`)
    await page.close()
    console.log(`PASS About seam ${width}`)
    return
  }

  const card = await openPreviewFully(page, 12)

  const separated = await seamSnapshot(card)
  assert(separated.aboutGap > 2, `${width}: preview separates from About`)
  assert.equal(separated.aboutShared, false, `${width}: About-separated preview owns bottom rule`)
  assert.equal(separated.aboutOpacity, "1", `${width}: separated bottom rule is visible`)

  const shared = await scrollToAboutSeam(page, card)
  assert(Math.abs(shared.aboutGap) <= 2, `${width}: preview reaches About`)
  assert.equal(shared.aboutShared, true, `${width}: About owns shared seam`)
  assert.equal(shared.aboutOpacity, "0", `${width}: preview bottom rule is removed at About`)

  const restored = await scrollAwayFromAbout(page, card)
  assert(restored.aboutGap > 2, `${width}: preview leaves About again`)
  assert.equal(restored.aboutShared, false, `${width}: preview retakes separated bottom seam`)
  assert.equal(restored.aboutOpacity, "1", `${width}: separated bottom rule returns`)
  await page.close()
  console.log(`PASS About seam ${width}`)
}

async function sampleOutgoingPreview(page, duration = 260) {
  return page.evaluate(async (sampleDuration) => {
    const samples = []
    const started = performance.now()
    while (performance.now() - started < sampleDuration) {
      await new Promise(requestAnimationFrame)
      const ghosts = [...document.querySelectorAll(".project-preview-exit-ghost")]
      samples.push(ghosts.map((ghost) => {
        return { exiting: ghost.hasAttribute("data-project-preview-exiting"), clip: getComputedStyle(ghost).clipPath }
      }))
    }
    return { frames: samples }
  }, duration)
}

function parseClipInsets(value) {
  const match = value.match(/inset\(([^)]+)\)/)
  if (!match) return null
  const parts = match[1].trim().split(/\s+/).map((part) => Number.parseFloat(part))
  if (parts.some((part) => !Number.isFinite(part))) return null
  if (parts.length === 1) return [parts[0], parts[0], parts[0], parts[0]]
  if (parts.length === 2) return [parts[0], parts[1], parts[0], parts[1]]
  if (parts.length === 3) return [parts[0], parts[1], parts[2], parts[1]]
  return parts.slice(0, 4)
}

function checkReverseRetraction(result, label) {
  const samples = result.frames
  assert(samples.every((sample) => sample.length <= 1), `${label}: at most one outgoing snapshot`)
  const frames = samples.flat()
  // A queued click can be coalesced while the previous retract is still
  // running, so a later 70ms window is allowed to contain no snapshot. When
  // one is present, it must be the edge anchored reverse gesture rather than
  // the old instant disappearance.
  if (!frames.length) return
  assert(frames.every((frame) => frame.exiting), `${label}: outgoing snapshot uses the reverse retract motion`)
  const insets = frames.map((frame) => parseClipInsets(frame.clip)).filter(Boolean)
  for (let index = 1; index < insets.length; index += 1) {
    assert(
      insets[index].every((value, axis) => value + 0.75 >= insets[index - 1][axis]),
      `${label}: clip retract is monotonic`,
    )
  }
  return insets
}

// A category chosen while a preview is open: the preview leaves by its own push
// played backwards, and only then does the category's colour motion begin.
async function checkCategoryHandoff() {
  const page = await open(1280, 900)
  await openPreviewFully(page, 4)
  await page.evaluate(() => {
    const result = window.__categoryHandoff = { frames: [], overlap: false, sawSnow: false, done: false }
    const started = performance.now()
    const sample = () => {
      const phase = document.querySelector(".catalog")?.dataset.filterPhase
      const ghosts = [...document.querySelectorAll(".project-preview-exit-ghost")].map((ghost) => {
        return { exiting: ghost.hasAttribute("data-project-preview-exiting"), clip: getComputedStyle(ghost).clipPath }
      })
      result.frames.push(ghosts)
      result.overlap ||= Boolean(phase && ghosts.length)
      result.sawSnow ||= Boolean(phase && document.querySelector(".active-color-snow-canvas"))
      if (result.sawSnow || performance.now() - started > 5000) result.done = true
      else requestAnimationFrame(() => setTimeout(sample, 0))
    }
    sample()
  })
  await page.locator('[data-nav-category="graphic"]').click()
  await page.waitForFunction(() => window.__categoryHandoff.done)
  const samples = await page.evaluate(() => window.__categoryHandoff)
  assert(samples.frames.some((frame) => frame.length), "category handoff: the open preview retracts")
  const insets = checkReverseRetraction(samples, "category handoff")
  assert(Math.max(...insets.at(-1)) > 1280 * 0.8, "category handoff: the bar's edge goes all the way back")
  assert.equal(samples.overlap, false, "category handoff: the preview is gone before the category moves")
  assert.equal(samples.sawSnow, true, "category handoff leaves Fine Signal Snow in control")
  assert.equal(await page.locator(".project-card.is-project-preview").count(), 0, "category handoff collapses live full-bleed card")
  await page.waitForFunction(() => !document.querySelector(".catalog[data-filter-phase]"))
  assert.equal(await page.locator(".project-preview-exit-ghost").count(), 0, "category handoff cleans snapshot")
  assert.equal(await page.locator(".is-project-preview-exit-source").count(), 0, "category handoff releases source row")
  await page.close()
  console.log("PASS category preview handoff")
}

async function checkLiveCategorySurfaceHandoff() {
  const page = await open(1280, 900)
  await page.locator('[data-nav-category="graphic"]').click()
  await page.waitForFunction(() => document.querySelector('.catalog[data-filter-phase="color-snow"]'))
  await page.waitForTimeout(900)

  const sourceCount = await page.evaluate(() =>
    [...document.querySelectorAll('.project-card.is-filter-muted')]
      .filter((card) => card.querySelector('.dither-preview-canvas[data-active="true"]'))
      .length,
  )
  assert(sourceCount > 0, "live category surface: filtered cards have a binary source")

  await page.locator('[data-nav-category="game"]').click()
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.active-color-snow-canvas')]
      .some((canvas) => canvas.dataset.activeColorSource === "live-binary"),
  )
  const liveSourceCount = await page.locator('.active-color-snow-canvas[data-active-color-source="live-binary"]').count()
  assert(liveSourceCount > 0, "live category surface: exit motion uses current binary pixels")
  await page.close()
  console.log("PASS live category surface handoff")
}

async function checkHoverClickContinuity(width, hoverState) {
  const page = await open(width, 900)
  await page.locator('[data-nav-category="graphic"]').click()
  await page.waitForFunction(() => !document.querySelector('.catalog[data-filter-phase]'))
  const card = page.locator('.project-card.is-filter-muted').first()
  await card.scrollIntoViewIfNeeded()
  const index = await card.getAttribute("data-index")
  await page.evaluate((selectedIndex) => {
    window.__hoverClickHandoffLog = []
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        const owner = mutation.target instanceof Element
          ? mutation.target.closest('.project-card')
          : null
        if (!owner || owner.dataset.index !== selectedIndex) continue
        for (const node of mutation.addedNodes) {
          if (!(node instanceof Element)) continue
          if (node.matches('.active-color-snow-canvas, .binary-pixel-handoff-canvas')) {
            window.__hoverClickHandoffLog.push(node.className)
          }
        }
      }
    })
    observer.observe(document.querySelector('#app'), { childList: true, subtree: true })
  }, index)

  if (hoverState !== "none") {
    await card.hover()
    await page.waitForFunction((selectedIndex) => {
      const card = document.querySelector(`.project-card[data-index="${selectedIndex}"]`)
      return card?.matches(':hover') && card.querySelector('.active-color-snow-canvas')
    }, index)
    if (hoverState === "finished") {
      await page.waitForFunction((selectedIndex) => {
        const card = document.querySelector(`.project-card[data-index="${selectedIndex}"]`)
        return card?.getAttribute('data-active-color-restore-ready') === 'true' &&
          !card.querySelector('.active-color-snow-canvas')
      }, index)
    }
    await page.mouse.down()
    await page.mouse.up()
  } else {
    await card.evaluate((element) => element.click())
  }

  await page.waitForFunction((selectedIndex) =>
    document.querySelector(`.project-card.is-project-preview[data-index="${selectedIndex}"]`),
  index)
  await settlePreview(page)
  const log = await page.evaluate(() => window.__hoverClickHandoffLog)
  assert.equal(
    log.filter((className) => className === "active-color-snow-canvas").length,
    hoverState === "none" ? 0 : 1,
    `${width}/${hoverState}: pointer and click focus share one hover initiate`,
  )
  assert.equal(
    log.filter((className) => className === "binary-pixel-handoff-canvas").length,
    hoverState === "none" ? 1 : 0,
    `${width}/${hoverState}: only a non-hover click starts a binary handoff`,
  )
  assert.equal(await card.getAttribute('data-binary-handoff-skip'), null, "click intent is consumed")
  await page.close()
  console.log(`PASS hover click continuity ${width} ${hoverState}`)
}

async function checkRapidSwitching() {
  const page = await open(1280, 900)
  await page.locator('[data-project-card][data-index="4"]').click({ position: { x: 80, y: 80 } })
  await settlePreview(page)

  for (const index of [6, 8, 10, 12]) {
    await page.locator(`[data-project-card][data-index="${index}"]`).evaluate((card) => card.click())
    const samples = await sampleOutgoingPreview(page, 70)
    checkReverseRetraction(samples, `rapid switch to ${index}`)
  }
  await settlePreview(page)
  assert.equal(
    await page.locator("[data-project-card].is-project-preview").getAttribute("data-index"),
    "12",
    "rapid switching settles on latest card",
  )
  assert.equal(await page.locator(".project-preview-exit-ghost").count(), 0, "rapid switching leaves no snapshot")
  assert.equal(await page.locator(".is-project-preview-exit-source").count(), 0, "rapid switching releases all rows")
  await page.close()
  console.log("PASS rapid preview switching")
}

// Runs in the page: the painted bitmap of an <img> (its object-fit applied to
// its transformed box), so a clone and the live card compare like for like,
// and a computed `inset()` clip as four px edges.
function installPaintedBitmap() {
  window.__clipInset = (value) => {
    const parts = (value.match(/inset\(([^)]+)\)/)?.[1] || "0").trim().split(/\s+/).map(Number.parseFloat)
    const [top = 0, right = top, bottom = top, left = right] = parts
    return { top, right, bottom, left }
  }
  window.__paintedBitmap = (image) => {
    const rect = image.getBoundingClientRect()
    const style = getComputedStyle(image)
    const fit = style.objectFit
    if ((fit !== "contain" && fit !== "cover") || !image.naturalWidth || !image.naturalHeight) {
      return { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
    }
    const scale = (fit === "cover" ? Math.max : Math.min)(rect.width / image.naturalWidth, rect.height / image.naturalHeight)
    const width = image.naturalWidth * scale
    const height = image.naturalHeight * scale
    const [x = "50%", y = "50%"] = style.objectPosition.split(" ")
    const offset = (value, space) => (value.endsWith("%") ? space * Number.parseFloat(value) / 100 : Number.parseFloat(value) || 0)
    return { left: rect.left + offset(x, rect.width - width), top: rect.top + offset(y, rect.height - height), width, height }
  }
}

async function checkDesktopMediaGeometry() {
  const page = await open(1280, 900)
  const card = page.locator('[data-project-card]').first()
  // From the rule above the closed card to the rule below it.
  await page.evaluate(() => { window.__closedSlot = document.querySelector(".project-row").getClientRects()[0].height })
  // The open is a push: the bar enters from the viewport edge on the card's
  // side and pushes the clicked row out. Observe it in the mutation microtask
  // before its first frame: a zero-width, full-height strip on that edge with
  // nothing printed on it yet, and the row copy has not moved.
  await page.evaluate(installPaintedBitmap)
  const firstFrame = await card.evaluate((element) => new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      if (!element.hasAttribute("data-project-bar-push") || !element.style.clipPath) return
      observer.disconnect()
      const row = document.querySelector('.project-preview-source-layer:not(.project-preview-source-lines)')
      resolve({
        side: element.dataset.cardSide,
        width: element.getClientRects()[0].width,
        inset: window.__clipInset(getComputedStyle(element).clipPath),
        shown: [...element.querySelectorAll(".project-media > img, .project-preview-copy *")].filter((node) => getComputedStyle(node).visibility !== "hidden").length,
        rowShift: row ? new DOMMatrixReadOnly(getComputedStyle(row).transform).m41 : null,
      })
    })
    observer.observe(element, { attributes: true, attributeFilter: ["style", "data-project-bar-push"] })
    element.click()
  }))
  await settlePreview(page)
  const lead = firstFrame.side === 'right' ? firstFrame.inset.left : firstFrame.inset.right
  assert(Math.abs(lead - firstFrame.width) <= 1, 'push: the bar starts as a zero-width strip on the card side')
  assert(firstFrame.inset.top <= 0.5 && firstFrame.inset.bottom <= 0.5, 'push: the bar is full height from its first frame')
  assert(firstFrame.rowShift !== null && Math.abs(firstFrame.rowShift) <= 0.5, 'push: the clicked row has not moved on the first frame')
  assert.equal(firstFrame.shown, 0, 'push: nothing is printed on the bar yet')
  const snapshot = async () => card.evaluate((element) => {
    const image = element.querySelector('.project-media > img')
    const media = element.querySelector('.project-media')
    const copy = element.querySelector('.project-preview-copy')
    const catalog = element.closest('.catalog')
    const imageRect = image.getBoundingClientRect()
    const mediaRect = media.getBoundingClientRect()
    const cardRect = element.getBoundingClientRect()
    const catalogRect = catalog.getBoundingClientRect()
    const copyStyle = getComputedStyle(copy)
    return {
      side: element.dataset.cardSide,
      image: { left: imageRect.left, right: imageRect.right, top: imageRect.top, bottom: imageRect.bottom, width: imageRect.width },
      media: { left: mediaRect.left, right: mediaRect.right, top: mediaRect.top, bottom: mediaRect.bottom },
      card: { left: cardRect.left, right: cardRect.right, width: cardRect.width, height: cardRect.height },
      caption: 3 * Number.parseFloat(getComputedStyle(element.querySelector('.project-preview-meta')).lineHeight),
      slot: window.__closedSlot,
      catalog: { left: catalogRect.left, right: catalogRect.right },
      gap: Number.parseFloat(getComputedStyle(element.closest('.project-row')).columnGap) || 0,
      copyOuterPadding: element.dataset.cardSide === 'left'
        ? Number.parseFloat(copyStyle.paddingRight)
        : Number.parseFloat(copyStyle.paddingLeft),
      objectFit: getComputedStyle(image).objectFit,
    }
  })

  // `rest`: the bar at rest. Scrolled on, the bar pins and folds, and its
  // insets travel from the rest's to the mini bar's with the fold.
  const assertBounded = (result, label, { rest = null } = {}) => {
    const topGap = result.image.top - result.media.top
    const bottomGap = result.media.bottom - result.image.bottom
    assert(topGap >= 0 && bottomGap >= 0, `${label}: image stays inside both rules`)
    // Under the picture the bar keeps the room of the card's caption (a gap
    // and two lines) and gives it up as it folds.
    assert(bottomGap - topGap >= -1 && bottomGap - topGap <= result.caption + 1, `${label}: image keeps the card's distances to both rules`)
    if (!rest) {
      assert(Math.abs(bottomGap - topGap - result.caption) <= 1, `${label}: the caption's room is under the picture`)
      assert(Math.abs(result.card.height - result.slot) <= 1.5, `${label}: the bar takes the card's slot (${result.card.height} for ${result.slot})`)
    }
    assert.equal(result.objectFit, 'contain', `${label}: image content is not cropped`)
    assert(result.card.width >= 1279, `${label}: card remains full bleed`)
    const expectedOuterPadding = result.catalog.left - result.card.left
    if (rest) {
      assert(
        result.copyOuterPadding >= expectedOuterPadding - 1 && result.copyOuterPadding <= rest.copyOuterPadding + 1,
        `${label}: the type's inset travels between the open bar's and the mini bar's`,
      )
      return
    }
    assert(
      Math.abs(result.copyOuterPadding - expectedOuterPadding) <= 1,
      `${label}: preview type follows the live logo/catalog inset`,
    )
    if (result.side === 'left') {
      assert(Math.abs(result.image.left - result.catalog.left) <= 1, `${label}: left media follows catalog inset`)
      assert(Math.abs(result.image.right - (result.media.right - result.gap / 2)) <= 1, `${label}: left media preserves the center gutter`)
    } else {
      assert(Math.abs(result.image.left - (result.media.left + result.gap / 2)) <= 1, `${label}: right media preserves the center gutter`)
      assert(Math.abs(result.image.right - result.catalog.right) <= 1, `${label}: right media follows catalog inset`)
    }
  }
  const expanded = await snapshot()
  assertBounded(expanded, 'desktop media geometry')

  await page.evaluate(() => window.scrollTo({ top: 150, behavior: 'instant' }))
  await page.waitForTimeout(650)
  assertBounded(await snapshot(), 'folding bar media geometry', { rest: expanded })
  await page.close()

  const edgePage = await open(1280, 900)
  const edgeCard = edgePage.locator('[data-project-card][data-index="4"]')
  await edgeCard.evaluate((element) => {
    const header = document.querySelector('.site-header').getBoundingClientRect()
    const rect = element.getBoundingClientRect()
    window.scrollTo({
      top: Math.max(0, scrollY + rect.top - header.bottom + rect.height * 0.42),
      behavior: 'instant',
    })
    element.click()
  })
  await settlePreview(edgePage)
  const edgeResult = await edgeCard.evaluate((element) => {
    const image = element.querySelector('.project-media > img').getBoundingClientRect()
    const media = element.querySelector('.project-media').getBoundingClientRect()
    return {
      image: { top: image.top, bottom: image.bottom },
      media: { top: media.top, bottom: media.bottom },
      objectFit: getComputedStyle(element.querySelector('.project-media > img')).objectFit,
    }
  })
  assert(edgeResult.image.top >= edgeResult.media.top, 'moving header click: image is not clipped above the preview')
  assert(edgeResult.image.bottom <= edgeResult.media.bottom, 'moving header click: image is not clipped below the preview')
  assert.equal(edgeResult.objectFit, 'contain', 'moving header click: image content remains contained')
  await edgePage.close()
  console.log("PASS responsive preview content bounds")
}

// The push, sampled on every frame. Open: the copied row sits the bar's width
// minus the edge's remaining travel out on the far side; the picture and the
// type are not there until the ground is all but full bleed, and then come up
// where they stay. Close: the live row is pulled back in by the same rule and
// keeps no transform once the snapshot is gone.
async function checkPushContinuity() {
  const page = await open(1280, 900)
  await page.evaluate(installPaintedBitmap)
  const card = page.locator('[data-project-card][data-index="4"]')
  await card.scrollIntoViewIfNeeded()
  await page.waitForTimeout(150)
  const opened = await card.evaluate((element) => new Promise((resolve) => {
    // Read each frame after all of its callbacks have run (a task queued from
    // the frame), so the order of rAF callbacks cannot pair this frame's clip
    // with last frame's row. The animation clock holds until the next frame.
    const afterFrame = (callback) => requestAnimationFrame(() => setTimeout(callback, 0))
    const parse = window.__clipInset
    const frames = []
    const started = performance.now()
    const image = element.querySelector(".project-media > img")
    const sample = () => {
      const state = element.getAttribute("data-project-bar-push")
      if (!state) {
        // A click without hover runs the card's colour hand-off first, so the
        // bar can start a few frames after the click.
        if (frames.length || performance.now() - started > 3000) resolve(frames)
        else afterFrame(sample)
        return
      }
      const row = document.querySelector(".project-preview-source-layer:not(.project-preview-source-lines)")
      const shown = (node) => node && getComputedStyle(node).visibility !== "hidden"
      frames.push({
        state,
        side: element.dataset.cardSide,
        width: element.getClientRects()[0].width,
        clip: parse(getComputedStyle(element).clipPath),
        rowShift: row ? new DOMMatrixReadOnly(getComputedStyle(row).transform).m41 : null,
        picture: shown(image) ? window.__paintedBitmap(image) : null,
        type: [...element.querySelectorAll(".project-preview-copy :is(h2, p, span)")].some(shown),
        lines: [...element.querySelectorAll(".project-bar-line > span")].map((line) => {
          const range = document.createRange()
          range.selectNodeContents(line)
          const rect = range.getClientRects()[0]
          return { text: line.textContent, left: rect.left, top: rect.top }
        }),
      })
      afterFrame(sample)
    }
    element.click()
    sample()
  }))
  await settlePreview(page)
  const landed = await card.locator(".project-media > img").evaluate((image) => window.__paintedBitmap(image))
  const words = await card.evaluate((element) => {
    const place = (text) => {
      for (const block of element.querySelectorAll(".project-preview-head h2, .project-preview-meta span, .project-preview-summary")) {
        const at = block.textContent.indexOf(text)
        if (at < 0) continue
        const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
        const range = document.createRange()
        range.setStart(walker.nextNode(), at)
        range.setEnd(range.startContainer, at + 1)
        const rect = range.getClientRects()[0]
        return { left: rect.left, top: rect.top }
      }
      return null
    }
    window.__placeOf = place
    return true
  })
  assert(words && opened.length > 20, "push open: sampled the motion")
  const sign = opened[0].side === "right" ? 1 : -1
  let lastTravel = Infinity
  for (const [index, frame] of opened.entries()) {
    const travel = frame.side === "right" ? frame.clip.left : frame.clip.right
    assert(travel <= lastTravel + 0.5, `push open ${index}: the edge only advances`)
    lastTravel = travel
    if (frame.rowShift !== null) assert(Math.abs(frame.rowShift + sign * (frame.width - travel)) <= 1.5, `push open ${index}: the row is pushed edge against edge`)
    if (frame.state === "ground") {
      assert(!frame.picture && !frame.type, `push open ${index}: the ground comes first, with nothing on it`)
      continue
    }
    assert(travel <= frame.width * 0.12, `push open ${index}: the print waits until the ground is all but full bleed`)
    // Near its place at most: a line of type is moved by its own height, the
    // picture by a few steps.
    const near = (a, b) => Math.abs(a.left - b.left) <= 1.5 && Math.abs(a.top - b.top) <= 40
    assert(Math.abs(frame.picture.width - landed.width) <= 1 && near(frame.picture, landed), `push open ${index}: the picture comes up where it stays`)
  }
  const printed = opened.findLast((frame) => frame.lines.length)
  assert(printed?.lines.length >= 3, "push open: the type comes up line by line")
  const stays = await card.evaluate((element, lines) => lines.map((line) => window.__placeOf(line.text.slice(0, 12))), printed.lines)
  for (const [at, line] of printed.lines.entries()) {
    assert(stays[at] && Math.abs(stays[at].left - line.left) <= 1.5 && Math.abs(stays[at].top - line.top) <= 1.5, `push open: line ${at} ("${line.text.slice(0, 20)}") comes up where it stays`)
  }

  await page.evaluate(() => {
    const parse = window.__clipInset
    const afterFrame = (callback) => requestAnimationFrame(() => setTimeout(callback, 0))
    window.__pushClose = { frames: [], done: false }
    const row = document.querySelector('[data-project-card][data-index="4"]').closest(".project-row")
    let seen = false
    const sample = () => {
      const ghost = document.querySelector(".project-preview-exit-ghost")
      if (!ghost) {
        if (seen) {
          window.__pushClose.rowTransform = row.style.transform
          window.__pushClose.done = true
          return
        }
        afterFrame(sample)
        return
      }
      seen = true
      window.__pushClose.frames.push({
        side: ghost.dataset.projectPreviewMotionSide,
        width: ghost.getBoundingClientRect().width,
        clip: parse(getComputedStyle(ghost).clipPath),
        rowShift: new DOMMatrixReadOnly(getComputedStyle(row).transform).m41,
        picture: window.__paintedBitmap(ghost.querySelector(".project-media > img")),
      })
      afterFrame(sample)
    }
    afterFrame(sample)
  })
  await page.keyboard.press("Escape")
  await page.waitForFunction(() => window.__pushClose?.done)
  const closed = await page.evaluate(() => window.__pushClose)
  assert(closed.frames.length > 5, "push close: sampled the motion")
  let lastTravelled = -Infinity
  for (const [index, frame] of closed.frames.entries()) {
    const travelled = frame.side === "right" ? frame.clip.left : frame.clip.right
    assert(travelled + 0.5 >= lastTravelled, `push close ${index}: the edge only retreats`)
    lastTravelled = travelled
    assert(Math.abs(frame.rowShift + sign * (frame.width - travelled)) <= 1.5, `push close ${index}: the row is pulled back edge against edge`)
    assert(Math.abs(frame.picture.width - closed.frames[0].picture.width) <= 0.5, `push close ${index}: the picture keeps its size`)
  }
  assert.equal(closed.rowTransform, "", "push close: the row keeps no transform")
  await page.close()
  console.log("PASS push open and close")
}

// Click a card and wait until its preview has fully opened. settlePreview()
// alone can return during the centring glide that runs before the push.
async function openPreviewFully(page, index) {
  const card = page.locator(`[data-project-card][data-index="${index}"]`)
  await card.scrollIntoViewIfNeeded()
  await card.click({ position: { x: 80, y: 80 } })
  await page.waitForFunction((i) =>
    document.querySelector(`[data-project-card][data-index="${i}"]`)?.getAttribute("data-project-preview-ready") === "true",
  index)
  await settlePreview(page)
  return card
}

// A second card clicked while a preview is open. The open preview leaves first,
// by its own push played backwards, and only then does the clicked card push
// in: never both at once, and the old bar never vanishes in a frame. The
// clicked card holds still while the returning row changes height above it,
// and its copy is pushed out from exactly where it stood (a scroll between the
// copy and the bar once lifted the picture over the bar's top rule).
async function checkSwitchRetractsFirst(width, from, to) {
  const label = `switch ${width} ${from}->${to}`
  const page = await open(width, 900)
  await openPreviewFully(page, from)
  const target = page.locator(`[data-project-card][data-index="${to}"]`)
  await target.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    window.scrollTo({ top: window.scrollY + rect.top - innerHeight * 0.4, behavior: "instant" })
  })
  await page.waitForTimeout(250)
  const { before, frames } = await target.evaluate((element) => new Promise((resolve) => {
    const afterFrame = (callback) => requestAnimationFrame(() => setTimeout(callback, 0))
    const mediaTop = () => element.querySelector(".project-media").getBoundingClientRect().top
    const before = mediaTop()
    const frames = []
    const started = performance.now()
    const sample = () => {
      const exit = document.querySelector(".project-preview-exit-ghost")
      const expand = document.querySelector("[data-project-bar-push]")
      const copy = document.querySelector(".project-preview-source-layer:not(.project-preview-source-lines)")
      const copyIndex = [...(copy?.querySelectorAll(".project-card") || [])]
        .findIndex((card) => card.getAttribute("aria-label") === element.getAttribute("aria-label"))
      const copyCard = copyIndex >= 0 ? copy.querySelectorAll(".project-card")[copyIndex] : null
      frames.push({
        exit: Boolean(exit),
        exiting: Boolean(exit?.hasAttribute("data-project-preview-exiting")),
        expand: Boolean(expand),
        mediaTop: mediaTop(),
        copyMediaTop: copyCard?.querySelector(".project-media")?.getBoundingClientRect().top ?? null,
      })
      const opened = element.classList.contains("is-project-preview") && frames.some((frame) => frame.expand) && !expand
      if (opened || performance.now() - started > 5000) resolve({ before, frames })
      else afterFrame(sample)
    }
    element.click()
    afterFrame(sample)
  }))
  assert(frames.some((frame) => frame.exit && frame.exiting),
    `${label}: the open preview retracts by its reverse push`)
  assert(frames.some((frame) => frame.expand), `${label}: the clicked card then pushes in`)
  assert(!frames.some((frame) => frame.exit && frame.expand), `${label}: the retract lands before the push starts`)
  assert(Math.abs(frames[0].mediaTop - before) <= 3, `${label}: the clicked card holds still as the returning row reflows`)
  const pushStart = frames.findIndex((frame) => frame.expand && frame.copyMediaTop !== null)
  assert(pushStart > 0, `${label}: the pushed copy carries the clicked card`)
  assert(Math.abs(frames[pushStart].copyMediaTop - frames[pushStart - 1].mediaTop) <= 1,
    `${label}: the copy is pushed out from where the card stood`)
  assert.equal(await page.locator(".project-preview-exit-ghost, .project-preview-exit-slab, [data-project-bar-push]").count(), 0,
    `${label}: no snapshot is left behind`)
  await page.close()
  console.log(`PASS ${label}`)
}

// What goes away is as quick as it was when it came: a bar's ground, and an
// article (Red, 29 Dec 2026: 「上一个回退的速度似乎比它出现的速度更快，我希望速度上应该是一致的」).
// The page's clock is moved by hand, a sixtieth of a second a frame, so that a
// busy machine does not count.
async function checkPace(width, height, from, to) {
  const label = `pace ${width}x${height} ${from}->${to}`
  const page = await open(width, height)
  const card = await openPreviewFully(page, from)
  await page.waitForTimeout(200)
  const sheet = () => page.evaluate(() => new Promise((resolve) => {
    let left = 600
    const look = () => {
      const effect = document.getAnimations().map((animation) => animation.effect).find((one) => one?.target?.matches?.(".project-detail-drawer-edge"))
      if (effect || !(left -= 1)) resolve(effect?.getTiming().duration ?? null)
      else requestAnimationFrame(look)
    }
    look()
  }))
  // Watched from before the click: on a busy machine the article is out before the click returns.
  const [out] = await Promise.all([sheet(), card.click({ position: { x: 80, y: 40 } })])
  await page.waitForFunction(() => document.querySelector('.project-detail-drawer[data-drawer-state="settled"]'))
  const [back] = await Promise.all([sheet(), page.keyboard.press("Escape")])
  assert(out > 0 && out === back, `${label}: an article takes as long to go back as to come out (${out} and ${back} ms)`)
  await page.waitForFunction(() => !document.querySelector(".project-detail-drawer, .is-project-preview, .project-preview-exit-ghost") && !document.documentElement.dataset.projectPreviewTransition)
  const ways = await page.evaluate(async ([from, to]) => {
    const frame = window.requestAnimationFrame.bind(window)
    const due = new Map()
    let id = 1e7
    let time = performance.now()
    window.requestAnimationFrame = (run) => { due.set(id += 1, run); return id }
    window.cancelAnimationFrame = (which) => due.delete(which)
    performance.now = () => time
    // How much of its width a bar shows.
    const shown = (bar) => {
      const width = bar.getBoundingClientRect().width
      const sides = (/inset\(([^)]*)\)/.exec(getComputedStyle(bar).clipPath)?.[1] || "0px").split(/\s+/)
      const px = (value) => Number.parseFloat(value) * (value.endsWith("%") ? width / 100 : 1) || 0
      return 1 - Math.max(px(sides[1] ?? sides[0]), px(sides[3] ?? sides[1] ?? sides[0])) / width
    }
    const go = async (index) => {
      const card = document.querySelector(`[data-project-card][data-index="${index}"]`)
      const film = { back: [], in: [] }
      card.click()
      for (let i = 0; i < 600 && card.getAttribute("data-project-preview-ready") !== "true"; i += 1) {
        time += 1000 / 60
        const now = [...due.values()]
        due.clear()
        now.forEach((run) => run(time))
        await new Promise((done) => frame(done))
        for (const [way, bar] of [["back", ".project-preview-exit-ghost"], ["in", "[data-project-bar-push]"]]) {
          const element = document.querySelector(bar)
          if (element) film[way].push([time, shown(element)])
        }
      }
      return film
    }
    const first = await go(from)
    const second = await go(to)
    // From a twentieth of the way to nineteen of them, in ms.
    const taken = (film) => {
      const at = (share) => {
        const i = film.findIndex(([, now], k) => k && (film[k - 1][1] - share) * (now - share) <= 0 && now !== film[k - 1][1])
        const [[t0, s0], [t1, s1]] = [film[i - 1], film[i]]
        return t0 + (t1 - t0) * (share - s0) / (s1 - s0)
      }
      return Math.abs(at(0.95) - at(0.05))
    }
    return { came: taken(first.in), went: taken(second.back), next: taken(second.in) }
  }, [from, to])
  assert(Math.abs(ways.went - ways.came) < 12 && Math.abs(ways.next - ways.came) < 12,
    `${label}: a bar leaves as fast as it came (${ways.came.toFixed(0)} ms in, ${ways.went.toFixed(0)} ms back, the next ${ways.next.toFixed(0)} ms in)`)
  await page.close()
  console.log(`PASS ${label}: ${ways.came.toFixed(0)} ms in, ${ways.went.toFixed(0)} ms back; an article ${out} and ${back} ms`)
}

// Something else is chosen, or the page scrolled, while a bar is on its way out (0.8 s, as long as it came in): the
// last choice counts, the bar goes all the way, and the page is the reader's. Frames, timers and clock are moved by
// hand, a sixtieth of a second a step, so that "after 300 ms" is that on any machine.
const CHOICES = [
  { name: "About while a bar leaves", steps: "esc@0 about@300", limit: 2600, end: { open: null, filter: "" }, about: true },
  { name: "a category after About", steps: "about@0 menu:game@600", limit: 2400, end: { open: null, filter: "game" }, about: false },
  { name: "a card after About", steps: "about@0 card:1@500", limit: 2400, end: { open: "1" }, about: false },
  { name: "a scroll during a switch", steps: "card:3@0 scroll:300@400", limit: 2000, end: { open: "3" }, keeps: 420 },
  { name: "a third card during a switch", open: 2, steps: "card:5@0 card:3@250", limit: 2000, end: { open: "3" }, turns: 270 },
  { name: "Escape for a card that waits", steps: "esc@0 card:3@200 esc@500", limit: 1800, end: { open: null, filter: "" }, never: 520 },
  { name: "Escape after a scroll", steps: "card:3@0 scroll:60@200 esc@500", limit: 1800, end: { open: null, filter: "" }, never: 520 },
  { name: "a card while a category waits", steps: "esc@0 menu:game@200 card:1@350", limit: 2400, end: { open: null, filter: "game" }, never: 370 },
  { name: "a card right after closing", steps: "esc@0 card:3@200", limit: 1900, end: { open: "3" }, moves: 420 },
]
async function openByHand(width, height, label) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on("pageerror", (error) => errors.push(`${label}: ${error.message}`))
  await page.addInitScript(() => {
    const own = { frame: requestAnimationFrame.bind(window), drop: cancelAnimationFrame.bind(window), after: setTimeout.bind(window), never: clearTimeout.bind(window), now: performance.now.bind(performance) }
    const timers = new Map()
    let frames = new Map(), hand = false, at = 0, id = 5e8
    window.requestAnimationFrame = (run) => { if (!hand) return own.frame(run); frames.set(id += 1, run); return id }
    window.cancelAnimationFrame = (which) => { if (!frames.delete(which)) own.drop(which) }
    window.setTimeout = (run, ms = 0, ...rest) => { if (!hand) return own.after(run, ms, ...rest); timers.set(id += 1, [at + Math.max(0, Number(ms) || 0), () => run(...rest)]); return id }
    window.clearTimeout = (which) => { if (!timers.delete(which)) own.never(which) }
    performance.now = () => hand ? at : own.now()
    window.__hand = {
      take() { at = own.now(); hand = true },
      now: () => at,
      async step() {
        await new Promise((done) => own.frame(done))
        const until = at + 1000 / 60
        for (;;) {
          const next = [...timers].filter(([, [due]]) => due <= until).sort((a, b) => a[1][0] - b[1][0] || a[0] - b[0])[0]
          if (!next) break
          timers.delete(next[0])
          at = Math.max(at, next[1][0])
          next[1][1]()
        }
        at = until
        const now = frames
        frames = new Map()
        now.forEach((run) => run(at))
      },
    }
  })
  await page.goto(new URL("/", origin).href, { waitUntil: "load" })
  await page.evaluate(() => document.fonts.ready)
  return page
}
async function checkChoice(width, height, { name, open: first = 0, steps, limit, end, about, keeps, turns, never, moves }) {
  const label = `${name}, ${width}x${height}`
  const page = await openByHand(width, height, label)
  const film = await page.evaluate(async ({ first, steps, limit }) => {
    const { __hand: hand } = window
    const card = (index) => document.querySelector(`[data-project-card][data-index="${index}"]`)
    const live = () => document.querySelector(".project-card.is-project-preview:not(.project-preview-exit-ghost)")
    // How much of its width a leaving bar still shows.
    const shown = (bar) => {
      const wide = bar.getBoundingClientRect().width
      const sides = (/inset\(([^)]*)\)/.exec(getComputedStyle(bar).clipPath)?.[1] || "0px").split(/\s+/)
      const px = (value) => Number.parseFloat(value) * (value.endsWith("%") ? wide / 100 : 1) || 0
      return 1 - (px(sides[1] ?? sides[0]) + px(sides[3] ?? sides[1] ?? sides[0])) / wide
    }
    hand.take()
    for (let i = 0; i < 40; i += 1) await hand.step()
    card(first).click()
    for (let i = 0; i < 300 && card(first).getAttribute("data-project-preview-ready") !== "true"; i += 1) await hand.step()
    for (let i = 0; i < 30; i += 1) await hand.step()
    const todo = steps.split(" ").map((step) => { const [what, ms] = step.split("@"); return [...what.split(":"), Number(ms)] })
    const from = hand.now(), frames = []
    while (hand.now() - from <= limit) {
      while (todo.length && hand.now() - from >= todo[0].at(-1)) {
        const [what, value] = todo.shift()
        if (what === "esc") document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }))
        else if (what === "about") document.querySelector('.nav-item[data-nav-category="resume"]').click()
        else if (what === "menu") document.querySelector(`.nav-item[data-nav-category="${value}"]`).click()
        else if (what === "card") card(value).click()
        else {
          document.body.dispatchEvent(new WheelEvent("wheel", { deltaY: Number(value), bubbles: true, cancelable: true }))
          window.scrollTo({ top: scrollY + Number(value), behavior: "instant" })
        }
      }
      await hand.step()
      const ghost = document.querySelector(".project-preview-exit-ghost")
      frames.push({ ms: hand.now() - from, y: scrollY, leaving: ghost ? shown(ghost) : null, open: live()?.dataset.index ?? null, filter: document.querySelector(".catalog").dataset.activeFilter || "", about: document.querySelector("#resume")?.getBoundingClientRect().top < innerHeight })
    }
    return frames
  }, { first, steps, limit })
  await page.close()
  const last = film.at(-1)
  // The bar that leaves is seen off the page, not taken away on it.
  film.forEach((frame, i) => { if (i && film[i - 1].leaving !== null && frame.leaving === null) assert(film[i - 1].leaving < 0.06, `${label}: the bar is gone at ${frame.ms.toFixed(0)} ms, with ${(film[i - 1].leaving * 100).toFixed(0)} % of it still there`) })
  assert.equal(last.open, end.open, `${label}: what is open in the end`)
  if (end.filter !== undefined) assert.equal(last.filter, end.filter, `${label}: what the list shows in the end`)
  if (about !== undefined) assert.equal(Boolean(last.about), about, `${label}: the page ${about ? "goes to" : "keeps away from"} About`)
  const after = (ms) => film.filter((frame) => frame.ms >= ms)
  if (keeps) { const ys = after(keeps).map((frame) => frame.y); assert(Math.max(...ys) - Math.min(...ys) <= 1, `${label}: the page stays where the reader scrolled it (${Math.min(...ys)} to ${Math.max(...ys)})`) }
  // (Where cards stack, the chosen one still comes up a little as the bar above it goes.)
  if (turns) { const ys = after(turns).map((frame) => frame.y), ends = [ys[0], ys.at(-1)]; assert(Math.max(...ys) <= Math.max(...ends) + 16 && Math.min(...ys) >= Math.min(...ends) - 16, `${label}: the page turns to it at once (from ${ends.join(" to ")}, by way of ${Math.min(...ys)} and ${Math.max(...ys)})`) }
  if (never) assert(after(never).every((frame) => frame.open === null), `${label}: nothing opens any more`)
  if (moves) {
    const gone = film.findIndex((frame, i) => i && film[i - 1].leaving !== null && frame.leaving === null)
    assert(film.find((frame) => frame.ms >= moves).y > film[0].y + 4, `${label}: the page sets off with the click, not when the bar has gone`)
    assert(film[gone + 2].open === end.open, `${label}: it opens as soon as the bar has gone`)
  }
}

// The menu by taps, as on a phone (no hover, no focus): a category tapped again after About is lit again, and one
// tapped on the way to About stops the page there. And a link into a project: who scrolls on the way keeps the page.
async function checkAboutAndLinks(width, height) {
  const label = `About and links, ${width}x${height}`
  const page = await openByHand(width, height, label)
  const found = await page.evaluate(async () => {
    const { __hand: hand } = window
    const wait = async (ms) => { for (let i = 0; i < ms * 0.06; i += 1) await hand.step() }
    const tap = (category) => document.querySelector(`.nav-item[data-nav-category="${category}"]`).click()
    const lit = () => [...document.querySelectorAll(".nav-item.is-nav-locked")].map((item) => item.dataset.navCategory).join()
    hand.take()
    await wait(600)
    tap("game"); await wait(2600)
    tap("resume"); await wait(2600)
    const away = scrollY
    tap("game"); await wait(400)
    const again = lit()
    await wait(2200)
    window.scrollTo({ top: 0, behavior: "instant" }); await wait(600)
    tap("resume"); await wait(700)
    const from = scrollY
    tap("graphic"); await wait(2600)
    return { away, again, from, rest: scrollY }
  })
  await page.close()
  assert(found.away > 1500, `${label}: About is reached (${found.away})`)
  assert.equal(found.again, "game", `${label}: the category tapped again after About is lit`)
  assert(found.from > 100 && Math.abs(found.rest - found.from) <= 60, `${label}: a category stops the page on its way to About (${found.from} to ${found.rest})`)
  const other = await openByHand(width, height, label)
  const link = await other.evaluate(async () => {
    const { __hand: hand } = window
    const wait = async (ms) => { for (let i = 0; i < ms * 0.06; i += 1) await hand.step() }
    hand.take()
    await wait(600)
    const link = document.createElement("a")
    link.href = "/myfridge/"
    document.body.append(link)
    link.click(); await wait(200)
    document.body.dispatchEvent(new WheelEvent("wheel", { deltaY: 400, bubbles: true, cancelable: true }))
    window.scrollTo({ top: scrollY + 400, behavior: "instant" })
    const own = scrollY
    // Where its bar opens. (Its article then brings that bar up under the header.)
    let opens = null
    for (let i = 0; i < 120 && opens === null; i += 1) { await hand.step(); if (document.querySelector(".project-card.is-project-preview")) opens = scrollY }
    return { own, opens }
  })
  await other.close()
  assert(link.opens !== null && Math.abs(link.opens - link.own) <= 1, `${label}: a project reached by a link opens where the reader has scrolled to (${link.own}, it opens at ${link.opens})`)
}

// One column: the open pushes out only the clicked card's band and leaves the
// sibling standing, so the close pulls back only that card. Pulling the whole
// row threw the sibling off the far edge for a frame and slid it back in.
async function checkCloseKeepsSibling(width) {
  const page = await open(width, 900)
  await openPreviewFully(page, 2)
  await page.waitForTimeout(200)
  await page.evaluate(() => {
    const afterFrame = (callback) => requestAnimationFrame(() => setTimeout(callback, 0))
    const sibling = document.querySelector('[data-project-card][data-index="3"]')
    const closing = document.querySelector('[data-project-card][data-index="2"]')
    window.__siblingClose = { frames: [], done: false }
    let seen = false
    const sample = () => {
      const exit = document.querySelector(".project-preview-exit-ghost")
      if (!exit && seen) { window.__siblingClose.done = true; return }
      if (exit) {
        seen = true
        window.__siblingClose.frames.push({
          siblingLeft: sibling.getBoundingClientRect().left,
          cardShift: new DOMMatrixReadOnly(getComputedStyle(closing).transform).m41,
        })
      }
      afterFrame(sample)
    }
    window.__siblingClose.left = sibling.getBoundingClientRect().left
    afterFrame(sample)
  })
  await page.keyboard.press("Escape")
  await page.waitForFunction(() => window.__siblingClose?.done)
  const closed = await page.evaluate(() => window.__siblingClose)
  assert(closed.frames.length > 3, `close ${width}: sampled the retract`)
  assert(closed.frames.every((frame) => Math.abs(frame.siblingLeft - closed.left) <= 0.5), `close ${width}: the sibling stays in place`)
  assert(closed.frames.some((frame) => Math.abs(frame.cardShift) > 20), `close ${width}: the closing card is pulled back in`)
  await page.close()
  console.log(`PASS close keeps sibling ${width}`)
}

// The rule the clicked row sat under belongs to the row above, and the open
// hides it (the bar's top rule takes that seam). It leaves with the pushed row
// instead of vanishing on the click frame, and the close carries it back in.
async function checkRuleAboveTravels() {
  const page = await open(1280, 900)
  const card = page.locator('[data-project-card][data-index="4"]')
  await card.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    window.scrollTo({ top: window.scrollY + rect.top - 260, behavior: "instant" })
  })
  await page.waitForTimeout(400)
  // The rule's height above the card's picture. The click glides the card to
  // the middle before the push, so positions move; this distance does not.
  const ruleAboveRest = await card.evaluate((element) => {
    const previous = element.closest(".project-row").previousElementSibling
    const style = getComputedStyle(previous, "::after")
    if (style.display === "none" || Number(style.opacity) <= 0) return null
    const ruleTop = previous.getBoundingClientRect().bottom - (parseFloat(style.bottom) || 0) - (parseFloat(style.height) || 1)
    return element.querySelector(".project-media").getBoundingClientRect().top - ruleTop
  })
  assert(Number.isFinite(ruleAboveRest), "rule above: the row above draws a visible rule at rest")
  const pushed = await card.evaluate((element) => new Promise((resolve) => {
    const afterFrame = (callback) => requestAnimationFrame(() => setTimeout(callback, 0))
    const started = performance.now()
    const sample = () => {
      const copy = document.querySelector(".project-preview-source-layer:not(.project-preview-source-lines)")
      const copyCard = [...(copy?.querySelectorAll(".project-card") || [])]
        .find((node) => node.getAttribute("aria-label") === element.getAttribute("aria-label"))
      const line = document.querySelector('.project-bar-seams > [data-seam="list-upper"]')
      if (document.querySelector("[data-project-bar-push]") && copyCard && line) {
        const mediaTop = copyCard.querySelector(".project-media").getBoundingClientRect().top
        resolve([mediaTop - line.getBoundingClientRect().top])
        return
      }
      if (performance.now() - started > 4000) resolve([])
      else afterFrame(sample)
    }
    element.click()
    afterFrame(sample)
  }))
  assert(pushed.some((gap) => Math.abs(gap - ruleAboveRest) <= 1), "rule above: it leaves with the pushed row")
  await page.waitForFunction(() =>
    document.querySelector('[data-project-card][data-index="4"]')?.getAttribute("data-project-preview-ready") === "true")
  await settlePreview(page)
  await page.waitForTimeout(200)
  const carried = page.evaluate(() => new Promise((resolve) => {
    const afterFrame = (callback) => requestAnimationFrame(() => setTimeout(callback, 0))
    const started = performance.now()
    const sample = () => {
      const line = document.querySelector('.project-bar-seams > [data-seam="list-upper"]')
      if (line) { resolve([line.getBoundingClientRect().top]); return }
      if (performance.now() - started > 3000) resolve([])
      else afterFrame(sample)
    }
    afterFrame(sample)
  }))
  await page.keyboard.press("Escape")
  const returned = await carried
  await settlePreview(page)
  // The close does not scroll, so the carried copy lands on the live rule.
  const landed = await card.evaluate((element) => {
    const previous = element.closest(".project-row").previousElementSibling
    const style = getComputedStyle(previous, "::after")
    return {
      ruleTop: previous.getBoundingClientRect().bottom - (parseFloat(style.bottom) || 0) - (parseFloat(style.height) || 1),
      carriedLeft: document.querySelectorAll(".project-bar-seams").length,
      held: previous.hasAttribute("data-project-bar-seam"),
    }
  })
  assert(returned.some((top) => Math.abs(top - landed.ruleTop) <= 1), "rule above: the close carries it back in")
  assert.equal(landed.carriedLeft, 0, "rule above: the carried copy is gone once the row lands")
  assert.equal(landed.held, false, "rule above: the live rule shows again once the row lands")
  await page.close()
  console.log("PASS rule above travels with the row")
}

// Where cards stack in one column (<= 980px, or portrait) the open bar is a
// stack that pins by itself and folds into the mini bar with the scroll
// (stacked-project-bar.js). Every step of the way: the bar stays under the
// header, its height is what the scroll leaves of it, one to one, the next
// card stays welded to its edge, and no part of it moves further than the
// scroll explains, unless the bar has turned to its next arrangement between the
// two steps (audit:scroll-fold looks after those). The way back retraces the way
// down, and the bar at rest carries nothing of the fold.
async function checkStackedFold(width, height, slug) {
  const label = `stack ${width}x${height} ${slug}`
  const page = await open(width, height)
  const index = await page.evaluate((name) =>
    [...document.querySelectorAll("[data-project-card]")]
      .find((card) => card.getAttribute("href")?.replace(/\/$/, "").endsWith(`/${name}`))?.dataset.index, slug)
  assert(index, `${label}: the card is in the catalogue`)
  await page.evaluate(() => {
    // The type sets its own pace; this audit is about the bar.
    Object.defineProperty(window, "__redTypewriter", { configurable: true, get: () => ({ retype: () => false }), set() {} })
  })
  const card = await openPreviewFully(page, index)
  const { rest, compact, down, up, next } = await card.evaluate(async (element) => {
    const STEP = 16
    // Each step is read after the frame that answers its scroll.
    const frames = async (count) => {
      for (let i = 0; i < count; i += 1) await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
    }
    // The inside of the bar follows a beat behind (scroll-fold.js). How far a
    // step takes it is read once it is there: on a busy machine a late frame
    // otherwise makes up for the one before.
    const go = async (top) => {
      window.scrollTo({ top, behavior: "instant" })
      await frames(3)
      const where = () => [...element.querySelectorAll(".project-media > img, .project-preview-meta-subtitle")]
        .map((node) => node.getClientRects()[0]?.top.toFixed(1)).join() + arrangement(true)
      for (let i = 0, same = 0, last = ""; i < 120 && same < 3; i += 1) {
        const now = where()
        same = now === last ? same + 1 : 0
        last = now
        await frames(1)
      }
    }
    // Where the bar gets too small it turns to the next arrangement of its parts,
    // on a clock of its own (scroll-fold.js): the summary goes, then the picture.
    const arrangement = (exactly = false) => [".project-preview-summary", ".project-media"]
      .map((selector) => element.querySelector(selector)?.style.clipPath || "")
      .map((clip) => exactly ? clip : String(Boolean(clip))).join()
    // Painted boxes: getBoundingClientRect answers from the site's own cache.
    const box = (node) => {
      const rect = node?.getClientRects()[0]
      return rect ? { x: rect.left, y: rect.top, w: rect.width, h: rect.height } : null
    }
    const part = (selector) => {
      const node = element.querySelector(selector)
      if (!node) return null
      const style = getComputedStyle(node)
      if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) < 0.01) return null
      return box(node)
    }
    const following = element.nextElementSibling ||
      element.closest(".project-row").nextElementSibling?.querySelector("[data-project-card]") || null
    const read = () => ({
      card: box(element),
      picture: part(".project-media > img"),
      title: part(".project-preview-head h2:not(.has-project-logo)"),
      subtitle: part(".project-preview-meta-subtitle"),
      date: part(".project-preview-meta-date"),
      arrangement: arrangement(),
      next: following ? box(following).y + parseFloat(getComputedStyle(following).paddingTop) : null,
    })
    const header = () => box(document.querySelector(".site-header"))
    // The header has its folded height from here on.
    await go(Math.max(0, scrollY + box(element).y - header().h + 40))
    await frames(20)
    const seam = () => parseFloat(getComputedStyle(document.body).getPropertyValue("--project-preview-sticky-top")) || header().y + header().h
    await go(scrollY + box(element).y - seam() - 40)
    const pin = scrollY + box(element).y - seam()
    const rest = read()
    const compact = innerWidth < 560 ? 76 : innerWidth < 980 ? 84 : 92
    const travel = rest.card.h - compact
    const down = []
    const up = []
    for (let at = -32; at <= travel + 48; at += STEP) {
      await go(pin + at)
      down.push({ at: scrollY - pin, seam: seam(), ...read() })
    }
    for (let at = travel + 48 - ((travel + 80) % STEP); at >= -32; at -= STEP) {
      await go(pin + at)
      up.push({ at: scrollY - pin, seam: seam(), ...read() })
    }
    await frames(30)
    return { rest, compact, down, up, next: Boolean(following) }
  })

  const near = (a, b, slack = 1.25) => Math.abs(a - b) <= slack
  for (const [way, steps] of [["down", down], ["up", up]]) {
    for (const [order, step] of steps.entries()) {
      const at = `${label}: ${way} ${step.at.toFixed(0)}px`
      const height = Math.max(compact, rest.card.h - Math.max(0, step.at))
      assert(near(step.card.h, height), `${at}: the height is what the scroll leaves (${step.card.h} for ${height})`)
      if (step.at > 1) assert(near(step.card.y, step.seam), `${at}: the bar stays under the header`)
      if (next && step.at > 1 && step.at < rest.card.h - compact) {
        const gap = (state) => state.next - state.card.y - state.card.h
        assert(near(gap(step), gap(rest), 1.5), `${at}: the next card stays at the bar's edge`)
      }
      const last = steps[order - 1]
      if (!last) continue
      const moved = Math.abs(step.at - last.at) * 1.35 + 4
      for (const name of ["picture", "title", "subtitle", "date"]) {
        const a = last[name]
        const b = step[name]
        if (!a && !b) continue
        const left = a && b ? null : (a || b)
        assert(!left || left.w * left.h < 60, `${at}: the ${name} does not ${a ? "vanish" : "appear"} in one step`)
        if (left || last.arrangement !== step.arrangement) continue
        const far = Math.max(Math.abs(b.y - a.y), Math.abs(b.y + b.h - a.y - a.h))
        assert(far <= moved, `${at}: the ${name} moves with the scroll (${far.toFixed(1)}px in a ${Math.abs(step.at - last.at).toFixed(0)}px step)`)
      }
    }
  }
  const landed = up.at(-1)
  for (const name of ["picture", "title", "subtitle", "date"]) {
    if (!rest[name]) continue
    for (const side of ["x", "w", "h"]) assert(near(landed[name][side], rest[name][side], 0.75), `${label}: the ${name} is back at rest (${side})`)
    assert(near(landed[name].y - landed.card.y, rest[name].y - rest.card.y, 0.75), `${label}: the ${name} is back at rest (y)`)
  }
  assert.equal(
    await card.locator(".project-media, .project-preview-head h2, .project-preview-logo, .project-preview-meta-subtitle, .project-preview-meta-date, .project-preview-summary").evaluateAll((nodes) => nodes
      .flatMap((node) => ["transform", "clipPath", "display", "width", "height"].filter((name) => node.style[name]).map((name) => `${node.className || node.tagName}: ${name}`)).join(", ")),
    "",
    `${label}: nothing of the fold is left on the bar at rest`,
  )

  // The article opens under the folded bar, which is the same bar.
  await page.evaluate(() => window.scrollBy({ top: 120, behavior: "instant" }))
  await page.waitForTimeout(150)
  await card.evaluate((element) => element.click())
  await page.waitForFunction(() => document.querySelector(".project-detail-drawer")?.dataset.drawerState === "settled")
  await page.waitForTimeout(700)
  const weld = await card.evaluate(async (element) => {
    const frames = async (count) => {
      for (let i = 0; i < count; i += 1) await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
    }
    const box = (node) => node.getClientRects()[0]
    const drawer = document.querySelector(".project-detail-drawer")
    const samples = []
    const start = scrollY
    for (let at = 0; at <= 640; at += 40) {
      window.scrollTo({ top: start + at, behavior: "instant" })
      await frames(3)
      samples.push({ at, height: box(element).height, gap: box(drawer).top - box(element).bottom })
    }
    return samples
  })
  const folding = weld.filter((step) => step.height > compact + 1)
  assert(folding.length > 2 && folding.every((step) => Math.abs(step.gap) <= 1.5), `${label}: the article stays welded to the folding bar`)
  assert(near(weld.at(-1).height, compact), `${label}: the article's bar folds to the same mini bar`)
  await page.close()
  console.log(`PASS ${label}`)
}

// A bar that stands against the site header (the first one at the page top, or
// any bar the page has been scrolled to) leaves like every other: its edge
// travels back across the window. Once a rule for that seam held its clip
// still, and it stood there until it was taken away (20 Dec 2026).
async function checkPinnedClose(width, height, index, { past = null } = {}) {
  const label = `close at the header ${width}x${height} card ${index}${past === null ? "" : ` scrolled ${past}`}`
  const page = await open(width, height)
  const card = await openPreviewFully(page, index)
  if (past !== null) {
    await card.evaluate((element, extra) => {
      const header = document.querySelector(".header-rule").getClientRects()[0].bottom
      window.scrollBy({ top: element.getClientRects()[0].top - header + extra, behavior: "instant" })
    }, past)
  } else await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }))
  await page.waitForTimeout(500)
  const gap = await card.evaluate((element) => element.getClientRects()[0].top - document.querySelector(".header-rule").getClientRects()[0].bottom)
  assert(Math.abs(gap) <= 1, `${label}: the bar stands on the header's edge (${gap})`)
  await page.evaluate(() => {
    const afterFrame = (callback) => requestAnimationFrame(() => setTimeout(callback, 0))
    const close = window.__pinnedClose = { shares: [], done: false }
    const sample = () => {
      const ghost = document.querySelector(".project-preview-exit-ghost")
      if (!ghost && close.shares.length) { close.done = true; return }
      if (ghost) {
        const [top, right = top, bottom = top, left = right] = (getComputedStyle(ghost).clipPath.match(/inset\(([^)]*)\)/)?.[1] || "0").split(/\s+/).map((value) => parseFloat(value) || 0)
        close.shares.push(Math.max(left, right) / ghost.getBoundingClientRect().width)
      }
      afterFrame(sample)
    }
    afterFrame(sample)
  })
  await page.keyboard.press("Escape")
  await page.waitForFunction(() => window.__pinnedClose?.done)
  const { shares } = await page.evaluate(() => window.__pinnedClose)
  assert(shares.length > 5, `${label}: sampled the motion`)
  assert(shares.every((share, at) => !at || share >= shares[at - 1] - 0.001), `${label}: the edge only retreats`)
  assert(shares.filter((share) => share > 0.05 && share < 0.95).length >= 3, `${label}: the edge travels across the window (${shares.map((share) => share.toFixed(2)).join(" ")})`)
  assert(shares.at(-1) > 0.9, `${label}: it ends where it came from`)
  await page.close()
  console.log(`PASS ${label}`)
}

// The lines of type that come up one by one, and the snapshot that leaves, set
// every line where the bar does at rest. The snapshot stands outside the
// catalogue, out of reach of its rules, so whatever is not copied shows here: a
// name in two lines, a date on a line of its own.
async function checkSnapshotType(width, height) {
  const page = await open(width, height)
  const count = await page.locator("[data-project-card]").count()
  const off = []
  for (let index = 0; index < count; index += 1) {
    off.push(...await page.evaluate(async (at) => {
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
      const card = document.querySelector(`[data-project-card][data-index="${at}"]`)
      const slug = (card.getAttribute("href") || "").replace(/\/$/, "").split("/").pop()
      window.scrollTo({ top: Math.max(0, scrollY + card.getClientRects()[0].top - 180), behavior: "instant" })
      await wait(150)
      const lines = (root) => ["h2:not(.has-project-logo)", ".project-preview-meta-subtitle", ".project-preview-meta-date", ".project-preview-summary"].map((name) => {
        const element = root.querySelector(`.project-preview-copy ${name}`)
        if (!element) return []
        // The letters only: a line that comes up by itself is an element, too.
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
        const range = document.createRange()
        const found = []
        while (walker.nextNode()) {
          range.selectNodeContents(walker.currentNode)
          found.push(...range.getClientRects())
        }
        return found.filter((line) => line.width > 1).map((line) => [line.left, line.top, line.width])
      })
      const compare = (what, live, copy) => live.flatMap((block, part) => block.length !== copy[part].length
        ? [`${slug} ${what}: part ${part} has ${copy[part].length} lines, not ${block.length}`]
        : block.flatMap((line, number) => line.some((value, side) => Math.abs(value - copy[part][number][side]) > 1.5) ? [`${slug} ${what}: part ${part}, line ${number} ${line.map(Math.round)} -> ${copy[part][number].map(Math.round)}`] : []))
      card.click()
      let coming = null
      for (let t = 0; t < 600; t += 1) {
        await frame()
        if (card.getAttribute("data-project-bar-push") === "print" && card.querySelector(".project-bar-line")) coming = lines(card)
        if (card.getAttribute("data-project-preview-ready") === "true" && !document.documentElement.dataset.projectPreviewTransition) break
      }
      await wait(4200)
      const live = lines(card)
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }))
      let ghost = null
      for (let t = 0; t < 30 && !ghost; t += 1) {
        await frame()
        ghost = document.querySelector(".project-preview-exit-ghost")
      }
      const leaving = lines(ghost)
      for (let t = 0; t < 80 && document.querySelector(".is-project-preview, .project-preview-exit-ghost"); t += 1) await wait(50)
      return [...compare("coming", live, coming), ...compare("leaving", live, leaving)]
    }, index))
  }
  assert.deepEqual(off, [], `${width}: the snapshots' type`)
  await page.close()
  console.log(`PASS the type that comes up and that leaves, ${count} bars ${width}x${height}`)
}

// An article comes out as one sheet (project-drawer-motion.js): the window is
// the way it goes, not its own length, and what stands under the bar keeps its
// distance to the sheet's edge, up to and over the frame it lands in.
async function checkDrawerSheet(width, height, slug, { mini = false } = {}) {
  const label = `drawer ${width}x${height} ${slug}${mini ? " from the mini bar" : ""}`
  const page = await open(width, height)
  const index = await page.evaluate((name) => [...document.querySelectorAll("[data-project-card]")]
    .find((card) => (card.getAttribute("href") || "").replace(/\/$/, "").endsWith(`/${name}`))?.dataset.index, slug)
  const card = await openPreviewFully(page, index)
  if (mini) {
    await card.evaluate((element) => {
      const rect = element.getClientRects()[0]
      window.scrollBy({ top: rect.top - document.querySelector(".header-rule").getClientRects()[0].bottom + rect.height, behavior: "instant" })
    })
  }
  await page.waitForTimeout(600)
  const film = await card.evaluate((element) => new Promise((resolve) => {
    const frames = []
    let clock = null
    let landed = 0
    const row = element.closest(".project-row")
    const below = () => {
      for (const from of [element, row]) {
        for (let node = from.nextElementSibling; node; node = node.nextElementSibling) {
          if (node.matches(".project-detail-drawer, .project-detail-sticky-tail")) continue
          const rect = node.getClientRects()[0]
          if (rect?.height > 0) return rect.top
        }
      }
      return NaN
    }
    const look = () => {
      const drawer = document.querySelector(".project-detail-drawer")
      const edge = drawer?.querySelector(".project-detail-drawer-edge")?.getClientRects()[0]
      const settled = drawer?.dataset.drawerState === "settled"
      if (edge && !clock) clock = document.getAnimations().map((animation) => animation.effect).find((effect) => effect?.target?.matches?.(".project-detail-drawer-edge"))?.getTiming().duration
      if (edge || settled) frames.push({ bar: element.getClientRects()[0].bottom, edge: edge ? edge.bottom : drawer.getClientRects()[0].bottom, below: below(), settled })
      if (settled) landed += 1
      if (landed < 4) requestAnimationFrame(() => setTimeout(look, 0))
      else resolve({ clock, frames, height: window.innerHeight })
    }
    element.click()
    requestAnimationFrame(() => setTimeout(look, 0))
  }))
  const moving = film.frames.filter((frame) => !frame.settled)
  assert(moving.length > 8, `${label}: sampled the motion`)
  const inside = moving.filter((frame) => frame.edge > frame.bar + 2 && frame.edge < film.height)
  assert(inside.length >= 3, `${label}: the sheet's edge is seen on its way (${inside.length} frames)`)
  for (const frame of moving) if (frame.below < film.height) assert(Math.abs(frame.below - frame.edge) <= 24, `${label}: what is below goes with the edge (${frame.below} at ${frame.edge})`)
  for (const [at, frame] of moving.entries()) if (at) assert(frame.edge >= moving[at - 1].edge - 1.5, `${label}: the edge only goes down`)
  const last = moving.at(-1)
  const first = film.frames.find((frame) => frame.settled)
  assert(Math.abs(first.bar - last.bar) <= 2.5, `${label}: the bar lands where it stands (${last.bar} -> ${first.bar})`)
  if (first.below < film.height) assert(Math.abs(first.below - last.below) <= 8, `${label}: nothing jumps as it lands (${last.below} -> ${first.below})`)
  await page.close()
  console.log(`PASS ${label}`)
  return film.clock
}

// The bar and the row it takes the place of stand on one line, above and below,
// in every painted frame between the click and the landing, and on the way back,
// however far the page is scrolled and whether or not it is still moving (Red,
// 22 Dec 2026). Where cards stack, the bar is taller than its card: there its
// lower edge goes with the cards below.
// `past`: how much of the row is under the site header at the click. `wheel`:
// how the page is moving: "nudge" ends the glide to the card with one pixel,
// "run" is a wheel still turning at the click, "on" scrolls while it moves.
async function installEdgeLog(page) {
  await page.evaluate(() => {
    const stacked = matchMedia("(max-width: 980px), (orientation: portrait)").matches
    const box = (node) => {
      const rect = node?.getClientRects()[0]
      return rect?.height ? { top: rect.top, bottom: rect.bottom } : null
    }
    const painted = (node) => {
      const rect = box(node)
      if (!rect) return null
      const values = (/inset\(([^)]*)\)/.exec(getComputedStyle(node).clipPath)?.[1] || "0").trim().split(/\s+/).map((value) => Number.parseFloat(value) || 0)
      return { top: rect.top + Math.max(0, values[0]), bottom: rect.bottom - (values.length > 2 ? values[2] : Math.max(0, values[0])) }
    }
    const after = (card) => {
      let next = stacked ? card.nextElementSibling : null
      while (next && !next.matches("[data-project-card]")) next = next.nextElementSibling
      return next || card.closest(".project-row").nextElementSibling
    }
    const log = window.__edgeLog = []
    let last = null
    const read = () => {
      const phase = document.documentElement.dataset.projectPreviewTransition || ""
      const header = document.querySelector(".site-header").getClientRects()[0].bottom
      const live = document.querySelector("[data-project-card].is-project-preview")
      if (live) last = live
      let bar = null
      let row = null
      if (phase === "expanding" && document.querySelector(".project-preview-source-layer")) {
        bar = painted(live)
        const copy = document.querySelector(".project-preview-source-layer:not(.project-preview-source-lines)")
        row = stacked ? bar && { top: bar.top, bottom: box(after(live)).top } : box(copy)
      } else if (phase === "exiting" && last) {
        bar = painted(document.querySelector(".project-preview-exit-ghost"))
        const slab = painted(document.querySelector(".project-preview-exit-slab"))
        if (bar && slab && slab.bottom > header) bar = { top: Math.min(bar.top, slab.top), bottom: Math.max(bar.bottom, slab.bottom) }
        row = stacked ? null : box(last.closest(".project-row"))
      }
      // What was folded away lies under the site header, never over it.
      const depth = (node) => node ? Number(getComputedStyle(node).zIndex) || 0 : 0
      const over = [".project-preview-exit-ghost", ".project-preview-exit-slab", ".project-bar-seams", ".project-preview-source-layer"]
        .some((name) => depth(document.querySelector(name)) >= depth(document.querySelector(".site-header")))
      // And it is paper as long as it lies there: the header is glass.
      const ground = document.querySelector(".project-preview-exit-slab") || document.querySelector(".project-preview-exit-ghost")
      const tint = ground ? Math.max(0, header - ground.getClientRects()[0].top) - parseFloat(getComputedStyle(ground).backgroundSize.split(" ")[1]) : 0
      log.push({ phase, header, page: scrollY, bar, row, over, tint, mini: Boolean(document.querySelector(".project-preview-exit-slab")) })
    }
    // Sizes are observed after every frame callback has run and before the
    // paint; an observer made in this frame is asked after the page's own.
    const probe = document.body.appendChild(Object.assign(document.createElement("i"), { style: "position:fixed;left:0;top:0;width:1px;height:1px;visibility:hidden;contain:strict" }))
    const frame = () => {
      const observer = new ResizeObserver(() => { observer.disconnect(); read() })
      observer.observe(probe)
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
}

function assertOneLine(frames, label) {
  assert(frames.length > 5, `${label}: sampled the motion (${frames.length} frames)`)
  for (const [at, { header, bar, row, over, tint, mini }] of frames.entries()) {
    assert(!over, `${label}, frame ${at}: the bar lies over the site header`)
    assert(tint <= 2, `${label}, frame ${at}: ${tint.toFixed(1)}px of the leaving bar's ground show through the site header`)
    const off = (side) => Math.max(bar[side], header) - Math.max(row[side], header)
    assert(Math.abs(off("top")) <= 1.5, `${label}, frame ${at}: the upper edges are ${off("top").toFixed(1)}px apart`)
    // The mini bar is no shorter than it is; its row may end above that.
    const low = mini ? Math.min(0, off("bottom")) : off("bottom")
    assert(Math.abs(low) <= 1.5, `${label}, frame ${at}: the lower edges are ${low.toFixed(1)}px apart`)
  }
}

async function checkEdges(engine, width, height, slug, { past = 0, wheel = "", fold = 0 } = {}) {
  const label = `edges ${engine} ${width}x${height} ${slug}, ${past}px under the header${wheel ? `, ${wheel}` : ""}, closed at ${fold}px`
  const page = await open(width, height, { engine })
  const card = page.locator(`[data-project-card][href*="${slug}"]`).first()
  await card.evaluate(async (element, under) => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    const stacked = matchMedia("(max-width: 980px), (orientation: portrait)").matches
    const unit = stacked ? element : element.closest(".project-row")
    for (let turn = 0; turn < 12; turn += 1) {
      const off = unit.getClientRects()[0].top - document.querySelector(".site-header").getClientRects()[0].bottom + under
      if (Math.abs(off) < 0.6) break
      window.scrollBy({ top: off, behavior: "instant" })
      await wait(60)
    }
    await wait(300)
  }, past)
  await installEdgeLog(page)
  const at = await card.evaluate((element) => {
    const rect = element.getClientRects()[0]
    const top = Math.max(rect.top, document.querySelector(".site-header").getClientRects()[0].bottom)
    return { x: rect.left + rect.width / 2, y: (top + Math.min(rect.bottom, innerHeight)) / 2 }
  })
  const turn = async (steps, by) => { for (let i = 0; i < steps; i += 1) { await page.mouse.wheel(0, by); await page.waitForTimeout(30) } }
  await page.mouse.move(at.x, at.y)
  if (wheel === "run") await page.mouse.wheel(0, 8)
  await page.mouse.click(at.x, at.y)
  if (wheel === "nudge") { await page.waitForTimeout(90); await page.mouse.wheel(0, 1) }
  if (wheel === "run") await turn(7, 9)
  if (wheel === "on") {
    await page.waitForFunction(() => document.documentElement.dataset.projectPreviewTransition === "expanding")
    await turn(8, 20)
  }
  const ready = () => page.waitForFunction(() => document.querySelector(".is-project-preview")?.getAttribute("data-project-preview-ready") === "true" && !document.documentElement.dataset.projectPreviewTransition)
  await ready()
  const opened = await page.evaluate(() => window.__edgeLog.splice(0))
  assertOneLine(opened.filter((frame) => frame.phase === "expanding" && frame.bar && frame.row), `${label}: opening`)

  await page.evaluate(async (by) => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    const bar = document.querySelector(".is-project-preview")
    for (let turn = 0; turn < 8; turn += 1) {
      const off = bar.getClientRects()[0].top - document.querySelector(".site-header").getClientRects()[0].bottom
      if (Math.abs(off) < 0.6) break
      window.scrollBy({ top: off, behavior: "instant" })
      await wait(60)
    }
    window.scrollBy({ top: by, behavior: "instant" })
    await wait(600)
    window.__edgeLog.splice(0)
  }, fold)
  await page.keyboard.press("Escape")
  if (wheel) await turn(6, wheel === "on" ? -20 : 20)
  await page.waitForFunction(() => !document.querySelector(".is-project-preview, .project-preview-exit-ghost"))
  const closed = await page.evaluate(() => window.__edgeLog.splice(0))
  if (width > 980 && width > height) assertOneLine(closed.filter((frame) => frame.phase === "exiting" && frame.bar && frame.row), `${label}: closing`)
  else assert(closed.every((frame) => !frame.over && frame.tint <= 2), `${label}: closing: the bar lies under the site header, unseen`)
  await page.close()
  console.log(`PASS ${label}`)
}

// One seam, one line (Red, 22 Dec 2026). The bar's own rule and the list's lie
// on one height wherever they meet, and never one beside the other: two of them
// a pixel apart read as a thick line with a step in it.
async function checkOneLineAtTheSeams(engine, width, height, slug) {
  const label = `one line at each seam ${engine} ${width}x${height} ${slug}`
  const page = await open(width, height, { engine })
  const card = page.locator(`[data-project-card][href*="${slug}"]`).first()
  await card.evaluate(async (element) => {
    for (let turn = 0; turn < 6; turn += 1) {
      const header = document.querySelector(".site-header").getClientRects()[0].bottom
      const rect = element.getClientRects()[0]
      window.scrollBy({ top: rect.top + rect.height / 2 - header - (innerHeight - header) / 2, behavior: "instant" })
      await new Promise((resolve) => setTimeout(resolve, 60))
    }
  })
  await page.waitForTimeout(300)
  await page.evaluate(() => {
    const log = window.__seamLog = []
    const read = () => {
      const bar = document.querySelector(".project-preview-exit-ghost, [data-project-bar-push]")
      if (!document.documentElement.dataset.projectPreviewTransition || !bar) return
      const lines = []
      const add = (what, left, top, width, height) => {
        if (width > 0.5 && height > 0 && height <= 3) lines.push({ what, left, right: left + width, top: Math.round(top * devicePixelRatio) / devicePixelRatio })
      }
      for (const element of document.querySelectorAll(".catalog .project-row, .catalog .project-card, .project-preview-exit-ghost")) {
        for (const pseudo of ["::before", "::after"]) {
          const style = getComputedStyle(element, pseudo)
          if (style.content === "none" || style.display === "none" || style.visibility === "hidden" || !(Number(style.opacity) > 0)) continue
          const rect = element.getClientRects()[0]
          const thick = Number.parseFloat(style.height)
          if (!rect || !(thick > 0 && thick <= 3)) continue
          const long = Number.parseFloat(style.width)
          const scale = Number.parseFloat(/matrix\(([^,]+)/.exec(style.transform)?.[1] ?? 1)
          add(`${element.className.split(" ")[0]}${pseudo}`, rect.left + long * (1 - scale) / 2, pseudo === "::after" ? rect.bottom - thick : rect.top + (Number.parseFloat(style.top) || 0), long * scale, thick)
        }
      }
      for (const line of document.querySelectorAll(".project-bar-seams > span")) {
        const rect = line.getClientRects()[0]
        if (rect) add(line.dataset.seam, rect.left, rect.top, rect.width, rect.height)
      }
      const rect = bar.getClientRects()[0]
      const clip = (/inset\(([^)]*)\)/.exec(getComputedStyle(bar).clipPath)?.[1] || "0").split(/\s+/).map((value) => Number.parseFloat(value) || 0)
      log.push({ ends: [rect.top + Math.max(0, clip[0]), rect.bottom - Math.max(0, clip.length > 2 ? clip[2] : clip[0])], lines })
    }
    const probe = document.body.appendChild(Object.assign(document.createElement("i"), { style: "position:fixed;left:0;top:0;width:1px;height:1px;visibility:hidden;contain:strict" }))
    const frame = () => {
      const observer = new ResizeObserver(() => { observer.disconnect(); read() })
      observer.observe(probe)
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  await card.evaluate((element) => element.click())
  await page.waitForFunction(() => document.querySelector(".is-project-preview")?.getAttribute("data-project-preview-ready") === "true")
  const coming = await page.evaluate(() => window.__seamLog.splice(0))
  await page.keyboard.press("Escape")
  await page.waitForFunction(() => !document.querySelector(".is-project-preview, .project-preview-exit-ghost"))
  const leaving = await page.evaluate(() => window.__seamLog.splice(0))
  for (const [way, frames] of [["opening", coming], ["closing", leaving]]) {
    assert(frames.length > 5, `${label}: sampled the ${way} (${frames.length} frames)`)
    let met = 0
    for (const [at, { ends, lines }] of frames.entries()) {
      for (const end of ends) {
        const near = lines.filter((line) => Math.abs(line.top - end) <= 4)
        if (near.length > 1) met += 1
        for (const line of near) assert.equal(line.top, near[0].top, `${label}: ${way}, frame ${at}: ${line.what} at ${line.top}, ${near[0].what} at ${near[0].top}`)
      }
    }
    assert(met > 0, `${label}: ${way}: the bar's rule and the list's were seen together`)
  }
  await page.close()
  console.log(`PASS ${label}`)
}

// The cards beside an open project turn to dots over their picture, and come
// back from them, dot by dot: how much of a card's picture shows never changes
// much from one frame to the next. It used to go in one, for blank paper.
async function checkNeighboursGiveWay() {
  const page = await open(1440, 1100)
  const card = page.locator('[data-project-card][href*="/analog-game"]').first()
  await card.evaluate((element) => window.scrollTo({ top: scrollY + element.getClientRects()[0].top - 300, behavior: "instant" }))
  await page.waitForTimeout(500)
  const read = () => page.evaluate(() => window.__plate.splice(0))
  await page.evaluate(() => {
    const neighbour = document.querySelector('[data-project-card][href*="/curtain"]')
    const log = window.__plate = []
    const seen = (node) => {
      if (!node) return false
      const style = getComputedStyle(node)
      return style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) > 0.01
    }
    const frame = () => {
      setTimeout(() => {
        const picture = seen(neighbour.querySelector(".project-media > img"))
        const dots = [".dither-preview-canvas", ".dither-reveal-canvas", ".dither-resize-snow-canvas"].some((name) => seen(neighbour.querySelector(name)))
        const plate = neighbour.querySelector(".binary-pixel-handoff-canvas")
        let laid = 0
        if (seen(plate)) {
          const pixels = plate.getContext("2d").getImageData(0, 0, plate.width, plate.height).data
          for (let at = 3; at < pixels.length; at += 4) laid += pixels[at]
          laid /= pixels.length / 4 * 255
        }
        log.push(picture && !dots ? 1 - laid : 0)
      }, 0)
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  const smooth = (shares, label) => {
    assert(shares.some((share) => share > 0.95) && shares.some((share) => share < 0.05), `${label}: seen from end to end`)
    assert(shares.filter((share) => share > 0.1 && share < 0.9).length >= 4, `${label}: sampled on the way`)
    for (const [at, share] of shares.entries()) if (at) assert(Math.abs(share - shares[at - 1]) <= 0.4, `${label}, frame ${at}: ${Math.round(Math.abs(share - shares[at - 1]) * 100)}% of the picture changes at once`)
  }
  await card.evaluate((element) => element.click())
  await page.waitForFunction(() => document.querySelector(".is-project-preview")?.getAttribute("data-project-preview-ready") === "true")
  await page.waitForTimeout(500)
  smooth(await read(), "opening: the card beside it")
  await page.keyboard.press("Escape")
  await page.waitForTimeout(1100)
  smooth(await read(), "closing: the card beside it")
  await page.close()
  console.log("PASS the cards beside an open project give way dot by dot")
}

// The dots of a card lie on its picture. Five covers are drawn smaller than
// their box and stand at its top or bottom; their dots were laid 24px off, so
// the picture dropped when the pointer brought its colours back. The dots are
// compared with the picture as the browser places it: how far would the dots
// have to be moved to fit it best?
async function checkDotsLieOnThePicture(engine, width, height) {
  const page = await open(width, height, { engine })
  const measure = () => page.evaluate(() => {
    const laid = {}
    for (const card of document.querySelectorAll(".project-card.is-filter-muted")) {
      const image = card.querySelector(".project-media > img")
      const dots = card.querySelector(".dither-preview-canvas[data-active='true']")
      const box = card.getClientRects()[0]
      if (!dots?.width || !image?.naturalWidth || box.bottom < 0 || box.top > innerHeight) continue
      const [w, h] = [image.offsetWidth, image.offsetHeight]
      const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h })
      const context = canvas.getContext("2d", { willReadFrequently: true })
      // Ink by row and by column, over a few pixels.
      const profiles = (draw) => {
        context.setTransform(1, 0, 0, 1, 0, 0)
        context.fillStyle = "#f8f7f5"
        context.fillRect(0, 0, w, h)
        draw()
        const pixels = context.getImageData(0, 0, w, h).data
        const rows = new Float64Array(h)
        const columns = new Float64Array(w)
        for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
          const at = (y * w + x) * 4
          const ink = 255 - (pixels[at] * 0.2126 + pixels[at + 1] * 0.7152 + pixels[at + 2] * 0.0722)
          rows[y] += ink / w
          columns[x] += ink / h
        }
        const soft = (line) => line.map((_, i) => { let sum = 0; for (let k = -6; k <= 6; k += 1) sum += line[Math.min(line.length - 1, Math.max(0, i + k))]; return sum / 13 })
        return [soft(columns), soft(rows)]
      }
      const style = getComputedStyle(image)
      const picture = profiles(() => {
        const fit = style.objectFit === "cover" ? Math.max : Math.min
        const scale = fit(w / image.naturalWidth, h / image.naturalHeight)
        const [px, py] = style.objectPosition.split(" ").map((part) => parseFloat(part) / 100)
        const [ox, oy] = style.transformOrigin.split(" ").map(parseFloat)
        context.translate(ox, oy)
        context.transform(...["a", "b", "c", "d", "e", "f"].map((key) => new DOMMatrix(style.transform)[key]))
        context.translate(-ox, -oy)
        context.drawImage(image, (w - image.naturalWidth * scale) * px, (h - image.naturalHeight * scale) * py, image.naturalWidth * scale, image.naturalHeight * scale)
        context.setTransform(1, 0, 0, 1, 0, 0)
      })
      const raster = profiles(() => context.drawImage(dots, 0, 0, w, h))
      laid[card.getAttribute("href")] = picture.map((line, axis) => {
        let best = { alike: -1, off: 0 }
        for (let off = -40; off <= 40; off += 1) {
          let [n, a, b, aa, bb, ab] = [0, 0, 0, 0, 0, 0]
          for (let i = 40; i < line.length - 40; i += 1) {
            const p = line[i]
            const q = raster[axis][i + off]
            n += 1; a += p; b += q; aa += p * p; bb += q * q; ab += p * q
          }
          const alike = (ab - a * b / n) / Math.sqrt(Math.max(1e-9, (aa - a * a / n) * (bb - b * b / n)))
          if (alike > best.alike) best = { alike, off }
        }
        return best
      })
    }
    return laid
  })
  // Each category leaves its own cards in colour: two of them show all as dots.
  const seen = {}
  for (const category of ["game", "graphic"]) {
    await page.evaluate((name) => document.querySelector(`[data-nav-category="${name}"]`).click(), category)
    await page.waitForTimeout(900)
    await page.waitForFunction(() => document.querySelector(".catalog[data-active-filter]") && !document.querySelector(".catalog[data-filter-phase]"))
    const bottom = await page.evaluate(() => document.querySelector(".catalog").getClientRects()[0].bottom + scrollY)
    for (let top = 0; top < bottom; top += height * 0.6) {
      await page.evaluate((at) => window.scrollTo({ top: at, behavior: "instant" }), top)
      await page.waitForTimeout(350)
      Object.assign(seen, await measure())
    }
  }
  const cards = await page.locator("[data-project-card]").count()
  assert.equal(Object.keys(seen).length, cards, `${engine} ${width}: every card seen as dots`)
  let judged = 0
  for (const [href, axes] of Object.entries(seen)) for (const [axis, { alike, off }] of axes.entries()) {
    if (alike < 0.7) continue // too pale to say
    judged += 1
    assert(Math.abs(off) <= 5, `${engine} ${width}, ${href}: the dots lie ${Math.abs(off)}px ${[["left of", "right of"], ["above", "below"]][axis][Number(off > 0)]} the picture`)
  }
  assert(judged >= cards * 1.5, `${engine} ${width}: enough cards compared (${judged} of ${Object.keys(seen).length * 2})`)
  await page.close()
  console.log(`PASS the dots lie on the picture ${engine} ${width}: ${Object.keys(seen).length} cards`)
}

// Safari answers every change of height above the reader by moving the page,
// and the bar's own height follows the page: once, a wheel tick in the first
// moments of an opening sent the page thousands of pixels down.
async function checkPageStaysWhereItIsScrolled(engine) {
  const page = await open(1211, 908, { engine })
  const card = page.locator("[data-project-card]").first()
  const at = await card.evaluate((element) => { const rect = element.getClientRects()[0]; return { x: rect.left + rect.width / 2, y: rect.top + 90 } })
  await page.mouse.move(at.x, at.y)
  await page.mouse.click(at.x, at.y)
  await page.waitForTimeout(40)
  for (let i = 0; i < 3; i += 1) { await page.mouse.wheel(0, 11); await page.waitForTimeout(30) }
  await page.waitForFunction(() => document.querySelector(".is-project-preview")?.getAttribute("data-project-preview-ready") === "true")
  await page.waitForTimeout(900)
  const y = await page.evaluate(() => scrollY)
  assert(Math.abs(y - 33) <= 2, `${engine}: 33px on the wheel while a project opens move the page 33px (${y})`)
  await page.close()
  console.log(`PASS the page stays where it is scrolled, ${engine}`)
}

// A slow line: the picture, and last the faces, come after the bar stands, on a
// project's own address and on a card pressed before its picture was there. In
// the end the bar is as tall as what stands in it, nothing is cut off, and over
// an article it stands right under the header. Without motion, when a project's
// address opens everything at once.
async function checkLateArrivals(engine, width, height, slugs) {
  if (engine === "webkit") safari ||= await webkit.launch({ headless: true })
  await Promise.all(slugs.flatMap((slug) => ["address", "home"].map(async (way) => {
    const name = `${engine} ${width} ${slug}, from ${way}`
    const page = await (engine === "webkit" ? safari : browser).newPage({ viewport: { width, height }, reducedMotion: "reduce" })
    page.on("pageerror", (error) => errors.push(`${name}: ${error.message}`))
    // The faces last: Safari sends no event when they have come.
    await page.route(/\.(woff2|jpe?g|png|webp|svg)(\?|$)/, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, route.request().url().includes(".woff2") ? 1500 : 700))
      await route.continue().catch(() => {})
    })
    await page.goto(new URL(way === "home" ? "/" : `/${slug}/`, origin).href, { waitUntil: "domcontentloaded" })
    if (way === "home") {
      await page.locator("[data-project-card]").first().waitFor({ state: "attached" })
      await page.evaluate((slug) => {
        const card = [...document.querySelectorAll("[data-project-card]")].find((item) => new URL(item.href).pathname.endsWith(`/${slug}/`))
        card.scrollIntoView({ block: "center", behavior: "instant" })
        card.click()
      }, slug)
    }
    await page.waitForSelector(way === "home" ? "[data-project-card].is-project-preview" : '.project-detail-drawer[data-drawer-state="settled"]')
    await page.waitForFunction(() => !document.documentElement.hasAttribute("data-project-preview-transition") &&
      [...document.querySelectorAll(".is-project-preview :is(.project-media > img, .project-preview-logo)")].every((image) => image.complete && image.naturalWidth))
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(900)
    const bar = await page.evaluate(() => {
      const card = document.querySelector("[data-project-card].is-project-preview")
      const rect = card.getBoundingClientRect()
      const lines = [...card.querySelectorAll(".project-preview-copy :is(h2, .project-preview-meta-subtitle, .project-preview-meta-date, .project-preview-summary)")]
        .filter((line) => getComputedStyle(line).visibility !== "hidden" && line.getBoundingClientRect().height > 2)
      const lowest = Math.max(...lines.map((line) => line.getBoundingClientRect().bottom))
      const held = [card.style.getPropertyValue("height"), card.style.getPropertyPriority("height")]
      card.style.setProperty("height", "auto", "important")
      const asked = card.getBoundingClientRect().height
      if (held[0]) card.style.setProperty("height", ...held)
      else card.style.removeProperty("height")
      const gap = rect.top - document.querySelector(".site-header").getBoundingClientRect().bottom
      return { height: rect.height, asked, cut: lowest - rect.bottom, gap }
    })
    if (way === "address") assert(Math.abs(bar.gap) <= 2, `${name}: ${bar.gap.toFixed(1)}px between the header and the bar`)
    // The page rests on whole pixels, which folds the bar by up to 1.5px; what is
    // looked for here is a line of type or more.
    assert(Math.abs(bar.height - bar.asked) <= 3, `${name}: ${bar.height.toFixed(1)}px tall, what is in it asks for ${bar.asked.toFixed(1)}px`)
    assert(bar.cut <= 0.5, `${name}: ${bar.cut.toFixed(1)}px of its type cut off`)
    await page.close()
  })))
  console.log(`PASS a bar whose picture and faces come late, ${engine} ${width}: ${slugs.length} projects`)
}

const groups = {
  async lines() {
    await Promise.all(["chromium", "webkit"].map(async (engine) => {
      // Cards one above the other: the first and the second of their row, whose
      // rules are drawn by different elements. And two columns.
      await checkOneLineAtTheSeams(engine, 390, 844, "/analog-game")
      await checkOneLineAtTheSeams(engine, 844, 1069, "/curtain")
      await checkOneLineAtTheSeams(engine, 1280, 900, "/analog-game")
    }))
  },
  async edges() {
    await Promise.all(["chromium", "webkit"].map(async (engine) => {
      await checkPageStaysWhereItIsScrolled(engine)
      await checkEdges(engine, 1440, 900, "/curtain", { past: 120, wheel: "nudge", fold: 150 })
      await checkEdges(engine, 1211, 908, "/serialdeminer", { wheel: "on", fold: 60 })
      await checkEdges(engine, 844, 1069, "/curtain", { past: 60, wheel: "run", fold: 300 })
    }))
    await checkEdges("chromium", 1440, 900, "/analog-game", { past: 60, wheel: "run", fold: 420 })
    await checkEdges("chromium", 390, 844, "/curtain", { past: 120, wheel: "on", fold: 0 })
    // A phone held sideways: there the bar is lower than its card.
    await checkEdges("chromium", 844, 390, "/analog-game", { past: 0, fold: 0 })
  },
  async drawer() {
    const clocks = []
    for (const [width, height] of [[1280, 900], [844, 1069], [430, 932]]) {
      for (const slug of ["frontrooms-3d", "to-be-chosen"]) clocks.push(await checkDrawerSheet(width, height, slug))
    }
    clocks.push(await checkDrawerSheet(1280, 900, "frontrooms-3d", { mini: true }))
    assert(clocks.every((clock) => clock > 0 && clock === clocks[0]), `every article comes out on the same clock (${clocks.join(" ")})`)
    console.log(`PASS one clock for the shortest and the longest article: ${clocks[0]} ms`)
  },
  async snapshot() {
    await Promise.all([[390, 844], [1280, 900]].map((size) => checkSnapshotType(...size)))
  },
  async close() {
    await checkPinnedClose(1280, 900, 0)
    await checkPinnedClose(1280, 900, 4, { past: 0 })
    await checkPinnedClose(1280, 900, 4, { past: 600 })
    await checkPinnedClose(844, 1069, 2, { past: 500 })
    await checkPinnedClose(430, 932, 3, { past: 0 })
    await checkPinnedClose(430, 932, 3, { past: 400 })
  },
  async seams() {
    for (const width of [430, 940, 1280]) await checkHeaderSeam(width)
    for (const width of [430, 940, 1280]) await checkAboutSeam(width)
  },
  async category() {
    await checkNeighboursGiveWay()
    await checkCategoryHandoff()
    await checkLiveCategorySurfaceHandoff()
  },
  async place() {
    await Promise.all([["chromium", 1440, 900], ["webkit", 834, 1194]].map((size) => checkDotsLieOnThePicture(...size)))
  },
  async hover() {
    for (const width of [430, 940, 1280]) {
      for (const hoverState of ["running", "finished", "none"]) {
        await checkHoverClickContinuity(width, hoverState)
      }
    }
  },
  async push() {
    await checkRapidSwitching()
    await checkPushContinuity()
    await checkRuleAboveTravels()
    await checkDesktopMediaGeometry()
  },
  async switch() {
    // Rows of one column (940) and two (1280); clicked card below and above.
    await checkSwitchRetractsFirst(940, 1, 2)
    await checkSwitchRetractsFirst(940, 2, 3)
    await checkSwitchRetractsFirst(940, 3, 2)
    await checkSwitchRetractsFirst(1280, 4, 6)
    await checkSwitchRetractsFirst(1280, 7, 4)
    await checkCloseKeepsSibling(940)
  },
  async pace() {
    await Promise.all([[1280, 900, 0, 3], [834, 1194, 1, 3], [390, 844, 0, 2]].map((one) => checkPace(...one)))
  },
  async choices() {
    const sizes = [[1440, 900], [390, 844]]
    const all = [...sizes.map((size) => () => checkAboutAndLinks(...size)), ...sizes.flatMap((size) => CHOICES.map((one) => () => checkChoice(...size, one)))]
    // Four pages at a time.
    await Promise.all(Array.from({ length: 4 }, async () => { while (all.length) await all.shift()() }))
    console.log(`PASS the last choice counts while a bar leaves: ${CHOICES.map(({ name }) => name).join(", ")}; the menu and links after About`)
  },
  async stack() {
    // A set title, a picture that is the logo, a title logo, a portrait tablet.
    await checkStackedFold(390, 844, "pitchfork")
    await checkStackedFold(676, 1069, "butter-beatdown")
    await checkStackedFold(676, 1069, "analog-game")
    await checkStackedFold(1024, 1366, "service-game-ui-2")
  },
  async late() {
    // A phone screen in a wide picture, a poster, a book cover, a face that
    // sets its lines shorter than the one that stands in for it.
    const slugs = ["myfridge", "assethub", "narrative-design-document", "shroom-pot-showdown"]
    for (const [engine, width, height] of [["chromium", 390, 844], ["webkit", 390, 844], ["chromium", 834, 1194]]) {
      await checkLateArrivals(engine, width, height, slugs)
    }
  },
}

try {
  const unknown = (only || []).filter((name) => !groups[name])
  assert.deepEqual(unknown, [], `no such part; there are ${Object.keys(groups).join(", ")}`)
  for (const [name, run] of Object.entries(groups)) if (!only || only.includes(name)) await run()
  assert.deepEqual(errors, [], "page errors")
} finally {
  await browser.close()
  await safari?.close()
}
