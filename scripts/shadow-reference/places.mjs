// Where the posts of a folded page stand best (POSTS.shut in src/print-fold-light.js): the places,
// from the binding (0) to the fold (1), between which the bent page leaves flat paper least, over all
// the turning and closing of the OFF SCREEN fold. Run it again when the way the pages bend changes.
//
//   node scripts/shadow-reference/places.mjs        the site has to be up at http://127.0.0.1:5173 (BASE=…)
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"
import { COLUMNS, ROWS } from "../../src/print-fold-model.js"
import { graphicsCard } from "../graphics-card.mjs"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch { playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright")) }
const browser = await playwright.chromium.launch({ args: graphicsCard }), page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto(`${process.env.BASE || "http://127.0.0.1:5173"}/off-screen`); await page.waitForFunction(() => document.querySelector("[data-print-fold]")?.dataset.state === "live", null, { timeout: 60000 })
// every folded page, cut across at five heights, at a hundred moments
const FOLD = COLUMNS / 2, cuts = await page.evaluate(async ([COLUMNS, ROWS]) => {
  const { SCREENS, at } = await import("/src/print-fold-play.js"), { view } = document.querySelector("[data-print-fold]").printFold.test.state(), cuts = []
  for (let t = 8.2; t < 12.9; t += 0.046) for (const { v, closed = 0 } of at(t / SCREENS, view, {}).sheets) if (closed >= 1) for (let q = 0; q < 5; q++) cuts.push(Array.from({ length: COLUMNS / 2 + 1 }, (_, c) => { const i = (Math.round(ROWS * q / 4) * (COLUMNS + 1) + c) * 8; return [v[i], v[i + 1], v[i + 2], 1 + v[i + 6]] }))
  return cuts
}, [COLUMNS, ROWS])
await browser.close()
const off = (a, b, p) => { const d = [0, 1, 2].map((i) => b[i] - a[i]), l = d.reduce((s, x) => s + x * x, 0) || 1e-9, t = Math.max(0, Math.min(1, d.reduce((s, x, i) => s + x * (p[i] - a[i]), 0) / l)); return Math.hypot(...d.map((x, i) => p[i] - a[i] - x * t)) }
// how far the page leaves the flat paper from column a to column b, at the most
const cost = Array.from({ length: FOLD + 1 }, (_, a) => Array.from({ length: FOLD + 1 }, (_, b) => { let most = 0; for (const p of cuts) for (let c = a + 1; c < b; c++) most = Math.max(most, off(p[a], p[b], p[c])); return most }))
const place = Array.from({ length: FOLD + 1 }, (_, c) => cuts.map((p) => p[c][3]).sort((a, b) => a - b)[cuts.length >> 1])
for (const n of [6, 7, 8]) for (const hinge of [1, 2]) { // the binding, one where the page leaves it, and n - 2 more
  const best = Array.from({ length: n - 1 }, () => new Array(FOLD + 1).fill(1e9)), from = Array.from({ length: n - 1 }, () => []); best[0][hinge] = cost[0][hinge]
  for (let i = 1; i < n - 1; i++) for (let b = hinge + 1; b <= FOLD; b++) for (let a = hinge; a < b; a++) { const c = Math.max(best[i - 1][a], cost[a][b]); if (c < best[i][b]) { best[i][b] = c; from[i][b] = a } }
  const list = [FOLD]; for (let i = n - 2, b = FOLD; i > 0; i--) { b = from[i][b]; list.unshift(b) }
  console.log(`${n} posts: ${[0, ...list].map((c) => place[c].toFixed(3)).join(", ")}: off by ${best[n - 2][FOLD].toFixed(4)} page widths at most`)
}
