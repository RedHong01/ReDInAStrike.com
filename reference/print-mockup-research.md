# Print mockup engine: research and implementation

Reviewed 12 December 2026. Sources are first-party project pages, demos and documentation, plus a hands-on teardown of Paper Mono. The presentation patterns below describe the inspected examples; they are not a statistical survey of all professional portfolios.

Version 2 of the engine (this document's sections 1–5) replaces the first pass described at the end. Status and next steps for whoever picks this up are in `reference/projects/print-mockup-HANDOFF.md`.

## 1. Benchmark: Paper Mono teardown

[Paper Mono](https://paper.design/mono) is the reference Red chose. It was taken apart on 12 December 2026 in desktop Chrome at 1440×900 and a device pixel ratio of 2, by dragging pages with synthetic pointer events, capturing frames mid-gesture, and reading the DOM and WebGL context attributes. No source code was read or copied; everything below is observed behaviour.

| Aspect | What Paper Mono does | What this engine now does |
| --- | --- | --- |
| Camera | Straight down, with perspective. At rest the open magazine reads as a flat, undistorted print; a page that lifts grows towards the viewer, which is how the lift reads from above. | Same: top-down perspective (32° vertical field), viewing angle 0° by default. The tilt slider remains for a product-shot angle. |
| Canvas | WebGL2 with MSAA at the full device pixel ratio (a 3576×2470 backing store for a 1788×1235 CSS canvas). The canvas is about 156% of the magazine's box and offset by −28%, so a lifted page and its shadow are never clipped. | WebGL2 at exact device pixels, without MSAA: paper edges carry analytic coverage instead. Embedded, the canvas runs the full width of the drawer's lead, 30% of the stage above and 70% below, so a lifted page and its whole shadow are never clipped. The lead clips sideways, so the page never scrolls sideways. While a page turns, the magazine comes out over the page's sticky headers (third pass, see the handoff). |
| Where you hold it | The held point leads. A bottom-corner pull curls the bottom corner first along a diagonal; a top-corner pull curls the top; a mid-edge pull lifts the fore-edge evenly. | Same, from a physical model (section 3): the fold runs perpendicular to the pull, a corner grip adds a diagonal that grows with softness, a grip near the spine swings the leaf instead of curling it. |
| Mid-turn | The leaf stands nearly vertical; the top lags behind the held bottom corner; past the spine the back face shows and the leaf lands corner-first. | Same. |
| Release | Lands in roughly 300 ms with a soft ease-out; a small curl at the fore-edge settles within about a second. | 96% of the remaining angle in 0.35 s, a slight trailing wobble, settled by about 0.8 s. |
| Shadow | Large, soft and light grey. It grows and drifts as the page rises and falls across the revealed page. | A shadow with the leaf's own shape, from a light of a certain size: clear where the paper touches, softer with height (section 2). |
| Light and paper | A broad sheen sweeps across the bent leaf; the gutter is darker on one side; paper grain is visible. | Broad GGX sheen, binding shade, fibre texture with specular anti-aliasing (section 4). |
| Loading | A placeholder image until the opening spread is ready, then the canvas fades in. Pages within two spreads are prioritised; all 28 pages load in the background. Loading state is exposed as data attributes. | Flat placeholder until the visible pages are ready, then a fade. Pages one and two turns away are preloaded first, inside a bounded pool (10 textures, 112 MiB) rather than the whole book. |
| Input | A separate hit layer sits over a canvas that takes no pointer events; touch pans vertically and pinch-zooms. | Same. |

## 1b. Where the object goes on the page

Measured on 12 December 2026 in Chrome at 1440×900, by reading the position and size of the first large image, video or canvas on each case study.

| Site | First object on the page | Width | Frame |
| --- | --- | --- | --- |
| [Made Thought — G.F Smith](https://madethought.com/work/gf-smith/) | Full-bleed hero at the very top, 1425×780; the project title comes after it (y = 810). | 99% | None |
| [Order — Work & Co](https://order.design/project/work-and-co) | A 1200×800 book image at y = 295, before the project title (y = 1138). | 83% | None |
| [Pentagram — La Nouvelle Maison](https://www.pentagram.com/work/la-nouvelle-maison) | A 1377×858 spread image directly under the title (y = 351); every following image keeps the same full width. | 96% | None |
| [Paper Mono](https://paper.design/mono) | The interactive magazine right after the type hero, 1146×792, with a canvas that spills past its box. | 80% | None |

The pattern is consistent:

- The publication is the first thing after the title, sometimes before it.
- It runs at, or close to, the full window width.
- It is about one screen tall.
- It has no border, panel, title bar or settings around it.
- The written pitch follows it.

**What changed on this site.** Both print drawers (Pitchfork and Untitled Sans) now open on the mockup:

- **Position:** first in the drawer body, before the pitch copy, where it previously sat inside a 900 px box halfway down the plates section.
- **Size:** the same full-window field and edge as the plates (`.case-print-lead` in `src/styles.css`, next to `.gdd-plates`), about one screen tall.
- **Frame:** none, no backdrop, and no title, since the drawer header already names the project.
- **Caption:** one mono line for the page count, how to hold the page, ← →, Book/Sheet, and "Paper & light ↗", which opens the studio on the same page and settings.
- **Opening page:** a spread rather than the closed cover, which the card already shows. Pitchfork opens on the contents (pages 4–5); Untitled Sans on pages 2–3.
- **Untitled Sans hero image:** dropped while the mockup leads, because it was the booklet's own cover.
- **Studio:** Shift+M keeps the full tool with every control.

## 2. Stability: why content was unstable on the paper

**The approach, confirmed.** Both versions render the original page images live in WebGL; nothing is a pre-built model or video. Real-time rendering is not what made the paper unstable. Five specific choices in version 1 were:

1. **Shadow-map acne.** The shadow was a 768² depth map spread over more than two page widths, re-rendered every frame of a turn and compared with a small fixed bias. On a curved, moving leaf that produces bands that crawl across the page and the pages beneath it.
2. **A resampled canvas.** On a 2× screen, a 1223×660 stage got a 2194×1184 backing store (1.79×), so the browser rescaled every frame. When anything moved, the rescale phase changed, and small type shimmered.
3. **Coplanar surfaces.** The turning leaf sat about 0.0009 page widths above the page under it, and its two faces were separate offset surfaces chosen by `discard`. Near the start and end of a turn they fought for the same pixels.
4. **A sliding camera.** When the cover opened, the camera centre was re-solved from the grip every frame, sliding the whole resampled frame.
5. **Foreshortening at rest.** A 13° orthographic tilt compressed type even when nothing moved.

**What replaced them.** The leaf's shadow is counted ray by ray from a soft box of a certain size, into a mask that lies on the paper (since 29 December; before that a coverage mask blurred by its mip chain, which read as a smudge). Either way there is no depth comparison to produce acne. The backing store matches device pixels. The leaf is one surface drawn twice with opposite face culling, plus a polygon offset, above layer-separated stack heights. The camera centre is a fixed function of the turn angle that the grip solve accounts for. The camera looks straight down.

**Measured (desktop Chrome, 2× screen, and headless Chromium):**

- Identical poses render identical pixels (maximum difference 0).
- While a leaf turns, the page that is not turning changes by 0 levels.
- Consecutive 0.01 rad steps change the frame by an even 0.26–0.27 mean levels, with no spikes.
- A frame costs about 0.25 ms of CPU; rebuilding the leaf mesh takes about 0.1 ms for 1,755 vertices.

**Pre-rendering, considered.** A video or image sequence would be perfectly stable but cannot respond to where the visitor holds the page, which is the point of the interaction. The engine keeps live geometry and makes its sampling stable. A pre-rendered turn remains a good choice for exporting video to social posts.

## 3. Page-turn physics: the grip is the focus

**Material.** Paper's resistance to bending is D = E·t³/12, where E is the elastic modulus and t the caliper. Its weight per area is w = g·grammage. Together they give the elastogravity bending length ℓ = (D/w)^(1/3): how much sheet can hold itself up. This single number separates the stocks. Newsprint is 63 mm, silk coated 89 mm, uncoated 100 mm and card 182 mm on a 216 mm page. Thickness enters cubed and weight separately, so the two sliders behave differently. The panel shows the live bending length.

**Shape.** The leaf is a developable surface, a sheet that bends without stretching. It has four parts:

- a hinge at the spine;
- a cylindrical bend from a fold line to the hand;
- gravity sag of any paper beyond the hand;
- a gutter curve where the page dives into the binding.

Each is a rotation or bend of a flat sheet. Across 162,000 test poses the paper keeps its size to within 0.021%, and the leaf never dips into the stack below.

**Where you hold it decides the fold:**

- The fold line runs perpendicular to the direction of pull, as in a flat fold where the crease bisects the held point and where it is pulled to.
- A corner grip adds a diagonal, because the unsupported side sags. The diagonal grows with softness and fades as the leaf lands.
- Bend length scales with ℓ, so newsprint curls about six times tighter than card under the same pull.
- A grip close to the spine has no lever: the same pull becomes rotation about the hinge.
- A grip inside the page lets the outer part sag under its own weight.

**Pinning.** Each frame solves for the leaf angle that puts the held point under the pointer on the table plane. The inverse is made monotonic and includes the camera's movement when the cover opens. The solve error is below 0.0001 page widths.

**Dynamics.**

- How quickly the page follows the hand depends on weight.
- How fast and how damped the bend answers depends on stiffness and weight, tuned from the sheet's first bending mode.
- Held paper leads with the hand and curls more when pulled fast. Released paper trails its own motion, then relaxes as it lands.
- A released page lands if the held point has crossed the spine, or if it is flicked at 2.6 rad/s or faster. Otherwise it returns.
- Integration runs at 240 Hz sub-steps, so 30, 60, 120 and 144 Hz displays trace the same path.

**Other gestures.** Resting the pointer near an edge lifts the corner at that point. A click turns the page from the clicked point. The arrow keys turn it from the lower corner.

## 4. Material and light

A flat page at rest reproduces the artwork's own values: ambient and key light are normalised so that only bends and lifts change brightness. Small type at rest therefore matches the original sheets.

- **Specular.** A broad GGX lobe, more like a softbox on paper than a point light on plastic. Ink gloss lowers roughness where there is ink.
- **Specular anti-aliasing.** Fibre normals lose length in their mip chain where fibres are too fine to resolve, and that lost length is turned into roughness (Toksvig). Bends widen the lobe according to how fast the normal changes across the screen. Grain therefore never sparkles in motion.
- **Fibre.** A deterministic, tileable fibre and formation texture, applied in page coordinates. It perturbs lighting only, never the artwork, and is weaker where there is ink.
- **Ink on stock.** Each stock sets the deepest black ink can reach and how much colour survives absorption into it. Newsprint is visibly duller; silk coated is untouched.
- **Show-through and transmission.** The reverse page shows faintly through thin stock. A leaf lit from behind glows with the reverse print.
- **Rough and absorbent stocks.** A stock can name its fibre tile. The groundwood tile of rough newsprint also carries marks: specks of bark and shive that darken bare paper, and the deepest pits of the tooth, where a solid shows bare paper. Ink spreading into an absorbent sheet darkens tints (dot gain); the spread itself, about 0.1 mm, is below a texel and is not drawn.
- **Newsprint.** ISO 12647-3:2013 puts newsprint's paper white at L* 85, a* 1, b* 5 on white backing: a warm light grey, not cream. Newsprint is 92–97 % opaque, yet its reverse shows about ΔL* −3 behind a solid, the mirror-image ghost readers know it by. Rough drawing newsprint is uncalendered, so it is bulkier, and its surface is a fine felt of short TMP fibre with flocs of about 3 mm and a few specks. Toner lies on it with a faint sheen and leaves the thin sheet wavy (`cockle`, a gentle wave fixed to the page).
- **See-through sheets.** A stock with `seeThrough` (rice paper) is drawn over the page it lies on, and the light crosses it twice. Rice paper of about 45 gsm (kozo) is about 50 % opaque; laid on printed text it keeps about 40 % of the text's contrast under a milky veil, and lifted a millimetre or two it blurs that text into grey shapes. The shader draws it premultiplied: its own colour over black (`tint`), plus `seeThrough` of the page under it, less where either face is printed or its fibre is dense. That sRGB blend is matched to the Kubelka–Munk result at paper white and at black text. Lifted, the page under it fades into an even glow within about 1.7 mm instead of blurring. Over the bare table it shows a light table, never whatever lies behind the canvas. Its own clouds and strands are pushed past the physical cancellation so they stay visible over a light page. A `wrapper` makes such a sheet a leaf of its own at each end of a book.
- **French fold.** A publication's `plies: 2` makes each leaf one sheet folded at the fore-edge and printed outside only: twice as thick and heavy, stiffer than one ply but less than a bonded sheet, with nothing showing through from the reverse.
- **Binding.** The binding valley receives less ambient light, and highlights roll off instead of clipping.

These are art-directed approximations, not a calibrated paper BRDF or an ICC soft proof. Foil and translucent film would need their own material models.

## 5. Implementation

**Files.**

- `src/print-paper-model.js`: material mechanics, the leaf geometry, book layout, grip solve, springs, camera, rays and meshes. It is pure maths, shared by the renderer, the controller and the audits.
- `src/print-paper-renderer.js`: the WebGL2 renderer, page textures (mipmapped, 16× anisotropic, at most one upload per frame) and the shadow mask.
- `src/print-paper-shaders.js`: GLSL ES 3.00 for the paper, stack edges, table and shadow mask.
- `src/print-mockup.js`: the controller, covering UI, input, turn state, frame loop, accessibility and test hooks. `mountPrintMockup(host, publication, { mode: "embed" | "studio", start, config, onOpenStudio })`.
- `src/print-mockup-data.js`: publications, page crops and stock presets, including each stock's elastic modulus.
- `src/print-mockup-entry.js` and `src/print-mockup.css`: lazy loading, the Shift+M studio, and styles.

**API.** `mountPrintMockup(host, publication)` returns:

- `next()`, `previous()`, `setView()`;
- `configure()`, `getConfig()` (preset version 2; version 1 presets still load);
- `getState()`, `getDiagnostics()`, `destroy()`.

`test` holds deterministic hooks:

- `advance(seconds)`, `pose()`, `drag()`, `release()`;
- `probe()` and `snapshot()` for pixels;
- `camera()`, `stage()`.

The hooks exist because a browser tab in the background throttles animation frames.

**Verification.** All of these pass:

- `npm run audit:print-physics`: material ordering, length preservation, clearance, endpoint continuity, grip focus, pinning, frame-rate independence, ray hits and budgets.
- `npm run audit:print-render-budget`: an instrumented WebGL2 context. No MSAA, every draw blended, 5 draws at rest and at most 8 during a turn, at most one upload per frame, the mask and mesh reused for material edits, and every resource released.
- `npm run audit:print-shadows`: the shadows against seven ray-traced pictures of blank paper (`scripts/shadow-reference`), as dark on the table as on the page, clear near the paper, no lines, nothing cut.
- `npm run audit:print-assets`: source JPEGs, crop bounds and undistorted proportions.
- `npm run audit:print-mockup`: headless Chromium at 1440, 390 and 320 px, 40 in-page checks each (including the frameless embed, pixel-exact turn start and end, and the full-width bleed), plus a forced WebGL failure, reduced motion, a real-mouse focus-ring check and a sticky-header check. Screenshots go to `AUDIT_OUTPUT_DIR`, or `/tmp/red-print-mockup` by default.
- `node scripts/build.mjs`: all 21 routes build.

## Professional references

| Reference | Presentation | Useful lesson for this portfolio |
| --- | --- | --- |
| [Paper Mono](https://paper.design/mono) | Interactive typographic specimens and a browsable digital publication. | The benchmark; see section 1. |
| [Pentagram — La Nouvelle Maison](https://www.pentagram.com/work/la-nouvelle-maison) | An image-led book case study, with cover and spread images. The project uses different uncoated and coated stocks for documentary and photographic sections. | Start with a legible editorial sequence. Paper choice is part of the design story. |
| [Read Only](https://www.readonly.work/) | Image sequences with publication, packaging and identity work, with material detail in the descriptions. | Material details and fabrication images; interactivity supplements the object. |
| [LeafThrough](https://github.com/dmtrbrl/leafthrough) | An MIT-licensed Three.js implementation whose author credits Paper Mono for deformation and interaction. Grain, ink gloss, show-through and spread layouts are separate options. | A technical checklist. This engine does not import its code. |
| [StPageFlip](https://nodlik.github.io/StPageFlip/) | A canvas or HTML page-turning library with soft and hard pages. | A document-reader option when HTML content matters more than material. |
| [Studio375 — Ten Years Away](https://ten.375.studio/) | An anniversary comic with 3D book navigation. [Its developer's account](https://tympanus.net/codrops/2026/07/08/ten-years-away-designing-an-interactive-comic-for-studio375s-tenth-anniversary/) describes Three.js sheets, gestures, GSAP animation and page sound. | Book entry and chapter transitions. |
| [Order — Work & Co](https://order.design/project/work-and-co) | A book case study as a sequence of book and layout images. | A confident cover, spread and detail rhythm. |
| [Made Thought — G.F Smith](https://madethought.com/work/gf-smith/) | Paper and print are the project: a collection book, paper samples, installations. | Material, thickness, edges and light deserve as much attention as cover artwork. |

[Andrew Hung's page-curl breakdown](https://andrewhungblog.wordpress.com/2018/04/29/page-curl-shader-breakdown/) describes a cylindrical curl whose axis follows the contact point and the pointer. Version 2 uses the same idea, constrained by a bound spine and driven by paper mechanics.

## Professional mockup makers and curated sources

These are sources of prepared presentation assets; they are not the developers of every portfolio that uses them.

| Maker or source | What the first-party site establishes | What to study |
| --- | --- | --- |
| [Mockup.Maison — Books](https://mockup.maison/collections/books) | Book and spread mockups with hands, binding, and natural or studio light, from photography rather than CGI. | Natural light, hands holding a publication, page edges. |
| [Bendito Mockup](https://benditomockup.com/) | Photographer collaborations and curated art direction. | Staging, props, colour relationships. |
| [Supply Family](https://supply.family/) | Independent makers including Mockup Maison, Bendito, Layers and Orbyt; testimonials from Order, Pentagram and Christopher Doyle. | Comparing presentation styles across makers. |
| [The Brand Identity Store](https://the-brandidentity.com/store) | Curated mockups, motion and presentation assets by named makers. | Contemporary graphic-design presentation. |
| [LS.Graphics — Books](https://www.ls.graphics/mockups/book-mockup) | Rendered book scenes: covers, spreads, stacks, binding details. | Controlled studio lighting and consistent camera setups. |

Recommended combination: Paper Mono for the interaction, Mockup.Maison for tactile and natural-light cues, and Order or Made Thought for editorial pacing.

## Version 1 (superseded)

The first pass, written by Codex earlier on 12 December 2026, used the following:

- an orthographic, tilted camera;
- a spine hinge with a heuristic curl;
- a per-frame depth shadow map;
- a pixel-budgeted canvas.

It did not track where the page was held, and section 2 lists why its surface shimmered. Its UI, publication data, studio workbench, presets and fallbacks carried over into version 2.
