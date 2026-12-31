// Draws the OFF SCREEN poster on its way to the brochure (print-fold-play.js says what is
// where): six sheets of red film with one metallic silver, one key light from the upper left
// and the room round them. What keeps the light from where, and so every shadow, is in
// print-fold-light.js. Nothing is random: the same frame is the same picture.
import { COLUMNS, PLY, ROWS, clamp, mix, sheetIndices, smooth } from "./print-fold-model.js"
import { softBox, studioLight } from "./print-paper-model.js"
import { floorFragment, surfaceVertex } from "./print-paper-shaders.js"
import { prepareShaders } from "./print-gl-prepare.js"
import { stapleFragment, stapleMesh, stapleVertex, steel } from "./print-staples.js"
import { COLOR, FoldLight, HEAD, lightPrograms, lighting, sheetOver } from "./print-fold-light.js"

const VERTEX = `${HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aS;
uniform mat4 uVP; uniform int uSelf;
out vec3 vP; out vec3 vN; out vec2 vS; centroid out vec2 vPrint; centroid out vec3 vOther, vAlong; flat out vec3 vSide;
${sheetOver}
vec3 mine(int c) { return texelFetch(uNet, ivec2(c * 2, uSelf * ${ROWS + 1} + gl_VertexID / ${COLUMNS + 1}), 0).xyz; }
void main() {
  vP = aP; vN = vSide = aN; vS = vPrint = aS; over(aP, aN); gl_Position = uVP * vec4(vP, 1.0);
  // of a folded one: to the same place on its other half, and the way across it, from its left cut edge on
  int c = gl_VertexID % ${COLUMNS + 1}; vOther = mine(${COLUMNS} - c) - aP; vAlong = mine(min(c + 1, ${COLUMNS})) - mine(max(c - 1, 0));
}`
// A staple: as thick as one can see while it is in the air, put in its place, leaning with the paper it lies on.
const WIRE = `${HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aS;
uniform mat4 uVP; uniform vec3 uAt; uniform vec2 uLean; uniform float uFat;
out vec3 vP; out vec3 vN; out vec2 vS;
vec3 lean(vec3 p) { return vec3(p.x * uLean.x + p.z * uLean.y, p.y, p.z * uLean.x - p.x * uLean.y); }
void main() { vN = lean(aN); vP = lean(aP) + vN * uFat + uAt; vS = aS; gl_Position = uVP * vec4(vP, 1.0); }`

// Red PET film printed with one metallic silver, the recipe of the site's own mockup
// (print-paper-shaders.js, filmShade; stock redPetSilver). The pages are the silver alone:
// how much of it lies there (assets/print-fold). Added here, because this film is also seen
// from low angles and from behind: a long light and a lit wall at the back of the room, the
// film's unprinted side (the silver is then a mirror behind red glass), and one open sheet
// over the light page, which is brighter than two plies in a book.
const FILM = `
uniform float uClosed, uAirborne, uAmbient, uKey; uniform vec3 uPass, uCentre, uEye;
float ggx(vec3 n, vec3 l, vec3 v, float a2) {
  vec3 h = normalize(l + v); float nh = max(dot(n, h), 0.0), nv = max(dot(n, v), 1e-3), nl = max(dot(n, l), 0.0);
  float d = a2 / (3.14159265 * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
  return d * nl * 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2) + 1e-4);
}
const vec3 BACK = vec3(0.12, 0.80, 0.588), WALL = vec3(-0.225, 0.935, -0.273), LEFT = vec3(-0.87, 0.12, 0.478), RIGHT = vec3(0.90, 0.15, 0.409), METAL = vec3(0.62, 0.63, 0.66);
float lobe(vec3 r, vec3 l, float spread) { return pow(max(dot(r, l), 0.0), spread); }
// A light much too bright for the picture comes near the most there may be, without a rim there.
float soft(float x, float most) { return x / (1.0 + x / most); }
float ceiling(vec3 r) { return 0.07 + 0.2 * smoothstep(-0.2, 1.0, r.z); }
vec3 studio(vec3 r, float spread, vec3 key, vec3 room) {
  return (ceiling(r) + 0.5 * lobe(r, uLight, spread) * key + 0.42 * lobe(r, BACK, spread * 1.6) + 0.6 * lobe(r, WALL, spread * 1.5) + 0.36 * (lobe(r, LEFT, spread * 1.3) + lobe(r, RIGHT, spread * 1.3))) * room;
}
// key, room: how much of the soft box and of the room is seen from here, for each colour. What is
// hidden is not mirrored either, nor does it glow through from behind.
// under: the silver one sees through the film, on the other half; plies: how much of that half there is.
vec3 filmShade(float silver, float under, float plies, vec3 n, bool front, vec3 key, vec3 room) {
  vec3 T = uPass, T2 = T * T, v = normalize(uEye - vP), l = uLight;
  // No sheet is truly flat. Bent by a hair, it is never lit all at once: a light goes over it as
  // a band. In the air it turns quickly, and is bent more: there the band is narrow.
  vec3 b = normalize(n + mix(0.075, 0.36, uAirborne) * (vP - uCentre)), r = reflect(-v, b);
  vec3 lit = uAmbient * (0.62 + 0.38 * n.z) * room + uKey * max(dot(n, l), 0.0) * key; float k = uKey * 2.5;
  vec3 d1 = dFdx(n), d2 = dFdy(n); float wide = min(2.0 * (dot(d1, d1) + dot(d2, d2)), 0.18);
  float nv = max(dot(n, v), 1e-3), hv = max(dot(normalize(l + v), v), 0.0);
  vec3 metalF = METAL + (1.0 - METAL) * pow(1.0 - hv, 5.0);
  vec3 top = metalF * (studio(r, 5.0, key, room) + 0.3 * soft(ggx(b, l, v, 0.007 + wide) * k, 2.0) * key) + 0.07 * lit;
  float filmF = 0.059 + 0.941 * pow(1.0 - hv, 5.0);
  vec3 sheen = (soft(filmF * ggx(b, l, v, 0.0016 + wide) * k, mix(0.2, 0.08, uAirborne)) * key + (0.059 + 0.941 * pow(1.0 - nv, 5.0)) * studio(r, 40.0, key, room) * 0.3);
  vec3 mirror = metalF * (studio(r, 14.0, key, room) + 0.3 * soft(ggx(b, l, v, 0.004 + wide) * k, 1.6) * key) + 0.05 * lit;
  vec3 open = vec3(0.36) * lit, book = T2 * T2 * 0.5 * lit;
  // (Behind a closed leaf's film silver may shine a little brighter than the bare film round it, or the
  // words on the other side flare up as the cover comes down. Up to there nothing is taken off: darker
  // than the film they would stand out as well.)
  vec3 shines = T2 * mirror; shines -= 0.75 * uClosed * max(shines - 1.3 * book, 0.0);
  vec3 through = T2 * mix(mix(open, book, plies), shines, under);
  through += max(-dot(n, l), 0.0) * uKey * T * (1.0 - under) * (1.0 - 0.6 * plies) * 0.6 * key * room;
  top = 1.0 - exp(-1.5 * top); // the highlight rolls off long before it is white: it stays a metal
  return front ? mix(sheen + through, top, silver) : sheen + mix(through, T2 * mirror, silver);
}
// The closed brochure as that mockup draws it, lying still (filmShade there, without a leaf
// in the air): it takes the brochure over from here, so the last picture has to be its own.
// s: how far from the spine. uSpine: 1 where it shades the binding (not folded, on a phone).
uniform float uSpine;
float box(vec3 r, float spread, float valley) { return (ceiling(r) + 0.85 * lobe(r, uLight, spread)) * valley; }
vec3 bookShade(float silver, float under, vec3 n, float s) {
  vec3 T2 = uPass * uPass, v = normalize(uEye - vP), l = uLight, r = reflect(-v, n);
  float valley = 1.0 - uSpine * 0.42 * exp(-s / 0.05), lit = uAmbient * (0.62 + 0.38 * n.z) * valley + uKey * max(dot(n, l), 0.0);
  vec3 d1 = dFdx(n), d2 = dFdy(n); float wide = min(2.0 * (dot(d1, d1) + dot(d2, d2)), 0.18) + 0.012, k = uKey * 2.5;
  float nv = max(dot(n, v), 1e-3), hv = max(dot(normalize(l + v), v), 0.0);
  vec3 metalF = METAL + (1.0 - METAL) * pow(1.0 - hv, 5.0);
  vec3 top = metalF * (box(r, 5.0, valley) + ggx(n, l, v, 0.0105 + wide) * k) + 0.07 * lit;
  float filmF = 0.059 + 0.941 * pow(1.0 - hv, 5.0);
  vec3 sheen = vec3(min(filmF * ggx(n, l, v, clamp(0.0001 + wide, 0.0006, 1.0)) * k, 2.0) + (0.059 + 0.941 * pow(1.0 - nv, 5.0)) * box(r, 40.0, valley) * 0.5);
  vec3 mirror = T2 * (metalF * (box(r, 14.0, valley) + ggx(n, l, v, clamp(0.0012 + wide, 0.0012, 1.0)) * k) + 0.05 * lit);
  return mix(sheen + T2 * mix(T2 * T2 * 0.5 * lit, mirror, under), top, silver);
}
`
const sheet = (light) => `${HEAD}
in vec3 vP; in vec3 vN; in vec2 vS; centroid in vec2 vPrint; centroid in vec3 vOther, vAlong; flat in vec3 vSide; out vec4 o;
uniform sampler2D uL, uR; uniform float uLive, uThick, uTight;
${COLOR}${lighting}${FILM}
// The film's own edge: how much of it one pixel shows. Only that is seen which faces the eye: at the
// foot and along the cut edge, not at the head behind them. (uThick: how many pixels it is thick, seen
// from the side; way, up: across the sheet and up it; rims: how far a place is from the one and the other.)
vec2 rims() { return vec2(1.0 - abs(vS.x), 2.0 * min(vS.y, 1.0 - vS.y)); }
vec2 faces(vec3 way, vec3 up) { vec3 v = normalize(uEye - vP); return max(vec2(dot(way, v) * sign(vS.x), dot(up, v) * sign(vS.y - 0.5)), 0.0); }
float edge(vec3 way, vec3 up) {
  vec2 in_ = rims(), d = in_ / max(fwidth(in_), 1e-6), a = clamp(min(d + 0.5, uThick * faces(way, up)) - max(d - 0.5, 0.0), 0.0, 1.0);
  return max(a.x, a.y);
}
// Into a folded leaf one looks through a slit between its two edges (n: from this half to the other;
// one: how much of the paper lies in a pixel, inwards from the one edge and from the other). How many
// pixels high it is there, and how many the edge under it is.
vec2 slit(vec3 n, vec3 way, vec3 up, vec2 one) {
  vec3 v = normalize(uEye - vP); vec2 to = faces(way, up), in_ = rims(), sees = max(dot(vOther, n), 0.0) * to / max(dot(n, v), 0.08) + 1e-6;
  // of the two sides that are open to the eye the one it looks in by
  return in_.y / sees.y < in_.x / sees.x ? vec2(sees.y / one.y, uThick * to.y) : vec2(sees.x / one.x, uThick * to.x);
}
// The place on a folded leaf's other half that is met on the way 'to' from here (n: as above): across
// and up the print, and how far off that half is.
vec3 beyond(vec3 to, vec3 n, vec3 way, vec3 up) {
  float gap = max(dot(vOther, n), 0.0); vec3 e = to * (gap / max(dot(to, n), 0.12)) - vOther; float x = -(vS.x + dot(e, way));
  return vec3(x * vS.x > 0.0 ? 0.0 : x, vS.y + 0.5 * dot(e, up), gap); // no further than the fold
}
// How much of it is on that half, and not past its cut edge, its head or its foot: a line so wide.
float onHalf(vec2 at, vec2 wide) { vec4 x = part(vec4((1.0 - abs(at.x)) / wide.x, 2.0 * at.y / wide.y, 2.0 * (1.0 - at.y) / wide.y, 0.0)); return x.x * x.y * x.z; }
// The light inside a folded leaf. The soft box comes in past the edges of the half that is over it, and
// through its film where no silver is; the room from beside, the less the deeper it is in, and through
// the film as well. (As long as it is still closing it has the shadow of that half from the tiles.)
vec4 inside(vec4 light, vec3 n, vec3 way, vec3 up) {
  vec3 at = beyond(uLight, n, way, up), deep = vec3(rims().x, 2.0 * vS.y, 2.0 * (1.0 - vS.y)); float gap = at.z, back = 0.05 + 0.95 * pow(1.0 - max(dot(n, uLight), 0.0), 5.0);
  vec2 pass = uSun.zw * (1.0 - back) * (1.0 - back) * clear(uSelf, clamp(at.xy, vec2(-1.0, 0.0), vec2(1.0)), clamp(log2(gap * 22.0 + 1e-4), 0.0, 8.0)), film = uSun.zw * 0.85 * (1.0 - textureLod(uSilver, vec3(0.5, 0.5, float(uSelf)), 8.0).r);
  vec3 sees = 0.5 - 0.5 * deep / sqrt(deep * deep + gap * gap + 1e-9); float open = min(sees.x + sees.y + sees.z, 1.0);
  return vec4(light.xy * (uClosed < 1.0 ? vec2(1.0) : mix(vec2(1.0), pass, onHalf(at.xy, vec2(0.27 * gap + 1e-4)))), open + (1.0 - open) * film * roomHere(vS, false, 1.0));
}
float art(float s, float v, vec2 g1, vec2 g2) {
  return s < 0.0 ? textureGrad(uL, vec2(clamp(1.0 + s, 0.0005, 0.9995), 1.0 - v), g1, g2).r : textureGrad(uR, vec2(clamp(s, 0.0005, 0.9995), 1.0 - v), g1, g2).r;
}
// The closed brochure is read as the live book reads its pages (print-paper-shaders.js, seenAs): type
// must not turn crisp in the frame in which that takes over.
float seen(vec2 p, vec2 dx, vec2 dy) {
  vec2 texels = vec2(textureSize(uL, 0)); float scale = sqrt(max(dot(dx * texels, dx * texels), dot(dy * texels, dy * texels))), reach = clamp(2.0 * scale - 1.0, 0.0, 1.0), rim = mix(0.35, 0.2, clamp(2.0 * scale - 2.4, 0.0, 1.0)) * reach, c = 0.0, dark = 1.0, light = 0.0;
  vec2 to = vec2(0.125, 0.375) * reach;
  for (int i = 0; i < 4; i++) { vec2 q = p + dx * to.x + dy * to.y; float one = art(q.x, q.y, dx * 0.65, dy * 0.65); c += one; dark = min(dark, one); light = max(light, one); to = vec2(-to.y, to.x); }
  return clamp(c * 0.25 * (1.0 + rim) - art(p.x, p.y, dx * 2.0, dy * 2.0) * rim, dark, light);
}
void main() {
  // (In the middle of a closed fold the one side's normal turns into the other's, and between them it
  // points anywhere: now and then into a light, a row of bright dots along the page.)
  bool front = gl_FrontFacing; vec3 own = dot(vN, vN) < 0.5 ? vSide : vN, n = normalize(own) * (front ? 1.0 : -1.0);
  // And the print goes round it with the page one looks at: a hair of the other page's, less than a
  // pixel wide, would be a dotted line. (vPrint: read within the paper also where it covers a pixel only
  // in part; beside it lies the other page.)
  vec2 at = vS; if (uClosed > 0.99 && abs(vPrint.x) < 0.004) at = vec2((vPrint.x < 0.0) == (dot(own, uEye - vP) > 0.0) ? -abs(vPrint.x) : abs(vPrint.x), vPrint.y);
  if (uClosed > 0.99 && dot(n, uEye - vP) < 0.0) n = -n; // round the fold (print-fold-model.js, leafSheet)
  vec2 dx = dFdx(vS), dy = dFdy(vS), g1 = dx * 0.8, g2 = dy * 0.8, one = max(vec2(length(vec2(dx.x, dy.x)), 2.0 * length(vec2(dx.y, dy.y))), 1e-6);
  vec3 out_ = normalize(own), way = normalize(vAlong - out_ * dot(vAlong, out_) + 1e-9), up = cross(out_, way);
  float silver = art(at.x, at.y, g1, g2), behind = 0.0, plies = uClosed, thin = 0.0; vec2 mouth = vec2(0.0);
  if (uClosed > 0.0 && front) {
    // Through the film one sees the other half, as far behind this one as it is: its print moves
    // against the print here, and past its edges there is one film less.
    vec3 to = beyond(normalize(vP - uEye), -out_, way, up); plies *= onHalf(to.xy, 1.5 * one + 1e-4);
    behind = art(clamp(to.x, -1.0, 1.0), clamp(to.y, 0.0, 1.0), 3.0 * vec2(-g1.x, g1.y), 3.0 * vec2(-g2.x, g2.y)) * plies;
  } else if (uClosed > 0.0) {
    // Inside, through a slit a few pixels high, one sees how much silver there is, but no print; and one
    // of a pixel or two is not to be told from the edges beside it (thin): both together are one colour,
    // or line and slit would weave where the pack moves.
    mouth = slit(n, way, up, one); float shut = smoothstep(0.5, 0.9, uClosed), far = mix(1.0, 40.0, shut * (1.0 - smoothstep(5.0, 16.0, mouth.x)));
    silver = art(vS.x, vS.y, g1 * far, g2 * far); plies *= 0.5; thin = shut * (1.0 - smoothstep(1.3, 2.9, mouth.x));
  }
  if (uLive > 0.0 && front) silver = mix(silver, seen(at, dx, dy), uLive);
  // What looks out at the foot and at the spine of a pack is less than a pixel of each page. Bright,
  // those lines would weave with every pixel the pack moves: they stay as red as what is between them.
  if (uTight > 0.0) silver *= 1.0 - uTight * (1.0 - smoothstep(0.006, 0.014, min(2.0 * min(vS.y, 1.0 - vS.y), 1.0 - abs(vS.x))));
  vec3 c = vec3(0.0);
  if (uLive < 1.0) {
    // Red, and the rest of the light: under another sheet of film only red is left.
    vec4 light = ${light}; float sky = roomHere(vS, front, 1.0).x; vec3 edges = uPass * uPass * (0.34 + 0.54 * sky + 0.4 * (front ? light.x : sky)); // (the lower half's too: not by what falls between the two)
    float within = front ? 0.0 : smoothstep(0.6, 0.98, uClosed); if (within > 0.0) light = mix(light, inside(light, n, way, up), within);
    c = filmShade(silver, behind, plies, n, front, shaded(light.xy).xyy, shaded(light.zw).xyy);
    c *= 1.0 - 0.5 * within; // what the inside mirrors is the inside of the other half, not the ceiling
    // At the spine of a pack one sees a hair of each leaf, right under the edge of the one above it: little light gets there.
    c *= 1.0 - 0.4 * uTight * (1.0 - smoothstep(0.006, 0.03, 1.0 - abs(vS.x)));
    // What light runs about in the film comes out at its edges: they are brighter than its face.
    if (uThick > 0.0) c = mix(c, edges, mix(edge(way, up), mouth.y / (mouth.x + mouth.y + 0.25), thin));
  }
  if (uLive > 0.0 && front) c = mix(c, bookShade(silver, art(-vS.x, vS.y, vec2(-g1.x, g1.y), vec2(-g2.x, g2.y)), n, 1.0 - abs(vS.x)), uLive);
  o = vec4(srgb(shoulder(c)), 1.0);
}`
// A sheet that nothing stands over in the key light has a program of its own, a shorter one; so
// has the poster while it is whole.
const SHEET = sheet("vec4(keyLight(vAt, uKeyFrom, uSelf, piece(vS.x, uClosed)), roomHere(vS, front, uClosed))")
const BARE = sheet("uBits.w == 1 ? poster(vS, n) : vec4(1.0, 1.0, roomHere(vS, front, uClosed))")
// The closed brochure's shadow is the mockup's own, by its own program; uShare: how much of it.
const FLOOR = `${floorFragment.replace("void main()", "void floorShadow()")}
uniform float uShare;
void main() { floorShadow(); outColor *= uShare; }`
const STEEL = `${HEAD}
in vec3 vP; in vec3 vN; in vec2 vS; out vec4 o; uniform float uAir, uLit; uniform vec3 uEye, uLight;
${COLOR}${steel}
void main() {
  vec3 n = normalize(vN), v = normalize(uEye - vP);
  vec3 c = mix(steelShade(n, v, uLight, uLit), steelInAir(n), uAir);
  o = vec4(srgb(shoulder(c)), 1.0);
}`

// One track: a strip from leg to leg of a staple, with the two dashed hairlines on its edges,
// each one CSS pixel wide. Every dash is darkest at its lower end, so that even standing
// still it is going down. Rushing by, dashes run together, as they do for the eye (uDash.w:
// how much of a period they move in one frame). vU.x: from leg to leg, vU.y: up the track.
const TRACKV = `${HEAD}
uniform mat4 uVP; uniform vec3 uQ[4]; uniform vec2 uEnds; out vec2 vU;
void main() { vU = vec2(gl_VertexID % 2, gl_VertexID < 2 ? uEnds.x : uEnds.y); gl_Position = uVP * vec4(uQ[gl_VertexID], 1.0); }`
const TRACKF = `${HEAD}
in vec2 vU; uniform vec4 uDash; uniform float uWide; out vec4 o;
void main() {
  vec2 px = vec2(length(vec2(dFdx(vU.x), dFdy(vU.x))), length(vec2(dFdx(vU.y), dFdy(vU.y)))) + 1e-7;
  float f = mod(vU.y + uDash.z, uDash.x), leg = uDash.y, edge = min(vU.x, 1.0 - vU.x) / px.x;
  float dash = clamp(f / px.y + 0.5, 0.0, 1.0) * clamp((leg - f) / px.y + 0.5, 0.0, 1.0) * mix(1.0, 0.3, f / leg);
  float blur = max(smoothstep(0.3, 0.8, uDash.w), smoothstep(0.35, 0.8, px.y / uDash.x));
  float a = 0.85 * clamp(uWide - edge + 0.5, 0.0, 1.0) * mix(dash, 0.65 * leg / uDash.x, blur);
  o = vec4(vec3(0.0, 17.0, 34.0) / 255.0 * a, a);
}`

// The longest first: where few can be compiled at a time, those are the ones to wait for.
const { table, boxes, whole, ...others } = lightPrograms
const PROGRAMS = { table, boxes, whole, sheet: [VERTEX, SHEET], bare: [VERTEX, BARE], floor: [surfaceVertex, FLOOR], ...others, steel: [WIRE, STEEL], track: [TRACKV, TRACKF] }
// The compiler gets them while the page is still at rest (print-gl-prepare.js), and with them
// the one the live book draws its staples with.
const PLACES = ["aPosition", "aNormal", "aUV"] // of the mockup's own vertex shader; ours say it themselves
let prepared = null
export const prepareFold = () => (prepared ||= prepareShaders([...Object.values(PROGRAMS), [stapleVertex, stapleFragment]], PLACES))

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
// The mockup's studio as it opens (print-mockup.js, defaults).
const STUDIO = studioLight({ light: -0.52, lightElevation: 55 }, [1, 1, 1]), SOFT = 0.6, L = STUDIO.direction
const GROUND = 218 / 255 // the page's own grey
const FINEST = 0.6 // the film's edge is drawn as thick as it is (PLY), but at least so many pixels: the finest line that holds still
const SHEET_BYTES = (COLUMNS + 1) * (ROWS + 1) * 32

// The same view on a canvas that goes on to the right of it. share: how much of that the view takes.
function widened(camera, share) {
  const vp = new Float32Array(camera.vp)
  for (let c = 0; c < 16; c += 4) vp[c] = vp[c] * share + vp[c + 3] * (share - 1)
  return { ...camera, vp }
}

export class FoldRenderer {
  // tint: one pass through the film, as sRGB.
  constructor(canvas, { tint }) {
    this.canvas = canvas; this.pass = tint.map(lin); this.pages = []
    const gl = this.gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true })
    if (!gl) throw new Error("WebGL2 is unavailable")
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no float targets")
    gl.getExtension("OES_texture_float_linear")
    this.aniso = gl.getExtension("EXT_texture_filter_anisotropic")
    this.parallel = gl.getExtension("KHR_parallel_shader_compile")
    this.none = gl.createVertexArray()
    this.idx = this.buffer(gl.ELEMENT_ARRAY_BUFFER, sheetIndices()); this.count = COLUMNS * ROWS * 6
    this.sent = [] // which make of each sheet lies in its buffer
    this.vbo = Array.from({ length: 6 }, () => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, SHEET_BYTES, gl.DYNAMIC_DRAW); return b })
    const st = stapleMesh(); this.stVbo = this.buffer(gl.ARRAY_BUFFER, st.v); this.stIdx = this.buffer(gl.ELEMENT_ARRAY_BUFFER, st.idx); this.stCount = st.idx.length
    const plane = (T, z) => this.buffer(gl.ARRAY_BUFFER, new Float32Array([-T, -T, z, 0, 0, 1, 0, 0, T, -T, z, 0, 0, 1, 1, 0, -T, T, z, 0, 0, 1, 0, 1, T, T, z, 0, 0, 1, 1, 1]))
    this.flVbo = plane(3, 0); this.flIdx = this.buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 1, 3, 2]))
    this.samples = gl.getParameter(gl.SAMPLES)
    this.light = new FoldLight(gl, { direction: L, ambient: STUDIO.ambient, pass: this.pass, ground: GROUND })
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL)
  }
  buffer(kind, data) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b }
  program(...sources) {
    const gl = this.gl, p = gl.createProgram(), shaders = [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map((kind, i) => { const h = gl.createShader(kind); gl.shaderSource(h, sources[i]); gl.compileShader(h); gl.attachShader(p, h); return h })
    PLACES.forEach((name, i) => gl.bindAttribLocation(p, i, name))
    gl.linkProgram(p)
    return { p, shaders }
  }
  // Its programs, once they are prepared (prepareFold): till then there is enough to do with its pages. They are
  // only started here: to ask how they are doing waits for the compiler (compiled). (The card may have been lost
  // since: then all of it begins anew, print-fold.js.)
  begin() { if (!this.gl.isContextLost()) this.starting = Object.entries(PROGRAMS).map(([name, sources]) => [name, this.program(...sources)]) }
  // Whether they can be used; asked now and then until it is so.
  compiled() {
    if (!this.starting) return true
    const gl = this.gl
    if (this.parallel && !gl.isContextLost() && !this.starting.every(([, { p }]) => gl.getProgramParameter(p, this.parallel.COMPLETION_STATUS_KHR))) return false
    for (const [name, { p, shaders }] of this.starting) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(shaders.map((h) => gl.getShaderInfoLog(h)).find(Boolean) || gl.getProgramInfoLog(p) || "context lost")
      const u = {}; shaders.forEach((h) => gl.deleteShader(h))
      for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace("[0]", "")] = gl.getUniformLocation(p, a.name) }
      this[name] = { p, u }; if (name !== "floor") this.light.adopt(this[name])
    }
    this.starting = null
    return true
  }
  // Metal builds a program's pipeline when it is first drawn with: up to 200 ms the first time a
  // machine meets it, in the middle of the scroll. So each is drawn with once while the page
  // stands still, one triangle of no size, on a scrap that is made as the canvas is; and the next
  // one only when the card is done with it (fence: false, the caller gives it the time instead: in
  // WebKit the fence itself waits). True as long as some are left.
  prime(fence = true) {
    const gl = this.gl; if (gl.isContextLost()) return false
    if (this.built) { if (fence && gl.getSyncParameter(this.built, gl.SYNC_STATUS) !== gl.SIGNALED) return true; gl.deleteSync(this.built); this.built = null }
    if (!this.toPrime) { this.toPrime = Object.keys(PROGRAMS); this.built = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return true } // the first picture comes first
    const name = this.toPrime.shift()
    if (!name) { if (this.scrap) { gl.deleteFramebuffer(this.scrap.fb); this.scrap.parts.forEach((b) => gl.deleteRenderbuffer(b)); this.scrap = null } return false }
    if (!this.scrap) {
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      const parts = [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH24_STENCIL8, gl.DEPTH_STENCIL_ATTACHMENT]].map(([format, at]) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, format, 4, 4); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, b); return b })
      this.scrap = { fb, parts }
    }
    const blends = ["floor", "track", "table", "whole"].includes(name)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scrap.fb); gl.viewport(0, 0, 4, 4); gl.useProgram(this[name].p); this.light.lend(); gl[blends ? "enable" : "disable"](gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    if (name === "track") { gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 3); gl.bindVertexArray(null) }
    else if (!this.light.prime(name)) { this.bind(...({ steel: [this.stVbo, this.stIdx], floor: [this.flVbo, this.flIdx] }[name] || [this.vbo[0], this.idx])); gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0) }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (fence) this.built = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return true
  }
  // Page k of twelve: a picture of its silver alone, one byte a point.
  page(k, picture) {
    const gl = this.gl, tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, picture); gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 16)
    this.pages[k] = tex
  }
  // ratio: device pixels of the canvas for one CSS pixel (the hairlines are one wide). from, across: it
  // may show a part of the picture only: where that begins, and how wide the whole is. It may also go on
  // past the picture's right edge: what lies there is seen as well.
  resize(width, height, ratio, from = 0, across = width) {
    this.ratio = ratio; this.from = from; this.across = across
    if (this.canvas.width !== width || this.canvas.height !== height) { this.canvas.width = width; this.canvas.height = height }
  }
  bind(vbo, idx) {
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx)
    for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 2, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o) }
  }
  // frame: what the play says (print-fold-play.js, at), rush: how far the dashes have moved
  // since the last one, land: view.land (what the closed brochure lies like in the mockup), rim:
  // how far under the top of the canvas a line one pixel high stays bare. The site draws the line
  // under its bar there, in the opposite of whatever lies below (styles.css,
  // project-detail-invert-rule): turquoise on red film.
  render(frame, { rush = 0, land = null, rim = null } = {}) {
    const gl = this.gl; if (gl.isContextLost()) return
    const { width: W, height: H } = this.canvas, { sheets, staples, live = 0 } = frame, shadows = live < 1
    const whole = Math.max(this.across, this.from + W), lens = whole > this.across ? widened(frame.camera, this.across / whole) : frame.camera, { vp } = lens
    // (A sheet that is still what it was is there already: print-fold-play.js, anew.)
    sheets.forEach((s, k) => { if (s.made !== undefined && this.sent[k] === s.made) return; this.sent[k] = s.made; gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo[k]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.v) })
    gl.disable(gl.CULL_FACE); this.light.lend(); if (shadows) this.light.see(frame, this, this.pages)

    gl.depthMask(true); gl.viewport(-this.from, 0, whole, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, W, rim === 0 ? H - Math.ceil(this.ratio) : H)
    // The closed brochure's shadow, as the mockup draws it, lies under everything.
    if (live > 0) { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.lying(lens, live, frame.pile); gl.disable(gl.BLEND) }
    gl.enable(gl.DEPTH_TEST)
    const begin = ({ p, u }) => { gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uLight, L); gl.uniform3fv(u.uEye, frame.eye); gl.uniform1f(u.uAmbient, STUDIO.ambient); gl.uniform1f(u.uKey, STUDIO.key); gl.uniform1f(u.uShade, frame.shade); gl.uniform1f(u.uLive, live); return u }

    // The film.
    const begun = new Set(), film = (program) => {
      const { p, u } = program; if (begun.has(program)) { gl.useProgram(p); return u }
      begun.add(program); begin(program); gl.uniform3fv(u.uPass, this.pass); gl.uniform1f(u.uSpine, land?.spine ?? 1); return u
    }
    for (const k of shadows ? this.light.nearest(frame.camera.eye) : [0, 1, 2, 3, 4, 5]) {
      const s = sheets[k], on = shadows ? this.light.on(k) : { self: k }, u = film(on.key || on.wires ? this.sheet : this.bare)
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.pages[k * 2]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.pages[k * 2 + 1])
      gl.uniform1f(u.uClosed, s.closed >= 1 ? 1 : Math.min(s.closed ?? 0, 0.99999)); // (as the light has it: closed is closed)
     
      gl.uniform1f(u.uThick, frame.whole ? 0 : Math.max(PLY * frame.camera.px * this.ratio, FINEST * (s.closed ?? 0))); gl.uniform1f(u.uTight, (s.tight ?? 0) * (1 - smooth((frame.camera.px * this.ratio * 1.25 * PLY - 1.2) / 1.8))); gl.uniform1f(u.uAirborne, s.air ?? 0); gl.uniform3fv(u.uCentre, s.centre || [0, 1, 2].map((i) => (s.box[i] + s.box[3 + i]) / 2))
      gl.uniform1i(u.uSelf, on.self); if (on.key || on.wires) { gl.uniform1i(u.uKeyFrom, on.key); gl.uniform1i(u.uWires, on.wires); gl.uniform1f(u.uTurn, on.turn) }
      this.bind(this.vbo[k], this.idx); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0)
    }

    // The staples and their tracks, over everything that is drawn, behind whatever is in front of them.
    if (staples.length) {
      const u = begin(this.steel); this.bind(this.stVbo, this.stIdx)
      // seen from afar the wire is thinner than a pixel: it is drawn as wide as one, or it falls into dots
      const { px } = frame.camera, thin = Math.max(0, 0.64 / (px * this.ratio) - 0.0035), fat = clamp(1.4 / px - 0.0035, 0, 0.0042)
      // While they are in the pile the cover, on its way over, comes between them and the light; those
      // that lie on a cover (print-fold-play.js, onBack) have as much of it as that has.
      const lit = (s) => (s.rides ? 0.2 + 0.8 * smooth((Math.sin(s.lean) * L[0] + Math.cos(s.lean) * L[2]) / 0.3) : 1 - 0.8 * this.light.shut)
      for (const s of staples) { gl.uniform1f(u.uLit, shadows ? mix(lit(s), 1, live) : 1); gl.uniform3f(u.uAt, s.x, s.y, s.z); gl.uniform2f(u.uLean, Math.cos(s.lean), Math.sin(s.lean)); gl.uniform1f(u.uAir, s.air); gl.uniform1f(u.uFat, mix(-0.003, Math.max(fat * s.air, thin), s.seen ?? 1)); gl.drawElements(gl.TRIANGLES, this.stCount, gl.UNSIGNED_SHORT, 0) }
    }
    if (shadows) this.light.table(this, vp, 1 - live)
    this.lines(frame.tracks, vp, rush)
    // (a point more on either side: the canvas need not lie on whole ones)
    if (rim > 0) { gl.scissor(0, H - Math.round(rim * this.ratio) - Math.ceil(this.ratio) - 1, W, Math.ceil(this.ratio) + 2); gl.clear(gl.COLOR_BUFFER_BIT) }
    gl.disable(gl.SCISSOR_TEST)
  }
  // The shadow of the brochure lying there, as the mockup draws it (print-paper-renderer.js,
  // "Table: shadows only"). Its spine lies at 0, ours at pile.spine. pile: print-fold-play.js.
  lying(camera, share, pile) {
    const gl = this.gl, { p, u } = this.floor, vp = new Float32Array(camera.vp)
    for (let r = 0; r < 4; r++) vp[12 + r] += pile.spine * vp[r]
    gl.useProgram(p); gl.uniformMatrix4fv(u.uViewProjection, false, vp); gl.uniform3fv(u.uLight, L)
    gl.uniform2f(u.uSides, pile.left, pile.right); gl.uniform2f(u.uBlock, pile.base, pile.rise); gl.uniform1f(u.uAspect, 2); gl.uniform1f(u.uSoftBox, softBox(SOFT))
    const key = STUDIO.key * L[2]; gl.uniform1f(u.uKeyShare, key / (key + STUDIO.ambient)); gl.uniform1f(u.uShare, share)
    this.bind(this.flVbo, this.flIdx); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0)
  }
  lines(list, vp, rush) {
    if (!list.length) return
    const gl = this.gl, { p, u } = this.track
    gl.useProgram(p); gl.bindVertexArray(this.none); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false)
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform1f(u.uWide, this.ratio)
    for (const { quad, ends, dash } of list) { gl.uniform3fv(u.uQ, quad); gl.uniform2fv(u.uEnds, ends); gl.uniform4f(u.uDash, dash.period, dash.on, dash.shift, Math.min(1, rush / dash.period)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
    gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true)
  }
  destroy() { this.gl.getExtension("WEBGL_lose_context")?.loseContext() }
}
