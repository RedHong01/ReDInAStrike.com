# ReDInAStrikE Motion System Contract

## 1. One binary surface, many motions

Every paper / ink effect must operate on the same logical binary surface. The final Floyd image is not a separate high-resolution solve. It is the canonical bit field used by static display, viewport reveal, hover return, resize reconcile, and any future binary motion.

The canonical surface is identified by:

- source image
- dither mode and tone parameters
- integer logical columns and rows
- object-fit and object-position

CSS width, CSS height, scroll position, header size, DPR, and viewport breakpoint are presentation geometry. They are not part of the binary solve signature unless they actually change the media aspect ratio or the configured logical grid.

## 2. Resolution rule

For generated binary modes, the final dither canvas backing store is exactly `cols × rows`.

One logical dither cell = one backing-store pixel. Motion canvases must use the same `cols × rows`. Do not create an additional `cssWidth × DPR` bitmap for the same bit field.

The canvas can be scaled by CSS to the current card bounds. `image-rendering: pixelated` is presentation only; the underlying bit positions do not move when the header changes card width.

**The dots of a picture lie on the picture.** Whoever draws a card's picture on a canvas places it in the browser's own order: fitted and placed in its box at full size (`object-fit`, `object-position`), then scaled round the middle of the box by `--image-scale`. Three drawers share the rule: `getImageRect()` in `dither-engine.js` and `active-color-snow.js`, `getHalftoneImageRect()` in `main.js`. Scaled first and placed afterwards, a cover that stands at the top or bottom of its box (Pitchfork, Narrative Design Document, Enlargements, OFF SCREEN, Hohhot) had its dots 24px off, and the picture dropped when the pointer brought its colours back (Red, 22 Dec: 「有些项目它会从原本的位置降下来」). `audit:preview-handoff --only=place` compares the dots with the picture on every card.

**Every project is recognisable as dots** (Red, 22 Dec: 「我需要你保证他们在dither之后也是能够辨认的」). The published curve (`dither-default.js`) draws nothing below 27 % darkness and makes no difference above 73 %. A white page with small grey type (Enlargements, Assets Hub) left a handful of dots, a dark screenshot (Shroom Pot) one even field. `dither-engine.js` therefore works out one curve per picture (`toneOf()`): the published one wherever between 15 % and 57 % of the picture is ink, otherwise its two ends move to the lights or the darks the picture really has, as little as it takes, and only then it bends. Paper stays paper. Every cell also keeps its difference from what lies round it (`surroundings()`, 7 cells, 0.7), which is what holds small type and faces together. A cover, poster or page that lies on the card with paper round it (`isSheet()`: opaque to all four edges) gets a dotted edge where it is white; a logo on a transparent ground and a picture that fills its card get none. Nothing else about the dots changes: same grid, same cells, same diffusion. `audit:dither-legibility` measures all 22 projects.

The logical grid is derived from the declared media aspect ratio first, not from transient measured width during header animation. A normal scroll-driven resize therefore scales the same bit field and does not trigger a new Floyd solve.

A new binary solve is allowed only when at least one of these changes:

1. source image
2. dither mode or tone parameters
3. logical columns / rows
4. object-fit / object-position
5. media aspect ratio

## 3. Motion ownership

Only one motion system may visually own a card at a time. Priority:

1. category / active-color transition
2. hover-return handoff
3. binary resize reconcile
4. viewport reveal / boundary breath
5. static binary surface

A higher-priority owner hides lower-priority overlays. Handoff must expose the next owner only after both owners refer to the same canonical bit field.

For hover return specifically, the target owner is the current viewport composite, not the static binary surface. If a card is inside the top or bottom boundary field, the handoff must preserve that clipped state continuously. The full static card must never appear as an intermediate frame.

## 4. Shared binary motion language

Binary motion uses paper and ink only. Changed cells transition; unchanged cells stay fixed.

Shared defaults live in `binary-surface-core.js`:

- binary reconcile duration: 420 ms
- softness: 0.095
- deterministic seed family: 41
- cluster size: 3 cells
- cluster mix: 0.16
- smoothstep progress curve

Resize and hover-return read the canonical old/new bit placement and perturb only cells whose bit changed. They must never temporarily reveal a separate full-resolution raster between states.

## 5. Category transition timing

The visual dissolve must remain active through the catalog DOM handoff. The Fine Signal exit duration is aligned with the catalog structural exit budget, with no uncovered structural frame. Entry keeps the longer resolve/settle envelope so the new catalog can finish layout and priority rendering under the transition.

Expensive binary source sampling and diffusion maps are cached by source/grid/config so rebuilding category DOM does not require a fresh image sample and Floyd solve for every card.

A category transition starts only from an explicit commit: a click or Enter on a category. Hover and focus are an affordance (the item highlight and its detail line) and never change the catalogue. Leaving the nav never changes the filter. One commit runs exactly one exit and one entry.

The entry continues from the exit's last frame. The exit dissolves the card to paper, so a `category-enter` placeholder holds that paper frame through the ready deferral (`CATEGORY_ENTER_PAPER_HOLD_MS`). Only an image still loading after that ramps loading noise in, over `CATEGORY_ENTER_NOISE_RAMP_MS`. No handoff frame may be denser than the frame the exit ended on.

## 6. Header-driven layout and breakpoints

**One way of growing and shrinking with the scroll, for the whole site** (Red, 22 Dec: 「整个网站的过渡逻辑应该是一致的」; `src/scroll-fold.js`). Whatever folds has an edge and an inside.

- The *edge* is the scroll itself: one pixel for one pixel, in the same frame. Everything that decides where something else stands on the page belongs to it: the height of the site header and of a bar, and the width of the catalogue's column.
- The *inside* (the logo, the menu, a picture, a name, the small type) goes the same way on one curve, a beat behind: a spring without a swing, 22 per second, never more than 22 % of the way behind, home about 0.2 s after the scroll has stopped. Every part has one continuous path from its large place and size to its small ones. There is no threshold at which a layout flips, no timed step, no fade; back is the same path backwards.
- The edge holds the inside in. What has to fit under it (the logo, the picture, the line everything stands about) goes with the edge while it closes and follows it while it opens. What goes sideways, and the size of type, follows in both directions.

The site header, the bar of an open project in both layouts, with or without an article, all use it. New parts that grow or shrink with the scroll use it too: `createScrollFold(paint)`. `audit:scroll-fold` paints every state in steps of 2px and looks for parts that touch, leave their bar, jump, or move on after the scroll.

**The menu** is a column in the large header and a row in the small one. Both are ordinary layouts; each word is painted on its own path from its place in the one to its place in the other (`header-nav-fold.js`), so nobody sees which of the two lies underneath. Going straight, the words ran into each other, so they first go apart sideways and then close in on the line. A chosen category's detail line is part of where the words go, also while it is still being typed. Outside a fold the words glide aside for a detail line and back (240 ms) and the line's room in the column opens and closes, instead of the whole column standing half a line higher from one frame to the next.

Header progress is a pure function of scroll position: `clamp(scrollY / distance, 0, 1)`, applied on the scroll's own frame with no eased follow. Scrolling up and down therefore retraces identical states. The header re-expands only when the page returns to the top, never on an upward scroll mid-page. Wheel intent never drives it, only the resulting scroll position does. Every scroll-linked effect (header, sticky detail lead, rules, footer composition) is applied in the same frame as the scroll position it reads. A second `requestAnimationFrame` hop puts a seam out of step by one frame's scroll distance.

The header drives content bounding continuously, inside that top `distance` band only. The catalogue's column stands beside the logo and widens as the logo shrinks, so its width belongs to the edge: `performance-prelude.js` passes it on in the very call that sets `--logo-size` (`setLayoutLogo()`), before anything is measured in that frame, and tells whoever remembers a place on the page. Until 22 December it was eased on a clock of its own (59 % of the rest per frame, whatever the frame took), and after a flick from the page top the rows went on sliding by 45px each. On upright screens wider than 980px, where cards stand one below the other, the column does not follow the logo at all (`performance.css`), as on every narrower one: there the picture grew faster than the page was scrolled. The vertical header-height proxy remains under `performance-prelude.js` ownership so its synthetic geometry cache stays internally consistent; that vertical proxy does not define the binary media grid.

Continuous card-width changes must not wake the binary solver. During scroll, the existing logical surface simply scales with the card. `ResizeObserver` only schedules a binary render when the logical columns or rows actually change.

This rule is identical on desktop, tablet, phone, portrait, and landscape breakpoints. A breakpoint that changes column count but keeps the media aspect ratio keeps the same binary field. A breakpoint that intentionally changes the media aspect ratio produces a new integer grid and uses the binary resize reconcile motion.

## 7. Performance rules

- Never include CSS width/height in a binary render or reveal signature.
- Never rerun Floyd just because a card changed CSS size with the same aspect ratio.
- Reuse cached source luminance and diffusion maps across category DOM rebuilds.
- Keep visible priority work to one expensive first-time card per frame.
- Offscreen work stays in idle slices.
- Do not create a resize-snow state when old and new bit fields are identical.
- Motion overlays use logical-resolution canvases, not DPR-sized canvases.
- Hover return captures the visible `static + boundary` composite before hover, then hands off directly to the current `static + boundary` composite after hover.
- The hover-return overlay is an ownership guard, not a second motion owner. Keep the captured visible snapshot unchanged until the canonical viewport surface is ready, retain it for one painted owner-handoff frame, then remove it; never redraw a target frame on the guard, create a new random order, or replay `viewport-direct` after Fine Signal has already returned.
- Never write a property on the root element that changes while something moves, unless the whole page reads it: one changed property there restyles every element, an open article included (13–20 ms a frame in Chromium, 55–120 ms in WebKit, measured 2026-12-20). What only the header reads is written on the header (`HEADER_ONLY_PROPERTIES` in `performance-prelude.js`, `HEADER_VISUAL_STYLE_PROPERTIES` in `main.js`). What only a script reads stays in the script (the render kernel's `quality`). What the row or the catalogue rewrites on scroll stops at the article (`.project-detail-drawer` restates those properties as constants).
- In a frame, read first, write after: a `scrollY` or rect asked for after a write costs a layout of the whole page.
- No rule for every `::before` and `::after` of the page. A pseudo-element takes its element's cursor.
- Text in a project's own face needs every character in a face that is named: a missing one (`₿`, `⤢`) sends the browser through all the fonts of the system, 0.3–1.4 s on the first use.
- Boundary identity is the stable spatial strength field, never the instantaneous breathing/flicker bitmap. With unchanged geometry, restore the captured field state directly. Only a real scroll during hover may retarget a materially different field, and that retarget must continue from the captured current strengths without resetting order, progress, or timing.

## 8. Debug invariants

For any filtered card in generated binary mode:

- `dither-preview-canvas.width === data-dither-columns`
- `dither-preview-canvas.height === data-dither-rows`
- `data-dither-surface-version === "1"`
- motion overlays use the same columns and rows
- scrolling without an aspect-ratio change must increase `skippedCssResize`, not `logicalResizeRenders`, in `window.__RED_DITHER_PUBLIC_RUNTIME__.perf`
- an edge-card hover return must never expose the static canvas without its current boundary field

If a visible pop occurs, first check whether a handoff exposed two canvases with different backing dimensions, different render signatures, or different viewport-boundary ownership. Do not hide that mismatch with opacity; fix ownership or grid identity.

## 9. Responsive preview contract

- Above 980px in landscape, the catalog uses paired columns. The expanded row may pin below the header and hide its paired sibling. Everywhere else (`(max-width: 980px), (orientation: portrait)`, "stacked") the cards stand in one ordered column and the sibling stays where it is.
- **One height.** In paired columns a closed row and its open bar are equally tall, at rest and in every frame between: `--project-slot-height` (`styles.css`) is the card's 16:9 picture (`--project-slot-media`) plus six caption steps, rounded up to a whole pixel (a bar that ended on half a pixel lost its lower rule), and every bar has exactly that height (a long summary on a small window takes a little of the room under it instead of making the bar grow). The picture keeps the card's place and size in the open bar. Opening, closing and switching bars therefore move nothing below them.
- **No gap.** An open bar runs from rule to rule. The first project's bar stands on the site header's lower edge at the page top and while the header folds, at every width. The closed first row keeps its ordinary space above the picture. A pinned bar's ground reaches one pixel row up under the header: the browser may paint the two a row apart, and the article showed through as a line. That rule is `!important` and must never reach a bar that is on its way in or out, whose clip is the motion (`audit:preview-handoff --only=close` watches it).
- A pinned preview folds into the mini bar as the page scrolls, with no article open: one pixel of scroll past the pin removes one pixel of height down to 92/84/76px, the inside follows (section 6), and scrolling back retraces it. The card borrows the article bar's selectors (`data-project-detail-open` on the card, `data-project-preview-lead` on card and row; `updateProjectPreviewLead()` in `src/main.js`), so unfolded it lays out exactly as the preview. The fold belongs to the card (`project-bar-fold.js`) and lives as long as its bar: when an article takes the bar over or gives it back, its inside goes on from where it is. The give-back band under the bar is transparent and click-through. A retract, switch or category change takes its snapshot from the bar as painted (folded or not); a second activation unfolds it before the article's bar is measured, inside one task and with its transitions off (`holdProjectBarStill()`). The bar's open height, and with it where its parts rest, is measured again whenever the column changes width (`watchProjectPreviewColumn()`).
- **The bar folds at every width** (Red, 20 Dec: 「任何断点我都希望它能够变成小的header」) **and is never laid out a second time** (22 Dec: 「包括组件内部的内容的size变化也是」). It stays laid out as it rests, is clipped at its lower edge, and each part is painted on its way to its place in the mini bar (`paired-project-bar.js`, `stacked-project-bar.js`; what they share is in `project-bar-parts.js`). Where cards stack: first the edge rises over the summary, then it carries the subtitle and the name up with it, and the picture gives way between them and the header. A picture that is the project's logo (`pictureLogo`) lands as the mini bar's logo. A picture that draws the project's name on plain ground, the bar's own colour (`pictureName`: Pitchfork, The Mystery of Instrument, To Be Chosen), sends that name to the mini bar, and the rising type covers the rest of the picture from below. Any other picture is squeezed until it is as wide as the title logo, then pushed up under the header as it is, and the logo comes out from under its edge. The mini bar is 84px high, 76px below 560px and 92px from 980px up.
- **Beside the picture** (paired columns) every project folds the same way. First stretch: the edge rises over the summary, the picture shrinks towards the page's margin it stands on, whole, and the type comes level with the picture's middle and stays there. Second stretch: the type travels to the middle of the bar while the picture goes up under the site header. Its lines keep to one left edge all the way; only in the last quarter do they centre and the date goes up beside the subtitle. A title logo grows on the line over the subtitle while the picture that showed it leaves; a picture that is nothing but the logo (Serial Deminer, FRONTROOMSSS, Butter Beatdown 2) flies to that line itself. At rest the copy lines up with what is drawn, never with a contained picture's empty margin; photo projects keep their title at the top of the column. Until 22 December this bar had two thresholds (24 % and 70 %) at which its layout flipped and the picture faded.
- A project whose own logo is its name (`titleLogo`: Serial Deminer, Pitchfork, FRONTROOMSSS, Butter Beatdown 2, The Mystery of Instrument, Super99, Space Bounty Hunter, SushiGo, Slow'em Down, DAD, Enlargements, OFF SCREEN, To Be Chosen, MyFridge) is never titled in the site's type. The logo is the whole lockup as the project draws it, small lines included (Red, 20 Dec, on Space Bounty Hunter: its year, rule and barcode belong to it); `titleLogoName` gives the name's share of such a logo's height, so the name is set as large as a logo that is only a name. Its copy (subtitle and summary) is centred on the drawn logo at rest and through the fold: the column's top padding exceeds its bottom by twice the logo's offset in its transparent PNG (`pictureInk`, `pictureAspect` in the project data), so the snapshots, which freeze padding, carry it. As the bar folds, the title slot opens one logo line tall and the logo is the title.
- A project with typefaces of its own sets its open bar and its article in them (`typeSystem`, `data-type-system`, `project-type-systems.css`). A system names four roles: text, display, figure, label. Served files are open fonts only; system faces are named, never served; commercial faces wait for a licence. The grid caption and the cursor chip stay in the site's system.
- A picture may carry its own opening motion (`src/picture-relay.js`). FRONTROOMSSS plays the game's title relay (constants from `FrontRooms3DGame.UpdateLogoMotion`: 0.9 s clock, near S settles at 0.58, far S leaves at 0.5 and fades in over 0.12; far S, near S, then the wordmark, in that painter order). The wordmark comes up with its single final S; the relay starts when the picture stands complete and lands on the static lockup pixel for pixel. A close mid-relay finishes it first; reduced motion skips it.
- JavaScript that expects the page to be at a position from this frame on writes it with `setPageScrollTop()` (`behavior: "instant"`). `html` keeps `scroll-behavior: smooth` for fragment links, which turns `scrollTo({ behavior: "auto" })` into a native glide; a per-frame loop of those restarts the glide every frame, and WebKit cancels a just-started glide whenever scroll anchoring adjusts, so the drawer's scroll back to the project landed only by chance. Scroll anchoring is off for good (`html, body { overflow-anchor: none }`, 22 Dec 2026): whatever here changes a height above the reader writes the page position itself. With it on, Safari answered each step of a folding bar by moving the page, which folded the bar further: a wheel tick in the first moments of an opening sent the page thousands of pixels down.
- `src/performance-prelude.js` never answers `getBoundingClientRect` from its page-space cache for a preview row, a preview or lead card, or a card in a preview row: they move with the scroll, and a stale record outlived every later read after one large scroll step.
- **The bar and the row it takes the place of stand on one line, above and below, in every painted frame** (Red, 22 Dec), however far the page is scrolled and whether or not it is still moving. The page glides the clicked card into the reading band first; only a wheel of 24px or more, a finger or a scroll key takes that glide over (`interruptProjectScrollByWheel()`), and the bar then opens where the page stands, pinned and folded by just as much as the header hides of the row. Going back, the snapshot has the row's place on the page (`seatProjectPreviewExit()`): both edges, re-read in every frame and again when the column changes; what was folded away is plain ground that comes out from under the header if the page is scrolled back. It leaves under the site header (z 18 of 20), and what lies there is paper as long as it does, as it was while the project was open: the header is glass, and the ground of a dark bar turned it grey in one frame. The mini bar has let go of its row and leaves from where it is pinned. Where cards stack the bar is taller than its card: the page takes up as much of the difference as lies hidden under the header, and the cards below come up by the rest on the bar's own lower edge. On a phone held sideways it is the lower one of the two: its ground reaches down to the cards below until they have come up. `audit:preview-handoff --only=edges` measures all of it in Chromium and WebKit.
- **One seam, one line** (Red, 22 Dec: 「不要有这种地方，显得不够专业」). Wherever a bar takes a rule of the list over or gives it back, both are drawn by the same hand (`createProjectBarSeams()`): on one height, one line thick, the bar's part from the edge of the window to the bar's own edge, the list's part beyond it. At rest the two may lie a row of pixels apart; on the way the line goes from the one to the other. In paired columns both of the row's rules leave and return with the row; where cards stack, the lower one belongs to the card below and is covered and uncovered in its place. The rules of all other rows draw back into nothing and out again in 240ms. `--only=lines` finds two lines at one seam.
- Stacked, the expanded card pins under the header by itself and never removes or reorders its sibling. Its picture stands above its copy at every stacked width.
- Above 980px in landscape, the full-bleed background and rules remain viewport-wide, while preview media and copy use the live `--content-edge-pad` derived from the responsive header logo. The center edge keeps half the catalog column gap.
- Expanded media uses a bounded content box between both rules and `object-fit: contain`. Header motion, scrolling, and the click position must not persist viewport-relative image coordinates or clip the image against either preview edge.
- Every expanded card owns two 1px rules at its own top and bottom edges. They span the same viewport width as the card, not the containing two-card row. Do not calculate their reach using the desktop content gutter.
- Expanded rules use the card-local `--preview-rule`: white (`#ffffff`) or the site's rich black (`--rich-black`, `rgb(0, 17, 34)`), whichever has greater [relative-luminance contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) against its expanded background. Reuse the cached image background sample; fixed six-digit hex backgrounds resolve when creating the card. Do not recolor the global rule token, add scroll work, or change typography.
- When the preview top meets or passes the header's painted bottom edge, the header exclusively owns the seam and the preview top rule becomes transparent. Restore the preview rule as soon as the two edges separate. This applies to sticky desktop previews and normal-flow compact previews.
- **In order: the ground, then what is printed on it** (Red, 22 Dec). What comes in is the bar itself, not a picture of it. It stands in its place from the first frame on, and only its clip moves (`project-bar-motion.js`): a full-height, zero-width strip on the viewport edge of the clicked card's side that grows to full bleed over `--project-preview-surface-ease` in `--project-preview-surface-duration` (560ms, 480ms on narrow screens), pushing the clicked row out of the far side as one piece, edge against edge, with nothing printed on it yet. The print begins when the edge has covered about 94% of its way (84% of the time), because nobody waits for a ground to stop: the whole opening takes 0.75–0.85s, no more than the bar alone used to. Going back it is the other way round: the print goes in 130ms, the ground follows from 70ms on and takes 280ms. (Until then a snapshot of the bar was pushed in with the picture and the name riding its edge, and the small type was typed for another one to two seconds.)
- **Everything printed on the bar comes up where it belongs** (`project-bar-print.js`; Red, 22 Dec: 「type还有图片应该是在他们原本应该在的位置的附近显示出来的」): the picture in the picture's place, each line of type in its own line, in reading direction whichever side the card is on. Nothing is carried across the screen. Lines are split only while they come up and take no part in the layout (`.project-bar-line`), so none of them moves when the plain text is put back; `--only=snapshot` compares every line of all bars both ways, `--only=push` watches that the print waits for the ground. How they come up is Red's choice among `?reveal=cut|fade|rise|wipe|stay|typed`; until then it is `wipe`, a hard edge across each thing itself. The options that are not chosen go.
- The first frame is the clicked row, unchanged: the bar is still a zero-width strip and the row copy has not moved. The live card's effect canvases (binary pixel handoff, colour snow) are hidden while it is on its way.
- One clock paints the ground, the print, the pushed row, the seams and the cards below in the same frame. It counts painted frames: the first one shows things as they were clicked, a slow one after it counts for 50ms at most, so a busy page delays the motion and never makes it skip. There is no hand-off: on landing the clip is taken off, and that is all.
- The expanded card's top and bottom rules are the bar's own first and last row of pixels, as wide as the bar is painted. A rule the header or About owns stays off.
- **The other cards turn to dots the way they come back from them.** As a project opens, the plate of dots is laid over each picture dot by dot, and the picture stays under it until the plate is complete (`binary-pixel-handoff.js`, `dither-public-scheduler.js`); closing takes it off again. Printed in from blank paper, every picture on the page used to go in one frame. The plate is made of the dots as they are on screen, thinned out towards the window's edges.
- The clicked row is copied before the commit hides it (`createProjectPreviewSourceLayer()`, z 19: under the header): the card, its caption and, in paired columns, its sibling. That copy is what the bar pushes. While the site header folds or unfolds, the copy follows the place it was taken from as that changes size. A sibling that stays displayed (one column) is not copied, keeps its own muting motion and is covered by the bar.
- About and Resume informational surfaces use the same document anchor and follow the live scroll position 1:1; the card order and geometry stay as they are. The reveal their styles describe (`--about-info-reveal`, `--about-info-shift`) is written by the footer gallery only, and that is not on the page: measured on 22 Dec, it never runs.
- Text that is typed in when it is first reached (`typewriter.js`) keeps the size it has with all of its letters while it is being typed, in both directions, each part of a row or grid for itself, and its caret takes no room. Before, the lines under it moved up and down by as much as 48px.
- A second activation of an expanded project opens its article as an inline drawer below the bar. The bar stays mounted as the anchor; the home document is never replaced by a route render. **The article is one sheet pulled out from under the bar** (`project-drawer-motion.js`; Red, 20 Dec: 「让每一个抽屉式内页，不管它的长或者是短，经常打开的速度要一样，并且是丝滑的，视觉上不是混乱的」):
  - The final layout is committed in one task: the article in its place, the page at its final scroll position, everything measured. Then only what is on the screen is carried from where it was painted to where it belongs, by transforms. Nothing is laid out while it moves, and nothing fades.
  - The sheet travels the window, never its own length (`drawerSheetLength()`), so a 400px article and an 18,000px one open alike: 640ms out, 520ms back, on `--project-preview-surface-ease`. What stands under the bar moves with the sheet's leading edge as one piece; the edge carries a 1px rule. A row that had been scrolled partly under the mini bar comes out again first, the sheet right behind it.
  - One clock. It starts after the first painted frame, the same `startTime` for every part; started in the click, Safari counts the work of the click as time passed and skips the beginning. While the site header is still unfolded the page itself has to be scrolled: then the same progress drives the scroll and every part, in one frame loop (`driveDrawerMotion()`, `scrollBarToHeader()`).
  - A reader may scroll at any moment. While the sheet comes out, as much more of it is let out as the page has moved (`letOutMovingSheet()`), so the rows below never come back; while it goes back, the bar goes on folding with the page. If the page was being scrolled for the opening, the first wheel, moving finger or scroll key takes it over, and header and bar follow the reader (a finger that only touches is a tap, and may be a new choice). Rows the reader scrolls to on the way join the motion on its clock (`follow()`), and later sections of the article are always there before they are.
  - Calling it back plays the same motion backwards from where it is. The rate is turned round by hand: `reverse()` ends at once in Safari and starts from the far end in the first frame. Closing starts from what the reader sees: the sheet goes up under the bar from wherever the page is, and the page does not scroll back through the article. An article opened from the mini bar comes out from under the mini bar and leaves it folded.
  - Leaving goes in order. A category, About, another project or Escape first plays the article's way back, then the bar's, then its own motion (`leaveOpenProject()`). An article that has scrolled out of sight with its bar goes without a motion, and what is on the screen does not move.
  - While the sheet goes back, the seam is the bar's own lower rule. The blended line over the article is put away first; it would turn the sheet's edge into paper as that arrives under it.
  - A width change or a hidden tab lands a moving sheet at once. The frame queue keeps what a hidden tab was waiting for, as a browser does (`performance-prelude.js`).
  - The blended rule under the bar takes over from the bar's own only once the article has been scrolled under the bar. They lie one row of pixels apart, and the change must not be seen on a page at rest.
  - While the article goes back, the bar's height and its inside go on following the scroll, and the preview takes the bar over as it is painted.
  - The last choice counts: a project or category clicked while something is still leaving replaces what was to follow, and a category or About chosen while the page glides to a card cancels the card. A reader who scrolls while the page glides to a card ends the glide, not the choice; the project opens where the page stands. A project's address is followed only until the visitor clicks or presses Escape.
- What an article needs is spread round the motion, never in it. The article is built in idle time while its bar is open. Its first three sections go on the page with the click, the rest one per idle moment after landing, always a screen and a half ahead of the reader (`releaseProjectDetailRest()`). Games get their address only when the reader has stopped at them, one at a time (`wakeProjectDetailFrames()`); a video or prototype of another site that is on the screen as the article lands gets it right away, stays hidden until it has been quiet for a while after its last load, and comes out once. A project's own video stands on its first picture from the start (`scripts/capture-video-stills.mjs`). Pictures and videos hold their room, width included, before they have loaded (`media-sizes.js`, written by `scripts/measure-article-media.mjs`; run it after adding article pictures). The typewriter waits until the sheet lies still (`__redTypewriter.release`), and stops where it is when the sheet goes back.
- A print project's book rides out on its sheet as a picture: the engine's own first frame, taken by `scripts/capture-print-stills.mjs` and laid out by `.print-lead-still` in page widths, so it lies where the live book will. The engine starts after landing, compiles its shaders without holding the page, and takes the picture's place once its first frame is complete. Take the pictures again when an artwork, a stock, the light, the camera or an opening spread changes.
- Category filtering with a preview open retracts first, then rearranges. The full-bleed preview hands over to one fixed-geometry snapshot, which leaves by the same backwards push as a direct close, pulling the muted row back in. The catalogue keeps the preview's muted binary surfaces throughout the retract: no card is un-muted and nothing pops back to colour. Only after the retract's final frame (`onCleaned`) does the category's Fine Signal exit begin, dissolving every card from the surface it actually shows.
- Every retract (direct close or before a category change) is the opening played backwards on a snapshot of the bar: first the print goes, then the ground slides back to the card's side over `--project-preview-surface-retract-duration`. The compact row is on screen under the retract from its first frame and is pulled back in from the far side, edge against edge, by a temporary transform on the live `.project-row` that is restored at cleanup. The snapshot is removed on the frame its strip reaches zero width, with no settle hold.
- In a category transition, muted (binary) cards dissolve on an opaque paper base to a sparse residue of their own ink (about 3–4% of the card), matching the colour exit's resting snow. A card that stays muted across the rearrange keeps that residue in its new slot until its category-enter reveal starts, and the reveal begins from the same residue density instead of empty paper. Further category commits during the retract only update the target. Preview-to-preview switching goes in order: the open bar's way back, then the clicked card's way in.
- When the cursor chip carries type (a label), the text blocks under it are masked by a hole of the chip's live size. The difference blend then inverts only colour fields and images, and the label's letters never share a plane with inverted body copy. Rapid input must never leave more than one outgoing snapshot.
- Keyboard focus on an open bar is shown by its own two rules, three times as thick, not by a ring: a ring round a full-width bar has no place. A card that was clicked shows none (`data-pointer-focus`), or Escape, the way out of an article, would draw it.
- The snapshot of a leaving bar is the bar as it was painted, every line of type included. It stands outside the catalogue, out of reach of its rules: whatever makes the type what it is has to be copied (`PROJECT_PREVIEW_SNAPSHOT_TYPE_PROPERTIES`), and a line that just fits is kept on its line. `audit:preview-handoff --only=snapshot` compares all bars.
- The article's ground goes on 76px under the bar. The page moves a frame before a script can give the bar its new height, and scrolled back up it showed paper between the two.
- Normal sibling dividers cannot add padding or a second rule inside an expanded card. Collapsed cards keep their normal content-width dividers.
- The header still occludes content that has genuinely scrolled behind it. A screenshot assertion must place the tested rule inside the visible viewport before testing its pixels.
- The article's fold has a dead band of 0.05px on its start: layout rounds to 1/64px, and a start that answered every step kept a phone's bar rewriting itself at rest.
- The sticky detail lead is an opaque slab for the drawer's whole lifetime: its opacity stays 1 and nothing behind it may show through its type. When the article's closing rule (`.project-detail-drawer::after`) reaches the lead's lower edge, that rule pushes the lead up 1:1 with the scroll. The push is native sticky. The lead keeps its full open footprint (height plus give-back margin), and the row's sticky tail is sized to `give-back − 1px`, minus any sibling card that follows the tail. The browser therefore releases the lead exactly when the rule reaches its painted bottom and pushes it on the compositor, with no main-thread frame of lag. `--project-detail-header-push` (a JS-written transform) only covers what the tail cannot absorb, such as a tall sibling after the tail, and is cleared when the drawer starts closing. Catalogue rhythm does not change, and being pure geometry, the push behaves the same under reduced motion.
- The incoming rule owns the seam it shares with the lead. Contact begins when that rule is within one rule width plus half a pixel of the lead's edge (`PROJECT_DETAIL_SEAM_HANDOVER_PX`), so the two never paint on adjacent or identical pixel rows. On that frame, both the body-level blended lead rule and the card's own lower rule step aside, with no crossfade. The seam is always exactly one line. The lead counts as exited once that rule reaches the header seam, whether it was pushed there or had already left; from there the lead is behind the header.
- The open row paints paper only behind its own content. Its sticky-tail band overlaps the next catalogue row, which is the row doing the pushing, so that band stays see-through and click-through. Only a sibling card that follows the sticky tail counts as runway.

## 10. Responsive type and content contract

- Homepage and all project-detail shells share the 980px tablet and 700px phone content bounds. Detail interiors respond to their actual container width, including changes driven by the header.
- Preview headings use the serif family, zero tracking, and the shared 48/42/34px scale selected by the copy container (above 440px, up to 440px, up to 320px). Narrower viewport alone must not make the same available copy width use a larger heading.
- Preview title and metadata stack in the same reading order at every breakpoint. Metadata and the project-entry command use the mono subtitle role; summary text uses the serif body role. Both retain the shared font-size-plus-2px leading.
- Generic, derived, and case-study detail templates consume the same title, subtitle, section-heading, and body size roles. Long titles wrap within their grid track instead of being clipped or expanding it.
- Container-query selectors must match the specificity of the rules they override. A declared single-column query that loses to a base two-column selector is a regression.
- Reduced-motion and touch layouts retain the same rules, hierarchy, and card order; only their interaction/motion behavior changes.

Run `npm run audit:responsive -- http://127.0.0.1:5173` with a local preview running. The audit uses Playwright and pngjs (local packages or the bundled Codex runtime), covers breakpoint edges and both orientations, samples painted full-bleed rules, checks typography/content bounds, and regresses category snow, hover, scroll, and reduced-motion touch behavior. Screenshots and JSON results are written to the system temporary directory under `red-responsive-audit` (override with `AUDIT_OUTPUT_DIR`).

Add `--rules-only` to check every card at phone, tablet, and desktop widths. Rule-paint checks compare the intended color against an opposite-color control, so matching background/image pixels cannot hide missing or incomplete rules.

Run `npm run audit:preview-handoff -- http://127.0.0.1:5174` to verify header-seam ownership, fixed-geometry preview handoffs during category filtering and rapid preview switching, and the push: on every frame of the open and close, the row and the picture stay locked to the bar's edge and the picture keeps its size.

## 11. Event-flow performance contract

- Scroll advances the boundary field but never rescans the catalog for ownership. Catalog mutations, explicit motion handoffs, and settled resize events own synchronization.
- Scroll-settle work uses one live deadline timer. Additional scroll events extend the deadline without replacing the timer on every event.
- Catalog-only scroll work exits before allocating timers on project-detail routes or the unfiltered homepage.
- Detached-target cleanup runs only after DOM removal or footer insertion. Runtime canvas and typewriter leaf mutations must not schedule a global observer sweep.
- Intersection observers remain responsible for bringing newly visible dither cards into the priority queue; this must not be replaced by scroll-time DOM scans.
- When scrolling changes the card underneath a stationary fine pointer, reconcile hit-testing after the scroll suppression window. Capture the current binary surface first, then resume the same hover intent and Fine Signal ownership used by native pointer entry.
- When scroll hit-testing resolves to the same card that owned hover before the scroll, preserve its in-flight progress or completed reveal state. Only a real owner change may start a new Fine Signal reveal.
- Hover Fine Signal is a filtered-state recovery only. An unfiltered catalog card, including a card retained by the active category, must not mount an active-color canvas or start hover motion.
- Palette prewarming is a finite queue. Continuing an idle batch must not enqueue the catalog again; image readiness queues that card only. Caption/typewriter and runtime-overlay mutations must not restart palette prewarming.
- Unfiltered and detail-page scrolling must not schedule hover hit-testing or wake an empty boundary runtime.
- Boundary raster optimizations must preserve exact RGBA output. Waveform evaluation can be skipped only when the full breathing envelope proves a pixel is always clear or fully covered; time, grid, and motion curves remain unchanged.

Run `npm run audit:event-performance -- http://127.0.0.1:5173` to exercise continuous scroll at phone, tablet, and desktop widths, verify bounded scan/timer counts, check leaf-mutation cleanup behavior, and ensure detail-page scrolling does not wake catalog work.

Run `npm run audit:boundary-raster -- http://127.0.0.1:5174` to compare the optimized renderer against the scalar pixel formula. Run `AUDIT_MOTION_REPEATS=5 npm run audit:responsive -- http://127.0.0.1:5174 --motion-only` to isolate repeated category/hover/scroll checks; failed traces are retained in the audit output.

## 12. Pointer compatibility contract

- The 14px square cursor is enabled when any attached input supports hover and fine pointing. This includes desktop mouse input, Windows hybrid devices, and an iPad with a compatible mouse or trackpad.
- Touch-only devices retain native behavior and never hide the system pointer or mount the WebGL canvas.
- Pointer capability changes are observed at runtime so attaching a mouse after page load does not require a refresh.
- The WebGL shader paints the source square; `mix-blend-mode: difference` performs compositor-level inversion over HTML, images, and canvases. If WebGL is unavailable, the white canvas background preserves the same square and difference blend.

Run `npm run audit:cursor -- http://127.0.0.1:5173` to validate square geometry, pointer alignment, inversion over black and white surfaces, and touch-only fallback in Chromium, Firefox, and WebKit.
