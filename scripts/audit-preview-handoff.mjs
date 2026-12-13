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

const origin = process.argv[2] || "http://127.0.0.1:5174"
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

async function scrollToAboutSeam(page, card) {
  for (let step = 0; step < 24; step += 1) {
    const snapshot = await seamSnapshot(card)
    if (Math.abs(snapshot.aboutGap) <= 2) return snapshot
    await page.evaluate(() => window.scrollBy(0, Math.max(120, innerHeight * 0.42)))
    await page.waitForTimeout(100)
  }
  return seamSnapshot(card)
}

async function scrollAwayFromAbout(page, card) {
  for (let step = 0; step < 12; step += 1) {
    const snapshot = await seamSnapshot(card)
    if (snapshot.aboutGap > 2) return snapshot
    await page.evaluate(() => window.scrollBy(0, -Math.max(120, innerHeight * 0.42)))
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

async function checkHeaderSeam(width) {
  const page = await open(width)
  const card = page.locator('[data-project-card][data-index="4"]')
  await card.click({ position: { x: 80, y: 80 } })
  await settlePreview(page)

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
    const card = page.locator('[data-project-card][data-index="15"]')
    await card.click({ position: { x: 80, y: 80 } })
    await settlePreview(page)
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }))
    await page.waitForTimeout(120)
    const separated = await seamSnapshot(card)
    assert(separated.aboutGap > 2, `${width}: single-column preview keeps About clearance`)
    assert.equal(separated.aboutShared, false, `${width}: single-column preview does not hide About-separated rule`)
    assert.equal(separated.aboutOpacity, "1", `${width}: single-column bottom rule remains visible`)
    await page.close()
    console.log(`PASS About clearance ${width}`)
    return
  }

  const card = page.locator('[data-project-card][data-index="12"]')
  await card.click({ position: { x: 80, y: 80 } })
  await settlePreview(page)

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
    let sawSnow = false
    const started = performance.now()
    while (performance.now() - started < sampleDuration) {
      await new Promise(requestAnimationFrame)
      sawSnow ||= Boolean(document.querySelector('[data-active-color-motion="true"] .active-color-snow-canvas'))
      const ghosts = [...document.querySelectorAll(".project-preview-exit-ghost")]
      samples.push(ghosts.map((ghost) => {
        const style = getComputedStyle(ghost)
        return {
          animation: style.animationName,
          clip: style.clipPath,
          opacity: Number(style.opacity),
          progress: ghost.getAnimations().find((a) => a.effect?.target === ghost)?.effect.getComputedTiming().progress,
        }
      }))
    }
    return { frames: samples, sawSnow }
  }, duration)
}

function checkFixedFade(result, label) {
  const samples = result.frames
  assert(samples.some((sample) => sample.length), `${label}: outgoing snapshot appears`)
  assert(samples.every((sample) => sample.length <= 1), `${label}: at most one outgoing snapshot`)
  const frames = samples.flat()
  assert(frames.every((frame) => frame.animation === "none"), `${label}: no geometric retraction`)
  assert.equal(new Set(frames.map((frame) => frame.clip)).size, 1, `${label}: fixed snapshot geometry`)
  for (let index = 1; index < frames.length; index++) {
    assert(frames[index].opacity <= frames[index - 1].opacity + 0.01, `${label}: opacity does not rebound`)
  }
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

async function checkCategoryHandoff() {
  const page = await open(1280, 900)
  const card = page.locator('[data-project-card][data-index="4"]')
  await card.click({ position: { x: 80, y: 80 } })
  await settlePreview(page)
  await page.locator('[data-nav-category="graphic"]').click()
  await page.waitForFunction(() => document.querySelector('.catalog[data-filter-phase="exiting"]'))
  const samples = await sampleOutgoingPreview(page)
  checkFixedFade(samples, "category handoff")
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
      card: { left: cardRect.left, right: cardRect.right, width: cardRect.width },
      catalog: { left: catalogRect.left, right: catalogRect.right },
      gap: Number.parseFloat(getComputedStyle(element.closest('.project-row')).columnGap) || 0,
      copyOuterPadding: element.dataset.cardSide === 'left'
        ? Number.parseFloat(copyStyle.paddingRight)
        : Number.parseFloat(copyStyle.paddingLeft),
      objectFit: getComputedStyle(image).objectFit,
    }
  })

  const assertBounded = (result, label) => {
    const topGap = result.image.top - result.media.top
    const bottomGap = result.media.bottom - result.image.bottom
    assert(topGap >= 0 && bottomGap >= 0, `${label}: image stays inside both rules`)
    assert(Math.abs(topGap - bottomGap) <= 1, `${label}: image is vertically centered`)
    assert.equal(result.objectFit, 'contain', `${label}: image content is not cropped`)
    assert(result.card.width >= 1279, `${label}: card remains full bleed`)
    const expectedOuterPadding = result.catalog.left - result.card.left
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
  assertBounded(await snapshot(), 'responsive header media geometry')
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

try {
  for (const width of [430, 940, 1280]) await checkHeaderSeam(width)
  for (const width of [430, 940, 1280]) await checkAboutSeam(width)
  await checkCategoryHandoff()
  await checkLiveCategorySurfaceHandoff()
  for (const width of [430, 940, 1280]) {
    for (const hoverState of ["running", "finished", "none"]) {
      await checkHoverClickContinuity(width, hoverState)
    }
  }
  await checkRapidSwitching()
  await checkPushContinuity()
  // Rows of one column (940) and two (1280); clicked card below and above.
  await checkSwitchRetractsFirst(940, 1, 2)
  await checkSwitchRetractsFirst(940, 2, 3)
  await checkSwitchRetractsFirst(940, 3, 2)
  await checkSwitchRetractsFirst(1280, 4, 6)
  await checkSwitchRetractsFirst(1280, 7, 4)
  await checkCloseKeepsSibling(940)
  await checkRuleAboveTravels()
  await checkDesktopMediaGeometry()
  assert.deepEqual(errors, [], "page errors")
} finally {
  await browser.close()
}
