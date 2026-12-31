// The light on the OFF SCREEN poster while it becomes the brochure (print-fold-renderer.js draws
// the paper): one key light, a soft box from the upper left as large as the one over the site's
// booklets, and the room round it.
//
// Shadows are worked out here, not blurred. Every place asks each sheet how much of the soft box
// and of the room it stands in front of, and the answer comes from where the sheet's own edges
// are. So a shadow has the shape of the paper, is clear where it touches and softer the higher
// it hangs; and as nothing is sampled there is nothing to see of samples: no grain, no lines, no
// rings, and the same frame is the same picture. Red film lets the red through, silver nothing.
// Against a ray tracer: npm run audit:print-fold-light.
import { COLUMNS, POSTER, ROWS, askew, posterSection, smooth } from "./print-fold-model.js"
import { softBox } from "./print-paper-model.js"
import { STAPLE_LENGTH } from "./print-staples.js"

// The table lies this far under the poster. Its shadows are drawn in as many patches.
const FLOOR_Z = -0.018
const ACROSS = 40, DOWN = 26
// The soft box as the site's booklets have it (print-mockup.js, defaults: softness 0.6). Its
// edge fades out a little further than a hard disc's.
const SOFT_BOX = softBox(0.6), FADE = 1.35
const FOLD = COLUMNS / 2, WIDE = COLUMNS + 1, TALL = ROWS + 1
// What stands for a sheet: for the room's light, and where it is taken as strips (a page that is being
// turned, a sheet that is being folded). Of an open one these are columns of its net; of a folded one
// places, from the binding (0) to the fold (1), where the bent page keeps nearest to flat paper from
// one to the next (scripts/shadow-reference/places.mjs), and the column that is there is taken. So
// many stand for the whole poster.
const POSTS = { open: [0, 22, 28, 34, 56], shut: [0, 0.037, 0.075, 0.33, 0.56, 0.765, 1] }
const STRIPS = { open: [0, 11, 22, 24, 26, 28, 30, 32, 34, 40, 48, 56], shut: POSTS.shut }, WHOLE = 14
const columns = (v, { open, shut }, folded) => { if (!folded) return open; let c = 0; return shut.map((p) => { while (c < FOLD && 1 + (v[c * 8 + 6] + v[c * 8 + 14]) / 2 < p) c++; return p === 1 ? FOLD : c }) }
const TILE = 256 // texels along a tile

/* ---------- what every program knows of the sheets ---------- */

// One block of fours. A sheet has two pieces at most (2k and 2k + 1), its posts have two ends.
const BLOCK = {
  uFrom: 12, uRows: 12, uTile: 12, uPlane: 12, uEnds: 12, // of a piece: its columns; its rows; its window in the light's view; the plane its heights are measured from, and its rim (less than nothing: it runs the other way); square to its lower and upper edge
  uAxes: 6, uReach: 6, //     across and along the sheet, as the light sees it; how far the soft box carries an edge there for every unit it stands higher
  uBall: 6, uGrain: 6, uFace: 6, uSize: 6, // its middle and how far it reaches; the way its fold runs, and how it lies on the one before it; its plane, and how far it leaves it; its half size, and how large it is
  uPly: 6, //                 folded or not; what the leaves pressed under it still let through; how much of it is taken as strips
  uSmall: 2, //               how much of the soft box's light on each sheet is taken from the small picture (ROOMF)
  uLines: 3, //               the columns its posts for the room stand on: open, and folded
  uPost: 84, //               its posts, for the room (seven at most)
  uStrip: 168, uRow: 84, uList: 1, // the posts for the strips, of one sheet after the other (fourteen each at most): their two ends; whose each is, how many of its row stand before it and after it, and where on the sheet the row begins; how many there are
  uTurned: 14, uMeets: 4, //  of the whole poster: how it is turned to the light at each post, and whether it stands there; where the table meets the edge it stands on
  uNear: 6, //                as far as those can throw a shadow, across and along, as the light sees it
  uTop: 2, //                 how high each sheet reaches
  uWire: 24, uPin: 1, //      the staples, and as far as they throw a shadow, as the light sees it
  uHeld: 1, uBend: 1, //      the whole poster in the hand: the way it comes up, on the table and on the poster itself (which may lie askew); how steep it stands in its middle, how much it turns along a page's width, how dark its inner side is, and 1 or -1, it lay on its face or on its back
  uSun: 1, //                 which way the light falls; what one ply of film lets through: red, and the rest
}
const SIZE = Object.values(BLOCK).reduce((a, b) => a + b) + 1
export const HEAD = `#version 300 es
precision highp float; precision highp int;
`
export const COLOR = `
vec3 srgb(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
vec3 shoulder(vec3 c) { vec3 k = vec3(0.94); return mix(c, k + 0.06 * tanh((c - k) / 0.06), step(k, c)); }
`
// uBits: a bit each for the pieces there are and for the flat sheets; 1 once the pages lie in one
// binding; 1 while the poster is whole
const SHEETS = `
layout(std140) uniform Sheets { ${Object.entries(BLOCK).map(([name, n]) => `vec4 ${name}${n > 1 ? `[${n}]` : ""};`).join(" ")} ivec4 uBits; };`

// The sheets as the light sees them, one tile for each piece that faces it one way (an open
// sheet has two, split where it turns over; a page that is turned with a twist has gone over below
// and not yet above, and is split between). A tile does not hold a picture of the piece but its
// measures: how far a place is from each of its four edges (uEdges), less than nothing beyond
// them, how high those edges lie (uRises), how high the piece itself lies there and which part of
// the print it is (uWhere). They change evenly from texel to texel, over the edges too, so they
// can be read anywhere in between without a step, and an edge is as sharp as it is.
const CASTV = `${HEAD}${SHEETS}
uniform highp sampler2D uNet;
out vec4 vEdges; out vec4 vRises; out vec4 vWhere;
const int WIDE = ${COLUMNS + 3}, TALL = ${ROWS + 3}, LAST = ${ROWS};
vec4 net(int k, int c, float r, int half_) { int i = int(r + 1e-3), x = c * 2 + half_, y = (uPly[k].x > 0.5 ? k + 6 : k) * ${TALL} + i; float f = r - float(i); vec4 a = texelFetch(uNet, ivec2(x, y), 0); return f < 1e-3 ? a : mix(a, texelFetch(uNet, ivec2(x, y + 1), 0), f); }
vec2 down(vec3 p) { return p.xy - uSun.xy * p.z; }
// Where column c passes at v along the piece, as the light sees it.
vec3 beside(int k, int c, vec2 rows, float v) {
  vec2 along = uAxes[k].zw; float v0 = dot(down(net(k, c, rows.x, 0).xyz), along), v1 = dot(down(net(k, c, rows.y, 0).xyz), along);
  return net(k, c, mix(rows.x, rows.y, clamp((v - v0) / max(v1 - v0, 1e-4), 0.0, 1.0)), 0).xyz;
}
void main() {
  int i = gl_InstanceID, k = i >> 1, col = gl_VertexID % WIDE, row = gl_VertexID / WIDE, ca = int(uFrom[i].x), cb = int(uFrom[i].y);
  if (cb <= ca) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  int c = clamp(col - 1, ca, cb); vec2 rows = uRows[i].xy; float r = mix(rows.x, rows.y, float(clamp(row - 1, 0, LAST)) / float(LAST));
  vec2 across = uAxes[k].xy, along = uAxes[k].zw; vec3 p = net(k, c, r, 0).xyz; vec2 q = down(p); float v = dot(q, along); vec3 pa = beside(k, ca, rows, v), pb = beside(k, cb, rows, v), p0 = net(k, c, rows.x, 0).xyz, p1 = net(k, c, rows.y, 0).xyz;
  float a = dot(down(pa), across), b = dot(down(pb), across), rim = abs(uPlane[i].w);
  // Round the piece a rim, at the height of its edge: on the same side all along, also where a
  // twisted piece runs the other way for a few rows, or the net would cross itself and leave holes.
  if (col == 0) q -= across * uPlane[i].w; else if (col == WIDE - 1) q += across * uPlane[i].w;
  if (row == 0) q -= along * rim; else if (row == TALL - 1) q += along * rim;
  float w = dot(q, across), level = dot(uPlane[i].xyz, vec3(q, 1.0));
  // Turned edge on to the light a piece is all heights at one place, and its upper and lower
  // edge run along it: there it counts as high as its middle, and they as soft as they are long.
  float thin = 1.0 - smoothstep(0.05, 0.3, abs(a - b));
  vec3 a0 = net(k, ca, rows.x, 0).xyz, b0 = net(k, cb, rows.x, 0).xyz, a1 = net(k, ca, rows.y, 0).xyz, b1 = net(k, cb, rows.y, 0).xyz;
  vec2 lower = mix(down(p0), 0.5 * (down(a0) + down(b0)), thin), upper = mix(down(p1), 0.5 * (down(a1) + down(b1)), thin), soft = thin * 0.5 * abs(vec2(dot(down(b0) - down(a0), along), dot(down(b1) - down(a1), along))) / uReach[k].zw;
  // the two edges across, as they lie from here (one side is less than nothing, the other more), the two along
  vEdges = vec4(a - w, b - w, dot(q - lower, uEnds[i].xy), dot(upper - q, uEnds[i].zw));
  vRises = vec4(pa.z, pb.z, mix(p0.z, 0.5 * (a0.z + b0.z), thin) + soft.x, mix(p1.z, 0.5 * (a1.z + b1.z), thin) + soft.y) - level;
  // the print, and how much of it lies in one length across: the more, the more it is turned away (measured wider than a crease)
  int l = max(c - 8, ca), h = min(c + 8, cb); float print = net(k, h, r, 1).z - net(k, l, r, 1).z, width = abs(dot(down(net(k, h, r, 0).xyz) - down(net(k, l, r, 0).xyz), across));
  vWhere = vec4(mix(p.z, 0.5 * (pa.z + pb.z), thin) - level, net(k, c, r, 1).zw, clamp(print / max(width, 1e-5), 1.0, 40.0));
  vec2 uv = ((q - uTile[i].xy) * uTile[i].zw + vec2(float(i & 3), float(i >> 2))) * vec2(0.5, 0.66666667) - 1.0;
  gl_Position = vec4(uv, 1.0 - 2.0 * (p.z - uFrom[i].z) * uFrom[i].w, 1.0);
}`
const CASTF = `${HEAD}
in vec4 vEdges; in vec4 vRises; in vec4 vWhere; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main() { o0 = vEdges; o1 = vWhere; o2 = vRises; }`

// The silver of each sheet's two pages side by side, small, for the light that comes through
// the film (uSilver, a layer each); on a seventh layer (SEVENTH) that of the whole poster.
const COVERV = `${HEAD}
out vec2 vU; void main() { vU = vec2(gl_VertexID % 2, gl_VertexID / 2); gl_Position = vec4(vU * 2.0 - 1.0, 0.0, 1.0); }`
const COVERF = `${HEAD}
in vec2 vU; uniform sampler2D uL, uR; out vec4 o;
void main() {
  float x = vU.x * 2.0; vec2 g1 = vec2(dFdx(x), 0.0), g2 = vec2(0.0, dFdy(vU.y));
  o = vec4(x < 1.0 ? textureGrad(uL, vec2(x, 1.0 - vU.y), g1, g2).r : textureGrad(uR, vec2(x - 1.0, 1.0 - vU.y), g1, g2).r);
}`
const SEVENTH = 6

/* ---------- the soft box ---------- */

// Where a sheet stands edge on to the light a tile holds little of it, or two layers in one place:
// a page on its way over, a sheet that begins to fold, the whole poster in a hand. On the table,
// where one sees the whole of such a shadow, it is taken as strips from post to post instead
// (uStrip: the two ends of each; the place on the print, and how steep it stands). Seen from p each strip is a piece of
// plane laid over the soft box, and what it covers of it is summed up along its sides, as one
// measures a field by walking round it. What faces the light one way and what has gone over are
// summed up each by itself, as the light goes through both.
//
// Each of these is called from one place only, however often it is wanted, and the posts of all sheets come in one
// list (uStrip, uRow). Direct3D's compiler (Windows) writes out every call, and thinks the whole through again for
// every loop round it: with a loop in a loop in a loop, and thirteen calls of `side`, whoever came for the first
// time waited seven seconds and more until the poster was alive; so it is two. (And `a ? b : c`, `&&` and `||`
// reach it as branches; mix, all and any do not.)
const strips = `
// Along the edge from a to b: where it runs past the box, on the one side or on the other, that is
// plain; the stretch that crosses it is measured in four places.
float side(vec2 a, vec2 b) {
  float y0 = clamp(a.y, -1.0, 1.0), y1 = clamp(b.y, -1.0, 1.0), k = (b.x - a.x) / (b.y - a.y); vec2 x = a.x + (vec2(y0, y1) - a.y) * k; bool some = abs(y1 - y0) >= 1e-6;
  if (all(bvec3(some, max(x.x, x.y) > -1.0, min(x.x, x.y) < 1.0))) {
    vec2 c = clamp(x, -1.0, 1.0), m = y0 + (y1 - y0) * mix(vec2(0.0, 1.0), clamp((c - x.x) / (x.y - x.x), 0.0, 1.0), bvec2(abs(x.y - x.x) > 1e-5)), ends = part(vec4(c, 0.0, 0.0)).xy;
    vec4 p = part(vec4(y0, m, y1)), y = 0.5 * (m.x + m.y) + 0.5 * (m.y - m.x) * vec4(-0.8611363, -0.3399810, 0.3399810, 0.8611363), d = 1.0 - y * y;
    return ends.x * (p.y - p.x) + 0.9375 * (m.y - m.x) * dot(part(a.x + (y - a.y) * k) * d * d, vec4(0.1739274, 0.3260726, 0.3260726, 0.1739274)) + ends.y * (p.w - p.z);
  }
  vec4 all_ = part(vec4(y0, y1, 0.0, 0.0)); return mix(0.0, all_.y - all_.x, all(bvec2(some, min(x.x, x.y) >= 1.0)));
}
// Where two places (from p) are seen, in radii of the box from its middle.
vec4 seen(int k, vec3 a, vec3 b, float stands) {
  vec4 to = uAxes[k], q = vec4(a.xy - uSun.xy * a.z, b.xy - uSun.xy * b.z);
  return vec4(dot(q.xy, to.xy), dot(q.xy, to.zw), dot(q.zw, to.xy), dot(q.zw, to.zw)) / max(uReach[k].xzxz * max(vec4(a.zz, b.zz), 1e-3), least(max(free(k, vec3(a.z, b.z, 0.0)), stands)).xxyy);
}
// Where the way from a to b comes up to the height of p.
vec3 level(vec3 a, vec3 b) { return mix(a, b, clamp(a.z / (a.z - b.z), 0.0, 1.0)); }
// A post, laid over the soft box: its lower and its upper end; the place on the print where it comes
// nearest to the middle, how high it is there, and how far the box reaches there; which part of the
// post that is. stands: whether the sheet stands there (then it is free of the table down to its foot)
// or lies.
struct Post { vec4 ends, at; vec2 left; };
Post post(int k, vec4 A, vec4 B, float stands) {
  Post o; o.left = vec2(0.0, 1.0); vec3 a = A.xyz, b = B.xyz;
  if (min(a.z, b.z) < -1e-5) { // of one that stands aslant only what is higher than p
    bool foot = all(bvec2(A.z < -1e-5, B.z > A.z + 1e-5)), head = all(bvec2(B.z < -1e-5, A.z > B.z + 1e-5));
    o.left = vec2(mix(0.0, min(A.z / (A.z - max(B.z, 0.0)), 1.0), foot), mix(1.0, 1.0 - min(B.z / (B.z - max(A.z, 0.0)), 1.0), head));
    a = mix(A.xyz, mix(A.xyz, B.xyz, o.left.x), bvec3(foot)); b = mix(B.xyz, mix(A.xyz, B.xyz, o.left.y), bvec3(head));
  }
  vec4 to = uAxes[k], q = vec4(a.xy - uSun.xy * a.z, b.xy - uSun.xy * b.z), on = vec4(dot(q.xy, to.xy), dot(q.xy, to.zw), dot(q.zw, to.xy), dot(q.zw, to.zw));
  float v = clamp(-on.y / max(on.w - on.y, 1e-4), 0.0, 1.0), high = max(mix(a.z, b.z, v), 0.0); vec3 soft = least(max(free(k, vec3(a.z, b.z, high)), stands));
  o.ends = on / max(uReach[k].xzxz * max(vec4(a.zz, b.zz), 1e-3), soft.xxyy); o.at = vec4(A.w, v, high, max(uReach[k].x * max(high, 1e-3), soft.z)); return o;
}
// What the strip between two posts covers: along its lower side, up the one post, back along its upper
// side and down the other (up0, up1: how much the way up each of them adds). If part of it lies lower
// than p (cut), that is cut off along the line where it passes p's height (below, above: where the
// lower and the upper edge do), and one also walks along what is left of the two posts.
float walk(int k, Post was, float up0, vec4 A0, vec4 B0, Post now, float up1, vec4 A, vec4 B, float stands, bool cut) {
  vec4 a = vec4(was.ends.xy, now.ends.xy), b = vec4(was.ends.zw, now.ends.zw); bvec4 on = bvec4(true); // of both: the one post, the other
  if (cut) {
    vec4 meets = seen(k, level(A0.xyz, A.xyz), level(B0.xyz, B.xyz), stands), below = meets.xyxy, above = meets.zwzw, a_ = a, b_ = b; bvec4 low = greaterThanEqual(vec4(A0.zz, A.zz), vec4(0.0)), high = greaterThanEqual(vec4(B0.zz, B.zz), vec4(0.0));
    on = greaterThan(max(vec4(A0.zz, A.zz), vec4(B0.zz, B.zz)), vec4(0.0)); below = mix(vec4(0.0), below, notEqual(low, low.zwxy)); above = mix(vec4(0.0), above, notEqual(high, high.zwxy));
    a = mix(mix(mix(above, a_, on), below, low.zwxy), a_, low); b = mix(mix(mix(below, b_, on), above, high.zwxy), b_, high);
  }
  vec4 sum = vec4(0.0, mix(0.0, up1, on.z), 0.0, mix(0.0, up0, on.x)); // the lower side, up, the upper side, down
  for (int i = 0, sides = cut ? 6 : 2; i < sides; i++) {
    vec4 way = mix(a, b, bvec4(i == 1)), into = mix(vec4(1.0, 0.0, 0.0, 0.0), vec4(0.0, 0.0, 1.0, 0.0), bvec4(i == 1));
    if (i > 1) { // to the foot of what is left of a post, or, if nothing is, up the line itself; and from its head
      bvec4 first = bvec4(i > 3), head = bvec4((i & 1) == 1); bvec2 is = i > 3 ? on.xy : on.zw; vec4 ends = mix(now.ends, was.ends, first), left = mix(vec4(a.zw, b.zw), vec4(a.xy, b.xy), first);
      way = mix(vec4(left.xy, mix(left.zw, ends.xy, is)), vec4(ends.zw, mix(ends.zw, left.zw, is)), head); into = mix(vec4(0.0, 1.0, 0.0, 0.0), vec4(0.0, 0.0, 0.0, 1.0), first);
    }
    sum += side(way.xy, way.zw) * into;
  }
  return sum.x + sum.y - sum.z - sum.w;
}
// And as that line is one side of what is left of the strip, it stands for the post there (A0, B0; the
// other is A, B): where all of that post is lower than p, or the box's middle passes by it (rows: how
// far below or above it the post's two ends are seen). Answers whether it does.
bool brink(int k, vec2 rows, vec4 A0, vec4 B0, vec4 A, vec4 B, float stands, out Post o) {
  o = Post(vec4(0.0), vec4(0.0), vec2(0.0)); bool low0 = A0.z >= 0.0, up0 = B0.z >= 0.0, low1 = A.z > 0.0, up1 = B.z > 0.0, under = !any(bvec2(low0, up0));
  if (!any(bvec3(under, all(bvec3(!low0, low1, rows.x > 0.0)), all(bvec3(!up0, up1, rows.y < 0.0))))) return false;
  B0.w = A0.w; B.w = A.w; float a = A0.z / (A0.z - A.z), b = B0.z / (B0.z - B.z), post0 = clamp(A0.z / (A0.z - B0.z), 0.0, 1.0), post1 = clamp(A.z / (A.z - B.z), 0.0, 1.0);
  vec4 below = mix(A0, A, a), above = mix(B0, B, b), on0 = mix(A0, B0, post0), on1 = mix(A, B, post1);
  vec4 low = mix(mix(below, on0, bvec4(low0)), mix(on1, below, bvec4(low1)), bvec4(under)), up = mix(mix(on0, above, bvec4(low0)), mix(on1, above, bvec4(up1)), bvec4(under));
  low.z = up.z = 0.0; o = post(k, low, up, stands); o.at.x = mix(low.w, up.w, o.at.y); o.left = mix(mix(vec2(0.0, post0), vec2(post0, 1.0), bvec2(low0)), vec2(mix(post1, 0.0, low1), mix(post1, 1.0, up1)), bvec2(under)); return true;
}
// The strips that face one way, summed up: the place on the print, the height, how much they cover;
// where they lie across the box, how far spread, from which row to which; and how much of the light's
// way one length of print takes up (less than one: it is turned away from the light), and how much of
// them stands. Of a strip only that part counts that passes before the box: near the table one strip is
// many boxes wide. Ta, Tb: how much of the light's way one length of print takes up at the one post and
// at the other (less than none: not known, only between the two), and whether the sheet stands there.
// much: how much it covers, for the one way it can face and for the other.
struct Cover { vec4 sum, lies; vec2 how; };
void take(inout Cover one, inout Cover two, Post a, vec2 Ta, Post b, vec2 Tb, vec2 much, vec2 up) {
  vec2 x = vec2(mix(a.ends.x, a.ends.z, a.at.y), mix(b.ends.x, b.ends.z, b.at.y)), c = clamp(x, -1.0, 1.0), to = part(vec4(c, 0.0, 0.0)).xy; vec4 rows = part(vec4(a.ends.yw, b.ends.yw));
  float m = 0.5 * (c.x + c.y), u = (m - x.x) * a.at.w, v = (x.y - m) * b.at.w, mid = 0.5 * (to.x + to.y), w = to.y - to.x, t = mix(0.5, clamp(u / (u + v), 0.0, 1.0), abs(u + v) > 1e-6);
  vec3 at = mix(a.at.xyz, b.at.xyz, t); at.y = up.x + up.y * mix(mix(a.left.x, a.left.y, a.at.y), mix(b.left.x, b.left.y, b.at.y), t); vec4 lies = vec4(mid, mid * mid + w * w / 12.0, 0.5 * (rows.xy + rows.zw));
  vec2 how = mix(Ta, Tb, t); how.x = mix(how.x, abs(x.y * b.at.w - x.x * a.at.w) / max(abs(b.at.x - a.at.x), 1e-5), Ta.x < 0.0);
  one.sum += vec4(at, 1.0) * much.x; one.lies += lies * much.x; one.how += how * much.x; two.sum += vec4(at, 1.0) * much.y; two.lies += lies * much.y; two.how += how * much.y;
}
// Where all of it lies, as a box of that size (much), in shares of the light: about its middle, as
// wide as it is spread, between the rows it is found in.
vec4 box(vec4 l, float much) {
  much = clamp(much, 1e-4, 1.0); float wide = clamp(sqrt(max(12.0 * (l.y - l.x * l.x), 0.0)), much, 1.0), tall = much / wide;
  vec2 o = clamp(vec2(l.x, 0.5 * (l.z + l.w)) - 0.5 * vec2(wide, tall), vec2(0.0), 1.0 - vec2(wide, tall)); return vec4(o.x, o.x + wide, o.y, o.y + tall);
}
vec4 middle(int k, vec3 p, Cover s) {
  vec4 at = vec4(s.sum.xyz / max(s.sum.w, 1e-6), clamp(s.sum.w / max(s.how.x, 1e-6), 1.0, 40.0));
  // on the whole poster: how far from its middle, across the way it bends and along it
  if (UNCUT) { vec2 on = uHeld.zw * at.x + vec2(-uHeld.w, uHeld.z) * dot(p.xy + uSun.xy * at.z, vec2(-uHeld.y, uHeld.x)); at.xy = vec2(uBend.w * on.x / ${POSTER[0]}.0, on.y / ${2 * POSTER[1]}.0 + 0.5); }
  return at;
}
// A poster that is stood on its edge and pulled a degree or two askew has one corner on the table and
// the rest of that edge a little over it, and all of it lies a hair above the table; light would slip
// in there, and part the shadow from the paper by a bright line. So the table comes up to meet that
// edge for the light (poster, meets), the less the higher it is held: a wedge of light is right then.
float raised(vec2 p) { float up = 0.0; for (int i = 0; i < 4; i += 2) up += mix(uMeets[i].w, uMeets[i + 1].x, clamp(dot(vec3(p, 1.0), uMeets[i].xyz), 0.0, 1.0)); return up; }
// What the sheets that are taken as strips keep of the soft box from p, of each: where that lies in the
// box (stripLies, the sum of so much: stripMany); what gets through, how much it keeps, and how much
// there is for light to get through (stripLets).
vec4 stripLies[6], stripLets[6]; float stripMany[6];
void inStrips(int from, vec3 p) {
  for (int k = 0; k < 6; k++) { stripLies[k] = stripLets[k] = vec4(0.0); stripMany[k] = 0.0; }
  if (UNCUT) p.z += raised(p.xy); vec2 q = p.xy - uSun.xy * p.z;
  Cover one = Cover(vec4(0.0), vec4(0.0), vec2(0.0)), two = one; vec4 A0 = vec4(0.0), B0 = A0; vec2 T0 = vec2(0.0); Post was = Post(A0, A0, T0); float up0 = 0.0;
  float way = 0.0, left = 0.0, right = 0.0; // how far across the walk has come, and has ever been
  for (int i = 0, many = int(uList.x); i < many; i++) {
    // Whose post it is, how many of its row stand before it and after it. A page that curls as it is turned faces
    // the light above and has gone over below: its lower and its upper half are a row each, from post to post in
    // the middle, and lie side by side.
    vec4 row = UNCUT ? vec4(0.0, float(i), float(many - 1 - i), -1.0) : uRow[i]; int k = UNCUT ? 0 : int(row.x); bool first = row.y < 0.5;
    if (first) {
      vec4 near = uNear[k]; vec2 o = vec2(dot(q, uAxes[k].xy), dot(q, uAxes[k].zw)); if (any(bvec3((from >> k & 1) == 0, any(lessThan(o, near.xz)), any(greaterThan(o, near.yw))))) { i += int(row.z); continue; }
      one = Cover(vec4(0.0), vec4(0.0), vec2(0.0)); two = one; way = left = right = 0.0;
    }
    vec4 A = uStrip[i * 2], B = uStrip[i * 2 + 1]; vec2 T = UNCUT ? uTurned[min(i, ${WHOLE - 1})].xy : vec2(-1.0, B.w); A.xyz -= p; B.xyz -= p;
    Post now = post(k, A, B, T.y); float up1 = side(now.ends.xy, now.ends.zw), high = max(A.z, B.z), high0 = max(A0.z, B0.z);
    if (all(bvec2(!first, max(high, high0) > 0.0))) {
      bool cut = min(min(A.z, B.z), min(A0.z, B0.z)) < 0.0; float turn = walk(k, was, up0, A0, B0, now, up1, A, B, mix(T0.y, T.y, 0.5), cut), past = clamp(high0 / (high0 - high + 1e-9), 0.0, 1.0);
      Post a = was, b = now, o; vec2 Ta = T0, Tb = T;
      for (int j = 0, ends = cut ? 2 : 0; j < ends; j++) { // the one post, the other
        bvec4 other = bvec4(j == 1); vec2 turned = mix(T0, T, mix(mix(0.0, past, high0 < 0.0), mix(1.0, past, high < 0.0), other.x));
        if (brink(k, mix(was.ends.yw, now.ends.yw, other.xy), mix(A0, A, other), mix(B0, B, other), mix(A, A0, other), mix(B, B0, other), turned.y, o)) { if (other.x) { b = o; Tb = turned; } else { a = o; Ta = turned; } }
      }
      if (turn != 0.0) { take(one, two, a, Ta, b, Tb, max(vec2(turn, -turn), 0.0), mix(vec2(row.w, 0.5), vec2(0.0, 1.0), bvec2(row.w < 0.0))); way += turn; left = min(left, way); right = max(right, way); }
    }
    // A sheet is in one piece, and what has gone over lies over the rest: the more of the two is what
    // both hide (all_; a little rounded where they are even, or there would be a crease), less what one
    // way of it covers twice where it goes to and fro. Where both do, light gets through both.
    float more = max(one.sum.w, two.sum.w); if (row.z < 0.5 && more > 1e-5) {
      vec4 at = middle(k, p, one), at2 = middle(k, p, two); vec2 some = vec2(one.sum.w, two.sum.w), c = some * strength(max(free(k, vec3(at.z, at2.z, 0.0)).xy, vec2(one.how.y, two.how.y) / max(some, 1e-6)), vec2(at.z, at2.z));
      float round_ = 0.25 * min(c.x, c.y), all_ = 0.5 * (c.x + c.y + sqrt((c.x - c.y) * (c.x - c.y) + round_ * round_)); all_ -= max(more - (right - left), 0.0) / more * max(c.x, c.y); float both = max(c.x + c.y - all_, 0.0); c -= min(vec2(both), c);
      vec2 l = through(k, at), l2 = through(k, at2); stripLets[k] += vec4(c.x * l + c.y * l2 + both * l * l2, all_, c.x + c.y + both); stripLies[k] += one.lies + two.lies; stripMany[k] += some.x + some.y;
    }
    was = now; A0 = A; B0 = B; T0 = T; up0 = up1;
  }
}
`
// keyLight: the share of the soft box that is seen from a place, x for red light, y for the rest
// of it. place: "table", and "whole" while the poster is that; "paper"; or "room" where only the sums are needed.
const each = (place) => (place === "whole" ? "for (int k = 0; k < 1; k++) {" : "for (; from != 0; from &= from - 1) {\n    int k = lowest(from);") // the sheets asked for, a bit each: the whole poster is one
const key = (place) => `${SHEETS}
uniform highp sampler2D uEdges, uWhere, uRises, uNet;
uniform mediump sampler2DArray uSilver;
${place === "paper" ? "uniform int uKeyFrom, uWires, uSelf;\n" : ""}const float LOOSE = ${place === "table" || place === "whole" ? "1.0" : "0.0"}; // how much the site's rules for loose paper on a table count here
#define UNCUT ${place === "paper" ? "(uBits.w == 1)" : place === "whole"} // whether the poster is whole
// How much of the soft box lies on this side of a line that passes x of its radii from its middle.
vec4 part(vec4 x) { x = clamp(x, -1.0, 1.0); vec4 y = x * x; return 0.5 + x * (0.9375 - y * (0.625 - 0.1875 * y)); }
// What a sheet stands in front of is a box, in shares of the light: from x to y across it, from z to w along it.
float area(vec4 b) { vec2 s = max(b.yw - b.xz, 0.0); return s.x * s.y; }
float shared(vec4 a, vec4 b) { vec2 s = max(min(a.yw, b.yw) - max(a.xz, b.xz), 0.0); return s.x * s.y; }
// How the sheets add up. They keep the same light from a place, not each its own: where one lies
// along the one before (alike), what both stand in front of counts once (open: the share nothing
// stands in front of yet). What a sheet does not let through is taken off what was still there to
// go through it: all of the light where it is the first, less where it is not.
struct Sum { vec2 light; float open, last; vec4 box; };
int lowest(int bits) { return int(log2(float(bits & -bits)) + 0.5); }
Sum none() { return Sum(vec2(1.0), 1.0, 0.0, vec4(0.0)); }
void add(inout Sum s, vec4 box, float much, vec2 lets, float alike) {
  float both = mix(much * s.last, min(shared(box, s.box), min(much, s.last)), alike), was = s.open, shut = 1.0 - was;
  s.open *= clamp(1.0 - (much - both) / max(1.0 - s.last, 0.02), 0.0, 1.0);
  float fresh = was - s.open; s.light -= (1.0 - lets) * (fresh + min(max(much - fresh, 0.0), shut) * (s.light - was) / max(shut, 1e-4)); s.last = much; s.box = box;
}

// How far a sheet has come off the table. It stands clear as soon as it is lifted; a folded leaf from
// a little over the height of the pile, or a pile coming down would lose its weight on the way.
vec3 free(int k, vec3 h) { return mix(smoothstep(0.0, 0.08, h), smoothstep(0.078, 0.125, h), bvec3(!UNCUT && uPly[k].x > 0.5)); }
float free(int k, float h) { return free(k, vec3(h)).x; }
// (That of a loose sheet on the table is never harder than this, as in the site's booklets.)
vec3 least(vec3 free_) { return 0.04 * LOOSE * (1.0 - free_); }
float least(float free_) { return 0.04 * LOOSE * (1.0 - free_); }
// Piece i, seen from p along the light (q: where that comes down). at: the place on the print, how
// high it is above p, how much of the print goes by in one length.
vec4 inFront(int i, vec3 p, vec2 q, out vec4 at) {
  vec2 uv = (q - uTile[i].xy) * uTile[i].zw; at = vec4(0.0);
  if (any(bvec4(lessThanEqual(uv, vec2(0.0)), greaterThanEqual(uv, vec2(1.0))))) return vec4(0.0);
  uv = (uv + vec2(float(i & 3), float(i >> 2))) * vec2(0.25, 0.33333333);
  float level = dot(uPlane[i].xyz, vec3(q, 1.0)) - p.z; vec4 w = textureLod(uWhere, uv, 0.0), e = textureLod(uRises, uv, 0.0) + level; float h = w.x + level;
  // nothing of it is higher than p; or it sags below p between two higher edges
  if (h <= 0.0015 && (max(e.x, e.y) <= 0.0015 || min(e.x, e.y) > 0.0)) return vec4(0.0);
  // Each edge is as soft as it is high. An edge lower than p takes no part: there the sheet
  // comes down past p, on this side of it or, if it lies below p here, on the other.
  vec4 d = textureLod(uEdges, uv, 0.0), r = max(uReach[i >> 1] * max(e, 1e-4), least(free(i >> 1, h)));
  // Past its upper or its lower end the foot of a standing sheet has no part in it, only what is higher.
  r.xy = max(r.xy, 1.2 * uReach[i >> 1].x * max(r.z - d.z, r.w - d.w)); vec4 x = d / r;
  x.xy = mix(x.xy, mix(vec2(1.0), vec2(-1.0), lessThan(mix(d.yx, d.xy, bvec2(h > 0.0)), vec2(0.0))), lessThanEqual(e.xy, vec2(0.0))); x = part(x); at = vec4(w.yz, h, w.w);
  return vec4(min(x.x, x.y), max(x.x, x.y), 1.0 - x.z, x.w);
}
// Its shadow comes little by little: a sheet that lies on another throws nothing yet, and a
// loose one on the table less than half (both as in the site's booklets). What stands throws all of
// it, right from its foot.
vec2 strength(vec2 free_, vec2 h) { return mix(smoothstep(0.0015, 0.009, h), vec2(1.0), free_) * mix(vec2(1.0), mix(vec2(0.42), vec2(1.0), free_), LOOSE); }
float strength(float free_, float h) { return mix(smoothstep(0.0015, 0.009, h), 1.0, free_) * mix(1.0, mix(0.42, 1.0, free_), LOOSE); }
// What a sheet lets through where the light meets it: silver nothing, film the red (x) and
// hardly any of the rest (y). Two plies once it is folded, and all that lies pressed under it.
// (Of a sheet that lies on the table that falls under the sheet itself: beside it the shadow is plain.)
float clear(int k, vec2 at, float lod) {
  vec3 u = vec3(0.5 + 0.5 * at.x, at.y, float(UNCUT ? ${SEVENTH} : k)), d = vec3(0.5, -0.5, 0.0) * exp2(lod) / 256.0;
  return 1.0 - 0.25 * (textureLod(uSilver, u + d.xxz, lod).r + textureLod(uSilver, u + d.xyz, lod).r + textureLod(uSilver, u + d.yxz, lod).r + textureLod(uSilver, u + d.yyz, lod).r);
}
vec2 through(int k, vec4 at) {
  float lod = clamp(log2(at.z * uReach[k].x * at.w * (UNCUT ? 40.0 : 80.0) + 1e-4), 0.0, 8.0), back = 0.05 + 0.95 * pow(1.0 - uLight.z / at.w, 5.0);
  // its two faces send some of the light back, and nearly all where it only grazes them
  vec2 pass = uSun.zw * (1.0 - back) * (1.0 - back), lets = pass * clear(k, at.xy, lod);
  if (!UNCUT && uPly[k].x > 0.5) lets *= pass * clear(k, vec2(-at.x, at.y), lod) * uPly[k].y;
  float lifted = clamp(at.z / 0.7, 0.0, 1.0); return lets * mix(1.0, lifted * (1.5 - 0.5 * lifted * lifted), LOOSE);
}
// Two parts of one sheet, the one over the other or beside it: what they hide together (as one box,
// b), and what they let through.
float merged(int k, inout vec4 b, vec4 at, vec4 b2, vec4 at2, out vec2 lets) {
  float c = area(b) * strength(free(k, at.z), at.z), c2 = area(b2) * strength(free(k, at2.z), at2.z); lets = c > 0.0 ? through(k, at) : vec2(0.0); if (c2 <= 0.0) return c;
  vec2 lets2 = through(k, at2); float both = c > 0.0 ? min(shared(b, b2), min(c, c2)) : 0.0, all = c + c2 - both;
  lets = ((c - both) * lets + (c2 - both) * lets2 + both * lets * lets2) / all; b = c > 0.0 ? vec4(min(b.x, b2.x), max(b.y, b2.y), min(b.z, b2.z), max(b.w, b2.w)) : b2; return all;
}
${place !== "paper" ? strips : ""}${place === "paper" || place === "room" ? `// Leaves of one brochure that go over together stand a hair apart, edge on to the light: which of
// them is on this side of the paper is told by the same place on both (sheetOver).
${place === "paper" ? "centroid in vec3 vAt, vOver0, vOver1;" : "in vec3 vOver0, vOver1;"}
float over(int k, int self) { return mix(1.0, smoothstep(0.0, 0.004, k < 3 ? vOver0[k] : vOver1[k - 3]), min(uPly[k].z, uPly[self].z) * uPly[k].x * uPly[self].x); }
` : ""}// from: the sheets that may stand in between, a bit each; self, mine: the sheet and the piece of it
// that p is on.${place === "paper" ? " (zw: what the staples alone leave of it.)" : ""}
${place === "paper" ? "vec4 sharp" : "vec2 keyLight"}(vec3 p, int from, int self, int mine) {
${place !== "paper" ? `  if (from == 0) return vec2(1.0);
  inStrips(from, ${place === "room" ? "vQ" : "p"});
` : ""}  vec2 q = p.xy - uSun.xy * p.z; Sum sum = none(); int up = -1;
  ${each(place)} float alike = fract(uGrain[k].w) * 2.0; if (int(uGrain[k].w) != up) sum.last = 0.0; up = k;
${place === "paper" ? "    if (uTop[k >> 2][k & 3] < p.z) { sum.last = 0.0; continue; }\n" : ""}    vec4 at = vec4(0.0), at2 = at, b = at, b2 = at; vec2 lets = vec2(0.0); float c = 0.0;
    ${place === "paper" ? "{" : place === "whole" ? "const float f = 1.0; if (false) {" : "float f = uPly[k].z; if (f < 1.0) {"}
      if (k != self || mine == 1) b = inFront(2 * k, p, q, at);
      if ((uBits.x >> 2 * k + 1 & 1) == 1 && (k != self || mine == 0)) b2 = inFront(2 * k + 1, p, q, at2);
      c = merged(k, b, at, b2, at2, lets)${place === "paper" || place === "room" ? " * over(k, self)" : ""};
    }
${place !== "paper" ? `    // from the one way of taking it to the other without a step
    if (f > 0.0) {
      vec4 took = stripLets[k], d = box(stripLies[k] / max(stripMany[k], 1e-6), took.z); vec2 lets2 = took.xy / max(took.w, 1e-5); float c2 = took.z${place === "room" ? " * over(k, self)" : ""}, all = mix(c, c2, f);
      lets = (c * (1.0 - f) * lets + c2 * f * lets2) / max(all, 1e-5); b = mix(mix(mix(b, d, f), b, bvec4(c2 <= 0.0)), d, bvec4(c <= 0.0)); c = all;
    }
` : ""}    if (c > 0.0) add(sum, b, min(c, 1.0), lets, alike); else sum.last = 0.0;
  }
${place === "paper" ? `  vec4 light = vec4(sum.light, 1.0, 1.0);
  // the staples: a crown and two legs each
  if (uWires > 0 && q.x > uPin.x && q.y > uPin.y && q.x < uPin.z && q.y < uPin.w) for (int i = 0; i < uWires; i += 2) {
    vec3 a = uWire[i].xyz - p, b = uWire[i + 1].xyz - p; vec2 qa = a.xy - uSun.xy * a.z, qb = b.xy - uSun.xy * b.z, t = qb - qa; float l = length(t); if (l < 1e-5) continue; t /= l;
    float y0 = dot(qa, t), h = mix(a.z, b.z, clamp(-y0 / l, 0.0, 1.0)); if (h <= 0.0005) continue;
    float r = 0.24 * h, x = qa.x * t.y - qa.y * t.x; vec4 d = part(vec4(x + uWire[i].w, x - uWire[i].w, y0 + l, y0) / r);
    light *= 1.0 - (d.x - d.y) * (d.z - d.w) * smoothstep(0.0005, 0.002, h);
  }
  return light;` : "  return sum.light;"}
}
`
/* ---------- the room ---------- */

// the column a sheet's post stands on (from the sixth on: of a folded one)
const LINE = `int line(int i) { return int(uLines[i >> 2][i & 3] + 0.5); }
`
const ROOM = (place) => `
// How much of what it stands in front of a sheet takes away, on its dark side and on its lit one,
// which gives nearly as much light back.
const vec2 DARK = vec2(0.7, 0.1);
${LINE}// What gets through a sheet on the whole, for light that comes from all round.
vec2 mean(int k) { vec2 lets = uSun.zw * 0.85 * (1.0 - textureLod(uSilver, vec3(0.5, 0.5, float(UNCUT ? ${SEVENTH} : k)), 8.0).r); return !UNCUT && uPly[k].x > 0.5 ? lets * lets * uPly[k].y : lets; }
// The most sheet k can take up of the room from there (c: its middle, from p; n: the way p faces),
// by how large it is, how far off its nearest part, how high over the paper and how much edge on;
// and by how low over the horizon it stays.
float most(int k, vec3 c, vec3 n) {
  vec3 f = uFace[k].xyz, g = uGrain[k].xyz; float tip = dot(f, n), up = dot(c, f), rise = dot(c, n) + uBall[k].w * sqrt(max(1.0 - tip * tip, 0.0)) + uSize[k].z; if (rise <= 0.0) return 0.0;
  vec3 off = max(abs(vec3(dot(c, cross(g, f)), dot(c, g), up)) - uSize[k].xyz, 0.0); float d = dot(off, off);
  return min(uSize[k].w * rise * (abs(up) + uFace[k].w) / (d * d + 1e-5), d > rise * rise ? 0.5 - 0.5 * sqrt(1.0 - rise * rise / d) : 1.0);
}
// The share of the room that is seen from p, which faces n: every sheet as posts with flat
// paper between them (one strip if it is flat, else four or six), each strip for the angle it
// takes up. self, mine: as for keyLight, but here it is its own other half that is asked, after all
// the others and by itself (self less than none: it is not); v: how far up the sheet p is.
vec2 roomLight(vec3 p, vec3 n, int from${place === "room" ? ", int self, int mine, float v" : ""}) {
${place === "whole" ? "  if (from == 0) return vec2(1.0);\n" : ""}  Sum sum = none(); int up = -1;${place === "room" ? " bool own = self >= 0; vec2 others = vec2(1.0);" : ""}
  ${place === "room" ? "for (; any(bvec2(from != 0, own)); from &= from - 1) {\n    bool its = from == 0; int k = its ? self : lowest(from); if (its) { own = false; others = sum.light; sum = none(); up = -1; }" : each(place)} float alike = fract(uGrain[k].w) * 2.0; if (int(uGrain[k].w) != up) sum.last = 0.0; up = k;
    float full = most(k, uBall[k].xyz - p, n); if (full <= 0.008) { sum.last = 0.0; continue; }
    vec3 g = uGrain[k].xyz, t = normalize(g - n * dot(g, n) + 1e-5 * uLight), a = cross(t, n);
    vec2 take = vec2(0.0), was = vec2(0.0); vec4 b = vec4(1.0, 0.0, 0.0, 0.0), ends = vec4(0.0); float all = 0.0;
    int first = ${place === "room" ? "its && mine == 0 ? 2 : 0" : "0"}, last = ${place === "room" ? "its && mine == 1 ? 2 : " : ""}${place === "whole" ? "4" : "(uBits.y >> k & 1) == 1 ? 1 : uPly[k].x > 0.5 ? 6 : 4"};
    for (int i = first; i <= last; i++) {
      // the post, in the plane across it (x, and how high it stands where it is nearest) and its two ends (y, height)
      vec3 e0 = uPost[k * 14 + i * 2].xyz - p, e1 = uPost[k * 14 + i * 2 + 1].xyz - p;
      vec4 end = vec4(dot(e0, t), dot(e1, t), dot(e0, n) - 0.001, dot(e1, n) - 0.001); // what only touches it takes nothing
      vec2 now = mix(vec2(dot(e0, a), end.z), vec2(dot(e1, a), end.w), clamp(-end.x / max(end.y - end.x, 1e-4), 0.0, 1.0));
      // Its own other half is as near as a hair, and so are the pages of the brochure, which curl as
      // they are turned: those are looked up where they really lie at that height.
${place === "room" ? `      if (its || uBits.z == 1) { int c = line((uPly[k].x > 0.5 ? 5 : 0) + i); float r = v * ${ROWS}.0, r0 = min(floor(r), ${ROWS - 1}.0); vec3 m = mix(texelFetch(uNet, ivec2(c * 2, k * ${TALL} + int(r0)), 0).xyz, texelFetch(uNet, ivec2(c * 2, k * ${TALL} + int(r0) + 1), 0).xyz, r - r0) - p; now = vec2(dot(m, a), dot(m, n) - 0.001); }
` : ""}      if (i > first && (now.y > 0.0 || was.y > 0.0)) {
        // the strip up to here: from angle to angle (what lies lower than the paper itself is cut off),
        // and in the middle between them how far it reaches to both ends
        vec2 d = now - was; float cut = sign(was.x + d.x * was.y / (was.y - now.y + 1e-9));
        float s0 = was.y > 0.0 ? was.x * inversesqrt(dot(was, was)) : cut, s1 = now.y > 0.0 ? now.x * inversesqrt(dot(now, now)) : cut, turn = 0.5 * (s1 - s0), m = 0.5 * (s0 + s1);
        vec2 way = vec2(m, sqrt(max(1.0 - m * m, 0.0))); float off = (was.x * d.y - was.y * d.x) / (way.x * d.y - way.y * d.x + 1e-9), u = clamp(dot(way * off - was, d) / (dot(d, d) + 1e-9), 0.0, 1.0);
        vec4 e = mix(ends, end, u); float x = mix(was.x, now.x, u);
        if (e.z < 0.0 && e.w > 0.0) { e.x = mix(e.x, e.y, e.z / (e.z - e.w)); e.z = 0.0; } else if (e.w < 0.0 && e.z > 0.0) { e.y = mix(e.y, e.x, e.w / (e.w - e.z)); e.w = 0.0; }
        vec2 y = 0.5 + 0.5 * e.xy * inversesqrt(e.xy * e.xy + 0.617 * (x * x + e.zw * e.zw) + 1e-9);
        float lit = uPost[k * 14 + i * 2 - 2].w, piece = abs(turn), takes = piece * max(y.y - y.x, 0.0) * mix(DARK.x, DARK.y, smoothstep(0.0, 0.4, turn > 0.0 ? -lit : lit));
        if (turn > 0.0) take.x += takes; else take.y += takes;
        b = vec4(min(b.x, 0.5 + 0.5 * min(s0, s1)), max(b.y, 0.5 + 0.5 * max(s0, s1)), b.zw + y * piece); all += piece;
      }
      was = now; ends = end;
    }
    b.zw /= max(all, 1e-6); float takes = max(take.x, take.y) * smoothstep(0.008, 0.02, full);
    if (takes > 1e-4) add(sum, b, min(takes, 1.0), mean(k) * mix(1.0, smoothstep(0.03, 0.3, dot(uBall[k].xyz - p, n)), LOOSE), alike); else sum.last = 0.0;
  }
  return ${place === "room" ? "others * " : ""}sum.light;
}
`
// The room's light on every sheet, a tile of 64 × 128 for each half of it and each side one can
// see (uTiles: sheet, half, side), laid out as the page is, with a rim two texels wide. And beside
// it the soft box's, where a page stands edge on to it over the others: that is taken as strips
// then, as on the table, which would be too much to do for every pixel, and is soft enough for this.
const ROOMV = `${HEAD}${SHEETS}
${LINE}uniform highp sampler2D uNet; uniform ivec4 uTiles[24];
out vec3 vP, vQ, vT, vN, vOver0, vOver1; out float vV; flat out ivec4 vTile;
vec3 net(int k, int c, int r) { return texelFetch(uNet, ivec2(c * 2, k * ${TALL} + r), 0).xyz; }
void main() {
  ivec4 t = uTiles[gl_InstanceID]; int col = gl_VertexID % ${FOLD + 3}, row = gl_VertexID / ${FOLD + 3}, c = clamp(col - 1, 0, ${FOLD}) + t.y * ${FOLD}, r = clamp(row - 1, 0, ${ROWS}), i = t.x * 4 + t.y * 2 + t.z;
  vec4 a = texelFetch(uNet, ivec2(c * 2, t.x * ${TALL} + r), 0), b = texelFetch(uNet, ivec2(c * 2 + 1, t.x * ${TALL} + r), 0);
  vec2 at = vec2(col == 0 ? 0.0 : col == ${FOLD + 2} ? 64.0 : 2.0 + 60.0 * (b.z + float(1 - t.y)), row == 0 ? 0.0 : row == ${ROWS + 2} ? 128.0 : 2.0 + 124.0 * b.w);
  vT = vP = vQ = a.xyz; vOver0 = vOver1 = vec3(0.0);
  // The pages of the brochure lie a hair apart, and count as flat paper from post to post: so does
  // the one that is asked, or its neighbour would stand before it where they bend.
  if (uBits.z == 1) {
    int m = c > ${FOLD} ? ${2 * FOLD} - c : c, j = 5; while (j < 10 && line(j + 1) < m) j++; int ca = line(j), cb = line(j + 1); if (c > ${FOLD}) { ca = ${2 * FOLD} - ca; cb = ${2 * FOLD} - cb; }
    float sa = texelFetch(uNet, ivec2(ca * 2 + 1, t.x * ${TALL}), 0).z, sb = texelFetch(uNet, ivec2(cb * 2 + 1, t.x * ${TALL}), 0).z, f = clamp((b.z - sa) / (sb - sa), 0.0, 1.0);
    vP = mix(net(t.x, ca, r), net(t.x, cb, r), f);
    // (vP; and for the strips also from its foot to its middle, and from there to its head: vQ. The
    // tiles know where it really lies: vT.)
    int from = r < ${ROWS / 2} ? 0 : ${ROWS / 2}; vQ = mix(mix(net(t.x, ca, from), net(t.x, cb, from), f), mix(net(t.x, ca, from + ${ROWS / 2}), net(t.x, cb, from + ${ROWS / 2}), f), float(r - from) / ${ROWS / 2}.0);
    for (int k = 0; k < 6; k++) { float d = dot(net(k, c, r) - a.xyz, vec3(a.w, b.xy)); if (k < 3) vOver0[k] = d; else vOver1[k - 3] = d; }
  }
  vN = vec3(a.w, b.xy) * (t.z == 0 ? 1.0 : -1.0); vV = b.w; vTile = t; gl_Position = vec4((vec2(float(i & 7) * 64.0, float(i >> 3) * 128.0) + at) / vec2(256.0, 192.0) - 1.0, 0.0, 1.0);
}`
// (Two programs, for the compiler's sake: the one for the room, the other for the soft box, which is drawn only
// where a page asks for it. boxes: that one.)
const ROOMF = (boxes) => `${HEAD}
in vec3 vP, vQ, vT, vN; in float vV; flat in ivec4 vTile; uniform int uOver[6], uAsks[6]; uniform vec3 uLight; out vec4 o;
${key("room")}${ROOM("room")}
void main() { ${boxes ? "o = vec4(1.0, 1.0, keyLight(vT, uAsks[vTile.x], vTile.x, -1));" : "o = vec4(roomLight(vP, normalize(vN), uOver[vTile.x], vTile.w == 1 ? vTile.x : -1, vTile.y, vV), 1.0, 1.0); // (on the inside its own other half too)"}
}`

/* ---------- on the paper, and on the table ---------- */

// For their vertices: the place itself, and how far the same place on each of the sheets lies over
// this one, square to it. Taken within the paper also where it covers a pixel only in part: at a
// sharp crease the light would else be that of a place beside the paper, and draw a line along it.
export const sheetOver = `
uniform highp sampler2D uNet; centroid out vec3 vAt, vOver0, vOver1;
void over(vec3 p, vec3 n) {
  vAt = p;
  ivec2 at = ivec2(gl_VertexID % ${WIDE} * 2, gl_VertexID / ${WIDE});
  for (int k = 0; k < 6; k++) { float d = dot(texelFetch(uNet, ivec2(at.x, k * ${TALL} + at.y), 0).xyz - p, n); if (k < 3) vOver0[k] = d; else vOver1[k - 3] = d; }
}
`
// For the programs that draw the film. shaded: how much of the shadows is meant to be seen
// (uShade). uSelf: which sheet this is.
export const lighting = `
uniform vec3 uLight; uniform float uShade, uTurn; uniform highp sampler2D uRoom;
${key("paper")}
// While it is whole the poster is bent as a piece of a pipe is (print-fold-model.js,
// posterSection), and keeps the light from its own inner side: a ray that leaves the pipe's
// wall at an angle meets it again where it has turned by twice that angle, or, past the
// poster's edge, not at all. n: the way this side faces.
vec4 poster(vec2 s, vec3 n) {
  vec2 to = uHeld.xy, on = uHeld.zw, beside = vec2(-on.y, on.x), at = vec2(uBend.w * (float(uSelf & 1) * 2.0 - 1.0 + s.x), 1.0 - 2.0 * float(uSelf >> 1) + 2.0 * s.y), here = vec2(dot(at, on), dot(at, beside)), size = vec2(${POSTER[0]}.0, ${POSTER[1]}.0);
  float steep = uBend.x + uBend.y * here.x, turn = max(abs(uBend.y), 1e-3), nl = dot(n, uLight);
  if (dot(n, vec3(-sin(steep) * to, cos(steep))) * uBend.y <= 0.0) return vec4(1.0); // its outer side
  // the soft box: how far along the pipe's wall, and along the pipe, the ray meets it, and how soft its edge is from there
  vec2 key = vec2(1.0); float go = dot(uLight.xy, to) * cos(steep) + uLight.z * sin(steep), flat_ = length(vec2(go, nl));
  if (nl > 0.0) {
    float up = atan(nl, abs(go)), chord = 2.0 * sin(up) / turn; vec2 met = here + vec2(sign(go) * 2.0 * up / turn, chord * dot(uLight.xy, vec2(-to.y, to.x)) / flat_), soft = ${(FADE * SOFT_BOX).toFixed(4)} / flat_ * vec2(2.0 / turn, chord);
    vec2 there = met.x * on + met.y * beside, x = (size - abs(there)) / vec2(length(soft * vec2(on.x, beside.x)), length(soft * vec2(on.y, beside.y))); vec4 hides = part(vec4(x, 0.0, 0.0));
    float back = 0.05 + 0.95 * pow(max(1.0 - nl, 0.0), 5.0);
    if (hides.x * hides.y > 0.0) key -= hides.x * hides.y * (1.0 - uSun.zw * (1.0 - back) * (1.0 - back) * clear(0, vec2(uBend.w * there.x / ${POSTER[0]}.0, there.y / ${2 * POSTER[1]}.0 + 0.5), clamp(log2(chord * 8.0 + 1e-4), 0.0, 8.0)));
  }
  // the room: how high the wall stands before it on either hand
  vec2 off = here.y * beside * sign(on), k = 1.0 / max(abs(on), 1e-4), ends = vec2(min((size.x - off.x) * k.x, (size.y - off.y) * k.y) - here.x, min((size.x + off.x) * k.x, (size.y + off.y) * k.y) + here.x);
  vec2 rise = cos(0.5 * turn * max(ends, 0.0)); return vec4(key, vec2(1.0 - 0.5 * (2.0 - rise.x - rise.y) * uBend.z));
}
vec2 shaded(vec2 light) { return 1.0 - uShade * (1.0 - light); }
// which piece of its sheet s is on (uTurn: where it turns over)
int piece(float s, float closed) { return (closed < 1.0 ? s : -abs(s)) < uTurn ? 0 : 1; }
// The small picture's tile i, at s: a cubic B-spline through its texels, in four reads, once.
vec4 seen_; int read_ = -1;
vec4 small(int i, vec2 s) {
  if (read_ == i) return seen_; read_ = i;
  vec2 at = clamp(vec2(s.x < 0.0 ? 1.0 + s.x : s.x, s.y), 0.0, 1.0) * vec2(60.0, 124.0) + 1.5, b = floor(at), f = at - b, g = 1.0 - f, o = vec2(float(i & 7) * 64.0, float(i >> 3) * 128.0);
  vec2 w0 = g * g * g / 6.0, w1 = (4.0 + f * f * (3.0 * f - 6.0)) / 6.0, w3 = f * f * f / 6.0, h = w0 + w1, k = 1.0 - h, p0 = (o + b - 0.5 + w1 / h) / vec2(512.0, 384.0), p1 = (o + b + 1.5 + w3 / k) / vec2(512.0, 384.0);
  return seen_ = h.y * (h.x * textureLod(uRoom, p0, 0.0) + k.x * textureLod(uRoom, vec2(p1.x, p0.y), 0.0)) + k.y * (h.x * textureLod(uRoom, vec2(p0.x, p1.y), 0.0) + k.x * textureLod(uRoom, p1, 0.0));
}
// (Inside a closed leaf: on the half that is over this place.)
vec2 roomHere(vec2 s, bool front, float closed) { if (!front && closed >= 1.0) s.x = -s.x; return small(uSelf * 4 + (s.x < 0.0 ? 0 : 2) + (front || closed >= 1.0 ? 0 : 1), s).xy; }
// The soft box: from the sheets' tiles, or, on a page that another stands edge on over, from the
// small picture (then without the staples, which are too fine for it). vS: the place on the print,
// as the program that takes this in calls it.
vec2 keyLight(vec3 p, int from, int self, int mine) {
  float much = uSmall[uSelf >> 2][uSelf & 3]; vec4 light = sharp(p, much < 1.0 ? from : 0, self, mine); if (much <= 0.0) return light.xy;
  vec2 soft = small(uSelf * 4 + (vS.x < 0.0 ? 0 : 2), vS).zw * light.zw; return much < 1.0 ? mix(light.xy, soft, much) : soft;
}
`
// The table: patches of the picture (aCell: which one, the sheets that count there for the
// soft box, for the room), each a net of 4 × 4, laid down where the table is seen through it.
const TABLEV = (place) => `${HEAD}
layout(location=3) in vec4 aCell; uniform mat4 uVP; uniform vec3 uLight;
out vec3 vP; out vec2 vRoom; flat out ivec2 vFrom;
${key(place)}${ROOM(place)}
const float DEEP = ${FLOOR_Z};
void main() {
  vec2 s = (aCell.xy + vec2(float(gl_VertexID % 5), float(gl_VertexID / 5)) * 0.25) / vec2(${ACROSS}.0, ${DOWN}.0) * 2.0 - 1.0; mat4 m = uVP;
  vec2 a = vec2(m[0][0], m[1][0]) - s.x * vec2(m[0][3], m[1][3]), b = vec2(m[0][1], m[1][1]) - s.y * vec2(m[0][3], m[1][3]), e = vec2((s.x * m[2][3] - m[2][0]) * DEEP + s.x * m[3][3] - m[3][0], (s.y * m[2][3] - m[2][1]) * DEEP + s.y * m[3][3] - m[3][1]);
  vP = vec3(vec2(e.x * b.y - a.y * e.y, a.x * e.y - e.x * b.x) / (a.x * b.y - a.y * b.x), DEEP); gl_Position = uVP * vec4(vP, 1.0); gl_Position.z = gl_Position.w;
  ivec2 from = ivec2(aCell.zw + 0.5); bool near = from.y >= 64; from.y &= 63; vRoom = near ? vec2(1.0) : roomLight(vP, vec3(0.0, 0.0, 1.0), from.y); vFrom = ivec2(from.x, near ? from.y : 0);
}`
// The light lost there darkens the page's own ground (uGround), and red that comes through the film
// is laid over it.
const TABLEF = (place) => `${HEAD}
in vec3 vP; in vec2 vRoom; flat in ivec2 vFrom; out vec4 o; uniform vec3 uLight; uniform float uDense, uAmbient, uGround;
${COLOR}${key(place)}${ROOM(place)}
void main() {
  vec2 lost = (1.0 - uAmbient) * (1.0 - keyLight(vP, vFrom.x, -1, 0)) + uAmbient * (1.0 - vRoom * roomLight(vP, vec3(0.0, 0.0, 1.0), vFrom.y));
  vec3 lit = mix(vec3(1.0), srgb(1.0 - max(lost - 0.004, 0.0).xyy), uDense);
  // A long soft edge would show the levels as rings, and as rings in turn pink and grey where red
  // comes through. So it is reckoned in the levels the page itself will show (drop: how many darker,
  // for red and for the rest), up to one to and fro from pixel to pixel. That noise is as strong on
  // a whole level as between two, or it would fall silent there and be a ring again; only below
  // the first it is weaker, or it would begin with a step. Red has its own where red comes through:
  // a screen of other colours than sRGB rounds once more, and that evens out only if they differ.
  float page = floor(uGround * 255.0 + 0.5); vec2 drop = page * (1.0 - lit.xy), way = 2.0 * fract(52.9829189 * fract(vec2(dot(gl_FragCoord.yx + 5.588, vec2(0.06711056, 0.00583715)), dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) - 1.0; if (drop.y - drop.x < 0.25) way.x = way.y;
  drop = floor(drop + 0.5 + mix(0.5 * way, sign(way) * (1.0 - sqrt(1.0 - abs(way))), smoothstep(0.5, 1.5, drop)));
  // black that takes at least as many off the page, and what of them is given back
  float cover = max(ceil((max(drop.x, drop.y) - 0.5) * 255.0 / page), 0.0); o = vec4(floor(page * cover / 255.0 + 0.5) - drop.xyy, cover) / 255.0;
}`
export const lightPrograms = { cast: [CASTV, CASTF], cover: [COVERV, COVERF], rooms: [ROOMV, ROOMF(false)], boxes: [ROOMV, ROOMF(true)], table: [TABLEV("table"), TABLEF("table")], whole: [TABLEV("whole"), TABLEF("whole")] }
const UNITS = { uL: 0, uR: 1, uEdges: 2, uWhere: 3, uRises: 4, uSilver: 5, uNet: 6, uRoom: 7 }

/* ---------- measuring the sheets ---------- */

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const point = (c, r) => (r * WIDE + c) * 8
// How far the light carries an edge that faces `d` sideways, for every unit it stands above
// the paper: more along the light's own way than across it.
const spread = (d, L) => { const l = Math.hypot(L[0], L[1]) || 1, a = (d[0] * L[0] + d[1] * L[1]) / l, b = (d[1] * L[0] - d[0] * L[1]) / l; return FADE * SOFT_BOX * Math.hypot(a / L[2] ** 2, b / L[2]) }

// A sheet's posts (seven pairs of [x, y, z, lit]) say how large it is, where it is and which way it
// lies. ends: the posts its middle lies between; to: the one that spans its plane with the first;
// bent: how far it leaves that.
function shape(posts, grain, { ends, to, area, bent }) {
  const mid = [0, 1, 2].map((j) => ends.reduce((sum, i) => sum + posts[i * 8 + j] + posts[i * 8 + 4 + j], 0) / ends.length / 2)
  const o = to * 8, f = cross([0, 1, 2].map((j) => posts[o + j] + posts[o + 4 + j] - posts[j] - posts[4 + j]), grain), l = Math.hypot(...f) || 1, face = f.map((x) => x / l)
  const from = (i) => [posts[i * 4] - mid[0], posts[i * 4 + 1] - mid[1], posts[i * 4 + 2] - mid[2]], most = (of) => { let m = 0; for (let i = 0; i < 14; i++) m = Math.max(m, of(from(i))); return m }
  const off = bent(mid, face), round = most((p) => Math.hypot(...p))
  return { mid, face, bent: off, round, size: [most((p) => Math.abs(dot(p, cross(grain, face)))), most((p) => Math.abs(dot(p, grain))), off, area / Math.PI] }
}

// A folded leaf is one piece to the light, as large as its two halves together: each of its three open
// edges is that of the half which reaches further there, as the light sees it (little by little, where
// they are even), and between them it goes over from the one half to the other. Answers its left half so.
const halves = Array.from({ length: 6 }, () => new Float32Array(WIDE * TALL * 8))
function together(k, v, slope) {
  const out = halves[k], other = (c, r) => point(COLUMNS - c, r), seen = (i, j) => [v[j] - v[i] - slope[0] * (v[j + 2] - v[i + 2]), v[j + 1] - v[i + 1] - slope[1] * (v[j + 2] - v[i + 2])]
  // the way from the cut edge to the fold, and from the foot to the head
  const way = (i, j) => { const [x, y] = seen(i, j), l = Math.hypot(x, y) || 1; return [x / l, y / l] }, m = ROWS / 2, across = way(point(0, m), point(FOLD, m)), up = way(point(FOLD / 2, 0), point(FOLD / 2, ROWS))
  const further = (places, [x, y]) => { let sum = 0; for (const [c, r] of places) { const [a, b] = seen(point(c, r), other(c, r)); sum += a * x + b * y } return smooth(0.5 + sum / places.length / 0.024) }
  const columns = [0, 6, 12, 18], cut = further([[0, 0], [0, m], [0, ROWS]], across.map((x) => -x)), foot = further(columns.map((c) => [c, 0]), up.map((x) => -x)), head = further(columns.map((c) => [c, ROWS]), up)
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= FOLD; c++) {
    const i = point(c, r), j = other(c, r), ends = foot + (head - foot) * r / ROWS, share = ends + (cut - ends) * v[i + 6] ** 2
    for (let n = 0; n < 8; n++) out[i + n] = v[i + n]; for (let n = 0; n < 3; n++) out[i + n] += (v[j + n] - v[i + n]) * share
  }
  return out
}

// (halves is there once, and so is what was measured of it.)
const known = Array(6).fill(null)
function measured(s, k, L, slope, low) {
  const was = known[k]; if (was && s.made !== undefined && was.made === s.made && was.low === low && was.L === L) return was.how
  known[k] = { made: s.made, low, L, how: measure(s, k, L, slope, low) }; return known[k].how
}
function measure(s, k, L, slope, low) {
  const shut = (s.closed ?? 0) >= 1, v = shut ? together(k, s.v, slope) : s.v, last = shut ? FOLD : COLUMNS, X = (i) => v[i] - slope[0] * v[i + 2], Y = (i) => v[i + 1] - slope[1] * v[i + 2]
  // grain: the way its fold runs; along and across: that, as the light sees it, and square to it
  let grain = [0, 0, 0]; for (let c = 0; c <= last; c++) for (let j = 0; j < 3; j++) grain[j] += v[point(c, ROWS) + j] - v[point(c, 0) + j]
  { const l = Math.hypot(...grain) || 1; grain = grain.map((x) => x / l) }
  let tx = grain[0] - slope[0] * grain[2], ty = grain[1] - slope[1] * grain[2]; { const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l }
  const ax = ty, ay = -tx, far = new Float64Array(last + 1)
  for (let c = 0; c <= last; c++) for (let r = 0; r <= ROWS; r += 6) { const i = point(c, r); far[c] += (X(i) * ax + Y(i) * ay) / 5 }
  // Where it turns over: the column from which the light sees it go back. A sheet that goes one way
  // all along is one piece, and so is a folded leaf.
  let turn = last; const at = (c, r) => { const i = point(c, r); return X(i) * ax + Y(i) * ay }, ways = (a, b) => { let d = 0; for (let r = 0; r <= ROWS; r += 6) d += Math.abs(at(b, r) - at(a, r)) / 5; return d }; let most = ways(0, last) + 0.001
  if (!shut) for (let c = 1; c < last; c++) { const d = ways(0, c) + ways(c, last); if (d > most) { most = d; turn = c } }
  // How much of it is to be taken as strips. A folded leaf while the light sees little of its width, be it only below, where it curls;
  // an open one from the moment the light only grazes some part of it (least: how steeply it falls
  // where it falls flattest, less than nothing where the sheet has gone over), until the half that
  // goes over is wide again.
  let edgeOn = 0; if (shut) { let least = 1e9; for (let r = 0; r <= ROWS; r += 6) least = Math.min(least, (at(last, r) - at(0, r)) * Math.sign(far[last] - far[0])); edgeOn = 1 - smooth((least - 0.58) / 0.12) }
  if (!shut) {
    let least = 1, way = 0; const falls = []
    for (let r = 0; r <= ROWS; r += 4) for (let c = 0; c <= COLUMNS; c += 4) { const i = point(c, r) + 3; falls.push(v[i] * L[0] + v[i + 1] * L[1] + v[i + 2] * L[2]) }
    for (const f of falls) way += f; way = Math.sign(way) || 1; for (const f of falls) least = Math.min(least, f * way)
    edgeOn = (1 - smooth((least - 0.08) / 0.25)) * (turn === last ? 1 : 1 - smooth((Math.abs(far[last] - far[turn]) - 0.8) / 0.15))
  }
  // a page that has gone over below and not above: from which row on it has not
  let cross = 0; if (shut) for (let r = 0, was = 0; r <= ROWS && !cross; r++) { const w = at(last, r) - at(0, r); if (r && w * was < 0) cross = r - 1 + was / (was - w); was = w }
  const spot = (c, r) => { const a = point(c, Math.min(Math.floor(r), ROWS - 1)), b = a + WIDE * 8, f = r - Math.min(Math.floor(r), ROWS - 1), z = v[a + 2] + (v[b + 2] - v[a + 2]) * f; return [v[a] + (v[b] - v[a]) * f - slope[0] * z, v[a + 1] + (v[b + 1] - v[a + 1]) * f - slope[1] * z, z] }
  const pieces = (cross ? [[0, last, 0, cross], [0, last, cross, ROWS]] : turn === last ? [[0, last, 0, ROWS]] : [[0, turn, 0, ROWS], [turn, last, 0, ROWS]]).map(([a, b, from, to]) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, top = -1e9, over = 0
    for (let r = 0; r <= ROWS; r++) {
      const row = from + (to - from) * r / ROWS, under = Math.min(Math.floor(row), ROWS - 1), f = row - under
      for (let i = point(a, under), j = i + WIDE * 8, end = point(b, under); i <= end; i += 8, j += 8) { // (spot, written out)
        const z = v[i + 2] + (v[j + 2] - v[i + 2]) * f, x = v[i] + (v[j] - v[i]) * f - slope[0] * z, y = v[i + 1] + (v[j + 1] - v[i + 1]) * f - slope[1] * z
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z > top) top = z
      }
    }
    // the rim has to hold the softest edge this piece can throw (softer yet when it is turned edge on, see CASTV)
    const way = (r) => { const p = spot(a, r), q = spot(b, r); return [q[0] - p[0], q[1] - p[1]] }
    const slant = (r) => { const [dx, dy] = way(r); return (1 - smooth((Math.abs(dx * ax + dy * ay) - 0.05) / 0.25)) * Math.abs(dx * tx + dy * ty) }
    const rim = rimOf(L, top - low) + Math.max(slant(from), slant(to)), gx = rim * (Math.abs(ax) + Math.abs(tx)), gy = rim * (Math.abs(ay) + Math.abs(ty)), k = 1 + 6 / TILE, wx = (x1 - x0 + 2 * gx) * k, wy = (y1 - y0 + 2 * gy) * k
    // square to its lower and its upper edge
    const end = (r) => { const [dx, dy] = way(r), l = Math.hypot(dx, dy) || 1, sign = -dy * tx + dx * ty < 0 ? -1 : 1, t = smooth((Math.abs(dx * ax + dy * ay) - 0.05) / 0.25), nx = tx + (-dy / l * sign - tx) * t, ny = ty + (dx / l * sign - ty) * t, n = Math.hypot(nx, ny) || 1; return [nx / n, ny / n] }
    // Heights are kept as what is left over a plane through the piece: small numbers, held exactly.
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; let n = 0, sx = 0, sy = 0, sz = 0, xx = 1e-3, xy = 0, yy = 1e-3, xz = 0, yz = 0
    for (let r = 0; r <= ROWS; r += 6) for (let c = a, row = from + (to - from) * r / ROWS, under = Math.min(Math.floor(row), ROWS - 1), f = row - under; c <= b; c++) {
      const i = point(c, under), j = i + WIDE * 8, z = v[i + 2] + (v[j + 2] - v[i + 2]) * f, x = v[i] + (v[j] - v[i]) * f - slope[0] * z - cx, y = v[i + 1] + (v[j + 1] - v[i + 1]) * f - slope[1] * z - cy; n++; sx += x; sy += y; sz += z; xx += x * x; xy += x * y; yy += y * y; xz += x * z; yz += y * z; over += c === a ? -x * ax - y * ay : c === b ? x * ax + y * ay : 0 }
    xx -= sx * sx / n; yy -= sy * sy / n; xy -= sx * sy / n; xz -= sx * sz / n; yz -= sy * sz / n; const det = xx * yy - xy * xy || 1, px = (xz * yy - yz * xy) / det, py = (yz * xx - xz * xy) / det
    return { from: [a, b], rows: [from, to, 0, 0], box: [x0, y0, x1, y1], ends: [...end(from), ...end(to)], tile: [cx - wx / 2, cy - wy / 2, 1 / wx, 1 / wy], plane: [px, py, (sz - px * sx - py * sy) / n - px * cx - py * cy, over < 0 ? -rim : rim] }
  })
  const list = columns(v, POSTS, shut), posts = Float32Array.from({ length: 56 }, (_, n) => { const i = Math.min(n >> 3, list.length - 1), j = n & 3, c = list[i], o = point(c, n & 4 ? ROWS : 0), m = point((c + (list[i + 1] ?? c)) >> 1, ROWS / 2) + 3; return j < 3 ? v[o + j] : v[m] * L[0] + v[m + 1] * L[1] + v[m + 2] * L[2] })
  // How far it leaves its plane (its left half's, if it is folded). A flat one needs no posts but its own two edges.
  const bent = (mid, face) => { let most = 0; for (let r = 0; r <= ROWS; r += 6) for (let c = 0; c <= last; c += 2) { const i = point(c, r); most = Math.max(most, Math.abs((v[i] - mid[0]) * face[0] + (v[i + 1] - mid[1]) * face[1] + (v[i + 2] - mid[2]) * face[2])) } return most }
  const how = shape(posts, grain, shut ? { ends: [0, 6], to: 6, area: 2, bent } : { ends: [0, 2, 4], to: 1, area: 4, bent })
  const flat = how.bent < 0.003, all = posts.slice(); if (flat) posts.copyWithin(8, 48, 56)
  const e = pieces[0].ends
  return { ...how, v, shut, flat, grain, posts, all, pieces, closed: s.closed ?? 0, lies: !shut && s.box[5] - low < 0.06, edgeOn, turn: turn === last ? 9 : v[point(turn, 0) + 6], axes: [ax, ay, tx, ty], reach: [spread([ax, ay], L), spread([ax, ay], L), spread(e.slice(0, 2), L), spread(e.slice(2), L)] }
}
// Do all six lie in one binding: folded, and their cut edges at one place?
const bound = (sheets) => sheets.every(({ v, closed = 0 }) => closed >= 1 && [0, ROWS].every((r) => { const i = point(0, r), o = sheets[0].v; return Math.hypot(v[i] - o[i], v[i + 1] - o[i + 1], v[i + 2] - o[i + 2]) < 0.06 }))
const rimOf = (L, high) => Math.max(0.06, FADE * SOFT_BOX / L[2] ** 2 * high + 0.012)
// a sheet's posts for the strips. stands: how much it is one that stands on the table with its foot,
// and throws its shadow right from there (print-fold-play.js: the last leaf, on its way over)
const stripped = (v, shut, stands = 0) => {
  let bow = 0; const strip = columns(v, STRIPS, shut).flatMap((c) => { const [a, b, m] = [0, ROWS, ROWS / 2].map((r) => { const i = point(c, r); return [v[i], v[i + 1], v[i + 2]] }); bow = Math.max(bow, ...m.map((x, i) => Math.abs(x - (a[i] + b[i]) / 2))); return [...a, v[point(c, 0) + 6], ...b, stands, ...m, 0] })
  if (bow > 1e-3) for (let i = 11; i < strip.length; i += 12) strip[i] = 1
  return strip
}

// The whole poster, as it lies in a hand (print-fold-model.js, posterSection) or on the table:
// posts along the lines it does not bend in, one through each of its corners, the others evenly between.
function poster(held, L, slope, low) {
  const { side = [1, 1], to = [1, 0], theta = 0, bend = 0, spin = 0 } = held || {}, section = posterSection({ to, theta, bend, spin }), { half } = section, [dx, dy] = to, along = [-dy, dx, 0], T = [0, 0, 0]
  const at = (a, b) => { section.at(a, T); return [T[0] * dx - b * dy, T[0] * dy + b * dx, T[1]] }
  // From where to where a line that lies `a` from its middle runs over it; on: the way it comes up, as the poster itself lies.
  const on = askew(to, spin), run = (a) => { let from = -1e9, to = 1e9; for (const [o, d, most] of [[a * on[0], -on[1], POSTER[0]], [a * on[1], on[0], POSTER[1]]]) if (Math.abs(d) > 1e-6) { const p = (-most - o) / d, q = (most - o) / d; from = Math.max(from, Math.min(p, q)); to = Math.min(to, Math.max(p, q)) } return from < to ? [from, to] : [(from + to) / 2, (from + to) / 2] }
  const corner = Math.abs(Math.abs(on[0]) * POSTER[0] - Math.abs(on[1]) * POSTER[1]), many = [...Array.from({ length: WHOLE - 2 }, (_, j) => half * (2 * j / (WHOLE - 3) - 1)), -corner, corner].sort((a, b) => a - b)
  // (the room's: one through those corners too, unless they lie near its middle or its ends)
  const inner = half / 2 + (corner - half / 2) * smooth((corner / half - 0.15) / 0.15) * (1 - smooth((corner / half - 0.8) / 0.15)), five = [-half, -inner, 0, inner, half, half, half]
  const posts = new Float32Array(56)
  // The first and the last of the room's posts run along its own edge, from its foremost corner on:
  // all of it where that is nearly the way of the others, none of it where the corner leads.
  const [sx, sy] = on.map((v) => (v < 0 ? -1 : 1)), upright = Math.abs(on[0]) * POSTER[0] > Math.abs(on[1]) * POSTER[1], far = 2 * smooth((0.42 - Math.abs(on[upright ? 1 : 0])) / 0.25) - 1
  const edge = [[-sx, -sy], upright ? [-sx, sy * far] : [sx * far, -sy]].map(([x, y]) => [x * POSTER[0], y * POSTER[1]]).map(([x, y]) => [x * on[0] + y * on[1], y * on[0] - x * on[1]]).sort((p, q) => p[1] - q[1])
  five.forEach((a, i) => { section.at((a + (five[i + 1] ?? a)) / 2, T); const lit = L[2] * Math.cos(T[2]) - (L[0] * dx + L[1] * dy) * Math.sin(T[2]), ends = i === 0 ? edge : i > 3 ? [edge[1], edge[0]].map(([u, v]) => [-u, -v]) : run(a).map((b) => [a, b]); ends.forEach((q, e) => posts.set([...at(...q), lit], (i * 2 + e) * 4)) })
  // Where the table meets the edge it stands on (raised): along it from its foremost corner to its
  // other one, how high the one and the other is, as far as that counts. foot: how much it does. One
  // sees light under it only where neither the paper, seen from above, goes on over the shadow of that
  // edge (past), nor the shadow of what stands right over the edge comes back over it (back).
  const toLight = slope[0] * dx + slope[1] * dy, turn = () => Math.abs(Math.cos(T[2]) - toLight * Math.sin(T[2])), way = -Math.sign(toLight), line = many.map((a) => { section.at(a, T); return [T[0], T[1]] }), foot = [0, 0]
  const meets = [-1, 1].flatMap((c, i) => {
    const [p, q] = [[-sx, -sy], upright ? [-sx, sy] : [sx, -sy]].map(([x, y]) => [-c * x * POSTER[0], -c * y * POSTER[1]]).map(([x, y]) => at(x * on[0] + y * on[1], y * on[0] - x * on[1])), x = q[0] - p[0], y = q[1] - p[1], l = x * x + y * y
    const [x0, z0] = line.at(c < 0 ? 0 : -1); let past = 0, back = 0; for (const [x, z] of line) { past = Math.max(past, way * (x - x0)); back = Math.max(back, way * (x0 - x + toLight * (z - z0)) * (1 - smooth((z - z0 - 0.4) / 0.4))) }
    const much = foot[i] = smooth(Math.abs(toLight) / 0.1) * (1 - smooth((past - 0.1) / 0.3)) * (1 - smooth((back - 0.06) / 0.2)) * (1 - smooth((Math.max(p[2], q[2]) - 0.2) / 0.25))
    return [x / l, y / l, -(x * p[0] + y * p[1]) / l, (p[2] - FLOOR_Z) * much, (q[2] - FLOOR_Z) * much, 0, 0, 0]
  })
  // Its strips, and at each post how it is turned to the light, and whether it stands there.
  const turned = [], strip = many.flatMap((a) => run(a).flatMap((b, e) => { const p = at(a, b); if (!e) turned.push(turn(), foot[a < 0 ? 0 : 1], 0, 0); return e ? [...p, a, 0, 0, 0, 0] : [...p, a] }))
  const faces = L[2] * Math.cos(theta) - (L[0] * dx + L[1] * dy) * Math.sin(theta) // how much its middle faces the light, there
  const how = shape(posts, along, { ends: [0, 2, 4], to: 4, area: 4 * POSTER[0] * POSTER[1], bent: (mid, face) => many.reduce((most, a) => Math.max(most, Math.abs(dot(at(a, 0).map((x, j) => x - mid[j]), face))), 0) })
  // its window in the light's view
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, top = -1e9
  for (let i = 0; i < strip.length; i += i % 12 ? 8 : 4) { const x = strip[i] - slope[0] * strip[i + 2], y = strip[i + 1] - slope[1] * strip[i + 2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); top = Math.max(top, strip[i + 2]) }
  const rim = rimOf(L, top - low) * 1.42, box = [x0, y0, x1, y1]
  return { ...how, shut: false, flat: false, closed: 0, lies: false, grain: along, posts, strip, turned, meets, edgeOn: 1, held: [dx, dy, ...on], curl: [theta, bend / half / 2, 0.7 - 0.6 * smooth(Math.sign(bend) * faces / 0.4), side[0]], turn: 9, axes: [dx, dy, -dy, dx], reach: [to, to, along, along].map((d) => spread(d, L)), pieces: [{ from: [0, 0], box, ends: [0, 0, 0, 0], plane: [0, 0, 0, 0], tile: [x0 - rim, y0 - rim, 1 / (x1 - x0 + 2 * rim), 1 / (y1 - y0 + 2 * rim)] }] }
}

// Is no post of the one sheet further than that from the other's? (all: before a flat one is told in fewer)
function near(a, b, most) { for (let i = 0; i < 56; i += 4) if (Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]) > most) return false; return true }

// Closed leaves pressed together are one thick leaf to the light: the uppermost and the lowest stand
// for all of them (more: how much of what comes through the first the others let through as well).
// alike: how much a sheet lies along the one before it that still counts (up); that comes with the
// folding, not with the moment it is done. Returns those hidden, a bit each.
// To each other they are more than that: what one sees of a leaf in the pile, a hair of it at the edge, is
// dark because of the leaf next to it, not only of the uppermost, further off (beside: a bit each).
function press(kin, leaf) {
  let hidden = 0, was = -1, first = -1 // the sheet before; the one its pile begins with
  kin.forEach((m, k) => {
    if (!m) return
    const n = kin[was]; m.alike = 0; m.more = 1; m.up = Math.max(was, 0)
    const same = n ? dot(n.grain, m.grain) : 0; if (n) m.alike = smooth((same - 0.985) / 0.013) * smooth((Math.min(n.closed, m.closed) - 0.6) / 0.4)
    if (n?.shut && m.shut && same > 0.9998 && dot(n.face, m.face) > 0.9995 && near(m.all, n.all, 0.015)) {
      if (was !== first) { hidden |= 1 << was; kin[first].more *= leaf; m.up = first }
    } else first = k
    m.first = first; was = k
  })
  kin.forEach((m, k) => { if (m) m.beside = [k - 1, k + 1].reduce((bits, j) => (kin[j]?.first === m.first ? bits | 1 << j : bits), 0) })
  return hidden
}

// Which sheets can stand between sheet k and what lies the way `to`, a bit for each (its own
// other half always can, and is left out). light: only those the soft box is seen past from there.
function over(kin, k, to, light = false) {
  const m = kin[k], f = m.face, b = m.mid, side = dot(f, to) < 0 ? -1 : 1; let bits = 0
  kin.forEach((o, j) => {
    if (!o || j === k || (m.lies && o.lies)) return // (nor do sheets that lie side by side on the table)
    if (light && !o.pieces.some(({ tile: t }) => m.pieces.some(({ box: q }) => q[2] > t[0] && q[0] < t[0] + 1 / t[2] && q[3] > t[1] && q[1] < t[1] + 1 / t[3]))) return
    // Not a leaf that lies under it in the pile; and of the two pages of the open brochure neither
    // keeps the soft box from the other so that one could see it.
    const d = [0, 1, 2].map((i) => o.mid[i] - b[i]), up = dot(d, f) * side; if (m.shut && o.shut && m.bent < 0.03 && o.bent < 0.03 && ((up < 0 && up > -0.06 && Math.hypot(...d) < 0.2) || (light && Math.abs(up) < 0.04 && Math.hypot(...d) > 0.5))) return
    let most = -1e9; for (let i = 0; i < (o.flat ? 4 : 14); i++) most = Math.max(most, ((o.posts[i * 4] - b[0]) * f[0] + (o.posts[i * 4 + 1] - b[1]) * f[1] + (o.posts[i * 4 + 2] - b[2]) * f[2]) * side)
    if (most + o.bent + m.bent > 0.002) bits |= 1 << j
  })
  return bits
}

// The table in patches, and for each the sheets whose shadow can reach it: of the soft box (six
// bits), of the room (six more, and one if they are so near that the room's light is worked out
// for every pixel). Where nothing does, nothing is drawn.
const NEAR = 0.1
const spots = new Float64Array((ACROSS + 1) * (DOWN + 1) * 2), patches = new Float32Array(ACROSS * DOWN * 4)
function reached(kin, hidden, m, slope) {
  // where the table is seen at x, y (from -1 to 1)
  const z = FLOOR_Z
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
      const f = s.face, g = s.grain, q = s.size, cx = s.mid[0] - x, cy = s.mid[1] - y, cz = s.mid[2] - z, level = Math.sqrt(Math.max(1 - f[2] * f[2], 0)), rise = cz + s.round * level + q[2]; if (rise <= 0) continue
      const up = Math.abs(cx * f[0] + cy * f[1] + cz * f[2]), e = Math.abs(cx * (g[1] * f[2] - g[2] * f[1]) + cy * (g[2] * f[0] - g[0] * f[2]) + cz * (g[0] * f[1] - g[1] * f[0])), l = Math.abs(cx * g[0] + cy * g[1] + cz * g[2])
      const o0 = Math.max(e - q[0] - half, 0), o1 = Math.max(l - q[1] - half, 0), o2 = Math.max(up - q[2] - half * level, 0), far = o0 * o0 + o1 * o1 + o2 * o2
      if (q[3] * rise * (up + half * level + (s.flat ? s.bent : s.round)) > 0.008 * (far * far + 1e-5) && far < rise * rise * 32) { room |= 1 << k; if (far < NEAR * NEAR) near = 64 }
    }
    if (key | room) { patches[n] = i; patches[n + 1] = j; patches[n + 2] = key; patches[n + 3] = room | near; n += 4 }
  }
  return n
}

/* ---------- drawing it ---------- */

const grid = (w, h) => { const out = new Uint16Array((w - 1) * (h - 1) * 6); let i = 0; for (let r = 0; r < h - 1; r++) for (let c = 0; c < w - 1; c++) { const a = r * w + c; for (const o of [0, 1, w, 1, w + 1, w]) out[i++] = a + o } return out }

export class FoldLight {
  // direction: the way to the light. pass: what gets through one ply of film (linear). ground: the
  // page's grey. leaf: about how much red gets through one folded leaf.
  constructor(gl, { direction: L, ambient, pass, ground }) {
    Object.assign(this, { gl, L, ambient, ground, slope: [L[0] / L[2], L[1] / L[2]], leaf: (0.85 * 0.5 * pass[0]) ** 2 })
    const data = this.data = new Float32Array(SIZE * 4), at = this.at = {}; let o = 0
    for (const [name, n] of Object.entries(BLOCK)) { at[name] = data.subarray(o, o + n * 4); o += n * 4 }
    this.bits = new Int32Array(data.buffer, o * 4, 4); at.uSun.set([...this.slope, pass[0], (pass[1] + pass[2]) / 2])
    this.laid = [] // which make of each sheet lies in the picture of the nets
    this.block = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, this.block); gl.bufferData(gl.UNIFORM_BUFFER, data, gl.DYNAMIC_DRAW)
    const texture = (kind, how, make) => { const t = gl.createTexture(); gl.bindTexture(kind, t); make(); gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, how); gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, how === gl.NEAREST ? how : gl.LINEAR); gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t }
    const target = (textures, depth) => {
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); textures.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0))
      if (depth) { const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, ...depth); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d) }
      gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); const whole = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      if (!whole && !gl.isContextLost()) throw new Error("light target")
      return fb
    }
    // the nets as a picture, two texels a point, and under them the folded ones as the light has them (together); the tiles of the pieces; the room's light on the sheets; the silver
    this.net = texture(gl.TEXTURE_2D, gl.NEAREST, () => gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, WIDE * 2, TALL * 12))
    this.tiles = [0, 1, 2].map(() => texture(gl.TEXTURE_2D, gl.LINEAR, () => gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, TILE * 4, TILE * 3))); this.casts = target(this.tiles, [TILE * 4, TILE * 3])
    this.room = texture(gl.TEXTURE_2D, gl.LINEAR, () => gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, 512, 384)); this.rooms = target([this.room])
    this.silver = texture(gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR, () => gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 9, gl.RGBA8, 256, 256, 7)); this.covered = false
    // nets without points of their own (the vertex shaders look them up): a tile's, a half sheet's, a patch of the table
    const net = (w, h, more) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, grid(w, h), gl.STATIC_DRAW); more?.(); gl.bindVertexArray(null); return { vao, count: (w - 1) * (h - 1) * 6 } }
    this.tileNet = net(COLUMNS + 3, ROWS + 3); this.halfNet = net(FOLD + 3, ROWS + 3)
    this.patchNet = net(5, 5, () => { this.patches = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.patches); gl.bufferData(gl.ARRAY_BUFFER, patches, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(3, 1) })
  }

  // Once a program is there: where it finds the sheets and the pictures.
  adopt({ p, u }) {
    const gl = this.gl, block = gl.getUniformBlockIndex(p, "Sheets"); if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, block, 0)
    gl.useProgram(p); for (const [name, unit] of Object.entries(UNITS)) if (u[name]) gl.uniform1i(u[name], unit)
  }

  // For print-fold-renderer.js, prime: draws once with one of its own programs, as it will be used.
  prime(name) {
    const gl = this.gl, net = { cast: this.tileNet, rooms: this.halfNet, boxes: this.halfNet, table: this.patchNet, whole: this.patchNet }[name]; if (!net) return name === "cover"
    if (net !== this.patchNet) gl.bindFramebuffer(gl.FRAMEBUFFER, name === "cast" ? this.casts : this.rooms)
    gl.bindVertexArray(net.vao); gl.drawElementsInstanced(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0, 1); gl.bindVertexArray(null); return true
  }

  // The silver of the twelve pages, once.
  cover({ p }, pages) {
    const gl = this.gl, fb = gl.createFramebuffer(), third = [0, 85, 171, 256]
    gl.useProgram(p); gl.bindVertexArray(this.halfNet.vao); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    for (let k = 0; k < 6; k++) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pages[k * 2]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pages[k * 2 + 1])
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.silver, 0, k); gl.viewport(0, 0, 256, 256); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      const row = 2 - (k >> 1); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.silver, 0, SEVENTH); gl.viewport(k % 2 * 128, third[row], 128, third[row + 1] - third[row]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb)
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.silver); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); this.covered = true
  }

  // Everything the light needs to know of this frame (print-fold-play.js, at): the sheets'
  // measures, their tiles, and the room's light on them.
  see({ sheets, staples, whole, held, camera }, programs, pages) {
    const { gl, L, slope, at, bits } = this
    if (!this.covered) this.cover(programs.cover, pages)
    gl.disable(gl.BLEND)
    const low = Math.min(FLOOR_Z, ...sheets.map((s) => s.box[2])), high = Math.max(low + 0.1, ...sheets.map((s) => s.box[5]))
    const kin = this.kin = whole ? [poster(held, L, slope, low), null, null, null, null, null] : sheets.map((s, k) => measured(s, k, L, slope, low))
    const hidden = this.hidden = whole ? 0 : press(kin, this.leaf)
    if (whole) Object.assign(kin[0], { alike: 0, more: 1, up: 0 })
    // which sheets come between the soft box and each; and is that to be taken from the small picture?
    const seenBy = (m, bits) => bits & (~hidden | m.beside)
    const asks = this.asks = kin.map((m, k) => (whole ? 0 : seenBy(m, over(kin, k, L, true)))), one = !whole && bound(sheets), small = asks.map((from) => (one ? kin.reduce((most, m, k) => (from >> k & 1 ? Math.max(most, m.edgeOn) : most), 0) : 0))
    let pieces = 0, flat = 0, posts = 0; at.uFrom.fill(0); at.uSmall.set(small)
    kin.forEach((m, k) => {
      if (!m) return
      if (m.flat) flat |= 1 << k
      m.pieces.forEach((q, j) => { const i = 2 * k + j; pieces |= 1 << i; at.uRows.set(q.rows ?? [0, ROWS, 0, 0], i * 4); if (!one || m.edgeOn < 1) at.uFrom.set([...q.from, low - 0.05, 1 / (high - low + 0.1)], i * 4); at.uTile.set(q.tile, i * 4); at.uPlane.set(q.plane, i * 4); at.uEnds.set(q.ends, i * 4) })
      at.uAxes.set(m.axes, k * 4); at.uReach.set(m.reach, k * 4); at.uBall.set([...m.mid, m.round], k * 4); at.uGrain.set([...m.grain, m.up + 0.49 * m.alike], k * 4); at.uFace.set([...m.face, m.flat ? m.bent : m.round], k * 4); at.uSize.set(m.size, k * 4); at.uPost.set(m.posts, k * 56)
      const strip = m.edgeOn > 0 ? m.strip || stripped(m.v, m.shut, sheets[k].stands) : null; at.uPly.set([m.shut ? 1 : 0, m.more, m.edgeOn, 0], k * 4)
      if (strip) {
        const [ax, ay, tx, ty] = m.axes, near = [1e9, -1e9, 1e9, -1e9]
        for (let i = 0; i < strip.length; i += 4) { if (i % 12 === 8 && !strip[i + 3]) continue; const h = strip[i + 2], x = strip[i] - slope[0] * h, y = strip[i + 1] - slope[1] * h; [[x * ax + y * ay, m.reach[0], 0], [x * tx + y * ty, m.reach[2], 2]].forEach(([d, reach, o]) => { const soft = Math.max(reach * (h - low), 0.045); near[o] = Math.min(near[o], d - soft); near[o + 1] = Math.max(near[o + 1], d + soft) }) }
        // (One that curls: its lower and its upper half a row each, from post to post in the middle.)
        const many = strip.length / 12, curls = strip[11] > 0
        for (let half = 0; half < (curls ? 2 : 1); half++) for (let j = 0; j < many; j++, posts++) {
          const o = j * 12, a = curls && half ? o + 8 : o, b = curls && !half ? o + 8 : o + 4
          at.uStrip.set([strip[a], strip[a + 1], strip[a + 2], strip[o + 3], strip[b], strip[b + 1], strip[b + 2], strip[o + 7]], posts * 8); at.uRow.set([k, j, many - 1 - j, curls ? half / 2 : -1], posts * 4)
        }
        if (whole) { at.uTurned.set(m.turned); at.uMeets.set(m.meets) } at.uNear.set(near, k * 4)
      }
    })
    if (whole) { at.uHeld.set(kin[0].held); at.uBend.set(kin[0].curl) }
    // a staple: its crown, and its legs
    staples.slice(0, 4).forEach(({ x, y, z, lean, air }, i) => {
      const h = STAPLE_LENGTH / 2, foot = [x - 0.05 * Math.sin(lean), z - 0.05 * Math.cos(lean)], wide = 0.0035 + 0.0042 * air
      at.uWire.set([x, y - h, z, wide, x, y + h, z, wide, x, y - h, z, wide, foot[0], y - h, foot[1], wide, x, y + h, z, wide, foot[0], y + h, foot[1], wide], i * 24)
    })
    const pin = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < Math.min(4, staples.length) * 24; i += 4) { const z = at.uWire[i + 2], x = at.uWire[i] - slope[0] * z, y = at.uWire[i + 1] - slope[1] * z, soft = 0.24 * (z - low) + at.uWire[i + 3]; pin[0] = Math.min(pin[0], x - soft); pin[1] = Math.min(pin[1], y - soft); pin[2] = Math.max(pin[2], x + soft); pin[3] = Math.max(pin[3], y + soft) }
    at.uLines.set([...POSTS.open, ...columns(sheets[0].v, POSTS, true)]); at.uPin.set(pin); sheets.forEach((s, k) => { at.uTop[k] = s.box[5] }); at.uList[0] = posts; this.wires = Math.min(4, staples.length) * 6; bits.set([pieces, flat, one ? 1 : 0, whole ? 1 : 0])
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.block); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, this.data)
    if (whole) return

    gl.activeTexture(gl.TEXTURE6); const lay = (k, v) => gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, k * TALL, WIDE * 2, TALL, gl.RGBA, gl.FLOAT, v)
    sheets.forEach((s, k) => { if (s.made !== undefined && this.laid[k] === s.made) return; this.laid[k] = s.made; lay(k, s.v); if (kin[k].shut) lay(k + 6, kin[k].v) })
    gl.useProgram(programs.cast.p); gl.bindFramebuffer(gl.FRAMEBUFFER, this.casts); gl.viewport(0, 0, TILE * 4, TILE * 3); gl.enable(gl.DEPTH_TEST); gl.depthMask(true)
    gl.clearBufferfv(gl.COLOR, 0, [8, 8, -8, -8]); gl.clearBufferfv(gl.COLOR, 1, [-100, 0, 0, 1]); gl.clearBufferfv(gl.COLOR, 2, [-100, -100, -100, -100]); gl.clearBufferfv(gl.DEPTH, 0, [1])
    gl.bindVertexArray(this.tileNet.vao); gl.drawElementsInstanced(gl.TRIANGLES, this.tileNet.count, gl.UNSIGNED_SHORT, 0, 12)
    // The room, on both sides of a sheet while it is being folded, else on the one that is seen.
    const eye = camera.eye, seen = [], both = ({ shut, flat }) => !shut && !flat, above = kin.map((m, k) => seenBy(m, over(kin, k, eye.map((v, i) => v - m.mid[i])) | (both(m) ? over(kin, k, eye.map((v, i) => m.mid[i] - v)) : 0)))
    kin.forEach((m, k) => { for (let i = 0; i < 4; i++) if (both(m) || !(i & 1)) seen.push(k, i >> 1, i & 1, both(m) && i & 1 ? 1 : 0) })
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.rooms); gl.viewport(0, 0, 512, 384); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.halfNet.vao)
    const fill = ({ p, u }, tiles) => { gl.useProgram(p); gl.uniform4iv(u.uTiles, tiles); gl.uniform1iv(u.uOver, above); gl.uniform1iv(u.uAsks, asks); gl.uniform3fv(u.uLight, L); gl.drawElementsInstanced(gl.TRIANGLES, this.halfNet.count, gl.UNSIGNED_SHORT, 0, tiles.length / 4) }
    fill(programs.rooms, seen)
    // and beside it the soft box's, of those that ask for it
    const asked = seen.filter((_, i) => { const k = seen[i & ~3]; return small[k] > 0 && asks[k] }); if (asked.length) { gl.colorMask(false, false, true, true); fill(programs.boxes, asked); gl.colorMask(true, true, true, true) }
    gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }
  // Where the programs look for all this.
  lend() {
    const gl = this.gl; gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.block)
    this.tiles.forEach((t, i) => { gl.activeTexture(gl.TEXTURE2 + i); gl.bindTexture(gl.TEXTURE_2D, t) }); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.silver)
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.net); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, this.room)
  }

  // What stands over sheet k in the soft box's light, for the program that draws it (key: a bit for
  // each sheet, wires: the staples' too).
  on(k) {
    const m = this.kin[k]; if (this.bits[3]) return { self: k, key: 0, wires: 0, turn: 9 }
    const key = this.asks[k] | (m.pieces.length > 1 && !m.shut ? 1 << k : 0), wires = k ? 0 : this.wires
    return { self: k, key, wires, turn: m.turn }
  }
  // The nearest to the eye first: what it hides need not be worked out.
  nearest(eye) { return this.bits[3] ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5].sort((a, b) => Math.hypot(...eye.map((v, i) => v - this.kin[a].mid[i])) - Math.hypot(...eye.map((v, i) => v - this.kin[b].mid[i]))) }
  // How far the cover, on its way over, has closed the soft box to the staples: they stand where it
  // turns, and it comes between when it is as steep as the light falls.
  get shut() { const [x, , z] = this.kin[0].mid; return smooth((Math.atan2(z - 0.03, x) - Math.atan2(this.L[2], this.L[0])) / 0.42 + 0.5) }

  // The table's shadows, after the paper and only where there is none: it lies behind everything.
  table(programs, vp, dense) {
    const gl = this.gl, { p, u } = this.bits[3] ? programs.whole : programs.table, n = reached(this.kin, this.hidden, vp, this.slope); if (!n) return
    gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uLight, this.L); gl.uniform1f(u.uAmbient, this.ambient); gl.uniform1f(u.uGround, this.ground); gl.uniform1f(u.uDense, dense)
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.bindVertexArray(this.patchNet.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.patches); gl.bufferSubData(gl.ARRAY_BUFFER, 0, patches, 0, n); gl.drawElementsInstanced(gl.TRIANGLES, this.patchNet.count, gl.UNSIGNED_SHORT, 0, n / 4)
    gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true)
  }
}
