// Draws the paper: one key light, a soft box from the upper left, and the room round it.
// Shadows are worked out, not blurred: for every point, how much of the soft box and of the
// room each sheet stands in front of, from where the sheet's own edges are. Nothing is random:
// the same frame is the same picture.
import { COLUMNS, ROWS, STAPLE_LENGTH, sheetIndices, stapleMesh } from "./model.js"

const ACROSS = 40, DOWN = 26 // the table is drawn in as many patches
const HEAD = `#version 300 es
precision highp float; precision highp int;
`
const COLOR = `
vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
vec3 srgb(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
vec3 shoulder(vec3 c) { vec3 k = vec3(0.94); return mix(c, k + 0.06 * tanh((c - k) / 0.06), step(k, c)); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`
const VERTEX = `${HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aS;
uniform mat4 uVP; uniform mat4 uM;
out vec3 vP; out vec3 vN; out vec2 vS;
void main() { vec4 p = uM * vec4(aP, 1.0); vP = p.xyz; vN = mat3(uM) * aN; vS = aS; gl_Position = uVP * p; }`

// The sheets as the light sees them, one tile for each piece of a sheet that faces it one
// way (a folded sheet has two, split where it turns over). A tile does not hold a picture of
// the piece but its measures: how far this place is from each of its four edges (uEdges),
// less than nothing beyond them, how high those edges lie (uRises), how high the piece itself
// lies there and which part of the print it is (uWhere). They change evenly from texel to
// texel, over the edges too, so they can be read anywhere in between without a step, and an
// edge is as sharp as it is.
const CASTV = `${HEAD}
uniform highp sampler2D uNet; uniform vec2 uSlope, uTall; uniform ivec2 uFrom[12]; uniform vec4 uAxes[6], uReach[6], uEnds[12], uTile[12], uPlane[12];
out vec4 vEdges; out vec4 vRises; out vec4 vWhere;
const int WIDE = ${COLUMNS + 3}, TALL = ${ROWS + 3}, LAST = ${ROWS};
vec4 net(int k, int c, int r, int half_) { return texelFetch(uNet, ivec2(c * 2 + half_, k * ${ROWS + 1} + r), 0); }
vec2 down(vec3 p) { return p.xy - uSlope * p.z; }
void main() {
  int i = gl_InstanceID, k = i >> 1, col = gl_VertexID % WIDE, row = gl_VertexID / WIDE, ca = uFrom[i].x, cb = uFrom[i].y;
  if (cb <= ca) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  int c = clamp(col - 1, ca, cb), r = clamp(row - 1, 0, LAST);
  vec3 p = net(k, c, r, 0).xyz, pa = net(k, ca, r, 0).xyz, pb = net(k, cb, r, 0).xyz, p0 = net(k, c, 0, 0).xyz, p1 = net(k, c, LAST, 0).xyz; vec2 q = down(p), across = uAxes[k].xy, along = uAxes[k].zw;
  float a = dot(down(pa), across), b = dot(down(pb), across), rim = uPlane[i].w;
  // round the piece a rim, at the height of its edge
  if (col == 0) q += across * (a <= b ? -rim : rim); else if (col == WIDE - 1) q += across * (a <= b ? rim : -rim);
  if (row == 0) q -= along * rim; else if (row == TALL - 1) q += along * rim;
  float w = dot(q, across), level = dot(uPlane[i].xyz, vec3(q, 1.0));
  // Turned edge on to the light a piece is all heights at one place, and its upper and lower
  // edge run along it: there it counts as high as its middle, and they as soft as they are long.
  float thin = 1.0 - smoothstep(0.05, 0.3, abs(a - b));
  vec3 a0 = net(k, ca, 0, 0).xyz, b0 = net(k, cb, 0, 0).xyz, a1 = net(k, ca, LAST, 0).xyz, b1 = net(k, cb, LAST, 0).xyz;
  vec2 lower = mix(down(p0), 0.5 * (down(a0) + down(b0)), thin), upper = mix(down(p1), 0.5 * (down(a1) + down(b1)), thin), soft = thin * 0.5 * abs(vec2(dot(down(b0) - down(a0), along), dot(down(b1) - down(a1), along))) / uReach[k].zw;
  // the two edges across, as they lie from here (one side is less than nothing, the other more), the two along
  vEdges = vec4(a - w, b - w, dot(q - lower, uEnds[i].xy), dot(upper - q, uEnds[i].zw));
  vRises = vec4(pa.z, pb.z, mix(p0.z, 0.5 * (a0.z + b0.z), thin) + soft.x, mix(p1.z, 0.5 * (a1.z + b1.z), thin) + soft.y) - level;
  // the print, and how much of it lies in one length across: the more, the more it is turned away (measured wider than a crease)
  int l = max(c - 8, ca), h = min(c + 8, cb); float print = net(k, h, r, 1).z - net(k, l, r, 1).z, width = abs(dot(down(net(k, h, r, 0).xyz) - down(net(k, l, r, 0).xyz), across));
  vWhere = vec4(mix(p.z, 0.5 * (pa.z + pb.z), thin) - level, net(k, c, r, 1).zw, clamp(print / max(width, 1e-5), 1.0, 40.0));
  vec2 uv = ((q - uTile[i].xy) * uTile[i].zw + vec2(float(i & 3), float(i >> 2))) * vec2(0.5, 0.66666667) - 1.0;
  gl_Position = vec4(uv, 1.0 - 2.0 * (p.z - uTall.x) * uTall.y, 1.0);
}`
const CASTF = `${HEAD}
in vec4 vEdges; in vec4 vRises; in vec4 vWhere; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main() { o0 = vEdges; o1 = vWhere; o2 = vRises; }`
// The silver of each sheet's two pages, small, for the light that comes through the film.
const COVERV = `${HEAD}
out vec2 vU; void main() { vU = vec2(gl_VertexID % 2, gl_VertexID / 2); gl_Position = vec4(vU * 2.0 - 1.0, 0.0, 1.0); }`
const COVERF = `${HEAD}
in vec2 vU; uniform sampler2D uL, uR; uniform float uFilm; out vec4 o;
void main() {
  vec2 g1 = vec2(2.0 * dFdx(vU.x), 0.0), g2 = vec2(0.0, dFdy(vU.y)); float x = vU.x * 2.0;
  float g = x < 1.0 ? textureGrad(uL, vec2(x, 1.0 - vU.y), g1, g2).g : textureGrad(uR, vec2(x - 1.0, 1.0 - vU.y), g1, g2).g;
  o = vec4(clamp((g * 255.0 - 20.0) / 178.0, 0.0, 1.0) * uFilm);
}`

const LIGHTING = `
uniform highp sampler2D uEdges, uWhere, uRises, uNet;
uniform mediump sampler2DArray uSilver;
uniform vec4 uTile[12], uPlane[12], uAxes[6], uReach[6], uPost[72], uBall[6], uGrain[6], uBare[6], uFace[6], uSize[6], uWire[24], uCurls[24];
uniform int uPieces, uFlat, uKeyFrom, uWires, uSelf, uCurl;
uniform vec2 uSlope, uLets, uDark;
uniform vec3 uLight, uEye;
uniform float uAmbient, uKey, uGain, uShade, uPile, uTurn;
// How much of the soft box lies on this side of a line that passes x of its radii from its middle.
vec4 part(vec4 x) { x = clamp(x, -1.0, 1.0); vec4 y = x * x; return 0.5 + x * (0.9375 - y * (0.625 - 0.1875 * y)); }
// What a sheet stands in front of is a box, in shares of the light: from x to y across it, from z to w along it.
float area(vec4 b) { vec2 s = max(b.yw - b.xz, 0.0); return s.x * s.y; }
float shared(vec4 a, vec4 b) { vec2 s = max(min(a.yw, b.yw) - max(a.xz, b.xz), 0.0); return s.x * s.y; }
// How the sheets add up. They keep the same light from a point, not each its own: where one
// lies along the one before (alike), what both stand in front of counts once (open: the share
// nothing stands in front of yet). What a sheet lets through is taken off what was still
// there to go through it: all of the light where it is the first, less where it is not.
struct Sum { vec2 light; float open, last; vec4 box; };
int lowest(int bits) { return int(log2(float(bits & -bits)) + 0.5); }
Sum none() { return Sum(vec2(1.0), 1.0, 0.0, vec4(0.0)); }
void add(inout Sum s, vec4 box, float much, vec2 lets, float alike) {
  float both = mix(much * s.last, min(shared(box, s.box), min(much, s.last)), alike), was = s.open, shut = 1.0 - was;
  s.open *= clamp(1.0 - (much - both) / max(1.0 - s.last, 0.02), 0.0, 1.0);
  float fresh = was - s.open; s.light -= (1.0 - lets) * (fresh + min(max(much - fresh, 0.0), shut) * (s.light - was) / max(shut, 1e-4)); s.last = much; s.box = box;
}

// How far a sheet has come off the table: a pile of leaves is loose paper up to a hand's
// breadth, a single sheet stands clear as soon as it is lifted.
float loose(int k, float h) { return uBare[k].z > 0.5 ? smoothstep(0.08, 0.45, h) : smoothstep(0.0, 0.08, h); }
// Piece i, seen from p along the light (q: where that comes down). at: the place on the print, how high it is above p, how much of the print goes by in one length.
vec4 inFront(int i, vec3 p, vec2 q, out vec4 at) {
  vec2 uv = (q - uTile[i].xy) * uTile[i].zw; at = vec4(0.0);
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return vec4(0.0);
  uv = (uv + vec2(float(i & 3), float(i >> 2))) * vec2(0.25, 0.33333333);
  float level = dot(uPlane[i].xyz, vec3(q, 1.0)) - p.z; vec4 w = textureLod(uWhere, uv, 0.0), e = textureLod(uRises, uv, 0.0) + level; float h = w.x + level;
  // nothing of it is higher than p; or it sags below p between two higher edges
  if (h <= 0.0015 && (max(e.x, e.y) <= 0.0015 || min(e.x, e.y) > 0.0)) return vec4(0.0);
  // Each edge is as soft as it is high. (That of a loose sheet on the table is never harder
  // than this, as in the site's booklets.) An edge lower than p takes no part: there the
  // sheet comes down past p, on this side of it or, if it lies below p here, on the other.
  vec4 d = textureLod(uEdges, uv, 0.0), r = max(uReach[i >> 1] * max(e, 1e-4), 0.04 * uPile * (1.0 - loose(i >> 1, h)));
  // Past its upper or its lower end the foot of a standing sheet has no part in it, only what is higher.
  r.xy = max(r.xy, 1.2 * uReach[i >> 1].x * max(r.z - d.z, r.w - d.w)); vec4 x = d / r;
  if (e.x <= 0.0) x.x = (h > 0.0 ? d.x : d.y) < 0.0 ? -1.0 : 1.0; if (e.y <= 0.0) x.y = (h > 0.0 ? d.y : d.x) < 0.0 ? -1.0 : 1.0;
  x = part(x); at = vec4(w.yz, h, w.w);
  return vec4(min(x.x, x.y), max(x.x, x.y), 1.0 - x.z, x.w);
}
// The page that is being turned (uCurl) bends, and stands edge on to the light on its way. For
// the table it is taken as strips from post to post instead (uCurls: their two ends, and the place on the
// print). Seen from p each strip is a piece of plane laid over the soft box, and what it covers
// of it is summed up along its sides, as one measures a field by walking round it.
// Folded over itself the page counts once.
float side(vec2 a, vec2 b) {
  float y0 = clamp(a.y, -1.0, 1.0), y1 = clamp(b.y, -1.0, 1.0), way = y1 - y0; if (abs(way) < 1e-6) return 0.0;
  vec3 y = 0.5 * (y0 + y1) + 0.5 * way * vec3(-0.7745967, 0.0, 0.7745967), x = clamp(a.x + (y - a.y) * (b.x - a.x) / (b.y - a.y), -1.0, 1.0), xx = x * x, d = 1.0 - y * y;
  return dot((0.5 + x * (0.9375 - xx * (0.625 - 0.1875 * xx))) * d * d, vec3(5.0, 8.0, 5.0) / 18.0) * 0.9375 * way;
}
vec4 curled(vec3 p, out vec4 at) {
  at = vec4(0.0); vec2 window = (p.xy - uSlope * p.z - uTile[2 * uCurl].xy) * uTile[2 * uCurl].zw; if (min(window.x, window.y) <= 0.0 || max(window.x, window.y) >= 1.0) return vec4(0.0);
  vec4 a = uAxes[uCurl], reach = uReach[uCurl], sum = vec4(0.0); vec2 take = vec2(0.0), l0 = vec2(0.0), u0 = vec2(0.0), far = vec2(1.0, -1.0); vec4 was = vec4(0.0); float g0 = 0.0, seen = 0.0;
  for (int j = 0; j < 12; j++) {
    vec4 A = uCurls[j * 2], B = uCurls[j * 2 + 1]; A.xyz -= p; B.xyz -= p; vec2 qa = A.xy - uSlope * A.z, qb = B.xy - uSlope * B.z, ha = reach.xz * max(A.z, 1e-3), hb = reach.xz * max(B.z, 1e-3);
    vec2 l1 = vec2(dot(qa, a.xy), dot(qa, a.zw)), u1 = vec2(dot(qb, a.xy), dot(qb, a.zw)); float v = clamp(-l1.y / max(u1.y - l1.y, 1e-4), 0.0, 1.0); l1 /= ha; u1 /= hb;
    float g1 = side(l1, u1); vec4 now = vec4(A.w, v, max(mix(A.z, B.z, v), 0.0), 0.0);
    if (j > 0) {
      float turn = side(l0, l1) + g1 - side(u0, u1) - g0, much = abs(turn); if (turn > 0.0) take.x += much; else take.y += much;
      sum += vec4(0.5 * (now.xyz + was.xyz), 1.0) * much; seen += min(much * 8.0, 1.0) * abs(now.x - was.x);
      vec2 x = vec2(mix(l0.x, u0.x, was.y), mix(l1.x, u1.x, v)); far = vec2(min(far.x, min(x.x, x.y)), max(far.y, max(x.x, x.y)));
    }
    l0 = l1; u0 = u1; g0 = g1; was = now;
  }
  if (sum.w <= 1e-5) return vec4(0.0);
  at = vec4(sum.xyz / sum.w, clamp(seen / max(2.0 * reach.x * sum.z / sum.w, 1e-4), 1.0, 40.0));
  // as a box of the same size, as wide as it is
  vec2 x = part(vec4(far, 0.0, 0.0)).xy; float less = 0.25 * min(take.x, take.y), much = 0.5 * (take.x + take.y + sqrt((take.x - take.y) * (take.x - take.y) + less * less)), tall = min(much / max(x.y - x.x, 1e-4), 1.0); return vec4(x, 0.5 - 0.5 * tall, 0.5 + 0.5 * tall);
}
// Its shadow comes little by little: a sheet that lies on another throws nothing yet, and a
// loose one on the table less than half (both as in the site's booklets).
float strength(int k, float h) { return smoothstep(0.0015, 0.009, h) * mix(1.0, mix(0.42, 1.0, loose(k, h)), uPile); }
// What a sheet lets through where the light meets it: silver nothing, film the red (x) and
// hardly any of the rest (y). Two plies once it is folded, and all that lies pressed under it.
// (Lying on the table, what it lets through falls under the sheet itself: beside it the shadow is plain.)
float bare(int k, vec2 at, float lod) {
  vec3 u = vec3(0.5 + 0.5 * at.x, at.y, float(k)); vec3 d = vec3(0.5, -0.5, 0.0) * exp2(lod) / 256.0;
  return 1.0 - 0.25 * (textureLod(uSilver, u + d.xxz, lod).r + textureLod(uSilver, u + d.xyz, lod).r + textureLod(uSilver, u + d.yxz, lod).r + textureLod(uSilver, u + d.yyz, lod).r);
}
vec2 through(int k, vec4 at) {
  float lod = clamp(log2(at.z * uReach[k].x * at.w * 80.0 + 1e-4), 0.0, 8.0); float back = 0.05 + 0.95 * pow(1.0 - uLight.z / at.w, 5.0);
  // its two faces send some of the light back, and nearly all where it only grazes them
  vec2 pass = uLets * (1.0 - back) * (1.0 - back), lets = pass * bare(k, at.xy, lod);
  if (uBare[k].z > 0.5) lets *= pass * bare(k, vec2(-at.x, at.y), lod) * uBare[k].w;
  return lets * mix(1.0, smoothstep(0.03, 0.3, at.z), uPile);
}
// The share of the soft box that is seen from p (red, the rest). from: the sheets that may
// stand in between, a bit each; self, mine: the sheet and the piece of it that p is on.
vec2 keyLight(vec3 p, int from, int self, int mine) {
  if (from == 0 && uWires == 0) return vec2(1.0);
  vec2 q = p.xy - uSlope * p.z; Sum sum = none(); int up = -1;
  for (; from != 0; from &= from - 1) {
    int k = lowest(from); float alike = fract(uGrain[k].w) * 2.0; if (int(uGrain[k].w) != up) sum.last = 0.0; up = k;
    vec4 at, at2, b = vec4(0.0), b2; float c = 0.0; vec2 lets = vec2(0.0);
    if (k != self || mine == 1) { if (k == uCurl && uPile > 0.5) b = curled(p, at); else b = inFront(2 * k, p, q, at); c = area(b) * strength(k, at.z); if (c > 0.0) lets = through(k, at); }
    if ((uPieces >> 2 * k + 1 & 1) == 1 && (k != self || mine == 0)) {
      b2 = inFront(2 * k + 1, p, q, at2); float c2 = area(b2) * strength(k, at2.z);
      if (c2 > 0.0) {
        vec2 lets2 = through(k, at2); float both = c > 0.0 ? min(shared(b, b2), min(c, c2)) : 0.0, all = c + c2 - both;
        lets = ((c - both) * lets + (c2 - both) * lets2 + both * lets * lets2) / all; b = c > 0.0 ? vec4(min(b.x, b2.x), max(b.y, b2.y), min(b.z, b2.z), max(b.w, b2.w)) : b2; c = all;
      }
    }
    if (c > 0.0) add(sum, b, min(c, 1.0), lets, alike); else sum.last = 0.0;
  }
  vec2 light = sum.light;
  // the staples: a crown and two legs each
  for (int i = 0; i < uWires; i += 2) {
    vec3 a = uWire[i].xyz - p, b = uWire[i + 1].xyz - p; vec2 qa = a.xy - uSlope * a.z, qb = b.xy - uSlope * b.z, t = qb - qa; float l = length(t); if (l < 1e-5) continue; t /= l;
    float y0 = dot(qa, t), h = mix(a.z, b.z, clamp(-y0 / l, 0.0, 1.0)); if (h <= 0.0005) continue;
    float r = 0.24 * h, x = qa.x * t.y - qa.y * t.x; vec4 d = part(vec4(x + uWire[i].w, x - uWire[i].w, y0 + l, y0) / r);
    light *= 1.0 - (d.x - d.y) * (d.z - d.w) * smoothstep(0.0005, 0.002, h);
  }
  return light;
}
vec2 shaded(vec2 light) { return 1.0 - uShade * (1.0 - light); }
`
const ROOM = `
// The most sheet k can take up of the room from there (c: its middle, from p; n: the way p
// faces), by how large it is, how far off its nearest part, how high over the paper and how much edge on; and by how low over the horizon it stays.
float most(int k, vec3 c, vec3 n) {
  vec3 f = uFace[k].xyz, g = uGrain[k].xyz; float tip = dot(f, n), up = dot(c, f), rise = dot(c, n) + uBall[k].w * sqrt(max(1.0 - tip * tip, 0.0)) + uSize[k].z; if (rise <= 0.0) return 0.0;
  vec3 off = max(abs(vec3(dot(c, cross(g, f)), dot(c, g), up)) - uSize[k].xyz, 0.0); float d = dot(off, off);
  return min(uSize[k].w * rise * (abs(up) + uFace[k].w) / (d * d + 1e-5), d > rise * rise ? 0.5 - 0.5 * sqrt(1.0 - rise * rise / d) : 1.0);
}
// The share of the room that is seen from p, which faces n: every sheet as posts with flat
// paper between them (one strip if it is flat, else four or five), each strip for the angle it takes
// up. A sheet also gives light back: its lit side about as much as it takes away.
vec2 roomLight(vec3 p, vec3 n, int from, int self, int mine, float v) {
  if (from == 0) return vec2(1.0);
  Sum sum = none(); int up = -1;
  for (; from != 0; from &= from - 1) {
    int k = lowest(from); float alike = fract(uGrain[k].w) * 2.0; if (int(uGrain[k].w) != up) sum.last = 0.0; up = k;
    float full = most(k, uBall[k].xyz - p, n); if (full <= 0.008) { sum.last = 0.0; continue; }
    vec3 g = uGrain[k].xyz, t = normalize(g - n * dot(g, n) + 1e-5 * uLight), a = cross(t, n);
    vec2 take = vec2(0.0), was = vec2(0.0); vec4 b = vec4(1.0, 0.0, 0.0, 0.0), ends = vec4(0.0); float all = 0.0;
    int first = k == self && mine == 0 ? 2 : 0, last = k == self && mine == 1 ? 2 : (uFlat >> k & 1) == 1 ? 1 : uBare[k].z > 0.5 ? 5 : 4;
    for (int i = first; i <= last; i++) {
      // the post, in the plane across it (x, and how high it stands where it is nearest) and its two ends (y, height)
      vec3 e0 = uPost[k * 12 + i * 2].xyz - p, e1 = uPost[k * 12 + i * 2 + 1].xyz - p;
      vec4 end = vec4(dot(e0, t), dot(e1, t), dot(e0, n) - 0.001, dot(e1, n) - 0.001); // what only touches it takes nothing
      vec2 now = mix(vec2(dot(e0, a), end.z), vec2(dot(e1, a), end.w), clamp(-end.x / max(end.y - end.x, 1e-4), 0.0, 1.0));
      // its own other half is as near as a hair: that one is looked up where it really lies
      if (k == self) { int c = i == 2 ? 28 : i == 0 ? 0 : i == 1 ? 22 : i == 3 ? 34 : 56; float r = v * 24.0, r0 = min(floor(r), 23.0); vec3 m = mix(texelFetch(uNet, ivec2(c * 2, self * 25 + int(r0)), 0).xyz, texelFetch(uNet, ivec2(c * 2, self * 25 + int(r0) + 1), 0).xyz, r - r0) - p; now = vec2(dot(m, a), dot(m, n) - 0.001); }
      if (i > first && (now.y > 0.0 || was.y > 0.0)) {
        // the strip up to here: from angle to angle (what lies lower than the paper itself is cut off),
        // and in the middle between them how far it reaches to both ends
        vec2 d = now - was; float cut = sign(was.x + d.x * was.y / (was.y - now.y + 1e-9));
        float s0 = was.y > 0.0 ? was.x * inversesqrt(dot(was, was)) : cut, s1 = now.y > 0.0 ? now.x * inversesqrt(dot(now, now)) : cut, turn = 0.5 * (s1 - s0), m = 0.5 * (s0 + s1);
        vec2 way = vec2(m, sqrt(max(1.0 - m * m, 0.0))); float off = (was.x * d.y - was.y * d.x) / (way.x * d.y - way.y * d.x + 1e-9), u = clamp(dot(way * off - was, d) / (dot(d, d) + 1e-9), 0.0, 1.0);
        vec4 e = mix(ends, end, u); float x = mix(was.x, now.x, u);
        if (e.z < 0.0 && e.w > 0.0) { e.x = mix(e.x, e.y, e.z / (e.z - e.w)); e.z = 0.0; } else if (e.w < 0.0 && e.z > 0.0) { e.y = mix(e.y, e.x, e.w / (e.w - e.z)); e.w = 0.0; }
        vec2 y = 0.5 + 0.5 * e.xy * inversesqrt(e.xy * e.xy + 0.617 * (x * x + e.zw * e.zw) + 1e-9);
        float lit = uPost[k * 12 + i * 2 - 2].w, piece = abs(turn), takes = piece * max(y.y - y.x, 0.0) * mix(uDark.x, uDark.y, smoothstep(0.0, 0.4, turn > 0.0 ? -lit : lit));
        if (turn > 0.0) take.x += takes; else take.y += takes;
        b = vec4(min(b.x, 0.5 + 0.5 * min(s0, s1)), max(b.y, 0.5 + 0.5 * max(s0, s1)), b.zw + y * piece); all += piece;
      }
      was = now; ends = end;
    }
    b.zw /= max(all, 1e-6); float takes = max(take.x, take.y) * smoothstep(0.008, 0.02, full);
    if (takes > 1e-4) add(sum, b, min(takes, 1.0), uBare[k].xy * mix(1.0, smoothstep(0.03, 0.3, dot(uBall[k].xyz - p, n)), uPile), alike); else sum.last = 0.0;
  }
  return sum.light;
}
`
// Red PET film printed with one metallic silver, the recipe of the site's own mockup
// (print-paper-shaders.js, filmShade; stock redPetSilver). The pages are silver coverage:
// their green runs from bare film to full silver. Added here, because this film is also
// seen from low angles and from behind: a long light and a lit wall at the back of the room, the film's
// unprinted side (the silver is then a mirror behind red glass), and one open sheet over
// the light page, which is brighter than two plies in a book.
const FILM = `
uniform float uFilm, uClosed; uniform vec3 uPass, uCentre;
const float FILM_G = 20.0 / 255.0, SILVER_G = 198.0 / 255.0;
float silverOf(vec3 c) { return clamp((c.g - FILM_G) / (SILVER_G - FILM_G), 0.0, 1.0); }
float ggx(vec3 n, vec3 l, vec3 v, float a2) {
  vec3 h = normalize(l + v); float nh = max(dot(n, h), 0.0), nv = max(dot(n, v), 1e-3), nl = max(dot(n, l), 0.0);
  float d = a2 / (3.14159265 * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
  return d * nl * 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2) + 1e-4);
}
const vec3 BACK = vec3(0.12, 0.80, 0.588), WALL = vec3(-0.225, 0.935, -0.273), LEFT = vec3(-0.87, 0.12, 0.478), RIGHT = vec3(0.90, 0.15, 0.409);
float lobe(vec3 r, vec3 l, float spread) { return pow(max(dot(r, l), 0.0), spread); }
float studio(vec3 r, float spread, float room) {
  float ceiling = 0.07 + 0.2 * smoothstep(-0.2, 1.0, r.z);
  return (ceiling + 0.5 * lobe(r, uLight, spread) + 0.42 * lobe(r, BACK, spread * 1.6) + 0.6 * lobe(r, WALL, spread * 1.5) + 0.36 * (lobe(r, LEFT, spread * 1.3) + lobe(r, RIGHT, spread * 1.3))) * room;
}
vec3 filmShade(float silver, float under, vec3 n, bool front, float key, float room) {
  vec3 T = uPass, T2 = T * T, v = normalize(uEye - vP), l = uLight;
  // No sheet is truly flat. Bent by a hair, it is never lit all at once: a light goes over it as a band.
  vec3 b = normalize(n + 0.075 * (vP - uCentre)), r = reflect(-v, b);
  float lit = uAmbient * (0.62 + 0.38 * n.z) * room + uKey * max(dot(n, l), 0.0) * key;
  vec3 d1 = dFdx(n), d2 = dFdy(n); float wide = min(2.0 * (dot(d1, d1) + dot(d2, d2)), 0.18), k = uKey * 2.5 * key;
  float nv = max(dot(n, v), 1e-3), hv = max(dot(normalize(l + v), v), 0.0);
  vec3 metal = vec3(0.62, 0.63, 0.66), metalF = metal + (1.0 - metal) * pow(1.0 - hv, 5.0);
  vec3 top = metalF * (studio(r, 5.0, room) + 0.3 * min(ggx(b, l, v, 0.007 + wide) * k, 2.0)) + 0.07 * lit;
  float filmF = 0.059 + 0.941 * pow(1.0 - hv, 5.0);
  vec3 sheen = vec3(min(filmF * ggx(b, l, v, 0.0016 + wide) * k, 0.2) + (0.059 + 0.941 * pow(1.0 - nv, 5.0)) * studio(r, 40.0, room) * 0.3);
  vec3 mirror = metalF * (studio(r, 14.0, room) + 0.3 * min(ggx(b, l, v, 0.004 + wide) * k, 1.6)) + 0.05 * lit;
  vec3 open = vec3(0.36) * lit, book = T2 * T2 * 0.5 * lit;
  vec3 through = T2 * mix(mix(open, book, uClosed), T2 * mirror, under);
  through += max(-dot(n, l), 0.0) * uKey * T * (1.0 - under) * (1.0 - 0.6 * uClosed) * 0.6 * room;
  top = 1.0 - exp(-1.5 * top); // the highlight rolls off long before it is white: it stays a metal
  return front ? mix(sheen + through, top, silver) : sheen + mix(through, T2 * mirror, silver);
}
`
const SHEET = `${HEAD}
in vec3 vP; in vec3 vN; in vec2 vS; out vec4 o;
uniform sampler2D uL, uR; uniform vec3 uTint; uniform float uBlank, uReveal; uniform vec4 uWipe; uniform sampler2D uRoom; uniform int uAlone;
${COLOR}${LIGHTING}${FILM}
vec3 art(float s, float v, vec2 g1, vec2 g2) {
  return s < 0.0 ? textureGrad(uL, vec2(clamp(1.0 + s, 0.0005, 0.9995), 1.0 - v), g1, g2).rgb : textureGrad(uR, vec2(clamp(s, 0.0005, 0.9995), 1.0 - v), g1, g2).rgb;
}
// The room's light where this is, from the picture made of it beforehand (ROOMF): a cubic
// B-spline through its texels, in four reads.
vec2 roomHere(bool front) {
  int i = uSelf * 4 + (vS.x < 0.0 ? 0 : 2) + (front || uClosed >= 1.0 ? 0 : 1); vec2 at = vec2(vS.x < 0.0 ? 1.0 + vS.x : vS.x, vS.y) * vec2(60.0, 124.0) + 1.5, b = floor(at), f = at - b, g = 1.0 - f, o = vec2(float(i & 7) * 64.0, float(i >> 3) * 128.0);
  vec2 w0 = g * g * g / 6.0, w1 = (4.0 + f * f * (3.0 * f - 6.0)) / 6.0, w3 = f * f * f / 6.0, h = w0 + w1, k = 1.0 - h, p0 = (o + b - 0.5 + w1 / h) / vec2(512.0, 384.0), p1 = (o + b + 1.5 + w3 / k) / vec2(512.0, 384.0);
  return h.y * (h.x * textureLod(uRoom, p0, 0.0).xy + k.x * textureLod(uRoom, vec2(p1.x, p0.y), 0.0).xy) + k.y * (h.x * textureLod(uRoom, vec2(p0.x, p1.y), 0.0).xy + k.x * textureLod(uRoom, p1, 0.0).xy);
}
void main() {
  bool front = gl_FrontFacing; vec3 n = normalize(vN) * (front ? 1.0 : -1.0);
  vec2 g1 = vec2(dFdx(vS.x), dFdx(vS.y)) * 0.8, g2 = vec2(dFdy(vS.x), dFdy(vS.y)) * 0.8;
  vec3 a = art(vS.x, vS.y, g1, g2);
  int piece = (uClosed < 1.0 ? vS.x : -abs(vS.x)) < uTurn ? 0 : 1;
  if (uFilm > 0.5) {
    float under = uClosed > 0.001 ? silverOf(art(-vS.x, vS.y, 3.0 * vec2(-g1.x, g1.y), 3.0 * vec2(-g2.x, g2.y))) * uClosed : 0.0, nl = dot(n, uLight);
    if (!front && uClosed > 0.5) a = art(vS.x, vS.y, g1 * 40.0, g2 * 40.0);
    // Red and the rest of the light by themselves: under another sheet of film only red is left.
    vec2 key = shaded(keyLight(vP, uKeyFrom, uSelf, piece)), room = shaded(roomHere(front)); float silver = silverOf(a);
    // The metal mirrors the soft box as well (studio's first lobe): not where something hides it.
    vec3 r = reflect(-normalize(uEye - vP), normalize(n + 0.075 * (vP - uCentre))); room *= 1.0 - (1.0 - key) * 0.5 * lobe(r, uLight, 5.0) / studio(r, 5.0, 1.0);
    vec3 f = filmShade(silver, under, n, front, nl > 0.0 ? key.x : 0.0, room.x); if (uAlone == 0) f.gb = filmShade(silver, under, n, front, nl > 0.0 ? key.y : 0.0, room.y).gb;
    // The glow of the key light from behind (filmShade's) reaches it only where nothing stands in the way.
    f -= (1.0 - silver) * max(-nl, 0.0) * uKey * uPass * (1.0 - under) * (1.0 - 0.6 * uClosed) * 0.6 * room.xyy * (1.0 - key.xyy);
    o = vec4(srgb(shoulder(f * uGain)), 1.0); return;
  }
  float ink = clamp((1.0 - luma(a)) * 1.04, 0.0, 1.0);
  vec3 print = lin(a); print = 0.005 + 0.995 * print;
  if (!front) { print = vec3(1.0 - 0.05 * (1.0 - luma(lin(a)))); ink = 0.0; }
  print = mix(print, vec3(1.0), uBlank);
  vec3 albedo = print * uTint;
  float ndl = dot(n, uLight), key = ndl > 0.0 ? shaded(keyLight(vP, uKeyFrom, uSelf, piece)).y : 0.0, room = shaded(roomHere(front)).y;
  vec3 c = albedo * (uAmbient * (0.62 + 0.38 * n.z) * room + uKey * max(ndl, 0.0) * key);
  c += 0.16 * max(-ndl, 0.0) * uKey * uTint * (1.0 - 0.6 * ink) * (front ? 0.25 : 1.0) * room;
  vec3 v = normalize(uEye - vP), h = normalize(uLight + v); float nh = max(dot(n, h), 0.0), nv = max(dot(n, v), 1e-3), nl = max(ndl, 0.0);
  float a2 = 0.46, d = a2 / (3.14159 * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0)), vis = 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2) + 1e-4);
  float f = 0.035 + 0.965 * pow(1.0 - max(dot(h, v), 0.0), 5.0);
  c += min(d * vis * f * nl * uKey * 1.1 * key, 0.3);
  o = vec4(srgb(shoulder(c * uGain)), 1.0);
}`
// The room's light on every sheet, a tile of 64 × 128 for each half of it and each side one can
// see (uTiles: sheet, half, side), laid out as the page is, with a rim two texels wide.
const ROOMV = `${HEAD}
uniform highp sampler2D uNet; uniform ivec4 uTiles[24];
out vec3 vP; out vec3 vN; out float vV; flat out ivec4 vTile;
void main() {
  ivec4 t = uTiles[gl_InstanceID]; int col = gl_VertexID % 31, row = gl_VertexID / 31, c = clamp(col - 1, 0, ${COLUMNS / 2}) + t.y * ${COLUMNS / 2}, r = clamp(row - 1, 0, ${ROWS}), i = t.x * 4 + t.y * 2 + t.z;
  vec4 a = texelFetch(uNet, ivec2(c * 2, t.x * ${ROWS + 1} + r), 0), b = texelFetch(uNet, ivec2(c * 2 + 1, t.x * ${ROWS + 1} + r), 0);
  vec2 at = vec2(col == 0 ? 0.0 : col == 30 ? 64.0 : 2.0 + 60.0 * (b.z + float(1 - t.y)), row == 0 ? 0.0 : row == ${ROWS + 2} ? 128.0 : 2.0 + 124.0 * b.w);
  vP = a.xyz; vN = vec3(a.w, b.xy) * (t.z == 0 ? 1.0 : -1.0); vV = b.w; vTile = t; gl_Position = vec4((vec2(float(i & 7) * 64.0, float(i >> 3) * 128.0) + at) / vec2(256.0, 192.0) - 1.0, 0.0, 1.0);
}`
const ROOMF = `${HEAD}
in vec3 vP; in vec3 vN; in float vV; flat in ivec4 vTile; uniform int uBits[6]; out vec4 o;
${LIGHTING}${ROOM}
void main() {
  vec3 n = normalize(vN); vec2 room = roomLight(vP, n, uBits[vTile.x], -1, 0, 0.0);
  if (vTile.w == 1) room *= roomLight(vP, n, 1 << vTile.x, vTile.x, vTile.y, vV); // on the inside its own other half
  o = vec4(room, 0.0, 1.0);
}`
// The table: patches of the picture (aCell: which one, the sheets that count there for the
// soft box, for the room), each a net of 4 × 4, laid down where the table is seen through it.
const TABLEV = `${HEAD}
layout(location=3) in vec4 aCell; uniform mat4 uVP; uniform float uDeep;
out vec3 vP; out vec2 vRoom; flat out ivec2 vFrom;
${LIGHTING}${ROOM}
void main() {
  vec2 s = (aCell.xy + vec2(float(gl_VertexID % 5), float(gl_VertexID / 5)) * 0.25) / vec2(${ACROSS}.0, ${DOWN}.0) * 2.0 - 1.0; mat4 m = uVP;
  vec2 a = vec2(m[0][0], m[1][0]) - s.x * vec2(m[0][3], m[1][3]), b = vec2(m[0][1], m[1][1]) - s.y * vec2(m[0][3], m[1][3]), e = vec2((s.x * m[2][3] - m[2][0]) * uDeep + s.x * m[3][3] - m[3][0], (s.y * m[2][3] - m[2][1]) * uDeep + s.y * m[3][3] - m[3][1]);
  vP = vec3(vec2(e.x * b.y - a.y * e.y, a.x * e.y - e.x * b.x) / (a.x * b.y - a.y * b.x), uDeep); gl_Position = uVP * vec4(vP, 1.0); gl_Position.z = gl_Position.w;
  ivec2 from = ivec2(aCell.zw + 0.5); bool near = from.y >= 64; from.y &= 63; vRoom = near ? vec2(1.0) : roomLight(vP, vec3(0.0, 0.0, 1.0), from.y, -1, 0, 0.0); vFrom = ivec2(from.x, near ? from.y : 0);
}`
const TABLE = `${HEAD}
in vec3 vP; in vec2 vRoom; flat in ivec2 vFrom; out vec4 o;
uniform vec2 uFade; uniform float uDense;
${COLOR}${LIGHTING}${ROOM}
// Light lost on the table darkens the page's own ground (#dadada); the red that comes through the film is laid over it.
void main() {
  vec2 lost = (1.0 - uAmbient) * (1.0 - keyLight(vP, vFrom.x, -1, 0)) + uAmbient * (1.0 - vRoom * roomLight(vP, vec3(0.0, 0.0, 1.0), vFrom.y, -1, 0, 0.0));
  vec3 lit = mix(vec3(1.0), srgb(1.0 - max(lost - 0.004, 0.0).xyy), uDense * smoothstep(uFade.x, uFade.y, vP.x)); float a = 1.0 - min(lit.x, lit.y);
  // half a level to and fro from pixel to pixel, or a long soft edge would show the levels as rings
  o = vec4((lit - (1.0 - a)) * 0.855, a > 0.0 ? a + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0 : 0.0);
}`
const STEEL = `${HEAD}
in vec3 vP; in vec3 vN; in vec2 vS; out vec4 o; uniform float uAir;
${COLOR}${LIGHTING}
void main() {
  vec3 n = normalize(vN), v = normalize(uEye - vP), r = reflect(-v, n);
  float key = 1.0 - 0.8 * (1.0 - shaded(keyLight(vP + vec3(0.0, 0.0, 0.004), uKeyFrom, -1, 0)).y), sky = 0.16 + 0.5 * smoothstep(-0.3, 1.0, r.z);
  float box = pow(max(dot(r, uLight), 0.0), 7.0) * 1.5 * key;
  float lit = smoothstep(0.0, 0.8, dot(n, vec3(-0.62, 0.31, 0.72)));
  vec3 c = mix(vec3(0.78, 0.79, 0.82) * (sky + box) + 0.05, mix(vec3(0.006, 0.013, 0.026), vec3(0.72, 0.74, 0.79), lit * lit), uAir);
  o = vec4(srgb(shoulder(c * uGain)), 1.0);
}`

// One track: a strip from leg to leg of a staple, with the two dashed hairlines on its edges,
// each one CSS pixel wide. Every dash is darkest at its lower end, so that even standing
// still it is going down. Rushing by, dashes run together, as they do for the eye (uDash.w:
// how much of a period they move in one frame). vU.x: from leg to leg, vU.y: up the track.
const TRACKV = `${HEAD}
uniform mat4 uVP; uniform vec3 uQ[4]; uniform vec2 uEnds; out vec2 vU;
void main() { vU = vec2(gl_VertexID % 2, gl_VertexID < 2 ? uEnds.x : uEnds.y); gl_Position = uVP * vec4(uQ[gl_VertexID], 1.0); }`
const TRACKF = `${HEAD}
in vec2 vU; uniform vec4 uDash; uniform float uAlpha, uWide; out vec4 o;
void main() {
  vec2 px = vec2(length(vec2(dFdx(vU.x), dFdy(vU.x))), length(vec2(dFdx(vU.y), dFdy(vU.y)))) + 1e-7;
  float f = mod(vU.y + uDash.z, uDash.x), leg = uDash.y, edge = min(vU.x, 1.0 - vU.x) / px.x;
  float dash = clamp(f / px.y + 0.5, 0.0, 1.0) * clamp((leg - f) / px.y + 0.5, 0.0, 1.0) * mix(1.0, 0.3, f / leg);
  float blur = max(smoothstep(0.3, 0.8, uDash.w), smoothstep(0.35, 0.8, px.y / uDash.x));
  float a = uAlpha * clamp(uWide - edge + 0.5, 0.0, 1.0) * mix(dash, 0.65 * leg / uDash.x, blur);
  o = vec4(vec3(0.0, 17.0, 34.0) / 255.0 * a, a);
}`

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const I4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])

// The scene is framed to the stage; the canvas may be taller than it, so that what
// leaves the stage (a sheet, a shadow) is not cut at an edge nobody drew.
let box = { W: 1440, H: 900, top: 170, stage: 730 }
export const setBox = (b) => { box = b }
export function camera({ target = [0, 0, 0], height = 7, tilt = 0, yaw = 0, roll = 0, fov = 26 }) {
  const f0 = fov * Math.PI / 180, dist = height / 2 / Math.tan(f0 / 2), f = 2 * Math.atan(Math.tan(f0 / 2) * box.H / box.stage), aspect = box.W / box.H, dx = 0, dy = ((box.top + box.stage / 2) * 2 - box.H) / box.H
  const eye = [target[0] + dist * Math.sin(yaw) * Math.sin(tilt), target[1] - dist * Math.cos(yaw) * Math.sin(tilt), target[2] + dist * Math.cos(tilt)]
  const z = [eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]].map((a) => a / dist)
  let up = [-Math.sin(yaw) * Math.cos(tilt), Math.cos(yaw) * Math.cos(tilt), Math.sin(tilt)]
  let x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]]
  if (roll) { const c = Math.cos(roll), s = Math.sin(roll), x2 = x.map((a, i) => a * c + up[i] * s); up = up.map((a, i) => a * c - x[i] * s); x = x2 }
  const view = [x[0], up[0], z[0], 0, x[1], up[1], z[1], 0, x[2], up[2], z[2], 0, -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]), -(up[0] * eye[0] + up[1] * eye[1] + up[2] * eye[2]), -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]), 1]
  const near = dist * 0.15, far = dist * 3 + 8, t = 1 / Math.tan(f / 2), nf = 1 / (near - far)
  const proj = [t / aspect, 0, 0, 0, 0, t, 0, 0, dx, dy, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]
  const vp = new Float32Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += proj[k * 4 + r] * view[c * 4 + k]; vp[c * 4 + r] = s }
  return { vp, eye, dist, px: box.stage / height, project: (p, w = box.W, h = box.H) => { const q = [0, 1, 2, 3].map((r) => vp[r] * p[0] + vp[4 + r] * p[1] + vp[8 + r] * p[2] + vp[12 + r]); return [(q[0] / q[3] + 1) / 2 * w, (1 - q[1] / q[3]) / 2 * h] } }
}

/* ---------- what the light needs to know of a sheet ---------- */
// The soft box is as large as in the site's booklets (print-paper-model.js, softBox): half
// of it takes up this angle. Its edge fades out a little further than a hard disc's.
const SOFT_BOX = 0.14, FADE = 1.35, FOLD = COLUMNS / 2, POSTS = { open: [0, 22, 28, 34, 56, 56], shut: [0, 1, 2, 4, 10, 28] }, CURLS = [0, 1, 2, 3, 4, 6, 8, 11, 14, 18, 22, 28]
const smoothed = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
const grid = (w, h) => { const out = new Uint16Array((w - 1) * (h - 1) * 6); let i = 0; for (let r = 0; r < h - 1; r++) for (let c = 0; c < w - 1; c++) { const a = r * w + c; for (const o of [0, 1, w, 1, w + 1, w]) out[i++] = a + o } return out }
const index = (c, r) => (r * (COLUMNS + 1) + c) * 8
// How far the light carries an edge that faces `d` sideways, for every unit it stands above
// the paper: more along the light's own way than across it.
const spreads = (d, L) => { const l = Math.hypot(L[0], L[1]) || 1, a = (d[0] * L[0] + d[1] * L[1]) / l, b = (d[1] * L[0] - d[0] * L[1]) / l; return FADE * SOFT_BOX * Math.hypot(a / L[2] ** 2, b / L[2]) }
function measured(s, L, slope, low, size) {
  const { v } = s, shut = (s.closed ?? 0) >= 1, last = shut ? FOLD : COLUMNS, X = (i) => v[i] - slope[0] * v[i + 2], Y = (i) => v[i + 1] - slope[1] * v[i + 2]
  // grain: the way its fold runs; along and across: that, as the light sees it, and square to it
  const grain = [0, 0, 0]; for (let c = 0; c <= last; c++) for (let j = 0; j < 3; j++) grain[j] += v[index(c, ROWS) + j] - v[index(c, 0) + j]
  const gl = Math.hypot(...grain) || 1; for (let j = 0; j < 3; j++) grain[j] /= gl
  let tx = grain[0] - slope[0] * grain[2], ty = grain[1] - slope[1] * grain[2]; { const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l }
  const ax = ty, ay = -tx, far = new Float64Array(last + 1)
  for (let c = 0; c <= last; c++) for (let r = 0; r <= ROWS; r += 6) { const i = index(c, r); far[c] += (X(i) * ax + Y(i) * ay) / 5 }
  // Where it turns over: the column from which the light sees it go back. A sheet that goes one way all along is one piece, and so is a folded leaf.
  let turn = last, most = Math.abs(far[last] - far[0]) + 0.001
  if (!shut) for (let c = 1; c < last; c++) { const d = Math.abs(far[c] - far[0]) + Math.abs(far[last] - far[c]); if (d > most) { most = d; turn = c } }
  const pieces = (turn === last ? [[0, last]] : [[0, turn], [turn, last]]).map(([a, b]) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, top = -1e9
    for (let r = 0; r <= ROWS; r++) for (let c = a; c <= b; c++) { const i = index(c, r), x = X(i), y = Y(i); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (v[i + 2] > top) top = v[i + 2] }
    // the rim has to hold the softest edge this piece can throw (softer yet when it is turned edge on, see CASTV)
    const slant = (r) => { const i = index(a, r), j = index(b, r), dx = X(j) - X(i), dy = Y(j) - Y(i); return (1 - smoothed((Math.abs(dx * ax + dy * ay) - 0.05) / 0.25)) * Math.abs(dx * tx + dy * ty) }
    const rim = Math.max(0.06, FADE * SOFT_BOX / L[2] ** 2 * (top - low) + 0.012) + Math.max(slant(0), slant(ROWS)), gx = rim * (Math.abs(ax) + Math.abs(tx)), gy = rim * (Math.abs(ay) + Math.abs(ty)), k = 1 + 6 / size, wx = (x1 - x0 + 2 * gx) * k, wy = (y1 - y0 + 2 * gy) * k
    // square to its lower and its upper edge
    const end = (r) => { const i = index(a, r), j = index(b, r), dx = X(j) - X(i), dy = Y(j) - Y(i), l = Math.hypot(dx, dy) || 1, sign = -dy * tx + dx * ty < 0 ? -1 : 1, t = smoothed((Math.abs(dx * ax + dy * ay) - 0.05) / 0.25), nx = tx + (-dy / l * sign - tx) * t, ny = ty + (dx / l * sign - ty) * t, n = Math.hypot(nx, ny) || 1; return [nx / n, ny / n] }
    // Heights are kept as what is left over a plane through the piece: small numbers, held exactly.
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; let n = 0, sx = 0, sy = 0, sz = 0, xx = 1e-3, xy = 0, yy = 1e-3, xz = 0, yz = 0
    for (let r = 0; r <= ROWS; r += 6) for (let c = a; c <= b; c++) { const i = index(c, r), x = X(i) - cx, y = Y(i) - cy, z = v[i + 2]; n++; sx += x; sy += y; sz += z; xx += x * x; xy += x * y; yy += y * y; xz += x * z; yz += y * z }
    xx -= sx * sx / n; yy -= sy * sy / n; xy -= sx * sy / n; xz -= sx * sz / n; yz -= sy * sz / n; const det = xx * yy - xy * xy || 1, px = (xz * yy - yz * xy) / det, py = (yz * xx - xz * xy) / det
    return { from: [a, b], box: [x0, y0, x1, y1], ends: [...end(0), ...end(ROWS)], tile: [cx - wx / 2, cy - wy / 2, 1 / wx, 1 / wy], plane: [px, py, (sz - px * sx - py * sy) / n - px * cx - py * cy, rim] }
  })
  const posts = new Float32Array(48), list = shut ? POSTS.shut : POSTS.open, mid = [0, 0, 0]
  list.forEach((c, i) => { const lit = index((c + (list[i + 1] ?? c)) >> 1, ROWS / 2) + 3; [0, ROWS].forEach((r, e) => { const o = index(c, r); for (let j = 0; j < 3; j++) { posts[(i * 2 + e) * 4 + j] = v[o + j]; if (shut ? !i || i === 5 : !(i & 1)) mid[j] += v[o + j] / (shut ? 4 : 6) } posts[(i * 2 + e) * 4 + 3] = v[lit] * L[0] + v[lit + 1] * L[1] + v[lit + 2] * L[2] }) })
  let round = 0; for (let i = 0; i < 12; i++) round = Math.max(round, Math.hypot(posts[i * 4] - mid[0], posts[i * 4 + 1] - mid[1], posts[i * 4 + 2] - mid[2]))
  // the plane it lies in (its left half, if it is folded), how far it leaves it, and its half size: across, along, off the plane
  const o = shut ? 40 : 8, e = [0, 1, 2].map((j) => posts[o + j] + posts[o + 4 + j] - posts[j] - posts[4 + j]), f = [e[1] * grain[2] - e[2] * grain[1], e[2] * grain[0] - e[0] * grain[2], e[0] * grain[1] - e[1] * grain[0]], fl = Math.hypot(...f) || 1, face = f.map((x) => x / fl), side = [grain[1] * face[2] - grain[2] * face[1], grain[2] * face[0] - grain[0] * face[2], grain[0] * face[1] - grain[1] * face[0]]
  const reaches = (d) => { let most = 0; for (let i = 0; i < 12; i++) most = Math.max(most, Math.abs((posts[i * 4] - mid[0]) * d[0] + (posts[i * 4 + 1] - mid[1]) * d[1] + (posts[i * 4 + 2] - mid[2]) * d[2])); return most }
  let bent = 0; for (let r = 0; r <= ROWS; r += 6) for (let c = 0; c <= last; c += 2) { const i = index(c, r); bent = Math.max(bent, Math.abs((v[i] - mid[0]) * face[0] + (v[i + 1] - mid[1]) * face[1] + (v[i + 2] - mid[2]) * face[2])) }
  const half = [reaches(side), reaches(grain), bent, (shut ? 2 : 4) / Math.PI]
  // a flat one needs no posts but its own two edges
  const flat = bent < 0.003; if (flat) posts.copyWithin(8, 40, 48)
  const ends = pieces[0].ends
  return { shut, flat, lies: !shut && s.box[5] - low < 0.08, pieces, turn: turn === last ? 9 : v[index(turn, 0) + 6], axes: [ax, ay, tx, ty], reach: [spreads([ax, ay], L), spreads([ax, ay], L), spreads(ends.slice(0, 2), L), spreads(ends.slice(2), L)], posts, ball: [...mid, round], grain, bent, face: [...face, flat ? bent : round], size: half }
}
// the page being turned, as strips: from post to post along its fold
function curls(v) { const out = new Float32Array(96); CURLS.forEach((c, j) => [0, ROWS].forEach((r, e) => { const i = index(c, r); out.set([v[i], v[i + 1], v[i + 2], v[i + 6]], (j * 2 + e) * 4) })); return out }
// Closed leaves pressed together are one thick leaf to the light: the uppermost stands for all
// of them (more: how much of what it lets through the others let through as well). alike: how
// much a sheet lies along the one before it that still counts (up). Returns those hidden, a bit each.
function press(kin) {
  let hidden = 0, up = -1, near = null; const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] // near: the last leaf of the pile so far
  kin.forEach((m, k) => {
    if (!m) return
    const u = kin[up], n = near; near = m; m.alike = 0; m.more = 1; m.up = Math.max(up, 0)
    if (u?.shut && m.shut) {
      const along = dot(u.grain, m.grain), apart = Math.hypot(m.ball[0] - n.ball[0], m.ball[1] - n.ball[1], m.ball[2] - n.ball[2]); m.alike = smoothed((along - 0.985) / 0.013)
      if (apart < 0.0135 && dot(n.grain, m.grain) > 0.9998 && dot(n.face, m.face) > 0.9995) {
        if (m.ball[2] <= u.ball[2]) { u.more *= m.lets; hidden |= 1 << k; return }
        m.more = u.more * u.lets; m.alike = u.alike; m.up = u.up; hidden |= 1 << up
      }
    }
    up = k
  })
  return hidden
}
// The table in cells, and for each the sheets whose shadow can reach it: of the soft box (six
// bits), of the room (six more). Where nothing does, nothing is drawn.
const NEAR = 0.25 // closer than this the room's light is worked out for every pixel
const spots = new Float64Array((ACROSS + 1) * (DOWN + 1) * 2), patch = new Float32Array(ACROSS * DOWN * 4)
function cells(kin, hidden, m, z, slope) {
  // where the table is seen at x, y (from -1 to 1)
  for (let j = 0, o = 0; j <= DOWN; j++) for (let i = 0; i <= ACROSS; i++, o += 2) {
    const x = i / ACROSS * 2 - 1, y = j / DOWN * 2 - 1, a = m[0] - x * m[3], b = m[4] - x * m[7], c = m[1] - y * m[3], d = m[5] - y * m[7], e = (x * m[11] - m[8]) * z + x * m[15] - m[12], f = (y * m[11] - m[9]) * z + y * m[15] - m[13], det = a * d - b * c
    spots[o] = (e * d - b * f) / det; spots[o + 1] = (a * f - e * c) / det
  }
  const sx = slope[0] * z, sy = slope[1] * z, windows = []; let n = 0
  kin.forEach((s, k) => { if (s && !(hidden >> k & 1)) for (const { tile: t } of s.pieces) windows.push(1 << k, t[0] + sx, t[1] + sy, t[0] + sx + 1 / t[2], t[1] + sy + 1 / t[3]) })
  for (let j = 0; j < DOWN; j++) for (let i = 0; i < ACROSS; i++) {
    const a = (j * (ACROSS + 1) + i) * 2, b = a + 2, c = a + ACROSS * 2 + 2, d = c + 2; let key = 0, room = 0, near = 0
    const x0 = Math.min(spots[a], spots[b], spots[c], spots[d]), x1 = Math.max(spots[a], spots[b], spots[c], spots[d]), y0 = Math.min(spots[a + 1], spots[b + 1], spots[c + 1], spots[d + 1]), y1 = Math.max(spots[a + 1], spots[b + 1], spots[c + 1], spots[d + 1])
    for (let w = 0; w < windows.length; w += 5) if (x1 > windows[w + 1] && x0 < windows[w + 3] && y1 > windows[w + 2] && y0 < windows[w + 4]) key |= windows[w]
    // the shader's own estimate (most), for the middle of the patch, as near as any part of it
    const x = (x0 + x1) / 2, y = (y0 + y1) / 2, half = Math.hypot(x1 - x0, y1 - y0) / 2
    for (let k = 0; k < 6; k++) {
      const s = kin[k]; if (!s || hidden >> k & 1) continue
      const [bx, by, bz, r] = s.ball, f = s.face, g = s.grain, q = s.size, cx = bx - x, cy = by - y, cz = bz - z, level = Math.sqrt(Math.max(1 - f[2] * f[2], 0)), rise = cz + r * level + q[2]; if (rise <= 0) continue
      const up = Math.abs(cx * f[0] + cy * f[1] + cz * f[2]), e = Math.abs(cx * (g[1] * f[2] - g[2] * f[1]) + cy * (g[2] * f[0] - g[0] * f[2]) + cz * (g[0] * f[1] - g[1] * f[0])), l = Math.abs(cx * g[0] + cy * g[1] + cz * g[2])
      const o0 = Math.max(e - q[0] - half, 0), o1 = Math.max(l - q[1] - half, 0), o2 = Math.max(up - q[2] - half * level, 0), far = o0 * o0 + o1 * o1 + o2 * o2
      if (q[3] * rise * (up + half * level + f[3]) > 0.008 * (far * far + 1e-5) && far < rise * rise * 32) { room |= 1 << k; if (far < NEAR * NEAR) near = 64 }
    }
    if (key | room) { patch[n] = i; patch[n + 1] = j; patch[n + 2] = key; patch[n + 3] = room | near; n += 4 }
  }
  return n
}
// Which sheets can stand between sheet k and what lies the way `to`, a bit for each (its own
// other half always can, and is left out). light: only those the soft box is seen past from there.
function over(kin, k, to, light = false) {
  const m = kin[k], f = m.face, b = m.ball, side = f[0] * to[0] + f[1] * to[1] + f[2] * to[2] < 0 ? -1 : 1; let bits = 0
  kin.forEach((o, j) => {
    if (!o || j === k || m.lies && o.lies) return // (nor do sheets that lie side by side on the table)
    if (light && !o.pieces.some(({ tile: t }) => m.pieces.some(({ box: q }) => q[2] > t[0] && q[0] < t[0] + 1 / t[2] && q[3] > t[1] && q[1] < t[1] + 1 / t[3]))) return
    // Not a leaf that lies under it in the pile; and of the two pages of the open brochure neither keeps the soft box from the other so that one could see it.
    const d = [0, 1, 2].map((i) => o.ball[i] - b[i]), up = (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]) * side; if (m.shut && o.shut && m.bent < 0.03 && o.bent < 0.03 && (up < 0 && up > -0.06 && Math.hypot(...d) < 0.2 || light && Math.abs(up) < 0.04 && Math.hypot(...d) > 0.5)) return
    let most = -1e9; for (let i = 0; i < (o.flat ? 4 : 12); i++) most = Math.max(most, ((o.posts[i * 4] - b[0]) * f[0] + (o.posts[i * 4 + 1] - b[1]) * f[1] + (o.posts[i * 4 + 2] - b[2]) * f[2]) * side)
    if (most + o.bent + m.bent > 0.002) bits |= 1 << j
  })
  return bits
}

export class Paper {
  constructor(canvas, { mapSize = 2048, film = false } = {}) {
    this.film = film; this.pass = [0.95, 0.38, 0.42].map(lin) // one pass through the film (redPetSilver.tint)
    this.lets = film ? [this.pass[0], (this.pass[1] + this.pass[2]) / 2] : [0.06, 0.06] // red, and the rest of the light
    const gl = this.gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true })
    this.canvas = canvas; this.mapSize = Math.min(mapSize, 256) // texels along a tile
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no float targets")
    gl.getExtension("OES_texture_float_linear")
    this.aniso = gl.getExtension("EXT_texture_filter_anisotropic")
    this.sheet = this.program(VERTEX, SHEET); this.clear = this.program(VERTEX, SHEET.replaceAll("shaded(keyLight(vP, uKeyFrom, uSelf, piece))", "vec2(1.0)")); this.rooms = this.program(ROOMV, ROOMF); this.table = this.program(TABLEV, TABLE); this.steel = this.program(VERTEX.replace("uniform mat4 uVP;", "uniform mat4 uVP; uniform float uFat;").replace("vec4(aP, 1.0)", "vec4(aP + aN * uFat, 1.0)"), STEEL); this.cast = this.program(CASTV, CASTF); this.track = this.program(TRACKV, TRACKF); this.none = gl.createVertexArray()
    this.idx = this.buffer(gl.ELEMENT_ARRAY_BUFFER, sheetIndices()); this.count = COLUMNS * ROWS * 6
    this.vbo = Array.from({ length: 6 }, () => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, (COLUMNS + 1) * (ROWS + 1) * 32, gl.DYNAMIC_DRAW); return b })
    const st = stapleMesh(); this.stVbo = this.buffer(gl.ARRAY_BUFFER, st.v); this.stIdx = this.buffer(gl.ELEMENT_ARRAY_BUFFER, st.idx); this.stCount = st.idx.length
    this.cover = this.program(COVERV, COVERF); this.tiles = this.target(this.mapSize)
    // the nets as a picture, two texels a point, for the tiles; the tiles' own net has a rim one row wide
    this.net = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.net); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, (COLUMNS + 1) * 2, (ROWS + 1) * 6)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    this.casting = gl.createVertexArray(); gl.bindVertexArray(this.casting); this.buffer(gl.ELEMENT_ARRAY_BUFFER, grid(COLUMNS + 3, ROWS + 3)); this.castCount = (COLUMNS + 2) * (ROWS + 2) * 6; gl.bindVertexArray(null)
    // the table's patches: a net of 4 × 4 for each
    this.ground = gl.createVertexArray(); gl.bindVertexArray(this.ground); this.floor = this.buffer(gl.ARRAY_BUFFER, patch); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(3, 1)
    this.buffer(gl.ELEMENT_ARRAY_BUFFER, grid(5, 5)); gl.bindVertexArray(null)
    // the room's light on the sheets, and the net of its tiles
    this.room = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.room); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, 512, 384); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    this.roomFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.roomFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.room, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    this.halves = gl.createVertexArray(); gl.bindVertexArray(this.halves); this.buffer(gl.ELEMENT_ARRAY_BUFFER, grid(31, ROWS + 3)); this.halfCount = 30 * (ROWS + 2) * 6; gl.bindVertexArray(null)
    this.pages = []
    this.tint = [0.975, 0.977, 0.985].map(lin)
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL)
  }
  buffer(kind, data) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b }
  program(v, f) {
    const gl = this.gl, p = gl.createProgram()
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h) }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name) }
    return { p, u }
  }
  // Twelve tiles, four by three, on three pictures at once: uEdges, uWhere and uRises.
  target(size) {
    const gl = this.gl, fb = gl.createFramebuffer(), tex = [0, 1, 2].map(() => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, size * 4, size * 3)
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
      return t
    }), depth = gl.createRenderbuffer()
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, size * 4, size * 3)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth)
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2])
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("map target")
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { tex, fb }
  }
  // The silver of the six sheets, both pages side by side, 128 texels to a page's width; and how much of each is bare film.
  coverage() {
    const gl = this.gl, size = 256, tex = gl.createTexture(), fb = gl.createFramebuffer(), { p, u } = this.cover, px = new Uint8Array(4)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 9, gl.RGBA8, size, size, 6)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v)
    gl.useProgram(p); gl.uniform1i(u.uL, 0); gl.uniform1i(u.uR, 1); gl.uniform1f(u.uFilm, this.film ? 1 : 0); gl.bindVertexArray(this.none); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, size, size)
    for (let k = 0; k < 6; k++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, k); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.pages[k * 2]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.pages[k * 2 + 1]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
    this.open = Array.from({ length: 6 }, (_, k) => { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 8, k); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return 1 - px[0] / 255 })
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST)
    return tex
  }
  async load(urls) {
    const gl = this.gl
    this.pages = await Promise.all(urls.map(async (url) => {
      const bitmap = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: "none" }), tex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap); gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 16)
      return tex
    }))
    this.silver = this.coverage()
  }
  bind(vbo, idx) {
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx)
    for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 2, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o) }
  }
  // frame: { camera, sheets: [net or null × 6], staples: [{x, y, z, turn}], light: { direction, softBox, ambient, gain, shade }, blank: [0..1 × 6] }
  render(frame) {
    const gl = this.gl, { width: W, height: H } = this.canvas, L = frame.light?.direction || [-0.369, 0.439, 0.819], ambient = frame.light?.ambient ?? 0.45, gain = frame.light?.gain ?? 1, slope = [L[0] / L[2], L[1] / L[2]], eye = frame.camera.eye
    const drawn = frame.sheets.map((s, k) => [s, k]).filter(([s]) => s), tables = frame.tables || [{ z: 0 }]
    const staples = (frame.staples || []).map((s) => { const c = Math.cos(s.turn || 0), n = Math.sin(s.turn || 0), rx = s.tip || 0, cx = Math.cos(rx), sx = Math.sin(rx)
      const m = new Float32Array(s.m || [c, n, 0, 0, -n * cx, c * cx, sx, 0, n * sx, -c * sx, cx, 0, s.x, s.y, s.z, 1]); m.air = s.air || 0; return m })
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true)
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.net)
    for (const [s, k] of drawn) { gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo[k]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.v); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, k * (ROWS + 1), (COLUMNS + 1) * 2, ROWS + 1, gl.RGBA, gl.FLOAT, s.v) }

    // the lowest and the highest place that counts, then each sheet's measures
    const low = Math.min(...tables.filter((t) => (t.dense ?? 1) > 0).map((t) => t.z - 0.018), ...drawn.map(([s]) => s.box[2])), high = Math.max(...drawn.map(([s]) => s.box[5]), low + 0.1), kin = Array(6).fill(null)
    for (const [s, k] of drawn) kin[k] = measured(s, L, slope, low, this.mapSize)
    const from = new Int32Array(24), axes = new Float32Array(24), ends = new Float32Array(48), tile = new Float32Array(48), plane = new Float32Array(48), reach = new Float32Array(24), post = new Float32Array(288), ball = new Float32Array(24), grain = new Float32Array(24), bare = new Float32Array(24), face = new Float32Array(24), sizes = new Float32Array(24), wire = new Float32Array(96)
    let pieces = 0, flat = 0
    // what gets through a sheet on the whole: red, and the rest
    kin.forEach((m, k) => { if (m) { const open = (this.open?.[k] ?? 1) * 0.85; m.lets = m.shut ? (open * this.lets[0]) ** 2 : open * this.lets[0]; m.rest = m.shut ? (open * this.lets[1]) ** 2 : open * this.lets[1] } })
    const hidden = press(kin)
    kin.forEach((m, k) => {
      if (!m) return
      if (m.flat) flat |= 1 << k
      m.pieces.forEach((q, j) => { const i = 2 * k + j; pieces |= 1 << i; from.set(q.from, i * 2); ends.set(q.ends, i * 4); tile.set(q.tile, i * 4); plane.set(q.plane, i * 4) })
      axes.set(m.axes, k * 4); reach.set(m.reach, k * 4); post.set(m.posts, k * 48); ball.set(m.ball, k * 4); face.set(m.face, k * 4); sizes.set(m.size, k * 4); grain.set([...m.grain, m.up + 0.49 * m.alike], k * 4); bare.set([m.lets * m.more, m.rest * m.more, m.shut ? 1 : 0, m.more], k * 4)
    })
    staples.slice(0, 4).forEach((m, i) => { const h = STAPLE_LENGTH / 2, at = (y, z) => [m[4] * y + m[8] * z + m[12], m[5] * y + m[9] * z + m[13], m[6] * y + m[10] * z + m[14], 0.0035 + 0.0042 * m.air], a = at(-h, 0), b = at(h, 0); [a, b, a, at(-h, -0.05), b, at(h, -0.05)].forEach((p, j) => wire.set(p, (i * 6 + j) * 4)) })

    // the page being turned: once the staples are in, a leaf that is bent
    const curl = staples.length < 4 ? -1 : kin.findIndex((m) => m?.shut && m.bent > 0.028), curled = curl < 0 ? new Float32Array(96) : curls(frame.sheets[curl].v)
    const cast = this.cast, cu = cast.u
    gl.useProgram(cast.p); gl.bindFramebuffer(gl.FRAMEBUFFER, this.tiles.fb); gl.viewport(0, 0, this.mapSize * 4, this.mapSize * 3)
    gl.clearBufferfv(gl.COLOR, 0, [8, 8, -8, -8]); gl.clearBufferfv(gl.COLOR, 1, [-100, 0, 0, 1]); gl.clearBufferfv(gl.COLOR, 2, [-100, -100, -100, -100]); gl.clearBufferfv(gl.DEPTH, 0, [1])
    gl.uniform1i(cu.uNet, 6); gl.uniform2fv(cu.uSlope, slope); gl.uniform2f(cu.uTall, low - 0.05, 1 / (high - low + 0.1)); gl.uniform2iv(cu["uFrom[0]"], from); gl.uniform4fv(cu["uAxes[0]"], axes); gl.uniform4fv(cu["uReach[0]"], reach); gl.uniform4fv(cu["uEnds[0]"], ends); gl.uniform4fv(cu["uTile[0]"], tile); gl.uniform4fv(cu["uPlane[0]"], plane)
    gl.bindVertexArray(this.casting); gl.drawElementsInstanced(gl.TRIANGLES, this.castCount, gl.UNSIGNED_SHORT, 0, 12); gl.bindVertexArray(null)

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    ;[...this.tiles.tex, this.silver].forEach((t, i) => { gl.activeTexture(gl.TEXTURE2 + i); gl.bindTexture(i < 3 ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY, t) })
    const all = drawn.reduce((m, [, k]) => m | 1 << k, 0) & ~hidden
    const light = (p) => {
      gl.useProgram(p.p); const u = p.u
      gl.uniformMatrix4fv(u.uVP, false, frame.camera.vp); gl.uniformMatrix4fv(u.uM, false, I4)
      gl.uniform1i(u.uEdges, 2); gl.uniform1i(u.uWhere, 3); gl.uniform1i(u.uRises, 4); gl.uniform1i(u.uSilver, 5); gl.uniform1i(u.uNet, 6); gl.uniform4fv(u["uTile[0]"], tile); gl.uniform4fv(u["uPlane[0]"], plane); gl.uniform4fv(u["uReach[0]"], reach); gl.uniform4fv(u["uAxes[0]"], axes); gl.uniform4fv(u["uPost[0]"], post); gl.uniform4fv(u["uBall[0]"], ball); gl.uniform4fv(u["uGrain[0]"], grain); gl.uniform4fv(u["uBare[0]"], bare); gl.uniform4fv(u["uFace[0]"], face); gl.uniform4fv(u["uSize[0]"], sizes); gl.uniform4fv(u["uWire[0]"], wire)
      gl.uniform1i(u.uPieces, pieces); gl.uniform1i(u.uFlat, flat); gl.uniform1i(u.uCurl, curl); gl.uniform4fv(u["uCurls[0]"], curled); gl.uniform1i(u.uKeyFrom, all); gl.uniform1i(u.uWires, 0); gl.uniform1i(u.uSelf, -1); gl.uniform2fv(u.uSlope, slope); gl.uniform2fv(u.uLets, this.lets); gl.uniform2f(u.uDark, 0.7, 0.1); gl.uniform3fv(u.uLight, L); gl.uniform3fv(u.uEye, eye)
      gl.uniform1f(u.uAmbient, ambient); gl.uniform1f(u.uKey, (1 - ambient) / L[2]); gl.uniform1f(u.uGain, gain); gl.uniform1f(u.uPile, p === this.table ? 1 : 0); gl.uniform1f(u.uTurn, 9); gl.uniform1f(u.uShade, p === this.table ? 1 : frame.light?.shade ?? 1)
      return u
    }
    // the room's light on each sheet: seen from both sides while it is being folded, else from outside
    const alone = kin.map((m, k) => m && (over(kin, k, eye.map((v, i) => v - m.ball[i])) | (m.shut || m.flat ? 0 : over(kin, k, eye.map((v, i) => m.ball[i] - v)))) & ~hidden), tiles = []
    kin.forEach((m, k) => { if (!m) return; const both = !m.shut && !m.flat; for (let i = 0; i < 4; i++) if (both || !(i & 1)) tiles.push(k, i >> 1, i & 1, both && i & 1 ? 1 : 0) })
    const ru = light(this.rooms); gl.uniform4iv(ru["uTiles[0]"], tiles); gl.uniform1iv(ru["uBits[0]"], alone.map((v) => v ?? 0))
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.roomFb); gl.viewport(0, 0, 512, 384); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.halves); gl.drawElementsInstanced(gl.TRIANGLES, this.halfCount, gl.UNSIGNED_SHORT, 0, tiles.length / 4)
    gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, this.room)
    // a sheet that nothing stands over in the soft box's light has a shorter program (clear)
    const film = new Map(), sheet = (p) => { if (film.has(p)) { gl.useProgram(p.p); return p.u } const u = light(p); film.set(p, u); gl.uniform1i(u.uRoom, 7); gl.uniform1i(u.uL, 0); gl.uniform1i(u.uR, 1); gl.uniform3fv(u.uTint, this.tint); gl.uniform1f(u.uFilm, this.film ? 1 : 0); gl.uniform3fv(u.uPass, this.pass); return u }
    // nearest first: what it hides need not be worked out
    const near = ({ ball: b }) => (b[0] - eye[0]) ** 2 + (b[1] - eye[1]) ** 2 + (b[2] - eye[2]) ** 2
    for (const [, k] of [...drawn].sort((a, b) => near(kin[a[1]]) - near(kin[b[1]]))) {
      const m = kin[k], key = over(kin, k, L, true) & ~hidden | (m.pieces.length > 1 ? 1 << k : 0), wires = k ? 0 : Math.min(4, staples.length) * 6, u = sheet(key || wires ? this.sheet : this.clear), c = frame.sheets[k].centre || [0, 1, 2].map((i) => (frame.sheets[k].box[i] + frame.sheets[k].box[3 + i]) / 2)
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.pages[k * 2]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.pages[k * 2 + 1])
      gl.uniform1f(u.uBlank, frame.blank?.[k] || 0); gl.uniform1f(u.uClosed, frame.sheets[k].closed ?? 0); gl.uniform1i(u.uSelf, k); gl.uniform1f(u.uTurn, m.turn); gl.uniform1i(u.uWires, wires); gl.uniform1i(u.uKeyFrom, key); gl.uniform1i(u.uAlone, this.film && (key || alone[k] || !m.shut && !m.flat) ? 0 : 1); gl.uniform3fv(u.uCentre, c)
      this.bind(this.vbo[k], this.idx); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0)
    }
    if (staples.length) { const s = light(this.steel); this.bind(this.stVbo, this.stIdx); for (const m of staples) { gl.uniformMatrix4fv(s.uM, false, m); gl.uniform1f(s.uAir, m.air); gl.uniform1f(s.uFat, 0.0042 * m.air); gl.drawElements(gl.TRIANGLES, this.stCount, gl.UNSIGNED_SHORT, 0) } }
    // The table last, and only where no paper has been drawn: it lies behind everything.
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false)
    const tu = light(this.table); gl.bindVertexArray(this.ground)
    for (const table of tables) {
      if (!((table.dense ?? 1) > 0)) continue
      const deep = table.z - 0.018, n = cells(kin, hidden, frame.camera.vp, deep, slope); if (!n) continue
      gl.uniform2fv(tu.uFade, table.fade || [-1e6, -1e5]); gl.uniform1f(tu.uDense, table.dense ?? 1); gl.uniform1f(tu.uDeep, deep);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.floor); gl.bufferSubData(gl.ARRAY_BUFFER, 0, patch, 0, n); gl.drawElementsInstanced(gl.TRIANGLES, 96, gl.UNSIGNED_SHORT, 0, n / 4)
    }
    gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true)
    this.lines(frame.wires || [], frame.camera.vp, frame.rush || 0)
    return { drawn: drawn.length }
  }
  // The tracks, over everything that is drawn, behind whatever paper is in front of them.
  lines(list, vp, rush) {
    if (!list.length) return
    const gl = this.gl, t = this.track; gl.useProgram(t.p); gl.bindVertexArray(this.none); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthMask(false)
    gl.uniformMatrix4fv(t.u.uVP, false, vp); gl.uniform1f(t.u.uWide, this.canvas.width / box.W)
    for (const { quad, ends, dash, alpha = 0.85 } of list) { gl.uniform3fv(t.u["uQ[0]"], quad); gl.uniform2fv(t.u.uEnds, ends); gl.uniform1f(t.u.uAlpha, alpha); gl.uniform4f(t.u.uDash, dash.period, dash.on, dash.shift, Math.min(1, rush / dash.period)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
    gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true)
  }
}
