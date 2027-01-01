import { writeFile } from "node:fs/promises"
import { join } from "node:path"

// node scripts/older-files.mjs <folder of the built site> <address of the site> <names of its scripts and styles ...>
//
// GitHub puts a new site in the place of the old one, all of it at once. A page that is open meanwhile goes on with the
// scripts it has, and fetches the others only when it needs them: they were gone, and its booklets did not open any more
// until it was loaded anew. So the scripts and styles that made way in the last week stay online beside the new ones.
// They are named by their contents, so none stands in another's place. files.json, which this writes, says which belong to
// the site of now, and since when the others do not. Called by build.mjs on GitHub, when the site itself is made.
const [out, site, ...names] = process.argv.slice(2)
const DAYS = 7, MOST_BYTES = 100e6, WAIT_MS = 60e3
const NAMED_BY_CONTENTS = /^[\w-]+-(?:[A-Z0-9]{8}|[0-9a-f]{12})\.(?:js|css)$/
const now = Date.now(), signal = AbortSignal.timeout(WAIT_MS), older = {}
const writeList = () => writeFile(join(out, "src", "files.json"), JSON.stringify({ now: names, older }))

// Three times, but for what is not there: a file that is missed once is off the list for good.
async function get(path) {
  for (let go = 1; ; go += 1) {
    let status
    try {
      const answer = await fetch(`${site}/${path}`, { signal })
      if (answer.ok) return new Uint8Array(await answer.arrayBuffer())
      status = answer.status
      // (Node 24 before 24.24 could break down over an answer that was left unread.)
      await answer.body?.cancel()
    } catch (error) { status ??= error.message }
    if (go === 3 || status === 404 || signal.aborted) throw new Error(`${path}: ${status}`)
    await new Promise((again) => setTimeout(again, 400 * go))
  }
}

// First of all, so that the next version finds this one's names whatever happens here.
await writeList()
try {
  const online = JSON.parse(new TextDecoder().decode(await get("src/files.json")))
  const since = { ...online.older, ...Object.fromEntries(online.now.map((name) => [name, now])) }
  const waiting = Object.entries(since)
    .filter(([name, gone]) => !names.includes(name) && NAMED_BY_CONTENTS.test(name) && now - gone < DAYS * 864e5)
    .sort(([, a], [, b]) => b - a)
  let bytes = 0
  const fetchNext = async () => {
    while (waiting.length && bytes < MOST_BYTES) {
      const [name, gone] = waiting.shift()
      try {
        const contents = await get(`src/${name}`)
        bytes += contents.length
        await writeFile(join(out, "src", name), contents)
        older[name] = gone
      } catch (error) { console.warn(`Not kept: ${error.message}`) }
    }
  }
  await Promise.all(Array.from({ length: 16 }, fetchNext))
  await writeList()
  console.log(`Kept ${Object.keys(older).length} files of older versions, ${(bytes / 1e6).toFixed(1)} MB`)
} catch (error) { console.warn(`No older files kept: ${error.message}`) }
