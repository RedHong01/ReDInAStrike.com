import {
  BINARY_MOTION_DEFAULTS,
  buildBinaryOrder,
  constrainBinaryGridSize,
  readBinaryColors,
  smooth01,
} from "./binary-surface-core.js?v=20260905-perf1"
import { PUBLISHED_DITHER_CONFIG } from "./dither-default.js?v=20260905-perf1"
import { renderCard as renderDitherCard } from "./dither-engine.js?v=20261222-tone1"
import { type3Projects } from "./type3-cases.js"
import { closeCardBooklets, enhancePrintMockups, destroyPrintMockups, dropCardBooklets, passCardBooklet, preloadPrintMockup, stagePrintMockups } from "./print-mockup-entry.js"
import { printStills } from "./print-stills.js"
import { mediaSizes } from "./media-sizes.js"
import { cardSpines } from "./card-spines.js"
import { prototypeHeroMarkup, projectPrototypes } from "./prototype-embeds.js"
import { losslessImagePairs } from "./lossless-image-pairs.js"
import { projectArticleMarkup } from "./project-article.js"
import { projectPages } from "./project-pages.js"
import { pictureRelayPrepare, pictureRelayPlay, pictureRelayReset, preloadPictureRelays } from "./picture-relay.js"
import { projectBarCurve, projectBarGround, runProjectBarClock } from "./project-bar-motion.js"
import { createScrollFold } from "./scroll-fold.js"
import { whenPictureIsThere } from "./binary-surface-core.js?v=20260905-perf1"
import { createHeaderNavFold } from "./header-nav-fold.js"
import { createHeaderTouchFold } from "./header-touch-fold.js"
import { barGroundParts, carryProjectBarGround, layProjectBarGround, nudgeProjectBarGround, paintProjectBarGround, raiseProjectBarGround, takeProjectBarGround } from "./project-bar-ground.js"
import { carrySideBar, looseSideBar, pastPinnedBar, shareSideBar, syncSideStrip } from "./side-strip.js"
import { paintedPicture, projectBarPrint, projectBarWay, projectPictureLayer } from "./project-bar-print.js"
import { isStackedProjectBar } from "./stacked-project-bar.js"
import {
  dropProjectBar,
  foldProjectBar,
  isProjectBarAway,
  projectBarColumn,
  projectBarCompactHeight,
  projectBarMoment,
  projectBarPlan,
  restProjectBar,
  resumeProjectBar,
  staleProjectBarPlan,
} from "./project-bar-fold.js"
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
} from "./viewport-boundary-core.js?v=20261228-place1"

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
const PROJECT_BAR_OVER_ABOUT_ATTRIBUTE = "data-project-bar-over-about"
const DITHER_CATEGORY_ENTER_ATTRIBUTE = "data-dither-category-enter-reveal"
// A card that comes home among dots, as dots (bringHomeAsDots). Its plate takes the mark off.
const DOTS_COME_HOME_ATTRIBUTE = "data-dots-come-home"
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
    // The whole cover as it was printed, its white margins included (Red,
    // 2026-12-22): from September on the picture had been cut to the ink.
    image: "assets/framer-live/pitchfork.jpg",
    // The masthead cut from the issue's cover (booklets/pitchfork-01.jpg).
    titleLogo: "assets/case-study/pitchfork-wordmark.png",
    // Where the picture draws the project's name on plain ground, the bar's own
    // colour (x, y, width, height as shares): stacked, that name itself goes to
    // the mini bar (stacked-project-bar.js).
    pictureName: [76 / 1275, 140 / 1650, 1122 / 1275, 306 / 1650],
    // The bar's, the cover's own white. Said here and not sampled: Safari now
    // and then has the picture too late, and the bar stood on bare paper.
    mediaBackground: "#ffffff",
    imagePosition: "center top",
    // A print piece is shown whole, never cropped (Red, 2026-12-19).
    imageFit: "contain",
  },
  {
    pageTitle: "Build and Shoot",
    displayTitle: "Tabletop Game Prototype",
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
    // Its picture is half black, half green, and either might have been taken for its ground.
    mediaBackground: "#1ed860",
    titleLogo: "assets/case-study/title-logos/my-fridge.svg",
    imageFit: "contain",
    imageScale: 0.86,
  },
  {
    pageTitle: "Assets Hub",
    displayTitle: "Interaction Prototype",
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
    alsoIn: ["game"],
    image: "assets/framer-live/youtube-pjbu-hq.jpg",
    // 4:3. Shown whole, as every picture is up to 700px, it had bars at its sides (Red, 30 Dec 2026).
    narrowImageFit: "cover",
    webglEmbed: "curtain-play/",
  },
  {
    pageTitle: "Frontroomsss",
    displayTitle: "Ongoing Game Project",
    date: "10/2/2026-Present",
    path: "/frontrooms-3d",
    navHash: "ongoing",
    alsoIn: ["game"],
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
    alsoIn: ["game"],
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
    alsoIn: ["game"],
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
    alsoIn: ["game"],
    image: "assets/framer-live/alt-controller-2025-b.png",
    // The game's logo in one line, in the version for small sizes, where the fish
    // is not cut, with a dark outline (Red, 30 December 2026). The curtains on the
    // cover carry the same one. The outline lies round the letters: they are as
    // large as they were without it.
    titleLogo: "assets/case-study/title-logos/sushigo.svg",
    titleLogoName: 1673 / 1873,
  },
  {
    pageTitle: "Slow'em Down",
    displayTitle: "Game Prototype",
    date: "3/10/2026-Present",
    path: "/game-prototype",
    navHash: "ongoing",
    alsoIn: ["game"],
    image: "assets/framer-live/game-prototype-2026.png",
    titleLogo: "assets/case-study/title-logos/slow-em-down.svg",
    webglEmbed: "innovative-game-mechanic-redw/",
  },
  {
    pageTitle: "Butter Beatdown 2",
    displayTitle: "Alternative Controller Game Prototype",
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
    alsoIn: ["game"],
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
    typeSystem: "untitled-sans",
    navHash: "ongoing",
    image: "assets/framer-live/narrative-doc-2025-b.jpeg",
    mediaBackground: "#fdfdfd",
    imagePosition: "center top",
    imageFit: "contain",
  },
  // Enlargements, OFF SCREEN and Hohhot (Type 3, Fall 2026): src/type3-cases.js.
  ...type3Projects,
  // Last, because the places of the others in this list decide their sides.
  {
    pageTitle: "Dropline",
    displayTitle: "Windows Tray App",
    date: "12/31/2026",
    path: "/dropline",
    navHash: "interaction",
    image: "assets/case-study/dropline/cover.png",
    titleLogo: "assets/case-study/title-logos/dropline.svg",
    // The name stands alone on its strip of the cover: the bar takes all of it.
    pictureName: [60 / 1280, 463 / 720, 769.7 / 1280, 211.6 / 720],
    mediaBackground: "#f8f7f5",
  },
  {
    pageTitle: "Figma Importer",
    displayTitle: "Unity Editor Plugin",
    date: "4/3/2026-Present",
    path: "/figma-importer",
    navHash: "interaction",
    // The poster "One pixel, one meter" as a cover. Its name stands among the lines of light, not on
    // plain ground, so there is no pictureName: the bar takes the name from the logo.
    image: "assets/case-study/figma-importer/cover.png",
    titleLogo: "assets/case-study/title-logos/figma-importer.svg",
    // The I stands taller than the other letters. They are as large as those of a logo without one.
    titleLogoName: 907 / 1563,
    imageFit: "contain",
    mediaBackground: "#001122",
  },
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
// A project can stand in more than one category: an ongoing game is a game too.
const projectCategories = (project) => [project.navHash, ...(project.alsoIn || [])]
const catalogProjectEntriesByCategory = new Map()
catalogProjectEntriesNewestFirst.forEach((entry) => {
  for (const category of projectCategories(entry.project)) {
    const entries = catalogProjectEntriesByCategory.get(category) || []
    entries.push(entry)
    catalogProjectEntriesByCategory.set(category, entries)
  }
})
const filterableProjectHashes = new Set(projects.flatMap(projectCategories))
const CATALOG_FILTER_EXIT_MS = 430
const CATALOG_FILTER_ENTER_MS = 560
const CATALOG_FILTER_STAGGER_MS = 28
const CATALOG_HALFTONE_DELAY_MS = 120
const CATALOG_HALFTONE_DRAW_MS = 1400
const CATALOG_COLOR_SNOW_EXIT_COVER_MS = 140
const CATALOG_COLOR_SNOW_ENTER_COVER_MS = 220
const CATALOG_COLOR_SNOW_ENTER_DEFER_MS = 54
const CATALOG_COLOR_SNOW_SWAP_OVERLAP_MS = 128
const CATALOG_COLOR_SNOW_VIEWPORT_MARGIN = 620
const CATALOG_ENTER_DITHER_READY_MAX_WAIT_MS = 320
const CATALOG_RULE_SCROLL_SETTLE_MS = 120
// Ignore tiny jitter-frame weight changes so subpixel boundary drift does not
// continuously flip transition direction while scrolling.
const PROJECT_RULE_WEIGHT_UPDATE_EPSILON = 0.004
// A share of the fold too small to be one.
const PROJECT_BAR_REST_EPSILON = 0.001
// Thickness of the article's closing rule (.project-detail-drawer::after).
const PROJECT_DETAIL_SEAM_RULE_PX = 1
// The incoming rule takes the seam over once it is within this distance of
// the lead's edge: one rule width plus half a pixel of row rounding, so the
// lead's blended rule and the incoming rule never paint on adjacent rows
// (a 2px line) or on the same row (where the difference blend erases it).
const PROJECT_DETAIL_SEAM_HANDOVER_PX = 1.5
// Where About begins that rule is About's, and the article ends above it (syncArticleAboutSeam).
const articleClosingRule = (drawer) => (drawer?.hasAttribute("data-meets-about") ? 0 : PROJECT_DETAIL_SEAM_RULE_PX)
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
const PROJECT_PREVIEW_SURFACE_DURATION_MS = 560
// The site's one black (`--rich-black` in styles.css), for colours JS writes.
const RICH_BLACK = Object.freeze({ css: "rgb(0, 17, 34)", red: 0, green: 17, blue: 34 })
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
// The first thing the page is used with is a finger. With a mouse all of what asks this stays as
// it was. (`headerTouchFold.finger` is another question: whether it is a finger just now.)
const FINGER = window.matchMedia("(hover: none) and (pointer: coarse)")
// Where the catalogue's rows stand clear of the logo (styles.css), and so get
// wider as it shrinks.
const CATALOGUE_BESIDE_LOGO = window.matchMedia("(min-width: 981px) and (orientation: landscape)")
// Which of the menu's two layouts (column, row) lies under its words while
// they are on their way between the two (header-nav-fold.js): the nearer one,
// with a dead band.
const HEADER_COMPACT_ENTER = 0.74
const HEADER_COMPACT_EXIT = 0.66
const HEADER_VISUAL_STYLE_PROPERTIES = new Set([
  "--header-height",
  "--logo-size",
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
  "--header-interior-logo-size",
  "--header-interior-height",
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
    .filter(({ project }) => !projectCategories(project).includes(normalizedCategory))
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
  const selector = ".pa-section"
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
  const title = section.querySelector("h2")?.textContent?.replace(/\s+/g, " ").trim() || section.getAttribute("aria-label") || `Section ${index + 1}`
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
  pagePlaced: { top: 0, width: 0 },
  layoutWidth: window.innerWidth,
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
  mediaBackgroundImageBound: new WeakSet(),
  mediaBackgroundCache: new Map(),
  projectPreviewMotionId: 0,
  projectPreviewTransitionIntent: null,
  // When the bar that is leaving will have left, and which choice was the last.
  projectPreviewLeavesUntil: 0,
  projectChoiceToken: 0,
  projectPreviewRefreshFrame: 0,
  projectPreviewRefreshPending: false,
  projectPreviewExitGhosts: new Set(),
  projectPreviewAnchorFrame: 0,
  projectPreviewAnchorToken: 0,
  projectPreviewScrollFrame: 0,
  projectPreviewScrollToken: 0,
  projectPreviewScrollCard: null,
  projectScrollWheel: 0,
  projectWheeledAt: -Infinity,
  projectPressed: null,
  projectChosen: null,
  scrollDirection: 1,
  projectDetailDrawer: null,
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
    headerFold.moving ||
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
// delta: pitchfork 0.91/27, youtube-pjbu-hq 1.91/21, narrative-doc-2025-b
// 3.24/28. None is dithered stipple art — narrative-doc-2025-b (the Untitled
// Sans specimen's cover, from its design file) is a halftone over heavy film
// grain, where the delta is grain reshuffling rather than structural loss. The
// snow engine quantizes to 9-28 palette levels on a downsampled grid, so none
// of this can surface.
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

function imageSourceAttrs(path) {
  const sourcePath = String(path || "")
  const queryStart = sourcePath.search(/[?#]/)
  const basePath = queryStart === -1 ? sourcePath : sourcePath.slice(0, queryStart)
  const suffix = queryStart === -1 ? "" : sourcePath.slice(queryStart)
  const sourceUrl = asset(`${basePath}${suffix}`)
  const webpPath = EXACT_WEBP_IMAGE_PAIRS.get(basePath)

  if (!webpPath) return `src="${escapeHtml(sourceUrl)}"`

  return `src="${escapeHtml(sourceUrl)}" srcset="${escapeHtml(asset(`${webpPath}${suffix}`))} 1x"`
}

// A card's picture has its own proportions before it has loaded, so the bar on
// narrow windows, which is as tall as its picture asks, opens at its full
// height on a slow line too (media-sizes.js).
function pictureRoomAttr(path) {
  const size = mediaSizes.get(String(path || "").split(/[?#]/)[0])
  return size ? `style="aspect-ratio: auto ${size[0]} / ${size[1]}"` : ""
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

// On a page enlarged with two fingers Safari tells the scroll and the place of everything
// from the part of the window that is seen (enlarged-view.js). What is pinned is pinned in
// the window: so much of it lies above that part, and so far the window has scrolled.
const windowAboveView = () => window.__RED_ENLARGED__?.past || 0
const windowScrollTop = () => (window.scrollY || window.pageYOffset || 0) - windowAboveView()

function currentRouteCompactProgress() {
  return clamp(windowScrollTop() / readHeaderMetrics().distance, 0, 1)
}

function sectionScrollTop(hash) {
  const target = document.getElementById(hash)
  if (!target) return null
  const currentY = window.scrollY || window.pageYOffset || 0
  // Its own upper rule comes to rest on the header's lower one, or a part of a
  // pixel under it: one line there, not two a pixel apart.
  const headerOffset = readHeaderMetrics().compactHeight - 1
  return Math.max(0, Math.ceil(target.getBoundingClientRect().top + currentY - headerOffset))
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
  notePagePlace()
}

// Where the page stands, and at which width it belongs there.
function notePagePlace() {
  siteState.pagePlaced = { top: window.scrollY, width: window.innerWidth }
}

// Where a page can stand: on whole pixels in Safari and Firefox, and elsewhere on those of the screen, which at 125 or
// 150 % are no whole ones. Asked for one of those it stood up to 1.3 px past it.
const SCROLLS_WHOLE_PIXELS = typeof GestureEvent !== "undefined" || CSS.supports("-moz-appearance", "none")
const pageDots = () => (SCROLLS_WHOLE_PIXELS ? 1 : window.devicePixelRatio || 1)
// The layout's own fractions are of this size, and not seen.
const A_HAIR = 0.04
const nextPagePlace = (top) => Math.ceil((top - A_HAIR) * pageDots()) / pageDots()
const nearPagePlace = (top) => Math.round(top * pageDots()) / pageDots()

function standPageAt(top) {
  setPageScrollTop(top)
  if ((window.scrollY || window.pageYOffset || 0) < top - 0.01) setPageScrollTop(Math.ceil(top))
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
    const progress = clamp(windowScrollTop() / readHeaderMetrics().distance, 0, 1)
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
    setHeaderTarget(clamp(windowScrollTop() / readHeaderMetrics().distance, 0, 1), true)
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

// A project with a booklet (its page opens on one, project-pages.js) shows it on
// its card: the cover lies on the page's own paper, with no ground of its own,
// and opens under the pointer (print-card.js; Red, 2026-12-28). The colour of
// such a project belongs to its bar.
const projectBooklet = (project) => projectPages[project.path]?.book?.publication || ""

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
    ...(project.narrowImageFit ? [`--narrow-image-fit: ${project.narrowImageFit}`] : []),
    `--image-position: ${project.imagePosition || "center center"}`,
    // A booklet has no ground to keep a distance to: its cover is as high as the
    // frame, like every picture beside it (Red, 2026-12-29). Contain plus a scale
    // is the one fit the CSS and the dither/snow engines draw alike.
    `--image-scale: ${projectBooklet(project) ? 1 : project.imageScale ?? 1}`,
    `--preview-image-fit: ${project.previewImageFit || "contain"}`,
    `--preview-image-position: ${project.previewImagePosition || project.imagePosition || "center center"}`,
    ...(projectBooklet(project) ? ["--media-bg: var(--media-surface)", ...(project.mediaBackground ? [`--preview-media-bg: ${background}`] : [])] : [`--media-bg: ${background}`]),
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

// What a second activation of an open bar does. With a mouse the cursor says it ("Click
// again to view", invert-cursor.js). A finger has none, so under a finger the bar's own
// sentence ends in it: it is set, comes up, folds and goes as the words before it do. (A
// line of its own on every card Red had taken off on 10 September 2026.) Once the article
// is out it is wiped off; its room stays, or the bar would get another height. And whoever
// has opened one article knows: no other bar says it again.
const TAP_HINT = "Tap\u00a0to\u00a0view."
let tapHintIsKnown = false
function sayTapHint(card, says) {
  const old = card.querySelector(".project-tap-hint")
  if (old) {
    old.previousSibling?.remove()
    old.remove()
  }
  // (With a project's own address its article opens by itself.)
  const sentence = says && !tapHintIsKnown && !siteState.projectRouteEntry && card.querySelector(".project-preview-summary")
  if (!sentence) return
  const hint = document.createElement("span")
  hint.className = "project-tap-hint"
  hint.setAttribute("aria-hidden", "true")
  hint.textContent = TAP_HINT
  sentence.append("\u00a0", hint) // (With the word before it: by itself on a last line it read like a button.)
}

function wipeTapHint(card) {
  if (!siteState.projectRouteEntry) tapHintIsKnown = true
  const hint = card.querySelector(".project-tap-hint:not([data-away])")
  if (!hint) return
  hint.setAttribute("data-away", "")
  if (prefersReducedMotion()) return
  hint.animate(
    [{ clipPath: "inset(-20% -2% -20% -2%)", visibility: "visible" }, { clipPath: "inset(-20% 100% -20% -2%)", visibility: "visible" }],
    { duration: 210, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
  )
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
  const booklet = projectBooklet(project)
  const mediaBackgroundClass = project.mediaBackground && !booklet ? " has-media-background" : ""
  const mediaBackgroundMode = project.mediaBackground ? "fixed" : "image"
  const halftoneCanvas = options.muted
    ? `<canvas class="project-halftone" aria-hidden="true"></canvas>`
    : ""
  const cardSide = loadingIndex % 2 === 0 ? "left" : "right"
  // What the cover of a booklet lies on: its own shadow (styles.css, .card-shadow).
  const [coverWidth, coverHeight] = (booklet && mediaSizes.get(project.image)) || [0, 0]
  const cover = coverHeight ? `; --cover-shape: ${(coverWidth / coverHeight).toFixed(4)}; --cover-hair: ${cardSpines[booklet]?.hair ?? 0}` : ""
  const shadow = coverHeight
    ? `<span class="card-shadow" aria-hidden="true" style="background-image: url('${escapeHtml(asset(`assets/booklets/card/${booklet}-shadow.webp`))}')"></span>`
    : ""
  // And the shade on it, along its spine, where it goes down into the binding (.card-spine).
  const spine = coverHeight && cardSpines[booklet]
    ? `<span class="card-spine" aria-hidden="true" style="background-image: linear-gradient(90deg, ${cardSpines[booklet].shade}); background-size: ${(cardSpines[booklet].wide * 100).toFixed(2)}% 100%"></span>`
    : ""

  return `
    <a class="project-card${mutedClass}" href="${hrefFor(project.path)}" data-project-card data-card-side="${cardSide}" data-section="${escapeHtml(projectCategories(project).join(" "))}" data-index="${index}" data-media-bg-mode="${mediaBackgroundMode}"${booklet ? ` data-booklet="${escapeHtml(booklet)}"` : ""}${projectIdentityAttributes(project)} aria-label="${escapeHtml(`${project.displayTitle}, ${project.pageTitle}, ${project.date}`)}" aria-expanded="false" style="${mediaStyle(project)}${cover}"${mutedAttributes}>
      ${shadow}<figure class="project-media${mediaBackgroundClass}"${videoAttributes}>
        <img
          ${imageSourceAttrs(project.image)}
          ${pictureRoomAttr(project.image)}
          alt="${escapeHtml(project.pageTitle)}"
          sizes="(max-width: 700px) calc(100vw - 36px), (max-width: 980px) min(760px, calc(100vw - 48px)), 44vw"
          loading="${eagerImage ? "eager" : "lazy"}"
          fetchpriority="${fetchPriority}"
          decoding="async"
        />
        ${spine}${halftoneCanvas}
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
        <p class="project-preview-summary" data-typewriter-skip>${escapeHtml(projectPages[project.path].summary)}</p>
      </div>
      <i class="project-bar-over" aria-hidden="true"></i>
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

  card.style.setProperty("--preview-media-bg", result.background)
  card.style.setProperty("--preview-ink", result.ink)
  card.style.setProperty("--preview-rule", result.rule)
  // Not a card with a booklet: its colour is for the bar alone (projectBooklet).
  if (!card.dataset.booklet) {
    card.style.setProperty("--media-bg", result.background)
    media.classList.add("has-media-background")
  }
  // The lead band is a sibling of the case article, so its sampled theme colour
  // cannot be inherited. Publish it only into the active detail scope so one
  // catalog cover cannot tint every other project's accents.
  publishCaseAccent(card, result.background)
  // On a slow line a bar may stand open while its picture is still coming. Then what lies
  // under it, and its end beside the page, have the colour it had until now.
  if (card.classList.contains("is-project-preview")) {
    paintProjectBarGround()
    requestProjectDetailHeaderUpdate()
  }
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

const PROJECT_BAR_WAIT_MS = 120

function projectBarIsUnderWay() {
  const { projectPreviewTransition, projectPreviewScrollMotion, projectPreviewAnchor } = document.documentElement.dataset
  return Boolean(projectPreviewTransition || projectPreviewScrollMotion || projectPreviewAnchor)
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
  // Opening a project asks for the pictures of the cards further down. They come
  // while its bar is on its way, and looking for a picture's colour takes Safari
  // longer than a frame: where nobody sees the card it waits until the bar is there.
  const applyWhenReady = () => {
    if (!card.isConnected) return
    const box = card.getClientRects()[0]
    if (projectBarIsUnderWay() && !(box?.bottom > 0 && box.top < window.innerHeight)) {
      window.setTimeout(applyWhenReady, PROJECT_BAR_WAIT_MS)
      return
    }
    if (!applyDominantMediaBackground(card) && img.complete && img.naturalWidth) whenPictureIsThere(img, applyWhenReady)
  }
  if (img.complete && img.naturalWidth) whenPictureIsThere(img, applyWhenReady)
  img.addEventListener("load", applyWhenReady, { once: true, passive: true })
  img.addEventListener("error", applyWhenReady, { once: true, passive: true })
}

function setupMediaDominantBackgrounds(root = document) {
  root.querySelectorAll?.(".project-card").forEach(bindDominantMediaBackground)
}

function galleryTile(project, index, isClone = false) {
  const hiddenAttributes = isClone ? ` aria-hidden="true" tabindex="-1"` : ""
  const mediaBackgroundClass = project.mediaBackground && !projectBooklet(project) ? " has-media-background" : ""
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

// 100vw includes the classic scrollbar, so a full-bleed field overflows by its
// width and the page gains a horizontal scroll. Publish the difference once and
// keep it current on resize; overlay scrollbars simply report 0.
function syncPageGutter() {
  const gutter = Math.max(0, window.innerWidth - document.documentElement.clientWidth)
  document.documentElement.style.setProperty("--page-gutter", `${gutter}px`)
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

// A print project opens on the object itself: full width, frameless, before
// the pitch, where Pentagram, Made Thought and Order put the book. It opens on
// a spread rather than the closed cover, which the card already shows. The
// spread is there as a picture from the first frame of the drawer; the live
// book takes its place once the drawer lies still (print-mockup-entry.js).
function printMockupLeadMarkup(lead) {
  const still = printStills[lead.publication]?.start === lead.start ? printStills[lead.publication] : null
  const folded = printLeadFolds()
  const picture = still
    ? `<img class="print-lead-still" ${folded ? "data-folded " : ""}src="${escapeHtml(asset(folded ? still.folded : still.open))}" style="--pm-aspect:${still.aspect}${folded && still.paper ? `;--pm-paper:${still.paper};--pm-rise:${still.rise || 0}` : ""}" alt="${escapeHtml(still.alt)}" decoding="async" data-lightbox-disabled="true" />`
    : ""
  return `
        <section class="case-print-lead" aria-label="Interactive print preview" style="--pm-fit:${folded ? 1 : 0}">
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

// The site has one document. A project body is a drawer under its card on the
// home grid, so there is no second thing to render: a project URL is an entry
// point into this page, handled by claimEntryRouteAsDrawer().
function render() {
  // What hangs outside the app's markup (the blended rule, a lifted mockup)
  // and the page flags have to go with the article they belong to.
  if (activeProjectDetailDrawer()) closeProjectDetailDrawer({ immediate: true, refresh: false })
  siteState.projectPreviewTransitionIntent = null
  siteState.projectPreviewLead?.column?.disconnect()
  siteState.projectPreviewLead = null
  takeProjectBarGround()
  dropCardBooklets()
  app.innerHTML = homeMarkup()
  paintHalftonePlates(app)
  siteState.navMetricKey = ""
  siteState.navHoverSpacingKey = ""
  refreshDomCache()
  resetCatalogFilterState()
  setupMediaDominantBackgrounds(app)
  setupHeader()
  setupNavHoverSpacing({ force: true })
  setupNavHoverInteraction()
  setupFooterGallery()
  if (document.fonts) {
    document.fonts.ready
      .then(() => {
        setupNavHoverSpacing({ force: true })
        // Its words were measured before their face had come, and Safari does
        // not send the event it listens for (see setProjectPreview).
        headerNavFold.remeasure()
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
    // How far the bar is folded is a matter of the page's position alone.
    const applyRequestedDetailState = () => {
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

  // The width the styles go by. Android's browsers report a wider window as long
  // as anything hangs out of the page, and at the first layout the menu still
  // does: a phone of 390 px was measured as 560, and got a tablet's header. A
  // scrollbar takes less than this.
  const inner = window.innerWidth
  const page = document.documentElement.clientWidth
  const width = page && inner - page > 24 ? page : inner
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
  const read = Number.parseFloat(value)
  if (!Number.isFinite(read)) return
  // Gone is gone and whole is whole: a change too small to be written used to
  // leave a dash of a few pixels standing in the middle of the window.
  const next = read < PROJECT_RULE_WEIGHT_UPDATE_EPSILON ? 0 : read > 1 - PROJECT_RULE_WEIGHT_UPDATE_EPSILON ? 1 : read
  const current = Number.parseFloat(element.style.getPropertyValue(name))
  if (current === next) return
  if (next > 0 && next < 1 && Math.abs(current - next) < PROJECT_RULE_WEIGHT_UPDATE_EPSILON) return
  element.style.setProperty(name, String(next))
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
function syncHeaderFlowGap(height = siteState.headerVisualBottom, scrollTop = windowScrollTop()) {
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
function syncHeaderEdgeMode(progress, coverProgress = 0, scrollTop = windowScrollTop()) {
  const fromScroll =
    coverProgress === 0 &&
    !headerTouchFold.late &&
    !isHomeReturnTransitionActive() &&
    Math.abs(progress - clamp(Math.max(0, scrollTop) / readHeaderMetrics().distance, 0, 1)) < 0.002
  const root = document.documentElement
  if (fromScroll) {
    if (root.dataset.headerEdge !== "scroll") root.dataset.headerEdge = "scroll"
  } else if (root.dataset.headerEdge) {
    delete root.dataset.headerEdge
  }
  headerTouchFold.sync(progress, fromScroll)
}

// How far down an open project's bar is held: at the masthead's painted edge.
// While the scroll draws that edge nothing reaches it before the masthead is
// small. A finger can bring a bar there before this is written, so on a touch
// screen it is said once and for all: written too late, a strip of bare page
// stood between the masthead and the bar.
function pinProjectBar(headerBottom) {
  const top = headerTouchFold.on ? readHeaderMetrics().compactHeight : headerBottom
  setRootStyleProperty("--project-preview-sticky-top", `${top.toFixed(2)}px`)
}

// The masthead's inside: the logo's size, and the menu between its column and
// its row (header-nav-fold.js). It follows the edge on the site's one curve
// (scroll-fold.js); everywhere but on the scroll it goes with the edge. What
// has to fit under the edge, the logo and the middle everything stands about,
// is held in by it: closing, it goes with the edge; opening, it follows. The
// words of the menu stand where the scroll has brought them, also half way. All
// of it is drawn inside the fixed-height header box only (styles.css scopes
// --logo-size to it while the browser draws the edge), so nothing outside the
// header moves after the scroll stops.
const headerFold = createScrollFold((fold) => {
  applyHeaderInterior(fold)
  if (!headerFold.moving) return
  // The header reports "moving" until its inside has settled too.
  siteState.headerTrackSettleAt = performance.now() + HEADER_TRACK_SETTLE_MS
  if (!siteState.headerTrackSettleTimer) scheduleHeaderTrackSettle(HEADER_TRACK_SETTLE_MS)
})
const headerNavFold = createHeaderNavFold((small) => setHeaderNavLayout(small), () => headerTouchFold)
// On a touch screen the browser draws the inside, by the scroll itself.
const headerTouchFold = createHeaderTouchFold({
  readMetrics: readHeaderMetrics,
  nav: headerNavFold,
  setLayout: (small) => setHeaderNavLayout(small),
  setStyle: setRootStyleProperty,
  resync: () => {
    if (isHomeReturnTransitionActive()) return
    // Where the scroll stands, and not where a mouse had left the header on its way there.
    siteState.targetProgress = siteState.visualProgress = currentRouteCompactProgress()
    applyHeaderProgress(siteState.visualProgress)
  },
  pinned: () => {
    const card = activeProjectPreview()
    return [card?.closest(".project-row"), card]
  },
  placed: () => siteState.pagePlaced,
})

function applyHeaderInterior(interior, metrics = readHeaderMetrics()) {
  const held = Math.max(interior, headerFold?.target || 0)
  const logo = metrics.fullLogo + (metrics.compactLogo - metrics.fullLogo) * held
  const height = metrics.fullHeight + (metrics.compactHeight - metrics.fullHeight) * held
  setRootStyleProperty("--header-interior-logo-size", `${logo.toFixed(2)}px`)
  setRootStyleProperty("--header-interior-height", `${height.toFixed(2)}px`)
  // Which of the menu's two layouts lies under its words. The change is not
  // seen: they are painted on their way between the two all along.
  const wasSmall = document.body.dataset.headerCompact === "true"
  const small = interior > (wasSmall ? HEADER_COMPACT_EXIT : HEADER_COMPACT_ENTER)
  setHeaderNavLayout(small, metrics)
  headerNavFold.paint(interior, small, height, logo)
}

function setHeaderNavLayout(small, metrics = readHeaderMetrics()) {
  const density =
    metrics.width < 560
      ? "tiny"
      : metrics.width < 760
        ? "mobile"
        : small
          ? "titles"
          : "full"
  const headerCompact = small ? "true" : "false"
  const navMetricKey = `${density}:${headerCompact}`
  if (siteState.navMetricKey === navMetricKey) {
    setBodyDatasetValue("navDensity", density)
    setBodyDatasetValue("headerCompact", headerCompact)
    return
  }
  siteState.navMetricKey = navMetricKey
  // The menu has its other layout at once. Its words are painted on their way
  // there (header-nav-fold.js), and with the transitions that a new width sets
  // going they would be moved from places that are themselves on the move.
  const nav = document.querySelector(".nav-list")
  const still = nav && !nav.hasAttribute("data-nav-measuring")
  if (still) nav.setAttribute("data-nav-measuring", "")
  setBodyDatasetValue("navDensity", density)
  setBodyDatasetValue("headerCompact", headerCompact)
  setupNavHoverSpacing()
  if (!still) return
  void nav.offsetWidth
  nav.removeAttribute("data-nav-measuring")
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
  // catalogue's layout, performance-prelude.js) follow it, as a function of the
  // scroll. What is inside that edge follows it on the scroll only (`follow`,
  // trackHeaderProgress).
  const detailOpacity = 1
  const glassAlpha = 0.76 + (1 - 0.76) * coverProgress
  const glassBlur = 18 + (26 - 18) * coverProgress
  const glassShadowAlpha = 0
  // (On a phone it stands a thumb's breadth over the rule of an open bar, and looked paler.)
  const ruleAlpha = FINGER.matches ? 1 : 0.82
  // Read before anything is written: after the writes the same question costs
  // a layout of the whole page, in every frame of the fold.
  const scrollTop = windowScrollTop()

  // Once the browser draws the inside (header-touch-fold.js) nothing that is
  // seen of the header waits for these while a finger moves it, and each frame
  // that writes them styles the page anew. They are written when it has come to
  // rest (scheduleHeaderTrackSettle). Only a catalogue that stands beside the
  // logo widens with it, on a tablet held sideways.
  const touch = headerTouchFold.on
  if (!(touch && options.follow && !CATALOGUE_BESIDE_LOGO.matches)) {
    setRootStyleProperty("--header-height", `${height.toFixed(2)}px`)
    setRootStyleProperty("--logo-size", `${logo.toFixed(2)}px`)
    setRootStyleProperty("--header-full-height", `${metrics.fullHeight}px`)
    setRootStyleProperty("--header-compact-height", `${metrics.compactHeight}px`)
    setRootStyleProperty("--detail-opacity", detailOpacity.toFixed(4))
    setRootStyleProperty("--glass-alpha", glassAlpha.toFixed(4))
    setRootStyleProperty("--glass-blur", `${glassBlur.toFixed(2)}px`)
    setRootStyleProperty("--header-glass-shadow-alpha", glassShadowAlpha.toFixed(4))
    setRootStyleProperty("--header-rule-alpha", ruleAlpha.toFixed(4))
    syncHeaderFlowGap(height, scrollTop)
  }
  siteState.headerVisualBottom = height
  // Header progress already knows the intended painted bottom. Reuse it for
  // the sticky detail seam; a native rect is only needed after a mount or a
  // breakpoint change where the browser may have introduced a new offset.
  siteState.detailHeaderLiveBottom = height
  siteState.detailHeaderLiveBottomDirty = false
  if (touch) syncHeaderEdgeMode(progress, coverProgress, scrollTop)
  if (!headerTouchFold.on) {
    // Under a finger, and handed back by the browser, the inside is put where the
    // edge is. A follower still on its way went on writing when the browser had taken
    // over in the same frame, and the menu's words came to rest in wrong places.
    if (options.follow && !headerTouchFold.finger) headerFold.to(progress)
    else headerFold.jump(progress)
    if (!touch) syncHeaderEdgeMode(progress, coverProgress, scrollTop)
  }
  pinProjectBar(height)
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
      ? Math.max(0, headerRect.bottom + windowAboveView())
      : liveHeaderBottom
    siteState.detailHeaderLiveBottom = liveHeaderBottom
    siteState.detailHeaderLiveBottomDirty = false
  }
  if (liveHeaderBottom > 0) pinProjectBar(liveHeaderBottom)
  if (!drawerState.motion) keepProjectBarOffTheFoot(drawerState)
  // Measure the travel from the same edge the card is pinned to. The sticky
  // top written just above is the header's live painted bottom, while
  // headerVisualBottom is the height the header animation last intended; while
  // the header is mid-collapse the two can be a frame apart, and any
  // difference between the pin and the travel's origin shows up as a gap under
  // the lead or as copy hidden behind it.
  const headerHeight = liveHeaderBottom > 0
    ? liveHeaderBottom
    : Math.max(siteState.headerVisualBottom || 0, readHeaderMetrics().compactHeight)
  let drawerRect = drawerState.element.getBoundingClientRect?.()
  if (!Number.isFinite(card.__detailHeaderStart)) {
    const rect = card.getBoundingClientRect()
    card.__detailHeaderStart = rect.top + scrollY
    card.__detailHeaderOpenHeight = Math.max(1, rect.height)
  }
  // A new width lays the lead out anew: its open height and copy insets are
  // the preview's at that width, not the ones captured when it opened. So does
  // a new width of the column (projectBarColumn).
  const restColumn = projectBarColumn(card)
  if (card.__detailHeaderRestWidth !== window.innerWidth || card.__detailHeaderRestTall !== window.innerHeight ||
      card.__detailHeaderRestColumn !== restColumn) {
    if (Number.isFinite(card.__detailHeaderRestWidth)) {
      const rest = measureProjectPreviewLeadRest(card)
      if (rest) {
        card.__detailHeaderOpenHeight = rest.openHeight
        writeProjectPreviewLeadCopyInsets(card, rest)
        // The article still stood where the bar of before ended. Measured from there the bar took what it had grown for
        // a fold: it was as much shorter, and 1 to 3 px of bare paper lay between the two in every frame of the column's.
        setElementStyleProperty(card, "--project-detail-header-expanded-height", `${rest.openHeight.toFixed(2)}px`)
        drawerRect = drawerState.element.getClientRects()[0] || drawerRect
      }
    }
    card.__detailHeaderRestWidth = window.innerWidth
    card.__detailHeaderRestTall = window.innerHeight
    card.__detailHeaderRestColumn = restColumn
  }
  // Responsive content bounding keeps changing while the site header settles:
  // earlier catalogue rows can gain height even after scrolling has stopped.
  // The drawer's live flow edge is therefore the source of truth, not the
  // document position captured when it opened. Height + backfill stay constant,
  // so reading this edge cannot feed our own collapse back into the layout.
  syncProjectDetailHeaderAnchor(card, drawerState.element, drawerRect)
  const openHeight = card.__detailHeaderOpenHeight
  const compactHeight = projectBarCompactHeight(openHeight)
  const stickyStart = card.__detailHeaderStart - headerHeight
  // The lead collapses like a surface with a physical edge: one pixel of
  // scroll removes exactly one pixel of its height, so its painted bottom
  // stays welded to the top of the article copy instead of sliding over it.
  // The card holds its full flow footprint while it shrinks (styles.css
  // backfills the shortfall as margin), which is what makes this 1:1 mapping
  // land on the seam rather than pulling the article up twice as fast.
  const headerTravel = Math.max(1, openHeight - compactHeight)
  // Less than a pixel is the page resting on a whole one, not a fold. (And while the article comes out it is up to as much
  // further from its place than the bar: folded meanwhile, that ended short of it. Under a finger its ground does not.)
  const lap = barHasGround() ? 0 : drawerState.motion?.lap() || 0
  const folded = scrollY - windowAboveView() - stickyStart - (drawerState.unfolded || 0) - lap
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
    const tailHeight = Math.max(0, giveBack - articleClosingRule(drawerState.element) - siblingHeight)
    detailRow.style.setProperty("--project-detail-sticky-tail", `${tailHeight.toFixed(2)}px`)
    if (sibling) sibling.style.setProperty("--project-detail-sibling-lift", `${tailHeight.toFixed(2)}px`)
    drawerState.stickySibling = sibling || null
  }

  // The scroll position is the animation for the edge itself: nothing is eased
  // between it and the painted height. Following the scroll through a spring
  // used to let a fast flick outrun the collapse, leaving the lead tall over
  // copy it should have already uncovered, and easing back on the way up would
  // open a paper gap above the article now that the flow footprint no longer
  // tracks the animated height. The bar's inside is a different matter: it
  // follows the edge a beat behind (project-bar-fold.js).
  const edge = barEdgeFor(folded, headerTravel, progress)
  if (drawerRect) {
    // While the article comes out, bar and sheet are carried to their places, and this with
    // them (playDrawerOpening): it is laid where they are going.
    const top = drawerState.motion ? card.__detailHeaderStart : drawerRect.top + scrollY - openHeight
    groundProjectBar(card, { progress, edge, openHeight, top, end: top + openHeight + drawerRect.height - articleClosingRule(drawerState.element), article: drawerState.element })
    drawerState.motion?.bring?.(barGroundParts())
  }
  // With a mouse the last project's bar stands on a rule like About's until it folds, with its article between the two: that
  // has it for its upper edge, over which the bar lies by up to a pixel (styles.css).
  drawerState.overAbout ||= drawerState.element.hasAttribute("data-meets-about")
  const overAbout = drawerState.overAbout && progress === 0 && !barHasGround()
  card.toggleAttribute(PROJECT_BAR_OVER_ABOUT_ATTRIBUTE, overAbout)
  if (drawerState.overAbout) setElementStyleProperty(card, "--project-bar-past", `${(overAbout ? clamp(folded, 0, 1) : 0).toFixed(3)}px`)
  writeProjectBarEdge(card, edge, openHeight, compactHeight)
  // (The page goes back with the article, and this bar leaves next: it does not turn for that.)
  foldProjectBar(card, { progress, openHeight, compactHeight, turns: !(drawerState.back > 0) })
  if (!closing) {
    const seam = syncProjectDetailHeaderPush(drawerState, drawerRect, headerHeight)
    syncProjectDetailRule(drawerState, drawerRect, headerHeight, seam)
  }
}

// While the article comes out the bar is carried up from where it was (`from`: its lower
// edge there, until it sets out), and that is where it is seen, though it stands at the
// header already. Pinned for one frame at the start of that, it left its colour at the foot.
function keepProjectBarOffTheFoot({ card, element, motion, from, rises }) {
  if (!FOOT_TAKES_COLOURS || !card.__detailHeaderOpenHeight) return
  const carried = Boolean(from || motion)
  const bottom = from || (motion ? card : element).getClientRects()[0]?.[motion ? "bottom" : "top"]
  const top = carried ? card.__detailHeaderStart - window.scrollY : bottom - card.__detailHeaderOpenHeight
  // (Carried, it may be loose at the header too: until the page is scrolled it is in one place. Not where it stands there
  // already: let loose, it lay up to a pixel higher, was carried by that, and hopped back as it landed.)
  if (!Number.isFinite(bottom)) return
  const up = carried && rises
  loosenProjectBar(card, top, bottom, up ? -1 : LOOSE_TRAVEL_PX)
  // On its way to the header it stands loose where it will be pinned, to the fraction (styles.css): it landed with a hop.
  setElementStyleProperty(card, "--project-bar-settle", `${up ? clamp(readHeaderMetrics().compactHeight - top, 0, 1).toFixed(3) : 0}px`)
}

// A finger's scroll is seen before the bar has been given its height for it: its
// slot in the page, `top` px down, keeps its colour (project-bar-ground.js). At
// `end` the page carries the bar off.
// Also with a mouse where it goes on beside the page (side-strip.js).
const barHasGround = () => headerTouchFold.finger || pastPinnedBar() > 0
function groundProjectBar(card, { progress, edge = progress, top, openHeight, end, article }) {
  if (!barHasGround()) {
    takeProjectBarGround()
    return
  }
  const { fullHeight, compactHeight } = readHeaderMetrics()
  layProjectBarGround(card, {
    top,
    height: openHeight,
    compact: projectBarCompactHeight(openHeight),
    header: compactHeight,
    headerFull: fullHeight,
    end,
    progress,
    edge,
    article,
  })
}

// There the lower rule is the first row of what is under the bar, not the last of
// the bar, and so it is where a bar on its way in or out has it.
const ruleUnderBar = () => (barHasGround() ? 1 : 0)

// And a bar that is part of a pixel too long lies over that rule. So its edge is where the page has it, to the last
// fraction, and a hair above that, on its ground: 1/64 px too long, which is as fine as the layout goes, it was the next row
// of the screen's pixels at some places, and the rule had one less.
const barEdgeFor = (folded, travel, progress) => (barHasGround() ? clamp((folded + A_HAIR) / travel, 0, 1) : progress)

// `held`: how far the page has gone past the bar's place, less than a pixel of it being no fold.
function groundProjectPreview(card, progress, openHeight, travel, held) {
  const catalog = card.closest(".catalog")
  const scrollTop = window.scrollY || window.pageYOffset || 0
  const top = projectPreviewLeadFlowTop(card)
  if (!catalog || !Number.isFinite(top)) return
  if (siteState.projectPreviewLead?.card === card) siteState.projectPreviewLead.groundTop = top + scrollTop
  // It is pinned until what follows the catalogue has come up to it; the
  // catalogue itself ends one fold lower (syncProjectPreviewRunway).
  // Up to a pixel of it the bar is not folded, and lies as much over what follows it. Where the rule belongs to that it
  // ends as much higher (styles.css).
  setElementStyleProperty(card, "--project-bar-past", `${(progress > 0 ? 0 : clamp(held, 0, 1)).toFixed(3)}px`)
  groundProjectBar(card, { progress, edge: barEdgeFor(clamp(held, 0, travel), travel, progress), openHeight, top: top + scrollTop, end: catalog.getClientRects()[0].bottom - travel + scrollTop })
}

// How far the bar's edge has come: the card's height and what it gives back to
// the page are worked out from these (styles.css).
function writeProjectBarEdge(card, progress, openHeight, compactHeight) {
  setElementStyleProperty(card, "--project-detail-header-progress", progress.toFixed(4))
  setElementStyleProperty(card, "--project-detail-header-expanded-height", `${openHeight.toFixed(2)}px`)
  setElementStyleProperty(card, "--project-detail-header-min-height", `${compactHeight.toFixed(2)}px`)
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
    ? drawerRect.bottom - articleClosingRule(state.element)
    : Number.POSITIVE_INFINITY
  // Flags come from the unclamped overlap; only the written value is clamped
  // (so a lead released past the viewport top stays exited).
  const overlap = layoutBottom - incomingRuleTop
  const handedOver = overlap > -PROJECT_DETAIL_SEAM_HANDOVER_PX
  const push = clamp(overlap, 0, Math.max(0, layoutBottom))
  // Fully exited once the incoming rule reaches the header seam, whether the
  // lead was pushed there or had already left: it is behind the site header.
  const exited = incomingRuleTop + windowAboveView() <= headerBottom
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
  // Under a finger the card keeps its own line. A fixed one that blends with the
  // page makes Safari cut the page off above its bar.
  const visible = !barHasGround() && state.element.dataset.drawerState === "settled" && !seam?.pushed && Number.isFinite(edge) && edge >= headerBottom && edge < innerHeight &&
    drawerRect?.top <= edge - 1 && drawerRect.bottom > edge &&
    drawerRect.height > PROJECT_DETAIL_SEAM_RULE_PX
  rule.hidden = !visible
  card.toggleAttribute("data-project-detail-invert-rule", visible)
  if (visible) rule.style.transform = `translateY(${Math.round(edge)}px)`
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
]
const PROJECT_PREVIEW_LEAD_CARD_PROPERTIES = [
  "--project-detail-header-progress",
  "--project-detail-header-expanded-height",
  "--project-detail-header-min-height",
  "--project-detail-copy-top",
  "--project-detail-copy-right",
  "--project-detail-copy-bottom",
  "--project-detail-copy-left",
]

/**
 * The element that pins an open preview: its row in paired columns, the card
 * itself where cards stack (stacked-project-bar.css). Null when none does.
 */
function projectPreviewPinElement(card) {
  const row = card?.closest(".project-row")
  if (!row) return null
  const pin = isStackedProjectBar() ? card : row
  return pin.matches(`[${PROJECT_BAR_LOOSE_ATTRIBUTE}], [data-lies]`) || getComputedStyle(pin).position === "sticky" ? pin : null
}

// Safari fills the foot of a phone's screen, round its address bar, with the colour of
// whatever is pinned and has touched the window's lower edge, and goes on with that for as
// long as it is a pinned thing, wherever it has gone since: with a project open the page
// ended above the address bar. So a bar that does not stand clear of that edge yet is not
// pinned yet either. It has that far to go to the header (`travel`), and one that has not is
// pinned from the start. `top`: where the page has it, `bottom`: how far down it is seen.
const PROJECT_BAR_LOOSE_ATTRIBUTE = "data-project-bar-loose"
const LOOSE_FOOT_PX = 32
const LOOSE_TRAVEL_PX = 48
const LOOK_AGAIN_MS = 80
const FOOT_TAKES_COLOURS = typeof GestureEvent !== "undefined"
function loosenProjectBar(card, top, bottom, travel = LOOSE_TRAVEL_PX) {
  if (!FOOT_TAKES_COLOURS) return
  const loose = headerTouchFold.finger && isStackedProjectBar() && bottom > window.innerHeight - LOOSE_FOOT_PX &&
    top > readHeaderMetrics().compactHeight + travel
  if (card.hasAttribute(PROJECT_BAR_LOOSE_ATTRIBUTE) === loose) return
  card.toggleAttribute(PROJECT_BAR_LOOSE_ATTRIBUTE, loose)
  looseSideBar(loose)
  // It looks what is pinned there after a layout, and not again after the one that has let
  // the bar loose.
  clearTimeout(siteState.projectBarLooseTimer)
  siteState.projectBarLooseTimer = setTimeout(nudgeProjectBarGround, LOOK_AGAIN_MS)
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
  // A bar on its way in is as good as landed: it stands in its place, and only
  // its clip moves (project-bar-motion.js).
  if (!card.hasAttribute("data-project-bar-push")) {
    if (card.getAttribute("data-project-preview-ready") !== "true") return false
    if (card.hasAttribute("data-project-preview-motion")) return false
    if (card.classList.contains("is-project-preview-exit-source-card")) return false
    if (document.documentElement.dataset.projectPreviewTransition) return false
  }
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
    const plan = projectBarPlan(card, { column: projectBarColumn(card) })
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
  // A bar on its fold has to know where its parts now rest.
  if (lifted) projectBarPlan(card, { measure: true })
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

// `settled`: the bar comes into being at the height this position asks for (it
// is about to be pushed in, or an article was closed under it), so its inside
// is there with it, or goes on from where the article's bar had it.
function updateProjectPreviewLead(how) {
  foldProjectPreviewLead(how)
  // What has moved the bar's place has moved that of the row it pushes out.
  activeProjectPreview()?.__projectBarMotion?.follow()
}

function foldProjectPreviewLead({ settled = false } = {}) {
  const drawer = activeProjectDetailDrawer()
  const card = drawer ? null : activeProjectPreview()
  const row = card?.closest(".project-row")
  const lead = siteState.projectPreviewLead
  if (lead && lead.card !== card) releaseProjectPreviewLead()
  if (!card || !row) return
  // While the preview retracts (closing, a category change) the fold holds
  // still: an exit snapshot carries the bar as it was painted.
  if (!projectPreviewLeadCanFold(card)) {
    if (!card.hasAttribute("data-project-preview-motion") &&
        !card.classList.contains("is-project-preview-exit-source-card")) {
      releaseProjectPreviewLead()
    }
    return
  }

  const folded = card.hasAttribute(PROJECT_PREVIEW_LEAD_ATTRIBUTE)
  let state = siteState.projectPreviewLead
  if (!state || state.card !== card) {
    state = { card, row, rest: null, progress: 0, column: null }
    siteState.projectPreviewLead = state
    watchProjectPreviewColumn(state)
  }
  // At rest the card's own box is the open height. Folded, re-measure only
  // when the viewport or the column changes the preview's geometry.
  if (!folded || !state.rest || state.rest.width !== window.innerWidth || state.rest.height !== window.innerHeight ||
      state.rest.column !== projectBarColumn(card)) {
    state.rest = measureProjectPreviewLeadRest(card)
    if (folded && state.rest) writeProjectPreviewLeadCopyInsets(card, state.rest)
  }
  const openHeight = state.rest?.openHeight || 0
  const compactHeight = projectBarCompactHeight(openHeight)
  const travel = openHeight - compactHeight
  const flowTop = projectPreviewLeadFlowTop(card)
  loosenProjectBar(card, flowTop, flowTop + openHeight)
  syncProjectPreviewRunway(card, travel)
  const held = projectPreviewLeadHeld(card)
  if (!(travel > 1) || !Number.isFinite(held)) {
    releaseProjectPreviewLead()
    return
  }
  // One pixel of scroll past the pin removes one pixel of height: the
  // mapping the drawer lead uses, so both bars fold identically.
  // Less than a pixel is the browser rounding the page position, not a fold. (On a phone every
  // bar opens at that place, rounded up to a whole pixel: projectPreviewCardCenterTargetY.)
  // (The same measure as with an article under it: a bar of 0.75 px less was a pixel shorter in the frame that changed.)
  const progress = held < (headerTouchFold.finger ? 1 : 0.99) ? 0 : clamp(held / travel, 0, 1)
  // Back at the pin the edge is home, but the inside still follows it. Keep
  // the borrowed state until that has arrived too, or a quick return snaps the
  // type and the picture to rest in one frame.
  const arriving = (folded || settled) && isProjectBarAway(card, PROJECT_BAR_REST_EPSILON)
  if (progress <= PROJECT_BAR_REST_EPSILON && !arriving) {
    releaseProjectPreviewLead({ keepState: true })
    groundProjectPreview(card, 0, openHeight, travel, held)
    return
  }

  if (!folded) {
    // The lead's copy insets come from the preview, so its first folded
    // frame lays the type out exactly where the preview had it.
    if (!isStackedProjectBar()) projectBarPlan(card, { measure: true })
    writeProjectPreviewLeadCopyInsets(card, state.rest)
  }
  state.progress = progress
  groundProjectPreview(card, progress, openHeight, travel, held)
  writeProjectBarEdge(card, barEdgeFor(held, travel, progress), openHeight, compactHeight)
  if (!folded) {
    card.setAttribute("data-project-detail-open", "true")
    card.setAttribute(PROJECT_PREVIEW_LEAD_ATTRIBUTE, "true")
    row.setAttribute(PROJECT_PREVIEW_LEAD_ATTRIBUTE, "true")
  }
  foldProjectBar(card, {
    progress,
    openHeight,
    compactHeight,
    from: settled ? progress : 0,
    // Settled at the pin: only now does the card go back to the preview rules.
    home: () => {
      if (siteState.projectPreviewLead === state) releaseProjectPreviewLead({ keepState: true })
    },
  })
}

// The column keeps widening for a moment after the scroll that folded the
// masthead has stopped. The open height of a bar folded by the same flick goes
// with it, or the bar stays short of its row and paper shows under it.
function watchProjectPreviewColumn(state) {
  const catalog = state.card.closest(".catalog")
  if (!catalog || typeof ResizeObserver !== "function") return
  state.column = new ResizeObserver(() => {
    // In this very frame: only its place on the screen is written.
    state.card.__projectBarMotion?.follow()
    // And its ground (groundProjectBar), if what stands above has another height since: with
    // reduced motion the row before gets its room back a frame after the bar has landed.
    if (siteState.projectPreviewLead === state && Math.abs(projectPreviewLeadFlowTop(state.card) +
        (window.scrollY || window.pageYOffset || 0) - state.groundTop) > 0.5) updateProjectPreviewLead()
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
  state.progress = 0
  const { card, row } = state
  if (card?.hasAttribute(PROJECT_PREVIEW_LEAD_ATTRIBUTE)) {
    PROJECT_PREVIEW_LEAD_CARD_ATTRIBUTES.forEach((name) => card.removeAttribute(name))
    PROJECT_PREVIEW_LEAD_CARD_PROPERTIES.forEach((name) => card.style.removeProperty(name))
    restProjectBar(card)
  }
  row?.removeAttribute(PROJECT_PREVIEW_LEAD_ATTRIBUTE)
  if (keepState) return
  card?.style.removeProperty("--project-bar-past")
  card?.removeAttribute(PROJECT_BAR_LOOSE_ATTRIBUTE)
  takeProjectBarGround()
  if (state.columnFrame) cancelAnimationFrame(state.columnFrame)
  state.column?.disconnect()
  siteState.projectPreviewLead = null
  syncProjectPreviewRunway(card, 0)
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
  shareSideBar(headerShared)
  syncArticleAboutSeam()
}

// The last article ends where About begins, and the rule there is About's: with
// the article's own (and, on its way, its leading edge) the line was twice as
// thick as any other.
function syncArticleAboutSeam() {
  const drawer = activeProjectDetailDrawer()?.element
  const about = drawer && document.querySelector(".about-card")
  if (!about) return
  // (On its way its end is the sheet's edge, which goes as About does. The box it comes out in is as long as it will be: with
  // a card or two in between About went by its end half way, and the project was taken for the last one.)
  const end = drawer.querySelector(":scope > .project-detail-drawer-edge") || drawer
  drawer.toggleAttribute("data-meets-about", Math.abs(end.getBoundingClientRect().bottom - about.getBoundingClientRect().top) < 2)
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

function catalogFineSignalSnowDuration(catalog, direction, cardCount = catalogColorSnowMotionCards(catalog, direction).length) {
  const fallbackConfig = {
    activeColorExitDurationMs: 350,
    activeColorDelayMs: 10,
    activeColorStaggerMs: 26,
    activeColorBreathHoldMs: 220,
  }
  const config = catalogActiveColorConfig()
  if (!catalog || !config?.activeColorEnabled || prefersReducedMotion()) return 0

  if (!cardCount) return 0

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
  const finalDelay = Math.max(0, cardCount - 1) * Math.max(0, stagger)
  const total = Math.max(0, baseDuration || 0) + startDelay + finalDelay
  const fallbackTotal =
    Math.max(0, fallbackConfig.activeColorExitDurationMs) +
    fallbackConfig.activeColorDelayMs +
    Math.max(0, cardCount - 1) * fallbackConfig.activeColorStaggerMs +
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

function catalogColorSnowMotionDelay(cardCount, step, maxDelay) {
  return cardCount ? Math.min(Math.max(0, cardCount - 1) * step, maxDelay) : 0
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

  // Placed at full size, then made smaller round the middle of its box, as the
  // browser does it (and dither-engine.js).
  const displayScale = readImageDisplayScale(computed)
  const position = parseObjectPositionRatio(computed.objectPosition)
  const place = (room, size, ratio) => room / 2 + ((room - size) * ratio - room / 2) * displayScale
  return {
    x: place(cssWidth, width, position.x),
    y: place(cssHeight, height, position.y),
    width: width * displayScale,
    height: height * displayScale,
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
  // From the whole list to About no card moves: a booklet on its way home gets there.
  if (normalizeCatalogFilter(category) || document.querySelector(".catalog")?.dataset.activeFilter) dropCardBooklets()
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
  // Of this document, not of the template's own: a picture that changes documents is
  // loaded again, and its card stood empty for a frame or two.
  const fragment = document.importNode(template.content, true)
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
  // The card the reader was at has another place now: as the phone was turned next, the page went after it.
  readingPlace = null
  noteReadingPlace()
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
    catalogColorSnowMotionCards(catalog, "in").length,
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
    // (Noted as the rows changed, but the cards were still coming in then.)
    noteReadingPlace()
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
  // A bar closed a moment ago, or left for another card, is still on its way back.
  // It gets there first, as an open one does; taken off here, it was gone in one
  // frame with most of the window still under it. Nothing opens after it.
  if (siteState.projectPreviewExitGhosts.size && document.documentElement.dataset.projectPreviewTransition === "exiting") {
    const token = ++siteState.catalogFilterRetractToken
    siteState.catalogFilterPhase = "retracting"
    siteState.projectPreviewTransitionIntent = null
    if (siteState.projectPreviewScrollCard) cancelProjectPreviewScrollMotion()
    afterProjectPreviewTransition(() => {
      if (token !== siteState.catalogFilterRetractToken || siteState.catalogFilterPhase !== "retracting") return
      siteState.catalogFilterPhase = "idle"
      startCatalogFilterTransition()
    })
    return
  }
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
  // A booklet still open on its card closes first: from the phase on the cards'
  // pictures are the snow's.
  const closing = closeCardBooklets()
  if (closing) {
    const token = ++siteState.catalogFilterRetractToken
    siteState.catalogFilterPhase = "retracting"
    // From the click on, as in the phases that follow, no card takes the pointer.
    catalog.dataset.filterWaits = "true"
    closing.then(() => {
      delete catalog.dataset.filterWaits
      if (token !== siteState.catalogFilterRetractToken || siteState.catalogFilterPhase !== "retracting") return
      siteState.catalogFilterPhase = "idle"
      startCatalogFilterTransition()
    })
    return
  }

  window.clearTimeout(siteState.catalogFilterTimer)
  window.clearTimeout(siteState.catalogFilterEnterTimer)
  const cycle = siteState.catalogFilterCycle + 1
  siteState.catalogFilterCycle = cycle
  siteState.catalogFilterPhase = "exiting"
  invalidateCatalogContentBottom()
  const height = Math.ceil(catalog.getBoundingClientRect().height)
  // How many cards will play, asked while the page is as it was. What follows marks
  // the catalogue and every card without moving them, and to ask again after each of
  // the two costs a pass over the styles of the whole page.
  const cardCount = catalogColorSnowMotionCards(catalog, "out").length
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
    cardCount,
    Math.max(18, CATALOG_FILTER_STAGGER_MS - 6),
    176,
  )
  catalog.dataset.filterPhase = "exiting"

  const activeColorConfig = catalogActiveColorConfig()
  const snowExitDuration = catalogFineSignalSnowDuration(catalog, "out", cardCount)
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

  preview.setAttribute("data-project-preview-motion", "collapsing")
  const exitMotion = prefersReducedMotion() ? null : createProjectPreviewExitGhost(preview)
  clearProjectPreviewExpandMotion(preview)
  preview.removeAttribute("data-project-preview-ready")
  if (!exitMotion) {
    commitProjectPreviewState(preview, false, { refresh: false, keepMuted: true })
    clearProjectPreviewMotion(preview)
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
      clearProjectPreviewMotion(preview)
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

  // Chosen on the way to About: the page stops there and does not go on to it.
  if (isSectionScrollMotionActive() || siteState.sectionScrollTimers.size) {
    cancelSectionScroll({ sync: true, suppressMagnet: SECTION_SCROLL_MAGNET_SUPPRESS_MS })
  }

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
    item.addEventListener("pointerenter", function enter(event) {
      if (event.pointerType === "touch") return
      // (A mouse that a tap has left behind is none, invert-cursor.js. A real one is known by its next step.)
      if (window.__RED_MOUSE__?.isLeftBehind?.(event)) {
        item.addEventListener("pointermove", enter, { passive: true, once: true })
        return
      }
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
        // about-nav.js lights the menu now. What was lit here is forgotten, or the same
        // category tapped again afterwards (no hover on a phone) stays unlit.
        visualStateKey = ""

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
        setCatalogFilter(null)
        return
      }

      event.preventDefault()

      if (!document.querySelector(".catalog")) {
        window.location.href = `${hrefFor("/")}#${category}`
        return
      }

      siteState.catalogFilterLocked = category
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
  trackHeaderProgress(clamp(windowScrollTop() / readHeaderMetrics().distance, 0, 1))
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
  // Settles once the scroll stops.
  publishHeaderMotionState(true)
  applyHeaderProgress(progress, { follow: true })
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
    if (headerTouchFold.on) {
      // Where the scroll has come to, whatever of it was too small a step to be followed.
      siteState.targetProgress = siteState.visualProgress = currentRouteCompactProgress()
      applyHeaderProgress(siteState.visualProgress)
    }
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

  const scrollTop = windowScrollTop()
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

// An open bar is pinned to the masthead's edge as it is painted, not to where
// that edge is going.
function followPaintedHeader() {
  if (!activeProjectPreview() && !activeProjectDetailDrawer()) return
  siteState.detailHeaderLiveBottomDirty = true
  pinProjectBar(paintedHeaderBottom())
  requestProjectDetailHeaderUpdate()
}

function startResponsiveLayoutTransition() {
  // A resize drag can emit dozens of events. Keep one transition window for
  // the burst instead of restarting it on every event, which would leave the
  // header perpetually animating and accumulate layout work.
  if (document.body.dataset.layoutTransition === "true") return
  document.body.dataset.layoutTransition = "true"
  window.clearTimeout(siteState.layoutTransitionTimer)
  // (What is done in each frame until then: keepReadingPlace.)
  siteState.layoutTransitionTimer = window.setTimeout(() => {
    delete document.body.dataset.layoutTransition
    siteState.layoutTransitionTimer = 0
    followPaintedHeader()
    holdReadingPlace()
    noteReadingPlace()
    // The menu's letters have their new size only now: what was measured of
    // them on the way there is measured again.
    setupNavHoverSpacing({ force: true })
    headerNavFold.remeasure()
  }, 620)
}

function setupHeader() {
  syncSideStrip()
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
    noteReadingPlaceOnTheWay()
    // Runtime snapshots arrive inside its requestAnimationFrame flush.
    requestScrollEffectsUpdate(delta, { inFrame: Boolean(snapshot) })
  }
  if (window.__RED_SCROLL_FRAME__?.subscribe) {
    window.__RED_SCROLL_FRAME__.subscribe(handleScrollFrame, { priority: 10 })
  } else {
    window.addEventListener("scroll", handleScrollFrame, { passive: true })
  }

  for (const input of ["wheel", "touchmove", "keydown", "pointerdown"]) window.addEventListener(input, dropReadingPlace, { passive: true })
  document.addEventListener("print-mockup:refit", followBook)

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
    syncSideStrip()
    siteState.detailHeaderLiveBottomDirty = true
    // A sheet in motion was measured at the old width: it lands now.
    const moving = activeProjectDetailDrawer()
    if (moving?.motion && moving.motionWidth !== window.innerWidth) moving.motion.settle()
    // Set the transition state in the resize event itself, before the next
    // paint. Waiting for the coalesced RAF lets media-query layout changes
    // flash at their new breakpoint for one frame. Only for another width: a
    // phone's browser folds its own bars away in the reader's first scroll, and
    // for the half second after that change of height the masthead's logo and
    // menu trailed behind the scroll that was folding them.
    if (window.innerWidth !== siteState.layoutWidth) {
      startResponsiveLayoutTransition()
      // A page on its way to a card is there now as well: the bar comes in where it belongs at this width.
      if (headerTouchFold.finger && siteState.projectPreviewScrollFinish) {
        readingPlace = null
        siteState.projectPreviewScrollFinish()
      }
      window.__redTypewriter?.refit?.()
      keepReadingPlace()
    }
    siteState.layoutWidth = window.innerWidth
    // How far the masthead is folded is a matter of the scroll and of its
    // height at this width: the share it had at the old width would leave it
    // too high or too low, and take the edge from the browser.
    // (Where the script draws the edge as well, no scroll may follow that would tell it.)
    if (document.documentElement.dataset.headerEdge === "scroll" || headerTouchFold.late) {
      siteState.targetProgress = clamp(windowScrollTop() / readHeaderMetrics().distance, 0, 1)
      siteState.visualProgress = siteState.targetProgress
    }
    // Here already: the frame that shows the new layout shows the same place.
    if (readingPlace && (readingPlace.width !== window.innerWidth || readingPlace.moved)) {
      updateHeaderFromScroll()
      requestProjectDetailHeaderUpdate()
      holdReadingPlace()
    }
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
        // Only another width sets out the masthead anew. With another height alone (a
        // phone's browser folds its bars away in the first scroll) the menu goes on
        // behind the scroll: put in place at once, its words hopped by up to 60 px.
        applyHeaderProgress(siteState.visualProgress, { follow: document.body.dataset.layoutTransition !== "true" })
        // That has sent the edge to its new place; the bar goes there with it.
        followPaintedHeader()
        holdReadingPlace()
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

// Which cards are dots is decided here; which of those show their colours is not
// (active-color-snow.js): the marks of a lit card stay as they are.
function restoreCardBaseMutedState(card) {
  if (!card) return

  card.removeAttribute(PROJECT_PREVIEW_ACTIVE_ATTRIBUTE)
  card.removeAttribute(PROJECT_PREVIEW_FILTER_MUTED_ATTRIBUTE)
  card.removeAttribute(DITHER_CATEGORY_ENTER_ATTRIBUTE)
  card.removeAttribute(DOTS_COME_HOME_ATTRIBUTE)

  if (card.dataset.filterMuted === "true") {
    card.classList.add("is-filter-muted")
    ensureProjectHalftoneCanvas(card)
  } else {
    card.classList.remove("is-filter-muted")
  }
}

// Another project is about to open, and all other cards are dots. The one that leaves comes home
// as the dots of its place, from its first frame on: in its colours it stood there whole, half
// under the header, and broke up a moment later (Red, 28 December 2026, 「直接恢复的就是部分的它」).
function bringHomeAsDots(card) {
  card.removeAttribute(PROJECT_PREVIEW_ACTIVE_ATTRIBUTE)
  card.setAttribute(PROJECT_PREVIEW_FILTER_MUTED_ATTRIBUTE, "true")
  card.setAttribute(DOTS_COME_HOME_ATTRIBUTE, "true")
  card.classList.add("is-filter-muted")
  ensureProjectHalftoneCanvas(card)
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
    if (card === activeCard) {
      card.setAttribute(PROJECT_PREVIEW_ACTIVE_ATTRIBUTE, "true")
      card.removeAttribute(PROJECT_PREVIEW_FILTER_MUTED_ATTRIBUTE)
      card.removeAttribute(DITHER_CATEGORY_ENTER_ATTRIBUTE)
      card.removeAttribute(DOTS_COME_HOME_ATTRIBUTE)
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

function clearProjectPreviewMotion(card) {
  if (!card) return
  const motion = card.__projectPreviewMotion
  card.__projectPreviewMotion = null
  motion?.animations.forEach((animation) => animation.cancel())
  card.__projectBarMotion?.cancel()
  card.__projectBarMotion = null
  hideLiveProjectPreviewLayers(card, false)
  motion?.nodes?.forEach((node) => node.remove())
  card.removeAttribute("data-project-preview-motion")
  clearProjectPreviewExpandMotion(card)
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

function projectPreviewSurfaceEasing() {
  return getComputedStyle(document.documentElement).getPropertyValue("--project-preview-surface-ease").trim() || "ease"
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
          smoothScrollProjectPreviewCardToCenter(card, (stay) => {
            if (!card.isConnected || siteState.projectRouteEntry !== entry) return
            if (!siteState.projectPreviewTransitionIntent) {
              scheduleProjectPreviewTransitionIntent(card, true, target)
            }
            if (stay) siteState.projectPreviewTransitionIntent.stay = true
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
  noteReadingPlace()
  const intent = siteState.projectPreviewTransitionIntent
  if (!intent || siteState.projectPreviewScrollCard || document.documentElement.dataset.projectPreviewTransition ||
      activeProjectDetailDrawer()?.element.dataset.drawerState === "closing") return
  siteState.projectPreviewTransitionIntent = null
  if (!intent.card.isConnected) return
  if (intent.expanded && activeProjectPreview() !== intent.card) {
    if (intent.stay) setProjectPreview(intent.card, true)
    else requestProjectPreviewExpansion(intent.card)
    if (intent.target) {
      scheduleProjectPreviewTransitionIntent(intent.card, true, intent.target)
      // Without motion nothing stands between the bar and its article, and the
      // page has just been scrolled to it. Safari goes on answering with the old
      // place of whatever is sticky until that has been painted, so the article
      // came out with the page too far down and a gap under the header.
      if (prefersReducedMotion()) requestAnimationFrame(() => requestAnimationFrame(flushProjectPreviewTransitionIntent))
      else flushProjectPreviewTransitionIntent()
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

// What `names` come to on the live part, written on its copy, and nothing on it
// plays by itself. An element's styles in one piece: set one after the other, two
// thousand of them were a third of what Safari does in a click.
function writeSnapshotStyle(copy, style, names) {
  const none = []
  let text = ""
  for (const name of names) {
    const value = style.getPropertyValue(name)
    if (value) text += `${name}:${value} !important;`
    else none.push(name)
  }
  const own = copy.style.cssText
  copy.style.cssText = `${own}${own && !own.trimEnd().endsWith(";") ? ";" : ""}${text}animation:none !important;transition:none !important;`
  none.forEach((name) => copy.style.removeProperty(name))
}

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
  pay.drift = drift
  return pay
}

// Called as soon as a close has committed the compact row under its snapshot.
// What the bar was taller than its card (where cards stack) is taken up by the
// page as far as that part of the card lies hidden under the site header, so
// nothing on screen moves; the cards below come up by the rest, on the bar's
// own lower edge.
function holdProjectPreviewFollowers(exitMotion, card) {
  if (!exitMotion) return
  const { follower, followerTop, held } = exitMotion
  const drift = (follower?.getClientRects()[0]?.top ?? Number.NaN) - followerTop
  if (held > 0.5 && Number.isFinite(drift)) {
    holdProjectPreviewScreenTop(follower, followerTop + Math.min(0, drift + held))
  }
  const owner = isStackedProjectBar() ? card : card?.closest(".project-row")
  exitMotion.footprint = holdProjectPreviewFootprint(owner, "margin-bottom", follower, followerTop)
}

function createProjectPreviewExitGhost(card) {
  if (!card?.isConnected) return null
  headerTouchFold.pin()
  // A picture still in its opening motion is finished before it is copied.
  pictureRelayReset(card)
  const side = card.dataset.cardSide === "right" ? "right" : "left"

  const rect = card.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return null
  // Further down than the window reaches, nobody sees it go: there is no motion then
  // and nothing to wait for. (Above it is never: there it is pinned.)
  if (rect.top >= window.innerHeight) return null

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
  // How much of the bar's place is hidden under the site header by now. A bar
  // that is folded by just that much still ends where its row ends, and leaves
  // with it. The mini bar has let go of its row: it leaves from where it is
  // pinned, whatever the row does.
  const lead = siteState.projectPreviewLead?.card === card ? siteState.projectPreviewLead : null
  const held = Math.max(0, projectPreviewLeadHeld(card) || 0)
  const rides = held <= 0.5 || Boolean(lead?.rest && lead.progress < 1 - PROJECT_BAR_REST_EPSILON)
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
    writeSnapshotStyle(clone, getComputedStyle(original), properties)
    if (original instanceof HTMLCanvasElement) {
      try { clone.getContext("2d")?.drawImage(original, 0, 0) } catch {}
    }
  })
  keepProjectTypeOnItsLines(card, ghost, stacked)
  // Where the fold has painted the bar's parts is written on the parts, and has
  // come along with them.
  // Image edge/size values depend on the live layout proxy (the header/logo
  // edge can continue settling during the wipe). Do not freeze those values
  // on a body-level snapshot; the normal preview selectors can resolve them
  // again as the live card changes.
  const snapshotImage = ghost.querySelector(".project-media > img")
  if (snapshotImage && held <= 0.5 && !stacked) {
    for (const name of ["width", "height", "min-width", "min-height", "max-width", "max-height", "left", "right", "top", "bottom", "inset", "aspect-ratio"]) {
      snapshotImage.style.removeProperty(name)
    }
  }
  // The snapshot copy starts with the source card's resolved styles, but its
  // place, its height and its clip belong to the way back.
  for (const name of [
    "position", "left", "top", "right", "bottom", "width", "height", "min-height", "max-height", "margin",
    "opacity", "transition", "animation", "clip-path",
  ]) ghost.style.removeProperty(name)
  ghost.classList.add("project-preview-exit-ghost")
  // The snapshot still carries the source card's `is-project-preview` class.
  // That later catalogue rule sets `position: relative`, which would make an
  // absolute document-coordinate ghost participate in the body flow and move
  // it thousands of pixels below the viewport when the outgoing card is
  // switched. Reassert the detached layer's containing mode after the class
  // is added so its top/left variables remain document coordinates.
  ghost.style.setProperty("position", rides ? "absolute" : "fixed", "important")
  // Under the site header, where the folded part of it lies.
  ghost.style.setProperty("z-index", "18", "important")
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

  ghost.style.setProperty("--project-preview-ghost-left", `${sourceRect.left + (rides ? window.scrollX : 0)}px`)
  ghost.style.setProperty("--project-preview-ghost-top", `${sourceRect.top + (rides ? window.scrollY : 0)}px`)
  ghost.style.setProperty("--project-preview-ghost-width", `${sourceRect.width}px`)
  ghost.style.setProperty("--project-preview-ghost-height", `${sourceRect.height}px`)

  // Read while the card is still expanded, i.e. as the open left things. A
  // row whose other cards sat hidden behind the bar was pushed out whole and
  // comes back whole; a sibling that stayed on screen (one column) was never
  // pushed, so the close leaves it standing and pulls back the card alone.
  const siblingsStay = Boolean(sourceRow && [...sourceRow.children].some((child) =>
    child !== card && child.classList.contains("project-card") &&
    getComputedStyle(child).display !== "none" && child.getBoundingClientRect().height > 0))
  document.body.appendChild(ghost)
  siteState.projectPreviewExitGhosts.add(ghost)
  return {
    ghost, sourceRect, siblingsStay, stacked, follower, followerTop, footprint: null,
    held, rides,
    // Up to a pixel past its pin a bar is not folded (foldProjectPreviewLead). It reaches as much further down
    // than its place then, over what is seen there at rest: the rule, and what is under that.
    over: rides && lead && !(lead.progress > PROJECT_BAR_REST_EPSILON) ? held : 0,
    // Where the bar's place ends on the page, folded or not.
    flowBottom: rides ? sourceRect.bottom : sourceRect.top - held + (lead?.rest?.openHeight || sourceRect.height),
  }
}

/**
 * From the commit on the leaving bar has the place its card has on the page,
 * upper and lower edge alike, so the two stay on one line however the page
 * moves until the bar is gone. What was folded away under the site header is
 * plain ground, and comes out from there if the page is scrolled back; as long
 * as it lies there it is paper, as it was while the project was open: the
 * header is glass, and dark ground behind it turned it grey in one frame.
 * Under a mini bar, which stays where it is pinned, the ground is a piece of
 * its own.
 * Returns the function that seats it, to be called in every frame.
 */
function seatProjectPreviewExit(exitMotion, card) {
  const { ghost, sourceRect, stacked, rides, flowBottom } = exitMotion
  const anchor = stacked ? card : card.closest(".project-row")
  const start = anchor.getClientRects()[0]
  // The card's place reaches from rule to rule, a little beyond the card.
  const above = projectPreviewSlotTop(card) - start.top
  const below = flowBottom - start.bottom
  let slab = ghost
  if (rides) {
    const folded = Math.max(0, sourceRect.top - start.top - above)
    if (folded > 0) ghost.style.setProperty("border-top", `${folded.toFixed(2)}px solid transparent`, "important")
  } else {
    slab = document.createElement("div")
    slab.className = "project-preview-exit-slab"
    slab.setAttribute("aria-hidden", "true")
    slab.style.backgroundColor = getComputedStyle(ghost).backgroundColor
    slab.style.setProperty("--project-preview-ghost-left", `${sourceRect.left + window.scrollX}px`)
    slab.style.setProperty("--project-preview-ghost-width", `${sourceRect.width}px`)
    ghost.before(slab)
    exitMotion.slab = slab
  }
  const header = document.querySelector(".site-header")
  let topWas = Infinity
  let heightWas = Infinity
  let coveredWas = 0
  return () => {
    const box = anchor.getClientRects()[0]
    if (!box) return
    const top = box.top + above + window.scrollY
    const height = box.height - above + below
    const covered = Math.max(0, (header?.getClientRects()[0]?.bottom || 0) - box.top - above - 1)
    if (Math.abs(covered - coveredWas) > 0.02) slab.style.setProperty("--project-preview-ghost-covered", `${(coveredWas = covered).toFixed(2)}px`)
    if (Math.abs(top - topWas) > 0.02) slab.style.setProperty("--project-preview-ghost-top", `${(topWas = top).toFixed(2)}px`)
    if (Math.abs(height - heightWas) > 0.02) slab.style.setProperty("--project-preview-ghost-height", `${(heightWas = height).toFixed(2)}px`)
  }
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

// The open, in order. First the bar's ground: one opaque slab that enters from
// the viewport edge on the clicked card's side and pushes the clicked row out
// of the opposite side, edge against edge, while the cards below take their new
// places. Then what is printed on it comes up where it belongs. The bar itself
// stands in its place all the while (project-bar-motion.js), so it folds with
// the page as it always does.
function playProjectPreviewOpen(card, motionId, sourceLayer, footprint, listSeams) {
  const drift = footprint?.drift || 0
  const side = card.dataset.cardSide === "right" ? "right" : "left"
  const row = card.closest(".project-row")
  // The place both of them have in the page, as tall as the row that goes. It
  // changes under them while the site header folds: the column widens, and
  // everything in it grows with it.
  const place = () => {
    // A stacked bar's row has no box of its own; its neighbours have the same
    // column. And there the bar's height is its own, not the row's.
    const own = row.getClientRects()[0]
    const column = own || [row.nextElementSibling, row.previousElementSibling]
      .map((element) => element?.getClientRects()[0]).find((rect) => rect?.width > 0)
    const open = own ? own.height : card.hasAttribute(PROJECT_PREVIEW_LEAD_ATTRIBUTE)
      ? siteState.projectPreviewLead?.rest?.openHeight
      : card.getClientRects()[0]?.height
    const top = projectPreviewLeadFlowTop(card)
    return column && open - drift > 0 && Number.isFinite(top)
      ? { left: column.left + window.scrollX, top: top + window.scrollY, width: column.width, height: open - drift }
      : null
  }
  let home = null
  // The new arrangement is laid out for the first time: nothing in it plays a
  // transition of its own on that account.
  holdProjectBarStill(card)
  card.setAttribute("data-project-bar-push", "ground")
  card.setAttribute("data-project-bar-seams", "drawn")
  const ground = projectBarGround(card, side, projectPreviewLeadFlowTop(card))
  const print = projectBarPrint(card, side, {
    picture: () => pictureRelayPlay(card),
    type: () => typeProjectPreviewCopy(card),
  })
  const livePicture = card.querySelector(".project-media > img")
  const kept = sourceLayer?.picture ? projectPictureLayer(livePicture, sourceLayer.picture) : null
  if (kept) livePicture.style.setProperty("visibility", "hidden", "important")
  const curve = projectBarCurve(projectPreviewSurfaceEasing())
  const groundMs = projectPreviewSurfaceDurationMs()
  const below = projectBarSeamRules(card).lower
  const stacked = isStackedProjectBar()
  const seams = createProjectBarSeams(card, side, listSeams, {
    stays: stacked,
    places() {
      const now = place()
      if (!now) return null
      const top = now.top - window.scrollY
      const next = stacked && (below[1] === "::before" ? below[0] : row.nextElementSibling)?.getClientRects()[0]
      return {
        left: now.left - window.scrollX,
        width: now.width,
        upper: top + (listSeams.upper?.offset || 0),
        lower: next ? next.top - 1 + (listSeams.lower?.offset || 0) : top + now.height - 1,
      }
    },
  })
  let still = 1
  // Opened at the header the page stands up to a pixel past the bar's pin, and at rest its rule lies as much higher,
  // over its end (styles.css, .project-bar-over). (createProjectPreviewExitGhost has the same for the way out.)
  const past = () => {
    const lead = siteState.projectPreviewLead
    return ruleUnderBar() && lead?.card === card && !(lead.progress > PROJECT_BAR_REST_EPSILON) ? Math.max(0, projectPreviewLeadHeld(card) || 0) : 0
  }
  const drawSeams = () => {
    const box = card.getClientRects()[0]
    if (box) seams.paint(still, { left: box.left, right: box.right + pastPinnedBar(), top: box.top, bottom: box.bottom - drift * still + (ruleUnderBar() - past()) * (1 - still) })
  }
  let landed = false
  const groundLanded = () => {
    if (landed) return
    landed = true
    ground.clear()
    seams.remove()
    card.removeAttribute("data-project-bar-seams")
    updateProjectPreviewLead()
    sourceLayer?.remove()
    footprint?.(0)
    if (!kept) return
    kept.remove()
    livePicture.style.removeProperty("visibility")
    pictureRelayPlay(card)
  }
  const over = () => {
    card.__projectBarMotion = null
    groundLanded()
    print.clear()
    card.removeAttribute("data-project-bar-push")
  }
  const clock = runProjectBarClock({
    paint(at) {
      if (!landed) {
        const share = 1 - curve(at / groundMs)
        const up = past(), end = up ? (card.getClientRects()[0].bottom - up) * window.devicePixelRatio : 0
        ground.paint(share, drift * share + Math.max(0, up - Math.max(0, Math.round(end) - end) / window.devicePixelRatio) * (1 - share))
        sourceLayer?.push(share)
        footprint?.(share)
        still = share
        drawSeams()
        if (kept) {
          const to = paintedPicture(livePicture)
          if (to) kept.paint(to, 1 - share)
        }
        if (at >= groundMs) groundLanded()
      }
      return print.come(at - print.from(groundMs)) && landed
    },
    land() {
      over()
      finalizeProjectPreviewExpand(card, motionId)
    },
  })
  card.__projectBarMotion = {
    settle: clock.settle,
    cancel() { if (clock.cancel()) over() },
    follow() {
      const now = !landed && home && place()
      if (!now) return
      sourceLayer?.follow(home, now)
      drawSeams()
    },
  }
  // Before its first frame: folded as far as the page is scrolled past its
  // place, and sharing its upper rule with the header if it touches it.
  updateProjectPreviewLead({ settled: true })
  syncProjectPreviewSeams(readViewportBoundaryContext())
  home = place()
  drawSeams()
}

// The small type of a bar that has just come in is typed, as body text is
// elsewhere on the site.
function typeProjectPreviewCopy(card) {
  // Measured with its type complete; from here on it types in.
  if (isStackedProjectBar() || !card.hasAttribute(PROJECT_PREVIEW_LEAD_ATTRIBUTE)) projectBarPlan(card, { measure: true })
  card.querySelectorAll(".project-preview-copy .project-preview-meta, .project-preview-copy .project-preview-summary")
    .forEach((block) => window.__redTypewriter?.retype(block))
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

// One seam, one line (Red, 2026-12-22). A bar lies between two rules of the
// list. Wherever it takes one over or gives it back, both are drawn together:
// on one height, one line thick, the bar's part from the edge of the window to
// the bar's own edge, the list's part beyond it. At rest the two may lie a row
// of pixels apart (a divider can be the last row of the slot above, the bar's
// rule is always the bar's own first or last row), so on the way the line goes
// from the one to the other and neither end has a jump in it.
function projectBarSeamRules(card) {
  const row = card.closest(".project-row")
  const stacked = isStackedProjectBar()
  const beside = (element) => stacked && element?.matches(".project-card") ? element : null
  const above = row.previousElementSibling?.matches(".project-row") ? row.previousElementSibling : null
  const next = beside(card.nextElementSibling)
  return {
    upper: beside(card.previousElementSibling) ? [card, "::before"] : above && [above, "::after"],
    lower: next ? [next, "::before"] : [row, "::after"],
  }
}

// The list's two rules as they are painted round a closed card, for the way in
// before the commit hides them, for the way out after it has drawn them again.
// `offset`: how far off the bar's own rule they lie.
function readProjectBarSeams(card, slot) {
  const rules = projectBarSeamRules(card)
  const read = (rule, barY) => {
    const line = rule && projectPreviewRuleLine(...rule)
    if (!line) return null
    const offset = Math.round(line.rect.top - window.scrollY - barY)
    return Math.abs(offset) <= 2 ? { rule, offset, color: line.color, opacity: line.opacity, thickness: line.rect.height, weight: projectBarRuleWeight(line.transform) } : null
  }
  return { upper: read(rules.upper, slot.top), lower: read(rules.lower, slot.bottom - 1) }
}

// Near the window's ends a divider is drawn shorter, from its middle.
function projectBarRuleWeight(transform) {
  const weight = Number.parseFloat(/matrix\(([^,]+)/.exec(transform || "")?.[1])
  return Number.isFinite(weight) ? weight : 1
}

/**
 * Draws the seams of a bar on its way. `places()` gives, on screen and as of
 * now, the column and where the list has its own two rules. Where cards stack
 * (`stays`) the lower one belongs to the card below, which stays on screen: it
 * is covered and uncovered in its place instead of going with the row.
 * `live`: the list's rules exist (hidden) and say themselves how long they are.
 */
function createProjectBarSeams(bar, side, seams, { places, stays = false, live = false }) {
  const layer = document.createElement("div")
  layer.className = "project-bar-seams"
  layer.setAttribute("aria-hidden", "true")
  const color = getComputedStyle(bar).getPropertyValue("--preview-rule").trim() || "var(--rule)"
  const line = (name, background, opacity = 1) => {
    const element = document.createElement("span")
    element.dataset.seam = name
    element.style.background = background
    element.style.opacity = opacity
    element.style.height = "var(--rule-weight)"
    layer.append(element)
    return element
  }
  const list = (name) => seams[name] && line(`list-${name}`, seams[name].color, seams[name].opacity)
  const elements = { barUpper: line("bar-upper", color), barLower: line("bar-lower", color), listUpper: list("upper"), listLower: list("lower") }
  document.body.append(layer)
  // On a phone a bar comes in at its pin, where the browser holds it. Laid on the page like the others, its
  // lower rule went along with one that is pulled meanwhile, into the bar's colour. So it is pinned as the
  // bar is: its box begins where the bar lies in the page, and in there it lies as far down, and is pinned
  // as far under the bar's pin, as it lies under the bar's top. Both are held and let go at the same scroll.
  // (A box on the page, and not `fixed`: side-strip.js says why.)
  const pinned = FINGER.matches ? [bar, bar.closest(".project-row")].find((element) => element && getComputedStyle(element).position === "sticky") : null
  const heldBox = pinned && Number.isFinite(projectPreviewLeadFlowTop(bar)) ? document.createElement("div") : null
  if (heldBox) {
    // (The list may end where the bar did before it opened: it goes on by the bar's height.)
    const { bottom } = bar.closest(".catalog").getBoundingClientRect(), { height } = bar.getBoundingClientRect()
    heldBox.className = "project-bar-seams project-bar-seams--held"
    heldBox.setAttribute("aria-hidden", "true")
    heldBox.style.height = `${Math.max(0, bottom + height - projectPreviewLeadFlowTop(bar)).toFixed(2)}px`
    heldBox.append(elements.barLower)
    document.body.append(heldBox)
  }
  return {
    // `share`: the part of the way the bar's edge still has to go; `box`: the
    // bar as it is painted, on screen, were it full bleed.
    paint(share, box) {
      // Everything is read before the first line is moved: where the page stands and
      // where the list has its rules cost a layout each after that, four in a frame.
      const now = places()
      const weights = live && now ? ["upper", "lower"].map((name) => seams[name] && projectBarRuleWeight(getComputedStyle(seams[name].rule[0], seams[name].rule[1]).transform)) : []
      const { scrollX, scrollY, devicePixelRatio } = window
      // (In every frame anew: a phone may be turned meanwhile, and the bar lies elsewhere in the page then.)
      const flow = heldBox ? projectPreviewLeadFlowTop(bar) : Number.NaN, top = heldBox ? pinned.getClientRects()[0]?.top ?? box.top : 0
      if (Number.isFinite(flow)) heldBox.style.top = `${(flow + scrollY).toFixed(2)}px`
      // On whole rows of pixels, all of them the same way.
      const set = (element, left, right, y) => {
        if (!element) return
        const row = Math.round(y * devicePixelRatio) / devicePixelRatio
        element.style.width = `${Math.max(0, right - left).toFixed(2)}px`
        if (!heldBox || element !== elements.barLower) {
          element.style.left = `${(left + scrollX).toFixed(2)}px`
          element.style.top = `${(row + scrollY).toFixed(2)}px`
          return
        }
        element.style.marginLeft = `${(left + scrollX).toFixed(2)}px`
        element.style.marginTop = `${(row - top).toFixed(2)}px`
        element.style.top = `calc(var(--project-preview-sticky-top) + ${(row - top).toFixed(2)}px)`
      }
      const width = box.right - box.left
      const edge = side === "right" ? box.right - width * (1 - share) : box.left + width * (1 - share)
      const ends = side === "right" ? [edge, box.right] : [box.left, edge]
      elements.barUpper.hidden = bar.hasAttribute(PROJECT_PREVIEW_HEADER_SEAM_ATTRIBUTE)
      elements.barLower.hidden = bar.hasAttribute(PROJECT_PREVIEW_ABOUT_SEAM_ATTRIBUTE)
      const own = {
        upper: box.top + (seams.upper?.offset || 0) * share,
        lower: box.bottom - 1 + (seams.lower?.offset || 0) * share,
      }
      set(elements.barUpper, ...ends, own.upper)
      set(elements.barLower, ...ends, own.lower)
      if (!now) return
      const ride = (side === "right" ? -1 : 1) * width * (1 - share)
      for (const [index, name] of ["upper", "lower"].entries()) {
        const seam = seams[name]
        if (!seam) continue
        const weight = live ? weights[index] : seam.weight
        const left = now.left + now.width * (1 - weight) / 2
        const right = left + now.width * weight
        // Measured on two things, a hair apart: one height for both. A mini
        // bar, or one under the header, is somewhere else than its row.
        const its = now[name] - seam.offset * (1 - share)
        const y = Math.abs(its - own[name]) < 1 ? own[name] : its
        const element = name === "upper" ? elements.listUpper : elements.listLower
        if (name === "upper" || !stays) set(element, left + ride, right + ride, y)
        else if (side === "right") set(element, left, Math.min(right, edge), y)
        else set(element, Math.max(left, edge), right, y)
      }
    },
    remove() { layer.remove(); heldBox?.remove() },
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
  const away = card.dataset.cardSide === "right" ? -100 : 100
  const page = { left: rowRect.left + window.scrollX, top: rowRect.top + window.scrollY, width: rowRect.width, height: rowRect.height }
  const body = row.cloneNode(true)
  // Pair children now: the commit may add or move children of the live row.
  const childPairs = [...row.children].map((child, index) => [child, body.children[index]])
  const originals = [row, ...row.querySelectorAll("*")]
  const clones = [body, ...body.querySelectorAll("*")]
  const lines = []
  const seamRules = Object.values(projectBarSeamRules(card)).filter(Boolean)
  originals.forEach((original, index) => {
    const clone = clones[index]
    if (!clone) return
    writeSnapshotStyle(clone, getComputedStyle(original), PROJECT_PREVIEW_SOURCE_PROPERTIES)
    if (original instanceof HTMLCanvasElement) {
      try { clone.getContext("2d")?.drawImage(original, 0, 0) } catch {}
    }
    // Rules are pseudo-elements, and catalogue selectors do not reach <body>:
    // carry each 1-2px line over as an element at its painted position.
    for (const pseudo of ["::before", "::after"]) {
      if (seamRules.some(([element, name]) => element === original && name === pseudo)) continue
      const line = projectPreviewRuleLine(original, pseudo)
      if (line) lines.push({ ...line, owner: clone, original, pseudo })
    }
  })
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
  // The picture that stays is not pushed out with its row.
  const keptImage = projectBarWay() === "stay" ? card.querySelector(".project-media > img") : null
  const picture = keptImage ? paintedPicture(keptImage) : null
  if (picture) {
    const left = clones[originals.indexOf(keptImage)]
    left.style.setProperty("visibility", "hidden", "important")
    // And what it lies on, and the shade on it (a booklet's cover: .card-shadow, .card-spine).
    left.closest(".project-card")?.querySelectorAll(".card-shadow, .card-spine").forEach((shade) => shade.style.setProperty("visibility", "hidden", "important"))
    for (const name of ["background-color", "background-image"]) left.parentElement.style.setProperty(name, name === "background-color" ? "transparent" : "none", "important")
  }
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
  let gone = 0
  let fit = null
  const paint = () => {
    // As far as the bar is wide, which is the window unless a layout says otherwise.
    const value = `translate3d(calc(${gone.toFixed(4)} * var(--project-bar-hundredth, 1vw) + ${(fit?.dx || 0).toFixed(2)}px), ${(fit?.dy || 0).toFixed(2)}px, 0)${fit?.scale || ""}`
    for (const layer of [body, lineLayer]) {
      layer.style.setProperty("transform-origin", fit?.origin || "0 0", "important")
      layer.style.setProperty("transform", value, "important")
    }
  }

  return {
    picture,
    body,
    // After the commit: keep only what the commit hid. A sibling that is still
    // displayed (one column) stays live and keeps its own muting motion.
    prune() {
      childPairs.forEach(([child, clone]) => {
        if (child === card || !clone || !child.isConnected) return
        const rect = child.getBoundingClientRect()
        if (rect.width <= 0 || rect.height <= 0 || getComputedStyle(child).visibility === "hidden") return
        for (const line of lines) {
          if (line.owner === clone || clone.contains(line.owner)) line.element.remove()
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
    // Pushed by the opening bar: the copied row and its rules slide together,
    // `share` being the part of the way the bar's edge still has to go.
    push(share) {
      gone = away * (1 - share)
      paint()
    },
    // The place it was copied from is another one now (`from`, `to`).
    follow(from, to) {
      const sx = to.width / from.width
      const sy = to.height / from.height
      const dx = to.left - from.left
      const dy = to.top - from.top
      if (Math.abs(to.width - from.width) + Math.abs(to.height - from.height) + Math.abs(dx) + Math.abs(dy) < 0.5) fit = null
      else fit = { dx, dy, scale: ` scale(${sx.toFixed(5)}, ${sy.toFixed(5)})`, origin: `${(from.left - page.left).toFixed(2)}px ${(from.top - page.top).toFixed(2)}px` }
      paint()
    },
    remove() {
      body.remove()
      lineLayer.remove()
    },
  }
}

// While a clone owns an open or close, the live card must paint nothing.
// Several responsive and filter-restore rules force its picture back to
// `visibility: visible !important`, which left a second copy of the picture
// under the moving one. Inline !important outranks every one of them, and the
// previous inline value is restored exactly.
function hideLiveProjectPreviewLayers(card, hidden) {
  if (!card) return
  card.querySelectorAll(".project-media > :is(img, .card-spine), .project-media canvas, .project-media video, .project-halftone").forEach((node) => {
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
  const duration = projectPreviewSurfaceDurationMs()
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
    if (card.__projectPreviewMotion === motion) clearProjectPreviewMotion(card)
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

function clearProjectPreviewExitGhosts() {
  siteState.projectPreviewTransitionIntent = null
  document.querySelectorAll("[data-project-preview-motion]").forEach(clearProjectPreviewMotion)
  delete document.documentElement.dataset.projectPreviewTransition
  for (const ghost of [...siteState.projectPreviewExitGhosts]) {
    ghost.__projectPreviewExitCleanup?.()
    releaseProjectPreviewExitSource(ghost)
    ghost.remove()
  }
  siteState.projectPreviewExitGhosts.clear()
}

function releaseProjectPreviewExitSource(ghost) {
  ghost?.__projectPreviewExitSourceRow?.classList.remove("is-project-preview-exit-source")
  ghost?.__projectPreviewExitSourceCard?.classList.remove("is-project-preview-exit-source-card")
  hideLiveProjectPreviewLayers(ghost?.__projectPreviewExitSourceCard, false)
}

// The close is the open played backwards, each part as fast as it came: what is
// printed on the bar goes first, then the ground slides back out to the viewport
// edge on the card's side, and the compact row, committed underneath, is pulled
// back in from the far side, edge against edge. A frame that lands is the last
// one: nothing is held for a settle, or a strip of the bar hangs in place after
// it has arrived. Answers how long it takes, in ms.
function runProjectPreviewExitGhost(
  exitMotion,
  targetCard,
  { clearTransition = false, motionId = 0, onCleaned = null } = {},
) {
  if (!exitMotion?.ghost?.isConnected) {
    releaseProjectPreviewExitSource(exitMotion?.ghost)
    if (clearTransition && motionId === siteState.projectPreviewMotionId) {
      delete document.documentElement.dataset.projectPreviewTransition
    }
    onCleaned?.()
    return 0
  }

  const { ghost, sourceRect } = exitMotion
  const side = ghost.dataset.projectPreviewMotionSide === "right" ? "right" : "left"
  const sign = side === "right" ? 1 : -1
  // How much taller than its card the bar was: its lower edge brings the cards
  // below up with it (or down, if it was the lower one of the two).
  const taller = -(exitMotion.footprint?.drift || 0)
  // Until it goes its ground ends on the row of pixels where the rule under it begins, not within the one before:
  // that was pale.
  const { over = 0 } = exitMotion, end = (sourceRect.bottom - over) * window.devicePixelRatio
  const short = Math.max(0, Math.round(end) - end) / window.devicePixelRatio
  let gone = 0
  let shift = 0
  // (Under a mouse the rule is the bar's own last row: there it takes that back on its way, and not in the first frame.)
  const lies = () => (ruleUnderBar() ? over : over * gone)
  const seat = seatProjectPreviewExit(exitMotion, targetCard)
  // Pushed up by its article's end, a small bar ends higher than its place in the list (by `hangs`). That came
  // out under it in one frame, 15 px of colour with the rule along its edge: it comes out as the bar goes.
  let hangs = Number.NaN
  ghost.setAttribute("data-project-preview-exiting", "true")

  // What the open pushed out is what comes back: the whole row, or, where a
  // sibling stayed on screen beside the bar (one column), the card alone.
  const row = targetCard?.closest?.(".project-row") || null
  const pulled = row && exitMotion.siblingsStay ? targetCard : row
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
  // The list's rules round the card come back by the seams' hand; their own stay
  // hidden until the card has landed between them.
  const slot = projectPreviewSlot(targetCard)
  const listSeams = readProjectBarSeams(targetCard, slot)
  const seams = createProjectBarSeams(ghost, side, listSeams, {
    stays: exitMotion.stacked,
    live: true,
    places() {
      const now = projectPreviewSlot(targetCard)
      const column = (exitMotion.stacked ? targetCard : row).getClientRects()[0]
      // The returning row is off to the side by its own transform.
      return {
        left: column.left - shift,
        width: column.width,
        upper: now.top + (listSeams.upper?.offset || 0),
        lower: now.bottom - 1 + (listSeams.lower?.offset || 0),
      }
    },
  })
  const hidden = Object.values(listSeams).filter(Boolean).map(({ rule }) => rule[0])
  hidden.forEach((element) => element.setAttribute("data-project-bar-seam", "drawn"))
  // The live row is on screen under the retract from its first frame, set out
  // on the far side below before that frame paints.
  if (pulled) releaseProjectPreviewExitSource(ghost)
  const ghostPicture = ghost.querySelector(".project-media > img")
  const homePicture = targetCard?.querySelector(".project-media > img")
  const stays = projectBarWay() === "stay" && exitMotion.held <= 0.5 && pulled && homePicture
  const keptTo = stays ? paintedPicture(homePicture) : null
  const keptPage = window.scrollY
  const kept = keptTo ? projectPictureLayer(ghostPicture, paintedPicture(ghostPicture)) : null
  if (kept) {
    holdInline(homePicture, "visibility", "hidden")
    for (const shade of targetCard.querySelectorAll(".card-shadow, .card-spine")) holdInline(shade, "opacity", "0")
    holdInline(homePicture.parentElement, "background-color", "transparent")
    ghostPicture.style.setProperty("visibility", "hidden", "important")
  }

  const ground = projectBarGround(ghost, side)
  const slabGround = exitMotion.slab ? projectBarGround(exitMotion.slab, side) : null
  const print = projectBarPrint(ghost, side)
  ghost.setAttribute("data-project-bar-seams", "drawn")
  const curve = projectBarCurve(projectPreviewSurfaceEasing())
  const groundMs = projectPreviewSurfaceDurationMs()
  const groundFrom = print.away(groundMs)
  const seatBar = () => {
    seat()
    const box = ghost.getBoundingClientRect()
    const slab = exitMotion.slab?.getBoundingClientRect()
    if (Number.isNaN(hangs)) hangs = Math.max(0, (slab?.bottom ?? 0) - box.bottom)
    seams.paint(gone, {
      left: box.left,
      right: box.right + pastPinnedBar(),
      top: box.top,
      bottom: Math.max(box.bottom, slab ? slab.bottom - hangs * (1 - gone) : box.bottom) - lies() - taller * gone + (exitMotion.rides ? ruleUnderBar() : 0) * (1 - gone),
    })
  }
  // While the site header unfolds, the column and the row in it change after
  // the frame's own work: seat the bar again before they are painted.
  const column = new ResizeObserver(seatBar)
  if (row) column.observe(row)

  let cleaned = false
  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    clock.cancel()
    column.disconnect()
    kept?.remove()
    // In the order held: the transform lands while `transition: none` still
    // stands, so the card's own transform transition has nothing to play.
    for (const [element, name, value, priority] of inline) {
      if (value || priority) element.style.setProperty(name, value, priority)
      else element.style.removeProperty(name)
    }
    seams.remove()
    // (What of them lies beside the page stands by itself, side-strip.js.)
    ground.clear()
    slabGround?.clear()
    hidden.forEach((element) => element.removeAttribute("data-project-bar-seam"))
    exitMotion.footprint?.(0)
    releaseProjectPreviewExitSource(ghost)
    siteState.projectPreviewExitGhosts.delete(ghost)
    exitMotion.slab?.remove()
    ghost.remove()
    if (clearTransition && motionId === siteState.projectPreviewMotionId) {
      delete document.documentElement.dataset.projectPreviewTransition
      refreshAfterProjectPreviewChange()
    }
    onCleaned?.()
  }
  const clock = runProjectBarClock({
    paint(at) {
      print.leave(at)
      gone = curve((at - groundFrom) / groundMs)
      ground.paint(gone, Math.max(0, lies() - short * (1 - gone)) + taller * gone)
      exitMotion.footprint?.(1 - gone)
      shift = -sign * (sourceRect.width + pastPinnedBar()) * (1 - gone)
      pulled?.style.setProperty("transform", `translate3d(${shift.toFixed(2)}px, 0, 0)`, "important")
      if (kept) {
        const down = keptPage - window.scrollY
        const at = (box) => ({ ...box, y: box.y + down })
        kept.paint({ window: at(keptTo.window), bitmap: at(keptTo.bitmap) }, gone)
      }
      seatBar()
      // (After that: it has measured by how much the place hangs out under the bar.)
      slabGround?.paint(gone, taller * gone + hangs * (1 - gone))
      // The cards that come back with it are seen through the same edges as at
      // rest from their first frame on.
      window.__RED_REVEAL_MOTION__?.refreshViewport?.()
      return gone >= 1
    },
    land: cleanup,
  })
  ghost.__projectPreviewExitCleanup = cleanup
  ghost.__projectBarMotion = { ...clock, follow() { seatBar(); ground.follow() } }
  siteState.projectPreviewLeavesUntil = performance.now() + groundFrom + groundMs
  return groundFrom + groundMs
}

function clearProjectPreviewExpandMotion(card) {
  if (!card) return

  card.removeAttribute("data-project-preview-expanding")
  delete card.dataset.projectPreviewMotionSide
  card.style.removeProperty("--project-preview-start-left")
  card.style.removeProperty("--project-preview-start-right")
}

function finalizeProjectPreviewExpand(card, motionId) {
  if (!card?.isConnected || motionId !== siteState.projectPreviewMotionId) return

  card.setAttribute("data-project-preview-ready", "true")
  delete document.documentElement.dataset.projectPreviewTransition
  clearProjectPreviewMotion(card)
  refreshAfterProjectPreviewChange()
  flushProjectPreviewTransitionIntent()
  if (!activeProjectDetailDrawer()) draftProjectDetailDrawer(card)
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
  delete document.documentElement.dataset.projectPreviewScrollMotion
  // The loop said "moving" in every frame; stopped halfway, it has to say it
  // is over, or everything that waits for that goes on waiting (and looping).
  if (wasCentering) publishHeaderMotionState()
}

// Viewport top of the place a closed card keeps for its bar: the rule above it,
// which is the row's upper edge, or the card's own where it stands under
// another one in its row.
function projectPreviewSlotTop(card) {
  // (Also when the other one's article lies between them.)
  const under = isStackedProjectBar() && card.matches(".project-card ~ .project-card")
  return (under ? null : card.closest(".project-row")?.getClientRects()[0]?.top) ??
    card.getClientRects()[0].top - (Number.parseFloat(getComputedStyle(card).marginTop) || 0)
}

// Both ends of that place. Below, it reaches to the next card where cards
// stack; in paired columns it is the row.
function projectPreviewSlot(card) {
  const row = card.closest(".project-row")
  const next = isStackedProjectBar() && card.nextElementSibling?.matches(".project-card") ? card.nextElementSibling : null
  return { top: projectPreviewSlotTop(card), bottom: next ? next.getClientRects()[0].top : row.getClientRects()[0].bottom }
}

// A phone, and any window lower than this: with an open bar in its middle there is no room
// left for the list.
const PHONE_PX = 560
const LOW_WINDOW_PX = 700
const barOpensAtHeader = () => headerTouchFold.finger && (window.innerWidth < PHONE_PX || Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0) < LOW_WINDOW_PX)
function projectPreviewCardCenterTargetY(card) {
  // (Not getBoundingClientRect: that answers from memory for every other card far from the window,
  // performance-prelude.js. After a jump to an article's end it was wrong by the length of the article.)
  const rect = card?.isConnected ? card.getClientRects()[0] : null
  if (!(rect?.height > 0)) return null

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
  const barTop = projectPreviewSlotTop(card)
  // A card taller than the band (a phone held sideways) stops at the header:
  // any further and its bar would open already folded.
  const centre = rect.top + rect.height * 0.5 - readableCenter, atHeader = barTop - headerBottom
  // (In the middle too it is a place where the page can stand: the glide ended up to a pixel short of a fraction, and the
  // page made that good in one step, just as the bar set out.)
  const middle = centre < atHeader ? nearPagePlace(scrollY + centre) : nextPagePlace(scrollY + atHeader)
  // Opened there, a bar left the list 0 to 127 px on an iPhone Duo's outer screen, 598 px high,
  // and two of them ended below it. So under a finger it opens where it is pinned later anyway,
  // right under the small header: the list gets all the room there is, the article after it, too.
  // (Up to where the page can stand, as in projectDetailBarStartY.)
  const target = barOpensAtHeader()
    ? nextPagePlace(scrollY + barTop - readHeaderMetrics().compactHeight)
    : middle
  return clamp(target, 0, pageMaxScrollY())
}

// `atLeast`: something else is under way for so long, in ms.
function smoothScrollProjectPreviewCardToCenter(card, onComplete, { atLeast = 0 } = {}) {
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
  const token = siteState.projectPreviewScrollToken
  siteState.projectPreviewScrollCard = card
  const startY = window.scrollY || window.pageYOffset || 0
  const cardTop = () => card.getClientRects()[0]?.top ?? 0, startTop = cardTop()
  const distance = targetY - startY
  const duration = prefersReducedMotion()
    ? 1
    : Math.max(atLeast, clamp(220 + Math.abs(distance) * 0.18, 220, 620))

  // `stay`: the reader has taken the page over. The card that was chosen still
  // opens, where the page stands.
  const finish = ({ stay = false } = {}) => {
    if (token !== siteState.projectPreviewScrollToken) return
    const finalTarget = stay ? Number.NaN : projectPreviewCardCenterTargetY(card)
    // "instant", here and in every frame below: "auto" goes by html's smooth
    // scrolling, and switching that off on the root element had Safari work out
    // the style of the whole page anew, twice for every click.
    if (Number.isFinite(finalTarget)) standPageAt(finalTarget)
    if (siteState.projectPreviewScrollFrame) cancelAnimationFrame(siteState.projectPreviewScrollFrame)
    siteState.projectPreviewScrollFrame = 0
    siteState.projectPreviewScrollToken += 1
    siteState.projectPreviewScrollCard = null
    siteState.projectPreviewScrollFinish = null
    delete document.documentElement.dataset.projectPreviewScrollMotion
    syncScrollDrivenVisuals({ publishMoving: false })
    // Also if it cannot open yet, because another bar is still leaving.
    if (stay && siteState.projectPreviewTransitionIntent) siteState.projectPreviewTransitionIntent.stay = true
    onComplete?.(stay)
  }

  if ((Math.abs(distance) <= 1.5 && !atLeast) || duration <= 1) {
    finish()
    return
  }

  siteState.projectPreviewScrollFinish = finish
  siteState.projectScrollWheel = 0
  document.documentElement.dataset.projectPreviewScrollMotion = "moving"
  const startedAt = performance.now()
  const frame = (time) => {
    if (token !== siteState.projectPreviewScrollToken) return
    if (!card.isConnected) { cancelProjectPreviewScrollMotion(); return }
    const raw = clamp((time - startedAt) / duration, 0, 1)
    const eased = smoothstep(raw)
    const liveTarget = projectPreviewCardCenterTargetY(card) ?? targetY
    // The card goes one way on the screen, from where it was to where it opens. (A bar that leaves above
    // it draws it up meanwhile: with the page alone on its way it went up first and came down again.)
    const now = window.scrollY || window.pageYOffset || 0, drawn = cardTop() - startTop
    // (To the nearest place in each frame: Safari drops what is less than a pixel, and the last one of the way came at the
    // end of the time, a sixth of a second after the rest.)
    setPageScrollTop(clamp(nearPagePlace(now + drawn * (1 - eased) + (liveTarget - now) * eased), 0, pageMaxScrollY()))
    // (A small bar on its way out stays at the header, and its rule lies on the page.)
    siteState.projectPreviewExitGhosts.forEach((ghost) => ghost.__projectBarMotion?.follow())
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
function retractProjectPreviewBeforeSwitch(current, card, taken = false) {
  cancelProjectPreviewAnchor()
  cancelProjectPreviewScrollMotion()
  const motionId = ++siteState.projectPreviewMotionId
  clearProjectPreviewExitGhosts()
  const held = card.querySelector(".project-media") || card
  const heldTop = held.getBoundingClientRect().top
  current.setAttribute("data-project-preview-motion", "collapsing")
  const exitMotion = prefersReducedMotion() ? null : createProjectPreviewExitGhost(current)
  clearProjectPreviewExpandMotion(current)
  current.removeAttribute("data-project-preview-ready")
  if (exitMotion) document.documentElement.dataset.projectPreviewTransition = "exiting"
  // Commit the compact row under the snapshot, as a direct close does.
  commitProjectPreviewState(current, false, { refresh: false, keepMuted: true })
  bringHomeAsDots(current)
  holdProjectPreviewFollowers(exitMotion, current)
  holdProjectPreviewScreenTop(held, heldTop)
  // The open waits on the queue: it runs once the retract has landed and the
  // centring has stopped, and a later click replaces it.
  scheduleProjectPreviewTransitionIntent(card, true)
  let leaves = 0
  if (exitMotion) {
    leaves = runProjectPreviewExitGhost(exitMotion, current, {
      clearTransition: true,
      motionId,
      onCleaned: () => {
        clearProjectPreviewMotion(current)
        flushProjectPreviewTransitionIntent()
      },
    })
  } else {
    clearProjectPreviewMotion(current)
    refreshAfterProjectPreviewChange()
  }
  // The page is the reader's since then: the card opens where that stands.
  if (taken && siteState.projectPreviewTransitionIntent) {
    siteState.projectPreviewTransitionIntent.stay = true
    if (!leaves) flushProjectPreviewTransitionIntent()
    return
  }
  // The page comes to rest together with the bar that leaves, not before it:
  // where cards stack, that bar's lower edge still brings the clicked card up.
  smoothScrollProjectPreviewCardToCenter(card, flushProjectPreviewTransitionIntent, { atLeast: leaves })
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

// Faces that arrived after the bar was measured change its lines, and a picture
// or a title logo that did changes the place kept for it: measure it again
// before its next frame. Also when there is no plan of it yet, or its article
// has not been through its first update: a project opened by its own address
// over a slow line otherwise keeps the height it had with nothing in it, and
// its last lines are cut off (2026-12-23).
function handleProjectFontsLoaded() {
  const card = activeProjectPreview()
  if (!card) return
  staleProjectBarPlan(card)
  if (siteState.projectPreviewLead) siteState.projectPreviewLead.rest = null
  // No window is this wide: the next update lays the bar out anew.
  if (Number.isFinite(card.__detailHeaderOpenHeight)) card.__detailHeaderRestWidth = 0
  // A picture that came late has given the bar its colour only now, and so its ground.
  paintProjectBarGround()
  requestProjectDetailHeaderUpdate()
}

// `taken`: a reader has scrolled while the article before it went back.
function requestProjectPreviewExpansion(card, taken = false) {
  warmProjectTypeSystem(card)
  if (activeProjectDetailDrawer() && activeProjectDetailDrawer().card !== card &&
      leaveProjectDetail((article, taken) => requestProjectPreviewExpansion(card, taken), { asDots: true, towards: card })) return
  const current = activeProjectPreview()
  if (current && current !== card && !document.documentElement.dataset.projectPreviewTransition) {
    retractProjectPreviewBeforeSwitch(current, card, taken)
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
  // An opened picture that lies on the page goes with it in the same frame (project-lightbox.js):
  // the scroll itself is told only in the next one.
  window.dispatchEvent(new Event("red:page-moved"))
}

// The page position at which an article's bar stands right under the folded
// site header, unfolded; `past` is how far the page goes on from there (the
// part of the bar that is folded away).
function projectDetailBarStartY(card, drawer, past = 0) {
  const flowTop = syncProjectDetailHeaderAnchor(card, drawer)
  if (!Number.isFinite(flowTop)) return null
  const scrollY = window.scrollY || window.pageYOffset || 0
  const header = readHeaderMetrics().compactHeight
  const way = flowTop - header + past
  // Pinned already, the page stays as it is. Rounded up once more it went on by one pixel for a hair of the layout's: the
  // whole bar stood 1 to 2 px lower in the next frame, off the header's rule, and crept back while the article came out
  // (Red, 31 December 2026: 「导致他的rules和她里面的颜色区域出现没有完全贴合，甚至是颤动跳变」).
  if (flowTop < header + A_HAIR && Math.abs(way) < 0.5) return clamp(scrollY, 0, pageMaxScrollY())
  // Up to where the page can stand: stopping short leaves a hairline of paper
  // between the header and the bar.
  return clamp(nextPagePlace(scrollY + way), 0, pageMaxScrollY())
}

// While the site header is still unfolded the bar cannot simply be carried to
// its place: the masthead and the catalogue's column change with every pixel
// of the scroll. So the page itself is scrolled there, off the drawer's clock.
function scrollBarToHeader(state) {
  cancelProjectPreviewAnchor()
  const token = siteState.projectPreviewAnchorToken
  const startY = window.scrollY || window.pageYOffset || 0
  document.documentElement.dataset.projectPreviewAnchor = "moving"
  siteState.projectScrollWheel = 0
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
    // (Safari drops what is less than a pixel. The last one of the way came with the landing, a while after the rest.)
    const exact = startY + (target - startY) * progress
    const next = SCROLLS_WHOLE_PIXELS ? Math.round(exact) : exact
    const now = window.scrollY || window.pageYOffset || 0
    setPageScrollTop(way > 0 ? Math.max(now, next) : way < 0 ? Math.min(now, next) : next)
    syncScrollDrivenVisuals({ publishMoving: true, syncFooter: false, syncRules: false })
  })
}

function commitProjectPreviewState(card, expanded, { refresh = true, keepMuted = false } = {}) {
  // An exit snapshot has already copied a folded bar as painted; the live
  // card leaves the preview state unfolded.
  headerTouchFold.pin()
  releaseProjectPreviewLead()
  const current = activeProjectPreview()
  if (!expanded) {
    pictureRelayReset(card)
    dropProjectBar(card)
    dropProjectDetailDraft(card)
  }
  if (current && current !== card) pictureRelayReset(current)
  const catalog = card.closest(".catalog")
  window.__RED_ACTIVE_COLOR_SNOW__?.stopCard?.(card)
  if (current && current !== card) {
    window.__RED_ACTIVE_COLOR_SNOW__?.stopCard?.(current)
  }
  syncProjectPreviewRows(card, false)
  if (current && current !== card) {
    current.classList.remove("is-project-preview")
    current.removeAttribute("data-project-preview-ready")
    dropProjectBar(current)
    dropProjectDetailDraft(current)
    current.setAttribute("aria-expanded", "false")
    current.querySelector(".project-preview-copy")?.setAttribute("aria-hidden", "true")
    current.removeAttribute("aria-description")
    sayTapHint(current, false)
    clearProjectPreviewMotion(current)
  }

  bindDominantMediaBackground(card)
  if (expanded) applyDominantMediaBackground(card)
  if (expanded) {
    for (const image of card.querySelectorAll(".project-preview-logo, .project-media > img")) {
      if (!image.naturalWidth) image.addEventListener("load", handleProjectFontsLoaded, { once: true })
    }
    // Safari no longer says when faces have come ("loadingdone", WebKit bug
    // 304091), but it does keep this promise.
    if (document.fonts?.status === "loading") document.fonts.ready.then(handleProjectFontsLoaded)
  }

  card.classList.toggle("is-project-preview", expanded)
  card.setAttribute("aria-expanded", expanded ? "true" : "false")
  card.querySelector(".project-preview-copy")?.setAttribute("aria-hidden", expanded ? "false" : "true")
  if (expanded) card.setAttribute("aria-description", "Opens the article")
  else card.removeAttribute("aria-description")
  sayTapHint(card, expanded && headerTouchFold.finger)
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
  // Disable legacy geometry transitions before either measurement. The live
  // surface owns every frame, including the first and final one.
  card.setAttribute("data-project-preview-motion", expanded ? "expanding" : "collapsing")
  const from = projectPreviewRect(card.getBoundingClientRect())
  if (drawer && (!expanded || drawer.card !== card)) {
    cancelSectionScroll()
    closeProjectDetailDrawer({ immediate: true, refresh: false })
  }
  if (!expanded) {
    const target = measureCollapsedProjectPreview(card)
    const finish = () => {
      clearProjectPreviewMotion(card)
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
    const exitMotion = createProjectPreviewExitGhost(card)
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
        clearProjectPreviewMotion(card)
        card.removeAttribute("data-project-preview-ready")
        flushProjectPreviewTransitionIntent()
      },
    })
    return
  }

  card.removeAttribute("data-project-preview-ready")
  // Copy the row before the commit changes it; see the helper for why.
  const sourceLayer = !prefersReducedMotion() && from ? createProjectPreviewSourceLayer(card) : null
  // A booklet that is still open goes out with the copied row.
  passCardBooklet(card, sourceLayer?.body)
  const listSeams = sourceLayer && readProjectBarSeams(card, projectPreviewSlot(card))
  // A picture with its own opening motion (picture-relay.js) shows its first
  // frame from here on: the row copied above keeps the finished picture, the
  // bar about to be pushed in carries the start.
  pictureRelayPrepare(card)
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
  if (prefersReducedMotion() || !from) {
    sourceLayer?.remove()
    footprint?.(0)
    finalizeProjectPreviewExpand(card, motionId)
    return
  }
  // In the same task as the layout it stands in: a frame later, the finished
  // bar would have been seen.
  document.documentElement.dataset.projectPreviewTransition = "expanding"
  // (From here on the bar is what is looked at, also on a phone that is unfolded while it comes in.)
  if (headerTouchFold.finger) {
    readingPlace = findReadingPlace()
    if (readingPlace) readingPlace.moved = document.body.dataset.layoutTransition === "true"
  }
  playProjectPreviewOpen(card, motionId, sourceLayer, footprint, listSeams)
}

const projectArticleTools = {
  escapeHtml,
  chinese: formatChineseText,
  imageSourceAttrs,
  asset,
  prototypeMarkup: (project) => prototypeHeroMarkup(project, { escapeHtml }),
  printLeadMarkup: printMockupLeadMarkup,
}

function activeProjectDetailDrawer() {
  return siteState.projectDetailDrawer?.element?.isConnected
    ? siteState.projectDetailDrawer
    : null
}

// The same out and back.
function projectDetailMotionTiming(drawer) {
  const css = getComputedStyle(drawer)
  return {
    duration: parseDurationMs(css.getPropertyValue("--project-detail-duration")) || 640,
    easing: css.getPropertyValue("--project-preview-surface-ease").trim() || "ease",
  }
}

// An article goes back under its bar, and `towards`, a card after it, is to open next: in the middle of the
// window (Red, 15 September 2026: 「滚动到这一个卡片内容居中之后，再展开」). Drawn up by all of the article it went on
// past that, to right under the bar, and came down again. By so much the page goes back with the sheet, and
// this bar unfolds. `rest`: how far the sheet still draws up what follows it.
function aimPageBack(state, towards, rest) {
  const now = window.scrollY || window.pageYOffset || 0, gone = state.motion?.progress() || 0
  // (Too late for another way: it would be done in a jump. The glide that follows makes it good.)
  if (gone > 0.7) return
  state.back = 0
  if (!towards?.isConnected || !(state.element.compareDocumentPosition(towards) & Node.DOCUMENT_POSITION_FOLLOWING)) return
  const target = projectPreviewCardCenterTargetY(towards)
  // (To a place where the page can stand.)
  const past = target === null ? 0 : now - Math.round(now - (rest - (target - now)))
  if (!(past > 0.5)) return
  state.back = past / (1 - gone)
  state.backFrom = now + state.back * gone
}

// Sheet and page in one frame (driveDrawerMotion), or what stands still between the two would tremble.
function drivePageBack(state) {
  if (state.back > 0 && !state.motion.driven) driveDrawerMotion(state.motion, (share) => takePageBack(state, share))
}

function takePageBack(state, share) {
  if (siteState.projectDetailDrawer !== state) return
  // (Called off on its way, it makes nothing good any more: left standing, that came off in one frame as the sheet landed.)
  if (!(state.back > 0)) { state.motion?.even(0); return }
  // The page goes in whole pixels, in some browsers, and what is carried with it in fractions: the rows, their rules and
  // the article's lines shivered by up to one. What the page is short of they take on. (Never beyond: the sheet would come
  // away from the bar.)
  const exact = Math.max(0, state.backFrom - state.back * share)
  setPageScrollTop(exact)
  if ((window.scrollY || window.pageYOffset || 0) > exact + 0.01) setPageScrollTop(Math.floor(exact))
  state.motion?.even((window.scrollY || window.pageYOffset || 0) - exact)
  siteState.lastScrollY = window.scrollY || window.pageYOffset || 0
  syncScrollDrivenVisuals({ publishMoving: true })
}

// The dithered edge of the cards below is drawn for where they are on the
// screen and redrawn when the page scrolls. Carried by transforms they move
// without a scroll, so it is asked for while they do, and once they have landed
// everything that follows the scroll is told the new places.
function followCardsWhileTheyMove(state) {
  let seenAt = window.scrollY || window.pageYOffset || 0
  const frame = () => {
    if (state.motion) keepProjectBarOffTheFoot(state)
    carryProjectBarGround(state.motion?.off() ?? 0)
    shareHeaderRuleOnTheWay(state)
    letOutMovingSheet(state)
    // Nobody waits for a ground to stop (as on the bar, project-bar-print.js): under a finger the
    // first line is begun when the sheet has 6 % of its way to go, less than a line. By then its
    // place has long come out from under the bar.
    if (FINGER.matches && state.element.dataset.drawerState === "open" && !state.printed && !state.motion?.reversed && state.motion?.progress() >= DRAWER_PRINT_FROM) {
      state.printed = true
      state.element.setAttribute("data-drawer-motion", "landing")
      window.__redTypewriter?.release?.()
    }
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

// Where the bar comes up to the header their two rules are one (Red, 22 December 2026). Under a finger that is
// carryProjectBarGround's. Under a mouse it was done after the bar had landed: for its last six frames the line was
// twice as thick, and thin again in one.
const RULES_MEET_PX = 1.5
function shareHeaderRuleOnTheWay({ card, motion }) {
  if (!motion || barHasGround()) return
  const off = card.getClientRects()[0]?.top - paintedHeaderBottom()
  if (Math.abs(off) < RULES_MEET_PX) setProjectPreviewSeamAttribute(card, PROJECT_PREVIEW_HEADER_SEAM_ATTRIBUTE, true)
  else if (motion.reversed) setProjectPreviewSeamAttribute(card, PROJECT_PREVIEW_HEADER_SEAM_ATTRIBUTE, false)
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
      raiseProjectBarGround(unfolded)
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
  state.from = scene.bar.bottom
  state.rises = scene.bar.top >= compactHeight + 1
  const land = () => {
    state.from = null
    if (siteState.projectDetailDrawer !== state) return
    state.motion?.clear()
    state.motion = null
    carryProjectBarGround(0, true)
    state.sheet = 0
    cancelProjectPreviewAnchor()
    unboundDrawer(drawer)
    drawer.dataset.drawerState = "settled"
    window.__redTypewriter?.release?.()
    anchorProjectDetailHeader(card, drawer)
    requestProjectDetailHeaderUpdate()
    releaseProjectDetailRest(state)
  }
  // The lead takes the preview's height before anything is measured from it.
  const openHeight = card.__detailHeaderOpenHeight
  writeProjectBarEdge(card, 0, openHeight, projectBarCompactHeight(openHeight))
  anchorProjectDetailHeader(card, drawer)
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
      standPageAt(target)
      updateHeaderFromScroll()
      if (Math.abs(target - before) < 0.5) break
    }
    rebaseScrollOwners()
  }
  syncProjectDetailHeaderAnchor(card, drawer)
  // A bar that was still following the scroll goes on from there.
  if (scene.inside) resumeProjectBar(card, scene.inside)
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
  state.motion = playDrawerOpening({ card, drawer, inner, scene, sheet, along: barGroundParts(), ...projectDetailMotionTiming(drawer) })
  carryProjectBarGround(state.motion.off())
  state.from = null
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
  // What has been begun on it waits (typewriter.js).
  drawer.setAttribute("data-drawer-motion", "true")
  state.reversedAt = motion.progress() || 1
  state.calledBack = () => {
    const now = window.scrollY || window.pageYOffset || 0
    motion.clear()
    state.motion = null
    state.unfolded = 0
    state.card.style.removeProperty("translate")
    raiseProjectBarGround(0)
    carryProjectBarGround(0)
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

// The page keeps its place when the window takes another width. Cards go from
// two in a row to one below the other and back, pictures and lines take other
// heights: the page position stays the same number and shows another place, and
// a bar that was open stood thousands of pixels away. So what the reader has
// before them is noted while the page lies still, and held from the resize on
// until everything has its new size: an open or folding bar with as much of it
// folded as before, else the card or the line under the header or the mini bar.
// A live book is read as a whole: as long as a good part of it is seen, its upper
// edge is what is held, also while it folds and its frame takes another height
// (print-mockup.js); of one that is mostly passed, the lines that follow are.
const READING_LINES = "h1, h2, h3, h4, p, li, figure, img, video, iframe, table, .pm-stage"
const READING_PLACE_REST_MS = 160
const READING_PLACE_SCROLL_MS = 100
let readingPlace = null
let readingPlaceTimer = 0
let readingPlaceScrolledAt = 0

// The layout glides for one stretch of time however often the width changes in it
// (startResponsiveLayoutTransition), and what a change at its end sets moving, the
// rows above the reader, moves on after it. So the place is held for as long after
// the last change as after the first.
const READING_PLACE_HOLD_MS = 620
let readingPlaceHeldUntil = 0
let readingPlaceFrame = 0

function keepReadingPlace() {
  readingPlaceHeldUntil = performance.now() + READING_PLACE_HOLD_MS
  if (readingPlaceFrame) return
  const hold = () => {
    const glides = document.body.dataset.layoutTransition === "true"
    // What is being typed has the new width's size first: all that follows it stands on that (typewriter.js).
    window.__redTypewriter?.refit?.()
    // The masthead eases to the new width's height and carries every place in the
    // flow with it, without a scroll. An open bar's fold is measured from those places,
    // so it is measured again in each of these frames, or what follows the bar slides
    // under its edge until the next scroll. (Before the rules are: the bar's upper one
    // is the header's as long as the two touch.)
    if (glides) followPaintedHeader()
    holdReadingPlace()
    measureMovedRows()
    readingPlaceFrame = glides || performance.now() < readingPlaceHeldUntil ? requestAnimationFrame(hold) : 0
    if (!readingPlaceFrame) noteReadingPlace()
  }
  readingPlaceFrame = requestAnimationFrame(hold)
}

// Where the rows are is remembered, here (readCachedRuleRect) and in performance-prelude.js,
// and another width moves them without a scroll. Noted once, in the frame after it, they
// were the places of the old width, which the prelude forgets 0.14 s later, and they stayed:
// a rule between two projects was missing in the middle of the window.
function measureMovedRows() {
  window.dispatchEvent(new Event("red:layout-geometry-invalidated"))
  requestLayoutEffectsUpdate({ rules: true, inFrame: true })
}

function noteReadingPlace(after = READING_PLACE_REST_MS) {
  window.clearTimeout(readingPlaceTimer)
  readingPlaceTimer = window.setTimeout(() => {
    readingPlaceTimer = 0
    const root = document.documentElement.dataset
    if (document.body.dataset.layoutTransition || readingPlaceFrame || bookRefits() || root.projectPreviewTransition || root.projectPreviewAnchor ||
        activeProjectDetailDrawer()?.motion || isHomeReturnTransitionActive() || isSectionScrollMotionActive()) {
      noteReadingPlace()
      return
    }
    // The window has another width already and the page has not been told: Safari takes some
    // ten milliseconds over it. A place noted now would pass for one of the new width.
    if (window.innerWidth !== siteState.layoutWidth) return
    readingPlace = findReadingPlace()
    // Still scrolling, or only just at rest: look again, until the page has stood still for a while.
    if (performance.now() - readingPlaceScrolledAt < READING_PLACE_REST_MS) noteReadingPlace(READING_PLACE_SCROLL_MS)
  }, after)
}

// While the page scrolls, and coasts after a flick, the place is noted as it goes. Put off
// by every frame of the scroll, it was the one from before the flick: with a phone turned
// in the middle of it the page went back there, a dozen screens away.
function noteReadingPlaceOnTheWay() {
  readingPlaceScrolledAt = performance.now()
  if (!readingPlaceTimer) noteReadingPlace(READING_PLACE_SCROLL_MS)
}

function findReadingPlace() {
  // The top of the page stays the top of the page. (Not where a finger has opened a project: beside
  // each other in one width, two of them lie under one another in the next, and the second one's bar
  // ended below the window. See holdReadingPlace.)
  const atTop = (window.scrollY || window.pageYOffset || 0) < readHeaderMetrics().distance
  if (atTop && !headerTouchFold.finger) return null
  const width = window.innerWidth
  const header = siteState.headerVisualBottom || 0
  const card = activeProjectPreview()
  const bar = card?.getClientRects()[0]
  const seen = bar?.bottom > header + 1 && bar.top < window.innerHeight
  const folded = Number.parseFloat(card?.style.getPropertyValue("--project-detail-header-progress")) || 0
  const small = header <= readHeaderMetrics().compactHeight + 0.5
  if (seen && folded < 0.999) return { width, card, folded, atTop, small, below: folded > 0 ? 0 : Math.max(0, bar.top - header) }
  if (atTop) return null
  const edge = seen ? bar.bottom : header
  const drawer = activeProjectDetailDrawer()?.element
  const article = drawer?.getClientRects()[0]
  const candidates = article?.bottom > edge + 2 && article.top < window.innerHeight
    ? drawer.querySelectorAll(READING_LINES)
    : document.querySelectorAll(`[data-project-card], .about-section :is(${READING_LINES})`)
  for (const element of candidates) {
    // (The strip under the live book moves with its pages, page-map.js; what stands in
    // the film before it hangs in the window, print-fold.js.)
    if (element === card || element.closest("page-strip, .pf-stage")) continue
    const rect = element.getClientRects()[0]
    if (!(rect?.height > 4) || rect.bottom <= edge + 2) continue
    const passed = edge - rect.top
    // (The end of a film that closes on its book, print-fold.js, stands for the book.)
    const book = element.matches(".pm-stage") ? element : element.matches(".pf-end") ? drawer?.querySelector(".pm-stage") : null
    if (book) {
      const box = book.getClientRects()[0]
      if (!box || box.top > window.innerHeight || bookIsPassed(box, edge)) continue
      return { width, element: book, small, underBar: seen, passed: 0, below: box.top - edge }
    }
    return { width, element, small, underBar: seen, passed: Math.max(0, passed / rect.height), below: Math.max(0, -passed) }
  }
  return null
}

// Whether so little of the live book is still seen that what follows it is read.
function bookIsPassed(box, edge) {
  return box.bottom - edge < 0.35 * Math.min(box.height, window.innerHeight - edge)
}

// The masthead's lower edge as it is painted: on its way to a new width's
// height it is not yet where it is going.
function paintedHeaderBottom() {
  const painted = document.body.dataset.layoutTransition === "true"
    ? siteState.dom.header?.getClientRects()[0]?.bottom
    : 0
  return painted > 0 ? painted : siteState.headerVisualBottom || 0
}

function holdReadingPlace() {
  const place = readingPlace
  // Back at the width it was noted at, the page has to come back as well: it was
  // moved in between (a tablet turned there and back, a window dragged to and fro).
  if (!place || (place.width === window.innerWidth && !place.moved) || isHomeReturnTransitionActive()) return
  // A sheet on its way back under the bar carries its lines with it.
  if (activeProjectDetailDrawer()?.element.dataset.drawerState === "closing") return
  place.moved = true
  // Under a finger a header that was small is small at this width, too. (Where the page still stands it may be half open
  // again, and the first project's place goes with its edge: so nothing was off, and the header, held small until all lay
  // still, opened in one frame.)
  const painted = paintedHeaderBottom(), least = readHeaderMetrics().compactHeight
  const opens = place.small && headerTouchFold.finger && !(place.card && place.below >= 1) && painted > least + 0.5
  const header = opens ? least : painted
  const scrollY = window.scrollY || window.pageYOffset || 0
  const card = activeProjectPreview()
  let off = Number.NaN
  if (place.card) {
    if (place.card !== card) return
    const article = Boolean(activeProjectDetailDrawer())
    const open = article ? card.__detailHeaderOpenHeight : siteState.projectPreviewLead?.rest?.openHeight
    const top = article ? card.__detailHeaderStart - scrollY : projectPreviewLeadFlowTop(card)
    const fold = place.folded > 0 ? place.folded * (open - projectBarCompactHeight(open)) : 0
    // The page leaves its top only for a bar that would leave the window.
    if (place.atTop && top > header - 1 && top + (card.getClientRects()[0]?.height || 0) <= window.innerHeight) return
    place.atTop = false
    // (Folded, a phone has it where it opens on a phone, up to a whole pixel as there.)
    const atHeader = barOpensAtHeader()
    // (Under the small header: the first project's place is the edge of the large one, wherever that is.)
    const edge = atHeader ? Math.min(header, readHeaderMetrics().compactHeight) : header
    off = top - edge - (atHeader ? 0 : Math.min(place.below, window.innerHeight / 2)) + fold
    if (atHeader && !fold) off = Math.ceil(scrollY + off - 0.02) - scrollY
  } else if (place.element) {
    const rect = place.element.getClientRects()[0]
    const bar = place.underBar ? card?.getClientRects()[0] : null
    const edge = bar ? header + projectBarCompactHeight(bar.height) : header
    // (Of a book that opens into a lower frame a good third stays in sight.)
    if (rect) off = rect.top + rect.height * place.passed - Math.max(place.below, -0.65 * rect.height) - edge
    else {
      // The film before a book that a low window has no room for, or the picture that
      // the live book has replaced: the book is there instead.
      const book = activeProjectDetailDrawer()?.element.querySelector(".pm-stage")?.getClientRects()[0]
      if (book && (place.element.matches(".print-lead-still") || place.element.closest(".pf"))) off = book.top - edge
    }
  }
  if (opens) off = Math.ceil(scrollY + off - 0.02) - scrollY
  if (!(Math.abs(off) > 0.75)) { notePagePlace(); return }
  setPageScrollTop(clamp(scrollY + off, 0, pageMaxScrollY()))
  updateHeaderFromScroll()
  requestProjectDetailHeaderUpdate()
  rebaseScrollOwners()
}

// A live book that folds or opens for another width takes longer than the rest of
// the page, and moves what follows it until then (print-mockup.js).
function bookRefits() {
  return Boolean(document.querySelector(".print-mockup[data-refit]"))
}

// The live book has taken another height (print-mockup.js, at every step of its way).
// Where no place is held, the reader having scrolled since or only the window's
// height having changed, the page goes along with what follows a book that is
// mostly passed. That fights no scroll.
function followBook(event) {
  const place = readingPlace, by = event.detail?.by ?? 0
  if (place && (place.moved || place.width !== window.innerWidth)) { holdReadingPlace(); return }
  const drawer = activeProjectDetailDrawer()?.element
  if (Math.abs(by) < 0.01 || !drawer || drawer.dataset.drawerState === "closing" || isHomeReturnTransitionActive()) return
  const box = event.target.querySelector?.(".pm-stage")?.getClientRects()[0]
  const bar = activeProjectPreview()?.getClientRects()[0]
  const edge = Math.max(paintedHeaderBottom(), bar?.top < window.innerHeight ? bar.bottom : 0)
  if (!box || !bookIsPassed(box, edge)) return
  setPageScrollTop(clamp((window.scrollY || window.pageYOffset || 0) + by, 0, pageMaxScrollY()))
  updateHeaderFromScroll()
  requestProjectDetailHeaderUpdate()
  rebaseScrollOwners()
}

// Whoever scrolls now has the page. What the live book has taken for itself (its
// keys, the wheel over an enlarged page), a wheel that zooms and keys that scroll
// nothing are no scroll; a press on the window's scrollbar or with the middle button
// is one. (Not told from the scroll itself: the page moves itself a good deal then.)
const SCROLLING_KEYS = /^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End|Tab| )$/
function dropReadingPlace(event) {
  if (event?.defaultPrevented || (event?.type === "wheel" && event.ctrlKey) || (event?.type === "keydown" && !SCROLLING_KEYS.test(event.key))) return
  if (event?.type === "pointerdown" && event.button !== 1 && !(event.target === document.documentElement && event.clientX >= document.documentElement.clientWidth)) return
  if (readingPlace?.moved || document.body.dataset.layoutTransition === "true" || readingPlaceFrame || bookRefits()) readingPlace = null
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
  const scrollY = window.scrollY || window.pageYOffset || 0
  // (A pinned bar lies up to a pixel over it at rest. Taken for a scroll, the page went back by one, and the bar stood
  // a third of a pixel off the header.)
  // (And up to where the page can stand: half a pixel short, a small bar was as much longer.)
  const under = bar.bottom - box.top, from = under < 1 ? 0 : scrollY - nextPagePlace(scrollY - under)
  const sheet = Math.min(screen + 4, box.bottom) - (box.top + from)
  if (!(sheet > 2)) {
    // Nothing of the article is on the screen. If it has been passed, what is
    // on the screen stands on it and has to stay where it is; if it is still
    // to come, its going moves nothing that is seen.
    finish(box.top < screen - 2 ? { keep: captureReadingPlace(card) } : {})
    return
  }
  aimPageBack(state, state.towards, box.bottom - bar.bottom)
  drawer.dataset.drawerState = "closing"
  state.rises = false
  state.sheet = 0
  state.goes = sheet
  // The bar takes its seam back before the sheet moves: the blended line would
  // turn the sheet's own edge into paper as that arrives under it.
  if (state.rule) state.rule.hidden = true
  holdProjectBarStill(card, "rules")
  card.removeAttribute("data-project-detail-invert-rule")
  boundDrawer(drawer, sheet, from)
  // The sheet's box now starts at the bar's edge, where the reader was.
  if (from) setPageScrollTop(scrollY - from)
  updateHeaderFromScroll()
  rebaseScrollOwners()
  if (prefersReducedMotion()) { finish(); return }
  state.backFrom = window.scrollY || window.pageYOffset || 0
  const motion = playDrawerClosing({ card, drawer, inner, from, sheet, screen, ...projectDetailMotionTiming(drawer) })
  state.motion = motion
  state.motionWidth = window.innerWidth
  drivePageBack(state)
  followCardsWhileTheyMove(state)
  motion.finished.then((done) => {
    if (!done || siteState.projectDetailDrawer !== state) return
    // The transforms held the final places; the layout takes them over. (Landed early, the page as well.)
    takePageBack(state, 1)
    publishHeaderMotionState()
    motion.clear()
    state.motion = null
    finish()
  })
}

function closeProjectDetailDrawer({ immediate = false, afterClose = null, refresh = true, keep = null, towards = null } = {}) {
  const state = activeProjectDetailDrawer()
  if (!state) return
  const { element, card } = state
  // What follows is the last thing asked for, also if it was asked meanwhile.
  if (afterClose || immediate) state.afterClose = afterClose
  // (What a reader has scrolled before this choice does not count against it.)
  if (!immediate) { state.taken = false; state.coasts = wheelRuns(); siteState.projectScrollWheel = 0 }
  if (!state.motion || element.dataset.drawerState === "closing") state.towards = towards
  if (element.dataset.drawerState === "closing" && !immediate) {
    // Chosen while it is on its way back already.
    if (state.motion && !state.motion.reversed) {
      aimPageBack(state, towards, state.goes * (1 - state.motion.progress()))
      drivePageBack(state)
    }
    return
  }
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
    cancelProjectPreviewAnchor()
    state.motion?.clear()
    state.motion = null
    state.rest?.cancel()
    state.frames?.stop()
    state.pictures?.stop()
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
      for (const attribute of ["data-project-detail-open", "data-project-detail-header-pushed", "data-project-detail-header-exited", "data-project-detail-invert-rule", PROJECT_BAR_LOOSE_ATTRIBUTE, PROJECT_BAR_OVER_ABOUT_ATTRIBUTE, "aria-controls"]) card.removeAttribute(attribute)
      delete card.__detailHeaderStart
      delete card.__detailHeaderOpenHeight
      delete card.__detailHeaderRestWidth
      delete card.__detailHeaderRestTall
      delete card.__detailHeaderRestColumn
      // The bar is handed back as it is painted: its inside goes on from there.
      restProjectBar(card, { keepInside: !immediate })
      for (const name of ["progress", "expanded-height", "min-height", "push"]) {
        card.style.removeProperty(`--project-detail-header-${name}`)
      }
      card.style.removeProperty("--project-bar-settle")
      card.setAttribute("aria-expanded", "true")
      card.setAttribute("aria-description", "Opens the article")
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
    if (!immediate) {
      updateProjectPreviewLead({ settled: true })
      if (card?.isConnected && !card.hasAttribute(PROJECT_PREVIEW_LEAD_ATTRIBUTE)) restProjectBar(card)
    }
    if (keep && !immediate) carryBarHome(card, paintedTop)
    if (refresh) refreshAfterProjectPreviewChange()
    state.afterClose?.(card, Boolean(state.taken))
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
  const { easing } = projectDetailMotionTiming(card)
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
  const { easing } = projectDetailMotionTiming(card), timing = { duration: 260, easing }
  card.__homeward = [card.animate([{ transform: `translateY(${distance.toFixed(2)}px)` }, { transform: "translateY(0)" }], timing), carrySideBar(distance, timing)]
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
// `asDots`: another project follows, and the cards stay the dots they are.
function dropPassedProjectDetail(state, { asDots = false } = {}) {
  const { card } = state
  if (!card.hasAttribute("data-project-detail-header-exited") || state.motion) return false
  const place = captureReadingPlace(card)
  closeProjectDetailDrawer({ immediate: true, refresh: false })
  commitProjectPreviewState(card, false, { keepMuted: asDots })
  if (asDots) bringHomeAsDots(card)
  card.removeAttribute("data-project-preview-ready")
  restoreReadingPlace(place)
  return true
}

// The open article goes back under its bar, then `next` runs. False when there
// is no article, so the caller just goes on.
function leaveProjectDetail(next, options) {
  const state = activeProjectDetailDrawer()
  if (!state) return false
  if (dropPassedProjectDetail(state, options)) next()
  else closeProjectDetailDrawer({ afterClose: next, towards: options?.towards })
  return true
}

// Whatever is open leaves by its own motions, article first, then `next` runs: also
// after a bar that was leaving already, and not at all if the visitor has chosen
// something else in the meantime (handleRouteLinkClick counts the choices).
function leaveOpenProject(next, choice = siteState.projectChoiceToken) {
  if (siteState.projectPreviewScrollCard) cancelProjectPreviewScrollMotion()
  if (leaveProjectDetail(() => leaveOpenProject(next, choice))) return
  const preview = activeProjectPreview()
  siteState.projectPreviewTransitionIntent = null
  if (preview) setProjectPreview(preview, false)
  afterProjectPreviewTransition(() => { if (choice === siteState.projectChoiceToken) next() })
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
// To the last step of the layout, once for each arrangement of the page. Left where it was before, 1/64 px off, it had
// the bar end that much lower, and at some places of the fold in the next row of pixels: there the rule lacked one.
function anchorProjectDetailHeader(card, drawer) {
  const before = card.__detailHeaderStart
  card.__detailHeaderStart = Number.NaN
  if (!Number.isFinite(syncProjectDetailHeaderAnchor(card, drawer))) card.__detailHeaderStart = before
}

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
  // While it comes out it is carried with its bar; the runway that follows it is not, and begins where it ends. (Asked
  // of the layout, `offsetTop`, its place is a whole number: up to half a pixel out, and the page went on by one pixel for
  // it, projectDetailBarStartY. And what the motion says of itself is as of the frame, where Safari tells a rect as of now:
  // with the page scrolled meanwhile the two were up to 4 px apart.)
  const runway = drawer.dataset.drawerState === "settled" ? null : drawer.nextElementSibling
  const flowTop = runway?.matches(".project-detail-sticky-tail") ? runway.getClientRects()[0].top - rect.height : rect.top
  const start = flowTop - openHeight + (window.scrollY || window.pageYOffset || 0)
  // Layout rounds to 1/64 px. A start that followed every such step would
  // change the bar's height, which rounds the start again: at some resting
  // places on a phone that never ended.
  if (!(Math.abs(start - card.__detailHeaderStart) < 0.05)) card.__detailHeaderStart = start
  return flowTop - openHeight
}

const DRAWER_PRINT_FROM = 0.94

// A browser's own lazy loading begins too late: a reader is at an article's end a second or two
// after it has opened, and stood before holes (Red's film of 30 December 2026, 「电脑上也改」). So an
// open article asks for its pictures itself, in the order they are read. Three at a time: one alone
// leaves the line idle between two, all at once share it and the first is as late as the last.
const PICTURES_AT_ONCE = 3
function askForPictures(root, { most = Infinity, which = 'img[loading="lazy"]' } = {}) {
  if (navigator.connection?.saveData) return null
  let going = 0
  let stopped = false
  const next = () => {
    while (!stopped && most > 0 && going < PICTURES_AT_ONCE) {
      const picture = root.querySelector(which)
      if (!picture) return
      if (!(picture.complete && picture.naturalWidth)) {
        most -= 1
        going += 1
        picture.addEventListener("load", () => { going -= 1; next() }, { once: true })
        // A line that has broken off fails every picture within a moment, and none is asked for
        // twice. So the rest are left to the browser, which asks as the reader comes near.
        picture.addEventListener("error", () => { stopped = true }, { once: true })
      }
      picture.loading = "eager"
    }
  }
  next()
  return { next, stop: () => { stopped = true } }
}

// Until a picture is there, all of it, its place shows its ground (project-article.css, [data-ground]):
// a part of one that a browser had drawn and then drew anew was there, gone and there again. One
// that comes unseen is simply there. One that comes while it is looked at is printed on its ground
// from the top down, a beat behind the one before it, as in the opening (opening.js: two frames under
// a slip of the ground, never decode()) and in a page map (page-map.js).
const SEE_THROUGH = /^assets\/instrument\/screens\//
const PRINT_STEP_MS = 70
const PRINT_MS = 300
let nextPrintAt = 0
function printPicture(picture) {
  picture.dataset.there = ""
  // Its ground stays under it: Safari has a picture and does not draw it yet, for a frame now
  // and then. (But one with see-through corners would show the ground in them.)
  const bare = () => { if (picture.dataset.ground === "clear") picture.removeAttribute("data-ground") }
  const place = picture.parentElement
  const box = picture.getClientRects()[0]
  if (!box || box.bottom <= 0 || box.top >= window.innerHeight || prefersReducedMotion() || picture.closest("[data-drawer-motion]")) { bare(); return }
  const wait = Math.max(0, nextPrintAt - performance.now())
  nextPrintAt = performance.now() + wait + PRINT_STEP_MS
  const from = place.getClientRects()[0]
  const slip = document.createElement("i")
  slip.className = "pa-slip"
  slip.setAttribute("aria-hidden", "true")
  // (The strip of a page map is placed already, and can stand somewhere else than at its beginning.)
  const isPlaced = getComputedStyle(place).position !== "static"
  slip.style.cssText = `left:${(box.left - from.left + place.scrollLeft).toFixed(2)}px;top:${(box.top - from.top).toFixed(2)}px;width:${box.width.toFixed(2)}px;height:${box.height.toFixed(2)}px;border-radius:${getComputedStyle(picture).borderRadius}`
  if (!isPlaced) place.style.position = "relative"
  place.append(slip)
  slip.animate([{ transform: "scaleY(1)" }, { transform: "scaleY(0)" }], { delay: wait + 34, duration: PRINT_MS, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "both" }).finished.then(() => {
    slip.remove()
    if (!isPlaced) place.style.removeProperty("position")
    bare()
  }, () => {})
}

// A picture takes its room before it has loaded (media-sizes.js), so nothing
// under it moves when it comes.
function reserveMediaRoom(drawer) {
  drawer.querySelectorAll("img, video").forEach((item) => {
    const address = item.getAttribute("src") || item.querySelector("source")?.getAttribute("src") || ""
    const size = mediaSizes.get(address.startsWith(base) ? address.slice(base.length) : address)
    if (!size) return
    if (!item.style.aspectRatio) item.style.aspectRatio = `auto ${size[0]} / ${size[1]}`
    // A picture that has all but the shape its row asks for is fitted into it: cut to it, a
    // level map lost a quarter of its first and its last row of squares.
    else if (item.matches(".pa-figure > img")) {
      const [w, h = 1] = item.style.aspectRatio.split("/").map(Number)
      const off = Math.abs((size[0] / size[1]) / (w / h) - 1)
      if (off > 0.001 && off < 0.05) item.style.objectFit = "fill"
    }
    if (!item.matches(".pa-figure > img, .page-map-plate")) return
    item.dataset.ground = SEE_THROUGH.test(address.startsWith(base) ? address.slice(base.length) : address) ? "clear" : ""
    item.addEventListener("load", () => printPicture(item), { once: true })
  })
}

// The article as an element, complete but not on the page. Nothing in it needs
// a layout yet, so it is made while the preview is open and idle, and the
// click that opens it only has to put it in.
function buildProjectDetailDrawer(card, project) {
  const drawer = document.createElement("section")
  drawer.className = "project-detail-drawer"
  drawer.id = `project-detail-drawer-${String(card.dataset.index || project.path.slice(1)).replace(/[^a-z0-9_-]+/gi, "-")}`
  drawer.dataset.drawerState = "closed"
  drawer.setAttribute("aria-label", `${project.pageTitle} project details`)
  // A project may give its drawer a surface of its own (OFF SCREEN: the
  // poster's grey) in place of the paper tinted with the lead's colour.
  if (project.drawerSurface) drawer.style.setProperty("--project-detail-surface", project.drawerSurface)
  // A project with its own type system sets its article in it too.
  if (project.typeSystem) drawer.dataset.typeSystem = project.typeSystem
  drawer.innerHTML = `<div class="project-detail-drawer-inner">${projectArticleMarkup(project, projectPages[project.path], projectArticleTools)}</div>`
  // Games, videos and prototypes wait until the reader is at them
  // (wakeProjectDetailFrames); a browser's own lazy loading starts them two
  // screens ahead, which is the moment the article opens.
  drawer.querySelectorAll("iframe[src]").forEach((frame) => {
    frame.dataset.src = frame.getAttribute("src")
    frame.removeAttribute("src")
  })
  // A tap opens a picture through a listener on the document
  // (project-lightbox.js). Safari on a phone or tablet makes a click of a tap
  // only where something below the body listens for one.
  drawer.querySelectorAll("img:not([data-lightbox-disabled])").forEach((picture) => picture.addEventListener("click", () => {}))
  drawer.querySelectorAll(".pa-watch").forEach((cover) => cover.addEventListener("click", () => playProjectDetailFilm(cover)))
  reserveMediaRoom(drawer)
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
    // (Sent for a second time, by a tap on a film's cover: what was waited for is not coming.)
    frame.stopWaiting?.()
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
    frame.stopWaiting = () => { window.clearTimeout(timer); frame.removeEventListener("load", wait) }
    frame.style.visibility = "hidden"
    frame.addEventListener("load", wait)
    timer = window.setTimeout(show, 12000)
  }
  frame.src = frame.dataset.src
  delete frame.dataset.src
}

// The cover of a film on a touch screen (project-article.js, watch). The project's own film starts
// with the tap. A player of another site that has not come yet is sent for at once and asked to
// start: Android lets it, an iPhone wants a second tap, on the player's own button.
function playProjectDetailFilm(cover) {
  cover.dataset.pressed = ""
  cover.inert = true // (A key or a screen reader would press it again, and the player would load anew.)
  const video = cover.parentElement.querySelector("video")
  if (video) {
    video.controls = true
    video.play().catch(() => {})
    return
  }
  const frame = cover.parentElement.querySelector("iframe")
  // On an iPhone it would not start by itself: a player that is on its way already is left alone.
  if (!frame.dataset.src && typeof GestureEvent !== "undefined") return
  const address = new URL(frame.dataset.src || frame.src)
  address.searchParams.set("autoplay", "1")
  address.searchParams.set("playsinline", "1")
  frame.dataset.src = address.href
  startProjectDetailFrame(frame, true)
  // Whoever waits for the reader to stand still has this one no longer on the list.
  if (siteState.projectDetailDrawer) wakeProjectDetailFrames(siteState.projectDetailDrawer)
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
    // (Not a borrowed face: it is made into dots as it loads, and needs its place on the page for that.)
    askForPictures(draft.drawer, { most: 2, which: 'img[loading="lazy"]:not(.pa-cast img)' })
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
  state.pictures = askForPictures(article)
  const last = () => {
    state.pictures?.next()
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
    state.pictures?.next()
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
  if (existing) closeProjectDetailDrawer({ immediate: true })

  const row = card.closest(".project-row")
  if (!row) return
  // Where everything on screen is painted now, the bar's fold included: the
  // motion starts from here.
  const scene = captureDrawerScene(card), overAbout = card.hasAttribute(PROJECT_PREVIEW_ABOUT_SEAM_ATTRIBUTE)
  // (A bar still on its way home, carryBarHome, goes on with its article, from where it is seen now.)
  card.__homeward?.forEach((motion) => motion?.cancel())
  card.__homeward = null
  const heldPast = projectPreviewLeadHeld(card)
  scene.inside = projectBarMoment(card)
  // A preview folded by the scroll hands the drawer its unfolded geometry:
  // the lead's open height and copy insets are measured from it below.
  holdProjectBarStill(card)
  releaseProjectPreviewLead()
  // The article's bar is this preview, moved: plan it while it rests.
  projectBarPlan(card, { measure: !isStackedProjectBar() })
  const previewCopyStyle = getComputedStyle(card.querySelector(".project-preview-copy"))
  for (const side of ["top", "right", "bottom", "left"]) {
    card.style.setProperty(`--project-detail-copy-${side}`, previewCopyStyle.getPropertyValue(`padding-${side}`))
  }
  const openHeight = Math.max(1, card.getClientRects()[0].height)
  // And what it is the height for. (With reduced motion the header is small before the first update, and the column wider:
  // that took the new one for the old, and the bar stayed 45 px too short.)
  card.__detailHeaderRestWidth = window.innerWidth
  card.__detailHeaderRestTall = window.innerHeight
  card.__detailHeaderRestColumn = projectBarColumn(card)
  const travel = openHeight - projectBarCompactHeight(openHeight)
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
        if (activeProjectDetailDrawer() !== state) return
        requestProjectDetailHeaderUpdate()
        // The rows after the article go with its end, and their rules are as long as
        // where they are asks for. (On the way in and out its motion has them.)
        if (drawer.dataset.drawerState === "settled") measureMovedRows()
      })
    })
    : null

  const rule = document.createElement("div")
  rule.className = "project-detail-invert-rule"
  rule.setAttribute("aria-hidden", "true")
  rule.hidden = true
  document.body.appendChild(rule)
  const drawerState = { element: drawer, card, row, stickyTail, resizeObserver, rule, sections, overAbout, motion: null, rest: null }
  siteState.projectDetailDrawer = drawerState
  card.setAttribute("data-project-detail-open", "true")
  card.setAttribute("aria-controls", drawer.id)
  card.setAttribute("aria-expanded", "true")
  card.setAttribute("aria-description", "Closes the article")
  wipeTapHint(card)

  // The old drawer was removed synchronously above. Rebase the preserved
  // catalogue anchor before the new drawer's first paint so its insertion
  // cannot expose one frame at the old scroll position (the visible "jump"
  // when switching cards).
  if (switchAnchor) restoreProjectDetailSwitchAnchor(switchAnchor)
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
    if (document.documentElement.dataset.projectPreviewTransition && performance.now() - waitingSince < 2400) {
      window.setTimeout(look, 30)
    } else run()
  }
  look()
}

function handleProjectPreviewKeydown(event) {
  if (event.key !== "Escape") return
  const waiting = siteState.projectPreviewScrollCard || siteState.projectPreviewTransitionIntent?.expanded
  cancelProjectPreviewScrollMotion()
  siteState.projectPreviewTransitionIntent = null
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

// The cards come up as an article goes back, up to 100 px while a button is down. One that had left the pointer
// when it was let go was not chosen: the click went to what held them both, as one beside, and closed the bar too.
function cardPressedOnItsWay({ target, detail }) {
  const card = siteState.projectPressed
  return detail > 0 && card?.isConnected && target?.contains?.(card) && !card.classList.contains("is-project-preview") &&
    activeProjectDetailDrawer()?.element.dataset.drawerState === "closing" ? card : null
}

// Two presses in one place are one choice (as beside an opened picture, project-lightbox.js). By the second the page is on
// its way, and another card lay there, or the paper between two: that card opened instead, or everything closed.
function isSecondPress({ detail, clientX, clientY }, card) {
  if (!(detail > 0)) return false
  const now = performance.now(), first = siteState.projectChosen
  if (first && now - first.at < 500 && Math.hypot(clientX - first.x, clientY - first.y) < 40) return first.card !== card
  siteState.projectChosen = card ? { card, x: clientX, y: clientY, at: now } : null
  return false
}

function handleRouteLinkClick(event) {
  const link = event.target?.closest?.("a[href]") || cardPressedOnItsWay(event)
  if (isSecondPress(event, link?.closest("[data-project-card]") || null)) {
    event.preventDefault()
    event.stopPropagation()
    return
  }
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
  // The last choice counts: what was to follow a bar on its way out does not any more.
  siteState.projectChoiceToken += 1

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
      towards: leaving.card === projectCard ? null : projectCard,
      afterClose: (article, taken) => leaving.card === projectCard
        ? openProjectDetailDrawer(projectCard, target)
        : requestProjectPreviewExpansion(projectCard, taken),
    })
    return
  }
  if (projectCard && document.documentElement.hasAttribute("data-project-preview-transition")) {
    event.preventDefault()
    event.stopPropagation()
    // A category waits for this bar: it was chosen last, and may not hold this card.
    if (siteState.catalogFilterPhase === "retracting") return
    const exiting = document.documentElement.dataset.projectPreviewTransition === "exiting"
    const { card: waiting, stay } = siteState.projectPreviewTransitionIntent || {}
    const sameIntent = waiting === projectCard
    const wantsDetail = sameIntent || (activeProjectPreview() === projectCard && !exiting)
    // While a bar leaves, the page goes to the card chosen; to another one it turns
    // round at once, not when it has been to the first. (The glide drops what was
    // waiting, so it comes before the new choice is put down.)
    if (exiting && !sameIntent) {
      smoothScrollProjectPreviewCardToCenter(projectCard, flushProjectPreviewTransitionIntent, {
        atLeast: Math.max(0, siteState.projectPreviewLeavesUntil - performance.now()),
      })
    }
    scheduleProjectPreviewTransitionIntent(projectCard, true, wantsDetail ? target : null)
    if (sameIntent && stay) siteState.projectPreviewTransitionIntent.stay = true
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
// Only once there is a mouse or a trackpad: under a finger it stood where the last
// tap had been. And whatever lies in the top layer has a backdrop as large as the
// window, which makes Safari cut the page off above its own bar, seen or not.
function installParagraphHoverCaret() {
  window.__RED_MOUSE__?.when(mountParagraphHoverCaret)
}

function mountParagraphHoverCaret() {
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
    // (A tablet with a trackpad: a finger has no caret, nor has the mouse that its tap leaves behind.)
    if (event.pointerType === "touch" || window.__RED_MOUSE__?.isLeftBehind?.(event)) {
      leave()
      return
    }
    pointerX = event.clientX
    pointerY = event.clientY
    update(pointerX, pointerY)
    if (caret.getAttribute("data-mode") === "cursor") rest()
  }, { passive: true })
  document.addEventListener("pointerdown", (event) => { if (event.pointerType === "touch") leave() }, { passive: true })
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
  const leaving = activeProjectDetailDrawer()
  if (leaving?.element.dataset.drawerState !== "closing") return
  leaving.back = 0
  leaving.taken = true
}
// A finger that clicks on a trackpad sends a pixel or two of wheel with it.
// That is no scroll: it dropped the glide the click had just started, and the
// bar opened wherever the page happened to be (Red, 2026-12-22). A wheel takes
// the page over once it has gone this far since the page began to move.
const WHEEL_TAKEOVER_PX = 24
// One that was running as a card was chosen runs out: the page is not taken by that, only let go.
function wheelRuns() {
  return performance.now() - siteState.projectWheeledAt < 120
}
function interruptProjectScrollByWheel(event) {
  const runs = wheelRuns(), leaving = activeProjectDetailDrawer()
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1
  siteState.projectWheeledAt = performance.now()
  if (leaving?.coasts && leaving.element.dataset.drawerState === "closing") {
    if (runs) {
      siteState.projectScrollWheel += Math.abs(event.deltaY) * unit
      if (siteState.projectScrollWheel >= WHEEL_TAKEOVER_PX) leaving.back = 0
      return
    }
    leaving.coasts = false
    siteState.projectScrollWheel = 0
  }
  if (!siteState.projectPreviewScrollFinish && !document.documentElement.dataset.projectPreviewAnchor && leaving?.element.dataset.drawerState !== "closing") return
  siteState.projectScrollWheel += Math.abs(event.deltaY) * unit
  if (siteState.projectScrollWheel >= WHEEL_TAKEOVER_PX) interruptProjectProgrammaticScroll()
}
// Back in view after the tab was hidden, what was on its way there is there.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return
  document.querySelectorAll("[data-project-bar-still]").forEach((card) => card.removeAttribute("data-project-bar-still"))
  siteState.projectPreviewScrollFinish?.()
  activeProjectPreview()?.__projectBarMotion?.settle()
  siteState.projectPreviewExitGhosts.forEach((ghost) => ghost.__projectBarMotion?.settle())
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
window.addEventListener("wheel", interruptProjectScrollByWheel, { passive: true })
// Not on touchstart: a tap is a choice, not a scroll, and what it chooses is
// only known with its click. Nor for a tap that trembles.
const FINGER_TAKEOVER_PX = 8
let touchedAt = null
window.addEventListener("touchstart", ({ touches }) => { touchedAt = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null }, { passive: true })
window.addEventListener("touchmove", ({ touches }) => {
  if (touchedAt && touches.length === 1 && Math.hypot(touches[0].clientX - touchedAt.x, touches[0].clientY - touchedAt.y) < FINGER_TAKEOVER_PX) return
  interruptProjectProgrammaticScroll()
}, { passive: true })
// Focus is shown for the keyboard (styles.css, data-pointer-focus): a card that
// was clicked has none to show until the keyboard moves on.
document.addEventListener("pointerdown", (event) => {
  const card = siteState.projectPressed = event.target?.closest?.("[data-project-card]")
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
