import {
  BINARY_MOTION_DEFAULTS,
  buildBinaryOrder,
  constrainBinaryGridSize,
  readBinaryColors,
  smooth01,
} from "./binary-surface-core.js?v=20260905-perf1"
import { PUBLISHED_DITHER_CONFIG } from "./dither-default.js?v=20260905-perf1"
import { renderCard as renderDitherCard } from "./dither-engine.js?v=20260905-perf1"
import { supportingReadableSections } from "./readable-source-sections.js"
import { editorialReadableSections } from "./editorial-readable-sections.js"
import { bnsGddSections } from "./bns-gdd-sections.js"
import { dadSections } from "./dad-sections.js"
import { slowSections } from "./slow-sections.js"
import { butterSections } from "./butter-sections.js"
import { pitchforkPlates, specimenPlates } from "./booklet-plates.js"
import { type3Projects, type3CaseStudies } from "./type3-cases.js"
import { enhancePrintMockups, destroyPrintMockups, preloadPrintMockup, printSectionRenderers, stagePrintMockups } from "./print-mockup-entry.js"
import { printStills } from "./print-stills.js"
import { mediaSizes } from "./media-sizes.js"
import { tbcSections } from "./tbc-sections.js"
import { myfridgeSections } from "./myfridge-sections.js"
import { shroomSections } from "./shroom-sections.js"
import { extraSectionRenderers } from "./extra-section-renderers.js"
import { rebuiltCaseStudies } from "./rebuilt-case-studies.js"
import { sbhCaseStudies, sbhCopyTranslations } from "./sbh-sections.js"
import { sbhSectionRenderers } from "./sbh-renderers.js"
import { extendInstrumentCase, instrumentCopyTranslations } from "./instrument-sections.js"
import { instrumentSectionRenderers } from "./instrument-renderers.js"
import { prototypeHeroMarkup, projectPrototypes } from "./prototype-embeds.js"
import { enhanceProjectTables } from "./table-row-focus.js"
import { losslessImagePairs } from "./lossless-image-pairs.js"
import { pictureRelayPrepare, pictureRelayPlay, pictureRelayReset, preloadPictureRelays } from "./picture-relay.js"
import {
  clearStackedProjectBar,
  isStackedProjectBar,
  paintStackedProjectBar,
  planStackedProjectBar,
  refitStackedProjectBar,
  projectBarColumn,
} from "./stacked-project-bar.js"
import {
  boundDrawer,
  captureDrawerScene,
  driveDrawerMotion,
  drawerSheetLength,
  playDrawerClosing,
  playDrawerOpening,
  resizeDrawer,
  unboundDrawer,
} from "./project-drawer-motion.js"
import {
  boundaryMetrics,
  boundaryVisibility,
  readViewportBoundaryContext,
  viewportBoundsForCard,
} from "./viewport-boundary-core.js?v=20260905-perf1"

const navItems = [
  { label: "Game", detail: "Rapid Prototype / Alt Control", hash: "game" },
  { label: "Ongoing", detail: "Latest Personal Project", hash: "ongoing" },
  { label: "Interaction", detail: "UI & UX Prototype / Plugin", hash: "interaction" },
  { label: "Graphic", detail: "Prints / Motion", hash: "graphic" },
  { label: "Resume", detail: "CV / Contact", hash: "resume" },
]

const CATALOG_DEFAULT_EAGER_IMAGE_COUNT = 2
const CATALOG_FILTER_EAGER_IMAGE_COUNT = 12
const PROJECT_PREVIEW_FILTER_VALUE = "project-preview"
const PROJECT_PREVIEW_FILTER_MUTED_ATTRIBUTE = "data-project-preview-filter-muted"
const PROJECT_PREVIEW_PREVIOUS_FILTER_ATTRIBUTE = "data-project-preview-previous-filter"
const PROJECT_PREVIEW_ACTIVE_ATTRIBUTE = "data-project-preview-active"
const PROJECT_PREVIEW_HEADER_SEAM_ATTRIBUTE = "data-project-preview-header-seam"
const PROJECT_PREVIEW_ABOUT_SEAM_ATTRIBUTE = "data-project-preview-about-seam"
const DITHER_CATEGORY_ENTER_ATTRIBUTE = "data-dither-category-enter-reveal"
const MEDIA_DOMINANT_SAMPLE_MAX = 42
const MEDIA_DOMINANT_ALPHA_MIN = 24
const MEDIA_DOMINANT_CACHE_LIMIT = 96
const MEDIA_EDGE_SAMPLE_RATIO = 0.08
const MEDIA_EDGE_SAMPLE_MIN_PX = 2
// Keep the original edge-to-header anchor motion in the same temporal range as
// the surface reveal so the full-bleed expansion still reads as physically
// rising out of the viewport edge.

const projects = [
  {
    pageTitle: "Serial Deminer",
    displayTitle: "ArtCenter Game Jam Submission",
    date: "10/29/2024",
    path: "/serialdeminer",
    navHash: "game",
    image: "assets/framer-live/serial-deminer.png",
    titleLogo: "assets/framer-live/serial-deminer.png",
    // Where the drawn logo sits in its transparent PNG (top, bottom as a
    // share of the height) and the PNG's height/width, measured from the
    // file: the copy beside it centres on the artwork, not on empty PNG.
    pictureInk: [0.0437, 0.8624],
    pictureAspect: 458 / 1024,
    // The picture is the logo: where its drawn logo sits in it (x, y, width,
    // height as shares). Where cards stack, the folding bar shrinks the
    // picture itself into the mini bar's logo (stacked-project-bar.js).
    pictureLogo: [0.0273, 0.0437, 0.9561, 0.8188],
    imageFit: "contain",
    imageScale: 0.90,
    mediaBackground: "#f4a000",
  },
  {
    pageTitle: "Pitchfork",
    displayTitle: "Magazine Design",
    date: "12/9/2024",
    path: "/pitchfork",
    navHash: "graphic",
    image: "assets/framer-live/pitchfork.jpg",
    // The masthead cut from the issue's cover (booklets/pitchfork-01.jpg).
    titleLogo: "assets/case-study/pitchfork-wordmark.png",
    // Where the picture draws the project's name on plain ground, the bar's own
    // colour (x, y, width, height as shares): stacked, that name itself goes to
    // the mini bar (stacked-project-bar.js).
    pictureName: [8 / 552, 6 / 694, 540 / 552, 146 / 694],
    imagePosition: "center top",
    // A print piece sits whole on the card's paper white, not cropped to the
    // card's edges with its type against them (Red, 2026-12-19). Contain plus
    // a scale is the one fit the CSS and the dither/snow engines draw alike.
    imageFit: "contain",
    imageScale: 0.86,
  },
  {
    pageTitle: "Build and Shoot",
    displayTitle: "Analog Game",
    date: "11/15/2024",
    path: "/analog-game",
    typeSystem: "build-and-shoot",
    navHash: "game",
    image: "assets/framer-live/analog-game.png",
  },
  {
    pageTitle: "MyFridge",
    displayTitle: "UI/UX Prototype",
    date: "4/29/2024",
    path: "/myfridge",
    navHash: "interaction",
    image: "assets/framer-live/my-fridge.png",
    titleLogo: "assets/case-study/title-logos/my-fridge.svg",
    imageFit: "contain",
    imageScale: 0.86,
  },
  {
    pageTitle: "Assets Hub",
    displayTitle: "Production Design",
    date: "8/14/2024",
    path: "/assethub",
    typeSystem: "apple-system",
    navHash: "interaction",
    image: "assets/case-study/assets-hub/poster.jpg",
    imageFit: "contain",
    imageScale: 0.86,
  },
  {
    pageTitle: "Curtain",
    displayTitle: "Curtain",
    date: "3/26/2026-Present",
    path: "/curtain",
    typeSystem: "curtain",
    navHash: "ongoing",
    image: "assets/framer-live/youtube-pjbu-hq.jpg",
    webglEmbed: "curtain-play/",
  },
  {
    pageTitle: "Frontroomsss",
    displayTitle: "Individual Game Project",
    date: "10/2/2026-Present",
    path: "/frontrooms-3d",
    navHash: "ongoing",
    // The game's own vector lockup (Frontrooms3D Assets/Brand), so the logo
    // relay below lands on exactly what the static picture draws. The picture
    // copies widen its viewBox (-248.5 -49.5 1462 291) so the lockup is drawn
    // at 66% of the picture box wherever the picture appears (Red,
    // 2026-12-19: too big); the title logo keeps the tight file.
    image: "assets/case-study/frontroomsss/logo-picture.svg",
    titleLogo: "assets/case-study/frontroomsss/logo.svg",
    // The game's title relay plays on the picture when the card opens
    // (picture-relay.js): the bar arrives with this wordmark-only lockup.
    pictureRelay: { wordmark: "assets/case-study/frontroomsss/logo-picture-wordmark.svg" },
    pictureInk: [0.2285, 0.7233],
    pictureAspect: 291 / 1462,
    pictureLogo: [248.5 / 1462, 49.5 / 291, 965 / 1462, 192 / 291],
    // Shown in the game's own type, not the site's (project-type-systems.css).
    typeSystem: "frontroomsss",
    imageFit: "contain",
    mediaBackground: "#f4df3b",
  },
  {
    pageTitle: "Build n Shoot",
    displayTitle: "Game Design Document",
    date: "12/9/2024",
    path: "/bns_gdd",
    typeSystem: "build-and-shoot",
    navHash: "game",
    image: "assets/framer-live/analog-game.png",
  },
  {
    pageTitle: "The Mystery of Instrument",
    displayTitle: "Service Game UI Prototype",
    date: "3/10/2026",
    path: "/service-game-ui",
    typeSystem: "instrument",
    navHash: "interaction",
    image: "assets/framer-live/service-game-ui-2026-a.png",
    titleLogo: "assets/case-study/title-logos/the-mystery-of-instrument.svg",
    pictureName: [159 / 1024, 152 / 576, 697 / 1024, 206 / 576],
  },
  {
    pageTitle: "Super99",
    displayTitle: "Alternative Controller Game Prototype",
    date: "11/4/2025-Present",
    path: "/alt-controller-2025-a",
    navHash: "ongoing",
    image: "assets/framer-live/alt-controller-2025-a.png",
    titleLogo: "assets/case-study/title-logos/super99.png",
  },
  {
    pageTitle: "Shroom Pot Showdown",
    displayTitle: "Alternative Controller Game Prototype",
    date: "3/30/2026-Present",
    path: "/shroom-pot-showdown",
    typeSystem: "shroom-pot",
    navHash: "ongoing",
    image: "assets/case-study/shroom-gameplay.png",
    imagePosition: "center center",
  },
  {
    pageTitle: "Space Bounty Hunter",
    displayTitle: "MMORPG Design & UI Prototype",
    date: "3/10/2026",
    path: "/service-game-ui-2",
    typeSystem: "space-bounty-hunter",
    navHash: "interaction",
    image: "assets/framer-live/service-game-ui-2026-b.png",
    titleLogo: "assets/case-study/title-logos/space-bounty-hunter.svg",
    // The name's share of the logo's height: the year and the barcode are part
    // of the logo (Red, 2026-12-20), and the name is set as large as a logo
    // that is only a name.
    titleLogoName: 110 / 174,
  },
  {
    pageTitle: "SushiGo",
    displayTitle: "Alternative Controller Game Prototype",
    date: "11/4/2025-Present",
    path: "/alt-controller-2025-b",
    typeSystem: "apple-system",
    navHash: "ongoing",
    image: "assets/framer-live/alt-controller-2025-b.png",
    titleLogo: "assets/case-study/title-logos/sushigo.png",
  },
  {
    pageTitle: "Slow'em Down",
    displayTitle: "Game Prototype",
    date: "3/10/2026-Present",
    path: "/game-prototype",
    navHash: "ongoing",
    image: "assets/framer-live/game-prototype-2026.png",
    titleLogo: "assets/case-study/title-logos/slow-em-down.svg",
    webglEmbed: "innovative-game-mechanic-redw/",
  },
  {
    pageTitle: "Butter Beatdown 2",
    displayTitle: "Alternative Controller Final Project",
    date: "12/10/2025",
    path: "/butter-beatdown",
    typeSystem: "butter-beatdown",
    navHash: "game",
    image: "assets/case-study/butter-logo.png",
    titleLogo: "assets/case-study/butter-logo.png",
    pictureLogo: [0, 0, 1, 1],
    pictureAspect: 451 / 1341,
    imageFit: "contain",
    imageScale: 0.78,
    mediaBackground: "#f3ead3",
  },
  {
    pageTitle: "Squirrel Samurai",
    displayTitle: "Alternative Controller Game Prototype",
    date: "11/4/2025",
    path: "/alt-controller-2025-c",
    navHash: "game",
    image: "assets/framer-live/alt-controller-2025-c.png",
  },
  {
    pageTitle: "To Be Chosen",
    displayTitle: "Narrative Design Document",
    date: "3/10/2025",
    path: "/to-be-chosen",
    typeSystem: "to-be-chosen",
    navHash: "game",
    image: "assets/framer-live/narrative-doc-2025-a.png",
    // The title as set in the deck: Besley, outlined from its Figma text.
    titleLogo: "assets/case-study/title-logos/to-be-chosen.svg",
    pictureName: [253 / 1024, 451 / 576, 520 / 1024, 49 / 576],
  },
  {
    pageTitle: "DAD",
    displayTitle: "Ongoing Game Project",
    date: "11/4/2025-Present",
    path: "/ongoing-game-project",
    typeSystem: "dad",
    navHash: "ongoing",
    image: "assets/framer-live/ongoing-game-project.png",
    titleLogo: "assets/case-study/title-logos/dad.svg",
    imageFit: "contain",
    mediaBackground: "#2f2f2f",
    // Keep the playable build on the same Pages origin as the portfolio so
    // the project remains playable even when the separate Unity repository's
    // Pages deployment is unavailable.
    webglEmbed: "dad/",
  },
  {
    pageTitle: "Narrative Design Document",
    displayTitle: "Narrative Design Document",
    date: "3/10/2025",
    path: "/narrative-design-document",
    navHash: "ongoing",
    image: "assets/framer-live/narrative-doc-2025-b.jpeg",
    imagePosition: "center top",
    imageFit: "contain",
    imageScale: 0.86,
  },
  // Enlargements, OFF SCREEN and Hohhot (Type 3, Fall 2026): src/type3-cases.js.
  ...type3Projects,
]

const routeMap = new Map(projects.map((project) => [project.path, project]))
// Preserve the old Assets Hub address without duplicating its card.
routeMap.set("/uiux-prototype", routeMap.get("/assethub"))
const catalogProjectEntries = projects.map((project, originalIndex) => ({ project, originalIndex }))
const catalogEntryDateOrder = (a, b) => {
  const dateDelta = projectDateRank(b.project) - projectDateRank(a.project)
  return dateDelta || a.originalIndex - b.originalIndex
}
const catalogProjectEntriesNewestFirst = [...catalogProjectEntries].sort(catalogEntryDateOrder)
const catalogProjectEntriesByCategory = new Map()
catalogProjectEntriesNewestFirst.forEach((entry) => {
  const category = entry.project.navHash
  const entries = catalogProjectEntriesByCategory.get(category) || []
  entries.push(entry)
  catalogProjectEntriesByCategory.set(category, entries)
})
const filterableProjectHashes = new Set(projects.map((project) => project.navHash))
const CATALOG_FILTER_EXIT_MS = 430
const CATALOG_FILTER_ENTER_MS = 560
const CATALOG_FILTER_STAGGER_MS = 28
const CATALOG_HALFTONE_DELAY_MS = 120
const CATALOG_HALFTONE_DRAW_MS = 1400
const CATALOG_MUTED_HOVER_MS = 356
const CATALOG_COLOR_SNOW_EXIT_COVER_MS = 140
const CATALOG_COLOR_SNOW_ENTER_COVER_MS = 220
const CATALOG_COLOR_SNOW_ENTER_DEFER_MS = 54
const CATALOG_COLOR_SNOW_SWAP_OVERLAP_MS = 128
const CATALOG_COLOR_SNOW_VIEWPORT_MARGIN = 620
const CATALOG_ENTER_DITHER_READY_MAX_WAIT_MS = 320
const CATALOG_RULE_SCROLL_SETTLE_MS = 120
const ACTIVE_COLOR_RESTORE_READY_ATTRIBUTE = "data-active-color-restore-ready"
const BINARY_HANDOFF_SKIP_ATTRIBUTE = "data-binary-handoff-skip"
// Ignore tiny jitter-frame weight changes so subpixel boundary drift does not
// continuously flip transition direction while scrolling.
const PROJECT_RULE_WEIGHT_UPDATE_EPSILON = 0.004
// How quickly the sticky lead's interior catches up with the edge that the
// scroll has already moved. ~90ms of trail: enough for the copy to read as
// settling rather than snapping, short enough that it is finished by the time
// a reader stops scrolling.
const PROJECT_DETAIL_HEADER_EASE_SPEED = 11
const PROJECT_DETAIL_HEADER_EASE_EPSILON = 0.001
// A flick can move the edge faster than the interior can follow. Cap how far
// behind it is allowed to fall, so the copy is never still laid out for a
// tall card inside a bar that has already collapsed around it.
const PROJECT_DETAIL_HEADER_EASE_MAX_TRAIL = 0.22
// Thickness of the article's closing rule (.project-detail-drawer::after).
const PROJECT_DETAIL_SEAM_RULE_PX = 1
// The incoming rule takes the seam over once it is within this distance of
// the lead's edge: one rule width plus half a pixel of row rounding, so the
// lead's blended rule and the incoming rule never paint on adjacent rows
// (a 2px line) or on the same row (where the difference blend erases it).
const PROJECT_DETAIL_SEAM_HANDOVER_PX = 1.5
const NAV_HOVER_SCROLL_DELAY_MS = 180
const SECTION_SCROLL_MIN_MS = 620
const SECTION_SCROLL_MAX_MS = 1380
const SECTION_SCROLL_DISTANCE_RATIO = 0.28
const SECTION_SCROLL_INPUT_GRACE_MS = 90
const SECTION_SCROLL_MAGNET_SUPPRESS_MS = 780
const HOME_RETURN_COVER_MS = 620
const HOME_RETURN_REVEAL_MS = 680
const HOME_RETURN_FONT_READY_MS = 520
const HOME_RETURN_READY_TIMEOUT_MS = 1100
const PROJECT_EXPAND_MIN_MS = 420
const PROJECT_EXPAND_MAX_MS = 780
const PROJECT_EXPAND_DISTANCE_RATIO = 0.34
const PROJECT_EXPAND_MASK_FADE_MS = 260
// Keep the paint-only colour wipe mounted for its full visual lifetime. The
// CSS values are mirrored here so the state teardown never truncates a slow,
// physical-looking edge motion.
const PROJECT_PREVIEW_SURFACE_DURATION_MS = 740
const PROJECT_PREVIEW_SURFACE_RETRACT_DURATION_MS = 280
// The site's one black (`--rich-black` in styles.css), for colours JS writes.
const RICH_BLACK = Object.freeze({ css: "rgb(0, 17, 34)", red: 0, green: 17, blue: 34 })
const PROJECT_PREVIEW_EXIT_SOURCE_REVEAL_MS = 150
const PROJECT_PREVIEW_EXIT_FADE_MS = 120
const ROUTE_EXIT_SNOW_MAX_CELLS = 76000
const ROUTE_EXIT_SNOW_MIN_COLUMNS = 144
const ROUTE_EXIT_SNOW_SOFTNESS = 0.105
const ROUTE_EXIT_SNOW_INK_NOISE = 0.18
const HALFTONE_RENDER_MARGIN = 1100
const HALFTONE_PROGRESS_STEPS = 260
const HALFTONE_LOGICAL_COLUMNS = 132
const HALFTONE_RENDER_FRAME_BUDGET_MS = 4.5
const HALFTONE_SOURCE_CACHE_LIMIT = 64
const PROJECT_RULE_UPDATE_MARGIN = 280
// Quiet time after the last scroll-driven header change before the header
// publishes "settled" to geometry consumers.
const HEADER_TRACK_SETTLE_MS = 140
// The nav switches layout (full ↔ titles) around 0.7 of the header's interior
// progress, with a dead band, so a scroll resting near the threshold cannot
// flip it back and forth.
const HEADER_COMPACT_ENTER = 0.74
const HEADER_COMPACT_EXIT = 0.66
const HEADER_VISUAL_STYLE_PROPERTIES = new Set([
  "--header-height",
  "--logo-size",
  "--nav-scale",
  "--detail-opacity",
  "--glass-alpha",
  "--glass-blur",
  "--header-glass-shadow-alpha",
  "--header-rule-alpha",
  // With HEADER_ONLY_PROPERTIES in performance-prelude.js: only the header
  // reads these, so they are written on it and not on the root element, where
  // each frame of its fold would restyle the whole page.
  "--header-flow-gap",
  "--header-full-height",
  "--header-compact-height",
  "--header-interior-height",
  "--header-interior-logo-size",
])

function projectDateRank(project) {
  const rawDate = String(project.date || "").trim()
  if (/present/i.test(rawDate)) return Number.POSITIVE_INFINITY

  const match = rawDate.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (!match) return 0

  const [, month, day, year] = match
  return Date.UTC(Number(year), Number(month) - 1, Number(day))
}

function normalizeCatalogFilter(hash) {
  return hash && filterableProjectHashes.has(hash) ? hash : null
}

function getCatalogProjectEntries(category = null) {
  const normalizedCategory = normalizeCatalogFilter(category)

  if (!normalizedCategory) {
    return catalogProjectEntries.map((entry) => ({ ...entry, muted: false }))
  }

  const matching = (catalogProjectEntriesByCategory.get(normalizedCategory) || [])
    .map((entry) => ({ ...entry, muted: false }))
  const muted = catalogProjectEntriesNewestFirst
    .filter(({ project }) => project.navHash !== normalizedCategory)
    .map((entry) => ({ ...entry, muted: true }))

  return [...matching, ...muted]
}

function catalogRowsMarkup(category = null) {
  const entries = getCatalogProjectEntries(category)
  const rows = []
  const eagerImageLimit = normalizeCatalogFilter(category)
    ? CATALOG_FILTER_EAGER_IMAGE_COUNT
    : CATALOG_DEFAULT_EAGER_IMAGE_COUNT

  for (let index = 0; index < entries.length; index += 2) {
    const first = entries[index]
    const second = entries[index + 1]
    const rowHash = category
      ? index === 0
        ? normalizeCatalogFilter(category)
        : ""
      : first.originalIndex === 0
        ? "game"
        : first.originalIndex === 14
          ? "ongoing"
          : ""

    rows.push(`
      <section class="project-row" id="${rowHash}">
        ${projectCard(first.project, first.originalIndex, index, { muted: first.muted, eagerImageLimit })}
        ${second ? projectCard(second.project, second.originalIndex, index + 1, { muted: second.muted, eagerImageLimit }) : ""}
      </section>`)
  }

  return rows.join("")
}

// Section preview rail implementations live with the drawer chapter lifecycle below.

const drawerSectionRailState = {
  drawer: null, rail: null, popover: null, activeButton: null, token: 0,
  scrollHandler: null, resizeHandler: null, resizeObserver: null, syncFrame: 0,
}

// Temporary product toggle: keep the drawer overview rail implementation in
// place while disabling its mount until the placement is signed off.
const DRAWER_SECTION_RAIL_ENABLED = false

function drawerSectionRailSections(drawer) {
  if (!drawer) return []
  const selector = "section.framer-case-section, section.gdd-section, section.case-section, section.case-study-flow-section"
  const all = [...drawer.querySelectorAll(selector)]
  return all.filter((section) => !section.parentElement?.closest(selector))
}

function hideDrawerSectionPreview(immediate = false) {
  const state = drawerSectionRailState
  state.token += 1
  state.activeButton?.removeAttribute("data-active")
  state.activeButton = null
  if (!state.popover) return
  state.popover.classList.remove("is-visible")
  state.popover.setAttribute("aria-hidden", "true")
  if (immediate) state.popover.style.visibility = "hidden"
}

function destroyDrawerSectionPreviewRail() {
  const state = drawerSectionRailState
  hideDrawerSectionPreview(true)
  state.resizeObserver?.disconnect()
  if (state.scrollHandler) window.removeEventListener("scroll", state.scrollHandler)
  if (state.resizeHandler) window.removeEventListener("resize", state.resizeHandler)
  state.rail?.remove(); state.popover?.remove()
  Object.assign(state, { drawer: null, rail: null, popover: null, scrollHandler: null, resizeHandler: null, resizeObserver: null })
}

function showDrawerSectionPreview(button) {
  const state = drawerSectionRailState
  const index = Number(button?.dataset.previewTarget)
  const section = drawerSectionRailSections(state.drawer)[index]
  if (!button || !section || !state.popover) return
  state.activeButton?.removeAttribute("data-active")
  state.activeButton = button; button.setAttribute("data-active", "true")
  const title = section.querySelector("h2, h3, .gdd-h2, .sbh-sub")?.textContent?.replace(/\s+/g, " ").trim() || section.getAttribute("aria-label") || `Section ${index + 1}`
  const summary = section.querySelector("p")?.textContent?.replace(/\s+/g, " ").trim() || ""
  const kicker = document.createElement("span"); kicker.className = "drawer-section-preview-popover__kicker"; kicker.textContent = "SECTION"
  const heading = document.createElement("strong"); heading.className = "drawer-section-preview-popover__title"; heading.textContent = title
  const excerpt = document.createElement("p"); excerpt.className = "drawer-section-preview-popover__summary"; excerpt.textContent = summary
  state.popover.replaceChildren(kicker, heading, excerpt)
  state.popover.setAttribute("aria-hidden", "false")
  state.popover.style.setProperty("--section-preview-accent", getComputedStyle(state.drawer).getPropertyValue("--project-detail-theme").trim() || "var(--ink)")
  state.popover.style.visibility = "hidden"; state.popover.classList.add("is-visible")
  const token = ++state.token
  requestAnimationFrame(() => {
    if (state.token !== token || state.activeButton !== button) return
    const br = button.getBoundingClientRect(); const pr = state.popover.getBoundingClientRect()
    const top = clamp(br.top + br.height / 2 - pr.height / 2, 12, Math.max(12, innerHeight - pr.height - 12))
    state.popover.style.left = `${Math.max(12, Math.min(innerWidth - pr.width - 12, br.right + 14))}px`
    state.popover.style.top = `${top}px`; state.popover.style.visibility = "visible"
  })
}

function syncDrawerSectionPreviewRail() {
  const state = drawerSectionRailState; const drawer = state.drawer
  if (!drawer?.isConnected || !state.rail?.isConnected) return
  const sections = drawerSectionRailSections(drawer)
  // The drawer sits in a contained grid row, which becomes the fixed
  // containing block for the rail. Resolve the logo edge in that same
  // coordinate space so the index keeps the same left edge as the brand at
  // every scroll position and breakpoint.
  const containingRect = drawer.parentElement?.getBoundingClientRect?.() || drawer.getBoundingClientRect()
  const brandRect = document.querySelector("[data-home-logo]")?.getBoundingClientRect?.()
  if (brandRect) {
    state.rail.style.left = `${brandRect.left - containingRect.left}px`
  }
  // `contain: layout` on the grid row makes fixed descendants resolve in the
  // row's coordinate space. Convert viewport centre to that local space.
  state.rail.style.top = `${innerHeight / 2 - containingRect.top}px`
  const drawerRect = drawer.getBoundingClientRect()
  const viewportVisible = drawerRect.bottom > 0 && drawerRect.top < innerHeight
  state.rail.toggleAttribute("data-outside", !viewportVisible)
  const nearDrawerEnd = drawerRect.bottom <= innerHeight + 180
  state.rail.toggleAttribute("data-collapsed", nearDrawerEnd)
  const headerBottom = siteState.headerVisualBottom || 0
  let activeIndex = 0
  sections.forEach((section, index) => {
    const button = state.rail.querySelector(`[data-preview-target="${index}"]`); if (!button) return
    const rect = section.getBoundingClientRect(); button.hidden = rect.height <= 0
    if (rect.top <= headerBottom + 24) activeIndex = index
  })
  state.rail.querySelectorAll("[data-preview-target]").forEach((button) => {
    button.toggleAttribute("data-active", Number(button.dataset.previewTarget) === activeIndex)
  })
  if (drawer.dataset.drawerState === "closing" || drawer.dataset.drawerState === "closed") hideDrawerSectionPreview(true)
}

function ensureDrawerSectionPreviewRail(drawer) {
  if (!drawer) return
  if (!DRAWER_SECTION_RAIL_ENABLED) {
    if (drawerSectionRailState.drawer === drawer) destroyDrawerSectionPreviewRail()
    return
  }
  const state = drawerSectionRailState
  if (state.drawer && state.drawer !== drawer) destroyDrawerSectionPreviewRail()
  state.drawer = drawer
  let rail = drawer.querySelector(":scope > .drawer-section-preview-rail")
  if (!rail) { rail = document.createElement("aside"); rail.className = "drawer-section-preview-rail"; rail.setAttribute("aria-label", "Project section preview index"); drawer.appendChild(rail) }
  state.rail = rail
  if (!state.popover) { state.popover = document.createElement("aside"); state.popover.className = "drawer-section-preview-popover"; state.popover.setAttribute("aria-live", "polite"); state.popover.setAttribute("aria-hidden", "true"); document.body.appendChild(state.popover) }
  const sections = drawerSectionRailSections(drawer)
  rail.replaceChildren(...sections.map((section, index) => { const button = document.createElement("button"); button.type = "button"; button.className = "drawer-section-preview-rail__dash"; button.dataset.previewTarget = String(index); button.setAttribute("aria-label", `Preview ${section.querySelector("h2, h3")?.textContent?.trim() || section.getAttribute("aria-label") || `section ${index + 1}`}`); return button }))
  if (!rail.dataset.bound) {
    rail.dataset.bound = "true"
    rail.addEventListener("pointerover", (event) => { const button = event.target.closest?.("[data-preview-target]"); if (button && !button.contains(event.relatedTarget)) showDrawerSectionPreview(button) }, { passive: true })
    rail.addEventListener("pointerout", (event) => { if (!event.relatedTarget || !rail.contains(event.relatedTarget)) hideDrawerSectionPreview() }, { passive: true })
    rail.addEventListener("focusin", (event) => { const button = event.target.closest?.("[data-preview-target]"); if (button) showDrawerSectionPreview(button) })
    rail.addEventListener("focusout", (event) => { if (!rail.contains(event.relatedTarget)) hideDrawerSectionPreview() })
    rail.addEventListener("click", (event) => { const button = event.target.closest?.("[data-preview-target]"); const section = drawerSectionRailSections(drawer)[Number(button?.dataset.previewTarget)]; if (!button || !section) return; event.preventDefault(); const top = section.getBoundingClientRect().top + scrollY - (siteState.headerVisualBottom || 0) - 12; scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? "auto" : "smooth" }) })
  }
  state.scrollHandler ||= () => { hideDrawerSectionPreview(true); syncDrawerSectionPreviewRail() }; state.resizeHandler ||= () => syncDrawerSectionPreviewRail()
  window.addEventListener("scroll", state.scrollHandler, { passive: true }); window.addEventListener("resize", state.resizeHandler, { passive: true })
  state.resizeObserver?.disconnect(); state.resizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(syncDrawerSectionPreviewRail) : null; state.resizeObserver?.observe(drawer)
  syncDrawerSectionPreviewRail()
}

const framerProjectDetails = {
  "/myfridge": {
    year: "2024 Spring",
    title: "MyFridge",
    category: "UI/UX Prototype",
    routeImage: "assets/framer-routes/04-myfridge.jpg",
    leadImage: "assets/framer-live/my-fridge.png",
    leadAlt: "MyFridge mobile app interface overview",
    summary:
      "A refrigerator management and food-waste monitoring app prototype for tracking purchases, freshness status, storage planning, and shopping decisions.",
    points: [
      "Team project by Red, Mika, and Kaiyi.",
      "Research includes problem statement, interviews, insights, persona, competitor analysis, user flow, and wireframes.",
      "Final output includes high-fidelity mobile screens for onboarding, inventory, receipt scanning, waste tracking, and item details.",
    ],
    blocks: [
      {
        title: "Problem",
        body: "Fresh food often exceeds its shelf life because users do not plan purchase quantity, storage, and cooking timing clearly enough. The prototype focuses on reducing waste of both money and food.",
      },
      {
        title: "How Might We",
        body: "How might an app help users organize refrigerator storage, raw materials, leftovers, freshness reminders, meal plans, and shopping plans in one coherent flow?",
      },
    ],
  },
  "/assethub": {
    year: "2024 Spring",
    title: "AssetHub",
    category: "Interaction Prototype",
    routeImage: "assets/framer-routes/05-assethub.jpg",
    leadImage: "assets/framer-live/youtube-pjbu-hq.jpg",
    leadAlt: "AssetHub interface prototype",
    summary:
      "An interaction prototype for managing large collections of digital assets across online and offline resource locations.",
    points: [
      "Targets images, videos, 3D models, and text resources across multiple devices and platforms.",
      "Explores a concise system for locating and organizing files without losing context.",
      "Prototype documentation is presented through a layered interface and embedded design preview.",
    ],
    blocks: [
      {
        title: "Overview",
        body: "Managing vast collections of digital assets can become overwhelming and time-consuming. AssetHub proposes a central place that helps users target resources efficiently.",
      },
      {
        title: "Interaction",
        body: "The page frames the tool as a practical interface system rather than a marketing concept, emphasizing access, file context, and cross-platform organization.",
      },
    ],
  },
  "/pitchfork": {
    year: "2024 Fall",
    title: "Pitchfork Magazine",
    category: "Graphic Design",
    routeImage: "assets/framer-routes/06-pitchfork.jpg",
    leadImage: "assets/framer-live/pitchfork.jpg",
    leadAlt: "Pitchfork magazine cover design",
    summary:
      "A print-focused graphic design exercise reimagining a Pitchfork magazine cover with a high-contrast editorial hierarchy.",
    points: [
      "Cover subject: Beyonce, Cowboy Carter.",
      "Format explores masthead scale, editorial image cropping, barcode placement, and magazine-cover typography.",
      "The design uses a restrained black-and-white system to keep the image and title hierarchy dominant.",
    ],
    blocks: [
      {
        title: "Graphic System",
        body: "The page centers a single magazine cover as the finished artifact, with visual emphasis on typographic proportion, portrait placement, and print layout balance.",
      },
      {
        title: "Output",
        body: "The final cover is presented as a clean editorial object rather than a process-heavy case study.",
      },
    ],
  },
}

const caseStudyDetails = {
  "/ongoing-game-project": {
    year: "2025\u2013Present",
    title: "DAD",
    category: "Game Design / Systems / Playtest Analysis",
    summary: { en: "A survival game about a year of being helped. You shoot coins at the bills chasing you and buy the ground under your feet; your father clears what you cannot reach, and every time he does it goes on a tab you settle at the end of the year.", zh: "一个关于“被帮助的一年”的生存游戏。你用硬币射击追着你的账单，买下脚下的土地；父亲会替你清掉够不着的账单，而他每帮一次，都会记在账上，到年底一次算清。" },
    heroImage: null,
    heroAlt: "DAD gameplay grid with money and survival state",
    audience: {
      goal: { en: "Players should feel help as relief in January and as weight by December: every coin they accept makes this month easier and the ending harder.", zh: "玩家应该在一月把帮助当作解脱，到十二月却感到它的重量：每接受一枚硬币，这个月就轻松一点，结局就更难一点。" },
      audience: { en: "Solo players of short arcade survival games like Vampire Survivors who also want the systems to carry a story, the way Papers, Please does.", zh: "喜欢《吸血鬼幸存者》这类短局街机生存游戏、同时希望系统本身能讲故事（就像《请出示文件》那样）的单人玩家。" },
      map: { target: { label: "DAD", x0: -0.92, x1: -0.18, y0: -0.3, y1: 0.7 }, groups: [{ label: "Vampire Survivors players", x: -0.5, y: 0.05, core: true }, { label: "Papers, Please players", x: -0.55, y: 0.5, core: true }, { label: "Twin-stick shooter fans", x: 0.3, y: 0.55 }] },
    },
    points: [
      { label: "Iteration", en: "Testers could not tell when DAD became the enemy, so making that turn readable is the iteration I am on now.", zh: "测试者分辨不出 DAD 是什么时候变成敌人的，所以让这个转折变得看得懂，是我现在正在做的迭代。" },
      { label: "My role", en: "My project from system diagram to playable build: design, economy and tuning.", zh: "从系统图到可玩版本都是我的项目：设计、经济系统和数值调校。" },
    ],
    sections: dadSections,
    access: "Play the current build. The tuned values on this page are the ones in it.",
  },
  "/game-prototype": {
    year: "2026 Spring",
    title: "Slow\u2019em Down",
    category: "Game Prototype / Innovative Mechanic",
    summary: { en: "An old woman is about to walk onto a level crossing and a train is already coming. You cannot move her and you cannot stop it — you can drop a pocket of slowed time on one part of the scene and buy the seconds to do something about it.", zh: "一位老奶奶正要走上铁道口，火车已经开过来了。你不能移动她，也拦不住火车——你能做的，是在场景的某一处放下一团减慢的时间，替自己争取几秒钟去做点什么。" },
    heroImage: null,
    heroAlt: "Slow\u2019em Down local time-slow zone",
    audience: {
      goal: { en: "Players should feel the comic panic of an accident assembling in front of them, and the relief of buying just enough seconds to stop it. The skill is noticing early, not reacting fast.", zh: "玩家应该感受到一场意外在眼前一点点成形时那种带点滑稽的慌张，以及刚好争取到几秒、及时阻止它的如释重负。技巧在于及早察觉，而不是反应快。" },
      audience: { en: "Solo players of quick, dark-comic puzzle games like Dumb Ways to Die, and fans of time-bending action like Superhot who enjoy reading a scene and stepping in once.", zh: "喜欢《Dumb Ways to Die》这类短促黑色幽默解谜的单人玩家，以及喜欢《Superhot》这类操控时间玩法、享受“先读懂场景再出手一次”的玩家。" },
      map: { target: { label: "Slow’em Down", x0: -0.92, x1: -0.12, y0: -0.78, y1: 0.2 }, groups: [{ label: "Dumb Ways to Die players", x: -0.52, y: -0.42, core: true }, { label: "Superhot players", x: -0.5, y: 0.52 }, { label: "Casual puzzle players", x: 0.12, y: -0.62 }] },
    },
    points: [
      { label: "Iteration", en: "Slowing the whole scene left nothing to decide; cutting it to local zones turned it into a choice of target.", zh: "减慢整个场景让玩家无从选择；把它缩成局部区域后，它变成了“选目标”的决定。" },
      { label: "Playtest", en: "Two of three sessions agreed the train works and the other setups do not yet; the kitchen level is my answer on paper.", zh: "三次测试里有两次得出同样的结论：火车那一段成立，其他设置还不行；厨房关是我在纸上给出的答案。" },
    ],
    sections: slowSections,
    access: "Playable on itch.io. The tuned values on this page are the ones in that build.",
  },
  "/shroom-pot-showdown": {
    year: "2026 Spring",
    title: "Shroom Pot Showdown",
    category: "Alternative Controller / Two Player",
    summary: { en: "Two players share one pot: the mushroom leans and bounces to escape while the chopstick player tracks, catches, and holds it long enough to eat. The controller turns body movement into the timing and prediction of a chase.", zh: "两名玩家共用一口锅：蘑菇倾身、弹跳着逃跑，筷子玩家则追踪、夹住它，而且要夹得够久才能吃掉。控制器把身体动作变成了追逐中的时机与预判。" },
    heroImage: "assets/case-study/shroom-gameplay.png",
    heroAlt: "Shroom Pot Showdown shared pot gameplay",
    audience: {
      goal: { en: "Two players should feel a chase they read in each other’s bodies: the mushroom’s lean, the chopsticks’ hesitation, and the laugh when a catch slips.", zh: "两名玩家应该感受到一场从对方身体上读出来的追逐：蘑菇的倾身、筷子的迟疑，以及一夹落空时的大笑。" },
      audience: { en: "Friends side by side at showcases and parties who like physical, local multiplayer: the crowd for Overcooked-style couch play and alternative-controller arcades.", zh: "在展会和聚会上并排玩的朋友，喜欢身体参与的本地多人游戏——也就是《胡闹厨房》式沙发游戏和另类控制器街机的那群玩家。" },
      map: { target: { label: "Shroom Pot Showdown", x0: 0.18, x1: 0.95, y0: -0.88, y1: -0.05 }, groups: [{ label: "Couch co-op players", x: 0.6, y: -0.32, core: true }, { label: "Alt-controller showcase visitors", x: 0.52, y: -0.7, core: true }, { label: "Motion game players", x: -0.3, y: -0.25 }] },
    },
    points: [
      { label: "Iteration", en: "In March, leaning forward tipped the view instead of moving the mushroom; we remapped the ball, and in April it became the favourite controller, 10 of 19.", zh: "三月时，身体前倾只会让画面倾斜，蘑菇并不前进；我们重新映射了瑜伽球，到了四月，它成了最受欢迎的控制器（19 人中 10 人）。" },
      { label: "My role", en: "Team C: I built the yoga-ball base and gyro, and reworked the controller calibration between rounds.", zh: "Team C：我做了瑜伽球底座和陀螺仪，并在两轮测试之间重做了控制器校准。" },
    ],
    sections: shroomSections,
    access: "Both recordings are on this page. The playtest numbers come from the team's two survey rounds, 22 March and 5–22 April 2026.",
  },
  "/alt-controller-2025-a": {
    year: "2025 Fall",
    title: "Super99",
    category: "Game Design / Data Mapping / Physical Input",
    summary: { en: "A supermarket shift at the checkout. Read what the customer wants — the brand, the size, sugar-free, the discount they expect — find it on the shelf and scan it before their patience runs out. Product data stops being a menu and becomes a decision under pressure.", zh: "一场超市收银台前的轮班。读懂顾客要什么——品牌、尺寸、无糖、他们期待的折扣——在货架上找到它，并在顾客失去耐心之前扫码。商品数据不再是一张菜单，而是一个在压力下做出的决定。" },
    heroImage: null,
    heroAlt: "Super99 Figma pitch showing cashier and scanner concept",
    audience: {
      goal: { en: "Players should feel the pressure of a queue and the small pride of reading a request right the first time.", zh: "玩家应该感受到排队的压力，以及第一次就读对顾客需求时那一点小小的得意。" },
      audience: { en: "Casual players and learners who enjoy job simulators like Supermarket Simulator and want to understand product information by using it.", zh: "喜欢《超市模拟器》这类职业模拟游戏的休闲玩家和学习者，他们想在使用中读懂商品信息。" },
      map: { target: { label: "Super99", x0: -0.92, x1: -0.1, y0: -0.88, y1: -0.12 }, groups: [{ label: "Supermarket Simulator players", x: -0.48, y: -0.36, core: true }, { label: "Learners", x: -0.7, y: -0.72, core: true }, { label: "Overcooked players", x: 0.55, y: -0.42 }] },
    },
    points: [
      { label: "Design decision", en: "I kept product data off menus: every field decides which physical item you take from the shelf, with a barcode scanner as the input.", zh: "我不让商品数据停留在菜单上：每一个字段都决定你从货架上拿哪一件实物，输入方式则是条码扫描枪。" },
      { label: "My role", en: "Solo: concept, data design and the Unity build.", zh: "个人项目：概念、数据设计和 Unity 制作。" },
    ],
    sections: [
      {
        kind: "copy-grid",
        left: {
          title: "Player Job",
          en: "The player receives a customer request, finds the item, checks name, size, brand, quantity, and filters, then completes the sale before patience runs out.",
          zh: "玩家接收顾客需求，依名称、尺寸、品牌、数量与过滤条件找到商品，再在耐心耗尽前完成交易。",
        },
        right: {
          title: "Design Focus",
          en: "I did not want product data to sit on a menu. Name, size, brand, quantity, and special requirements determine which physical item the player chooses and whether the customer accepts it.",
          zh: "我不希望商品资料只停留在选单上。名称、尺寸、品牌、数量与特殊需求，应该直接决定玩家从货架上拿哪一件商品，以及顾客是否接受它。",
        },
      },
      {
        kind: "source-breakdown",
        title: "From a Customer Request to a Checkout Decision",
        source: "FIGMA / DATA GAME PITCH / 67:113",
        lead: { en: "I started from the customer’s side of the counter: a product, a quantity, and the conditions a cashier has to check. Taking an item and scanning its barcode turns those details into an answer the customer can accept or refuse, so every sale is a small test of how well the player read the request.", zh: "我从柜台另一侧的顾客出发：一件商品、一个数量，以及收银员必须核对的条件。拿起商品、扫描条码，会把这些细节变成顾客可以接受或拒绝的回应，所以每一笔交易，都是在检验玩家有没有读懂需求。" },
        blocks: [
          { title: "Request Fields", en: "The request can specify product name, size, brand, quantity, gluten-free or sugar-free requirements, and discount conditions. These fields are meant to change what the player takes from the shelf.", zh: "顾客需求可以指定商品名称、尺寸、品牌、数量、无麸质或无糖条件，以及折扣条件。这些栏位应该改变玩家从货架上拿取的商品。" },
          { title: "Cashier Pressure", en: "Customer patience turns a data lookup into a timed decision. The pitch also explores the tension between earning more and honoring a discount instead of treating the sale as a neutral database operation.", zh: "顾客耐心把资料查找变成限时决策。Pitch 也探索多赚钱与执行折扣之间的张力，而不是把交易当成中性的资料库操作。" },
          { title: "Learning Emphasis", en: "The board frames the project as a learning-focused data game. The player learns the relationship between a request, a product attribute, a barcode, and the customer’s response through repeated checkout decisions.", zh: "这张板把专案定位成以学习为重点的资料游戏。玩家透过重复结帐决策，理解需求、商品属性、条码与顾客回应之间的关系。" },
          { title: "Why a Scanner", en: "A scanner makes the decision physical: the player commits to one product with a gesture every cashier knows, and the customer answers at once. Reading, choosing and committing happen in the hands rather than on a menu.", zh: "扫描枪让决定变成实体的动作：玩家用每个收银员都熟悉的手势认定一件商品，顾客立刻给出回应。读懂、选择和确认，都发生在双手之间，而不是在菜单上。" },
        ],
      },
      {
        kind: "flow",
        title: "Player Loop / Design Target",
        steps: [
          ["Request", "Read customer fields", "读取顾客栏位"],
          ["Shelf", "Find the physical match", "找到货架上的匹配物件"],
          ["Scan", "Map input to feedback", "把输入映射到回馈"],
          ["Decision", "Verify, sell, or retry", "验证、售出或重试"],
        ],
      },
      {
        kind: "callout",
        kicker: "Player experience",
        title: "What the Loop Teaches",
        en: "Request, shelf, scan, response: each pass through the loop teaches one more link between what a customer says, what a product label shows and what the barcode confirms. The player learns product data by being wrong in front of a customer, not by reading a list.",
        zh: "需求、货架、扫描、回应：每走一次这个循环，玩家就多学会一层联系——顾客说的话、商品标签上写的内容、条码确认的结果。玩家是在顾客面前出错、再修正的过程中学会读懂商品数据，而不是靠背一张清单。",
      },
    ],
    access: "A solo data game: the pitch, the player loop and the checkout decision are on this page.",
  },
}

// Short supporting pages use the same evidence order as the four review cases.
// They stay deliberately narrow where the local archive does not contain a
// matched playtest or a complete interaction recording.
Object.assign(caseStudyDetails, {
  "/myfridge": {
    year: "2024 Spring",
    title: "MyFridge",
    category: "UI/UX Prototype",
    summary:
      "A fridge app for people in their first job who live alone: food comes in from the receipt instead of a shopping list, the app warns before anything goes off, and a weekly report puts the waste in dollars.",
    heroImage: null,
    heroAlt: "MyFridge onboarding screen",
    points: [
      "Group 4 in Interaction 1 (IxD 101), Spring 2024: Kaiyi, Mika, Allen and me.",
      "Picked from three candidate problems, then narrowed by seven interviews.",
      "I put together the findings and drew one of the two wireframe sets.",
      "No shopping list anywhere: almost nobody we interviewed keeps one.",
    ],
    sections: myfridgeSections,
    access: "Made with Kaiyi, Mika and Allen for Interaction 1 (IxD 101), Spring 2024.",
  },
  "/to-be-chosen": {
    year: "2025 Spring \u2192 Fall",
    title: "To Be Chosen",
    category: "Narrative Design / Multi-POV Structure",
    summary: { en: "A cheer squad’s bus breaks down on the way home and the driver goes missing. Every beat is played through whichever girl is carrying the scene, so each of them ends holding an incomplete account — and the player is the only one who sees all of them.", zh: "一支啦啦队在回家路上遇上巴士抛锚，司机随后失踪。每一段剧情都通过当时承担这场戏的那个女孩来体验，于是每个人最后都只握有一份不完整的经过——而玩家是唯一看见全部的人。" },
    heroImage: null,
    heroAlt: "To Be Chosen POV switch chart",
    audience: {
      goal: { en: "Players should feel dread coming from the world, never from the girls, and the unease of being the only one who holds the whole picture.", zh: "玩家应该感受到恐惧来自这个世界、而不是女孩们之间，以及“只有自己握有全貌”的那种不安。" },
      audience: { en: "Players of choice-driven, multi-perspective horror like Until Dawn and The Quarry, often played on a couch with friends calling out the choices.", zh: "喜欢《直到黎明》《采石场惊魂》这类选择驱动、多视角恐怖游戏的玩家——常常是几个朋友坐在沙发上一起喊着做选择。" },
      map: { target: { label: "To Be Chosen", x0: -0.5, x1: 0.6, y0: -0.4, y1: 0.45 }, groups: [{ label: "Until Dawn players", x: 0.12, y: 0.05, core: true }, { label: "Narrative adventure fans", x: -0.28, y: -0.32, core: true }, { label: "Horror fans", x: -0.35, y: 0.72 }] },
    },
    points: [
      { label: "Iteration", en: "One girl who saw everything became a mystery she solved for the player, so I rebuilt it around five limited viewpoints.", zh: "一个看见一切的女孩，等于替玩家解开了谜，所以我把它重建成五个有限视角。" },
      { label: "My role", en: "Narrative Director on a team of four: I owned the perspective structure and wrote the revision pass.", zh: "四人团队中的叙事总监：我负责视角结构，并亲自写了修订方案。" },
    ],
    sections: tbcSections,
    access: "Written with Jinqi Chang, Kris Kuerten and Bedi Ruan for Storytelling For Games, Fall 2025.",
  },
  "/analog-game": {
    year: "2024 Fall",
    title: "Build and Shoot",
    category: "Analog Game / Rules and Systems",
    summary: "A turn-based game for up to four players on a floating 15 × 15 island. Players move with cards, build territory, manage inventory weight, and shoot across a board that changes with every turn.",
    heroImage: "assets/framer-live/analog-game.png",
    heroAlt: "Build and Shoot analog game board and rules reference",
    points: ["Player action: spend a turn moving, building, managing weight, or shooting.", "Design question: how much rule memory can the board ask for before the turn stops being readable?", "Current version: the GDD and rules are available; a matched playtest recording is still needed before I describe a final result."],
    sections: supportingReadableSections["/analog-game"],
    access: "The fourth-iteration GDD documents the rules and playtest concerns. A recorded match is still needed to show the complete turn sequence in use.",
  },
  "/curtain": {
    year: "2026 Spring → Present",
    title: "Curtain",
    category: "Game Prototype / Spatial Rules",
    summary: { en: "A horror game about building a house room by room while something outside asks to be let in: “I’m so cold, may I come in?” Rooms that touch fuse into one space, doors appear where they meet, and every opening you make for light or passage is also a way in.", zh: "一个“一间一间盖房子”的恐怖游戏，而屋外有个东西一直在请求进来：“我好冷，可以让我进来吗？”相接的房间会融合成一个空间，门会出现在它们交会的地方，而你为了光线或通行打开的每一个口子，也都是它进来的路。" },
    heroImage: null,
    heroAlt: "Curtain spatial prototype grid and units",
    audience: {
      goal: { en: "Players should feel hospitality turn into threat: the house they built to be comfortable is the house the visitor walks into.", zh: "玩家应该感受到“待客”变成威胁：为了住得舒服而盖起来的房子，正是访客走进来的那座房子。" },
      audience: { en: "Solo players of slow, domestic horror, the audience for That’s Not My Neighbor and Five Nights at Freddy’s, who also like shaping their own space.", zh: "喜欢缓慢、居家式恐怖的单人玩家——《那不是我的邻居》《玩具熊的五夜后宫》的受众——同时也喜欢亲手塑造自己的空间。" },
      map: { target: { label: "Curtain", x0: -0.92, x1: -0.12, y0: -0.35, y1: 0.62 }, groups: [{ label: "That’s Not My Neighbor players", x: -0.5, y: 0.05, core: true }, { label: "Five Nights at Freddy’s fans", x: -0.5, y: 0.45, core: true }, { label: "Cozy builders", x: -0.3, y: -0.66 }] },
    },
    points: [
      { label: "Iteration", en: "My first version ran on windows and daylight money; the current build rebuilds the house around rooms that fuse, with doors only where three cells meet.", zh: "我的第一版靠窗户和阳光赚钱运转；现在的版本把房子重建为会融合的房间，只有在三格相接处才会出现门。" },
      { label: "My role", en: "I designed the rules and built the game, with a second contributor in the repository.", zh: "规则由我设计、游戏由我制作，仓库里还有一位合作者参与。" },
    ],
    sections: supportingReadableSections["/curtain"],
    access: "Open the playable build below to try the house-building half of the game.",
  },
  "/bns_gdd": {
    year: "2024 Fall",
    title: "Build n Shoot",
    category: "Analog Game / Game Design Document",
    summary: { en: "The rulebook for Build n Shoot, rebuilt so a new player can learn the game from the page: the component key, the turn, the purchase matrix and the AI guards’ behaviour, each set as live type.", zh: "Build n Shoot 的规则书，重建成新玩家看着页面就能学会的样子：元件图例、回合流程、购买矩阵和 AI 守卫的行为，全部用可读的文字排版。" },
    heroImage: null,
    heroAlt: "Build n Shoot design document",
    points: [
      { label: "Player", en: "Two to four players who like tactics with a little chaos: strategy fans, achievers and hunters, fantasy fans.", zh: "两到四名喜欢带点混乱的战术游戏的玩家：策略爱好者、成就型与杀手型玩家、奇幻题材爱好者。" },
      { label: "Experience", en: "Movement builds the battlefield: every square you cross is territory, and territory buys the cover you fight from.", zh: "移动就是在搭建战场：你走过的每一格都是领地，而领地换来你作战时依靠的掩体。" },
      { label: "Iteration", en: "Four iterations: an inventory, then AI guards, then guard behaviour rewritten as clear situations.", zh: "四次迭代：先加入物品栏，再加入 AI 守卫，最后把守卫行为改写成清楚的情境规则。" },
      { label: "My role", en: "Designed, written and playtested by me.", zh: "由我设计、撰写并组织试玩。" },
    ],
    sections: bnsGddSections,
    access: "The case study for the game itself is on the Build and Shoot page.",
  },
  "/pitchfork": {
    year: "2024 Fall",
    title: "Pitchfork Magazine",
    category: "Editorial Design / Typography",
    summary:
      "A full twenty-page issue, not a cover study. The brief was to rebuild an existing music publication\u2019s editorial system \u2014 masthead, grid, image treatment, typographic hierarchy \u2014 and then run an entire issue through it without the system breaking.",
    heroImage: null,
    heroAlt: "Pitchfork magazine issue",
    // The magazine leads the case as an interactive object (print-mockup.js).
    // Opens on the contents spread, the strongest first image of the issue.
    printMockup: { publication: "pitchfork", start: 2 },
    points: [
      "Twenty pages: a cover, nine spreads and a back, laid out as eleven print sheets.",
      "Black and white throughout, so hierarchy has to come from scale and position alone.",
      "The masthead sets the measure; every interior page is built against it.",
    ],
    sections: [
      {
        kind: "copy-grid",
        left: {
          title: "The System First",
          en: "I started with the masthead, because on a music magazine it is the one element that has to survive every cover. Once its proportion was fixed, it set the measure for the grid, and the interior pages were built against that measure rather than designed one at a time.",
          zh: "我從刊頭開始，因為在一本音樂雜誌上，它是唯一必須撐過每一期封面的元素。刊頭的比例一旦定下來，網格的基準也就定了；之後的內頁是依著這個基準長出來的，而不是一頁一頁單獨設計。",
        },
        right: {
          title: "Why Black and White",
          en: "Working without colour removes the easiest way to make a page look organised. What is left is scale, weight and position \u2014 which is the part of editorial design I wanted to be forced to get right.",
          zh: "不用顏色，就等於放棄了讓版面看起來有秩序的最省事的手段。剩下的只有尺度、字重與位置\u2014\u2014而那正是我希望被逼著做對的那部分編輯設計。",
        },
      },
      pitchforkPlates,
    ],
    access: "The issue is shown here as the print sheets it was laid out on.",
  },
  "/butter-beatdown": {
    year: "2025 Fall",
    title: "Butter Beatdown 2: No Churning Back",
    category: "Alternative Controller / Fabrication / Physical Computing",
    summary: { en: "A waist-high wooden butter churn you play by churning to a beat. Andrew built the first controller out of a laundry basket and wrote the game; I designed and built the second generation and the physical computing inside it.", zh: "一台齐腰高的木制搅乳桶，玩法是跟着节拍搅动。Andrew 用洗衣篮做了第一代控制器，也写了游戏；第二代控制器和里面的电路则由我设计和制作。" },
    heroImage: null,
    heroAlt: "Butter Beatdown 2 controller",
    audience: {
      goal: { en: "Players should feel churning as labour and as rhythm at once, and laugh at how hard they are working.", zh: "玩家应该同时感受到搅动是体力活、也是节奏，并为自己这么卖力而笑出来。" },
      audience: { en: "Anyone at a showcase table: party and rhythm players who want a game they understand from the object in front of them, not from a tutorial.", zh: "展会桌前的任何人：喜欢聚会游戏和节奏游戏、希望靠眼前的物件而不是教程就能看懂的玩家。" },
      map: { target: { label: "Butter Beatdown 2", x0: -0.15, x1: 0.9, y0: -0.9, y1: -0.08 }, groups: [{ label: "Showcase visitors", x: 0.42, y: -0.66, core: true }, { label: "Party game players", x: 0.62, y: -0.3, core: true }, { label: "Rhythm game players", x: 0.1, y: 0.35 }] },
    },
    points: [
      { label: "Iteration", en: "Andrew’s laundry basket proved the motion; my wooden barrel made it feel like a real churn.", zh: "Andrew 的洗衣篮证明了这个动作成立；我的木桶让它真正有了搅乳桶的手感。" },
      { label: "My role", en: "I led the second-generation controller — design, fabrication and wiring — with Andrew on the game.", zh: "我主导了第二代控制器的设计、制作和布线，Andrew 负责游戏本身。" },
    ],
    sections: butterSections,
    access: "Built with Andrew Villasenor for Alternative Controllers, Fall 2025.",
  },
  "/alt-controller-2025-b": {
    year: "2025 Fall",
    title: "SushiGo",
    category: "Alternative Controller / VisionOS Prototype",
    summary: { en: "A sushi counter you work with your bare hands: pick up the knife, cut the salmon, lay the slice on rice, plate it and send it out. On Apple Vision Pro there is no controller — your grip, your wrist and your aim are the whole interface.", zh: "一个用双手经营的寿司吧台：拿起刀、切三文鱼、把鱼片放到米饭上、装盘、出餐。在 Apple Vision Pro 上没有任何控制器——你的抓握、手腕和目光就是全部的操作界面。" },
    heroImage: "assets/framer-live/alt-controller-2025-b.png",
    heroAlt: "SushiGo spatial cooking prototype",
    audience: {
      goal: { en: "Players should feel the satisfaction of a clean cut, and a kitchen that runs on their own two hands.", zh: "玩家应该感受到一刀切好的满足，以及一个完全靠自己双手运转的厨房。" },
      audience: { en: "People trying spatial computing for the first time, and fans of hands-on job sims like Job Simulator and Cooking Simulator VR.", zh: "第一次接触空间计算的人，以及喜欢《工作模拟》《料理模拟器 VR》这类亲手操作的职业模拟游戏的玩家。" },
      map: { target: { label: "SushiGo", x0: -0.92, x1: -0.1, y0: -0.9, y1: -0.1 }, groups: [{ label: "Job Simulator players", x: -0.46, y: -0.38, core: true }, { label: "Vision Pro first-timers", x: -0.66, y: -0.74, core: true }, { label: "Cooking sim fans", x: 0.3, y: -0.25 }] },
    },
    points: [
      { label: "Iteration", en: "Leap Motion hand tracking first, then Apple Vision Pro, where a grasp holds food and a look-and-pinch presses buttons.", zh: "先用 Leap Motion 做手部追踪，再转到 Apple Vision Pro：抓握用来拿食物，看向并捏合用来按按钮。" },
      { label: "My role", en: "The first version was made with Susan and Conred; I designed the gesture sequence and the interface.", zh: "第一版与 Susan、Conred 合作完成；手势流程和界面由我设计。" },
    ],
    sections: supportingReadableSections["/alt-controller-2025-b"],
    access: "Read the serving sequence before the platform notes. The current version uses the verified visionOS interaction materials.",
  },
  "/alt-controller-2025-c": {
    year: "2025 Fall",
    title: "Squirrel Samurai",
    category: "Alternative Controller / Physical Computing",
    summary: { en: "A two-player duel fought with your feet. Each squirrel samurai attacks and defends by direction, and stepping on a floor pedal commits your body to a lane before the hit lands, so every strike is a small bet you make standing up.", zh: "一场用双脚进行的双人对决。每只松鼠武士都按方向进攻和防守，踩下地面踏板，就等于在攻击落下之前用身体选定一条路线，所以每一击都是你站着下的一个小赌注。" },
    heroImage: "assets/framer-live/alt-controller-2025-c.png",
    heroAlt: "Squirrel Samurai physical controller prototype",
    audience: {
      goal: { en: "Players should feel commitment: the body picks a lane before the hit, so every strike is a bet made standing up.", zh: "玩家应该感受到“决断”：身体在出手之前就选好了路线，所以每一击都是站着下的赌注。" },
      audience: { en: "Two players side by side who like quick local duels: the crowd for Nidhogg and for fighting games at a party.", zh: "喜欢快节奏本地对决、并排站着玩的两名玩家——聚会上玩《Nidhogg》和格斗游戏的那群人。" },
      map: { target: { label: "Squirrel Samurai", x0: 0.2, x1: 0.95, y0: -0.45, y1: 0.58 }, groups: [{ label: "Nidhogg players", x: 0.58, y: 0.12, core: true }, { label: "Fighting game fans", x: -0.45, y: 0.72 }, { label: "Party players", x: 0.66, y: -0.62 }] },
    },
    points: [
      { label: "Iteration", en: "Players read attacks at once but hesitated on defence, so my next build separates the defence pedal and its feedback.", zh: "玩家一眼就能读懂攻击，却在防守上犹豫，所以我的下一版会把防守踏板和它的反馈单独拆出来。" },
      { label: "My role", en: "I designed the pedal mapping and the attack and defence feedback.", zh: "踏板映射以及攻防反馈都由我设计。" },
    ],
    sections: [
      { kind: "copy-grid", left: { title: "Body as Direction", en: "The controller uses four buttons and floor pedals. A step strengthens a directional attack, so the player’s body commits to a lane before the result appears.", zh: "控制器使用四个按键与地面踏板。踩下踏板会强化一个方向的攻击，因此玩家在结果出现前，先用身体选定一条路线。" }, right: { title: "What Players Read", en: "Players understood the attack and the damage it did almost at once. Defence was where they hesitated, which told me the problem was feedback, not the pedal: a block has to look as decisive as a hit.", zh: "攻击与造成伤害的回馈通常能被理解。防御比较不清楚，下一轮应该单独测试防御踏板与它的回馈。" } },
      { kind: "flow", title: "Input → Result", steps: [["Step", "Commit to a direction", "踩下踏板选定方向"], ["Attack", "Strengthen the action", "强化攻击"], ["Hit", "Read damage feedback", "阅读伤害回馈"], ["Defend", "Check the other pedal", "确认另一个防御踏板"]] },
      { kind: "callout", kicker: "Design problem", title: "Making Defence Readable", en: "My next build splits attack and defence into separate short tasks. Before each action the player points to the direction they expect, and the feedback has to confirm it, so both moves read as clearly as the hit already does.", zh: "把攻击与防御拆成两个短任务。玩家行动前先指出预期方向，再记录回馈是否确认了这个预期。" },
    ],
    access: "A two-player floor-pedal duel: the input, the attack read and the defence change are on this page.",
  },
  "/service-game-ui": {
    year: "2026 Spring",
    title: "The Mystery of Instrument",
    category: "Service Game UI Prototype",
    summary: "A service-game interface prototype. The case study focuses on how a player reads a task and acts through the interface; the long recording remains supporting evidence rather than a claim about the whole game loop.",
    heroImage: "assets/framer-live/service-game-ui-2026-a.png",
    heroAlt: "The Mystery of Instrument service game interface",
    audience: {
      goal: { en: "Players should feel an inheritance becoming theirs: every song they play restores a piece of their father’s instrument, and of his memory.", zh: "玩家应该感受到一份遗产慢慢变成自己的：每演奏一首歌，就修好父亲乐器的一部分，也找回一段他的记忆。" },
      audience: { en: "Mobile players who love music, collection and story, the audience for Deemo and Cytus, with orchestras for those who want to play alongside others.", zh: "热爱音乐、收藏和故事的手游玩家——《Deemo》《Cytus》的受众——乐团玩法则留给想和别人一起玩的人。" },
      map: { target: { label: "The Mystery of Instrument", x0: -0.75, x1: 0.35, y0: -0.85, y1: 0.08 }, groups: [{ label: "Deemo and Cytus players", x: -0.3, y: -0.28, core: true }, { label: "Collection gacha players", x: 0.15, y: -0.6, core: true }, { label: "Rhythm game regulars", x: 0.05, y: 0.45 }] },
    },
    points: ["Player task: read the service state and choose the next interface action.", "Design question: which information must be visible before a player can complete the task?", "Current version: interface material is confirmed; a full game loop and measured outcome are still open."],
    sections: [
      { kind: "copy-grid", left: { title: "Task First", en: "The interface is organized around one task. The player needs to know what is pending, what can be selected, and what confirms completion.", zh: "介面圍繞一個任務來整理。玩家需要知道什麼尚未完成、可以選什麼，以及什麼會確認完成。" }, right: { title: "Evidence Boundary", en: "The available recording is long and does not yet show a complete loop. The next short walkthrough should end with the service result.", zh: "目前錄影很長，還沒有展示完整循環。下一段短錄影需要一路拍到服務結果。" } },
      { kind: "callout", title: "Next Evidence", en: "Add a short task recording with the starting state, the player’s selection, and the confirmation state. Keep the long archive as optional reference.", zh: "加入一段短任務錄影，包含起始狀態、玩家選擇與確認狀態。長錄影保留作為選讀資料。" },
    ],
    access: "The interface is the current case focus. A short task walkthrough is the next useful recording.",
  },
  "/narrative-design-document": {
    year: "2025 Spring",
    title: "Untitled Sans",
    category: "Type Specimen / Editorial Layout",
    summary: "A type specimen booklet exploring Untitled Sans through letterform observation, editorial references, and page-level composition.",
    heroImage: "assets/framer-live/narrative-doc-2025-b.jpeg",
    heroAlt: "Untitled Sans type specimen booklet",
    printMockup: { publication: "specimen", start: 1 },
    points: ["Design task: make letterform behaviour visible through scale, rhythm, and layout.", "Design question: how can a specimen show the type system instead of only displaying a font name?", "Current version: the booklet is a graphic and type case, separate from To Be Chosen narrative design."],
    sections: [
      specimenPlates,
      { kind: "copy-grid", left: { title: "Type as Material", en: "The booklet studies the typeface through its shapes, spacing, and repeated text. Reference images and the Under the Skin comparison give the pages a visual question before the specimen becomes a catalogue.", zh: "小冊子透過字形、字距與重複文字研究這套字體。參考圖片與 Under the Skin 的比較先提出視覺問題，再讓 specimen 成為目錄。" }, right: { title: "Layout Goal", en: "Scale, crop, and page rhythm should make the letterforms felt at different distances. The work is a type and layout case, not a narrative chart.", zh: "字級、裁切與頁面節奏應該讓讀者在不同距離感受到字形。這是字體與版面案例，不是敘事圖表。" } },
      { kind: "callout", title: "Reading Order", en: "Read the booklet as a sequence of observation, reference, specimen, and layout decision. Keep it separate from the To Be Chosen player journey.", zh: "把小冊子按觀察、參考、字體展示與版面決定的順序閱讀。它與 To Be Chosen 的玩家旅程分開。" },
    ],
    access: "This is a graphic design case. The source images remain the reference for the final specimen pages.",
  },
})
for (const [path, sections] of Object.entries(editorialReadableSections)) {
  const route = path === "untitled-sans" ? "/narrative-design-document" : `/${path}`
  const detail = framerProjectDetails[route]
  if (detail) detail.readableSections = sections
  // Untitled Sans is a case-study route, so keep its existing native layout
  // and add the editorial reading as ordinary bilingual sections. This keeps
  // the source board available as an archive link without shrinking it into
  // the body of the page.
  if (path === "untitled-sans" && caseStudyDetails[route]) {
    caseStudyDetails[route].sections = [
      ...(caseStudyDetails[route].sections || []),
      ...sections.map((section) => ({
        kind: "text",
        title: section.heading,
        paragraphs: [{ en: section.body, zh: section.zh }],
      })),
    ]
  }
}

// The two rebuilt cases are sourced from the local archive and replace the
// older image-only records. The historical UI/UX URL remains a drawer alias.
Object.assign(caseStudyDetails, rebuiltCaseStudies)
// Space Bounty Hunter is rebuilt in its own module, with its own section kinds.
Object.assign(caseStudyDetails, sbhCaseStudies)
// The three Type 3 print projects, each opening on its booklet.
Object.assign(caseStudyDetails, type3CaseStudies)
caseStudyDetails["/service-game-ui"] = extendInstrumentCase(caseStudyDetails["/service-game-ui"])
Object.assign(extraSectionRenderers, instrumentSectionRenderers)
Object.assign(extraSectionRenderers, sbhSectionRenderers)
// Hanging print scenes (Hohhot's badges and pole banners): print-mockup-entry.js.
Object.assign(extraSectionRenderers, printSectionRenderers)
framerProjectDetails["/uiux-prototype"] = framerProjectDetails["/assethub"]

const app = document.querySelector("#app")
const base = document.body.dataset.base || "/"
const siteState = {
  headerInitialized: false,
  targetProgress: 0,
  visualProgress: 0,
  followFrame: 0,
  lastFrameTime: 0,
  headerMotionSettledAt: 0,
  headerTrackSettleTimer: 0,
  headerTrackSettleAt: 0,
  lastScrollY: 0,
  scrollFrame: 0,
  pendingScrollDelta: 0,
  sectionScrollFrame: 0,
  sectionScrollToken: 0,
  sectionScrollTimers: new Set(),
  sectionScrollCleanup: null,
  sectionScrollPreviousBehavior: null,
  resizeFrame: 0,
  layoutFrame: 0,
  layoutPendingRules: false,
  layoutPendingFooter: false,
  layoutPendingFooterImmediate: false,
  layoutTransitionTimer: 0,
  homeReturnTransition: null,
  homeReturnTransitionId: 0,
  homeReturnScrollLocked: false,
  homeReturnLockedScrollY: 0,
  homeReturnPreviousBodyOverflow: "",
  homeReturnPreviousHtmlOverflowAnchor: "",
  homeReturnPreviousBodyOverflowAnchor: "",
  navMetricKey: "",
  navHoverSpacingKey: "",
  headerMetricsWidth: -1,
  headerMetrics: null,
  headerStyleCache: Object.create(null),
  hasFooterGallery: false,
  hasProjectRuleTargets: false,
  ruleFadeFrame: 0,
  ruleFadeUpdates: [],
  previewHeaderSeamCard: null,
  ruleGeometryCache: new WeakMap(),
  ruleGeometryGeneration: 0,
  aboutNaturalTopCache: null,
  catalogFilterTarget: null,
  catalogFilterCurrent: null,
  catalogFilterLocked: null,
  catalogFilterPhase: "idle",
  catalogFilterRetractToken: 0,
  catalogFilterTimer: 0,
  catalogFilterEnterTimer: 0,
  catalogHalftoneFrame: 0,
  catalogHalftoneVisibleFrame: 0,
  catalogHalftoneProgress: 1,
  halftoneObserver: null,
  halftoneResizeObserver: null,
  halftoneObserverReady: false,
  halftoneNearCards: new Set(),
  halftoneRenderQueue: [],
  halftoneRenderQueued: new Set(),
  halftoneRenderFrame: 0,
  halftoneSourceCache: new Map(),
  catalogFilterCycle: 0,
  galleryFrame: 0,
  galleryLastFrameTime: 0,
  galleryLastScrollTime: 0,
  galleryLoopFrame: 0,
  galleryLoopLastTime: 0,
  galleryLoopDistance: 0,
  galleryLoopOffset: 0,
  galleryLoopBaseSpeed: 0,
  galleryLoopBoost: 0,
  galleryHorizontalFrozen: false,
  galleryPointerInitialized: false,
  galleryPointerX: null,
  galleryPointerY: null,
  galleryPointerMoved: false,
  galleryPointerFrame: 0,
  galleryPointerDirection: 0,
  galleryPointerSpeedRatio: 0,
  galleryHoveredTile: null,
  galleryHoverSuppressed: false,
  galleryCenterPauseUntil: 0,
  galleryHorizontalInputUntil: 0,
  galleryScrollPauseUntil: 0,
  galleryObservedScrollY: 0,
  galleryReveal: 0,
  galleryTargetReveal: 0,
  galleryShift: 0,
  galleryPocketBottom: 0,
  galleryTargetPocketBottom: 0,
  galleryPocketHeight: 0,
  galleryTargetPocketHeight: 0,
  aboutPull: 0,
  aboutTargetPull: 0,
  aboutCardOffset: 0,
  aboutCardTargetOffset: 0,
  resumeCardOffset: 0,
  resumeCardTargetOffset: 0,
  dom: {
    header: null,
    catalog: null,
    projectRows: [],
    cardRuleTargets: [],
    catalogContentNodes: [],
    mutedCards: [],
    gallery: null,
    galleryViewport: null,
    galleryTrack: null,
    galleryFirstSet: null,
    galleryFirstMeta: null,
    galleryTiles: [],
    about: null,
  },
  visibleHalftoneCards: [],
  galleryLayoutDirty: true,
  galleryLayoutMetrics: null,
  galleryViewportLeft: null,
  headerVisualBottom: 0,
  // The sticky detail seam is queried by both the header animation and the
  // scroll-effects frame. Keep one measured value per layout state so those
  // two paths do not force the same geometry read twice in one frame.
  detailHeaderLiveBottom: 0,
  detailHeaderLiveBottomDirty: true,
  // While a project detail drawer is open, sticky-lead geometry must not track
  // live site-header height. Upward wheel otherwise expands the header, moves
  // --project-preview-sticky-top, and yanks 1:1 collapse progress into a jump.
  catalogContentBottomDocument: null,
  catalogContentBottomHeaderHeight: null,
  catalogContentBottomDirty: true,
  halftoneColors: null,
  halftoneColorsKey: "",
  reducedMotionQuery: null,
  hoverEmbedMediaBound: new WeakSet(),
  filteredRestoreCardsBound: new WeakSet(),
  mediaBackgroundImageBound: new WeakSet(),
  mediaBackgroundCache: new Map(),
  projectPreviewMotionId: 0,
  projectPreviewTransitionIntent: null,
  projectPreviewRefreshFrame: 0,
  projectPreviewRefreshPending: false,
  projectPreviewExpandGhosts: new Set(),
  projectPreviewExitGhosts: new Set(),
  projectPreviewAnchorFrame: 0,
  projectPreviewAnchorToken: 0,
  projectPreviewScrollFrame: 0,
  projectPreviewScrollToken: 0,
  projectPreviewScrollCard: null,
  projectPreviewScrollPreviousBehavior: null,
  scrollDirection: 1,
  projectDetailDrawer: null,
  projectDetailHeaderProgress: Number.NaN,
  projectDetailHeaderEase: Number.NaN,
  projectDetailHeaderEaseFrame: 0,
  projectDetailHeaderEaseTime: 0,
  projectDetailHeaderOpenHeight: 0,
  projectDetailHeaderCompactHeight: 0,
  projectDetailHeaderStickyStart: 0,
  // A pinned first-click preview folding into the drawer lead's mini bar
  // without an open drawer (updateProjectPreviewLead).
  projectPreviewLead: null,
  catalogRuleScrollTimer: 0,
  catalogRuleScrollSettleAt: 0,
  catalogRuleScrollActive: false,
}

function getCatalogElement() {
  return siteState.dom.catalog || document.querySelector(".catalog")
}

function setCatalogRuleScrollTransition(active) {
  const catalog = getCatalogElement()
  if (!catalog) return

  if (active) catalog.dataset.ruleScroll = "true"
  else catalog.removeAttribute("data-rule-scroll")
}

function markCatalogRuleScrollActivity(delta = 0) {
  if (Math.abs(delta || 0) < 0.01) return

  if (!siteState.catalogRuleScrollActive) {
    siteState.catalogRuleScrollActive = true
    setCatalogRuleScrollTransition(true)
  }

  // One live deadline timer (spec §11): further scroll frames extend the
  // deadline instead of clearing and re-arming a timer every frame.
  siteState.catalogRuleScrollSettleAt = performance.now() + CATALOG_RULE_SCROLL_SETTLE_MS
  if (!siteState.catalogRuleScrollTimer) scheduleCatalogRuleScrollSettle(CATALOG_RULE_SCROLL_SETTLE_MS)
}

function scheduleCatalogRuleScrollSettle(delay) {
  siteState.catalogRuleScrollTimer = window.setTimeout(() => {
    const remaining = siteState.catalogRuleScrollSettleAt - performance.now()
    if (remaining > 1) {
      scheduleCatalogRuleScrollSettle(remaining)
      return
    }
    siteState.catalogRuleScrollTimer = 0
    siteState.catalogRuleScrollActive = false
    setCatalogRuleScrollTransition(false)
  }, delay)
}

function refreshDomCache() {
  const ditherOwnsMuted = publicDitherOwnsMutedCards()
  if (ditherOwnsMuted) stopLegacyCatalogHalftoneWork()
  else disconnectCatalogHalftoneObservers()
  const catalog = document.querySelector(".catalog")
  const gallery = document.querySelector(".footer-gallery")
  const galleryViewport = gallery?.querySelector(".footer-gallery-viewport") || null
  const galleryTrack = gallery?.querySelector(".footer-gallery-track") || null
  const gallerySets = gallery ? [...gallery.querySelectorAll(".footer-gallery-set")] : []

  siteState.dom = {
    header: document.querySelector("[data-site-header]"),
    catalog,
    projectRows: [...document.querySelectorAll(".project-row")],
    cardRuleTargets: [...document.querySelectorAll(".project-card + .project-card")],
    catalogContentNodes: catalog ? [...catalog.querySelectorAll(".project-media, .project-meta")] : [],
    mutedCards: catalog ? [...catalog.querySelectorAll(".project-card.is-filter-muted")] : [],
    gallery,
    galleryViewport,
    galleryTrack,
    galleryFirstSet: gallerySets[0] || null,
    galleryFirstMeta: gallery?.querySelector(".footer-gallery-meta") || null,
    galleryTiles: gallery ? [...gallery.querySelectorAll(".footer-gallery-tile")] : [],
    about: document.querySelector(".about-section"),
  }
  siteState.visibleHalftoneCards = []
  siteState.halftoneRenderQueue = []
  siteState.halftoneRenderQueued.clear()
  if (siteState.halftoneRenderFrame) cancelAnimationFrame(siteState.halftoneRenderFrame)
  siteState.halftoneRenderFrame = 0
  siteState.galleryLayoutDirty = true
  siteState.galleryLayoutMetrics = null
  siteState.galleryViewportLeft = null
  siteState.detailHeaderLiveBottomDirty = true
  siteState.catalogContentBottomDocument = null
  siteState.catalogContentBottomHeaderHeight = null
  siteState.catalogContentBottomDirty = true
  siteState.hasFooterGallery = Boolean(gallery)
  siteState.hasProjectRuleTargets = Boolean(
    siteState.dom.projectRows.length || siteState.dom.cardRuleTargets.length,
  )
  invalidateRuleGeometry()
  if (siteState.catalogRuleScrollActive) setCatalogRuleScrollTransition(true)
  else setCatalogRuleScrollTransition(false)
  if (!ditherOwnsMuted) setupCatalogHalftoneObservers(catalog)
}

function getReducedMotionQuery() {
  if (siteState.reducedMotionQuery) return siteState.reducedMotionQuery
  siteState.reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)")
  return siteState.reducedMotionQuery
}

function prefersReducedMotion() {
  return getReducedMotionQuery().matches
}

function isHomeRoute() {
  return routeFromLocation() === "/"
}

function isHomeReturnTransitionActive() {
  return Boolean(siteState.homeReturnTransition)
}

function isCurrentHomeReturnTransition(id) {
  return siteState.homeReturnTransition?.id === id
}

function isSectionScrollMotionActive() {
  return document.documentElement.dataset.sectionScroll === "moving" ||
    Boolean(siteState.sectionScrollFrame)
}

function isHeaderMotionActive() {
  return Boolean(siteState.followFrame) ||
    Boolean(siteState.headerTrackSettleTimer) ||
    Boolean(siteState.headerInteriorFrame) ||
    Math.abs(siteState.targetProgress - siteState.visualProgress) > 0.0015
}

function footerGalleryWorkActive(gallery = siteState.dom.gallery) {
  if (!siteState.hasFooterGallery || !gallery) return false
  const perfState = window.__RED_PERF_STATE__
  if (!perfState) return true
  return Boolean(
    perfState.footerActive ||
      siteState.galleryFrame ||
      siteState.galleryLoopFrame ||
      siteState.galleryReveal > 0.001 ||
      siteState.galleryTargetReveal > 0.001 ||
      siteState.aboutPull > 0.2 ||
      siteState.aboutTargetPull > 0.2 ||
      siteState.aboutCardOffset > 0.2 ||
      siteState.resumeCardOffset > 0.2,
  )
}

function headerMotionSnapshot() {
  return {
    version: 1,
    moving: isHeaderMotionActive(),
    settledAt: siteState.headerMotionSettledAt,
    targetProgress: siteState.targetProgress,
    visualProgress: siteState.visualProgress,
    visualBottom: siteState.headerVisualBottom,
  }
}

function publishHeaderMotionState(active = isHeaderMotionActive()) {
  const root = document.documentElement
  const next = active ? "moving" : "settled"
  if (!active) {
    siteState.headerMotionSettledAt = performance.now()
    root.dataset.headerMotionSettledAt = siteState.headerMotionSettledAt.toFixed(1)
  }
  if (root.dataset.headerMotion === next) return
  root.dataset.headerMotion = next
  window.dispatchEvent(new CustomEvent("red:header-motion", { detail: headerMotionSnapshot() }))
}

window.__RED_HEADER_MOTION__ = {
  version: 1,
  isMoving: isHeaderMotionActive,
  snapshot: headerMotionSnapshot,
}

function notifyHomeReturnTransition(active, phase = "") {
  window.dispatchEvent(
    new CustomEvent("red:home-return-transition", {
      detail: { active, phase },
    }),
  )
}

function setHomeReturnTransitionPhase(phase) {
  if (!siteState.homeReturnTransition) return
  siteState.homeReturnTransition.phase = phase
  document.documentElement.dataset.homeReturnTransition = phase
  document.body.dataset.homeReturnTransition = phase
  notifyHomeReturnTransition(true, phase)
}

function clearHomeReturnTransitionPhase() {
  delete document.documentElement.dataset.homeReturnTransition
  delete document.body.dataset.homeReturnTransition
  removeRootStyleProperty("--home-return-spacer-height")
  restoreHomeReturnOverflowAnchor()
  notifyHomeReturnTransition(false)
}

function currentHeaderHeight() {
  // The painted bottom, not the box: while the browser draws the edge from
  // the scroll (syncHeaderEdgeMode) the box keeps its full height and its top
  // runs above the viewport.
  const headerRect = siteState.dom.header?.getBoundingClientRect()
  if (headerRect?.height > 0) return Math.max(0, headerRect.bottom)
  if (siteState.headerVisualBottom > 0) return siteState.headerVisualBottom
  return readHeaderMetrics().fullHeight
}

// The cover transition lifts the header out of flow, so the spacer that
// replaces it has to match the header's flow footprint, not its shrunken
// visual height — otherwise the page jumps as the transition starts.
function setHomeReturnSpacerHeight(height = headerFlowHeight()) {
  setRootStyleProperty("--home-return-spacer-height", `${Math.max(0, height).toFixed(2)}px`)
}

function lockHomeReturnScroll() {
  if (siteState.homeReturnScrollLocked) return
  siteState.homeReturnScrollLocked = true
  siteState.homeReturnPreviousBodyOverflow = document.body.style.overflow
  siteState.homeReturnPreviousHtmlOverflowAnchor = document.documentElement.style.overflowAnchor
  siteState.homeReturnPreviousBodyOverflowAnchor = document.body.style.overflowAnchor
  document.documentElement.style.overflowAnchor = "none"
  document.body.style.overflowAnchor = "none"
  document.body.style.overflow = "hidden"
}

function restoreHomeReturnOverflowAnchor() {
  document.documentElement.style.overflowAnchor = siteState.homeReturnPreviousHtmlOverflowAnchor
  document.body.style.overflowAnchor = siteState.homeReturnPreviousBodyOverflowAnchor
  siteState.homeReturnPreviousHtmlOverflowAnchor = ""
  siteState.homeReturnPreviousBodyOverflowAnchor = ""
}

function unlockHomeReturnScroll() {
  if (!siteState.homeReturnScrollLocked) return
  siteState.homeReturnScrollLocked = false
  document.body.style.overflow = siteState.homeReturnPreviousBodyOverflow
  siteState.homeReturnLockedScrollY = 0
  siteState.homeReturnPreviousBodyOverflow = ""
}

function asset(path) {
  return `${base}${path.replace(/^\/+/, "")}`
}

// Every WebP below was re-encoded from the listed source at identical pixel
// dimensions. The twelve palette PNGs are lossless and decode byte-for-byte
// identically (verified mean/max channel delta 0/0), so the dither engine's
// getImageData palette derivation is unaffected. The three JPEG sources are
// lossy re-encodes, measured through Chrome's own decoder as mean/max channel
// delta: pitchfork 0.61/17, youtube-pjbu-hq 1.91/21, narrative-doc-2025-b
// 3.13/65. None is dithered stipple art — narrative-doc-2025-b is a halftone
// poster over heavy film grain, where the delta is grain reshuffling rather
// than structural loss (checked at 3x on the densest halftone region: diamonds
// sharp, no ringing, no chroma fringing). The snow engine quantizes to 9-28
// palette levels on a downsampled grid, so none of this can surface.
// Keep the original as the src fallback so the image remains a direct child of
// .project-media and older browsers still get a usable source; browsers with
// WebP support select the smaller candidate through srcset.
const EXACT_WEBP_IMAGE_PAIRS = new Map([
  ...losslessImagePairs,
  ["assets/framer-live/alt-controller-2025-a.png", "assets/framer-live/alt-controller-2025-a.webp"],
  ["assets/framer-live/alt-controller-2025-b.png", "assets/framer-live/alt-controller-2025-b.webp"],
  ["assets/framer-live/alt-controller-2025-c.png", "assets/framer-live/alt-controller-2025-c.webp"],
  ["assets/framer-live/analog-game.png", "assets/framer-live/analog-game.webp"],
  ["assets/framer-live/game-prototype-2026.png", "assets/framer-live/game-prototype-2026.webp"],
  ["assets/framer-live/my-fridge.png", "assets/framer-live/my-fridge.webp"],
  ["assets/framer-live/narrative-doc-2025-a.png", "assets/framer-live/narrative-doc-2025-a.webp"],
  ["assets/framer-live/narrative-doc-2025-b.jpeg", "assets/framer-live/narrative-doc-2025-b.webp"],
  ["assets/framer-live/ongoing-game-project.png", "assets/framer-live/ongoing-game-project.webp"],
  ["assets/framer-live/pitchfork.jpg", "assets/framer-live/pitchfork.webp"],
  ["assets/framer-live/serial-deminer.png", "assets/framer-live/serial-deminer.webp"],
  ["assets/framer-live/service-game-ui-2026-a.png", "assets/framer-live/service-game-ui-2026-a.webp"],
  ["assets/framer-live/service-game-ui-2026-b.png", "assets/framer-live/service-game-ui-2026-b.webp"],
  ["assets/framer-live/uiux-prototype-2024.png", "assets/framer-live/uiux-prototype-2024.webp"],
  ["assets/framer-live/youtube-pjbu-hq.jpg", "assets/framer-live/youtube-pjbu-hq.webp"],
])

// Sources whose original file is unfit to ship as the no-WebP fallback. The
// narrative-doc-2025-b master is a 1,562,396 B CMYK press export carrying a
// 557,168 B "U.S. Web Coated (SWOP) v2" profile; the .opt.jpeg beside it is the
// same 789x1024 frame converted to sRGB through that profile at relative
// colorimetric intent (what Chrome itself does) and weighs 273,244 B. Swap only
// the src here — the srcset WebP above still wins wherever it is supported, and
// the untouched master stays on disk as the archival original.
const OPTIMIZED_FALLBACK_IMAGE_PAIRS = new Map([
  ["assets/framer-live/narrative-doc-2025-b.jpeg", "assets/framer-live/narrative-doc-2025-b.opt.jpeg"],
])

function imageSourceAttrs(path) {
  const sourcePath = String(path || "")
  const queryStart = sourcePath.search(/[?#]/)
  const basePath = queryStart === -1 ? sourcePath : sourcePath.slice(0, queryStart)
  const suffix = queryStart === -1 ? "" : sourcePath.slice(queryStart)
  const fallbackPath = OPTIMIZED_FALLBACK_IMAGE_PAIRS.get(basePath) || basePath
  const sourceUrl = asset(`${fallbackPath}${suffix}`)
  const webpPath = EXACT_WEBP_IMAGE_PAIRS.get(basePath)

  if (!webpPath) return `src="${escapeHtml(sourceUrl)}"`

  return `src="${escapeHtml(sourceUrl)}" srcset="${escapeHtml(asset(`${webpPath}${suffix}`))} 1x"`
}

function hrefFor(path) {
  if (path === "/") return base
  const slug = path.replace(/^\/+/, "")
  return `${base}${slug}/`
}

function routeFromLocation() {
  const parts = window.location.pathname.split("/").filter(Boolean)
  const last = parts[parts.length - 1]
  if (!last) return "/"
  const candidate = `/${last}`
  return routeMap.has(candidate) ? (candidate === "/uiux-prototype" ? "/assethub" : candidate) : "/"
}

function normalizedPathname(pathname) {
  const clean = String(pathname || "/").replace(/\/+$/, "")
  return clean || "/"
}

function homePathname() {
  return normalizedPathname(new URL(base, window.location.href).pathname)
}

function routeFromNavigationUrl(url) {
  if (!(url instanceof URL)) return null
  if (url.origin !== window.location.origin) return null

  const pathname = normalizedPathname(url.pathname)
  if (pathname === "/" || pathname === homePathname()) return "/"

  const parts = url.pathname.split("/").filter(Boolean)
  const last = parts[parts.length - 1]
  if (!last) return "/"

  const candidate = `/${last}`
  return routeMap.has(candidate) ? (candidate === "/uiux-prototype" ? "/assethub" : candidate) : null
}

function decodedUrlHash(url) {
  const rawHash = String(url?.hash || "").replace(/^#/, "")
  try {
    return decodeURIComponent(rawHash)
  } catch {
    return rawHash
  }
}

function routeTargetFromUrl(value = homeUrl()) {
  let url
  try {
    url = value instanceof URL ? new URL(value.href) : new URL(value, window.location.href)
  } catch {
    return null
  }

  const path = routeFromNavigationUrl(url)
  if (!path) return null
  const hash = decodedUrlHash(url)

  return {
    url,
    path,
    hash,
    scrollMode: path === "/" && hash === "resume" ? "section" : "top",
  }
}

function pushRouteUrl(target) {
  if (!target?.url) return
  if (window.location.href !== target.url.href) {
    window.history.pushState(null, "", target.url.href)
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function easeOutCubic(value) {
  const progress = clamp(value, 0, 1)
  return 1 - (1 - progress) ** 3
}

function smoothstep(value) {
  const progress = clamp(value, 0, 1)
  return progress * progress * (3 - 2 * progress)
}

function waitForMs(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

function waitForAnimationFrames(count = 1) {
  return new Promise((resolve) => {
    let remaining = Math.max(1, count)
    const tick = () => {
      remaining -= 1
      if (remaining <= 0) {
        resolve()
        return
      }
      window.requestAnimationFrame(tick)
    }
    window.requestAnimationFrame(tick)
  })
}

function waitForImageReady(image) {
  if (!(image instanceof HTMLImageElement)) return Promise.resolve()
  if (image.complete && image.naturalWidth > 0) {
    return typeof image.decode === "function" ? image.decode().catch(() => {}) : Promise.resolve()
  }
  if (typeof image.decode === "function") {
    return image.decode().catch(() => {})
  }

  return new Promise((resolve) => {
    const done = () => {
      image.removeEventListener("load", done)
      image.removeEventListener("error", done)
      resolve()
    }
    image.addEventListener("load", done, { once: true })
    image.addEventListener("error", done, { once: true })
  })
}

function routeSnowHash(value, seed = 1) {
  let hash = Math.imul((value + 0x9e3779b9) ^ seed, 0x85ebca6b)
  hash ^= hash >>> 13
  hash = Math.imul(hash, 0xc2b2ae35)
  hash ^= hash >>> 16
  return (hash >>> 0) / 4294967295
}

function visibleDitherCellPx() {
  const canvases = [
    ...document.querySelectorAll(
      '.dither-preview-canvas[data-active="true"], .project-halftone[data-active="true"]',
    ),
  ]
  const values = canvases
    .map((canvas) => Number(canvas.dataset.ditherCellPx))
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((a, b) => a - b)

  if (values.length) return values[Math.floor(values.length / 2)]

  const config = PUBLISHED_DITHER_CONFIG
  const referenceWidth = Number(config.adaptiveReferenceWidth) || 604
  const columns = Number(config.columns) || 240
  return referenceWidth / columns
}

function routeExitSnowGrid() {
  const viewportWidth = Math.max(1, Math.ceil(window.innerWidth || document.documentElement.clientWidth || 1))
  const viewportHeight = Math.max(1, Math.ceil(window.innerHeight || document.documentElement.clientHeight || 1))
  const baseCellPx = clamp(
    visibleDitherCellPx() * 1.35,
    Number(PUBLISHED_DITHER_CONFIG.adaptiveMinCellPx) || 1.95,
    (Number(PUBLISHED_DITHER_CONFIG.adaptiveMaxCellPx) || 3.6) * 2.2,
  )
  const cols = Math.max(ROUTE_EXIT_SNOW_MIN_COLUMNS, Math.round(viewportWidth / baseCellPx))
  const rows = Math.max(1, Math.round(viewportHeight / baseCellPx))
  const grid = constrainBinaryGridSize(cols, rows, {
    ...PUBLISHED_DITHER_CONFIG,
    adaptiveMaxGridCells: Math.min(
      ROUTE_EXIT_SNOW_MAX_CELLS,
      Number(PUBLISHED_DITHER_CONFIG.adaptiveMaxGridCells) || ROUTE_EXIT_SNOW_MAX_CELLS,
    ),
  })

  return {
    ...grid,
    viewportWidth,
    viewportHeight,
  }
}

function rgbaCss(rgba, alpha = 1) {
  return `rgba(${rgba[0]}, ${rgba[1]}, ${rgba[2]}, ${alpha})`
}

function rectOverlapsViewportBelowHeader(rect, headerBottom) {
  const viewportWidth = window.innerWidth || document.documentElement.clientWidth || 0
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0
  return Boolean(
    rect &&
      rect.width > 0.5 &&
      rect.height > 0.5 &&
      rect.right > 0 &&
      rect.left < viewportWidth &&
      rect.bottom > headerBottom &&
      rect.top < viewportHeight
  )
}

function drawRouteImageSample(ctx, image, rect) {
  if (!image?.complete || !image.naturalWidth || !image.naturalHeight) return false

  const style = window.getComputedStyle(image)
  const imageRect = getHalftoneImageRect(image, rect.width, rect.height, style)
  if (!imageRect) return false

  ctx.save()
  ctx.beginPath()
  ctx.rect(rect.left, rect.top, rect.width, rect.height)
  ctx.clip()
  try {
    ctx.drawImage(
      image,
      rect.left + imageRect.x,
      rect.top + imageRect.y,
      imageRect.width,
      imageRect.height,
    )
  } catch {
    ctx.restore()
    return false
  }
  ctx.restore()
  return true
}

function drawRouteCanvasSample(ctx, canvas, rect) {
  if (!canvas || canvas.width <= 1 || canvas.height <= 1) return false

  try {
    ctx.drawImage(canvas, rect.left, rect.top, rect.width, rect.height)
    return true
  } catch {
    return false
  }
}

function numericStylePixel(value, fallback = 0) {
  const number = Number.parseFloat(value)
  return Number.isFinite(number) ? number : fallback
}

function drawRouteBorderSamples(ctx, element, rect, colors) {
  const style = window.getComputedStyle(element)
  const ink = rgbaCss(colors.ink)
  const topWidth = numericStylePixel(style.borderTopWidth)
  const bottomWidth = numericStylePixel(style.borderBottomWidth)
  const leftWidth = numericStylePixel(style.borderLeftWidth)
  const rightWidth = numericStylePixel(style.borderRightWidth)

  ctx.save()
  ctx.fillStyle = ink
  if (topWidth > 0.25 && style.borderTopStyle !== "none") {
    ctx.fillRect(rect.left, rect.top, rect.width, topWidth)
  }
  if (bottomWidth > 0.25 && style.borderBottomStyle !== "none") {
    ctx.fillRect(rect.left, rect.bottom - bottomWidth, rect.width, bottomWidth)
  }
  if (leftWidth > 0.25 && style.borderLeftStyle !== "none") {
    ctx.fillRect(rect.left, rect.top, leftWidth, rect.height)
  }
  if (rightWidth > 0.25 && style.borderRightStyle !== "none") {
    ctx.fillRect(rect.right - rightWidth, rect.top, rightWidth, rect.height)
  }
  ctx.restore()
}

function routeTextElementText(element) {
  const ownText = [...element.childNodes]
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent || "")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
  if (ownText) return ownText
  if (element.children.length) return ""
  return (element.textContent || "").replace(/\s+/g, " ").trim()
}

function routeTextAlignX(rect, align) {
  if (align === "right" || align === "end") return rect.right
  if (align === "center") return rect.left + rect.width / 2
  return rect.left
}

function drawRouteTextSample(ctx, element, rect, colors) {
  const text = routeTextElementText(element)
  if (!text) return false

  const style = window.getComputedStyle(element)
  if (style.visibility === "hidden" || style.display === "none") return false
  const opacity = Number.parseFloat(style.opacity || "1")
  if (Number.isFinite(opacity) && opacity <= 0.01) return false

  const fontSize = numericStylePixel(style.fontSize, 16)
  const lineHeight = numericStylePixel(style.lineHeight, fontSize * 1.15)
  const align = style.textAlign === "start"
    ? style.direction === "rtl" ? "right" : "left"
    : style.textAlign === "end"
      ? style.direction === "rtl" ? "left" : "right"
      : style.textAlign
  const y = rect.top + Math.max(fontSize, (rect.height - lineHeight) / 2 + fontSize * 0.82)

  ctx.save()
  ctx.beginPath()
  ctx.rect(rect.left, rect.top, rect.width, rect.height)
  ctx.clip()
  ctx.globalAlpha = Number.isFinite(opacity) ? opacity : 1
  ctx.fillStyle = rgbaCss(colors.ink)
  ctx.font = [
    style.fontStyle || "normal",
    style.fontWeight || "400",
    `${Math.max(1, fontSize)}px`,
    style.fontFamily || "serif",
  ].join(" ")
  ctx.textAlign = align || "left"
  ctx.textBaseline = "alphabetic"
  ctx.fillText(text, routeTextAlignX(rect, align), y)
  ctx.restore()
  return true
}

function collectRouteTextSampleElements(root) {
  const selector = [
    "h1",
    "h2",
    "h3",
    "p",
    "li",
    "a",
    "span",
    "time",
    "figcaption",
    ".project-title",
    ".project-date",
  ].join(",")
  return [...root.querySelectorAll(selector)].filter((element) => {
    if (element.closest(".site-header, .page-route-exit-snow, .type-overlap-shader-layer")) return false
    return Boolean(routeTextElementText(element))
  })
}

function sampleRouteExitSurface(grid, colors, headerBottom) {
  const canvas = document.createElement("canvas")
  canvas.width = grid.cols
  canvas.height = grid.rows
  const ctx = canvas.getContext("2d", { willReadFrequently: true, alpha: true })
  if (!ctx) return null

  const viewportWidth = Math.max(1, grid.viewportWidth)
  const viewportHeight = Math.max(1, grid.viewportHeight)
  const scaleX = grid.cols / viewportWidth
  const scaleY = grid.rows / viewportHeight
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0)
  ctx.fillStyle = rgbaCss(colors.paper)
  ctx.fillRect(0, 0, viewportWidth, viewportHeight)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, headerBottom, viewportWidth, Math.max(0, viewportHeight - headerBottom))
  ctx.clip()

  const main = document.querySelector(".site-main")
  const root = main || document.body
  const visualElements = [
    ...root.querySelectorAll("img, canvas, iframe, video"),
  ].filter((element) => {
    if (element.closest(".site-header, .page-route-exit-snow, .type-overlap-shader-layer")) return false
    if (element.classList.contains("active-color-snow-canvas")) return false
    if (element.classList.contains("dither-resize-snow-canvas")) return false
    if (element.classList.contains("binary-pixel-handoff-canvas")) return false
    const style = window.getComputedStyle(element)
    const rect = element.getBoundingClientRect()
    return (
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      Number.parseFloat(style.opacity || "1") > 0.01 &&
      rectOverlapsViewportBelowHeader(rect, headerBottom)
    )
  })

  visualElements.forEach((element) => {
    const rect = element.getBoundingClientRect()
    if (element instanceof HTMLImageElement) {
      drawRouteImageSample(ctx, element, rect)
    } else if (element instanceof HTMLCanvasElement) {
      drawRouteCanvasSample(ctx, element, rect)
    } else {
      ctx.save()
      ctx.fillStyle = rgbaCss(colors.ink, 0.92)
      ctx.fillRect(rect.left, rect.top, rect.width, rect.height)
      ctx.restore()
    }
  })

  collectRouteTextSampleElements(root).forEach((element) => {
    const rect = element.getBoundingClientRect()
    if (!rectOverlapsViewportBelowHeader(rect, headerBottom)) return
    drawRouteTextSample(ctx, element, rect, colors)
  })

  root.querySelectorAll("*").forEach((element) => {
    const rect = element.getBoundingClientRect()
    if (!rectOverlapsViewportBelowHeader(rect, headerBottom)) return
    drawRouteBorderSamples(ctx, element, rect, colors)
  })

  ctx.restore()
  ctx.setTransform(1, 0, 0, 1, 0, 0)

  try {
    const data = ctx.getImageData(0, 0, grid.cols, grid.rows).data
    const bits = new Uint8Array(grid.cols * grid.rows)
    for (let index = 0; index < bits.length; index += 1) {
      const offset = index * 4
      const paperDistance =
        (data[offset] - colors.paper[0]) ** 2 +
        (data[offset + 1] - colors.paper[1]) ** 2 +
        (data[offset + 2] - colors.paper[2]) ** 2
      const inkDistance =
        (data[offset] - colors.ink[0]) ** 2 +
        (data[offset + 1] - colors.ink[1]) ** 2 +
        (data[offset + 2] - colors.ink[2]) ** 2
      bits[index] = inkDistance <= paperDistance ? 1 : 0
    }
    return bits
  } catch {
    return null
  }
}

function drawRouteExitSnowFrame(
  context,
  imageData,
  orders,
  colors,
  progress,
  frameSeed,
  sourceBits = null,
  headerBottom = 0,
) {
  const data = imageData.data
  const paper = colors.paper
  const ink = colors.ink
  const easedProgress = smooth01(progress)
  const softness = ROUTE_EXIT_SNOW_SOFTNESS
  const cols = imageData.width
  const rows = imageData.height
  const headerRow = Math.max(0, Math.round(headerBottom / Math.max(1, window.innerHeight || document.documentElement.clientHeight || 1) * rows))
  const hasSourceBits = Boolean(sourceBits && sourceBits.length === orders.length)

  for (let index = 0; index < orders.length; index += 1) {
    const offset = index * 4
    const row = Math.floor(index / cols)
    if (row < headerRow) {
      data[offset + 3] = 0
      continue
    }

    const order = orders[index]
    if (order > easedProgress) {
      data[offset + 3] = 0
      continue
    }

    const edge = clamp((easedProgress - order) / softness, 0, 1)
    const isBoundary = edge < 1
    const flicker = routeSnowHash(index, frameSeed)
    const sourceInk = hasSourceBits ? sourceBits[index] === 1 : flicker < 0.018
    const alpha = isBoundary ? Math.round(255 * (0.45 + edge * 0.55)) : 255

    if (hasSourceBits && !sourceInk) {
      data[offset + 3] = 0
      continue
    }

    const useInk = isBoundary
      ? flicker < ROUTE_EXIT_SNOW_INK_NOISE + (1 - edge) * 0.34
        ? !sourceInk
        : sourceInk
      : sourceInk
    const color = useInk ? ink : paper

    data[offset] = color[0]
    data[offset + 1] = color[1]
    data[offset + 2] = color[2]
    data[offset + 3] = alpha
  }

  context.putImageData(imageData, 0, 0)
}

function startCatalogRouteExitSnow(duration) {
  const catalog = document.querySelector(".catalog")
  const player = window.__RED_ACTIVE_COLOR_SNOW__
  if (!catalog || !player?.playCatalog || prefersReducedMotion()) return

  const attribute = "data-color-snow-exit-duration-ms"
  const previous = catalog.getAttribute(attribute)
  catalog.setAttribute(attribute, String(Math.max(1, Math.round(duration))))
  player.playCatalog(catalog, "out", {
    force: true,
    includeMuted: true,
    includeOffscreen: false,
    reason: "route-exit",
  })
  if (previous === null) catalog.removeAttribute(attribute)
  else catalog.setAttribute(attribute, previous)
}

function playRouteExitSnow(id, duration = HOME_RETURN_COVER_MS) {
  if (prefersReducedMotion()) return Promise.resolve(true)
  const transition = siteState.homeReturnTransition
  if (!transition || transition.id !== id) return Promise.resolve(false)

  startCatalogRouteExitSnow(duration)

  const canvas = document.createElement("canvas")
  canvas.className = "page-route-exit-snow"
  canvas.setAttribute("aria-hidden", "true")
  const context = canvas.getContext("2d", { alpha: true })
  if (!context) return Promise.resolve(false)

  const grid = routeExitSnowGrid()
  canvas.width = grid.cols
  canvas.height = grid.rows
  canvas.style.width = `${grid.viewportWidth}px`
  canvas.style.height = `${grid.viewportHeight}px`
  document.body.appendChild(canvas)

  const colors = readBinaryColors()
  const headerBottom = clamp(currentHeaderHeight(), 0, grid.viewportHeight)
  const sourceBits = sampleRouteExitSurface(grid, colors, headerBottom)
  const imageData = context.createImageData(grid.cols, grid.rows)
  const orders = new Float32Array(grid.cols * grid.rows)
  const seed = Math.round(performance.now()) ^ grid.cols ^ (grid.rows << 8)
  const binaryOrder = buildBinaryOrder(
    grid.cols,
    grid.rows,
    BINARY_MOTION_DEFAULTS.seed + grid.cols * 7 + grid.rows * 11,
  )
  const headerRow = clamp(headerBottom / Math.max(1, grid.viewportHeight), 0, 1)
  const visibleSpan = Math.max(0.001, 1 - headerRow)
  for (let index = 0; index < orders.length; index += 1) {
    const x = index % grid.cols
    const y = Math.floor(index / grid.cols)
    const rowRatio = y / Math.max(1, grid.rows - 1)
    const fromHeader = clamp((rowRatio - headerRow) / visibleSpan, 0, 1)
    const edgeOrigin = Math.pow(fromHeader, 0.82)
    const lateralDrift = (x / Math.max(1, grid.cols - 1)) * 0.045
    orders[index] = clamp(
      edgeOrigin * 0.66 +
        binaryOrder[index] * 0.28 +
        routeSnowHash(index, seed) * 0.05 +
        lateralDrift,
      0,
      1,
    )
  }

  let frame = 0
  let startTime = 0
  let frameCount = 0
  let resolved = false

  const cleanup = () => {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    canvas.remove()
    if (siteState.homeReturnTransition?.snowCleanup === cleanup) {
      siteState.homeReturnTransition.snowCleanup = null
    }
  }

  transition.snowCleanup?.()
  transition.snowCleanup = cleanup

  return new Promise((resolve) => {
    const finish = (value) => {
      if (resolved) return
      resolved = true
      resolve(value)
    }

    const step = (time) => {
      if (!isCurrentHomeReturnTransition(id)) {
        cleanup()
        finish(false)
        return
      }

      if (!startTime) startTime = time
      const progress = clamp((time - startTime) / Math.max(1, duration), 0, 1)
      drawRouteExitSnowFrame(
        context,
        imageData,
        orders,
        colors,
        progress,
        seed + frameCount * 37,
        sourceBits,
        headerBottom,
      )
      frameCount += 1

      if (progress >= 1) {
        frame = 0
        finish(true)
        return
      }

      frame = requestAnimationFrame(step)
    }

    frame = requestAnimationFrame(step)
  })
}

function cleanupRouteExitSnow(id) {
  const transition = siteState.homeReturnTransition
  if (!transition || transition.id !== id) return
  transition.snowCleanup?.()
  transition.snowCleanup = null
}

function applyHomeReturnTransitionVisual(transition = siteState.homeReturnTransition) {
  if (!transition) return
  const compactProgress = clamp(transition.compactProgress || 0, 0, 1)
  const coverProgress = clamp(transition.coverProgress || 0, 0, 1)
  siteState.visualProgress = compactProgress
  siteState.targetProgress = compactProgress
  applyHeaderProgress(compactProgress, { coverProgress })
  if (
    (transition.phase === "covering" || transition.phase === "covered") &&
    Math.abs((window.scrollY || window.pageYOffset || 0) - siteState.homeReturnLockedScrollY) > 0.5
  ) {
    window.scrollTo({ top: siteState.homeReturnLockedScrollY, left: 0, behavior: "auto" })
    siteState.lastScrollY = window.scrollY || window.pageYOffset || 0
  }
  if (
    transition.phase === "revealing" &&
    transition.scrollMode !== "section" &&
    (window.scrollY || window.pageYOffset || 0) !== 0
  ) {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" })
    siteState.lastScrollY = window.scrollY || window.pageYOffset || 0
  }
}

function animateHomeReturnHeader({
  id,
  fromCover,
  toCover,
  fromCompact,
  toCompact,
  duration,
}) {
  return new Promise((resolve) => {
    const transition = siteState.homeReturnTransition
    if (!transition || transition.id !== id) {
      resolve(false)
      return
    }

    if (transition.frame) cancelAnimationFrame(transition.frame)
    transition.frame = 0
    transition.coverProgress = fromCover
    transition.compactProgress = fromCompact
    applyHomeReturnTransitionVisual(transition)

    if (duration <= 1) {
      transition.coverProgress = toCover
      transition.compactProgress = toCompact
      applyHomeReturnTransitionVisual(transition)
      resolve(true)
      return
    }

    let startTime = 0
    const step = (time) => {
      if (!isCurrentHomeReturnTransition(id)) {
        resolve(false)
        return
      }

      if (!startTime) startTime = time
      const progress = clamp((time - startTime) / duration, 0, 1)
      const eased = smoothstep(progress)
      transition.coverProgress = fromCover + (toCover - fromCover) * eased
      transition.compactProgress = fromCompact + (toCompact - fromCompact) * eased
      applyHomeReturnTransitionVisual(transition)

      if (progress >= 1) {
        transition.frame = 0
        resolve(true)
        return
      }

      transition.frame = requestAnimationFrame(step)
    }

    transition.frame = requestAnimationFrame(step)
  })
}

function projectExpandDuration(distance) {
  if (prefersReducedMotion()) return 1
  return clamp(
    PROJECT_EXPAND_MIN_MS + Math.abs(distance) * PROJECT_EXPAND_DISTANCE_RATIO,
    PROJECT_EXPAND_MIN_MS,
    PROJECT_EXPAND_MAX_MS,
  )
}

function animateProjectCardExpand({ id, card, fromHeight, toHeight, fromScrollY, toScrollY, duration }) {
  return new Promise((resolve) => {
    const transition = siteState.homeReturnTransition
    if (!transition || transition.id !== id) {
      resolve(false)
      return
    }

    const setFrame = (heightValue, scrollYValue) => {
      card.style.minHeight = `${heightValue.toFixed(2)}px`
      window.scrollTo({ top: scrollYValue, left: 0, behavior: "auto" })
      siteState.lastScrollY = window.scrollY || window.pageYOffset || 0
    }

    if (transition.frame) cancelAnimationFrame(transition.frame)
    transition.frame = 0

    if (duration <= 1) {
      setFrame(toHeight, toScrollY)
      resolve(true)
      return
    }

    let startTime = 0
    const step = (time) => {
      if (!isCurrentHomeReturnTransition(id)) {
        resolve(false)
        return
      }

      if (!startTime) startTime = time
      const progress = clamp((time - startTime) / duration, 0, 1)
      const eased = smoothstep(progress)
      setFrame(
        fromHeight + (toHeight - fromHeight) * eased,
        fromScrollY + (toScrollY - fromScrollY) * eased,
      )

      if (progress >= 1) {
        transition.frame = 0
        resolve(true)
        return
      }

      transition.frame = requestAnimationFrame(step)
    }

    transition.frame = requestAnimationFrame(step)
  })
}

function projectExpandMaskColor(card) {
  const inline = card.style.getPropertyValue("--preview-media-bg")
  if (inline) return inline
  const computed = getComputedStyle(card)
  const fromVar = computed.getPropertyValue("--preview-media-bg") || computed.getPropertyValue("--media-bg")
  if (fromVar && fromVar.trim()) return fromVar.trim()
  return computed.backgroundColor || "var(--paper)"
}

function fadeOutProjectExpandMask(mask, duration, id) {
  return new Promise((resolve) => {
    if (!mask?.isConnected) {
      resolve()
      return
    }
    if (duration <= 1 || prefersReducedMotion()) {
      resolve()
      return
    }

    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      mask.removeEventListener("transitionend", onEnd)
      resolve()
    }
    const onEnd = (event) => {
      if (event.target !== mask || event.propertyName !== "opacity") return
      finish()
    }

    mask.addEventListener("transitionend", onEnd)
    mask.style.transition = `opacity ${duration}ms ease`
    requestAnimationFrame(() => {
      if (!isCurrentHomeReturnTransition(id)) {
        finish()
        return
      }
      mask.style.opacity = "0"
    })
    window.setTimeout(finish, duration + 140)
  })
}

async function startProjectExpandTransition(card, target) {
  if (!card?.isConnected || !target) return
  if (isHomeReturnTransitionActive()) return

  const id = siteState.homeReturnTransitionId + 1
  siteState.homeReturnTransitionId = id
  const detailUrl = new URL(target.url.href)
  detailUrl.searchParams.set("preview-side", card.dataset.cardSide === "right" ? "right" : "left")
  const detailTarget = { ...target, url: detailUrl }

  cancelSectionScroll({ suppressMagnet: PROJECT_EXPAND_MAX_MS + PROJECT_EXPAND_MASK_FADE_MS + 400 })
  window.__RED_SCROLL_MAGNET__?.cancel?.({ suppress: PROJECT_EXPAND_MAX_MS + PROJECT_EXPAND_MASK_FADE_MS + 400 })
  if (siteState.followFrame) cancelAnimationFrame(siteState.followFrame)
  siteState.followFrame = 0
  cancelLayoutEffectsUpdate({ clearPending: true })
  siteState.lastFrameTime = 0

  const headerHeight = currentHeaderHeight()
  const startRect = card.getBoundingClientRect()
  const startScrollY = window.scrollY || window.pageYOffset || 0
  const viewportHeight = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0)
  const fromHeight = startRect.height
  const toHeight = Math.max(fromHeight, viewportHeight - headerHeight)
  const toScrollY = clamp(startScrollY + (startRect.top - headerHeight), 0, pageMaxScrollY())
  const maskColor = projectExpandMaskColor(card)

  let mask = null
  const cleanup = () => {
    delete document.body.dataset.projectExpandTransition
    delete document.documentElement.dataset.projectExpandTransition
    card.style.minHeight = ""
    card.style.willChange = ""
    mask?.remove()
    mask = null
  }

  siteState.homeReturnTransition = {
    id,
    frame: 0,
    phase: "covering",
    mode: "card-grow",
    targetPath: detailTarget.path,
    targetHash: detailTarget.hash,
    targetHref: detailTarget.url.href,
    scrollMode: target.scrollMode,
    targetCompactProgress: 0,
    snowCleanup: cleanup,
  }
  document.documentElement.dataset.projectExpandTransition = "true"
  document.body.dataset.projectExpandTransition = "true"
  card.style.willChange = "min-height"

  const grew = await animateProjectCardExpand({
    id,
    card,
    fromHeight,
    toHeight,
    fromScrollY: startScrollY,
    toScrollY,
    duration: projectExpandDuration(Math.abs(toHeight - fromHeight) + Math.abs(toScrollY - startScrollY)),
  })
  if (!grew || !isCurrentHomeReturnTransition(id)) return

  mask = document.createElement("div")
  mask.className = "project-expand-mask"
  mask.setAttribute("aria-hidden", "true")
  mask.style.top = `${headerHeight}px`
  mask.style.setProperty("--project-expand-mask-color", maskColor)
  document.body.appendChild(mask)

  lockHomeReturnScroll()
  window.scrollTo({ top: 0, left: 0, behavior: "auto" })
  siteState.lastScrollY = 0
  card.style.willChange = ""

  pushRouteUrl(detailTarget)
  render()

  const ready = await waitForRouteFirstPaint(id, detailTarget)
  if (!ready || !isCurrentHomeReturnTransition(id)) return

  unlockHomeReturnScroll()
  const scrollSettled = await settleRouteScrollPosition(id, target)
  if (!scrollSettled || !isCurrentHomeReturnTransition(id)) return

  await fadeOutProjectExpandMask(mask, PROJECT_EXPAND_MASK_FADE_MS, id)
  if (!isCurrentHomeReturnTransition(id)) return
  finishHomeReturnTransition(id)
}

function homeUrl() {
  const url = new URL(hrefFor("/"), window.location.href)
  url.hash = ""
  return url
}

function pushHomeRoute() {
  pushRouteUrl(routeTargetFromUrl(homeUrl()))
  window.scrollTo({ top: 0, left: 0, behavior: "auto" })
}

function targetRouteDatasetValue(path) {
  return path === "/" ? "home" : path
}

async function waitForRouteFirstPaint(id, target) {
  await waitForAnimationFrames(2)
  if (!isCurrentHomeReturnTransition(id)) return false

  const fontReady = document.fonts?.ready?.catch?.(() => {}) || Promise.resolve()
  await Promise.race([fontReady, waitForMs(HOME_RETURN_FONT_READY_MS)])
  if (!isCurrentHomeReturnTransition(id)) return false

  const main = document.querySelector(".site-main")
  if (!main || main.dataset.route !== targetRouteDatasetValue(target.path)) return false

  const images = [...main.querySelectorAll("img")].filter(
    (image, index) => index < 6 || image.loading === "eager",
  )
  await Promise.race([
    Promise.all(images.map((image) => waitForImageReady(image))),
    waitForMs(HOME_RETURN_READY_TIMEOUT_MS),
  ])
  await waitForAnimationFrames(1)
  return isCurrentHomeReturnTransition(id)
}

function currentRouteCompactProgress() {
  const scrollY = window.scrollY || window.pageYOffset || 0
  return clamp(scrollY / readHeaderMetrics().distance, 0, 1)
}

function sectionScrollTop(hash) {
  const target = document.getElementById(hash)
  if (!target) return null
  const currentY = window.scrollY || window.pageYOffset || 0
  const headerOffset = readHeaderMetrics().compactHeight + 1
  return Math.max(0, target.getBoundingClientRect().top + currentY - headerOffset)
}

// Every JS write that expects the page to be at `top` from this frame on
// goes through here. html keeps `scroll-behavior: smooth` for in-page
// fragment links, and scrollTo({ behavior: "auto" }) inherits it: a per-frame
// loop then restarts a native glide on every frame, and WebKit cancels a
// just-started glide whenever scroll anchoring adjusts (an opening drawer
// adjusts it every frame), so the page climbed with the drawer and landed
// only if the last glide survived (2026-12-19: 8 failed opens in 36, 0 in 48
// with this). "instant" is synchronous in WebKit and Chromium.
function setPageScrollTop(top) {
  window.scrollTo({ top, left: 0, behavior: "instant" })
}

function pageMaxScrollY() {
  return Math.max(
    0,
    document.documentElement.scrollHeight -
      Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0),
  )
}

function sectionScrollDuration(distance) {
  if (prefersReducedMotion()) return 1
  return clamp(
    SECTION_SCROLL_MIN_MS + Math.abs(distance) * SECTION_SCROLL_DISTANCE_RATIO,
    SECTION_SCROLL_MIN_MS,
    SECTION_SCROLL_MAX_MS,
  )
}

function syncScrollDrivenVisuals({
  syncHeader = true,
  syncFooter = true,
  syncRules = true,
  publishMoving = false,
} = {}) {
  const currentY = window.scrollY || window.pageYOffset || 0
  siteState.lastScrollY = currentY
  siteState.pendingScrollDelta = 0

  if (syncHeader && !isHomeReturnTransitionActive()) {
    const progress = clamp(currentY / readHeaderMetrics().distance, 0, 1)
    if (publishMoving) {
      if (siteState.followFrame) cancelAnimationFrame(siteState.followFrame)
      siteState.followFrame = 0
      siteState.lastFrameTime = 0
      siteState.targetProgress = progress
      siteState.visualProgress = progress
      publishHeaderMotionState(true)
      applyHeaderProgress(progress)
    } else {
      setHeaderTarget(progress, true)
    }
  }

  if (syncFooter && siteState.hasFooterGallery) {
    updateFooterGalleryReveal({ immediate: true })
  }

  if (syncRules && siteState.hasProjectRuleTargets) {
    updateProjectRuleReveal()
  }
}

function clearSectionScrollTimers() {
  siteState.sectionScrollTimers.forEach((timer) => window.clearTimeout(timer))
  siteState.sectionScrollTimers.clear()
}

function cleanupSectionScrollEnvironment() {
  siteState.sectionScrollCleanup?.()
  siteState.sectionScrollCleanup = null
  if (siteState.sectionScrollPreviousBehavior !== null) {
    document.documentElement.style.scrollBehavior = siteState.sectionScrollPreviousBehavior
    siteState.sectionScrollPreviousBehavior = null
  }
  delete document.documentElement.dataset.sectionScroll
}

function cancelSectionScroll(options = {}) {
  siteState.sectionScrollToken += 1
  if (siteState.sectionScrollFrame) cancelAnimationFrame(siteState.sectionScrollFrame)
  siteState.sectionScrollFrame = 0
  clearSectionScrollTimers()
  cleanupSectionScrollEnvironment()
  if (options.sync) syncScrollDrivenVisuals()
  if (options.suppressMagnet) {
    window.__RED_SCROLL_MAGNET__?.cancel?.({ suppress: options.suppressMagnet })
  }
}

async function settleRouteScrollPosition(id, target) {
  for (let attempt = 0; attempt < 18; attempt += 1) {
    if (!isCurrentHomeReturnTransition(id)) return false
    if (target.scrollMode === "section" && target.hash) {
      scrollToPageSection(target.hash, { immediate: true })
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" })
    }
    siteState.lastScrollY = window.scrollY || window.pageYOffset || 0
    await waitForAnimationFrames(1)
    if (target.scrollMode === "section" && target.hash) {
      const expectedTop = sectionScrollTop(target.hash)
      if (expectedTop === null) return true
      if (Math.abs((window.scrollY || window.pageYOffset || 0) - expectedTop) <= 1.5) return true
    } else if ((window.scrollY || window.pageYOffset || 0) <= 0.5) {
      return true
    }
  }
  return isCurrentHomeReturnTransition(id)
}

function cancelHomeReturnTransition(options = {}) {
  const transition = siteState.homeReturnTransition
  if (!transition) return
  if (transition.frame) cancelAnimationFrame(transition.frame)
  transition.snowCleanup?.()
  siteState.homeReturnTransition = null
  clearHomeReturnTransitionPhase()
  unlockHomeReturnScroll()
  siteState.lastFrameTime = 0
  if (options.syncHeaderToScroll !== false) {
    const scrollY = window.scrollY || window.pageYOffset || 0
    setHeaderTarget(clamp(scrollY / readHeaderMetrics().distance, 0, 1), true)
  }
}

function finishHomeReturnTransition(id) {
  if (!isCurrentHomeReturnTransition(id)) return
  const transition = siteState.homeReturnTransition
  if (transition?.frame) cancelAnimationFrame(transition.frame)
  transition?.snowCleanup?.()
  const finalCompactProgress = Number.isFinite(transition?.targetCompactProgress)
    ? transition.targetCompactProgress
    : currentRouteCompactProgress()
  const shouldScrollTop = transition?.scrollMode !== "section"
  const targetHash = transition?.targetHash || ""
  siteState.homeReturnTransition = null
  clearHomeReturnTransitionPhase()
  unlockHomeReturnScroll()
  if (shouldScrollTop) {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" })
    setHeaderTarget(0, true)
  } else {
    setHeaderTarget(finalCompactProgress, true)
    if (targetHash) scrollToPageSection(targetHash, { immediate: true })
    setHeaderTarget(currentRouteCompactProgress(), true)
  }
  siteState.lastScrollY = window.scrollY || window.pageYOffset || 0
  setupNavHoverSpacing({ force: true })
  requestLayoutEffectsUpdate({
    rules: siteState.hasProjectRuleTargets,
    footer: siteState.hasFooterGallery,
  })
}

async function startHomeReturnTransition(value = homeUrl(), options = {}) {
  const target = routeTargetFromUrl(value)
  if (!target) return
  if (isHomeReturnTransitionActive()) return

  cancelSectionScroll({ suppressMagnet: HOME_RETURN_COVER_MS + HOME_RETURN_REVEAL_MS })
  window.__RED_SCROLL_MAGNET__?.cancel?.({ suppress: HOME_RETURN_COVER_MS + HOME_RETURN_REVEAL_MS })
  const id = siteState.homeReturnTransitionId + 1
  siteState.homeReturnTransitionId = id
  const startCompactProgress = clamp(siteState.visualProgress, 0, 1)
  siteState.homeReturnLockedScrollY = window.scrollY || window.pageYOffset || 0
  siteState.homeReturnTransition = {
    id,
    phase: "covering",
    frame: 0,
    coverProgress: 0,
    compactProgress: startCompactProgress,
    targetPath: target.path,
    targetHash: target.hash,
    targetHref: target.url.href,
    scrollMode: target.scrollMode,
    targetCompactProgress: target.scrollMode === "section" ? currentRouteCompactProgress() : 0,
    snowCleanup: null,
  }

  if (siteState.followFrame) cancelAnimationFrame(siteState.followFrame)
  siteState.followFrame = 0
  cancelLayoutEffectsUpdate({ clearPending: true })
  siteState.lastFrameTime = 0
  setHomeReturnSpacerHeight()
  lockHomeReturnScroll()
  setHomeReturnTransitionPhase("covering")

  const [covered] = await Promise.all([
    animateHomeReturnHeader({
      id,
      fromCover: 0,
      toCover: 1,
      fromCompact: startCompactProgress,
      toCompact: 0,
      duration: HOME_RETURN_COVER_MS,
    }),
    playRouteExitSnow(id, HOME_RETURN_COVER_MS),
  ])
  if (!covered || !isCurrentHomeReturnTransition(id)) return

  setHomeReturnTransitionPhase("covered")
  const homeSpacerHeight = readHeaderMetrics().fullHeight
  setHomeReturnSpacerHeight(homeSpacerHeight)
  unlockHomeReturnScroll()
  siteState.homeReturnLockedScrollY = 0
  window.scrollTo({ top: 0, left: 0, behavior: "auto" })
  siteState.lastScrollY = window.scrollY || window.pageYOffset || 0
  cancelLayoutEffectsUpdate({ clearPending: true })
  if (options.updateHistory !== false) pushRouteUrl(target)
  window.scrollTo({ top: 0, left: 0, behavior: "auto" })
  render()
  cleanupRouteExitSnow(id)
  setHomeReturnSpacerHeight(homeSpacerHeight)
  lockHomeReturnScroll()
  const transition = siteState.homeReturnTransition
  if (transition && transition.id === id) {
    transition.coverProgress = 1
    transition.compactProgress = 0
    applyHomeReturnTransitionVisual(transition)
  }
  window.scrollTo({ top: 0, left: 0, behavior: "auto" })
  siteState.lastScrollY = window.scrollY || window.pageYOffset || 0

  const ready = await waitForRouteFirstPaint(id, target)
  if (!ready || !isCurrentHomeReturnTransition(id)) return

  unlockHomeReturnScroll()
  const scrollSettled = await settleRouteScrollPosition(id, target)
  if (!scrollSettled || !isCurrentHomeReturnTransition(id)) return
  const revealCompactProgress = target.scrollMode === "section" ? currentRouteCompactProgress() : 0
  siteState.homeReturnTransition.targetCompactProgress = revealCompactProgress
  setHomeReturnTransitionPhase("revealing")
  const revealed = await animateHomeReturnHeader({
    id,
    fromCover: 1,
    toCover: 0,
    fromCompact: revealCompactProgress,
    toCompact: revealCompactProgress,
    duration: HOME_RETURN_REVEAL_MS,
  })
  if (revealed) finishHomeReturnTransition(id)
}

function navigateRouteWithoutTransition(value = homeUrl(), options = {}) {
  const target = routeTargetFromUrl(value)
  if (!target) return
  cancelSectionScroll({ suppressMagnet: SECTION_SCROLL_MAGNET_SUPPRESS_MS })
  cancelHomeReturnTransition({ syncHeaderToScroll: false })
  if (options.updateHistory !== false) pushRouteUrl(target)
  if (target.scrollMode !== "section") setPageScrollTop(0)
  render()
  if (target.scrollMode === "section" && target.hash) {
    scrollToPageSection(target.hash, { immediate: true })
    scheduleScrollToPageSection(target.hash, { immediate: true, attempts: 5 })
    setHeaderTarget(currentRouteCompactProgress(), true)
  } else {
    setHeaderTarget(0, true)
  }
}

function navigateHomeWithoutTransition() {
  navigateRouteWithoutTransition(homeUrl())
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

const latinTextPattern = /[A-Za-z0-9][A-Za-z0-9’'&./:+-]*(?:\s+[A-Za-z0-9][A-Za-z0-9’'&./:+-]*)*/g
const simplifiedChinesePhrases = [
  ["計畫", "计划"],
  ["佈局", "布局"],
]
const simplifiedChineseCharacters = new Map(
  Object.entries({
    並: "并",
    乾: "干",
    亂: "乱",
    佈: "布",
    來: "来",
    個: "个",
    們: "们",
    傳: "传",
    優: "优",
    儲: "储",
    內: "内",
    兩: "两",
    則: "则",
    創: "创",
    劃: "划",
    勁: "劲",
    動: "动",
    務: "务",
    勢: "势",
    勵: "励",
    區: "区",
    協: "协",
    參: "参",
    員: "员",
    問: "问",
    啟: "启",
    單: "单",
    嗶: "哔",
    嘗: "尝",
    圍: "围",
    圖: "图",
    團: "团",
    執: "执",
    場: "场",
    塊: "块",
    奮: "奋",
    學: "学",
    宮: "宫",
    實: "实",
    寶: "宝",
    將: "将",
    專: "专",
    對: "对",
    導: "导",
    層: "层",
    屬: "属",
    帶: "带",
    幟: "帜",
    庫: "库",
    廣: "广",
    強: "强",
    彈: "弹",
    後: "后",
    徑: "径",
    從: "从",
    愛: "爱",
    態: "态",
    慮: "虑",
    憂: "忧",
    應: "应",
    戰: "战",
    戲: "戏",
    戶: "户",
    掃: "扫",
    掙: "挣",
    換: "换",
    擊: "击",
    據: "据",
    攝: "摄",
    敗: "败",
    敘: "叙",
    數: "数",
    斷: "断",
    於: "于",
    時: "时",
    暢: "畅",
    會: "会",
    東: "东",
    條: "条",
    業: "业",
    構: "构",
    樂: "乐",
    標: "标",
    樣: "样",
    機: "机",
    檔: "档",
    檢: "检",
    權: "权",
    歡: "欢",
    歲: "岁",
    歷: "历",
    殘: "残",
    氣: "气",
    決: "决",
    沒: "没",
    淨: "净",
    測: "测",
    準: "准",
    滿: "满",
    漸: "渐",
    潔: "洁",
    潛: "潜",
    濟: "济",
    瀏: "浏",
    為: "为",
    無: "无",
    熱: "热",
    爾: "尔",
    牽: "牵",
    狀: "状",
    獎: "奖",
    獨: "独",
    獲: "获",
    獻: "献",
    現: "现",
    瑣: "琐",
    環: "环",
    畫: "画",
    當: "当",
    發: "发",
    盡: "尽",
    監: "监",
    盤: "盘",
    眾: "众",
    確: "确",
    碼: "码",
    磯: "矶",
    礙: "碍",
    礦: "矿",
    禮: "礼",
    種: "种",
    稱: "称",
    穩: "稳",
    競: "竞",
    節: "节",
    範: "范",
    簡: "简",
    紀: "纪",
    納: "纳",
    級: "级",
    細: "细",
    終: "终",
    組: "组",
    結: "结",
    絡: "络",
    給: "给",
    統: "统",
    經: "经",
    綜: "综",
    綠: "绿",
    維: "维",
    緊: "紧",
    線: "线",
    編: "编",
    緩: "缓",
    練: "练",
    縮: "缩",
    總: "总",
    繼: "继",
    續: "续",
    罰: "罚",
    義: "义",
    習: "习",
    聯: "联",
    聰: "聪",
    聲: "声",
    聽: "听",
    脈: "脉",
    腳: "脚",
    與: "与",
    興: "兴",
    蓋: "盖",
    藝: "艺",
    處: "处",
    螢: "萤",
    術: "术",
    裝: "装",
    複: "复",
    規: "规",
    視: "视",
    覺: "觉",
    覽: "览",
    觸: "触",
    計: "计",
    訊: "讯",
    討: "讨",
    記: "记",
    訪: "访",
    設: "设",
    評: "评",
    詞: "词",
    試: "试",
    該: "该",
    誌: "志",
    認: "认",
    誘: "诱",
    語: "语",
    課: "课",
    調: "调",
    談: "谈",
    論: "论",
    謎: "谜",
    講: "讲",
    識: "识",
    讀: "读",
    變: "变",
    讓: "让",
    負: "负",
    貨: "货",
    貫: "贯",
    責: "责",
    買: "买",
    費: "费",
    資: "资",
    質: "质",
    購: "购",
    賽: "赛",
    趨: "趋",
    跡: "迹",
    踐: "践",
    蹤: "踪",
    車: "车",
    較: "较",
    載: "载",
    輕: "轻",
    輯: "辑",
    輸: "输",
    轉: "转",
    辦: "办",
    這: "这",
    連: "连",
    進: "进",
    遊: "游",
    過: "过",
    達: "达",
    違: "违",
    適: "适",
    遷: "迁",
    遺: "遗",
    還: "还",
    邊: "边",
    邏: "逻",
    郵: "邮",
    醫: "医",
    銷: "销",
    錄: "录",
    錢: "钱",
    鍵: "键",
    鎖: "锁",
    鏈: "链",
    鐘: "钟",
    鑿: "凿",
    長: "长",
    門: "门",
    閃: "闪",
    開: "开",
    閒: "闲",
    間: "间",
    閱: "阅",
    關: "关",
    隊: "队",
    階: "阶",
    隨: "随",
    險: "险",
    隱: "隐",
    雙: "双",
    雜: "杂",
    離: "离",
    難: "难",
    電: "电",
    靈: "灵",
    響: "响",
    頁: "页",
    項: "项",
    順: "顺",
    須: "须",
    預: "预",
    領: "领",
    頭: "头",
    題: "题",
    額: "额",
    顏: "颜",
    類: "类",
    風: "风",
    飯: "饭",
    驗: "验",
    驟: "骤",
    體: "体",
    鬆: "松",
    鬥: "斗",
    鬱: "郁",
    魚: "鱼",
    鮮: "鲜",
    鵬: "鹏",
    麼: "么",
    點: "点",
    龐: "庞",
  })
)

function toSimplifiedChinese(value) {
  let result = String(value)
  simplifiedChinesePhrases.forEach(([traditional, simplified]) => {
    result = result.replaceAll(traditional, simplified)
  })
  return Array.from(result)
    .map((character) => simplifiedChineseCharacters.get(character) || character)
    .join("")
}

function wrapLatinRuns(html) {
  return String(html)
    .split(/(<[^>]+>|&[A-Za-z0-9#]+;)/g)
    .map((part) => {
      if (!part || part.startsWith("<") || part.startsWith("&")) return part
      return part.replace(latinTextPattern, '<span class="body-copy-latin">$&</span>')
    })
    .join("")
}

function formatChineseText(value) {
  return wrapLatinRuns(escapeHtml(toSimplifiedChinese(value)))
}

function formatChineseHtml(value) {
  return wrapLatinRuns(toSimplifiedChinese(value))
}

const copyTranslations = new Map([
  [
    "A turn-based strategy shooting board-game prototype built around movement, building, territory control, and tactical combat on a 15 by 15 grid.",
    "一個回合制策略射擊桌遊原型，以移動、建造、領地控制，以及 15 × 15 棋盤上的戰術戰鬥為核心。",
  ],
  ["Player Format: PvP, maximum 4 players.", "玩家形式：PvP，最多 4 名玩家。"],
  ["Estimated Play Time: 30 minutes.", "預估遊玩時間：30 分鐘。"],
  [
    "Primary Goal: eliminate the other player and be the last one standing.",
    "主要目標：淘汰其他玩家，成為最後留在場上的人。",
  ],
  [
    "Core hook: use movement to create building and shooting opportunities, reshaping the map into tactical advantage.",
    "核心機制：透過移動創造建造與射擊機會，將地圖重新塑造成戰術優勢。",
  ],
  [
    "The design defines cards, avatars, dice, blocks, territory marks, power-ups, procedures, purchasing, combat range, and inventory rules as a complete board-game document.",
    "此設計將卡牌、角色棋子、骰子、方塊、領地標記、增益道具、流程、購買、戰鬥範圍與庫存規則整理成一份完整的桌遊文件。",
  ],
  [
    "The prototype connects traversal, building, shooting, and resource management into one turn structure, so each action can change both board state and future strategy.",
    "原型將移動、建造、射擊與資源管理整合進同一個回合結構，使每個行動都能同時改變棋盤狀態與後續策略。",
  ],
  [
    "A refrigerator management and food-waste monitoring app prototype for tracking purchases, freshness status, storage planning, and shopping decisions.",
    "一個冰箱管理與食物浪費監測 App 原型，用於追蹤購買紀錄、新鮮度狀態、收納規劃與購物決策。",
  ],
  ["Team project by Red, Mika, and Kaiyi.", "由 Red、Mika 與 Kaiyi 共同完成的團隊專案。"],
  [
    "Research includes problem statement, interviews, insights, persona, competitor analysis, user flow, and wireframes.",
    "研究內容包含問題定義、訪談、洞察、使用者角色、競品分析、使用者流程與線框稿。",
  ],
  [
    "Final output includes high-fidelity mobile screens for onboarding, inventory, receipt scanning, waste tracking, and item details.",
    "最終輸出包含高保真手機介面，涵蓋新手引導、庫存、收據掃描、浪費追蹤與品項細節。",
  ],
  [
    "Fresh food often exceeds its shelf life because users do not plan purchase quantity, storage, and cooking timing clearly enough. The prototype focuses on reducing waste of both money and food.",
    "新鮮食材常因使用者沒有清楚規劃購買數量、儲存方式與烹調時間而超過保存期限。此原型聚焦於降低金錢與食物的雙重浪費。",
  ],
  [
    "How might an app help users organize refrigerator storage, raw materials, leftovers, freshness reminders, meal plans, and shopping plans in one coherent flow?",
    "一個 App 如何能在同一套連貫流程中，協助使用者整理冰箱收納、原材料、剩菜、新鮮度提醒、餐食計畫與購物計畫？",
  ],
  [
    "An interaction prototype for managing large collections of digital assets across online and offline resource locations.",
    "一個互動原型，用於管理分散在線上與離線資源位置中的大量數位素材。",
  ],
  [
    "Targets images, videos, 3D models, and text resources across multiple devices and platforms.",
    "目標涵蓋跨裝置與跨平台的圖片、影片、3D 模型與文字資源。",
  ],
  [
    "Explores a concise system for locating and organizing files without losing context.",
    "探索一套簡潔的定位與整理檔案系統，同時保留檔案原本的脈絡。",
  ],
  [
    "Prototype documentation is presented through a layered interface and embedded design preview.",
    "原型文件透過分層介面與嵌入式設計預覽呈現。",
  ],
  [
    "Managing vast collections of digital assets can become overwhelming and time-consuming. AssetHub proposes a central place that helps users target resources efficiently.",
    "管理龐大的數位素材集合容易變得繁瑣且耗時。AssetHub 提出一個集中位置，協助使用者更有效率地鎖定所需資源。",
  ],
  [
    "The page frames the tool as a practical interface system rather than a marketing concept, emphasizing access, file context, and cross-platform organization.",
    "此頁面將工具定位為實用的介面系統，而非行銷概念，並強調存取、檔案脈絡與跨平台整理。",
  ],
  [
    "A print-focused graphic design exercise reimagining a Pitchfork magazine cover with a high-contrast editorial hierarchy.",
    "一個以印刷為核心的平面設計練習，重新想像 Pitchfork 雜誌封面，並建立高對比的編輯層級。",
  ],
  ["Cover subject: Beyonce, Cowboy Carter.", "封面主題：Beyonce，Cowboy Carter。"],
  [
    "Format explores masthead scale, editorial image cropping, barcode placement, and magazine-cover typography.",
    "版式探索刊頭尺度、編輯影像裁切、條碼位置與雜誌封面字體排印。",
  ],
  [
    "The design uses a restrained black-and-white system to keep the image and title hierarchy dominant.",
    "設計使用克制的黑白系統，使影像與標題層級保持主導。",
  ],
  [
    "The page centers a single magazine cover as the finished artifact, with visual emphasis on typographic proportion, portrait placement, and print layout balance.",
    "頁面以單一雜誌封面作為完成品核心，視覺重點放在字體比例、人像位置與印刷版面平衡。",
  ],
  [
    "The final cover is presented as a clean editorial object rather than a process-heavy case study.",
    "最終封面被呈現為乾淨的編輯物件，而不是以流程為主的案例研究。",
  ],
  [
    "A narrative game pitch about slow-paced, non-aggressive storytelling, visual interactive narrative language, and post-modern social problems.",
    "一個敘事遊戲提案，關於慢節奏、非攻擊性的故事講述、視覺互動敘事語言，以及後現代社會問題。",
  ],
  ["Tone: slow-paced and non-aggressive.", "語氣：慢節奏且非攻擊性。"],
  [
    "Narrative mode: visual interactive storytelling with music, narration, and sensory audiovisual language.",
    "敘事模式：結合音樂、旁白與感官視聽語言的視覺互動敘事。",
  ],
  [
    "Theme: personal struggle expanding into broader social challenges including identity, culture, depression, economics, and political shifts.",
    "主題：個人掙扎延展至更廣泛的社會挑戰，包含身分、文化、憂鬱、經濟與政治變動。",
  ],
  [
    "The story is told from a teenager's perspective in a semi-autobiographical mode, following a young individual across social classes and cultural fragmentation.",
    "故事以青少年的視角和半自傳式方式講述，跟隨一名年輕個體穿越社會階層與文化碎片化。",
  ],
  [
    "The pitch emphasizes an intuitive, sensory narrative style where visuals, music, and narration work together to carry emotion and story.",
    "提案強調直覺且感官化的敘事風格，讓視覺、音樂與旁白共同承載情感與故事。",
  ],
  [
    "Created a decision-making gameplay structure centered around information reading, judgment, and player actions.",
    "建立一套以資訊閱讀、判斷與玩家行動為核心的決策型遊戲結構。",
  ],
  ["Completed a fully playable prototype within 48 hours.", "在 48 小時內完成可完整遊玩的原型。"],
  ["Awarded 1st Place at the 2024 ArtCenter Game Jam.", "獲得 2024 ArtCenter Game Jam 第一名。"],
  [
    "Designed interaction structures and UI animation systems for ingredient management workflows.",
    "為食材管理流程設計互動結構與 UI 動畫系統。",
  ],
  [
    "Designed the core gameplay loop, resource economy, combat systems, and AI mechanics.",
    "設計核心遊戲循環、資源經濟、戰鬥系統與 AI 機制。",
  ],
  [
    "Developed iterative gameplay systems including Movement, Combat, Inventory, and AI finite-state logic.",
    "開發可迭代的遊戲系統，包含移動、戰鬥、庫存與 AI 有限狀態邏輯。",
  ],
  [
    "Assisted Professor Chesley Nesaeny in his Type 1 and Type 2 courses. Led individual and group critiques. Helped students conceptualize typographic ideas, create clear structures, and understand print practices.",
    "協助 Chesley Nesaeny 教授的 Type 1 與 Type 2 課程。帶領個人與小組評圖，協助學生發展字體排印概念、建立清楚結構，並理解印刷實務。",
  ],
])
for (const [english, chinese] of sbhCopyTranslations) copyTranslations.set(english, chinese)
for (const [english, chinese] of instrumentCopyTranslations) copyTranslations.set(english, chinese)

function bilingualText(value) {
  const english = escapeHtml(value)
  const translation = copyTranslations.get(String(value))
  if (!translation) return `<span class="body-copy-en">${english}</span>`

  return `<span class="body-copy-en">${english}</span><span class="body-copy-zh" lang="zh-Hans">${formatChineseText(translation)}</span>`
}

function bilingualRich(englishHtml, traditionalHtml) {
  return `<span class="body-copy-en">${englishHtml}</span><span class="body-copy-zh" lang="zh-Hans">${formatChineseHtml(traditionalHtml)}</span>`
}

function bilingualLine(value) {
  return `<span class="body-copy-line">${bilingualText(value)}</span>`
}

function headerMarkup() {
  const nav = navItems
    .map(
      (item) => `
        <a class="nav-item" href="${hrefFor("/")}#${item.hash}" data-nav-category="${escapeHtml(item.hash)}">
          <span class="nav-title">${escapeHtml(item.label)}</span>
          <span class="nav-detail">${escapeHtml(item.detail)}</span>
        </a>`
    )
    .join("")

  return `
    <header class="site-header" data-site-header>
      <div class="header-inner">
        <a class="brand" href="${hrefFor("/")}" aria-label="ReDInAStrikE home" data-home-logo>
          <span class="brand-square">
            <img class="brand-logo" src="${asset("assets/logo-vector.svg")}" alt="刹那繁红 ReDInAStrikE" />
          </span>
        </a>
        <nav class="nav-list" aria-label="Portfolio categories">${nav}</nav>
      </div>
      <div class="header-rule" aria-hidden="true"></div>
    </header>`
}

function mediaStyle(project) {
  // Keep the default media surface on the site paper token.  Explicit project
  // themes still override this value; the fallback must not introduce a
  // second, darker white around otherwise paper-coloured media.
  const background = project.mediaBackground || "var(--media-surface)"
  const hex = /^#([\da-f]{6})$/i.exec(background)?.[1]
  const rgb = hex ? Number.parseInt(hex, 16) : null
  return [
    "--media-aspect: 16 / 9",
    `--image-fit: ${project.imageFit || "cover"}`,
    `--image-position: ${project.imagePosition || "center center"}`,
    `--image-scale: ${project.imageScale ?? 1}`,
    `--preview-image-fit: ${project.previewImageFit || "contain"}`,
    `--preview-image-position: ${project.previewImagePosition || project.imagePosition || "center center"}`,
    `--media-bg: ${background}`,
    `--preview-ink: ${rgb === null ? "var(--ink)" : previewInkForRgb(rgb >> 16, (rgb >> 8) & 255, rgb & 255)}`,
    `--preview-rule: ${rgb === null ? "var(--rule)" : previewRuleForRgb(rgb >> 16, (rgb >> 8) & 255, rgb & 255)}`,
    // Sets the stacked bar's title to one line (stacked-project-bar.css).
    ...(project.titleLogo ? [] : [`--title-length: ${[...(project.pageTitle || project.displayTitle)].length}`]),
    // The shape of a picture flatter than 16:9, and the drawn part of a
    // transparent logo picture (review-emphasis.css, stacked-project-bar.css).
    ...(project.titleLogoName > 0 ? [`--project-title-logo-name: ${project.titleLogoName.toFixed(4)}`] : []),
    ...(project.pictureAspect > 0 ? [`--picture-aspect: ${project.pictureAspect.toFixed(4)}`] : []),
    ...(Array.isArray(project.pictureInk)
      ? [`--picture-ink-mid: ${((project.pictureInk[0] + project.pictureInk[1]) / 2).toFixed(4)}`]
      : []),
    ...(Array.isArray(project.pictureLogo)
      ? [`--picture-empty-below: ${Math.max(0, 1 - project.pictureLogo[1] - project.pictureLogo[3]).toFixed(4)}`]
      : []),
  ].join("; ")
}

function projectPreviewSummary(project) {
  if (project.path === "/serialdeminer") {
    return "A 48-hour game jam project combining mine-detection tools, first-person exploration, and compact puzzle levels in one playable prototype."
  }

  const caseStudyLeadSummaries = {
    "/ongoing-game-project": "A 2D survival prototype about turning family help into a resource the player must manage.",
    "/frontrooms-3d": "A first-person room-stream prototype about reading a shifting Backrooms-inspired sequence and finding a route through it.",
    "/game-prototype": "A mechanic prototype about reading a moving event and placing a local time-slowing zone.",
    "/shroom-pot-showdown": "An asymmetric chase between a drifting mushroom and hungry chopsticks.",
    "/alt-controller-2025-a": "A data-driven supermarket game about turning customer fields into shelf decisions.",
    "/myfridge": "A fridge app for people in their first job: food comes in from the receipt, and the waste is counted in dollars.",
    "/assethub": "A single searchable desktop for the images, clips, 3D files, and documents scattered across computer and cloud drives.",
    "/analog-game": "A turn-based fight where movement paints territory, building changes cover, and every shot reshapes the floating island.",
  }
  if (caseStudyLeadSummaries[project.path]) return caseStudyLeadSummaries[project.path]

  const knownSummary = framerProjectDetails[project.path]?.summary
  if (knownSummary) return knownSummary

  // Case study summaries are bilingual pairs where the copy was rewritten for
  // the drawer. The lead is a single line of English, so take that half.
  const caseStudySummary = caseStudyDetails[project.path]?.summary
  if (caseStudySummary) {
    return typeof caseStudySummary === "object" ? caseStudySummary.en : caseStudySummary
  }

  const practice = {
    game: "game design",
    ongoing: "ongoing game and narrative",
    interaction: "interaction design",
    graphic: "graphic design",
  }[project.navHash] || "interdisciplinary design"

  return `A selected project from Red Wang’s ${practice} practice. The full project page documents its process, system, and final outcome.`
}

function projectLeadSide(project) {
  const requestedSide = new URLSearchParams(window.location.search).get("preview-side")
  if (requestedSide === "left" || requestedSide === "right") return requestedSide
  return projects.indexOf(project) % 2 === 0 ? "left" : "right"
}

// A project whose own logo is its name (titleLogo) is never titled in the
// site's type: beside a picture that already shows the logo, a set name in a
// third typeface only competes with it (Red, 2026-12-19, on FRONTROOMSSS and
// Pitchfork). The title slot stays empty while the picture shows, and the
// logo itself becomes the title once the bar folds to its minimum and the
// picture leaves (review-emphasis.css). The name stays in the markup for
// screen readers. Eager: the slot opens mid-scroll and must not wait on it.
function projectHeadTitleMarkup(project) {
  const title = project.pageTitle || project.displayTitle
  if (!project.titleLogo) return `<h2>${escapeHtml(title)}</h2>`
  return `<h2 class="has-project-logo"><span class="project-preview-title-text">${escapeHtml(title)}</span><img class="project-preview-logo" ${imageSourceAttrs(project.titleLogo)} alt="" aria-hidden="true" loading="eager" decoding="async" /></h2>`
}

// Identity flags the card's own CSS reads in every state, including the
// snapshots that copy it (they keep its attributes).
function projectIdentityAttributes(project) {
  const relay = project.pictureRelay?.wordmark
    ? ` data-picture-relay="true" data-picture-relay-lockup="${escapeHtml(asset(project.image))}" data-picture-relay-wordmark="${escapeHtml(asset(project.pictureRelay.wordmark))}"`
    : ""
  const type = project.typeSystem ? ` data-type-system="${escapeHtml(project.typeSystem)}"` : ""
  const pictureName = Array.isArray(project.pictureName)
    ? ` data-picture-name="${project.pictureName.map((value) => Number(value.toFixed(5))).join(" ")}"`
    : ""
  const pictureLogo = Array.isArray(project.pictureLogo)
    ? ` data-picture-logo="${project.pictureLogo.map((value) => Number(value.toFixed(5))).join(" ")}"`
    : ""
  return `${project.titleLogo ? ` data-title-logo="true"` : ""}${pictureLogo}${pictureName}${type}${relay}`
}

function projectLeadMarkup(project, { detail = false } = {}) {
  const side = projectLeadSide(project)
  const title = project.pageTitle || project.displayTitle
  const leadLabel = detail ? `${title} project introduction` : `${title} project preview`

  return `
    <section class="project-lead project-card is-project-preview" data-card-side="${side}" data-media-bg-mode="${project.mediaBackground ? "fixed" : "image"}"${projectIdentityAttributes(project)} aria-label="${escapeHtml(leadLabel)}" style="${mediaStyle(project)}">
      <figure class="project-media${project.mediaBackground ? " has-media-background" : ""}">
        <img
          ${imageSourceAttrs(project.image)}
          alt="${escapeHtml(title)}"
          sizes="(max-width: 700px) calc(100vw - 36px), (max-width: 980px) min(760px, calc(100vw - 48px)), 44vw"
          loading="eager"
          fetchpriority="high"
          decoding="async"
        />
      </figure>
      <div class="project-preview-copy">
        <div class="project-preview-head">
          ${projectHeadTitleMarkup(project)}
          <p class="project-preview-meta">
            <span class="project-preview-meta-subtitle">${escapeHtml(project.displayTitle)}</span>
            <span class="project-preview-meta-date">${escapeHtml(project.date)}</span>
          </p>
        </div>
        <p class="project-preview-summary" data-typewriter-skip>${escapeHtml(projectPreviewSummary(project))}</p>
      </div>
    </section>`
}

function projectCard(project, index, loadingIndex = index, options = {}) {
  const eagerImageLimit = Number.isFinite(options.eagerImageLimit)
    ? Math.max(0, options.eagerImageLimit)
    : CATALOG_DEFAULT_EAGER_IMAGE_COUNT
  const eagerImage = loadingIndex < eagerImageLimit
  const fetchPriority = eagerImage && loadingIndex < 4 ? "high" : "auto"
  const videoAttributes = project.youtube && !options.muted
    ? ` data-hover-youtube="${escapeHtml(project.youtube)}"`
    : ""
  const mutedClass = options.muted ? " is-filter-muted" : ""
  const mutedAttributes = options.muted ? ` data-filter-muted="true"` : ""
  const mediaBackgroundClass = project.mediaBackground ? " has-media-background" : ""
  const mediaBackgroundMode = project.mediaBackground ? "fixed" : "image"
  const halftoneCanvas = options.muted
    ? `<canvas class="project-halftone" aria-hidden="true"></canvas>`
    : ""
  const cardSide = loadingIndex % 2 === 0 ? "left" : "right"

  return `
    <a class="project-card${mutedClass}" href="${hrefFor(project.path)}" data-project-card data-card-side="${cardSide}" data-section="${escapeHtml(project.navHash)}" data-index="${index}" data-media-bg-mode="${mediaBackgroundMode}"${projectIdentityAttributes(project)} aria-label="${escapeHtml(`${project.displayTitle}, ${project.pageTitle}, ${project.date}`)}" aria-expanded="false" style="${mediaStyle(project)}"${mutedAttributes}>
      <figure class="project-media${mediaBackgroundClass}"${videoAttributes}>
        <img
          ${imageSourceAttrs(project.image)}
          alt="${escapeHtml(project.pageTitle)}"
          sizes="(max-width: 700px) calc(100vw - 36px), (max-width: 980px) min(760px, calc(100vw - 48px)), 44vw"
          loading="${eagerImage ? "eager" : "lazy"}"
          fetchpriority="${fetchPriority}"
          decoding="async"
        />
        ${halftoneCanvas}
      </figure>
      <div class="project-meta">
        <span class="project-title">${escapeHtml(project.displayTitle)}</span>
        <span class="project-date">${escapeHtml(project.date)}</span>
      </div>
      <div class="project-preview-copy" aria-hidden="true">
        <div class="project-preview-head">
          ${projectHeadTitleMarkup(project)}
          <p class="project-preview-meta" data-typewriter-skip>
            <span class="project-preview-meta-subtitle">${escapeHtml(project.displayTitle)}</span>
            <span class="project-preview-meta-date">${escapeHtml(project.date)}</span>
          </p>
        </div>
        <p class="project-preview-summary" data-typewriter-skip>${escapeHtml(projectPreviewSummary(project))}</p>
      </div>
    </a>`
}

function dominantMediaCacheKey(img) {
  const source = img.currentSrc || img.src || img.getAttribute("src") || ""
  return `${source}:${img.naturalWidth}x${img.naturalHeight}`
}

function trimMediaDominantCache() {
  while (siteState.mediaBackgroundCache.size > MEDIA_DOMINANT_CACHE_LIMIT) {
    const first = siteState.mediaBackgroundCache.keys().next().value
    siteState.mediaBackgroundCache.delete(first)
  }
}

function previewInkForRgb(red, green, blue) {
  const luma = 0.2126 * red + 0.7152 * green + 0.0722 * blue
  return luma < 92 ? "rgb(248 247 245)" : "rgb(69 69 69)"
}

function previewRuleForRgb(red, green, blue) {
  const linear = (channel) => {
    const value = channel / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }
  const luminance = 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
  const darkLuminance = 0.2126 * linear(RICH_BLACK.red) + 0.7152 * linear(RICH_BLACK.green) + 0.0722 * linear(RICH_BLACK.blue)
  const darkContrast = (Math.max(luminance, darkLuminance) + 0.05) /
    (Math.min(luminance, darkLuminance) + 0.05)
  const whiteContrast = 1.05 / (luminance + 0.05)
  return whiteContrast > darkContrast ? "#ffffff" : RICH_BLACK.css
}

function addMediaColorBucket(buckets, pixels, index) {
  const alpha = pixels[index + 3]
  if (alpha < MEDIA_DOMINANT_ALPHA_MIN) return false

  const red = pixels[index]
  const green = pixels[index + 1]
  const blue = pixels[index + 2]
  const bucketKey = `${red >> 4}:${green >> 4}:${blue >> 4}`
  const bucket = buckets.get(bucketKey) || { count: 0, red: 0, green: 0, blue: 0 }
  bucket.count += 1
  bucket.red += red
  bucket.green += green
  bucket.blue += blue
  buckets.set(bucketKey, bucket)
  return true
}

function dominantMediaBucket(buckets) {
  let dominant = null
  for (const bucket of buckets.values()) {
    if (!dominant || bucket.count > dominant.count) dominant = bucket
  }
  return dominant
}

function mediaBackgroundFromBucket(bucket) {
  if (!bucket) return null

  const red = Math.round(bucket.red / bucket.count)
  const green = Math.round(bucket.green / bucket.count)
  const blue = Math.round(bucket.blue / bucket.count)
  return {
    background: `rgb(${red} ${green} ${blue})`,
    ink: previewInkForRgb(red, green, blue),
    rule: previewRuleForRgb(red, green, blue),
  }
}

function dominantMediaBackgroundFromImage(img) {
  if (!img?.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) return null

  const key = dominantMediaCacheKey(img)
  const cached = siteState.mediaBackgroundCache.get(key)
  if (cached) return cached

  const scale = MEDIA_DOMINANT_SAMPLE_MAX / Math.max(img.naturalWidth, img.naturalHeight)
  const width = Math.max(1, Math.round(img.naturalWidth * Math.min(1, scale)))
  const height = Math.max(1, Math.round(img.naturalHeight * Math.min(1, scale)))
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height

  const context = canvas.getContext("2d", {
    alpha: true,
    colorSpace: "srgb",
    willReadFrequently: true,
  })
  if (!context) return null

  try {
    context.drawImage(img, 0, 0, width, height)
    const pixels = context.getImageData(0, 0, width, height).data
    const fullBuckets = new Map()
    const edgeBuckets = new Map()
    const edgeSize = Math.max(
      MEDIA_EDGE_SAMPLE_MIN_PX,
      Math.round(Math.min(width, height) * MEDIA_EDGE_SAMPLE_RATIO),
    )

    for (let y = 0; y < height; y += 1) {
      const yIsEdge = y < edgeSize || y >= height - edgeSize
      for (let x = 0; x < width; x += 1) {
        const index = (y * width + x) * 4
        if (!addMediaColorBucket(fullBuckets, pixels, index)) continue
        if (yIsEdge || x < edgeSize || x >= width - edgeSize) {
          addMediaColorBucket(edgeBuckets, pixels, index)
        }
      }
    }

    const dominant = dominantMediaBucket(edgeBuckets) || dominantMediaBucket(fullBuckets)
    if (!dominant) return null

    const result = mediaBackgroundFromBucket(dominant)
    if (!result) return null

    siteState.mediaBackgroundCache.set(key, result)
    trimMediaDominantCache()
    return result
  } catch {
    return null
  }
}

function applyDominantMediaBackground(card) {
  if (!card || card.dataset.mediaBgMode === "fixed") return false

  const media = card.querySelector(".project-media")
  const img = media?.querySelector("img")
  if (!media || !img) return false

  const result = dominantMediaBackgroundFromImage(img)
  if (!result) return false

  card.style.setProperty("--media-bg", result.background)
  card.style.setProperty("--preview-media-bg", result.background)
  card.style.setProperty("--preview-ink", result.ink)
  card.style.setProperty("--preview-rule", result.rule)
  media.classList.add("has-media-background")
  // The lead band is a sibling of the case article, so its sampled theme colour
  // cannot be inherited. Publish it only into the active detail scope so one
  // catalog cover cannot tint every other project's accents.
  publishCaseAccent(card, result.background)
  return true
}

function parseCssColorChannels(color) {
  const raw = String(color || "").trim()
  if (!raw) return null

  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(raw)
  if (hex) {
    const value = hex[1]
    const full = value.length === 3
      ? value.split("").map((ch) => `${ch}${ch}`).join("")
      : value
    const rgb = Number.parseInt(full, 16)
    return { red: (rgb >> 16) & 255, green: (rgb >> 8) & 255, blue: rgb & 255 }
  }

  const rgb = /^rgba?\(\s*([.\d]+)[%]?\s*[,\s]\s*([.\d]+)[%]?\s*[,\s]\s*([.\d]+)[%]?/i.exec(raw)
  if (!rgb) return null
  return {
    red: Math.round(Number(rgb[1])),
    green: Math.round(Number(rgb[2])),
    blue: Math.round(Number(rgb[3])),
  }
}

function relativeChannelLuminance(channel) {
  const value = channel / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

function relativeColorLuminance(red, green, blue) {
  return (
    0.2126 * relativeChannelLuminance(red) +
    0.7152 * relativeChannelLuminance(green) +
    0.0722 * relativeChannelLuminance(blue)
  )
}

function caseAccentContrast(background) {
  const channels = parseCssColorChannels(background)
  if (!channels) {
    return { stroke: RICH_BLACK.css, needsStroke: false }
  }

  const { red, green, blue } = channels
  const accentLum = relativeColorLuminance(red, green, blue)
  // Case flow cards sit on paper / surface-soft. If the project header colour is
  // close to those fills, accents need a reverse stroke to stay readable.
  const paperLum = relativeColorLuminance(248, 247, 245)
  const contrast =
    (Math.max(paperLum, accentLum) + 0.05) / (Math.min(paperLum, accentLum) + 0.05)
  return {
    stroke: accentLum > 0.45 ? RICH_BLACK.css : "#f8f7f5",
    needsStroke: contrast < 1.85,
  }
}

// Case sections accent with the colour of the project's own lead header, so the
// highlight always belongs to the project being read rather than a shared
// palette leftover from another catalog card.
function applyCaseAccentToScope(scope, background) {
  if (!scope || !background) return
  const contrast = caseAccentContrast(background)
  scope.style.setProperty("--case-accent", background)
  scope.style.setProperty("--case-accent-stroke", contrast.stroke)
  if (contrast.needsStroke) scope.dataset.caseAccentContrast = "light"
  else delete scope.dataset.caseAccentContrast
}

function publishCaseAccent(card, background) {
  if (!card || !background) return

  const drawerInner = card.closest(".project-detail-drawer-inner")
  if (drawerInner) {
    applyCaseAccentToScope(drawerInner, background)
    return
  }

  const detailMain = card.closest(".site-main.detail-page")
  if (detailMain) {
    applyCaseAccentToScope(detailMain, background)
    return
  }

  // Expanded catalog lead is a sibling of its drawer, not a child. Carry the
  // sampled header colour onto that drawer only — never onto homepage site-main.
  const drawerState = siteState.projectDetailDrawer
  if (drawerState?.card === card && drawerState.element?.isConnected) {
    applyCaseAccentToScope(drawerState.element, background)
  }
}

function resolvedCardThemeBackground(card) {
  if (!card) return ""
  const inline =
    card.style.getPropertyValue("--preview-media-bg").trim() ||
    card.style.getPropertyValue("--media-bg").trim()
  if (inline) return inline
  const computed = getComputedStyle(card)
  return (
    computed.getPropertyValue("--preview-media-bg").trim() ||
    computed.getPropertyValue("--media-bg").trim() ||
    computed.getPropertyValue("--media-surface").trim()
  )
}

function syncDetailPageCaseAccent(root = document) {
  const main = root.querySelector?.(".site-main.detail-page") ||
    (root.matches?.(".site-main.detail-page") ? root : null)
  if (!main) return
  const lead = main.querySelector(".project-lead")
  const background = resolvedCardThemeBackground(lead) ||
    main.style.getPropertyValue("--case-accent").trim()
  if (background) applyCaseAccentToScope(main, background)
}

function bindDominantMediaBackground(card) {
  if (!card) return
  if (card.dataset.mediaBgMode === "fixed") {
    const background = resolvedCardThemeBackground(card)
    if (background) publishCaseAccent(card, background)
    return
  }

  if (applyDominantMediaBackground(card)) return

  const img = card.querySelector(".project-media img")
  if (!img || siteState.mediaBackgroundImageBound.has(img)) return

  siteState.mediaBackgroundImageBound.add(img)
  const applyWhenReady = () => {
    if (card.isConnected) applyDominantMediaBackground(card)
  }
  img.addEventListener("load", applyWhenReady, { once: true, passive: true })
  img.addEventListener("error", applyWhenReady, { once: true, passive: true })
}

function setupMediaDominantBackgrounds(root = document) {
  root.querySelectorAll?.(".project-card").forEach(bindDominantMediaBackground)
}

function galleryTile(project, index, isClone = false) {
  const hiddenAttributes = isClone ? ` aria-hidden="true" tabindex="-1"` : ""
  const mediaBackgroundClass = project.mediaBackground ? " has-media-background" : ""
  // The gallery sits below the catalog and renders four repeated sets. Keep
  // those images out of the critical request/decode path; the browser will
  // still prefetch them as the footer approaches the viewport.
  const imageLoading = "lazy"

  return `
    <a class="footer-gallery-tile" href="${hrefFor(project.path)}" style="${mediaStyle(project)}"${hiddenAttributes}>
      <figure class="footer-gallery-media${mediaBackgroundClass}">
        <img
          ${imageSourceAttrs(project.image)}
          alt="${escapeHtml(project.pageTitle)}"
          sizes="(max-width: 700px) 76vw, (max-width: 980px) 46vw, 27vw"
          loading="${imageLoading}"
          fetchpriority="low"
          decoding="async"
        />
      </figure>
      <div class="footer-gallery-meta">
        <span>${escapeHtml(project.displayTitle)}</span>
        <span>${escapeHtml(project.date)}</span>
      </div>
    </a>`
}

function footerGalleryMarkup() {
  const tileSets = Array.from({ length: 4 }, (_, setIndex) => {
    const isClone = setIndex > 0
    const hiddenAttributes = isClone ? ` aria-hidden="true"` : ""
    const tiles = projects
      .map((project, index) => galleryTile(project, index, isClone))
      .join("")

    return `
            <div class="footer-gallery-set"${hiddenAttributes}>
              ${tiles}
            </div>`
  }).join("")

  return `
    <section class="footer-gallery" aria-label="Rotating project gallery">
      <div class="footer-gallery-viewport">
        <div class="footer-gallery-runner">
          <div class="footer-gallery-track">
            ${tileSets}
          </div>
        </div>
      </div>
    </section>`
}

const resumeProjects = [
  {
    title: "SerialDeminer",
    role: "Game Jam Prototype Design & Development",
    date: "March 2024",
    body: [
      "Created a decision-making gameplay structure centered around information reading, judgment, and player actions.",
      "Completed a fully playable prototype within 48 hours.",
      "Awarded 1st Place at the 2024 ArtCenter Game Jam.",
    ],
  },
  {
    title: "MyFridge",
    role: "Interactive Prototype Design & Development",
    date: "Sept-Oct 2024",
    body: [
      "Designed interaction structures and UI animation systems for ingredient management workflows.",
    ],
  },
  {
    title: "Build and Shoot",
    role: "Card Game Prototype Design",
    date: "Oct-Nov 2024",
    body: [
      "Designed the core gameplay loop, resource economy, combat systems, and AI mechanics.",
      "Developed iterative gameplay systems including Movement, Combat, Inventory, and AI finite-state logic.",
    ],
  },
  {
    title: "Dad Game",
    role: "Digital Game Prototype Design & Development",
    date: "Jan-Sept 2025",
    body: [
      "Designed the core gameplay loop, resource economy, combat systems, and AI mechanics.",
    ],
  },
  {
    title: "Drill and Thrill",
    role: "Lead Alt-Control Game Design & Development / Graphic Design",
    date: "Jan-Sept 2025",
    body: [
      "Designed the core gameplay loop, resource economy, combat systems, and AI mechanics.",
    ],
  },
  {
    title: "Shroom Show Down",
    role: "Lead Alt-Control Game Design & Development / Graphic Design",
    date: "Jan-Sept 2026",
    body: [
      "Designed the core gameplay loop, resource economy, combat systems, and AI mechanics.",
    ],
  },
  {
    title: "Curtain",
    role: "Game Prototype Design & Development / Graphic Design",
    date: "Mar-Nov 2025",
    body: [
      "Designed the core gameplay loop, resource economy, combat systems, and AI mechanics.",
    ],
  },
]

const resumeEducation = [
  {
    school: "ArtCenter College of Design:",
    programs: [
      {
        name: "BS - Entertainment Design - Game Design",
        date: "Sep 2023 - May 2027 (Anticipated)",
      },
    ],
  },
  {
    school: "California Institute of Technology",
    programs: [{ name: "Computer Science (Exchange Program)" }],
  },
  {
    school: "Occidental College",
    programs: [
      { name: "Computer Science (Exchange Program)" },
      { name: "Mathematics (Exchange Program)" },
    ],
  },
]

const resumeExperience = {
  role: "Teaching Assistant",
  place: "ArtCenter College of Design",
  courses: ["Type 1: Foundation", "Type 2: Structure"],
  body:
    "Assisted Professor Chesley Nesaeny in his Type 1 and Type 2 courses. Led individual and group critiques. Helped students conceptualize typographic ideas, create clear structures, and understand print practices.",
}

const resumeSkills = [
  "Chinese",
  "English",
  "Rapid Prototype",
  "Game Design & Development",
  "Interaction Design & Development",
  "Typography",
  "Visual Design",
  "Motion Design",
]

const resumeTools =
  "Unity (Unity 6 & 2022.3+), Unreal Engine, Blender, Figma, Adobe Suite (Photoshop, After Effects, InDesign, Illustrator), Apple Creative Suite (Final Cut Pro, Logic Pro), TouchDesigner, C#, Swift, p5.js, Cinema 4D, Arduino IDE."

function resumeProjectMarkup(project) {
  const body = project.body.map(bilingualLine).join("")

  return `
        <article class="resume-project">
          <div class="resume-project-head">
            <div>
              <h3>${escapeHtml(project.title)}</h3>
              <p>${escapeHtml(project.role)}</p>
            </div>
            <time>${escapeHtml(project.date)}</time>
          </div>
          <p class="resume-project-body">${body}</p>
        </article>`
}

function resumeEducationMarkup(group) {
  const programs = group.programs
    .map(
      (program) => `
            <div class="resume-education-program${program.date ? " has-date" : ""}">
              <span>${escapeHtml(program.name)}</span>
              ${program.date ? `<time>${escapeHtml(program.date)}</time>` : ""}
            </div>`
    )
    .join("")

  return `
        <div class="resume-education-group">
          <h4>${escapeHtml(group.school)}</h4>
          ${programs}
        </div>`
}

function resumeDetailMarkup() {
  const projectItems = resumeProjects.map(resumeProjectMarkup).join("")
  const educationItems = resumeEducation.map(resumeEducationMarkup).join("")
  const skillItems = resumeSkills.map((skill) => `<span>${escapeHtml(skill)}</span>`).join("")
  const courseItems = resumeExperience.courses.map((course) => `<span>${escapeHtml(course)}</span>`).join("")

  return `
      <section class="resume-detail" aria-label="Resume history">
        <div class="resume-projects" aria-label="Project history">
          ${projectItems}
        </div>
        <div class="resume-side">
          <section class="resume-info-block" aria-label="Education">
            <h3>Education</h3>
            <div class="resume-education-list">
              ${educationItems}
            </div>
          </section>
          <section class="resume-info-block" aria-label="Experience">
            <h3>Experience</h3>
            <div class="resume-experience">
              <h4>${escapeHtml(resumeExperience.role)}</h4>
              <p>${escapeHtml(resumeExperience.place)}</p>
              <div class="resume-course-list">${courseItems}</div>
              <p>${bilingualText(resumeExperience.body)}</p>
            </div>
          </section>
          <section class="resume-info-block resume-skills" aria-label="Skills">
            <h3>Skills</h3>
            <div class="resume-skills-grid">${skillItems}</div>
            <p class="resume-tools">${escapeHtml(resumeTools)}</p>
          </section>
        </div>
      </section>`
}

function aboutMarkup() {
  return `
    <section class="about-section" id="resume" aria-label="About Red Wang">
      <div class="about-card">
        <div class="about-copy">
          <h2>About:</h2>
          <p>
            ${bilingualRich(
              `Red Wang <span class="name-inline" lang="zh-Hans">“王紫鹏”</span> is a Game Design student and is now based in the LA area. An independent thinker who enjoys teamwork. Passionate for Game Design &amp; Development, Cinematic &amp; Media Arts, Interaction Design, Graphic Design and other Interdisciplinary practices.`,
              `Red Wang <span class="name-inline" lang="zh-Hans">「王紫鹏」</span> 是一名遊戲設計學生，目前居於洛杉磯地區。他是一位享受團隊合作的獨立思考者，熱衷於遊戲設計與開發、影像與媒體藝術、互動設計、平面設計，以及其他跨領域實踐。`,
            )}
          </p>
        </div>
        <div class="contact-copy" id="contact">
          <h2>Contact:</h2>
          <div class="contact-links">
            <a href="https://www.instagram.com/red_cnfh/">Instagram</a>
            <a href="mailto:zwang29@inside.artcenter.edu">Email</a>
          </div>
        </div>
        <figure class="profile-portrait">
          <picture>
            <source type="image/webp" srcset="${asset("assets/figma-home/about-profile.webp")}" />
            <img src="${asset("assets/figma-home/about-profile.png")}" alt="Red Wang portrait" loading="lazy" fetchpriority="low" decoding="async" width="631" height="1508" />
          </picture>
        </figure>
        <div class="profile-card">
          <h2 lang="zh-Hans">王紫鹏</h2>
          <p>Game Design Student at ArtCenter<br />College of Design</p>
          <div class="profile-actions">
            <a href="mailto:zwang29@inside.artcenter.edu">Contact Me</a>
            <a href="#game">Latest Project</a>
          </div>
        </div>
      </div>
      <div class="resume-card">
        <div class="about-resume-band" aria-hidden="true"></div>
        <p class="resume-word" aria-hidden="true">Resume</p>
        ${resumeDetailMarkup()}
      </div>
    </section>`
}

function homeMarkup() {
  return `
    ${headerMarkup()}
    <main class="site-main" data-route="home">
      <section class="catalog" aria-label="Project catalog">
        ${catalogRowsMarkup()}
      </section>
      ${aboutMarkup()}
    </main>`
}

// The Build n Shoot GDD lives in the project drawer, not on a page of its own,
// so it is expressed in the drawer's own section vocabulary — system-grid, flow
// and copy-grid — plus three kinds the document genuinely needs and the site did
// not yet have: a symbol key for the physical components, a spec table for the
// purchase matrix, and a state matrix for the AI. Diagrams are drawn as inline
// SVG in the same ink/rule/soft-surface language as the rest of the case pages.

function gddPair(pair) {
  if (!pair) return ""
  return typeof pair === "string" ? bilingualText(pair) : caseStudyPair(pair)
}

function gddSymbolKey(section) {
  const items = section.items
    .map(
      (item) => `
        <li class="gdd-symbol">
          <span class="gdd-symbol-mark" aria-hidden="true">${item.symbol}</span>
          <span class="gdd-symbol-body">
            <span class="gdd-symbol-name">${escapeHtml(item.name)}</span>
            ${item.qty ? `<span class="gdd-symbol-qty">${escapeHtml(item.qty)}</span>` : ""}
            <span class="gdd-symbol-copy">${gddPair(item.copy)}</span>
          </span>
        </li>`,
    )
    .join("")
  return `
    <section class="framer-case-section gdd-section" aria-label="${escapeHtml(section.title)}">
      <h2 class="gdd-h2">${escapeHtml(section.title)}</h2>
      ${section.intro ? `<p class="gdd-intro">${gddPair(section.intro)}</p>` : ""}
      <ul class="gdd-symbol-key">${items}</ul>
    </section>`
}

function gddSpecTable(section) {
  const head = section.head.map((cell) => `<th scope="col">${escapeHtml(cell)}</th>`).join("")
  const rows = section.rows
    .map(
      (row) =>
        `<tr>${row
          .map((cell, index) =>
            index === 0
              ? `<th scope="row">${escapeHtml(cell)}</th>`
              : `<td>${escapeHtml(cell)}</td>`,
          )
          .join("")}</tr>`,
    )
    .join("")
  return `
    <section class="framer-case-section gdd-section" aria-label="${escapeHtml(section.title)}">
      <h2 class="gdd-h2">${escapeHtml(section.title)}</h2>
      ${section.intro ? `<p class="gdd-intro">${gddPair(section.intro)}</p>` : ""}
      <div class="gdd-table-scroll"><table class="gdd-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>
      ${section.note ? `<p class="gdd-note">${gddPair(section.note)}</p>` : ""}
    </section>`
}

function gddMatrix(section) {
  const head = section.states.map((state) => `<th scope="col">${escapeHtml(state)}</th>`).join("")
  const rows = section.rows
    .map(
      (row) =>
        `<tr><th scope="row">${escapeHtml(row.condition)}</th>${row.cells
          .map((cell) => {
            if (!cell || cell === "N/A") return `<td class="gdd-cell-na">N/A</td>`
            const keep = /^Keep/.test(cell)
            return `<td class="${keep ? "gdd-cell-keep" : "gdd-cell-switch"}">${escapeHtml(cell)}</td>`
          })
          .join("")}</tr>`,
    )
    .join("")
  return `
    <section class="framer-case-section gdd-section" aria-label="${escapeHtml(section.title)}">
      <h2 class="gdd-h2">${escapeHtml(section.title)}</h2>
      ${section.intro ? `<p class="gdd-intro">${gddPair(section.intro)}</p>` : ""}
      <div class="gdd-table-scroll"><table class="gdd-table gdd-matrix"><thead><tr><th scope="col">Condition</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>
      ${section.legend ? `<p class="gdd-note">${gddPair(section.legend)}</p>` : ""}
    </section>`
}

function gddDiagram(section) {
  return `
    <section class="framer-case-section gdd-section gdd-diagram-section" aria-label="${escapeHtml(section.title)}">
      <h2 class="gdd-h2">${escapeHtml(section.title)}</h2>
      <figure class="gdd-figure">
        <div class="gdd-figure-art">${section.svg}</div>
        <figcaption><span class="gdd-figure-label">${escapeHtml(section.label || "DIAGRAM")}</span><span class="gdd-figure-copy">${gddPair(section.caption)}</span></figcaption>
      </figure>
    </section>`
}

function gddQuestionList(section) {
  const groups = section.groups
    .map((group) => {
      const items = group.questions.map((q) => `<li>${escapeHtml(q)}</li>`).join("")
      return `
        <div class="gdd-qgroup">
          <h3 class="gdd-qgroup-label">${escapeHtml(group.group)}</h3>
          <ol class="gdd-qlist">${items}</ol>
        </div>`
    })
    .join("")
  const count = section.groups.reduce((n, g) => n + g.questions.length, 0)
  return `
    <section class="framer-case-section gdd-section" aria-label="${escapeHtml(section.title)}">
      <h2 class="gdd-h2">${escapeHtml(section.title)}</h2>
      ${section.intro ? `<p class="gdd-intro">${gddPair(section.intro)}</p>` : ""}
      <p class="gdd-qmeta"><span class="gdd-qcount">${count} questions</span><span class="gdd-qstate">no answers recorded in the source</span></p>
      <div class="gdd-qgroups">${groups}</div>
      ${section.source ? `<p class="gdd-note"><a href="${escapeHtml(section.source)}" target="_blank" rel="noreferrer">Original survey form ↗</a></p>` : ""}
    </section>`
}

// A booklet laid out as plates on a field rather than a filmstrip: varied scale,
// deliberate offsets, some overlap. Hovering lifts a plate out of the stack;
// clicking it opens the existing project lightbox, which binds itself to any
// image inside .detail-page, so no extra wiring is needed here.
// 100vw includes the classic scrollbar, so a full-bleed field overflows by its
// width and the page gains a horizontal scroll. Publish the difference once and
// keep it current on resize; overlay scrollbars simply report 0.
function syncPageGutter() {
  const gutter = Math.max(0, window.innerWidth - document.documentElement.clientWidth)
  document.documentElement.style.setProperty("--page-gutter", `${gutter}px`)
}

function gddPlates(section) {
  const plates = section.plates
    .map((plate, index) => {
      const style = [
        plate.span ? `--plate-span:${plate.span}` : "",
        plate.offset ? `--plate-offset:${plate.offset}` : "",
        plate.rotate ? `--plate-rotate:${plate.rotate}deg` : "",
        plate.lift ? `--plate-lift:${plate.lift}` : "",
      ].filter(Boolean).join(";")
      // The .project-media wrapper is not decoration: it is the box the dither
      // engine and the colour halftone both mount their canvases into, which is
      // what lets a held plate use the same surface a filtered card uses.
      return `
        <figure class="gdd-plate${plate.wide ? " gdd-plate--wide" : ""}" style="${style}">
          <div class="project-media">
            <img ${imageSourceAttrs(plate.image)} alt="${escapeHtml(plate.alt || section.title)}" loading="lazy" decoding="async" />
          </div>
          ${plate.label ? `<figcaption>${escapeHtml(plate.label)}</figcaption>` : ""}
        </figure>`
    })
    .join("")
  return `
    <section class="framer-case-section gdd-section gdd-plates-section" aria-label="${escapeHtml(section.title)}">
      <h2 class="gdd-h2">${escapeHtml(section.title)}</h2>
      ${section.intro ? `<p class="gdd-intro">${gddPair(section.intro)}</p>` : ""}
      <div class="gdd-plates">${plates}</div>
      ${section.note ? `<p class="gdd-note">${gddPair(section.note)}</p>` : ""}
    </section>`
}

// Reference imagery is shown through the site's own halftone — the same effect
// the catalog applies to a card that falls outside the selected category. The
// engine only paints when it sees .catalog[data-active-filter] wrapping a
// .project-card.is-filter-muted with a .project-media, so the markup reproduces
// that shape exactly and the existing runtime CSS makes the canvas visible.
function gddHalftone(section) {
  const plate = (entry, variant) => `
        <figure class="project-card is-filter-muted gdd-halftone-plate gdd-halftone-plate--${variant}">
          <div class="project-media">
            <img ${imageSourceAttrs(entry.image)} alt="${escapeHtml(entry.alt || section.title)}" loading="lazy" decoding="async" data-lightbox-disabled="true" />
          </div>
        </figure>`
  const cast = section.cast
    .map((member) => {
      const [lead, ...rest] = member.plates
      // Source credits belong to the typographic system, not baked into the picture.
      const credits = member.credits?.length
        ? `<ul class="gdd-cast-credits">${member.credits.map((entry) => `<li>${escapeHtml(entry)}</li>`).join("")}</ul>`
        : ""
      return `
      <article class="gdd-cast-member" style="--cast-span:${member.span}">
        ${plate(lead, "lead")}
        ${rest.length ? `<div class="gdd-cast-subs">${rest.map((entry) => plate(entry, "sub")).join("")}</div>` : ""}
        <div class="gdd-cast-note">
          <span class="gdd-cast-name">${escapeHtml(member.name)}</span>
          <span class="gdd-cast-role">${escapeHtml(member.role)}</span>
          <p class="gdd-cast-copy">${gddPair(member.copy)}</p>
          ${credits}
        </div>
      </article>`
    })
    .join("")
  return `
    <section class="framer-case-section gdd-section gdd-halftone-section" aria-label="${escapeHtml(section.title)}">
      <h2 class="gdd-h2">${escapeHtml(section.title)}</h2>
      ${section.intro ? `<p class="gdd-intro">${gddPair(section.intro)}</p>` : ""}
      <div class="catalog gdd-halftone-field" data-active-filter="halftone">${cast}</div>
      ${section.note ? `<p class="gdd-note">${gddPair(section.note)}</p>` : ""}
    </section>`
}

function paintHalftonePlates(root = document) {
  const plates = root.querySelectorAll(".gdd-halftone-plate")
  for (const plate of plates) {
    const img = plate.querySelector("img")
    if (!img) continue
    const paint = () => renderDitherCard(plate, PUBLISHED_DITHER_CONFIG)
    if (img.complete && img.naturalWidth) paint()
    else img.addEventListener("load", paint, { once: true })
  }
}

// A section can carry a short kicker naming what it answers — Player experience,
// Design problem, Iteration, Playtest, Team — set above its heading so a
// reviewer can find the evidence while scrolling.
function gddSectionMarkup(section) {
  const html = gddSectionBody(section)
  if (!section.kicker) return html
  return html.replace(/^(\s*<section\b[^>]*>)/, `$1<p class="case-section-tag">${escapeHtml(section.kicker)}</p>`)
}

function gddSectionBody(section) {
  const extra = extraSectionRenderers[section.kind]
  if (extra) return extra(section, { escapeHtml, gddPair, imageSourceAttrs })
  if (section.kind === "symbol-key") return gddSymbolKey(section)
  if (section.kind === "spec-table") return gddSpecTable(section)
  if (section.kind === "matrix") return gddMatrix(section)
  if (section.kind === "diagram") return gddDiagram(section)
  if (section.kind === "question-list") return gddQuestionList(section)
  if (section.kind === "plates") return gddPlates(section)
  if (section.kind === "halftone") return gddHalftone(section)
  return caseStudySectionMarkup(section)
}

function detailMarkup(project) {
  if (project.path === "/serialdeminer") return serialDeminerDetailMarkup(project)
  if (caseStudyDetails[project.path]) return caseStudyDetailMarkup(project, caseStudyDetails[project.path])
  if (framerProjectDetails[project.path] && !project.webglEmbed) {
    return framerProjectDetailMarkup(project, framerProjectDetails[project.path])
  }

  const projectMedia = project.webglEmbed || project.itchEmbed
    ? projectPlayableMarkup(project)
    : `<figure class="detail-screenshot">
        <img ${imageSourceAttrs(project.image)} alt="${escapeHtml(project.pageTitle)} full-page reference" loading="lazy" fetchpriority="low" decoding="async" />
      </figure>`

  return `
    ${headerMarkup()}
    <main class="site-main detail-page" data-route="${escapeHtml(project.path)}">
      ${projectLeadMarkup(project, { detail: true })}
      <article class="detail-shell">
        ${projectMedia}
      </article>
    </main>`
}

// Render playable builds independently of the article's editorial sections.
// Both standalone routes and homepage drawers use this same markup.
function projectPlayableMarkup(project) {
  if (!project.webglEmbed && !project.itchEmbed) return ""
  const source = project.webglEmbed ? asset(project.webglEmbed) : project.itchEmbed
  return `
    <section class="framer-case-section case-study-playable-section" aria-label="Play ${escapeHtml(project.pageTitle)}">
      <div class="case-study-playable-heading">
        <h2>Play ${escapeHtml(project.pageTitle)}</h2>
        <a href="${escapeHtml(source)}" target="_blank" rel="noreferrer">Open game in a new tab ↗</a>
      </div>
      <p>${caseStudyPair({ en: "Click inside the game to use its keyboard and mouse controls. You can also switch to full screen from the game window.", zh: "點擊遊戲畫面後，即可使用鍵盤與滑鼠操作。也可以在遊戲視窗內切換全螢幕。" })}</p>
      <figure class="detail-playable${project.webglEmbed ? " detail-playable-webgl" : ""}">
        <iframe
          src="${escapeHtml(source)}"
          title="Play ${escapeHtml(project.pageTitle)}"
          allow="autoplay; fullscreen; gamepad"
          allowfullscreen
          loading="lazy"
          referrerpolicy="strict-origin-when-cross-origin"
        ></iframe>
      </figure>
    </section>`
}

function caseStudyPair(pair) {
  return bilingualRich(escapeHtml(pair.en), escapeHtml(pair.zh))
}

function caseStudyMediaImage(section) {
  return `
    <figure class="case-study-media case-study-image">
      <img ${imageSourceAttrs(section.image)} alt="${escapeHtml(section.alt)}" loading="lazy" decoding="async" />
      <figcaption>
        <span class="case-study-media-label">${escapeHtml(section.label)}</span>
        <span class="case-study-media-copy">${caseStudyPair(section.caption)}</span>
      </figcaption>
    </figure>`
}

function caseStudyMediaVideo(section) {
  return `
    <figure class="case-study-media case-study-video">
      <video controls preload="metadata" playsinline poster="${asset(section.poster)}">
        <source src="${asset(section.video)}" type="video/mp4" />
      </video>
      <figcaption>
        <span class="case-study-media-label">${escapeHtml(section.label)}</span>
        <span class="case-study-media-copy">${caseStudyPair(section.caption)}</span>
      </figcaption>
    </figure>`
}

function caseStudyFlow(section) {
  const steps = section.steps
    .map(
      ([label, en, zh], index) => `
        <li class="case-study-flow-step">
          <span class="case-study-flow-label">${escapeHtml(label)}</span>
          <strong>${escapeHtml(en)}</strong>
          <span class="case-study-flow-zh" lang="zh-Hant">${escapeHtml(zh)}</span>
          ${index < section.steps.length - 1 ? '<span class="case-study-flow-arrow" aria-hidden="true">→</span>' : ""}
        </li>`
    )
    .join("")

  return `
    <section class="case-study-flow-section" aria-label="${escapeHtml(section.title)}">
      <h2>${escapeHtml(section.title)}</h2>
      <ol class="case-study-flow">${steps}</ol>
    </section>`
}

function caseStudySourceBreakdown(section) {
  const blocks = section.blocks
    .map(
      (block) => `
        <article class="case-study-source-block">
          <h3>${escapeHtml(block.title)}</h3>
          <p>${caseStudyPair({ en: block.en, zh: block.zh })}</p>
        </article>`,
    )
    .join("")
  return `
    <section class="framer-case-section case-study-source-section">
      <div class="case-study-source-heading">
        <div><span class="case-study-media-label">${escapeHtml(section.source)}</span><h2>${escapeHtml(section.title)}</h2></div>
        <p>${caseStudyPair(section.lead)}</p>
      </div>
      <div class="case-study-source-grid">${blocks}</div>
    </section>`
}

function caseStudySectionMarkup(section) {
  if (section.kind === "copy-grid") {
    return `
      <section class="framer-case-section framer-copy-grid case-study-copy-grid">
        <div><h2>${escapeHtml(section.left.title)}</h2><p>${caseStudyPair(section.left)}</p></div>
        <div><h2>${escapeHtml(section.right.title)}</h2><p>${caseStudyPair(section.right)}</p></div>
      </section>`
  }
  if (section.kind === "video") {
    return `<section class="framer-case-section framer-media-section case-study-media-section">${caseStudyMediaVideo(section)}</section>`
  }
  if (section.kind === "image") {
    return `<section class="framer-case-section framer-media-section case-study-media-section">${caseStudyMediaImage(section)}</section>`
  }
  if (section.kind === "system-grid") {
    const items = section.items
      .map(([label, en, zh]) => `<li><span class="case-study-system-label">${escapeHtml(label)}</span><strong>${escapeHtml(en)}</strong><span lang="zh-Hant">${escapeHtml(zh)}</span></li>`)
      .join("")
    return `<section class="framer-case-section case-study-system-section"><h2>${escapeHtml(section.title)}</h2><ul class="case-study-system-grid">${items}</ul></section>`
  }
  if (section.kind === "source-breakdown") return caseStudySourceBreakdown(section)
  if (section.kind === "flow") return caseStudyFlow(section)
  if (section.kind === "callout") {
    return `
      <section class="framer-case-section case-study-callout">
        <h2>${escapeHtml(section.title)}</h2>
        <p>${caseStudyPair(section)}</p>
      </section>`
  }
  return `
    <section class="framer-case-section framer-text-section case-study-text-section">
      <h2>${escapeHtml(section.title)}</h2>
      ${section.paragraphs.map((paragraph) => `<p>${caseStudyPair(paragraph)}</p>`).join("")}
    </section>`
}

// A print project opens on the object itself: full width, frameless, before
// the pitch, where Pentagram, Made Thought and Order put the book. It opens on
// a spread rather than the closed cover, which the card already shows. The
// spread is there as a picture from the first frame of the drawer; the live
// book takes its place once the drawer lies still (print-mockup-entry.js).
function printMockupLeadMarkup(lead) {
  const still = printStills[lead.publication]?.start === lead.start ? printStills[lead.publication] : null
  const folded = printLeadFolds()
  const picture = still
    ? `<img class="print-lead-still" ${folded ? "data-folded " : ""}src="${escapeHtml(asset(folded ? still.folded : still.open))}" style="--pm-aspect:${still.aspect}" alt="${escapeHtml(still.alt)}" decoding="async" data-lightbox-disabled="true" />`
    : ""
  return `
        <section class="case-print-lead" aria-label="Interactive print preview">
          <div data-print-mockup="${escapeHtml(lead.publication)}" data-print-start="${Number(lead.start) || 0}"><div class="print-lead-stage">${picture}</div></div>
        </section>`
}

// Whether the engine folds the book (foldWanted in print-mockup.js): the
// stage's size as .case-print-lead gives it, on a phone held upright.
function printLeadFolds() {
  const width = window.innerWidth
  if (width > 640) return false
  const gutter = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--page-gutter")) || 0
  const stage = width - gutter - 2 * Math.min(Math.max(20, width * 0.04), 78)
  return Math.min(stage * 1.25, window.innerHeight - 160) >= stage * 0.9
}

function caseStudyDetailMarkup(project, detail) {
  // A point can be a plain string, or { label, en, zh } — a labelled answer
  // (Player, Experience, Iteration, My role) that a reviewer can scan.
  const points = detail.points
    .map((point) =>
      point && typeof point === "object"
        ? `<li class="case-point"><span class="case-point-label">${escapeHtml(point.label)}</span><span class="case-point-copy">${caseStudyPair(point)}</span></li>`
        : `<li>${bilingualText(point)}</li>`,
    )
    .join("")
  const sections = detail.sections.map(gddSectionMarkup).join("")
  const sourceLinks = {
    "/ongoing-game-project": "https://www.figma.com/design/xmD79sBtEvt0lfst75cMDz/Game-Development-4?node-id=447-58",
    "/game-prototype": "https://www.figma.com/design/0tCbAiVUlrPId3RWd9LRif/AltControl?node-id=644-422",
    "/shroom-pot-showdown": "https://www.figma.com/design/174btXmgZagM2UU2Ud7TXz/Alt2Team3_ShroomPotShowdown?node-id=102-487",
    "/alt-controller-2025-a": "https://www.figma.com/design/xmD79sBtEvt0lfst75cMDz/Game-Development-4?node-id=67-113",
    "/to-be-chosen": "https://www.figma.com/slides/wSwsDkCUN6ki055dD6gZpG",
    "/curtain": "https://www.figma.com/design/0tCbAiVUlrPId3RWd9LRif/AltControl?node-id=963-1231",
    "/alt-controller-2025-b": "https://www.figma.com/design/0tCbAiVUlrPId3RWd9LRif/AltControl?node-id=176-77",
  }
  const sourceLink = sourceLinks[project.path]
  const detailSourceLinks = detail.sourceLinks || []
  const accentBackground = project.mediaBackground || ""
  const accentContrast = accentBackground ? caseAccentContrast(accentBackground) : null
  const accentStyle = accentBackground
    ? ` style="--case-accent: ${escapeHtml(accentBackground)}; --case-accent-stroke: ${escapeHtml(accentContrast.stroke)}"`
    : ""
  const accentContrastAttr = accentContrast?.needsStroke ? ` data-case-accent-contrast="light"` : ""
  return `
    ${headerMarkup()}
    <main class="site-main detail-page framer-case-page case-study-page" data-route="${escapeHtml(project.path)}"${accentStyle}${accentContrastAttr}>
      ${projectLeadMarkup(project, { detail: true })}
      <article class="framer-case-shell case-study-shell" aria-label="${escapeHtml(detail.title)} case study">
        ${detail.printMockup ? printMockupLeadMarkup(detail.printMockup) : ""}
        <header class="framer-case-hero case-study-hero">
          <div class="case-study-hero-grid${(detail.heroImage && !detail.printMockup) || projectPrototypes[project.path] ? "" : " case-study-hero-grid--text"}">
            ${prototypeHeroMarkup(project, { escapeHtml }) || (detail.heroImage && !detail.printMockup ? `<figure class="case-study-hero-image"${detail.heroImage === project.image ? " data-repeats-lead" : ""}><img ${imageSourceAttrs(detail.heroImage)} alt="${escapeHtml(detail.heroAlt)}" loading="lazy" decoding="async" /></figure>` : "")}
          <div class="case-study-hero-copy"><p>${detail.summary && typeof detail.summary === "object" ? caseStudyPair(detail.summary) : bilingualText(detail.summary)}</p><ul>${points}</ul></div>
          </div>
        </header>
        ${detail.audience ? gddSectionMarkup({ kind: "audience", kicker: "Player experience", ...detail.audience }) : ""}
        ${projectPlayableMarkup(project)}
        ${sections}
        <footer class="framer-case-footer case-study-footer">
          <div><h2>Access</h2><p>${bilingualText(detail.access)}</p>${project.webglEmbed ? `<p><a href="${asset(project.webglEmbed)}" target="_blank" rel="noreferrer">Open playable build ↗</a></p>` : ""}${sourceLink ? `<p><a href="${sourceLink}" target="_blank" rel="noreferrer">Open Figma source board ↗</a></p>` : ""}${detailSourceLinks.map((link) => `<p><a href="${escapeHtml(link.href)}"${link.external ? ' target="_blank" rel="noreferrer"' : ""}>${escapeHtml(link.label)}</a></p>`).join("")}</div>
          <div><h2>Current version</h2><p>${detail.currentVersion ? bilingualText(detail.currentVersion) : "Built from the current project files, recorded gameplay, and editable design sources. Open tests are labeled where they occur."}</p></div>
        </footer>
      </article>
    </main>`
}

function framerProjectDetailMarkup(project, detail) {
  const points = detail.points
    .map((point) => `<li>${bilingualText(point)}</li>`)
    .join("")
  const blocks = detail.blocks
    .map(
      (block) => `
        <section>
          <h2>${escapeHtml(block.title)}</h2>
          <p>${bilingualText(block.body)}</p>
        </section>`
    )
    .join("")

  return `
    ${headerMarkup()}
    <main class="site-main detail-page framer-derived-page" data-route="${escapeHtml(project.path)}">
      ${projectLeadMarkup(project, { detail: true })}
      <article class="framer-derived-shell" aria-label="${escapeHtml(detail.title)} project page">
        ${prototypeHeroMarkup(project, { escapeHtml }) ? `<section class="framer-case-section framer-prototype-section" aria-label="Interactive Figma prototype">${prototypeHeroMarkup(project, { escapeHtml })}</section>` : ""}
        <section class="framer-derived-intro">
          <figure>
            <img ${imageSourceAttrs(detail.leadImage)} alt="${escapeHtml(detail.leadAlt)}" loading="eager" decoding="async" />
          </figure>
          <div>
            <p>${detail.summary && typeof detail.summary === "object" ? caseStudyPair(detail.summary) : bilingualText(detail.summary)}</p>
            <ul>${points}</ul>
          </div>
        </section>

        <section class="framer-derived-blocks">
          ${blocks}
        </section>
        ${detail.readableSections?.length ? `<section class="framer-derived-readable" aria-label="Readable design process">${detail.readableSections.map(section => `<section><h2>${escapeHtml(section.heading)}</h2><p>${section.zh ? caseStudyPair({en: section.body, zh: section.zh}) : escapeHtml(section.body)}</p></section>`).join("")}</section>` : ""}

        <p class="framer-derived-source-note"><a href="${asset(detail.routeImage)}" target="_blank" rel="noreferrer">Open the original design board ↗</a></p>

        <section class="framer-derived-footer">
          <div>
            <h2>Overview</h2>
            <p>${escapeHtml(project.displayTitle)}</p>
            <p>${escapeHtml(project.date)}</p>
          </div>
          <div>
            <h2>Access</h2>
            <p><a href="mailto:zwang29@inside.artcenter.edu">zwang29@inside.artcenter.edu</a></p>
          </div>
        </section>
      </article>
    </main>`
}

const SERIAL_DEMINER_ASSET_VERSION = "20260831-rgb1"

function caseImagePath(path) {
  if (path.includes("?")) return path
  if (path.startsWith("assets/serial-deminer/")) {
    return `${path}?v=${SERIAL_DEMINER_ASSET_VERSION}`
  }
  return path
}

function caseImage(path, alt, className = "") {
  return `
    <figure class="framer-case-image ${className}">
      <img ${imageSourceAttrs(caseImagePath(path))} alt="${escapeHtml(alt)}" loading="lazy" decoding="async" />
    </figure>`
}

// A project's own video stands on its own picture until the player has come
// (scripts/capture-video-stills.mjs), so the article never opens on an empty box.
function youtubeEmbed(id, className = "", { still = false } = {}) {
  return `
    <div class="framer-youtube ${className}">
      ${still ? `<img class="framer-youtube-still" src="${asset(`assets/video-stills/${id}.webp`)}" width="1280" height="720" alt="" decoding="async" />` : ""}
      <iframe
        src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}"
        title="Serial Deminer video"
        allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowfullscreen
        loading="lazy"
      ></iframe>
    </div>`
}

// Serial Deminer opens with the same player-experience block as the case
// studies; the research sections further down explain how we arrived at it.
const serialDeminerAudience = {
  goal: { en: "Players should feel one key action set off a chain of events like falling dominoes: seamless, satisfying, unpredictable and a little dangerous, at a relaxed pace that lets them read the puzzle first.", zh: "玩家应该感受到一个关键动作引发一连串事件，像骨牌一样倒下：流畅、痛快、难以预料，还带点危险，同时节奏放松，让他们先读懂谜题。" },
  audience: { en: "Casual puzzle players, and the game jam crowd around them: designers, students and critics browsing jam entries for clever ideas.", zh: "休闲解谜玩家，以及围绕着他们的 game jam 人群：浏览参赛作品、寻找巧妙点子的设计师、学生和评论者。" },
  map: { target: { label: "Serial Deminer", x0: -0.92, x1: 0.1, y0: -0.85, y1: 0.2 }, groups: [{ label: "Casual puzzle players", x: -0.5, y: -0.45, core: true }, { label: "Windowframe and Blueprint Hell players", x: -0.45, y: 0.02, core: true }, { label: "Jam designers and critics", x: 0.45, y: 0.5 }] },
}

function serialDeminerDetailMarkup(project) {
  return `
    ${headerMarkup()}
    <main class="site-main detail-page framer-case-page" data-route="${escapeHtml(project.path)}">
      ${projectLeadMarkup(project, { detail: true })}
      <article class="framer-case-shell" aria-label="Serial Deminer case study">
        <section class="framer-case-section framer-media-section">
          ${youtubeEmbed("yZgmrNLV1Pg", "framer-youtube-wide", { still: true })}
          <div class="framer-media-grid framer-media-grid-three">
            ${caseImage("assets/serial-deminer/01-iPBd_9mAN.png", "Serial Deminer gameplay view")}
            ${caseImage("assets/serial-deminer/02-we8S3oXEt.png", "Serial Deminer title menu")}
            ${caseImage("assets/serial-deminer/03-O5UGVmFqY.png", "Serial Deminer level select menu")}
          </div>
        </section>

        ${gddSectionMarkup({ kind: "audience", kicker: "Player experience", ...serialDeminerAudience })}
        <section class="framer-case-section framer-copy-grid framer-copy-sans">
          <div>
            <h2>Brief</h2>
            <p>${bilingualRich(
              `In <em>Serial Deminer</em>, you take on the role of a skilled de-miner on a high-stakes mission to clear hazardous landmines and create a safe path for an incoming convoy. Using a suite of specialized gadgets — including a marking flag, a metal detector, and explosives — your objective is to locate, mark, and detonate mines in a strategic, precise manner.`,
              `在 <em>Serial Deminer</em> 中，玩家扮演一名熟练的拆弹人员，执行高风险任务，清除危险地雷并为即将抵达的车队建立安全路径。玩家会使用一系列专用工具，包含标记旗、金属探测器与爆裂物；目标是以策略性且精准的方式定位、标记并引爆地雷。`,
            )}</p>
          </div>
          <div>
            <h2>Key Features</h2>
            <p>${bilingualRich(
              `<strong>Marking Flag</strong>: Place flags to identify mines you've found, helping you avoid rechecking areas and making your path safer.`,
              `<strong>标记旗</strong>：放置旗帜来标示已找到的地雷，避免重复检查同一区域，并让路径更安全。`,
            )}</p>
            <p>${bilingualRich(
              `<strong>Metal Detector</strong>: Sweeps for hidden mines; listen for beeps that indicate the proximity of a mine.`,
              `<strong>金属探测器</strong>：扫描隐藏地雷；透过哔声判断地雷的接近程度。`,
            )}</p>
            <p>${bilingualRich(
              `<strong>Explosives</strong>: Carefully place explosives on mines to clear them. Only use this gadget when in detonation range.`,
              `<strong>爆裂物</strong>：小心地将爆裂物放置在地雷上以清除它们。只有在可引爆范围内才能使用此工具。`,
            )}</p>
          </div>
        </section>

        <section class="framer-case-section framer-media-section">
          ${caseImage("assets/serial-deminer/04-h_Ht3aFZJ.png", "GMTK Game Jam 2024", "framer-image-wide")}
          <div class="framer-media-grid framer-media-grid-three">
            ${caseImage("assets/serial-deminer/05-ouNqxE_cR.png", "Windowframe game reference")}
            ${caseImage("assets/serial-deminer/06-Oz6q4Ddvz.png", "Blueprint Hell game reference")}
            ${caseImage("assets/serial-deminer/07-L4wEXwwl6.png", "Puzzle game reference")}
          </div>
        </section>

        <section class="framer-case-section framer-text-section">
          <h2>Target Audience</h2>
          <p>${bilingualRich(
            `After reflecting on the theme for this game jam, I first considered our target audience. Following discussions with my teammates and reviewing our research, we reached the following conclusions:`,
            `在思考这次 game jam 主题后，我首先考虑的是我们的目标受众。经过与队友讨论并整理研究内容后，我们得到以下结论：`,
          )}</p>
          <p>${bilingualRich(
            `We analyzed the winning entries from the GMTK 2024 Game Jam on itch.io. After playing and discussing these games, one keyword stood out: “<strong>Puzzle</strong>.” Beyond impressive visuals and arts, we noticed that clever and engaging puzzle designs consistently captivated us and left a lasting impression. Based on this, we concluded that our target audience should be players who enjoy a <strong>Casual gaming experience</strong> and are <strong>Enthusiastic about solving puzzles</strong>.`,
            `我们分析了 itch.io 上 GMTK 2024 Game Jam 的获奖作品。游玩并讨论这些作品后，一个关键词变得非常明确：「<strong>解谜</strong>」。除了令人印象深刻的视觉与美术，我们也注意到聪明且有趣的谜题设计总是能吸引我们并留下深刻印象。基于此，我们认为目标受众应该是喜欢 <strong>休闲游戏体验</strong> 并且 <strong>热衷解谜</strong> 的玩家。`,
          )}</p>
          <p>${bilingualRich(
            `Secondly, as a 48-hour game jam project, an important target audience of our project includes <strong>Game design professionals and students</strong> like us. These individuals value design details, the game’s relevance to the theme, and its overall completeness as a finished product.`,
            `其次，作为一个 48 小时 game jam 专案，我们的重要目标受众也包含像我们一样的 <strong>游戏设计专业人士与学生</strong>。这类人会重视设计细节、作品与主题的关联性，以及它作为完成品的整体完整度。`,
          )}</p>
          <p>${bilingualRich(
            `Of course, another key audience includes <strong>Game enthusiasts and critics</strong> interested in exploring jam entries—those who enjoy browsing diverse games and experiencing the creative ideas these lightweight projects deliver.`,
            `当然，另一个重要受众是对探索 jam 作品有兴趣的 <strong>游戏爱好者与评论者</strong>；他们喜欢浏览各式各样的游戏，并体验这些轻量专案所传达的创意想法。`,
          )}</p>
        </section>

        <section class="framer-case-section framer-text-section">
          <h2>Player Experience</h2>
          <p>${bilingualRich(
            `Based on our target audience and the competition's theme, we began brainstorming the game experience we wanted to create. Expanding on the theme of “chain reaction,” we envisioned an experience where a single trigger sets off a series of automatic events like dominoes falling. This experience should feel exciting—seamless, satisfying, unpredictable, and chaotically dangerous.`,
            `基于目标受众与比赛主题，我们开始发想想要创造的游戏体验。延伸「连锁反应」的主题，我们想像一种由单一触发点启动一连串自动事件的体验，就像骨牌倒下一样。这种体验应该令人兴奋、流畅、满足、不可预测，并带有混乱的危险感。`,
          )}</p>
          <p>${bilingualRich(
            `From a puzzle perspective, solving puzzles is a slow yet deliberate process. Therefore, our game experience should encourage a steady pace, allowing players to explore and understand the puzzles at their own rhythm.`,
            `从解谜角度来看，解谜是一个缓慢但需要深思熟虑的过程。因此，我们的游戏体验应鼓励稳定的节奏，让玩家能依照自己的步调探索并理解谜题。`,
          )}</p>
          <p>${bilingualRich(
            `Thus, our game’s experience prompt is: <strong>“Explore and solve puzzles in a relaxed and enjoyable atmosphere, while experiencing how a single key action can influence the entire puzzle-solving process.”</strong>`,
            `因此，我们的游戏体验提示是：<strong>「在轻松愉快的氛围中探索并解决谜题，同时体验一个关键行动如何影响整个解谜过程。」</strong>`,
          )}</p>
          <p>${bilingualRich(
            `The gameplay is designed to last 3-5 minutes, allowing players to make numerous attempts within a short time without losing progress upon failure. Players are immersed in a relaxed and enjoyable environment, focused on exploring puzzles and mastering the game mechanics.`,
            `游玩时长被设计为 3 到 5 分钟，让玩家能在短时间内多次尝试，并且不会因失败而失去大量进度。玩家会沉浸在轻松愉快的环境中，专注于探索谜题与掌握游戏机制。`,
          )}</p>
        </section>

        <section class="framer-case-section framer-media-section">
          <div class="framer-media-grid framer-media-grid-two">
            ${caseImage("assets/serial-deminer/08-kqrm2l48I.png", "Death Coming reference")}
            ${caseImage("assets/serial-deminer/09-impQt8jik.png", "Bejeweled reference")}
            ${youtubeEmbed("0yMnnqxGgME", "framer-youtube-half")}
            ${youtubeEmbed("Unz-V2NGGCg", "framer-youtube-half")}
          </div>
        </section>

        <section class="framer-case-section framer-text-section">
          <h2>Research &amp; Exploration</h2>
          <p>${bilingualRich(
            `When brainstorming the game’s format and mechanics, we explored various directions and references. I initially proposed “Bejeweled” as the inspiration for our project. I believe its gameplay, where players rearrange a 2D grid of gems through simple drag-and-drop actions, aligns well with the theme of “chain reaction.” A single, light action can trigger potential chain explosions, allowing players to enjoy the automatic interactions between gems of different colors and properties while earning score rewards.`,
            `在发想游戏形式与机制时，我们探索了不同方向与参考。我最初提出以 “Bejeweled” 作为专案灵感来源。我认为它让玩家透过简单拖放动作重新排列 2D 格子中的宝石，这种玩法与「连锁反应」主题相当契合。一个轻量的单一步骤就能触发潜在的连锁爆发，让玩家在获得分数奖励的同时，享受不同颜色与属性宝石之间的自动互动。`,
          )}</p>
          <p>${bilingualRich(
            `Another game reference comes from the Chinese 2D puzzle game <em>“死神来了” (Death Coming)</em>. Unlike <em>Bejeweled</em>, this game focuses more on the connection between narrative and gameplay. Players take on the role of a trainee grim reaper, interacting with objects in each level’s scene. Using fewer steps to trigger more object interactions and cause more character deaths results in higher scores. The key takeaway from this game is its engaging premise and setting, which are tightly integrated with the gameplay, creating a cohesive and immersive experience.`,
            `另一个游戏参考来自中文 2D 解谜游戏 <em>《死神来了》（Death Coming）</em>。不同于 <em>Bejeweled</em>，这款游戏更强调叙事与玩法之间的连结。玩家扮演实习死神，与每个关卡场景中的物件互动。使用越少步骤触发越多物件互动，并造成更多角色死亡，就能得到更高分数。这款游戏给我们的重要启发，是它有吸引人的前提与设定，并与玩法紧密整合，形成连贯且沉浸的体验。`,
          )}</p>
        </section>

        <section class="framer-case-section framer-media-section">
          <div class="framer-media-grid framer-media-grid-three framer-media-grid-checkers">
            ${caseImage("assets/serial-deminer/10-Rg6ZVaB8p.png", "Puzzle layout research diagram")}
            ${caseImage("assets/serial-deminer/11-UU2kbPdbH.png", "Puzzle layout chain diagram")}
            ${caseImage("assets/serial-deminer/12-VG2jA9Il6.png", "Puzzle layout map diagram")}
          </div>
          ${caseImage("assets/serial-deminer/13-zIT2xV17Q.png", "Level sketch", "framer-image-centered")}
        </section>

        <section class="framer-case-section framer-text-section">
          <h2>Design &amp; Iteration</h2>
          <p>${bilingualRich(
            `Based on our research, we initially considered a gameplay design focused on a maze that players could navigate by creating paths through explosions. Players would need to find a way to clear obstacles and continue exploring. This would involve making a key decision after careful thought to progress. The maze’s puzzles should strike a balance between being neither too easy nor too difficult—players should quickly understand what needs to be done (how to approach the puzzle) but spend time figuring out how to execute it (how to solve the puzzle).`,
            `基于研究，我们一开始考虑以迷宫为核心的玩法设计，让玩家透过爆炸创造路径并在迷宫中前进。玩家需要找到清除障碍并继续探索的方法，而这需要在深思熟虑后做出关键决策才能推进。迷宫谜题需要在不过于简单与不过于困难之间取得平衡；玩家应能快速理解需要做什么，也就是如何接近谜题，但需要花时间思考如何执行，也就是如何解开谜题。`,
          )}</p>
          <p>${bilingualRich(
            `We refined this idea further, considering what setting and actions would best fit our gameplay. We drew inspiration from the real-life concept of miners using explosives to carve out mine shafts, shaping our game’s premise. Players take on the role of a path designer working for miners, responsible for determining the placement of explosives.`,
            `我们进一步细化这个想法，思考什么样的设定与行动最适合这套玩法。我们从现实中矿工使用爆裂物开凿矿道的概念汲取灵感，并以此形塑游戏前提。玩家扮演为矿工工作的路径设计者，负责决定爆裂物的放置位置。`,
          )}</p>
          <p>${bilingualRich(
            `To align with the chain reaction theme, the entire explosion sequence can only be initiated once. Players cannot manually detonate each explosive but must strategically arrange them in specific positions and quantities to ensure the first explosive connects with the last, completing the chain and clearing the path to progress.`,
            `为了符合连锁反应主题，整段爆炸序列只能被启动一次。玩家不能手动引爆每个爆裂物，而必须以特定位置与数量进行策略性排列，确保第一个爆裂物能连接到最后一个，完成连锁并清出前进路径。`,
          )}</p>
        </section>

        <section class="framer-case-section framer-media-section">
          <div class="framer-media-grid framer-media-grid-two framer-level-top">
            ${caseImage("assets/serial-deminer/14-ouluH8FSt.png", "Level design blockout")}
            ${caseImage("assets/serial-deminer/15-bK7P1H_1k.png", "Level design editor view")}
          </div>
          ${caseImage("assets/serial-deminer/16-kp3Djjey5.png", "Serial Deminer level design overview", "framer-image-centered framer-level-wide")}
        </section>

        <section class="framer-case-section framer-text-section">
          <h2>Design &amp; Iteration (Level Design)</h2>
          <p>${bilingualRich(
            `Bedi and I were responsible for the in-game level design. We translated the initial 2D sketches into 3D levels based on narrative and gameplay requirements, followed by internal playtesting and adjustments. While designing the levels, I considered player flow and matched the progression to the narrative. The early levels were designed to be simple, then increased in complexity. Our target for the puzzle-solving pace was 3–5 minutes, but this page does not present a matched timing study for every level.`,
            `Bedi 和我负责游戏内的关卡设计。我们根据叙事与玩法需求，将最初的 2D 草图转换成 3D 关卡，再进行内部测试与调整。在设计关卡时，我会考虑玩家流动，让进程与叙事相符。早期关卡先保持简单，再逐步增加复杂度。我们把解谜节奏设定在 3–5 分钟左右，但目前页面没有每个关卡的对照计时研究。`,
          )}</p>
        </section>

        <section class="framer-case-footer">
          <div>
            <h2>Access</h2>
            <p>Itch.io:</p>
            <p><a href="https://drcharless-scp.itch.io/serial-deminer" target="_blank" rel="noreferrer">https://drcharless-scp.itch.io/serial-deminer</a></p>
          </div>
        </section>
      </article>
    </main>`
}

// The site has one document. A project body is a drawer under its card on the
// home grid, so there is no second thing to render: a project URL is an entry
// point into this page, handled by claimEntryRouteAsDrawer().
function render() {
  // What hangs outside the app's markup (the blended rule, a lifted mockup)
  // and the page flags have to go with the article they belong to.
  if (activeProjectDetailDrawer()) closeProjectDetailDrawer({ immediate: true, refresh: false })
  document.documentElement.removeAttribute("data-project-preview-open")
  siteState.projectPreviewTransitionIntent = null
  siteState.projectPreviewLead?.column?.disconnect()
  siteState.projectPreviewLead = null
  app.innerHTML = homeMarkup()
  paintHalftonePlates(app)
  siteState.navMetricKey = ""
  siteState.navHoverSpacingKey = ""
  refreshDomCache()
  resetCatalogFilterState()
  setupMediaDominantBackgrounds(app)
  syncDetailPageCaseAccent(app)
  setupHeader()
  setupNavHoverSpacing({ force: true })
  setupNavHoverInteraction()
  setupFooterGallery()
  if (document.fonts) {
    document.fonts.ready
      .then(() => {
        setupNavHoverSpacing({ force: true })
        invalidateRuleGeometry()
        requestLayoutEffectsUpdate({
          rules: siteState.hasProjectRuleTargets,
          footer: siteState.hasFooterGallery,
        })
      })
      .catch(() => {})
  }
  setupHoverEmbeds()
}

// The Figma capture runner needs deterministic, reloadable snapshots of the
// same page states that users reach through scroll and interaction.
function applyFigmaCaptureState() {
  const params = new URLSearchParams(window.location.search)
  const state = params.get("figma-state")
  if (!state || !document.querySelector(".site-main")) return

  // HTML-to-Figma serializes the exact painted frame.  Freeze the capture
  // route so delayed copy animations, clip-path handoffs, and transient
  // opacity never turn editable text into a zero-sized or invisible node.
  // This attribute only exists on explicit figma-state URLs.
  document.documentElement.setAttribute("data-figma-capture", "true")
  const capturePointer = params.get("figma-pointer")
  const captureMotion = params.get("figma-motion")
  if (capturePointer) document.documentElement.setAttribute("data-figma-pointer", capturePointer)
  if (captureMotion) document.documentElement.setAttribute("data-figma-motion", captureMotion)
  const captureStyle = document.createElement("style")
  captureStyle.dataset.figmaCaptureStyle = "true"
  captureStyle.textContent = `
    html[data-figma-capture="true"] { scroll-behavior: auto !important; }
    html[data-figma-capture="true"] *,
    html[data-figma-capture="true"] *::before,
    html[data-figma-capture="true"] *::after {
      animation-delay: 0s !important;
      animation-duration: 0s !important;
      transition-delay: 0s !important;
      transition-duration: 0s !important;
    }
    html[data-figma-capture="true"] .project-card.is-project-preview .project-preview-copy,
    html[data-figma-capture="true"] .project-card.is-project-preview .project-preview-copy * {
      opacity: 1 !important;
      visibility: visible !important;
      transform: none !important;
      clip-path: none !important;
    }
    html[data-figma-pointer="coarse"] .project-meta,
    html[data-figma-pointer="coarse"] .footer-gallery-meta {
      opacity: 1 !important;
    }
    html[data-figma-motion="reduce"] *,
    html[data-figma-motion="reduce"] *::before,
    html[data-figma-motion="reduce"] *::after {
      animation: none !important;
      transition: none !important;
      scroll-behavior: auto !important;
    }
  `
  document.head.appendChild(captureStyle)

  const requestedProject = params.get("figma-project")
  const requestedIndex = Number.parseInt(requestedProject || "0", 10)
  const projectIndex = Number.isFinite(requestedIndex)
    ? Math.min(projects.length - 1, Math.max(0, requestedIndex))
    : Math.max(0, projects.findIndex((project) => project.path === requestedProject))
  const project = projects[projectIndex]
  const card = document.querySelector(`[data-project-card][data-index="${projectIndex}"]`)
  let compactProjectRect = null

  const settleProjectPreview = () => {
    if (!card) return false
    compactProjectRect ||= card.getBoundingClientRect()
    commitProjectPreviewState(card, true)
    const copy = card.querySelector(".project-preview-copy")
    if (copy) {
      copy.setAttribute("aria-hidden", "false")
      copy.style.setProperty("display", "grid", "important")
      copy.style.setProperty("opacity", "1", "important")
      copy.style.setProperty("visibility", "visible", "important")
      copy.style.setProperty("transform", "none", "important")
      copy.style.setProperty("clip-path", "none", "important")
    }
    card.scrollIntoView({ block: "start", behavior: "auto" })
    syncScrollDrivenVisuals({ publishMoving: true })
    return true
  }

  const settleProjectDrawer = () => {
    if (!settleProjectPreview() || !project) return null
    openProjectDetailDrawer(card, { path: project.path })
    return activeProjectDetailDrawer()?.element || null
  }

  const about = document.querySelector(".about-section")
  if (about) {
    // Capture the settled layout, not the transient scroll-reveal opacity.
    for (const [property, value] of [
      ["--about-info-reveal", "1"],
      ["--about-info-shift", "0px"],
      ["--about-pull-y", "0px"],
      ["--about-card-offset-y", "0px"],
      ["--resume-card-offset-y", "0px"],
    ]) about.style.setProperty(property, value)
    about.querySelectorAll(".about-copy, .contact-copy, .profile-portrait, .profile-card, .resume-word, .resume-detail")
      .forEach((element) => {
        element.style.opacity = "1"
        element.style.clipPath = "none"
        element.style.transform = "none"
        element.style.transition = "none"
      })
  }

  if (state === "compact") {
    const scrollTop = Math.min(420, Math.max(0, document.documentElement.scrollHeight - window.innerHeight))
    window.scrollTo({ top: scrollTop, left: 0, behavior: "auto" })
    syncScrollDrivenVisuals({ publishMoving: true })
    return
  }

  if (state === "header-middle") {
    setHeaderTarget(0.5, true)
    return
  }

  if (state === "interaction" || state === "category") {
    replaceCatalogFilterImmediately(params.get("figma-category") || "interaction")
    return
  }

  if (["card-default", "card-hover", "card-focus", "card-pressed", "card-muted"].includes(state)) {
    if (!card) return
    card.scrollIntoView({ block: "center", behavior: "auto" })
    card.setAttribute("data-figma-card-state", state.slice(5))
    if (state === "card-focus") card.focus({ preventScroll: true })
    if (state === "card-muted") {
      card.classList.add("is-filter-muted")
      card.setAttribute("data-filter-muted", "true")
      ensureProjectHalftoneCanvas(card)
    }
    const meta = card.querySelector(".project-meta")
    if (meta && ["card-hover", "card-focus", "card-pressed"].includes(state)) {
      meta.style.setProperty("opacity", "1", "important")
    }
    if (state === "card-pressed") {
      card.style.setProperty("transform", "scale(0.992)", "important")
      card.style.setProperty("opacity", "0.78", "important")
    }
    return
  }

  if (state.startsWith("preview-opening") || state.startsWith("preview-closing")) {
    if (!settleProjectPreview() || !compactProjectRect) return
    const expandedRect = card.getBoundingClientRect()
    const requested = Number.parseFloat(params.get("figma-progress") || "0.5")
    const progress = Math.min(1, Math.max(0, Number.isFinite(requested) ? requested : 0.5))
    const paintedProgress = state.startsWith("preview-closing") ? 1 - progress : progress
    const side = card.dataset.cardSide === "right" ? "right" : "left"
    const startLeft = Math.max(0, compactProjectRect.left - expandedRect.left)
    const startRight = Math.max(0, expandedRect.right - compactProjectRect.right)
    const left = side === "right" ? startLeft * (1 - paintedProgress) : 0
    const right = side === "left" ? startRight * (1 - paintedProgress) : 0
    card.style.setProperty("clip-path", `inset(0px ${right}px 0px ${left}px)`, "important")
    const copy = card.querySelector(".project-preview-copy")
    if (copy) copy.style.setProperty("opacity", `${Math.min(1, paintedProgress * 1.35)}`, "important")
    return
  }

  if (state === "expanded" || state === "preview") {
    settleProjectPreview()
    return
  }

  if (state === "drawer" || state === "detail-expanded" || state === "detail-compressed" ||
      state === "detail-minimized" || state === "detail-exited" || state === "lightbox") {
    const drawer = settleProjectDrawer()
    if (!drawer) return

    // The capture URL is a static-state contract. Resolve the moving header to
    // the requested endpoint instead of depending on scroll timing or inertia.
    const applyRequestedDetailState = () => {
      if (state === "detail-compressed" || state === "detail-minimized" || state === "detail-exited") {
        card.setAttribute("data-project-detail-header-compressed", "true")
      }
      if (state === "detail-minimized" || state === "detail-exited") {
        card.setAttribute("data-project-detail-header-minimized", "true")
      }
      if (state === "detail-exited") {
        card.setAttribute("data-project-detail-header-exited", "true")
        card.closest(".project-row")?.setAttribute("data-project-detail-header-exited", "true")
      }
    }
    applyRequestedDetailState()

    const scrollMode = params.get("figma-scroll") ||
      (state === "detail-compressed" ? "quarter" :
        state === "detail-minimized" ? "middle" : state === "detail-exited" ? "end" : "")
    if (scrollMode) {
      window.setTimeout(() => {
        const top = drawer.getBoundingClientRect().top + window.scrollY
        const travel = Math.max(0, drawer.scrollHeight - window.innerHeight)
        const progress = scrollMode === "end" ? 1 : scrollMode === "middle" ? 0.5 :
          scrollMode === "quarter" ? 0.25 : 0
        window.scrollTo({ top: top + travel * progress, left: 0, behavior: "auto" })
        syncScrollDrivenVisuals({ publishMoving: true })
        applyRequestedDetailState()
      }, 900)
    }

    // Drawer open/layout observers can publish one last header update after
    // the initial script. Re-assert the requested static endpoint afterwards.
    window.setTimeout(applyRequestedDetailState, 1250)

    if (state === "lightbox") {
      // project-lightbox.js is loaded after this module. Dispatch after it has
      // installed its delegated click handler, and after drawer images settle.
      window.setTimeout(() => {
        const image = drawer.querySelector('img:not([data-lightbox-disabled="true"])')
        image?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }))
      }, 1000)
    }
    return
  }

  if (state === "resume") {
    scheduleScrollToPageSection("resume", { immediate: true, attempts: 2, delay: 0 })
  }
}

/**
 * Snap a header height onto the same pixel grid the performance prelude uses
 * when it writes --header-height, so the painted header bottom, the sticky
 * preview top and the cached geometry all agree to the pixel instead of
 * disagreeing by a fraction that shimmers frame to frame.
 */
function quantizeHeaderHeight(value) {
  const step = window.__RED_PERF__?.headerHeightVisualStepPx || 0
  if (!(step > 0) || !Number.isFinite(value)) return value
  return Math.round(value / step) * step
}

/**
 * How much vertical space the header occupies in normal flow. This stays fixed
 * for a given breakpoint even while the header shrinks, so scrolling never
 * reflows the document underneath it.
 */
function headerFlowHeight() {
  return readHeaderMetrics().fullHeight
}

/**
 * Header geometry is a pure function of the layout viewport width, so the
 * result is cached until something can actually change it. The cache is
 * invalidated synchronously from the resize listener rather than re-read here:
 * this runs through headerFlowHeight() from cachedRuleRect(), once per rule
 * element per frame, and window.innerWidth is a layout-dependent read. Probing
 * it to validate the cache cost ~17 reads per scroll frame — more than the
 * arithmetic it was guarding.
 */
function readHeaderMetrics() {
  if (siteState.headerMetrics) {
    return siteState.headerMetrics
  }

  const width = window.innerWidth
  const fullHeight = width < 760 ? 186 : width < 1120 ? 210 : 200
  const compactHeight = width < 560 ? 84 : width < 760 ? 88 : 78
  const fullLogo = 150
  const compactLogo = width < 760 ? 52 : 48
  // The masthead collapses 1:1 with the scroll, the drawer lead's mapping: one
  // pixel of scroll removes one pixel of header, so its painted bottom stays
  // welded to the content under it and it reaches the mini header after
  // 102-132px (Red chose this over a fixed 150/205px on 2026-12-13). This is
  // also the fastest it can go: any faster and the flow-gap backfill (capped
  // at the scroll offset, syncHeaderFlowGap) would have to move the page.
  const distance = Math.max(1, fullHeight - compactHeight)
  const metrics = { width, fullHeight, compactHeight, fullLogo, compactLogo, distance }
  siteState.headerMetricsWidth = width
  siteState.headerMetrics = metrics
  return metrics
}

function inlineStyleValueMatches(current, next) {
  if (current === next) return true
  const currentMatch = String(current).trim().match(/^(-?\d+(?:\.\d+)?)(.*)$/)
  const nextMatch = String(next).trim().match(/^(-?\d+(?:\.\d+)?)(.*)$/)
  if (!currentMatch || !nextMatch) return false
  const currentNumber = Number.parseFloat(current)
  const nextNumber = Number.parseFloat(next)
  return (
    Number.isFinite(currentNumber) &&
    Number.isFinite(nextNumber) &&
    currentMatch[2] === nextMatch[2] &&
    Math.abs(currentNumber - nextNumber) < 0.01
  )
}

function setRootStyleProperty(name, value) {
  const next = String(value)
  if (siteState.headerStyleCache[name] === next) {
    const header =
      HEADER_VISUAL_STYLE_PROPERTIES.has(name) && window.__RED_PERF__
        ? siteState.dom.header || document.querySelector("[data-site-header]")
        : null
    if (!header || inlineStyleValueMatches(header.style.getPropertyValue(name), next)) return
  }
  siteState.headerStyleCache[name] = next
  document.documentElement.style.setProperty(name, next)
}

function removeRootStyleProperty(name) {
  if (!(name in siteState.headerStyleCache) && !document.documentElement.style.getPropertyValue(name)) return
  delete siteState.headerStyleCache[name]
  document.documentElement.style.removeProperty(name)
}

function setBodyDatasetValue(name, value) {
  if (document.body.dataset[name] === value) return
  document.body.dataset[name] = value
}

function setElementStyleProperty(element, name, value) {
  if (element.style.getPropertyValue(name) === value) return
  element.style.setProperty(name, value)
}

function setRuleRevealWeight(element, name, value) {
  const next = Number.parseFloat(value)
  if (!Number.isFinite(next)) return
  const current = Number.parseFloat(element.style.getPropertyValue(name))
  if (Number.isFinite(current) && Math.abs(current - next) < PROJECT_RULE_WEIGHT_UPDATE_EPSILON) return
  element.style.setProperty(name, value)
}

function cachedRuleRect(record) {
  const scrollX = window.scrollX || window.pageXOffset || 0
  const scrollY = window.scrollY || window.pageYOffset || 0
  const headerDelta = headerFlowHeight() - record.headerHeight
  const left = record.documentLeft - scrollX
  const top = record.documentTop + headerDelta - scrollY
  return {
    top,
    left,
    width: record.width,
    height: record.height,
    right: left + record.width,
    bottom: top + record.height,
  }
}

function readCachedRuleRect(element) {
  const cached = siteState.ruleGeometryCache.get(element)
  if (cached?.generation === siteState.ruleGeometryGeneration) {
    return cachedRuleRect(cached)
  }

  const rect = element.getBoundingClientRect()
  const scrollX = window.scrollX || window.pageXOffset || 0
  const scrollY = window.scrollY || window.pageYOffset || 0
  siteState.ruleGeometryCache.set(element, {
    generation: siteState.ruleGeometryGeneration,
    documentTop: rect.top + scrollY,
    documentLeft: rect.left + scrollX,
    width: rect.width,
    height: rect.height,
    headerHeight: headerFlowHeight(),
  })
  return rect
}

function readCachedAboutNaturalTop(about) {
  const cached = siteState.aboutNaturalTopCache
  const scrollY = window.scrollY || window.pageYOffset || 0
  if (cached?.element === about && cached.generation === siteState.ruleGeometryGeneration) {
    const headerDelta = headerFlowHeight() - cached.headerHeight
    return cached.documentTop + headerDelta - scrollY
  }

  const rect = about.getBoundingClientRect()
  const naturalTop = rect.top + Math.max(0, siteState.aboutPull || 0)
  siteState.aboutNaturalTopCache = {
    element: about,
    generation: siteState.ruleGeometryGeneration,
    documentTop: naturalTop + scrollY,
    headerHeight: headerFlowHeight(),
  }
  return naturalTop
}

function invalidateCatalogContentBottom() {
  siteState.catalogContentBottomDocument = null
  siteState.catalogContentBottomHeaderHeight = null
  siteState.catalogContentBottomDirty = true
  invalidateRuleGeometry()
}

function invalidateRuleGeometry() {
  siteState.ruleGeometryCache = new WeakMap()
  siteState.ruleGeometryGeneration += 1
  siteState.aboutNaturalTopCache = null
}

function requestLayoutEffectsUpdate(options = {}) {
  if (options.rules) siteState.layoutPendingRules = true
  if (options.footer && footerGalleryWorkActive()) {
    siteState.layoutPendingFooter = true
    // Scroll-driven footer composition is position-derived; apply it on the
    // scroll's own frame instead of chasing it through the eased follow.
    if (options.footerImmediate) siteState.layoutPendingFooterImmediate = true
  }
  if (!siteState.layoutPendingRules && !siteState.layoutPendingFooter) return
  if (isHomeReturnTransitionActive()) return
  // An article that scrolls the page as it comes out has the frame to itself;
  // what is pending is done as it lands (followCardsWhileTheyMove).
  if (siteState.projectDetailDrawer?.scrollsPage) return
  if (options.inFrame) {
    if (siteState.layoutFrame) cancelAnimationFrame(siteState.layoutFrame)
    flushLayoutEffects(performance.now())
    return
  }
  if (siteState.layoutFrame) return

  siteState.layoutFrame = requestAnimationFrame(flushLayoutEffects)
}

function flushLayoutEffects(frameTime) {
  siteState.layoutFrame = 0
  const updateRules = siteState.layoutPendingRules
  const updateFooter = siteState.layoutPendingFooter && footerGalleryWorkActive()
  const footerImmediate = siteState.layoutPendingFooterImmediate
  siteState.layoutPendingRules = false
  siteState.layoutPendingFooter = false
  siteState.layoutPendingFooterImmediate = false

  if (updateRules) updateProjectRuleReveal(frameTime)
  if (updateFooter) updateFooterGalleryReveal({ immediate: footerImmediate })
}

function cancelLayoutEffectsUpdate(options = {}) {
  if (siteState.layoutFrame) cancelAnimationFrame(siteState.layoutFrame)
  siteState.layoutFrame = 0
  if (options.clearPending) {
    siteState.layoutPendingRules = false
    siteState.layoutPendingFooter = false
  }
}

/**
 * Backfill whatever height the header gave up so its footprint in normal flow
 * stays constant while it shrinks. The backfill is capped at the current scroll
 * offset: reserving more than that would leave bare paper below a compact
 * header sitting near the top of the page. Ordinary scrolling never reaches the
 * cap — the header sheds less height than the scroll distance that sheds it —
 * so this only bites if the header is left compact at a scroll position that
 * cannot hide the reserved space.
 */
function syncHeaderFlowGap(height = siteState.headerVisualBottom, scrollTop = window.scrollY || window.pageYOffset || 0) {
  const metrics = readHeaderMetrics()
  const visualHeight = height > 0 ? height : metrics.fullHeight
  const flowGap = clamp(metrics.fullHeight - visualHeight, 0, Math.max(0, scrollTop))
  setRootStyleProperty("--header-flow-gap", `${flowGap.toFixed(2)}px`)
}

// Who draws the masthead's edge. On the scroll mapping the browser does
// (html[data-header-edge="scroll"], styles.css): the header box keeps its full
// height and sticks at `compact - full`, so its lower edge scrolls up with the
// content one pixel per pixel, on the content's own frame, the way the drawer
// lead's native sticky edge does. A height written from script painted one
// frame late in Safari, which scrolls on its own thread, and a flick that
// moved 138px in one frame (more than the whole collapse) showed full, then
// mini. Anything that holds the header where the scroll position would not
// put it (a drawer's compact lock, the home-return cover, a direct jump)
// draws the edge from --header-height, with the flow-gap backfill, as before.
// Where both agree they draw the same edge and the same flow footprint.
function syncHeaderEdgeMode(progress, coverProgress = 0, scrollTop = window.scrollY || window.pageYOffset || 0) {
  const fromScroll =
    coverProgress === 0 &&
    !isHomeReturnTransitionActive() &&
    Math.abs(progress - clamp(Math.max(0, scrollTop) / readHeaderMetrics().distance, 0, 1)) < 0.002
  const root = document.documentElement
  if (fromScroll) {
    if (root.dataset.headerEdge !== "scroll") root.dataset.headerEdge = "scroll"
  } else if (root.dataset.headerEdge) {
    delete root.dataset.headerEdge
  }
}

// The masthead's interior: the logo, the nav's scale and the nav's layout. On
// the scroll mapping it trails the edge a beat (easeHeaderInterior), so a
// flick that collapses the edge between two frames still shows the lockup
// being compressed into the bar; everywhere else it moves with the edge. It is
// drawn inside the fixed-height header box only (styles.css scopes
// --logo-size to it while the browser draws the edge), so nothing outside the
// header moves after the scroll stops.
function applyHeaderInterior(interior, metrics = readHeaderMetrics()) {
  const height = quantizeHeaderHeight(
    metrics.fullHeight + (metrics.compactHeight - metrics.fullHeight) * interior,
  )
  const logo = metrics.fullLogo + (metrics.compactLogo - metrics.fullLogo) * interior
  const navScale = 1 + (0.88 - 1) * interior
  setRootStyleProperty("--header-interior-height", `${height.toFixed(2)}px`)
  setRootStyleProperty("--header-interior-logo-size", `${logo.toFixed(2)}px`)
  setRootStyleProperty("--nav-scale", navScale.toFixed(4))

  const wasCompact = document.body.dataset.headerCompact === "true"
  const isCompact = interior > (wasCompact ? HEADER_COMPACT_EXIT : HEADER_COMPACT_ENTER)
  const density =
    metrics.width < 560
      ? "tiny"
      : metrics.width < 760
        ? "mobile"
        : isCompact
          ? "titles"
          : "full"
  const headerCompact = isCompact ? "true" : "false"
  setBodyDatasetValue("navDensity", density)
  setBodyDatasetValue("headerCompact", headerCompact)
  const navMetricKey = `${density}:${headerCompact}`
  if (siteState.navMetricKey !== navMetricKey) {
    siteState.navMetricKey = navMetricKey
    setupNavHoverSpacing()
  }
}

function settleHeaderInterior(progress) {
  if (siteState.headerInteriorFrame) cancelAnimationFrame(siteState.headerInteriorFrame)
  siteState.headerInteriorFrame = 0
  siteState.headerInteriorTime = 0
  siteState.headerInteriorProgress = progress
}

// Carry the interior toward the progress the edge has already reached, with
// the drawer lead's settle (easeProjectDetailHeaderInterior): the same speed,
// and never more than the same trail behind.
function easeHeaderInterior(time) {
  siteState.headerInteriorFrame = 0
  const target = siteState.visualProgress
  if (
    !Number.isFinite(target) ||
    !Number.isFinite(siteState.headerInteriorProgress) ||
    isHomeReturnTransitionActive()
  ) {
    settleHeaderInterior(target)
    return
  }

  const elapsed = siteState.headerInteriorTime
    ? Math.min(0.05, (time - siteState.headerInteriorTime) / 1000)
    : 1 / 60
  siteState.headerInteriorTime = time

  const amount = 1 - Math.exp(-PROJECT_DETAIL_HEADER_EASE_SPEED * elapsed)
  let interior = siteState.headerInteriorProgress + (target - siteState.headerInteriorProgress) * amount
  if (Math.abs(target - interior) < PROJECT_DETAIL_HEADER_EASE_EPSILON) interior = target
  siteState.headerInteriorProgress = interior
  applyHeaderInterior(interior)

  // The header reports "moving" until its interior has settled too.
  siteState.headerTrackSettleAt = performance.now() + HEADER_TRACK_SETTLE_MS
  if (!siteState.headerTrackSettleTimer) scheduleHeaderTrackSettle(HEADER_TRACK_SETTLE_MS)
  if (interior === target) {
    siteState.headerInteriorTime = 0
    return
  }
  siteState.headerInteriorFrame = requestAnimationFrame(easeHeaderInterior)
}

function applyHeaderProgress(progress, options = {}) {
  const metrics = readHeaderMetrics()
  const coverProgress = clamp(options.coverProgress || 0, 0, 1)
  const viewportHeight = Math.max(
    window.innerHeight || 0,
    document.documentElement.clientHeight || 0,
    metrics.fullHeight,
  )
  const baseHeight = metrics.fullHeight + (metrics.compactHeight - metrics.fullHeight) * progress
  const height = quantizeHeaderHeight(baseHeight + (viewportHeight - baseHeight) * coverProgress)
  const logo = metrics.fullLogo + (metrics.compactLogo - metrics.fullLogo) * progress
  // `progress` is the edge: the painted bottom, the flow footprint and every
  // value read outside the header (--header-height and --logo-size feed the
  // catalogue's layout through layout-surface-sync.js) follow it, as a
  // function of the scroll. `interior` is the lockup inside that edge; only
  // the scroll mapping lets it trail (trackHeaderProgress).
  const interior = Number.isFinite(options.interior) ? clamp(options.interior, 0, 1) : progress
  if (!Number.isFinite(options.interior)) settleHeaderInterior(progress)
  const detailOpacity = 1
  const glassAlpha = 0.76 + (1 - 0.76) * coverProgress
  const glassBlur = 18 + (26 - 18) * coverProgress
  const glassShadowAlpha = 0
  const ruleAlpha = 0.82
  // Read before anything is written: after the writes the same question costs
  // a layout of the whole page, in every frame of the fold.
  const scrollTop = window.scrollY || window.pageYOffset || 0

  setRootStyleProperty("--header-height", `${height.toFixed(2)}px`)
  setRootStyleProperty("--logo-size", `${logo.toFixed(2)}px`)
  setRootStyleProperty("--header-full-height", `${metrics.fullHeight}px`)
  setRootStyleProperty("--header-compact-height", `${metrics.compactHeight}px`)
  setRootStyleProperty("--detail-opacity", detailOpacity.toFixed(4))
  setRootStyleProperty("--glass-alpha", glassAlpha.toFixed(4))
  setRootStyleProperty("--glass-blur", `${glassBlur.toFixed(2)}px`)
  setRootStyleProperty("--header-glass-shadow-alpha", glassShadowAlpha.toFixed(4))
  setRootStyleProperty("--header-rule-alpha", ruleAlpha.toFixed(4))
  setRootStyleProperty("--project-preview-sticky-top", `${height.toFixed(2)}px`)
  siteState.headerVisualBottom = height
  // Header progress already knows the intended painted bottom. Reuse it for
  // the sticky detail seam; a native rect is only needed after a mount or a
  // breakpoint change where the browser may have introduced a new offset.
  siteState.detailHeaderLiveBottom = height
  siteState.detailHeaderLiveBottomDirty = false
  syncHeaderFlowGap(height, scrollTop)
  applyHeaderInterior(interior, metrics)
  syncHeaderEdgeMode(progress, coverProgress, scrollTop)
  requestProjectDetailHeaderUpdate()
  requestLayoutEffectsUpdate({
    rules: siteState.hasProjectRuleTargets,
    footer: siteState.hasFooterGallery,
  })
}

function requestProjectDetailHeaderUpdate() {
  siteState.detailHeaderPass = (siteState.detailHeaderPass || 0) + 1
  updateProjectPreviewLead()
  const drawerState = activeProjectDetailDrawer()
  const card = drawerState?.card
  if (!card?.isConnected || !drawerState?.element) return
  // While the article goes back, the bar only goes on folding with the scroll.
  const closing = drawerState.element.dataset.drawerState === "closing"
  if (closing && !drawerState.motion) return
  const scrollY = window.scrollY || window.pageYOffset || 0
  // Keep the sticky hand-off tied to the header's painted edge. The compact
  // state can be reached after the header animation has stopped writing its
  // custom property, leaving the old expanded value in the cascade. Reading
  // the live rect here corrects that stale frame without scrolling the page.
  let liveHeaderBottom = Number.isFinite(siteState.detailHeaderLiveBottom)
    ? Math.max(0, siteState.detailHeaderLiveBottom)
    : 0
  if (siteState.detailHeaderLiveBottomDirty || liveHeaderBottom <= 0) {
    const headerRect = siteState.dom.header?.getBoundingClientRect?.()
    liveHeaderBottom = headerRect && Number.isFinite(headerRect.bottom)
      ? Math.max(0, headerRect.bottom)
      : liveHeaderBottom
    siteState.detailHeaderLiveBottom = liveHeaderBottom
    siteState.detailHeaderLiveBottomDirty = false
  }
  if (liveHeaderBottom > 0) {
    setRootStyleProperty("--project-preview-sticky-top", `${liveHeaderBottom.toFixed(2)}px`)
  }
  // Measure the travel from the same edge the card is pinned to. The sticky
  // top written just above is the header's live painted bottom, while
  // headerVisualBottom is the height the header animation last intended; while
  // the header is mid-collapse the two can be a frame apart, and any
  // difference between the pin and the travel's origin shows up as a gap under
  // the lead or as copy hidden behind it.
  const headerHeight = liveHeaderBottom > 0
    ? liveHeaderBottom
    : Math.max(siteState.headerVisualBottom || 0, readHeaderMetrics().compactHeight)
  const drawerRect = drawerState.element.getBoundingClientRect?.()
  if (!Number.isFinite(card.__detailHeaderStart)) {
    const rect = card.getBoundingClientRect()
    card.__detailHeaderStart = rect.top + scrollY
    card.__detailHeaderOpenHeight = Math.max(1, rect.height)
  }
  // A new width lays the lead out anew: its open height and copy insets are
  // the preview's at that width, not the ones captured when it opened. So does
  // a new width of the column (projectBarColumn).
  const restColumn = projectBarColumn(card)
  if (card.__detailHeaderRestWidth !== window.innerWidth || card.__detailHeaderRestColumn !== restColumn) {
    if (Number.isFinite(card.__detailHeaderRestWidth)) {
      const rest = measureProjectPreviewLeadRest(card)
      if (rest) {
        card.__detailHeaderOpenHeight = rest.openHeight
        writeProjectPreviewLeadCopyInsets(card, rest)
      }
    }
    card.__detailHeaderRestWidth = window.innerWidth
    card.__detailHeaderRestColumn = restColumn
  }
  // Responsive content bounding keeps changing while the site header settles:
  // earlier catalogue rows can gain height even after scrolling has stopped.
  // The drawer's live flow edge is therefore the source of truth, not the
  // document position captured when it opened. Height + backfill stay constant,
  // so reading this edge cannot feed our own collapse back into the layout.
  syncProjectDetailHeaderAnchor(card, drawerState.element, drawerRect)
  const openHeight = card.__detailHeaderOpenHeight
  const compactHeight = projectPreviewLeadCompactHeight(openHeight)
  const stickyStart = card.__detailHeaderStart - headerHeight
  // The lead collapses like a surface with a physical edge: one pixel of
  // scroll removes exactly one pixel of its height, so its painted bottom
  // stays welded to the top of the article copy instead of sliding over it.
  // The card holds its full flow footprint while it shrinks (styles.css
  // backfills the shortfall as margin), which is what makes this 1:1 mapping
  // land on the seam rather than pulling the article up twice as fast.
  const headerTravel = Math.max(1, openHeight - compactHeight)
  // Less than a pixel is the page resting on a whole one, not a fold.
  const folded = scrollY - stickyStart - (drawerState.unfolded || 0)
  const progress = folded < 0.99 ? 0 : clamp(folded / headerTravel, 0, 1)
  // A sticky element is constrained by the bottom edge of its containing row.
  // The drawer's in-flow tail plus the following compact sibling restore the
  // full open-header footprint. The sibling is visually lifted by the same
  // amount, so the browser releases the compact header only after the drawer
  // crosses the shared site-header seam while the catalogue rhythm stays put.
  const detailRow = drawerState.row
  if (detailRow?.isConnected) {
    // The live card keeps an explicit margin-bottom equal to the height it
    // gives back while collapsing. Padding on the row is outside the sticky
    // containing block's content edge, so it cannot delay release. An
    // in-flow tail after the drawer does: its height restores the full open
    // header footprint and the row's equal negative margin preserves the
    // following catalogue position.
    const previousSibling = drawerState.stickySibling
    // Only a sibling that follows the sticky tail lends the row runway. In
    // stacked layouts where the sibling comes before the lead, subtracting it
    // released the pin while part of the article was still on screen.
    const sibling = [...detailRow.children].find((child) =>
      child !== drawerState.card &&
      Boolean(drawerState.stickyTail?.compareDocumentPosition(child) & Node.DOCUMENT_POSITION_FOLLOWING) &&
      !child.classList.contains("project-detail-drawer") &&
      !child.classList.contains("project-detail-sticky-tail") &&
      child.classList.contains("project-card") &&
      getComputedStyle(child).display !== "none",
    )
    if (previousSibling && previousSibling !== sibling) {
      previousSibling.style.removeProperty("--project-detail-sibling-lift")
    }
    const siblingHeight = sibling?.getBoundingClientRect?.().height || 0
    // The tail is the lead's sticky runway. The lead keeps its full open
    // footprint (height + give-back margin), so native sticky releases it when
    // that footprint meets the row's content edge. Size the tail so this
    // happens exactly when the article's closing rule reaches the lead's
    // painted bottom: the browser then pushes the lead out on the compositor,
    // 1:1 with the scroll and with no main-thread frame of lag. A sibling that
    // follows the tail extends the row; where it is taller than the give-back,
    // the JS push in syncProjectDetailHeaderPush covers the remainder. The
    // row's matching negative margin keeps the following catalogue in place.
    // What the bar gives back at this place, not what it gave at the last one:
    // after a jump the two are far apart.
    const giveBack = headerTravel * progress
    const tailHeight = Math.max(0, giveBack - PROJECT_DETAIL_SEAM_RULE_PX - siblingHeight)
    detailRow.style.setProperty("--project-detail-sticky-tail", `${tailHeight.toFixed(2)}px`)
    if (sibling) sibling.style.setProperty("--project-detail-sibling-lift", `${tailHeight.toFixed(2)}px`)
    drawerState.stickySibling = sibling || null
  }

  if (siteState.projectDetailHeaderCard && siteState.projectDetailHeaderCard !== card) {
    clearProjectDetailHeaderMotion()
  }

  siteState.projectDetailHeaderCard = card
  siteState.projectDetailHeaderOpenHeight = openHeight
  siteState.projectDetailHeaderCompactHeight = compactHeight
  siteState.projectDetailHeaderStickyStart = stickyStart
  // The scroll position is the animation for the edge itself: nothing is eased
  // between it and the painted height. Following the scroll through a spring
  // used to let a fast flick outrun the collapse, leaving the lead tall over
  // copy it should have already uncovered, and easing back on the way up would
  // open a paper gap above the article now that the flow footprint no longer
  // tracks the animated height. The interior is a different matter: it settles
  // toward the same state a beat behind the edge, so the bar reads as a
  // surface being compressed rather than a layout snapping between two sizes.
  siteState.projectDetailHeaderProgress = progress
  if (prefersReducedMotion() || isStackedProjectBar() || !Number.isFinite(siteState.projectDetailHeaderEase)) {
    siteState.projectDetailHeaderEase = progress
  } else {
    siteState.projectDetailHeaderEase = clamp(
      siteState.projectDetailHeaderEase,
      progress - PROJECT_DETAIL_HEADER_EASE_MAX_TRAIL,
      progress + PROJECT_DETAIL_HEADER_EASE_MAX_TRAIL,
    )
  }
  applyProjectDetailHeaderProgress(card, progress, siteState.projectDetailHeaderEase, openHeight, compactHeight)
  if (!closing) {
    const seam = syncProjectDetailHeaderPush(drawerState, drawerRect, headerHeight)
    syncProjectDetailRule(drawerState, drawerRect, headerHeight, seam)
  }
  if (
    !siteState.projectDetailHeaderEaseFrame &&
    Math.abs(progress - siteState.projectDetailHeaderEase) >= PROJECT_DETAIL_HEADER_EASE_EPSILON
  ) {
    siteState.projectDetailHeaderEaseTime = 0
    siteState.projectDetailHeaderEaseFrame = requestAnimationFrame(easeProjectDetailHeaderInterior)
  }
}

// The lead is an opaque slab, never a fading veil. While the article scrolls
// beneath it nothing changes; once the article's closing rule (the drawer's
// ::after, its first pixel row being the incoming edge) reaches the lead's
// lower edge, that rule pushes the lead up 1:1 with the scroll. The push is
// written as a transform so the sticky runway and catalogue rhythm stay put,
// and it is pure geometry, so reduced motion behaves identically.
function syncProjectDetailHeaderPush(state, drawerRect, headerBottom) {
  const { card, row } = state
  const appliedPush = Number.parseFloat(card.style.getPropertyValue("--project-detail-header-push")) || 0
  const rect = card.getBoundingClientRect()
  const layoutBottom = rect.bottom + appliedPush
  // A drawer thinner than its closing rule (the first opening frames) has no
  // incoming edge yet.
  const incomingRuleTop = Number.isFinite(drawerRect?.bottom) && drawerRect.height > PROJECT_DETAIL_SEAM_RULE_PX
    ? drawerRect.bottom - PROJECT_DETAIL_SEAM_RULE_PX
    : Number.POSITIVE_INFINITY
  // Flags come from the unclamped overlap; only the written value is clamped
  // (so a lead released past the viewport top stays exited).
  const overlap = layoutBottom - incomingRuleTop
  const handedOver = overlap > -PROJECT_DETAIL_SEAM_HANDOVER_PX
  const push = clamp(overlap, 0, Math.max(0, layoutBottom))
  // Fully exited once the incoming rule reaches the header seam, whether the
  // lead was pushed there or had already left: it is behind the site header.
  const exited = incomingRuleTop <= headerBottom
  setElementStyleProperty(card, "--project-detail-header-push", `${push > 0.01 ? push.toFixed(2) : 0}px`)
  card.toggleAttribute("data-project-detail-header-pushed", handedOver)
  card.toggleAttribute("data-project-detail-header-exited", exited)
  row?.toggleAttribute("data-project-detail-header-exited", exited)
  return { edge: layoutBottom - (push > 0.01 ? push : 0), pushed: handedOver }
}

function syncProjectDetailRule(state, drawerRect, headerBottom, seam) {
  const { rule, card } = state
  if (!rule) return
  const edge = seam?.edge ?? card.getClientRects()[0]?.bottom
  // Paint immediately outside the opaque lead, over the article itself.
  // A blend inside the card's isolated stacking context only inverts the
  // card background; this body-level line sees images and text too.
  // Once the article's closing rule reaches this edge it owns the seam, so
  // the blended line steps aside on the same pixel row instead of doubling it.
  // While the article is still coming out, and until it has been scrolled
  // under the bar, the card's own ::after keeps the seam: the two lie a row of
  // pixels apart, and the change must not be seen on a page at rest.
  const visible = state.element.dataset.drawerState === "settled" && !seam?.pushed && Number.isFinite(edge) && edge >= headerBottom && edge < innerHeight &&
    drawerRect?.top <= edge - 1 && drawerRect.bottom > edge &&
    drawerRect.height > PROJECT_DETAIL_SEAM_RULE_PX
  rule.hidden = !visible
  card.toggleAttribute("data-project-detail-invert-rule", visible)
  if (visible) rule.style.transform = `translateY(${Math.round(edge)}px)`
}

/**
 * Carry the interior of the sticky lead toward the progress the edge has
 * already reached. Only the padding and the copy/media state changes ride this
 * value; the card's own height stays welded to the scroll, so the softer
 * settle never costs the article any of its first lines.
 */
function easeProjectDetailHeaderInterior(time) {
  siteState.projectDetailHeaderEaseFrame = 0
  const drawerState = activeProjectDetailDrawer()
  const card = drawerState?.card
  if (!card?.isConnected || !drawerState?.element || (drawerState.element.dataset.drawerState === "closing" && !drawerState.motion)) {
    clearProjectDetailHeaderMotion()
    return
  }

  const target = siteState.projectDetailHeaderProgress
  if (!Number.isFinite(target)) return

  const elapsed = siteState.projectDetailHeaderEaseTime
    ? Math.min(0.05, (time - siteState.projectDetailHeaderEaseTime) / 1000)
    : 1 / 60
  siteState.projectDetailHeaderEaseTime = time

  const amount = 1 - Math.exp(-PROJECT_DETAIL_HEADER_EASE_SPEED * elapsed)
  let ease = siteState.projectDetailHeaderEase + (target - siteState.projectDetailHeaderEase) * amount
  if (Math.abs(target - ease) < PROJECT_DETAIL_HEADER_EASE_EPSILON) ease = target
  siteState.projectDetailHeaderEase = ease

  applyProjectDetailHeaderProgress(
    card,
    target,
    ease,
    siteState.projectDetailHeaderOpenHeight,
    siteState.projectDetailHeaderCompactHeight,
  )

  if (ease === target) {
    siteState.projectDetailHeaderEaseTime = 0
    return
  }
  siteState.projectDetailHeaderEaseFrame = requestAnimationFrame(easeProjectDetailHeaderInterior)
}

function clearProjectDetailHeaderMotion() {
  if (siteState.projectDetailHeaderEaseFrame) {
    cancelAnimationFrame(siteState.projectDetailHeaderEaseFrame)
    siteState.projectDetailHeaderEaseFrame = 0
  }
  siteState.projectDetailHeaderEaseTime = 0
  siteState.projectDetailHeaderEase = Number.NaN
  siteState.projectDetailHeaderProgress = Number.NaN
  siteState.projectDetailHeaderCard = null
  siteState.projectDetailHeaderOpenHeight = 0
  siteState.projectDetailHeaderCompactHeight = 0
  siteState.projectDetailHeaderStickyStart = 0
}

function applyProjectDetailHeaderProgress(card, progress, ease, openHeight, compactHeight) {
  if (!card?.isConnected) return
  // `progress` is the edge: it is the scroll, expressed as height. `ease`
  // trails it by about a tenth of a second and carries everything that only
  // affects paint inside that edge.
  setElementStyleProperty(card, "--project-detail-header-progress", progress.toFixed(4))
  setElementStyleProperty(card, "--project-detail-header-ease", ease.toFixed(4))
  setElementStyleProperty(card, "--project-detail-header-expanded-height", `${openHeight.toFixed(2)}px`)
  setElementStyleProperty(card, "--project-detail-header-min-height", `${compactHeight.toFixed(2)}px`)
  setElementStyleProperty(card, "--project-detail-header-pad", `${(8 + (1 - ease) * 34).toFixed(2)}px`)
  // Where cards stack, the bar keeps one layout and its parts are painted on
  // their way to the mini bar as a function of the edge alone: no compressed
  // or minimized arrangement to switch to (stacked-project-bar.js).
  const stack = isStackedProjectBar() ? stackedProjectBarPlan(card) : null
  if (stack) {
    card.removeAttribute("data-project-detail-header-compressed")
    card.removeAttribute("data-project-detail-header-minimized")
    paintStackedProjectBar(card, stack, openHeight + (compactHeight - openHeight) * progress)
    return
  }
  if (card.__stackedProjectBar) dropStackedProjectBar(card)
  // Both state changes keep a small dead band around their threshold so a
  // reader resting mid-collapse cannot make the copy flicker between its two
  // arrangements.
  const compressed = card.hasAttribute("data-project-detail-header-compressed")
  if (ease > (compressed ? 0.18 : 0.24)) card.setAttribute("data-project-detail-header-compressed", "true")
  else card.removeAttribute("data-project-detail-header-compressed")
  // Keep the media paint until the header is genuinely at its minimum. This
  // gives the sticky card a stable hand-off point instead of hiding the image
  // as soon as the metadata starts collapsing.
  const minimized = card.hasAttribute("data-project-detail-header-minimized")
  if (ease > (minimized ? 0.64 : 0.7)) card.setAttribute("data-project-detail-header-minimized", "true")
  else card.removeAttribute("data-project-detail-header-minimized")
}

// -------------------------------------------------------------------------
// Preview lead: the first-click preview folds into the mini bar on scroll.
//
// Red's rule (restated 2026-12-19): a pinned preview must shrink into the
// same mini bar as the drawer lead when the page scrolls, even though the
// article has not been opened, at every width. The drawer lead at zero
// progress is the preview itself (openProjectDetailDrawer captures the
// preview's copy insets for exactly that hand-off), so the pinned card borrows
// the lead's selectors (`data-project-detail-open` on the card only) and its
// progress mapping. `data-project-preview-lead` marks that no article exists:
// the preview keeps its own pin (its row in paired columns, the card itself
// where cards stack), while the card's give-back margin keeps its footprint,
// so the catalogue below rises 1:1 with the bar's lower edge.
// -------------------------------------------------------------------------

const PROJECT_PREVIEW_LEAD_ATTRIBUTE = "data-project-preview-lead"
const PROJECT_PREVIEW_LEAD_CARD_ATTRIBUTES = [
  "data-project-detail-open",
  PROJECT_PREVIEW_LEAD_ATTRIBUTE,
  "data-project-detail-header-compressed",
  "data-project-detail-header-minimized",
]
const PROJECT_PREVIEW_LEAD_CARD_PROPERTIES = [
  "--project-detail-header-progress",
  "--project-detail-header-ease",
  "--project-detail-header-expanded-height",
  "--project-detail-header-min-height",
  "--project-detail-header-pad",
  "--project-detail-copy-top",
  "--project-detail-copy-right",
  "--project-detail-copy-bottom",
  "--project-detail-copy-left",
]
// A bar that lands on a page already scrolled past its pin rolls up to the
// height that position asks for, instead of dropping to it on the next scroll.
const PROJECT_PREVIEW_LEAD_CATCH_UP_MS = 320

// The mini bar's height, for the preview and the drawer lead alike.
function projectPreviewLeadCompactHeight(openHeight) {
  return Math.min(openHeight, window.innerWidth < 560 ? 76 : window.innerWidth < 980 ? 84 : 92)
}

// The stacked bar's parts at rest and in the mini bar, measured once per
// width of the window and of the column it stands in (`column`, where the
// caller has read it). While its type is still typing in, the last full
// measure of the lines stands.
function stackedProjectBarPlan(card, { measure = false, column = card.__stackedProjectBar?.column } = {}) {
  const cached = card.__stackedProjectBar
  if (cached && !measure) {
    if (cached.width === window.innerWidth && cached.column === column) return cached
    if (card.querySelector('.project-preview-copy [data-typewriter-body="typing"]')) {
      if (cached.width === window.innerWidth) card.__stackedProjectBar = refitStackedProjectBar(card, cached)
      return card.__stackedProjectBar
    }
  }
  const plan = planStackedProjectBar(card, projectPreviewLeadCompactHeight)
  if (plan) card.__stackedProjectBar = plan
  return plan || cached || null
}

function dropStackedProjectBar(card) {
  clearStackedProjectBar(card)
  card.__stackedProjectBar = null
}

/**
 * The element that pins an open preview: its row in paired columns, the card
 * itself where cards stack (stacked-project-bar.css). Null when none does.
 */
function projectPreviewPinElement(card) {
  const row = card?.closest(".project-row")
  if (!row) return null
  const pin = isStackedProjectBar() ? card : row
  return getComputedStyle(pin).position === "sticky" ? pin : null
}

/**
 * Viewport top of the preview's place in the flow. The bar is sticky, so its
 * own rect reports where it is pinned; what stands before it (the card above
 * it in its row where cards stack, else the row before) ends where its place
 * begins, at any point in the fold.
 */
function projectPreviewLeadFlowTop(card) {
  const row = card?.closest(".project-row")
  const catalog = row?.parentElement
  if (!catalog) return Number.NaN
  const stacked = isStackedProjectBar()
  // Stacked bars keep the row's top padding as their own margin.
  const gap = stacked ? Number.parseFloat(getComputedStyle(card).marginTop) || 0 : 0
  for (const first of [stacked ? card.previousElementSibling : null, row.previousElementSibling]) {
    for (let previous = first; previous; previous = previous.previousElementSibling) {
      const rect = previous.getClientRects()[0]
      if (rect?.height > 0) return rect.bottom + gap
    }
  }
  const style = getComputedStyle(catalog)
  return catalog.getClientRects()[0].top +
    (Number.parseFloat(style.borderTopWidth) || 0) +
    (Number.parseFloat(style.paddingTop) || 0) + gap
}

// How far the page holds the bar past its place in the flow. Zero until it
// pins; constant again once the catalogue's end carries the pinned bar off.
function projectPreviewLeadHeld(card) {
  const pin = projectPreviewPinElement(card)
  const top = pin?.getClientRects()[0]?.top
  const flowTop = pin ? projectPreviewLeadFlowTop(card) : Number.NaN
  return Number.isFinite(top) && Number.isFinite(flowTop) ? top - flowTop : Number.NaN
}

function projectPreviewLeadCanFold(card) {
  if (!card?.isConnected) return false
  if (card.getAttribute("data-project-preview-ready") !== "true") return false
  if (card.hasAttribute("data-project-preview-motion")) return false
  if (card.classList.contains("is-project-preview-exit-source-card")) return false
  if (document.documentElement.dataset.projectPreviewTransition) return false
  if (isHomeReturnTransitionActive()) return false
  return Boolean(projectPreviewPinElement(card))
}

/**
 * The catalogue's end would carry a pinned bar off one whole fold too early
 * (a sticky box is kept inside its container by its full footprint), and the
 * last row could not pin at all. While a preview can fold, the catalogue ends
 * one fold lower and hands that length straight back as a negative margin:
 * nothing moves, and the bar stays pinned until the section after the
 * catalogue reaches its painted edge and pushes it up.
 */
function syncProjectPreviewRunway(card, travel = 0) {
  const catalog = card?.closest?.(".catalog") || document.querySelector(".catalog")
  if (!catalog) return
  if (travel > 1) setElementStyleProperty(catalog, "--project-preview-runway", `${travel.toFixed(2)}px`)
  else catalog.style.removeProperty("--project-preview-runway")
}

/**
 * Measure the preview as it rests, without the lead state a fold (or an open
 * article) has put on the card. Inside a single task, so the unfolded layout
 * is read but never painted.
 */
// A bar is taken out of its fold and put back within one task: to be measured,
// or to change hands between the preview and the article. The layouts read on
// the way would start every transition in it (its picture flashed up in the
// mini bar and faded out again), so it holds still until the next frames.
// `rules`: only its two rules, while its inside goes on settling.
function holdProjectBarStill(card, what = "all") {
  if (card.__barStillFrame) cancelAnimationFrame(card.__barStillFrame)
  card.setAttribute("data-project-bar-still", what)
  card.__barStillFrame = requestAnimationFrame(() => {
    card.__barStillFrame = requestAnimationFrame(() => {
      card.__barStillFrame = 0
      card.removeAttribute("data-project-bar-still")
    })
  })
}

function measureProjectPreviewLeadRest(card) {
  if (isStackedProjectBar()) {
    const plan = stackedProjectBarPlan(card, { column: projectBarColumn(card) })
    return plan && { openHeight: plan.height, copy: [], width: window.innerWidth, height: window.innerHeight, column: plan.column }
  }
  const lifted = card.hasAttribute("data-project-detail-open")
  const saved = lifted
    ? {
        attributes: PROJECT_PREVIEW_LEAD_CARD_ATTRIBUTES.filter((name) => card.hasAttribute(name)),
        properties: PROJECT_PREVIEW_LEAD_CARD_PROPERTIES.map((name) => [name, card.style.getPropertyValue(name)]),
      }
    : null
  if (lifted) {
    holdProjectBarStill(card)
    PROJECT_PREVIEW_LEAD_CARD_ATTRIBUTES.forEach((name) => card.removeAttribute(name))
    PROJECT_PREVIEW_LEAD_CARD_PROPERTIES.forEach((name) => card.style.removeProperty(name))
  }
  const copy = card.querySelector(".project-preview-copy")
  const copyStyle = copy ? getComputedStyle(copy) : null
  const rest = {
    openHeight: Math.max(1, card.getBoundingClientRect().height),
    copy: ["top", "right", "bottom", "left"].map((side) => copyStyle?.getPropertyValue(`padding-${side}`) || ""),
    width: window.innerWidth,
    height: window.innerHeight,
    column: projectBarColumn(card),
  }
  if (saved) {
    saved.attributes.forEach((name) => card.setAttribute(name, "true"))
    saved.properties.forEach(([name, value]) => {
      if (value) card.style.setProperty(name, value)
    })
  }
  return rest
}

function writeProjectPreviewLeadCopyInsets(card, rest) {
  ;["top", "right", "bottom", "left"].forEach((side, index) => {
    if (rest.copy[index]) card.style.setProperty(`--project-detail-copy-${side}`, rest.copy[index])
  })
}

// `settled`: the bar is already painted at the height this position asks for
// (an article was closed under it), so it does not roll there; `ease` is how
// far its inside has followed.
function updateProjectPreviewLead({ settled = false, ease = Number.NaN } = {}) {
  const drawer = activeProjectDetailDrawer()
  const card = drawer ? null : activeProjectPreview()
  const row = card?.closest(".project-row")
  const lead = siteState.projectPreviewLead
  if (lead && lead.card !== card) releaseProjectPreviewLead()
  if (!card || !row) return
  // While the preview moves (opening, retracting, a category change) the
  // fold holds still: an exit snapshot carries the bar as it was painted.
  if (!projectPreviewLeadCanFold(card)) {
    if (!card.hasAttribute("data-project-preview-motion") &&
        !card.classList.contains("is-project-preview-exit-source-card")) {
      releaseProjectPreviewLead()
    }
    return
  }

  const folded = card.hasAttribute(PROJECT_PREVIEW_LEAD_ATTRIBUTE)
  let state = siteState.projectPreviewLead
  const arriving = !state || state.card !== card
  if (arriving) {
    state = { card, row, rest: null, ease: settled ? ease : Number.NaN, progress: 0, easeFrame: 0, easeTime: 0, catchUp: null, catchUpFrame: 0, column: null }
    siteState.projectPreviewLead = state
    watchProjectPreviewColumn(state)
  }
  // At rest the card's own box is the open height. Folded, re-measure only
  // when the viewport or the column changes the preview's geometry.
  if (!folded || !state.rest || state.rest.width !== window.innerWidth || state.rest.height !== window.innerHeight ||
      state.rest.column !== projectBarColumn(card)) {
    state.rest = measureProjectPreviewLeadRest(card)
  }
  const openHeight = state.rest?.openHeight || 0
  const compactHeight = projectPreviewLeadCompactHeight(openHeight)
  const travel = openHeight - compactHeight
  syncProjectPreviewRunway(card, travel)
  const held = projectPreviewLeadHeld(card)
  if (!(travel > 1) || !Number.isFinite(held)) {
    releaseProjectPreviewLead()
    return
  }
  // One pixel of scroll past the pin removes one pixel of height: the
  // mapping the drawer lead uses, so both bars fold identically.
  // Less than a pixel is the browser rounding the page position, not a fold.
  const target = held < 0.75 ? 0 : clamp(held / travel, 0, 1)
  if (arriving && !settled && target * travel > 1 && !prefersReducedMotion()) {
    state.catchUp = { offset: target, startedAt: performance.now() }
  }
  const progress = projectPreviewLeadCatchUp(state, target)
  // Back at the pin the edge is home, but a paired bar's interior still trails
  // it. Keep the borrowed state until that has settled too, or a quick return
  // snaps the type and the summary to rest in one frame.
  const settling = (folded || settled) && Number.isFinite(state.ease) && !prefersReducedMotion() &&
    !isStackedProjectBar() && state.ease > PROJECT_DETAIL_HEADER_EASE_EPSILON
  if (progress <= PROJECT_DETAIL_HEADER_EASE_EPSILON && !settling) {
    releaseProjectPreviewLead({ keepState: true })
    return
  }

  if (!folded) {
    // The lead's copy insets come from the preview, so its first folded
    // frame lays the type out exactly where the preview had it.
    writeProjectPreviewLeadCopyInsets(card, state.rest)
    if (!settled) state.ease = Number.NaN
  }
  state.progress = progress
  state.ease = prefersReducedMotion() || isStackedProjectBar()
    ? progress
    : clamp(
      Number.isFinite(state.ease) ? state.ease : settled ? progress : 0,
      progress - PROJECT_DETAIL_HEADER_EASE_MAX_TRAIL,
      progress + PROJECT_DETAIL_HEADER_EASE_MAX_TRAIL,
    )
  applyProjectDetailHeaderProgress(card, progress, state.ease, openHeight, compactHeight)
  if (!folded) {
    card.setAttribute("data-project-detail-open", "true")
    card.setAttribute(PROJECT_PREVIEW_LEAD_ATTRIBUTE, "true")
    row.setAttribute(PROJECT_PREVIEW_LEAD_ATTRIBUTE, "true")
  }
  if (!state.easeFrame && Math.abs(progress - state.ease) >= PROJECT_DETAIL_HEADER_EASE_EPSILON) {
    state.easeTime = 0
    state.easeFrame = requestAnimationFrame(easeProjectPreviewLeadInterior)
  }
}

// A bar that landed past its pin starts from its full height and reaches the
// height the scroll asks for in one short roll. The scroll keeps its 1:1 hold
// on the edge underneath; only the distance it started out behind runs down.
function projectPreviewLeadCatchUp(state, target) {
  if (!state.catchUp) return target
  const t = clamp((performance.now() - state.catchUp.startedAt) / PROJECT_PREVIEW_LEAD_CATCH_UP_MS, 0, 1)
  if (t >= 1) {
    state.catchUp = null
    return target
  }
  if (!state.catchUpFrame) {
    state.catchUpFrame = requestAnimationFrame(() => {
      state.catchUpFrame = 0
      if (siteState.projectPreviewLead === state) updateProjectPreviewLead()
    })
  }
  return clamp(target - state.catchUp.offset * (1 - smoothstep(t)), 0, 1)
}

// The interior settles a beat behind the edge, as the drawer lead's does
// (easeProjectDetailHeaderInterior).
function easeProjectPreviewLeadInterior(time) {
  const state = siteState.projectPreviewLead
  if (!state) return
  state.easeFrame = 0
  const { card } = state
  if (!card?.isConnected || !card.hasAttribute(PROJECT_PREVIEW_LEAD_ATTRIBUTE) || !state.rest) return
  const elapsed = state.easeTime ? Math.min(0.05, (time - state.easeTime) / 1000) : 1 / 60
  state.easeTime = time
  const amount = 1 - Math.exp(-PROJECT_DETAIL_HEADER_EASE_SPEED * elapsed)
  let ease = state.ease + (state.progress - state.ease) * amount
  if (Math.abs(state.progress - ease) < PROJECT_DETAIL_HEADER_EASE_EPSILON) ease = state.progress
  state.ease = ease
  const openHeight = state.rest.openHeight
  applyProjectDetailHeaderProgress(card, state.progress, ease, openHeight, projectPreviewLeadCompactHeight(openHeight))
  if (ease === state.progress) {
    state.easeTime = 0
    // Settled at the pin: only now does the card go back to the preview rules.
    if (state.progress <= PROJECT_DETAIL_HEADER_EASE_EPSILON) releaseProjectPreviewLead({ keepState: true })
    return
  }
  state.easeFrame = requestAnimationFrame(easeProjectPreviewLeadInterior)
}

// The column keeps widening for a moment after the scroll that folded the
// masthead has stopped. The open height of a bar folded by the same flick goes
// with it, or the bar stays short of its row and paper shows under it.
function watchProjectPreviewColumn(state) {
  const catalog = state.card.closest(".catalog")
  if (!catalog || typeof ResizeObserver !== "function") return
  state.column = new ResizeObserver(() => {
    if (siteState.projectPreviewLead !== state || !state.rest || state.columnFrame ||
        state.rest.column === projectBarColumn(state.card)) return
    state.columnFrame = requestAnimationFrame(() => {
      state.columnFrame = 0
      if (siteState.projectPreviewLead === state) updateProjectPreviewLead()
    })
  })
  state.column.observe(catalog)
}

/**
 * Hand the card back to the plain preview rules. Only ever undoes the
 * borrowed state: a card with a real drawer is left alone.
 */
function releaseProjectPreviewLead({ keepState = false } = {}) {
  const state = siteState.projectPreviewLead
  if (!state) return
  if (state.easeFrame) cancelAnimationFrame(state.easeFrame)
  state.easeFrame = 0
  state.easeTime = 0
  state.ease = Number.NaN
  state.progress = 0
  const { card, row } = state
  if (card?.hasAttribute(PROJECT_PREVIEW_LEAD_ATTRIBUTE)) {
    PROJECT_PREVIEW_LEAD_CARD_ATTRIBUTES.forEach((name) => card.removeAttribute(name))
    PROJECT_PREVIEW_LEAD_CARD_PROPERTIES.forEach((name) => card.style.removeProperty(name))
    clearStackedProjectBar(card)
  }
  row?.removeAttribute(PROJECT_PREVIEW_LEAD_ATTRIBUTE)
  if (keepState) return
  if (state.catchUpFrame) cancelAnimationFrame(state.catchUpFrame)
  if (state.columnFrame) cancelAnimationFrame(state.columnFrame)
  state.column?.disconnect()
  siteState.projectPreviewLead = null
  syncProjectPreviewRunway(card, 0)
}

function beginProjectDetailMotion() {
  document.documentElement.dataset.projectDetailMotion = "moving"
}

function endProjectDetailMotion() {
  delete document.documentElement.dataset.projectDetailMotion
}

/**
 * The header and About surface each own a boundary rule. An expanded preview
 * has matching top and bottom rules, so it yields only the edge that is
 * physically sharing a seam and takes it back as soon as it separates.
 * The state lives on the card, so a card retracting toward its collapsed slot
 * keeps the seam it was drawn with instead of borrowing the next card's.
 */
function syncProjectPreviewSeams(boundaryContext) {
  const card = boundaryContext.expandedCard || null
  const previous = siteState.previewHeaderSeamCard
  if (previous && previous !== card) {
    previous.removeAttribute(PROJECT_PREVIEW_HEADER_SEAM_ATTRIBUTE)
    previous.removeAttribute(PROJECT_PREVIEW_ABOUT_SEAM_ATTRIBUTE)
  }
  siteState.previewHeaderSeamCard = card
  if (!card) return

  const headerShared = boundaryContext.expandedMeetsHeader
  const aboutShared = boundaryContext.expandedMeetsAbout
  setProjectPreviewSeamAttribute(card, PROJECT_PREVIEW_HEADER_SEAM_ATTRIBUTE, headerShared)
  setProjectPreviewSeamAttribute(card, PROJECT_PREVIEW_ABOUT_SEAM_ATTRIBUTE, aboutShared)
}

function setProjectPreviewSeamAttribute(card, attribute, enabled) {
  if (enabled === card.hasAttribute(attribute)) return
  if (enabled) card.setAttribute(attribute, "true")
  else card.removeAttribute(attribute)
}

function updateProjectRuleReveal(frameTime = null) {
  const { projectRows, cardRuleTargets } = siteState.dom
  const boundaryContext = readViewportBoundaryContext(frameTime)
  syncProjectPreviewSeams(boundaryContext)
  if (!boundaryContext.bottom) return

  const previewActive = Boolean(boundaryContext.expandedRow)
  const liveRuleRectCache = new WeakMap()
  const ruleRectFor = (element) => {
    if (!previewActive) return readCachedRuleRect(element)
    const cached = liveRuleRectCache.get(element)
    if (cached) return cached
    const rect = element.getBoundingClientRect()
    liveRuleRectCache.set(element, rect)
    return rect
  }

  const ruleBoundaryCache = new WeakMap()
  const ruleBoundaryFor = (element) => {
    const targetCard = element?.matches?.(".project-card")
      ? element
      : element?.querySelector?.(".project-card") || null
    const cacheKey = targetCard || element
    const cached = ruleBoundaryCache.get(cacheKey)
    if (cached) return cached

    const bounds = viewportBoundsForCard(targetCard, boundaryContext)
    const metrics = boundaryMetrics(bounds)
    const updateMargin = Math.max(
      PROJECT_RULE_UPDATE_MARGIN,
      metrics.hold + metrics.depth,
    )
    const result = {
      ruleRevealFromY(y) {
        return boundaryVisibility(y, bounds, metrics, smoothstep).toFixed(3)
      },
      ruleYNeedsUpdate(y) {
        return y >= bounds.top - updateMargin && y <= bounds.bottom + updateMargin
      },
    }
    ruleBoundaryCache.set(cacheKey, result)
    return result
  }

  const ruleUpdates = siteState.ruleFadeUpdates
  ruleUpdates.length = 0
  projectRows.forEach((row) => {
    if (row.classList.contains("has-project-preview") || row.classList.contains("is-before-project-preview")) {
      ruleUpdates.push(row, "--project-rule-weight", "1")
      return
    }
    const rect = ruleRectFor(row)
    const boundary = ruleBoundaryFor(row)
    if (!boundary.ruleYNeedsUpdate(rect.bottom)) return
    ruleUpdates.push(row, "--project-rule-weight", boundary.ruleRevealFromY(rect.bottom))
  })

  cardRuleTargets.forEach((card) => {
    const row = card.closest(".project-row")
    if (row?.classList.contains("has-project-preview")) {
      ruleUpdates.push(card, "--card-rule-weight", "1")
      return
    }
    const rect = ruleRectFor(card)
    const boundary = ruleBoundaryFor(card)
    if (!boundary.ruleYNeedsUpdate(rect.top)) return
    ruleUpdates.push(card, "--card-rule-weight", boundary.ruleRevealFromY(rect.top))
  })

  for (let index = 0; index < ruleUpdates.length; index += 3) {
    setRuleRevealWeight(ruleUpdates[index], ruleUpdates[index + 1], ruleUpdates[index + 2])
  }
}

function requestRuleFadeUpdate() {
  if (!siteState.hasProjectRuleTargets) return
  requestLayoutEffectsUpdate({ rules: true })
}

function getCatalogContentBottom(catalog, fallback = 0) {
  if (!catalog) return fallback

  const canUseDocumentCache = siteState.dom.catalog === catalog && !catalog.dataset.filterPhase
  const scrollY = window.scrollY || window.pageYOffset || 0
  if (
    canUseDocumentCache &&
    !siteState.catalogContentBottomDirty &&
    Number.isFinite(siteState.catalogContentBottomDocument) &&
    Number.isFinite(siteState.catalogContentBottomHeaderHeight)
  ) {
    const headerDelta = headerFlowHeight() - siteState.catalogContentBottomHeaderHeight
    return Math.max(0, siteState.catalogContentBottomDocument + headerDelta - scrollY)
  }

  let bottom = -Infinity
  const nodes = siteState.dom.catalog === catalog
    ? siteState.dom.catalogContentNodes
    : [...catalog.querySelectorAll(".project-media, .project-meta")]
  nodes.forEach((node) => {
    const rect = node.getBoundingClientRect()
    if (rect.width > 0.5 && rect.height > 0.5) {
      bottom = Math.max(bottom, rect.bottom)
    }
  })

  if (!Number.isFinite(bottom)) return fallback

  if (canUseDocumentCache) {
    siteState.catalogContentBottomDocument = bottom + scrollY
    siteState.catalogContentBottomHeaderHeight = headerFlowHeight()
    siteState.catalogContentBottomDirty = false
  }
  return bottom
}

function readFooterGalleryLayoutMetrics(gallery) {
  const { galleryTrack: track, galleryFirstSet: firstSet, galleryFirstMeta: firstMeta } = siteState.dom
  const setStyle = firstSet ? window.getComputedStyle(firstSet) : null
  const metaStyle = firstMeta ? window.getComputedStyle(firstMeta) : null
  const trackStyle = track ? window.getComputedStyle(track) : null
  const gap = parseFloat(setStyle?.columnGap || setStyle?.gap || "") || 24
  const trackGap = parseFloat(trackStyle?.columnGap || trackStyle?.gap || "") || 0
  const metaLineHeight =
    parseFloat(metaStyle?.lineHeight || "") ||
    (parseFloat(metaStyle?.fontSize || "") || 14) * 1.25
  const metaPaddingTop = parseFloat(metaStyle?.paddingTop || "") || 12
  const viewportWidth = Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0)
  const metaHeight = clamp(
    metaPaddingTop + metaLineHeight * 2 + 6,
    viewportWidth <= 700 ? 48 : 50,
    viewportWidth <= 700 ? 66 : 72,
  )

  siteState.galleryLayoutMetrics = {
    gap,
    trackGap,
    metaHeight,
    tileCount: firstSet?.querySelectorAll(".footer-gallery-tile").length || projects.length,
  }
  siteState.galleryLayoutDirty = false
  return siteState.galleryLayoutMetrics
}

function getFooterGalleryLayoutMetrics(gallery) {
  if (!siteState.galleryLayoutMetrics || siteState.galleryLayoutDirty) {
    return readFooterGalleryLayoutMetrics(gallery)
  }
  return siteState.galleryLayoutMetrics
}

function setFooterGalleryStyles(
  reveal = siteState.galleryReveal,
  shift = siteState.galleryShift,
  pocketHeight = siteState.galleryPocketHeight,
) {
  const { gallery, catalog } = siteState.dom
  if (!gallery) return

  const { gap, trackGap, metaHeight, tileCount } = getFooterGalleryLayoutMetrics(gallery)
  const visibleReveal = clamp(reveal, 0, 1)
  const targetPocket = Math.max(0, pocketHeight || 0)
  const headerBottom = Math.max(0, siteState.headerVisualBottom)
  const pocketBottom = Math.max(0, siteState.galleryPocketBottom || 0)
  if (!Number.isFinite(siteState.galleryViewportLeft)) {
    const galleryRect = gallery.getBoundingClientRect()
    siteState.galleryViewportLeft = galleryRect.left
  }
  const viewportWidth = Math.max(
    document.documentElement.clientWidth || 0,
    window.innerWidth || 0,
  )
  const viewportHeight = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0)
  const finalContentBottom = getCatalogContentBottom(catalog, headerBottom)
  const overlapPadding = clamp(viewportHeight * 0.012, 8, 18)
  const overlapSafePocket = Math.max(0, pocketBottom - Math.max(headerBottom, finalContentBottom + overlapPadding))
  const availablePocket = Math.max(0, pocketBottom - headerBottom)
  const visibleCapacity = Math.min(availablePocket, targetPocket, overlapSafePocket)
  const contentHeight = visibleCapacity
  const visiblePocket = visibleReveal > 0.001 ? contentHeight : 0
  const pocketTop = Math.max(headerBottom, pocketBottom - visiblePocket)
  const revealShift = 0
  const mediaHeight = Math.max(0, contentHeight - metaHeight)
  const widthFromPocket = mediaHeight * (viewportWidth <= 700 ? 1.24 : 1.55)
  const minTileCount =
    viewportWidth <= 700
      ? 1.35
      : viewportWidth <= 980
        ? 1.95
        : 2.2
  const maxTileCount =
    viewportWidth <= 700
      ? 2.45
      : viewportWidth <= 980
        ? 3.45
        : 4.55
  const targetTileCount = clamp(
    viewportWidth / Math.max(widthFromPocket + gap, 1),
    minTileCount,
    maxTileCount,
  )
  const rawTileWidth =
    (viewportWidth - gap * Math.max(0, targetTileCount - 1)) / targetTileCount
  const minTileWidth = clamp(
    viewportWidth * (viewportWidth <= 700 ? 0.56 : 0.2),
    viewportWidth <= 700 ? 170 : 240,
    viewportWidth <= 700 ? 300 : 420,
  )
  const maxTileWidth = clamp(
    viewportWidth * (viewportWidth <= 700 ? 0.92 : 0.46),
    viewportWidth <= 700 ? 320 : 360,
    viewportWidth <= 700 ? 620 : 1120,
  )
  const tileWidth = clamp(rawTileWidth, minTileWidth, maxTileWidth)
  const setWidth = tileCount > 0
    ? tileWidth * tileCount + gap * Math.max(0, tileCount - 1)
    : 0
  setElementStyleProperty(gallery, "--gallery-reveal", visibleReveal.toFixed(4))
  setElementStyleProperty(gallery, "--gallery-pocket-height", `${visiblePocket.toFixed(2)}px`)
  setElementStyleProperty(gallery, "--gallery-content-height", `${contentHeight.toFixed(2)}px`)
  setElementStyleProperty(gallery, "--gallery-pocket-top", `${pocketTop.toFixed(2)}px`)
  setElementStyleProperty(gallery, "--gallery-reveal-y", `${revealShift.toFixed(2)}px`)
  setElementStyleProperty(gallery, "--gallery-viewport-left", `${(-siteState.galleryViewportLeft).toFixed(2)}px`)
  setElementStyleProperty(gallery, "--gallery-tile-width", `${tileWidth.toFixed(2)}px`)
  setElementStyleProperty(gallery, "--gallery-set-width", `${setWidth.toFixed(2)}px`)
  setElementStyleProperty(gallery, "--gallery-meta-space", `${metaHeight.toFixed(2)}px`)
  setElementStyleProperty(gallery, "--gallery-opacity", visiblePocket > 1 ? "1" : "0")
  setElementStyleProperty(gallery, "--gallery-enter-x", "0px")
  setElementStyleProperty(gallery, "--gallery-scroll-shift", "0px")
  gallery.dataset.galleryRevealed = visiblePocket > 1 ? "true" : "false"
  setFooterGalleryLoopMetrics(gallery, setWidth, trackGap)
}

function wrapGalleryLoopOffset(offset, distance) {
  if (!Number.isFinite(distance) || distance <= 0) return 0
  return ((offset % distance) + distance) % distance
}

function requestFooterGalleryLoop() {
  if (siteState.galleryLoopFrame) return
  siteState.galleryLoopLastTime = 0
  siteState.galleryLoopFrame = requestAnimationFrame(animateFooterGalleryLoop)
}

function isFooterGalleryMotionReady(gallery) {
  return gallery.dataset.galleryRevealed === "true" && siteState.galleryReveal > 0.98
}

function readFooterGalleryScrollY() {
  const layoutY = window.scrollY || window.pageYOffset || 0
  const visualY = window.visualViewport?.pageTop
  return Number.isFinite(visualY) ? visualY : layoutY
}

function holdFooterGalleryDuringScroll(time = performance.now()) {
  siteState.galleryScrollPauseUntil = Math.max(siteState.galleryScrollPauseUntil, time + 320)
  siteState.galleryHorizontalFrozen = true
}

function isFooterGalleryScrollSettling(time) {
  const scrollY = readFooterGalleryScrollY()
  if (Math.abs(scrollY - siteState.galleryObservedScrollY) > 0.1) {
    siteState.galleryObservedScrollY = scrollY
    holdFooterGalleryDuringScroll(time)
  }

  const settling = time < siteState.galleryScrollPauseUntil
  siteState.galleryHorizontalFrozen = settling
  return settling
}

function clearFooterGalleryAutoscroll() {
  siteState.galleryPointerDirection = 0
  siteState.galleryPointerSpeedRatio = 0
}

function suppressFooterGalleryHoverUntilPointerMove() {
  siteState.galleryHoveredTile = null
  siteState.galleryHoverSuppressed = true
  clearFooterGalleryAutoscroll()
}

function resetFooterGalleryPointer() {
  if (siteState.galleryPointerFrame) cancelAnimationFrame(siteState.galleryPointerFrame)
  siteState.galleryPointerFrame = 0
  siteState.galleryPointerMoved = false
  siteState.galleryPointerX = null
  siteState.galleryPointerY = null
  siteState.galleryHoveredTile = null
  siteState.galleryHoverSuppressed = false
  clearFooterGalleryAutoscroll()
}

function isPointerInsideElement(element) {
  if (!element || !element.isConnected) return false
  const x = siteState.galleryPointerX
  const y = siteState.galleryPointerY
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false

  const rect = element.getBoundingClientRect()
  return (
    rect.width > 1 &&
    rect.height > 1 &&
    x >= rect.left &&
    x <= rect.right &&
    y >= rect.top &&
    y <= rect.bottom
  )
}

function findFooterGalleryTileAtPointer() {
  const x = siteState.galleryPointerX
  const y = siteState.galleryPointerY
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null

  const { gallery, galleryViewport: viewport } = siteState.dom
  if (!gallery || !viewport || !isFooterGalleryMotionReady(gallery)) return null

  const viewportRect = viewport.getBoundingClientRect()
  if (
    viewportRect.width <= 1 ||
    viewportRect.height <= 1 ||
    x < viewportRect.left ||
    x > viewportRect.right ||
    y < viewportRect.top ||
    y > viewportRect.bottom
  ) {
    return null
  }

  const elements = document.elementsFromPoint(x, y)
  for (const element of elements) {
    const tile = element.closest?.(".footer-gallery-tile")
    if (tile && gallery.contains(tile)) return tile
  }

  return null
}

function getFooterGalleryHoveredTile({ requirePointerInside = false, allowPointerHitTest = false } = {}) {
  const tile = siteState.galleryHoveredTile
  if (tile?.isConnected) {
    if (!requirePointerInside || isPointerInsideElement(tile)) return tile
    suppressFooterGalleryHoverUntilPointerMove()
    return null
  } else if (tile) {
    siteState.galleryHoveredTile = null
  }

  if (allowPointerHitTest && !siteState.galleryHoverSuppressed) {
    const pointedTile = findFooterGalleryTileAtPointer()
    siteState.galleryHoveredTile = pointedTile
    return pointedTile
  }

  siteState.galleryHoveredTile = null
  return null
}

function setFooterGalleryHoveredTile(event) {
  if (event.pointerType === "touch") return

  const previousX = siteState.galleryPointerX
  const previousY = siteState.galleryPointerY
  const moved =
    !Number.isFinite(previousX) ||
    !Number.isFinite(previousY) ||
    Math.hypot(event.clientX - previousX, event.clientY - previousY) > 0.5
  if (siteState.galleryHoverSuppressed && !moved) return

  siteState.galleryPointerX = event.clientX
  siteState.galleryPointerY = event.clientY
  siteState.galleryHoveredTile = event.currentTarget
  siteState.galleryHoverSuppressed = false
  clearFooterGalleryAutoscroll()
  requestFooterGalleryLoop()
}

function clearFooterGalleryHoveredTile(event) {
  if (event.currentTarget === siteState.galleryHoveredTile) {
    suppressFooterGalleryHoverUntilPointerMove()
  }
  updateFooterGalleryAutoscrollFromPointer()
}

function updateFooterGalleryAutoscrollFromPointer() {
  const { gallery } = siteState.dom
  const pointerX = siteState.galleryPointerX
  if (!gallery || !isFooterGalleryMotionReady(gallery) || !Number.isFinite(pointerX)) {
    clearFooterGalleryAutoscroll()
    return
  }

  if (getFooterGalleryHoveredTile({ requirePointerInside: true })) {
    clearFooterGalleryAutoscroll()
    requestFooterGalleryLoop()
    return
  }

  const viewportWidth = Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0)
  if (viewportWidth <= 1) {
    clearFooterGalleryAutoscroll()
    return
  }

  const x = clamp(pointerX, 0, viewportWidth)
  const centerX = viewportWidth / 2
  const distanceFromCenter = Math.abs(x - centerX) / (viewportWidth / 2)
  const edgeProgress = clamp((distanceFromCenter - 0.08) / 0.92, 0, 1)

  if (edgeProgress <= 0) {
    clearFooterGalleryAutoscroll()
    return
  }

  siteState.galleryPointerDirection = x < centerX ? 1 : -1
  siteState.galleryPointerSpeedRatio = 0.16 + Math.pow(edgeProgress, 1.35) * 2.55
  requestFooterGalleryLoop()
}

function processFooterGalleryPointerMove() {
  siteState.galleryPointerFrame = 0
  const moved = siteState.galleryPointerMoved
  siteState.galleryPointerMoved = false
  if (moved) {
    siteState.galleryHoverSuppressed = false
    const pointedTile = findFooterGalleryTileAtPointer()
    if (pointedTile) {
      siteState.galleryHoveredTile = pointedTile
      clearFooterGalleryAutoscroll()
      requestFooterGalleryLoop()
      return
    }
    siteState.galleryHoveredTile = null
  }

  updateFooterGalleryAutoscrollFromPointer()
}

function updateFooterGalleryPointer(event) {
  if (event.pointerType === "touch") return

  const previousX = siteState.galleryPointerX
  const previousY = siteState.galleryPointerY
  siteState.galleryPointerMoved ||= !Number.isFinite(previousX) ||
    !Number.isFinite(previousY) ||
    Math.hypot(event.clientX - previousX, event.clientY - previousY) > 0.5
  siteState.galleryPointerX = event.clientX
  siteState.galleryPointerY = event.clientY

  if (siteState.galleryPointerFrame) return
  siteState.galleryPointerFrame = requestAnimationFrame(processFooterGalleryPointerMove)
}

function centerFooterGalleryTile(gallery, tile, elapsed, distance) {
  const { galleryViewport: viewport } = siteState.dom
  if (!viewport || !tile) return false

  const viewportRect = viewport.getBoundingClientRect()
  const tileRect = tile.getBoundingClientRect()
  if (viewportRect.width <= 1 || tileRect.width <= 1) return false

  const viewportCenter = viewportRect.left + viewportRect.width / 2
  const tileCenter = tileRect.left + tileRect.width / 2
  const delta = tileCenter - viewportCenter
  if (Math.abs(delta) < 0.35) return false

  const followSpeed = 8.5
  const amount = 1 - Math.exp(-followSpeed * elapsed)
  siteState.galleryLoopOffset = wrapGalleryLoopOffset(
    siteState.galleryLoopOffset + delta * amount,
    distance,
  )
  setElementStyleProperty(gallery, "--gallery-loop-offset", `${(-siteState.galleryLoopOffset).toFixed(2)}px`)
  return true
}

function handleFooterGalleryHorizontalWheel(event, time = performance.now()) {
  const { gallery } = siteState.dom
  const hoveredTile = getFooterGalleryHoveredTile({
    requirePointerInside: true,
    allowPointerHitTest: false,
  })
  const distance = siteState.galleryLoopDistance
  if (
    !gallery ||
    !hoveredTile ||
    !isFooterGalleryMotionReady(gallery) ||
    !Number.isFinite(distance) ||
    distance <= 0
  ) {
    return false
  }

  const deltaX = Number.isFinite(event.deltaX) ? event.deltaX : 0
  const deltaY = Number.isFinite(event.deltaY) ? event.deltaY : 0
  const usesShiftWheel = event.shiftKey && Math.abs(deltaY) > Math.abs(deltaX)
  const horizontalDelta = usesShiftWheel ? deltaY : deltaX
  const isHorizontal =
    Math.abs(horizontalDelta) > 0.35 &&
    Math.abs(horizontalDelta) >= Math.abs(deltaY) * 0.55
  if (!isHorizontal) return false

  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerWidth : 1
  const pixelDelta = horizontalDelta * unit
  const settleDuration = clamp(220 + Math.abs(pixelDelta) * 0.35, 260, 680)
  siteState.galleryHorizontalInputUntil = Math.max(
    siteState.galleryHorizontalInputUntil,
    time + settleDuration,
  )
  siteState.galleryCenterPauseUntil = Math.max(
    siteState.galleryCenterPauseUntil,
    siteState.galleryHorizontalInputUntil,
  )
  siteState.galleryLoopOffset = wrapGalleryLoopOffset(
    siteState.galleryLoopOffset + pixelDelta,
    distance,
  )
  gallery.style.setProperty("--gallery-loop-offset", `${(-siteState.galleryLoopOffset).toFixed(2)}px`)
  requestFooterGalleryLoop()
  return true
}

function setFooterGalleryLoopMetrics(gallery, setWidthOverride = 0, trackGapOverride = null) {
  const { galleryTrack: track, galleryFirstSet: firstSet } = siteState.dom
  if (!track || !firstSet) return

  const trackGap = Number.isFinite(trackGapOverride)
    ? trackGapOverride
    : getFooterGalleryLayoutMetrics(gallery).trackGap
  const cssSetWidth = Number.isFinite(setWidthOverride) && setWidthOverride > 0
    ? setWidthOverride
    : parseFloat(window.getComputedStyle(gallery).getPropertyValue("--gallery-set-width"))
  const measuredSetWidth = cssSetWidth > 0 ? cssSetWidth : firstSet.getBoundingClientRect().width
  const setWidth =
    Number.isFinite(cssSetWidth) && cssSetWidth > 0
      ? cssSetWidth
      : measuredSetWidth
  if (!Number.isFinite(setWidth) || setWidth <= 0) return

  const distance = setWidth + trackGap
  const viewportWidth = Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0)
  const pxPerSecond = viewportWidth <= 700 ? 38 : viewportWidth <= 1440 ? 48 : 56
  const duration = clamp(distance / pxPerSecond, 42, 120)
  const previousDistance = siteState.galleryLoopDistance

  setElementStyleProperty(gallery, "--gallery-loop-distance", `${distance.toFixed(2)}px`)
  setElementStyleProperty(gallery, "--gallery-loop-x", `${(-distance).toFixed(2)}px`)
  setElementStyleProperty(gallery, "--gallery-loop-duration", `${duration.toFixed(2)}s`)

  if (siteState.galleryHorizontalFrozen) {
    siteState.galleryLoopDistance = distance
    siteState.galleryLoopBaseSpeed = distance / duration
    setElementStyleProperty(gallery, "--gallery-loop-offset", `${(-siteState.galleryLoopOffset).toFixed(2)}px`)
    return
  }

  if (previousDistance > 0 && Math.abs(previousDistance - distance) > 0.5) {
    siteState.galleryLoopOffset = wrapGalleryLoopOffset(
      (siteState.galleryLoopOffset / previousDistance) * distance,
      distance,
    )
  }

  siteState.galleryLoopDistance = distance
  siteState.galleryLoopBaseSpeed = distance / duration
  siteState.galleryLoopOffset = wrapGalleryLoopOffset(siteState.galleryLoopOffset, distance)

  setElementStyleProperty(gallery, "--gallery-loop-offset", `${(-siteState.galleryLoopOffset).toFixed(2)}px`)

  const distanceChanged = previousDistance <= 0 || Math.abs(previousDistance - distance) > 0.5
  if (distanceChanged) updateFooterGalleryAutoscrollFromPointer()

  if (distanceChanged || !siteState.galleryLoopFrame) {
    const canRunHorizontally =
      isFooterGalleryMotionReady(gallery) &&
      (getFooterGalleryHoveredTile() ||
        (siteState.galleryPointerDirection !== 0 &&
          siteState.galleryPointerSpeedRatio > 0))

    if (canRunHorizontally) {
      requestFooterGalleryLoop()
    }
  }
}

function animateFooterGalleryLoop(time) {
  const { gallery } = siteState.dom
  if (!gallery) {
    siteState.galleryLoopFrame = 0
    siteState.galleryLoopLastTime = 0
    return
  }

  const reducedMotion = prefersReducedMotion()
  if (reducedMotion) {
    siteState.galleryLoopBoost = 0
    siteState.galleryLoopOffset = 0
    setElementStyleProperty(gallery, "--gallery-loop-offset", "0px")
    siteState.galleryLoopFrame = 0
    siteState.galleryLoopLastTime = 0
    return
  }

  const distance = siteState.galleryLoopDistance
  const active = isFooterGalleryMotionReady(gallery)
  const direction = siteState.galleryPointerDirection
  const speedRatio = clamp(siteState.galleryPointerSpeedRatio || 0, 0, 2.8)
  const elapsed = siteState.galleryLoopLastTime
    ? Math.min(0.05, (time - siteState.galleryLoopLastTime) / 1000)
    : 1 / 60
  siteState.galleryLoopLastTime = time
  const settling = isFooterGalleryScrollSettling(time)
  const horizontalSettling = time < siteState.galleryHorizontalInputUntil
  const hoveredTile = getFooterGalleryHoveredTile({ requirePointerInside: true })
  if (hoveredTile && siteState.galleryCenterPauseUntil > 0 && time >= siteState.galleryCenterPauseUntil) {
    siteState.galleryCenterPauseUntil = 0
  }
  if (!horizontalSettling && siteState.galleryHorizontalInputUntil > 0) {
    siteState.galleryHorizontalInputUntil = 0
  }
  const centerPaused = !!hoveredTile && (settling || horizontalSettling || time < siteState.galleryCenterPauseUntil)
  const canCenter = !!hoveredTile && !centerPaused
  const canAutoscroll = !hoveredTile && !horizontalSettling && direction !== 0 && speedRatio > 0

  if (
    !Number.isFinite(distance) ||
    distance <= 0 ||
    !active ||
    (!canCenter && !canAutoscroll && !centerPaused && !horizontalSettling)
  ) {
    siteState.galleryLoopFrame = 0
    siteState.galleryLoopLastTime = 0
    return
  }

  if (!settling && !horizontalSettling) {
    if (canCenter) {
      centerFooterGalleryTile(gallery, hoveredTile, elapsed, distance)
    } else if (canAutoscroll) {
      const speed = Math.max(0, siteState.galleryLoopBaseSpeed) * speedRatio
      siteState.galleryLoopOffset = wrapGalleryLoopOffset(
        siteState.galleryLoopOffset + direction * speed * elapsed,
        distance,
      )
      setElementStyleProperty(gallery, "--gallery-loop-offset", `${(-siteState.galleryLoopOffset).toFixed(2)}px`)
    }
  }

  siteState.galleryLoopFrame = requestAnimationFrame(animateFooterGalleryLoop)
}

function applyFooterComposition(frameTime = null) {
  const { about } = siteState.dom
  if (about) {
    const pull = Math.max(0, siteState.aboutPull || 0)
    const reveal = clamp(siteState.galleryReveal || 0, 0, 1)
    // Reveal state is a function of position only. Flipping the clip edge and
    // the shift sign with the scroll direction made a half-revealed block swap
    // which half was visible, and jump up to 36px, on every reversal.
    const shift = (1 - reveal) * 18
    setElementStyleProperty(about, "--about-pull-y", `${pull.toFixed(2)}px`)
    setElementStyleProperty(about, "--about-card-offset-y", `${Math.max(0, siteState.aboutCardOffset || 0).toFixed(2)}px`)
    setElementStyleProperty(about, "--resume-card-offset-y", `${Math.max(0, siteState.resumeCardOffset || 0).toFixed(2)}px`)
    setElementStyleProperty(about, "--about-info-reveal", reveal.toFixed(4))
    setElementStyleProperty(about, "--about-info-shift", `${shift.toFixed(2)}px`)
  }
  if (siteState.previewHeaderSeamCard?.isConnected) {
    // Share the boundary snapshot with the other frame consumers. Without a
    // timestamp the boundary helper has to repeat its DOM measurements for
    // every footer animation tick.
    syncProjectPreviewSeams(readViewportBoundaryContext(frameTime))
  }
  setFooterGalleryStyles(siteState.galleryReveal, siteState.galleryShift, siteState.galleryPocketHeight)
}

function setFooterCompositionTargets(
  reveal,
  pocketBottom,
  pocketHeight,
  aboutPull,
  aboutCardOffset,
  resumeCardOffset,
  immediate = false,
) {
  siteState.galleryTargetReveal = clamp(reveal, 0, 1)
  siteState.galleryTargetPocketBottom = Math.max(0, pocketBottom)
  siteState.galleryTargetPocketHeight = Math.max(0, pocketHeight)
  siteState.aboutTargetPull = Math.max(0, aboutPull)
  siteState.aboutCardTargetOffset = Math.max(0, aboutCardOffset)
  siteState.resumeCardTargetOffset = Math.max(0, resumeCardOffset)

  if (immediate) {
    if (siteState.galleryFrame) cancelAnimationFrame(siteState.galleryFrame)
    siteState.galleryFrame = 0
    siteState.galleryLastFrameTime = 0
    siteState.galleryReveal = siteState.galleryTargetReveal
    siteState.galleryPocketBottom = siteState.galleryTargetPocketBottom
    siteState.galleryPocketHeight = siteState.galleryTargetPocketHeight
    siteState.aboutPull = siteState.aboutTargetPull
    siteState.aboutCardOffset = siteState.aboutCardTargetOffset
    siteState.resumeCardOffset = siteState.resumeCardTargetOffset
    applyFooterComposition(performance.now())
    return
  }

  if (!siteState.galleryFrame) {
    siteState.galleryFrame = requestAnimationFrame(animateFooterGallery)
  }
}

function updateFooterGalleryReveal(options = {}) {
  if (!siteState.hasFooterGallery) return 0

  const { header, catalog, gallery, galleryViewport: viewport, about } = siteState.dom
  if (!header || !catalog || !gallery || !viewport || !about) return 0

  const headerBottom =
    siteState.headerVisualBottom > 0
      ? siteState.headerVisualBottom
      : header.getBoundingClientRect().bottom
  const viewportHeight = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0)
  const viewportWidth = Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0)
  const finalContentBottom = getCatalogContentBottom(catalog, headerBottom)
  const naturalAboutTop = readCachedAboutNaturalTop(about)
  const targetPocketHeight = clamp(
    viewportHeight * (viewportWidth <= 700 ? 0.5 : 0.52),
    viewportWidth <= 700 ? 300 : 380,
    viewportWidth <= 700 ? 580 : 980,
  )
  const pullStartTop = viewportHeight + clamp(viewportHeight * 0.1, 96, 240)
  const pullEndTop = Math.min(
    headerBottom + targetPocketHeight,
    viewportHeight - clamp(viewportHeight * 0.1, 80, 180),
  )
  const pullRange = Math.max(1, pullStartTop - pullEndTop)
  const naturalPullProgress = clamp((pullStartTop - naturalAboutTop) / pullRange, 0, 1)
  const pullProgress = easeOutCubic(naturalPullProgress)
  const desiredAboutTop = pullStartTop + (pullEndTop - pullStartTop) * pullProgress
  const maxAboutPull = Math.max(0, naturalAboutTop - headerBottom - 1)
  const aboutPull =
    pullProgress > 0.001 ? clamp(naturalAboutTop - desiredAboutTop, 0, maxAboutPull) : 0
  const aboutTop = naturalAboutTop - aboutPull
  const remainingLayerTravel = 1 - pullProgress
  const aboutCardOffset = pullProgress > 0.001
    ? clamp(viewportHeight * 0.14, 84, 150) * Math.pow(remainingLayerTravel, 0.72)
    : 0
  const resumeCardOffset = pullProgress > 0.001
    ? clamp(viewportHeight * 0.27, 150, 280) * Math.pow(remainingLayerTravel, 2.25)
    : 0
  const visualAboutTop = aboutTop + aboutCardOffset
  const rawPocketHeight = Math.max(0, visualAboutTop - headerBottom)
  const aboutRuleVisible = visualAboutTop <= window.innerHeight + 1 && visualAboutTop > headerBottom
  const viewportPocketHeight = aboutRuleVisible
    ? Math.min(rawPocketHeight, Math.max(0, window.innerHeight - headerBottom))
    : 0
  const minPocketGap = clamp(window.innerHeight * 0.06, 36, 88)
  const clearBuffer = clamp(viewportHeight * 0.012, 8, 18)
  const clearDistance = clamp(window.innerHeight * 0.08, 58, 140)
  const pocketDistance = clamp(window.innerHeight * 0.18, 140, 300)

  const contentCleared = clamp((headerBottom - clearBuffer - finalContentBottom) / clearDistance, 0, 1)
  const pocketFormed = aboutRuleVisible
    ? clamp((viewportPocketHeight - minPocketGap) / pocketDistance, 0, 1)
    : 0
  const clearanceProgress = easeOutCubic(contentCleared)
  const reveal = easeOutCubic(Math.min(clearanceProgress, pocketFormed))
  const overlapPadding = clearBuffer
  const blockedTop = Math.max(headerBottom, Math.min(visualAboutTop, finalContentBottom + overlapPadding))
  const galleryTopTarget = clamp(
    blockedTop + (headerBottom - blockedTop) * clearanceProgress,
    headerBottom,
    visualAboutTop,
  )
  const availableGalleryHeight = Math.max(0, visualAboutTop - galleryTopTarget)

  if (reveal <= 0.001 || availableGalleryHeight <= 1) {
    siteState.galleryShift = Math.max(siteState.galleryShift, 0)
  }
  const galleryTargetHeight = aboutRuleVisible ? targetPocketHeight : 0
  siteState.galleryLoopBoost = 0
  setFooterCompositionTargets(
    reveal,
    visualAboutTop,
    galleryTargetHeight,
    aboutPull,
    aboutCardOffset,
    resumeCardOffset,
    options.immediate === true,
  )
  return reveal
}

function animateFooterGallery(time) {
  const elapsed = siteState.galleryLastFrameTime
    ? Math.min(0.05, (time - siteState.galleryLastFrameTime) / 1000)
    : 1 / 60
  siteState.galleryLastFrameTime = time

  const followSpeed = 7.5
  const amount = 1 - Math.exp(-followSpeed * elapsed)
  siteState.galleryReveal += (siteState.galleryTargetReveal - siteState.galleryReveal) * amount
  siteState.galleryPocketBottom +=
    (siteState.galleryTargetPocketBottom - siteState.galleryPocketBottom) * amount
  siteState.galleryPocketHeight +=
    (siteState.galleryTargetPocketHeight - siteState.galleryPocketHeight) * amount
  siteState.aboutPull += (siteState.aboutTargetPull - siteState.aboutPull) * amount
  siteState.aboutCardOffset +=
    (siteState.aboutCardTargetOffset - siteState.aboutCardOffset) * amount
  siteState.resumeCardOffset +=
    (siteState.resumeCardTargetOffset - siteState.resumeCardOffset) * amount

  const returnSpeed = 16
  siteState.galleryShift *= Math.exp(-returnSpeed * elapsed)

  const isSettled =
    Math.abs(siteState.galleryTargetReveal - siteState.galleryReveal) < 0.001 &&
    Math.abs(siteState.galleryTargetPocketBottom - siteState.galleryPocketBottom) < 0.2 &&
    Math.abs(siteState.galleryTargetPocketHeight - siteState.galleryPocketHeight) < 0.2 &&
    Math.abs(siteState.aboutTargetPull - siteState.aboutPull) < 0.2 &&
    Math.abs(siteState.aboutCardTargetOffset - siteState.aboutCardOffset) < 0.2 &&
    Math.abs(siteState.resumeCardTargetOffset - siteState.resumeCardOffset) < 0.2 &&
    Math.abs(siteState.galleryShift) < 0.2

  if (isSettled) {
    siteState.galleryReveal = siteState.galleryTargetReveal
    siteState.galleryPocketBottom = siteState.galleryTargetPocketBottom
    siteState.galleryPocketHeight = siteState.galleryTargetPocketHeight
    siteState.aboutPull = siteState.aboutTargetPull
    siteState.aboutCardOffset = siteState.aboutCardTargetOffset
    siteState.resumeCardOffset = siteState.resumeCardTargetOffset
    siteState.galleryShift = 0
    siteState.galleryFrame = 0
    siteState.galleryLastFrameTime = 0
    applyFooterComposition(time)
    return
  }

  applyFooterComposition(time)
  siteState.galleryFrame = requestAnimationFrame(animateFooterGallery)
}

function nudgeFooterGallery() {
  if (!siteState.hasFooterGallery) return

  const { gallery } = siteState.dom
  if (!gallery) return
  if (!footerGalleryWorkActive(gallery)) return

  siteState.galleryObservedScrollY = readFooterGalleryScrollY()
  holdFooterGalleryDuringScroll()
  siteState.galleryLoopBoost = 0
  updateFooterGalleryAutoscrollFromPointer()
  requestLayoutEffectsUpdate({ footer: true, footerImmediate: true })

  if (
    isFooterGalleryMotionReady(gallery) &&
    (getFooterGalleryHoveredTile() ||
      (siteState.galleryPointerDirection !== 0 &&
        siteState.galleryPointerSpeedRatio > 0))
  ) {
    requestFooterGalleryLoop()
  }

  siteState.galleryShift = 0
}

function setupFooterGallery() {
  if (siteState.galleryFrame) cancelAnimationFrame(siteState.galleryFrame)
  if (siteState.galleryLoopFrame) cancelAnimationFrame(siteState.galleryLoopFrame)
  if (siteState.galleryPointerFrame) cancelAnimationFrame(siteState.galleryPointerFrame)
  siteState.galleryFrame = 0
  siteState.galleryPointerFrame = 0
  siteState.galleryPointerMoved = false
  siteState.galleryLastFrameTime = 0
  siteState.galleryLastScrollTime = 0
  siteState.galleryLoopFrame = 0
  siteState.galleryLoopLastTime = 0
  siteState.galleryLoopDistance = 0
  siteState.galleryLoopOffset = 0
  siteState.galleryLoopBaseSpeed = 0
  siteState.galleryLoopBoost = 0
  siteState.galleryHorizontalFrozen = false
  siteState.galleryPointerX = null
  siteState.galleryPointerY = null
  siteState.galleryPointerDirection = 0
  siteState.galleryPointerSpeedRatio = 0
  siteState.galleryHoveredTile = null
  siteState.galleryHoverSuppressed = false
  siteState.galleryCenterPauseUntil = 0
  siteState.galleryHorizontalInputUntil = 0
  siteState.galleryScrollPauseUntil = 0
  siteState.galleryObservedScrollY = readFooterGalleryScrollY()
  siteState.galleryReveal = 0
  siteState.galleryTargetReveal = 0
  siteState.galleryShift = 0
  siteState.galleryPocketHeight = 0
  siteState.galleryTargetPocketHeight = 0
  siteState.galleryPocketBottom = 0
  siteState.galleryTargetPocketBottom = 0
  siteState.aboutPull = 0
  siteState.aboutTargetPull = 0
  siteState.aboutCardOffset = 0
  siteState.aboutCardTargetOffset = 0
  siteState.resumeCardOffset = 0
  siteState.resumeCardTargetOffset = 0
  updateFooterGalleryReveal({ immediate: true })

  const { gallery, galleryTiles } = siteState.dom
  if (!siteState.galleryPointerInitialized) {
    siteState.galleryPointerInitialized = true
    window.addEventListener("pointermove", updateFooterGalleryPointer, { passive: true })
    window.addEventListener("pointerleave", resetFooterGalleryPointer, { passive: true })
    window.addEventListener("pointercancel", resetFooterGalleryPointer, { passive: true })
    window.addEventListener("blur", resetFooterGalleryPointer)
    document.addEventListener(
      "pointerout",
      (event) => {
        if (!event.relatedTarget) resetFooterGalleryPointer()
      },
      { passive: true },
    )
  }

  galleryTiles.forEach((tile) => {
    tile.addEventListener("pointerenter", setFooterGalleryHoveredTile, { passive: true })
    tile.addEventListener("pointerleave", clearFooterGalleryHoveredTile, { passive: true })
    tile.addEventListener("pointercancel", clearFooterGalleryHoveredTile, { passive: true })
  })

  if (gallery) {
    updateFooterGalleryAutoscrollFromPointer()
  }
}

function resetCatalogFilterState() {
  window.clearTimeout(siteState.catalogFilterTimer)
  window.clearTimeout(siteState.catalogFilterEnterTimer)
  if (siteState.catalogHalftoneFrame) cancelAnimationFrame(siteState.catalogHalftoneFrame)
  if (siteState.catalogHalftoneVisibleFrame) cancelAnimationFrame(siteState.catalogHalftoneVisibleFrame)
  siteState.catalogFilterTimer = 0
  siteState.catalogFilterEnterTimer = 0
  siteState.catalogHalftoneFrame = 0
  siteState.catalogHalftoneVisibleFrame = 0
  siteState.halftoneRenderQueue = []
  siteState.halftoneRenderQueued.clear()
  if (siteState.halftoneRenderFrame) cancelAnimationFrame(siteState.halftoneRenderFrame)
  siteState.halftoneRenderFrame = 0
  siteState.catalogHalftoneProgress = 1
  siteState.catalogFilterTarget = null
  siteState.catalogFilterCurrent = null
  siteState.catalogFilterLocked = null
  siteState.catalogFilterPhase = "idle"
  siteState.catalogFilterCycle += 1
  clearCatalogSnowTiming(document.querySelector(".catalog"))
}

function catalogFilterDuration(duration) {
  return prefersReducedMotion() ? 1 : duration
}

function catalogActiveColorConfig() {
  const fallbackConfig = {
    activeColorEnabled:
      document.documentElement.getAttribute("data-red-active-color-snow") !== "false",
    activeColorDurationMs: 660,
    activeColorExitDurationMs: 350,
    activeColorDelayMs: 10,
    activeColorStaggerMs: 26,
    activeColorSettleMs: 110,
    activeColorBreathHoldMs: 220,
    activeColorBreathAmount: 0.56,
    activeColorBreathRate: 0.42,
  }

  return (
    window.__RED_ACTIVE_COLOR_SNOW__?.getConfig?.() ||
    window.__RED_ACTIVE_COLOR_CONFIG__ ||
    fallbackConfig
  )
}

function catalogColorSnowBreathHoldMs(config) {
  const value = Math.max(0, Number(config?.activeColorBreathHoldMs) || 0)
  return catalogFilterDuration(Math.min(520, value))
}

function catalogColorSnowSwapOverlapMs(config) {
  if (prefersReducedMotion()) return 0
  const defaultOverlap = catalogFilterDuration(CATALOG_COLOR_SNOW_SWAP_OVERLAP_MS)
  const breathHold = catalogColorSnowBreathHoldMs(config)
  if (!breathHold) return defaultOverlap
  return Math.min(defaultOverlap, Math.max(48, breathHold * 0.35))
}

function readCatalogSnowDuration(catalog, key) {
  const value = Number(catalog?.dataset?.[key])
  return Number.isFinite(value) && value > 0 ? value : null
}

function clearCatalogSnowTiming(catalog) {
  if (!catalog) return
  delete catalog.dataset.colorSnowExitDurationMs
  delete catalog.dataset.colorSnowEnterDurationMs
  delete catalog.dataset.colorSnowEnterDeferMs
}

function planCatalogExitSnowTiming(catalog) {
  if (!catalog || prefersReducedMotion()) {
    clearCatalogSnowTiming(catalog)
    return
  }

  const config = catalogActiveColorConfig()
  if (!config?.activeColorEnabled) {
    clearCatalogSnowTiming(catalog)
    return
  }

  const base = Math.max(1, Number(config.activeColorExitDurationMs) || 350)
  catalog.dataset.colorSnowExitDurationMs = String(Math.round(
    base +
      catalogFilterDuration(CATALOG_COLOR_SNOW_EXIT_COVER_MS) +
      catalogColorSnowBreathHoldMs(config),
  ))
  delete catalog.dataset.colorSnowEnterDurationMs
  delete catalog.dataset.colorSnowEnterDeferMs
}

function planCatalogEnterSnowTiming(catalog, commitCostMs = 0) {
  if (!catalog || prefersReducedMotion()) {
    clearCatalogSnowTiming(catalog)
    return
  }

  const config = catalogActiveColorConfig()
  if (!config?.activeColorEnabled) {
    clearCatalogSnowTiming(catalog)
    return
  }

  const rebuildCover = Math.min(220, Math.max(0, commitCostMs) * 5)
  const cardCover = Math.min(180, Math.max(0, catalog.querySelectorAll(".project-card").length - 1) * 6)
  const base =
    Math.max(1, Number(config.activeColorDurationMs) || 660) +
    Math.max(0, Number(config.activeColorSettleMs) || 0)

  catalog.dataset.colorSnowEnterDurationMs = String(Math.round(
    base +
      catalogFilterDuration(CATALOG_COLOR_SNOW_ENTER_COVER_MS) +
      catalogColorSnowBreathHoldMs(config) +
      rebuildCover +
      cardCover,
  ))
  catalog.dataset.colorSnowEnterDeferMs = String(Math.round(
    catalogFilterDuration(CATALOG_COLOR_SNOW_ENTER_DEFER_MS) +
      Math.min(120, Math.max(0, commitCostMs) * 2),
  ))
  delete catalog.dataset.colorSnowExitDurationMs
}

function catalogFineSignalSnowDuration(catalog, direction) {
  const fallbackConfig = {
    activeColorExitDurationMs: 350,
    activeColorDelayMs: 10,
    activeColorStaggerMs: 26,
    activeColorBreathHoldMs: 220,
  }
  const config = catalogActiveColorConfig()
  if (!catalog || !config?.activeColorEnabled || prefersReducedMotion()) return 0

  const cards = catalogColorSnowMotionCards(catalog, direction)
  if (!cards.length) return 0

  const override = readCatalogSnowDuration(
    catalog,
    direction === "out"
      ? "colorSnowExitDurationMs"
      : "colorSnowEnterDurationMs",
  )
  const baseDuration = override ?? (
    (
      direction === "out"
        ? Number(config.activeColorExitDurationMs)
        : Number(config.activeColorDurationMs) + Number(config.activeColorSettleMs || 0)
    ) + catalogColorSnowBreathHoldMs(config)
  )
  const startDelay = Number(config.activeColorDelayMs) || 0
  const stagger = Number(config.activeColorStaggerMs) || 0
  const finalDelay = Math.max(0, cards.length - 1) * Math.max(0, stagger)
  const total = Math.max(0, baseDuration || 0) + startDelay + finalDelay
  const fallbackTotal =
    Math.max(0, fallbackConfig.activeColorExitDurationMs) +
    fallbackConfig.activeColorDelayMs +
    Math.max(0, cards.length - 1) * fallbackConfig.activeColorStaggerMs +
    catalogFilterDuration(fallbackConfig.activeColorBreathHoldMs)
  return catalogFilterDuration(Math.max(total, fallbackTotal))
}

function catalogColorSnowMotionCards(catalog, direction) {
  if (!catalog) return []

  const cards = [...catalog.querySelectorAll(".project-card")]
  const candidates = direction === "out"
    ? cards
    : cards.filter((card) => !card.classList.contains("is-filter-muted"))
  return candidates.filter((card) => isNearViewport(card, CATALOG_COLOR_SNOW_VIEWPORT_MARGIN))
}

function catalogColorSnowMotionDelay(catalog, direction, step, maxDelay) {
  const cards = catalogColorSnowMotionCards(catalog, direction)
  return cards.length ? Math.min(Math.max(0, cards.length - 1) * step, maxDelay) : 0
}

function setCatalogCardTimingVars(catalog, property, step = CATALOG_FILTER_STAGGER_MS, maxDelay = 196) {
  const cards = [...catalog.querySelectorAll(".project-card")]
  cards.forEach((card, index) => {
    card.style.setProperty(property, `${Math.min(index * step, maxDelay)}ms`)
  })

  return cards.length ? Math.min((cards.length - 1) * step, maxDelay) : 0
}

function clearCatalogCardTimingVars(catalog) {
  catalog.querySelectorAll(".project-card").forEach((card) => {
    card.style.removeProperty("--project-filter-exit-delay")
    card.style.removeProperty("--project-filter-enter-delay")
  })
}

function updateCatalogFilterDataset(catalog, category) {
  if (category) {
    catalog.dataset.activeFilter = category
  } else {
    delete catalog.dataset.activeFilter
  }
}

function refreshCatalogAfterFilter(catalog) {
  setupMediaDominantBackgrounds(catalog)
  setupHoverEmbeds()
  setupFilteredCatalogRestore(catalog)
  updateVisibleCatalogHalftoneCards(catalog)
  invalidateCatalogContentBottom()
  requestLayoutEffectsUpdate({ rules: true, footer: true })
  if (catalog) {
    const firstRow = catalog.querySelector(".project-row")
    firstRow?.style.setProperty("--project-rule-weight", "1")
  }
}

function stopCatalogHalftoneAnimation() {
  if (siteState.catalogHalftoneFrame) cancelAnimationFrame(siteState.catalogHalftoneFrame)
  siteState.catalogHalftoneFrame = 0
}

function stopCatalogHalftoneVisibleUpdate() {
  if (siteState.catalogHalftoneVisibleFrame) cancelAnimationFrame(siteState.catalogHalftoneVisibleFrame)
  siteState.catalogHalftoneVisibleFrame = 0
}

function scheduleCatalogHalftoneRender(card) {
  if (publicDitherOwnsMutedCards()) return
  if (!card || siteState.halftoneRenderQueued.has(card)) return
  siteState.halftoneRenderQueued.add(card)
  siteState.halftoneRenderQueue.push(card)
  if (siteState.halftoneRenderFrame) return
  siteState.halftoneRenderFrame = requestAnimationFrame(processCatalogHalftoneRenderQueue)
}

function processCatalogHalftoneRenderQueue() {
  siteState.halftoneRenderFrame = 0
  if (publicDitherOwnsMutedCards()) {
    siteState.halftoneRenderQueue.length = 0
    siteState.halftoneRenderQueued.clear()
    return
  }
  const start = performance.now()
  const colors = readCatalogHalftoneColors()
  let processed = 0

  while (siteState.halftoneRenderQueue.length) {
    if (processed > 0 && performance.now() - start >= HALFTONE_RENDER_FRAME_BUDGET_MS) break
    const card = siteState.halftoneRenderQueue.shift()
    siteState.halftoneRenderQueued.delete(card)
    processed += 1

    if (!card?.isConnected || !card.classList.contains("is-filter-muted")) continue
    if (
      siteState.halftoneObserver &&
      siteState.halftoneObserverReady &&
      !siteState.halftoneNearCards.has(card)
    ) {
      continue
    }
    drawProjectHalftone(card, siteState.catalogHalftoneProgress, colors)
  }

  if (siteState.halftoneRenderQueue.length) {
    siteState.halftoneRenderFrame = requestAnimationFrame(processCatalogHalftoneRenderQueue)
  }
}

function readCatalogHalftoneColors() {
  const root = document.documentElement
  const style = window.getComputedStyle(root)
  const paperColor = style.getPropertyValue("--paper").trim() || "#f8f7f5"
  const inkColor = style.getPropertyValue("--ink").trim() || "rgb(69, 69, 69)"
  const key = `${paperColor}|${inkColor}`
  if (siteState.halftoneColors && siteState.halftoneColorsKey === key) {
    return siteState.halftoneColors
  }

  siteState.halftoneColorsKey = key
  siteState.halftoneColors = { paperColor, inkColor }
  return siteState.halftoneColors
}

function disconnectCatalogHalftoneObservers() {
  siteState.halftoneObserver?.disconnect()
  siteState.halftoneResizeObserver?.disconnect()
  siteState.halftoneObserver = null
  siteState.halftoneResizeObserver = null
  siteState.halftoneObserverReady = false
  siteState.halftoneNearCards.clear()
}

function publicDitherOwnsMutedCards() {
  const mode = document.documentElement.getAttribute("data-red-published-dither")
  return Boolean(mode && mode !== "native")
}

function stopLegacyCatalogHalftoneWork() {
  stopCatalogHalftoneAnimation()
  stopCatalogHalftoneVisibleUpdate()
  if (siteState.halftoneRenderFrame) cancelAnimationFrame(siteState.halftoneRenderFrame)
  siteState.halftoneRenderFrame = 0
  siteState.halftoneRenderQueue.length = 0
  siteState.halftoneRenderQueued.clear()
  disconnectCatalogHalftoneObservers()
  siteState.halftoneObserverReady = true
}

function setupCatalogHalftoneObservers(catalog = siteState.dom.catalog) {
  if (!catalog) return
  if (publicDitherOwnsMutedCards()) {
    stopLegacyCatalogHalftoneWork()
    return
  }

  const mutedCards = siteState.dom.catalog === catalog
    ? siteState.dom.mutedCards
    : [...catalog.querySelectorAll(".project-card.is-filter-muted")]
  if (!mutedCards.length) {
    siteState.halftoneObserverReady = true
    return
  }

  if ("IntersectionObserver" in window) {
    siteState.halftoneObserver = new IntersectionObserver(
      (entries) => {
        siteState.halftoneObserverReady = true
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            siteState.halftoneNearCards.add(entry.target)
          } else {
            siteState.halftoneNearCards.delete(entry.target)
          }
        })
        requestVisibleCatalogHalftones()
      },
      { root: null, rootMargin: `${HALFTONE_RENDER_MARGIN}px 0px`, threshold: 0 },
    )
  }

  if ("ResizeObserver" in window) {
    siteState.halftoneResizeObserver = new ResizeObserver((entries) => {
      entries.forEach((entry) => {
        const media = entry.target
        const card = media.closest(".project-card")
        if (!card) return

        const cssWidth = Math.max(1, Math.round(entry.contentRect.width))
        const cssHeight = Math.max(1, Math.round(entry.contentRect.height))
        const previous = card.__projectHalftoneGeometry
        if (previous?.cssWidth === cssWidth && previous?.cssHeight === cssHeight) return

        card.__projectHalftoneGeometry = { cssWidth, cssHeight }
        card.__projectHalftoneRenderKey = null
        const image = card.querySelector(".project-media img")
        if (image) image.__projectHalftoneSourceDescriptor = null
        if (card.closest(".catalog")?.dataset.activeFilter) {
          requestVisibleCatalogHalftones()
        }
      })
    })
  }

  mutedCards.forEach((card) => {
    siteState.halftoneObserver?.observe(card)
    const media = card.querySelector(".project-media")
    if (media) siteState.halftoneResizeObserver?.observe(media)
  })

  if (!siteState.halftoneObserver) {
    siteState.halftoneObserverReady = true
  }
}

function invalidateCatalogHalftoneGeometry(catalog = siteState.dom.catalog) {
  if (!catalog) return
  const cards = siteState.dom.catalog === catalog
    ? siteState.dom.mutedCards
    : [...catalog.querySelectorAll(".project-card.is-filter-muted")]
  cards.forEach((card) => {
    card.__projectHalftoneGeometry = null
    card.__projectHalftoneRenderKey = null
    const image = card.querySelector(".project-media img")
    if (image) image.__projectHalftoneSourceDescriptor = null
  })
}

function isNearViewport(element, margin = HALFTONE_RENDER_MARGIN) {
  if (!element || !element.isConnected) return false

  const rect = element.getBoundingClientRect()
  const viewportHeight = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0)
  const viewportWidth = Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0)
  return (
    rect.bottom >= -margin &&
    rect.top <= viewportHeight + margin &&
    rect.right >= -margin &&
    rect.left <= viewportWidth + margin
  )
}

function catalogVisibleDitherIncompleteCount(catalog) {
  if (!catalog?.dataset.activeFilter || !publicDitherOwnsMutedCards()) return 0

  return [...catalog.querySelectorAll(".project-card.is-filter-muted")]
    .filter((card) => isNearViewport(card, CATALOG_COLOR_SNOW_VIEWPORT_MARGIN))
    .filter((card) => {
      const media = card.querySelector(".project-media")
      const canvas = media?.querySelector('.dither-preview-canvas[data-active="true"]')
      return (
        card.hasAttribute("data-dither-pending") ||
        card.hasAttribute("data-dither-category-enter-reveal") ||
        media?.getAttribute("data-dither-ready") !== "true" ||
        !canvas ||
        canvas.width <= 1 ||
        canvas.height <= 1
      )
    })
    .length
}

function settleCatalogFilterEnter(catalog, cycle, usesLegacyHalftone, motionEnterDelay) {
  if (cycle !== siteState.catalogFilterCycle) return
  if (!catalog.isConnected || catalog.dataset.filterPhase !== "entering") return

  catalog.dataset.filterPhase = "settling"
  if (usesLegacyHalftone) catalog.dataset.halftonePhase = "waiting"
  else delete catalog.dataset.halftonePhase
  requestLayoutEffectsUpdate({ rules: siteState.hasProjectRuleTargets })

  if (!usesLegacyHalftone) return
  window.setTimeout(() => {
    if (cycle !== siteState.catalogFilterCycle) return
    if (!catalog.isConnected || catalog.dataset.filterPhase !== "settling") return
    catalog.dataset.halftonePhase = "printing"
    animateCatalogHalftoneDots(catalog, cycle, {
      duration: CATALOG_HALFTONE_DRAW_MS,
    })
  }, catalogFilterDuration(CATALOG_FILTER_ENTER_MS + motionEnterDelay + CATALOG_HALFTONE_DELAY_MS))
}

function waitForCatalogEnterDitherReady(
  catalog,
  cycle,
  usesLegacyHalftone,
  motionEnterDelay,
  startedAt = performance.now(),
) {
  if (cycle !== siteState.catalogFilterCycle) return
  if (!catalog?.isConnected || catalog.dataset.filterPhase !== "entering") return

  const elapsed = performance.now() - startedAt
  const ready =
    usesLegacyHalftone ||
    catalogVisibleDitherIncompleteCount(catalog) <= 0 ||
    elapsed >= catalogFilterDuration(CATALOG_ENTER_DITHER_READY_MAX_WAIT_MS)

  if (ready) {
    requestAnimationFrame(() => {
      settleCatalogFilterEnter(catalog, cycle, usesLegacyHalftone, motionEnterDelay)
    })
    return
  }

  requestAnimationFrame(() => {
    waitForCatalogEnterDitherReady(
      catalog,
      cycle,
      usesLegacyHalftone,
      motionEnterDelay,
      startedAt,
    )
  })
}

function updateVisibleCatalogHalftoneCards(catalog = siteState.dom.catalog) {
  if (publicDitherOwnsMutedCards()) {
    siteState.visibleHalftoneCards = []
    return siteState.visibleHalftoneCards
  }

  if (!catalog || !catalog.dataset.activeFilter) {
    siteState.visibleHalftoneCards = []
    return siteState.visibleHalftoneCards
  }

  const cards = siteState.dom.catalog === catalog
    ? siteState.dom.mutedCards
    : [...catalog.querySelectorAll(".project-card.is-filter-muted")]

  if (siteState.dom.catalog === catalog && siteState.halftoneObserver && siteState.halftoneObserverReady) {
    siteState.visibleHalftoneCards = [...siteState.halftoneNearCards].filter(
      (card) => card.isConnected && card.closest(".catalog") === catalog && card.classList.contains("is-filter-muted"),
    )
  } else {
    siteState.visibleHalftoneCards = cards.filter((card) => isNearViewport(card))
  }
  return siteState.visibleHalftoneCards
}

function parseObjectPositionRatio(value) {
  const parts = String(value || "50% 50%").trim().split(/\s+/).filter(Boolean)
  let x = 0.5
  let y = 0.5

  const assign = (part, axis) => {
    const token = part.toLowerCase()
    if (token === "left") {
      x = 0
      return
    }
    if (token === "right") {
      x = 1
      return
    }
    if (token === "top") {
      y = 0
      return
    }
    if (token === "bottom") {
      y = 1
      return
    }
    if (token === "center") {
      if (axis === "y") y = 0.5
      else x = 0.5
      return
    }
    if (token.endsWith("%")) {
      const ratio = clamp(parseFloat(token) / 100, 0, 1)
      if (Number.isFinite(ratio)) {
        if (axis === "y") y = ratio
        else x = ratio
      }
    }
  }

  if (parts.length === 1) {
    assign(parts[0], "x")
    return { x, y }
  }

  const firstIsVertical = parts[0] === "top" || parts[0] === "bottom"
  assign(parts[0], firstIsVertical ? "y" : "x")
  assign(parts[1], firstIsVertical ? "x" : "y")
  return { x, y }
}

function readImageDisplayScale(style) {
  if (!style) return 1
  const raw =
    typeof style.getPropertyValue === "function"
      ? style.getPropertyValue("--image-scale")
      : style.imageScale
  const scale = Number.parseFloat(String(raw ?? "").trim())
  return Number.isFinite(scale) && scale > 0 ? scale : 1
}

function getHalftoneImageRect(img, cssWidth, cssHeight, styleOverride = null) {
  if (!img.naturalWidth || !img.naturalHeight) return null

  const computed = styleOverride || window.getComputedStyle(img)
  const fit = computed.objectFit || "fill"
  const imageWidth = img.naturalWidth
  const imageHeight = img.naturalHeight
  let width = cssWidth
  let height = cssHeight

  if (fit === "cover" || fit === "contain" || fit === "scale-down") {
    const coverScale = Math.max(cssWidth / imageWidth, cssHeight / imageHeight)
    const containScale = Math.min(cssWidth / imageWidth, cssHeight / imageHeight)
    const scale =
      fit === "cover"
        ? coverScale
        : fit === "scale-down"
          ? Math.min(1, containScale)
          : containScale
    width = imageWidth * scale
    height = imageHeight * scale
  } else if (fit === "none") {
    width = imageWidth
    height = imageHeight
  }

  const displayScale = readImageDisplayScale(computed)
  if (displayScale !== 1) {
    width *= displayScale
    height *= displayScale
  }

  const position = parseObjectPositionRatio(computed.objectPosition)
  return {
    x: (cssWidth - width) * position.x,
    y: (cssHeight - height) * position.y,
    width,
    height,
  }
}

function ensureProjectHalftoneSource(img, cssWidth, cssHeight, paperColor) {
  const cols = HALFTONE_LOGICAL_COLUMNS
  const rows = Math.max(1, Math.round(cols * cssHeight / Math.max(1, cssWidth)))
  const descriptorBase = [
    img.currentSrc || img.src || img.getAttribute("src") || "",
    img.naturalWidth,
    img.naturalHeight,
    cols,
    rows,
    paperColor,
  ].join("|")
  let descriptor = img.__projectHalftoneSourceDescriptor
  if (descriptor?.base !== descriptorBase) {
    const computed = window.getComputedStyle(img)
    descriptor = {
      base: descriptorBase,
      objectFit: computed.objectFit,
      objectPosition: computed.objectPosition,
      imageScale: computed.getPropertyValue("--image-scale").trim() || "1",
    }
    descriptor.key = [
      descriptorBase,
      descriptor.objectFit,
      descriptor.objectPosition,
      descriptor.imageScale,
    ].join("|")
    img.__projectHalftoneSourceDescriptor = descriptor
  }

  const sampleKey = descriptor.key

  const cached = siteState.halftoneSourceCache.get(sampleKey)
  if (cached) {
    return cached
  }

  const imageRect = getHalftoneImageRect(img, cols, rows, descriptor)
  if (!imageRect) return null

  const sampleCanvas = document.createElement("canvas")
  sampleCanvas.width = cols
  sampleCanvas.height = rows
  const sampleContext = sampleCanvas.getContext("2d", { willReadFrequently: true })
  if (!sampleContext) return null

  sampleContext.fillStyle = paperColor
  sampleContext.fillRect(0, 0, cols, rows)

  try {
    sampleContext.drawImage(
      img,
      imageRect.x,
      imageRect.y,
      imageRect.width,
      imageRect.height,
    )

    const data = sampleContext.getImageData(0, 0, cols, rows).data
    const dots = new Float32Array(cols * rows * 3)
    let dotCount = 0
    for (let index = 0; index < cols * rows; index += 1) {
      const sourceIndex = index * 4
      const red = data[sourceIndex]
      const green = data[sourceIndex + 1]
      const blue = data[sourceIndex + 2]
      const luminance = (red * 0.2126 + green * 0.7152 + blue * 0.0722) / 255
      const ink = clamp((1 - luminance) * 1.18 - 0.025, 0, 1)
      const radius = Math.sqrt(ink) * 0.54
      if (radius < 0.08) continue

      const col = index % cols
      const row = Math.floor(index / cols)
      dots[dotCount] = col + 0.5
      dots[dotCount + 1] = row + 0.5
      dots[dotCount + 2] = radius
      dotCount += 3
    }

    const sample = {
      key: sampleKey,
      cols,
      rows,
      dots: dots.subarray(0, dotCount),
    }

    siteState.halftoneSourceCache.set(sampleKey, sample)
    while (siteState.halftoneSourceCache.size > HALFTONE_SOURCE_CACHE_LIMIT) {
      const oldestKey = siteState.halftoneSourceCache.keys().next().value
      siteState.halftoneSourceCache.delete(oldestKey)
    }
    return sample
  } catch (error) {
    return null
  }
}

function getProjectHalftoneGeometry(card, media) {
  const cached = card.__projectHalftoneGeometry
  let cssWidth = cached?.cssWidth
  let cssHeight = cached?.cssHeight

  if (!cssWidth || !cssHeight) {
    const rect = media.getBoundingClientRect()
    cssWidth = Math.max(1, Math.round(rect.width))
    cssHeight = Math.max(1, Math.round(rect.height))
  }

  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
  const targetWidth = Math.max(1, Math.round(cssWidth * pixelRatio))
  const targetHeight = Math.max(1, Math.round(cssHeight * pixelRatio))
  const sizeKey = `${cssWidth}x${cssHeight}|${pixelRatio}`
  if (cached?.sizeKey === sizeKey) return cached

  const geometry = {
    cssWidth,
    cssHeight,
    pixelRatio,
    targetWidth,
    targetHeight,
    sizeKey,
  }
  card.__projectHalftoneGeometry = geometry
  return geometry
}

function bindHalftoneImageLoad(img) {
  if (img.__projectHalftoneLoadBound) return
  img.__projectHalftoneLoadBound = true
  img.addEventListener(
    "load",
    () => {
      img.__projectHalftoneLoadBound = false
      const catalog = img.closest(".catalog")
      if (catalog) invalidateCatalogContentBottom()
      if (catalog?.dataset.activeFilter) {
        requestVisibleCatalogHalftones()
        requestLayoutEffectsUpdate({ footer: true, rules: true })
      }
    },
    { once: true },
  )
}

function drawProjectHalftone(card, progress, colors = readCatalogHalftoneColors()) {
  const canvas = card.querySelector(".project-halftone")
  const media = card.querySelector(".project-media")
  const img = media?.querySelector("img")
  if (!canvas || !media) return false

  const geometry = getProjectHalftoneGeometry(card, media)
  const { cssWidth, cssHeight, pixelRatio, targetWidth, targetHeight, sizeKey } = geometry

  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth
    canvas.height = targetHeight
    canvas.__projectHalftoneRenderKey = null
  }

  const context = canvas.__projectHalftoneContext || canvas.getContext("2d")
  if (!context) return false
  canvas.__projectHalftoneContext = context

  const { paperColor, inkColor } = colors
  const paintPaper = () => {
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    context.clearRect(0, 0, cssWidth, cssHeight)
  }

  if (!img || !img.complete || !img.naturalWidth) {
    paintPaper()
    if (img) bindHalftoneImageLoad(img)
    return false
  }

  const sample = ensureProjectHalftoneSource(img, cssWidth, cssHeight, paperColor)
  if (!sample) return false

  const dotProgress = clamp(progress, 0, 1)
  const progressKey = Math.round(dotProgress * HALFTONE_PROGRESS_STEPS)
  const renderKey = `${sample.key}|${inkColor}|${sizeKey}|${progressKey}`
  if (canvas.__projectHalftoneRenderKey === renderKey) return true
  canvas.__projectHalftoneRenderKey = renderKey

  paintPaper()
  if (dotProgress <= 0.001) return true

  context.fillStyle = inkColor
  const scaleX = cssWidth / sample.cols
  const scaleY = cssHeight / sample.rows
  const radiusScale = Math.min(scaleX, scaleY)
  let hasDots = false
  context.beginPath()

  for (let index = 0; index < sample.dots.length; index += 3) {
    const x = sample.dots[index] * scaleX
    const y = sample.dots[index + 1] * scaleY
    const radius = sample.dots[index + 2] * radiusScale * dotProgress
    if (radius < 0.08) continue

    context.moveTo(x + radius, y)
    context.arc(x, y, radius, 0, Math.PI * 2)
    hasDots = true
  }

  if (hasDots) context.fill()
  return true
}

function renderCatalogHalftones(catalog, progress = siteState.catalogHalftoneProgress, options = {}) {
  if (publicDitherOwnsMutedCards()) return
  if (!catalog) return
  siteState.catalogHalftoneProgress = clamp(progress, 0, 1)
  const visibleOnly = options.visibleOnly !== false
  const cards = visibleOnly
    ? (siteState.dom.catalog === catalog
        ? siteState.visibleHalftoneCards
        : updateVisibleCatalogHalftoneCards(catalog))
    : (siteState.dom.catalog === catalog
        ? siteState.dom.mutedCards
        : [...catalog.querySelectorAll(".project-card.is-filter-muted")])
  cards.forEach(scheduleCatalogHalftoneRender)
}

function requestVisibleCatalogHalftones() {
  if (publicDitherOwnsMutedCards()) return
  const { catalog, mutedCards } = siteState.dom
  if (!catalog?.dataset.activeFilter || !mutedCards.length) return
  if (siteState.catalogHalftoneVisibleFrame) return

  siteState.catalogHalftoneVisibleFrame = requestAnimationFrame(() => {
    siteState.catalogHalftoneVisibleFrame = 0
    updateVisibleCatalogHalftoneCards(catalog)
    renderCatalogHalftones(catalog, siteState.catalogHalftoneProgress, { visibleOnly: true })
  })
}

function clearCatalogHalftoneInline(catalog) {
  stopCatalogHalftoneAnimation()
  stopCatalogHalftoneVisibleUpdate()
  if (publicDitherOwnsMutedCards()) return
  renderCatalogHalftones(catalog, 1)
}

function primeCatalogHalftoneDots(catalog, progress = 0) {
  stopCatalogHalftoneAnimation()
  stopCatalogHalftoneVisibleUpdate()
  if (publicDitherOwnsMutedCards()) return
  renderCatalogHalftones(catalog, progress)
}

function animateCatalogHalftoneDots(catalog, cycle, options = {}) {
  stopCatalogHalftoneAnimation()
  if (publicDitherOwnsMutedCards()) return

  if (!catalog.querySelector(".project-card.is-filter-muted")) return

  const duration = catalogFilterDuration(options.duration || CATALOG_HALFTONE_DRAW_MS)
  const delay = catalogFilterDuration(options.delay || 0)
  const start = performance.now()

  const animate = (time) => {
    if (cycle !== siteState.catalogFilterCycle) {
      siteState.catalogHalftoneFrame = 0
      return
    }

    const elapsed = time - start
    const progress = elapsed < delay ? 0 : clamp((elapsed - delay) / duration, 0, 1)
    renderCatalogHalftones(catalog, smoothstep(progress))

    if (progress >= 1) {
      renderCatalogHalftones(catalog, 1)
      siteState.catalogHalftoneFrame = 0
      return
    }

    siteState.catalogHalftoneFrame = requestAnimationFrame(animate)
  }

  siteState.catalogHalftoneFrame = requestAnimationFrame(animate)
}

function scrollToCatalogFilterTop() {
  if (!document.querySelector(".catalog")) return
  const currentY = window.scrollY || window.pageYOffset || 0
  if (currentY <= 2) return

  window.scrollTo({
    top: 0,
    behavior: catalogFilterDuration(240) <= 1 ? "auto" : "smooth",
  })
}

function scrollToPageSection(hash, options = {}) {
  const target = document.getElementById(hash)
  if (!target) return false

  const top = sectionScrollTop(hash)
  if (top === null) return false

  if (options.immediate || prefersReducedMotion()) {
    cancelSectionScroll({ suppressMagnet: SECTION_SCROLL_MAGNET_SUPPRESS_MS })
    setPageScrollTop(top)
    syncScrollDrivenVisuals({ publishMoving: false })
    publishHeaderMotionState(false)
    return true
  }

  const startY = window.scrollY || window.pageYOffset || 0
  const distance = top - startY
  const duration = Number.isFinite(options.duration)
    ? Math.max(1, options.duration)
    : sectionScrollDuration(distance)
  if (Math.abs(distance) <= 1.5 || duration <= 1) {
    cancelSectionScroll({ suppressMagnet: SECTION_SCROLL_MAGNET_SUPPRESS_MS })
    setPageScrollTop(top)
    syncScrollDrivenVisuals({ publishMoving: false })
    publishHeaderMotionState(false)
    return true
  }

  cancelSectionScroll()
  const token = siteState.sectionScrollToken + 1
  siteState.sectionScrollToken = token
  const startedAt = performance.now()
  let targetY = top
  const previousBehavior = document.documentElement.style.scrollBehavior
  siteState.sectionScrollPreviousBehavior = previousBehavior
  document.documentElement.style.scrollBehavior = "auto"
  document.documentElement.dataset.sectionScroll = "moving"
  window.__RED_SCROLL_MAGNET__?.cancel?.({ suppress: duration + SECTION_SCROLL_MAGNET_SUPPRESS_MS })

  const cancelByInput = () => {
    if (performance.now() - startedAt < SECTION_SCROLL_INPUT_GRACE_MS) return
    cancelSectionScroll({ sync: true, suppressMagnet: SECTION_SCROLL_MAGNET_SUPPRESS_MS })
  }
  window.addEventListener("wheel", cancelByInput, { passive: true, capture: true })
  window.addEventListener("touchstart", cancelByInput, { passive: true, capture: true })
  window.addEventListener("keydown", cancelByInput, { passive: true, capture: true })
  siteState.sectionScrollCleanup = () => {
    window.removeEventListener("wheel", cancelByInput, { capture: true })
    window.removeEventListener("touchstart", cancelByInput, { capture: true })
    window.removeEventListener("keydown", cancelByInput, { capture: true })
  }

  publishHeaderMotionState(true)
  const finish = () => {
    if (token !== siteState.sectionScrollToken) return
    siteState.sectionScrollFrame = 0
    const finalTop = sectionScrollTop(hash) ?? targetY
    window.scrollTo({ top: clamp(finalTop, 0, pageMaxScrollY()), left: 0, behavior: "auto" })
    cleanupSectionScrollEnvironment()
    syncScrollDrivenVisuals({ publishMoving: false })
    publishHeaderMotionState(false)
    window.__RED_SCROLL_MAGNET__?.cancel?.({ suppress: SECTION_SCROLL_MAGNET_SUPPRESS_MS })
  }

  // It runs on painted frames: after a stall, or with the tab hidden for a
  // while, it goes on from where it is. Jumping to its end it would measure the
  // section on a page whose header has not folded yet, and stop short of it.
  let clock = startedAt
  let late = 0
  const frame = (time) => {
    if (token !== siteState.sectionScrollToken) return
    late += Math.max(0, time - clock - 100)
    clock = time
    const raw = clamp((time - startedAt - late) / duration, 0, 1)
    const nextTarget = sectionScrollTop(hash)
    if (nextTarget !== null) {
      targetY += (nextTarget - targetY) * 0.36
    }

    const eased = smoothstep(raw)
    const nextY = clamp(startY + (targetY - startY) * eased, 0, pageMaxScrollY())
    window.scrollTo({ top: nextY, left: 0, behavior: "auto" })
    syncScrollDrivenVisuals({ publishMoving: true })

    if (raw >= 1) {
      finish()
      return
    }

    siteState.sectionScrollFrame = requestAnimationFrame(frame)
  }

  siteState.sectionScrollFrame = requestAnimationFrame(frame)
  return true
}

function updatePageHash(hash) {
  const nextUrl = `${window.location.pathname}${window.location.search}${hash ? `#${hash}` : ""}`
  window.history.replaceState(null, "", nextUrl)
}

function scheduleScrollToPageSection(hash, options = {}) {
  const delay = Number.isFinite(options.delay) ? options.delay : 0
  const attempts = options.immediate ? Math.max(1, options.attempts || 2) : 1
  let count = 0
  clearSectionScrollTimers()

  const run = () => {
    siteState.sectionScrollTimers.delete(timer)
    const scroll = () => scrollToPageSection(hash, options)
    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(scroll)
    } else {
      scroll()
    }

    count += 1
    if (count < attempts) {
      timer = window.setTimeout(run, catalogFilterDuration(180))
      siteState.sectionScrollTimers.add(timer)
    }
  }

  let timer = window.setTimeout(run, delay)
  siteState.sectionScrollTimers.add(timer)
}

function replaceCatalogFilterImmediately(category) {
  clearProjectPreviewExitGhosts()
  // Rebuilding the rows would detach an open drawer without closing it,
  // leaking the header lock and its body-level rule.
  if (activeProjectDetailDrawer()) closeProjectDetailDrawer({ immediate: true, refresh: false })
  const catalog = document.querySelector(".catalog")
  if (!catalog) return

  const normalizedCategory = normalizeCatalogFilter(category)
  window.clearTimeout(siteState.catalogFilterTimer)
  window.clearTimeout(siteState.catalogFilterEnterTimer)
  siteState.catalogFilterTimer = 0
  siteState.catalogFilterEnterTimer = 0
  siteState.catalogFilterTarget = normalizedCategory
  siteState.catalogFilterCurrent = normalizedCategory
  siteState.catalogFilterPhase = "idle"
  siteState.catalogFilterCycle += 1
  clearProjectPreviewFilterState(catalog, { restoreFilter: false, refresh: false })
  delete catalog.dataset.projectPreview
  reconcileCatalogRows(catalog, normalizedCategory)
  refreshDomCache()
  delete catalog.dataset.filterPhase
  delete catalog.dataset.halftonePhase
  clearCatalogSnowTiming(catalog)
  catalog.style.removeProperty("--catalog-filter-min-height")
  clearCatalogCardTimingVars(catalog)
  clearCatalogHalftoneInline(catalog)
  updateCatalogFilterDataset(catalog, normalizedCategory)
  refreshCatalogAfterFilter(catalog)
}

// Reconcile catalog rows by project identity so filtering moves existing card
// nodes instead of replacing their images, canvases, and motion state.
function reconcileCatalogRows(catalog, category = null) {
  if (!catalog) return
  // Each card taken out of a row above the window makes that row shorter for a
  // moment, and scroll anchoring answers by pulling the page up with it: where
  // the page stands is asked before the first one goes.
  const scrollTop = window.scrollY || window.pageYOffset || 0
  const { overflowAnchor } = document.documentElement.style
  document.documentElement.style.overflowAnchor = "none"
  const existingByIndex = new Map(
    [...catalog.querySelectorAll(":scope > .project-row [data-project-card]")]
      .map((card) => [card.dataset.index, card]),
  )
  const template = document.createElement("template")
  template.innerHTML = catalogRowsMarkup(category)
  const fragment = template.content
  for (const card of fragment.querySelectorAll("[data-project-card]")) {
    const existing = existingByIndex.get(card.dataset.index)
    if (!existing) continue
    // Keep the live card subtree (especially its single image owner), while
    // applying the new filter state and responsive attributes.
    for (const name of ["class", "data-card-side", "data-section", "data-media-bg-mode", "aria-label", "style", "data-filter-muted"]) {
      if (card.hasAttribute(name)) existing.setAttribute(name, card.getAttribute(name))
      else existing.removeAttribute(name)
    }
    existing.toggleAttribute("data-filter-muted", card.hasAttribute("data-filter-muted"))
    existing.classList.toggle("is-filter-muted", card.classList.contains("is-filter-muted"))
    const desiredCanvas = card.querySelector(".project-halftone")
    const liveCanvas = existing.querySelector(".project-halftone, .project-halftone-bypassed")
    if (desiredCanvas && !liveCanvas) existing.querySelector(".project-media")?.appendChild(document.createElement("canvas"))?.classList.add("project-halftone")
    if (!desiredCanvas) liveCanvas?.remove()
    card.replaceWith(existing)
  }
  catalog.replaceChildren(fragment)
  if (Math.abs((window.scrollY || window.pageYOffset || 0) - scrollTop) > 0.5) setPageScrollTop(Math.min(scrollTop, pageMaxScrollY()))
  document.documentElement.style.overflowAnchor = overflowAnchor
}

function commitCatalogFilterTransition(cycle) {
  if (cycle !== siteState.catalogFilterCycle) return

  const catalog = document.querySelector(".catalog")
  if (!catalog) {
    resetCatalogFilterState()
    return
  }

  const category = siteState.catalogFilterTarget
  const commitStarted = performance.now()
  clearProjectPreviewFilterState(catalog, { restoreFilter: false, refresh: false })
  delete catalog.dataset.projectPreview
  const usesLegacyHalftone = !publicDitherOwnsMutedCards()
  catalog.dataset.filterPhase = "entering"
  if (usesLegacyHalftone) catalog.dataset.halftonePhase = "primed"
  else delete catalog.dataset.halftonePhase
  reconcileCatalogRows(catalog, category)
  refreshDomCache()
  siteState.catalogFilterCurrent = category
  siteState.catalogFilterPhase = "entering"
  updateCatalogFilterDataset(catalog, category)
  requestMutedCategoryEnterReveal(catalog)
  if (usesLegacyHalftone) primeCatalogHalftoneDots(catalog)
  setCatalogCardTimingVars(
    catalog,
    "--project-filter-enter-delay",
    CATALOG_FILTER_STAGGER_MS,
    224,
  )
  const motionEnterDelay = catalogColorSnowMotionDelay(
    catalog,
    "in",
    CATALOG_FILTER_STAGGER_MS,
    224,
  )
  refreshCatalogAfterFilter(catalog)
  planCatalogEnterSnowTiming(catalog, performance.now() - commitStarted)

  catalog.getBoundingClientRect()
  window.setTimeout(() => requestAnimationFrame(() => {
    if (cycle !== siteState.catalogFilterCycle) return
    waitForCatalogEnterDitherReady(catalog, cycle, usesLegacyHalftone, motionEnterDelay)
  }), catalogFilterDuration(CATALOG_COLOR_SNOW_ENTER_DEFER_MS + 34))

  siteState.catalogFilterEnterTimer = window.setTimeout(() => {
    if (cycle !== siteState.catalogFilterCycle) return

    if (siteState.catalogFilterTarget !== siteState.catalogFilterCurrent) {
      startCatalogFilterTransition()
      return
    }

    delete catalog.dataset.filterPhase
    delete catalog.dataset.halftonePhase
    clearCatalogSnowTiming(catalog)
    catalog.style.removeProperty("--catalog-filter-min-height")
    catalog.style.removeProperty("--catalog-halftone-progress")
    clearCatalogCardTimingVars(catalog)
    clearCatalogHalftoneInline(catalog)
    invalidateCatalogContentBottom()
    siteState.catalogFilterPhase = "idle"
    siteState.catalogFilterTimer = 0
    siteState.catalogFilterEnterTimer = 0
    requestLayoutEffectsUpdate({ rules: true, footer: true })
  }, Math.max(
    catalogFilterDuration(CATALOG_FILTER_ENTER_MS) + motionEnterDelay + 80,
    catalogFineSignalSnowDuration(catalog, "in") + 80,
    usesLegacyHalftone
      ? catalogFilterDuration(CATALOG_FILTER_ENTER_MS + CATALOG_HALFTONE_DELAY_MS + CATALOG_HALFTONE_DRAW_MS) +
        motionEnterDelay +
        160
      : 0,
  ))
}

// Cards that were muted before the commit and stay muted have just moved in
// the rearrange. Send the visible ones through the same category-enter reveal
// from paper as newly muted cards; re-showing their old binary surface at the
// new slot made the whole column appear at once with no entry motion.
function requestMutedCategoryEnterReveal(catalog) {
  if (!catalog || prefersReducedMotion() || !publicDitherOwnsMutedCards()) return
  catalog.querySelectorAll(".project-card.is-filter-muted").forEach((card) => {
    if (!isNearViewport(card, CATALOG_COLOR_SNOW_VIEWPORT_MARGIN)) return
    const media = card.querySelector(".project-media")
    const canvas = media?.querySelector('.dither-preview-canvas[data-active="true"]')
    if (!canvas) return
    canvas.dataset.active = "false"
    media.removeAttribute("data-dither-ready")
    card.setAttribute(DITHER_CATEGORY_ENTER_ATTRIBUTE, "true")
  })
}

function startCatalogFilterTransition() {
  clearProjectPreviewExitGhosts()
  // A card the page was still gliding to is not opened any more: the category
  // was chosen after it, and may not even hold it.
  if (siteState.projectPreviewScrollCard) cancelProjectPreviewScrollMotion()
  // An open article goes back under its bar first; then the bar, then the rows.
  if (leaveProjectDetail(startCatalogFilterTransition)) return
  const catalog = document.querySelector(".catalog")
  if (!catalog) {
    siteState.catalogFilterCurrent = siteState.catalogFilterTarget
    siteState.catalogFilterPhase = "idle"
    return
  }

  const preview = activeProjectPreview()
  if (preview) {
    retractProjectPreviewBeforeFilter(preview)
    return
  }

  window.clearTimeout(siteState.catalogFilterTimer)
  window.clearTimeout(siteState.catalogFilterEnterTimer)
  const cycle = siteState.catalogFilterCycle + 1
  siteState.catalogFilterCycle = cycle
  siteState.catalogFilterPhase = "exiting"
  invalidateCatalogContentBottom()
  const height = Math.ceil(catalog.getBoundingClientRect().height)
  catalog.style.setProperty("--catalog-filter-min-height", `${Math.max(0, height)}px`)
  updateCatalogFilterDataset(catalog, siteState.catalogFilterTarget)
  planCatalogExitSnowTiming(catalog)
  setCatalogCardTimingVars(
    catalog,
    "--project-filter-exit-delay",
    Math.max(18, CATALOG_FILTER_STAGGER_MS - 6),
    176,
  )
  const motionExitDelay = catalogColorSnowMotionDelay(
    catalog,
    "out",
    Math.max(18, CATALOG_FILTER_STAGGER_MS - 6),
    176,
  )
  catalog.dataset.filterPhase = "exiting"

  const activeColorConfig = catalogActiveColorConfig()
  const snowExitDuration = catalogFineSignalSnowDuration(catalog, "out")
  const cssExitDuration = catalogFilterDuration(CATALOG_FILTER_EXIT_MS) + motionExitDelay + 40
  const snowSwapDuration = Math.max(
    0,
    snowExitDuration - catalogColorSnowSwapOverlapMs(activeColorConfig),
  )
  siteState.catalogFilterTimer = window.setTimeout(() => {
    commitCatalogFilterTransition(cycle)
  }, Math.max(cssExitDuration, snowSwapDuration))
}

// Retract first, then rearrange. The expanded preview returns to its card
// along the same horizontal edge track it opened on (the direct-close
// retract), while every other card keeps its preview-muted binary surface:
// clearing the preview's muting here popped the whole catalogue back to
// colour and its unmute handoffs hid the exit snow. Only once the retract
// has painted its final frame does the category transition start, so the
// Fine Signal exit dissolves each card from the surface it actually shows.
function retractProjectPreviewBeforeFilter(preview) {
  cancelProjectPreviewAnchor()
  cancelProjectPreviewScrollMotion()
  const motionId = ++siteState.projectPreviewMotionId
  const token = ++siteState.catalogFilterRetractToken
  siteState.catalogFilterPhase = "retracting"
  const proceed = () => {
    if (token !== siteState.catalogFilterRetractToken || siteState.catalogFilterPhase !== "retracting") return
    // The category was committed first; a card intent queued during the
    // retract would contend with the exit for the same catalogue.
    siteState.projectPreviewTransitionIntent = null
    siteState.catalogFilterPhase = "idle"
    startCatalogFilterTransition()
  }

  const pinned = projectPreviewRowIsPinned(preview)
  preview.setAttribute("data-project-preview-motion", "collapsing")
  const exitMotion = prefersReducedMotion() ? null : createProjectPreviewExitGhost(preview, { viewportPinned: pinned })
  clearProjectPreviewExpandMotion(preview)
  preview.removeAttribute("data-project-preview-ready")
  if (!exitMotion) {
    commitProjectPreviewState(preview, false, { refresh: false, keepMuted: true })
    clearProjectPreviewExpandGhostState(preview)
    proceed()
    return
  }
  document.documentElement.dataset.projectPreviewTransition = "exiting"
  // Commit the compact layout under the snapshot so the retract measures its
  // target in the real row, exactly as a direct close does.
  commitProjectPreviewState(preview, false, { refresh: false, keepMuted: true })
  holdProjectPreviewFollowers(exitMotion, preview)
  // The exit samples a palette for every visible card, and the returning
  // card's compact palette is a cache miss. Build them one per idle slot
  // during the retract (returning card first) rather than all on the handoff
  // frame, where they stalled the first exit frame by ~150ms.
  const warm = [preview, ...[...preview.closest(".catalog")?.querySelectorAll("[data-project-card]") || []]
    .filter((card) => card !== preview && isNearViewport(card, 0))]
  const scheduleWarm = (callback) => "requestIdleCallback" in window
    ? window.requestIdleCallback(callback, { timeout: 60 })
    : window.setTimeout(callback, 16)
  const warmNext = () => {
    if (token !== siteState.catalogFilterRetractToken) return
    const card = warm.shift()
    if (card?.isConnected) window.__RED_ACTIVE_COLOR_SNOW__?.prewarmCard?.(card)
    if (warm.length) scheduleWarm(warmNext)
  }
  scheduleWarm(warmNext)
  runProjectPreviewExitGhost(exitMotion, preview, {
    clearTransition: true,
    motionId,
    onCleaned: () => {
      clearProjectPreviewExpandGhostState(preview)
      proceed()
    },
  })
}

function setCatalogFilter(category) {
  const nextCategory = normalizeCatalogFilter(category)
  const catalog = document.querySelector(".catalog")
  if (!catalog) {
    siteState.catalogFilterTarget = nextCategory
    siteState.catalogFilterCurrent = nextCategory
    return
  }

  const noChange =
    siteState.catalogFilterTarget === nextCategory &&
    siteState.catalogFilterCurrent === nextCategory &&
    siteState.catalogFilterPhase !== "exiting" &&
    siteState.catalogFilterPhase !== "retracting"
  if (noChange) return

  siteState.catalogFilterTarget = nextCategory
  // While the preview retracts, only the target changes; the exit that
  // follows reads it. The catalogue itself stays untouched until then.
  if (siteState.catalogFilterPhase === "retracting") return
  if (siteState.catalogFilterPhase === "exiting") {
    updateCatalogFilterDataset(catalog, nextCategory)
    return
  }

  startCatalogFilterTransition()
}

function cancelCatalogMutedRestore(catalog = document.querySelector(".catalog")) {
  if (!catalog) return

  catalog.querySelectorAll(".project-card.is-muted-restore-intent, .project-card.is-muted-restore-return").forEach((card) => {
    window.clearTimeout(card.__catalogMutedReturnTimer)
    card.__catalogMutedReturnTimer = 0
    card.removeAttribute(ACTIVE_COLOR_RESTORE_READY_ATTRIBUTE)
    card.classList.remove("is-muted-restore-intent")
    card.classList.remove("is-muted-restore-return")
  })
}

function catalogMutedHoverSuppressed(event) {
  return Boolean(
    event?.type?.startsWith?.("pointer") &&
      window.__RED_ACTIVE_COLOR_SNOW__?.hoverSuppressed?.(),
  )
}

function setupFilteredCatalogRestore(catalog) {
  if (!catalog) return

  catalog.querySelectorAll(".project-card.is-filter-muted").forEach((card) => {
    if (siteState.filteredRestoreCardsBound.has(card)) return
    siteState.filteredRestoreCardsBound.add(card)

    const clearIntent = () => {
      if (!card.classList.contains("is-muted-restore-intent")) return

      window.clearTimeout(card.__catalogMutedReturnTimer)
      card.removeAttribute(ACTIVE_COLOR_RESTORE_READY_ATTRIBUTE)
      card.classList.remove("is-muted-restore-intent")
      card.classList.add("is-muted-restore-return")
      card.__catalogMutedReturnTimer = window.setTimeout(() => {
        card.classList.remove("is-muted-restore-return")
        card.__catalogMutedReturnTimer = 0
      }, catalogFilterDuration(CATALOG_MUTED_HOVER_MS) + 30)
    }

    const scheduleIntent = (event) => {
      if (event?.pointerType === "touch") return
      if (catalogMutedHoverSuppressed(event)) return
      if (!card.isConnected || !card.classList.contains("is-filter-muted")) return

      window.clearTimeout(card.__catalogMutedReturnTimer)
      card.__catalogMutedReturnTimer = 0
      if (card.classList.contains("is-muted-restore-intent")) return
      card.removeAttribute(ACTIVE_COLOR_RESTORE_READY_ATTRIBUTE)
      card.classList.remove("is-muted-restore-return")
      card.classList.add("is-muted-restore-intent")
    }

    card.addEventListener("pointerenter", scheduleIntent, { passive: true })
    card.addEventListener("pointerleave", clearIntent, { passive: true })
    card.addEventListener("pointercancel", clearIntent, { passive: true })
    card.addEventListener("focusin", scheduleIntent)
    card.addEventListener("focusout", clearIntent)
  })
}

function setupNavHoverSpacing(options = {}) {
  const nav = document.querySelector(".nav-list")
  if (!nav) return

  const items = [...nav.querySelectorAll(".nav-item")]
  const spacingKey = [
    document.body.dataset.navDensity || "",
    document.body.dataset.headerCompact || "",
    Math.round(window.innerWidth || 0),
    items.map((item) => item.textContent.trim()).join("|"),
  ].join(":")

  if (!options.force && siteState.navHoverSpacingKey === spacingKey) return
  siteState.navHoverSpacingKey = spacingKey

  items.forEach((item) => {
    const title = item.querySelector(".nav-title")
    const detail = item.querySelector(".nav-detail")
    if (!title || !detail) return

    const titleWidth = title.scrollWidth || title.offsetWidth || title.getBoundingClientRect().width
    const detailWidth = detail.scrollWidth || detail.getBoundingClientRect().width
    const hoverSpace = clamp(Math.ceil((detailWidth - titleWidth) / 2 + 10), 0, 120)
    setElementStyleProperty(item, "--nav-hover-space", `${hoverSpace}px`)
    setElementStyleProperty(item, "--nav-title-width", `${Math.ceil(titleWidth)}px`)
    setElementStyleProperty(
      item,
      "--nav-detail-layout-width",
      `${Math.ceil(Math.max(titleWidth, detailWidth))}px`,
    )
  })
}

function setupNavHoverInteraction() {
  const nav = document.querySelector(".nav-list")
  if (!nav) return

  const items = [...nav.querySelectorAll(".nav-item")]
  const itemsByCategory = new Map(
    items
      .map((item) => [normalizeCatalogFilter(item.dataset.navCategory), item])
      .filter(([category]) => category),
  )
  let clearTimer = 0
  let hoveredItem = null
  let visualStateKey = ""

  const itemForCategory = (category) => itemsByCategory.get(category) || null

  const setVisualActive = (activeItem) => {
    const lockedItem = itemForCategory(siteState.catalogFilterLocked)
    const visibleItem = lockedItem || activeItem
    const nextVisualStateKey = [
      visibleItem?.dataset.navCategory || "",
      siteState.catalogFilterLocked || "",
    ].join(":")

    if (visualStateKey === nextVisualStateKey) return
    visualStateKey = nextVisualStateKey

    items.forEach((item) => {
      const isActive = item === visibleItem && item !== lockedItem
      const isLocked = item === lockedItem
      item.classList.toggle("is-nav-active", isActive)
      item.classList.toggle("is-nav-locked", isLocked)
      // Hover and focus are only an affordance; aria-current names the
      // committed category.
      if (isLocked) item.setAttribute("aria-current", "location")
      else item.removeAttribute("aria-current")
      item.classList.remove("is-nav-lock-suppressed")
    })
  }

  const clearActive = () => {
    window.clearTimeout(clearTimer)
    clearTimer = 0
    hoveredItem = null
    setVisualActive(itemForCategory(siteState.catalogFilterLocked))
  }

  // Hover and focus are an affordance only: they light the item and reveal
  // its detail line. Only a click (or Enter) changes the catalogue. Filtering
  // on hover ran a full exit/enter cycle for every item the pointer crossed,
  // so the click that followed read as the list refreshing twice.
  const setActive = (activeItem, options = {}) => {
    window.clearTimeout(clearTimer)
    clearTimer = 0
    setVisualActive(activeItem)

    if (!options.commit) return

    setCatalogFilter(normalizeCatalogFilter(activeItem?.dataset.navCategory || null))
  }

  const updateFilterHash = (category) => {
    updatePageHash(category)
  }

  const initialHash = decodedUrlHash(new URL(window.location.href))
  const initialCategory = normalizeCatalogFilter(initialHash)
  if (initialCategory && document.querySelector(".catalog")) {
    siteState.catalogFilterLocked = initialCategory
    replaceCatalogFilterImmediately(initialCategory)
    setVisualActive(itemForCategory(initialCategory))
  } else if (
    initialHash === "resume" &&
    document.querySelector(".catalog") &&
    siteState.homeReturnTransition?.targetHash !== "resume"
  ) {
    scheduleScrollToPageSection("resume", { immediate: true, attempts: 5, delay: 180 })
  }

  nav.addEventListener("pointerenter", () => {
    window.clearTimeout(clearTimer)
    clearTimer = 0
  })

  nav.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "touch") return
    // A detail line is an absolutely positioned child and can temporarily
    // cross the nav boundary while its reveal/layout transition is running.
    // Do not clear the active category while the pointer is still inside the
    // nav hit region; otherwise the detail disappears and immediately causes
    // another enter/leave cycle under a stationary pointer.
    if (event.relatedTarget && nav.contains(event.relatedTarget)) return
    if (nav.matches(":hover")) return
    clearTimer = window.setTimeout(clearActive, 130)
  })

  nav.addEventListener("focusout", (event) => {
    if (!event.relatedTarget || !nav.contains(event.relatedTarget)) clearActive()
  })

  items.forEach((item) => {
    item.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch") return
      hoveredItem = item
      setActive(item)
    })

    item.addEventListener("focusin", () => {
      hoveredItem = item
      setActive(item)
    })

    item.addEventListener("click", (event) => {
      if (event.defaultPrevented) return
      if (item.dataset.navCategory === "resume") {
        event.preventDefault()
        siteState.catalogFilterLocked = null
        cancelCatalogMutedRestore()

        if (!document.querySelector(".catalog")) {
          window.location.href = `${hrefFor("/")}#resume`
          return
        }

        updateFilterHash("resume")
        leaveOpenProject(() => {
          replaceCatalogFilterImmediately(null)
          scheduleScrollToPageSection("resume", { attempts: 4, delay: 20 })
        })
        return
      }

      const category = normalizeCatalogFilter(item.dataset.navCategory)
      if (!category) {
        siteState.catalogFilterLocked = null
        cancelCatalogMutedRestore()
        setCatalogFilter(null)
        return
      }

      event.preventDefault()

      if (!document.querySelector(".catalog")) {
        window.location.href = `${hrefFor("/")}#${category}`
        return
      }

      siteState.catalogFilterLocked = category
      cancelCatalogMutedRestore()
      updateFilterHash(category)
      setActive(item, { commit: true })
    })
  })
}

function animateHeader(time) {
  const elapsed = siteState.lastFrameTime
    ? Math.min(0.05, (time - siteState.lastFrameTime) / 1000)
    : 1 / 60
  siteState.lastFrameTime = time

  const followSpeed = 9
  const amount = 1 - Math.exp(-followSpeed * elapsed)
  siteState.visualProgress += (siteState.targetProgress - siteState.visualProgress) * amount

  if (Math.abs(siteState.targetProgress - siteState.visualProgress) < 0.001) {
    siteState.visualProgress = siteState.targetProgress
    siteState.followFrame = 0
    siteState.lastFrameTime = 0
    applyHeaderProgress(siteState.visualProgress)
    publishHeaderMotionState(false)
    return
  }

  applyHeaderProgress(siteState.visualProgress)
  siteState.followFrame = requestAnimationFrame(animateHeader)
}

function setHeaderTarget(nextProgress, immediate = false) {
  const targetProgress = clamp(nextProgress, 0, 1)
  if (!immediate && Math.abs(targetProgress - siteState.targetProgress) < 0.0005) return
  siteState.targetProgress = targetProgress

  if (immediate) {
    if (siteState.followFrame) cancelAnimationFrame(siteState.followFrame)
    siteState.followFrame = 0
    siteState.lastFrameTime = 0
    siteState.visualProgress = siteState.targetProgress
    // Keep anchoring off across the forced layout inside the apply (see
    // trackHeaderProgress), then report settled.
    publishHeaderMotionState(true)
    applyHeaderProgress(siteState.visualProgress)
    publishHeaderMotionState(false)
    return
  }

  publishHeaderMotionState(true)
  if (!siteState.followFrame) {
    siteState.followFrame = requestAnimationFrame(animateHeader)
  }
}

// The header is a masthead: its progress is a pure function of the scroll
// position (it collapses over the first `distance` pixels), so scrolling up
// and down retraces exactly the same states, 1:1 and without lag. It used to
// accumulate wheel and scroll deltas through an eased follow, so any upward
// scroll mid-page re-expanded the logo, re-narrowed every catalogue card
// through the logo-derived content width, and slid the content under the
// reader against the scroll for ~600ms after input stopped.
function updateHeaderFromScroll() {
  if (isHomeReturnTransitionActive()) return
  const scrollY = Math.max(0, window.scrollY || window.pageYOffset || 0)
  trackHeaderProgress(clamp(scrollY / readHeaderMetrics().distance, 0, 1))
}

function trackHeaderProgress(progress) {
  if (siteState.followFrame) cancelAnimationFrame(siteState.followFrame)
  siteState.followFrame = 0
  siteState.lastFrameTime = 0
  siteState.targetProgress = progress
  if (Math.abs(progress - siteState.visualProgress) < 0.0005) {
    // Already there (e.g. past the collapse, or just unlocked by a closing
    // drawer): hand the edge back to the browser all the same.
    syncHeaderEdgeMode(progress, 0)
    return
  }
  siteState.visualProgress = progress
  // The interior trails the edge, never by more than the drawer lead's cap, so
  // the lockup is never still laid out for a tall header inside a bar that has
  // already collapsed around it.
  const interior =
    prefersReducedMotion() || !Number.isFinite(siteState.headerInteriorProgress)
      ? progress
      : clamp(
          siteState.headerInteriorProgress,
          progress - PROJECT_DETAIL_HEADER_EASE_MAX_TRAIL,
          progress + PROJECT_DETAIL_HEADER_EASE_MAX_TRAIL,
        )
  // Publish "moving" before touching the header: it switches overflow-anchor
  // off, and applyHeaderProgress forces a layout between writing the header
  // height and its flow-gap backfill. With anchoring still on, that layout
  // pulled scrollY back by the header's height change (Home stopped short,
  // jumps landed a full header delta off). Settles once the scroll stops.
  publishHeaderMotionState(true)
  applyHeaderProgress(progress, { interior })
  siteState.headerInteriorProgress = interior
  if (
    !siteState.headerInteriorFrame &&
    Math.abs(progress - interior) >= PROJECT_DETAIL_HEADER_EASE_EPSILON
  ) {
    siteState.headerInteriorTime = 0
    siteState.headerInteriorFrame = requestAnimationFrame(easeHeaderInterior)
  }
  // One live deadline timer: further changes extend the deadline instead of
  // replacing the timer on every scroll frame.
  siteState.headerTrackSettleAt = performance.now() + HEADER_TRACK_SETTLE_MS
  if (!siteState.headerTrackSettleTimer) scheduleHeaderTrackSettle(HEADER_TRACK_SETTLE_MS)
}

function scheduleHeaderTrackSettle(delay) {
  siteState.headerTrackSettleTimer = window.setTimeout(() => {
    const remaining = siteState.headerTrackSettleAt - performance.now()
    if (remaining > 1) {
      scheduleHeaderTrackSettle(remaining)
      return
    }
    siteState.headerTrackSettleTimer = 0
    publishHeaderMotionState(false)
  }, delay)
}

function requestScrollEffectsUpdate(delta, { inFrame = false } = {}) {
  if (isHomeReturnTransitionActive()) return
  // An article that scrolls the page as it comes out has done all this in the
  // frame that scrolled (scrollBarToHeader).
  if (siteState.projectDetailDrawer?.scrollsPage) return
  if (Math.abs(delta) > 0.35) {
    siteState.scrollDirection = delta > 0 ? 1 : -1
    document.documentElement.dataset.drawerDirection = delta > 0 ? "down" : "up"
  }
  siteState.pendingScrollDelta += delta
  // The scroll-frame runtime already delivers inside requestAnimationFrame.
  // Scheduling a second frame from there painted every scroll position one
  // frame before the header, the sticky lead's push and the footer caught up
  // (two frames for rules and footer), so seams opened and overlapped by the
  // per-frame scroll distance while scrolling.
  if (inFrame) {
    if (siteState.scrollFrame) cancelAnimationFrame(siteState.scrollFrame)
    flushScrollEffects()
    return
  }
  if (siteState.scrollFrame) return
  siteState.scrollFrame = requestAnimationFrame(flushScrollEffects)
}

function flushScrollEffects() {
  const pendingDelta = siteState.pendingScrollDelta
  siteState.pendingScrollDelta = 0
  siteState.scrollFrame = 0

  const scrollTop = window.scrollY || window.pageYOffset || 0
  const pass = siteState.detailHeaderPass
  if (!isSectionScrollMotionActive()) updateHeaderFromScroll()
  if (!isHeaderMotionActive()) syncHeaderFlowGap(undefined, scrollTop)
  // A header that moved has already brought the bar along.
  if (siteState.detailHeaderPass === pass) requestProjectDetailHeaderUpdate()
  nudgeFooterGallery()
  markCatalogRuleScrollActivity(pendingDelta)
  requestLayoutEffectsUpdate({ rules: siteState.hasProjectRuleTargets, inFrame: true })
  if (!siteState.halftoneObserver || !siteState.halftoneObserverReady) {
    requestVisibleCatalogHalftones()
  }
}

function startResponsiveLayoutTransition() {
  // A resize drag can emit dozens of events. Keep one transition window for
  // the burst instead of restarting it on every event, which would leave the
  // header perpetually animating and accumulate layout work.
  if (document.body.dataset.layoutTransition === "true") return
  document.body.dataset.layoutTransition = "true"
  window.clearTimeout(siteState.layoutTransitionTimer)
  // The masthead eases to the new width's height and carries every place in
  // the flow with it, without a scroll. An open bar's fold is measured from
  // those places, so it is measured again on each of these frames, or what
  // follows the bar slides under its edge until the next scroll.
  const follow = () => {
    if (activeProjectPreview() || activeProjectDetailDrawer()) requestProjectDetailHeaderUpdate()
  }
  const followFrame = () => {
    if (document.body.dataset.layoutTransition !== "true") return
    follow()
    requestAnimationFrame(followFrame)
  }
  requestAnimationFrame(followFrame)
  siteState.layoutTransitionTimer = window.setTimeout(() => {
    delete document.body.dataset.layoutTransition
    siteState.layoutTransitionTimer = 0
    follow()
  }, 620)
}

function setupHeader() {
  siteState.lastScrollY = window.scrollY || window.pageYOffset || 0
  siteState.galleryObservedScrollY = readFooterGalleryScrollY()
  if (isHomeReturnTransitionActive()) {
    applyHomeReturnTransitionVisual()
  } else {
    setHeaderTarget(clamp(siteState.lastScrollY / readHeaderMetrics().distance, 0, 1), true)
  }

  if (siteState.headerInitialized) return
  siteState.headerInitialized = true

  window.addEventListener(
    "wheel",
    (event) => {
      const time = performance.now()
      const handledGalleryWheel = handleFooterGalleryHorizontalWheel(event, time)
      const verticalDelta = Number.isFinite(event.deltaY) ? event.deltaY : 0
      const horizontalDelta = Number.isFinite(event.deltaX) ? event.deltaX : 0
      const hasVerticalScroll =
        Math.abs(verticalDelta) > 0.35 &&
        Math.abs(verticalDelta) >= Math.abs(horizontalDelta) * 0.55
      // Wheel intent never drives the header: only the resulting scroll
      // position does, so a wheel that cannot scroll (page end, an embedded
      // game) no longer resizes the masthead and the catalogue under it.
      if (!handledGalleryWheel || hasVerticalScroll) {
        holdFooterGalleryDuringScroll(time)
      }
    },
    { passive: true }
  )

  window.addEventListener(
    "touchmove",
    () => holdFooterGalleryDuringScroll(),
    { passive: true },
  )

  const handleScrollFrame = (snapshot = null) => {
    if (snapshot && !snapshot.windowScroll) return
    const current = snapshot?.scrollY ?? (window.scrollY || window.pageYOffset || 0)
    const delta = current - siteState.lastScrollY
    siteState.lastScrollY = current
    // Runtime snapshots arrive inside its requestAnimationFrame flush.
    requestScrollEffectsUpdate(delta, { inFrame: Boolean(snapshot) })
  }
  if (window.__RED_SCROLL_FRAME__?.subscribe) {
    window.__RED_SCROLL_FRAME__.subscribe(handleScrollFrame, { priority: 10 })
  } else {
    window.addEventListener("scroll", handleScrollFrame, { passive: true })
  }

  syncPageGutter()

  window.addEventListener("resize", () => {
    // The full-bleed booklet fields are sized off 100vw, so the scrollbar
    // allowance has to be refreshed with the viewport or they overflow.
    syncPageGutter()
    // Drop viewport-derived caches synchronously, before the coalescing frame:
    // anything reading header metrics between this event and that frame must
    // see the new width, not the previous one.
    siteState.headerMetricsWidth = -1
    siteState.headerMetrics = null
    siteState.detailHeaderLiveBottomDirty = true
    // A sheet in motion was measured at the old width: it lands now.
    const moving = activeProjectDetailDrawer()
    if (moving?.motion && moving.motionWidth !== window.innerWidth) moving.motion.settle()
    // Set the transition state in the resize event itself, before the next
    // paint. Waiting for the coalesced RAF lets media-query layout changes
    // flash at their new breakpoint for one frame.
    startResponsiveLayoutTransition()
    if (siteState.resizeFrame) return
    siteState.resizeFrame = requestAnimationFrame(() => {
      siteState.resizeFrame = 0
      siteState.galleryLayoutDirty = true
      siteState.galleryLayoutMetrics = null
      siteState.galleryViewportLeft = null
      invalidateCatalogHalftoneGeometry()
      invalidateCatalogContentBottom()
      if (isHomeReturnTransitionActive()) {
        applyHomeReturnTransitionVisual()
      } else {
        applyHeaderProgress(siteState.visualProgress)
      }
      setupNavHoverSpacing({ force: true })
      requestLayoutEffectsUpdate({ rules: true, footer: true })
      requestVisibleCatalogHalftones()
    })
  })
}

function setupHoverEmbeds() {
  document.querySelectorAll("[data-hover-youtube]").forEach((media) => {
    const id = media.dataset.hoverYoutube
    if (siteState.hoverEmbedMediaBound.has(media)) return
    siteState.hoverEmbedMediaBound.add(media)
    let iframe = null

    const isFilteredOut = () => media.closest(".project-card")?.classList.contains("is-filter-muted")

    const unmount = () => {
      if (!iframe) return
      iframe.remove()
      iframe = null
    }

    const mount = () => {
      if (iframe || !id) return
      if (isFilteredOut()) {
        unmount()
        return
      }
      iframe = document.createElement("iframe")
      iframe.className = "hover-video"
      iframe.allow =
        "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&mute=1&playsinline=1&controls=1&loop=1&playlist=${encodeURIComponent(id)}`
      media.appendChild(iframe)
    }

    media.addEventListener("mouseenter", mount)
    media.addEventListener("mouseleave", unmount)
    media.addEventListener("focusin", mount)
    media.addEventListener("focusout", unmount)
  })
}

function activeProjectPreview() {
  return document.querySelector(".project-card.is-project-preview:not(.project-preview-exit-ghost)")
}

function ensureProjectHalftoneCanvas(card) {
  const media = card?.querySelector?.(".project-media")
  if (!media || media.querySelector(".project-halftone, .project-halftone-bypassed")) return

  const canvas = document.createElement("canvas")
  canvas.className = "project-halftone"
  canvas.setAttribute("aria-hidden", "true")
  media.appendChild(canvas)
}

function restoreCardBaseMutedState(card) {
  if (!card) return

  window.clearTimeout(card.__catalogMutedReturnTimer)
  card.__catalogMutedReturnTimer = 0
  card.removeAttribute(ACTIVE_COLOR_RESTORE_READY_ATTRIBUTE)
  card.removeAttribute(PROJECT_PREVIEW_ACTIVE_ATTRIBUTE)
  card.removeAttribute(PROJECT_PREVIEW_FILTER_MUTED_ATTRIBUTE)
  card.removeAttribute(DITHER_CATEGORY_ENTER_ATTRIBUTE)
  card.classList.remove("is-muted-restore-intent", "is-muted-restore-return")

  if (card.dataset.filterMuted === "true") {
    card.classList.add("is-filter-muted")
    ensureProjectHalftoneCanvas(card)
  } else {
    card.classList.remove("is-filter-muted")
  }
}

function clearProjectPreviewFilterState(catalog, options = {}) {
  if (!catalog) return

  const restoreFilter = options.restoreFilter !== false
  const refresh = options.refresh !== false
  const previousFilter = catalog.getAttribute(PROJECT_PREVIEW_PREVIOUS_FILTER_ATTRIBUTE)
  catalog.querySelectorAll(".project-card").forEach(restoreCardBaseMutedState)
  catalog.removeAttribute(PROJECT_PREVIEW_PREVIOUS_FILTER_ATTRIBUTE)
  delete catalog.dataset.projectPreviewFilter
  clearProjectPreviewRowState(catalog)

  if (restoreFilter) {
    if (previousFilter !== null) {
      if (previousFilter) catalog.dataset.activeFilter = previousFilter
      else delete catalog.dataset.activeFilter
    } else if (catalog.dataset.activeFilter === PROJECT_PREVIEW_FILTER_VALUE) {
      delete catalog.dataset.activeFilter
    }
  }

  if (!refresh) return
  refreshDomCache()
  setupFilteredCatalogRestore(catalog)
  updateVisibleCatalogHalftoneCards(catalog)
  window.__RED_DITHER_PUBLIC_RUNTIME__?.render?.()
}

function syncProjectPreviewFilterState(catalog, activeCard) {
  if (!catalog || !activeCard) {
    clearProjectPreviewFilterState(catalog)
    return
  }

  if (!catalog.hasAttribute(PROJECT_PREVIEW_PREVIOUS_FILTER_ATTRIBUTE)) {
    catalog.setAttribute(PROJECT_PREVIEW_PREVIOUS_FILTER_ATTRIBUTE, catalog.dataset.activeFilter || "")
  }
  if (!catalog.dataset.activeFilter) {
    catalog.dataset.activeFilter = PROJECT_PREVIEW_FILTER_VALUE
  }
  catalog.dataset.projectPreviewFilter = "true"

  catalog.querySelectorAll(".project-card").forEach((card) => {
    window.clearTimeout(card.__catalogMutedReturnTimer)
    card.__catalogMutedReturnTimer = 0
    card.removeAttribute(ACTIVE_COLOR_RESTORE_READY_ATTRIBUTE)
    card.classList.remove("is-muted-restore-intent", "is-muted-restore-return")

    if (card === activeCard) {
      card.setAttribute(PROJECT_PREVIEW_ACTIVE_ATTRIBUTE, "true")
      card.removeAttribute(PROJECT_PREVIEW_FILTER_MUTED_ATTRIBUTE)
      card.removeAttribute(DITHER_CATEGORY_ENTER_ATTRIBUTE)
      card.classList.remove("is-filter-muted")
      return
    }

    card.removeAttribute(PROJECT_PREVIEW_ACTIVE_ATTRIBUTE)
    card.setAttribute(PROJECT_PREVIEW_FILTER_MUTED_ATTRIBUTE, "true")
    card.setAttribute(DITHER_CATEGORY_ENTER_ATTRIBUTE, "true")
    card.classList.add("is-filter-muted")
    ensureProjectHalftoneCanvas(card)
    bindDominantMediaBackground(card)
  })

  refreshDomCache()
  setupFilteredCatalogRestore(catalog)
  updateVisibleCatalogHalftoneCards(catalog)
  window.__RED_DITHER_PUBLIC_RUNTIME__?.render?.()
}

function scheduleProjectPreviewRefresh() {
  if (siteState.projectPreviewRefreshFrame || !siteState.projectPreviewRefreshPending) return
  siteState.projectPreviewRefreshFrame = requestAnimationFrame(() => {
    siteState.projectPreviewRefreshFrame = 0
    if (!siteState.projectPreviewRefreshPending) return
    // A transition owns the paint layer until its final frame. The caller will
    // schedule this again after the handoff, so no rule/footer pass can repaint
    // underneath a still-moving snapshot.
    if (document.documentElement.dataset.projectPreviewTransition) return
    siteState.projectPreviewRefreshPending = false
    window.__RED_SCROLL_MAGNET__?.refresh?.()
    requestLayoutEffectsUpdate({ rules: true, footer: true })
  })
}

function refreshAfterProjectPreviewChange() {
  window.dispatchEvent(new Event("red:layout-geometry-invalidated"))
  invalidateRuleGeometry()
  invalidateCatalogContentBottom()
  siteState.galleryLayoutDirty = true
  siteState.projectPreviewRefreshPending = true
  // Stop the old scroll target immediately, but defer its re-measurement until
  // the preview handoff has settled. Re-measuring here is one of the sources of
  // the visible end-of-motion refresh.
  window.__RED_SCROLL_MAGNET__?.cancel?.({ suppress: 760 })
  scheduleProjectPreviewRefresh()
}

function clearProjectPreviewRowState(catalog) {
  catalog?.querySelectorAll?.(".project-row.has-project-preview, .project-row.is-before-project-preview")
    .forEach((row) => {
      row.classList.remove("has-project-preview", "is-before-project-preview")
    })
}

function syncProjectPreviewRows(card, expanded) {
  const catalog = card?.closest?.(".catalog")
  clearProjectPreviewRowState(catalog)
  if (!expanded) return

  const row = card.closest(".project-row")
  row?.classList.add("has-project-preview")
  const previousRow = row?.previousElementSibling
  if (previousRow?.classList?.contains("project-row")) {
    previousRow.classList.add("is-before-project-preview")
  }
}

function prepareProjectPreviewExpandMotion(card) {
  if (!card) return

  // Keep the originating side available to the paint-only transition layers.
  // The open's push owns the geometry; this attribute only names the side.
  card.dataset.projectPreviewMotionSide = card.dataset.cardSide === "right" ? "right" : "left"

  const rect = card.getBoundingClientRect()
  const viewportWidth = Math.max(
    window.innerWidth || 0,
    document.documentElement.clientWidth || 0,
    Math.ceil(rect.right),
    1,
  )
  const startLeft = clamp(Math.round(rect.left), 0, viewportWidth)
  const startRight = clamp(Math.round(viewportWidth - rect.right), 0, viewportWidth)

  card.style.setProperty("--project-preview-start-left", `${startLeft}px`)
  card.style.setProperty("--project-preview-start-right", `${startRight}px`)
  card.setAttribute("data-project-preview-expanding", "true")
}

function clearProjectPreviewExpandGhostState(card) {
  if (!card) return
  const motion = card.__projectPreviewMotion
  card.__projectPreviewMotion = null
  motion?.animations.forEach((animation) => animation.cancel())
  const ghost = card.__projectPreviewExpandGhost
  if (ghost) {
    window.clearTimeout(ghost.__projectPreviewExpandCleanupTimer)
    ghost.__projectPreviewExpandCleanupTimer = 0
    ghost.__projectPreviewExpandCleanup?.()
    ghost.__projectPreviewExpandCleanup = null
    siteState.projectPreviewExpandGhosts.delete(ghost)
    ghost.remove()
  }
  card.__projectPreviewExpandGhost = null
  card.removeAttribute("data-project-preview-expand-ghosting")
  hideLiveProjectPreviewLayers(card, false)
  motion?.nodes?.forEach((node) => node.remove())
  card.removeAttribute("data-project-preview-motion")
  clearProjectPreviewExpandMotion(card)
  // The fold held still while the bar was moving. The page may have been
  // scrolled meanwhile: take the bar from here to the height it asks for,
  // instead of leaving it tall until the next scroll (and dropping it then).
  updateProjectPreviewLead()
}

function parseDurationMs(value) {
  if (typeof value !== "string") return NaN
  const trimmed = value.trim()
  if (!trimmed) return NaN
  const match = trimmed.match(/^([+-]?\d*\.?\d+)(ms|s)$/)
  if (!match) return Number.NaN
  const number = Number.parseFloat(match[1])
  if (!Number.isFinite(number)) return Number.NaN
  return match[2] === "s" ? number * 1000 : number
}

function projectPreviewSurfaceDurationMs() {
  const cssValue = parseDurationMs(
    getComputedStyle(document.documentElement).getPropertyValue("--project-preview-surface-duration"),
  )
  if (Number.isFinite(cssValue) && cssValue > 0) return cssValue
  return PROJECT_PREVIEW_SURFACE_DURATION_MS
}

function projectPreviewSurfaceRetractDurationMs() {
  const cssValue = parseDurationMs(
    getComputedStyle(document.documentElement).getPropertyValue("--project-preview-surface-retract-duration"),
  )
  if (Number.isFinite(cssValue) && cssValue > 0) return cssValue
  return PROJECT_PREVIEW_SURFACE_RETRACT_DURATION_MS
}

function projectPreviewExitFadeDurationMs() {
  const cssValue = parseDurationMs(
    getComputedStyle(document.documentElement).getPropertyValue("--project-preview-exit-fade-duration"),
  )
  if (Number.isFinite(cssValue) && cssValue > 0) return cssValue
  return PROJECT_PREVIEW_EXIT_FADE_MS
}

function projectCardForPath(path) {
  return [...document.querySelectorAll("[data-project-card]")].find((card) => {
    const href = card.getAttribute("href")
    if (!href) return false
    try {
      return routeTargetFromUrl(new URL(href, window.location.href))?.path === path
    } catch {
      return false
    }
  }) || null
}

// Reach a project the way a visitor does: put its card into preview, then let
// the same intent queue a second click uses open the drawer under it.
//
// The queue is deliberately patient -- it refuses to act while a preview
// transition owns the page -- and on a cold entry the catalog may not be built
// yet either. So this drives the queue rather than firing once, and it waits on
// timers rather than frames: a tab loaded in the background paints no frames at
// all, and the drawer still has to be open when it comes forward.
function openProjectRouteAsDrawer(path, { scroll = true } = {}) {
  if (!path || path === "/") return false
  const target = routeTargetFromUrl(new URL(hrefFor(path), window.location.href))
  if (!target) return false

  let attempts = 26
  let scrolled = !scroll
  // A visitor who clicks anything, or sends the project back, has the last
  // word: the address is not followed any further.
  const entry = {}
  siteState.projectRouteEntry = entry
  const leave = (event) => {
    if (event?.type === "keydown" && event.key !== "Escape") return
    window.removeEventListener("click", leave, true)
    window.removeEventListener("keydown", leave, true)
    if (siteState.projectRouteEntry === entry) siteState.projectRouteEntry = null
  }
  window.addEventListener("click", leave, true)
  window.addEventListener("keydown", leave, true)
  const advance = () => {
    if (siteState.projectRouteEntry !== entry) { leave(); return }
    // A hidden tab paints no frames, so the preview transition the queue is
    // waiting on cannot finish there. Waiting costs nothing while nobody is
    // looking; spend the attempts only on time the page is actually visible.
    if (!document.hidden) attempts -= 1
    const card = projectCardForPath(path)
    if (card && siteState.projectPreviewScrollCard !== card) {
      const drawer = activeProjectDetailDrawer()
      if (drawer?.card === card && drawer.element.dataset.drawerState !== "closing") { leave(); return }
      if (!scrolled) {
        scrolled = true
        // Route entry used to pin the card to the viewport's hard top edge
        // before the preview/drawer transaction ran.  That bypassed the
        // catalogue centring pass and made the sticky header jump when the
        // drawer changed the row height.  Reuse the same cancellable centre
        // motion as a normal card click; the transition intent is flushed by
        // its completion callback, after the scroll owner has released the
        // page.
        const centerTarget = projectPreviewCardCenterTargetY(card)
        const currentY = window.scrollY || window.pageYOffset || 0
        if (Number.isFinite(centerTarget) && Math.abs(centerTarget - currentY) > 1.5) {
          smoothScrollProjectPreviewCardToCenter(card, () => {
            if (!card.isConnected || siteState.projectRouteEntry !== entry) return
            if (!siteState.projectPreviewTransitionIntent) {
              scheduleProjectPreviewTransitionIntent(card, true, target)
            }
            flushProjectPreviewTransitionIntent()
          })
          // A reader who scrolls stops the centring, not the project: the next
          // look finds it unopened and opens it where the page stands.
          window.setTimeout(advance, 160)
          return
        }
      }
      if (!siteState.projectPreviewTransitionIntent) {
        scheduleProjectPreviewTransitionIntent(card, true, target)
      }
      flushProjectPreviewTransitionIntent()
    }
    if (attempts > 0) window.setTimeout(advance, document.hidden ? 400 : 160)
    else leave()
  }

  clearProjectPreviewExitGhosts()
  advance()
  return true
}

// A project URL is an address for a drawer, not for a page of its own. Trade it
// for the home address before anything renders, and hand the path back so the
// drawer can be opened once the grid exists.
function claimEntryRouteAsDrawer() {
  const route = routeFromLocation()
  if (route === "/") return null
  window.history.replaceState(null, "", homeUrl().href)
  return route
}

function scheduleProjectPreviewTransitionIntent(card, expanded, target = null) {
  if (!card?.isConnected) return
  siteState.projectPreviewTransitionIntent = { card, expanded: Boolean(expanded), target }
}

function flushProjectPreviewTransitionIntent() {
  const intent = siteState.projectPreviewTransitionIntent
  if (!intent || siteState.projectPreviewScrollCard || document.documentElement.dataset.projectPreviewTransition ||
      activeProjectDetailDrawer()?.element.dataset.drawerState === "closing") return
  siteState.projectPreviewTransitionIntent = null
  if (!intent.card.isConnected) return
  if (intent.expanded && activeProjectPreview() !== intent.card) {
    requestProjectPreviewExpansion(intent.card)
    if (intent.target) {
      scheduleProjectPreviewTransitionIntent(intent.card, true, intent.target)
      flushProjectPreviewTransitionIntent()
    }
  } else if (intent.target) {
    openProjectDetailDrawer(intent.card, intent.target)
  } else if (!intent.expanded) {
    setProjectPreview(intent.card, false)
  }
}

// How type is set beyond its face and size. A project's own type system names
// these for its bar alone: without them a snapshot sets the name a little
// differently, and it broke into two lines.
const PROJECT_PREVIEW_SNAPSHOT_TYPE_PROPERTIES = [
  "text-transform", "font-style", "font-stretch", "font-kerning", "font-variant-caps", "font-variation-settings", "font-feature-settings", "word-spacing",
]
// A stacked bar lays its type out in rows and moves its parts by transforms;
// its snapshots need these too once they leave the catalogue's rules.
const PROJECT_PREVIEW_STACKED_SNAPSHOT_PROPERTIES = [
  "flex-direction", "flex-wrap", "justify-content", "justify-items", "white-space", "contain", "container-type", "aspect-ratio",
]

// The snapshot's widths are the bar's to the thousandth of a pixel and no
// closer: a date that just fitted beside the subtitle fell to a line of its own
// in the copy, and a name set as wide as its box broke off its last letter. The
// name gets a hair more room, and what stands on one line is kept on one line.
function keepProjectTypeOnItsLines(card, ghost, stacked) {
  const title = card.querySelector(".project-preview-head h2:not(.has-project-logo)")
  const width = title ? Number.parseFloat(getComputedStyle(title).width) : 0
  if (width > 0) ghost.querySelector(".project-preview-head h2").style.setProperty("width", `${(width + 1).toFixed(2)}px`, "important")
  if (!stacked) return
  const find = (root) => ["subtitle", "date"].map((name) => root.querySelector(`.project-preview-meta-${name}`))
  const [subtitle, date] = find(card)
  // Where they are laid out: a folded bar paints them elsewhere.
  if (!subtitle || !date || Math.abs(subtitle.offsetTop - date.offsetTop) > subtitle.offsetHeight / 2) return
  const copies = find(ghost)
  copies[0].parentElement.style.setProperty("flex-wrap", "nowrap", "important")
  copies.forEach((copy) => copy.style.setProperty("flex", "none", "important"))
}

// What the bar's lower edge carries in the flow: the next card on the page, or
// the section after the catalogue. Its picture, not its box, because the
// paddings between stacked cards change sides when a preview opens.
function projectPreviewFollower(card) {
  const row = card?.closest(".project-row")
  if (!row) return null
  const stacked = isStackedProjectBar()
  for (let next = stacked ? card.nextElementSibling : null; next; next = next.nextElementSibling) {
    if (next.matches("[data-project-card]")) return next.querySelector(".project-media") || next
  }
  for (let next = row.nextElementSibling; next; next = next.nextElementSibling) {
    const media = next.classList.contains("project-row") ? next.querySelector("[data-project-card] .project-media") : null
    if (media) return media
  }
  return row.closest(".catalog")?.nextElementSibling || null
}

// The bar and its compact card are not equally tall, so committing one layout
// for the other moved everything below in one frame. The difference is owed
// instead: the new layout starts with the old one's footprint and pays it back
// on the push's own edge (`share`, 1 to 0), so the catalogue below glides.
function holdProjectPreviewFootprint(owner, name, follower, followerTop) {
  if (!owner?.isConnected || !follower?.isConnected || !Number.isFinite(followerTop)) return null
  const rect = follower.getClientRects()[0]
  const drift = rect ? rect.top - followerTop : 0
  if (Math.abs(drift) < 0.5) return null
  const pay = (share) => {
    if (share > 0) owner.style.setProperty(name, `${(-drift * share).toFixed(2)}px`, name.startsWith("--") ? "" : "important")
    else owner.style.removeProperty(name)
  }
  pay(1)
  return pay
}

// Called as soon as a close has committed the compact row under its snapshot.
// A bar at rest owes the difference to the cards below. A bar pinned under the
// header has its row's top behind the header, so the page takes the difference
// up there instead and nothing on screen moves.
function holdProjectPreviewFollowers(exitMotion, card) {
  if (!exitMotion) return
  if (exitMotion.viewportPinned) {
    holdProjectPreviewScreenTop(exitMotion.follower, exitMotion.followerTop)
    return
  }
  const owner = isStackedProjectBar() ? card : card?.closest(".project-row")
  exitMotion.footprint = holdProjectPreviewFootprint(owner, "margin-bottom", exitMotion.follower, exitMotion.followerTop)
}

function createProjectPreviewExitGhost(card, { viewportPinned = false } = {}) {
  if (!card?.isConnected) return null
  // A picture still in its opening motion is finished before it is copied.
  pictureRelayReset(card)
  const side = card.dataset.cardSide === "right" ? "right" : "left"

  const rect = card.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return null

  const sourceRect = {
    left: rect.left,
    right: rect.right,
    top: rect.top,
    bottom: rect.bottom,
    width: rect.width,
    height: rect.height,
  }
  const sourceRow = card.closest(".project-row")
  const stacked = isStackedProjectBar()
  const follower = projectPreviewFollower(card)
  const followerTop = follower?.getClientRects()[0]?.top
  const ghost = card.cloneNode(true)
  ghost.removeAttribute("data-project-bar-still")
  // A snapshot must carry resolved geometry out of the catalog. Otherwise
  // catalog-only grid and typography rules disappear when it moves to body.
  const originals = [card, ...card.querySelectorAll("*")]
  const clones = [ghost, ...ghost.querySelectorAll("*")]
  const properties = ["display", "position", "box-sizing", "width", "height", "min-width", "min-height", "max-width", "max-height", "padding", "margin", "grid-template-columns", "grid-template-rows", "grid-column", "grid-row", "gap", "align-items", "align-content", "align-self", "justify-self", "font-family", "font-size", "font-weight", "line-height", "letter-spacing", "text-align", "color", "background-color", "object-fit", "object-position", "top", "right", "bottom", "left", "opacity", "visibility", "overflow", "clip-path", ...PROJECT_PREVIEW_SNAPSHOT_TYPE_PROPERTIES]
  if (stacked) properties.push(...PROJECT_PREVIEW_STACKED_SNAPSHOT_PROPERTIES)
  originals.forEach((original, index) => {
    const clone = clones[index]
    const style = getComputedStyle(original)
    properties.forEach((name) => clone.style.setProperty(name, style.getPropertyValue(name), "important"))
    clone.style.setProperty("animation", "none", "important")
    clone.style.setProperty("transition", "none", "important")
    if (original instanceof HTMLCanvasElement) {
      try { clone.getContext("2d")?.drawImage(original, 0, 0) } catch {}
    }
  })
  keepProjectTypeOnItsLines(card, ghost, stacked)
  // While the bar folds, the title block rides a paint-only transform toward
  // the picture's middle (styles.css, "lines up with what is drawn"). The list
  // above does not freeze transforms, and the rule is catalogue-scoped, so
  // carry it: a close from mid-fold must start with the type where it was.
  const liveHead = card.querySelector(".project-preview-head")
  const ghostHead = ghost.querySelector(".project-preview-head")
  if (liveHead && ghostHead) {
    ghostHead.style.setProperty("transform", getComputedStyle(liveHead).transform, "important")
  }
  // Image edge/size values depend on the live layout proxy (the header/logo
  // edge can continue settling during the wipe). Do not freeze those values
  // on a body-level snapshot; the normal preview selectors can resolve them
  // again as the live card changes.
  const snapshotImage = ghost.querySelector(".project-media > img")
  if (snapshotImage && !viewportPinned && !stacked) {
    for (const name of ["width", "height", "min-width", "min-height", "max-width", "max-height", "left", "right", "top", "bottom", "inset", "aspect-ratio"]) {
      snapshotImage.style.removeProperty(name)
    }
  }
  // The snapshot copy starts with the source card's resolved styles, but the
  // reverse gesture is owned by the exit-ghost keyframes. Remove the copied
  // root animation/clip declarations or their `!important` inline values win
  // over the retract animation and the old card simply vanishes.
  for (const name of [
    "position", "left", "top", "right", "bottom", "width", "height", "margin",
    "opacity", "transition", "animation", "clip-path",
  ]) ghost.style.removeProperty(name)
  ghost.classList.add("project-preview-exit-ghost")
  // The snapshot still carries the source card's `is-project-preview` class.
  // That later catalogue rule sets `position: relative`, which would make an
  // absolute document-coordinate ghost participate in the body flow and move
  // it thousands of pixels below the viewport when the outgoing card is
  // switched. Reassert the detached layer's containing mode after the class
  // is added so its top/left variables remain document coordinates.
  ghost.style.setProperty("position", viewportPinned ? "fixed" : "absolute", "important")
  ghost.style.setProperty("left", "var(--project-preview-ghost-left, 0px)", "important")
  ghost.style.setProperty("top", "var(--project-preview-ghost-top, 0px)", "important")
  ghost.style.setProperty("width", "var(--project-preview-ghost-width, 100vw)", "important")
  ghost.style.setProperty("height", "var(--project-preview-ghost-height, auto)", "important")
  ghost.style.setProperty("margin", "0px", "important")
  ghost.dataset.projectPreviewMotionSide = card.dataset.cardSide === "right" ? "right" : "left"
  ghost.classList.remove("is-muted-restore-intent", "is-muted-restore-return", "is-filter-muted")
  ghost.setAttribute("aria-hidden", "true")
  ghost.setAttribute("tabindex", "-1")
  ghost.removeAttribute("href")
  ghost.removeAttribute("id")
  ghost.removeAttribute("data-project-card")
  ghost.removeAttribute("data-project-preview-expanding")
  ghost.removeAttribute("data-project-preview-exiting")
  ghost.removeAttribute(PROJECT_PREVIEW_ACTIVE_ATTRIBUTE)
  ghost.removeAttribute(PROJECT_PREVIEW_FILTER_MUTED_ATTRIBUTE)
  ghost.removeAttribute(DITHER_CATEGORY_ENTER_ATTRIBUTE)
  ghost.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"))
  ghost
    .querySelectorAll("iframe")
    .forEach((element) => element.remove())
  ghost.querySelectorAll(".project-media img").forEach((image) => {
    image.loading = "eager"
    image.decoding = "async"
  })
  const copy = ghost.querySelector(".project-preview-copy")
  copy?.setAttribute("aria-hidden", "false")
  if (copy) {
    copy.style.animation = "none"
    copy.style.transform = "none"
  }

  sourceRow?.classList.add("is-project-preview-exit-source")
  card.classList.add("is-project-preview-exit-source-card")
  hideLiveProjectPreviewLayers(card, true)
  ghost.__projectPreviewExitSourceRow = sourceRow
  ghost.__projectPreviewExitSourceCard = card

  ghost.style.setProperty("--project-preview-ghost-left", `${sourceRect.left + (viewportPinned ? 0 : window.scrollX)}px`)
  ghost.style.setProperty("--project-preview-ghost-top", `${sourceRect.top + (viewportPinned ? 0 : window.scrollY)}px`)
  ghost.style.setProperty("--project-preview-ghost-width", `${sourceRect.width}px`)
  ghost.style.setProperty("--project-preview-ghost-height", `${sourceRect.height}px`)

  // Read while the card is still expanded, i.e. as the open left things. A
  // row whose other cards sat hidden behind the bar was pushed out whole and
  // comes back whole; a sibling that stayed on screen (one column) was never
  // pushed, so the close leaves it standing and pulls back the card alone.
  const siblingsStay = Boolean(sourceRow && [...sourceRow.children].some((child) =>
    child !== card && child.classList.contains("project-card") &&
    getComputedStyle(child).display !== "none" && child.getBoundingClientRect().height > 0))
  // The rules the bar stood in for. The compact commit draws them again; the
  // close carries them in with the returning card instead (see
  // carryProjectPreviewRules).
  const previousRow = sourceRow?.previousElementSibling?.classList?.contains("project-row")
    ? sourceRow.previousElementSibling
    : null
  const hiddenRules = [[previousRow, "::after"], [sourceRow, "::after"]]
    .filter(([element, pseudo]) => element && !projectPreviewRuleLine(element, pseudo))

  document.body.appendChild(ghost)
  siteState.projectPreviewExitGhosts.add(ghost)
  return { ghost, viewportPinned, sourceRect, siblingsStay, hiddenRules, stacked, follower, followerTop, footprint: null }
}

function projectPreviewRect(rect) {
  if (!rect || rect.width <= 0 || rect.height <= 0) return null
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    width: rect.width,
    height: rect.height,
  }
}

// Keep the opening surface at one fixed geometry while the catalog row changes
// to its expanded layout. Only the horizontal clip moves: the source card's
// leading edge stays on the side it occupies and the reveal travels all the
// way to the opposite viewport edge.
// The open is a push. The expanded bar is one opaque slab that enters from
// the viewport edge on the clicked card's side and pushes the clicked row out
// of the opposite side, edge against edge. Everything rides that one edge:
// the bar's picture and title travel with it, the row copy travels ahead of
// it, the rules are its top and bottom. Nothing scales; the picture sits at
// the live card's own geometry from the first frame, offset by the distance
// the edge still has to travel.
function createProjectPreviewExpandGhost(card, targetRect, onSettled, sourceLayer = null, footprint = null) {
  const motionToken = siteState.projectPreviewMotionId
  if (!card?.isConnected || !targetRect) return null

  const side = card.dataset.cardSide === "right" ? "right" : "left"
  const duration = projectPreviewSurfaceDurationMs()
  // The snapshot and the live expanded card must share one coordinate frame.
  // A classic scrollbar makes `innerWidth` wider than the layout viewport,
  // while the full-bleed card can itself begin a fractional amount left of
  // the client area (`50% - 50vw`).  Using a synthetic `left: 0 / width: 100vw`
  // root therefore leaves a small horizontal handoff at the final frame. Use
  // the measured destination box as the fixed root instead; its leading edge
  // is already the same physical edge the settled bar paints.
  const viewportLeft = Number.isFinite(targetRect.left) ? targetRect.left : 0
  const viewportWidth = Math.max(Number.isFinite(targetRect.width) ? targetRect.width : 0, 1)
  // The bar starts as a zero-width strip, full height, on the viewport edge of
  // the card's side, so the first frame is the clicked row exactly as it was
  // (the source layer holds it; the live card is already committed).
  const startTop = 0
  const startBottom = 0
  const startLeft = side === "right" ? viewportWidth : 0
  const startRight = side === "right" ? 0 : viewportWidth

  const ghost = card.cloneNode(true)
  const cardStyle = getComputedStyle(card)
  const sourceCopy = card.querySelector(".project-preview-copy")
  const sourceCopyStyle = sourceCopy ? getComputedStyle(sourceCopy) : null
  const sourceCopyPadding = sourceCopyStyle
    ? Object.fromEntries(["top", "right", "bottom", "left"].map((sideName) => [sideName, sourceCopyStyle.getPropertyValue(`padding-${sideName}`)]))
    : null
  // The expand snapshot is moved to <body>, so catalogue-scoped selectors no
  // longer participate in its destination layout. Capture the resolved card
  // geometry while it is still in the catalogue (copy padding, grid tracks,
  // media sizing, and typography onto the clone) before giving the snapshot
  // its fixed viewport box below. Without this, the copy's padding and the
  // media's aspect-ratio fall back to the generic rules for a body child and
  // the final handoff has a second fit/relocate.
  const originals = [card, ...card.querySelectorAll("*")]
  const clones = [ghost, ...ghost.querySelectorAll("*")]
  const snapshotProperties = [
    "display", "position", "box-sizing", "width", "height", "min-width", "min-height", "max-width", "max-height",
    "padding", "margin", "grid-template-columns", "grid-template-rows", "grid-auto-rows", "grid-column", "grid-row", "gap",
    "align-items", "align-content", "align-self", "justify-items", "justify-content", "justify-self", "flex", "flex-direction",
    "font-family", "font-size", "font-weight", "line-height", "letter-spacing", "text-align", "color", "background",
    "background-color", "background-image", "object-fit", "object-position", "aspect-ratio", "transform-origin", "top", "right",
    "bottom", "left", "opacity", "visibility", "overflow", "clip-path", "z-index",
    ...PROJECT_PREVIEW_SNAPSHOT_TYPE_PROPERTIES,
  ]
  if (isStackedProjectBar()) snapshotProperties.push(...PROJECT_PREVIEW_STACKED_SNAPSHOT_PROPERTIES)
  originals.forEach((original, index) => {
    const clone = clones[index]
    if (!clone) return
    const style = getComputedStyle(original)
    snapshotProperties.forEach((name) => clone.style.setProperty(name, style.getPropertyValue(name), "important"))
    clone.style.setProperty("animation", "none", "important")
    clone.style.setProperty("transition", "none", "important")
    if (original instanceof HTMLCanvasElement) {
      try { clone.getContext("2d")?.drawImage(original, 0, 0) } catch {}
    }
  })
  keepProjectTypeOnItsLines(card, ghost, isStackedProjectBar())
  const snapshotImage = ghost.querySelector(".project-media > img")
  const clearSnapshotImageGeometry = () => {
    if (!snapshotImage) return
    for (const name of ["width", "height", "min-width", "min-height", "max-width", "max-height", "left", "right", "top", "bottom", "inset", "aspect-ratio"]) {
      snapshotImage.style.removeProperty(name)
    }
  }
  clearSnapshotImageGeometry()
  if (snapshotImage) {
    // CSSOM may serialize the copied edge longhands back into an `inset`
    // declaration. Reset the detached image block and retain only its fit
    // settings; the live preview rules own its size and edge.
    const imageStyle = getComputedStyle(card.querySelector(".project-media > img"))
    snapshotImage.removeAttribute("style")
    snapshotImage.style.setProperty("object-fit", imageStyle.objectFit, "important")
    snapshotImage.style.setProperty("object-position", imageStyle.objectPosition, "important")
  }
  ghost.classList.add("project-preview-expand-ghost")
  ghost.dataset.projectPreviewMotionSide = side
  ghost.setAttribute("aria-hidden", "true")
  ghost.setAttribute("tabindex", "-1")
  ghost.removeAttribute("href")
  ghost.removeAttribute("id")
  ghost.removeAttribute("data-project-card")
  ghost.removeAttribute("data-project-preview-ready")
  ghost.removeAttribute("data-project-preview-expanding")
  ghost.removeAttribute("data-project-preview-motion")
  ghost.removeAttribute("data-project-preview-expand-ghosting")
  ghost.removeAttribute(PROJECT_PREVIEW_ACTIVE_ATTRIBUTE)
  ghost.removeAttribute(PROJECT_PREVIEW_FILTER_MUTED_ATTRIBUTE)
  ghost.removeAttribute(DITHER_CATEGORY_ENTER_ATTRIBUTE)
  ghost.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"))
  ghost
    .querySelectorAll(".dither-preview-canvas, .dither-reveal-canvas, .project-halftone, iframe")
    .forEach((element) => element.remove())
  ghost.querySelectorAll(".project-media img").forEach((image) => {
    image.loading = "eager"
    image.decoding = "async"
  })

  // Root geometry is owned by the fixed snapshot below. Keep the copied
  // descendant geometry, especially the preview-copy padding and grid tracks.
  for (const name of [
    "position", "left", "top", "right", "bottom", "width", "height", "min-height", "max-height", "margin",
    "opacity", "visibility", "transition", "animation", "clip-path",
  ]) ghost.style.removeProperty(name)

  const copy = ghost.querySelector(".project-preview-copy")
  copy?.setAttribute("aria-hidden", "false")
  if (copy) {
    // Keep the measured vertical and inner insets so the detached clone has
    // the same type block, but let the outside edge continue to follow the
    // live content-edge proxy. Clearing the shorthand alone would fall back
    // to the generic body-level preview padding and cause a vertical jump.
    // A stacked bar's copy has no outside inset of its own: it keeps all four.
    copy.style.removeProperty("padding")
    if (sourceCopyPadding) {
      const edgeName = isStackedProjectBar() ? "" : side === "right" ? "left" : "right"
      for (const sideName of ["top", "right", "bottom", "left"]) {
        copy.style.setProperty(
          `padding-${sideName}`,
          sideName === edgeName ? "var(--content-edge-pad)" : sourceCopyPadding[sideName],
          "important",
        )
      }
    }
    copy.style.setProperty("animation", "none", "important")
    copy.style.setProperty("clip-path", "inset(0)", "important")
    // The title is printed on the bar and arrives with it, carried in by the
    // edge (a per-frame transform below): no fade, and no transition that
    // would smooth the transform behind the edge.
    copy.style.setProperty("opacity", "1", "important")
    copy.style.setProperty("transform", "none", "important")
    copy.style.setProperty("transition", "none", "important")
  }

  // The live card is hidden while the paint snapshot owns the transition.
  // Its resolved `visibility:hidden` must not be copied into the visible
  // snapshot descendants.
  for (const node of [ghost.querySelector(".project-media"), ghost.querySelector(".project-media > img"), copy]) {
    node?.style.removeProperty("visibility")
  }
  // The live card was already hidden when its styles were copied, so every
  // descendant carries an inline `visibility: hidden`. The title travels with
  // the surface. Meta and summary stay hidden here: they type in on the live
  // card at the hand-off, as body text does elsewhere.
  copy?.querySelectorAll(".project-preview-head, .project-preview-head > h2, .project-preview-head > h2 *")
    .forEach((node) => node.style.removeProperty("visibility"))

  ghost.style.left = `${viewportLeft}px`
  ghost.style.top = `${targetRect.top}px`
  ghost.style.width = `${viewportWidth}px`
  ghost.style.height = `${targetRect.height}px`
  ghost.style.setProperty("z-index", "80", "important")
  // The snapshot is moved out of `.catalog`, so reapply the resolved surface
  // instead of relying on custom properties that were inherited from that
  // containing tree.
  ghost.style.background = cardStyle.background
  ghost.style.color = cardStyle.color
  ghost.querySelector(".project-media")?.style.setProperty("background", cardStyle.backgroundColor)
  ghost.style.setProperty("--project-preview-ghost-start-top", `${startTop}px`)
  ghost.style.setProperty("--project-preview-ghost-start-right", `${startRight}px`)
  ghost.style.setProperty("--project-preview-ghost-start-bottom", `${startBottom}px`)
  ghost.style.setProperty("--project-preview-ghost-start-left", `${startLeft}px`)
  ghost.style.setProperty("--project-preview-surface-duration", `${duration}ms`)
  ghost.style.setProperty("--project-preview-copy-delay", `${Math.round(duration * 0.28)}ms`)
  ghost.style.setProperty("--project-preview-copy-duration", `${Math.round(duration * 0.5)}ms`)
  ghost.style.clipPath = `inset(${startTop}px ${startRight}px ${startBottom}px ${startLeft}px)`
  ghost.style.willChange = "clip-path"
  // The picture travels with the bar, so its own crop window (below, moving
  // with it) is its only crop: the static media box must not cut it at the
  // box's edge while it slides through. `contain: paint` (performance.css)
  // clips regardless of overflow.
  const ghostMedia = ghost.querySelector(".project-media")
  ghostMedia?.style.setProperty("overflow", "visible", "important")
  ghostMedia?.style.setProperty("contain", "none", "important")

  // The clone's bitmap is painted onto the live card's own image geometry (one
  // constant transform: in <body> the catalogue's preview inset does not
  // apply, so the clone's box is larger) and slides by the edge's remaining
  // travel. The target is measured after the clone enters the document,
  // because its containing block is then the viewport-sized ghost.
  const ghostImage = ghost.querySelector(".project-media > img")
  let pictureTarget = null
  let ghostScaleX = 1
  let ghostScaleY = 1
  let paintedImageTransform = { dx: 0, dy: 0, sx: 1, sy: 1 }
  const paintImageTransform = ({ dx, dy, sx, sy }) => {
    paintedImageTransform = {
      dx: Number(dx.toFixed(3)), dy: Number(dy.toFixed(3)),
      sx: Number(sx.toFixed(5)), sy: Number(sy.toFixed(5)),
    }
    const t = paintedImageTransform
    ghostImage.style.transform = `translate(${t.dx}px, ${t.dy}px) scale(${t.sx}, ${t.sy})`
  }
  if (ghostImage) {
    ghostImage.style.transformOrigin = "0 0"
    ghostImage.style.transform = "none"
  }

  let settled = false
  let settling = false
  let syncFrame = 0
  let surfaceStartedAt = 0
  let ruleOverlay = null
  let ghostOffsetX = 0
  const sign = side === "right" ? 1 : -1
  // The bar's clip as painted, read back from its CSS transition. Picture,
  // title, rules and the pushed row all ride this one edge rather than a
  // second clock: a clock started in JS trails the CSS transition by the
  // frame's start offset, and the content would lag the edge.
  const surfaceInset = () => (surfaceStartedAt && parseProjectPreviewInset(getComputedStyle(ghost).clipPath))
    || { top: startTop, right: startRight, bottom: startBottom, left: startLeft }
  // The constant transform that paints the clone's bitmap over the live card's
  // painted bitmap, and the live image box as its crop window. Re-read every
  // frame: header progress and font settling can still move the live card.
  const measurePictureTarget = () => {
    if (!ghostImage?.isConnected) return null
    // Undo our known translation/scale mathematically. Removing the transform,
    // forcing layout, reading twice, and restoring it on every animation frame
    // made the measurement itself an additional rendering workload.
    const painted = ghostImage.getBoundingClientRect()
    const t = paintedImageTransform
    const imageBox = {
      left: painted.left - t.dx * ghostScaleX,
      top: painted.top - t.dy * ghostScaleY,
      width: painted.width / t.sx,
      height: painted.height / t.sy,
    }
    if (imageBox.width <= 0 || imageBox.height <= 0) return null
    const ownPainted = projectPreviewPaintedRect(ghostImage, imageBox)
    const liveImage = card.querySelector(".project-media > img")
    const liveBox = liveImage ? projectPreviewRect(liveImage.getBoundingClientRect()) : null
    const livePainted = liveBox ? projectPreviewPaintedRect(liveImage, liveBox) : null
    // A bitmap without a natural size yet keeps the clone's own box.
    if (!ownPainted?.width || !livePainted?.width) return { to: { dx: 0, dy: 0, sx: 1, sy: 1 }, imageBox, cropTo: null }
    const scale = livePainted.width / ownPainted.width
    return {
      to: {
        dx: (livePainted.left - imageBox.left - (ownPainted.left - imageBox.left) * scale) / ghostScaleX,
        dy: (livePainted.top - imageBox.top - (ownPainted.top - imageBox.top) * scale) / ghostScaleY,
        sx: scale,
        sy: scale,
      },
      imageBox,
      cropTo: liveBox,
    }
  }
  // The picture at the live geometry, `shift` screen px along the bar's
  // travel. Its crop window travels with it.
  const carryPicture = (shift) => {
    if (!ghostImage) return
    pictureTarget = measurePictureTarget() || pictureTarget
    if (!pictureTarget) return
    const { to, imageBox, cropTo } = pictureTarget
    paintImageTransform({ dx: to.dx + shift / ghostScaleX, dy: to.dy, sx: to.sx, sy: to.sy })
    if (cropTo) {
      ghostImage.style.clipPath = projectPreviewCropInset(imageBox, paintedImageTransform, {
        left: cropTo.left + shift,
        top: cropTo.top,
        width: cropTo.width,
        height: cropTo.height,
      }, { x: ghostScaleX, y: ghostScaleY })
    } else ghostImage.style.removeProperty("clip-path")
  }
  // One frame of the push. `travel` is what the bar's leading edge still has
  // to cover: the bar's content sits that far back toward the card's side, and
  // the row copy sits the rest of the bar's width out on the far side, so the
  // two meet at the edge on every frame.
  const pushFrame = () => {
    const inset = surfaceInset()
    const travel = (side === "right" ? inset.left : inset.right) * ghostScaleX
    const shift = sign * travel
    carryPicture(shift)
    copy?.style.setProperty("transform", `translate3d(${(shift / ghostScaleX).toFixed(2)}px, 0, 0)`, "important")
    const originLeft = viewportLeft + ghostOffsetX
    ruleOverlay?.update({
      left: originLeft + inset.left * ghostScaleX,
      right: originLeft + (viewportWidth - inset.right) * ghostScaleX,
    })
    sourceLayer?.push(-sign * (viewportWidth * ghostScaleX - travel))
    // The cards below move to the bar's height on the same edge.
    footprint?.(travel / (viewportWidth * ghostScaleX))
  }
  const syncGhostToLiveCard = () => {
    syncFrame = 0
    if (settled || motionToken !== siteState.projectPreviewMotionId || !ghost.isConnected || !card.isConnected) return
    // The snapshot loop above writes four edge longhands with !important;
    // browsers serialize those as an `inset` shorthand on the clone. Clear
    // them again on every sync pass so the live content-edge proxy can size
    // the bitmap instead of leaving a stale first-frame width behind.
    clearSnapshotImageGeometry()
    // The real card remains the document/sticky anchor while the snapshot is
    // painted. Header progress, font settling, and responsive row reflow can
    // move that anchor by a few pixels after the first measurement. Follow
    // that change as a transform on the snapshot instead of changing its
    // layout box; this keeps the edge clip and the carried content
    // uninterrupted and makes the final handoff land on the exact live rect.
    const liveRect = card.getBoundingClientRect()
    const baseTop = targetRect.top
    const baseHeight = Math.max(1, targetRect.height)
    const baseWidth = Math.max(1, targetRect.width)
    const scaleX = liveRect.width > 0 ? liveRect.width / baseWidth : 1
    const scaleY = liveRect.height > 0 ? liveRect.height / baseHeight : 1
    ghostScaleX = Number.isFinite(scaleX) && scaleX > 0 ? scaleX : 1
    ghostScaleY = Number.isFinite(scaleY) && scaleY > 0 ? scaleY : 1
    const dx = Number.isFinite(liveRect.left) ? liveRect.left - targetRect.left : 0
    const dy = Number.isFinite(liveRect.top) ? liveRect.top - baseTop : 0
    // Anchor the correction at the same leading edge used by the clip. A
    // centered origin would move both edges when the live width settles (and
    // is especially visible when a scrollbar makes the target fractional).
    ghost.style.transformOrigin = "0 0"
    ghost.style.transform = `translate3d(${dx.toFixed(3)}px, ${dy.toFixed(3)}px, 0) scale(${scaleX.toFixed(5)}, ${scaleY.toFixed(5)})`
    ghostOffsetX = dx
    pushFrame()
    syncFrame = window.requestAnimationFrame(syncGhostToLiveCard)
  }
  const detach = () => {
    ghost.removeEventListener("transitionend", onTransitionEnd)
    window.clearTimeout(ghost.__projectPreviewExpandCleanupTimer)
    ghost.__projectPreviewExpandCleanupTimer = 0
  }
  const cleanup = () => {
    if (settled) return
    settled = true
    detach()
    if (syncFrame) {
      window.cancelAnimationFrame(syncFrame)
      syncFrame = 0
    }
    pictureTarget = null
    ruleOverlay?.remove()
    ruleOverlay = null
    sourceLayer?.remove()
    footprint?.(0)
    siteState.projectPreviewExpandGhosts.delete(ghost)
    if (card.__projectPreviewExpandGhost === ghost) card.__projectPreviewExpandGhost = null
    ghost.remove()
  }
  const settle = () => {
    if (settled || settling) return
    settling = true
    // Detach first so a final style pass cannot race a second transitionend.
    // The finalizer may keep the ghost for one paint while the real card is
    // committed underneath it; this is the visual handoff that prevents the
    // last-frame flash.
    detach()
    const deferCleanup = onSettled?.() === true
    if (!deferCleanup) cleanup()
  }
  const onTransitionEnd = (event) => {
    if (event.target !== ghost || !["clip-path", "-webkit-clip-path"].includes(event.propertyName)) return
    settle()
  }

  ghost.__projectPreviewExpandCleanup = cleanup
  ghost.__projectPreviewExpandCard = card
  card.__projectPreviewExpandGhost = ghost
  siteState.projectPreviewExpandGhosts.add(ghost)
  document.body.appendChild(ghost)
  ruleOverlay = createProjectPreviewRuleOverlay(card)
  if (ghostImage) {
    // Resolve the destination fit only after the snapshot is attached. The
    // expanded selectors (including the desktop contain rule) are scoped to
    // the document tree; a detached clone reports the compact source fit.
    // Paint the clone's bitmap with the live card's own fit and position: in
    // <body> the clone resolves the generic catalogue fit (cover), so it
    // would land on a different crop than the card it hands over to.
    const liveImageStyle = getComputedStyle(card.querySelector(".project-media > img") || ghostImage)
    ghostImage.style.setProperty("object-fit", liveImageStyle.objectFit.trim().toLowerCase(), "important")
    ghostImage.style.setProperty("object-position", liveImageStyle.objectPosition.trim() || "50% 50%", "important")
    ghostImage.style.willChange = "transform, clip-path"
    ghostImage.style.opacity = "1"
  }
  // Apply the first root correction and the first push frame synchronously
  // after the clone enters the document, so the first painted frame already
  // has every part in place: the bar a zero-width strip, its content one bar
  // width back, the row copy where the row was.
  syncGhostToLiveCard()
  ghost.addEventListener("transitionend", onTransitionEnd)
  ghost.__projectPreviewExpandCleanupTimer = window.setTimeout(settle, duration + 160)

  // Force the start strip to paint before releasing it toward the full bar.
  void ghost.offsetWidth
  window.requestAnimationFrame(() => {
    if (!ghost.isConnected || settled || motionToken !== siteState.projectPreviewMotionId) return
    ghost.dataset.projectPreviewExpandState = "target"
    ghost.style.clipPath = "inset(0px)"
    surfaceStartedAt = performance.now()
  })

  return ghost
}

// The bitmap's own painted rect: a contain fit's letterbox is not part of it.
function projectPreviewImageRect(card) {
  const image = card.querySelector(".project-media > img")
  if (!image) return null
  return projectPreviewBitmapRect(image, image.getBoundingClientRect())
}

function projectPreviewBitmapRect(image, rect, style = getComputedStyle(image)) {
  if (!rect.width || !rect.height) return null
  const contain = style.objectFit === "contain"
  // A cover image paints outside its element and clips that overflow. The
  // visible source is therefore the element box, not the larger natural
  // bitmap rectangle; using the latter makes a cover→contain opening start
  // several pixels above/aside from the clicked thumbnail. Contain still
  // benefits from the tighter natural-bitmap rect because its letterbox is
  // part of the visible layout.
  if (!contain || !image.naturalWidth || !image.naturalHeight) return {
    left: rect.left, top: rect.top, width: rect.width, height: rect.height,
    right: rect.left + rect.width, bottom: rect.top + rect.height,
  }
  const scale = Math.min(rect.width / image.naturalWidth, rect.height / image.naturalHeight)
  const width = image.naturalWidth * scale
  const height = image.naturalHeight * scale
  const position = style.objectPosition.split(" ")
  const offset = (value, space) => value.endsWith("%") ? space * parseFloat(value) / 100 : parseFloat(value) || 0
  return { left: rect.left + offset(position[0], rect.width - width), top: rect.top + offset(position[1] || "50%", rect.height - height), width, height }
}

// The whole painted bitmap for either fit the catalogue uses. A cover bitmap
// is larger than its element and cropped by it; a contain bitmap sits inside.
// Moving this rect with one uniform scale, and animating the crop window
// separately, is what keeps a picture from stretching between a cropped
// thumbnail and a whole-image preview.
function projectPreviewPaintedRect(image, rect, style = getComputedStyle(image)) {
  if (!rect?.width || !rect?.height || !image?.naturalWidth || !image?.naturalHeight) return null
  const fit = style.objectFit.trim().toLowerCase()
  if (fit !== "cover" && fit !== "contain") return null
  const scale = (fit === "cover" ? Math.max : Math.min)(rect.width / image.naturalWidth, rect.height / image.naturalHeight)
  const width = image.naturalWidth * scale
  const height = image.naturalHeight * scale
  const position = style.objectPosition.split(" ")
  const offset = (value, space) => (value?.endsWith("%") ? space * parseFloat(value) / 100 : parseFloat(value) || 0)
  const left = rect.left + offset(position[0] || "50%", rect.width - width)
  const top = rect.top + offset(position[1] || "50%", rect.height - height)
  return { left, top, width, height, right: left + width, bottom: top + height }
}

// clip-path inset, in the image's own (pre-transform) coordinates, that shows
// exactly the screen-space `window` while the image is painted with
// translate(dx, dy) scale(s) about its top-left corner.
function projectPreviewCropInset(box, descriptor, window, rootScale = { x: 1, y: 1 }) {
  const s = descriptor.sx || 1
  const toLocalX = (x) => ((x - box.left) / rootScale.x - descriptor.dx) / s
  const toLocalY = (y) => ((y - box.top) / rootScale.y - descriptor.dy) / s
  const width = box.width / rootScale.x
  const height = box.height / rootScale.y
  const left = Math.max(0, toLocalX(window.left))
  const top = Math.max(0, toLocalY(window.top))
  const right = Math.max(0, width - toLocalX(window.left + window.width))
  const bottom = Math.max(0, height - toLocalY(window.top + window.height))
  return `inset(${top.toFixed(2)}px ${right.toFixed(2)}px ${bottom.toFixed(2)}px ${left.toFixed(2)}px)`
}

// Computed styles a body-level copy of catalogue markup needs to keep its
// catalogue layout and type (its selectors are scoped to the catalogue).
const PROJECT_PREVIEW_SOURCE_PROPERTIES = [
  "display", "position", "box-sizing", "width", "height", "min-width", "min-height", "max-width", "max-height",
  "padding", "margin", "border-top", "border-right", "border-bottom", "border-left", "border-radius",
  "grid-template-columns", "grid-template-rows", "grid-column", "grid-row", "gap",
  "flex-direction", "flex-wrap", "flex-grow", "flex-shrink", "flex-basis", "order",
  "align-items", "align-content", "align-self", "justify-content", "justify-items", "justify-self",
  "font-family", "font-size", "font-weight", "font-style", "font-variant-numeric", "line-height", "letter-spacing",
  "text-align", "text-transform", "text-decoration", "white-space", "color",
  "background-color", "background-image", "background-size", "background-position", "background-repeat",
  "object-fit", "object-position", "aspect-ratio", "top", "right", "bottom", "left", "z-index",
  "opacity", "visibility", "overflow", "clip-path", "transform", "transform-origin", "filter",
]

// A 1-2px rule drawn by a pseudo-element, as painted: its page rect, colour,
// opacity, transform and origin, or null when it is not on screen. Rules sit
// on `left: 0; right: 0` with a `top` or a `bottom`, so an edge the browser
// reports as `auto` is resolved from the containing block (reading it as 0
// would put a row's bottom rule on its top edge).
function projectPreviewRuleLine(element, pseudo) {
  if (!element?.isConnected) return null
  const ps = getComputedStyle(element, pseudo)
  if (ps.content === "none" || ps.display === "none" || ps.visibility === "hidden" || Number(ps.opacity) <= 0) return null
  let block = element
  if (ps.position === "absolute" || ps.position === "fixed") {
    while (block && block !== document.body && getComputedStyle(block).position === "static") block = block.parentElement
    if (!block || block === document.body) block = document.documentElement
  }
  const box = block.getBoundingClientRect()
  const blockStyle = getComputedStyle(block)
  const length = (value) => Number.parseFloat(value)
  const innerWidth = block.clientWidth || box.width
  const innerHeight = block.clientHeight || box.height
  const left = Number.isFinite(length(ps.left)) ? length(ps.left) : 0
  const top = Number.isFinite(length(ps.top)) ? length(ps.top) : null
  let width = length(ps.width)
  if (!(width > 0)) width = innerWidth - left - (length(ps.right) || 0)
  let height = length(ps.height)
  if (!(height > 0)) height = innerHeight - (top ?? 0) - (length(ps.bottom) || 0)
  if (!(width > 0 && height > 0) || Math.min(width, height) > 2) return null
  const y = top ?? innerHeight - (length(ps.bottom) || 0) - height
  return {
    rect: {
      left: box.left + (length(blockStyle.borderLeftWidth) || 0) + left + window.scrollX,
      top: box.top + (length(blockStyle.borderTopWidth) || 0) + y + window.scrollY,
      width,
      height,
    },
    color: ps.backgroundColor,
    opacity: ps.opacity,
    transform: ps.transform,
    origin: ps.transformOrigin,
  }
}

// One rule as a plain element at its painted page rect, for a body-level layer.
function projectPreviewRuleElement(line, offset = { left: 0, top: 0 }) {
  const element = document.createElement("span")
  element.style.cssText = `position:absolute;display:block;margin:0;left:${line.rect.left - offset.left}px;top:${line.rect.top - offset.top}px;width:${line.rect.width}px;height:${line.rect.height}px;background:${line.color};opacity:${line.opacity};transform-origin:${line.origin || "center"};transform:${line.transform || "none"}`
  return element
}

// The close's half of the rule hand-over. The open pushes the rules the bar
// stands in for out with the row (createProjectPreviewSourceLayer); the close
// brings them back the same way: each one the compact commit draws again
// (`[element, pseudo]`, an ::after) is copied onto a body-level layer that
// rides in with the returning card, and the live rule stays hidden until the
// card has landed on it. Page coordinates, so a scroll moves them with the row.
function carryProjectPreviewRules(rules) {
  const lines = []
  for (const [element, pseudo] of rules || []) {
    if (pseudo !== "::after") continue
    const line = projectPreviewRuleLine(element, pseudo)
    if (!line) continue
    element.setAttribute("data-project-preview-rule-carried", "true")
    lines.push({ element, line })
  }
  if (!lines.length) return null
  const layer = document.createElement("div")
  layer.className = "project-preview-carried-rules"
  layer.setAttribute("aria-hidden", "true")
  layer.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;margin:0;padding:0;overflow:visible;pointer-events:none;z-index:19"
  for (const { line } of lines) layer.append(projectPreviewRuleElement(line))
  document.body.append(layer)
  return {
    shift(transform) { layer.style.transform = transform },
    remove() {
      layer.remove()
      for (const { element } of lines) element.removeAttribute("data-project-preview-rule-carried")
    },
  }
}

// The row as it was clicked. Committing the expanded layout hides the clicked
// card, its caption and rules and, in paired columns, its sibling, all on the
// click frame. This copy keeps them on screen (z 19: above the catalogue,
// under the header and the clone) and is what the opening bar pushes: it
// slides out on the far side as one piece, edge against the bar's edge, the
// reverse of a close pulling the live row back in.
function createProjectPreviewSourceLayer(card) {
  const row = card?.closest(".project-row")
  const rowRect = row?.getBoundingClientRect()
  if (!row || !rowRect || rowRect.width <= 0 || rowRect.height <= 0) return null
  const page = { left: rowRect.left + window.scrollX, top: rowRect.top + window.scrollY, width: rowRect.width, height: rowRect.height }
  const body = row.cloneNode(true)
  // Pair children now: the commit may add or move children of the live row.
  const childPairs = [...row.children].map((child, index) => [child, body.children[index]])
  const originals = [row, ...row.querySelectorAll("*")]
  const clones = [body, ...body.querySelectorAll("*")]
  const lines = []
  originals.forEach((original, index) => {
    const clone = clones[index]
    if (!clone) return
    const style = getComputedStyle(original)
    for (const name of PROJECT_PREVIEW_SOURCE_PROPERTIES) clone.style.setProperty(name, style.getPropertyValue(name), "important")
    clone.style.setProperty("animation", "none", "important")
    clone.style.setProperty("transition", "none", "important")
    if (original instanceof HTMLCanvasElement) {
      try { clone.getContext("2d")?.drawImage(original, 0, 0) } catch {}
    }
    // Rules are pseudo-elements, and catalogue selectors do not reach <body>:
    // carry each 1-2px line over as an element at its painted position.
    for (const pseudo of ["::before", "::after"]) {
      const line = projectPreviewRuleLine(original, pseudo)
      if (line) lines.push({ ...line, owner: clone, original, pseudo })
    }
  })
  // The rule above the row belongs to the row before it, and the commit hides
  // it (the bar's own top rule takes over that seam). It is the rule the
  // clicked card sat under, so it leaves with the pushed row, edge against the
  // bar, instead of vanishing on the click frame.
  const previousRow = row.previousElementSibling?.classList?.contains("project-row") ? row.previousElementSibling : null
  const ruleAbove = previousRow ? projectPreviewRuleLine(previousRow, "::after") : null
  if (ruleAbove) lines.push({ ...ruleAbove, owner: null, original: previousRow, pseudo: "::after" })
  for (const node of clones) {
    node.removeAttribute("id")
    node.removeAttribute("data-project-card")
    node.removeAttribute("href")
  }
  body.querySelectorAll("iframe, video").forEach((node) => node.remove())
  body.querySelectorAll("img").forEach((image) => {
    image.loading = "eager"
    image.decoding = "sync"
  })
  body.className = "project-preview-source-layer"
  const place = (element) => {
    element.setAttribute("aria-hidden", "true")
    element.inert = true
    element.style.setProperty("position", "absolute", "important")
    element.style.setProperty("left", `${page.left}px`, "important")
    element.style.setProperty("top", `${page.top}px`, "important")
    element.style.setProperty("width", `${page.width}px`, "important")
    element.style.setProperty("height", `${page.height}px`, "important")
    element.style.setProperty("margin", "0px", "important")
    element.style.setProperty("z-index", "19", "important")
    element.style.setProperty("pointer-events", "none", "important")
    element.style.setProperty("transform", "none", "important")
  }
  place(body)
  const lineLayer = document.createElement("div")
  lineLayer.className = "project-preview-source-layer project-preview-source-lines"
  place(lineLayer)
  lineLayer.style.setProperty("overflow", "visible", "important")
  for (const line of lines) {
    line.element = projectPreviewRuleElement(line, page)
    lineLayer.append(line.element)
  }
  document.body.append(body, lineLayer)

  return {
    // After the commit: keep only what the commit hid. A sibling that is still
    // displayed (one column) stays live and keeps its own muting motion.
    prune() {
      childPairs.forEach(([child, clone]) => {
        if (child === card || !clone || !child.isConnected) return
        const rect = child.getBoundingClientRect()
        if (rect.width <= 0 || rect.height <= 0 || getComputedStyle(child).visibility === "hidden") return
        for (const line of lines) {
          if (line.owner && (line.owner === clone || clone.contains(line.owner))) line.element.remove()
        }
        // Every node carries an inline `visibility: visible` from the copy,
        // so hiding the card alone would leave its children painting.
        for (const node of [clone, ...clone.querySelectorAll("*")]) node.style.setProperty("visibility", "hidden", "important")
      })
      // Likewise for rules: one the commit leaves on screen stays live (a
      // second, pushed copy of it would slide over it); only the rules the
      // commit hid leave with the row. The clicked card's own are under the
      // clone either way.
      for (const line of lines) {
        if (!line.element.isConnected || line.original === card || card.contains(line.original)) continue
        if (projectPreviewRuleLine(line.original, line.pseudo)) line.element.remove()
      }
    },
    // Pushed by the opening bar: the copied row and its rules slide together.
    push(shift) {
      const value = `translate3d(${shift.toFixed(2)}px, 0, 0)`
      for (const layer of [body, lineLayer]) layer.style.setProperty("transform", value, "important")
    },
    remove() {
      body.remove()
      lineLayer.remove()
    },
  }
}

// Computed `inset()` clip as four px edges (the shorthand may hold 1-4 values).
function parseProjectPreviewInset(value) {
  const match = /inset\(([^)]*)\)/.exec(value || "")
  if (!match) return null
  const parts = match[1].split(/\s+round\s+/)[0].trim().split(/\s+/).map(parseFloat)
  if (!parts.length || parts.some((part) => !Number.isFinite(part))) return null
  const [top, right = top, bottom = top, left = right] = parts
  return { top, right, bottom, left }
}

// The expanded card's top and bottom rules are the moving bar's own edges:
// 1px lines spanning exactly the bar's painted width (`span`, screen x of its
// current left and right edge), so they arrive and leave with the slab. The
// clone cannot carry them: its pseudo-element rules resolve to catalogue-only
// geometry on its clipped edge, so the live rules used to appear in one frame
// at the hand-off. Each frame reads the live card's ::before/::after, so the
// lines land exactly where the real rules are (and stay off where the header
// owns the seam).
function createProjectPreviewRuleOverlay(card) {
  const layer = document.createElement("div")
  layer.className = "project-preview-motion-rules"
  layer.setAttribute("aria-hidden", "true")
  const lines = ["::before", "::after"].map((pseudo) => {
    const line = document.createElement("div")
    line.style.cssText = "position:fixed;left:0;top:0;width:0;height:1px;margin:0;padding:0;pointer-events:none;z-index:81"
    layer.append(line)
    return { pseudo, line }
  })
  document.body.appendChild(layer)
  return {
    update(span) {
      if (!card.isConnected || !span) return
      const rect = card.getBoundingClientRect()
      for (const { pseudo, line } of lines) {
        const style = getComputedStyle(card, pseudo)
        const thickness = parseFloat(style.height) || 0
        const visible = style.content !== "none" && style.display !== "none" && Number(style.opacity) > 0 && thickness > 0 && thickness <= 2
        line.style.display = visible ? "block" : "none"
        if (!visible) continue
        const left = rect.left + (parseFloat(style.left) || 0)
        const right = left + (parseFloat(style.width) || rect.width)
        const from = Math.max(left, span.left)
        line.style.left = `${from}px`
        line.style.top = `${rect.top + (parseFloat(style.top) || 0)}px`
        line.style.width = `${Math.max(0, Math.min(right, span.right) - from)}px`
        line.style.height = `${parseFloat(style.height) || 1}px`
        line.style.background = style.backgroundColor
        line.style.opacity = style.opacity
      }
    },
    remove() { layer.remove() },
  }
}

// While a clone owns an open or close, the live card must paint nothing.
// Several responsive and filter-restore rules force its picture back to
// `visibility: visible !important`, which left a second copy of the picture
// under the moving one. Inline !important outranks every one of them, and the
// previous inline value is restored exactly.
function hideLiveProjectPreviewLayers(card, hidden) {
  if (!card) return
  card.querySelectorAll(".project-media > img, .project-media canvas, .project-media video, .project-halftone").forEach((node) => {
    if (hidden) {
      if (node.__projectPreviewHiddenBy) return
      node.__projectPreviewHiddenBy = { value: node.style.getPropertyValue("visibility"), priority: node.style.getPropertyPriority("visibility") }
      node.style.setProperty("visibility", "hidden", "important")
    } else if (node.__projectPreviewHiddenBy) {
      const previous = node.__projectPreviewHiddenBy
      node.__projectPreviewHiddenBy = null
      if (previous.value) node.style.setProperty("visibility", previous.value, previous.priority)
      else node.style.removeProperty("visibility")
    }
  })
}

function runProjectPreviewMotion(card, from, to, { expanding, imageFrom, imageTo, onSettled }) {
  const duration = expanding ? projectPreviewSurfaceDurationMs() : projectPreviewSurfaceRetractDurationMs()
  const easing = getComputedStyle(document.documentElement).getPropertyValue("--project-preview-surface-ease").trim() || "ease"
  const base = expanding ? to : from
  const compact = expanding ? from : to
  const side = card?.dataset?.cardSide === "right" ? "right" : "left"
  // Opening is a directional full-bleed wipe. The leading edge stays flush
  // with the side the source card occupies while the surface grows toward the
  // opposite edge. The old two-sided inset made the first frame a small box
  // between both card edges, which read as a corner-originating pop.
  const expandInset = side === "right"
    ? `inset(0px 0px 0px ${Math.max(0, compact.left - base.left)}px)`
    : `inset(0px ${Math.max(0, base.right - compact.right)}px 0px 0px)`
  const collapseInset = side === "right"
    ? `inset(0px 0px 0px ${Math.max(0, compact.left - base.left)}px)`
    : `inset(0px ${Math.max(0, base.right - compact.right)}px 0px 0px)`
  const inset = expanding ? expandInset : collapseInset
  const expandShift = "translateY(0px)"
  // The surface stays on one horizontal track in both directions. A vertical
  // FLIP offset here is what made the otherwise horizontal bar read as a
  // top-to-bottom drop.
  const collapseShift = "translateY(0px)"
  const frames = [{ clipPath: inset, transform: expanding ? expandShift : collapseShift }, { clipPath: "inset(0px 0px 0px 0px)", transform: expandShift }]
  if (!expanding) {
    frames[0] = { clipPath: "inset(0px 0px 0px 0px)", transform: "translateY(0px)" }
    frames[1] = { clipPath: collapseInset, transform: collapseShift }
  }
  const motion = { animations: [], nodes: [] }
  card.__projectPreviewMotion = motion
  const animate = (element, keyframes, timing = {}) => {
    const animation = element.animate(keyframes, { duration, easing, fill: "both", ...timing })
    motion.animations.push(animation)
    return animation
  }
  const surface = animate(card, frames)
  const copy = card.querySelector(".project-preview-copy")
  if (copy) {
    const frames = [{ opacity: 0, transform: `translateX(${card.dataset.cardSide === "right" ? -12 : 12}px)` }, { opacity: 1, transform: "translateX(0px)" }]
    if (!expanding) frames.reverse()
    animate(copy, frames, { delay: expanding ? duration * 0.12 : 0, duration: duration * (expanding ? 0.68 : 0.45) })
  }
  const image = card.querySelector(".project-media > img")
  if (image && (!imageFrom || !imageTo) && (imageFrom || imageTo)) {
    // A phone preview exchanges its image for a text panel. Keep only the
    // bitmap at its natural ratio during that exchange, without cloning a
    // card or introducing another layout/geometry owner.
    const rect = imageFrom || imageTo
    const bitmap = image.cloneNode()
    bitmap.removeAttribute("id")
    bitmap.className = "project-preview-motion-image"
    bitmap.setAttribute("aria-hidden", "true")
    bitmap.style.cssText = `position:absolute;pointer-events:none;z-index:4;object-fit:contain;left:${rect.left - base.left}px;top:${rect.top - compact.top}px;width:${rect.width}px;height:${rect.height}px;max-width:none;max-height:none;`
    card.appendChild(bitmap)
    motion.nodes.push(bitmap)
    animate(bitmap, expanding ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: duration * 0.5, delay: expanding ? 0 : duration * 0.35 })
  }
  if (image && imageFrom && imageTo) {
    const resting = expanding ? imageTo : imageFrom
    const moved = expanding ? imageFrom : imageTo
    const scale = moved.width / resting.width
    const box = image.getBoundingClientRect()
    const dx = moved.left - box.left - (resting.left - box.left) * scale
    const cardDeltaY = expanding ? 0 : compact.top - base.top
    const dy = moved.top - box.top - (resting.top - box.top) * scale - cardDeltaY
    const transform = `translate(${dx}px, ${dy}px) scale(${scale})`
    animate(image, expanding
      ? [{ transformOrigin: "0 0", transform }, { transformOrigin: "0 0", transform: "none" }]
      : [{ transformOrigin: "0 0", transform: "none" }, { transformOrigin: "0 0", transform }])
  }
  surface.finished.then(() => {
    if (card.__projectPreviewMotion !== motion) return
    // Commit final layout while the last frame still covers it. Removing all
    // effects in this same task makes the handoff invisible to the renderer.
    onSettled()
    if (card.__projectPreviewMotion === motion) clearProjectPreviewExpandGhostState(card)
  }).catch(() => {}) // Cancellation belongs to the next interaction.
}

function measureCollapsedProjectPreview(card) {
  const row = card.closest(".project-row")
  const rowPreview = row?.classList.contains("has-project-preview")
  card.classList.remove("is-project-preview")
  if (rowPreview) row.classList.remove("has-project-preview")
  const rect = projectPreviewRect(card.getBoundingClientRect())
  const image = projectPreviewImageRect(card)
  card.classList.add("is-project-preview")
  if (rowPreview) row.classList.add("has-project-preview")
  return { rect, image }
}

// The close is the open's push played backwards: the bar slides back out to
// the viewport edge on the card's side, ending as a full-height zero-width
// strip there, on one retract over the surface curve (styles.css,
// `project-preview-stage-retract`). A bar pinned under the header leaves the
// same way: its snapshot sits in the viewport, and its compact row, in the
// page under it, is pulled back in edge against edge like any other.
function applyProjectPreviewExitTarget(exitMotion) {
  if (!exitMotion?.ghost?.isConnected) return
  const { ghost, sourceRect } = exitMotion
  const right = ghost.dataset.projectPreviewMotionSide === "right"
  ghost.style.setProperty("--project-preview-exit-left", `${right ? sourceRect.width : 0}px`)
  ghost.style.setProperty("--project-preview-exit-right", `${right ? 0 : sourceRect.width}px`)
  ghost.style.setProperty("--project-preview-exit-top", "0px")
  ghost.style.setProperty("--project-preview-exit-bottom", "0px")
  ghost.setAttribute("data-project-preview-exiting", "true")
}

function clearProjectPreviewExitGhosts() {
  siteState.projectPreviewTransitionIntent = null
  document.querySelectorAll("[data-project-preview-motion]").forEach(clearProjectPreviewExpandGhostState)
  for (const ghost of [...siteState.projectPreviewExpandGhosts]) {
    ghost.__projectPreviewExpandCleanup?.()
    ghost.__projectPreviewExpandCard?.removeAttribute("data-project-preview-expand-ghosting")
    ghost.remove()
  }
  siteState.projectPreviewExpandGhosts.clear()
  delete document.documentElement.dataset.projectPreviewTransition
  for (const ghost of [...siteState.projectPreviewExitGhosts]) {
    ghost.__projectPreviewExitCleanup?.()
    releaseProjectPreviewExitSource(ghost)
    ghost.remove()
  }
  siteState.projectPreviewExitGhosts.clear()
}

function releaseProjectPreviewExitSource(ghost) {
  window.clearTimeout(ghost?.__projectPreviewExitSourceRevealTimer)
  if (ghost) ghost.__projectPreviewExitSourceRevealTimer = 0
  revealProjectPreviewExitSourceRow(ghost)
  ghost?.__projectPreviewExitSourceCard?.classList.remove("is-project-preview-exit-source-card")
  hideLiveProjectPreviewLayers(ghost?.__projectPreviewExitSourceCard, false)
}

function revealProjectPreviewExitSourceRow(ghost) {
  ghost?.__projectPreviewExitSourceRow?.classList.remove("is-project-preview-exit-source")
}

function runProjectPreviewExitGhost(
  exitMotion,
  targetCard,
  { clearTransition = false, motionId = 0, fade = false, onCleaned = null } = {},
) {
  if (!exitMotion?.ghost?.isConnected) {
    releaseProjectPreviewExitSource(exitMotion?.ghost)
    if (clearTransition && motionId === siteState.projectPreviewMotionId) {
      delete document.documentElement.dataset.projectPreviewTransition
    }
    onCleaned?.()
    return
  }

  const { ghost } = exitMotion
  if (fade) ghost.setAttribute("data-project-preview-exit-mode", "switching")
  else {
    applyProjectPreviewExitTarget(exitMotion)
    // The animation's clock starts on the last frame before the input, and
    // building the snapshot takes a few frames more: the bar was already a
    // fifth of the way out on the first frame anyone saw. Start the clock on
    // that frame, ahead of everything below that reads the painted clip.
    window.requestAnimationFrame(() => {
      const retract = ghost.getAnimations?.().find((animation) => animation.animationName)
      if (retract) retract.currentTime = 0
    })
  }

  // The open's push played backwards. The bar's picture and title ride its
  // retreating edge out to the card's side, and the compact row, committed
  // underneath, is pulled back in from the far side, edge against edge. Both
  // read the retract's painted clip on every frame, so nothing trails it.
  const side = ghost.dataset.projectPreviewMotionSide === "right" ? "right" : "left"
  const sign = side === "right" ? 1 : -1
  const exitWidth = exitMotion.sourceRect.width
  const exitClip = () => parseProjectPreviewInset(getComputedStyle(ghost).clipPath) || { top: 0, right: 0, bottom: 0, left: 0 }
  if (!fade) {
    // A stacked bar may be folded, its picture box and type already moved by
    // transforms: the edge's shift goes on top of whatever each one carries.
    const carried = [ghost.querySelector(exitMotion.stacked ? ".project-media" : ".project-media > img"), ghost.querySelector(".project-preview-copy")]
      .filter(Boolean)
      .map((node) => ({ node, base: exitMotion.stacked ? node.style.getPropertyValue("transform").replace(/^none$/, "") : "" }))
    const row = targetCard?.closest?.(".project-row") || null
    // What the open pushed out is what comes back: the whole row, or, where a
    // sibling stayed on screen beside the bar (one column), the card alone.
    const pulled = row && exitMotion.siblingsStay && targetCard ? targetCard : row
    const inline = []
    const holdInline = (element, name, value) => {
      inline.push([element, name, element.style.getPropertyValue(name), element.style.getPropertyPriority(name)])
      if (value !== undefined) element.style.setProperty(name, value, "important")
    }
    if (pulled) holdInline(pulled, "transform")
    if (pulled && pulled !== row) {
      // The card travels outside its row's box, which paint containment would
      // cut; and the card's own transform transition would trail every frame.
      holdInline(row, "contain", "layout")
      holdInline(pulled, "transition", "none")
    }
    // The rules the bar stood in for come back with the returning card, edge
    // against the retreating bar, rather than being drawn at once. A row
    // pulled whole already carries its own bottom rule.
    const rules = pulled
      ? carryProjectPreviewRules((exitMotion.hiddenRules || []).filter(([element]) => !(pulled === row && element === row)))
      : null
    let pushFrame = 0
    // The live row is on screen under the retract from its first frame, set
    // out on the far side below before that frame paints.
    if (pulled) releaseProjectPreviewExitSource(ghost)
    const push = () => {
      pushFrame = 0
      if (!ghost.isConnected) return
      const clip = exitClip()
      const travelled = side === "right" ? clip.left : clip.right
      const shift = `translate3d(${(sign * travelled).toFixed(2)}px, 0, 0)`
      for (const { node, base } of carried) node.style.setProperty("transform", `${shift} ${base}`.trim(), "important")
      const back = `translate3d(${(-sign * (exitWidth - travelled)).toFixed(2)}px, 0, 0)`
      pulled?.style.setProperty("transform", back, "important")
      rules?.shift(back)
      exitMotion.footprint?.(1 - travelled / Math.max(1, exitWidth))
      pushFrame = window.requestAnimationFrame(push)
    }
    push()
    ghost.__projectPreviewExitImageCleanup = () => {
      if (pushFrame) window.cancelAnimationFrame(pushFrame)
      pushFrame = 0
      // In the order held: the transform lands while `transition: none` still
      // stands, so the card's own transform transition has nothing to play.
      for (const [element, name, value, priority] of inline) {
        if (value || priority) element.style.setProperty(name, value, priority)
        else element.style.removeProperty(name)
      }
      inline.length = 0
      rules?.remove()
      exitMotion.footprint?.(0)
    }
  }

  let exitRules = null
  let exitRulesFrame = 0
  let cleaned = false
  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    if (exitRulesFrame) window.cancelAnimationFrame(exitRulesFrame)
    exitRulesFrame = 0
    exitRules?.remove()
    exitRules = null
    window.clearTimeout(ghost.__projectPreviewExitCleanupTimer)
    ghost.removeEventListener("animationend", handleAnimationEnd)
    ghost.removeEventListener("transitionend", handleTransitionEnd)
    ghost.__projectPreviewExitImageCleanup?.()
    ghost.__projectPreviewExitImageCleanup = null
    releaseProjectPreviewExitSource(ghost)
    siteState.projectPreviewExitGhosts.delete(ghost)
    ghost.remove()
    if (clearTransition && motionId === siteState.projectPreviewMotionId) {
      delete document.documentElement.dataset.projectPreviewTransition
      refreshAfterProjectPreviewChange()
    }
    onCleaned?.()
  }
  const handleAnimationEnd = (event) => {
    if (event.target !== ghost) return
    cleanup()
  }
  const handleTransitionEnd = (event) => {
    if (event.target !== ghost || event.propertyName !== "opacity") return
    cleanup()
  }

  ghost.addEventListener("animationend", handleAnimationEnd)
  ghost.addEventListener("transitionend", handleTransitionEnd)
  ghost.__projectPreviewExitCleanup = cleanup
  if (!fade) {
    // The bar's rules are its edges and leave with it: each frame they span
    // the retract's painted clip. Left to the clip itself, the bottom rule was
    // cut away on the close's first frame.
    exitRules = createProjectPreviewRuleOverlay(ghost)
    ghost.setAttribute("data-project-preview-rules-overlaid", "true")
    const tickRules = () => {
      exitRulesFrame = 0
      if (cleaned || !ghost.isConnected || !exitRules) {
        exitRules?.remove()
        exitRules = null
        return
      }
      const clip = exitClip()
      const left = ghost.getBoundingClientRect().left
      exitRules.update({ left: left + clip.left, right: left + exitWidth - clip.right })
      exitRulesFrame = window.requestAnimationFrame(tickRules)
    }
    tickRules()
  }
  if (fade) {
    ghost.__projectPreviewExitSourceRevealTimer = window.setTimeout(() => {
      ghost.__projectPreviewExitSourceRevealTimer = 0
      if (!ghost.isConnected || motionId !== siteState.projectPreviewMotionId) return
      revealProjectPreviewExitSourceRow(ghost)
    }, catalogFilterDuration(PROJECT_PREVIEW_EXIT_SOURCE_REVEAL_MS))
    // Let the outgoing snapshot paint once before fading it out.
    window.requestAnimationFrame(() => {
      if (!ghost.isConnected || motionId !== siteState.projectPreviewMotionId) return
      ghost.style.opacity = "0"
    })
  }
  const exitTransitionMs = fade
    ? projectPreviewExitFadeDurationMs()
    : projectPreviewSurfaceRetractDurationMs()
  if (fade) {
    // Keep a faded snapshot mounted for a short settle buffer so late
    // geometry updates never pop through before the reveal completes.
    ghost.__projectPreviewExitCleanupTimer = window.setTimeout(cleanup, catalogFilterDuration(exitTransitionMs + 80))
    return
  }
  // A retract hands the card back on the frame its surface lands, which is
  // when its animation reports its end (handleAnimationEnd). Holding the
  // snapshot for a settle buffer left it hanging in place after it had visibly
  // arrived; a timer from the input task cut it short under load. The timer is
  // only for an animation that never runs.
  ghost.__projectPreviewExitCleanupTimer = window.setTimeout(cleanup, catalogFilterDuration(exitTransitionMs) + 320)
}

function clearProjectPreviewExpandMotion(card) {
  if (!card) return

  card.removeAttribute("data-project-preview-expanding")
  delete card.dataset.projectPreviewMotionSide
  card.style.removeProperty("--project-preview-start-left")
  card.style.removeProperty("--project-preview-start-right")
}

// A bar that comes in is hidden behind its snapshot, and what is hidden loses
// the keyboard. It gets it back when it stands there, or the next Enter has
// nothing to open.
function returnKeyboardToBar(card) {
  if (!card.__hadKeyboard) return
  card.__hadKeyboard = false
  if (card.isConnected && (!document.activeElement || document.activeElement === document.body)) card.focus({ preventScroll: true })
}

function finalizeProjectPreviewExpand(card, motionId) {
  if (!card?.isConnected || motionId !== siteState.projectPreviewMotionId) return

  const ghost = card.__projectPreviewExpandGhost
  card.setAttribute("data-project-preview-ready", "true")
  card.removeAttribute("data-project-preview-expand-ghosting")
  // The live card takes over under the still-complete clone.
  hideLiveProjectPreviewLayers(card, false)
  // Measured with its type complete; from here on it types in.
  if (isStackedProjectBar()) stackedProjectBarPlan(card, { measure: true })
  // The bar has landed; the picture's own motion plays now.
  pictureRelayPlay(card)
  // Meta and summary arrive by the site's typewriter rather than in one
  // frame: reset to the first character here, typing on after the clone lifts.
  card.querySelectorAll(".project-preview-copy .project-preview-meta, .project-preview-copy .project-preview-summary")
    .forEach((block) => window.__redTypewriter?.retype(block))
  delete document.documentElement.dataset.projectPreviewTransition
  refreshAfterProjectPreviewChange()
  flushProjectPreviewTransitionIntent()
  if (!activeProjectDetailDrawer()) draftProjectDetailDrawer(card)
  if (ghost?.isConnected) {
    // Let the committed card and the coalesced rule/footer layout pass paint
    // under the still-complete snapshot. The layout pass itself schedules one
    // more frame, so a single RAF cleanup still exposed its repaint; the
    // second RAF keeps the handoff covered through that frame.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (card.isConnected && motionId === siteState.projectPreviewMotionId) {
          clearProjectPreviewExpandGhostState(card)
          returnKeyboardToBar(card)
        } else {
          ghost.__projectPreviewExpandCleanup?.()
        }
      })
    })
    return true
  }
  clearProjectPreviewExpandGhostState(card)
  returnKeyboardToBar(card)
}

function cancelProjectPreviewAnchor() {
  siteState.projectPreviewAnchorToken += 1
  if (siteState.projectDetailDrawer) siteState.projectDetailDrawer.scrollsPage = false
  if (siteState.projectPreviewAnchorFrame) {
    cancelAnimationFrame(siteState.projectPreviewAnchorFrame)
  }
  siteState.projectPreviewAnchorFrame = 0
  if (!document.documentElement.dataset.projectPreviewAnchor) return
  delete document.documentElement.dataset.projectPreviewAnchor
  publishHeaderMotionState()
}

function cancelProjectPreviewScrollMotion() {
  const wasCentering = Boolean(siteState.projectPreviewScrollCard)
  if (siteState.projectPreviewScrollFrame) {
    cancelAnimationFrame(siteState.projectPreviewScrollFrame)
    siteState.projectPreviewScrollFrame = 0
  }
  siteState.projectPreviewScrollToken += 1
  siteState.projectPreviewScrollCard = null
  siteState.projectPreviewScrollFinish = null
  if (wasCentering) siteState.projectPreviewTransitionIntent = null
  restoreProjectPreviewScrollBehavior()
  delete document.documentElement.dataset.projectPreviewScrollMotion
  // The loop said "moving" in every frame; stopped halfway, it has to say it
  // is over, or everything that waits for that goes on waiting (and looping).
  if (wasCentering) publishHeaderMotionState()
}

function restoreProjectPreviewScrollBehavior() {
  if (siteState.projectPreviewScrollPreviousBehavior === null) return
  document.documentElement.style.scrollBehavior = siteState.projectPreviewScrollPreviousBehavior
  siteState.projectPreviewScrollPreviousBehavior = null
}

function projectPreviewCardCenterTargetY(card) {
  if (!card?.isConnected) return null
  const rect = card.getBoundingClientRect()
  if (!Number.isFinite(rect.top) || rect.height <= 0) return null

  const viewportHeight = Math.max(
    window.innerHeight || 0,
    document.documentElement.clientHeight || 0,
    1,
  )
  // Keep the card in the readable band below the site chrome. During the
  // pre-expand scroll the header may compact, so this is recalculated every
  // frame instead of locking the card to a stale top offset.
  const headerBottom = clamp(
    Math.max(
      siteState.headerVisualBottom || 0,
      siteState.headerVisualBottom || 0,
      readHeaderMetrics().compactHeight || 0,
    ),
    0,
    Math.max(0, viewportHeight - 1),
  )
  const readableCenter = headerBottom + (viewportHeight - headerBottom) * 0.5
  const scrollY = window.scrollY || window.pageYOffset || 0
  // Its bar will start at the rule above the card: the row's upper edge, or
  // the card's own where it stands under another one in its row.
  const under = isStackedProjectBar() && card.previousElementSibling?.matches(".project-card")
  const barTop = (under ? null : card.closest(".project-row")?.getClientRects()[0]?.top) ??
    rect.top - (Number.parseFloat(getComputedStyle(card).marginTop) || 0)
  // A card taller than the band (a phone held sideways) stops at the header:
  // any further and its bar would open already folded.
  return clamp(
    scrollY + Math.min(rect.top + rect.height * 0.5 - readableCenter, barTop - headerBottom),
    0,
    pageMaxScrollY(),
  )
}

function smoothScrollProjectPreviewCardToCenter(card, onComplete) {
  const targetY = projectPreviewCardCenterTargetY(card)
  if (!Number.isFinite(targetY)) {
    onComplete?.()
    return
  }

  cancelProjectPreviewScrollMotion()
  cancelProjectPreviewAnchor()
  // A section-scroll or the scroll magnet must not compete with the
  // intentional centring pass. Both can otherwise rewrite scrollY between
  // frames and make the card appear to hesitate before preview starts.
  const suppressDuration = 620 + projectPreviewSurfaceDurationMs() + 400
  cancelSectionScroll({ suppressMagnet: suppressDuration })
  window.__RED_SCROLL_MAGNET__?.cancel?.({ suppress: suppressDuration })
  // scrollTo(auto) otherwise inherits html's smooth scrolling and starts a
  // second native animation for every RAF. Complete the actual scroll here,
  // before preview reflow, instead of merely scheduling its destination.
  siteState.projectPreviewScrollPreviousBehavior = document.documentElement.style.scrollBehavior
  document.documentElement.style.scrollBehavior = "auto"
  const token = siteState.projectPreviewScrollToken
  siteState.projectPreviewScrollCard = card
  const startY = window.scrollY || window.pageYOffset || 0
  const distance = targetY - startY
  const duration = prefersReducedMotion()
    ? 1
    : clamp(220 + Math.abs(distance) * 0.18, 220, 620)

  // `stay`: the reader has taken the page over. The card that was chosen still
  // opens, where the page stands.
  const finish = ({ stay = false } = {}) => {
    if (token !== siteState.projectPreviewScrollToken) return
    const finalTarget = stay ? Number.NaN : projectPreviewCardCenterTargetY(card)
    if (Number.isFinite(finalTarget)) {
      window.scrollTo({ top: finalTarget, left: 0, behavior: "auto" })
    }
    if (siteState.projectPreviewScrollFrame) cancelAnimationFrame(siteState.projectPreviewScrollFrame)
    siteState.projectPreviewScrollFrame = 0
    siteState.projectPreviewScrollToken += 1
    siteState.projectPreviewScrollCard = null
    siteState.projectPreviewScrollFinish = null
    restoreProjectPreviewScrollBehavior()
    delete document.documentElement.dataset.projectPreviewScrollMotion
    syncScrollDrivenVisuals({ publishMoving: false })
    onComplete?.()
  }

  if (Math.abs(distance) <= 1.5 || duration <= 1) {
    finish()
    return
  }

  siteState.projectPreviewScrollFinish = finish
  document.documentElement.dataset.projectPreviewScrollMotion = "moving"
  const startedAt = performance.now()
  const frame = (time) => {
    if (token !== siteState.projectPreviewScrollToken) return
    if (!card.isConnected) { cancelProjectPreviewScrollMotion(); return }
    const raw = clamp((time - startedAt) / duration, 0, 1)
    const eased = smoothstep(raw)
    const liveTarget = projectPreviewCardCenterTargetY(card) ?? targetY
    window.scrollTo({
      top: clamp(startY + (liveTarget - startY) * eased, 0, pageMaxScrollY()),
      left: 0,
      behavior: "auto",
    })
    siteState.lastScrollY = window.scrollY || window.pageYOffset || 0
    syncScrollDrivenVisuals({ publishMoving: true })
    if (raw >= 1) {
      finish()
      return
    }
    siteState.projectPreviewScrollFrame = requestAnimationFrame(frame)
  }
  siteState.projectPreviewScrollFrame = requestAnimationFrame(frame)
}

// Scroll so `element` paints at `top` again after a reflow above it, and
// return how far the page moved. This is structural compensation, not a
// gesture: both scroll owners are rebased so the header, dither and magnet do
// not play it as one.
function holdProjectPreviewScreenTop(element, top) {
  if (!element?.isConnected || !Number.isFinite(top)) return 0
  const drift = element.getBoundingClientRect().top - top
  if (Math.abs(drift) < 0.5) return 0
  const before = window.scrollY || window.pageYOffset || 0
  window.scrollTo({ top: clamp(before + drift, 0, pageMaxScrollY()), left: 0, behavior: "instant" })
  const moved = (window.scrollY || window.pageYOffset || 0) - before
  siteState.lastScrollY = window.scrollY
  siteState.pendingScrollDelta = 0
  window.__RED_SCROLL_FRAME__?.rebase?.()
  syncScrollDrivenVisuals({ syncHeader: false, publishMoving: false })
  return moved
}

// Another card clicked while a preview is open. The open preview leaves the
// way it came first, its own push played backwards (a right-hand bar slides
// back out to the right and pulls its row in from the left), while the page
// glides the clicked card into the reading band; only then does the clicked
// card open with its push. One motion owner at a time, so the old bar never
// vanishes in a frame. The catalogue stays muted through the hand-over (the
// open that follows mutes it again; restoring colour in between would flash
// every card), and the clicked card's picture holds still on screen while the
// returning row changes height above it.
function retractProjectPreviewBeforeSwitch(current, card) {
  cancelProjectPreviewAnchor()
  cancelProjectPreviewScrollMotion()
  const motionId = ++siteState.projectPreviewMotionId
  clearProjectPreviewExitGhosts()
  const held = card.querySelector(".project-media") || card
  const heldTop = held.getBoundingClientRect().top
  const pinned = projectPreviewRowIsPinned(current)
  current.setAttribute("data-project-preview-motion", "collapsing")
  const exitMotion = prefersReducedMotion() ? null : createProjectPreviewExitGhost(current, { viewportPinned: pinned })
  clearProjectPreviewExpandMotion(current)
  current.removeAttribute("data-project-preview-ready")
  if (exitMotion) document.documentElement.dataset.projectPreviewTransition = "exiting"
  // Commit the compact row under the snapshot, as a direct close does.
  commitProjectPreviewState(current, false, { refresh: false, keepMuted: true })
  holdProjectPreviewFollowers(exitMotion, current)
  const moved = holdProjectPreviewScreenTop(held, heldTop)
  if (exitMotion && moved && !exitMotion.viewportPinned) {
    // The snapshot sits in page coordinates: keep it where it was painted.
    const ghostTop = parseFloat(exitMotion.ghost.style.getPropertyValue("--project-preview-ghost-top")) || 0
    exitMotion.ghost.style.setProperty("--project-preview-ghost-top", `${ghostTop + moved}px`)
  }
  // The open waits on the queue: it runs once the retract has landed and the
  // centring has stopped, and a later click replaces it.
  scheduleProjectPreviewTransitionIntent(card, true)
  if (exitMotion) {
    runProjectPreviewExitGhost(exitMotion, current, {
      clearTransition: true,
      motionId,
      onCleaned: () => {
        clearProjectPreviewExpandGhostState(current)
        flushProjectPreviewTransitionIntent()
      },
    })
  } else {
    clearProjectPreviewExpandGhostState(current)
    refreshAfterProjectPreviewChange()
  }
  smoothScrollProjectPreviewCardToCenter(card, flushProjectPreviewTransitionIntent)
}

// A project's own typefaces load on the way to its card (pointer, focus, or
// the click itself), about a second before the bar's type arrives, so the type
// comes in set in them instead of changing faces once it stands there. The
// files are named where the faces are: `--type-system-files`,
// project-type-systems.css.
const warmedTypeSystems = new Set()
function warmProjectTypeSystem(card) {
  const system = card?.dataset?.typeSystem
  if (!system || warmedTypeSystems.has(system) || !document.fonts?.load) return
  warmedTypeSystems.add(system)
  getComputedStyle(card).getPropertyValue("--type-system-files").split(",")
    .map((font) => font.trim())
    .filter(Boolean)
    .forEach((font) => document.fonts.load(font).catch(() => {}))
}

function handleProjectTypeSystemIntent(event) {
  warmProjectTypeSystem(event.target?.closest?.("[data-project-card][data-type-system]"))
}

// Faces that arrived after the bar was measured change its lines: measure the
// stacked bar again before its next frame.
function handleProjectFontsLoaded() {
  const card = activeProjectPreview()
  if (!card?.__stackedProjectBar) return
  card.__stackedProjectBar.width = Number.NaN
  if (siteState.projectPreviewLead) siteState.projectPreviewLead.rest = null
  requestProjectDetailHeaderUpdate()
}

function requestProjectPreviewExpansion(card) {
  warmProjectTypeSystem(card)
  if (activeProjectDetailDrawer() && activeProjectDetailDrawer().card !== card &&
      leaveProjectDetail(() => requestProjectPreviewExpansion(card))) return
  const current = activeProjectPreview()
  if (current && current !== card && !document.documentElement.dataset.projectPreviewTransition) {
    retractProjectPreviewBeforeSwitch(current, card)
    return
  }
  smoothScrollProjectPreviewCardToCenter(card, () => {
    if (!card.isConnected || card.classList.contains("is-project-preview")) return
    // A second click while centring still means "open the article". Keep
    // that intent across the preview's cleanup, then let the existing queue
    // wait for the full-bleed reveal before opening the drawer.
    const pending = siteState.projectPreviewTransitionIntent
    setProjectPreview(card, true)
    if (pending) siteState.projectPreviewTransitionIntent = pending
    flushProjectPreviewTransitionIntent()
  })
}

// The page's scroll positions as of now are the arrangement, not a gesture:
// the header, the rules and the dither must not read a move into them.
function rebaseScrollOwners() {
  siteState.lastScrollY = window.scrollY || window.pageYOffset || 0
  siteState.pendingScrollDelta = 0
  window.__RED_SCROLL_FRAME__?.rebase?.()
}

// The page position at which an article's bar stands right under the folded
// site header, unfolded; `past` is how far the page goes on from there (the
// part of the bar that is folded away).
function projectDetailBarStartY(card, drawer, past = 0) {
  const flowTop = syncProjectDetailHeaderAnchor(card, drawer)
  if (!Number.isFinite(flowTop)) return null
  const scrollY = window.scrollY || window.pageYOffset || 0
  // Up to a whole pixel: Safari scrolls to nothing finer, and stopping short
  // leaves a hairline of paper between the header and the bar.
  return clamp(Math.ceil(scrollY + flowTop - readHeaderMetrics().compactHeight + past - 0.02), 0, pageMaxScrollY())
}

// While the site header is still unfolded the bar cannot simply be carried to
// its place: the masthead and the catalogue's column change with every pixel
// of the scroll. So the page itself is scrolled there, off the drawer's clock.
function scrollBarToHeader(state) {
  cancelProjectPreviewAnchor()
  const token = siteState.projectPreviewAnchorToken
  const startY = window.scrollY || window.pageYOffset || 0
  document.documentElement.dataset.projectPreviewAnchor = "moving"
  state.scrollsPage = true
  driveDrawerMotion(state.motion, (progress) => {
    if (siteState.projectDetailDrawer !== state) return
    // A reader who scrolls takes the page over, and with it the header and the
    // bar; the sheet still lands.
    if (token !== siteState.projectPreviewAnchorToken) return
    // The place moves with the column until the header has folded.
    const target = projectDetailBarStartY(state.card, state.element) ?? startY
    state.sheetScrollY = target
    // It only ever goes on: a place worked out half a pixel shorter than the
    // last one is not a step back.
    const way = Math.sign(target - startY) * (state.motion?.reversed ? -1 : 1)
    const next = startY + (target - startY) * progress
    const now = window.scrollY || window.pageYOffset || 0
    setPageScrollTop(way > 0 ? Math.max(now, next) : way < 0 ? Math.min(now, next) : next)
    syncScrollDrivenVisuals({ publishMoving: true, syncFooter: false, syncRules: false })
  })
}

function commitProjectPreviewState(card, expanded, { refresh = true, keepMuted = false } = {}) {
  // An exit snapshot has already copied a folded bar as painted; the live
  // card leaves the preview state unfolded.
  releaseProjectPreviewLead()
  // No scroll anchoring while a preview is open or moving. The page position
  // is written wherever a preview changes the catalogue's height, and WebKit's
  // anchoring fed back on the pinned stacked bar until the page had run
  // thousands of pixels away (2026-12-19).
  document.documentElement.toggleAttribute("data-project-preview-open", expanded)
  const current = activeProjectPreview()
  if (!expanded) {
    pictureRelayReset(card)
    if (card.__stackedProjectBar) dropStackedProjectBar(card)
    dropProjectDetailDraft(card)
  }
  if (current && current !== card) pictureRelayReset(current)
  const catalog = card.closest(".catalog")
  const retainsHoverMotion =
    expanded &&
    card?.classList.contains("is-filter-muted") &&
    (card.matches(":hover") || card.matches(":focus-within")) &&
    (
      card.classList.contains("is-muted-restore-intent") ||
      card.getAttribute("data-active-color-motion") === "true" ||
      card.getAttribute(ACTIVE_COLOR_RESTORE_READY_ATTRIBUTE) === "true"
    )
  if (retainsHoverMotion) {
    card.setAttribute(BINARY_HANDOFF_SKIP_ATTRIBUTE, "true")
  }
  window.__RED_ACTIVE_COLOR_SNOW__?.stopCard?.(card)
  if (current && current !== card) {
    window.__RED_ACTIVE_COLOR_SNOW__?.stopCard?.(current)
  }
  syncProjectPreviewRows(card, false)
  if (current && current !== card) {
    current.classList.remove("is-project-preview")
    current.removeAttribute("data-project-preview-ready")
    if (current.__stackedProjectBar) dropStackedProjectBar(current)
    dropProjectDetailDraft(current)
    current.setAttribute("aria-expanded", "false")
    current.querySelector(".project-preview-copy")?.setAttribute("aria-hidden", "true")
    clearProjectPreviewExpandGhostState(current)
  }

  bindDominantMediaBackground(card)
  if (expanded) applyDominantMediaBackground(card)

  card.classList.toggle("is-project-preview", expanded)
  card.setAttribute("aria-expanded", expanded ? "true" : "false")
  card.querySelector(".project-preview-copy")?.setAttribute("aria-hidden", expanded ? "false" : "true")
  syncProjectPreviewRows(card, expanded)
  catalog?.toggleAttribute("data-project-preview", expanded)
  if (expanded) syncProjectPreviewFilterState(catalog, card)
  // keepMuted: a category transition follows and clears the preview muting
  // itself at commit; restoring colour now would pop every card.
  else if (!keepMuted) clearProjectPreviewFilterState(catalog)
  if (refresh) refreshAfterProjectPreviewChange()
}

function setProjectPreview(card, expanded) {
  if (!card?.isConnected) return
  const current = activeProjectPreview()
  const transition = document.documentElement.dataset.projectPreviewTransition
  if (transition === "expanding" || transition === "exiting" ||
      activeProjectDetailDrawer()?.element.dataset.drawerState === "closing") {
    scheduleProjectPreviewTransitionIntent(card, expanded)
    return
  }
  if (expanded ? current === card : current !== card) return
  cancelProjectPreviewAnchor()
  cancelProjectPreviewScrollMotion()
  const drawer = activeProjectDetailDrawer()
  if (drawer && !expanded) { closeProjectDetailWithPreview(); return }
  const motionId = ++siteState.projectPreviewMotionId
  clearProjectPreviewExitGhosts()
  // Both an article and a full-bleed preview change the catalogue's height
  // when the previous card closes. Preserve the newly centred card across
  // either reflow, not only across drawer removal.
  const closesContentAbove = current && Boolean(
    current.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING,
  )
  const switchAnchor = expanded && current && current !== card && (drawer || closesContentAbove)
    ? { element: card, top: card.getClientRects()[0]?.top } : null
  // A switch has one visual owner: the incoming card. Keeping an outgoing
  // snapshot alive at the same time produced two copies of the previous
  // cover during the handoff. The old live card is hidden by reconciliation;
  // the incoming push carries the visible transition.
  const outgoing = null

  // Disable legacy geometry transitions before either measurement. The live
  // surface owns every frame, including the first and final one.
  card.setAttribute("data-project-preview-motion", expanded ? "expanding" : "collapsing")
  const from = projectPreviewRect(card.getBoundingClientRect())
  if (drawer && (!expanded || drawer.card !== card)) {
    beginProjectDetailMotion()
    cancelSectionScroll()
    closeProjectDetailDrawer({ immediate: true, refresh: false })
  }
  if (!expanded) {
    const pinned = projectPreviewRowIsPinned(card)
    const target = measureCollapsedProjectPreview(card)
    const finish = () => {
      clearProjectPreviewExpandGhostState(card)
      card.removeAttribute("data-project-preview-ready")
      commitProjectPreviewState(card, false, { refresh: false })
      delete document.documentElement.dataset.projectPreviewTransition
      refreshAfterProjectPreviewChange()
      flushProjectPreviewTransitionIntent()
    }
    if (prefersReducedMotion() || !from || !target.rect) { finish(); return }

    // Keep the expanded surface as a paint-only snapshot while the live card
    // returns to its compact grid cell. Animating the live card directly lets
    // its grid tracks recalculate on the same frame as the final WAAPI tick;
    // the ensuing class commit then exposes a second, compact geometry and
    // reads as a one-frame refresh. The exit ghost owns that entire retract,
    // just as the expand ghost owns the opening wipe.
    const exitMotion = createProjectPreviewExitGhost(card, { viewportPinned: pinned })
    if (!exitMotion) { finish(); return }
    document.documentElement.dataset.projectPreviewTransition = "exiting"
    // Commit the compact layout under the snapshot so the target rect is
    // measured in the real row. The source row/card remain hidden by the
    // exit-ghost ownership classes until the retract has painted its final
    // frame.
    commitProjectPreviewState(card, false, { refresh: false })
    holdProjectPreviewFollowers(exitMotion, card)
    runProjectPreviewExitGhost(exitMotion, card, {
      clearTransition: true,
      motionId,
      onCleaned: () => {
        clearProjectPreviewExpandGhostState(card)
        card.removeAttribute("data-project-preview-ready")
        flushProjectPreviewTransitionIntent()
      },
    })
    return
  }

  card.removeAttribute("data-project-preview-ready")
  card.__hadKeyboard = card.contains(document.activeElement)
  // Copy the row before the commit changes it; see the helper for why.
  const sourceLayer = !prefersReducedMotion() && from ? createProjectPreviewSourceLayer(card) : null
  // A picture with its own opening motion (picture-relay.js) shows its first
  // frame from here on: the row copied above keeps the finished picture, the
  // bar about to be copied for the push carries the start.
  pictureRelayPrepare(card)
  card.setAttribute("data-project-preview-expand-ghosting", "true")
  const follower = sourceLayer && !switchAnchor ? projectPreviewFollower(card) : null
  const followerTop = follower?.getClientRects()[0]?.top
  commitProjectPreviewState(card, true, { refresh: false })
  const footprint = follower
    ? holdProjectPreviewFootprint(
      isStackedProjectBar() ? card : card.closest(".project-row"),
      "--project-preview-footprint",
      follower,
      followerTop,
    )
    : null
  sourceLayer?.prune()
  if (switchAnchor) restoreProjectDetailSwitchAnchor(switchAnchor, { flow: true })
  if (drawer) requestAnimationFrame(() => requestAnimationFrame(() => {
    if (motionId === siteState.projectPreviewMotionId) endProjectDetailMotion()
  }))
  const to = projectPreviewRect(card.getBoundingClientRect())
  // Keep the outgoing preview mounted as a physical snapshot and retract it
  // toward the card's original edge. Fading it out here made a second click
  // read as an abrupt disappearance instead of the reverse of the opening
  // gesture.
  if (outgoing) runProjectPreviewExitGhost(outgoing, current, { fade: false, motionId })
  if (prefersReducedMotion() || !from || !to) {
    sourceLayer?.remove()
    footprint?.(0)
    finalizeProjectPreviewExpand(card, motionId)
    return
  }
  document.documentElement.dataset.projectPreviewTransition = "expanding"
  // Mount the paint owner in the same task as the expanded layout commit.
  // Deferring this to the next RAF exposed one frame of the reflowed card,
  // which made a previous-column card visibly jump before becoming sticky.
  const liveTarget = projectPreviewRect(card.getBoundingClientRect()) || to
  const ghost = createProjectPreviewExpandGhost(
    card,
    liveTarget,
    () => finalizeProjectPreviewExpand(card, motionId),
    sourceLayer,
    footprint,
  )
  if (!ghost) {
    sourceLayer?.remove()
    footprint?.(0)
    finalizeProjectPreviewExpand(card, motionId)
  } else hideLiveProjectPreviewLayers(card, true)
}

function projectDetailBodyMarkup(project) {
  const fullMarkup = detailMarkup(project)
  const mainStart = fullMarkup.indexOf("<main")
  if (mainStart < 0) return fullMarkup
  const bodyStart = fullMarkup.indexOf(">", mainStart)
  const bodyEnd = fullMarkup.lastIndexOf("</main>")
  if (bodyStart < 0 || bodyEnd <= bodyStart) return fullMarkup
  return fullMarkup.slice(bodyStart + 1, bodyEnd)
}

function activeProjectDetailDrawer() {
  return siteState.projectDetailDrawer?.element?.isConnected
    ? siteState.projectDetailDrawer
    : null
}

function projectDetailMotionTiming(drawer, opening) {
  const css = getComputedStyle(drawer)
  return {
    duration: parseDurationMs(css.getPropertyValue(opening ? "--project-detail-open-duration" : "--project-detail-close-duration")) || (opening ? 640 : 520),
    easing: css.getPropertyValue("--project-preview-surface-ease").trim() || "ease",
  }
}

// The dithered edge of the cards below is drawn for where they are on the
// screen and redrawn when the page scrolls. Carried by transforms they move
// without a scroll, so it is asked for while they do, and once they have landed
// everything that follows the scroll is told the new places.
function followCardsWhileTheyMove(state) {
  let seenAt = window.scrollY || window.pageYOffset || 0
  const frame = () => {
    letOutMovingSheet(state)
    const scrollY = window.scrollY || window.pageYOffset || 0
    // Going back, the sheet takes in what was let out, and more rows come up.
    if (scrollY !== seenAt || state.motion?.reversed) {
      seenAt = scrollY
      state.motion?.follow?.()
    }
    window.__RED_REVEAL_MOTION__?.refreshViewport?.()
    if (state.motion && siteState.projectDetailDrawer === state) requestAnimationFrame(frame)
    else window.__RED_SCROLL_FRAME__?.request?.()
  }
  requestAnimationFrame(frame)
}

// A reader who scrolls while the article comes out is already going down it: as
// much more of the sheet is let out as the page has moved on. Otherwise the rows
// below come back up after the sheet's edge, and vanish as it lands.
function letOutMovingSheet(state) {
  const { motion, element: drawer } = state
  if (!motion || !(state.sheet > 0) || state.scrollsPage) return
  const past = Math.max(0, (window.scrollY || window.pageYOffset || 0) - state.sheetScrollY)
  // Called back, it takes the same length in again on its way.
  const share = motion.reversed ? clamp(motion.progress() / state.reversedAt, 0, 1) : 1
  // The bar goes back down the screen to a place where the page has not been
  // scrolled as far past it: it gives back the fold that goes with that, upward,
  // so its lower edge keeps its way with the rows.
  if (motion.reversed && state.scrolledFirst) {
    const rise = Math.max(0, state.sheetScrollY - state.scene.scrollY)
    const unfolded = Math.min(past, rise) * (1 - share)
    if (Math.abs(unfolded - (state.unfolded || 0)) > 0.25) {
      state.unfolded = unfolded
      state.card.style.setProperty("translate", `0 ${(-unfolded).toFixed(2)}px`)
      requestProjectDetailHeaderUpdate()
    }
  }
  // Scrolled further than the sections that are in: the next ones come now.
  const { article, held } = state.sections
  while (held.length && !motion.reversed && drawer.firstElementChild.offsetHeight < state.sheet + past + 200) article.append(held.shift())
  const sheet = Math.min(drawer.firstElementChild.offsetHeight, state.sheet + past * share)
  if (Math.abs(sheet - state.sheetOut) < 0.5) return
  state.sheetOut = sheet
  resizeDrawer(drawer, sheet)
}

// The sheet comes out from under the bar (project-drawer-motion.js). `scene`
// is where everything on screen was painted before the article was inserted.
function openProjectDetailSheet(state, scene) {
  const { element: drawer, card } = state
  const inner = drawer.firstElementChild
  const compactHeight = readHeaderMetrics().compactHeight
  const unfolding = (siteState.headerVisualBottom || 0) > compactHeight + 0.5
  const land = () => {
    if (siteState.projectDetailDrawer !== state) return
    state.motion?.clear()
    state.motion = null
    state.sheet = 0
    cancelProjectPreviewAnchor()
    unboundDrawer(drawer)
    drawer.dataset.drawerState = "settled"
    window.__redTypewriter?.release?.()
    syncProjectDetailHeaderAnchor(card, drawer)
    requestProjectDetailHeaderUpdate()
    releaseProjectDetailRest(state)
  }
  // The lead takes the preview's height before anything is measured from it.
  const openHeight = card.__detailHeaderOpenHeight
  applyProjectDetailHeaderProgress(card, 0, 0, openHeight, projectPreviewLeadCompactHeight(openHeight))
  // The bar keeps the fold the page has given it: an article opened from the
  // mini bar comes out from under the mini bar.
  const held = Math.max(0, scene.held || 0)
  if (!unfolding || prefersReducedMotion()) {
    // Two passes: the column, and with it what stands above the bar, can
    // follow the header once more.
    for (let pass = 0; pass < 3; pass += 1) {
      const target = projectDetailBarStartY(card, drawer, held)
      if (target === null) break
      const before = window.scrollY || window.pageYOffset || 0
      setPageScrollTop(target)
      updateHeaderFromScroll()
      if (Math.abs(target - before) < 0.5) break
    }
    rebaseScrollOwners()
  }
  syncProjectDetailHeaderAnchor(card, drawer)
  requestProjectDetailHeaderUpdate()
  if (prefersReducedMotion()) { land(); return }
  const barRect = card.getClientRects()[0]
  const barBottom = unfolding ? compactHeight + barRect.height : barRect.bottom
  // Enough of the article to fill any screen.
  const { article, held: later } = state.sections
  while (later.length && inner.offsetHeight < scene.screen - barBottom + 200) article.append(later.shift())
  const sheet = drawerSheetLength(inner, barBottom, scene.screen)
  boundDrawer(drawer, sheet)
  requestProjectDetailHeaderUpdate()
  state.scene = scene
  state.sheet = state.sheetOut = sheet
  state.sheetScrollY = window.scrollY || window.pageYOffset || 0
  state.scrolledFirst = !unfolding
  state.motionWidth = window.innerWidth
  state.motion = playDrawerOpening({ card, drawer, inner, scene, sheet, ...projectDetailMotionTiming(drawer, true) })
  if (unfolding) scrollBarToHeader(state)
  followCardsWhileTheyMove(state)
  const { motion } = state
  motion.finished.then((done) => {
    if (!done || state.motion !== motion) return
    if (motion.reversed) state.calledBack?.()
    else land()
  })
}

// An article called back while it is still coming out goes back the way it
// came, to exactly the page it left.
function reverseProjectDetailSheet(state, finish) {
  const { motion, scene, element: drawer } = state
  drawer.dataset.drawerState = "closing"
  state.reversedAt = motion.progress() || 1
  state.calledBack = () => {
    const now = window.scrollY || window.pageYOffset || 0
    motion.clear()
    state.motion = null
    state.unfolded = 0
    state.card.style.removeProperty("translate")
    // Where the page was, and as much further as the reader has scrolled since.
    if (state.scrolledFirst) finish({ scrollTop: scene.scrollY + now - state.sheetScrollY })
    else finish({ scrollTop: state.scrollsPage ? scene.scrollY : now })
  }
  motion.reverse()
}

// What the reader is looking at below an article that is scrolled out of sight.
function captureReadingPlace(card) {
  const row = card.closest(".project-row")
  for (const from of [card, row, row?.closest(".catalog")]) {
    for (let node = from?.nextElementSibling; node; node = node.nextElementSibling) {
      if (node.matches(".project-detail-drawer, .project-detail-sticky-tail")) continue
      const rect = node.getClientRects()[0]
      if (rect?.height > 0 && rect.bottom > 0) return { element: node, top: rect.top }
    }
  }
  return null
}

function restoreReadingPlace(place) {
  const top = place?.element.isConnected ? place.element.getClientRects()[0]?.top : Number.NaN
  if (!Number.isFinite(top)) return
  setPageScrollTop(clamp((window.scrollY || window.pageYOffset || 0) + top - place.top, 0, pageMaxScrollY()))
  updateHeaderFromScroll()
  rebaseScrollOwners()
}

// The sheet goes back under the bar from wherever the reader is in it: the
// bar stays as it is, what is seen of the article goes up under it, and the
// rows below follow. Nothing is scrolled past on the way.
function closeProjectDetailSheet(state, finish) {
  const { element: drawer, card } = state
  const inner = drawer.firstElementChild
  const screen = window.innerHeight
  const bar = card.getClientRects()[0]
  const box = drawer.getClientRects()[0]
  const from = Math.max(0, bar.bottom - box.top)
  const sheet = Math.min(screen + 4, box.bottom) - Math.max(bar.bottom, box.top)
  const scrollY = window.scrollY || window.pageYOffset || 0
  if (!(sheet > 2)) {
    // Nothing of the article is on the screen. If it has been passed, what is
    // on the screen stands on it and has to stay where it is; if it is still
    // to come, its going moves nothing that is seen.
    finish(box.top < screen - 2 ? { keep: captureReadingPlace(card) } : {})
    return
  }
  drawer.dataset.drawerState = "closing"
  state.sheet = 0
  // The bar takes its seam back before the sheet moves: the blended line would
  // turn the sheet's own edge into paper as that arrives under it.
  if (state.rule) state.rule.hidden = true
  holdProjectBarStill(card, "rules")
  card.removeAttribute("data-project-detail-invert-rule")
  boundDrawer(drawer, sheet, from)
  // The sheet's box now starts at the bar's edge, where the reader was.
  setPageScrollTop(scrollY - from)
  updateHeaderFromScroll()
  rebaseScrollOwners()
  if (prefersReducedMotion()) { finish(); return }
  const motion = playDrawerClosing({ card, drawer, inner, from, sheet, screen, ...projectDetailMotionTiming(drawer, false) })
  state.motion = motion
  state.motionWidth = window.innerWidth
  followCardsWhileTheyMove(state)
  motion.finished.then((done) => {
    if (!done || siteState.projectDetailDrawer !== state) return
    // The transforms held the final places; the layout takes them over.
    motion.clear()
    state.motion = null
    finish()
  })
}

function closeProjectDetailDrawer({ immediate = false, afterClose = null, refresh = true, keep = null } = {}) {
  const state = activeProjectDetailDrawer()
  if (!state) return
  const { element, card } = state
  // What follows is the last thing asked for, also if it was asked meanwhile.
  if (afterClose || immediate) state.afterClose = afterClose
  if (element.dataset.drawerState === "closing" && !immediate) return
  const paintedTop = card?.getClientRects()[0]?.top
  // Scroll updates stop once the drawer closes; drop any JS push now so the
  // lead rides native sticky for the whole close instead of freezing raised
  // (and rule-less) for the close animation and then snapping.
  card.style.setProperty("--project-detail-header-push", "0px")
  card.removeAttribute("data-project-detail-header-pushed")
  state.resizeObserver?.disconnect()
  if (state.resizeFrame) cancelAnimationFrame(state.resizeFrame)
  // Where the article's going does not keep the page by itself: the position
  // to leave it at, or the thing on screen that must not move.
  const finish = ({ scrollTop = null, keep = null } = {}) => {
    if (siteState.projectDetailDrawer !== state) return
    // The bar is handed back as it is painted, its inside included.
    const ease = siteState.projectDetailHeaderEase
    clearProjectDetailHeaderMotion()
    cancelProjectPreviewAnchor()
    state.motion?.clear()
    state.motion = null
    state.rest?.cancel()
    state.frames?.stop()
    state.rule?.remove()
    if (drawerSectionRailState.drawer === element) destroyDrawerSectionPreviewRail()
    destroyPrintMockups(element)
    element.remove()
    state.row?.removeAttribute("data-project-detail-open")
    state.row?.removeAttribute("data-project-detail-header-exited")
    state.stickyTail?.remove()
    if (state.row?.isConnected) {
      for (const child of state.row.children) {
        if (child.classList.contains("project-card")) {
          child.style.removeProperty("--project-detail-sibling-lift")
        }
      }
    }
    state.row?.style.removeProperty("--project-detail-sticky-tail")
    if (card?.isConnected) {
      holdProjectBarStill(card)
      for (const attribute of ["data-project-detail-open", "data-project-detail-header-compressed", "data-project-detail-header-minimized", "data-project-detail-header-closing", "data-project-detail-header-pushed", "data-project-detail-header-exited", "data-project-detail-invert-rule", "aria-controls"]) card.removeAttribute(attribute)
      delete card.__detailHeaderStart
      delete card.__detailHeaderOpenHeight
      delete card.__detailHeaderRestWidth
      delete card.__detailHeaderRestColumn
      clearStackedProjectBar(card)
      for (const name of ["progress", "ease", "expanded-height", "min-height", "pad", "push"]) {
        card.style.removeProperty(`--project-detail-header-${name}`)
      }
      card.setAttribute("aria-expanded", "true")
    }
    siteState.projectDetailDrawer = null
    if (Number.isFinite(scrollTop)) {
      const place = clamp(scrollTop, 0, pageMaxScrollY())
      setPageScrollTop(place)
      updateHeaderFromScroll()
      rebaseScrollOwners()
      carryPageHome(card, place - scrollTop)
    }
    if (keep) restoreReadingPlace(keep)
    if (!immediate) updateProjectPreviewLead({ settled: true, ease })
    if (keep && !immediate) carryBarHome(card, paintedTop)
    if (refresh) refreshAfterProjectPreviewChange()
    state.afterClose?.(card)
    if (!immediate) flushProjectPreviewTransitionIntent()
  }
  if (immediate) { finish({ keep }); return }
  if (state.motion) reverseProjectDetailSheet(state, finish)
  else closeProjectDetailSheet(state, finish)
}

// Called back at a place the page does not have (the reader had scrolled up to
// its top meanwhile): everything stands that much off, and goes home from there.
function carryPageHome(card, distance) {
  if (!(Math.abs(distance) > 1) || !card?.isConnected || prefersReducedMotion()) return
  const { easing } = projectDetailMotionTiming(card, false)
  for (let part = card.closest(".catalog"); part; part = part.nextElementSibling) {
    part.animate([{ transform: `translateY(${distance.toFixed(2)}px)` }, { transform: "translateY(0)" }], { duration: 260, easing })
  }
}

// The end of an article pushes the mini bar out from under the header. With
// the article gone the bar is pinned again: it goes back there from where it is
// painted, instead of standing there in the next frame.
function carryBarHome(card, from) {
  const rect = card?.isConnected ? card.getClientRects()[0] : null
  const distance = from - rect?.top
  if (!(Math.abs(distance) > 1) || prefersReducedMotion() || rect.top > window.innerHeight) return
  const { easing } = projectDetailMotionTiming(card, false)
  card.animate([{ transform: `translateY(${distance.toFixed(2)}px)` }, { transform: "translateY(0)" }], { duration: 260, easing })
}

// A preview stuck under the header lives in viewport coordinates, so the
// snapshot that carries its close must too: in page coordinates it rode the
// page when scroll anchoring answered the closing row giving back its
// footprint, and the bar jumped 32px up on its first frame (2026-12-19).
function projectPreviewRowIsPinned(card) {
  return projectPreviewLeadHeld(card) > 0.5
}

function closeProjectDetailWithPreview() {
  const state = activeProjectDetailDrawer()
  if (!state) return
  const { card } = state
  // Already on its way back, the article only learns what is to follow.
  if (state.element.dataset.drawerState !== "closing" && dropPassedProjectDetail(state)) return
  closeProjectDetailDrawer({ afterClose: () => {
    if (!siteState.projectPreviewTransitionIntent) setProjectPreview(card, false)
  } })
}

// An article scrolled out of sight with its bar: both go at once, and what is
// on the screen does not move.
function dropPassedProjectDetail(state) {
  const { card } = state
  if (!card.hasAttribute("data-project-detail-header-exited") || state.motion) return false
  const place = captureReadingPlace(card)
  closeProjectDetailDrawer({ immediate: true, refresh: false })
  commitProjectPreviewState(card, false)
  card.removeAttribute("data-project-preview-ready")
  restoreReadingPlace(place)
  return true
}

// The open article goes back under its bar, then `next` runs. False when there
// is no article, so the caller just goes on.
function leaveProjectDetail(next) {
  const state = activeProjectDetailDrawer()
  if (!state) return false
  if (dropPassedProjectDetail(state)) next()
  else closeProjectDetailDrawer({ afterClose: next })
  return true
}

// Whatever is open leaves by its own motions, article first, then `next` runs.
function leaveOpenProject(next) {
  if (siteState.projectPreviewScrollCard) cancelProjectPreviewScrollMotion()
  if (leaveProjectDetail(() => leaveOpenProject(next))) return
  const preview = activeProjectPreview()
  if (!preview) { next(); return }
  setProjectPreview(preview, false)
  afterProjectPreviewTransition(next)
}

function captureProjectDetailSwitchAnchor(drawerState) {
  if (!drawerState?.row?.isConnected) return null
  const rowAnchor = drawerState.row.nextElementSibling?.classList?.contains("project-row")
    ? drawerState.row.nextElementSibling
    : null
  const next = drawerState.element?.nextElementSibling
  const fallbackAnchor = next?.classList?.contains("project-detail-sticky-tail")
    ? next.nextElementSibling || drawerState.card
    : next || drawerState.card
  const element = rowAnchor || fallbackAnchor
  const rect = element?.getBoundingClientRect?.()
  if (!element || !rect || !Number.isFinite(rect.top)) return null
  return { element, top: rect.top }
}

function restoreProjectDetailSwitchAnchor(anchor, { flow = false } = {}) {
  if (!anchor?.element?.isConnected) return
  const row = flow ? projectPreviewPinElement(anchor.element) || anchor.element.closest(".project-row") : null
  const position = row?.style.getPropertyValue("position")
  const priority = row?.style.getPropertyPriority("position")
  const top = row?.style.getPropertyValue("top")
  const topPriority = row?.style.getPropertyPriority("top")
  // Sticky rects report the viewport pin, not the document position that
  // changed when the article was removed. Measure normal flow without ever
  // painting the temporary positioning mode.
  row?.style.setProperty("position", "relative", "important")
  row?.style.setProperty("top", "auto", "important")
  const rect = anchor.element.getClientRects()[0]
  const destination = rect ? window.scrollY + rect.top - anchor.top : NaN
  if (row) {
    if (position) row.style.setProperty("position", position, priority)
    else row.style.removeProperty("position")
    if (top) row.style.setProperty("top", top, topPriority)
    else row.style.removeProperty("top")
  }
  if (!Number.isFinite(destination)) return
  window.scrollTo({
    top: clamp(destination, 0, pageMaxScrollY()),
    left: 0,
    behavior: "instant",
  })
  // Structural compensation is not a user scroll gesture. Rebase both
  // scroll owners so it cannot reverse the header, dither, or magnet motion.
  siteState.lastScrollY = window.scrollY
  siteState.pendingScrollDelta = 0
  window.__RED_SCROLL_FRAME__?.rebase?.()
  syncScrollDrivenVisuals({ syncHeader: false, publishMoving: false })
  requestProjectDetailHeaderUpdate()
}

/**
 * Record where the sticky lead sits in normal flow, in document coordinates.
 * Its own rect is unusable for this — once the card is sticky the rect reports
 * the pinned position, not the flow position — but the article below it is
 * ordinary flow, and the lead now keeps a constant flow footprint while it
 * collapses. So the article's top minus that footprint is the anchor, at any
 * point in the collapse. Returns the viewport-relative flow top.
 */
function syncProjectDetailHeaderAnchor(card, drawer, measuredDrawerRect = null) {
  const openHeight = card?.__detailHeaderOpenHeight
  if (!card?.isConnected || !drawer?.isConnected || !(openHeight > 0)) return Number.NaN
  // Bypass the shared rect cache: this runs from ResizeObserver as layout
  // changes, including frames where no scroll event invalidates that cache.
  // The scroll updater already reads this box to decide when the lead has
  // fully exited. Reuse that same snapshot so one controller performs one
  // drawer layout read per frame; mount/resize callers can still omit it.
  const rect = Number.isFinite(measuredDrawerRect?.top)
    ? measuredDrawerRect
    : drawer.getClientRects()[0]
  if (!Number.isFinite(rect?.top)) return Number.NaN
  // Layout offsets avoid fractional grid rounding while the drawer opens.
  const parent = drawer.dataset.drawerState === "settled" ? null : drawer.offsetParent
  const parentRect = parent?.getClientRects?.()[0]
  const flowTop = Number.isFinite(parentRect?.top)
    ? parentRect.top + (parent.clientTop || 0) + drawer.offsetTop
    : rect.top
  const start = flowTop - openHeight + (window.scrollY || window.pageYOffset || 0)
  // Layout rounds to 1/64 px. A start that followed every such step would
  // change the bar's height, which rounds the start again: at some resting
  // places on a phone that never ended.
  if (!(Math.abs(start - card.__detailHeaderStart) < 0.05)) card.__detailHeaderStart = start
  return flowTop - openHeight
}

// A picture takes its room before it has loaded (media-sizes.js), so nothing
// under it moves when it comes.
function reserveMediaRoom(drawer) {
  drawer.querySelectorAll("img, video").forEach((item) => {
    const address = item.getAttribute("src") || item.querySelector("source")?.getAttribute("src") || ""
    const size = mediaSizes.get(address.startsWith(base) ? address.slice(base.length) : address)
    if (!size) return
    if (!item.style.aspectRatio) item.style.aspectRatio = `auto ${size[0]} / ${size[1]}`
    // A picture that stands at its own width has none before it has come.
    if (!item.matches(".case-study-image img") || (item.complete && item.naturalWidth)) return
    item.style.setProperty("--media-width", `${size[0]}px`)
    item.style.setProperty("--media-ratio", String(size[0] / size[1]))
    item.setAttribute("data-media-room", "")
    item.addEventListener("load", () => item.removeAttribute("data-media-room"), { once: true })
  })
}

// The article as an element, complete but not on the page. Nothing in it needs
// a layout yet, so it is made while the preview is open and idle, and the
// click that opens it only has to put it in.
function buildProjectDetailDrawer(card, project) {
  const drawer = document.createElement("section")
  drawer.className = `project-detail-drawer${project.path === "/serialdeminer" ? " framer-case-page" : framerProjectDetails[project.path] ? " framer-derived-page" : ""}`
  drawer.id = `project-detail-drawer-${String(card.dataset.index || project.path.slice(1)).replace(/[^a-z0-9_-]+/gi, "-")}`
  drawer.dataset.drawerState = "closed"
  drawer.setAttribute("aria-label", `${project.pageTitle} project details`)
  // A project may give its drawer a surface of its own (OFF SCREEN: the
  // poster's grey) in place of the paper tinted with the lead's colour.
  if (project.drawerSurface) drawer.style.setProperty("--project-detail-surface", project.drawerSurface)
  // A project with its own type system sets its article in it too.
  if (project.typeSystem) drawer.dataset.typeSystem = project.typeSystem
  drawer.innerHTML = `<div class="project-detail-drawer-inner">${projectDetailBodyMarkup(project)}</div>`
  drawer.querySelectorAll(".framer-case-footer, .case-study-footer, .framer-derived-footer, .project-detail-drawer-inner .project-lead")
    .forEach((element) => element.remove())
  // Games, videos and prototypes wait until the reader is at them
  // (wakeProjectDetailFrames); a browser's own lazy loading starts them two
  // screens ahead, which is the moment the article opens.
  drawer.querySelectorAll("iframe[src]").forEach((frame) => {
    frame.dataset.src = frame.getAttribute("src")
    frame.removeAttribute("src")
  })
  reserveMediaRoom(drawer)
  enhanceProjectTables(drawer)
  paintHalftonePlates(drawer)
  return drawer
}

// A playable build is 70 to 110 MB and holds the page for a second or two while
// it starts, so it starts when its frame is on the screen and the reader has
// come to rest there, one at a time, never under a moving page. A video or a
// prototype from another site runs in a process of its own: one that is on the
// screen as the article lands starts right away.
const PROJECT_DETAIL_FRAME_REST_MS = 320
function wakeProjectDetailFrames(state, { landed = false } = {}) {
  state.frames?.stop()
  const frames = [...state.element.querySelectorAll("iframe[data-src]")]
  if (!frames.length) return
  const inView = new Set()
  let timer = 0
  let restingAt = landed ? window.scrollY || window.pageYOffset || 0 : Number.NaN
  const guest = (frame) => new URL(frame.dataset.src, document.baseURI).origin !== window.location.origin
  const look = () => {
    timer = 0
    if (siteState.projectDetailDrawer !== state || state.element.dataset.drawerState !== "settled") return
    const scrollY = window.scrollY || window.pageYOffset || 0
    if (Math.abs(scrollY - restingAt) < 1) {
      const frame = inView.values().next().value
      if (frame) {
        inView.delete(frame)
        observer.unobserve(frame)
        startProjectDetailFrame(frame, guest(frame))
      }
    }
    restingAt = scrollY
    if (inView.size) timer = window.setTimeout(look, PROJECT_DETAIL_FRAME_REST_MS)
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) inView.add(target)
      else inView.delete(target)
    })
    if (!inView.size || timer) return
    const first = inView.values().next().value
    timer = window.setTimeout(look, Number.isFinite(restingAt) && guest(first) ? 0 : PROJECT_DETAIL_FRAME_REST_MS)
  }, { threshold: 0.15 })
  frames.forEach((frame) => observer.observe(frame))
  state.frames = { stop: () => { observer.disconnect(); window.clearTimeout(timer) } }
}

// Another site's player paints itself black, then white, then its picture, and
// Figma's loads twice before it draws. It stays behind its stage's own ground,
// or the video's own picture, until it has been quiet for a while after its
// last load, and comes out once.
// After each load, how long to wait for another one.
const PROJECT_DETAIL_GUEST_QUIET_MS = { figma: [3200, 1500], other: [600] }
function startProjectDetailFrame(frame, guest) {
  if (guest) {
    const quiet = [...PROJECT_DETAIL_GUEST_QUIET_MS[/(^|\.)figma\.com$/.test(new URL(frame.dataset.src).hostname) ? "figma" : "other"]]
    let timer = 0
    const show = () => {
      frame.removeEventListener("load", wait)
      // Not on a sheet that is on its way back.
      if (!frame.closest("[data-drawer-motion]")) frame.style.removeProperty("visibility")
    }
    const wait = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(show, quiet.length > 1 ? quiet.shift() : quiet[0])
    }
    frame.style.visibility = "hidden"
    frame.addEventListener("load", wait)
    timer = window.setTimeout(show, 12000)
  }
  frame.src = frame.dataset.src
  delete frame.dataset.src
}

// The article is a continuation of the activated lead card. It is a sibling in
// the DOM (so it cannot inherit the card's inline theme vars), therefore carry
// the resolved media colour across for the drawer surface blend instead of
// falling back to the plain homepage paper.
function themeProjectDetailDrawer(drawer, card) {
  const cardStyle = getComputedStyle(card)
  const detailTheme =
    cardStyle.getPropertyValue("--preview-media-bg").trim() ||
    cardStyle.getPropertyValue("--media-bg").trim() ||
    cardStyle.getPropertyValue("--media-surface").trim()
  if (!detailTheme) return
  drawer.style.setProperty("--project-detail-theme", detailTheme)
  drawer.style.setProperty("--selection-bg", detailTheme)
  drawer.style.setProperty("--selection-ink", cardStyle.getPropertyValue("--preview-ink").trim() || "var(--ink)")
  // Lead header colour owns case accents for this drawer only.
  applyCaseAccentToScope(drawer, detailTheme)
}

function whenIdle(run, timeout) {
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(run, { timeout })
    return () => window.cancelIdleCallback(handle)
  }
  const handle = window.setTimeout(run, 60)
  return () => window.clearTimeout(handle)
}

// Called once a preview has landed: most of them are followed by the article.
function draftProjectDetailDrawer(card) {
  card.__projectDetailDraft?.cancel?.()
  const target = routeTargetFromUrl(new URL(card.getAttribute("href"), window.location.href))
  const project = target && routeMap.get(target.path)
  if (!project) return
  const draft = { project, drawer: null, cancel: null }
  card.__projectDetailDraft = draft
  draft.cancel = whenIdle(() => {
    draft.cancel = null
    if (card.__projectDetailDraft !== draft || activeProjectPreview() !== card || activeProjectDetailDrawer()) return
    draft.drawer = buildProjectDetailDrawer(card, project)
    preloadPrintMockup(draft.drawer)
  }, 1200)
}

function dropProjectDetailDraft(card) {
  card.__projectDetailDraft?.cancel?.()
  card.__projectDetailDraft = null
}

// An article goes on the page with its first sections only, whatever its
// length, so that a long one costs the click no more than a short one. The rest
// follows below the screen once it has landed.
const PROJECT_DETAIL_FIRST_SECTIONS = 3

function holdProjectDetailSections(drawer) {
  const article = drawer.querySelector(".project-detail-drawer-inner > *")
  const held = [...(article?.children || [])].slice(PROJECT_DETAIL_FIRST_SECTIONS)
  held.forEach((section) => section.remove())
  return { article, held }
}

// What an article does not need while it comes out, one piece per idle moment
// once it has landed: first what the reader is looking at (a print project
// opens on its mockup), then the sections beyond the first screen, then the
// contents rail.
function releaseProjectDetailRest(state) {
  const { element: drawer, resizeObserver, card } = state
  resizeObserver?.observe(drawer.firstElementChild)
  const catalog = card.closest(".catalog")
  if (catalog) resizeObserver?.observe(catalog)
  const { article, held } = state.sections
  const last = () => {
    enhancePrintMockups(drawer)
    wakeProjectDetailFrames(state)
    ensureDrawerSectionPreviewRail(drawer)
  }
  let cancelStep = null
  let started = false
  // A fast reader finds the article there: a screen and a half of it is always
  // laid out ahead, and a key that goes to the end brings all of it.
  // Never into a sheet that is going back: it is cut to what is seen of it, so
  // its edge would not move however much came in.
  const lies = () => siteState.projectDetailDrawer === state && drawer.dataset.drawerState === "settled"
  const keepAhead = () => {
    while (held.length && drawer.getClientRects()[0].bottom < window.innerHeight * 2.5) article.append(held.shift())
  }
  const onScroll = () => {
    if (held.length && lies() && drawer.getClientRects()[0].bottom < window.innerHeight * 1.5) keepAhead()
  }
  const next = () => {
    cancelStep = null
    if (!lies()) return
    if (!started) {
      started = true
      enhancePrintMockups(drawer)
      wakeProjectDetailFrames(state, { landed: true })
    } else if (held.length) {
      article.append(held.shift())
      keepAhead()
    } else {
      state.rest.cancel()
      state.rest = null
      last()
      return
    }
    cancelStep = whenIdle(next, 120)
  }
  const onKey = (event) => {
    if ((event.key === "End" || event.key === "PageDown") && lies()) article.append(...held.splice(0))
  }
  window.addEventListener("keydown", onKey, { capture: true })
  window.addEventListener("scroll", onScroll, { passive: true })
  state.rest = {
    cancel: () => {
      cancelStep?.()
      window.removeEventListener("keydown", onKey, { capture: true })
      window.removeEventListener("scroll", onScroll)
    },
  }
  // A reader who went on while it came out may be at its end already.
  onScroll()
  cancelStep = whenIdle(next, 120)
}

function openProjectDetailDrawer(card, target) {
  if (!card?.isConnected || !target?.path) return
  const project = routeMap.get(target.path)
  if (!project) return

  const existing = activeProjectDetailDrawer()
  if (existing?.card === card && existing.element.dataset.drawerState !== "closing") return
  const switchingDrawer = existing && existing.card !== card
  const switchAnchor = switchingDrawer ? captureProjectDetailSwitchAnchor(existing) : null
  if (switchingDrawer) beginProjectDetailMotion()
  if (existing) closeProjectDetailDrawer({ immediate: true })

  const row = card.closest(".project-row")
  if (!row) {
    if (switchingDrawer) endProjectDetailMotion()
    return
  }
  // Where everything on screen is painted now, the bar's fold included: the
  // motion starts from here.
  const scene = captureDrawerScene(card)
  const heldPast = projectPreviewLeadHeld(card)
  // A preview folded by the scroll hands the drawer its unfolded geometry:
  // the lead's open height and copy insets are measured from it below.
  holdProjectBarStill(card)
  releaseProjectPreviewLead()
  // The stacked lead is this preview, moved: plan it while it rests.
  if (isStackedProjectBar()) stackedProjectBarPlan(card)
  const previewCopyStyle = getComputedStyle(card.querySelector(".project-preview-copy"))
  for (const side of ["top", "right", "bottom", "left"]) {
    card.style.setProperty(`--project-detail-copy-${side}`, previewCopyStyle.getPropertyValue(`padding-${side}`))
  }
  const openHeight = Math.max(1, card.getClientRects()[0].height)
  const travel = openHeight - projectPreviewLeadCompactHeight(openHeight)
  scene.held = Number.isFinite(heldPast) ? clamp(heldPast, 0, travel) : 0

  const draft = card.__projectDetailDraft
  const drawer = draft?.project === project && draft.drawer ? draft.drawer : buildProjectDetailDrawer(card, project)
  dropProjectDetailDraft(card)
  themeProjectDetailDrawer(drawer, card)
  drawer.dataset.drawerDirection = siteState.scrollDirection >= 0 ? "down" : "up"
  drawer.dataset.drawerState = "open"
  const sections = holdProjectDetailSections(drawer)
  // Keep the drawer immediately after the activated card. On compact layouts
  // the neighboring card remains in the same row, so inserting after the row
  // would place Pitchfork before Serial's full article instead of below it.
  const stickyTail = document.createElement("div")
  stickyTail.className = "project-detail-sticky-tail"
  stickyTail.setAttribute("aria-hidden", "true")
  stickyTail.setAttribute("role", "presentation")
  card.after(drawer, stickyTail)
  stagePrintMockups(drawer)

  // The lead's open height, before the fold's interpolation applies to it.
  const barRect = card.getClientRects()[0]
  card.__detailHeaderStart = barRect.top + (window.scrollY || window.pageYOffset || 0)
  card.__detailHeaderOpenHeight = openHeight
  row.setAttribute("data-project-detail-open", "true")

  const resizeObserver = typeof ResizeObserver === "function"
    ? new ResizeObserver(() => {
      const state = activeProjectDetailDrawer()
      if (state?.element !== drawer || state.resizeFrame) return
      // Observing the catalogue and rewriting its sticky runway inside the
      // same ResizeObserver delivery creates a feedback loop in WebKit.
      // Coalesce notifications; regular scroll still updates synchronously.
      state.resizeFrame = requestAnimationFrame(() => {
        state.resizeFrame = 0
        if (activeProjectDetailDrawer() === state) requestProjectDetailHeaderUpdate()
      })
    })
    : null

  const rule = document.createElement("div")
  rule.className = "project-detail-invert-rule"
  rule.setAttribute("aria-hidden", "true")
  rule.hidden = true
  document.body.appendChild(rule)
  const drawerState = { element: drawer, card, row, stickyTail, resizeObserver, rule, sections, motion: null, rest: null }
  siteState.projectDetailDrawer = drawerState
  card.setAttribute("data-project-detail-open", "true")
  card.setAttribute("aria-controls", drawer.id)
  card.setAttribute("aria-expanded", "true")

  if (switchingDrawer) {
    // The old drawer was removed synchronously above. Rebase the preserved
    // catalogue anchor before the new drawer's first paint so its insertion
    // cannot expose one frame at the old scroll position (the visible
    // "jump" when switching cards). The RAF below only releases the motion
    // lock after that corrected layout has painted.
    if (switchAnchor) restoreProjectDetailSwitchAnchor(switchAnchor)
    window.requestAnimationFrame(() => {
      endProjectDetailMotion()
    })
  }
  openProjectDetailSheet(drawerState, scene)
  refreshAfterProjectPreviewChange()
}

function dismissProjectPreview(event) {
  const current = activeProjectPreview()
  if (!current || current.contains(event.target)) return
  if (event.target?.closest?.(".project-detail-drawer")) return
  if (event.target?.closest?.(".site-header")) return
  if (event.target?.closest?.("[data-project-card]")) return
  // Let the drawer finish its physical retract first. Calling
  // setProjectPreview immediately afterwards used to see the still-mounted
  // drawer and force an immediate close, cancelling the compact animation.
  const drawerState = activeProjectDetailDrawer()
  if (drawerState) {
    // Start the preview retract at the same time as the drawer retract.
    // The drawer remains mounted for its own animation, while the card's
    // source row is restored on the same timeline instead of one after the
    // other (which read as a one-frame stall in rapid interactions).
    closeProjectDetailWithPreview()
    return
  }
  setProjectPreview(current, false)
}

// Runs once no bar is coming or going.
function afterProjectPreviewTransition(run) {
  const waitingSince = performance.now()
  const look = () => {
    if (document.documentElement.dataset.projectPreviewTransition && performance.now() - waitingSince < 1500) {
      window.setTimeout(look, 30)
    } else run()
  }
  look()
}

function handleProjectPreviewKeydown(event) {
  if (event.key !== "Escape") return
  const waiting = siteState.projectPreviewScrollCard
  cancelProjectPreviewScrollMotion()
  // The next project was called off on the way to it: the catalogue, kept
  // muted for it, gets its colour back once the last bar has left.
  if (waiting) {
    afterProjectPreviewTransition(() => {
      if (!activeProjectPreview() && !siteState.projectPreviewScrollCard) clearProjectPreviewFilterState(document.querySelector(".catalog"))
    })
  }
  if (activeProjectDetailDrawer()) {
    event.preventDefault()
    const drawerState = activeProjectDetailDrawer()
    closeProjectDetailWithPreview()
    drawerState?.card?.focus?.({ preventScroll: true })
    return
  }
  const current = activeProjectPreview()
  if (!current) return
  event.preventDefault()
  setProjectPreview(current, false)
  current.focus({ preventScroll: true })
}

function handleRouteLinkClick(event) {
  const link = event.target?.closest?.("a[href]")
  if (!link) return
  if (event.defaultPrevented) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  if (Number.isFinite(event.button) && event.button !== 0) return
  if (link.target && link.target !== "_self") return
  if (link.hasAttribute("download")) return

  let target
  try {
    target = routeTargetFromUrl(new URL(link.getAttribute("href"), window.location.href))
  } catch {
    return
  }
  if (!target) return

  if (isHomeReturnTransitionActive()) {
    event.preventDefault()
    return
  }

  const projectCard = link.closest?.("[data-project-card]") || null
  if (projectCard && siteState.projectPreviewScrollCard === projectCard) {
    event.preventDefault()
    event.stopPropagation()
    scheduleProjectPreviewTransitionIntent(projectCard, true, target)
    return
  }
  const leaving = activeProjectDetailDrawer()
  if (projectCard && leaving?.element.dataset.drawerState === "closing") {
    event.preventDefault()
    event.stopPropagation()
    // The last choice counts: this one replaces what was to follow.
    closeProjectDetailDrawer({
      afterClose: () => leaving.card === projectCard
        ? openProjectDetailDrawer(projectCard, target)
        : requestProjectPreviewExpansion(projectCard),
    })
    return
  }
  if (projectCard && document.documentElement.hasAttribute("data-project-preview-transition")) {
    event.preventDefault()
    event.stopPropagation()
    const sameIntent = siteState.projectPreviewTransitionIntent?.card === projectCard
    const wantsDetail = sameIntent || (activeProjectPreview() === projectCard &&
      document.documentElement.dataset.projectPreviewTransition !== "exiting")
    scheduleProjectPreviewTransitionIntent(projectCard, true, wantsDetail ? target : null)
    return
  }
  if (projectCard && target.path !== routeFromLocation() && !projectCard.classList.contains("is-project-preview")) {
    event.preventDefault()
    event.stopPropagation()
    // Preserve the card's original grid column while the catalogue glides it
    // into the reading band. Only after that motion settles do we switch the
    // row to its sticky/full-bleed preview layout; this avoids the clicked
    // card reflowing into the next row before it becomes sticky.
    requestProjectPreviewExpansion(projectCard)
    return
  }

  if (projectCard && projectCard.classList.contains("is-project-preview") && target.path !== routeFromLocation()) {
    event.preventDefault()
    event.stopPropagation()
    if (activeProjectDetailDrawer()?.card === projectCard) {
      closeProjectDetailDrawer()
      return
    }
    clearProjectPreviewExitGhosts()
    openProjectDetailDrawer(projectCard, target)
    return
  }

  if (
    projectCard &&
    projectCard.classList.contains("is-project-preview") &&
    activeProjectDetailDrawer()?.card === projectCard &&
    activeProjectDetailDrawer()?.element?.dataset.drawerState !== "closing" &&
    target.path === routeFromLocation()
  ) {
    event.preventDefault()
    event.stopPropagation()
    closeProjectDetailDrawer()
    return
  }

  if (target.path === routeFromLocation()) {
    const hashCategory = normalizeCatalogFilter(target.hash)
    if (target.path === "/" && (hashCategory || target.hash === "resume")) return
    if (target.path !== "/" || !target.hash) event.preventDefault()
    return
  }

  event.preventDefault()
  // A link into a project -- an Access line, a cross-reference in a case body --
  // opens that project's drawer rather than navigating to a page.
  if (target.path !== "/" && openProjectRouteAsDrawer(target.path)) return

  if (prefersReducedMotion()) {
    clearProjectPreviewExitGhosts()
    navigateRouteWithoutTransition(target.url)
    return
  }

  clearProjectPreviewExitGhosts()
  startHomeReturnTransition(target.url)
}

function handlePopState() {
  const target = routeTargetFromUrl(new URL(window.location.href))
  if (!target) {
    clearProjectPreviewExitGhosts()
    cancelHomeReturnTransition()
    render()
    return
  }

  // Older history entries can still hold a project URL. Trade it for home and
  // reopen the drawer instead of restoring a page that no longer exists.
  if (target.path !== "/") {
    clearProjectPreviewExitGhosts()
    cancelHomeReturnTransition({ syncHeaderToScroll: false })
    window.history.replaceState(null, "", homeUrl().href)
    if (!document.querySelector(".catalog")) render()
    openProjectRouteAsDrawer(target.path)
    return
  }

  const currentDomRoute = document.querySelector(".site-main")?.dataset.route
  if (currentDomRoute === targetRouteDatasetValue(target.path) || prefersReducedMotion()) {
    clearProjectPreviewExitGhosts()
    navigateRouteWithoutTransition(target.url, { updateHistory: false })
    return
  }

  clearProjectPreviewExitGhosts()
  cancelHomeReturnTransition({ syncHeaderToScroll: false })
  startHomeReturnTransition(target.url, { updateHistory: false })
}

// A text-aware hover caret gives selectable paragraphs the same spatial cue as
// a text cursor. Its height follows the actual line box beneath the pointer,
// so large display type and compact detail copy each get the correct scale.
function installParagraphHoverCaret() {
  if (document.querySelector("[data-paragraph-hover-caret]")) return
  const caret = document.createElement("span")
  caret.dataset.paragraphHoverCaret = "true"
  caret.setAttribute("aria-hidden", "true")
  const caretMark = document.createElement("span")
  caretMark.className = "paragraph-hover-caret__mark"
  caretMark.setAttribute("aria-hidden", "true")
  caret.appendChild(caretMark)
  // A manual popover sits in the browser's top layer, so the caret is drawn
  // over modal dialogs and fullscreen elements too (invert-cursor.js raises
  // it again whenever one of those opens above it).
  caret.popover = "manual"
  document.body.appendChild(caret)
  try { caret.showPopover?.() } catch { /* no popover support: a fixed layer as before */ }
  // Keep the marker the same physical height as the normal 14px square
  // cursor.  Do not use a multi-line Range rectangle here: Safari can
  // report the whole paragraph as one tall rect, which previously made the
  // marker cover several rows.
  const visualLineHeight = 14
  let activeParagraph = null
  let hideTimer = 0
  let restTimer = 0
  let pointerX = NaN
  let pointerY = NaN
  let recheckFrame = 0
  // Position follows the pointer continuously; snapping Y to the nearest
  // line made the caret feel magnetised while moving through a paragraph.
  const place = (x, y) => {
    caret.style.setProperty("--paragraph-caret-x", `${x.toFixed(2)}px`)
    caret.style.setProperty("--paragraph-caret-y", `${(y - visualLineHeight / 2).toFixed(2)}px`)
  }
  // A text caret blinks only while the hand rests, as an editor's does: a
  // pointer that blinks off while it moves reads as a lost cursor.
  const rest = () => {
    window.clearTimeout(restTimer)
    caret.removeAttribute("data-resting")
    restTimer = window.setTimeout(() => caret.setAttribute("data-resting", "true"), 600)
  }
  const hide = () => {
    activeParagraph?.classList.remove("is-paragraph-hovering")
    activeParagraph = null
    window.clearTimeout(restTimer)
    caret.removeAttribute("data-resting")
    if (!caret.hasAttribute("data-visible")) {
      window.clearTimeout(hideTimer)
      document.documentElement.removeAttribute("data-paragraph-caret-transition")
      return
    }
    // One return per exit. Restarting it on every move kept the square
    // cursor hidden for as long as the pointer kept moving off the copy.
    if (caret.getAttribute("data-mode") === "restoring") return
    // The square cursor must wait for the vertical marker's reverse squeeze;
    // otherwise the two independent pointer surfaces are visible together for
    // the 240ms return window.
    document.documentElement.setAttribute("data-paragraph-caret-transition", "true")
    caret.setAttribute("data-mode", "restoring")
    window.clearTimeout(hideTimer)
    hideTimer = window.setTimeout(() => {
      caret.removeAttribute("data-visible")
      caret.removeAttribute("data-mode")
      document.documentElement.removeAttribute("data-paragraph-caret-transition")
    }, 240)
  }
  // What lies under the pointer decides the caret, whether the pointer
  // moved or the page moved under a still pointer.
  const update = (x, y) => {
    // The squeeze back follows the hand, so the square it becomes is where
    // the square cursor takes over.
    if (caret.getAttribute("data-mode") === "restoring") place(x, y)
    const node = document.elementFromPoint(x, y)
    const paragraph = node?.closest?.("p")
    if (!paragraph || paragraph.closest(".project-preview-copy, .project-meta, [aria-hidden='true']")) {
      hide()
      return
    }
    // Only selectable copy owns the paragraph caret.  Decorative or disabled
    // paragraphs keep the free-moving square pointer surface.
    if (window.getComputedStyle(paragraph).userSelect === "none") {
      hide()
      return
    }
    const range = document.createRange()
    range.selectNodeContents(paragraph)
    const rects = [...range.getClientRects()].filter((rect) => rect.width > 0 && rect.height > 0)
    if (!rects.length) { hide(); return }
    document.documentElement.removeAttribute("data-paragraph-caret-transition")
    if (activeParagraph !== paragraph) {
      activeParagraph?.classList.remove("is-paragraph-hovering")
      activeParagraph = paragraph
      activeParagraph.classList.add("is-paragraph-hovering")
    }
    window.clearTimeout(hideTimer)
    place(x, y)
    caret.style.setProperty("--paragraph-caret-height", `${visualLineHeight.toFixed(2)}px`)
    caret.setAttribute("data-visible", "true")
    caret.setAttribute("data-mode", "cursor")
  }
  document.addEventListener("pointermove", (event) => {
    pointerX = event.clientX
    pointerY = event.clientY
    update(pointerX, pointerY)
    if (caret.getAttribute("data-mode") === "cursor") rest()
  }, { passive: true })
  // A scroll moves the page, not the pointer: look again at what is under
  // it on the next frame instead of hiding the caret (the square cursor
  // stayed hidden over copy until the mouse moved again).
  window.addEventListener("scroll", () => {
    if (!Number.isFinite(pointerX) || recheckFrame) return
    recheckFrame = requestAnimationFrame(() => {
      recheckFrame = 0
      if (!Number.isFinite(pointerX)) return
      update(pointerX, pointerY)
      if (caret.getAttribute("data-mode") === "cursor") rest()
    })
  }, { passive: true, capture: true })
  const leave = () => {
    pointerX = NaN
    pointerY = NaN
    hide()
  }
  document.addEventListener("pointerleave", leave, { passive: true })
  document.documentElement.addEventListener("mouseleave", leave, { passive: true })
}

for (const type of ["pointerover", "pointerdown", "focusin"]) {
  document.addEventListener(type, handleProjectTypeSystemIntent, { passive: true })
}
document.fonts?.addEventListener?.("loadingdone", handleProjectFontsLoaded)
document.addEventListener("click", handleRouteLinkClick, { capture: true })
document.addEventListener("click", dismissProjectPreview)
document.addEventListener("keydown", handleProjectPreviewKeydown)
function interruptProjectProgrammaticScroll() {
  // Trackpad momentum may arrive after a click. It transfers scrolling to
  // the user, while the mounted preview still owns its reveal/retract.
  cancelProjectPreviewAnchor()
  siteState.projectPreviewScrollFinish?.({ stay: true })
}
// Back in view after the tab was hidden, what was on its way there is there.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return
  document.querySelectorAll("[data-project-bar-still]").forEach((card) => card.removeAttribute("data-project-bar-still"))
  siteState.projectPreviewScrollFinish?.()
  const bar = activeProjectPreview()
  if (bar?.getAttribute("data-project-preview-ready") === "true" && bar.__projectPreviewExpandGhost) clearProjectPreviewExpandGhostState(bar)
  const state = activeProjectDetailDrawer()
  if (!state) return
  if (state.resizeFrame) { cancelAnimationFrame(state.resizeFrame); state.resizeFrame = 0 }
  // One that scrolls the page on its way is moved by our own frames, and goes on.
  if (!state.motion?.driven) state.motion?.settle()
  requestProjectDetailHeaderUpdate()
})
const SCROLL_KEYS = new Set(["PageDown", "PageUp", "Home", "End", "ArrowDown", "ArrowUp", " "])
window.addEventListener("keydown", (event) => {
  if (SCROLL_KEYS.has(event.key)) interruptProjectProgrammaticScroll()
}, { passive: true })
window.addEventListener("wheel", interruptProjectProgrammaticScroll, { passive: true })
// Not on touchstart: a tap is a choice, not a scroll, and what it chooses is
// only known with its click.
window.addEventListener("touchmove", interruptProjectProgrammaticScroll, { passive: true })
// Focus is shown for the keyboard (styles.css, data-pointer-focus): a card that
// was clicked has none to show until the keyboard moves on.
document.addEventListener("pointerdown", (event) => {
  const card = event.target?.closest?.("[data-project-card]")
  document.querySelectorAll("[data-pointer-focus]").forEach((other) => { if (other !== card) other.removeAttribute("data-pointer-focus") })
  card?.setAttribute("data-pointer-focus", "")
}, { passive: true, capture: true })
document.addEventListener("keydown", (event) => {
  if (event.key === "Tab") document.querySelectorAll("[data-pointer-focus]").forEach((card) => card.removeAttribute("data-pointer-focus"))
}, { passive: true, capture: true })
window.addEventListener("red:public-dither-ready", (event) => {
  if (event?.detail?.generated) stopLegacyCatalogHalftoneWork()
})
window.addEventListener("popstate", handlePopState)
// Header logo motion changes the catalogue width and every preceding row's
// height. Discard the row positions captured at the previous width before
// calculating a rule's distance from the header's live painted edge.
window.addEventListener("red:layout-geometry-invalidated", () => {
  invalidateRuleGeometry()
  requestRuleFadeUpdate()
}, { passive: true })
const entryDrawerRoute = claimEntryRouteAsDrawer()
render()
preloadPictureRelays()
installParagraphHoverCaret()
applyFigmaCaptureState()
if (entryDrawerRoute) openProjectRouteAsDrawer(entryDrawerRoute)
