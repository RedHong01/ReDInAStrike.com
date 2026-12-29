// The very geometry the book engine draws at a few poses, for render.py: a
// booklet of blank white paper (Pitchfork's format and stock), one page in the air.
//
//   node scripts/shadow-reference/scene.mjs scenes.json
//   blender -b --factory-startup -P scripts/shadow-reference/render.py -- scenes.json scripts/shadow-reference
import { writeFile } from "node:fs/promises"
import { bookCamera, bookLayout, createGrid, fillLeaf, foldTilt, leafPose, restingBend, softBox, stackEdges, stackPose, studioLight, TABLE } from "../../src/print-paper-model.js"
import { paperStocks, printPublications } from "../../src/print-mockup-data.js"
import { poses, view } from "./poses.mjs"

const book = printPublications.pitchfork, stock = paperStocks[book.stock], aspect = book.aspect
const settings = { ...stock, light: -0.52, lightElevation: 55, softness: 0.6 }
const layout = bookLayout(book, settings, stock)
const scenes = poses.map(({ name, direction, theta }) => {
  const scene = layout.scene(3, { direction }), meshes = []
  const add = (kind, { vertices, indices }) => meshes.push({
    kind,
    v: Array.from({ length: vertices.length / 8 }, (_, i) => [...vertices.subarray(i * 8, i * 8 + 3)]),
    f: Array.from({ length: indices.length / 3 }, (_, i) => [...indices.subarray(i * 3, i * 3 + 3)]),
  })
  for (const stack of scene.stacks) {
    const pose = stackPose({ side: stack.side, aspect, mech: layout.inner, rise: stack.rise, base: stack.base })
    add("stack", fillLeaf(createGrid(64, 26), pose))
    add("edge", stackEdges(pose, stack.top, stack.leaves))
  }
  const { leaf } = scene, mech = layout.mechanicsFor(leaf.leafIndex), grip = [0.97, -aspect * 0.32]
  add("leaf", fillLeaf(createGrid(64, 26), leafPose({ theta, bend: restingBend(theta, mech), tilt: foldTilt(grip, aspect, mech, 0, null), grip, aspect, mech, side: leaf.side, rise0: leaf.rise0, rise1: leaf.rise1, base0: leaf.base0, base1: leaf.base1 })))
  return { name, meshes }
})
const camera = bookCamera({ stageWidth: view.stage[0], stageHeight: view.stage[1], aspect, center: 0 })
await writeFile(process.argv[2], JSON.stringify({ scenes, light: studioLight(settings, [1, 1, 1]).direction, softBox: softBox(settings.softness), table: -TABLE, eye: camera.distance, half: camera.halfH * view.size[1] / view.stage[1], size: view.size }))
console.log(`${scenes.length} poses → ${process.argv[2]}`)
