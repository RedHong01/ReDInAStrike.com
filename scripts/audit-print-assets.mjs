import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { printPublications } from "../src/print-mockup-data.js"
import { pageTextureFit } from "../src/print-paper-renderer.js"

// Check the actual JPEG exports without a browser or an image dependency.
function jpegSize(bytes) {
  assert.equal(bytes.readUInt16BE(0), 0xffd8, "Expected a JPEG export")
  let cursor = 2
  while (cursor < bytes.length) {
    assert.equal(bytes[cursor], 0xff, "Invalid JPEG marker")
    while (bytes[cursor] === 0xff) cursor++
    const marker = bytes[cursor++]
    const size = bytes.readUInt16BE(cursor)
    if ([0xc0, 0xc1, 0xc2].includes(marker)) return { height: bytes.readUInt16BE(cursor + 3), width: bytes.readUInt16BE(cursor + 5) }
    cursor += size
  }
  throw new Error("JPEG dimensions not found")
}

const sources = new Set(), details = new Set()
let adapted = 0
for (const [id, book] of Object.entries(printPublications)) {
  // OFF SCREEN is six French-folded sheets: twelve pages, covers included.
  assert.equal(book.pages.length, { pitchfork: 20, offscreen: 12 }[id] ?? 16, `${id}: complete publication`)
  for (const page of book.pages) {
    const { width, height } = jpegSize(await readFile(`public/${page.src}`))
    const crop = page.crop || [0, 1]
    assert(crop[0] >= 0 && crop[1] > 0 && crop[0] + crop[1] <= 1, `${page.src}: crop stays within source artwork`)
    const [fitX, fitY] = pageTextureFit(width, height, crop, book.aspect)
    assert(fitX > 0 && fitX <= 1 && fitY > 0 && fitY <= 1, `${page.src}: artwork stays within the sheet`)
    const artworkAspect = height / (width * crop[1])
    const displayedAspect = book.aspect * fitY / fitX
    assert(Math.abs(displayedAspect - artworkAspect) < 1e-9, `${page.src}: preserve letterform proportions`)
    assert(page.alt.length > 0, `${page.src}: accessible description`)
    if (Math.abs(artworkAspect - book.aspect) > 0.003) adapted++
    sources.add(page.src)
    // A detail image (page.hd) is the same artwork, larger: the same framing
    // within half a percent, so swapping it in moves nothing, and no larger
    // than the renderer's 4096 px texture limit.
    if (page.hd) {
      const hd = jpegSize(await readFile(`public/${page.hd}`))
      assert(Math.abs(hd.height / hd.width - height / width) / (height / width) < 0.005, `${page.hd}: same framing as ${page.src}`)
      assert(hd.width > width && hd.height > height, `${page.hd}: larger than ${page.src}`)
      assert(Math.max(hd.width, hd.height) <= 4096, `${page.hd}: within the texture limit`)
      details.add(page.hd)
    }
  }
  console.log(`PASS ${id}: ${book.pages.length} pages, source files, UV bounds and undistorted proportions`)
}
console.log(`PASS ${sources.size} JPEGs; ${adapted} page faces fit differing export proportions without stretching`)
console.log(`PASS ${details.size} detail JPEGs: same framing as their base images, larger, within the texture limit`)
