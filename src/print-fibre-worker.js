// Makes the paper fibre tiles away from the main thread (primeFibre in
// print-paper-renderer.js).
import { FIBRES } from "./print-paper-renderer.js"

addEventListener("message", ({ data: key }) => {
  const made = FIBRES[key].make(FIBRES[key].size)
  postMessage({ key, made }, made.fibre ? [made.fibre.buffer, made.marks.buffer] : [made.buffer])
})
