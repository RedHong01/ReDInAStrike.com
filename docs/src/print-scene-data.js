// Real-time print scenes on the site (src/print-scene.js), by the id a drawer
// section names in data-print-scene. Each scene is baked in Blender: the
// diffuse light of its ground and walls is in lightmaps, everything that
// depends on where you stand (wet reflections, the silver's sheen, glass) is
// drawn live. The bake script and its README are outside the repository, in
// ~/Downloads/offscreen-poster-mockups/scripts/ (export_rt.py).
const base = (name) => `assets/print-scene/${name}/`

export const printScenes = {
  // OFF SCREEN (Type 3), the silver version of 2 November 2026: one metallic
  // silver on red transparent PET, as a backlit 1200 × 1800 mm panel in a
  // bus shelter at night (Red's pick of 13 December 2026).
  "offscreen-shelter": {
    base: base("offscreen-shelter"),
    still: "assets/case-study/type3/offscreen-silver-shelter.jpg",
    label: "The silver OFF SCREEN poster, silver ink on red film, in a backlit bus-shelter panel at night. Drag to look around it; pinch or Ctrl and scroll to come closer.",
    // the view the still was rendered from, and how far a hand may move it
    orbit: { target: [-1.98, 1.3, 0.58], yaw: [-30, 22], pitch: [-4, 10], distance: [1.5, 5.2] },
  },
}
