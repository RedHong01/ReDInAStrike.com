# Handoff: print mockup engine (Pitchfork, Untitled Sans)

> Last checked: 13 December 2026, about 22:00 PST, by Claude in the "Mockup shadow" side session, after folding the brochures on phones (below). Red's commit `bcd619e` (21:09) holds most of it; the release rule, the fold buffer's release and the audit changes came after it and are not committed; `docs/` not rebuilt. Before that: Enlargements' newsprint and its rice paper wrapper. Before that, OFF SCREEN's red film + UV silver version and the zoomed book running out over the page in drawers (not committed). The zoom, detail textures and laser option A are in `adef70e` (not pushed). `docs/` was last rebuilt at about 17:45 PST on 13 Dec, at Red's request, so 4178 has everything up to then.
> Hohhot's hanging badges and pole banners are a separate engine (`src/print-hang*.js`) with its own notes in `reference/projects/print-hang-HANDOFF.md`.
> Next agent: read **Status** and **How to continue** first. Update this file whenever you hand off.
> The full research, the Paper Mono teardown and the physics are in `reference/print-mockup-research.md`.

## Status

### Book and Sheet: it is taken apart in two scenes, and put together again (30 and 31 Dec) — **Red still has to say yes to how it is closed again (「新的」 in the strip), and how far one steps back meanwhile (「镜头」)**

**31 Dec, after midnight: it no longer stops and starts, the eye stays where it is, and all of it is quicker.** Red, of 「新的」 as it was at 22:01: 「比之前的好一些了，但是还是有不自然的地方」, 「我认为这种顿挫感是最不自然的地方，需要修复」, and an hour later: 「然后我希望你探索少一些放大缩小的过程的方式，目前的方向很好，但是太多运镜会导致用户比较晕，同时我希望你稍微加速一些整个进程」.

- **What the stop-and-go was.** Measured as how much of the picture changes from one frame to the next: it stood quite still for a quarter of a second once the sheets lay on the table, for a fifth of a second again round the binding, and in a wide window a third time with the half held up; and every step set off from rest. No frame is dropped (120 a second in a real click, the longest 17 ms): it was the timetable alone.
- **Now every step sets off while the one before is still slowing down** (`BINDS`, `FOLDS_BACK`; the comments above them say what each time means). The sheets glide to rest (`GLIDES`) and are being pushed together already as the last of them lands, quite slowly at first (`spreads`). The half beside the page that is read lies together first, and is lifted, or goes round behind, while the others still come in: each side has a time of its own (`meets`, `t.parts`, `t.takes`, `bindingAt().on`). The half is brought up briskly, comes over the last bit as it is pressed, and is let go: not held, and not bounced off nothing either.
- **How far one steps back (`EYES`, `way.back`; the row 镜头 in the strip).** Before, the page got half as large and then as large as before again: 380, 205, 380 px in a window 565 px wide, 478, 320, 478 at 1440. But it is as large alone as it is in the book, so there need be no zoom at all.
  - **`still` 不动** (what the local server shows first, and what I would take): nothing but the paper moves. The page that is read stays where it is; the others slide in under it, each with as much to be seen as there is room beside it; in a narrow window the left-hand pages lie partly out of it, as the page on the left does, and go round behind from there. (On a phone the page is 13 % smaller alone than in the book: that much it still grows, while the others come in. And from an open book the page alone still goes to the middle.)
  - **`less` 退一小步**: once back and once nearer, by a third instead of by half (380, 276, 380 px).
  - **`far` 退到全景**: as it was, all the sheets in the window.
  Not so far back the sheets have less far to go, so they come lower and from less far away, and have times of their own (`NEARER`). And all of it lies lower (`low` in `looseAt`): what is held up is nearer to the eye, and the page that is read grew and shrank by 3 to 5 % for that alone.
- **Quicker:** `SOONER` 0.82 for a plan (the public way keeps `PACE` 0.85). 1.7 to 2.25 s, `far` 2.0 to 2.5 s; it was 2.6 to 3.1 s, and is 2.3 to 2.6 s on the public site.
- **Sheets of four pages come together all at once** in a wide window (`whole`): each of them lies on both sides, so one side cannot be lifted before the other is there. In a draft they did not, and the open sheet had a step along its fold.
- **The check asks for it:** `paper` reckons thirty times a second how fast it goes on the screen, for every page, and fails if it stands still on the way; `--eye=still` (less, far); `--share=1/6` does every sixth page only: six of them at once are done in 7 s. The light is asked at the plan's own moments.
- **Traps:** coming nearer from the moment the sheets lie together looks smoother by the numbers, but the window cuts off the page on the left while it turns (`nears`). The light took twelve sheets at most, and dropped the last piece of a half that stands while nine others still came in: its shadow was gone until they lay there. It takes 14 now (`LOOSE_SHEETS`). One must stand over a closed book as it comes together, not beside it: from there one sees the side of the pile, which was not there before (`lookAt`). Without a zoom a page that turns is twice as quick on the screen: so there the pages take longer to go round.
- **Checked:** on 31 Dec, about 00:15 to 01:00, `npm run audit:print-loose -- --bind=fold --eye=still` in Chromium and WebKit: the geometry of 164 ways; the first and the last frame, every switch, a slow line, clicks, nine in a second, other sizes, OFF SCREEN and its staples, the strip under the book; hands, less motion, the light against the ray tracer and what a frame costs, before two times were changed at the very end. `less` and `far`: the geometry, the ends, a slow line and clicks in both, the light in Chromium. A real click: 120 frames a second, none lost once it is warm. The public way is the same to the last digit (6396 moments) and pixel (Hohhot, Pitchfork, Enlargements). Eight readers who had no part in it went through every frame, six of them of two drafts from before the eye was held still, two of `still` (「much calmer」); what they found is mended, but for this: in a narrow window most of the way the left-hand pages take round the spine lies outside it, and of the sheets that come in one sees a narrow strip each, one quickly after the other. **Not tried on a real phone.**

**30 Dec, evening: the sheets go left and right, and in a narrow window the pages come back another way.** Red: 「用左右」, and then, with a picture of Hohhot in a pane 565 px wide: 「但是每一个页面回来的这个这个部分还需要你修复一下，更有结构感一些，目前看起来还是很机械僵硬」. That was the last third of a second before the booklet lies there again, folded back on itself.

- **What was stiff:** the pages behind came out from behind the left edge of the page all at once, as straight slats. They ran on rails: the bound edge of every sheet went out, round a roll that had its last size from the first frame, and back to the spine (`fillPulled`). In a booklet that is the one edge that never moves. A bookbinder, a physicist of thin sheets and a motion designer (three readers who did not know of each other) named that same cause.
- **Now (`FOLDS_BACK`, `turnAt`, `fillRound` in `src/print-loose-model.js`), one scene after the other (as it was at 22:01; how the steps run into each other, and that one need not step back, is above):** one steps back, and the sheets come in one by one, now from the left and now from the right; they lie there, level, with a gap at the spine and a strip of each to be seen; they are gathered as the row that they are, the gap closes, and it is bound: the shade in the gutter comes; a beat, in which it lies there as an open book, its left-hand pages looking out a little under each other (`edges`: 4.5 % of a page each, 16 % at most), so one can count them; then these go round behind the page one after the other, the front cover (the lowest) first. Each turns out from under the page on the left first (`swings`), so its head is seen over that, goes round, and comes up over the page that is read; the page on the left goes last and takes longest. When it is nearly round the page comes nearer (`nears`). Each bend is wider than the page at first, so that all of it is curved, and closes to the roll it has at rest, never tighter. On the table a page is a little smaller than before (Hohhot at 565 px 203 px, before 227; Pitchfork on a phone 134, before 156): two of them lie side by side now.
- **It took** 2.6 to 3.1 s, there and back alike (before: 2.3 to 2.6). In a wide window, and at a cover, it is bound by the fold below; there, too, the sheets now come in one by one.
- **Tried and dropped:** `springs` 弹开 (the pile pressed and let go, the fold springs open and the heads fan out). It never showed the open booklet, so nobody could see why paper came out there, and it had a swap in one frame.
- **Its light:** while a folded book closes it is lit as the book it is, with the pages behind it as far round as they are just then (`book`, `as`), and not as a pile of loose sheets: so at the end nothing has to be handed over. The half that goes round has its own slanting shadow on the table (`sweepOf`, `uLeft` in the floor's shader), and a hand has the booklet off the table meanwhile (`raised`).
- **On the table:** a page alone lies on it now, and so do the loose sheets (`under` in `looseAt`; `theSheet()` has `lies`). They floated 4 mm over it, and still do on the public site.
- **Folded sheets go to both sides** (`pairUp`): at some spreads all of them went to the left.
- **Only where the trial says so.** Without `src/trials/` nothing of this is asked for: the public site has the old binding, the old narrow way and the floating page, to the last digit (6396 moments) and pixel. A script that drives the browser sees the same (`navigator.webdriver` in `gate.js`).
- **To compare:** on the local server the new way is what one sees at first. Press Book or Sheet; the strip has 怎样合上 (原来, 新的) and 镜头 (不动, 退一小步, 退到全景). `?closes=now` (or `fold`) and `?eye=still` (`less`, `far`) on the address open it with that.
- **What shines through the page** from its back goes and comes while the others leave or come (`UNSEEN`), not on a page that lies still: there it looked like a stain that spreads.
- **Traps:** the page that is read has to come down with the same `free` as the sheets under it (`lay`), or one of them lies over it for two frames: another page flashes up. Two pages with soft edges have to be drawn from the lowest up, or a light line shows along the edge (`waits` in `drawFan`). The table is seen under a corner that comes up: what a roof keeps from a place has to be asked in under it, too (`under` in the floor's shader), or a page-shaped hole lies in the shadow. And where one thing is drawn as a book and then as loose sheets (`LOOSENED`), nothing may be left of the binding: half way (x 0.5) falls into it now.
- **Once Red has said yes:** make that the only way. Drop `K.release`, `bind` and the parts of `looseAt` that only `now` uses (`K.pull`, `K.settle`, `K.outline`, `K.round`, `HEADS`, `fillPulled`, `rolling`, `way.behind`, `way.round`); `foldsOnTrial`, `foldsBack` and `onTrial` in `print-mockup.js`; `sheets.js`, its lines in `gate.js` and `trials.css`; `--bind` in the check; and rewrite the paragraph in `MOTION_SYSTEM_SPEC.md`.
- **Checked** (30 Dec, about 21:00 to 22:00): `npm run audit:print-loose -- --bind=fold`: the geometry of 164 ways in three narrow and two wide windows (the page that is read is the uppermost in every frame, no page goes through the one round it on its way, nothing lies under the table, and once more with pictures missing); every switch pixel by pixel, first and last frame, the light against the ray tracer; clicks, nine in a second, keys, a slow line, other sizes, less motion, OFF SCREEN and its staples; in Chromium and WebKit. A frame costs 11 ms where one of a turning page costs 9 (drawn and read back, beside other work). Five readers who had no part in it, in two rounds; what they found is mended. **Not tried on a real phone.**
- **Known, from before, not touched:** a window that crosses 640 px while the sheets are on their way makes the page jump to about twice its size (`cameraFor` takes the refit's size at once, while the folding waits for the way to end); the public site does so, too. On a phone some five sheets still come in from the left close behind each other.

**30 Dec, afternoon: the pace is chosen, the gathering is approved, the binding is redone.** Red tried it and said: 「速度我希望是快和中的中间，第二点就是当前书页聚拢的部分没有问题，有问题的是装订在一起的那种动作设计不够真实自然，我希望你进行调研，然后思考如何优化」. In `c73ea72` (a first design) and `23dd292` (18:22), both pushed.

- **Pace:** `PACE = 0.85` in `src/print-loose-model.js`, for the public site as well (2.33 to 2.57 s).
- **What was wrong with the binding:** two piles of single pages met at the spine, for 0.3 s nothing happened, and then the shade in the gutter faded in. Nothing pressed, nothing answered. In no real binding are a left and a right page put together at the spine: a sheet runs through the fold, or single leaves are held along one edge of a closed pile.
- **`BINDS.fold` (对折), on trial, the second design** (since midnight it is not held at the top any more)**:** knocked square; the half beside the page that is read is brought over by its edge, 69° up, bent round; pressed along the spine from the head to the foot, by which it comes over a little further; held; let go, quickly at first and then slowly, without a bounce; and the pages spring back from the fresh fold to where they rest. The page that is read lies still all the time. 0.9 s; 2.4 to 2.9 s in all. The same backwards, so after Sheet is pressed the first loose sheet shows after 0.8 s (now: 0.34 s).
  - The first design lifted both halves together, 31°. Readers who had no part in it: better than the old one, but a magazine that beats its wings; on the screen the book even got wider. Beyond 80° a half cannot go: the renderer draws only one side of a sheet in the air.
  - Closed, the upper half of the sheets is brought back over the lower.
  - In a narrow window nothing is lifted: see above. (The old binding leaves out the outsides of the sheets behind, and one sees dashed black and white lines there for four frames.)
  - OFF SCREEN's cover gets its four staples one by one, the lowest first, each from the side over the table to its own place, with its shadow, each drawing the paper round it down. In an open brochure one never sees them, so there are none.
- **Folded sheets (`bifolia` in `print-mockup-data.js`):** Hohhot (four sheets, the first outside, stapled twice on the fold) and Untitled Sans (imposed 16|1, 2|15 …) are on record as folded sheets stapled through the fold. With 对折 they come apart as whole sheets of four pages (`pairUp`: leaf l and leaf n − 1 − l are one sheet; the inner ones are shut, the outer ones lie open; the open other half of the page that is read is rolled in under it as the others leave, `fillBack`). On the middle spread two staples come through the fold and are bent flat before it is folded (`stitchesAt`, `legsAt`), and their legs are seen there at rest: Red has not seen that yet. Single leaves (Pitchfork, Enlargements) are folded as if something held them: nothing does. If these two are stapled through the fold as well, `bifolia: true` puts that right.
- **How it is built:** a plan (`way.plan`) with its own timetable, in the order in which it is done: `q`, seconds from the moment the sheets lie together (`bindingAt`, `foldAt`). While a half stands, every leaf of it is a net (`fillFolded`), all of them on the same grid, bent with the same steps as `leafPose`, so it lies again to the last digit; once it is down the piles are drawn as before (`pressed`). A page that lies is drawn in by the press as one, or its type would swim.
- **Its light:** the half is told to the light as four pieces of planes (`standing`), and `looseKept` in `print-paper-shaders.js` takes each end of a piece at its own height (`lies.z` −100): so the shadow goes softly past as the half turns past the lamp. Taken as one slanted rectangle, as flat strips, or by the lamp's middle ray, it had steps, or was gone in one frame. Bent round, the half shades its own inside: that is asked of its edge alone (`lidOf`, `lies.z` −200). Against rays on the real nets: within 5 to 17 levels, root mean square.
- **Checked:** `npm run audit:print-loose -- --bind=fold`, all parts, on 30 Dec about 18:00: the geometry of 284 ways, now also at the spine itself and of the staples; the light against the ray tracer (the table within 6 levels, the sheets within 5, while a half stands); every switch pixel by pixel in Chromium and WebKit; clicks, keys, late pictures, other sizes, less motion, OFF SCREEN. Two rounds of readers who had no part in it; what they found is mended. Not tried on a real phone.

What follows is as it was in the morning, but for the pace and the four directions.

Red: 「我希望你在每一个断点下，用户在切换booklet和sheet的时候，都做它解除装订/从新装订在一起的这种motion transition，可以参考off screen里的那种逻辑，把页面都聚合在一起或者解散」. Before, the two views swapped in one frame. A first version did all of it at once in about a second, and Red said: 「我希望你给我考虑不同方向的这种书页拆开和聚拢的动画，因为目前感觉从屏幕上下而且速度那么的快可能啊看不清，并且需要分清楚，吧装订的好的书拆开（作为sequnce1）和已经被拆开的书页飞走其实应该是两段式的……让整个过程过于smooth，什么都没看清就结束了」. So now there are two scenes, slower; and there were four ways to choose from. For every booklet, at every width, in the studio too. In commit `0d450d6` (30 Dec, 04:33), and on the live site since, with `side` at the middle pace.

**What is seen.** Sheet has always shown one page alone, at every width, so that is where it ends.
1. **Taken apart** (about 1.5 s; folded 0.1 s more). The binding lets go: the gutter comes up flat and its shade goes, on a phone the pages behind come round out of their roll. Now it is a pile of loose sheets, and one sees that: they no longer lie square on each other, and a picture that runs across the gutter breaks. They come apart and lie on the table one beside the other, all of them in the window, for which one steps back; the page that is read is a little higher than the others.
2. **A beat** (0.3 s) in which nothing moves.
3. **Away** (about 1.1 s). The others leave, one after the other, and one comes up to the page that is read.

Book is the same way backwards, in the same time: they come in and lie there; a beat; they are gathered into a pile, and that is squared up; and it is bound. 2.7 to 3.0 s in all.

**Which way they go:** they lie in a row, as cards are spread: what comes before the page that is read to the left, what comes after it to the right, a strip of each to be seen; and leave the same way. That is one of four that were on trial; 扇形, 铺开 and 上下 (`fan`, `laid`, `column`) are gone since the evening of 30 Dec. (They are in `23dd292`.)

**How it is built** (`src/print-loose-model.js`; "from book to sheets" in `print-mockup.js`)
- **One thing in two states**, as with the folding at 640 px: one clock, `loose.x`, 0 bound, 1 the page alone, at an even pace. `looseAt(way, x, room)` is a pure function of it and keeps no memory, so it may turn round at any moment, and there and back cannot differ. The timetable is in seconds, `K`, at the top.
- **The table.** `onTable(way, room)` gives every sheet its place for that window, and says how one looks at them; `lookAt` is the camera, from the book to the table to the page. It steps back faster than it moves over, so no sheet is out of the window as they come apart. The page that is read goes straight to its places on the screen.
- **The slope.** Sheets that leave the same way glide over one and the same soft slope (`slopeOf`, `onSlope`): how a sheet is bent depends on where it is, not on how long it has been going. So none goes through another, and none is stretched. They set off as the square of the time says, and so come to rest on the way back as paper does that slides on paper.
- **Each book by its own binding.** On record are OFF SCREEN's four side staples (drawn out one by one, and driven in again: `staplesAt`; the steel is shared with the scroll piece, `steelInAir` in `print-staples.js`) and Enlargements' rice paper, which comes off as a sheet of its own. How Pitchfork, Untitled Sans, Hohhot and the inside of Enlargements are bound nobody has written down. The next section draws them as stapled through the fold, which is an assumption, too; no staples are drawn here, and they come apart as single leaves, as the engine has always had them. If they are stapled, it should be folded sheets of four pages. See Decisions for Red.
- **The light** is the same soft box and the same room. What lies there are at most a dozen nearly flat sheets, so each place asks every sheet over it (`looseKept` in `print-paper-shaders.js`) instead of counting rays, and what two of them hide together is counted once (each asks the two before it in the list: so the list goes from the lowest to the uppermost, and by side). 1 to 10 levels of 255 off a ray tracer. At both ends it goes over into the book's own resting shadow (`loose.bound`, `share`).
- **What it costs:** a book in the air lies up to ten sheets deep. First only the depth is drawn (`hide`, `coverFragment`), so what a sheet hides is not worked out, nor the table under it; and only what is in the window is drawn (`seen`, a scissor). At most twice a frame of a turning page (6.4 ms against 4.8 at 1440 px, 4.5 against 2.2 on a phone, two pixels to one, drawn and read back), and 120 frames a second in a real click on an M3 Max at two and three pixels to one, beside other work.
- **Small pictures.** The renderer keeps ten pages; the sheets that lie under others have the catalogue cards' small ones (`smallPage`; the red film's twelve are new, `make-card-pages.mjs` makes them). They are fetched 0.9 s after the book has come to rest, or when a hand comes near the buttons. A sheet whose picture is not there yet is left out. Those behind a folded book's page show their heads, so they come round with the others and stay under the page. Back into the book it waits for the pages that will be seen, 3 s at most.
- **The loupe's canvas**, as large as the window, is used meanwhile for every book.

**On the way.** The buttons and the caption answer at once. An arrow, a pull, Home and End count for when it is done; so does another version (Paper, Red film). A page in the air comes down first, one in the hand is given back; an enlarged book gets small on the way. It waits for a folding at 640 px, and that waits for it. At once: less motion, no WebGL, a hidden tab, out of the window, or while OFF SCREEN's film has the picture (a click goes to the book first, then it moves). `api.setView(view)` stays immediate for scripts and checks; `setView(view, true)` moves.

**The strip under the book** gets `apart` with every frame (`placeOfBook` in `page-map.js`): the page beside goes as it does in the book, and none turns. A page that was turning when Sheet was pressed turns there to the end, too.

**What was found on the way** (two independent readers, and the check itself; all mended)
- An ease that comes to 1.0000000000000002 just before its end made `e < 1` false while `e === 1` was false, too: one frame with the page at half its size. `smoother` is never more than 1.
- Two soft edges on one pixel line at the spine, and the left and the right side drawn in another order from one frame to the next: a line of one pixel changed as each sheet took off. The side's pile and its sheets are drawn together now, the left side first, as at rest.
- A roll that was drawn with a clear edge lost it in one frame; now that edge moves off (`K.outline`).
- Sheet pressed while a page was held left the book waiting for ever; pressed while one turned, the words under it named the page before.
- The check looked at a window that the site does not have (a page of 340 px at 1440; it is 478 there), and so missed sheets that hung out of it. It reckons with `stageReach` now.

**Checked:** `npm run audit:print-loose` (new; both engines): the geometry of every way (they begin as the book lies and end as the page alone; between the scenes nothing moves, all sheets are in the window and of each a strip is seen; none goes through another), the light against a ray tracer, the two ends as drawn, the picture just before and just after everything that is switched on the way (about 25 moments a book, twelve books and pages), pictures that come late, real clicks, keys and pulls, other sizes, scrolled away, a hidden tab, the project closed, OFF SCREEN's film, less motion, no WebGL, the strip, the cost. By eye frame by frame at 390, 820, 1440 and 2560 px, both ways. Not tried on a real phone. `test.loose(x)` stops it anywhere; `test.air()` says what is in the air.
**Not done:** a look on a real phone; the true binding of Pitchfork and the inside of Enlargements (Decisions for Red). In Sheet the arrows still change the page in one frame; nobody has asked for more yet. `print-fold-renderer.js` draws `floorFragment`, too, and sets only the uniforms it knows: a new one has to mean "as before" at 0 (`audit-print-fold.mjs --only=land` shows it).
**To tune:** `K`; `JOG` (how far out of square a loose pile is), `HELD` (how high the page that is read lies), `HIGH` (the slope), `BEYOND` (how far they go past the edge).

### Four booklets as thick as their paper, and a finger that carries their pages over (30 Dec, night)

Red: 「检查一下其他的册子的厚度，根据他们的物理特性等」; and of the pages that turn under the pointer on the cards: they should go over as in OFF SCREEN's play, 「有一个优雅的曲度，基于这个纸张的物理性能，以及类似于人去捏一个页脚（不一定需要固定捏页脚，但是一定会根据手指的翻页的位置有一个tension point）」. On the live site since 30 Dec: the paper and the turn with `0d450d6` (04:33), the corrections of the two lists below with `5fb7bb6` (14:19).

**What was wrong.** Every booklet was drawn as a slab about 4 mm high that floated 4 mm over the table, whatever its paper: constants made most of it (`0.011`, `0.0015`, `TABLE`), one leaf lay as high as nine, Hohhot's, really the thickest, was drawn the lowest, covers were 1.7 times as heavy as their pages, and no page edge was ever to be seen. Paper: Pitchfork 1.19 mm, Untitled Sans 0.95, Enlargements 0.97 with its wrapper, Hohhot 1.20.

**What a stapled booklet does** (worked out as beams with crease springs, then ray traced; no photograph or real copy was measured. Hohhot and Untitled Sans are nested sheets stapled through the fold, by their own print files; for Pitchfork and the inside of Enlargements that is still an assumption, and Red has been asked). It lies on the table. A crease springs open, so a page comes up out of the fold in an arch and is down on the pile again after 12 to 16 cm (rice paper after 4, Hohhot's narrow page only at its edge): thin at the edges, 4 to 7 mm near the spine. Opened, the outer sheets reach out under the inner ones.

- **`binding: "saddle"`, `selfCover: true`** (`print-mockup-data.js`) for the four; OFF SCREEN keeps its own way. `saddleLies()` is the arch of a heavy strip, `z = c·x·(L − x)³`, from the paper's bending length and the angle at the fold; `stair` the open sheets' steps (twice as far where the book is folded back, on a phone); `mixLies()` goes between two such shapes (never blend `of` and `reach` apart: that leaves a step in the paper).
- **True, and a little more** (`SADDLE`): the angle is 14 degrees (10 pressed, 16 for a single leaf, 20 just read), the pile 1.6 times its paper (1.15 with the air in it). At true size white paper on this light ground lost its head and its fore-edges. The shade the room leaves round it is reckoned as if it were 3.5 % of a page higher (`STANDS`), for the same reason.
- **Shadow** (`floorFragment`): as high as the pages where the light comes past them, so a gull's wing under the arch and a hair's breadth at the corners; dark (`CONTACT`), as clear as the lamp's size leaves it, never harder than a pixel; narrower than a pixel it is as much fainter. Against new ray-traced pictures 7.2 levels of 255 off, 7.8 before (`scripts/shadow-reference`, half a minute in Blender).
- **Edges** (`edgeFragment`): the open sheets as strips of paper, each in the shadow of the one on it on the side away from the lamp. Aslant (Paper & light) head and foot show the hollow under the pages.
- **The shade in the fold** is half of what it was, for the arch is lit by itself; on a closed cover it keeps its strength, because Red wants it there always (next section).
- **Phone:** a closed booklet lies there as it does anywhere (`shut`), and beside a page the edges of those under it can be seen. Between the two layouts everything goes over with the turn, or with the window (`audit:print-refit`).
- **A single Sheet** still floats with the old soft shadow on the public site (see the section above).

**The carried page** (`carried()`, `coneOf()`, `curlAt()` in the model; `step()` in `print-card.js`). It used to be lifted for 0.3 s and let go, a board that was thrown. Now a finger has it, low on its outer edge and never twice in the same place (`HOLDS`), and takes it 1.1 to 1.4 s, the softer the paper the longer.

- **First try, rejected by Red the same night:** 「做的有点像是一块布了，看起来有点太柔韧了 … 没有那么像是纸张的physical reaction … 找到那个sweet point」. Every line of the page had an angle of its own, the further from the finger the later. That is what cloth does: the page was stretched by up to a third, its outer edge ran in an S (7 hundredths of a page to one side, 15 to 50 to the other), its far end came 1.6 to 1.8 radians late.
- **Paper bends one way at a time** (this version Red took: 「可以，就这版吧」). So the page is a cone now: its bend runs along straight lines that meet beyond the held end, in line with the spine. There it is bent tighter and is ahead, the other end is opener and follows, 0.2 to 0.4 radians behind on Hohhot, 0.3 to 0.6 on bond and newsprint, up to 0.8 on rice paper. Most of the bend is at the spine and little of it at the finger (`taut`), as in a stiff strip pulled by its end. At the finger the edge has its furthest point, by 1 to 8 hundredths of a page (`curl`); this does stretch it, by 2 % on Hohhot and 6 on rice paper where it is most.
- **By the paper:** at most bent by 0.63 radians on uncoated (Hohhot), 0.83 on bond (Pitchfork, Untitled Sans), 0.93 on newsprint, 1.15 on rice paper.
- **The finger lets go** at seven tenths of its way (`LETS_GO`). The page then straightens by its own stiffness, the stiffer the quicker (`springs` in `stepLeaf()`), and comes down.
- The hand that closes the booklet bends it in the same way. On the way to the back cover the book waits until the whole page is up, or its corner would be cut off by the side of the card. A page that stands up straight reaches higher than the cloth did: the lens over a card is a little longer (`lensOver()`).
- In the project itself ← → and a click still lift and let go.

**What three readers who had not written it found** (each with a held clock; all mended the same night, the bend of the page not touched):

- *The shadow of a page just lifting ended in a straight cut.* It was multiplied by what is taken from the pile's own shadow at the pile's edges (`dense`); it has its own strength now (`plain`).
- *Dark blotches hopped along the spine of a closed booklet.* At the spine x is zero but for rounding, so its height was measured against now the one pile, now the other (`foot` in `maskVertex`).
- *A dark line down the fore-edge in the first frame of every closing.* The pages go over as one leaf, so there was no pile left whose open sheets were drawn. They are, as long as it lies there; a pile with a leaf on it is as high as with it (`uHigher`), to the pixel at both ends of a turn.
- *A hairline between a page and the sheets under it*, or a row of dots seen aslant. A page's edge fades within its last pixel, and nothing lay under that. The sides of a pile begin a little under the page now (`lap` in `stackEdges()`), with the same steps going on there.
- *The cover stood without a shadow for a tenth of a second as it closed from the back.* With no pile on either side the table was reckoned at the height of nothing (`bare` in the renderer).
- *It ended a step early*, so that cover and shadow dropped into place. The last hundredth is played now, a little quicker; closing takes 0.07 s longer. A spring quicker than its steps swings for ever: never above 90 there.
- *The lamp on the right* (Paper & light) threw no shadow to the left. *A dark line on the lamp's side*: an arched page covers 0.996 to 0.999 of its width, the shadow was reckoned for 1 (`wide`, `uShort`); on the side away from the lamp that hair stays, it is what a white edge is seen by. *An upright cut at the foot of the spine* where the two piles differ: there the shadow ends along the light now. *On a phone* the shade beside the page blinked as the cover came round.
- **`floorFragment` is drawn by OFF SCREEN's fold as well** (`print-fold-renderer.js`), which sets only what it knows. A new uniform there must mean "as before" at 0: as a width it was 0 wide, and the fold lost its shadow for an hour until `audit:print-fold` said so.
- New part `closing` of `audit:print-cards`; it fails on the version before. Against the ray tracer 7.3 levels now, 7.5 before.

**The last check of the cards** (another session, 30 Dec: all five from cover to back cover and home, five widths, three engines). Eleven things it could show, all mended; the turn itself was not touched.

- *A ghost of the cover in the row that slides out after a click* (live from `0d450d6` to `5fb7bb6`, ten hours). The row was copied while the picture was still on its way from under the booklet (0.1 s), and half gone it stayed there. In the copy it is hidden (`passCard()`).
- *A pointer that leaves in the middle of a page* no longer lets go of it, which threw it at 370 to 570 degrees a second. Not well over, it is brought back by the closing hand (203), and the way home takes 2.3 to 2.5 s instead of 2.0; well over, it goes on as it was going, 1.9 to 2.0 s as before. `sendTurn()` is gone.
- *The first stay on Enlargements stopped for 0.17 s* (Safari 0.32): a stage that had drawn another booklet took this one for drawn as well, and made its rice paper in that frame. It begins anew now (`takeStage()`), and the worker makes the papers of all five ahead (`warmCards()`; never the page's own thread, `fibresElsewhere()`): 11 ms at most, and the booklet is there 0.15 s sooner.
- *In a hurry the cover's edges jumped* (a third booklet is asked for while two are still out). Only a change of category puts the picture back at once now (`it.snow`), for there snow covers it.
- *A category chosen in the last quarter of a second of a closing* turned the whole cover into dots in one frame. The booklet covers its picture once more first, and the dots come under it, from whatever frame (my first correction left a gap of 0.13 s; a reviewer found it).
- *The shade of a spine stood on blank paper* when a cover came late (`styles.css`, two selectors).
- *Under an open bar, in one column,* the head of a page that stood up went behind the bar: the card's canvas ends there now (`seat()`).
- *Another size of the window* (every Cmd +, a bookmarks bar) shut the booklet in one frame, and it stayed shut under the hand. It goes on where its card is now.
- *After a project has closed* the cover under the hand opens when the wheel turns or the hand has gone more than 4 px, as the dots do (`MOTION_SYSTEM_SPEC.md`, section 3); it had stayed shut until the hand left it.
- *A mouse on a tablet* waited 0.6 s longer for its first booklet: nothing was warmed there.
- In windows wider than about 3600 px a page's corner was cut at the rule above it: a longer lens. (At 5120 px Enlargements' rice paper still is, by a few pixels. Left.)
- The resting shadows are baked again. `audit:print-cards` has two new parts, `bar` and `stays`; `pair` looks under the booklets in the copied row, `edges` closes in a hurry too, `home` leaves in the middle of a page, `closing` chooses a category in every frame, and `--engines=firefox` really runs Firefox (it had run Chromium).

**Three more, which that check found just as it was cut off** (30 Dec; live with `5fb7bb6` at 14:19, the first two mended with `1a2db77` at 16:32, the third with `c3c6c14` at 18:10). Each was measured once more, with other scripts, before it was touched.

- *The booklet thousands of pixels beside its card.* With another width of the window the booklet on the second card of a row was drawn up to 6262 px too low, and its card stood empty: for 1.4 s from 1440 to 900 px, and for good from 541 to 700, where the hand is still on it. `seat()` had asked that card for its place with `getBoundingClientRect()`. For rows and second cards `performance-prelude.js` answers that from a store, and until 0.14 s after a new size with the places from before. It asks `getClientRects()` now, as for everything else there. (Only far down the front page: nearer than 460 px to the window the store is not used, and every check of a new size had looked at the top of `#graphic`.)
- *A page further in dropped into place.* Left in the middle of a page after the first, that page was taken for down half a degree early: up to 11,000 pixels changed by more than 20 levels in that frame, none in the next. Its last hundredth is played now, as it was already where the booklet lies closed after it: none in either. The way home takes 0.05 s longer.
- *A hand that lay still.* While the page settles into another size (0.62 s: the masthead, the reader's place) other things pass under the hand: in most changes of width the booklet set off for home and was called back after 0.3 to 0.45 s. After a zoom (Cmd +) it shut, and stayed shut under a hand that moved about on its card: a zoom counts the page's pixels anew, and the page looked where the hand had been by the old count. Now, in `print-mockup-entry.js`: until the page lies still (`settles()`, `SETTLED_MS`) only a step of the hand itself counts, and what the browser says meanwhile is noted (`on.told`); a zoom is reckoned into the hand's place (`resized()`); and while nobody knows where the hand is (`on.sure`), all stays as it is until its next step. So at the top of a page in Safari, which says nothing of a still mouse there, a booklet whose card has gone from under it goes on until the hand moves. The code does not ask which browser it is: a first version did, and a reader who had not written it found five ways in which that went wrong.
- **What the browsers say**, measured with a mouse that lies still: Chrome lays the page out anew, looks under the mouse and sends `pointerleave` and `pointerover`, and only then says `resize`: so a new size is noticed by `innerWidth`, not by the event. Firefox says `resize` first. Safari's engine says nothing after a new size; after a scroll it says where the mouse is, 0.1 s late. Under Playwright that engine's window lies off the screen: up to a third of a second after a new size it is told of the machine's real mouse, ten thousand pixels away, and believes it from then on. `__alone` in the audit keeps that out, and the audit tells it again where the mouse lies.
- *What the checks had not seen.* `bar` passed with a booklet that never came, `stays` with one drawn 60 px too low. `bar` wants to see that pages stood up, `stays` measures where the paper lies, `closing` looks at a page left in the middle, and the new part `sizes` changes the width, zooms, and takes the hand away for a moment, far down the front page and at its top. Each was run on a copy broken on purpose, and fails there. `AUDIT_ONE=1` opens one browser at a time.
- **Checked** on a clean copy of the commit with this change: `audit:print-cards` in Chromium (20 parts), Safari's engine and Firefox (18 each: `room` and `mind` are the same geometry); a tablet with a mouse on it, where the first cover opens as soon as on a laptop (0.14 s, Safari's engine 0.17); then the public site. Not tried: a real Safari window, a real tablet.

**After a change of paper, thickness, light or pages:** `make-card-pages.mjs … enlargements`, `make-card-shadows.mjs`, and `capture-print-stills.mjs` (the pictures a project's drawer opens on); the ray-traced pictures too if the leaf or the light changes. The cards' shadows are 1040 px high now, 17 to 22 KB: the line where paper touches the table is a pixel or two.

**Checked** on the site's files: `audit:print-physics` (over the arch a page held in its middle is up to 1.4 % too long; nothing dips into the pile; a carried page is paper: one bow, hardly stretched, its far end close behind), `-shadows`, `-render-budget`, `-assets`, `-mockup`, `-refit`, `-cards` in both engines, `-fold`. `shadow` in `-cards` measures where the line under a cover ends instead of its level 2 px on.

### Booklet and picture change places without a pixel jumping (30 Dec, 3 a.m.)

- **What was wrong:** the first row of pixels of every cover came and went in one frame as the booklet took over (129 levels of 255 on OFF SCREEN, 212 on Hohhot). It was live from 01:55 on (`34b1178`) until this went out. The resting hair had been kept as `it.rest`, a name `draw()` uses for the resting scene, so the cut came out as NaN and the browser dropped it. The fore-edge (up to 102) and, in Safari's engine, the first column along the spine (up to 187) had always done the same: no cut meets a soft sheet all round.
- **Now** nothing is cut while they change places. The booklet comes over the picture (0.14 s), and only then the picture goes from under it, in 0.1 s, while the first page already begins to lift; on the way home it is back before the booklet begins to go. `it.alpha` and `it.under` in `print-card.js`, written to the page in one place, `layUnder()`. `trimPicture()` and `hidePicture()` are gone.
- No line of pixels at any edge changes by more than 33 levels in a frame, in both engines, at 1280, 1512 and 2560 px.
- **Checked:** new part `edges` of `audit:print-cards`; it fails on `34b1178`. The other parts had all passed: they looked from 2 px beside the cover, or at its mean. An independent reviewer with a held clock found it.

### The shade along the spine stays as well (30 Dec, after midnight)

Red, with the left edge of Untitled Sans' resting cover circled: 「每一个booklet的正侧方阴影也应该保持一直存在，现在很自由hover在对应区域了它才会显现阴影是不对的」. The shadow round the covers was there by then (below). What was missing lay on the cover: at rest its spine side was flat white, and 10 % darker the moment the live booklet took over. `docs/` not rebuilt.

- **`.card-spine`** (`styles.css`, put in by `projectCard()`): a gradient on the resting picture, over the first eighth of the cover. Its numbers are the engine's: `coverSpine()` in `print-card.js` draws the closed booklet with nothing printed on it, `scripts/make-card-shadows.mjs` writes them to `src/card-spines.js`. A gradient and no picture: nothing to load, nothing to be late. It has the picture's own box, the frame, and the same `clip-path`: a box of its own shape, cut on its own, was a third of a pixel off in Safari's engine (a dark line) and half a pixel in Firefox.
- **The sheet begins a hair inside its picture** (0.3 to 0.6 % of the width, `--cover-hair`): there it goes into the binding, and the table's shadow is darkest beside it. The resting picture is cut there too now, and the baked shadow goes up to the very paper (`coverShadow()`: four times as fine, never lighter nearer to the paper, and the sheet told from the table by its colour, not by how opaque it is: a soft last pixel taken for shadow gave Pitchfork a dark line on the right). Without that a white cover in its new shade had the tone of the page beside it and lost its left edge.
- **It goes with the picture**, not with the shadow: no fade, the same rules that hide or show the picture. With the shadow's fade the covers stood flat for a third of a second after every change of category. `layUnder()` takes both; the canvas comes and goes over both, so the shade is never doubled.
- **All five have it.** Enlargements' two pictures of the closed booklet had the shade printed in, and the engine added its own when it drew them: 33 levels darker beside the spine in the first frame off the back cover, 4 now. `coverPicture()` takes the shade out again (`lightAcross()`), draws three times as large (the engine reads its print softly since 29 Dec) and takes the sheet alone (a dark line of 1.4 px ran down its left edge, the table's shadow). On Hohhot's black cover the shade can hardly be seen, at rest or live.
- **The light** of all these pictures is that of a laptop's window (`RESTING`, `lampOver()`): 74 degrees over a letter page, 66 over OFF SCREEN's narrow one. The live one stands between 64 and 82, by the room under the card; at rest and live differ by 2 to 4 levels.
- **After a change of paper, thickness or pages** of a booklet, or of the cards' light: see the section above.
- **An older fault, found on the way:** every change of category loaded 28 to 32 pictures again, and after About the covers in sight were empty for a frame or two. The live cards were moved through a `<template>`, which is a document of its own; `reconcileCatalogRows()` (`main.js`) imports it into the page's now. No picture is asked for again.
- **Checked:** `audit:print-cards` in both engines. `shadow` looks at the edge along the spine half a pixel at a time, `fit` at the place, `dots` and `category` at every frame: a shade without its cover, or a cover without its shade, fails.

### Covers as high as the frame, always on their shadow, closed calmly (29 Dec, late)

Red, with marked screenshots of the front page: 「所有booklet的项目记得vertically和卡盘是等高的，因此我希望你scale那些小的去fit整个网格逻辑」, 「这些可以一直保持有阴影的状态」, 「等在我unhover之后，我希望它翻页翻回去能够更佳优雅一些，目前有点太快太急躁了」. Committed: `f76e2c1`, the corrections (last three points) in the one after it. `docs/` not rebuilt.

- **Height:** `mediaStyle()` (`main.js`) gives every project with a booklet `--image-scale: 1`; the 0.86 of the five is gone. Dots, snow and the live booklet read the same number and followed. There is less room over the sheet now (24 px), so `seat()` takes a longer lens and pages rise more flatly than before; `room` allows a shade of 2 % at the upper rule (6 of 255, was 3).
- **Shadow at rest:** `.card-shadow` (`styles.css`), a real element under a transparent frame, with a picture of the closed booklet's own shadow (`coverShadow()` in `print-card.js`, `scripts/make-card-shadows.mjs`; five files, 10 to 14 KB each). `trimPicture()` hands it over by `1 - alpha`; beside the cover nothing changes by more than two levels of 255. It is there from the moment the picture has loaded (`data-cover-shown`, `print-mockup-entry.js`), and only while the cover is seen in its colours.
- **Closing:** one S-curve for the page's edge as seen from above (`closing()`), 1.05 s, 203 degrees a second at most, the book gliding home in the same time: 1.4 s in all (it was 0.7, with 756 degrees a second). Left while its cover is only just opening, it is taken back from where it is (`takeBack()`). `RUSH` (a category waits) is as quick as before, about 0.55 s. Rice paper is held further up its edge (`HOLD_UP`), or its corner passes the upper rule; at 0.1 of its height it still did in a window of 2560 px, 0.06 is clear up to 3840.
- **The book goes with its page.** The pages follow the hand a tenth of a second behind it (`BEHIND`); the book kept to the hand and was up to 15 % ahead. Now it sets off when the page has left the table (`LIFTED`) and both lie still at the same moment. Time and speed are the same.
- **A pointer that changes its mind** (found by an independent review, each point then challenged by another reader): back while the book closed, or gone during the turn onto the back cover, the page was thrown back by itself, and up to 87 px of it were cut off by the side of the card for 0.4 s. `takeBack()` does all of these now: the hand turns round with the page it has, and page and book arrive together. 435 random comings and goings at five widths in a simulation: never cut.
- Also from that review: the sum in `closing()` a hair above 1 gave no number and a booklet that never closed (one stage of the two lost for good); a hurry in the middle of a closing did not hurry the book; Enlargements came home over an empty cover until its picture was there; a copied row hid the bar's own picture (`!it.paint` in `step()`); a cover that came late got its shadow round snow; Enlargements, called back within a fifth of a second at its back cover, lay down as a blank sheet for up to 8 frames (`lyingPages()`: on its way home a booklet keeps what it lay as, 9 pictures at most of the renderer's ten).
- **Known and left** (30 Dec): from its back cover Enlargements starts home with a strip of 1 to 4 px along the spine suddenly darker, since its two baked pictures (`preview.cover`, `preview.back`) already carry the shade of the spine; closed from a middle spread, the print showing through its left page changes in one frame to a faint mirrored title (`sceneOf()`: the block's other side is the cover); a page that failed to load stops the turning until the pointer has been away (`retry()` of the renderer is not used here).
- **Checked:** new parts `fit`, `shadow`, `home` and `mind` of `audit:print-cards`.
- The other session's patch for pages that come late (`tick()` draws before it decides) is in; reproduced before and after with every picture 800 ms late.

### A folded leaf has two plies on its way over (29 Dec, night)

Red, on OFF SCREEN: 「两页对折起来看起来没厚度」, 「根据它的实际厚度，做一下优化」. Its leaves are French-folded
(`plies: 2`), but the turning leaf was one surface: edge on it shrank to a line, and the print that
shows through the red film stuck to the front. Only publications with `plies` above 1 are drawn
differently; every other booklet renders as before (one colour value of a whole picture, one level).

- **Shape (`print-paper-model.js`, `plyGap`, `fillPly`):** the two plies are one line at the fold and in
  the binding and up to `PLY_GAP` (0.024 page widths, 3 mm) apart between them, by the sine of the
  leaf's angle: nothing at the start and at the end of a turn, so both hand over as before. Where a hand
  holds the page they are pressed together. The same shape as in the scroll piece
  (`print-fold-model.js`, `bulges`).
- **Drawing (`print-paper-renderer.js`, `drawLeaf`):** each face on a ply of its own. The offset that
  brings the leaf in front of the page it lies on may not grow with its slope here: a ply that is all
  but edge on came through the other one in single light pixels.
- **The fold (`uJoin`):** where both plies face the eye the paper goes on over the fold, so neither fades
  out there. With the usual soft edge on both sides the ground looked out between them, as a dashed line.
- **Through the film (`seenThrough`):** the print of the other ply is read where the line of sight meets
  it, so it slides behind the front as the page turns.
- The inner sides are not drawn. From over the book one never sees in, and the canvas has no
  multisampling: drawn first they leave holes along the edges, drawn last dark dots.
- The booklets on the catalogue's cards do not pass `plies` to the renderer and are as they were.

### On a card the booklet turns to its last page (29 Dec, night)

Red, on Hohhot's card: 「我希望这个翻页如果用户一直在hover，能够翻页到最后一页」. It used to stop after three or four chosen spreads. Not committed; `docs/` not rebuilt.

- It opens at `preview.first` (`print-mockup-data.js`; Pitchfork at its contents, the others at their first spread) and turns every page from there, at the pace it had: 1.2 s a turn. To the back cover in 7 s (OFF SCREEN), 10 s (Hohhot, Untitled Sans), 11 s (Pitchfork), 14 s (Enlargements). There it lies until the hand goes. Hohhot's third spread, left out before, is among them.
- Home from anywhere in one swing, from the back cover too: the closed booklet goes over as one block, 0.7 s.
- Enlargements ends with its rice paper coming down on the back cover. For the way home from there it has a picture of that side as well (`preview.back`, made by `scripts/make-card-pages.mjs` with `coverPicture(id, width, { back: true })`), as it has one of its front.
- The renderer keeps ten pictures, so not all pages can stay loaded. What it keeps (`comingPages`, `homePages`): what is seen, the next page, what it takes to go home. A page that cannot be loaded ends the turning there.
- Lesson: a page that came after its spread had been looked at stopped the booklet for good (Enlargements at spread 4 of 10 on a line of 100 Mbit/s; on the local server hardly ever). The clock asked for the next turn before the picture had gone to the graphics card, and nobody asked again. Each frame is drawn first now, then asked. `end` lets every picture come 300 ms late.
- 34 more small pages in `public/assets/booklets/card/` (8.8 MB in all; each loaded only when its turn comes).
- **Checked:** `audit:print-cards` in both engines; new part `end` (every page, one after the other, to the back cover and home), and `room` now goes the whole way at four window sizes.

### A brisker pace, and no click is lost (29 Dec, evening)

Red: 「目前这个平滑可能有点慢，我希望你把它调的更利索一些（同时也要保证自然）」. 「平滑」 is Red's word for the book moving over (28 Dec, below). Not committed; `docs/` not rebuilt.

**Two things made it slow.** The book took 1.1 s to move over and was still on its way when its page had long landed. And the next click was only taken once the last tremble of the page was over, half a second after it was seen to lie: of five clicks a second apart two did nothing.

**Now**, everything about a third quicker, in the same proportions, so that nothing comes apart:

| | was | now |
|---|---|---|
| the book moves over: on a click, behind a hand, let go (`GLIDE_SECONDS`, in the model) | 1.1 / 0.8 / 0.95 s | 0.76 / 0.52 / 0.68 |
| the same on a phone (`FOLDED_GLIDE_SECONDS`) | 0.8 / 0.35 / 0.7 | 0.6 / 0.28 / 0.52 |
| a click lifts the page (`LIFT_SECONDS`) | 0.36 | 0.3 |
| the page lies, to a degree | 0.92 | 0.72 |
| on a phone it goes round behind, comes round (`WRAP_SECONDS`, `UNWRAP_SECONDS`) | 0.7, 0.6 | 0.5, 0.42 |
| all pages swing out at the back cover (`PACK_SECONDS`, on a click) | 0.75 | 0.55 |
| a window becomes narrow or wide (`REFIT_SECONDS`) | 1.25 | 0.85 |
| page after page, clicking as fast as it takes them | 1.45 s a page | 0.87 |

- **Natural** is that the shape of every motion stayed: the book still goes from rest to rest with the least jerk, and comes to rest with its page. Only the last bit of a page's fall is new (`LANDS_FROM`, `stepLeaf`): from 0.4 rad on it goes down a little quicker instead of creeping, and what it lies on stops its trembling. It never speeds up again on the way.
- **A click while a page comes down** is meant for the next one: it is remembered (`turn.next`, `comesDown`), one at a time, and goes as soon as the page lies to a third of a pixel at its edge (`lies`). A click while the page still goes up is let go: it is the second half of a double one. The cards' rule for this (0.01 rad) would not do here; the edge of so large a page would hop by two pixels.
- The booklets on the cards move with the same numbers (`OVER_SECONDS` in `print-card.js`), and so does the poster in the hand on OFF SCREEN (`print-fold-hand.js` uses the same leaf).
- **To tune:** the constants above; the checks read them, so nothing has to be changed there (only the limits in `smooth`, `audit-print-refit.mjs`, go with `REFIT_SECONDS`).

**Checked:** `audit:print-mockup` (now 60 checks at each width), `-physics`, `-refit` in both engines, `-cards` (hover, click, pair), `-fold`, `audit:page-map`; on the real page 120 frames a second as before. Not tried: a hand on a real phone.

### No line beside the spine where two pages share a picture (29 Dec)

Red: 「修掉灰线」. Pitchfork's page 12 had a grey line, one pixel wide, down its white edge just left of the spine, as tall as the black picture on page 13. In `src/`, not committed; `docs/` not rebuilt.

**What was wrong.** Pitchfork's spreads are one picture for two pages (`crop` in `print-mockup-data.js`). A read takes in what lies round its place, so at the shared edge it took in the page beside it, from half of a pixel to all of it, on the page lying and on the page in the air. And the last column of a picture may itself be of both pages: some originals are an odd number of pixels wide. The same fault made a pale line along the spine of page 7, which is blue, and a grey one on page 10 as it turned.

**Now** (`readAt` in `print-paper-shaders.js`, for each of the four reads of `seenAs`): close to the other page a read gets narrower, and it stays off that page by a pixel and a half, or a texel and a half if that is more. Only where a picture is shared, and only in the two or three pixels beside the other page: the rest of Pitchfork and all of the other booklets are drawn as before, to the bit (in Firefox a few pixels in a million differ by one level).
- Keeping the reads off alone is no way out. It takes more then, and the stem of the T that stands on the spine of pages 8–9 fades, or goes, while the page turns.
- **To tune:** `2.3` is that pixel and a half (a read is 0.65 of a pixel wide). At one pixel 5 levels of a black page come back on a white one, at one and a quarter 4; more than one and a half shows as a smear sooner.
- What merely shines through from the reverse is still read as before. Between a black page and a white one that leaves 3 levels; on these pages nothing.

**The flat pages** (no WebGL; `showFallback`) had it worse. On pages 0–1, 4–5 and 12–13 the artwork is narrower than the paper, and a strip of the page beside it stood in the margin: on page 12 a black one, 6 px wide. There the picture is clipped to the page's own half, and the paper is white, as in the live book.

**Measured** against pages that each have a picture of their own (largest difference in one column of pixels, averaged over 40 rows):
- Pitchfork: 53 to 63 levels at rest on page 12 → 2 or less; in the air 19 to 92 → 5 or less. What is left is the last pixel of a photograph, not a line.
- A black page against a white one, the hardest case: 23 to 93 → 3 or less (5 in one pose at 1024 × 700).
- Worked out for every size and slant (0.2 to 11 texels a pixel, up to 40 times foreshortened): at most 0.6 % of the other page gets into a pixel; before, 50 to 100 %.
- A frame on an M3 Max at 1512 × 923, 2×, old and new drawn by turns: 0.83 → 0.82 ms at rest, 1.17 → 1.18 with a page in the air; much the same in Safari's engine.

**Checked:** `audit:print-mockup` (58 checks at each width), `-physics`, `-shadows`, `-render-budget`, `-assets`, `-cards` (all ten parts) and `-refit` (all nine) in both engines; the folded book on a phone, the book enlarged 2.5 times and Firefox by eye. The page map cuts its small pictures out beforehand and never had the line. (An independent review was begun and broken off by the network.)

### A fine grid turns without moiré, and no page turns sharp in one frame (29 Dec)

Red, on Hohhot's pages 08–09 (a 3 pt grid over the whole page): 「这一页在翻页的时候，页面上的网格造成了摩尔纹」. Not committed; `docs/` not rebuilt.

**What was wrong.** Every pixel read the artwork once, sharpened (the −0.35 LOD bias of 12 Dec). A grid line is thinner than a pixel: that one read met it whole or only in part, depending on where it fell. The lines came out dark and pale by turns, in bands that ran over the page as it turned and lay still on it at rest. Found by drawing the same poses with one thing changed at a time, against a picture with 576 to 1024 reads a pixel:
- The paper's grain has no part in it; the bands are the same without it. (The fine relief on a page in the air is that grain in raking light, and belongs there.)
- Nor has a change of picture at the end of a turn: at this size there is none.
- **Softer is no way out.** A bias of 0 helps a little at 2× and brings new stripes at 1×; +0.5 brings them everywhere. The half-size copies (mips) of a 9-texel grid have bands of their own.

**Now** (`seenAs` in `print-paper-shaders.js`): the picture is read at four places inside the pixel, each in a row and a column of its own, a quarter of a pixel apart, and once more over two pixels. A part of that wide read is taken off again, which gives back the edge that averaging costs: a fifth, and up to a third where a texel is about a pixel and has most to lose. The result stays between the darkest and the lightest of the four, or type on tinted paper gets a pale rim. It depends only on how large the page is seen, so nothing switches between turning and rest. What merely shines through from the reverse is still read once, except through rice paper and red film, where it can be read.
- The four are spread over exactly one pixel (±⅛, ±⅜): then whatever comes round once a pixel cancels out. A little less or more (0.85, 1.2) brings stripes back, up to four times as strong.
- **To tune:** `edge` (0.35 to 0.2) is sharpness; `0.65` is how fine a copy the four read.

**The detail picture fades in** (`DETAIL_FADE` in the renderer, 260 ms; `uFiner`, `uFinerFit` in the shader). While zoomed, and on Pitchfork at some window sizes without zooming, a page's sharper picture took the base one's place in one frame: 3.9 levels on average over the page at once, on a slow line just after it had landed. Now 0.2 to 0.6 a frame. It goes by the frames that are drawn, not by the clock: one that comes late, on a busy machine, counts for `DETAIL_STEP` (34 ms) at most, or it took half the way at once. The print on the other side comes in with it. With no base picture under it (a jump by Home or End) it is there at once.

**Measured** (before → now):
- The strongest upright line against the weakest: at 2× (831 device px a page, Red's window) 1.2 to 1.5 → 1.10 to 1.13 in the air, 1.24 → 1.10 at rest; at 1× 1.5 to 2.0 → 1.3 to 1.6. No bands are left at 2×. **At 1× a trace is:** as a page lands, single upright lines still swing by about 1.4 levels (25 % of a line's darkness, 37 % before, 19 % with 576 reads a pixel). Less than that would cost sharpness.
- Type and lines at rest are as sharp as before or a little sharper: detail down to about two and a half pixels is 1.00 to 1.06 of what it was on four booklets, the very finest 0.93 to 1.02 (part of that was the flicker). No tone moved by more than 0.1 level.
- All 96 pages of the five booklets and the red film, moved by parts of a pixel: what flickers is down to 40 % at 2× and 67 % at 1× (medians). No page is worse; small type gains as much as the grid.
- A frame on an M3 Max at 1512 × 923, 2× (medians, old and new drawn by turns): 0.5 → 0.6 ms at rest, 1.3 to 1.6 → 1.4 to 1.7 ms with a page in the air; much the same in Safari's engine. In 88 turns with only these two files changed, about 8,000 frames each way came 8.3 ms apart and none took over 25. The red film takes five times the reads and up to 1 ms more.

**Checked:** four independent reviews (motion by key and by hand, the other booklets, zoom and phones, the code). `audit:print-physics`, `-mockup` (58 checks at each width), `-render-budget`, `-assets`, `-shadows`, `-cards` (all ten parts, both engines), `-fold` (`land`; it runs out of time on a busy machine, with this change or without). Not tried: a real phone, Safari itself, a weak graphics card.

**Seen on the way, older than this and not touched:**
- ~~Pitchfork 12–13: a grey line beside the spine of page 12.~~ Gone, see above.
- OFF SCREEN's grey pages 3, 5 and 6: the last pixel row of `offscreen-05`, `-07`, `-08`, `offscreen-film-05` and `-08` is reddish, a hairline along the foot.
- Playwright's WebKit at 2× draws the canvas one device pixel taller or shorter where its height is no whole CSS pixel (a window 923 px high), which softens level lines in the lower part of a page. Chromium does so only under an emulated scale, so it may be the test's doing; not looked at in Safari itself.
- A detail picture that fails to load holds up the next one until something else redraws the book (`loadDetail`'s failure does not ask for a frame).
- Now and then `page-map.js` stops with "Cannot read properties of null (reading 'sheet')" (`same`, from `go`).

The tools (film a turn frame by frame, the same pose with several ways to read the picture, flicker of every page) are in the shared notes folder, `booklet-moire/`.

### From wide to narrow the book folds, and back it opens (29 Dec)

Red, with two screenshots of Pitchfork at 700 and 634 px: 「当它从大断点变成小断点的motion transition，比如说在这里的booklet不应该直接折起来（刷的一下就像是变换了图片）而是有一个它物理上真的折起来然后从新fit这个画幅的motion transition」. Before, crossing 640 px swapped the open book for the folded one in one frame; its frame jumped from about 340 to 745 px, and the page was scrolled by the difference to hold the line under the book, so the book's head left the window. Not committed; `docs/` not rebuilt.

**Now** ("from wide to narrow" in `print-mockup.js`): one clock, `refit.x`, 0 the book lies open in a landscape frame, 1 it is folded in a portrait one, 0.85 s from end to end at an even pace (1.25 until that evening); what follows it is eased. So it may turn round at any moment, and back is the same way backwards.
- **The pages** (`roundAt`): the left-hand ones go round the spine behind the page, the inside ones a little ahead. The geometry is the folded book's own (`layout.fan`, `fillFold`). An open book's pages dip into the binding and a folded one's do not: the right-hand pages lose their dip with `bookLayout`'s `dips` (`pageLies`), the left-hand sheets are blended from the open stack's shape (`lies` in `fillFold`). So the first frame is the open book at rest and the last the folded one, to less than two levels of 255.
- **The frame** (`fitAt`): starts a little later and takes the room that the pages leave. `.case-print-lead` in `styles.css` has both heights, `--pm-lead-open` and `--pm-lead-tall`; `--pm-upright` says which one this window calls for, `--pm-fit` (0 to 1) which it has. The controller sets `--pm-fit` inline from the first moment, so a media query never moves the stage. `main.js` writes the same value into the markup.
- **The size of a page** goes from the one to the other in even proportions (`pageSize`, through `bookCamera`'s `reach`), whatever the stage's height is just then.
- **Another width at one stroke** (a pane opened, a tablet turned): it sets out from the page's size and the frame's height that were seen before (`refit.page`, `refit.high`, `--pm-rest`), not from what the new window would have shown, and goes straight to the new ones: what is left of the old goes on the same curve as the new comes (`leftOver`).
- **A hand has it off the table meanwhile** (`REFIT_RAISED`, `floorFan`'s `raised`): its shadow leaves it and comes back.
- **It waits** for a page in the air, for the loupe to close and for the picture of the pages behind (fetched at the first resize, as an eleventh texture: `aside`). A step asked for on the way is made afterwards. It stands still while its drawer closes. At once: less motion, out of the window (also when it is scrolled out on the way), or while something else stands in for the book (`print-fold.js`).
- **The inside sheets lie 0.0015 deeper** than the outermost while they still lie in the open book's shape: every sheet's mesh bends at other places, and an inside one cut through beside the spine at some spreads (OFF SCREEN 3, Hohhot 3).
- **The canvas keeps its size** on the way (`layoutCanvas`), and a new size of the window is drawn in the frame it is laid out in: before, the old picture was seen stretched for a frame while the window was dragged.
- **The page** (`main.js`, "reading place"): a live book of which a good part is seen is what is read, so its upper edge is held; of one that is mostly passed (`bookIsPassed`), the line that follows. `print-mockup:refit` is sent at every step, before it is painted, with how far the stage's height has changed (`by`); `followBook` answers. The place is held for 620 ms after the *last* change of width (`keepReadingPlace`), also when the window comes back to the width it had (`place.moved`): both were older faults, a page up to 6500 px off.
- **The caption** takes its narrow arrangement at 700 px with the rest of the article, no longer at 640: nothing else in the article moves while the book folds.

**The caption under the book says the numbers that the booklet prints** (29 Dec; Red: 「front cover页不是第一页，并且有第0页」): `publication.folios` from `booklet-folios.js`, in words with `sayPages`: Front cover, Pages III–IV, Pages 06–07, Inside front cover. The printer's count behind the slash is gone; the strip under the book shows the whole. The alts and `print-stills.js` go by the same numbers.

**Checked:** `npm run audit:print-refit` (new; both engines; nine parts), three readers of the code, random window sizes, keys, drags and wheel at any pace, a phone and a tablet turned, Firefox by hand. `getState()` says `folded`, `fitted` and `refitting`; `test.refit(x)` stops it anywhere on the way. **To tune:** `REFIT_SECONDS`, `REFIT_ROUND` (the inside sheets, its first number, stay ahead: only their heads are printed), `REFIT_FIT`, `REFIT_RAISED`. Not tried on a real phone or iPad.

### A phone turned sideways and back; the enlarged book at a piece's edge (29 Dec)

- **The page no longer comes back at 46 %.** Turned upright again, a phone lays the page out once before any script runs, and the lifted canvas and its input surface were still as wide as the sideways window. The browser then shows the whole, wider page, the stage measures 0 px and nothing ever puts it right. Older than this week, and so on every project with a live book. Now neither is wider than the window on a touch screen (`print-mockup.css`, after `.pm-lift-hit`). Seen and checked in Chromium's phone emulation at 390, 393 and 412 px, not yet on a real phone.
- **`pm-goes-on`**: before the enlarged book hands the rest of a pull or a scroll to the page, it says so with an event that can be refused (`detail.top` in px; `detail.panned`: the same gesture has moved the book before). OFF SCREEN refuses it at the end of its piece, else the pull that shows the head of a page would take the book away (`print-fold.js`).
- A book with two versions keeps one height of caption on every spread (`project-article.css`, `.pm-meta`): its arrows jumped 28 px under the finger on windows of 820 to 1000 px.

### On a phone the pages behind show, loosely folded (29 Dec)

Red, with a screenshot of Hohhot at 390 px: 「我认为不要整齐的直接把它折到背面完全看不到背面的页面，应该像是…paper.design/mono 这个案例的做法，背面的页面能够看到一些不完全 align 的折法」. Before, the pages behind were rolled round a cylinder: square behind the page, nothing of them to be seen. In Red's commit `ce0f4d2` (29 Dec, 01:31); `docs/` not rebuilt, so the public site does not have it yet.

**Paper Mono at 375 × 812, looked at closely:** the left half goes round the spine in a roll that is 19 % of a page wide at the head and 5 % at the foot. Behind the page every sheet is turned a little further than the one inside it, up to about 15.5°, so their heads stand out above it (0.15 page widths), with what is printed on them. However many there are, the fan keeps its size: the page turned last is the outermost, the ones inside close up. At the foot nothing shows.

**Now** (every booklet, OFF SCREEN's film and Enlargements' rice paper too):
- **A cone, not a cylinder** (`print-paper-model.js`, "Folded book"). `sheetRoll({ foot, head, depth })` is a sheet rolled round a cone whose tip lies below the foot on the line of the spine. Such a roll is wide at the head, never stretches the paper, and turns what comes out behind by as much as it takes up. That turn is the whole effect: nothing is placed by hand. `rollFrame` is the roll as a curve on the unit sphere, three bends of even curvature; `foldRoll()` its size (0.18 of a page at the head of a letter page, 0.042 at the foot, wider at the head for tall pages and stiff paper).
- **The fan:** `layout.fan(count, more)` gives the sheets behind, the front cover first (it lies inside, right behind the page). `fanShares(n)` says how far each is turned; `unevenness` keeps the steps irregular. `more` 0..1: one more sheet is coming round, the others close up.
- **What they are printed from:** only their heads are ever seen, at most 0.155 page widths down. So all but the outermost take their artwork from one picture per booklet with the heads of all its pages (`fan` in `print-mockup-data.js`, `public/assets/booklets/fan/`, 77 to 221 KB, one page's memory). With full pages a phone would have held up to 190 MB. **After changing a page, run `node scripts/make-card-pages.mjs`**, as for the cards; `audit:print-assets` says when a picture is older than its pages (`made-from.json`).
- **Shade:** a sheet behind loses room light to what lies over it, most at that sheet's edge (`roomLight`, `overhead`). On the table the book stands on its roll, higher at the head than at the foot, so its shadow is wider there (`standing` in `floorFragment`; `uGround` is the slanted table, seen at its own depth). It ends within 0.2 page widths of the paper (`close`); a sheet still on its way round has it under itself as it is seen (`floorFan`, `seen`).
- **The roll's left edge** is no edge of the paper, so it had no smoothing. On a cone that outline is one straight line: `rollOutline` finds it and the shader fades the last pixel along it (`uOutline`). Screen derivatives were tried and are wrong there (sliver triangles).
- **Motion:** a leaf that comes down beside the page no longer lies there for half a second before it wraps. From 0.5 rad above it goes on round in the same swing (`ROUND_FROM`, `t.settle`, `stepRound`): 1.2 to 1.4 s until the next can begin, was 1.5 to 1.75. A turn back overlaps the same way (`UNWRAP_LIFTS`). On the turn onto the back cover and from it the whole pack behind has a swing of its own (`stepPack`, `PACK_SECONDS`): it used to be thrown round in 0.2 s.
- **Place on the stage:** page and roll are centred together (0.37 to 0.41 instead of 0.5), a little below the middle (`riseFor`, `FOLD_LOWER`). The page keeps its size. The book moves over by those few millimetres when its cover turns; the page does not wait for that (`landing`).
- **A press on the roll or on a page that shows behind turns back** (`hitFan`).
- **The opening pictures** for phones are new: a wider box round the book itself (`--side` .72, `--above` .22, `--below` .18), the paper's own outline while the live book takes over (`paper` in `print-stills.js`, `--pm-paper`), and how much lower than the middle the book lies (`rise`, `--pm-rise`): a low screen leaves it less room than the one they were taken on. `capture-print-stills.mjs` takes `open` or `folded` as a third argument.

**Second round, the same night (03:05, not committed; `docs/` not rebuilt): five independent reviews** (geometry, motion and input, drawing, neighbouring code, the eye). What they found is mended:
- **On Pitchfork the pages behind could hardly be seen.** Its page of the site is nearly white, and so were they; in the lab, on grey, it did not show. The face that stands out behind the page gets less of the room's light now (`roomLight`, `uNormalSign < 0`). Always judge on the project's own page.
- **A tap on the enlarged last page left the project** where the book lies over the bar: the turn onto the back cover leaves no page on the right, the surface that takes the pointer was gone, and the same tap went on to the link under it (`outlineLiftHit`; a check in `audit:print-mockup`).
- **An iPhone that stopped at iOS 15** showed flat pages instead of the book: `Array.prototype.toReversed` is not there. Mind newer array methods in the engine.
- **A faint grey over the project's bar**, 3 to 4 levels, cut off in a straight line where the table is no longer drawn. `close()` in `floorFragment`; `audit:print-mockup` looks above the stage for it.
- **A ghost of the sheet** on the table: its shadow lay where the sheet would come to lie, before it was there.
- **A turn back jumped** (20 px in one frame) as the leaf changed from the roll's flat sheet to a bent leaf. For a moment it is both now: `freeFold`, `t.free`. The same on the way in.
- **Let go while it still came round** (a hand on the enlarged book), a leaf jumped to the open side first. It turns back from where it is (`goRound`).
- **The sheets' shade went out in one frame** as the last page lifted or landed (`valley.page`).
- **A dark hairline at the spine** in mid-turn. Leaf, page and sheets begin at heights that differ by a hair, and all have a hair of paper beyond the spine to close the gap: the sheets' dips under the page (`dip` in `fillFold`), but lies level while the leaf leans over the page, and is lit as part of the roll (`lying`); the leaf's own is `LEAF_LIP`. The turn onto the back cover has no page to hide any of it: there it is left out (`hair`).
- **Dashes along the heads of dark sheets:** the pale hair at a page's edge is thinner than a pixel. Behind the page it is a line of even strength (`artwork`, `uBehind`). Red film has none at all: what is not printed there is film (`uFilm`).
- **A dark speck on Hohhot's opening page, a nick in the type specimen's:** what is printed further out just showed at the roll's edge. `foldRoll` is 2 px narrower. Look at the five opening pages after changing it.
- **A tip of the masthead's k** stood on the cover like a speck, where that lies alone behind pages 2 and 3: `lone` in Pitchfork's data turns a single sheet a little less.
- **The bare table left of the book** turned a page (`hitFan`), and the lowest strip of the heads behind turned the wrong way: the page answers a hair beyond its edge (`hitAt`, `beyond`).
- **Sheet and back to Book:** the heads behind were white for a moment; their picture stays loaded.
- **If the picture of the heads does not load** the book does without those sheets (`spare`); it used to stay away altogether.
- **Paging on without a pause**, the turn onto the back cover was skipped: it waited for the front cover's inside, which only shines through. It no longer does (`pagesOf`), and the cover's outside is fetched a spread earlier (`preloadList`; there is no room in the pool for both).
- **The opening picture** lay 2 px off the live book on low screens (iPhone SE with its bars), and in the one frame in which it gives way a grey wedge stood beside the fan: its outline now follows every step between the sheets (`test.fan().outline`).
- `audit:print-physics` looked at the formulas only, never at the sheets that are drawn (`fillFold`): badly folded ones would have passed.
- `audit:print-mockup` failed at 320 px: its check of the framing did not know that a folded book lies lower.
- Checked after it: `audit:print-mockup` (390, 320, 1440 and the rest, software renderer), `-physics`, `-render-budget`, `-assets`, `-shadows`, `-refit`, `-fold`; the open book pixel for pixel as before (at rest and in a turn; only the red film lost its pale hair at the edges); Safari's engine at the same speed. **Not tried: a real iPhone.**

**Checked:** the open book on wide screens differs by at most 1 level in 3 values of 6 million. All 84 turns of the five booklets, forward and back, at 60 steps a second: no error, and the last frame hands over. The one frame that changes more than its neighbours is where a leaf stands edge-on beside the roll: a strip of some 15 px that it passes in a frame or two. Fingers: nine gestures on two books. Safari's engine at iPhone size: 60 fps, longest frame 24 ms (on this Mac; **not tried on a real phone**); Firefox draws it too. 320, 375, 390, 430 and 600 px; zoomed; Sheet and back; paper and film. `audit:print-physics`, `-mockup` (software renderer), `-render-budget`, `-assets`, `-shadows`, `-cards` (tone, hover, click).

**Left as it is:** the outside of the roll is about 18 levels darker than the page beside it, with an edge at the spine. Paper Mono's is too (33 levels), and it is what makes it look round.

**To tune:** `foldRoll` (how wide), `sheetRoll`'s `depth` (flatter shows more), `fanShares` (how the sheets divide the fan).

### Shadows counted ray by ray (29 Dec)

Red: 「优化一下当前每一个 mock up 的阴影，主要是 booklet mock up 在翻页的时候的阴影不是特别自然，看起来很糊」.

**What was wrong** (measured on blank paper against a ray tracer):
- The shadow was a 512 px mask, blurred by reading its small copies (mips). It had no shape of its own: a smudge with square corners, as soft at the spine, where the paper touches, as at the fore-edge.
- The same shadow was about 13 % darker than its surroundings on a page and 33 to 40 % on the table, so it broke in two at the book's edge.
- The dark side of a standing leaf got no light from the white paper beside it: a flat, dull grey.

**Now:**
- **The light has a size.** `lightRays()` in `print-paper-model.js` takes the key light as a soft box of 51 rays and the room as 51 more. `maskVertex` lays the leaf down along every ray, one instance each, in a single draw. A place is as dark as the share of rays the leaf stops. A shadow has the leaf's shape, clear at the spine and soft high up, without any blur.
- **No ray counts twice** where a curled leaf lies over itself: each instance is nearer than the last, and the depth test (`LESS`) refuses the second hit.
- **The mask** (`MASK_SIZE` 1024) lies on the paper, wherever the book is on the stage. R: the key light kept from the pages. A: from the table, which is lower (the key's rays are followed twice). G: the room's light. B / R: how high up what stops the light is.
- **Reading it.** A cubic B-spline between texels. High up the rays lie far apart, so there a coarser copy is read (`keptKey`), or each ray shows as a faint line. The last levels on the table are dithered by half a level, or rings show on a grey page (Hohhot).
- **Page and table are lit alike:** `uKeyShare` of the light is the key's on both.
- **The standing leaf** is lit by the pages and the table beside it, as brightly as they are lit themselves (`upright` in the paper shader). Lying down, nothing has changed: all pages at rest are pixel for pixel what they were.
- **The resting book's own shadow** stays worked out in the table's shader (`box`, `beside`), soft as before. While a leaf has only come up a little (`leafLoose`, a hovered corner), its shadow is as soft and light as the pile's; otherwise it read as one more sheet lying under the page.
- **Light through the sheet:** thin paper throws a paler shadow (`uThrough`), rice paper much paler, and red film one with a little red in it.
- **`softness`** is now the soft box's size (`softBox()`).

**Measured:**
- 17.8 levels of 255 from the ray-traced pictures before, 7.8 now (seven poses).
- Page and table differ by 1 or 2 levels where the shadow runs off the page. Its edge is 2.4 % of a page wide near the paper and 23.6 % high up. No step over 2 levels from pixel to pixel.
- A turning frame of 9 megapixels takes 0.5 to 0.8 ms more on an M3 Max (about 1.5 to 2 ms in all). A resting one costs the same as before.
- Same picture in the engines of Safari and Firefox.

**Tools:**
- `npm run audit:print-shadows` (`AUDIT_GPU=1` for the real GPU, half a minute) holds the engine against the pictures in `scripts/shadow-reference/`. Its `render.py` (Blender, Cycles) makes them again if the light or the leaf's shape changes.
- The ten opening stills were taken again (`capture-print-stills.mjs`). Do so after any change to a resting shadow.
- The hanging badges use the same rays (`print-hang-HANDOFF.md`). The bus shelter's shadows come baked from Blender and were left alone. The flat prints (`.gdd-plate`) are lit from the upper left too now.

**Do not** give the wall behind the badges the room's shadow: it is a faint grey everywhere, and the stage's edge cuts it to a frame. On the table it ends below one level for the same reason.

Not committed; `docs/` not rebuilt.

### The book moves over softly; the booklets on the catalogue's cards (28 Dec)

**1. The book moving over.** Red: 「它左右 shift its location 来 fit 这个 page flipping 的 reaction 太 immediate 了」. Its place was a function of the leaf's angle: half a page width in 0.3 s, up to 1,700–2,800 px/s after a quick drag.
- Now the place is a state of its own (`place` in `print-mockup.js`), moved by `glide()` in `print-paper-model.js`: a fifth-order curve from rest to rest (least jerk). `turnCenter(scene, theta, bound)` says where the book is bound for: a click or a page let go sends it off at once, a page in the hand takes it along, a wrapper's sheet has to be clear of its cover first (13 Dec rule). `GLIDE_SECONDS`: 1.1 on a click, 0.8 behind the hand, 0.95 once let go (quicker since 29 Dec: above).
- What is drawn and what lies under the pointer both read `place`. A held page stays in hand while the book moves under it (the leaf aims for where the book will be, `heldGoal`).
- `release()`: on a turn that moves the book, both the heavy cover and the book are still behind the hand when a quick drag ends. It judges what the hand asked for (`t.goal`, its speed, and where that page lies once the book has caught up), so a cover turns as easily as any page. Flicks from 0.05 to 0.1 of a page wide do it (0.1 to 0.35 on the old engine); on a phone the back cover no longer goes over at the slightest touch, and takes a shorter drag than an inner page. Inner pages are judged as before.
- **In a window that is not wide** the page needs the room the book still lies in: with a slower book it came down past the window's edge (60 px at 1024 px, 80 on an iPad, two thirds of a phone's screen on the back cover). `landingAngle()` lets a page down only as far as its outer edge stays inside, and the rest of the way as the book clears it. In a wide window it never waits. On a phone, where the back cover takes the book over by a whole page, the book also stays closer to its page (`FOLDED_GLIDE_SECONDS`) and starts once the sheet is up (`centerSpan` in `scene()`). Where a page has to wait it has lost its speed by the time it is there (`landingBrake`), sinks a little meanwhile (`SINK`) and never rises again (`t.laid`). Now 0 to 5 px outside at any size. `audit:print-physics` goes through it at four window sizes.
- On a phone's back cover the book has moved by a whole page by the time a hand brings the page back, so the leaf's angle says nothing about what the hand wants: back within a tenth of a page of where it took the page, it gives it back (`givenBack` in `release()`).
- For the page map, `getState()` says which way a page is being turned (`direction`: 1, -1, or 0) and where its free edge is seen (`edge`: 1 lying on the right, -1 on the left, a little past both in the air, null without a page). Its angle would not do: the page is bent, and at 90° its edge is still more than half a page to the side it came from.
- Home and End put the book in its place at once: its pages change in one frame anyway. A window that gets another size during a turn gives the book another place (`astray`).
- The enlarged book takes the pointer on two surfaces (`.pm-hit`, `.pm-lift-hit`) that move with it. A press on the one let go over the other is a click on their common parent, the page, and closed the project; such a click is stopped. Older than this work, but met more easily now that the book moves for longer.
- Measured at 1512 px: 385 px/s at most (was 920 on a click), about 1,000 px/s² (was 10,000 to 30,000). Type keeps its sharpness within 1 %.
- The leaf's shadow mask went along in whole blocks, so its edge did not crawl (since 29 Dec it lies on the paper: above). Everything else is pixel for pixel as before.

**2. The booklets on the cards.** Red: 「在我 hover 在上面的时候，可以翻开几页，给人一种预览感」, 「每一个有 booklet 的都这么做，海报的话就不用」, and no ground behind the cover.
- Which: every project whose page has a `book` (`project-pages.js`). `projectBooklet()` in `main.js` writes `data-booklet` on the card and keeps its colour for the bar (`--preview-media-bg`).
- `src/print-card.js`: one canvas and renderer per open booklet, at most two; loaded after the first mouse move. The turn is the mockup's own (`stepLeaf`, shared). Several leaves go over as one block (`scene(spread, { to })`), so a booklet closes in one swing.
- `src/print-mockup-entry.js`: when. A dotted card's own leave handlers do nothing while it has `data-booklet-live` (one line each in `active-color-snow.js` and `main.js`); once the booklet has closed, `letGo()` calls `returnHover` of the colour engine.
- A category chosen while a booklet is open waits for it (`closeCardBooklets`: about 0.5 s from an open booklet, longer for Enlargements, less by the time the hand has reached the menu). From the click on no card takes the pointer (`data-filter-waits`): a hand that came back would open the booklet again, and the catalogue would wait for good. A dotted card is dots again under its closed booklet by the time it leaves (`beforeSwap`).
- Both cards of a row can have a booklet open, when the hand has just come over. Each goes out in its own copy of the row (`copyOf`), never in the first canvas found.
- Enlargements' flap takes all the room beside its cover, and the canvas ends at the card: on a card the book is out of its way before the flap comes down, and stays there until it stands upright again (`placeGoal`).
- The closed booklet is a hair smaller than its picture (its cover dips into the binding, its edges are soft). The picture gives way by as much while the two change places (`trimPicture`); before, one device pixel of black came and went in one frame.
- On the way home the renderer is asked to keep what the way home shows (`preload`), or it drops the cover the booklet is about to close with.
- One renderer stays warm for as long as there is a catalogue; an article frees both, and the first mouse move after it warms one again.
- What it shows: `preview` in `print-mockup-data.js` (`first`, `version`, `cover`, `back`; since 29 Dec to the back cover, above). Its pages are small copies in `public/assets/booklets/card/`. **After changing a booklet or its `preview`, run `node scripts/make-card-pages.mjs`.** JPEG on purpose: a WebP is decoded again on upload, 10–19 ms a page in the middle of a turn.
- On a card the ink is the artwork's own (`PLAIN`), or the closed booklet would not look like its picture. Enlargements is the exception: there the picture is a picture of the booklet (`preview.cover`).
- Lesson: the renderer's `invalidate` and the end of the frame both asked for the next one; the frames doubled until Safari stood still. One clock, one request: the audit counts them.
- The canvas ends at the row's rules, so two things follow the room a card has (`seat`): the lens (a page standing up stays a tenth below the upper rule) and the light's height (its shadow is gone before the lower one). `audit:print-cards --parts=room` looks at all four edges at four window sizes.
- When it opens: 90 ms after the hand has slowed down on the card (`REST_MS`, `QUICK`: above 700 px/s it is on its way somewhere) and 140 ms after the last scroll. After a project has opened or closed, or a category has changed, the card that has come to lie under a still hand waits until that hand moves or scrolls (`on.still`). With both renderers busy closing, those hurry.
- Rice paper lets through what it touches, so the last hundredth of a page of Enlargements' wrapper coming down is to be seen: it is not cut short (`sheer` in `step`), or the text under it comes in one frame.
- Checks: `audit:print-cards` (ground, hover, end, room, tone, click, pair, undo, dots, category, quiet; `--parts=`, `--engines=`; the parts can run side by side), `audit:print-physics`, `audit:print-mockup`. `AUDIT_PARTS=390` or `rest` runs a part of the last one. Leave its widths to the software renderer: with `AUDIT_GPU=1` 「A turn starts without a pixel changing」 fails by a few levels, on the engine of 20 Dec too, while the real page shows no difference.
- **Open for Red:** OFF SCREEN's bar now shows the brochure's cover, which reads only 「off」; the poster read 「off screen」.

### How a book opens with its drawer (20 Dec)

Red: every drawer has to open at one speed and smoothly. The engine used to start inside the opening: on a machine that had never met its shaders the page froze for 0.5–0.9 s, the stage was empty, then blank pages, then flat pages, then the book faded in.

- **The still.** The drawer opens on a picture of the engine's own first frame, with its shadow: `public/assets/print-stills/<id>-open.webp` and `-folded.webp` (phones), listed in `src/print-stills.js`. `.print-lead-still` in `styles.css` lays it out in page widths round the stage's centre, so it lies where the live book will (within 1–2 device px at every size tried). `printMockupLeadMarkup()` in `main.js` puts it in.
- **Take the stills again** with `node scripts/capture-print-stills.mjs` (dev server up, real GPU) when an artwork, a stock, the light, the camera or an opening spread (`book.start` in `src/project-pages.js`; `leads` in this script has to follow it) changes. A still whose `start` differs from the case's is not shown.
- **Order.** Bar open and idle: the runtime is fetched, the still decoded, the fibre tiles made (`preloadPrintMockup`). Click: the mockup's markup is mounted around the still, without a renderer (`stagePrintMockups`, `options.hold`). Landed: `enhancePrintMockups` calls `start()`. First complete frame: the canvas takes the still's place; the still goes one frame later. The neighbouring pages and the HD pages load 260 ms after that, or when a hand is on the book.
- **Renderer start** (`print-paper-renderer.js`): the four programs are started together and finished when the driver reports them done (`KHR_parallel_shader_compile`), then each pipeline is built on its own with an empty triangle. Nothing is drawn before every page of the spread is loaded. Fibre tiles come from `print-fibre-worker.js`. Chromium uploads pages as ImageBitmaps, Safari as images (each the faster way there). A shader that fails shows up in the first `render()`, which falls back to the flat pages (`flatten()`).
- **The scenes further down** (bus shelter, badges, banners) have their shaders compiled in a context of their own as soon as the drawer has landed (`print-gl-prepare.js`). The shelter uploads one picture a frame.
- **Moved:** the phone's lead height is now in `styles.css`, where the drawer needs it. The lead is no longer centred in its box but at its top.
- **Measured** with shaders never compiled before: no frame over 36 ms while the drawer moves; after landing the longest is about 0.1 s (was 0.5–0.9 s). Scrolling to Hohhot's badges: longest 130 ms (was 386); to the shelter: 62 ms (was 468).

### Folded on a phone, like Paper Mono (13 Dec, about 20:30–22:00 PST)

> The fold itself (cylinder, `foldRadius`, `leafFold`, `uCurl`, the wrap's timing) was replaced on 29 Dec, see above. What still holds: when a stage folds, one right-hand page, the counter, the input.

Red, with a screenshot of Paper Mono's folded magazine: 「我希望在小断点的时候，我的所有brochure也可以是这样，有一个折起来的版本」. Asked how, Red chose "Right pages, like Paper Mono": one right-hand page faces the viewer, the pages before it folded behind it.

**Paper Mono at 375 × 812:**
- One page faces the viewer. The left half is folded behind it in a loose, rounded curl at the spine, about 18 % of the page width at the head and 6 % at the foot, and the curl shows the left page's content.
- The camera stays on that page. A page turned goes out to the left, past the frame, then wraps round behind.

**What changed:**
- **`print-paper-model.js`:**
  - `bookLayout(…, { fold })`: the binding lies flat (no gutter dip). The camera stays on the page (0.5) on every spread except a closed back cover (−0.5).
  - The left stack carries `fold` 1: it curls round the spine from the page's own height (`foldTop`) and on under it. Its radius is `foldRadius(depth)` = 0.075 page widths plus the pages' thickness, so each leaf wrapped round lies outside the others.
  - Turn scenes: a turn on lands its leaf beside the page, level with it, then wraps it round behind (`scene.wrap`). A turn back first brings it round (`scene.unwrap`). The turn onto the back cover unfolds the pages behind early in the turn, and the turn from it folds them late (`stackFoldAt`).
  - `foldPoint` / `fillFold` (the sheet round a cylinder, never stretched), `foldReach`, `stackFoldPose`. `bookCamera({ fold })` frames one page and its curl.
- **Renderer and shaders:**
  - The folded stack is one sheet round the curl: a dynamic buffer, refilled only when the fold moves, and no block of edges.
  - The leaf going round is drawn with `fillFold`.
  - The table shadow has a block for the curl (`uCurl`).
  - The binding's shade (`SpineShade`) follows the valley. There is none on the curl or on the page beside it. It comes in only as a leaf lands flat beside the page and goes as the leaf wraps, so no hand-over steps.
- **`print-mockup.js`:**
  - `foldWanted()`: embedded, on a stage about as tall as it is wide or taller (height ≥ 0.9 × width). A resize across that folds or opens the book on its spread. (Since 29 Dec as a motion, see above.)
  - The wrap (0.42 s) and unwrap (0.36 s) are phases of the turn (`stepFold`), eased from rest to rest. The wrap starts once the landed leaf lies flat.
  - **Input:** a drag turns on, pinned to the hand as before. A leaf let go past upright goes over, because a phone leaves no room to drag far past the spine. The leaf a turn back takes is behind the page, so ←, a click or tap on the curl, or a drag back across the page (left to right) turns back on its own. There is no hover lift on the curl.
  - The counter reads "Page n / N" (the page facing the viewer), or "Wrapper" for the wrapper's inside flap. The fallback shows one page.
- **`print-mockup.css`:** on phones (≤ 640 px) the lead stage is portrait: `--pm-lead-height: min((100vw − gutter − 2 × pad) × 1.25, 100svh − 160px)`.
  - (Since 20 Dec this rule is in `styles.css`.) It belongs there, in the ≤ 640 px `.case-print-lead` rule, so the drawer reserves the height before the engine loads.
  - Until it moves, a phone's lead grows from about 295 to 491 px when the engine's CSS arrives. During the drawer's opening animation that re-targets the animation; on a slow deep link the content below shifts once.

**Measured at 390 × 844:** the stage is 350 × 438. Pitchfork's page is 291 px wide, where an open spread gives each page 156 px. The curl is about 17 px. A step on takes about 1.1 s (turn 0.6–0.7 s, wrap 0.42 s); a step back about 1.05 s.

**Checked:**
- All five brochures fold, OFF SCREEN's film version too, with no console errors.
- Real mouse input at 390 × 844 (Pitchfork): a drag over the spine turns on, a drag back across the page turns back, a click on the curl turns back, a click on the page turns on.
- Frame strips: a turn on and back (Pitchfork), the closing turn and back (Pitchfork 9 ↔ 10), the wrapper's first turn and back (Enlargements 0 ↔ 1).
- At 1440 × 900 the open spread is as before (fold off, gutter shade intact).
- Audits:
  - physics: a new folded-book block. The curl never stretches the sheet, and every wrap and unwrap hands over without a step in four books.
  - render-budget: it caught the fold buffer not being released on destroy; fixed.
  - assets: passes.
  - mockup: 44 checks at each width. The 4 new ones: a narrow, tall stage folds the book on its spread; the wrap and unwrap phases; a wide stage opens it again.

**The curl's shadow, redone (about 22:10–22:40 PST).** Red circled the curl's edge on a folded page: 「同时现在每一个的阴影我感觉你做的都有一些奇怪，我需要你revise每一个的阴影」, then 「不只是这一个项目，包括其他项目都是」.
- **Cause.** The table shadow drew the pages behind as a flat block at the spine: a soft box plus a contact line, as for a page lying on the table. The roll is rounded and stands clear of the table at its edge. So a grey strip about 2.5 px wide ran down the curl, and square grey corners stood out past its rounded head and foot, on every brochure.
- **Now** (`floorFragment` and `render` in the renderer):
  - No contact line runs along the curl.
  - The curl's block of shadow is pulled in under the paper (0.6 of its reach), so only the drop below the foot shows, continuing the page's.
  - The page's own contact line fades in from the fold instead of stopping dead at the spine.
  - A sheet going round (a leaf wrapping or unwrapping, or the pages behind unfolding on the closing turn) casts a page's shadow only while it still lies almost flat (fold < 0.15), and the curl's beyond that. As it folds it goes down behind the page, where its footprint on the table is no longer under it as seen.
- **Checked:**
  - All five folded at 390 px, every corner: no band, no square corners, rounded ends against the bare table.
  - Posed frames through the wrap (fold 0 to 1), the unwrap and the closing turn: no shadow left beside a sheet going round.
  - The open book at 1440 is pixel-identical to before (0 levels).
  - The four print audits pass.

**Open:**
- Move the phone stage height into `styles.css` (above).
- No feel test on a real phone yet. The tuning values are `FOLD_R0` in the model, and `WRAP_SECONDS`, `UNWRAP_SECONDS` and the 0.9 in `foldWanted` in the mockup.
- Paper Mono's curl tapers (wider at the head) and its pages behind fan out above the page's head. Ours is a uniform curl seen from straight above, with the pages behind hidden.
- In solid blacks a toner glint runs along the curl near the spine, where the curl turns towards the light. It is physically right and subtle.

### The rice paper made softer (13 Dec, about 21:45 PST)

Red, on the Enlargements wrapper: 「第一张纸是这个雪的这个就是 rice paper，应该是很柔软的那种纸，它现在目前在这个操作上面有点太硬了，太有韧性了，我希望你能够让它稍微再软一些」, and 「剩余的这个 newsprint 就是报纸的部分，它是不变的」. Done by Claude in the OFF SCREEN mockups side session. Not committed; `docs/` not rebuilt.

- `ricePaper` (`src/print-mockup-data.js`): modulus 1.2 → 0.37, so a bending length of 35 mm instead of 52 (newsprint 68), softness 0.71 → 0.82. New field `drape: 1`.
- `drape` (0..1) is read by `paperMechanics`, `foldTilt` and `leafPose` (`src/print-paper-model.js`). At 0, every other stock is as it was. At 1:
  - the curl is quick and critically damped (ω 13, ζ 1). Before, ζ 0.52 bounced the bend 14 % past its goal: the 「韧性」 Red saw;
  - the bend takes a longer stretch of the sheet (+0.2 page widths). The sheet rolls over in a rounded loop where it is held, instead of rising from the spine as a board;
  - a corner grip droops 35 % more, and a released sheet comes down 20 % slower.
- Lesson: in this model, a shorter bend or a slower curl makes a sheet look stiffer, not softer. The hinge then carries the hand's travel and the whole sheet stands up from the spine. A first try did both and was dropped on its frames.
- Checked:
  - `audit:print-physics` passes;
  - the same real-input gestures, recorded frame-locked at 2× before and after, side by side in `~/Downloads/print-mockup-recordings/rice-paper-softer/`;
  - θ steps and accelerations are smaller than before;
  - release to hand-over: 1.42 → 1.15 s for a full turn, 2.18 → 1.63 s for a lift, sway and let go.
- Second round (about 22:05 PST), Red: 「还要再软一些」. The newsprint is still untouched.
  - modulus 0.37 → 0.18: bending length 27.5 mm, softness 0.87.
  - `drape` is stronger: the bend's extra stretch 0.2 → 0.3 page widths, the corner droop +35 % → +70 %, the release 20 % → 25 % slower.
  - `stepTurn` (`src/print-mockup.js`): the air catches a draping sheet twice as much (the trailing curl in free flight), and a quick pull curls it half as much again.
  - Tried and dropped: letting the bend carry more of the turn (`restingBend` × 1.35). The paper then stretched by up to 6.9 % (`audit:print-physics`, "Paper keeps its dimensions").
  - Checked: the physics audit passes. Recordings side by side with the first round: `米纸-再软-*.mp4` in the same folder. Release to hand-over: 1.25 s for a full turn, 1.78 s for a lift, sway and let go.
- Third round (about 22:30 PST), Red: 「比目前的还需要两倍软即可」. The newsprint is still untouched.
  - modulus 0.18 → 0.09, half the bending stiffness: bending length 22 mm, softness 0.91.
  - `drape` is stronger again:
    - the bend's extra stretch is 0.5 page widths, so the sheet rolls into a broad curve where it is held and its flat part shrinks;
    - the air catches it three times as much;
    - the release is 35 % slower.
  - **Geometry fix in `leafPoint`:** a curl that rolls back over the gutter now hangs from its fold instead of being wrapped round the gutter's curve. The wrap had stretched the paper by up to 15 % in such poses. Every other pose is computed exactly as before; the first try at this fix did change them, and the audit caught a 0.0007 page-width snap at turn ends.
  - **Tried and dropped:** holding a draping sheet in its bend longer (`restingBend` × 1.2 to 1.5). It then leaves the cover all at once, and the shadow hand-over jumps (0.44–0.57 per frame against the audit's 0.3). Every boost failed, so the bend's share of the turn is the one knob not to push.
  - **Checked:** the physics audit passes. Recordings: `米纸-两倍软-*.mp4`. Release to hand-over: 1.47 s for a full turn, 2.07 s for a lift, sway and let go.
  - **Red's commit `516068e` (22:20)** and its `docs/` build hold the second round plus the first try at the geometry fix. Rebuild `docs/` from the working tree to ship the third round.

### The rice paper lifts off a still cover (13 Dec, about 19:05–19:20 PST)

Red, with a screen recording of turning the cover: 「在翻封面在翻页的时候会左右位移以至于我完全看不到cover page cover在上面的那种感觉，因为这个是一个设计点，我希望能够体现出来因此我需要你优化一下」. Red also confirmed Enlargements was printed by laser, as modelled.

**Cause.** The camera re-centred during every cover turn (`turnCenter`, from the closed book's centre 0.5 to the open book's 0). So while the rice paper wrapper lifted, the newsprint cover under it slid sideways, and the sheet never read as lifting off the page it lay on.

**What changed:**
- **`print-paper-model.js`:**
  - `centerFor` keeps the closed-book centre for the spread with a wrapper flap open (spreads 1 and 9 of 10), so a wrapper turns over a still cover. The cover's own turn re-centres the book, as opening a book always did.
  - `scene()` gives a wrapper turn a `centerSpan`: the book may move only late in a turn that lifts the sheet off its cover ([0.55, 0.95] of the turn), and only early in one that lays it down ([0.05, 0.45]). `turnCenter` reads it; other turns keep [0.12, 0.88].
- **`print-mockup.js`:** `centerOf(spread)` fits the centre to the stage. Where the stage is too narrow for the open flap beside the still cover, the book moves over just enough (bisection on the camera's projection). Both the camera at rest and the turn scenes use it, so pointer pinning stays exact.

**Measured** (the spine's screen x while the wrapper turns, 0 to 3.1 rad):
- **1920 × 1080:** constant (603 px), with no move at all.
- **1512 × 949 (Red's laptop):** still at 440 px until about 1.8 rad (100°), then 82 px by the landing.
- **1440 × 900:** 65 px, also after 100°.
- **390 × 844:** 62 px, also after 100°.
- The open flap's outer edge lands inside the stage at every size.

**Also checked:**
- A recorded drag at 1512 × 949: open the wrapper, open the cover, close the cover, close the wrapper. All four turn and the book ends closed.
- Physics audit: new checks for the still cover, the spans, and unwrapped books unchanged.
- The mockup and render-budget audits are re-run below.

### Enlargements: the newsprint redone, and a rice paper wrapper over its newsprint cover (13 Dec, about 18:10–19:00 PST)

Red, with a screenshot of the built drawer (4178): 「同时这个news print的材质我哦觉得不对，我需要你给我大范围的research一下并且优化 / 2.第一页用的是rice paper，你可以去搜索我之前的 type 3文件夹中这个项目最后一周的deliverable，就是cover分成两个部分，一个部分是只有highlight quote 和title，另一部分是被挖掉之后剩余的quote的部分+正文的内容，第一个部分用的是rice paper因为有半透明的那种纹理，第二个部分用的是news print，因此我需要你优化一下」. Done by Claude in the "Mockup shadow" side session, with two research agents. Not committed; `docs/` not rebuilt, so 4178 still shows the earlier newsprint.

**Why the newsprint looked wrong:**
- **Colour.** It was cream (about L* 89, b* +8), the colour of card. Newsprint is a warm light grey.
- **Texture.** The tile's relief peaked at 1–2 mm. Up close it read as hammered watercolour paper or stucco; at 1× the page looked like flat beige card.
- **No show-through.** The cover leaf's show-through was cut to a fifth, and inside pages had 0.07. Show-through is newsprint's best-known trait.
- **Snow.** The pits scattered white dots over dark photographs.

**Research.** Sources are in the shared notes file `paper-newsprint-rice.md`; the findings are in `reference/print-mockup-research.md` §4.
- **Newsprint colour.** ISO 12647-3:2013 puts newsprint white at L* 85, a* 1, b* 5 on white backing (#D9D3CB). Retailers describe drawing pads as natural, neutral or light grey.
- **Newsprint sheet:**
  - 45–48 gsm sheets are 65–85 µm, PPS 2.9–5.3 µm, opacity 92–97 %;
  - the rough grade is uncalendered and bulkier;
  - TMP flocs are about 3 mm;
  - the reverse shows about ΔL* −3 behind a solid.
- **Printing on newsprint:**
  - laser toner lies on top, glossier than the sheet, misses hollows, and leaves thin sheets wavy;
  - inkjet strikes through, feathers and cockles.
- **Rice paper.** What US art stores sell as rice paper is kozo, never rice. A 12 × 18 in sheet most likely came from Richeson's or Yasutomo's rice paper pad: 44–45 gsm, natural colour, translucent.
  - About 50 % opaque (Kubelka–Munk, fitted to measured kozo and gampi tissue).
  - Laid on printed text, it keeps about 40 % of the text's contrast.
  - Lifted, the page blurs out within 1–3 mm.

**The cover, from the final PDF in Red's Type 3 folder.**
- Spread 1 is the rice paper layer: the title, the subtitle, the lifted italic phrases and the credit.
- Spread 2 is the newsprint base: the body text, with dotted gaps where the phrases were.
- The two register exactly. The old page set merged them into one image per cover (`enlargements-01/16.jpg`), which still serves the card, the plates and the flat fallback.

**What changed:**
- **`print-mockup-data.js`:**
  - Enlargements has a `wrapper`: the rice paper's two printed faces (`enlargements-wrap-front/back.jpg` + hd), with the old composites as `fallback`.
  - Its pages 1 and 16 are now the newsprint cover alone (`enlargements-c1/c4.jpg` + hd).
  - `newsprintRough` retuned, with the reasons in its comment: L* 86 a* 0.6 b* 5.5 (#DCD6CD), grain 0.5, show-through 0.09, `toner` with a faint sheen, spread 0.6, pits 0.04, 98 µm, modulus 2.4 (bending length 68 mm), `cockle` 0.35, a rougher back.
  - New `ricePaper` stock: 45 gsm, 95 µm, `seeThrough` 0.27 (its `tint` is its own colour over black), `transmit` 0.6, show-through 0.42 (its print shows mirrored on its back), fibre "rice", toner. Limp: bending length 52 mm (35 mm and `drape` since 21:45, see "The rice paper made softer").
- **`print-paper-model.js`:**
  - `wrapperFaces` adds a leaf at each end of the book: printed outside, blank inside.
  - `bookLayout` bends and stacks a leaf whose faces carry `page.paper` as that stock.
  - A wrapped book has no heavier cover (`isCover` is false).
- **`print-mockup.js`:**
  - **Folios:** they count only the booklet: Cover, Page 1, Pages 2–3 … Page 16, Back cover, all "/ 16". (Since 29 Dec the numbers it prints, see above.)
  - **Sheet view:** it skips the blank insides.
  - **Flat fallback:** it uses `page.fallback`.
  - **`withReverse`:** it adds `under`, the next page of a stack, beneath a see-through top sheet.
- **`print-paper-renderer.js`:**
  - **Per-face stock:** `paperCommon(own)` and `side(verso, own)`.
  - **Stacks:** a stack with `under` draws that page first, then the sheet over it.
  - **Turning see-through leaf:**
    - shows the page under it only where it still lies on it (`uRest`);
    - only on a side of the spine that has pages (`uUnder`), never whatever lies behind the canvas, such as the header;
    - casts a paler shadow.
  - **Blank faces:** they count as loaded.
  - **Tiles:** a new `rice` fibre tile (cloudy kozo with long wandering strands); the groundwood tile rewritten as a fine felt with flocs of about 3 mm, rare specks and shives, and shallower hollows.
- **`print-paper-shaders.js`:**
  - **See-through branch:** premultiplied, with alpha the share of the page under it that the sheet hides. The sheet's own colour is pushed past the physical cancellation so strands and clouds stay visible over a light page.
  - **Cockle:** a gentle wave fixed to the page.
- **`type3-cases.js`:**
  - The drawer opens on spread 2 (Pages 2–3, the same spread as before; the wrapper added one).
  - The Cover point and the plates' note now say rice paper over newsprint, in English and Chinese (宣纸, 新闻纸).
- **Audits:**
  - physics: the rice tile, the wrapper's faces, no heavier cover, the wrapper limper than the newsprint;
  - assets: the wrapper's faces and fallbacks.

**Verified:**
- All four print audits pass: physics; assets (85 JPEGs); render budget; and mockup (124 PASS, exit 0).
- Enlargements drawer, checked at 1440 × 900 (1× and 2×) and at 390 × 844 (3×):
  - no console errors, and the counter labels are right;
  - the wrapper and a newsprint leaf turn correctly;
  - sheet view works.
- Pitchfork, OFF SCREEN and Hohhot are unchanged.
- Shots: `paper-newsprint-rice-shots/` in the shared notes folder.

**Open:**
- ~~**How Enlargements was printed.**~~ Red confirmed laser (13 Dec), as modelled.
- **The rice paper product is inferred.** If Red names it, adjust `gsm`, `caliper` and `tint`.
- **The see-through blend is done in sRGB.** It is calibrated to the Kubelka–Munk result at paper white and at black text, and a lifted sheet fades the page rather than blurring it.
- **Whether the drawer should open on the cover now.**

### Pages turn while zoomed (13 Dec, about 18:00 PST)

Red: 「目前我放大之后没办法正常操作和翻页，我希望你确保mockup 在放大之后就能翻页」. Done in `print-mockup.js` by Claude in the same side session; `docs/` rebuilt.

**How input works while zoomed:**
- **Turning, as at 1×:** hold any point of a page and drag, click it, or press ← →. The hover corner lift works too. A turn keeps the magnification, so the next spread lands under the same loupe. The caption arrows no longer zoom out.
- **Moving the view:** a scroll or a trackpad swipe (it carries on into the page at the book's edge), ↑ ↓, a drag that starts beside the book or on a single sheet, or a drag that cannot turn a page (the last page).
- **Touch:** a finger first moves 10 px and the direction is then judged. Across, it turns; up or down, it moves the view (zoomed) or scrolls the page (at 1×, where the browser takes it). Two fingers pinch and move the view. A tap turns.
- **Fling:** judged on the screen. Zoomed, the same fling moves the page less, so its angular speed counts `zoom.s` times more in `release`. At 1× nothing changes.
- **Zooming out:** Escape, `0`, `−`, a pinch or Ctrl/⌘-scroll. A double click no longer zooms out, because a click now turns the page.

**Verified (Chromium, real input):**
- **Desktop at 1.93×:** a drag turns, a click turns, ← turns back, the zoom is kept, ↓ and the wheel move the view, a drag beside the book (at 1.25×) moves it, and Escape zooms out with the drawer still open.
- **Phone at 2.4×:** a fling across turns with the zoom kept, a finger drawn down moves the view, and a tap turns.
- **Phone at 1×:** a vertical swipe still scrolls the page, and a horizontal one turns.
- **Audits:** physics (release motion at 30–144 Hz) and mockup pass.

### OFF SCREEN on red PET film with UV silver (13 Dec, evening)

Red: 「之前的Idea是用红色的胶片底片作为基本材质，然后在用UV银色作为印刷（类似于金属的质感）我需要你research这个version然后给我把它做在mock up里」. Done by Claude in a side session of the engine session; not committed.

**The idea on record** (the OFF SCREEN project's own docs, outside this repo): a silver-on-red-PET print test of 26 Oct and a UV-silver simulation of 2 Nov. The 26 Oct mapping onto one silver on red film is:
- Exit Red is the bare film;
- the light silver prints silver;
- dark type is knocked out, so it reads red;
- pictures are silver where light and bare film where dark.

The 12 Dec two-ink research names its "light grey + red pictures" candidate as the only one a real metallic silver can print. Its grey ink is the sheet's silver itself. The film pages are built from that candidate.

**Materials, from sources:**
- A metallic ink looks like a mirror when it is printed on the reverse of a transparent film and seen through it.
- Red PET and polyester gels pass about 12–25 % of visible light, nearly all of it red.
- A white underlay under silver kills the shine.

**What changed:**
- **Pages.** `public/assets/booklets/offscreen-film-01..12.jpg` (1048 × 2096) and `hd/offscreen-film-01..12.jpg` (1536 × 3072), 6.4 MB + 9.1 MB.
  - Each is a flat preview, film red to silver grey.
  - The silver coverage is grey × (1 − red), decomposed per pixel from the candidate's CMYK. The two-ink model fits the file within 0.009. Rendering is at 2× without anti-aliasing, then box-filtered, so edges between red and silver get their true coverage.
  - Builder and exact source paths: `~/Downloads/print-mockup-film/README.md`.
- **`print-mockup-data.js`:**
  - A `redPetSilver` stock: `film: true`; tint = one pass through the film (about Exit Red twice over white); 100 µm, 139 gsm, modulus 4.6, no grain.
  - `publication.versions` on OFF SCREEN: `paper`, and `film` with its own pages and that stock.
  - `defaultVersion: "film"` (Red, 13 Dec: 「我希望这个默认是Red Film」): the drawer opens on the film and its stock; Paper is one click away. `print-mockup.js` starts on `publication.defaultVersion` (else the first version), with that version's stock, and marks its button pressed. Checked on 5173 and on the rebuilt 4178.
- **`print-paper-shaders.js`, `filmShade`** (only with `uFilm` 1; paper stocks are untouched):
  - **Silver on top:** a satin metal (63 %, roughness about 0.32) mirroring a studio (a dim room brighter to the ceiling, the key's softbox as a broad patch). A flat sheet takes a soft gradient, and a curving leaf sweeps the highlight.
  - **Bare film:** a glass-smooth PET surface (6 %) with a sharp glint.
  - **Through the film:** the other half of the French-folded sheet, mirrored. Its silver faces away, so it reads as a reverse-printed mirror, twice filtered red. Under that, the rest of the book, deeper red.
  - **A leaf lit from behind** glows red.
  - The renderer passes `Film` from `stock.film`.
- **`print-mockup.js`:**
  - **Caption:** "Paper / Red film" in the embed caption and the studio head.
  - **Switching:** `setVariant` waits until the new spread's pages are uploaded, then swaps pages and stock in one frame, as Book / Sheet do. A check after each render catches a page uploaded late in a frame.
  - **Config and state:** `getConfig().variant` carries the version to the studio and to presets. `getState().variant` exposes it.
  - **Stock list:** it offers film stocks only with film pages, and paper stocks only with paper pages; a preset that mixes them is corrected.
- **`print-mockup.css`:** `.pm-versions`. Caption actions now wrap as whole buttons, so "Paper & light ↗" is no longer broken word by word at 390 and 320.
- **`scripts/audit-print-assets.mjs`:** checks every version's pages like the publication's, plus the page count, that the stock exists, and that a film stock has its own pages.

**Verified (dev server, Chromium):**
- **All four audits pass:**
  - physics, which now includes the film stock: 810,000 poses;
  - render budget;
  - assets: 83 JPEGs and 81 detail JPEGs;
  - mockup: 40 checks × 3 widths, plus fallback, reduced motion, focus and chrome.
- **Film hand-over:** 0 of 8,066,880 pixels change at the start and at the landing of a turn.
- **Studio:** it opens in the version the drawer shows, its stock list holds only the film stock, and switching back to paper restores the inkjet matte stock and all 8 paper stocks.
- No console errors at 1440 × 900 (2×) or on a phone (390 × 844).
- **Images:** `~/Downloads/print-mockup-film/offscreen-red-film-silver.jpg`.

**Not done or not verified:**
- A lifted leaf is opaque: through it you see its own other half, not the pages under it.
- The film's shadow on the table is grey, not red-tinted.
- No Safari, and no hand test.
- The metal is a picture of a satin UV silver, not a measured ink.

**Red's "remove the black" request (13 Dec).** The site's OFF SCREEN already shows the two-ink final of 12 Dec (charcoal ink, red shadows: no black ink) everywhere: the mockup pages, the poster image and the page plates, in `public/` and in `docs/` alike. The darkest tone measures RGB about (60, 1, 0), the red shadow, not black. Comparison: `~/Downloads/print-mockup-film/offscreen-site-is-two-ink-final.jpg`.

### Zoom runs out over the page (13 Dec, finished about 16:30 PST)

Red (13 Dec): 「继续当前的工作的同时，我还需要你在我放大的时候我希望你也能够像是翻页时那样behave，就是放大的部分可以bleed out」「而不是都想截图那样有一个隐形的边框围住它」. Red's screenshot: Enlargements at about 1440 wide, zoomed, the page cut hard at the stage's top and left edges. That was the zoom clip from `adef70e`. Done by Claude in a side session of the engine session; not committed.

**What changed:**
- **`print-mockup.js`, the loupe window.** In a drawer (`options.lift`), the zoom clip is gone. While zoomed, the lifted canvas covers the window, plus `LOUPE_SCROLL_ROOM` (35% of the window's height) above and below, so the enlarged book runs out over the drawer copy, its title bar and the site header (`loupeWanted`, `loupeLayout`).
  - **Where it stops:** never past the end of the page (the canvas would lengthen it), and never past the farthest the book can reach at 3×. The stage need not be inside it, so a page scrolled far from the book keeps a window-sized canvas instead of growing to the stage.
  - **Scrolling:** the canvas stays in document coordinates, so it moves with the page on the compositor. When less than 40% of the scroll room is left, the next frame lays it out again (`loupeShort`, also checked from the scroll listener). Rendering continues while the loupe is on even if the stage itself has left the viewport.
  - **No step:** the loupe turns on at the first zoomed frame and off at the last one, while the whole book is inside both windows. Lifted canvases now sit on the device pixel grid (`layoutCanvas` and `offGrid`, re-checked when the drawer settles), so the two windows sample the book at the same phase. Measured on Enlargements at 2×, switching the window changes pixels by a mean of 1.05 levels, the same as a 0.0005× zoom step without a switch (1.04), and 0 pixels outside the stage. Before the grid fix the switch measured 1.63.
  - **Studio:** it keeps the old clip to its stage, because there the stage is a visible backdrop with the controls around it. The grid snap is also off in the studio; it moved a coincident-edge tie in the mockup audit's 320 px run by one level.
- **Input on the bled-out book.** `.pm-lift-hit` is a surface in the lift layer, clipped to the book's projected outline (`outlineLiftHit`). It takes the same pointer, wheel and gesture handlers as `.pm-hit`, but only while zoomed. Where the book has run out, a drag turns the page (since 13 Dec, above; it panned before), a wheel pans, and a pinch zooms; beside the book, input reaches the page.
  - A click there stops at the surface: the document's click handler would otherwise read it as a click outside the drawer and close the drawer.
  - `mousedown` is prevented there, so focus stays on the stage and the keys keep working.
  - While the loupe is on, Escape anywhere zooms out first (a capture listener on `window`), so it never closes the drawer under the enlarged book.
  - On touch, a one-finger drag past the book's vertical edge scrolls the page by what the edge held back (`panRest`). A book that fills a phone screen never traps the scroll.
- **Life cycle.** In a drawer, zooming starts only on a lifted, settled book (`canZoom`); zooming out is always allowed. When the drawer starts to close while zoomed, the zoom eases out as the lift sinks. A window that changes size during a wipe keeps the band hidden under the chrome on the same line of the page. `findChrome` looks through the lift layer (`elementsFromPoint`).
- **`print-paper-model.js`:** `framebufferBudget(quality, loupe)`. The loupe has its own budget, because a 2560 × 1440 window at 2× is 14.7 MP. Auto 18 MP, high 24 MP, economy 4 MP; at rest the budgets are unchanged. `fitLoupe` keeps the visible window and gives way on the scroll room. `framebufferSize` takes the loupe flag, and the renderer passes `frame.loupe`.
- **`print-mockup.css`:** `.pm-lift-hit` (no input and zero size at 1×; `pointer-events: auto`, `touch-action: none` and grab while zoomed).
- **Layering is unchanged:** the surface is inside `.pm-lift` (z 21), under the drawer section rail (24), the lightbox, page transitions and the cursor.

**Verified (dev server, Chromium; scripts in this session's scratchpad):**
- **All four print audits pass:** physics, render budget, assets (69 detail JPEGs), and mockup (40 checks at 1440, 390 and 320, plus fallback, reduced motion, focus and chrome).
- **All five drawers at 1440 × 900 (2×), real input:**
  - a Ctrl+wheel pinch to 2.69× covers the window (canvas 2880 × 3060, 2×);
  - a drag on the book above the stage pans, and the drawer stays open;
  - a wheel pans;
  - `=` reaches 3×;
  - Escape zooms out and leaves the drawer open, and the canvas returns to its resting size;
  - a click at 1× still turns;
  - no console errors.
- **Scrolling while zoomed** (40 wheel notches, 120 trackpad-size deltas, a fling), at 1440 × 900 and at 2560 × 1440:
  - at every scroll event, 0 px of the visible book fell outside the canvas;
  - the canvas stayed at 2× (2560: 5120 × 3499);
  - 2 to 6 re-layouts over about 4000 px of scrolling.
- **Closing the drawer while zoomed:** the zoom eases from 2× to 1.02× during the sink, the closing edge cuts the canvas, the lift layer is removed, and there are no errors.
- **Phone (390 × 844, 3×, CDP touch):**
  - pinch out to 3× covers the screen;
  - a one-finger drag on the book above the stage pans without scrolling;
  - dragging on past the edge scrolls the page 259 px with the finger;
  - pinch in returns to 1×, and a tap turns.
- **Cost:** GPU-synced frame time while panning, 3.1–3.5 ms at 1440 (8.8 MP) and 3.2–3.5 ms at 2560 (17.9 MP), against 2.8–3.7 ms at rest.
- **Before and after images:** `~/Downloads/print-mockup-zoom-bleed/zoom-bleed-before-after.jpg`.

**Not verified:** Safari (gesture events and layer snapping) and a real trackpad or phone by hand.

### Zoom and sharpness (12 Dec, about 22:50–23:45 PST)

Red: 「然后从交互上，我希望能改进比如说如果用户的鼠标在上面的话可以对其进行放大和缩小（包括mac的时触控板的放大和缩小。以及我希望你保证high resolution，目前很多mockup的 resolution比较模糊」. Done by Claude in a side session of the engine session. Committed by Red as `adef70e` ("1", 23:42, together with other sessions' work; not pushed). `docs/` is not rebuilt.

**Why the books looked soft (measured at 2× DPR):**
1. **A 1× fallback at some window widths.** `fitOverscan` sized the canvas to exactly the 10 MP budget. Rounding to whole device pixels then pushed it a few pixels over, and `framebufferSize` fell to 1×. A 2048 px window rendered at 1977×1265 and was stretched to 2×; 1440, 1728 and 2560 happened to land just under the budget.
2. **Page images smaller than the page on screen.** A drawer page is up to 560 CSS px wide (1120 device px). Pitchfork's pages are halves of 1700 px spreads, so 850 px.
3. **Trilinear filtering.** At a slight minification (a 1700 px page drawn at 1300 px), about a third of the half-size mip was blended in.

**What changed:**
- **`print-paper-model.js`:**
  - `framebufferSize` allows 1% over the budget before it drops scale, and `fitOverscan` aims at 99.5% of it. Every window from 1440 to 2560 now renders at 2×.
  - `bookCamera({ zoom })`: a 2D magnification `{ s, x, y }` applied to `stageViewProjection`. It is a loupe, not a camera move, so light and sheen stay put, and rays, hits and `test.project` follow it.
- **`print-mockup.js`, the zoom (up to 3×, about the point under the pointer):**
  - **Input:** Ctrl/⌘ + wheel (which is what a trackpad pinch sends in Chrome, Firefox and Edge; a mouse wheel step animates), Safari's `gesture*` events, two-finger pinch on touch, `+` `−` `0`. Escape (without also closing the drawer or the studio, checked in both) or a double click zooms back out, and just above 1× after a gesture settles to 1×.
  - **While zoomed:** a drag, a plain scroll or the arrow keys move the view instead of turning pages. A scroll that reaches the book's edge goes on to scroll the page, and the caption arrows zoom out and turn. *Changed on 13 Dec (see "Pages turn while zoomed" below).*
  - **Clip:** between 1× and 1.12× the canvas closes in on the stage (`clipLift`, combined with the lift's own clip), so the enlarged book never covers the drawer copy or the headers. *Replaced in drawers on 13 Dec by the loupe window (above); the studio keeps it.*
  - **Elsewhere:** `.pm-hit[data-zoomed]` sets `touch-action: none` and the grab cursor. `getState().zoom` and `test.zoom()` / `test.zoomAt()` expose it. The caption help says "Pinch or Ctrl/⌘-scroll to zoom." The controller passes `frame.detail = { zoomed, pagePixels }`.
- **`print-paper-renderer.js`, detail textures:**
  - `page.hd` is a sharper copy of a page image. It is loaded only for the faces on screen (never the show-through reverses), while zoomed past 1.02× or where a page is drawn more than 5% larger than its base texture.
  - Memory: at most 4 at a time (2 on a coarse pointer), each up to 48 MiB with mips, separate from the 112 MiB page budget. The least recently wanted goes first.
  - The base texture stays underneath until the detail is ready, and the rule of one upload per frame holds.
  - Stats: `detailTextures`, `detailBytes` and `detailPending`.
- **`print-paper-shaders.js`:** artwork lookups carry a −0.35 LOD bias. *Replaced on 29 Dec ("A fine grid turns without moiré" above): it was what made fine grids beat.*
- **`print-mockup-data.js`:** every page has `hd: assets/booklets/hd/<book>-NN.jpg`, except Pitchfork's covers, whose originals are smaller than the site's.
- **`public/assets/booklets/hd/`:** 69 JPEGs, 41 MB, each with the same framing as its base image.
  - **Pitchfork:** the original spread exports (up to 3400 × 2200), checked as the same edit as the site's spreads.
  - **Untitled Sans:** rendered from the colour-fixed final PDF at 3072 px and colour-matched to the base images. *Replaced on 22 Dec, base and detail together ("Untitled Sans pages" below).*
  - **Type 3:** rendered from the same PDFs at 3072 px.
  - The exact source paths and the build script are outside the repo, in `~/Downloads/print-mockup-hd/README.md`.
- **`scripts/audit-print-assets.mjs`:** also checks every detail image: same framing (within 0.5%), larger, and at most 4096 px.

**Verified (dev server, Chromium):**
- All four print audits pass, including 69 detail JPEGs.
- **Real input at 1440 × 900 (2×):**
  - a Ctrl+wheel pinch reaches 1.93×, and the point under the cursor moves under 1 px;
  - a drag pans without turning;
  - a plain scroll pans to the edge, then scrolls the page;
  - a Ctrl+wheel step animates to 2.94×;
  - `0`, `=` and a double click work, and a click at 1× still turns;
  - no console errors.
- **Phone (390 × 844, 3×, CDP multi-touch):** pinch out to 3×; a one-finger drag pans without scrolling the page; pinch in settles at 1×; a tap turns.
- **All five drawers at 2.5×:** detail loads (33–74 MB) with no errors. At rest at 1440, only Pitchfork loads detail.
- **A 2048 window, before and after:** before, backing 1977 × 1265 (1×); after, 3951 × 2518 with Pitchfork's detail spread. The type is visibly sharper.

**Not verified:**
- Safari's gesture events: there is no WebKit here.
- A real trackpad, mouse and phone, by hand.
- Very wide studio windows.

### Laser bond surface: option A applied (12 Dec, about 22:20–22:45 PST; A applied about 23:40)

Red asked what the laser-printed brochures' surface looks like now, and for ways to improve it. Renders of Pitchfork found two things:
- **At rest, laser bond reads as uncoated** with a cooler white and a deeper black. Toner shows only near the mirror angle.
- **Where it shows, the sheen is wrong.** The toner gloss carries the pulp tile's millimetre-scale normals, so black areas and dark photos look like canvas or a hammered sheet. It is visible at rest in the band where a right-hand page curves up into the gutter.

Options, prototyped by swapping the shader in a test browser only:
- **A.** The toner film levels the fibre in the specular (recommended; fixes the gutter band).
- **B.** A soft room reflection in the toner film. 0.06–0.12 lifts a rich black from about 42 to 46–50 of 255.
- **C.** Toner cracking along the spine fold. The prototype's dashes are too regular, and it depends on whether the real copies cracked.
- **D.** A shallower black (`inkBlack` 0.01 → 0.022).
- **E.** Toner relief at edges, and halftone screens. Both are invisible at drawer scale, so not recommended without a loupe. The zoom now provides one, so E could be revisited.

Prototype code and comparison boards are in `~/Downloads/print-mockup-laser-surface/`.

**Red picked A** (「Apply A」). Applied in `print-paper-shaders.js`:
- On a toner stock, `level = 1 − 0.85 · uToner · film` scales the fibre's slope and its Toksvig roughness term.
- The formation adds a soft gloss mottle to the roughness under the film: `+ uToner · film · (fibre.a − 0.5) · 0.22`.

**Checks:**
- With `uToner` 0 every term is exactly as before. Enlargements, OFF SCREEN and Hohhot render pixel-identical with and without A at rest, at the mirror angle and on a curled leaf.
- Pitchfork and Untitled Sans change as in the prototype: the gutter band at rest is a clean satin highlight, and dark areas at the mirror angle no longer read as canvas.
- All four print audits pass.
- Board: `~/Downloads/print-mockup-laser-surface/option-A-applied.jpg`.

B to E are not applied.

### Rough newsprint and inkjet matte, the stocks of Enlargements and OFF SCREEN (12 Dec, about 20:50–21:30 PST)

> For Enlargements this is superseded by the 13 Dec section above: the newsprint's colour, tile and printing changed, and its covers are now two sheets. The inkjet matte and the French fold below still hold.

Red, with a screenshot of Jerry's Artarama's listing for **Strathmore 300 Series Newsprint Pad, Rough, 18 × 24 in, 50 sheets** (item 47724): 「另外几个对话正在研究不同纸张类型的质感和纹理，我需要你也研究both 图1中这个材质的 news print 纸张的质感，把它用在我type 3 的第一个项目里 / 然后第二个是regular ink jet matt paper」. Type 3's first project is Enlargements and its second is OFF SCREEN, in `type3Projects` order. Done by Claude in the "Mockup shadow" side session.

What the sources give:
- **Strathmore 300 Newsprint, Rough** (Jerry's, Blick and Utrecht listings):
  - 32 lb (52 g/m²), rough surface, natural tone;
  - for charcoal, graphite, coloured pencil and sketching stick: an economical paper for practice and preliminary drawing.
  - Newsprint is groundwood, so it is acidic and yellows. On a rough grade, dry media catch only the high points of the fibre.
- **Newsprint mill sheets, 45 gsm:**
  - ISO brightness 57–58 % (improved grades 65–68 %);
  - opacity 92–94 %;
  - PPS roughness 2.5–4.5 µm, calendered;
  - density 600–830 kg/m³.
  - Strathmore's rough grade is left uncalendered, so it is rougher and bulkier.
- **A macro photograph of plain newsprint:** a warm light grey, a dense crinkle of short fibre bundles and occasional dark specks.
- **Epson Presentation Paper Matte**, the regular matte inkjet sheet (Epson spec pages):
  - 27 lb / 102 g/m², 4.9 mil (124 µm);
  - ISO brightness 90, opacity 90 %;
  - "bright white coated paper" with a smooth matte finish.
  - Its heavier sibling, Premium Presentation Matte, is 165 g/m², 9 mil, brightness 97 and opacity 94 %.
- **Matte inkjet coatings** are microporous silica (particles of 1–10 µm). SEM images of coated and uncoated sheets show the coating hiding the fibre.
- **How OFF SCREEN was printed** (`type3-HANDOFF.md`): each leaf is one 11 × 11 in sheet, printed on one side and French-folded at the fore-edge.
- **Not on record:**
  - the weight of matte paper Red used (the regular 102 g/m² is assumed);
  - Strathmore's caliper, brightness and opacity.

What changed:
- **`print-mockup-data.js`:**
  - **`newsprintRough`, "Newsprint rough 52 gsm":**
    - tint 0.898/0.875/0.824 (about L* 88, b* +7); grain 0.8; roughness 0.93; ink gloss 0.02; show-through 0.07;
    - caliper 86 µm, 52 gsm, modulus 2.8 GPa, curl 0.55: bending length 63 mm, the same as newsprint;
    - ink black 0.07; ink saturation 0.78;
    - `fibre: "groundwood"`, `formation: 0.35`;
    - three new optional fields: `flecks: 0.7`, `pits: 0.15`, `spread: 0.5`.
  - **`inkjetMatte`, "Inkjet matte 102 gsm":**
    - tint 0.96/0.964/0.985 (bright, faintly cool); grain 0.1; roughness 0.84; ink gloss 0.03; show-through 0.05;
    - caliper 124 µm, 102 gsm, modulus 4.6 GPa: bending length 90 mm;
    - ink black 0.024 (Dmax about 1.6); ink saturation 0.97; the pulp fibre.
  - **Publications:** Enlargements uses `newsprintRough`. OFF SCREEN uses `inkjetMatte` with `plies: 2`.
  - The generic `newsprint` stock is unchanged, because the fixture uses it.
- **`print-paper-renderer.js`:**
  - New fibre recipe `groundwood` (`makeGroundwoodFibre`): 512 px, 2.1 tiles per page width, so 5 texels per mm. Its layers are formation and tooth noise, short curving fibre fragments, sparse shives (raised and slightly darker) and specks.
  - It also returns a marks tile: R is speck darkness, G the deepest 1.2–5 % of the tooth. The marks are bound to unit 4 (`uMarks`), because unit 3 holds the shadow mask.
  - `fibreTexture` uploads `{ fibre, marks }` recipes.
  - `fibreTexture` now activates unit 2 (the fibre's own unit) before it creates a texture. **Before:** the first frame that used a new fibre drew one paper surface with the fibre texture standing in for the shadow mask on unit 3.
- **`print-paper-shaders.js`:** new `uFlecks`, `uPits`, `uSpread` and `uMarks`. All three effects are exactly 0 on the other stocks.
  - **Pits:** a solid shows bare paper in the deepest pits (`reach`), and ink and film coverage drop there.
  - **Flecks:** darken the sheet, brown-grey, wherever nothing covers it.
  - **Spread:** dot gain: tints print darker, +6 % at a 50 % tint for spread 0.5.
- **`print-paper-model.js` and `print-mockup.js`:** `publication.plies`, for a French fold.
  - A leaf is plies × the caliper thick and plies × the weight.
  - Its plies are locked together only at the fold and the binding. So its stiffness is taken as plies² × one ply (modulus ÷ plies), between loose plies (×2) and one bonded sheet (×8).
  - Show-through and back light are ×0.06, because the reverse print is on the other ply.
  - OFF SCREEN's leaves bend at 113 mm, against 90 mm for a single sheet.
- **`audit-print-physics.mjs`:**
  - groundwood is deterministic;
  - its pits cover 1–6 % and its specks are rare;
  - a French-folded leaf is two plies thick and bends between loose and bonded.

What it looks like, in the real drawers at 1440 × 900 (2× and 1×) and 390 × 844 at 3×:
- **Enlargements:**
  - a warm grey sheet;
  - type a soft greyish black, a little heavier (dot gain); at 1× it is as sharp as on the old stock;
  - the fibre crinkle shows at the default light and strongly under a low raking light;
  - dark photographs carry a faint grain where ink skipped the deepest pits.
- **OFF SCREEN:**
  - flat, smooth and bright;
  - the red flood deeper and cleaner than on uncoated;
  - no tooth, even under a raking light;
  - nothing shows through on a turning leaf;
  - the leaves swing stiffly, as a folded sheet does.

Tuned on the way:
- The first pits (45 %, over the lowest 9 %) read as white snow in dark photographs. They are now 15 %, over the lowest 1.2–5 %.
- A mip-level bias for ink spread blurred type at 1×, so I dropped it. Real ink spread is about 0.1 mm, under a texel.

Verified:
- **All four audits pass:**
  - `audit-print-physics`, now with the new stocks and plies;
  - `audit-print-render-budget`;
  - `audit-print-assets`;
  - `audit-print-mockup` (40 checks, WebGL unavailable, reduced motion, focus, chrome).
- Both drawers load on WebGL with no console errors.
- **Cost:** the groundwood tile takes about 70 ms in Chromium (kozo 63 ms), once, on the first render of a book that uses it.

Open:
- **Fibre scale.** It is set per page width, not per millimetre. On the 139.7 mm pages of OFF SCREEN and Hohhot, a tile's texels are 1.55× finer than on a 216 mm page. That doesn't matter for the coated sheet, but it shrinks the washi's kozo strands if Hohhot ever uses it.
- **Enlargements covers.** The real covers are a vellum sheet over the solid sheet; in the mockup they are newsprint too.

### Colour laser bond, now the stock of Pitchfork and Untitled Sans (12 Dec, about 20:55–21:00 PST)

Red: the washi is fine as its own stock, but Untitled Sans was not printed on it. Both booklets were printed on a regular colour laser on bond with a slight sheen, every black as rich black: 「我需要你给我去研究 regular color laser，并且所有打印的黑色用的都是rich black的情况下的bond 纸（稍微有一点点glossy）的那种质感，然后给他aply到untitled sans + Pitchfork magazine上」.

What the sources give:
- Dry-toner (electrophotographic) prints carry a slight relief from the toner build-up, seen as differential gloss: fused toner is glossy, plain paper matte, and the contrast is stronger on uncoated stock (RIT DP3 glossary; Xerox patents). Gloss rises with the toner laid down and the fusing.
- Printer drivers: a CMYK-built black prints shinier than K-only black (Oki's "Glossy" black finish), and improves dark gradation (Canon). Kyocera's rich black is 100 K with 50 C.
- The usual premium colour-laser bond: 28 lb / 105 gsm. Hammermill Premium Color Copy lists 100 brightness, 94 opacity, 4.7 mil (119 µm) caliper and "40" smoothness, with an ultra-smooth finish; HP Premium28 lists CIE whiteness 163 (optically brightened, so a cool white).
- The weight Red actually used is not on record; 28 lb is the assumption.

What changed:
- `print-mockup-data.js`: stock `laserBond`, "Color laser bond 105 gsm": tint 0.975/0.983/1 (a cool, brightened white), grain 0.16, roughness 0.56 (the faint sheen), ink gloss 0.85, show-through 0.035 (94 opacity), caliper 119 µm, 105 gsm, modulus 5.4 GPa (bending length 90 mm, beside silk coated 89), ink black 0.01 (the deep rich black), ink saturation 1 (toner stays on top), `toner: 1`. Pitchfork and Untitled Sans now default to it; the Type 3 booklets keep their own stocks.
- `print-paper-shaders.js`: `uToner`. On a toner stock the gloss, the fibre flattening and the Fresnel term follow the toner film (`film`): how much toner covers the paper (its darkest channel, so a yellow solid is a full layer) and how thick it piles (all channels, so a rich black is the thickest), instead of how dark the print looks. With `uToner` 0, `film` is exactly `ink`.
- `print-mockup-fixture.mjs`: the three checks that hard-coded "coated" and "uncoated" now read each publication's own stock.
- `audit-print-physics.mjs`: laser bond sits between washi and uncoated.

What it looks like (studio renders): at the default light, a cool white with deep, saturated print and no visible tooth; where the light reaches the mirror angle (a tilted view, a curling leaf), the black type and dark photographs flash with a toner sheen while the paper stays matte. The reverse print shows faintly.

### Washi sketch stock (12 Dec, about 20:30–20:55 PST)

Red: 「我需要你调研这个纸，然后把它做到我们的这个engine里做一个preset」, with a screenshot of Blick's listing for **Yasutomo Japanese Sketch Paper, 48 sheets, 9 × 12 in** (item 12236-1023).

What the sources give:
- Blick item page: white, 47 lb (70 gsm), glue-bound pad, 48 sheets. Family page: strong and absorbent, made from paper mulberry (kozo) fibre, acid-free, does not shrink or tear easily; for pencil, crayon, charcoal, pen and ink, block printing.
- Other retailers list the matching 9 × 12 Yasutomo Hosho pad as 70 gsm, unsized and bleached, one side smooth and the reverse rough; some say not acid-free. Machine-made Hosho is typically kozo blended with sulphite pulp.
- Blick reviews of the 70 gsm pad: thin but very strong; a smooth side and a rougher side; very absorbent (sumi feathers); slightly too translucent to paste on brown card; becomes transparent when wet; a flat surface that dents under a mechanical pencil; keeps folds. A reviewer warns the 12 × 18 in, 45 gsm pad in the same listing is a different, weaker paper.
- Blick's swatch photograph reads neutral (R, G and B within 1 level).
- No caliper, opacity or modulus is published. Caliper assumes the bulk of a lightly pressed washi (about 1.6 cm³/g); modulus assumes an unsized sheet as dense as newsprint.

What changed:
- `print-mockup-data.js`: stock `washi`, "Washi sketch 70 gsm": tint 0.985/0.982/0.976, grain 0.42, roughness 0.86, ink gloss 0.02, show-through 0.11, caliper 115 µm, 70 gsm, modulus 2.8 GPa, curl 0.55 (bending length 76 mm, between newsprint 63 and silk coated 89), ink black 0.042, ink saturation 0.86. Three optional stock fields, all absent on the other stocks: `fibre: "kozo"`, `formation: 0.85`, `back: { grain: 1.6, roughness: 1.05 }`.
- `print-paper-renderer.js`: fibre tiles are named recipes (`FIBRES`), uploaded on first use. `pulp` is the old tile, byte-identical (checked against HEAD). `kozo` (`makeKozoFibre`, 512 px, 2.1 tiles per page width, so the same 5 texels per mm) has larger formation clouds, the pulp share as short strokes, and long, gently curving strands, which count fully in density and at 45% in relief. Versos of a stock with `back` get the rougher side.
- `print-paper-shaders.js`: `uFormation` scales the reverse show-through and the light through a backlit leaf by the local density, so thin places look through more. With 0 the factor is exactly 1, so the other stocks render as before.
- `audit-print-physics.mjs`: washi drapes between newsprint and silk coated; the kozo tile is deterministic, finite and centred on 0.5 density. The pose sweep now covers five stocks.
- No publication uses the stock by default. It is in the studio's Paper stock list (Paper & light).

### Fourth pass (12 Dec, about 04:10–04:35 PST): always over the headers

Red, after the third pass: 「我希望它一直都是bleed out而不是只有在翻页的时候才会bleed out，显得很怪」. At rest the book was cut flat by the drawer's title bar and only came out over it while a page turned.

- **The canvas itself is lifted.** With `options.lift` (embedded), once the pages are ready the WebGL canvas moves into `body > .pm-lift`. That layer is placed on the stage in document coordinates, so it scrolls with the page on the compositor. `placeLift()` corrects layout shifts on scroll, resize and body resize. The frame and its pixels are unchanged; only what can cover it changes. This replaces the third pass's turn-only overlay (the 2D copy of the covered rows, the renderer's rising pass and `uRise`), which is removed.
- **Level:** `--pm-lift-z` now defaults to 21: above the site header (20) and the drawer row (≤ 18), below the lightbox (1000), page-transition snow (70), preview snapshots (60/80) and the cursor.
- **Drawer life cycle:** `lift.container`, the drawer, gates the lift through its `data-drawer-state`.
  - It lifts only when the drawer is `settled`, so the drawer still opens and reveals the book in its stage.
  - On `closing` it sinks back and returns to the stage, so the drawer's own clip closes over it as before.
  - With no drawer (a direct route) it is always lifted.
- **No switch in one frame:** what the chrome hides at that moment rises out from under its edge (360 ms) when lifting, and sinks back under it (260 ms) before returning. The edge is read live from the chrome found by hit-testing, so a page that scrolls during the close leaves no step. While the drawer closes, its bottom edge also cuts the lifted canvas.
- **Checked:**
  - In the real drawer at 1440 and 390: the canvas is placed to within 0.01 px of its stage position. The book covers the title bar at rest and the nav while turning. Escape closes cleanly with the page scrolling.
  - `audit-print-mockup` "chrome" now checks lifting at rest and while turning, and that lift, sink, rise and destroy change no pixel that nothing covers.
  - All four print audits pass; `docs/` is rebuilt. Not committed.

### Third pass (12 Dec, about 02:50–03:55 PST): shadow extent, seamless hand-over, focus line, out over the headers

Engine files only (`src/print-*.js`, `src/print-mockup.css`, `src/print-mockup-entry.js`) plus the four print audits and the fixture. `src/main.js` and `src/styles.css` were not touched. **Built into `docs/`** by the main session at about 04:00 PST, after all four print audits passed (40 browser checks at each width). The built site was checked at 1440 and 390 px: the drawer mounts the engine on WebGL with no console errors. **Not committed**; Red's 03:24 commit `115f7e5` holds the first half of this pass.

What Red asked, and what changed:

1. **The shadow is cut by the container.** The canvas now runs the full width of `.case-print-lead` (its padding included), 30% of the stage height above and 70% below. It is sized inline in px by `layoutCanvas()` from the ResizeObserver, at whole device pixels. `bookCamera` takes `{ left, right, top, bottom }` overscan and builds an off-centre frustum; rays and `test.project` work in stage space. The lead clips sideways (inline `overflow-x: clip`, restored on destroy), so the page never scrolls sideways.
   - No MSAA any more (it would cost about 250 MB at this size). Paper edges get about 1 px of analytic coverage at the fore-edge, head and foot (never the spine) and are blended premultiplied. Stack edges draw before their top page.
   - Budgets: auto 10 M px, high 14 M px (device scale up to 3×), economy 2 M px. Over budget, the margins shrink first (`fitOverscan`), then a whole fraction of the device scale; there is no fractional resample.
   - Measured: across every grip, angle and light direction at 55° elevation, the canvas edge carries at most 1/255 alpha. The studio-only 25° elevation still reaches the edge.
2. **The shadow "刷一下" when a turn ends.** Measured causes, on the original engine at 1440 px (last turning frame → first resting frame):
   - each side's static drop shadow and contact rim switched when the cover or last leaf landed or lifted (floor up to 64 levels);
   - the leaf's binding shade was 0 at landing while the stack's was 1 (gutter up to 25 levels over about 25k px, every turn);
   - the leaf's own mask shadow switched on at θ = 0 and off at the finish (up to 57 levels around the book);
   - the stack tops used a coarser mesh than the leaf, which moved type by a fraction of a pixel (up to 12 levels);
   - a loose finish threshold ended the turn with a visible step.

   Fixes:
   - the floor's static shadow is two blocks (left and right) with weights from `leafLanding()`;
   - the leaf's mask counts only paper lifted off its rest surface (`liftWeight`, 0.002–0.03 page widths);
   - the spine shade is symmetric, `min(α, π − α)`;
   - stacks share the leaf's 64×26 grid;
   - stacks under a lying leaf inset their edge fade (no double edge);
   - a tighter finish.

   **After: identical geometry hands over with 0 levels in every region** (cover open and close, inner turns, last leaf, both ways). In live turns the floor and the area below the book change by 0 at the finish; page interiors change no more than one frame of the settling motion.
3. **Blue line under the mockup after dragging.** It was the stage's focus ring (`:focus-visible`, 2 px `#1746d1`). The press now focuses with `focusVisible: false`, plus a `data-pointer-focus` fallback. The keyboard ring stays, inside the stage.
4. **Out over the headers while turning** (Red, mid-session): 「翻页时也能够压在内页header和header的上面」, then 「左右页应该都出画」. *Superseded by the fourth pass: the canvas itself is now lifted, at rest as well. The mechanism below was removed.*
   - The WebGL canvas stays put. During a turn, the rows that sticky or fixed chrome covers (found by hit-testing, plus 2 px for the drawer's invert rule) are copied into a 2D canvas in `body > .pm-lift` (z-index `var(--pm-lift-z, 1000)`, under the custom cursor).
   - The copy holds the leaf's part above the book, plus, beneath it, the whole frame faded in over θ 0.1–0.5 rad and out over the last 0.5–0.1 rad of the landing.
   - The overlay is empty at both ends of a turn, so it comes and goes with 0 levels of change (checked in the real drawer at 1440 and 390 px, including with the book scrolled behind the transparent site nav).

Still open: a person should try this on a mouse, a trackpad and a phone. Gaps 1–3 below still apply. The 25° light elevation is studio-only and can still exceed the canvas.

### Second pass and before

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
| about 02:50–03:55 | Claude, "Mockup shadow" session | Third pass (above): full-width canvas and shadow, seamless hand-over at both ends of a turn, no focus line after a drag, the book out over the headers while turning. |
| about 03:55–04:05 | Claude, main session | Reviewed the third pass, ran the four print audits (all pass), built `docs/` and checked it at 1440 and 390 px. Asked the recording session to re-record the HD clips on the final engine; its earlier takes predate the 03:45–03:51 edits. |
| about 04:10–04:35 | Claude, main session | Fourth pass (above): the canvas itself lifted over the headers at all times, gated by the drawer's state, with rise and sink wipes at the chrome's edge; the turn-only copy overlay removed; audits updated and passing; `docs/` rebuilt. |
| about 20:30–20:55 | Claude, main session | Researched Yasutomo's Japanese Sketch Paper and added it as the `washi` stock with a kozo fibre tile, look-through formation and a rougher back (above). Physics, render-budget and mockup audits pass. `docs/` not rebuilt: another session is adding the Type 3 booklets to the same data file. |
| about 20:55–21:00 | Claude, main session | Researched colour laser toner on bond with rich black; added the `laserBond` stock with toner-film gloss and made it the stock of Pitchfork and Untitled Sans (above). Physics, render-budget, assets and mockup audits pass; both drawers on the dev site render it without errors. `docs/` not rebuilt (Type 3 work in progress in the same files). |
| about 20:50–21:30 | Claude, "Mockup shadow" side session | Researched Strathmore 300 rough newsprint and regular matte inkjet paper; added `newsprintRough` (groundwood fibre with specks, pits and dot gain) and `inkjetMatte`, and French-folded leaves (`plies`). Enlargements and OFF SCREEN use them (above). All four audits pass; both drawers render without errors. `docs/` not rebuilt and nothing committed. |
| about 22:20–23:45 | Claude, side session of the engine session | Laser bond surface options A–E, prototyped but not applied. Zoom: pinch, Ctrl/⌘-scroll, touch pinch, keys, up to 3×, clipped to the stage. Detail textures (69 HD JPEGs, 41 MB). Fixed the 1× framebuffer fallback and added a −0.35 LOD bias (above). All four audits pass. `docs/` not rebuilt and nothing committed. |
| about 23:35–23:45 | Claude, same side session | Applied laser option A (toner film levels the fibre in the specular, with a soft gloss mottle). Non-toner stocks are pixel-identical; all four audits pass. Red committed the zoom, detail and option A work as `adef70e` ("1", 23:42; not pushed). `docs/` not rebuilt. |
| 13 Dec, evening | Claude, same side session | OFF SCREEN's red PET film + UV silver version: film pages from the silver-printable two-ink candidate, a `redPetSilver` stock and a film path in the shader, a Paper / Red film switch in the caption and the studio (above). All four audits pass. Not committed; `docs/` rebuilt at about 17:45 (Red). |
| 13 Dec, until about 16:30 | Claude, same side session | The zoom runs out over the page in drawers: a window-sized lifted canvas with its own budget, input on the bled-out book, Escape and drawer-close handling, and lifted canvases on the device pixel grid (above). All four audits pass; all five drawers, scrolling and phone pinch checked. Not committed; `docs/` not rebuilt. |
| 13 Dec, about 18:10–19:00 | Claude, "Mockup shadow" side session | Enlargements: the newsprint redone (ISO newsprint grey, a fine-felt tile, show-through, toner sheen, cockle) and the cover as two sheets, a see-through rice paper wrapper leaf over the newsprint cover (above). All four audits pass; all five drawers checked. Not committed; `docs/` not rebuilt. |
| 13 Dec, about 19:05–19:20 | Claude, "Mockup shadow" side session | Red's recording: the cover turn slid the book sideways and hid the rice paper lifting off the cover. The wrapper now turns over a still cover; where the stage is narrow, the book moves only while the sheet is clear of the cover (above). Physics audit passes; drag recorded at 1512 × 949. Not committed. |
| 13 Dec, about 20:30–22:00 | Claude, "Mockup shadow" side session | Folded on phones, as Red asked with Paper Mono: one page faces the viewer, the pages behind curl round the spine, a turn lands beside the page and wraps behind, a turn back unwraps first (above). All audits pass. Red's commit `bcd619e` (21:09) has most of it; the rest is not committed; `docs/` not rebuilt. |
| 13 Dec, about 22:10–22:40 | Claude, "Mockup shadow" side session | Red: the shadows looked odd on every folded brochure. The curl had a contact line and a square block of shadow; now it has neither, and a sheet going round casts a page's shadow only while nearly flat (above). The open book is pixel-identical; the four print audits pass. Not committed. |

## Verified

- `node scripts/audit-print-physics.mjs`: all pass. Length error is at most 0.021% over 162k poses. The leaf never dips into a stack. A corner grip lifts its own corner; an inner grip swings. Pointer pinning error is below 0.0001 page widths. Motion is the same at 30, 60, 120 and 144 Hz.
- `node scripts/audit-print-render-budget.mjs`: passes, with 5 draws at rest, at most 8 during a turn, and every resource released.
- `node scripts/audit-print-assets.mjs`: passes again at 21:00 (71 JPEGs, including the Type 3 booklets); at 20:50 it briefly stopped on the OFF SCREEN booklet another session was adding.
- `node scripts/audit-print-mockup.mjs`: headless Chromium, 34 checks at each of 1440, 390 and 320 px (including embed mode), plus forced WebGL failure and reduced motion. All pass. (13 Dec: 44 checks, with the folded book on a narrow, tall stage.) (Third pass: 40 checks, adding pixel-exact turn start and end, the bleed and overscan, and real-input focus and sticky-header checks.)
- In the real drawer:
  - 1440 px: the lead is first in the body, a 1325×700 stage at the plates' 58 px edge, no border or backdrop, and the page does not scroll sideways.
  - 375 px: a 335 px stage at a 20 px edge, again with no sideways scroll.
- `node scripts/build.mjs`: 21 routes. The production bundle loads the engine in `/pitchfork/`, served from `docs/`.
- Pixel stability in desktop Chrome at 2×:
  - identical poses give identical pixels;
  - the non-turning page changes by 0 levels while the leaf moves;
  - frame-to-frame change is even.

## Untitled Sans pages (22 Dec)

Red, on the mockup: the pages show crop marks, and in places the tint behind them does not cover the whole page; find those places, repair the original, put the new file into the mockup and replace the old one everywhere.

- **What was wrong.** The images were whole press sheets (696 × 903 pt, marks included) from the April PDF, not pages (666 × 873 pt). On pages 3 and 9 the tint covered only part of the page.
- **The repaired design file** is a copy of the proof-read September version (its wording differs from April's: corrected captions and spec labels). In the copy: the cover's halftone letters are back (the last saved original had lost them), every ground and photo runs to the 9 pt bleed (photos on pages 2, 5, 8, 11 and 13 enlarged by 0.5 to 2%), and page 10's type is in the document's Rich Black like the rest. The original was not touched. Its place is in the README outside the repo.
- **The site's images** (`specimen-NN.jpg`, 1144 × 1500, and `hd/`, 2344 × 3072) are InDesign's own export at 504 dpi, where a page is a whole number of pixels (at 506 dpi the last column was half the facing page), reduced with Lanczos. The type is C60 K100 in the file; for the screen it takes RGB 0/20/35, the value the file's own rules have for the same black.
- **Also changed:** `aspect` and `pageWidthMm` (234.95) in `print-mockup-data.js`, `media-sizes.js`, the page size named under the plates, the two first-frame stills, and the project card's picture (`framer-live/narrative-doc-2025-b.*`).
- **Not redone:** the social videos in `social-studio/` and the recordings outside the repo still show the old pages.

### The same pages from the print master (30 Dec)

Red, asked whether the site's Untitled Sans should follow the print file finished that day: 「换成新版」.

- **Source:** `~/Desktop/ArtCenter/Spring26(T6)/Type2/Red_Wang_Wk14_ SpecimenInsertFinal_PrintMaster-HiRes_Type2_SP26.indd`, through a copy. Scripts and the order of work: `~/Downloads/print-mockup-hd/README.md`, last section. Names, sizes and black are those of 22 Dec.
- **Nine pages are different.** 1 and 16: the street at print resolution, the cover's title three quarters of its size. 2, 5, 8, 11 and 13: photographs at print resolution and their own scale, run to the bleed; on 5 and 13 the arrows end in squares. (They hold no more detail than before: up close the square pixels are gone and the grain is 20 to 55% stronger.) 14: the same photograph, all but the same picture. 3: one 11 pt grid for both columns, the text no longer names Akzidenz-Grotesk and Helvetica as models, and the stray small "i" in the corner of the KH box is gone. The other seven came out byte for byte the same as on 22 Dec.
- **Made again from them:** `specimen-NN.jpg`, `hd/`, `card/`, `map/`, `fan/specimen.jpg` with `fan/made-from.json`, the two stills, `framer-live/narrative-doc-2025-b.*`, the boxes of pages 1 and 3 in `scripts/page-map-wires/specimen.json`, and from them `src/page-map-wires.js`. `print-stills.js` came out unchanged. Not made again: `card/specimen-shadow.webp` and `src/card-spines.js`, which are drawn without print; the social videos and recordings, which still show old pages. (The comment in `src/main.js` on the card's picture gives the JPEG/WebP difference as 3.24/28; it is 3.38/32 now, and the WebP is 313 KB instead of 230.)
- **Checked** on the running site: `audit-print-assets`, `audit-print-cards --parts=tone,shadow,edges` (Chromium and WebKit) and `audit-page-map --only=shape,arrive,wires --widths=390,1440` (Chromium), all passed.
- **Page 3 may change once more:** four passages of its text wait for Red. After that: page 3 in every folder, the fan, both stills and `src/page-map-wires.js`.

## Gaps

1. **No human feel test yet.** The animation loop was verified in headless Chromium. In the app's built-in browser pane, which throttles animation frames when hidden, it was driven through the `test` hooks instead. Someone should drag corners, edges and the middle of a page on a mouse, a trackpad and a phone. Tuning values live in `print-paper-model.js` (`paperMechanics`, `restingBend`, `foldTilt`, the `want` arc in `leafPose`) and in `stepTurn` in `print-mockup.js`.
2. ~~**Pitchfork texture resolution.**~~ Fixed on 12 Dec by the detail textures (Zoom and sharpness, above): the original spread exports load whenever a page is drawn wider than its 850 px base, or while zoomed. The covers still have only their base images.
   - `~/Desktop/ArtCenter/ArtWorks/PitchforkMagazinePageByPage/*.png` are 2550×3300, but they are a **different edit**: file numbers are not page numbers and layouts differ (file 10 is printed page 4). Do not swap them in without Red confirming which version is final.
   - Higher-resolution exports of the final spreads would fix it; `artworkSize` already allows up to 4096 px.
3. **Not implemented:**
   - catching a falling page mid-air (presses during a free turn are ignored);
   - a flip in Sheet view;
   - self-shadow inside the curl;
   - poster and accordion geometry, foil, PET film, and video export.
4. ~~Untitled Sans exports carry crop marks at the page corners.~~ Fixed on 22 Dec (Red: 「原文件里面首先是没有 crop mark 的」): the pages now come from the repaired design file, at trim size; see "Untitled Sans pages" below.
5. **Escape in the studio while zoomed closes the studio.** The studio focuses one of its buttons when it opens, so the stage's own Escape handling never sees the key. This was already so in `adef70e`, checked on 13 Dec. A fix would give the studio the loupe's window-level Escape, which needs care when the drawer's book is zoomed under it.
6. **The studio's Publication menu lists only Pitchfork and Untitled Sans** (`print-mockup-entry.js`), so it shows blank for the Type 3 books.

## Decisions for Red

- **The new binding between Sheet and Book (对折)** (30 Dec, afternoon). In the strip on the local server; the public site has the old one.
- **Which way the sheets go between Book and Sheet** (30 Dec). Four manners in the same strip. Until Red has chosen, the site has 左右. (The pace is chosen: half way between the quick and the middle one.)
- **How Pitchfork and the inside of Enlargements are bound** (30 Dec). On record are OFF SCREEN's staples, Enlargements' rice paper wrapper, and that Hohhot and Untitled Sans are stapled through the fold. At rest the four are drawn as stapled through the fold. If these two are as well, put `bifolia: true` beside them in `print-mockup-data.js`: then they come apart as sheets of four pages too, with their staples.
- **Whether the staples' legs are to be seen at rest** on the middle spread of a booklet stapled through the fold (Hohhot, Untitled Sans; with 对折 only, `foldsOnTrial`).
- While zoomed in a drawer, the enlarged book covers the site header and the drawer title, and takes input where it covers them. To reach them, zoom out (Escape, a double click, pinch, or `0`). The alternative is to let clicks over the header pass through to it, which would put hidden links under the visible book.
- The folded book on phones: the stage's proportion there (1.25 × its width, `--pm-lead-tall` in `src/styles.css`) and where folding starts (`foldWanted`: a stage at least 0.9 as tall as it is wide). Red chose right-hand pages facing the viewer, like Paper Mono.
- Which spread each drawer opens on. This is `book: { publication, start }` in `src/project-pages.js`, and again in `leads` of `scripts/capture-print-stills.mjs`: Pitchfork 2 (contents), Untitled Sans 1, OFF SCREEN 1, Hohhot 4. Enlargements opens on 2 (Pages 2–3), past its rice paper wrapper; 0 would open on the stacked cover.
- ~~Whether a lifted page may overlap the caption and the drawer header area while it turns.~~ Red decided: yes, and then that the magazine is over both headers all the time, not only while turning (fourth pass). The room is `EMBED_OVERSCAN` in `print-mockup.js`; the layer's level is `--pm-lift-z` (21).
- Default stocks: Pitchfork and Untitled Sans are "Color laser bond 105 gsm", which is how Red printed them (colour laser, bond with a slight sheen, rich black). The bond's weight (28 lb assumed) is not on record; if Red names it, change `gsm`, `caliper` and the label. "Washi sketch 70 gsm" is a stock of its own that no booklet uses. Enlargements is "Newsprint rough 52 gsm" inside a "Rice paper 45 gsm" wrapper (Red's cover, 13 Dec; printed by laser, Red confirmed; the rice paper product is assumed) and OFF SCREEN "Inkjet matte 102 gsm", French-folded (Red's picks): if Red printed OFF SCREEN on a heavier matte (Premium Presentation Matte is 165 gsm, 9 mil), change `gsm`, `caliper` and the label.

## How to continue

- This machine has no `node` on PATH. Use `/Applications/ChatGPT.app/Contents/Resources/cua_node/bin/node` (the same binary `.claude/launch.json` uses). Playwright and Chromium for `audit:print-mockup` come from `~/.cache/codex-runtimes/.../playwright` and `~/Library/Caches/ms-playwright`.
- Dev server: `redinastrike-dev` (port 5173). Production check: `redinastrike-docs` (port 4178) after `node scripts/build.mjs`, which rewrites `docs/` completely.
- To look at a pose without relying on animation frames, use the host's `printMockup.test`:
  - `pose({direction, theta, grip:[s, y], tilt})`;
  - `drag([[x, y], ...])` with stage-relative pixels, then `release()` and `advance(seconds)`;
  - `probe(x, y, w, h)` for pixels;
  - `snapshot()` for a PNG data URL;
  - folded: `getState()` has `fold`, `phase` (`turn`, `wrap` or `unwrap`) and `folding`, and `pose({ …, phase, fold })` poses a leaf going round.
- Other sessions and Codex share this checkout. The engine lives entirely in `src/print-*.js` and `src/print-mockup.css`. The hooks into shared files are:

- `src/main.js`: the `enhancePrintMockups` and `destroyPrintMockups` imports, `printMockupLeadMarkup`, and the `printMockup` fields on `/pitchfork` and `/narrative-design-document`;
- `src/styles.css`: `.case-print-lead` (with the phone height for the folded book), `.print-lead-stage`, `.print-lead-still`.

Grep for these before reporting done.
