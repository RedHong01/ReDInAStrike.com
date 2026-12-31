// GLSL ES 3.00 shaders for the print mockup. Everything that varies across a
// page is attached to the page's material coordinates, never to the screen,
// so nothing on the paper can crawl when the page moves.
import { GUTTER, TABLE, KEY_RAYS, ROOM_RAYS, CAST_START, CAST_FULL, FAN_SHEETS } from "./print-paper-model.js"

// A book that is taken apart, or put together (print-loose-model.js), has up to ten sheets in
// the air. Counting rays for each of them on every other would be too much, and there is no
// need: they are flat or bent a little, and one sees at once what such a sheet keeps of the
// same soft box and of the same room. So each place asks every sheet over it. What a sheet
// stands in front of is a box, in shares of the light: from x to y across it, from z to w
// along it; and what two of them hide that lie one over the other, or one beside the other,
// is counted once (as in print-fold-light.js, for the six sheets of OFF SCREEN): each is asked
// what it shares with the two before it in the list. (Ten sheets at most, and a half that stands is four pieces.)
export const LOOSE_SHEETS = 14
const looseSheets = `
uniform int uLooseSheets; // how many of them lie over this place; 0: the book is bound
// Four vectors for each of them: print-loose-model.js, "how the light sees them".
uniform vec4 uLoosePlace[${LOOSE_SHEETS}], uLooseLies[${LOOSE_SHEETS}], uLooseSize[${LOOSE_SHEETS}], uLooseRest[${LOOSE_SHEETS}];
uniform float uLooseSoft; // the soft box
uniform float uLooseMuch; // how much all of this counts, on paper
float shareOf(vec4 b) { vec2 s = max(b.yw - b.xz, 0.0); return s.x * s.y; }
float sharedBy(vec4 a, vec4 b) { vec2 s = max(min(a.yw, b.yw) - max(a.xz, b.xz), 0.0); return s.x * s.y; }
// How high such a sheet is over the place q on it: it goes up over a slope, soft at both ends.
float looseHigh(vec2 q, vec4 lies, vec4 size, vec4 rest) {
  float a = dot(clamp(q, -size.zw, size.zw), size.xy), t = clamp(lies.z + a * rest.z, 0.0, 1.0), dip = 1.0 - min(abs(size.z + sign(rest.y) * q.x) / ${GUTTER.toFixed(4)}, 1.0);
  return lies.x + a * lies.y + rest.w * (t - 0.15915494 * sin(6.2831853 * t)) + rest.x * (1.0 - dip * dip * dip);
}
// How much of the key light (x) and of the room's (y) they keep from p, and how much of the
// first by sheets that are up in the air (z), where some of it comes through them. table: 1
// if p is on the table. There a sheet that lies throws less than half a shadow, and never a
// hard one, as the whole book does (floorFragment, PILE); on paper what only touches it
// throws none.
// (lies.z at -100: a piece of a half of the book that stands, as that is lifted to be folded (print-loose-model.js,
// standing): a plane, as steep as lies.y says. Of the light that comes in across it, it keeps what lies between its two
// ends, each of them as high up as it is, whichever is seen further round; what is under p does not count. At -200 a
// flat one that keeps the key light alone.)
vec3 looseKept(vec3 p, float table) {
  vec2 l = uLight.xy / uLight.z; vec4 keyWas = vec4(0.0), roomWas = vec4(0.0), keyThen = vec4(0.0), roomThen = vec4(0.0); vec3 kept = vec3(0.0); vec2 much = vec2(0.0), most = vec2(0.0);
  for (int i = 0; i < uLooseSheets; i++) {
    vec4 at = uLoosePlace[i], lies = uLooseLies[i], size = uLooseSize[i], rest = uLooseRest[i];
    vec2 d = p.xy - at.xy, side = vec2(-at.w, at.z), q = vec2(dot(d, at.zw), dot(d, side)), to = vec2(dot(l, at.zw), dot(l, side)), beyond = abs(q) - size.zw;
    // So far beside it nothing is left of its shadow.
    float near = 1.0 - smoothstep(0.8, 1.2, max(beyond.x, beyond.y)); if (near <= 0.0) continue;
    // Straight over it, and where the light comes from (it may be higher there).
    float over = looseHigh(q, lies, size, rest) - p.z; vec2 there = q + to * max(over, 0.0); float high = looseHigh(there, lies, size, rest) - p.z, tall = over;
    bool plane = lies.z < -50.0 && lies.z > -150.0; vec2 ups = vec2(high), out_ = vec2(-size.z, size.z) - q.x;
    if (plane) {
      float end = lies.y * size.x * size.z, meets = 1.0 - dot(to, size.xy) * lies.y; ups += vec2(-end, end) - dot(clamp(there, -size.zw, size.zw), size.xy) * lies.y;
      if (min(ups.x, ups.y) < 0.0 && max(ups.x, ups.y) > 0.0) { float at_ = mix(out_.x, out_.y, ups.x / (ups.x - ups.y)); if (ups.x < 0.0) { ups.x = 0.0; out_.x = at_; } else { ups.y = 0.0; out_.y = at_; } }
      float mean = 0.5 * (ups.x + ups.y), hit = (lies.x + dot(q, size.xy) * lies.y - p.z) / (abs(meets) < 0.0001 ? 0.0001 : meets);
      high = mix(mean, clamp(hit, min(ups.x, ups.y), max(ups.x, ups.y)), smoothstep(0.0, 0.3, abs(meets))); over = max(ups.x, ups.y); tall = mean;
    }
    float off = smoothstep(0.0, 0.08, high + p.z - lies.w), counts = near * abs(rest.y);
    float strong = counts * mix(smoothstep(${CAST_START.toFixed(4)}, ${CAST_FULL.toFixed(4)}, plane ? over : high), mix(0.42, 1.0, off), table), takes = lies.z < -150.0 ? 0.0 : counts * mix(smoothstep(0.0, ${CAST_FULL.toFixed(4)}, over), 1.0, table);
    float least = mix(0.0012, mix(0.03, 0.004, off), table), blur = max(uLooseSoft * high / uLight.z, least);
    vec2 k = q + to * high, lo = smoothstep(-size.zw - blur, -size.zw + blur, k), hi = smoothstep(size.zw - blur, size.zw + blur, k), e = -size.zw - q, f = size.zw - q; float up = max(tall, 0.002);
    vec4 key = vec4(hi.x, lo.x, hi.y, lo.y), room = 0.5 + 0.5 * vec4(e.x, f.x, e.y, f.y) / sqrt(vec4(e.x, f.x, e.y, f.y) * vec4(e.x, f.x, e.y, f.y) + up * up);
    if (plane) {
      vec2 soft = max(uLooseSoft * ups / uLight.z, least), s = smoothstep(-soft, soft, to.x * ups - out_), r = 0.5 + 0.5 * out_ / sqrt(out_ * out_ + max(ups, 0.002) * max(ups, 0.002));
      key.xy = vec2(min(s.x, s.y), max(s.x, s.y)); room.xy = vec2(min(r.x, r.y), max(r.x, r.y));
    }
    float more = strong * shareOf(key) - max(min(strong, much.x) * sharedBy(key, keyWas), min(strong, much.y) * sharedBy(key, keyThen));
    kept += vec3(more, takes * shareOf(room) - max(min(takes, most.x) * sharedBy(room, roomWas), min(takes, most.y) * sharedBy(room, roomThen)), more * off);
    keyThen = keyWas; roomThen = roomWas; keyWas = key; roomWas = room; much = vec2(strong, much.x); most = vec2(takes, most.x);
  }
  return clamp(kept, 0.0, 1.0) * vec3(1.0, 0.6, 1.0); // (paper gives back a part of what it takes of the room)
}
`

const common = `#version 300 es
precision highp float;
precision highp int;
`

export const surfaceVertex = `${common}
in vec3 aPosition;
in vec3 aNormal;
in vec2 aUV;
uniform mat4 uViewProjection;
// How far the foot of a pile's side stands out (stackEdges): the open sheets of a booklet stapled through the fold.
// And how much higher the pile is with the leaf that still lies on it, or lies there again.
uniform float uStair, uHigher;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vUV;
void main() {
  float up = min(aUV.y, 1.0);
  vWorld = aPosition; vWorld.x += uStair * aNormal.x * (1.0 - up); vWorld.z += uHigher * up;
  vNormal = aNormal;
  // (What begins under the page's edge goes on there as it is beside it: the steps, so many to a page width.)
  vUV = vec2(aUV.x, uStair > 0.0 ? up + (aUV.y - up) / uStair : up);
  gl_Position = uViewProjection * vec4(vWorld, 1.0);
}`

// A booklet stapled through the fold (print-paper-model.js, saddleLies): how high its pages lie at x, on the
// left and on the right. uPiles: the pile's height and where the arch ends, on either side. uSaddle: 1 for such a
// booklet, how far its open sheets reach out under the pages on the left and on the right, and how far under it
// the table lies.
const lying = `
uniform vec4 uLies[2], uPiles, uSaddle;
float saddle(float x) {
  bool left = x < 0.0; float s = abs(x); vec4 c = left ? uLies[0] : uLies[1];
  return (left ? uPiles.x : uPiles.z) + (s < (left ? uPiles.y : uPiles.w) ? s * (c.x + s * (c.y + s * (c.z + s * c.w))) : 0.0);
}`

// The shadow of the turning leaf. The mask holds, for every place, which share of
// the key light the leaf keeps from the page there (R) or from the table (A),
// which lies lower, and which share of the room's light (G); and how high up what
// keeps the key light is (B, as a share of R). See maskVertex.
// There is no depth comparison, so no bands crawl over curved paper, and an edge
// is as soft as the light makes it at that height, no softer.
const shadowMask = `
uniform sampler2D uMask;
uniform vec3 uLight;
uniform vec2 uMaskMin, uMaskSize;
uniform float uMaskOn, uMaskCells, uMaskSoft;
// uThrough: the share of the light that comes through the leaf, thin as it is.
// uRoom: how much of the room's light is missed left and right of the leaf; the
// rest comes back from the leaf itself.
uniform vec3 uThrough;
uniform vec2 uRoom;
// The mask, or a coarser copy of it (level), read between its texels as one
// smooth curve: a cubic B-spline, in four reads.
vec4 maskCurve(vec2 at, float level) {
  float cells = uMaskCells / exp2(level);
  vec2 st = at * cells - 0.5, i = floor(st), f = st - i, g = 1.0 - f;
  vec2 w0 = g * g * g / 6.0, w1 = (4.0 + f * f * (3.0 * f - 6.0)) / 6.0, w3 = f * f * f / 6.0;
  vec2 a = w0 + w1, b = 1.0 - a, p0 = (i - 0.5 + w1 / a) / cells, p1 = (i + 1.5 + w3 / b) / cells;
  return a.y * (a.x * textureLod(uMask, p0, level) + b.x * textureLod(uMask, vec2(p1.x, p0.y), level))
       + b.y * (a.x * textureLod(uMask, vec2(p0.x, p1.y), level) + b.x * textureLod(uMask, p1, level));
}
float maskFade(vec2 at) { vec2 f = smoothstep(0.0, 0.06, at) * smoothstep(0.0, 0.06, 1.0 - at); return f.x * f.y; }
// The share of the key light kept from here: from a page (x), from the table (y).
// High up its rays lie far apart, and each would show as a faint line in the soft
// edge: there the mask is read as much coarser as makes them one. least: no finer
// than this.
vec2 keptKey(vec2 p, float least) {
  vec2 at = (p - uMaskMin) / uMaskSize;
  float fade = maskFade(at);
  if (uMaskOn < 0.5 || fade <= 0.0) return vec2(0.0);
  vec4 near = textureLod(uMask, at, 4.0);
  if (near.r + near.a <= 0.0) return vec2(0.0);
  float high = near.b / max(near.r, near.a * 0.5), level = clamp(log2(max(high * uMaskSoft, 1.0)), least, 3.0), low = min(floor(level), 2.0);
  return mix(maskCurve(at, low).ra, maskCurve(at, low + 1.0).ra, level - low) * fade;
}
// The room's: soft everywhere, and its rays are few.
float keptRoom(vec2 p) {
  vec2 at = (p - uMaskMin) / uMaskSize;
  float fade = maskFade(at);
  return uMaskOn < 0.5 || fade <= 0.0 ? 0.0 : maskCurve(at, 4.0).g * fade;
}
${looseSheets}// Both, on a page. The leaf stands on the spine: what it does to one page does
// not run over onto the other.
vec2 leafShadow(vec3 p) {
  if (uLooseSheets > 0) return looseKept(p, 0.0).xy * uLooseMuch;
  float clear = 2.0 * uMaskSize.x / uMaskCells;
  return vec2(keptKey(vec2(p.x < 0.0 ? min(p.x, -clear) : max(p.x, clear), p.y), 0.0).x, keptRoom(p.xy));
}`

const color = `
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
vec3 toSRGB(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
// Highlights roll off instead of clipping; everything below stays exact so a
// flat page at rest shows the artwork's own values.
vec3 shoulder(vec3 c) { vec3 knee = vec3(0.94); return mix(c, knee + 0.06 * tanh((c - knee) / 0.06), step(knee, c)); }
const float PI = 3.14159265;
`

// How much of a pixel the paper covers (the canvas has no MSAA): about one pixel of fade inside
// the fore-edge (s = 1) and the head and foot (v = 0, 1). Never at the spine (s = 0), where the
// page runs on into the binding and a fade would open a seam in the gutter, but for a sheet that
// has come out of it (print-loose-model.js): that has an edge there, as on its other sides
// (uFreed: how much of one). uInset moves the fade inwards on a stack whose top leaf still lies
// over it, so the two edges never add up (at the spine of a loose one, too). uOutline: where the
// roll of a sheet behind a folded book's page turns away from the eye, a straight line on the
// screen (its pixels, and how many of them a place lies inside it); 1 everywhere else.
const paperEdges = `
uniform float uInset, uFreed;
uniform vec3 uOutline;
// Distance to an edge in pixels, from how fast the coordinate changes on screen.
float pixelsTo(float distance, float coordinate) {
  return distance / max(length(vec2(dFdx(coordinate), dFdy(coordinate))), 1e-6);
}
float covers(vec2 at) {
  float spine = uFreed > 0.0 ? max(uFreed, uInset) : 0.0;
  return clamp(pixelsTo(1.0 - at.x, at.x) - uInset, 0.0, 1.0)
       * clamp(pixelsTo(min(at.y, 1.0 - at.y), at.y) - uInset, 0.0, 1.0)
       * clamp(dot(uOutline, vec3(gl_FragCoord.xy, 1.0)), 0.0, 1.0)
       * mix(1.0, clamp(pixelsTo(at.x, at.x) - uInset, 0.0, 1.0), spine);
}
`
// Where a sheet hides all that lies under it, for the depth alone. A book in the air lies many
// sheets deep, and what nobody sees need not be worked out (print-paper-renderer.js, hide).
export const coverFragment = `${common}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
out vec4 outColor;
${paperEdges}
void main() { if (covers(vUV) < 1.0) discard; outColor = vec4(0.0); }`

export const paperFragment = `${common}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uFace, uReverse, uFiber;
uniform vec2 uFaceFit, uReverseFit, uFiberScale;
// Where a page lies in its picture: from the left and how wide, from the top and
// how high a whole page is there; uShown, how much of its height the picture has.
uniform vec4 uFaceCrop, uReverseCrop;
uniform float uShown;
// The sharper pictures of the two faces while they come in over these (the renderer's
// DETAIL_FADE); how far they have, the face's and the reverse's; and how each fits.
uniform sampler2D uFaceFiner, uReverseFiner;
uniform vec2 uFiner;
uniform vec4 uFinerFit;
// A folded book (bookLayout's fold): how much less of the unprinted hair at a
// page's edge is drawn along the spine, where a picture runs on over the fold
// (not on a page whose artwork is narrower than the paper: it has a margin there).
uniform float uSeam;
uniform float uFlipU, uNormalSign, uAspect;
uniform vec3 uTint, uEye;
uniform float uGrain, uRoughness, uInkGloss, uShowThrough, uInkBlack, uInkSaturation, uFormation, uToner;
uniform float uKey, uAmbient, uSpecular, uExposure, uSpineShade, uReceive, uTransmit, uSoftness;
// The key light's share of what falls on a page lying flat.
uniform float uKeyShare;
// Rough and absorbent stocks: the sheet's specks (R) and pits (G), and how
// far ink spreads into it. All 0 on other stocks.
uniform sampler2D uMarks;
uniform float uFlecks, uPits, uSpread;
// 1 on red PET film printed with one metallic silver (stock.film; see filmShade).
uniform float uFilm;
// A see-through sheet (stock.seeThrough: rice paper) over the page it lies on;
// uRest is the height of that page (10, above everything: lying on it; for a
// booklet stapled through the fold, over the pile as that lies), and uUnder
// (left, right of the spine) 1 where a page lies under the sheet, 0 where it
// lies on the bare table.
uniform float uSeeThrough, uRest;
uniform vec2 uUnder;
${lying}
// A thin sheet's waves (stock.cockle: newsprint off a laser's fuser).
uniform float uCockle;
// A sheet rolled back behind a folded book's page (uBehind: how far, 0..1), and
// what lies over it: the page that faces the viewer and the next sheet in, each
// as (1 where there is one, the cosine and sine of its turn about its tip, how
// far that tip lies below the middle of the page), and how high over it at the
// middle of the page and per page width up (the page, then the sheet). uSlant:
// how much longer that sheet is than it looks from above, lying aslant.
uniform float uBehind, uSlant;
// A leaf of two plies on its way over (print-paper-model.js, plyGap): how far apart they
// are at most, and where a hand holds them together. uJoin: how far the other ply faces
// the eye at the fold, from the foot up.
uniform vec3 uPlies;
uniform float uJoin[9];
uniform vec4 uOverPage, uOverSheet, uOverGap;
// How much of what is on a sheet's back, or on the other half of a folded one, is still to be
// seen through it: 1 in the book, 0 on a page alone (print-loose-model.js).
uniform float uShows, uFades; // (uFades: 1, and what is seen through rice paper goes as softly, on trial: print-loose-model.js, FOLDS_BACK)
${paperEdges}${shadowMask}
${color}
// Where a place on the page lies in its picture: never beyond the page's own edge
// (two pages may share a picture).
vec2 onPicture(vec2 p, vec4 crop) {
  p = clamp(p, 0.0, 1.0);
  return vec2(crop.x + p.x * crop.y, crop.z + min(1.0 - p.y, uShown) * crop.w);
}
// One read of the picture round p, as wide as gx and gy say. Pitchfork's spreads are one
// picture for two pages, and a read takes in what lies round its place: the dark photograph
// on page 13 stood as a grey line down the white edge of page 12. So close to the other page
// a read gets narrower, and it stays off it by a texel and a half, as the last column may be
// of both, or by as much as its mip level mixes. (The heads that share a picture have their
// own edges carried on round them: fanStrip.)
vec3 readAt(sampler2D image, vec2 p, vec4 crop, vec2 gx, vec2 gy) {
  vec2 at = onPicture(p, crop);
  if (crop.y < 1.0 && uShown == 1.0) {
    vec2 size = vec2(textureSize(image, 0)), wide = max(sqrt(gx * gx + gy * gy) * size, 1e-3); // in texels
    float other = crop.x > 0.0 ? crop.x : crop.y, away = crop.x > 0.0 ? size.x : -size.x;
    float far = (at.x - other) * away, off = max(2.3 * wide.y, 1.5);
    if (far < off + 0.5 * wide.x) {
      float slim = clamp(2.0 * (far - off) / wide.x, min(wide.y / wide.x, 1.0), 1.0);
      at.x = other + max(far, off) / away; gx.x *= slim; gy.x *= slim;
    }
  }
  return textureGrad(image, at, gx, gy).rgb;
}
// The picture as one pixel sees it. A single read, sharpened (a LOD bias of -0.35),
// passed over part of any line finer than a pixel: Hohhot's 3 pt grid came out now
// dark, now pale, in bands that ran over the page as it turned. A softer read is no
// way out: the half-size copies (mips) have bands of their own.
// So it is read at four places in the pixel, each in a row and a column of its own,
// a quarter of a pixel apart (no more and no less: then whatever comes round once a
// pixel cancels out), and once more over two pixels. A part of that is taken off
// again, which gives back the edge that averaging costs, so type is as sharp as before:
// a fifth, and up to a third where a texel is about a pixel and has most to lose.
// It never gets lighter or darker than the four were, or type on tinted paper would
// have a pale rim. Where the picture is enlarged the four draw together (reach), and at
// twice its size they are one plain read.
vec3 seenAs(sampler2D image, vec2 p, vec4 crop) {
  vec2 dx = dFdx(p), dy = dFdy(p), part = vec2(crop.y, -crop.w), texels = vec2(textureSize(image, 0)) * part;
  // texels to a pixel, the longer way
  float scale = sqrt(max(dot(dx * texels, dx * texels), dot(dy * texels, dy * texels)));
  float reach = clamp(2.0 * scale - 1.0, 0.0, 1.0), edge = mix(0.35, 0.2, clamp(2.0 * scale - 2.4, 0.0, 1.0)) * reach;
  vec2 at = vec2(0.125, 0.375) * reach, gx = dx * part, gy = dy * part;
  vec3 c = vec3(0.0), dark = vec3(1.0), light = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec3 one = readAt(image, p + dx * at.x + dy * at.y, crop, gx * 0.65, gy * 0.65);
    c += one; dark = min(dark, one); light = max(light, one);
    at = vec2(-at.y, at.x);
  }
  return clamp(c * 0.25 * (1.0 + edge) - textureGrad(image, onPicture(p, crop), gx * 2.0, gy * 2.0).rgb * edge, dark, light);
}
// Artwork lookup in page coordinates. Exports whose proportions differ from
// the paper are fitted, never stretched; the margin is unprinted paper.
// fine: read for its own sake (seenAs), unlike what only shines through faintly.
vec4 artwork(sampler2D image, vec2 uv, vec4 crop, vec2 fit, bool fine) {
  vec2 p = (uv - 0.5) / fit + 0.5;
  vec2 edge = fwidth(p) * 0.75 + 1e-5;
  vec2 inside2 = smoothstep(-edge, edge, p) * (1.0 - smoothstep(1.0 - edge, 1.0 + edge, p));
  if (uSeam > 0.0 && vUV.x < 0.02 && fit.x > 0.999) inside2.x = mix(inside2.x, 1.0, uSeam);
  // That hair at a page's edge is thinner than a pixel. Along the head of a sheet
  // behind, which lies aslant, it would come and go: dashes, where one dark sheet
  // lies over another. There it is a line of its own, as strong everywhere.
  if (uBehind > 0.0) {
    vec2 one = vec2(length(vec2(dFdx(p.x), dFdy(p.x))), length(vec2(dFdx(p.y), dFdy(p.y))));
    vec2 line = max(1.0 - abs(min(p, 1.0 - p) / max(one, 1e-6) - 1.0), 0.0);
    inside2 = mix(inside2, 1.0 - 0.12 * line, step(0.999, fit) * min(uBehind * 4.0, 1.0));
  }
  float inside = inside2.x * inside2.y;
  vec3 c = fine ? seenAs(image, p, crop) : texture(image, onPicture(p, crop), -0.35).rgb;
  // (What is not printed on red film is film: it runs on to its edge.)
  return vec4(mix(uFilm > 0.5 ? c : vec3(1.0), c, inside), inside);
}
// The print on the other side of the sheet, where it lies behind this place.
vec3 reverseOf(vec2 uv, bool fine) {
  vec2 at = vec2(1.0 - uv.x, uv.y);
  vec3 c = artwork(uReverse, at, uReverseCrop, uReverseFit, fine).rgb;
  return uFiner.y > 0.0 ? mix(c, artwork(uReverseFiner, at, uReverseCrop, uFinerFit.zw, fine).rgb, uFiner.y) : c;
}
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// How far the other ply is behind this place.
float plyGap() {
  float s = vUV.x, x = 1.0 - clamp((1.0 - s) / 0.2, 0.0, 1.0); vec2 held = vec2(s, (vUV.y - 0.5) * uAspect) - uPlies.yz;
  return uPlies.x * (1.0 - x * x) * smoothstep(0.0, 0.35, s) * (1.0 - exp(-dot(held, held) / 0.05));
}
// Through the film one sees the other ply where it is: its print moves against the one on
// this ply as the leaf turns. The place on it that lies on the way from the eye through
// here (z: 0 past its edge).
vec3 seenThrough(vec2 uv, vec3 n) {
  if (uPlies.x <= 0.0) return vec3(uv, 1.0);
  vec3 v = normalize(uEye - vWorld), e = (n - v / max(dot(v, n), 0.12)) * plyGap(), x = dFdx(vWorld), y = dFdy(vWorld), up = cross(x, y);
  vec2 by = (dFdx(uv) * dot(cross(e, y), up) + dFdy(uv) * dot(cross(x, e), up)) / max(dot(up, up), 1e-18), at = uv + clamp(by, -0.3, 0.3), wide = max(fwidth(uv), 1e-5) * 1.5;
  vec2 on = smoothstep(-wide, wide, at) * (1.0 - smoothstep(1.0 - wide, 1.0 + wide, at)); return vec3(clamp(at, 0.0, 1.0), on.x * on.y);
}
// Where on the pages this lies, for the shadow of the leaf in the air. The hair a
// sheet behind has beyond the spine (fillFold's first column) is part of its roll.
vec3 lying() { return vUV.x < 0.0 ? vec3(min(vWorld.x, -0.004), vWorld.yz) : vWorld; }
// The share of the room's light that a sheet lying over this one keeps from it.
// At that sheet's edge it takes up half the room; further out less, the sooner
// the closer the two lie.
float overhead(vec2 p, vec4 over, vec2 gap, float slant) {
  vec2 q = vec2(p.x, (p.y + over.w) * slant), own = vec2(q.x * over.y + q.y * over.z, q.y * over.y - q.x * over.z);
  float d = length(max(own - vec2(1.0, over.w + uAspect * 0.5), 0.0)), high = max(gap.x + gap.y * p.y, 1e-4);
  return over.x * 0.5 * (1.0 - d / sqrt(d * d + high * high));
}
float roomLight() {
  if (uBehind < 0.001) return 1.0;
  float over = max(overhead(vWorld.xy, uOverPage, uOverGap.xy, 1.0), overhead(vWorld.xy, uOverSheet, uOverGap.zw, uSlant));
  // The face that shows behind the page gets a good deal less than that. White
  // sheets on a white page of the site (Pitchfork) could not be seen otherwise.
  return 1.0 - uBehind * (uNormalSign < 0.0 ? min(0.12 + 2.0 * over, 1.0) : over);
}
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
  vec3 there = seenThrough(uv, n);
  float under = uShowThrough > 0.0005 ? silverOf(reverseOf(there.xy, true)) * there.z * uShows : 0.0;
  vec3 T = uTint, T2 = T * T;
  vec3 v = normalize(uEye - vWorld), l = uLight, r = reflect(-v, n);
  vec2 kept = uReceive > 0.5 ? leafShadow(lying()) : vec2(0.0);
  vec3 keyed = 1.0 - kept.x * (1.0 - uThrough);
  float valley = (1.0 - uSpineShade * 0.42 * exp(-s / 0.05)) * roomLight();
  vec3 lit = uAmbient * (0.62 + 0.38 * n.z) * valley * (1.0 - kept.y * (lying().x < 0.0 ? uRoom.x : uRoom.y)) + uKey * max(dot(n, l), 0.0) * keyed;
  vec3 dn1 = dFdx(n), dn2 = dFdy(n);
  float wide = min(2.0 * (dot(dn1, dn1) + dot(dn2, dn2)), 0.18) + uSoftness * 0.02;
  vec3 key = uKey * uSpecular * keyed;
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
  vec3 sheen = min(filmF * ggx(n, l, v, glass) * key, 2.0) + vec3((0.059 + 0.941 * pow(1.0 - nv, 5.0)) * studio(r, 40.0, valley) * 0.5);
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
  float coverage = covers(vUV);
  vec3 n = normalize(vNormal) * uNormalSign;
  if (uPlies.x > 0.0) {
    // Its fore-edge is a fold: where the other ply is seen beyond it, the paper goes on.
    // (No soft edge there on either side of it, or the ground would look out between them.)
    float at = vUV.y * 8.0; int i = int(min(at, 7.0));
    coverage = mix(coverage, clamp(pixelsTo(min(vUV.y, 1.0 - vUV.y), vUV.y), 0.0, 1.0), smoothstep(-0.02, 0.02, mix(uJoin[i], uJoin[i + 1], at - float(i))));
  }
  float s = vUV.x;
  vec2 uv = vec2(uFlipU > 0.5 ? 1.0 - s : s, vUV.y);
  vec3 art = artwork(uFace, uv, uFaceCrop, uFaceFit, true).rgb;
  if (uFiner.x > 0.0) art = mix(art, artwork(uFaceFiner, uv, uFaceCrop, uFinerFit.xy, true).rgb, uFiner.x);
  if (uFilm > 0.5) { outColor = filmShade(art, uv, n, s, coverage); return; }
  // Where a page curls away from the eye its outline is no edge of the paper, but it is as soft. (Beyond it single
  // pixels of the other side stood out, as a row of dots.)
  float facing = dot(n, normalize(uEye - vWorld));
  coverage *= clamp(facing / max(fwidth(facing), 1e-6), 0.0, 1.0);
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
    // (Through rice paper the other side can be read.)
    vec3 reverse = toLinear(reverseOf(uv, uShowThrough > 0.2));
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
  // What the leaf in the air keeps from here: of the key light, of the room's.
  vec2 kept = uReceive > 0.5 ? leafShadow(lying()) : vec2(0.0);
  vec3 keyed = 1.0 - kept.x * (1.0 - uThrough);
  float open = 1.0 - kept.y * (lying().x < 0.0 ? uRoom.x : uRoom.y);
  // The binding valley sees less of the room.
  float valley = (1.0 - uSpineShade * 0.42 * exp(-s / 0.05)) * roomLight();
  float room = uAmbient * (0.62 + 0.38 * np.z) * valley * open;
  // A leaf that stands up looks half at the room and half at the pages and the
  // table beside it, and those are paper too: they light it, as brightly as they
  // are lit themselves. Beside its own shadow that is little, on its lit side a
  // good deal. Lying down it sees the room only, as the pages do.
  float upright = abs(uReceive) < 0.5 ? smoothstep(0.13, 0.42, 1.0 - n.z) : 0.0;
  if (upright > 0.0) {
    float high = max(vWorld.z, 0.02), level = clamp(log2(high * 0.5 * uMaskCells / uMaskSize.x), 2.0, 7.0);
    vec4 dark = maskCurve((vWorld.xy + n.xy * high * 0.8 - uMaskMin) / uMaskSize, floor(level));
    vec4 dark2 = maskCurve((vWorld.xy + n.xy * high * 0.8 - uMaskMin) / uMaskSize, floor(level) + 1.0);
    float beside = 1.0 - mix(dark.r, dark2.r, fract(level)) * uKeyShare;
    room = mix(room, uAmbient * 0.5 * (1.0 + np.z) + 0.66 * beside * 0.5 * (1.0 - np.z), upright);
  }
  vec3 diffuse = albedo * (room + uKey * max(ndl, 0.0) * keyed);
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
  float spec = min(d * vis * fresnel * nl * uKey * uSpecular * (1.0 - kept.x), 0.4);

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
    float pass = clamp(uSeeThrough * cloud * (1.0 - ink) * (1.0 - reverseInk * mix(1.0, uShows, uFades)), 0.0, 0.95);
    float touch = exp(-max(vWorld.z - uRest - (uSaddle.x > 0.0 ? saddle(vWorld.x) : 0.0), 0.0) / 0.008) * (vWorld.x < 0.0 ? uUnder.x : uUnder.y);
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
uniform vec3 uTint, uEye;
uniform float uLeaves, uCount, uLow, uKey, uAmbient, uExposure, uStair, uPly;
${lying}
${shadowMask}
${color}
// How much of the steps up to x lies in the shadow of the sheet on them: of each its inner end, so much of it.
float shaded(float x, float part) { return floor(x) * part + max(fract(x) - 1.0 + part, 0.0); }
void main() {
  bool fore = abs(vNormal.x) > 0.5;
  // (What begins under the page's edge, stackEdges: a wall that one does not see has nothing to show there.)
  if (vUV.x > 1.5 && !(fore && uStair > 0.0) && dot(vNormal, uEye - vWorld) <= 0.0) discard;
  vec2 kept = leafShadow(vWorld);
  float open = 1.0 - kept.y * (vWorld.x < 0.0 ? uRoom.x : uRoom.y); vec3 keyed = 1.0 - kept.x * (1.0 - uThrough);
  // A booklet's open sheets reach out one under the other (uStair in all, each uPly thick): paper that looks up
  // as the page does, not a wall. On the side away from the lamp each has the shadow of the sheet on it.
  if (fore && uStair > 0.0) {
    float f = vUV.y * uLeaves, away = -uLight.x * sign(vNormal.x) / uLight.z, part = clamp(max(away, 0.12) * uPly * uLeaves / uStair, 0.0, 0.6), soft = max(fwidth(f), 0.04);
    float dark = (shaded(f + 0.5 * soft, part) - shaded(f - 0.5 * soft, part)) / soft * (away > 0.0 ? 0.9 : 0.35);
    float ends = clamp(vUV.y / max(fwidth(vUV.y), 1e-5) + 0.5, 0.0, 1.0); // as soft as the pages' edges, where they end on the table
    outColor = vec4(toSRGB(shoulder(uTint * uExposure * 0.98 * (uAmbient * (1.0 - 0.4 * dark) * open + uKey * uLight.z * (1.0 - dark) * keyed))) * ends, ends);
    return;
  }
  float f = vUV.y * uCount, hollow = 0.0;
  if (!fore && uSaddle.x > 0.0) {
    // At its head and foot a booklet shows the hollow that its pages leave as they come up out of the fold
    // (uLow: how much paper lies under it), and the leaves on either side of that.
    float pile = max(vWorld.x < 0.0 ? uPiles.x : uPiles.z, 1e-5), arch = max(saddle(vWorld.x) - pile, 0.0), z = vWorld.z, soft = max(fwidth(z), 1e-6);
    hollow = clamp(min(z - uLow, uLow + arch - z) / soft + 0.5, 0.0, 1.0) * min(arch / soft, 1.0);
    f = (z < uLow + 0.5 * arch ? z : z - arch) / pile * uCount;
  }
  vec3 n = normalize(vNormal);
  float w = fwidth(f);
  float lines = mix(0.5 + 0.5 * cos(6.2831853 * f), 0.5, smoothstep(0.3, 0.7, w));
  vec3 albedo = uTint * (0.8 + 0.1 * lines) * (0.9 + 0.1 * vUV.y);
  vec3 c = albedo * (uAmbient * (0.62 + 0.38 * n.z) * open + uKey * max(dot(n, uLight), 0.0) * keyed);
  outColor = mix(vec4(toSRGB(shoulder(c * uExposure)), 1.0), vec4(0.0, 0.0, 0.0, 0.55), hollow);
}`

// Transparent table: only shadows are drawn, so the page background shows
// through. Premultiplied alpha. The table is lit as the pages are, so a shadow
// that runs off a page goes on over the table as dark as it was: uKeyShare is
// the key light's share of what falls on it, the room gives the rest.
// The book's own shadow is worked out here, not in the mask: it is two blocks
// that meet at the spine, the left and the right page. Their soft boxes sum
// exactly to one box across the spread, so an open book has no seam; each has a
// weight (uSides), so a side that gains or loses its only leaf (the cover, the
// last leaf) takes its shadow on as the leaf lands and off as it lifts.
export const floorFragment = `${common}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
out vec4 outColor;
uniform vec2 uSides;
// How high the book lies at the spine, and how much higher the flat of its pages.
uniform vec2 uBlock;
uniform float uAspect, uSoftBox, uKeyShare, uLoose;
// How high a booklet ends on the left and on the right, where its lowest open sheet does; and
// how much the booklet lies on the table itself (1), not on its own sheets folded back behind it (0).
uniform vec3 uEnds;
// By how much its pages, left and right, reach less far than they are wide: an arch covers a little less.
uniform vec2 uShort;
// A folded book (bookLayout's fold) is held up by the sheets rolled back behind
// its page, further at the head than at the foot. uGround: the height of the
// table under the middle of the page, and how much that changes per page width
// up. uRoll: how far the roll stands out to the left there, the same, and 1 when
// it is there. uSheet: each sheet's cosine and sine of its turn about its tip,
// how far that lies below the middle of the page, and how much it counts;
// uSheetHigh: its height, as the table's.
uniform vec3 uEye, uRoll;
uniform vec2 uGround;
uniform int uSheets;
uniform vec4 uSheet[${FAN_SHEETS}];
// A book in the air (looseKept): how high the table is under it, and how much higher for every
// page width up; how much of its shadow is worked out so (the rest is the bound book's).
uniform vec2 uLooseGround;
uniform float uLooseShare;
uniform vec2 uSheetHigh[${FAN_SHEETS}];
${shadowMask}
${color}
const float GUTTER = ${GUTTER.toFixed(4)}, TABLE = ${TABLE.toFixed(4)};
${lying}
// A pile of loose sheets is not a wall: it keeps less than half of the key light
// from the table beside it, and never with an edge harder than this.
const float PILE = 0.42, PILE_SOFT = 0.03, CONTACT = 0.9;
// A booklet stapled through the fold is thin, and takes next to nothing of the room's light from the table: white
// paper would be lost on a light ground. So that shade is reckoned as if the booklet were this much higher.
const float STANDS = 0.035;
// How far its pages go as they stand in the light. On the side of the lamp there is no shadow beside the paper, so
// there it ends where the paper does; on the other it stands out by a hair, as from a page that lies flat: by that
// line a white edge is seen on a light table.
vec2 pages;
// How high it is over the table there: beyond its top page the open sheets go down in steps to the last one.
float lies(float x) {
  bool l = x < 0.0; float s = abs(x) - (l ? pages.x : pages.y), far = l ? uSaddle.y : uSaddle.z;
  return uSaddle.w + (s <= 0.0 ? saddle(x) : mix(l ? uPiles.x : uPiles.z, l ? uEnds.x : uEnds.y, clamp(s / max(far, 1e-5), 0.0, 1.0)));
}
float box(vec2 p, vec4 r, float blur) {
  vec2 lo = smoothstep(vec2(r.x, r.z) - blur, vec2(r.x, r.z) + blur, p);
  vec2 hi = 1.0 - smoothstep(vec2(r.y, r.w) - blur, vec2(r.y, r.w) + blur, p);
  return lo.x * hi.x * lo.y * hi.y;
}
// The share of the room's light that a side of the pile keeps from the table: how
// much of the sky it takes up from a place so far off it, with so much of it to
// the one hand and to the other. Half the sky right at its foot, less by a corner.
// (Of a booklet that lies on the table it goes on under the paper's own edge, which fades within a pixel: rim.
// And it has gone so far off it: on a card, where the rule over it is.)
uniform float uReach;
// The left half of a book that is folded back, on its way round behind the page: how far it reaches to the left, half way up
// the page, and how much further for every page width up; how much lower it is at its far end than at the spine; and how
// much of it is still there (0: none, as in every other book).
uniform vec4 uLeft;
float rim = 0.0, ending = 0.0;
float side(float off, float one, float other, float high) {
  if (off <= -rim) return 0.0;
  off = max(off, 0.0);
  return (1.0 - ending * smoothstep(0.25 * uReach, uReach, off)) * 0.25 * (1.0 - off / length(vec2(off, high))) * (one / length(vec2(one, off)) + other / length(vec2(other, off)));
}
// The share that a sheet over the table keeps from a place so far in under its edge (below 0: so far out beside it).
float under(float far, float high) { return 0.5 + 0.5 * far / length(vec2(far, high)); }
// spine: how open its side at the spine is, left (x) or right (y) of it.
float beside(vec2 p, vec4 r, float high, vec2 spine) {
  vec2 lo = p - r.xz, hi = r.yw - p;
  return min(0.5, side(-lo.y, lo.x, hi.x, high) + side(-hi.y, lo.x, hi.x, high) + side(-lo.x, lo.y, hi.y, high) * spine.x + side(-hi.x, lo.y, hi.y, high) * spine.y);
}
// Held up as it is, a folded book would take a little of the room's light from the
// table a long way off: a broad, hardly visible grey that ends where the table is
// no longer drawn (layTable), or lies on the project's bar. It ends sooner.
float close(float off) { return 1.0 - smoothstep(0.05, 0.2, off); }
// What a sheet that stands over the table keeps from the place p on it, of the key
// light (x) and of the room's (y). from: where it comes out of the roll, as seen
// from above; further left there is none of it.
vec2 standing(vec2 p, vec4 turn, vec2 at, float from) {
  vec2 slope = -uLight.xy / uLight.z;
  float h = uAspect * 0.5, ground = uGround.x + uGround.y * p.y, near = max(at.x + at.y * p.y - ground, 0.0);
  float high = max(at.x + at.y * (p.y - slope.y * near) - ground, 0.0);
  // From above a sheet that lies aslant looks shorter than it is.
  vec2 slant = vec2(1.0, sqrt(1.0 + at.y * at.y)), q = (p - slope * high + vec2(0.0, turn.z)) * slant, o = (p + vec2(0.0, turn.z)) * slant;
  float blur = max(uSoftBox * high / uLight.z, PILE_SOFT), inward = p.x - from, key = smoothstep(from - blur, from + blur, q.x);
  q = vec2(q.x * turn.x + q.y * turn.y, q.y * turn.x - q.x * turn.y - turn.z);
  o = vec2(o.x * turn.x + o.y * turn.y, o.y * turn.x - o.x * turn.y - turn.z);
  key *= box(q, vec4(-9.0, 1.0, -h, h), blur);
  float room = side(o.x - 1.0, o.y + h, h - o.y, near) + side(o.y - h, inward, 1.0 - o.x, near) + side(-h - o.y, inward, 1.0 - o.x, near);
  return vec2(key, room * close(length(max(vec2(o.x - 1.0, abs(o.y) - h), 0.0))));
}
void main() {
  vec2 p = vWorld.xy, slope = -uLight.xy / uLight.z;
  float h = uAspect * 0.5, dip = 1.0 - min(abs(p.x) / GUTTER, 1.0);
  // Under the pages nobody looks. (A page alone has a soft edge where the spine was, too.)
  if (uLooseSheets == 0 && abs(p.x) < 0.96 && (uSides.x + uSides.y > 1.5 || abs(p.x) > 0.03) && abs(p.y) < h - 0.04 && (p.x < 0.0 ? uSides.x : uSides.y) > 0.999) { outColor = vec4(0.0); return; }
  // Its two sides as they keep the room's light from the table, and as they keep the lamp's.
  vec2 reach = 1.0 - uShort;
  pages = slope.x > 0.0 ? vec2(reach.x, 1.0) : vec2(1.0, reach.y);
  vec4 left = vec4(-reach.x - uSaddle.y, 0.0, -h, h), right = vec4(0.0, reach.y + uSaddle.z, -h, h);
  vec4 keyLeft = vec4(-pages.x - uSaddle.y, left.yzw), keyRight = vec4(0.0, pages.y + uSaddle.z, right.zw);
  // The book. Its pages dip into the binding, and their shadow with them.
  float high = TABLE + uBlock.x + uBlock.y * (1.0 - dip * dip * dip), blur = max(uSoftBox * high / uLight.z, PILE_SOFT), plain = PILE, dense = PILE, shade = 0.6, even = high;
  vec2 fold = vec2(1.0);
  if (uSaddle.x > 0.0) {
    // A booklet stapled through the fold lies on the table, thin as it is. Its shadow is as high as the pages
    // where the light comes past them: wide under their arch, a hair's breadth at the corners, as clear as the
    // lamp's size leaves it (never harder than a pixel), and dark, as nothing gets in under it.
    // (Below its foot the light has come in over the foot, so high up: where its two piles meet, the shadow of the
    // higher one ends along the light and not in an upright cut. What they keep of the room goes over evenly.)
    high = lies(p.x); high = lies(p.x - slope.x * (p.y < -h ? min((p.y + h) / min(slope.y, -1e-3), high) : high));
    even = mix(lies(min(p.x, -1e-4)), lies(max(p.x, 1e-4)), smoothstep(-0.05, 0.05, p.x));
    float pixel = fwidth(p.y); rim = 2.0 * pixel * uEnds.z; ending = uEnds.z;
    blur = max(uSoftBox * high / uLight.z, mix(PILE_SOFT, 0.7 * pixel, uEnds.z));
    // At its own edges (which fade within their last pixel): a shadow narrower than a pixel is as much fainter,
    // and on the side of the lamp, left or right (Paper & light), there is none.
    vec2 wide = min(abs(slope) * high / pixel, 1.0), ends = slope.x > 0.0 ? vec2(0.0, wide.x) : vec2(wide.x, 0.0);
    vec4 at = smoothstep(-2.3, -1.3, vec4(keyLeft.x - p.x, p.y - h, p.x - keyRight.y, -h - p.y) / pixel);
    plain = mix(PILE, CONTACT, uEnds.z);
    dense = mix(PILE, CONTACT * mix(1.0, ends.x, at.x) * (1.0 - at.y) * mix(1.0, ends.y, at.z) * mix(1.0, wide.y, at.w), uEnds.z);
    fold = mix(vec2(1.0), ends, smoothstep(-2.3, -1.3, vec2(-p.x, p.x) / pixel) * (1.0 - uSides.xy) * uEnds.z); // (closed, the edge there is its fold)
    shade = mix(0.6, 0.8, uEnds.z);
  }
  vec2 q = p - slope * high;
  float tall = even + (uSaddle.x > 0.0 ? STANDS * uEnds.z : 0.0);
  float key = uSides.x * box(q, keyLeft, blur) * fold.y, room = uSides.x * beside(p, left, tall, vec2(1.0, 1.0 - uSides.y));
  vec2 lain = uSides.y * vec2(box(q, keyRight, blur) * fold.x, beside(p, right, tall, vec2(1.0 - uSides.x, 1.0)));
  if (uSheets == 0) {
    key += lain.x; room += lain.y;
  } else {
    // The place on the table that is seen here: it lies lower than the page.
    vec2 t = uEye.xy + (p - uEye.xy) * (uEye.z - uGround.x - uGround.y * uEye.y) / (uEye.z + uGround.y * (p.y - uEye.y));
    float up = clamp(t.y, -h, h), roll = uRoll.x + uRoll.y * up;
    // (Its open sheets stand out under it.)
    vec2 most = uSides.y * standing(t - vec2(uSaddle.z, 0.0), vec4(1.0, 0.0, 0.0, 1.0), vec2(high, 0.0), -0.6 * roll - uSaddle.z);
    most = mix(most, lain, uEnds.z); // (as its sheets begin to go round behind it a booklet still lies on the table)
    key += most.x; room += most.y;
    for (int i = 0; i < uSheets; i++) {
      most = uSheet[i].w * standing(t, uSheet[i], uSheetHigh[i], -0.6 * roll);
      key = max(key, most.x); room = max(room, most.y);
    }
    // The left half on its way round: one with the page at the spine, and nearer to the table the further out it is.
    if (uLeft.w > 0.0) {
      float wide = max(uLeft.x + uLeft.y * up, 0.02), own = high - uGround.x - uGround.y * t.y, rise = max(own + uLeft.z, 0.004) - own;
      float level = t.x - slope.x * own, x = level > 0.0 ? level : level / (1.0 - slope.x * rise / wide), tops = own + rise * clamp(-x / wide, 0.0, 1.0), y = t.y - slope.y * tops, soft = max(uSoftBox * tops / uLight.z, 0.008);
      float half_ = smoothstep(-wide - soft, -wide + soft, x) * (1.0 - smoothstep(1.0 - soft, 1.0 + soft, x)) * smoothstep(-h - soft, -h + soft, y) * (1.0 - smoothstep(h - soft, h + soft, y));
      // (Under its far corner, as that comes up, one sees the table: so what a roof keeps from a place is asked, in and out of it.)
      float air = under(t.x + wide, own + rise) * under(1.0 - t.x, tops) * under(h - t.y, tops) * under(t.y + h, tops);
      key = max(key, uLeft.w * half_); room = max(room, uLeft.w * air * close(length(max(vec2(-wide - t.x, abs(t.y) - h), 0.0))));
    }
    // The roll stands clear of the table at its left edge, half way up. (Added, not
    // the darker of the two: they are two sides of one thing, and meet at its corners.)
    float off = -roll - t.x;
    room += uRoll.z * side(off, t.y + h, h - t.y, 0.5 * (high - uGround.x - uGround.y * up)) * close(length(max(vec2(off, abs(t.y) - h), 0.0)));
  }
  key *= dense; room *= shade;
  // The leaf in the air. Still in its pile, or back in it (uLoose), it throws the
  // pile's soft shadow. (Its own: what is taken from the pile's at the pile's edges cut it off there in a straight line.)
  float leaf = keptKey(p, 3.0 * (1.0 - uLoose)).y * mix(plain, 1.0, uLoose);
  vec3 lost = max(vec3(key), leaf * (1.0 - uThrough)) * uKeyShare;
  lost += max(room, keptRoom(p) * (p.x < 0.0 ? uRoom.x : uRoom.y)) * (1.0 - uKeyShare);
  if (uLooseSheets > 0) {
    // (The table lies lower under a folded book: the place on it that is seen here.)
    vec2 low = vec2(min(uLooseGround.x + TABLE, 0.0), uLooseGround.y), t = uEye.xy + (p - uEye.xy) * (uEye.z - low.x - low.y * uEye.y) / (uEye.z + low.y * (p.y - uEye.y));
    vec3 kept = looseKept(vec3(t, uLooseGround.x + uLooseGround.y * t.y), 1.0);
    lost = mix(lost, (kept.x - kept.z * uThrough) * uKeyShare + kept.y * (1.0 - uKeyShare), uLooseShare);
  }
  // What is less than a level of grey ends here: a canvas may end sooner (a card's).
  vec3 lit = toSRGB(1.0 - max(lost - 0.004, 0.0));
  // Darkens whatever lies under it; a colour the leaf lets through is laid over.
  // Half a level to and fro from pixel to pixel: over a page's width of soft edge
  // the levels themselves would show as rings. (Nothing stays nothing.)
  float a = 1.0 - min(min(lit.r, lit.g), lit.b);
  outColor = vec4(lit - (1.0 - a), a + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0);
}`

// The turning leaf as the light sees it, once for every ray (an instance each):
// laid down along that ray onto the pages as they lie, it is there or it is not.
// Each ray adds one share to what it covers, and no more than one: the rays are
// drawn nearer and nearer, so a leaf that lies over itself along one ray fails the
// depth test the second time. First the key light's rays (R), then the room's (G),
// then the key's once more, down to the table (A).
// Only what is lifted off the paper it would lie on counts, and each ray has its
// own idea of how far that is (between CAST_START and CAST_FULL): a leaf lying
// flat throws nothing, and as it lifts its shadow comes little by little. In the
// same way B counts the key's rays for which it is higher than each ray's own
// mark, so B / R is its height. Half a texel to and fro from ray to ray keeps a
// clear edge from going in steps.
export const maskVertex = `${common}
in vec3 aPosition;
in vec2 aUV;
uniform vec2 uRays[${KEY_RAYS + ROOM_RAYS}];
uniform vec2 uMaskMin, uMaskSize;
uniform float uMaskCells, uHinge;
uniform vec4 uBed;
out float vLift;
flat out vec2 vLeast;
flat out vec4 vShare;
const float GUTTER = ${GUTTER.toFixed(4)}, TABLE = ${TABLE.toFixed(4)};
${lying}
const vec4 SHARES = vec4(${[KEY_RAYS, ROOM_RAYS, KEY_RAYS, KEY_RAYS].map((n) => (1 / n).toFixed(8)).join(", ")});
// How high the leaf would lie at x: its bed on the left, on the right.
float bed(float x) { if (uSaddle.x > 0.0) return saddle(x); vec2 b = x < 0.0 ? uBed.xy : uBed.zw; float t = 1.0 - min(abs(x) / GUTTER, 1.0); return b.x + b.y * (1.0 - t * t * t); }
void main() {
  bool table = gl_InstanceID >= ${KEY_RAYS + ROOM_RAYS};
  int n = table ? gl_InstanceID - ${KEY_RAYS + ROOM_RAYS} : gl_InstanceID;
  vec2 ray = uRays[n], q;
  float i = float(n);
  // (At the spine it is in the binding. Which of the two piles it would be on there is a matter of rounding.)
  bool foot = aUV.x < 1e-4;
  vLift = foot ? 0.0 : aPosition.z - bed(aPosition.x);
  if (table) {
    // At the spine the leaf stands in the pile, and the pile on the table: no
    // light gets in under it. (uHinge: how far it has lifted there.)
    q = aPosition.xy + ray * (foot ? 0.0 : max(aPosition.z + (uSaddle.x > 0.0 ? uSaddle.w : TABLE), 0.0));
    if (foot) vLift = max(vLift, uHinge);
  } else {
    // Where the ray comes down on paper that is itself lower along the spine.
    q = aPosition.xy + ray * max(vLift, 0.0);
    q = aPosition.xy + ray * (foot ? 0.0 : max(aPosition.z - bed(q.x), 0.0));
  }
  vLeast = vec2(mix(${CAST_START.toFixed(4)}, ${CAST_FULL.toFixed(4)}, fract(i * 1.4142136 + 0.5)), fract(i * 2.2360680 + 0.5));
  vShare = SHARES * (table ? vec4(0.0, 0.0, 0.0, 1.0) : n < ${KEY_RAYS} ? vec4(1.0, 0.0, 1.0, 0.0) : vec4(0.0, 1.0, 0.0, 0.0));
  vec2 shake = fract(vec2(i) * vec2(1.7320508, 2.6457513)) - 0.5;
  gl_Position = vec4(((q - uMaskMin) / uMaskSize + shake / uMaskCells) * 2.0 - 1.0, 0.98 - 1.96 * float(gl_InstanceID) / ${(KEY_RAYS * 2 + ROOM_RAYS).toFixed(1)}, 1.0);
}`

export const maskFragment = `${common}
in float vLift;
flat in vec2 vLeast;
flat in vec4 vShare;
out vec4 outColor;
void main() {
  if (vLift < vLeast.x) discard;
  outColor = vShare * vec4(1.0, 1.0, vLift > vLeast.y ? 1.0 : 0.0, 1.0);
}`
