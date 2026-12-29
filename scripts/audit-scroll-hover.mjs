import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"

const require = createRequire(import.meta.url)
let chromium
let firefox
let webkit
try { ({ chromium, firefox, webkit } = require("playwright")) } catch {
  ({ chromium, firefox, webkit } = require(join(
    homedir(),
    ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright",
  )))
}

const origin = process.argv[2] || "http://127.0.0.1:5173"
const errors = []

for (const [engineName, engine] of Object.entries({ chromium, firefox, webkit })) {
  if (process.env.AUDIT_ENGINE && process.env.AUDIT_ENGINE !== engineName) continue
  const browser = await engine.launch({ headless: true })
  try {
    for (const width of [430, 940, 1280]) {
      if (process.env.AUDIT_WIDTH && Number(process.env.AUDIT_WIDTH) !== width) continue
      const page = await browser.newPage({ viewport: { width, height: 900 } })
      page.on("pageerror", (error) => errors.push(`${engineName} ${width}: ${error.message}`))
      await page.route("**/src/active-color-snow.js*", async (route) => {
        const response = await route.fetch()
        await route.fulfill({
          response,
          body: `${await response.text()}\nwindow.__hoverAuditState = (card) => cardStates.get(card);`,
        })
      })
      await page.goto(new URL("/", origin).href, { waitUntil: "domcontentloaded" })
      const unfilteredCard = page.locator(".project-card").first()
      await unfilteredCard.hover()
      await page.waitForTimeout(180)
      assert.equal(
        await unfilteredCard.locator(".active-color-snow-canvas").count(),
        0,
        `${engineName} ${width}: unfiltered card has no hover snow`,
      )
      assert.notEqual(
        await unfilteredCard.getAttribute("data-active-color-motion"),
        "true",
        `${engineName} ${width}: unfiltered card has no hover motion`,
      )

      await page.locator('[data-nav-category="graphic"]').click()
      await page.waitForFunction(() => !document.querySelector(".catalog[data-filter-phase]"))
      await page.waitForFunction(() => !document.querySelector('[data-active-color-motion="true"]'))
      // So slow that a busy machine can still look at it on the way.
      await page.evaluate(() => window.dispatchEvent(new CustomEvent("red:active-color-config", {
        detail: { ...window.__RED_ACTIVE_COLOR_SNOW__.getConfig(), activeColorDurationMs: 2400 },
      })))

      const directReturnCard = page.locator(".project-card.is-filter-muted").first()
      await page.mouse.move(4, 4)
      await directReturnCard.evaluate((card) => {
        const root = document.documentElement
        const previousBehavior = root.style.scrollBehavior
        root.style.scrollBehavior = "auto"
        card.scrollIntoView({ block: "center" })
        root.style.scrollBehavior = previousBehavior
      })
      await page.waitForTimeout(720)
      await directReturnCard.hover()
      await page.waitForFunction(() => (
        document.querySelector(".project-card.is-filter-muted:hover")
          ?.getAttribute("data-active-color-motion") === "true"
      ))
      await page.mouse.move(4, 4)
      // Off the card it goes back to its dots, and nothing of the way stays on it
      // (what those dots look like at the card's place: audit-dots.mjs).
      await page.waitForFunction(() => !document.querySelector(
        ".is-muted-restore-intent, .is-muted-restore-return, [data-active-color-return], [data-active-color-restore-ready], .active-color-snow-canvas",
      ))
      assert.notEqual(
        await directReturnCard.getAttribute("data-active-color-motion"),
        "true",
        `${engineName} ${width}: a card that is back holds no motion`,
      )

      await page.evaluate(() => {
        const root = document.documentElement
        const previousBehavior = root.style.scrollBehavior
        root.style.scrollBehavior = "auto"
        window.scrollTo(0, 0)
        root.style.scrollBehavior = previousBehavior
      })
      await page.waitForTimeout(720)
      // Until the page has come to rest at its top. A hover on a card that
      // still moves makes Playwright scroll it to the window's edge, and the
      // wheel below is lost in that scroll.
      await page.evaluate(() => new Promise((resolve) => {
        let still = 0
        let last = ""
        const look = () => {
          const now = `${window.scrollY} ${document.querySelector(".project-card:not(.is-filter-muted)").getClientRects()[0].top}`
          still = now === last && window.scrollY < 1 ? still + 1 : 0
          last = now
          if (still > 6) resolve()
          else requestAnimationFrame(look)
        }
        look()
      }))

      const includedCard = page.locator(".project-card:not(.is-filter-muted)").first()
      await includedCard.hover()
      await page.waitForTimeout(180)
      assert.equal(
        await includedCard.locator(".active-color-snow-canvas").count(),
        0,
        `${engineName} ${width}: included filtered card has no hover snow`,
      )
      assert.notEqual(
        await includedCard.getAttribute("data-active-color-motion"),
        "true",
        `${engineName} ${width}: included filtered card has no hover motion`,
      )

      const target = await page.evaluate(() => {
        const card = [...document.querySelectorAll(".project-card.is-filter-muted")]
          .find((item) => item.getBoundingClientRect().top > innerHeight + 150)
        const rect = card.getBoundingClientRect()
        return {
          index: card.dataset.index,
          x: rect.left + rect.width / 2,
          documentCenter: rect.top + scrollY + rect.height / 2,
        }
      })
      const pointerY = 600
      await page.mouse.move(target.x, pointerY)
      // In Firefox the first turn of the wheel falls short, where the header folds on the way.
      for (let turn = 0; turn < 4; turn += 1) {
        const away = await page.evaluate(({ index, y }) => {
          const rect = document.querySelector(`.catalog .project-card[data-index="${index}"]`).getBoundingClientRect()
          return rect.top + rect.height / 2 - y
        }, { index: target.index, y: pointerY })
        if (Math.abs(away) < 60) break
        await page.mouse.wheel(0, away)
        await page.waitForTimeout(90)
      }

      // Whichever card of dots has come to lie under the pointer (the header may
      // still have been folding on the way).
      await page.waitForFunction(({ x, y }) => {
        const card = document.elementFromPoint(x, y)?.closest?.(".project-card.is-filter-muted")
        return (
          card?.matches(":hover") &&
          card.classList.contains("is-muted-restore-intent") &&
          card.getAttribute("data-active-color-motion") === "true" &&
          window.__hoverAuditState(card)?.mode === "restore" &&
          Boolean(card.querySelector(".active-color-snow-canvas"))
        )
      }, { x: target.x, y: pointerY })
      target.index = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest?.(".project-card")?.dataset.index, { x: target.x, y: pointerY })

      const entered = await page.evaluate(({ x, y }) => {
        const card = document.elementFromPoint(x, y)?.closest?.(".project-card")
        return {
          index: card?.dataset.index,
          hover: card?.matches(":hover"),
          intent: card?.classList.contains("is-muted-restore-intent"),
          motion: card?.getAttribute("data-active-color-motion"),
        }
      }, { x: target.x, y: pointerY })
      assert.equal(entered.index, target.index, `${engineName} ${width}: stationary pointer hit target`)
      assert.equal(entered.hover, true, `${engineName} ${width}: native hover follows scroll`)
      assert.equal(entered.intent, true, `${engineName} ${width}: motion intent reconciled`)
      assert.equal(entered.motion, "true", `${engineName} ${width}: Fine Signal motion resumed`)

      const continuityToken = `${engineName}-${width}`
      await page.evaluate(({ x, y, index, token }) => {
        const card = document.elementFromPoint(x, y)?.closest?.(".project-card")
        assertCard(card, index)
        const canvas = card.querySelector(".active-color-snow-canvas")
        canvas.dataset.auditContinuity = token
        const originalState = window.__hoverAuditState(card)
        const startTime = originalState.startTime
        let progress = originalState.restoreProgress || 0
        const audit = { samples: 0, activeSamples: 0, issues: [] }
        const observer = new MutationObserver((mutations) => {
          for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
              if (node !== canvas && node.classList?.contains("active-color-snow-canvas")) {
                audit.issues.push("reveal canvas replaced")
              }
            }
          }
        })
        observer.observe(card, { childList: true, subtree: true })
        let frame = 0
        const sample = () => {
          audit.samples++
          const state = window.__hoverAuditState(card)
          if (state) {
            audit.activeSamples++
            if (state !== originalState) audit.issues.push("reveal state replaced")
            if (state.startTime !== startTime) audit.issues.push("reveal clock restarted")
            if ((state.restoreProgress || 0) < progress) audit.issues.push("reveal progress regressed")
            progress = state.restoreProgress || 0
          } else if (card.getAttribute("data-active-color-restore-ready") !== "true") {
            audit.issues.push("reveal removed before completion")
          }
          frame = requestAnimationFrame(sample)
        }
        sample()
        window.__hoverContinuityAudit = {
          stop() {
            cancelAnimationFrame(frame)
            observer.disconnect()
            return audit
          },
        }

        function assertCard(candidate, expectedIndex) {
          if (candidate?.dataset.index !== expectedIndex) {
            throw new Error(`continuity setup hit ${candidate?.dataset.index || "none"}`)
          }
        }
      }, { x: target.x, y: pointerY, index: target.index, token: continuityToken })

      for (const delta of [8, -8, 10, -10]) {
        await page.mouse.wheel(0, delta)
        await page.waitForTimeout(18)
      }
      await page.waitForTimeout(330)
      const continuous = await page.evaluate(({ x, y, index, token }) => {
        const card = document.elementFromPoint(x, y)?.closest?.(".project-card")
        return {
          index: card?.dataset.index,
          token: card?.querySelector(".active-color-snow-canvas")?.dataset.auditContinuity,
          motion: card?.getAttribute("data-active-color-motion"),
          ready: card?.getAttribute("data-active-color-restore-ready"),
          intent: card?.classList.contains("is-muted-restore-intent"),
          audit: window.__hoverContinuityAudit.stop(),
        }
      }, { x: target.x, y: pointerY, index: target.index, token: continuityToken })
      assert.equal(continuous.index, target.index, `${engineName} ${width}: small scroll retains hover card`)
      assert(continuous.audit.activeSamples > 1, `${engineName} ${width}: sampled in-flight reveal`)
      assert.deepEqual(continuous.audit.issues, [], `${engineName} ${width}: reveal identity, clock and progress remain continuous`)
      // Real wheel dispatch can outlast the reveal on slower engines. Natural
      // completion is valid; restarting or removing an unfinished state is not.
      if (continuous.token) {
        assert.equal(continuous.token, continuityToken, `${engineName} ${width}: original reveal canvas retained`)
        assert.equal(continuous.motion, "true", `${engineName} ${width}: in-flight reveal remains active`)
      } else {
        assert.equal(continuous.ready, "true", `${engineName} ${width}: reveal completed naturally`)
        assert.equal(continuous.intent, true, `${engineName} ${width}: completed reveal keeps ownership`)
      }

      await page.waitForFunction((index) => {
        const card = document.querySelector(`[data-project-card][data-index="${index}"]`)
        return (
          card?.getAttribute("data-active-color-restore-ready") === "true" &&
          card.getAttribute("data-active-color-motion") !== "true" &&
          !card.querySelector(".active-color-snow-canvas")
        )
      }, target.index)
      await page.mouse.wheel(0, 12)
      await page.waitForTimeout(340)
      const completed = await page.evaluate(({ x, y }) => {
        const card = document.elementFromPoint(x, y)?.closest?.(".project-card")
        return {
          index: card?.dataset.index,
          intent: card?.classList.contains("is-muted-restore-intent"),
          canvas: Boolean(card?.querySelector(".active-color-snow-canvas")),
          motion: card?.getAttribute("data-active-color-motion"),
        }
      }, { x: target.x, y: pointerY })
      assert.equal(completed.index, target.index, `${engineName} ${width}: completed hover card remains hit`)
      assert.equal(completed.intent, true, `${engineName} ${width}: completed hover ownership remains`)
      assert.equal(completed.canvas, false, `${engineName} ${width}: completed reveal is not replayed`)
      assert.notEqual(completed.motion, "true", `${engineName} ${width}: completed reveal stays settled`)

      // Scrolled off the pointer it turns back, and only the card that is under
      // the pointer then may be in colour.
      await page.mouse.wheel(0, -500)
      await page.waitForFunction((index) => {
        const card = document.querySelector(`[data-project-card][data-index="${index}"]`)
        return card && !card.classList.contains("is-muted-restore-intent")
      }, target.index)
      await page.waitForTimeout(1500)
      const lit = await page.evaluate(({ x, y }) => {
        const under = document.elementFromPoint(x, y)?.closest?.(".project-card")
        return [...document.querySelectorAll(".project-card.is-muted-restore-intent")]
          .filter((card) => card !== under)
          .map((card) => card.dataset.index)
      }, { x: target.x, y: pointerY })
      assert.deepEqual(lit, [], `${engineName} ${width}: no card is in colour that the pointer is not on`)
      console.log(`PASS stationary scroll hover ${engineName} ${width}`)
      await page.close()
    }
  } finally {
    await browser.close()
  }
}

assert.deepEqual(errors, [], "page errors")
