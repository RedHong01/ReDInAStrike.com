# Handoff: hanging print scenes (Hohhot's badge and pole banners)

> Last checked: 13 December 2026, about 22:20 PST, by Claude in the side session that made the zoomed book bleed and the scene recordings, after the empty-press focus fix (below, "A press beside the pole"); `audit-print-hang` passes. Not committed, `docs/` not rebuilt. The entry before: about 20:00 PST, by Claude in the "Mockup shadow" side session, after the pole scene was let out over the top rule and the page chrome (below, "The top bleeds out"). Before that, the engine session's entry: the slow turn added at 19:30, then what turns may leave the stage, the badges' entrance and the rules holding while zoomed.
> Red's commit `507200c` ("1", 17:48, pushed, with `docs/` rebuilt) holds everything up to and including the slow turn; the overscan (what turns may leave the stage), the badges' entrance and the zoom's rule clip are not committed.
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
- Then, through the "Record the print mockup page turn" session, looking at the turning pole cut at the stage's edges: 「这边的这个旋转是可以出画的」
- Then, the same way, for the badge section: 「我希望这个section在用户刚画滑到这里的时候，这些名牌可以都甩下来，也就是在刚滑倒这里的时候最开始是不出现的」
- Then, circling the pole where it meets the top rule: 「然后在放大的时候上面的这个部分不要bleed out，其他的可以」
- Then, with a screenshot of the pole scene cut by the drawer's black title bar, circling the near banner's top: 「我希望上面也可以bleed out，之前做的限制规则可以取消」. Asked how the endless pole should then end, Red chose a ball cap above the rule.

On the same day Red asked for the book's zoom to bleed out with no invisible frame. A side session did that in `print-mockup.js`. This engine zooms the same way.

## Status

### The badges' shadows (29 Dec)

They had the book's old fault: a blurred mask, so a cord's shadow was a square-edged bar and a turned badge's shadow had steps in it. They are counted ray by ray now, as the book's are (`print-mockup-HANDOFF.md`, 29 Dec; `lightRays()` is shared).
- `wall` in `print-hang-scenes.js`: `softBox` is the light's size, `dark` how much of the shadow the page takes on.
- Thin parts cast through simple shapes: a flat strip along each cord or strap, a box for the clip (`stripMesh`, `boxMesh`). The eyelets lie on the card and cast nothing.
- Only the key light counts. The room's shadow was tried and dropped: a faint grey everywhere, cut to a frame by the stage's edge.
- Checked: `audit:print-shadows`, and all of `audit-print-hang` on the real GPU. There the first lifted frame differs at a few card edges, on the old engine just as much (89 levels at 201 pixels, 88 now), so leave that audit to the software renderer.

### A press beside the pole (13 Dec, about 22:00 PST)

Red: 「把旗帜点空白处不再慢转的问题修了」. A press on empty stage space (not on the pole or a banner) left the pole still for good after the pointer left:
- `onDown` returned before marking the focus a press gives (`data-pointer-focus`) and without `preventDefault()`, so the browser focused `.ph-hit` (tabindex 0) and the focus listener took it as keyboard focus; the scene stayed engaged until something else took the focus.
- Fix in `src/print-hang.js`: `onDown` marks `data-pointer-focus` first, for every press. `blur` now clears the mark, so a later Tab in is keyboard focus again (it engages and shows its outline).
- Checked on the dev server: press beside the pole, leave → it turns again; press on the pole, leave → it turns again; Tab in → engaged, outline shown, ← → turn it. `audit-print-hang` passes at 1440 and 390.

### The top bleeds out (13 Dec, about 19:30–20:00 PST)

Red lifted the top rule's hold on the pole scene (above). Done by Claude in the "Mockup shadow" side session; not committed, `docs/` not rebuilt.

**What changed:**
- **The pole has a top.** It was an 18 m cylinder cut by both rules. It now ends in a collar and a ball finial like its arms' (`POLE.top` in `print-hang-scenes.js`: the ball is Ø 124 mm, standing 50 mm above the top rule where the composition fills the stage's height). The finial is hardware, so it is drawn in the `free` region; the pole's cylinder still stops at the bottom rule.
- **At rest the pole scene is drawn over the page's chrome**, as the book is (`print-hang.js`, "over the page chrome at rest"):
  - Once the scene is ready, near the viewport and its drawer has settled, the resting canvas moves into `body > .ph-over` (z 21, like `.ph-lift`), at the same place and size, and scrolls with the page there.
  - So when the stage scrolls under the drawer's title bar (or the site header), the banners, arms and finial are drawn over it instead of being hidden.
  - **Rise:** whatever the chrome covered at that moment rises out from under its edge in 360 ms. The chrome bars are found by hit-testing for fixed or sticky ancestors and read live.
  - **Sink:** when the drawer starts to close, the scene sinks back under the chrome in 260 ms, cut at the drawer's retreating bottom edge, and the canvas returns to the stage. Far from the viewport (suspended) it returns at once.
  - **Zoom:** a zoom takes the canvas from this layer, and zooming out gives it back in the same frame. At 1× the zoomed canvas draws the same picture: nothing of the pole scene is hidden under the chrome.
- **Zoomed, the pole scene opens on every side**, the top included. The badges keep the earlier rule: nothing of theirs above the top rule while zoomed.
- `host.printHang.canvas` returns the canvas wherever it is (in the stage, `.ph-over`, or `.ph-lift`). `test.state()` adds `over` and `overInset`.

**Verified on the dev site (1512 × 949):**
- **At rest:** the finial stands just above the rule.
- **Scrolled under the title bar:** the whole pole, arms and finial are drawn over it.
- **Zoomed 2× near the top:** the scene runs out over the text and the title bar, and zooming out returns it to `.ph-over`.
- **Real drawer close:** the sink starts with `closing`, the canvas follows the sliding drawer every frame, and the layer is gone once the stage is off screen.
- **No console errors.**
- **`scripts/audit-print-hang.mjs`:** updated for the new rules. At rest only the finial may be drawn past the stage, the pole scene must run out above the rule when zoomed, the badges must not, and destroy removes `.ph-over`. It passes in full (exit 0) at 1440 and 390 px, with reduced motion, the badges' own drop trigger and WebGL unavailable. At 1440, at rest, only the finial shows past the stage (1,071 device px); zoomed, the pole scene runs out above the rule. At 390 the composition is inside the taller stage, so nothing reaches above the rule, though its regions are open.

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
- **Pole:** runs up from under the bottom rule and ends in a collar and a ball finial a little above the top rule; at rest it is drawn over the page's chrome (see "The top bleeds out").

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
  - Soft shadows on the wall are drawn premultiplied over the page (since 29 Dec counted ray by ray, above).
  - Metal reflects an analytic studio rather than the key light.

### How it moves

A drag turns what it takes hold of:
- **On cords:** a badge turns up to about 69°. Further and the cords would cross. The bifilar suspension lifts and returns it.
- **On a lanyard:** a badge turns all the way round. The strap twists along its length, and its twist brings the badge back.
- **The pole:** turns with both banners about its axis. A flick keeps it turning until friction stops it; a double click, or `0`, brings it home.
- **The pole on its own:** left alone it turns slowly, a turn every 48 s (`AUTO_TURN`), easing in over about 1.6 s. While the scene is engaged it slows to a stop under the same friction as a flick, and only a hand turns it. When the scene is free again, the slow turn eases back in from wherever the pole is.
  - Engaged: the pointer over the stage; a finger on it, and for 2.5 s after the finger lifts; keyboard focus (not the focus a press gives, on an object or beside one); a zoom; a hold.
  - It does not turn with reduced motion, and off screen nothing is drawn and nothing turns.
- **The cloth:** bows against the air while the pole turns and ripples when it stops. It is a membrane, held at the pockets and under tension down the banner.

Badges are XPBD rigid bodies (`print-hang-model.js`):
- inextensible ropes;
- a soft angular constraint for the hand;
- anisotropic air drag: a card is held back hard face-on and hardly edge-on.

They hang 110 mm in front of the wall, so they turn without touching it.

When a body has nearly stopped where it started, it is put back exactly. Its resting picture is the first one again, to the pixel; the audit checks this.

Keys: ← → give a turn. Reduced motion: nothing turns; zoom still works and changes at once.

### The badges' entrance

The badges are not there when the section first comes into view; they are flung down into it. Until the stage is first well in view (35% of it) and its artwork is ready, each badge waits 420 mm up, above the rule and out of sight. Its cord or strap is slack, running up past the rule to an anchor 600 mm above it. A badge waiting there draws nothing, its shadow included, because everything of the badge scene is clipped at the rule.

240 ms after the stage is seen, the badges are let go, each after its own short delay:
- Each is flung a little sideways (about 150 mm/s) and down (650 mm/s), and turning.
- It falls out from under the rule, and its hangers catch it with a small bounce: `HangWorld.restitution` 0.2 of its speed along the rope, once per body, for catches faster than 200 mm/s.
- On that long hanger it swings and twirls to rest.
- At rest the world puts it back exactly, and its hangers are handed back to their anchors at the rule, straight above. The picture does not change, and a turn by hand swings as before.

The values are in `badgeScene` (`HIGH`, `RISE`, `fling`). With reduced motion the badges hang there from the start. The trigger is `options.dropDelay` and an IntersectionObserver in `print-hang.js`.

### What turns may leave the stage

At rest the canvas runs past the stage (`OVERSCAN` in `print-hang.js`): 14% of the stage's height above and below, and 56 px beside it, never past the window's sides. The budget (5.6 MP at the window's scale) shrinks that room before the device scale. The canvas stays on the device pixel grid, and the frustum widens off-centre, so the stage's own pixels do not move.

Two clip regions decide what may use the room:
- **`stage`** holds what belongs to the rules: the pole's cylinder, the cords and straps, and the wall's shadows. They still stop at the rules (the pole now ends below the top rule in its collar and finial, which are `free`).
- **`free`** is the whole canvas, for what turns: the banners with their arms and collars, and the badges.

At rest nothing is drawn past the stage. A turned pole's near banner, sleeve and finial run out over the rules:
- about 60° gives the most;
- the camera is far away (8.2 m), so it is a little;
- on a phone the stage is taller than the composition, so they stay inside.

The overscan room is under the page's sticky chrome, like any page content. Unlike the book, the canvas is not lifted over the chrome at rest; only a zoom lifts it.

A third region, `rule`, holds the badges with their cords and straps. It is below the top rule and free on every other side, so nothing of the badge scene shows above the rule.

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
- At 1× the lifted canvas draws only what the resting canvas drew: the `free` region is the overscanned canvas and the `stage` region is the stage. Both lose the band the sticky title bar covers, found by hit-testing.
- Between 1× and 1.15× the regions open to the canvas's edges, and what lay under the chrome comes out as the zoom grows.
- Zoomed, the badges run out on every side but the top: nothing of theirs shows above the top rule where it is on screen. Red first asked this of the pole: 「上面的这个部分不要bleed out，其他的可以」.
  - A badge's part that passes the rule at 1× is drawn back under it as the zoom grows to 1.15×.
- The pole scene opens on every side, the top included, since Red lifted that rule on 13 Dec (「我希望上面也可以bleed out，之前做的限制规则可以取消」). At rest it is over the chrome already, so its zoomed canvas hides nothing under the chrome at 1×.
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
  - the canvas runs past the stage above and below; at rest nothing is drawn past the stage; a pole turned near 60° runs out past the rules, 47 px at 1440, with nothing cut by the canvas;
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
