import { mkdir, readFile, rm, cp, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { productionAssets } from "./production-assets.mjs"
import { listLink, siteFiles, starter } from "./site-files.mjs"

const root = resolve(".")
// Published from here by .github/workflows/publish.yml, on every push to main.
const dist = join(root, "dist")
const faviconVersion = "20260904"
// Every project opens as a drawer on the home page, so none of these is a page
// of its own any more. They stay in the build because a project URL is still a
// working address: the shell boots, trades the address for home, and opens that
// project's drawer. Dropping the folders would hand those links to 404.html,
// whose relative base cannot resolve assets from a nested path.
const routes = [
  "",
  "serialdeminer",
  "pitchfork",
  "analog-game",
  "myfridge",
  "assethub",
  "uiux-prototype",
  "bns_gdd",
  "curtain",
  "frontrooms-3d",
  "butter-beatdown",
  "service-game-ui",
  "alt-controller-2025-a",
  "shroom-pot-showdown",
  "service-game-ui-2",
  "alt-controller-2025-b",
  "game-prototype",
  "alt-controller-2025-c",
  "to-be-chosen",
  "ongoing-game-project",
  "narrative-design-document",
  "enlargements",
  "off-screen",
  "hohhot",
]

function baseFor(route) {
  return route ? "../" : "./"
}

function faviconLinks(base) {
  return [
    `<link rel="icon" type="image/png" sizes="64x64" href="${base}favicon.png?v=${faviconVersion}" />`,
    `<link rel="icon" type="image/svg+xml" href="${base}favicon.svg?v=${faviconVersion}" />`,
    `<link rel="shortcut icon" href="${base}favicon.png?v=${faviconVersion}" />`,
    `<link rel="apple-touch-icon" sizes="180x180" href="${base}apple-touch-icon.png?v=${faviconVersion}" />`,
    `<link rel="apple-touch-icon-precomposed" sizes="180x180" href="${base}apple-touch-icon-precomposed.png?v=${faviconVersion}" />`,
    `<link rel="mask-icon" href="${base}favicon.svg?v=${faviconVersion}" color="#454545" />`,
  ].join("\n    ")
}

function renderTemplate(base, list) {
  return template
    .replace(/    <!-- LOCAL_FAVICON_START -->[\s\S]*?<!-- LOCAL_FAVICON_END -->\n/, "")
    .replace("<!-- BUILD_FAVICONS -->", `${faviconLinks(base)}\n    ${listLink(list)}`)
    .replace("</body>", `  ${starter}\n  </body>`)
    .replaceAll("%BASE%", base)
}

// The trials and their panel are for the local server only (src/trials/).
const page = (await readFile(join(root, "index.html"), "utf8"))
  .replace(/    <!-- LOCAL_TRIALS_START -->[\s\S]*?<!-- LOCAL_TRIALS_END -->\n/, "")
const production = await productionAssets(root, page)
const template = production.template

async function writeSite(outRoot, { clean = false } = {}) {
  if (clean) await rm(outRoot, { recursive: true, force: true })
  await mkdir(outRoot, { recursive: true })
  await cp(join(root, "public"), outRoot, { recursive: true })
  await cp(join(root, "src"), join(outRoot, "src"), { recursive: true, filter: (from) => from !== join(root, "src", "trials") })
  await production.write(outRoot)
  const { name: list, count } = await siteFiles(root, outRoot)

  for (const route of routes) {
    const html = renderTemplate(baseFor(route), list)
    const outDir = route ? join(outRoot, route) : outRoot
    await mkdir(outDir, { recursive: true })
    await writeFile(join(outDir, "index.html"), html)
  }

  await writeFile(join(outRoot, "404.html"), renderTemplate("./", list))
  console.log(`${count} files in ${list}`)
}

await writeSite(dist, { clean: true })

console.log(`Built ${routes.length} routes to ${dist}`)
