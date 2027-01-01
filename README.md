# ReDInAStrikE Code Site

This is a GitHub-ready static code version of the current Framer site.

## Local

Double-click **`~/Applications/ReDInAStrikE.app`** (drag it to the Dock once and
it is a single click from then on). It guarantees exactly one local server and
opens the site in your default browser — reusing the existing tab rather than
piling up new ones.

The app serves the working tree directly, so whatever is saved in `src/` and
`public/` is what you see; no build step is involved.

From the terminal:

```bash
./scripts/serve-local.sh            # start/reuse the server, then open the window
./scripts/serve-local.sh --ensure   # start it only if it is not running (agents: use this)
./scripts/serve-local.sh --status   # what is running right now
./scripts/serve-local.sh --stop     # stop every local server for this project
./scripts/make-mac-app.sh           # rebuild the .app (after moving the project
                                    # or changing public/favicon.svg)
```

Environment overrides: `REDINASTRIKE_PORT` (default `5173`) and
`REDINASTRIKE_BROWSER` (`default` | `safari` | `chrome` | `system`). Chrome gets
a true chrome-less `--app` window; Safari has no such mode, so it opens a normal
window — use Safari's **File → Add to Dock** if you want a chrome-less web app.

`npm run dev` still runs the original node server on the same port, if node is
installed. The app deliberately uses `scripts/dev-server.py` instead, which
needs nothing beyond the python3 that ships with macOS; both render identical
HTML.

### On Windows

Install Node 24 or later and run `node server.mjs`, then open <http://127.0.0.1:5173/>.
Nothing else has to be installed to look at the site. Write `npm.cmd` instead of
`npm` in PowerShell, which does not run npm's script by default. `serve-local.sh`
and `make-mac-app.sh` are for the Mac only.

The checks (`npm.cmd run audit:…`) and the scripts that make pictures draw on the
graphics card there as well, through Direct3D (`scripts/graphics-card.mjs`; a new
script takes its switches from there). Direct3D needs ten seconds and more for shaders
that Metal has in a moment: a check that waits for one may run out of time while the
computer is busy. What a check does in Safari's engine is better run on the Mac:
Playwright's WebKit is not installed on the PC, and the one for Windows is not Safari
either (`--engines=chromium` leaves it out where a check knows the switch). The font
scripts need `uv`, the films `ffmpeg`. Pictures made on Windows differ a little from
the Mac's, by a few levels or a trace of softness: make those of one set on one machine.

### On two machines

**A name that ends in a space and one or two digits never reaches Git:** `Frame 1.png`,
`Slide 12.png`, a folder `Alt Control 2`, also `Screenshot 2026-12-30 at 1.23.45 PM.png`.
`.gitignore` takes it for a copy that iCloud has made. The picture is seen on the
machine it lies on, and is missing on the other one and on the public site. Give it
another name before it goes into `public/`: `frame-1.png`.

## Build

```bash
npm install
npm run build
```

The generated site is written to `dist/`, which is not committed. This is only for
looking at a production build here (`npm run preview`): the public site is built
by GitHub, see [GitHub Pages](#github-pages).

Production builds bundle and minify the entry modules, share common modules,
and combine stylesheets in their original cascade order. Asset filenames include
content hashes. Authored `src/` remains readable; the development server still
serves it directly. Callback names are preserved because the render scheduler
uses them to suspend footer work outside the viewport.

`scripts/optimize-lossless-images.mjs` regenerates the verified lossless image
variants with Sharp. It retains original dimensions and fallbacks, skips images
with embedded color profiles, and rejects any decoded RGBA difference. The
verification manifest is `reference/lossless-image-verification.json`.

For an unchanged baseline served on a separate local port, run
`node scripts/audit-performance-equivalence.mjs BASELINE_URL CANDIDATE_URL` to
compare pixel fields, content, geometry, screenshots, and requested code bytes.
`npm run audit:route-content -- BASELINE_URL CANDIDATE_URL` compares all entry
routes in Chromium and WebKit. `npm run audit:lossless-images -- CANDIDATE_URL`
also verifies browser color management. The measured results and known baseline
test failures are in `reference/performance-2026-09-21/REPORT.md`.

## Print mockup engine

Pitchfork and Untitled Sans include a deferred interactive print preview above
their original plates. Use **Book / Sheet**, drag or the focused canvas's arrow
keys, and **Paper & light** to change the presentation. Presets can be saved and
loaded as JSON. Original artwork is always available from the viewer.

Open `?printMockup=1` on the local site, or press **Shift+M**, for the print studio
with publication selection and a local page-image picker. Images are sorted by
filename in reading order. The first page sets the paper aspect ratio; differently
proportioned pages fit inside it without stretching.

Publication data and stock presets live in `src/print-mockup-data.js`. Rendering,
controls and lifetime management are separate modules. See
[`reference/print-mockup-research.md`](reference/print-mockup-research.md) for the
reference cases, interaction brief, current scope and verification limits.

```bash
npm run audit:print-assets
npm run audit:print-mockup
# Or create an offline fixture for manual inspection:
node scripts/print-mockup-fixture.mjs
```

## Fonts

The site packages Minion Pro Regular in `public/fonts/` and loads it through
`@font-face`, so the typography is stable after deploying to GitHub Pages.

## GitHub Pages

This repo uses the free GitHub Pages project URL:

```text
https://redhong01.github.io/ReDInAStrike.com/
```

**Every push to `main` is published.** GitHub builds the site and puts it online a
few minutes later (`.github/workflows/publish.yml`; Red, 30 December 2026). Nothing
has to be built or committed by hand, and unfinished work that is pushed is public
too. A commit alone, without a push, changes nothing online. When a build fails, the
site stays as it was. The runs and their logs are under the repository's **Actions**
tab; **Run workflow** there publishes `main` once more.

**Settings -> Pages -> Source** has to stay on **GitHub Actions**. Leave **Custom
domain** empty unless you later buy and configure a domain.

GitHub Pages lets a browser keep a file for ten minutes, which cannot be changed.
Whoever comes back later loads about half of what the front page needs once more (0.9
to 2.4 MB in three measured visits), although nothing has changed, because GitHub's
servers do not all give a file the same tag. After a push it is all of it. Whoever was
there within the last ten minutes may still see the old state; that goes for you as
well, right after a push. A reload brings the new page; a picture or film replaced
under its old name can stay the old one until the ten minutes are over. To see
everything anew at once: ⌥⌘R in Safari, ⇧⌘R in Chrome.

**The scripts and styles of the last week stay online beside the new ones.** A page that
is open during a push goes on with its old scripts and fetches some of them only when it
needs them, for the booklets for instance; without them these stay shut until the page is
loaded anew. So the build on GitHub takes over from the site that is online what has made
way in the last seven days (`scripts/older-files.mjs`, at most 100 MB), and
`src/files.json` says what belongs to which. Nothing is kept in visitors' browsers. If a
text has to be off the site at once, old scripts included, set `DAYS` to 0 there for one
push.

**`sw.js` has to stay on the site.** `scripts/build.mjs` makes it from
`scripts/service-worker.js`; delete neither. From 30 December 2026 a script of that
name kept the site's files in its visitors' browsers, until Red took it back. The one
that is there now deletes those files and then removes itself. A browser that still
has the old script gets the new one at its next visit, and it goes to work as soon as
that visitor has left the site: in the middle of a visit it cut off pictures that were
still loading. If `sw.js` were missing, or if GitHub sent visitors on to a domain of
the site's own, such a browser would keep the old script and its files, and could show
the site as it was then when there is no connection.

The front page loads small cuts of the fonts (`scripts/cut-fonts.py`): run it again
after new Chinese in About, or after `scripts/subset-chinese-font.py`.

Until 30 December 2026 a build was made by hand and committed in `docs/`. That folder
is gone; the last of it is in the history (`git show 18b3ade:docs/index.html`).

## Preserve playable project pages

DAD (`/ongoing-game-project/`), Slow’em Down (`/game-prototype/`), and Curtain
(`/bns_gdd/`) include local Unity games alongside their case-study text. Keep
`projectPlayableMarkup()` in the case-study renderer when changing the article
layout. The homepage drawer reuses that renderer; an Access link alone does not
replace the embedded game.

After changing the detail renderer or a game package, build the site and run:

```sh
npm run audit:playable -- http://127.0.0.1:4174
```

The check starts all three Unity builds, verifies fullscreen and narrow-screen
bounds, and checks that closing a drawer removes its game frame. Replace game
packages as matched HTML/loader/framework/data/WASM sets. Slow’em Down's copied
package hashes are recorded in its `package-verification.json`.
