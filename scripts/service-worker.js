// Keeps the site's files on the reader's machine, so that a visit asks GitHub for the page and for nothing it already has.
// Only on the public site: the build puts it there as sw.js (site-files.mjs), the local server does not know it.
//
// Why. GitHub Pages lets every file go stale after ten minutes, and that cannot be set. From then on each file is asked
// for again, and half of them are sent again in full although nothing has changed: the tag they are compared by is the
// second at which a server unpacked the site, and its servers do not unpack it in the same second. After a push all are.
//
// How. The page itself is always asked for first, so a push is seen at the next visit. It names the list of its files
// (site-files-*.json), each with a mark made from what is in it. A file whose mark is known comes from here. One whose
// mark is new is fetched, compared with its mark, and kept. What is not in the list (games, videos) is not touched.
const BASE = new URL("./", location.href).pathname, STORE = "red-site-files", NOTE = `${BASE}site-files`
const NAMES_ITS_LIST = /<meta name="site-files" content="([\w.-]+)"/
const MAY_BE_LISTED = /^(?:(?:assets|fonts|src)\/.+|[\w.-]+\.(?:js|png|svg|ico))$/
let opened = null
const store = () => (opened ||= caches.open(STORE)), pause = (ms) => new Promise((done) => setTimeout(done, ms))
const kept = (path, mark) => `${BASE}${path}?${mark}`

// The list of the page that was opened last: { path: mark }.
let name = "", list = null
const read = async (which) => {
  const cache = await store()
  let answer = await cache.match(BASE + which)
  if (!answer) {
    answer = await fetch(BASE + which, { cache: "no-cache" })
    if (!answer.ok) throw new Error(`${answer.status} ${which}`)
    await cache.put(BASE + which, answer.clone())
  }
  return answer.json()
}
const use = (which) => {
  if (which !== name || !list) { name = which; list = which ? read(which).catch(() => { name = ""; return null }) : Promise.resolve(null) }
  return list
}
// The browser ends this script when nothing is going on, and starts it again: then the note says which list it was.
const recall = () => (list ||= noted().then(({ now }) => (name ? list : now ? use(now) : null), () => null))
const noted = async () => (await (await (await store()).match(NOTE))?.json()) || {}
const note = async (what) => (await store()).put(NOTE, new Response(JSON.stringify(what)))
const remember = async (which) => { const { now } = await noted(); if (now !== which && which === name) await note({ now: which, before: now }) }

// A listed file goes to the page without GitHub's "good for ten minutes": the page would show it again by itself, without
// asking here, also after the next push.
const plain = (body, answer) => new Response(body, { headers: { "content-type": answer.headers.get("content-type") || "", "cache-control": "no-cache" } })
const markOf = async (bytes) => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)).subarray(0, 6))).replaceAll("+", "-").replaceAll("/", "_")
// Nothing is kept that is not what the list says: not an error page, not a copy from before the push.
const keep = async (path, mark, answer) => {
  const bytes = await answer.arrayBuffer()
  if ((await markOf(bytes)) !== mark) return
  await (await store()).put(kept(path, mark), plain(bytes, answer))
}

const page = async (event) => {
  const { request } = event, at = new URL(request.url).pathname
  recall()
  let answer = null
  try { answer = await fetch(request, { cache: "no-cache" }) } catch {}
  // Without a line, or while GitHub has none to give, the page as it was last seen.
  if (!answer || answer.status >= 500) return (await (await store()).match(at)) || answer || Response.error()
  if (!answer.ok || !/text\/html/.test(answer.headers.get("content-type"))) return answer
  const html = await answer.clone().text(), which = NAMES_ITS_LIST.exec(html)?.[1] || ""
  // A page that names no list (this script was given up, or it is not a page of the site) is left to the network.
  use(which)
  if (!which) event.waitUntil(store().then((cache) => cache.delete(NOTE)))
  else event.waitUntil(remember(which).then(() => pause(6000)).then(() => settle(which, at, html)).then(() => ahead(which)))
  return answer
}

const file = async (event, path) => {
  const mark = (await recall())?.[path], cache = await store()
  const here = mark && (await cache.match(kept(path, mark)))
  if (here) return here
  let answer = null
  try {
    answer = await fetch(event.request, mark ? { cache: "no-cache" } : {})
    // GitHub refuses a file now and then (503); it has it a moment later.
    if (answer.status >= 500) { await pause(300); answer = await fetch(event.request, { cache: "no-cache" }) }
  } catch {}
  if (mark && answer?.status === 200) { event.waitUntil(keep(path, mark, answer.clone())); return plain(answer.body, answer) }
  if (answer?.ok) return answer
  // A page that was open during a push asks for a file of the build before it, which is gone there but may be here.
  return (await cache.match(BASE + path, { ignoreSearch: true })) || answer || Response.error()
}

// Later, when the page has long been there: it is kept for when there is no line, and after a push what neither its list
// nor the one before it names is thrown away. Only by the page that was opened last. A page of the build before, opened a
// moment earlier, would otherwise throw away what belongs to the newer one, and bring its own list back into force: whoever
// pushed and looked again within these seconds saw an old picture.
const settle = async (which, at, html) => {
  if (which !== name) return
  const cache = await store(), { now, before, clean } = await noted()
  if (html && (clean !== which || !(await cache.match(at)))) await cache.put(at, new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }))
  if (now !== which || clean === which) return
  const names = [which, before].filter(Boolean), lists = await Promise.all(names.map((one) => read(one).catch(() => null)))
  if (lists.includes(null)) return
  const named = new Set([NOTE, ...names.map((one) => BASE + one), ...lists.flatMap((marks) => Object.entries(marks).map(([path, mark]) => kept(path, mark)))])
  for (const { url } of await cache.keys()) {
    const at = decodeURI(url.slice(location.origin.length))
    if (which !== name) return
    if (!at.endsWith("/") && !named.has(at)) await cache.delete(url)
  }
  await note({ ...(await noted()), clean: which })
}

// The scripts a project brings along when it is opened, for whoever comes back: they are there at once, and a page that
// is still open when the next push takes them off the server has them.
const ahead = async (which) => {
  const cache = await store(), was = await noted()
  if (which !== name || was.now !== which || was.ahead) return
  for (const [path, mark] of Object.entries((await read(which).catch(() => null)) || {})) {
    if (name !== which) return
    if (!/^src\/shared-/.test(path) || (await cache.match(kept(path, mark)))) continue
    const answer = await fetch(BASE + path).catch(() => null)
    if (answer?.status !== 200) return
    await keep(path, mark, answer)
  }
  await note({ ...(await noted()), ahead: true })
}

// The first visit went without this script. What it has loaded lies in the browser's own cache for ten minutes: it is
// taken from there, one after the other, and so the second visit is a quick one already.
const takeOver = async (which, have) => {
  // (Another page may have been opened since.)
  if (name && name !== which) return
  const marks = await use(which), cache = await store()
  await remember(which)
  for (const url of marks ? have : []) {
    const path = decodeURIComponent(new URL(url).pathname.slice(BASE.length)), mark = marks[path]
    if (!mark || !url.startsWith(location.origin + BASE) || (await cache.match(kept(path, mark)))) continue
    const answer = await fetch(BASE + path, { cache: "force-cache" }).catch(() => null)
    if (answer?.status === 200) await keep(path, mark, answer)
  }
  if (marks) await settle(which)
}

addEventListener("install", () => skipWaiting())
addEventListener("activate", (event) => event.waitUntil(clients.claim()))
addEventListener("message", (event) => { if (event.data?.files) event.waitUntil(takeOver(event.data.files, event.data.have || [])) })
addEventListener("fetch", (event) => {
  const { request } = event, url = new URL(request.url)
  if (request.method !== "GET" || url.origin !== location.origin || !url.pathname.startsWith(BASE)) return
  // Whatever goes wrong in here (a full disk, a window that keeps nothing), the network has the last word.
  const plainly = () => fetch(request)
  if (request.mode === "navigate") { if (request.destination === "document") event.respondWith(page(event).catch(plainly)); return }
  const path = decodeURIComponent(url.pathname.slice(BASE.length))
  if (!request.headers.has("range") && MAY_BE_LISTED.test(path)) event.respondWith(file(event, path).catch(plainly))
})
