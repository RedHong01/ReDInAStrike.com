import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require("playwright")) } catch {
  ({ chromium } = require(join(
    homedir(),
    ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright",
  )))
}

const args = process.argv.slice(2)
const origin = args.find((arg) => !arg.startsWith("--")) || "http://127.0.0.1:5174"
// Run part of the suite, e.g. --only=seams,stack (the groups at the end).
const only = args.find((arg) => arg.startsWith("--only="))?.slice("--only=".length).split(",")
const browser = await chromium.launch({ headless: true })
const errors = []

async function open(width, height = 932) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on("pageerror", (error) => errors.push(`${width}: ${error.message}`))
  await page.goto(new URL("/", origin).href, { waitUntil: "domcontentloaded" })
  await page.evaluate(() => document.fonts.ready)
  return page
}

async function settlePreview(page) {
  await page.waitForFunction(() =>
    !document.documentElement.hasAttribute("data-project-preview-transition") &&
    !document.querySelector(".project-preview-exit-ghost") &&
    !document.querySelector(".project-preview-expand-ghost"),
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
    // About section and leaves it the seam, as in the two-column catalogue.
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
        const style = getComputedStyle(ghost)
        return {
          animation: style.animationName,
          clip: style.clipPath,
          progress: ghost.getAnimations().find((a) => a.effect?.target === ghost)?.effect.getComputedTiming().progress,
        }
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
  assert(
    frames.every((frame) => frame.animation.startsWith("project-preview-stage-retract")),
    `${label}: outgoing snapshot uses the reverse retract motion`,
  )
  const insets = frames.map((frame) => parseClipInsets(frame.clip)).filter(Boolean)
  if (insets.length > 1) {
    const changed = insets.some((inset, index) => index > 0 && inset.some((value, axis) => Math.abs(value - insets[index - 1][axis]) > 0.25))
    // A rapid click may sample only the eased tail of the previous motion.
    // Require measurable travel while it is active, not after it has arrived.
    if (frames.some((frame) => frame.progress != null && frame.progress < 0.95)) {
      assert(changed, `${label}: reverse retract changes geometry`)
    }
    for (let index = 1; index < insets.length; index += 1) {
      assert(
        insets[index].every((value, axis) => value + 0.75 >= insets[index - 1][axis]),
        `${label}: clip retract is monotonic`,
      )
    }
  }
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
        const style = getComputedStyle(ghost)
        return {
          animation: style.animationName,
          clip: style.clipPath,
          progress: ghost.getAnimations().find((a) => a.effect?.target === ghost)?.effect.getComputedTiming().progress,
        }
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
  checkReverseRetraction(samples, "category handoff")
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
  // side and pushes the clicked row out. Observe the detached snapshot in the
  // mutation microtask before its first target RAF: the bar is a zero-width
  // full-height strip on that edge, the row copy has not moved, and the
  // picture is already at its final size, one bar width back.
  await page.evaluate(installPaintedBitmap)
  const firstFrame = await card.evaluate((element) => new Promise((resolve) => {
    const paintedBitmap = window.__paintedBitmap
    const observer = new MutationObserver(() => {
      const ghost = document.querySelector('.project-preview-expand-ghost')
      const image = ghost?.querySelector('.project-media > img')
      if (!image) return
      observer.disconnect()
      const { top, right, bottom, left } = window.__clipInset(getComputedStyle(ghost).clipPath)
      const row = document.querySelector('.project-preview-source-layer:not(.project-preview-source-lines)')
      const shift = row ? new DOMMatrixReadOnly(getComputedStyle(row).transform).m41 : null
      resolve({
        side: ghost.dataset.projectPreviewMotionSide,
        width: ghost.getBoundingClientRect().width,
        inset: { top, right, bottom, left },
        image: paintedBitmap(image),
        rowShift: shift,
      })
    })
    observer.observe(document.body, { childList: true })
    element.click()
  }))
  await settlePreview(page)
  await page.evaluate(installPaintedBitmap)
  const landed = await card.locator('.project-media > img').evaluate((image) => window.__paintedBitmap(image))
  const sign = firstFrame.side === 'right' ? 1 : -1
  const lead = firstFrame.side === 'right' ? firstFrame.inset.left : firstFrame.inset.right
  assert(Math.abs(lead - firstFrame.width) <= 1, 'push: the bar starts as a zero-width strip on the card side')
  assert(firstFrame.inset.top <= 0.5 && firstFrame.inset.bottom <= 0.5, 'push: the bar is full height from its first frame')
  assert(firstFrame.rowShift !== null && Math.abs(firstFrame.rowShift) <= 0.5, 'push: the clicked row has not moved on the first frame')
  // The clone's image box differs from the live one (no catalogue inset in
  // <body>); what must match is the painted bitmap, which the push only moves.
  assert(
    Math.abs(firstFrame.image.width - landed.width) <= 1 && Math.abs(firstFrame.image.height - landed.height) <= 1,
    'push: the picture is not resized between its first frame and the hand-off',
  )
  assert(
    sign * (firstFrame.image.left - landed.left) >= firstFrame.width * 0.9,
    'push: the picture starts one bar width back toward the card side',
  )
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
// minus the edge's remaining travel out on the far side, and the picture rides
// the edge without changing size. Close: the live row is pulled back in by the
// same rule and keeps no transform once the snapshot is gone.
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
    const sample = () => {
      const ghost = document.querySelector(".project-preview-expand-ghost")
      if (!ghost) {
        // A click without hover runs the card's colour hand-off first, so the
        // snapshot can mount a few frames after the click.
        if (frames.length || performance.now() - started > 3000) resolve(frames)
        else afterFrame(sample)
        return
      }
      const row = document.querySelector(".project-preview-source-layer:not(.project-preview-source-lines)")
      frames.push({
        side: ghost.dataset.projectPreviewMotionSide,
        width: ghost.getBoundingClientRect().width,
        clip: parse(getComputedStyle(ghost).clipPath),
        rowShift: row ? new DOMMatrixReadOnly(getComputedStyle(row).transform).m41 : null,
        picture: window.__paintedBitmap(ghost.querySelector(".project-media > img")),
      })
      afterFrame(sample)
    }
    element.click()
    sample()
  }))
  await settlePreview(page)
  const landed = await card.locator(".project-media > img").evaluate((image) => window.__paintedBitmap(image))
  assert(opened.length > 20, "push open: sampled the motion")
  const sign = opened[0].side === "right" ? 1 : -1
  let lastTravel = Infinity
  for (const [index, frame] of opened.entries()) {
    const travel = frame.side === "right" ? frame.clip.left : frame.clip.right
    assert(travel <= lastTravel + 0.5, `push open ${index}: the edge only advances`)
    lastTravel = travel
    assert(Math.abs(frame.rowShift + sign * (frame.width - travel)) <= 1.5, `push open ${index}: the row is pushed edge against edge`)
    assert(Math.abs(frame.picture.width - landed.width) <= 1 && Math.abs(frame.picture.height - landed.height) <= 1, `push open ${index}: the picture keeps its size`)
    assert(Math.abs(frame.picture.left - landed.left - sign * travel) <= 1.5, `push open ${index}: the picture rides the edge`)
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
      const expand = document.querySelector(".project-preview-expand-ghost")
      const copy = document.querySelector(".project-preview-source-layer:not(.project-preview-source-lines)")
      const copyIndex = [...(copy?.querySelectorAll(".project-card") || [])]
        .findIndex((card) => card.getAttribute("aria-label") === element.getAttribute("aria-label"))
      const copyCard = copyIndex >= 0 ? copy.querySelectorAll(".project-card")[copyIndex] : null
      frames.push({
        exit: Boolean(exit),
        exitAnimation: exit ? getComputedStyle(exit).animationName : "",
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
  assert(frames.some((frame) => frame.exit && frame.exitAnimation.startsWith("project-preview-stage-retract")),
    `${label}: the open preview retracts by its reverse push`)
  assert(frames.some((frame) => frame.expand), `${label}: the clicked card then pushes in`)
  assert(!frames.some((frame) => frame.exit && frame.expand), `${label}: the retract lands before the push starts`)
  assert(Math.abs(frames[0].mediaTop - before) <= 3, `${label}: the clicked card holds still as the returning row reflows`)
  const pushStart = frames.findIndex((frame) => frame.expand && frame.copyMediaTop !== null)
  assert(pushStart > 0, `${label}: the pushed copy carries the clicked card`)
  assert(Math.abs(frames[pushStart].copyMediaTop - frames[pushStart - 1].mediaTop) <= 1,
    `${label}: the copy is pushed out from where the card stood`)
  assert.equal(await page.locator(".project-preview-exit-ghost, .project-preview-expand-ghost").count(), 0,
    `${label}: no snapshot is left behind`)
  await page.close()
  console.log(`PASS ${label}`)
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
      const lines = [...document.querySelectorAll(".project-preview-source-lines > span")]
      if (document.querySelector(".project-preview-expand-ghost") && copyCard && lines.length) {
        const mediaTop = copyCard.querySelector(".project-media").getBoundingClientRect().top
        resolve(lines.map((line) => mediaTop - line.getBoundingClientRect().top))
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
      const lines = [...document.querySelectorAll(".project-preview-carried-rules > span")]
      if (lines.length) { resolve(lines.map((line) => line.getBoundingClientRect().top)); return }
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
      carriedLeft: document.querySelectorAll(".project-preview-carried-rules").length,
      held: previous.hasAttribute("data-project-preview-rule-carried"),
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
// scroll explains, or is there in one step and gone in the next. The way back
// retraces the way down, and the bar at rest carries nothing of the fold.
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
    const go = async (top) => {
      window.scrollTo({ top, behavior: "instant" })
      await frames(3)
    }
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
      next: following ? box(following).y + parseFloat(getComputedStyle(following).paddingTop) : null,
    })
    const header = () => box(document.querySelector(".site-header"))
    // The header has its folded height from here on.
    await go(Math.max(0, scrollY + box(element).y - header().h + 40))
    await frames(20)
    const seam = () => parseFloat(document.documentElement.style.getPropertyValue("--project-preview-sticky-top")) || header().y + header().h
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
        if (left) continue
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
    await card.locator(".project-media, .project-preview-meta-subtitle, .project-preview-meta-date").evaluateAll((nodes) => nodes.filter((node) => node.style.transform).length),
    0,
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

// Both snapshots of a bar, the one that is pushed in and the one that leaves,
// set every line of its type where the live bar does. They stand outside the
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
      const lines = (root, shift = 0) => ["h2:not(.has-project-logo)", ".project-preview-meta-subtitle", ".project-preview-meta-date", ".project-preview-summary"].map((name) => {
        const element = root.querySelector(`.project-preview-copy ${name}`)
        if (!element) return []
        const range = document.createRange()
        range.selectNodeContents(element)
        return [...range.getClientRects()].filter((line) => line.width > 1).map((line) => [line.left - shift, line.top, line.width])
      })
      const compare = (what, live, copy) => live.flatMap((block, part) => block.length !== copy[part].length
        ? [`${slug} ${what}: part ${part} has ${copy[part].length} lines, not ${block.length}`]
        : block.flatMap((line, number) => line.some((value, side) => Math.abs(value - copy[part][number][side]) > 1.5) ? [`${slug} ${what}: part ${part}, line ${number} ${line.map(Math.round)} -> ${copy[part][number].map(Math.round)}`] : []))
      card.click()
      let coming = null
      for (let t = 0; t < 600; t += 1) {
        await frame()
        const ghost = document.querySelector(".project-preview-expand-ghost")
        if (ghost) coming = lines(ghost)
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
      const [top, right = top, , left = right] = (getComputedStyle(ghost).clipPath.match(/inset\(([^)]*)\)/)?.[1] || "0").split(/\s+/).map((value) => parseFloat(value) || 0)
      const leaving = lines(ghost, ghost.dataset.projectPreviewMotionSide === "right" ? left : -right)
      for (let t = 0; t < 80 && document.querySelector(".is-project-preview, .project-preview-exit-ghost"); t += 1) await wait(50)
      return [...compare("coming", live, coming), ...compare("leaving", live, leaving)]
    }, index))
  }
  assert.deepEqual(off, [], `${width}: the snapshots' type`)
  await page.close()
  console.log(`PASS the type of both snapshots, ${count} bars ${width}x${height}`)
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

const groups = {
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
    await checkCategoryHandoff()
    await checkLiveCategorySurfaceHandoff()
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
  async stack() {
    // A set title, a picture that is the logo, a title logo, a portrait tablet.
    await checkStackedFold(390, 844, "pitchfork")
    await checkStackedFold(676, 1069, "butter-beatdown")
    await checkStackedFold(676, 1069, "analog-game")
    await checkStackedFold(1024, 1366, "service-game-ui-2")
  },
}

try {
  const unknown = (only || []).filter((name) => !groups[name])
  assert.deepEqual(unknown, [], `no such part; there are ${Object.keys(groups).join(", ")}`)
  for (const [name, run] of Object.entries(groups)) if (!only || only.includes(name)) await run()
  assert.deepEqual(errors, [], "page errors")
} finally {
  await browser.close()
}
