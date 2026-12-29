// What a picture of page heads (public/assets/booklets/fan/) was made from: the
// pages' own files and how they lie on the paper. make-card-pages.mjs writes it
// down, audit:print-assets asks it whether a picture is out of date.
import { createHash } from "node:crypto"
import { readFile } from "node:fs/promises"
import { FAN_STRIP } from "../src/print-paper-model.js"

export async function headsStamp(pages, aspect) {
  const hash = createHash("sha1").update(JSON.stringify([FAN_STRIP, aspect, pages.map((page) => [page.hd || page.src || null, page.crop || null])]))
  for (const page of pages) if (page.src) hash.update(await readFile(new URL(`../public/${page.hd || page.src}`, import.meta.url)))
  return hash.digest("hex")
}
