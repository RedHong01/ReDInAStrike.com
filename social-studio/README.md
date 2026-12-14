# ReDInAStrikE · Vertical print motion studio

A separate, local 1080 × 1920 recording environment for the six full-flip mockups from `~/Downloads/print-mockup-recordings/full-flip`. The production portfolio and its paper-rendering modules remain unchanged.

## Design

- Original vector logo from `public/assets/logo-vector.svg`, self-hosted Minion Pro and Courier Prime, the site's ink and warm paper tones. The red film edition carries its own gray surface and red title accent.
- A common editorial hierarchy, title and date, material description, folio and turn-progress rule. Top 194 px and bottom 299 px are deliberately left free of essential content; small metadata is inset from the right.
- Open two-page spread (not the website's narrow folded single-page mode), centered and scaled in a purpose-built portrait stage. Real stock properties, wrapper, film shader, grip solver, drag response, and gravity/spring settling remain live.
- All pages and covers, not a highlight excerpt. Pauses between turns are shortened for social video. Source clips are silent; no music is added.

## Exports

See `exports/` for the six ready-to-upload H.264 MP4s, PNG covers, and per-book capture reports. Every export is 1080×1920, 30 fps, yuv420p, BT.709, fast-start MP4; the capture clock advances two 1/60-second physics ticks per video frame.

| Publication | Turns | Duration |
|---|---:|---:|
| Pitchfork | 10 | 29.0 s |
| Untitled Sans | 8 | 23.3 s |
| Enlargements (rice-paper wrapper) | 10 | 35.2 s |
| OFF SCREEN (metallic silver on red PET) | 6 | 15.2 s |
| OFF SCREEN (paper) | 6 | 14.7 s |
| Hohhot | 8 | 19.7 s |

## Repeat recording

With the website's development server running, open:

http://127.0.0.1:5173/social-studio/export.html

Select **Render all six**, or use **Preview** then **Render current**. The page runs the real WebGL print engine and its pointer handlers with a fixed animation clock. It encodes 1080×1920 frames with WebCodecs H.264, creates a title-matched PNG cover, and verifies each page turn landed before continuing. The current Chrome/Chromium supports this export path.

Download each publication's H.264, Cover PNG, and Report links, then run:

```sh
./social-studio/package-reels.sh ~/Downloads
```

This remuxes each elementary video stream without re-encoding and writes a correctly timed 30 fps MP4 into `exports/`; copies covers and reports; validates dimensions, frame count, duration and landed turns. Original downloads and source videos are not modified.
