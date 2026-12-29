# Handoff: the three Type 3 projects on the site (Enlargements, OFF SCREEN, Hohhot)

> Written 12 December 2026, about 21:15 PST, by Claude (the print-mockup recording session), at Red's word: 「放到网站上」.
> Next agent: read **Status**, then **How to rebuild**. Update this file when you hand off.
>
> **Since 23 December 2026** the three drawers are set by the shared template: their words and plates are in `src/project-pages.js`, `src/type3-cases.js` holds only the cards. See `inner-pages-HANDOFF.md`.

## Status

Three new project cards in the Graphic category. Each drawer opens on its booklet in the print mockup engine and then shows the pages and posters as plates. Checked in the real drawer, opened from the home card, at 1440 × 900 and 390 × 844. In each drawer the engine mounts on WebGL with every texture loaded, the canvas is lifted over the headers, every plate image loads, the page never scrolls sideways, and nothing is logged to the console. `audit-print-assets` passes for all five books.

**Built into `docs/` (12 Dec, about 20:58 PST, at Red's word 「现在构建」; 24 routes), not committed.** The build took the working tree as it stood. That includes the engine session's `laserBond` stock and renderer edits of 20:55, which now apply to Pitchfork and Untitled Sans. On the built site (`redinastrike-docs`, port 4178), all five book drawers were opened from their cards at 1440, and the three new ones at 390. Each mounted on WebGL with no errors. `/enlargements/`, `/off-screen/` and `/hohhot/` open their drawers when loaded directly.

| Route | Card | Opens on | Book | Plates |
|---|---|---|---|---|
| `/enlargements` | Biographical Brochure, 10/12/2026 | spread 1 (C2 · 01, LOOK UP) | 16 pp, US Letter | the 16 pages (48 spans) |
| `/off-screen` | Film Series Poster and Brochure, 12/12/2026 | spread 1 (C2 · 01) | 12 pp, 5.5 × 11 in | the poster, C1, C4, then the 10 inside pages (36 spans); since 13 Dec "The Silver Version": a live 3D scene of the silver sheet in a bus-shelter light box at night (`src/print-scene*.js`), its rendered still in place until the first frame |
| `/hohhot` | Typeface and Conference Identity, 12/13/2026 | spread 4 (pp. 8–9, the word on its shoulder; spine to shoulder) | 16 pp, 5.5 × 8.5 in | the 16 pages (48 spans); the posters as banners on a street pole and the badge on cords and on a lanyard (3D, `print-hang-HANDOFF.md`); the print files (4 plates) |

## Files

- `src/type3-cases.js` (new): the three cards (`type3Projects`) and drawers (`type3CaseStudies`). The copy is in English and Simplified Chinese.
- `src/main.js`: three hooks only:
  - the import;
  - `...type3Projects` at the end of `projects`;
  - `Object.assign(caseStudyDetails, type3CaseStudies)` after the SBH line.
- `src/print-mockup-data.js`: `enlargements`, `offscreen` and `hohhot` in `printPublications`. Enlargements uses rough newsprint (`newsprintRough`) inside a rice paper wrapper (`wrapper`, stock `ricePaper`, Red's cover of 13 Dec) and OFF SCREEN regular matte inkjet paper (`inkjetMatte`, with `plies: 2` for its French fold), Red's picks on 12 Dec (see `print-mockup-HANDOFF.md`); Hohhot keeps the uncoated stock (art direction).
- `scripts/build.mjs`: three routes.
- `scripts/audit-print-assets.mjs`: the page count per book (OFF SCREEN has 12).
- `public/assets/booklets/{enlargements,offscreen,hohhot}-NN.jpg`: one image per page, reading order. Sizes: Enlargements 1304 × 1688, OFF SCREEN 1048 × 2096, Hohhot 1192 × 1842. Each is at the renderer's per-texture budget, so none is resampled on upload.
- `public/assets/case-study/type3/`: `offscreen-poster.jpg`, and since 13 Dec Hohhot's `hohhot-poster-{white-on-black,black-on-white}.jpg` and `hohhot-badge-{front,back}.jpg`, rendered from the trim. The four earlier `hohhot-poster-1…4.jpg` are no longer used. Since 13 Dec also `offscreen-silver-shelter.jpg` (2400 × 1600), the live scene's still and fallback, and `offscreen-silver-detail.jpg` (a close-up of the silver, not used on the page now): Blender renders, not photographs. The scene library, the bake script and their README are outside the repo, in `~/Downloads/offscreen-poster-mockups/scripts/`.
- The live scene (13 Dec):
  - `src/print-scene.js` (controller), `src/print-scene-renderer.js` (WebGL2), `src/print-scene-data.js` (scene ids), `src/print-scene.css`;
  - `public/assets/print-scene/offscreen-shelter/`: `scene.json`, three lightmaps, the 2048 × 3072 silver map;
  - in `src/print-mockup-entry.js`, a `scene` section renderer and a lazy mount for `[data-print-scene]` hosts, beside `hang`.

## Sources

All three are in Red's local Type 3 project folder. The exact source paths are listed in the README beside the builder, outside the repo (`~/Downloads/print-mockup-type3/`); they are kept out of this public file.

- **Enlargements:** the final brochure PDF. It has 9 Tabloid spreads:
  - spread 1 is the cover's rice paper sheet (Red, 13 Dec: rice paper, not vellum), spread 2 its newsprint sheet;
  - then C2 · 01 to 12 · C3.
  - Since 13 Dec the rice paper is a see-through wrapper leaf of its own (`enlargements-wrap-front/back.jpg`) over the newsprint covers (`enlargements-c1/c4.jpg`), so the drawer opens on spread 2 (Pages 2–3). Pages 1 and 16 (`enlargements-01/16.jpg`) still composite the two sheets, the base at 32 % of its contrast and the rice paper's ink on top, for the card, the plates and the flat fallback. The lifted phrases land exactly on their gaps.
- **OFF SCREEN:** the two-ink (charcoal ink, red shadows) final-size Tabloid brochure PDF, Red's two-ink pick of 12 Dec.
  - Each Tabloid page holds one 11 × 11 in sheet at y 3–14 in.
  - The left half is the leaf's front, the right half its back.
  - The poster is the matching two-ink 22 × 33 in PDF beside it.
- **Hohhot (final, 13 Dec):** the final identity folder's specimen booklet, 16 single 5.5 × 8.5 in pages with bleed, cut to the trim box; the 36 × 72 in poster in black on white and in white on black; the 6 × 9 in badge, front and back. Builder and exact paths: `~/Downloads/print-hang-assets/README.md`. (Before 13 Dec: the 7 Dec print in reader spreads and a 4-page poster PDF.)

## Gaps and decisions for Red

1. **Hohhot is final as of 13 Dec.** The booklet, the poster and the badge come from Red's final identity folder; the drawer opens on spread 4 (pp. 8–9) of the new page order.
2. **Card dates** are the dates of each final file. The cards come last in the grid (the `projects` array order).
3. **Card images** are the work itself:
   - the Enlargements booklet as it lies closed, rice paper over newsprint, drawn by the print engine (since 28 Dec; the flat composite before);
   - the OFF SCREEN brochure's paper cover (since 28 Dec, because the booklet opens on the card; the poster before);
   - the Hohhot booklet cover.
4. **Not shown:** the Hohhot T-shirt (not in the final folder, still named under "Pieces") and OFF SCREEN's studio and hand mock-ups. The badge and the posters are shown hanging since 13 Dec (`print-hang-HANDOFF.md`).
5. **Seen in Red's PDF, not changed:** the Enlargements final carries the same caption text ("The Red Shawl…") under picture A on p. 01 and picture D on p. 03.
6. **OFF SCREEN's silver version (13 Dec, Red's picks):**
   - Red chose the night bus shelter from eleven black-and-white mock-up scenes: 「这个把，然后做到我的网站里」.
   - Red then asked for the red film with silver metallic ink: 「做成…红色胶片+银色金属印刷油墨的那个版本」.
   - Then Red asked for better light and legibility: 「调整一下灯光，然后让这个mock up里面的内容更readable一些」.
   - The artwork is the silver sheet of 2 Nov, mapped to one silver on red transparent PET: red and dark tones are bare film, light tones are silver.
   - Backlit, the film glows. The silver is opaque, so a soft source in its mirror direction lights it evenly; that light is linked to the print only.
   - Then: 「这个mock up我希望你直接放这个场景，我需要你确保帧数」, and Red chose a live 3D scene over the still.
   - **How it is drawn:** the ground's and wall's diffuse light is baked in Blender into lightmaps. Live are:
     - the wet paving's reflection: a half-size mirror pass, blurred more vertically than across, as wet streets smear light;
     - the backlit film and the silver's two soft sources;
     - the panel as an area reflection on the black steel;
     - the panel seen in the back glass.
   - **Frame rate:**
     - Nothing is drawn while nothing moves, or while it is off screen.
     - While moving, frames are timed. Three frames in a row over 40 ms cut the canvas's pixels at once, in proportion. One long frame is a hitch (a GC, a tab switch, another app on the GPU) and cuts nothing: before 13 Dec it did, and a single 143 ms hitch left the scene at 40 % for good. Frames that are slow on average (over 18.5 ms) cut a step at a time, down to 40 %, then stop mirroring the paving. What a device settles at is kept.
     - Measured on the M3 Max GPU in headless Chromium (Metal), across a scripted orbit: 8.4 ms a frame, p95 about 9.4 ms, at 1440 × 900 (2×, 2650 × 1440 px) and at 390 × 844.
     - With software GL the guard reached 40 % with no mirroring within 27 frames. With WebGL off, the still stays.
   - **Input:**
     - Drag to look around (yaw −30° to +22°, pitch −4° to +10°).
     - Pinch, ⌘/Ctrl + scroll, or + − to come closer (1.5–5.2 m).
     - Double-click or 0 returns to the still's view; arrows also turn the view.
   - **Stage:** 3:2 at most, capped at the window's height minus 180 px, so the whole scene fits under the drawer's title bar.
   - **Full bleed (13 Dec):** Red: 「这个横向两边应该是full bleed」.
     - The stage runs to both side edges of the window. It takes back `.gdd-plates`' side padding (`clamp(20px, 4vw, 78px)`); its caption keeps the inset.
     - Its width is set, not auto. With `width: auto`, `aspect-ratio` turns `max-height` into a max-width and the stage stops short of the right edge.
     - The camera keeps its vertical angle, so a stage wider than 3:2 shows more of the scene's sides.
     - Checked on the dev server at 390, 844, 1000, 1440, 1512 and 2200 px wide, and at the orbit's four corners at 2200: the set reaches every edge, with no sideways scroll. The 4.6 MP budget still caps the canvas.
   - **Floor (13 Dec):** porous concrete, `paving: 13` in `src/print-scene-data.js`.
     - Red asked for floors to compare, then cement, then Balenciaga's matte cement, then sent a reference of a dark store floor: 「我喜欢这种带有孔洞的水泥地板」. From floors 12 (with 3 mm metal strips on a 2.4 m grid) and 13 (without), Red chose: 「不要有金属条的版本，然后可以让水泥的孔洞和纹理等稍微粗一点点」.
     - The finish is concrete ground or shot-blasted until the fine sand shows ("salt and pepper") and the trapped air opens as pinholes and bug holes.
     - Floors 0–13 are all in `paving()` in `src/print-scene-renderer.js`, listed in the comment by `paving:`. Switching is that one number.
     - Floor 13 is drawn by `porous()`: clouding, a rough grain, and six layers of `pits()` — pale sand and grit, dark stone, pinholes, pits, bug holes.
     - `pits()` draws each pore from the four cells nearest the pixel. With only its own cell, a pore's soft edge was cut where the next cell began, and pixels flipped as the view moved. A pore at least a pixel across both ways is softened by the pixel's reach across its edge, so it stays crisp side to side at a low angle; a thinner one is softened evenly. Once a cell is under a pixel, the pores fade to their mean.
     - Checked by shifting the whole image 1/8 px at a time (a nudge of the projection, no camera move): over the near floor at most 10 pixel-steps per million jump more than 12 levels, fewer than floor 0.
     - Cost: 1–3 ms more than floor 0 a frame at 2880 × 1440, timed side by side on the M3 Max while Unity shared the GPU.
   - **Test hooks:** `host.printScene.test` offers `ready()`, `state()`, `look(yaw, pitch, dist)`, `frames()`, `clearFrames()` and `draw()`.
   - **The section copy is a draft for Red to check.**
   - **Built into `docs/` at Red's word 「构建一下网站」 (13 Dec, about 20:05 PST). Not committed.**

## The title is set in Hohhot itself (29 December 2026)

Red: 「这里的title用我的Mongolian type face给他写出来，同时把我的Mongolian typeface做成一套真的Typeface」. The typeface is now two installable fonts, Hohhot Display (each word on its shoulder) and Hohhot Text (without it), and the bar's title is live text in it. **Not committed and not built into `docs/` yet.**

- **The file:** `public/fonts/Hohhot-Title.woff2` (1.3 KB), `Red Hohhot` in `src/project-type-systems.css`. It holds H, O and T (small letters give capitals) and what they become beside each other: the curl, the shoulder and the tail are contextual alternates, so `letter-spacing` must stay 0.
- **Only these letters, on purpose:** this repository is public and the typeface is Red's. It is not in `fonts/projects/`, whose `OFL.txt` says that everything there is open.
- **Another word:** add it to `WEB_TEXT` in the font's builder, run that, copy the file here. The builder and the two fonts are in Red's Type 3 folder; the exact paths are in `~/Downloads/print-hang-assets/README.md`.
- **Sizes:** 72px beside the picture and 48px stacked, 3 and 2 px to a px of the face, so its edges fall on whole pixels. `size-adjust: 83.3333%` makes the drawing 1em high, from the foot to the tip of the tail. The stacked line height, 0.95833, is a narrow fit at 390px wide: at 1.16667 subtitle and date left a bar that a flick had folded before its turn, at 0.91667 the tail touched the picture there.
- **Where:** the bar only, open and mini. The article's headings stay in Noto Sans, as in the booklet. The face is otherwise always turned a quarter; here it is level, because a turned word does not fit the bar.
- **Checked:** `audit-scroll-fold --only=bars --projects=21` from 320 to 1920px wide, `audit-rules` and `audit-inner-pages` for `/hohhot`, the bar in Safari's engine, a font that comes 4.5 s late, and the switch to another card. With many browsers at once the first can fail on fonts that are not there yet: run four sizes at a time.

## How to rebuild a page set

The builder and the studio preview live outside the repo, in `~/Downloads/print-mockup-type3/scripts/` (`make_pages.py`; it needs PyMuPDF, installed for `/usr/bin/python3`):

```bash
/usr/bin/python3 make_pages.py hohhot /tmp/hohhot "<final reader-spreads PDF>"
```

Then copy `NN.jpg` to `public/assets/booklets/hohhot-NN.jpg` and run `node scripts/audit-print-assets.mjs`.

Hohhot's final (13 Dec) is rebuilt instead with `~/Downloads/print-hang-assets/make_hang_assets.py`, which writes the pages, their detail copies, the banner and badge textures and the plates in one go (its README lists the sources).
