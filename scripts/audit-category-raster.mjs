// The snow of a category change against the formula it stands for. active-color-snow.js decides
// for most cells by steps of the order and looks breaths up; here every cell is worked out by
// itself, with its hashes and its three sines, and every byte on the canvas has to be the same:
// coloured cards and plates of dots that leave, cards that wait, cards that come in, and the
// colours themselves.   node scripts/audit-category-raster.mjs [origin] [chromium|webkit]
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { homedir } from "node:os"
import { join } from "node:path"

const require = createRequire(import.meta.url)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(
    homedir(),
    ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright",
  ))
}

const origin = process.argv[2] || "http://127.0.0.1:5173"
const engine = process.argv[3] || "chromium"
const browser = await playwright[engine].launch({ headless: true })

// Runs in the page: chooses a category and compares what plays, kind by kind. Nothing in
// here is taken from the module but the states it plays. (Cards wait for a tenth of a
// second only, so all of it happens in one call.)
async function compareChange({ category, kinds }) {
  const api = window.__categoryRasterAudit
  document.querySelector(`[data-nav-category="${category}"]`).click()
  const results = {}
  for (const [name, mode, reason] of kinds) {
    const ofTheKind = () => [...api.states].filter((state) => state.reason === reason && state.mode === mode)
    const until = performance.now() + 15000
    while (!ofTheKind().length && performance.now() < until) await new Promise(requestAnimationFrame)
    if (!ofTheKind().length) throw new Error(`no card of the kind ${mode}/${reason}`)
    results[name] = compareStates(ofTheKind(), { mode, reason })
  }
  return results

  function compareStates(states, kind) {
    const TAU = Math.PI * 2
    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value))
    const smooth01 = (value) => { const t = clamp(value); return t * t * (3 - 2 * t) }
    const hash01 = (seed, a, b, c) => {
      let x = (seed | 0) ^ Math.imul((a | 0) + 1, 73856093) ^ Math.imul((b | 0) + 1, 19349663) ^ Math.imul((c | 0) + 1, 83492791)
      x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b); x ^= x >>> 16
      return (x >>> 0) / 4294967295
    }
    const curved = (raw, config) => 1 - Math.pow(1 - clamp(raw), Math.max(0.05, config.activeColorCurve))
    const result = { cards: states.length, frames: 0, bytes: 0, cellsShown: 0, colourCells: 0 }

    for (const state of states) {
      const { config, grid, paper, ink, direction } = state
      const { cols, rows, count } = grid
      const seed = config.activeColorSeed
      const clusterSize = Math.max(1, Math.round(config.activeColorClusterSize))
      const clusterMix = clamp(config.activeColorClusterMix)
      const order = new Float32Array(count)
      for (let index = 0; index < count; index += 1) {
        const col = index % cols
        const row = Math.floor(index / cols)
        order[index] = hash01(seed, col, row, 1) * (1 - clusterMix) +
          hash01(seed, Math.floor(col / clusterSize), Math.floor(row / clusterSize), 9) * clusterMix
        if (order[index] !== grid.order[index]) throw new Error(`the order differs at ${index}`)
      }
      const waveAt = (index, col, row, now) => {
        const clusterCol = Math.floor(col / clusterSize)
        const clusterRow = Math.floor(row / clusterSize)
        const rate = Math.max(0.08, Number(config.activeColorBreathRate) || 0.42) *
          (0.86 + hash01(seed, clusterCol, clusterRow, 3003) * 0.28)
        const phase = hash01(seed, clusterCol, clusterRow, 3001) * TAU + hash01(seed, col, row, 3002) * 0.76 + order[index] * TAU * 0.19
        const time = now / 1000
        return clamp(0.5 + Math.sin(time * TAU * rate + phase) * 0.26 +
          Math.sin(time * TAU * rate * 0.37 + phase * 0.61 + 1.13) * 0.17 +
          Math.sin(time * TAU * rate * 1.61 + phase * 1.37 - 0.47) * 0.055)
      }
      const leaving = state.leaving && new Uint8ClampedArray(state.leaving.buffer)
      const startTime = state.startTime
      const lastDraw = state.lastDraw
      const duration = direction === "out" ? config.activeColorExitDurationMs : config.activeColorDurationMs
      const shares = kind.mode === "placeholder" ? [0, 0.1, 0.9] : [0.02, 0.09, 0.27, 0.5, 0.68, 0.83, 0.97]
      try {
        shares.forEach((share, turn) => {
          const now = [12345, 1234567.8, 98765432.1][turn % 3]
          state.startTime = now - config.activeColorDelayMs - share * (kind.mode === "placeholder" ? 700 : duration)
          state.lastDraw = 0
          api.drawState(state, now)
          const shown = state.ctx.getImageData(0, 0, cols, rows).data
          const expected = new Uint8ClampedArray(count * 4)
          const put = (offset, rgba) => { for (let i = 0; i < 4; i += 1) expected[offset + i] = rgba[i] }
          const frameTick = Math.floor(now / Math.max(16, 92 - config.activeColorFlicker * 68))

          const raw = clamp((now - state.startTime - config.activeColorDelayMs) / Math.max(1, duration))
          const holdMs = Math.max(0, Number(config.activeColorBreathHoldMs) || 0)
          const holdRatio = holdMs ? clamp(holdMs / Math.max(1, duration), 0, 0.36) : 0
          const scanSpan = Math.max(0.08, 1 - holdRatio)
          const progress = curved(!holdRatio ? raw : direction === "out" ? raw / scanSpan : (raw - holdRatio) / scanSpan, config)
          const fade = Math.max(0.001, holdRatio * 0.34)
          const hold = !holdRatio ? 0 : direction === "out"
            ? smooth01((raw - (1 - holdRatio)) / fade)
            : clamp(smooth01(raw / fade) * (1 - smooth01((raw - holdRatio * 0.72) / Math.max(0.001, holdRatio * 0.28))))
          const amount = clamp(Number(config.activeColorBreathAmount) || 0)
          const softness = 0.07 + clamp(config.activeColorFlicker) * 0.105
          const density = clamp(config.activeColorNoiseDensity * (0.42 + Math.sin(Math.PI * progress) * 0.58))

          for (let index = 0; index < count; index += 1) {
            const col = index % cols
            const row = Math.floor(index / cols)
            const offset = index * 4
            if (kind.mode === "placeholder") {
              const presence = Math.max(0.16, clamp((now - state.startTime - 360) / 280))
              const waiting = clamp((1 - api.ditherThreshold) * 0.78 + config.activeColorNoiseDensity * 0.22, 0.2, 0.62) * presence
              const signal = hash01(seed, col, row, 3000 + frameTick) * (1 - clusterMix) +
                hash01(seed, Math.floor(col / clusterSize), Math.floor(row / clusterSize), 4000 + Math.floor(frameTick * 0.72)) * clusterMix
              const wave = 0.5 + Math.sin(now / 1000 * 6.4 + order[index] * Math.PI * 2) * 0.5
              put(offset, signal < waiting || (Math.abs(signal - waiting) < 0.055 && wave > 0.78) ? ink : paper)
              continue
            }

            let effectiveOrder = order[index]
            let front = 0
            let breath = 0.5
            if (amount > 0.001) {
              front = progress <= 0.012 || progress >= 0.988 ? 0 : smooth01((softness - Math.abs(order[index] - progress)) / softness)
              if (Math.max(hold, front) > 0.001) {
                breath = waveAt(index, col, row, now)
                effectiveOrder = clamp(order[index] + (breath - 0.5) * 2 * amount * (hold * 0.036 + front * 0.065))
              }
            }
            const flicker = hash01(seed, col, row, 1000 + frameTick)

            if (kind.mode === "snow") {
              const pulse = amount > 0.001 ? Math.max(hold, front) : 0
              if (direction === "out" ? effectiveOrder > progress : effectiveOrder <= progress) continue
              let chance = density * (1 - config.activeColorPaperRatio * 0.72)
              if (direction === "out") chance *= 1 - progress * 0.34
              if (pulse > 0.001) chance = clamp(chance + (breath - 0.5) * 2 * amount * pulse * 0.18 + pulse * amount * 0.07)
              put(offset, flicker < chance ? grid.palette.subarray(offset, offset + 4) : paper)
              if (flicker < chance) result.colourCells += 1
              result.cellsShown += 1
              continue
            }

            // A plate: ink that is still there, ink that is going, and what is left of it.
            put(offset, paper)
            const own = leaving.subarray(offset, offset + 4)
            if (own[0] === paper[0] && own[1] === paper[1] && own[2] === paper[2]) continue
            result.cellsShown += 1
            if (effectiveOrder > progress) { put(offset, own); continue }
            const edge = smooth01((softness - Math.abs(effectiveOrder - progress)) / softness)
            if (edge <= 0.001) {
              if (hash01(seed, col, row, 7000 + Math.floor(frameTick * 0.5)) < 0.08) put(offset, own)
              continue
            }
            const chance = clamp(density * (1 - config.activeColorPaperRatio * 0.72) + edge * (0.16 + hold * 0.08) + (breath - 0.5) * 2 * amount * edge * 0.18)
            const motion = flicker < chance ? grid.palette : paper
            const mix = clamp(edge * (0.32 + density * 0.42))
            for (let i = 0; i < 3; i += 1) expected[offset + i] = paper[i] + (own[i] * (1 - mix) + motion[i] * mix - paper[i]) * edge
            result.colourCells += 1
          }

          for (let i = 0; i < expected.length; i += 1) {
            if (expected[i] !== shown[i]) throw new Error(`${kind.mode}/${kind.reason}: byte ${i} (cell ${i >> 2}) is ${shown[i]} and not ${expected[i]}; share ${share}, now ${now}`)
          }
          result.frames += 1
          result.bytes += expected.length
        })
      } finally {
        state.startTime = startTime
        state.lastDraw = lastDraw
      }
    }
    return result
  }
}

// Every cell the nearest of nine to the mean of what lies round it, asked for one by one.
function comparePalettes() {
  const { localPalette, config } = window.__categoryRasterAudit
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
  const cols = 97
  const rows = 61
  let bytes = 0
  for (const radius of [0, 1, 2, 4]) {
    for (const levels of [config.activeColorPaletteLevels, 4]) {
      const source = new Uint8ClampedArray(cols * rows * 4)
      let r = radius * 97 + levels
      for (let index = 0; index < cols * rows; index += 1) {
        const x = index % cols
        r = Math.imul(r ^ (r >>> 13), 0x2c1b3c6d) + 11
        const noise = x < 30 ? 0 : (r >>> 0) % 90
        source.set([x < 30 ? 236 : 40 + x + noise, x < 30 ? 77 : noise * 2, x < 30 ? 12 : 200 - noise, 255], index * 4)
      }
      const own = { ...config, activeColorNeighborRadius: radius, activeColorPaletteLevels: levels }
      const shown = localPalette(source, cols, rows, own)
      const mix = own.activeColorNeighborMix
      const steps = Math.max(2, Math.round(levels)) - 1
      const expected = new Uint8ClampedArray(source.length)
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          const offset = (row * cols + col) * 4
          const mean = [0, 0, 0]
          let samples = 0
          for (let y = Math.max(0, row - radius); y <= Math.min(rows - 1, row + radius); y += 1) {
            for (let x = Math.max(0, col - radius); x <= Math.min(cols - 1, col + radius); x += 1) {
              for (let i = 0; i < 3; i += 1) mean[i] += source[(y * cols + x) * 4 + i]
              samples += 1
            }
          }
          let nearest = offset
          let least = Infinity
          if (radius) for (const dy of [-radius, 0, radius]) for (const dx of [-radius, 0, radius]) {
            const at = (clamp(row + dy, 0, rows - 1) * cols + clamp(col + dx, 0, cols - 1)) * 4
            const [dr, dg, db] = [0, 1, 2].map((i) => source[at + i] - mean[i] / samples)
            const distance = dr * dr + dg * dg + db * db
            if (distance < least) { least = distance; nearest = at }
          }
          const mixed = [0, 1, 2].map((i) => source[offset + i] * (1 - mix) + source[nearest + i] * mix)
          const luma = mixed[0] * 0.2126 + mixed[1] * 0.7152 + mixed[2] * 0.0722
          for (let i = 0; i < 3; i += 1) expected[offset + i] = Math.round(clamp(luma + (mixed[i] - luma) * own.activeColorSaturation, 0, 255) / 255 * steps) / steps * 255
          expected[offset + 3] = 255
        }
      }
      for (let i = 0; i < expected.length; i += 1) if (expected[i] !== shown[i]) throw new Error(`palette: byte ${i} is ${shown[i]} and not ${expected[i]}, radius ${radius}`)
      bytes += expected.length
    }
  }
  return { bytes }
}

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.route("**/*active-color-snow.js*", async (route) => {
    const response = await route.fetch()
    await route.fulfill({
      response,
      body: `${await response.text()}
        ;window.__categoryRasterAudit = {
          states: activeStates,
          drawState,
          localPalette,
          config: runtimeConfig,
          ditherThreshold: Number(PUBLISHED_DITHER_CONFIG.threshold),
        };
      `,
    })
  })

  const change = (category, ...kinds) => page.evaluate(compareChange, { category, kinds })
  const still = async () => {
    await page.waitForFunction(() => !document.querySelector(".catalog[data-filter-phase]"))
    await page.waitForTimeout(700)
  }

  await page.goto(new URL("/", origin).href, { waitUntil: "load" })
  await page.waitForFunction(() => window.__categoryRasterAudit)
  await page.waitForTimeout(1200)
  const result = { palette: await page.evaluate(comparePalettes) }
  Object.assign(result, await change(
    "graphic",
    ["coloursLeave", "snow", "category-exit"],
    ["waiting", "placeholder", "category-enter"],
    ["comingIn", "snow", "category-enter"],
  ))
  await still()
  // From the middle of the page, where every card is dots.
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight * 0.45, behavior: "instant" }))
  await page.waitForFunction(() => [...document.querySelectorAll('.is-filter-muted .dither-preview-canvas[data-active="true"]')]
    .filter((canvas) => { const { top, bottom } = canvas.getBoundingClientRect(); return canvas.width > 1 && bottom > 0 && top < innerHeight }).length > 1)
  await page.waitForTimeout(700)
  Object.assign(result, await change("interaction", ["dotsLeave", "category-surface", "category-exit"]))

  for (const [name, { cellsShown, colourCells }] of Object.entries(result).filter(([name]) => !["palette", "waiting"].includes(name))) {
    assert(cellsShown > 10000 && colourCells > 1000, `${name}: something was there to compare (${cellsShown}, ${colourCells})`)
  }
  assert.deepEqual(errors, [], "page errors")
  console.log(`PASS exact category pixels (${engine}): ${JSON.stringify(result)}`)
} finally {
  await browser.close()
}
