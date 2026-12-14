# Handoff: hanging print scenes (Hohhot's badge and pole banners)

> Last checked: 13 December 2026, about 19:30 PST, by Claude in the engine session (the pole's slow turn added since 18:30).
> Not committed. `docs/` is not rebuilt.
> Next agent: read **Status** and **How to continue** first, and update this file when you hand off.
> The book engine has its own handoff: `print-mockup-HANDOFF.md`.

## What Red asked

On 13 December Red sent three reference photographs and the Hohhot finals:
1. Badges hung on black braided cords through metal eyelets at both top corners.
2. Badges on a flat black lanyard with a satin-metal badge clip.
3. Two street banners on a black pole, with clamp collars and arms ending in ball finials.

Red asked:
- 「Hohhot 的 specimen 还有poster等都有更新，我希望你能够按照这几个图片里把bage，挂绳等的建模，还有Poster的柱子的建模都给我做出来，然后把我的poster mount在上面」
- Then: 「如果我拖拽它的话可以旋转它，同时也可以放大缩小。」
- Then, circling the pole: 「同时我希望这个能够缓慢的旋转，在用户的cursor移动到这个区域内的时候就停止旋转（只allow用户自己拖拽的旋转）」

On the same day Red asked for the book's zoom to bleed out with no invisible frame. A side session did that in `print-mockup.js`. This engine zooms the same way.

## Status

### What is on the site

In the Hohhot drawer (`src/type3-cases.js`), after the specimen plates:

1. **The Posters** (`kind: "hang"`, scene `hohhot-banners`): the 36 × 72 in poster in its two colourways as banners on one street pole. White on black hangs on the left, black on white on the right.
2. **The Badge** (scenes `hohhot-badge-cord` and `hohhot-badge-lanyard`): the 6 × 9 in badge, front and back, hung two ways side by side. On a phone the two are stacked.
3. **The Print Files** (plates): both posters and both sides of the badge, flat, for the lightbox.

Other Hohhot changes:
- The booklet pages are the final print file.
- The drawer opens on spread 4 (pp. 8–9).
- The card date is 12/13/2026.
- The notes say "final print file of 13 December 2026".

### How it looks

The page is the wall. There is no backdrop and no frame.
- **Badges:** each stage hangs from the plates' 3 px ink rule. The cords and the strap run out of the stage under the rule.
- **Pole:** runs between a top and a bottom rule.

Materials:
- **Badge card:** the book's paper shading (fibre tile, sheen), 1 mm thick with rounded corners. The eyelet holes are punched through.
- **Eyelets:** rolled dark-nickel grommets.
- **Clip:** satin nickel. One plate down each face over the card's edge, with dome rivets, side lugs and a crimp.
- **Cord:** braided black, with a chevron relief.
- **Strap:** woven black webbing, about 15 mm wide.
- **Pole:** black powder coat, Ø 114 mm. Clamp collars carry two hex-socket bolts each.
- **Arms:** Ø 25 mm, on socket stubs, ending in ball finials.
- **Banners:** knitted polyester printed with the poster.
  - Pole pockets wrap the arms, with stitched hems.
  - From behind, the print shows through mirrored.
- **Light:** a studio softbox from the upper left, near the camera axis.
  - Soft shadows on the wall are drawn premultiplied over the page.
  - Metal reflects an analytic studio rather than the key light.

### How it moves

A drag turns what it takes hold of:
- **On cords:** a badge turns up to about 69°. Further and the cords would cross. The bifilar suspension lifts and returns it.
- **On a lanyard:** a badge turns all the way round. The strap twists along its length, and its twist brings the badge back.
- **The pole:** turns with both banners about its axis. A flick keeps it turning until friction stops it; a double click, or `0`, brings it home.
- **The pole on its own:** left alone it turns slowly, a turn every 48 s (`AUTO_TURN`), easing in over about 1.6 s. While the scene is engaged it slows to a stop under the same friction as a flick, and only a hand turns it. When the scene is free again, the slow turn eases back in from wherever the pole is.
  - Engaged: the pointer over the stage; a finger on it, and for 2.5 s after the finger lifts; keyboard focus (not the focus a press gives); a zoom; a hold.
  - It does not turn with reduced motion, and off screen nothing is drawn and nothing turns.
- **The cloth:** bows against the air while the pole turns and ripples when it stops. It is a membrane, held at the pockets and under tension down the banner.

Badges are XPBD rigid bodies (`print-hang-model.js`):
- inextensible ropes;
- a soft angular constraint for the hand;
- anisotropic air drag: a card is held back hard face-on and hardly edge-on.

They hang 110 mm in front of the wall, so they turn without touching it.

When a body has nearly stopped where it started, it is put back exactly. Its resting picture is the first one again, to the pixel; the audit checks this.

Keys: ← → give a turn. Reduced motion: nothing turns; zoom still works and changes at once.

### Zoom

Zoom works as in the book:
- **To zoom:** pinch on a trackpad or touch screen, Ctrl/⌘ + wheel, or `+ −`. It goes up to 3× about the pointer.
- **To move the view:** a plain scroll, a two-finger drag, or a drag off the objects. A drag on an object still turns it.
- **To zoom out:** `Esc`, `0` or a double click. Esc does not close the drawer.

Zoomed, the canvas moves into `body > .ph-lift`:
- The layer sits at z 21, like the book's `.pm-lift`, and is placed in document coordinates, so it scrolls on the compositor.
- It covers the window, plus room above and below that shrinks to fit a 10.5 MP budget at the stage's own device scale.
- Its hit surface is clipped to the objects' outlines, so the page beside them still takes clicks.

The hand-over is seamless:
- Both canvases sit on the device pixel grid at the same scale, multisampled 2×.
- At 1× the lifted canvas is clipped to the stage, minus the band the sticky title bar covers (found by hit-testing).
- Between 1× and 1.15× the clip opens to the canvas's edges. What lay past the rules, or under the chrome, comes out as the zoom grows.
- Measured: the first lifted frame differs from the stage's last by at most 8 levels on a few edge pixels.

### Files

New:
- `src/print-hang.js`: controller (layout, input, zoom and lift, frame loop, test hooks).
- `src/print-hang-scenes.js`: the badge and banner scenes (meshes, materials, physics, picking).
- `src/print-hang-model.js`: maths, mesh builders, camera with loupe, XPBD world, membrane.
- `src/print-hang-renderer.js`: WebGL2 (a 2× multisampled target, shadow mask, scissor, textures).
- `src/print-hang-shaders.js`
- `src/print-hang-data.js`: scene ids, art paths, labels.
- `src/print-hang.css`
- `scripts/audit-print-hang.mjs` (`npm run audit:print-hang`)
- Artwork:
  - `public/assets/print-hang/` (posters as grey PNG, badge JPEGs, each with an `hd/` copy);
  - `public/assets/case-study/type3/hohhot-poster-*.jpg` and `hohhot-badge-*.jpg`.
  - The four old `hohhot-poster-1…4.jpg` are no longer used. They are still in the folder for Red to delete or keep.

Changed:
- `src/print-mockup-entry.js`: mounts `[data-print-hang]` hosts, and `printSectionRenderers.hang` renders the section.
- `src/main.js`: two lines, the import and `Object.assign(extraSectionRenderers, printSectionRenderers)`.
- `src/styles.css`: `.case-hang-*`, after `.case-print-lead`.
- `src/type3-cases.js`
- `package.json`: the audit script.
- `public/assets/booklets/hohhot-*.jpg` and `hd/hohhot-*.jpg`: re-rendered from the final.

The builder and the exact source paths are outside the repo, in `~/Downloads/print-hang-assets/README.md`.

### Verified

- `audit-print-hang` passes at 1440 × 900 (2×) and 390 × 844 (3×). It covers:
  - the pole's slow turn: it turns left alone, stops under the pointer, turns again when the pointer leaves, and not at all with reduced motion;
  - mount, artwork and device pixels;
  - no idle loop;
  - identical pixels for an identical state;
  - a drag turns each object the way the hand moves;
  - cord limit and full lanyard turn;
  - rest returns to the first picture exactly;
  - the pole stays turned and comes home on request;
  - zoom lifts and returns, picture unchanged;
  - first lifted frame equals the stage's picture under a sticky bar;
  - Escape zooms out only;
  - reduced motion, WebGL unavailable, destroy, and no sideways scroll.
- The four print audits (physics, render budget, assets, mockup) still pass.
- In the real Hohhot drawer (dev server, headless Chromium):
  - all three scenes mount with no console errors;
  - Ctrl+wheel zooms to 2.9× over the title bar and the site header;
  - a drag while zoomed turns a badge;
  - Escape zooms out with the drawer still open;
  - with a real mouse: the pole turns on its own, stops 2–3 s after the pointer comes in, still turns by hand, and turns again once the pointer leaves; off screen its frame count and angle stay put;
  - with touch at 390: a tap stops the slow turn, which comes back about 2.5 s later;
  - the booklet lead opens on pp. 8–9.
- Production bundle (esbuild in memory): `print-hang` is its own lazy chunk, 66 kB minified.

### Not verified

- A real mouse, trackpad and phone by hand. Everything above ran in headless Chromium (SwiftShader).
- Safari's gesture events.

## Decisions for Red

- **Black versions of the badge.** The reference photographs show a black badge as well. The final file is white only, so only white is shown.
- **The T-shirt** is still named in "Pieces" but is not in the final folder and is not shown.
- **The slow turn's speed.** A turn every 48 s; `AUTO_TURN` in `print-hang-scenes.js`. The badges do not turn on their own (Red circled the pole).
- **The Hohhot drawer is now tinted grey.** The new booklet cover is black, and the drawer takes a little of its card's colour (site behaviour, `--project-detail-theme`).

## How to continue

- Node: `/Applications/ChatGPT.app/Contents/Resources/cua_node/bin/node`. Playwright: `~/.cache/codex-runtimes/.../playwright`.
- **Test hooks** (`host.printHang.test`):
  - `state()`;
  - `press(x, y)`, `move(x, y)` and `release()`, in stage px;
  - `advance(seconds)`;
  - `zoom(s, x, y)`;
  - `lift()`, which lifts at 1× for a look;
  - `snapshot()`;
  - `project(worldPoint)`;
  - `hover(on)`: the pointer over the stage, which stops the pole's slow turn.
- **Tuning:**
  - **Materials:** `MATERIALS` and `STUDIO` in `print-hang-scenes.js`.
  - **Studio reflection:** `studio()` and `SOFTBOX` in the shaders.
  - **Badge physics:**
    - `body.drag`;
    - `world.twists` (lanyard stiffness);
    - turn compliance `4e-10`;
    - cord turn limit 1.2 rad.
  - **Pole:** `spin` (follow ω 26, friction 1.7/s, slow turn `AUTO_TURN`, its ease 1.6 s) and `membrane.wind`.
- **Adding a scene:** an entry in `print-hang-data.js` and a builder in `print-hang-scenes.js` that returns:
  - `bounds`, `anchorTop`, `zRef`, `distance`, `light`, `wall`, `textures`;
  - `step`, `draws`, `pick`, `grab`, `drag`, `release`, `nudge`;
  - `outlines`, `rest`, `state`.
- Shared files: re-read `main.js`, `styles.css`, `type3-cases.js` and `print-mockup-entry.js` before editing. Other sessions work in this checkout.
