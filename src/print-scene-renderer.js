// WebGL2 renderer for the baked print scenes (src/print-scene.js).
//
// What is baked (Blender, Cycles): the diffuse light on the ground and the
// back wall, shadows and the poster's red spill included, as lightmaps.
// What is live, because it depends on where you stand:
// - the wet paving's reflection: the scene drawn once more, mirrored in the
//   ground, at half the canvas's size, then blurred at a quarter; puddles
//   take the sharp copy and the damp paving the blurred one;
// - the print: bare red PET lit from behind, and one opaque metallic silver
//   that reflects two soft sources (the light the still's silver was lit by);
// - the panel's reflection in the shelter's back glass (the panel drawn
//   mirrored behind the glass, added at the glass's reflectance);
// - highlights on the black steel from the roof strip, the street lamps and
//   the panel itself.
// Every pass writes display colour: exposure, then the Khronos PBR Neutral
// curve the stills were rendered with, then sRGB. Reflections are added in
// display space, which on this near-black ground is close to adding light.
import { prepareShaders } from "./print-gl-prepare.js"

const VERSION = "#version 300 es\nprecision highp float;\nprecision highp int;\n"

const TONE = `
uniform float uExposure;
vec3 pbrNeutral(vec3 c) {
  const float start = 0.76;
  const float desat = 0.15;
  float x = min(c.r, min(c.g, c.b));
  float off = x < 0.08 ? x - 6.25 * x * x : 0.04;
  c -= off;
  float peak = max(c.r, max(c.g, c.b));
  if (peak < start) return c;
  const float d = 1.0 - start;
  float np = 1.0 - d * d / (peak + d - start);
  c *= np / peak;
  float g = 1.0 - 1.0 / (desat * (peak - np) + 1.0);
  return mix(c, vec3(np), g);
}
vec3 toSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
vec3 display(vec3 linear) { return toSrgb(pbrNeutral(max(linear, 0.0) * uExposure)); }
`

const NOISE = `
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(i), b = hash12(i + vec2(1, 0)), c = hash12(i + vec2(0, 1)), d = hash12(i + vec2(1, 1));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
// Coverage of thin lines every \`period\` m, \`width\` m wide, filtered to the pixel so the joints never shimmer:
// lines thinner than a pixel fade to their average.
float lines(float coord, float period, float width) {
  float x = coord / period;
  float px = max(fwidth(x) * period, 1e-5);
  float d = abs(fract(x + 0.5) - 0.5) * period;
  float cov = clamp((width * 0.5 - d) / px + 0.5, 0.0, 1.0);
  return mix(cov, width / period, smoothstep(0.6, 2.4, px / width));
}
`

const LIGHTS = `
#define MAX_LIGHTS 32
uniform vec4 uPanelC[2];     // centre, w unused
uniform vec3 uPanelU[2];
uniform vec3 uPanelV[2];
uniform vec2 uPanelHalf;
uniform vec3 uPanelRad;      // the film's mean radiance (silver covers the rest)
float panelLobe(vec3 P, vec3 R, int i, float soft) {
  vec3 U = uPanelU[i], V = uPanelV[i];
  vec3 N = normalize(cross(U, V));
  float den = dot(R, N);
  if (abs(den) < 1e-4) return 0.0;
  float t = dot(uPanelC[i].xyz - P, N) / den;
  if (t <= 0.0) return 0.0;
  vec3 H = P + R * t - uPanelC[i].xyz;
  vec2 e = abs(vec2(dot(H, U), dot(H, V))) - uPanelHalf;
  float blur = soft * t + 0.01;
  vec2 k = 1.0 - smoothstep(-blur, blur, e);
  return k.x * k.y;
}
uniform vec4 uLightPos[MAX_LIGHTS];   // xyz, w = power (W)
uniform vec4 uLightDir[MAX_LIGHTS];   // xyz facing, w = cos of half the spread
uniform vec3 uLightCol[MAX_LIGHTS];
uniform int uLightCount;
const float PI = 3.14159265;
float ggxD(float nh, float a) { float a2 = a * a; float d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
// Diffuse and specular from the small sources, for the black steel, the kerb and the road.
vec3 shade(vec3 P, vec3 N, vec3 V, vec3 albedo, float rough, float f0) {
  vec3 diff = vec3(0.0), spec = vec3(0.0);
  float a = rough * rough;
  float nv = max(dot(N, V), 1e-3);
  for (int i = 0; i < MAX_LIGHTS; i++) {
    if (i >= uLightCount) break;
    vec3 Lv = uLightPos[i].xyz - P;
    float d2 = max(dot(Lv, Lv), 1e-3);
    vec3 L = Lv * inversesqrt(d2);
    float cl = dot(-L, uLightDir[i].xyz);
    float spread = smoothstep(uLightDir[i].w - 0.08, uLightDir[i].w + 0.02, cl);
    float I = uLightPos[i].w / PI * max(cl, 0.0) * spread;
    float nl = max(dot(N, L), 0.0);
    vec3 E = uLightCol[i] * I * nl / d2;
    diff += E;
    vec3 H = normalize(L + V);
    float F = f0 + (1.0 - f0) * pow(1.0 - max(dot(H, V), 0.0), 5.0);
    spec += uLightCol[i] * I / d2 * ggxD(max(dot(N, H), 0.0), a) * F / (4.0 * nv) * nl * 0.5;
  }
  // the lit panel itself, reflected: what makes the roof's underside and the steel's edges red in the still
  vec3 R = reflect(-V, N);
  float Fv = f0 + (1.0 - f0) * pow(1.0 - nv, 5.0);
  float soft = 0.15 + rough * 0.9;
  spec += uPanelRad * Fv * (panelLobe(P, R, 0, soft) + panelLobe(P, R, 1, soft));
  return albedo / PI * diff + spec;
}
`

const LIT_VS = VERSION + `
in vec3 aPos; in vec3 aNrm; in vec2 aUv; in float aMat; in vec3 aEmit;
uniform mat4 uViewProj;
uniform float uMirror;
out vec3 vPos; out vec3 vNrm; out vec2 vUv; flat out int vMat; out vec3 vEmit;
void main() {
  vPos = aPos; vNrm = aNrm; vUv = aUv; vMat = int(aMat + 0.5); vEmit = aEmit;
  vec3 p = aPos; p.y *= uMirror;
  gl_Position = uViewProj * vec4(p, 1.0);
}`

// Materials: 0 ground near, 1 ground far, 2 wall, 3 black steel, 4 kerb, 5 road, 6 emitter
const LIT_FS = VERSION + TONE + NOISE + LIGHTS + `
in vec3 vPos; in vec3 vNrm; in vec2 vUv; flat in int vMat; in vec3 vEmit;
uniform sampler2D uLm0, uLm1, uLm2, uRefl, uReflBlur;
uniform float uLmRange;
uniform vec3 uCam;
uniform int uReflectPass;
uniform vec2 uViewport;
uniform float uAmbient;
uniform float uLmGain;
out vec4 frag;
vec3 lm(sampler2D t, vec2 uv) { return uLmGain * uLmRange * pow(texture(t, uv).rgb, vec3(2.2)); }
// The paving, one of several (uPaving), drawn here rather than baked: the lightmap holds only light.
// Each pattern gives the distance from the point to its tile's nearest edge (m) and the tile's id; the joint
// is that distance under half the joint's width, filtered to the pixel so it never shimmers.
uniform int uPaving;
struct Tile { float e; vec2 id; };
Tile grid(vec2 b, vec2 size, float offset) {
  float row = floor(b.y / size.y);
  float x = b.x + offset * size.x * mod(row, 2.0);
  vec2 cell = vec2(floor(x / size.x), row);
  vec2 l = vec2(x - cell.x * size.x, b.y - row * size.y);
  return Tile(min(min(l.x, size.x - l.x), min(l.y, size.y - l.y)), cell);
}
Tile basket(vec2 b, float u) {
  vec2 blk = floor(b / (2.0 * u));
  vec2 l = b - blk * 2.0 * u;
  bool across = mod(blk.x + blk.y, 2.0) < 0.5;
  vec2 q = across ? l : l.yx;
  float r = floor(q.y / u);
  vec2 ll = vec2(q.x, q.y - r * u);
  return Tile(min(min(ll.x, 2.0 * u - ll.x), min(ll.y, u - ll.y)), blk * 2.0 + vec2(r, across ? 0.0 : 1.0));
}
Tile hexagon(vec2 b, float s) {
  vec2 uv = b / s;
  vec2 r = vec2(1.0, 1.7320508), h = r * 0.5;
  vec2 a = mod(uv, r) - h, c = mod(uv - h, r) - h;
  vec2 gv = dot(a, a) < dot(c, c) ? a : c;
  vec2 q = abs(gv);
  float d = max(dot(q, vec2(0.5, 0.8660254)), q.x);
  return Tile((0.5 - d) * s, floor((uv - gv) * 4.0 + 0.5));
}
// Detail finer than a pixel fades to its average, so specks and brush lines never shimmer as the view moves.
float lod(float freq) { return smoothstep(0.35, 1.2, max(max(fwidth(vPos.x), fwidth(vPos.z)), 1e-5) * freq); }
float detail(vec2 p, float freq) { return mix(vnoise(p * freq), 0.5, lod(freq)); }
float jointOf(Tile t, float width, float avg) {
  float px = max(max(fwidth(vPos.x), fwidth(vPos.z)), 1e-5);
  float cov = 1.0 - smoothstep(width * 0.5 - px * 0.5, width * 0.5 + px * 0.5, t.e);
  return mix(cov, avg, smoothstep(0.6, 2.4, px / width));
}
// Round pits, one at most per cell of size s (m): present with probability p, radius r0–r1 of the cell, the pit
// inside its cell. Its soft edge can spill over the cell's side, so the four cells nearest the point are drawn:
// with only its own cell, that edge would be cut where the next cell begins and flip pixels as the view moves.
// A pit at least a pixel across both ways has its edge softened by the pixel's reach across that edge, so it
// stays crisp side to side when seen at a low angle; a thinner one is softened evenly, or it would flicker in and
// out of a row of pixels as the view moves. Once a cell is under a pixel the pits fade to their mean cover.
float pits(vec2 b, float s, float p, float r0, float r1, float seed) {
  vec2 g = b / s;
  vec2 gx = dFdx(g), gy = dFdy(g);
  float px = max(max(abs(gx.x) + abs(gy.x), abs(gx.y) + abs(gy.y)), 1e-5);
  float squeeze = max(max(length(gx), length(gy)), 1e-5);
  float avg = min(p, 1.0) * 3.14159 * (r0 * r0 + r0 * r1 + r1 * r1) / 3.0;
  float fade = smoothstep(0.25, 0.9, px);
  if (fade >= 1.0) return avg;
  vec2 near = floor(g - 0.5);
  float cov = 0.0;
  for (int j = 0; j < 2; j++) {
    for (int i = 0; i < 2; i++) {
      vec2 id = near + vec2(float(i), float(j));
      if (hash12(id + seed) < p) {
        float r = mix(r0, r1, hash12(id + seed + 7.1));
        vec2 c = id + vec2(hash12(id + seed + 2.3), hash12(id + seed + 4.7)) * (1.0 - 2.0 * r) + r;
        vec2 v = g - c;
        float d = length(v);
        vec2 n = v / max(d, 1e-6);
        float w = mix(px, max(length(vec2(dot(gx, n), dot(gy, n))), 1e-5), smoothstep(0.5, 1.0, r / squeeze));
        cov = max(cov, 1.0 - smoothstep(r - w * 0.7, r + w * 0.7, d));
      }
    }
  }
  return mix(cov, avg, fade);
}
// The porous concrete of Red's reference (13 Dec): ground or shot-blasted so the fine sand shows ("salt and
// pepper") and the trapped air opens as pores, pits and the odd bug hole; satin, not polished. Red then asked
// for it a little coarser: larger pores at much the same count, sand and grit large enough to read as grains,
// dark stone among them, a rough grain and deeper clouding. Sizes are diameters.
vec3 porous(vec2 b, float tone, float blast) {
  float salt = pits(b, 0.006, 0.6, 0.14, 0.3, 31.0);                 // pale sand, 1.5–3.5 mm
  float grit = pits(b, 0.014, 0.4, 0.12, 0.26, 17.0);                // pale grit, 3.5–7 mm
  float pepper = pits(b, 0.008, 0.45, 0.12, 0.28, 23.0);             // dark stone, 2–4.5 mm
  float fine = pits(b, 0.005, min(0.65 * blast, 1.0), 0.1, 0.24, 11.0); // pinholes, 1–2.5 mm
  float mid = pits(b, 0.018, min(0.6 * blast, 0.95), 0.08, 0.2, 5.0); // pits, 3–7 mm
  float bug = pits(b, 0.12, 0.18 * blast, 0.03, 0.07, 3.0);          // bug holes, 7–17 mm
  vec3 c = vec3(tone, tone, tone * 1.01) * mix(0.82, 1.14, fbm(b * 0.8)) * mix(0.92, 1.07, fbm(b * 2.6));
  c *= mix(0.9, 1.1, detail(b, 220.0));
  c *= (1.0 + 0.9 * salt) * (1.0 + 0.5 * grit) * (1.0 - 0.25 * pepper);
  c *= (1.0 - 0.5 * fine) * (1.0 - 0.62 * mid) * (1.0 - 0.78 * bug);
  return c;
}
// A thin line that stays a line: the share of the pixel the band covers (box filter), so a 3 mm strip seen from
// far off is a faint one-pixel line rather than nothing. For widely spaced lines only (the period ≫ a pixel).
float stripOf(Tile t, float width) {
  float px = max(max(fwidth(vPos.x), fwidth(vPos.z)), 1e-5);
  float lo = max(t.e - px * 0.5, -width * 0.5), hi = min(t.e + px * 0.5, width * 0.5);
  return clamp((hi - lo) / px, 0.0, 1.0);
}
vec3 paving(vec2 b, out float joint, out float polish) {
  polish = 0.0;
  if (uPaving == 12) {          // porous concrete with 3 mm metal strips on a 2.4 m grid (Red's reference)
    Tile t = grid(b, vec2(2.4, 2.4), 0.0);
    float strip = stripOf(t, 0.004);
    joint = 0.0;
    polish = -0.55;
    return mix(porous(b, 0.19, 1.0), vec3(0.72, 0.72, 0.73), strip);
  }
  if (uPaving == 13) {          // the same, blasted harder, darker, no strips
    joint = 0.0;
    polish = -0.7;
    return porous(b, 0.15, 1.5);
  }
  if (uPaving == 1) {           // large slabs, 1200 × 600, stack bond
    Tile t = grid(b, vec2(1.2, 0.6), 0.0);
    joint = jointOf(t, 0.003, 0.0075);
    vec3 c = vec3(0.2, 0.2, 0.197) * mix(0.95, 1.05, hash12(t.id + 3.0));
    c *= mix(0.88, 1.06, fbm(b * 1.5));
    return mix(c, c * 0.3, joint);
  }
  if (uPaving == 2) {           // 400 × 200 pavers, running bond
    Tile t = grid(b, vec2(0.4, 0.2), 0.5);
    joint = jointOf(t, 0.005, 0.037);
    vec3 c = vec3(0.14, 0.14, 0.138) * mix(0.88, 1.08, hash12(t.id + 11.0));
    c *= mix(0.85, 1.05, fbm(b * 4.0));
    return mix(c, c * 0.25, joint);
  }
  if (uPaving == 3) {           // granite setts, 100 × 100, running bond, wide dark joints
    Tile t = grid(b, vec2(0.1, 0.1), 0.5);
    joint = jointOf(t, 0.009, 0.17);
    float speck = detail(b, 420.0) * 0.6 + detail(b, 1300.0) * 0.4;
    vec3 c = vec3(0.085, 0.085, 0.088) * mix(0.78, 1.2, hash12(t.id + 5.0)) * mix(0.6, 1.5, speck);
    return mix(c, vec3(0.02), joint);
  }
  if (uPaving == 4) {           // charcoal brick, 200 × 100, basketweave
    Tile t = basket(b, 0.1);
    joint = jointOf(t, 0.006, 0.09);
    vec3 c = vec3(0.11, 0.105, 0.102) * mix(0.8, 1.15, hash12(t.id + 9.0));
    c *= mix(0.85, 1.08, detail(b, 30.0));
    return mix(c, c * 0.3, joint);
  }
  if (uPaving == 5) {           // hexagonal pavers, 300 mm across the flats
    Tile t = hexagon(b, 0.3);
    joint = jointOf(t, 0.005, 0.039);
    vec3 c = vec3(0.13, 0.13, 0.128) * mix(0.88, 1.1, hash12(t.id + 2.0));
    c *= mix(0.86, 1.05, fbm(b * 3.0));
    return mix(c, c * 0.25, joint);
  }
  if (uPaving == 6) {           // poured concrete pavement, saw-cut every 1.5 m, broom finish
    Tile t = grid(b, vec2(1.5, 1.5), 0.0);
    joint = jointOf(t, 0.006, 0.008);
    float broom = mix(vnoise(vec2(b.x * 2.5, b.y * 160.0)), 0.5, lod(160.0));
    vec3 c = vec3(0.22, 0.218, 0.212) * mix(0.93, 1.06, broom) * mix(0.86, 1.06, fbm(b * 0.9));
    return mix(c, c * 0.35, joint);
  }
  if (uPaving == 7) {           // polished black terrazzo with pale aggregate, steel strips every 2 m
    Tile t = grid(b, vec2(2.0, 2.0), 0.0);
    joint = jointOf(t, 0.003, 0.003);
    float big = mix(smoothstep(0.8, 0.83, vnoise(b * 45.0)), 0.06, lod(45.0));
    float fine = mix(smoothstep(0.82, 0.85, vnoise(b * 120.0 + 7.0)), 0.05, lod(120.0));
    float chip = clamp(big + fine * 0.6, 0.0, 1.0);
    vec3 c = mix(vec3(0.03, 0.03, 0.032), vec3(0.27, 0.27, 0.265), chip);
    polish = 1.0;
    return mix(c, vec3(0.3), joint);
  }
  if (uPaving == 8) {           // the A-board's concrete floor: 600 × 600 light grey concrete pavers
    Tile t = grid(b, vec2(0.6, 0.6), 0.0);
    joint = jointOf(t, 0.004, 0.013);
    vec3 c = vec3(0.3, 0.3, 0.295) * mix(0.93, 1.05, hash12(t.id + 13.0));
    c *= mix(0.86, 1.04, fbm(b * 2.2)) * mix(0.95, 1.03, detail(b, 40.0));
    return mix(c, c * 0.3, joint);
  }
  if (uPaving == 11) {          // Balenciaga's Raw Architecture floor (Berlin, 2021): large cast slabs, cool light grey,
                                // matte, cloudy with trowel marks and dust, worn pale edges, a few cracks
    Tile t = grid(b, vec2(1.25, 1.25), 0.0);
    joint = jointOf(t, 0.005, 0.008);
    float cloud = fbm(b * 0.9 + t.id * 1.7) * 0.6 + fbm(b * 3.1) * 0.4;
    float a = fbm(b * 0.45) * 6.2831;
    vec2 dir = vec2(cos(a), sin(a));
    float trowel = mix(vnoise(vec2(dot(b, dir), dot(b, vec2(-dir.y, dir.x))) * vec2(1.4, 16.0)), 0.5, lod(16.0));
    float stain = smoothstep(0.66, 0.84, fbm(b * 1.6 + 9.0));
    float edge = 1.0 - smoothstep(0.0, 0.035, t.e);
    // cracks: thin wandering lines where a ridged noise crosses zero, kept to a few slabs
    vec2 warp = vec2(fbm(b * 11.0), fbm(b * 11.0 + 3.7)) * 0.09 + vec2(vnoise(b * 37.0), vnoise(b * 37.0 + 1.3)) * 0.018;
    float rn = vnoise((b + warp) * 1.9 + 4.0) - 0.5;
    float cw = max(fwidth(rn), 1e-4);
    float crack = (1.0 - smoothstep(0.0, cw * 1.15, abs(rn))) * step(0.86, hash12(t.id + 21.0)) * (1.0 - lod(80.0));
    vec3 c = vec3(0.3, 0.302, 0.305) * mix(0.94, 1.05, hash12(t.id + 17.0));
    c *= mix(0.76, 1.1, cloud) * mix(0.95, 1.04, trowel) * (1.0 - stain * 0.22) * (1.0 + edge * 0.07);
    c = mix(c, c * 0.45, crack * 0.8);
    polish = -0.85;               // matte: the rain hardly shows in it
    return mix(c, c * 0.45, joint);
  }
  if (uPaving == 9 || uPaving == 10) {   // seamless cement: troweled (9), or ground and polished (10)
    // trowel arcs: noise stretched along a slowly turning direction
    float a = fbm(b * 0.35) * 6.2831;
    vec2 dir = vec2(cos(a), sin(a));
    vec2 q = vec2(dot(b, dir), dot(b, vec2(-dir.y, dir.x)));
    float trowel = mix(vnoise(q * vec2(1.6, 22.0)), 0.5, lod(22.0));
    float mottle = fbm(b * 0.8) * 0.6 + fbm(b * 4.5) * 0.4;
    float tone = uPaving == 9 ? 0.21 : 0.15;
    vec3 c = vec3(tone, tone * 0.99, tone * 0.965) * mix(0.78, 1.12, mottle) * mix(0.95, 1.04, trowel);
    if (uPaving == 10) {
      // control joints every 3 m, cut thin
      Tile t = grid(b, vec2(3.0, 3.0), 0.0);
      joint = jointOf(t, 0.003, 0.002);
      polish = 0.9;
      return mix(c, c * 0.35, joint);
    }
    joint = 0.0;
    polish = 0.15;
    return c;
  }
  // 0: the stills' paving, 600 × 300 concrete pavers, stack bond, 4 mm joints
  Tile t = grid(b, vec2(0.6, 0.3), 0.0);
  joint = jointOf(t, 0.004, 0.02);
  vec3 c = vec3(0.16, 0.16, 0.157) * mix(1.0, 0.9, step(0.5, hash12(t.id + 7.0)));
  c = mix(c, c * 0.6, smoothstep(0.3, 0.7, fbm(b * 4.0)) * 0.25);
  return mix(c, c * 0.25, joint);
}
void main() {
  if (uReflectPass == 1 && (vMat <= 1 || vMat == 5 || vPos.y < -0.002)) discard;
  vec3 N = normalize(vNrm);
  vec3 V = normalize(uCam - vPos);
  vec2 b = vec2(vPos.x, -vPos.z);   // Blender's ground coordinates
  vec3 col;
  float joint = 0.0, polish = 0.0;
  if (vMat == 6) {
    col = vEmit;
  } else if (vMat <= 1) {
    vec3 L = vMat == 0 ? lm(uLm0, vUv) : lm(uLm1, vUv);
    col = paving(b, joint, polish) * L;
  } else if (vMat == 2) {
    float n = fbm(vec2(vPos.x, vPos.y) * 0.5) * 0.55 + fbm(vec2(vPos.x, vPos.y) * 5.0) * 0.45;
    vec3 alb = vec3(0.07, 0.069, 0.067) * mix(0.82, 1.12, n);
    col = alb * lm(uLm2, vUv);
  } else if (vMat == 3) {
    col = shade(vPos, N, V, vec3(0.016, 0.016, 0.017), 0.38, 0.045) + vec3(0.016) * uAmbient;
  } else if (vMat == 4) {
    col = shade(vPos, N, V, vec3(0.3), 0.7, 0.04) + vec3(0.3) * uAmbient;
  } else {
    float n = fbm(b * 0.5);
    col = shade(vPos, N, V, vec3(0.06), 0.5, 0.04) + vec3(0.06) * uAmbient;
  }
  vec3 outc = display(col);
  if (uReflectPass == 0 && (vMat <= 1 || vMat == 5)) {
    // wet paving: puddles mirror sharply, damp paving softly, joints and dry patches hardly at all
    float pud = vnoise(b * 0.7 + 3.1) * 0.6 + vnoise(b * 1.9) * 0.4;
    float matte = max(-polish, 0.0), pol = max(polish, 0.0);
    float wet = max(smoothstep(0.42, 0.56, pud) * (1.0 - matte), pol * 0.8);
    vec2 suv = gl_FragCoord.xy / uViewport;
    vec2 wob = (vec2(vnoise(b * 9.0), vnoise(b * 9.0 + 5.3)) - 0.5) * 0.004;
    vec3 sharp = texture(uRefl, suv + wob).rgb;
    vec3 soft = texture(uReflBlur, suv + wob * 2.0).rgb;
    float nv = max(dot(N, V), 0.0);
    float F = 0.03 + 0.97 * pow(1.0 - nv, 5.0);
    float k = mix(0.35, 1.0, wet) * (1.0 - joint * 0.85) * (vMat == 5 ? 0.8 : 1.0) * (1.0 + pol * 0.5) * mix(1.0, 0.16, matte);
    outc += mix(soft, sharp, wet) * clamp(F * 2.2 + 0.06, 0.0, 1.0) * k;
  }
  frag = vec4(outc, 1.0);
}`

const PRINT_VS = VERSION + `
in vec3 aPos; in vec3 aNrm; in vec2 aUv;
uniform mat4 uViewProj;
uniform mat4 uModel;
uniform float uMirror;
out vec3 vPos; out vec3 vNrm; out vec2 vUv;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vPos = w.xyz; vNrm = normalize(mat3(uModel) * aNrm); vUv = aUv;
  vec3 p = w.xyz; p.y *= uMirror;
  gl_Position = uViewProj * vec4(p, 1.0);
}`

// The print: bare red PET carrying the backlight, and opaque silver reflecting two soft sources.
const PRINT_FS = VERSION + TONE + NOISE + `
in vec3 vPos; in vec3 vNrm; in vec2 vUv;
uniform sampler2D uMask;
uniform vec3 uCam;
uniform vec3 uFilm;        // the film's colour × the backlight
uniform vec3 uSilver;      // silver F0
uniform float uScale;      // 1, or the reflectance of the glass the print is seen in
uniform vec4 uSoftC; uniform vec3 uSoftU, uSoftV; uniform vec2 uSoftHalf;   // C.w = radiance
uniform vec4 uBandC; uniform vec3 uBandU, uBandV; uniform vec2 uBandHalf;
uniform float uSilverFloor;
uniform int uReflectPass;
out vec4 frag;
float rectLobe(vec3 P, vec3 R, vec4 C, vec3 U, vec3 V, vec2 halfSize, float soft) {
  vec3 N = normalize(cross(U, V));
  float den = dot(R, N);
  if (abs(den) < 1e-4) return 0.0;
  float t = dot(C.xyz - P, N) / den;
  if (t <= 0.0) return 0.0;
  vec3 H = P + R * t - C.xyz;
  vec2 q = vec2(dot(H, U), dot(H, V));
  vec2 e = abs(q) - halfSize;
  float blur = soft * t;
  vec2 s = 1.0 - smoothstep(-blur, blur, e);
  return s.x * s.y;
}
void main() {
  if (uReflectPass == 1 && vPos.y < -0.002) discard;
  float c = texture(uMask, vUv).r;
  vec3 N = normalize(vNrm);
  vec3 V = normalize(uCam - vPos);
  if (dot(N, V) < 0.0) N = -N;
  vec3 R = reflect(-V, N);
  vec2 d = vUv - 0.5;
  float fall = mix(1.0, 0.86, clamp(dot(d, d) / 0.5, 0.0, 1.0));
  vec3 film = uFilm * fall;
  float sheen = uSoftC.w * rectLobe(vPos, R, uSoftC, uSoftU, uSoftV, uSoftHalf, 0.32)
              + uBandC.w * rectLobe(vPos, R, uBandC, uBandU, uBandV, uBandHalf, 0.12);
  float grain = 0.95 + 0.1 * vnoise(vec2(vUv.x * 6.0, vUv.y * 1500.0));
  vec3 silver = uSilver * max(sheen, uSilverFloor) * grain;
  vec3 col = mix(film, silver, c);
  frag = vec4(display(col) * uScale, 1.0);
}`

const GLASS_VS = VERSION + `
in vec3 aPos; in vec3 aNrm;
uniform mat4 uViewProj;
out vec3 vPos; out vec3 vNrm;
void main() { vPos = aPos; vNrm = aNrm; gl_Position = uViewProj * vec4(aPos, 1.0); }`

// Glass: only what it reflects is drawn (it transmits everything else): the roof strip as a streak, faint ambient.
const GLASS_FS = VERSION + TONE + `
in vec3 vPos; in vec3 vNrm;
uniform vec3 uCam;
uniform vec3 uStripA, uStripB;
uniform float uStripL;
uniform float uAmbient;
out vec4 frag;
void main() {
  vec3 N = normalize(vNrm);
  vec3 V = normalize(uCam - vPos);
  if (dot(N, V) < 0.0) N = -N;
  vec3 R = reflect(-V, N);
  float nv = max(dot(N, V), 0.0);
  float F = 0.04 + 0.96 * pow(1.0 - nv, 5.0);
  // the nearest point of the strip to the reflected ray
  vec3 ab = uStripB - uStripA;
  vec3 w0 = vPos - uStripA;
  float a = dot(R, R), b = dot(R, ab), c = dot(ab, ab), d = dot(R, w0), e = dot(ab, w0);
  float den = a * c - b * b;
  float s = clamp(den > 1e-6 ? (a * e - b * d) / den : 0.0, 0.0, 1.0);
  vec3 L = normalize(uStripA + ab * s - vPos);
  float ang = acos(clamp(dot(L, R), -1.0, 1.0));
  float streak = exp(-ang * ang / (0.012 * 0.012));
  vec3 col = vec3(uStripL * streak + uAmbient * 0.5) * F;
  frag = vec4(display(col), 1.0);
}`

const BLUR_VS = VERSION + `
const vec2 P[3] = vec2[3](vec2(-1, -1), vec2(3, -1), vec2(-1, 3));
out vec2 vUv;
void main() { vec2 p = P[gl_VertexID]; vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0, 1); }`

const BLUR_FS = VERSION + `
in vec2 vUv;
uniform sampler2D uSrc;
uniform vec2 uStep;
out vec4 frag;
void main() {
  const float w[5] = float[5](0.227, 0.1946, 0.1216, 0.054, 0.0162);
  vec3 s = texture(uSrc, vUv).rgb * w[0];
  for (int i = 1; i < 5; i++) {
    s += texture(uSrc, vUv + uStep * float(i) * 1.5).rgb * w[i];
    s += texture(uSrc, vUv - uStep * float(i) * 1.5).rgb * w[i];
  }
  frag = vec4(s, 1.0);
}`

// Asking how a shader does waits for the compiler, in the middle of the scroll that brings the
// scene in: all of them are only started, and finished once the driver has them (load, below).
function startProgram(gl, vs, fs) {
  const p = gl.createProgram(), shaders = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(p, sh); return sh })
  gl.linkProgram(p)
  return { p, shaders }
}

function finishProgram(gl, { p, shaders }) {
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Program: ${shaders.map((sh) => gl.getShaderInfoLog(sh)).find(Boolean) || gl.getProgramInfoLog(p)}`)
  const u = {}
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS)
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i)
    u[info.name.replace(/\[0\]$/, "")] = gl.getUniformLocation(p, info.name)
  }
  return { p, u }
}

// ---------------------------------------------------------------- geometry from the scene file
// scene.json is already in GL coordinates (x, y up, z toward the street).
function pushQuad(out, corners, n, uvs, mat, emit = [0, 0, 0]) {
  const idx = [0, 1, 2, 0, 2, 3]
  for (const i of idx) out.push(...corners[i], ...n, ...uvs[i], mat, ...emit)
}

function pushBox(out, c, s, mat, emit) {
  const [cx, cy, cz] = c, [hx, hy, hz] = s.map((v) => v / 2)
  const faces = [
    [[1, 0, 0], [[cx + hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz + hz]]],
    [[-1, 0, 0], [[cx - hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz + hz], [cx - hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz - hz]]],
    [[0, 1, 0], [[cx - hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz]]],
    [[0, -1, 0], [[cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz + hz], [cx - hx, cy - hy, cz + hz]]],
    [[0, 0, 1], [[cx - hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz + hz]]],
    [[0, 0, -1], [[cx + hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz - hz], [cx - hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz - hz]]],
  ]
  const uv = [[0, 0], [1, 0], [1, 1], [0, 1]]
  for (const [n, q] of faces) pushQuad(out, q, n, uv, mat, emit)
}

export function buildSceneGeometry(scene) {
  const lit = []
  const lmIndex = { ground_near: 0, ground_far: 1 }
  for (const [name, m] of Object.entries(scene.lightmaps)) {
    if (m.plane === "ground") {
      const [x0, x1] = m.bx, [y0, y1] = m.by
      const q = [[x0, 0, -y0], [x1, 0, -y0], [x1, 0, -y1], [x0, 0, -y1]]
      pushQuad(lit, q, [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], lmIndex[name])
    } else {
      const [x0, x1] = m.bx, [z0, z1] = m.bz, z = -m.by
      const q = [[x0, z0, z], [x1, z0, z], [x1, z1, z], [x0, z1, z]]
      pushQuad(lit, q, [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], 2)
    }
  }
  // the road beyond the kerb, wet asphalt
  pushQuad(lit, [[-130, -0.14, 4.3], [30, -0.14, 4.3], [30, -0.14, 34], [-130, -0.14, 34]], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 5)
  for (const b of scene.boxes) {
    if (b.mat === "headlight") pushBox(lit, b.c, b.s, 6, [24, 24, 23.5])
    else pushBox(lit, b.c, b.s, b.mat === "curb" ? 4 : 3)
  }
  for (const e of scene.emitters) pushBox(lit, e.c, e.s, 6, e.radiance)
  // the print's two faces and their glass
  const prints = scene.posters.map((p) => ({ corners: p.corners, n: p.n }))
  return { lit: new Float32Array(lit), prints, glass: scene.glass }
}

// The exported corners run (u, v) = (0, 0), (1, 0), (1, 1), (0, 1) on both faces, so each reads correctly from its side.
function quadBuffer(corners, n) {
  const uv = [[0, 0], [1, 0], [1, 1], [0, 1]]
  const out = []
  for (const i of [0, 1, 2, 0, 2, 3]) out.push(...corners[i], ...n, ...uv[i])
  return new Float32Array(out)
}

// ---------------------------------------------------------------- the renderer
const IMG_UPLOADS = /^Apple/.test(globalThis.navigator?.vendor || "") || typeof createImageBitmap !== "function"
let prepared
export const prepareScene = () => (prepared ||= prepareShaders([[LIT_VS, LIT_FS], [PRINT_VS, PRINT_FS], [GLASS_VS, GLASS_FS], [BLUR_VS, BLUR_FS]]))

export class SceneRenderer {
  constructor(canvas) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, stencil: false, premultipliedAlpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false })
    if (!gl) throw new Error("WebGL2 unavailable")
    this.gl = gl
    this.canvas = canvas
    this.compiler = gl.getExtension("KHR_parallel_shader_compile")
    this.starting = { lit: startProgram(gl, LIT_VS, LIT_FS), print: startProgram(gl, PRINT_VS, PRINT_FS), glassProg: startProgram(gl, GLASS_VS, GLASS_FS), blur: startProgram(gl, BLUR_VS, BLUR_FS) }
    this.blurVao = gl.createVertexArray()
    this.targets = null
    this.size = [0, 0]
    this.reflections = true
    this.paving = 0
    // what the paving shows when it is not mirrored (a slow device): nothing
    this.black = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.black)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))
  }

  // Resolves once the programs can be used without waiting for the compiler.
  async compiled() {
    const gl = this.gl, all = Object.entries(this.starting)
    while (this.compiler && !gl.isContextLost() && !all.every(([, { p }]) => gl.getProgramParameter(p, this.compiler.COMPLETION_STATUS_KHR))) await new Promise((resolve) => setTimeout(resolve, 24))
    if (gl.isContextLost()) return
    for (const [name, started] of all) this[name] = finishProgram(gl, started)
    this.starting = null
  }

  async load(scene, resolve) {
    const gl = this.gl
    await this.compiled(); if (this.starting) return
    this.scene = scene
    const geo = buildSceneGeometry(scene)
    // opaque, one interleaved buffer: pos 3, normal 3, uv 2, material 1, emission 3
    this.litVao = gl.createVertexArray()
    gl.bindVertexArray(this.litVao)
    const vb = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, vb)
    gl.bufferData(gl.ARRAY_BUFFER, geo.lit, gl.STATIC_DRAW)
    const stride = 12 * 4
    const attr = (prog, name, size, offset) => {
      const loc = gl.getAttribLocation(prog.p, name)
      if (loc < 0) return
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset * 4)
    }
    attr(this.lit, "aPos", 3, 0); attr(this.lit, "aNrm", 3, 3); attr(this.lit, "aUv", 2, 6); attr(this.lit, "aMat", 1, 8); attr(this.lit, "aEmit", 3, 9)
    this.litCount = geo.lit.length / 12
    // the print faces (front reads correctly from the street, the back from inside the shelter)
    this.prints = geo.prints.map((p) => {
      const vao = gl.createVertexArray()
      gl.bindVertexArray(vao)
      const buf = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(gl.ARRAY_BUFFER, quadBuffer(p.corners, p.n), gl.STATIC_DRAW)
      const st = 8 * 4
      for (const [name, size, off] of [["aPos", 3, 0], ["aNrm", 3, 3], ["aUv", 2, 6]]) {
        const loc = gl.getAttribLocation(this.print.p, name)
        gl.enableVertexAttribArray(loc)
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, st, off * 4)
      }
      return { vao, n: p.n, corners: p.corners }
    })
    this.glass = geo.glass.map((g) => {
      const vao = gl.createVertexArray()
      gl.bindVertexArray(vao)
      const buf = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      const out = []
      for (const i of [0, 1, 2, 0, 2, 3]) out.push(...g.corners[i], ...g.n)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW)
      for (const [name, size, off] of [["aPos", 3, 0], ["aNrm", 3, 3]]) {
        const loc = gl.getAttribLocation(this.glassProg.p, name)
        gl.enableVertexAttribArray(loc)
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 6 * 4, off * 4)
      }
      return { vao, name: g.name, corners: g.corners, n: g.n }
    })
    gl.bindVertexArray(null)
    // textures
    const tex = (img, { mips = true } = {}) => {
      const t = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, img); img.close?.()
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
      if (mips) gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      const aniso = gl.getExtension("EXT_texture_filter_anisotropic")
      if (aniso && mips) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
      return t
    }
    // Uploading an <img> decodes it again on the main thread in Chromium (23 ms for the ground's light);
    // a bitmap is decoded elsewhere. In WebKit it is the other way round (print-paper-renderer.js,
    // loadPicture). A bitmap is turned over as it is made: the upload no longer does that.
    const image = async (file) => {
      const url = resolve(scene.base + file)
      if (!IMG_UPLOADS) { const answer = await fetch(url); if (!answer.ok) throw new Error(`${answer.status} ${url}`); return createImageBitmap(await answer.blob(), { imageOrientation: "flipY", premultiplyAlpha: "none" }) }
      const img = new Image()
      img.decoding = "async"
      img.src = url
      await img.decode()
      return img
    }
    const [lm0, lm1, lm2, mask] = await Promise.all([
      image(scene.lightmaps.ground_near.file), image(scene.lightmaps.ground_far.file), image(scene.lightmaps.wall_face.file), image(scene.print.mask),
    ])
    // One picture a frame: together they take a tenth of a second, under the
    // scroll that brings the scene in.
    const pictures = {}
    for (const [name, img] of Object.entries({ lm0, lm1, lm2, mask })) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      if (gl.isContextLost()) return
      pictures[name] = tex(img)
    }
    this.tex = pictures
    this.lightsFrom(scene)
  }

  lightsFrom(scene) {
    const pos = [], dir = [], col = []
    const add = (p, d, power, c, spreadDeg) => {
      pos.push(...p, power)
      dir.push(...d, Math.cos((spreadDeg / 2) * Math.PI / 180))
      col.push(...c)
    }
    for (const l of scene.lights) {
      if (l.name.startsWith("area") && l.size[0] > 2) {
        // the roof strip: five points along it
        for (let i = 0; i < 5; i++) {
          const x = l.p[0] - l.size[0] / 2 + (i + 0.5) * (l.size[0] / 5)
          add([x, l.p[1], l.p[2]], l.d, l.power / 5, l.color, l.spread)
        }
      } else add(l.p, l.d, l.power, l.color, l.spread)
    }
    // the panel's own glow: the film's mean radiance over a 2 × 3 grid on each face
    const film = scene.print.film.map((v) => v * scene.print.backlight * 0.6)
    for (const p of scene.posters) {
      const [a, b, c, d] = p.corners
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 3; j++) {
          const u = (i + 0.5) / 2, v = (j + 0.5) / 3
          const pt = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * v + (d[k] - a[k]) * u + p.n[k] * 0.02)
          const area = 1.185 * 1.778 / 6
          const peak = Math.max(...film)
          add(pt, p.n, Math.PI * peak * area, film.map((f) => f / peak), 178)
        }
      }
    }
    this.lights = { pos: new Float32Array(pos), dir: new Float32Array(dir), col: new Float32Array(col), count: pos.length / 4 }
    const C = [], U = [], V = []
    for (const p of scene.posters.slice(0, 2)) {
      const [a, b, , d] = p.corners
      const centre = [0, 1, 2].map((k) => (p.corners[0][k] + p.corners[2][k]) / 2)
      const u = [0, 1, 2].map((k) => b[k] - a[k]), v = [0, 1, 2].map((k) => d[k] - a[k])
      const lu = Math.hypot(...u), lv = Math.hypot(...v)
      C.push(...centre, 0); U.push(...u.map((x) => x / lu)); V.push(...v.map((x) => x / lv))
      this.panelHalf = [lu / 2, lv / 2]
    }
    const coverFilm = 0.63
    this.panel = { C: new Float32Array(C), U: new Float32Array(U), V: new Float32Array(V), half: new Float32Array(this.panelHalf || [0.6, 0.9]),
                   rad: new Float32Array(scene.print.film.map((f) => f * scene.print.backlight * coverFilm)) }
    const strip = scene.emitters.find((e) => e.name === "roofled")
    this.strip = strip ? { a: [strip.c[0] - strip.s[0] / 2, strip.c[1], strip.c[2]], b: [strip.c[0] + strip.s[0] / 2, strip.c[1], strip.c[2]], L: strip.radiance[0] } : null
  }

  resize(w, h) {
    const gl = this.gl
    if (this.size[0] === w && this.size[1] === h && this.targets) return
    this.size = [w, h]
    this.canvas.width = w
    this.canvas.height = h
    this.disposeTargets()
    const rt = (tw, th, depth) => {
      const t = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      const fb = gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
      let rb = null
      if (depth) {
        rb = gl.createRenderbuffer()
        gl.bindRenderbuffer(gl.RENDERBUFFER, rb)
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, tw, th)
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      return { t, fb, rb, w: tw, h: th }
    }
    const hw = Math.max(2, Math.round(w / 2)), hh = Math.max(2, Math.round(h / 2))
    const qw = Math.max(2, Math.round(w / 4)), qh = Math.max(2, Math.round(h / 4))
    this.targets = { refl: rt(hw, hh, true), blurA: rt(qw, qh, false), blurB: rt(qw, qh, false) }
  }

  disposeTargets() {
    const gl = this.gl
    if (!this.targets) return
    for (const r of Object.values(this.targets)) {
      gl.deleteTexture(r.t)
      gl.deleteFramebuffer(r.fb)
      if (r.rb) gl.deleteRenderbuffer(r.rb)
    }
    this.targets = null
  }

  litUniforms(prog, cam, reflectPass) {
    const gl = this.gl, u = prog.u
    gl.uniformMatrix4fv(u.uViewProj, false, reflectPass ? cam.mirrorViewProj : cam.viewProj)
    gl.uniform1f(u.uMirror, reflectPass ? -1 : 1)
    gl.uniform1f(u.uExposure, cam.exposure)
    gl.uniform3fv(u.uCam, reflectPass ? cam.mirrorEye : cam.eye)
    gl.uniform1i(u.uReflectPass, reflectPass ? 1 : 0)
    gl.uniform2f(u.uViewport, this.size[0], this.size[1])
    gl.uniform1f(u.uLmRange, this.scene.lmRange)
    gl.uniform1f(u.uLmGain, 0.62)
    gl.uniform1i(u.uPaving, this.paving | 0)
    if (this.panel) {
      gl.uniform4fv(u.uPanelC, this.panel.C)
      gl.uniform3fv(u.uPanelU, this.panel.U)
      gl.uniform3fv(u.uPanelV, this.panel.V)
      gl.uniform2fv(u.uPanelHalf, this.panel.half)
      gl.uniform3fv(u.uPanelRad, this.panel.rad)
    }
    gl.uniform1f(u.uAmbient, this.scene.world)
    gl.uniform4fv(u.uLightPos, this.lights.pos)
    gl.uniform4fv(u.uLightDir, this.lights.dir)
    gl.uniform3fv(u.uLightCol, this.lights.col)
    gl.uniform1i(u.uLightCount, this.lights.count)
    const bind = (unit, name, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[name], unit) }
    bind(0, "uLm0", this.tex.lm0); bind(1, "uLm1", this.tex.lm1); bind(2, "uLm2", this.tex.lm2)
    const mirrored = !reflectPass && this.reflections
    bind(3, "uRefl", mirrored ? this.targets.refl.t : this.black); bind(4, "uReflBlur", mirrored ? this.targets.blurB.t : this.black)
  }

  printUniforms(cam, { reflectPass = false, model = IDENTITY, scale = 1 } = {}) {
    const gl = this.gl, u = this.print.u, s = this.scene
    gl.uniformMatrix4fv(u.uViewProj, false, reflectPass ? cam.mirrorViewProj : cam.viewProj)
    gl.uniformMatrix4fv(u.uModel, false, model)
    gl.uniform1f(u.uMirror, reflectPass ? -1 : 1)
    gl.uniform1f(u.uExposure, cam.exposure)
    gl.uniform3fv(u.uCam, reflectPass ? cam.mirrorEye : cam.eye)
    gl.uniform1i(u.uReflectPass, reflectPass ? 1 : 0)
    gl.uniform3fv(u.uFilm, s.print.film.map((v) => v * s.print.backlight))
    gl.uniform3fv(u.uSilver, s.print.silver)
    gl.uniform1f(u.uScale, scale)
    const L = this.printLights
    gl.uniform4fv(u.uSoftC, L.soft.C); gl.uniform3fv(u.uSoftU, L.soft.U); gl.uniform3fv(u.uSoftV, L.soft.V); gl.uniform2fv(u.uSoftHalf, L.soft.half)
    gl.uniform4fv(u.uBandC, L.band.C); gl.uniform3fv(u.uBandU, L.band.U); gl.uniform3fv(u.uBandV, L.band.V); gl.uniform2fv(u.uBandHalf, L.band.half)
    gl.uniform1f(u.uSilverFloor, L.floor)
    gl.activeTexture(gl.TEXTURE5)
    gl.bindTexture(gl.TEXTURE_2D, this.tex.mask)
    gl.uniform1i(u.uMask, 5)
  }

  setPrintLights(lights) { this.printLights = lights }

  render(cam) {
    const gl = this.gl
    const [w, h] = this.size
    const sky = displayGrey(this.scene.world, cam.exposure)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    if (this.reflections) this.mirrorPasses(cam, sky)
    // 3. the view
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, w, h)
    gl.enable(gl.DEPTH_TEST)
    gl.depthMask(true)
    gl.clearColor(sky, sky, sky, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.useProgram(this.lit.p)
    this.litUniforms(this.lit, cam, false)
    gl.bindVertexArray(this.litVao)
    gl.drawArrays(gl.TRIANGLES, 0, this.litCount)
    this.drawPrintsAndGlass(cam)
  }

  mirrorPasses(cam, sky) {
    const gl = this.gl
    // 1. the paving's mirror: everything above the ground, mirrored, at half size
    const R = this.targets.refl
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.fb)
    gl.viewport(0, 0, R.w, R.h)
    gl.clearColor(sky, sky, sky, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.useProgram(this.lit.p)
    this.litUniforms(this.lit, cam, true)
    gl.uniform2f(this.lit.u.uViewport, R.w, R.h)
    gl.bindVertexArray(this.litVao)
    gl.drawArrays(gl.TRIANGLES, 0, this.litCount)
    gl.useProgram(this.print.p)
    this.printUniforms(cam, { reflectPass: true })
    for (const p of this.prints) { gl.bindVertexArray(p.vao); gl.drawArrays(gl.TRIANGLES, 0, 6) }
    // 2. blur it to a quarter size, twice
    gl.disable(gl.DEPTH_TEST)
    gl.useProgram(this.blur.p)
    gl.bindVertexArray(this.blurVao)
    const pass = (src, dst, dx, dy) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb)
      gl.viewport(0, 0, dst.w, dst.h)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, src.t)
      gl.uniform1i(this.blur.u.uSrc, 0)
      gl.uniform2f(this.blur.u.uStep, dx / src.w, dy / src.h)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    const T = this.targets
    pass(T.refl, T.blurA, 0.9, 0)
    pass(T.blurA, T.blurB, 0, 2.4)
    pass(T.blurB, T.blurA, 0.9, 0)
    pass(T.blurA, T.blurB, 0, 5.0)
    gl.enable(gl.DEPTH_TEST)
  }

  drawPrintsAndGlass(cam) {
    const gl = this.gl
    gl.useProgram(this.print.p)
    this.printUniforms(cam)
    for (const p of this.prints) { gl.bindVertexArray(p.vao); gl.drawArrays(gl.TRIANGLES, 0, 6) }
    // 4. what glass reflects, added: the panel seen in the shelter's back glass, then the glass's own streaks
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.depthMask(false)
    const back = this.glass.find((g) => g.name === "backglass")
    if (back && this.prints[0]) {
      const z0 = back.corners[0][2]
      const mirror = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 2 * z0, 1])
      this.printUniforms(cam, { model: mirror, scale: 0.16 })
      gl.bindVertexArray(this.prints[0].vao)
      gl.drawArrays(gl.TRIANGLES, 0, 6)
    }
    gl.useProgram(this.glassProg.p)
    const gu = this.glassProg.u
    gl.uniformMatrix4fv(gu.uViewProj, false, cam.viewProj)
    gl.uniform1f(gu.uExposure, cam.exposure)
    gl.uniform3fv(gu.uCam, cam.eye)
    gl.uniform1f(gu.uAmbient, this.scene.world)
    if (this.strip) {
      gl.uniform3fv(gu.uStripA, this.strip.a)
      gl.uniform3fv(gu.uStripB, this.strip.b)
      gl.uniform1f(gu.uStripL, this.strip.L * 2.5)
    }
    for (const g of this.glass) { gl.bindVertexArray(g.vao); gl.drawArrays(gl.TRIANGLES, 0, 6) }
    gl.depthMask(true)
    gl.disable(gl.BLEND)
    gl.bindVertexArray(null)
  }

  destroy() {
    const gl = this.gl
    this.disposeTargets()
    for (const t of Object.values(this.tex || {})) gl.deleteTexture(t)
    gl.deleteTexture(this.black)
    gl.getExtension("WEBGL_lose_context")?.loseContext()
  }
}

const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])

// The background is the scene's world colour through the same curve.
function displayGrey(world, exposure) {
  let c = world * exposure
  const off = c < 0.08 ? c - 6.25 * c * c : 0.04
  c = Math.max(0, c - off)
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055
}
