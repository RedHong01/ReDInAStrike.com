import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { printPublications, paperStocks } from "../src/print-mockup-data.js"
import { pageTextureFit } from "../src/print-paper-renderer.js"
import { fanStrip, wrapperFaces } from "../src/print-paper-model.js"
import { headsStamp } from "./page-heads.mjs"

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
let adapted = 0, versioned = 0
async function checkPage(book, page) {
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
for (const [id, book] of Object.entries(printPublications)) {
  // OFF SCREEN is six French-folded sheets: twelve pages, covers included.
  assert.equal(book.pages.length, { pitchfork: 20, offscreen: 12 }[id] ?? 16, `${id}: complete publication`)
  for (const page of book.pages) await checkPage(book, page)
  // A wrapper (Enlargements' rice paper cover) is a sheet of its own stock
  // folded round the booklet: its two printed faces pass the same checks.
  if (book.wrapper) {
    assert(Object.hasOwn(paperStocks, book.wrapper.stock), `${id}: wrapper stock ${book.wrapper.stock} exists`)
    for (const page of [book.wrapper.front, book.wrapper.back]) {
      await checkPage(book, page)
      if (page.fallback) jpegSize(await readFile(`public/${page.fallback}`))
    }
  }
  // A version (book.versions: OFF SCREEN on red film) is the same sheets
  // printed another way: the same number of pages, the same checks, and a
  // stock that exists; a film stock only with pages of its own.
  for (const version of book.versions || []) {
    if (version.stock) assert(Object.hasOwn(paperStocks, version.stock), `${id}/${version.id}: stock ${version.stock} exists`)
    if (paperStocks[version.stock]?.film) assert(version.pages?.length, `${id}/${version.id}: a film stock needs its own (silver-coverage) pages`)
    if (!version.pages) continue
    assert.equal(version.pages.length, book.pages.length, `${id}/${version.id}: as many pages as the publication`)
    for (const page of version.pages) await checkPage(book, page)
    versioned++
  }
  console.log(`PASS ${id}: ${book.pages.length} pages${book.versions ? `, ${book.versions.length} versions` : ""}, source files, UV bounds and undistorted proportions`)
}
// The heads of all the pages in one picture, for the pages that show behind a
// folded booklet: there for every publication and version, of the size the engine
// takes them from, and made from the pages as they are now.
const stamps = JSON.parse(await readFile("public/assets/booklets/fan/made-from.json", "utf8"))
let heads = 0
for (const [id, book] of Object.entries(printPublications)) for (const version of book.versions || [null]) {
  const path = version?.fan ?? book.fan, pages = wrapperFaces(version?.pages || book.pages, book.wrapper, book.wrapper && paperStocks[book.wrapper.stock])
  assert(path && (!version?.pages || version.fan), `${id}${version ? `/${version.id}` : ""}: a picture of its pages' heads (fan)`)
  const { width, height } = jpegSize(await readFile(`public/${path}`))
  assert.deepEqual([width, height], fanStrip(0, pages.length).sheet, `${path}: two pages to a row, all of them`)
  assert.equal(stamps[path], await headsStamp(pages, book.aspect), `${path}: made from other pages than these; run node scripts/make-card-pages.mjs`)
  heads++
}
console.log(`PASS ${heads} pictures of page heads for the folded booklets, made from the pages as they are`)
console.log(`PASS ${sources.size} JPEGs; ${adapted} page faces fit differing export proportions without stretching`)
console.log(`PASS ${details.size} detail JPEGs: same framing as their base images, larger, within the texture limit`)
