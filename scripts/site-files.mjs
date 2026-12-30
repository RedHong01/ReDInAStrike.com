import { transform } from "esbuild"
import { createHash } from "node:crypto"
import { readFile, readdir, writeFile } from "node:fs/promises"
import { extname, join, relative, sep } from "node:path"

// The list of the site's files, each with a mark made from what is in it, and the script that keeps them on the reader's
// machine by that list (service-worker.js says why and how). Games and videos are not in it: they are large, and a video
// is asked for in pieces.
const LISTED = new Set([".js", ".css", ".woff2", ".webp", ".avif", ".jpg", ".jpeg", ".png", ".svg", ".ico"])
const FOLDERS = ["assets", "fonts", "src"], LARGEST = 5_000_000

export async function siteFiles(root, outRoot) {
  const folders = await Promise.all(FOLDERS.map((name) => readdir(join(outRoot, name), { recursive: true, withFileTypes: true })))
  const top = await readdir(outRoot, { withFileTypes: true })
  const paths = [...top, ...folders.flat()].filter((entry) => entry.isFile() && LISTED.has(extname(entry.name).toLowerCase())).map((entry) => join(entry.parentPath, entry.name)).sort()
  const marks = {}
  for (const path of paths) {
    const bytes = await readFile(path)
    if (bytes.length <= LARGEST) marks[relative(outRoot, path).split(sep).join("/")] = createHash("sha256").update(bytes).digest().subarray(0, 6).toString("base64url")
  }
  const list = JSON.stringify(marks), name = `site-files-${createHash("sha256").update(list).digest("hex").slice(0, 12)}.json`
  await writeFile(join(outRoot, name), list)
  const { code } = await transform(await readFile(join(root, "scripts", "service-worker.js"), "utf8"), { minify: true, target: ["es2022", "safari15.4"] })
  await writeFile(join(outRoot, "sw.js"), code)
  return { name, count: Object.keys(marks).length }
}

// What the page says of it: the name of its list, and, once it has loaded and been looked at for a moment, that the script
// is wanted. The first time it also says what it has loaded, so that this need not be fetched again. Before that it asks for
// the full Chinese fonts, which the articles are set in and the front page is not (styles.css, "Red Noto Serif SC").
export const listLink = (name) => `<meta name="site-files" content="${name}" />`
export const starter = `<script>
      addEventListener("load", () => setTimeout(() => { for (const weight of [400, 600]) document.fonts.load(weight + ' 16px "Red Noto Serif SC"', "\\u2e80") }, 1500))
      if (location.protocol === "https:" && "serviceWorker" in navigator) addEventListener("load", () => setTimeout(async () => {
        const first = !navigator.serviceWorker.controller, files = document.querySelector('meta[name="site-files"]').content
        await navigator.serviceWorker.register(new URL("sw.js", new URL(document.body.dataset.base, location.href)))
        const { active } = await navigator.serviceWorker.ready
        if (first) active.postMessage({ files, have: performance.getEntriesByType("resource").map((entry) => entry.name) })
      }, 2500))
    </script>`
