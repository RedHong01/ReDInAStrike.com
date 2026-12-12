# Handoff: print mockup engine (Pitchfork, Untitled Sans)

> Last checked: 12 December 2026, about 02:10 PST, by Claude in the session "continue print mockup engine".
> Next agent: read **Status** and **How to continue** first. Update this file whenever you hand off.
> The full research, the Paper Mono teardown and the physics are in `reference/print-mockup-research.md`.

## Status

Version 2 of the engine is written, audited and built into `docs/`. Nothing is committed.

The engine is a real-time WebGL2 page-turn study embedded in two drawers. Since the second pass (same day), the Pitchfork and Untitled Sans drawers **open on it**. It runs full window width with no frame, before the pitch copy, via `detail.printMockup` → `printMockupLeadMarkup()` in `src/main.js` and `.case-print-lead` in `src/styles.css`. Red found the boxed version "confined by the small frame". The placement follows Made Thought, Order, Pentagram and Paper Mono; see section 1b of the research doc. It is also available site-wide as a studio: press **Shift+M**, or add `?printMockup=1` to any page.

Red asked for four things:

1. Research how professional graphic-design sites present print, and make an engine.
2. Optimise the paper, lighting and performance.
3. Find why content on the paper was unstable.
4. Make where the page is held, and its thickness and weight, drive the turn.

Red then named [Paper Mono](https://paper.design/mono) as the sample to follow. All four are done to the standard in the research doc. One part is not done: a person has not yet tried the feel with a real mouse, trackpad or phone. See Gaps.

## Timeline

| When (PST, 12 Dec) | Who | What |
| --- | --- | --- |
| about 00:00–01:15 | Codex | Research document and version 1 of the engine (tilted orthographic camera, depth shadow map, heuristic curl), wired into the drawers and the studio. Its browser checks could not run in its sandbox. It ran out of usage during the grip-physics request. |
| about 02:15–02:45 | Claude | Placement: measured four reference case studies, then moved the mockup to the drawer lead in a frameless embed mode with a one-line caption. Paper & light moved to the studio. Pitchfork opens on pages 4–5. |
| about 01:20–02:10 | Claude | Took Paper Mono apart. Diagnosed version 1's shimmer: shadow-map acne, a resampled canvas, coplanar faces, a sliding camera, foreshortening. Rewrote the model, renderer, shaders and controller, rewrote the audits and ran all of them, and ran the build. |

## Verified

- `node scripts/audit-print-physics.mjs`: all pass. Length error is at most 0.021% over 162k poses. The leaf never dips into a stack. A corner grip lifts its own corner; an inner grip swings. Pointer pinning error is below 0.0001 page widths. Motion is the same at 30, 60, 120 and 144 Hz.
- `node scripts/audit-print-render-budget.mjs`: passes, with 5 draws at rest, at most 8 during a turn, and every resource released.
- `node scripts/audit-print-assets.mjs`: passes.
- `node scripts/audit-print-mockup.mjs`: headless Chromium, 34 checks at each of 1440, 390 and 320 px (including embed mode), plus forced WebGL failure and reduced motion. All pass.
- In the real drawer:
  - 1440 px: the lead is first in the body, a 1325×700 stage at the plates' 58 px edge, no border or backdrop, and the page does not scroll sideways.
  - 375 px: a 335 px stage at a 20 px edge, again with no sideways scroll.
- `node scripts/build.mjs`: 21 routes. The production bundle loads the engine in `/pitchfork/`, served from `docs/`.
- Pixel stability in desktop Chrome at 2×:
  - identical poses give identical pixels;
  - the non-turning page changes by 0 levels while the leaf moves;
  - frame-to-frame change is even.

## Gaps

1. **No human feel test yet.** The animation loop was verified in headless Chromium. In the app's built-in browser pane, which throttles animation frames when hidden, it was driven through the `test` hooks instead. Someone should drag corners, edges and the middle of a page on a mouse, a trackpad and a phone. Tuning values live in `print-paper-model.js` (`paperMechanics`, `restingBend`, `foldTilt`, the `want` arc in `leafPose`) and in `stepTurn` in `print-mockup.js`.
2. **Pitchfork texture resolution.** Each page is half of a 1700×1100 spread JPEG, so 850 px wide. That is slightly soft on a 2× screen once the page is wider than about 425 CSS px.
   - `~/Desktop/ArtCenter/ArtWorks/PitchforkMagazinePageByPage/*.png` are 2550×3300, but they are a **different edit**: file numbers are not page numbers and layouts differ (file 10 is printed page 4). Do not swap them in without Red confirming which version is final.
   - Higher-resolution exports of the final spreads would fix it; `artworkSize` already allows up to 4096 px.
3. **Not implemented:**
   - catching a falling page mid-air (presses during a free turn are ignored);
   - a flip in Sheet view;
   - self-shadow inside the curl;
   - poster and accordion geometry, foil, PET film, and video export.
4. Untitled Sans exports carry crop marks at the page corners. They are in the artwork, not a rendering fault.

## Decisions for Red

- Which spread each drawer opens on. This is `printMockup.start` in `src/main.js`: Pitchfork 2 (contents), Untitled Sans 1.
- Whether a lifted page may overlap the caption and the drawer header area while it turns. The canvas overscans 20% vertically, like Paper Mono. If not, lower `OVERSCAN_Y` in `print-mockup.js` and the matching `top` and `height` in `.pm-canvas`.
- Default stocks: Pitchfork is "Silk coated 150 gsm" and Untitled Sans "Uncoated 120 gsm". Both are art direction, not a record of how the pieces were printed.

## How to continue

- This machine has no `node` on PATH. Use `/Applications/ChatGPT.app/Contents/Resources/cua_node/bin/node` (the same binary `.claude/launch.json` uses). Playwright and Chromium for `audit:print-mockup` come from `~/.cache/codex-runtimes/.../playwright` and `~/Library/Caches/ms-playwright`.
- Dev server: `redinastrike-dev` (port 5173). Production check: `redinastrike-docs` (port 4178) after `node scripts/build.mjs`, which rewrites `docs/` completely.
- To look at a pose without relying on animation frames, use the host's `printMockup.test`:
  - `pose({direction, theta, grip:[s, y], tilt})`;
  - `drag([[x, y], ...])` with stage-relative pixels, then `release()` and `advance(seconds)`;
  - `probe(x, y, w, h)` for pixels;
  - `snapshot()` for a PNG data URL.
- Other sessions and Codex share this checkout. The engine lives entirely in `src/print-*.js` and `src/print-mockup.css`. The hooks into shared files are:

- `src/main.js`: the `enhancePrintMockups` and `destroyPrintMockups` imports, `printMockupLeadMarkup`, and the `printMockup` fields on `/pitchfork` and `/narrative-design-document`;
- `src/styles.css`: `.case-print-lead`.

Grep for these before reporting done.
