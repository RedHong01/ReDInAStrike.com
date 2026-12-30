// What a visit asks GitHub for, and that a push is seen at the next one (scripts/service-worker.js, scripts/site-files.mjs).
//
//   npm run audit:visits                      in Chromium and in WebKit, about a minute and a half
//   node scripts/audit-visits.mjs --only=chromium,webkit
//
// It makes a small site of its own (a page, a second one, a style sheet, a module that loads another, a font, pictures),
// has the build's own code list its files, and serves it as GitHub Pages does: every file good for ten minutes, its tag the
// second of the last push and its size, so that after a push everything has a new tag. The server lives only as long as
// this check. Then somebody comes and goes:
//
// first    the first visit is as without the worker; afterwards what it has loaded is kept
// again    nothing pushed, or pushed without a change: the page and the worker's own script, nothing else
// push     a new style sheet, and a picture under its old name: both are there at the next visit, and only they were fetched
// quick    pushed and looked at again within seconds of the last look, the case of whoever works on the site: what comes in
//          later on that page is the new one too, and stays it after the visit before has been cleaned up
// back     pushed back to what it was before
// deep     somebody's first page is a project's page
// down     without a line, and while GitHub answers 503: the page as it was
// gone     a page that names no list any more: the network alone
import assert from "node:assert/strict"
import http from "node:http"
import { createRequire } from "node:module"
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises"
import { homedir, tmpdir } from "node:os"
import { dirname, extname, join, resolve } from "node:path"
import { listLink, siteFiles, starter } from "./site-files.mjs"

const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",") || ["chromium", "webkit"], nap = (ms) => new Promise((done) => setTimeout(done, ms))
const require = createRequire(import.meta.url), root = resolve(new URL("..", import.meta.url).pathname)
let playwright
try { playwright = require("playwright") } catch {
  playwright = require(join(homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"))
}
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" }
const BASE = "/site/", FONT = await readFile(join(root, "public/fonts/CourierPrime-Regular.woff2")), folder = await mkdtemp(join(tmpdir(), "red-visits-"))
const picture = (word) => `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" data-word="${word}"><rect width="40" height="40" fill="#012"/></svg>`

// One state of the site, as the build would leave it.
async function build(name, { word, css = word, list = true }) {
  const out = join(folder, name), put = async (path, text) => { await mkdir(dirname(join(out, path)), { recursive: true }); await writeFile(join(out, path), text) }
  const sheet = `src/site-${css}.css`, main = `src/main-${css}.js`, shared = `src/shared-${css}.js`
  await put(sheet, `@font-face { font-family: Test; src: url("../fonts/test.woff2") } :root { --word: ${css} } body { font: 16px Test; background: url("../assets/ground.svg") }`)
  await put(main, `import { word } from "./shared-${css}.js"; document.documentElement.dataset.script = word`)
  await put(shared, `export const word = "${css}"`)
  await put("fonts/test.woff2", FONT)
  for (const path of ["assets/one.svg", "assets/late.svg"]) await put(path, picture(word))
  await put("assets/ground.svg", picture("always"))
  const listed = list ? (await siteFiles(root, out)).name : ""
  const page = (base) => `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>${word}</title>
    ${list ? listLink(listed) : ""}<link rel="stylesheet" href="${base}${sheet}" /></head>
    <body data-base="${base}"><p>${word}</p><img src="${base}assets/one.svg" alt="" /><script type="module" src="${base}${main}"></script>
    ${list ? starter.replace('location.protocol === "https:"', "true") : ""}</body></html>`
  await put("index.html", page("./")); await put("project/index.html", page("../"))
  if (!list) await put("sw.js", (await readFile(join(folder, "a", "sw.js"), "utf8")))
  return out
}
const states = { a: await build("a", { word: "a" }), b: await build("b", { word: "b" }), c: await build("c", { word: "c", css: "b" }), none: await build("none", { word: "none", list: false }) }

const github = { state: "a", pushed: 1000, log: [], answer: null }
const push = (state) => { github.state = state; github.pushed += 700 }
const server = http.createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, "http://x").pathname).slice(BASE.length), log = (status) => github.log.push(`${path || "the page"} ${status}`)
  if (github.answer === "nothing") { request.socket.destroy(); return }
  if (github.answer) { log(github.answer); response.writeHead(github.answer); response.end(); return }
  try {
    let file = join(states[github.state], path)
    if ((await stat(file)).isDirectory()) { if (path && !path.endsWith("/")) { log(301); response.writeHead(301, { location: `${BASE}${path}/` }); response.end(); return } file = join(file, "index.html") }
    const body = await readFile(file), etag = `"${github.pushed.toString(16)}-${body.length.toString(16)}"`, same = request.headers["if-none-match"] === etag
    log(same ? 304 : 200); response.writeHead(same ? 304 : 200, { "content-type": TYPES[extname(file)], etag, "cache-control": "max-age=600" }); response.end(same ? undefined : body)
  } catch { log(404); response.writeHead(404, { "content-type": "text/html" }); response.end("not here") }
})
await new Promise((done) => server.listen(0, "127.0.0.1", done))
const home = `http://127.0.0.1:${server.address().port}${BASE}`, failed = []

for (const engine of only) {
  const profile = await mkdtemp(join(tmpdir(), "red-visits-profile-")), errors = []
  let context = await playwright[engine].launchPersistentContext(profile, { viewport: { width: 800, height: 600 } })
  const asked = () => { const log = github.log.filter((line) => !/^sw\.js /.test(line)); github.log = []; return log }
  const open = async (path = "") => {
    asked(); const page = await context.newPage(); page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()) })
    await page.goto(home + path, { waitUntil: "load" }); await page.waitForFunction(() => document.documentElement.dataset.script)
    return page
  }
  // What the page shows, and what it would show if it asked for `path` now.
  const shows = (page, path = "assets/late.svg") => page.evaluate(async (path) => {
    const picture = async (at) => /data-word="(\w+)"/.exec(await (await fetch(document.body.dataset.base + at)).text())?.[1]
    return { page: document.title, style: getComputedStyle(document.documentElement).getPropertyValue("--word").trim(), script: document.documentElement.dataset.script, picture: await picture("assets/one.svg"), late: await picture(path), font: document.fonts.check("16px Test"), worker: Boolean(navigator.serviceWorker.controller) }
  }, path)
  const all = (word, css = word) => ({ page: word, style: css, script: css, picture: word, late: word, font: true, worker: true })
  const part = async (name, run) => {
    try { errors.length = 0; const said = await run(); assert.deepEqual(errors, [], "no errors in the page"); console.log(`PASS ${engine} ${name}: ${said}`) } catch (error) { failed.push(`${engine} ${name}`); console.log(`FAIL ${engine} ${name}: ${String(error.message).slice(0, 700)}`) }
  }
  // Until the worker has what this first visit loaded.
  const taken = async (page) => {
    const has = () => page.evaluate(async () => (await (await caches.open("red-site-files")).keys()).some(({ url }) => /assets\/one\.svg\?/.test(url)))
    for (let i = 0; !(await has()); i++) { assert.ok(i < 80, "the worker takes over"); await nap(250) }
  }

  await part("first", async () => {
    const page = await open(), first = asked()
    await taken(page); await nap(700); const after = asked(); await page.close()
    assert.ok(first.length >= 7, `the page, its list and files: ${first}`); assert.deepEqual(after.filter((line) => !/^site-files-/.test(line)), [], "what was loaded is taken from the browser's own cache")
    return `${first.length} requests, kept without asking again`
  })
  await part("again", async () => {
    let page = await open(), log = asked(); assert.deepEqual(log.length, 1, `only the page: ${log}`); assert.deepEqual(await shows(page), all("a")); await page.close()
    push("a"); page = await open(); log = asked(); assert.deepEqual(log, ["the page 200"], "after a push that changed nothing"); await nap(6600); await page.close()
    return "one request, the page"
  })
  await part("push", async () => {
    push("b"); let page = await open(), log = asked()
    assert.deepEqual(await shows(page), all("b")); assert.equal(log.length, 6, `the page, its list, a style sheet, two scripts, a picture: ${log}`); await nap(6600); await page.close()
    push("c"); page = await open(); log = asked(); assert.deepEqual(await shows(page), all("c", "b")); assert.equal(log.length, 3, `the page, its list, one picture: ${log}`); await nap(6600); await page.close()
    return "seen at the next visit; 6 requests for a new style sheet, two scripts and a picture, 3 for a picture alone"
  })
  await part("quick", async () => {
    // Looked at, pushed, looked at again after two seconds, and again: the visits before are cleaned up while the last one is open.
    const first = await open(); await nap(2000); push("a"); const second = await open(); await nap(1500); push("b"); const third = await open()
    assert.deepEqual(await shows(third), all("b")); const seen = []
    for (let i = 0; i < 9; i++) { await nap(1000); const now = await shows(third); seen.push(`${now.picture}${now.late}`) }
    assert.deepEqual([...new Set(seen)], ["bb"], "the newest pictures as long as the page is open"); for (const page of [first, second, third]) await page.close()
    push("c"); const fourth = await open(); assert.deepEqual(await shows(fourth), all("c", "b")); await fourth.close()
    return "three pushes within seconds, each seen at once, and what comes in later is the newest too"
  })
  await part("back", async () => {
    push("a"); let page = await open(); assert.deepEqual(await shows(page), all("a")); await nap(7000); assert.deepEqual(await shows(page), all("a")); await page.close()
    const names = await (page = await open()).evaluate(async () => (await (await caches.open("red-site-files")).keys()).map(({ url }) => url.replace(/^.*\/site\//, ""))); await page.close()
    assert.ok(names.filter((name) => /^assets\/one/.test(name)).length <= 2, `at most two states are kept: ${names.filter((name) => /one/.test(name))}`)
    return "the state before is back; no more than two states are kept"
  })
  await part("down", async () => {
    github.answer = "nothing"; let page = await open(); assert.equal((await shows(page, "assets/one.svg")).page, "a"); await page.close()
    github.answer = 503; page = await open(); assert.equal((await shows(page, "assets/one.svg")).page, "a"); await page.close(); github.answer = null; errors.length = 0
    return "without a line and while GitHub has none to give, the page as it was"
  })
  await part("gone", async () => {
    push("none"); const page = await open(), log = asked(), is = await shows(page)
    assert.deepEqual([is.page, is.style, is.script], ["none", "none", "none"]); assert.ok(["site-none.css", "main-none.js", "shared-none.js"].every((name) => log.some((line) => line.includes(name))), `asked for as without the worker: ${log}`)
    assert.ok(!log.some((line) => /^site-files-/.test(line))); await page.close()
    return "a page that names no list is left to the network and to the browser's own cache"
  })
  await context.close(); await rm(profile, { recursive: true, force: true })
  // Somebody else, whose first page is a project's.
  const other = await mkdtemp(join(tmpdir(), "red-visits-profile-")); context = await playwright[engine].launchPersistentContext(other, { viewport: { width: 800, height: 600 } })
  await part("deep", async () => {
    push("a"); let page = await open("project"); await taken(page); await page.close(); page = await open(); const log = asked(); assert.deepEqual(log, ["the page 200"]); assert.deepEqual(await shows(page), all("a")); await page.close()
    return "a project's page brings the worker along, and the home page after it asks for itself alone"
  })
  await context.close(); await rm(other, { recursive: true, force: true })
}
server.closeAllConnections(); server.close(); await rm(folder, { recursive: true, force: true })
if (failed.length) { console.log(`${failed.length} failed: ${failed.join(", ")}`); process.exit(1) }
console.log("All visits as they should be."); process.exit(0)
