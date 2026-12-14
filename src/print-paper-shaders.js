// GLSL ES 3.00 shaders for the print mockup. Everything that varies across a
// page is attached to the page's material coordinates, never to the screen,
// so nothing on the paper can crawl when the page moves.
import { LIFT_START, LIFT_FULL } from "./print-paper-model.js"

const common = `#version 300 es
precision highp float;
precision highp int;
`

export const surfaceVertex = `${common}
in vec3 aPosition;
in vec3 aNormal;
in vec2 aUV;
uniform mat4 uViewProjection;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vUV;
void main() {
  vWorld = aPosition;
  vNormal = aNormal;
  vUV = aUV;
  gl_Position = uViewProjection * vec4(aPosition, 1.0);
}`

// Soft shadow of the turning leaf. The leaf is splatted into a coverage and
// height mask along the light; the mask's mip chain is the blur. A receiver
// estimates the occluder height at a coarse level, then reads coverage at the
// level whose footprint matches the penumbra, so the shadow is sharp where
// the paper nearly touches and widens as the leaf rises.
// Coverage counts only the part of the leaf that is lifted off the paper it
// lies on; the part still lying flat is shadowed by the book's own static
// shadow (floorFragment). So the leaf's shadow grows from nothing as it lifts
// and fades to nothing as it lands, instead of switching at either end.
// No depth comparison, so no acne or flicker on curved paper.
const shadowMask = `
uniform sampler2D uMask;
uniform vec3 uLight;
uniform vec2 uMaskMin, uMaskSize;
uniform float uMaskOn, uMaskTexel, uMaskZ, uPenumbra, uShadowStrength;
float leafShadow(vec3 p) {
  if (uMaskOn < 0.5) return 0.0;
  vec2 q = p.xy - uLight.xy / uLight.z * p.z;
  vec2 uv = (q - uMaskMin) / uMaskSize;
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return 0.0;
  // A coarse blocker estimate keeps the penumbra smooth across the shadow
  // instead of tracing which part of the leaf happens to project here.
  vec2 blocker = textureLod(uMask, uv, 5.0).rg;
  if (blocker.r < 0.003) return 0.0;
  float gap = max(blocker.g / blocker.r * uMaskZ - p.z, 0.0);
  float radius = gap * uPenumbra + 0.005;
  float lod = clamp(log2(radius / uMaskTexel), 0.5, 6.0);
  float coverage = textureLod(uMask, uv, lod).r;
  return coverage * uShadowStrength * smoothstep(0.0, 0.02, gap) * (0.72 + 0.28 * exp(-gap));
}`

const color = `
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
vec3 toSRGB(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
// Highlights roll off instead of clipping; everything below stays exact so a
// flat page at rest shows the artwork's own values.
vec3 shoulder(vec3 c) { vec3 knee = vec3(0.94); return mix(c, knee + 0.06 * tanh((c - knee) / 0.06), step(knee, c)); }
const float PI = 3.14159265;
`

export const paperFragment = `${common}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uFace, uReverse, uFiber;
uniform vec2 uFaceCrop, uFaceFit, uReverseCrop, uReverseFit, uFiberScale;
uniform float uFlipU, uNormalSign, uAspect;
uniform vec3 uTint, uEye;
uniform float uGrain, uRoughness, uInkGloss, uShowThrough, uInkBlack, uInkSaturation, uFormation, uToner;
uniform float uKey, uAmbient, uSpecular, uExposure, uSpineShade, uReceive, uTransmit, uSoftness, uInset;
// Rough and absorbent stocks: the sheet's specks (R) and pits (G), and how
// far ink spreads into it. All 0 on other stocks.
uniform sampler2D uMarks;
uniform float uFlecks, uPits, uSpread;
// 1 on red PET film printed with one metallic silver (stock.film; see filmShade).
uniform float uFilm;
// A see-through sheet (stock.seeThrough: rice paper) over the page it lies on;
// uRest is the height of that page (10, above everything: lying on it), and
// uUnder (left, right of the spine) 1 where a page lies under the sheet, 0
// where it lies on the bare table.
uniform float uSeeThrough, uRest;
uniform vec2 uUnder;
// A thin sheet's waves (stock.cockle: newsprint off a laser's fuser).
uniform float uCockle;
${shadowMask}
${color}
// Distance to an edge in pixels, from how fast the coordinate changes on screen.
float pixelsTo(float distance, float coordinate) {
  return distance / max(length(vec2(dFdx(coordinate), dFdy(coordinate))), 1e-6);
}
// Artwork lookup in page coordinates. Exports whose proportions differ from
// the paper are fitted, never stretched; the margin is unprinted paper.
vec4 artwork(sampler2D image, vec2 uv, vec2 crop, vec2 fit) {
  vec2 p = (uv - 0.5) / fit + 0.5;
  vec2 edge = fwidth(p) * 0.75 + 1e-5;
  vec2 inside2 = smoothstep(-edge, edge, p) * (1.0 - smoothstep(1.0 - edge, 1.0 + edge, p));
  float inside = inside2.x * inside2.y;
  // A small negative LOD bias: a page drawn a little smaller than its image
  // would otherwise blend in a third of the next, half-size mip and go soft.
  vec3 c = texture(image, vec2(crop.x + clamp(p.x, 0.0, 1.0) * crop.y, 1.0 - clamp(p.y, 0.0, 1.0)), -0.35).rgb;
  return vec4(mix(vec3(1.0), c, inside), inside);
}
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// GGX lobe of a light (without Fresnel), as the paper's below.
float ggx(vec3 n, vec3 l, vec3 v, float a2) {
  vec3 h = normalize(l + v);
  float nh = max(dot(n, h), 0.0), nv = max(dot(n, v), 1e-3), nl = max(dot(n, l), 0.0);
  float d = a2 / (PI * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
  return d * nl * 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2) + 1e-4);
}
// Film pages are flat previews, bare film red to silver grey: the green
// channel is the silver's coverage (make_film_pages.py writes it so).
const float FILM_G = 20.0 / 255.0, SILVER_G = 198.0 / 255.0;
float silverOf(vec3 c) { return clamp((c.g - FILM_G) / (SILVER_G - FILM_G), 0.0, 1.0); }
// Red PET film with one UV metallic silver (OFF SCREEN's film version).
//   - The silver printed on top is a satin metal: it mirrors the room, a bright
//     ceiling and softbox above and a dim horizon, broadly, and the key light.
//   - Where there is no silver the film's own surface is glass-smooth plastic
//     (PET, n 1.64: 6 % at normal incidence), a sharp glint and a faint sheen.
//   - Through it (uTint: one pass), the other half of the French-folded sheet,
//     print side out, so its silver faces away and reads as a mirror behind
//     the film (reverse printing, the way a metallic ink is made to look like
//     a mirror), mirrored left to right; under that, the rest of the book,
//     deeper red with every film.
//   - Lit from behind (a leaf in the air), the film glows red and the silver
//     stands dark in it.
// The studio a metal mirrors: a dim room, brighter towards the ceiling, and
// the key's softbox, a broad bright patch towards the light (narrower for a
// smoother metal). Seen from above, a flat silver sheet takes a soft gradient
// across the page from it; a curving leaf sweeps the patch over itself.
float studio(vec3 r, float spread, float valley) {
  float ceiling = 0.07 + 0.2 * smoothstep(-0.2, 1.0, r.z);
  return (ceiling + 0.85 * pow(max(dot(r, uLight), 0.0), spread)) * valley;
}
vec4 filmShade(vec3 art, vec2 uv, vec3 n, float s, float coverage) {
  float silver = silverOf(art);
  float under = uShowThrough > 0.0005 ? silverOf(artwork(uReverse, vec2(1.0 - uv.x, uv.y), uReverseCrop, uReverseFit).rgb) : 0.0;
  vec3 T = uTint, T2 = T * T;
  vec3 v = normalize(uEye - vWorld), l = uLight, r = reflect(-v, n);
  float shadow = uReceive > 0.5 ? leafShadow(vWorld) : 0.0;
  float valley = 1.0 - uSpineShade * 0.42 * exp(-s / 0.05);
  float lit = uAmbient * (0.62 + 0.38 * n.z) * valley + uKey * max(dot(n, l), 0.0) * (1.0 - shadow);
  vec3 dn1 = dFdx(n), dn2 = dFdy(n);
  float wide = min(2.0 * (dot(dn1, dn1) + dot(dn2, dn2)), 0.18) + uSoftness * 0.02;
  float key = uKey * uSpecular * (1.0 - shadow);
  float nv = max(dot(n, v), 1e-3), hv = max(dot(normalize(l + v), v), 0.0);
  // The metal: aluminium flakes in a cured resin, about 63 % reflective; a
  // little of the light scatters off the flakes' edges.
  vec3 metal = vec3(0.62, 0.63, 0.66);
  vec3 metalF = metal + (1.0 - metal) * pow(1.0 - hv, 5.0);
  float satin = 0.0105 + wide;                      // roughness about 0.32
  vec3 top = metalF * (studio(r, 5.0, valley) + ggx(n, l, v, satin) * key) + 0.07 * lit;
  // The bare film's surface: a sharp glint and the room, faintly.
  float glass = clamp(0.0001 + wide, 0.0006, 1.0);
  float filmF = 0.059 + 0.941 * pow(1.0 - hv, 5.0);
  vec3 sheen = vec3(min(filmF * ggx(n, l, v, glass) * key, 2.0) + (0.059 + 0.941 * pow(1.0 - nv, 5.0)) * studio(r, 40.0, valley) * 0.5);
  // Under the film: the mirror of the other ply's silver, or the book below.
  float mirror = clamp(0.0012 + wide, 0.0012, 1.0); // roughness about 0.19
  vec3 behindMirror = T2 * (metalF * (studio(r, 14.0, valley) + ggx(n, l, v, mirror) * key) + 0.05 * lit);
  vec3 behindBook = T2 * T2 * 0.5 * lit;
  vec3 through = T2 * mix(behindBook, behindMirror, under);
  // A leaf lit from behind glows red through the film.
  float back = uTransmit > 0.0005 ? max(-dot(n, l), 0.0) : 0.0;
  through += back * uKey * T * (1.0 - under) * 1.4;
  vec3 c = mix(sheen + through, top, silver);
  c = shoulder(c * uExposure);
  return vec4(toSRGB(c) * coverage, coverage);
}
void main() {
  // Analytic edge coverage (the canvas has no MSAA): about one pixel of fade
  // inside the fore-edge (s = 1) and the head and foot (v = 0, 1). Never at
  // the spine (s = 0), where the page runs on into the binding and a fade
  // would open a seam in the gutter. uInset moves the fade inwards on a stack
  // whose top leaf still lies over it, so the two edges never add up.
  float coverage = clamp(pixelsTo(1.0 - vUV.x, vUV.x) - uInset, 0.0, 1.0)
                 * clamp(pixelsTo(min(vUV.y, 1.0 - vUV.y), vUV.y) - uInset, 0.0, 1.0);
  vec3 n = normalize(vNormal) * uNormalSign;
  float s = vUV.x;
  vec2 uv = vec2(uFlipU > 0.5 ? 1.0 - s : s, vUV.y);
  vec3 art = artwork(uFace, uv, uFaceCrop, uFaceFit).rgb;
  if (uFilm > 0.5) { outColor = filmShade(art, uv, n, s, coverage); return; }
  // Ink sinking into an absorbent sheet spreads, so tints print darker (dot
  // gain). The spread itself, about a tenth of a millimetre, is under a texel.
  art = 1.0 - min(vec3(1.0), (1.0 - art) * (1.0 + uSpread * 0.5 * art));
  // Ink coverage from the printed value: unprinted paper is 0.
  float ink = clamp((1.0 - luma(art)) * 1.04, 0.0, 1.0);
  // Fused toner lies on the sheet as a film, and what makes it gloss is how
  // much toner is down, not how dark the print looks: a solid of any toner (a
  // yellow too) covers the paper, and a rich black, four toners deep, is the
  // thickest film. With uToner 0 (ink in the paper) film is exactly ink.
  float cover = clamp((1.0 - min(min(art.r, art.g), art.b)) * 1.1, 0.0, 1.0);
  float pile = clamp((3.0 - art.r - art.g - art.b) / 3.0, 0.0, 1.0);
  float film = mix(ink, cover * (0.7 + 0.3 * pile), uToner);
  // Paper fibre: mipmapped unit normals in RGB, formation in A. The averaged
  // normal shortens where fibres are too fine to resolve; that lost length is
  // returned as roughness (Toksvig), so grain never sparkles at a distance.
  vec4 fibre = texture(uFiber, vec2(vUV.x, vUV.y * uAspect) * uFiberScale);
  // Look-through: thin places in a cloudy formation pass more light and more
  // of the reverse print, dense flocs and strands less. Exactly 1 on stocks
  // with an even formation (uFormation 0).
  float cloud = 1.0 + uFormation * (0.5 - fibre.a) * 1.6;
  vec3 printed = toLinear(art);
  printed = mix(vec3(luma(printed)), printed, uInkSaturation);
  printed = uInkBlack + (1.0 - uInkBlack) * printed;
  // The deepest pits of a rough sheet lie out of the ink's reach (uMarks G):
  // there a solid shows bare paper. Its specks (uMarks R) darken the sheet
  // wherever nothing covers them (below).
  vec4 marks = texture(uMarks, vec2(vUV.x, vUV.y * uAspect) * uFiberScale);
  float reach = 1.0 - uPits * marks.g;
  printed = mix(vec3(1.0), printed, reach);
  ink *= reach; film *= reach;
  float reverseInk = 0.0;
  if (uShowThrough > 0.0005 || uTransmit > 0.0005) {
    vec3 reverse = toLinear(artwork(uReverse, vec2(1.0 - uv.x, uv.y), uReverseCrop, uReverseFit).rgb);
    reverseInk = 1.0 - luma(reverse);
  }
  printed *= 1.0 - uShowThrough * cloud * reverseInk * (1.0 - 0.7 * ink);
  vec3 albedo = printed * uTint;
  albedo *= 1.0 - uFlecks * marks.r * (1.0 - ink) * vec3(0.8, 0.84, 0.92);

  vec3 fn = fibre.rgb * 2.0 - 1.0;
  float fl = max(length(fn), 1e-3);
  // Fused toner flows into the fibre and levels it: under a toner film the
  // sheen is a smooth satin, not the sheet's tooth (which, at the mirror
  // angle, read as canvas or a hammered sheet over every dark area). Exactly
  // 1 with uToner 0, so ink-in-paper stocks are unchanged.
  float level = 1.0 - 0.85 * uToner * film;
  float g = uGrain * (1.0 - 0.65 * film) * level;
  albedo *= 1.0 + (fibre.a - 0.5) * uGrain * 0.08 * (1.0 - film);
  vec3 dp1 = dFdx(vWorld), dp2 = dFdy(vWorld);
  vec2 duv1 = dFdx(vUV), duv2 = dFdy(vUV);
  vec3 dp2perp = cross(dp2, n), dp1perp = cross(n, dp1);
  vec3 t = dp2perp * duv1.x + dp1perp * duv2.x;
  vec3 b = dp2perp * duv1.y + dp1perp * duv2.y;
  float frameScale = inversesqrt(max(max(dot(t, t), dot(b, b)), 1e-20));
  // Cockle: a thin sheet off a laser's fuser, or wetted by ink, waves gently,
  // three to five centimetres from crest to crest. Attached to the page.
  vec2 q = vec2(vUV.x, vUV.y * uAspect) * 20.0;
  vec2 wave = vec2(sin(q.x * 1.3 + 1.6 * sin(q.y * 0.7)) + 0.5 * sin(q.x * 2.3 - q.y * 1.1),
                   sin(q.y * 1.1 + 1.4 * sin(q.x * 0.8)) + 0.5 * sin(q.y * 2.1 + q.x * 0.9));
  vec3 detail = normalize(vec3(fn.xy / fl * g * 0.9 + uCockle * 0.06 * wave, 1.0));
  vec3 np = normalize(mat3(t * frameScale, b * frameScale, n) * detail);
  if (dot(np, n) < 0.2) np = n;

  vec3 v = normalize(uEye - vWorld);
  vec3 l = uLight;
  float ndl = dot(np, l);
  float shadow = uReceive > 0.5 ? leafShadow(vWorld) : 0.0;
  // The binding valley sees less of the room.
  float valley = 1.0 - uSpineShade * 0.42 * exp(-s / 0.05);
  float hemisphere = 0.62 + 0.38 * np.z;
  vec3 diffuse = albedo * (uAmbient * hemisphere * valley + uKey * max(ndl, 0.0) * (1.0 - shadow));
  // Light through a thin leaf lit from behind, carrying the reverse print.
  float behind = max(-dot(n, l), 0.0);
  diffuse += uTransmit * cloud * behind * uKey * uTint * (1.0 - 0.85 * reverseInk) * (1.0 - 0.6 * ink);

  // Broad GGX lobe: a softbox on paper, not a point light on plastic.
  // What the formation still leaves under the film is a soft gloss mottle,
  // millimetres across, in the gloss rather than in the relief.
  float rough = clamp(uRoughness - uInkGloss * film * 0.32 + uToner * film * (fibre.a - 0.5) * 0.22, 0.12, 1.0);
  float a2 = rough * rough; a2 *= a2;
  a2 += uGrain * uGrain * 0.81 * (1.0 - fl) / fl * level;
  vec3 dn1 = dFdx(n), dn2 = dFdy(n);
  a2 += min(2.0 * (dot(dn1, dn1) + dot(dn2, dn2)), 0.18);
  a2 = clamp(a2 + uSoftness * 0.02, 0.002, 1.0);
  vec3 h = normalize(l + v);
  float nh = max(dot(np, h), 0.0), nv = max(dot(np, v), 1e-3), nl = max(ndl, 0.0);
  float d = a2 / (PI * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
  float vis = 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2) + 1e-4);
  float f0 = 0.035 + 0.03 * uInkGloss * film;
  float fresnel = f0 + (1.0 - f0) * pow(1.0 - max(dot(h, v), 0.0), 5.0);
  float spec = min(d * vis * fresnel * nl * uKey * uSpecular * (1.0 - shadow), 0.4);

  vec3 c = shoulder((diffuse + spec) * uExposure);
  if (uSeeThrough > 0.0005) {
    // A see-through sheet (rice paper) shows the page it lies on, drawn just
    // before it: the light crosses the sheet twice, so that page comes back at
    // uSeeThrough of its brightness, less where either face of the sheet is
    // printed (ink stops the light) and where its fibre lies dense, more in its
    // thin places. Lifted off that page the light spreads out before it comes
    // back, so within a few millimetres the page fades into an even glow. On
    // their own the thin places are darker and the strands whiter; over a
    // light page the two nearly cancel, so the sheet's own share is pushed
    // past that, most for the strands, to keep them and its clouds in sight.
    float pass = clamp(uSeeThrough * cloud * (1.0 - ink) * (1.0 - reverseInk), 0.0, 0.95);
    float touch = exp(-max(vWorld.z - uRest, 0.0) / 0.008) * (vWorld.x < 0.0 ? uUnder.x : uUnder.y);
    // What comes back through the sheet without a page to show: lifted off
    // it, that page's light spread into a glow; on the bare table (whatever
    // lies behind the canvas is not the table), a light table's.
    vec3 own = toSRGB(c * (1.0 + 1.3 * max(1.0 - cloud, 0.0) - 0.6 * max(cloud - 1.0, 0.0))) + pass * (1.0 - touch) * 0.85 * uExposure;
    float keep = pass * touch;
    // Premultiplied: alpha is what the sheet hides of the page under it.
    outColor = vec4(min(own, vec3(1.0 - keep)) * coverage, (1.0 - keep) * coverage);
    return;
  }
  // Premultiplied, drawn with ONE, ONE_MINUS_SRC_ALPHA over the table.
  outColor = vec4(toSRGB(c) * coverage, coverage);
}`

// Fore-edge, head and foot of a stack: one ruled line per leaf, faded to its
// average once lines get closer than a pixel.
export const edgeFragment = `${common}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
out vec4 outColor;
uniform vec3 uTint;
uniform float uLeaves, uKey, uAmbient, uExposure;
${shadowMask}
${color}
void main() {
  vec3 n = normalize(vNormal);
  float f = vUV.y * uLeaves;
  float w = fwidth(f);
  float lines = mix(0.5 + 0.5 * cos(6.2831853 * f), 0.5, smoothstep(0.3, 0.7, w));
  vec3 albedo = uTint * (0.8 + 0.1 * lines) * (0.9 + 0.1 * vUV.y);
  float shadow = leafShadow(vWorld);
  vec3 c = albedo * (uAmbient * (0.62 + 0.38 * n.z) + uKey * max(dot(n, uLight), 0.0) * (1.0 - shadow));
  outColor = vec4(toSRGB(shoulder(c * uExposure)), 1.0);
}`

// Transparent table: only shadows are drawn, so the page background shows
// through. Premultiplied alpha.
// The book's static shadow is two blocks that meet at the spine, the left
// and the right page. Their soft boxes sum exactly to one box across the
// spread, so an open book has no seam; each block has a weight (uSides), so a
// side that gains or loses its only leaf (the cover, the last leaf) fades its
// shadow in as the leaf lands and out as it lifts. A block's spine edge is an
// outer edge (with the contact rim) only while the other side is empty.
export const floorFragment = `${common}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
out vec4 outColor;
uniform vec2 uSides;
uniform float uBookHeight, uSoftness, uAspect;
// A folded book (bookLayout's fold): the pages folded behind the page, whose
// curl reaches uCurl.y left of the spine (weight uCurl.x). The curl stands
// clear of the table, so no contact line runs along it, and its block of
// shadow stays in under the paper: its soft edge would show as a grey band
// beside the roll and square off its rounded ends. What shows is the drop
// below the foot, continuing the page's.
uniform vec2 uCurl;
${shadowMask}
float box(vec2 p, vec4 r, float blur) {
  vec2 lo = smoothstep(vec2(r.x, r.z) - blur, vec2(r.x, r.z) + blur, p);
  vec2 hi = 1.0 - smoothstep(vec2(r.y, r.w) - blur, vec2(r.y, r.w) + blur, p);
  return lo.x * hi.x * lo.y * hi.y;
}
void main() {
  vec2 p = vWorld.xy;
  float h = uAspect * 0.5;
  vec4 left = vec4(-1.0, 0.0, -h, h), right = vec4(0.0, 1.0, -h, h);
  vec2 away = -uLight.xy / uLight.z * (uBookHeight + 0.02);
  float blur = mix(0.02, 0.07, uSoftness);
  vec4 curl = vec4(-0.6 * uCurl.y, 0.0, -h, h);
  float leftSide = max(uSides.x, uCurl.x);
  float drop = (max(uSides.x * box(p - away, left, blur), uCurl.x * box(p - away, curl, blur)) + uSides.y * box(p - away, right, blur)) * 0.2;
  // Beside a curl the page's own contact line does not stop dead at the
  // spine: the paper lifts into the fold, so it fades in from there.
  float lifts = mix(1.0, smoothstep(0.0, 0.05, p.x), uCurl.x * (1.0 - uSides.x));
  float rim = (uSides.x * box(p, left + vec4(-0.003, 0.003 * (1.0 - uSides.y), -0.003, 0.003), 0.006)
             + uSides.y * lifts * box(p, right + vec4(-0.003 * (1.0 - leftSide), 0.003, -0.003, 0.003), 0.006)) * 0.32;
  float a = max(max(drop, rim), leafShadow(vec3(p, 0.0)) * 0.85);
  outColor = vec4(vec3(0.11, 0.1, 0.085) * a, a);
}`

// Light-space splat of the turning leaf into the shadow mask: R is how far
// the leaf is lifted off the paper it would lie on (0 lying flat, 1 clear of
// it), G the height weighted by it, so G / R is the lifted part's height.
export const maskVertex = `${common}
in vec3 aPosition;
uniform vec3 uLight;
uniform vec2 uMaskMin, uMaskSize;
uniform float uMaskZ, uRest;
out float vHeight;
out float vLift;
void main() {
  vec2 q = aPosition.xy - uLight.xy / uLight.z * aPosition.z;
  vHeight = aPosition.z / uMaskZ;
  vLift = aPosition.z - uRest;
  gl_Position = vec4((q - uMaskMin) / uMaskSize * 2.0 - 1.0, 0.0, 1.0);
}`

export const maskFragment = `${common}
in float vHeight;
in float vLift;
out vec4 outColor;
void main() {
  float lifted = smoothstep(${LIFT_START.toFixed(4)}, ${LIFT_FULL.toFixed(4)}, vLift);
  outColor = vec4(lifted, clamp(vHeight, 0.0, 1.0) * lifted, 0.0, 1.0);
}`
