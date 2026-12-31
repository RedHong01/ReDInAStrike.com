# Performance — 2026-12-30

Baseline: `0d450d6`, online until 14:21 on 30 December 2026. The speed work is part of `5fb7bb6`, published at 14:21. What came afterwards is marked: the dashed line of the page maps (`c73ea72`, 16:33, and a second part), and the taking back of the script that kept files in the visitor's browser.

Red asked why every visit felt a little sluggish, and set one condition: 「我希望你的优化是不牺牲画面效果本身的」. So nothing here draws fewer dots, shortens a motion or lowers a resolution. What can be seen all the same is listed under [What can be seen](#what-can-be-seen). People who had no part in the work checked this report afterwards; their corrections are in it.

## 给 Red 的摘要

- **卡顿主要出在 Safari**，第一次点开项目、换分类时会丢帧。旧代码在 Chrome 内核里没有丢（大窗口，各量 5 次）。那天夜里这台 Mac 负载很高，你感到的卡顿可能有一部分来自那里。
- **5K 屏的窗口，Safari 内核：** 换分类丢帧从 17 到 23 帧降到 3 到 6 帧，点开项目从 10 到 12 帧降到 1 到 6 帧。每次点开项目、换分类，中间仍有一下约 45 到 65 毫秒的停顿，旧版是 60 到 100 毫秒。
- **第一次打开：** 开场结束前少传 0.7 MB，头两张图约早 0.33 秒（按 20 Mbit 网速推算）。完整的中文字体随后照样下载，整次算下来只少约 0.2 MB；手机上只看首页则没有变化。
- **隔十分钟以上再来：** 和旧版一样，62 个文件都要重新问一遍，约一半重新下载，推送过就全部重新下载。原来有一个留在访客浏览器里的脚本能省掉这些，上线前没有问过你，你在 12 月 30 日让撤掉了（「撤掉」），见 [The script that was taken back](#the-script-that-was-taken-back)。
- **页面地图，Safari：** 先看 OFF SCREEN，再打开 Hohhot 或 Pitchfork，滚动常常很卡，旧版也这样；线上 16:33 起已修好。点开地图里的一页会掉一大半帧，也是同一个原因：约 60 帧掉 42 到 62 帧，修正后掉 2 到 4 帧（量的时候机器还有别的活）。
- 真 iPhone、触控板、120 Hz 屏和真正的 Safari 窗口都还没试过。

## Measured changes

**Frames that were missed**, in real time, in the system's own WebKit 27 (the engine of the installed Safari), at two pixels to one, the built site. Medians, with the number of visits in brackets.

| What is done | Window | Before | After | Longest gap |
| --- | --- | ---: | ---: | ---: |
| A category is chosen | 2560 × 1300 | 23 (3) | 3 and 6 (2) | 90 → 58 and 64 ms |
| A category is chosen | 1512 × 860 | 11.5 (8) | 4 (9) | 64 → 57 ms |
| A project is opened and closed | 2560 × 1300 | 11 (3) | 5 (3) | 61 → 46 ms |
| A project is opened and closed | 1512 × 860 | 9 (4) | 4 (4) | 56 → 44 ms |
| The header folds with a project open | 1512 × 860 | 4 (3) | 0 (3) | 36 → 22 ms |
| The Hohhot article is scrolled | 1512 × 860 | 10 (3) | 4 (7) | 89 → 46 ms |
| The OFF SCREEN article is scrolled | 1512 × 860 | 0 (3) | 1 (3) | 25 → 34 ms |
| The header folds, home page | 1512 × 860 | 0 (3) | 0 and 2 (2) | 23 → 21 and 37 ms |
| The home page is scrolled | 1512 × 860 | 0 (3) | 0 (3) | 24 → 24 ms |

A second series, in Playwright's WebKit 26.5 at 2560 × 1300, against that night's working tree without the speed work, three visits before and three to six after:

| What is done | Before | After | Longest gap |
| --- | ---: | ---: | ---: |
| A category is chosen | 17 to 19 | 3 to 4 | 71 to 75 → 48 to 51 ms |
| Another category from the middle of the page | 6 | 1 to 2 | 139 to 146 → 37 to 47 ms |
| A project is opened | 10 to 11 | 1 to 2 | 73 to 104 → 53 to 56 ms |
| Another project straight from an open one | 5 to 7 | 0 to 3 | 49 to 50 → 29 to 31 ms |
| An article is opened | 6 to 7 | 1 | 37 to 46 → 32 to 33 ms |

In Chromium the old code missed no frame when a category was chosen or a project opened (2560 × 1300, five visits each).

- The clicks were made after five to seven seconds of rest, on a fresh page. What a click in the first second gains has not been measured on the finished state.
- **What is left:** one pause at every opening and at every change of category, the longest gap in the tables. At 1512 px that of a category has hardly shrunk (64 → 57 ms).
- **The price:** what is needed later is made beforehand, and every visit pays for that, also one that opens nothing: about 0.1 to 0.2 s of processor time in idle moments after loading in Safari's engine (489 → 604 ms for loading and five seconds of rest), and about 20 MB more memory in Chromium. Scrolling itself is not slower. One change of category more than makes up for it (1224 → 912 ms for the whole visit at 1512 px).

**The work of the main thread**, 2560 × 1300 at two to one, in milliseconds of one free core, medians of three alternating runs, in Playwright's WebKit 26.5 and in Chromium (`frame-cost.json`). It is hardly touched by the load of the machine; single WebKit runs lie up to one and a half times apart, so the change is also given in instructions.

| What is done | WebKit | In instructions | Longest frame | Chromium | In instructions |
| --- | ---: | ---: | ---: | ---: | ---: |
| A category is chosen | 1141 → 608 | −52 % | 54.6 → 30.4 | 1151 → 464 | −57 % |
| A project is opened and closed | 480 → 329 | −36 % | 52.1 → 34.7 | 335 → 293 | −24 % |
| A booklet's project is opened and closed | 467 → 328 | −33 % | 55.7 → 46.0 | not measured | |
| The header folds, home page | 1041 → 631 | −42 % | 15.8 → 9.1 | 402 → 343 | −17 % |
| The header folds, a project open | 1877 → 1180 | −36 % | 26.0 → 15.8 | 707 → 558 | −23 % |
| A project and its article are opened | 721 → 560 | −33 % | 67.2 → 22.0 | 511 → 404 | −27 % |

**Loading**, the built front page in Chromium on a calculated line, so that the network of the moment plays no part (`loading.json`). Not measured in Safari's engine.

| Visit and line | Requests | Download until the opening is over | First content | First two pictures | Opening over |
| --- | ---: | ---: | ---: | ---: | ---: |
| First visit, 20 Mbit/s | 62 → 63 | 3881 → 3186 KB | 596 → 540 ms | 1044, 1079 → 713, 748 ms | 2279 → 1940 ms |
| First visit, 100 Mbit/s | 62 → 63 | 3881 → 3186 KB | 312 → 268 ms | 423, 430 → 330, 348 ms | 1376 → 1266 ms |
| First visit, phone, 10 Mbit/s | 61 → 62 | 3780 → 3309 KB | 844 → 656 ms | 1433, 1502 → 1018, 1088 ms | 3716 → 3267 ms |
| Back after more than ten minutes, nothing pushed, 20 Mbit/s, **with the script that was taken back** | 62 → 1 | about half → 2 KB | 572 → 328 ms | 827, 862 → 369, 369 ms | 1874 → 1389 ms |

- After the opening the two full Chinese fonts still come (454 KB, 1.5 s after loading). A whole first visit is 3881 → 3639 KB in the large window and about the same on a phone (3823 → 3807 KB) as long as no project is opened. 49 KB of the difference is a smaller picture by somebody else.
- An article opened by its own address on a first visit asks for the Chinese fonts itself: its Chinese is blank for the first 0.25 s (20 Mbit/s) to 0.47 s (phone, 10 Mbit/s) while the sheet slides out, and there before it has landed. This concerns 11 of 22 articles.
- "About half" is what three real return visits to the old site took: 0.9, 2.2 and 2.4 MB. After a push it was everything. Without the script a return visit is like that again.
- Within ten minutes of the last visit the site asks for nothing, and does not show a push either. Whoever has just pushed gets the new page with a reload; a picture or film replaced under its old name can stay the old one until the ten minutes are over.

## Implementation

- **The snow of a category** (`active-color-snow.js`, `dither-resize-snow.js`). Every frame went through all cells of up to six cards, 63,504 a card at 2560 px. Now a frame first asks, for each of the 256 steps of the cells' order, what holds for all of its cells, and works out one by one only the few in between. Order and noise are worked out once for all cards with the same grid.
- **Dots and colours made beforehand** (`dither-public-scheduler.js`, `dither-engine.js`, `reveal-motion.js`, `binary-*.js`, `active-color-snow.js`). What an opening project or a category will need is made in quiet moments, in small steps, the nearest card first. While a bar is on its way, only what is waited for is made. The dots of a card and their thinning at the window's edge are no longer read back from their canvases.
- **Pictures that are not there yet** (`binary-surface-core.js`). Safari draws nothing of a picture it is still decoding and does not say so. Whoever looks at one now asks whether it was there and comes back, six times at most. Every cover is decoded once beforehand, off the page's thread (`img.decode()`); until now only the five booklet covers were.
- **The click in Safari** (`main.js`). A copied row gets its look as one text instead of some 2,200 single properties, and smooth scrolling is no longer switched off and on again on the root element.
- **The header's fold** (`performance-prelude.js`, `performance.css`, `styles.css`). What it changes is written on the body and stops at closed cards, articles and About's cards. While an article opens, a frame restyles 235 elements instead of 603 (Chromium, one run each).
- **Idle time for Safari** (`performance-prelude.js`). Safari has no `requestIdleCallback`; bare timers ran in the middle of the motion. The render kernel now provides it.
- **OFF SCREEN's fold** (`print-fold-*.js`). A sheet that does not move is neither worked out nor sent again. The geometry alone costs less than half (1.2 to 1.5 → 0.5 to 0.7 ms a picture, worked out in node). In real time it makes no difference: none to one missed frame before and after.
- **Hohhot's scenes and the bus shelter** (`print-hang*.js`, `print-scene-renderer.js`, `print-paper-renderer.js`). Hohhot's paper fibre comes from the background thread that already made it for the book; the shaders of both are compiled without waiting for them.
- **The dashed line of the page maps** (`page-map.css`, after `5fb7bb6`). In some visits Safari works out the colour of every stop of a repeating gradient anew: about 110 to 155 ms, at worst 213, in each frame that paints it. The first article with a page map that is loaded after OFF SCREEN in the same browser is where it was seen: Hohhot missed 277 to 305 frames in 7 of 10 visits, Pitchfork 210 in its one visit, and 195 with `0d450d6`. With the line as a bitmap: 3 to 5 in all 6 visits. That part, for the strip and for a map at rest, has been online since `c73ea72` (16:33). The second part is for a map that is open or on its way. Its sheets are scaled there and its dashes are not, so the line is made as long as it is seen and scaled back; one click on a spread missed 42 to 62 frames in a second, with gaps of up to 216 ms, and now misses 2 to 4, putting it back 30 to 59 and now 1 to 4 (two visits, on a busy machine; a trial with the same kind of bitmap on a quieter one: 0 or 1). Both only in Safari's engine and on screens with up to two pixels to one.
- **Fonts and chunks** (`styles.css`, `project-type-systems.css`, `index.html`, `scripts/production-assets.mjs`, `scripts/cut-fonts.py`). The front page asks for cuts of the fonts, 116 instead of 774 KB. The Latin faces ask for the full file only when a character is missing; the two full Chinese files always follow. The shared script chunks, Courier Prime and the logo are named in the page.
- **Smaller things.** Three observers skip a drawing that is redrawn (`performance-prelude.js`, `typewriter.js`, `native-halftone-bypass.js`). The lines between projects get their timing for a scroll themselves, not through the whole catalogue (`styles.css`). The seams of a bar read everything before they write, and cards are counted once at a click on a category (`main.js`).

The rules that follow from this are in `MOTION_SYSTEM_SPEC.md`, section 7.

## The script that was taken back

GitHub Pages lets a browser keep a file for ten minutes, and every push gives all files a new mark. Against that the site brought a script along from 14:21 on 30 December 2026 (`sw.js`), which stayed in the visitor's browser and kept the site's files there. Red had not been asked before it went online, and took it back the same day: 「撤掉」.

- **What goes with it.** Coming back after more than ten minutes costs what it always did: every file is asked for again, about half are loaded again, after a push all of them. Nothing else in this report depends on it: the first visit, categories, projects and scrolling keep their gain.
- **How it leaves the browsers that have it.** `sw.js` is still published, but all it does now is to throw away what the old one kept and to sign off. A browser takes it at its next visit, however late that is, and it goes to work when the site has been left again. **The file has to stay on the site**: a browser that is told there is none keeps the old script. The build no longer makes a list of files, and no page asks for the script (`scripts/build.mjs`; `scripts/site-files.mjs` and `scripts/audit-visits.mjs` are gone).
- **While it was online** three pushes went past it (16:32, 16:33, 17:05). At the last one a returning visitor was watched in Chromium and WebKit: six files that had changed under their old names all came new, and there was no error. The front page itself came once more in its old state in Chromium.
- **The first version of the goodbye,** online from 18:37, did not wait for that. It took the old script's place in the middle of the visit and cut off what was just coming through it. On the public site three pictures were missing at that one visit in Firefox. On a line of that speed, with the reader going down the page, there were five in Safari's engine, three in Firefox and none in Chromium; a reload brought them. Three browsers that had the old script from the public site were rid of it and of its 80 to 91 files within 3.1 seconds.

## What can be seen

Red has seen 1 and 2 and keeps both (30 December 2026: 「都留着」).

1. **On a first visit the cards of a chosen category come in together,** because their pictures are asked for at the click. They used to drip in. To take it back: delete the line `askForPictures(targetCatalog)` in `handleCatalogPhase()` (`active-color-snow.js`). It costs no speed.
2. **When another project is chosen directly, the card that was hidden beside the first comes back in the dots it keeps.** It used to come back in 240 columns whatever the window (the others have 336 at 2560 px, 228 to 248 at 1512) and was printed anew about 0.45 s later. Only its lower edge is in sight under the header. When the header folds in that very switch, the first one from the page's top, all cards are still printed anew once, as before. To take it back: take `widthOfTheOthers(media) ||` out of `mediaCssWidth()` (`binary-surface-core.js`). One more card is then worked out while the bar moves.
3. **What had to wait for work now comes when it was meant to,** in Safari: the row under the first opened project of a visit begins to turn into dots about 0.1 s sooner, the lines and captions of the first category come 0.1 to 0.25 s sooner (two visits), the cards of a category leave in even steps, and the snow is drawn in nearly every frame. In Chrome it is about one frame. No motion got another length. This is the speed-up itself and cannot be taken back alone.
4. **Dots and ground colours of cards far outside the window** wait until a bar has landed. In a quick flick nothing of it was seen.
5. **The dashed folds of a page map that is open or on its way,** in Safari: the end of a single dash may lie one pixel higher or lower than before. It cannot be made out by eye; it stands here because not every pixel is the same.

One fault went with the work. In Safari's engine, at 390 px, six of seven visits straight to the category Ongoing had one card that stayed an empty sheet (6 of 105 cards). Afterwards 0 of 75. In Graphic there was none before or after. The machine was overloaded then, so how often it happened elsewhere is not known.

## A fault that came with it

In the same commit the touch work gave the rows of an unfolded phone (640 to 706 px wide) 17 px more, for a caption of three lines. The rule named only `html:root`, and since the speed work the body has a value of its own, so the rule had no effect until `c73ea72` (16:33), where the touch work mended it. In between a bar that opened in a row with a three-line caption was 16 px lower than that row. No other rule in the style sheets has this fault.

## Verification

- **Category snow and palettes:** every cell worked out the long way, 162 frames and 17.0 million bytes in Chromium, 190 and 19.6 million in WebKit, all equal. The check that was there before compared an empty card; it has been replaced.
- **Edges of the dots:** 90 cases, 10,160,640 bytes, equal.
- **Dots made beforehand:** all 22 pictures at five widths, 12 million cells, equal in both engines.
- **OFF SCREEN's fold:** 167,586,473 numbers at 2,444 moments, none differs. **Hohhot's scenes and the bus shelter:** 15 pictures in each engine, none differs.
- **Whole pages:** old and new on one stopped clock, compared frame by frame: at one pixel to one 390, 1512 and 2560 px in both engines and 820 px in Chromium; at two to one a phone's width in both engines, larger windows in Chromium only (three scenes). Apart from what is listed above the frames are the same, but for faint resampling that the old site also shows against itself.
- **The sharpness of the covers** cannot be seen by that comparison, because it had every picture decoded beforehand, and Safari then scales old and new alike in another way. So they were compared once more in WebKit with nothing touched. At rest they are the same: the first screen at 1440, 1512 and 2560 px, also after a scroll to the end and back and after a project was opened and closed; all 22 covers at one pixel to one; on the public site at a first, second and third visit, with and without the script that was taken back. Further down the page, at two pixels to one, 1512 and 2560 px wide, three screens each, the old build, the new one and the public site at first and second visits rest alike; only Space Bounty Hunter's cover differs, and that is a new picture. For about a second after a jump back to the top Safari's engine draws them more roughly, the old site exactly like the new one.
- **Fonts:** at a scale of 1, single pixels on the edges of small letters differ by at most 3 of 255 levels in Chromium. Five of 22 articles were compared, on the finished build the front page and three articles.
- **The dashed line:** with and without the rule, on one page in one state, at 15 window sizes from 375 to 2560 px, at one and two pixels to one, two or three of the five booklets at each: strips and maps are equal, pixel by pixel. At three pixels to one, as most phones have, the ends of the dashes differ (in up to 1,100 pixels, by up to 137 levels), so those screens keep the gradient. In Chromium the rule does not apply. With Safari's own zoom (⌘ +) single dashes may end one pixel higher or lower. **Open and on the way:** the opening was stopped at seven moments and the gradient compared with the rule in the same moment, five booklets in a window 1512 px wide, four at 1440 px and one pixel to one, two each at 2560 and at 600 px. The dashes stand at the same places and the sides of the lines are equal; in at most 316 of the 0.5 to 10.5 million pixels the end of a single dash lies one pixel higher or lower. `audit:page-map` passes with the rule in place, all 56 checks in WebKit and in Chromium.
- **The site's own checks:** 21 of 22 groups passed on the merged site: visits, category raster in both engines, boundary raster, rules, touch, header fold, preview hand-over, dots in both engines, opening (Firefox too), print fold, light of the fold, inner pages, cards, hanging prints, motion at three widths.
- **The taking back of the script:** browsers that had the old script met the new site, in Chromium, WebKit and Firefox, on an imitation of GitHub on this Mac. Tried were: coming back within ten minutes and later, a tab left open, an `sw.js` that is refused once, an old page from the browser's own memory, the browser ended before the push, the browser ended with a page open, the real site of 16:33 followed by the new one, and that site on a line as slow as the public one while the reader goes down the page. Every time the page is the newest one, no picture is cut off, and once the site has been left the next visit finds neither script nor files. Earlier versions said goodbye only once, and an empty script stayed behind when WebKit was ended with a page open; or said it in the middle of the visit (above). A real iPhone has not been tried.
- **The public site**, after 14:21 on 30 December, in Chromium and WebKit: the front page, three categories, a project opened and closed, the page scrolled to its end, a phone's width, and all 22 projects at their own addresses. No error, no missing file. While the script was there, a second visit took 56 of 61 files from it in WebKit (2 KB over the line) and 72 of 72 in Chromium (6 KB).

## Known failure, unchanged

`audit-dither-legibility.mjs`: To Be Chosen at 834 × 1194 in Chromium (ink 5 %, contrast 0.40). It failed in the same way before this work.

## A correction

The first figures of the night were too high for two reasons. Every task was counted twice, because Chromium records each one under two names. And the machine was overloaded, which makes each task take longer, in processor time too. The code that was online at that hour, counted once on a quiet machine: a category has 5 tasks over 16.7 ms, not 76, the longest 26 to 28 ms, not 93; opening and closing a project has 3, not 28, the longest 22 to 26 ms, not 46. The first load has 8, not 16 (counted once, but on a busy machine). Scrolling (0.65 ms a frame, not 1.3) and a booklet (1.2, not 2.3) are halved, not measured again. The requests and the megabytes were right.

## Measured and left out, because it changes the picture

- Lossless WebP for three PNGs (418 KB less): in WebKit the dots of the Shroom card change.
- Preloading the first two pictures (about 145 ms sooner): Chromium samples the Pitchfork cover harder.
- No layer of their own for resting cards (half the graphics work of a fold): at 1512 px some edges shift by a fraction of a pixel.
- A fixed table of the covers' ground colours: the two engines arrive at slightly different colours today.

## Known, and not from this work

- With reduced motion, and whenever the cover comes later than the article, the article stands on plain paper for the whole visit. Quicker delivery may make that more frequent.
- An article opened from the page's top still asks for the layout about seven times a frame. The place is delicate and was not touched.
- In Safari whatever a script moves, the inverting cursor included, is drawn at about 60 frames a second, also on a 120 Hz screen. A native cursor would be quicker and could not invert.
- With a category chosen, About and then a card within 0.8 s leaves the list filtered with no word of the menu lit.

## Not checked

- A real Safari window, a real iPhone, a trackpad, a 120 Hz screen.
- Whether the dashed line is slow on phones, and the stutter when one goes from article to article inside the site.
- A return visit in Safari after more than ten minutes.

## Evidence

`missed-frames.json`, `frame-cost.json` and `loading.json` hold the measurements behind the tables, with their methods and with visits the tables leave out. Clock times were taken on a quiet machine unless it says otherwise.
