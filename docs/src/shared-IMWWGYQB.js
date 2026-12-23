import{a as oe}from"./shared-DLVSFQO4.js";import{a as u}from"./shared-AFROVTVC.js";var N=`#version 300 es
precision highp float;
precision highp int;
`,K=`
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
`,se=`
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
`,Le=`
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
`,ne=N+`
in vec3 aPos; in vec3 aNrm; in vec2 aUv; in float aMat; in vec3 aEmit;
uniform mat4 uViewProj;
uniform float uMirror;
out vec3 vPos; out vec3 vNrm; out vec2 vUv; flat out int vMat; out vec3 vEmit;
void main() {
  vPos = aPos; vNrm = aNrm; vUv = aUv; vMat = int(aMat + 0.5); vEmit = aEmit;
  vec3 p = aPos; p.y *= uMirror;
  gl_Position = uViewProj * vec4(p, 1.0);
}`,le=N+K+se+Le+`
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
}`,ce=N+`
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
}`,fe=N+K+se+`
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
}`,ue=N+`
in vec3 aPos; in vec3 aNrm;
uniform mat4 uViewProj;
out vec3 vPos; out vec3 vNrm;
void main() { vPos = aPos; vNrm = aNrm; gl_Position = uViewProj * vec4(aPos, 1.0); }`,ve=N+K+`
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
}`,he=N+`
const vec2 P[3] = vec2[3](vec2(-1, -1), vec2(3, -1), vec2(-1, 3));
out vec2 vUv;
void main() { vec2 p = P[gl_VertexID]; vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0, 1); }`,me=N+`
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
}`;function ae(a,o,t){let e=a.createShader(o);if(a.shaderSource(e,t),a.compileShader(e),!a.getShaderParameter(e,a.COMPILE_STATUS)){let i=a.getShaderInfoLog(e);throw a.deleteShader(e),new Error(`Shader: ${i}`)}return e}u(ae,"compile");function C(a,o,t){let e=a.createProgram();if(a.attachShader(e,ae(a,a.VERTEX_SHADER,o)),a.attachShader(e,ae(a,a.FRAGMENT_SHADER,t)),a.linkProgram(e),!a.getProgramParameter(e,a.LINK_STATUS))throw new Error(`Program: ${a.getProgramInfoLog(e)}`);let i={},r=a.getProgramParameter(e,a.ACTIVE_UNIFORMS);for(let s=0;s<r;s++){let l=a.getActiveUniform(e,s);i[l.name.replace(/\[0\]$/,"")]=a.getUniformLocation(e,l.name)}return{p:e,u:i}}u(C,"program");function O(a,o,t,e,i,r=[0,0,0]){let s=[0,1,2,0,2,3];for(let l of s)a.push(...o[l],...t,...e[l],i,...r)}u(O,"pushQuad");function W(a,o,t,e,i){let[r,s,l]=o,[c,v,h]=t.map(g=>g/2),E=[[[1,0,0],[[r+c,s-v,l+h],[r+c,s-v,l-h],[r+c,s+v,l-h],[r+c,s+v,l+h]]],[[-1,0,0],[[r-c,s-v,l-h],[r-c,s-v,l+h],[r-c,s+v,l+h],[r-c,s+v,l-h]]],[[0,1,0],[[r-c,s+v,l+h],[r+c,s+v,l+h],[r+c,s+v,l-h],[r-c,s+v,l-h]]],[[0,-1,0],[[r-c,s-v,l-h],[r+c,s-v,l-h],[r+c,s-v,l+h],[r-c,s-v,l+h]]],[[0,0,1],[[r-c,s-v,l+h],[r+c,s-v,l+h],[r+c,s+v,l+h],[r-c,s+v,l+h]]],[[0,0,-1],[[r+c,s-v,l-h],[r-c,s-v,l-h],[r-c,s+v,l-h],[r+c,s+v,l-h]]]],m=[[0,0],[1,0],[1,1],[0,1]];for(let[g,w]of E)O(a,w,g,m,e,i)}u(W,"pushBox");function Me(a){let o=[],t={ground_near:0,ground_far:1};for(let[i,r]of Object.entries(a.lightmaps))if(r.plane==="ground"){let[s,l]=r.bx,[c,v]=r.by,h=[[s,0,-c],[l,0,-c],[l,0,-v],[s,0,-v]];O(o,h,[0,1,0],[[0,0],[1,0],[1,1],[0,1]],t[i])}else{let[s,l]=r.bx,[c,v]=r.bz,h=-r.by;O(o,[[s,c,h],[l,c,h],[l,v,h],[s,v,h]],[0,0,1],[[0,0],[1,0],[1,1],[0,1]],2)}O(o,[[-130,-.14,4.3],[30,-.14,4.3],[30,-.14,34],[-130,-.14,34]],[0,1,0],[[0,0],[1,0],[1,1],[0,1]],5);for(let i of a.boxes)i.mat==="headlight"?W(o,i.c,i.s,6,[24,24,23.5]):W(o,i.c,i.s,i.mat==="curb"?4:3);for(let i of a.emitters)W(o,i.c,i.s,6,i.radiance);let e=a.posters.map(i=>({corners:i.corners,n:i.n}));return{lit:new Float32Array(o),prints:e,glass:a.glass}}u(Me,"buildSceneGeometry");function Ue(a,o){let t=[[0,0],[1,0],[1,1],[0,1]],e=[];for(let i of[0,1,2,0,2,3])e.push(...a[i],...o,...t[i]);return new Float32Array(e)}u(Ue,"quadBuffer");var _e,Se=u(()=>_e||=oe([[ne,le],[ce,fe],[ue,ve],[he,me]]),"prepareScene"),X=class{static{u(this,"SceneRenderer")}constructor(o){let t=o.getContext("webgl2",{antialias:!0,alpha:!1,depth:!0,stencil:!1,premultipliedAlpha:!1,powerPreference:"high-performance",preserveDrawingBuffer:!1});if(!t)throw new Error("WebGL2 unavailable");this.gl=t,this.canvas=o,this.lit=C(t,ne,le),this.print=C(t,ce,fe),this.glassProg=C(t,ue,ve),this.blur=C(t,he,me),this.blurVao=t.createVertexArray(),this.targets=null,this.size=[0,0],this.reflections=!0,this.paving=0,this.black=t.createTexture(),t.bindTexture(t.TEXTURE_2D,this.black),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,1,1,0,t.RGBA,t.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]))}async load(o,t){let e=this.gl;this.scene=o;let i=Me(o);this.litVao=e.createVertexArray(),e.bindVertexArray(this.litVao);let r=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,r),e.bufferData(e.ARRAY_BUFFER,i.lit,e.STATIC_DRAW);let s=48,l=u((d,f,b,p)=>{let T=e.getAttribLocation(d.p,f);T<0||(e.enableVertexAttribArray(T),e.vertexAttribPointer(T,b,e.FLOAT,!1,s,p*4))},"attr");l(this.lit,"aPos",3,0),l(this.lit,"aNrm",3,3),l(this.lit,"aUv",2,6),l(this.lit,"aMat",1,8),l(this.lit,"aEmit",3,9),this.litCount=i.lit.length/12,this.prints=i.prints.map(d=>{let f=e.createVertexArray();e.bindVertexArray(f);let b=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,b),e.bufferData(e.ARRAY_BUFFER,Ue(d.corners,d.n),e.STATIC_DRAW);let p=32;for(let[T,A,P]of[["aPos",3,0],["aNrm",3,3],["aUv",2,6]]){let _=e.getAttribLocation(this.print.p,T);e.enableVertexAttribArray(_),e.vertexAttribPointer(_,A,e.FLOAT,!1,p,P*4)}return{vao:f,n:d.n,corners:d.corners}}),this.glass=i.glass.map(d=>{let f=e.createVertexArray();e.bindVertexArray(f);let b=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,b);let p=[];for(let T of[0,1,2,0,2,3])p.push(...d.corners[T],...d.n);e.bufferData(e.ARRAY_BUFFER,new Float32Array(p),e.STATIC_DRAW);for(let[T,A,P]of[["aPos",3,0],["aNrm",3,3]]){let _=e.getAttribLocation(this.glassProg.p,T);e.enableVertexAttribArray(_),e.vertexAttribPointer(_,A,e.FLOAT,!1,24,P*4)}return{vao:f,name:d.name,corners:d.corners,n:d.n}}),e.bindVertexArray(null);let c=u((d,{mips:f=!0}={})=>{let b=e.createTexture();e.bindTexture(e.TEXTURE_2D,b),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,e.RGB8,e.RGB,e.UNSIGNED_BYTE,d),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),f&&e.generateMipmap(e.TEXTURE_2D),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,f?e.LINEAR_MIPMAP_LINEAR:e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE);let p=e.getExtension("EXT_texture_filter_anisotropic");return p&&f&&e.texParameterf(e.TEXTURE_2D,p.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,e.getParameter(p.MAX_TEXTURE_MAX_ANISOTROPY_EXT))),b},"tex"),v=u(async d=>{let f=new Image;return f.decoding="async",f.src=t(o.base+d),await f.decode(),f},"image"),[h,E,m,g]=await Promise.all([v(o.lightmaps.ground_near.file),v(o.lightmaps.ground_far.file),v(o.lightmaps.wall_face.file),v(o.print.mask)]),w={};for(let[d,f]of Object.entries({lm0:h,lm1:E,lm2:m,mask:g})){if(await new Promise(b=>requestAnimationFrame(b)),e.isContextLost())return;w[d]=c(f)}this.tex=w,this.lightsFrom(o)}lightsFrom(o){let t=[],e=[],i=[],r=u((m,g,w,d,f)=>{t.push(...m,w),e.push(...g,Math.cos(f/2*Math.PI/180)),i.push(...d)},"add");for(let m of o.lights)if(m.name.startsWith("area")&&m.size[0]>2)for(let g=0;g<5;g++){let w=m.p[0]-m.size[0]/2+(g+.5)*(m.size[0]/5);r([w,m.p[1],m.p[2]],m.d,m.power/5,m.color,m.spread)}else r(m.p,m.d,m.power,m.color,m.spread);let s=o.print.film.map(m=>m*o.print.backlight*.6);for(let m of o.posters){let[g,w,d,f]=m.corners;for(let b=0;b<2;b++)for(let p=0;p<3;p++){let T=(b+.5)/2,A=(p+.5)/3,P=[0,1,2].map(L=>g[L]+(w[L]-g[L])*A+(f[L]-g[L])*T+m.n[L]*.02),_=1.185*1.778/6,I=Math.max(...s);r(P,m.n,Math.PI*I*_,s.map(L=>L/I),178)}}this.lights={pos:new Float32Array(t),dir:new Float32Array(e),col:new Float32Array(i),count:t.length/4};let l=[],c=[],v=[];for(let m of o.posters.slice(0,2)){let[g,w,,d]=m.corners,f=[0,1,2].map(P=>(m.corners[0][P]+m.corners[2][P])/2),b=[0,1,2].map(P=>w[P]-g[P]),p=[0,1,2].map(P=>d[P]-g[P]),T=Math.hypot(...b),A=Math.hypot(...p);l.push(...f,0),c.push(...b.map(P=>P/T)),v.push(...p.map(P=>P/A)),this.panelHalf=[T/2,A/2]}let h=.63;this.panel={C:new Float32Array(l),U:new Float32Array(c),V:new Float32Array(v),half:new Float32Array(this.panelHalf||[.6,.9]),rad:new Float32Array(o.print.film.map(m=>m*o.print.backlight*h))};let E=o.emitters.find(m=>m.name==="roofled");this.strip=E?{a:[E.c[0]-E.s[0]/2,E.c[1],E.c[2]],b:[E.c[0]+E.s[0]/2,E.c[1],E.c[2]],L:E.radiance[0]}:null}resize(o,t){let e=this.gl;if(this.size[0]===o&&this.size[1]===t&&this.targets)return;this.size=[o,t],this.canvas.width=o,this.canvas.height=t,this.disposeTargets();let i=u((v,h,E)=>{let m=e.createTexture();e.bindTexture(e.TEXTURE_2D,m),e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,v,h,0,e.RGBA,e.UNSIGNED_BYTE,null),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE);let g=e.createFramebuffer();e.bindFramebuffer(e.FRAMEBUFFER,g),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,m,0);let w=null;return E&&(w=e.createRenderbuffer(),e.bindRenderbuffer(e.RENDERBUFFER,w),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT24,v,h),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,w)),e.bindFramebuffer(e.FRAMEBUFFER,null),{t:m,fb:g,rb:w,w:v,h}},"rt"),r=Math.max(2,Math.round(o/2)),s=Math.max(2,Math.round(t/2)),l=Math.max(2,Math.round(o/4)),c=Math.max(2,Math.round(t/4));this.targets={refl:i(r,s,!0),blurA:i(l,c,!1),blurB:i(l,c,!1)}}disposeTargets(){let o=this.gl;if(this.targets){for(let t of Object.values(this.targets))o.deleteTexture(t.t),o.deleteFramebuffer(t.fb),t.rb&&o.deleteRenderbuffer(t.rb);this.targets=null}}litUniforms(o,t,e){let i=this.gl,r=o.u;i.uniformMatrix4fv(r.uViewProj,!1,e?t.mirrorViewProj:t.viewProj),i.uniform1f(r.uMirror,e?-1:1),i.uniform1f(r.uExposure,t.exposure),i.uniform3fv(r.uCam,e?t.mirrorEye:t.eye),i.uniform1i(r.uReflectPass,e?1:0),i.uniform2f(r.uViewport,this.size[0],this.size[1]),i.uniform1f(r.uLmRange,this.scene.lmRange),i.uniform1f(r.uLmGain,.62),i.uniform1i(r.uPaving,this.paving|0),this.panel&&(i.uniform4fv(r.uPanelC,this.panel.C),i.uniform3fv(r.uPanelU,this.panel.U),i.uniform3fv(r.uPanelV,this.panel.V),i.uniform2fv(r.uPanelHalf,this.panel.half),i.uniform3fv(r.uPanelRad,this.panel.rad)),i.uniform1f(r.uAmbient,this.scene.world),i.uniform4fv(r.uLightPos,this.lights.pos),i.uniform4fv(r.uLightDir,this.lights.dir),i.uniform3fv(r.uLightCol,this.lights.col),i.uniform1i(r.uLightCount,this.lights.count);let s=u((c,v,h)=>{i.activeTexture(i.TEXTURE0+c),i.bindTexture(i.TEXTURE_2D,h),i.uniform1i(r[v],c)},"bind");s(0,"uLm0",this.tex.lm0),s(1,"uLm1",this.tex.lm1),s(2,"uLm2",this.tex.lm2);let l=!e&&this.reflections;s(3,"uRefl",l?this.targets.refl.t:this.black),s(4,"uReflBlur",l?this.targets.blurB.t:this.black)}printUniforms(o,{reflectPass:t=!1,model:e=Fe,scale:i=1}={}){let r=this.gl,s=this.print.u,l=this.scene;r.uniformMatrix4fv(s.uViewProj,!1,t?o.mirrorViewProj:o.viewProj),r.uniformMatrix4fv(s.uModel,!1,e),r.uniform1f(s.uMirror,t?-1:1),r.uniform1f(s.uExposure,o.exposure),r.uniform3fv(s.uCam,t?o.mirrorEye:o.eye),r.uniform1i(s.uReflectPass,t?1:0),r.uniform3fv(s.uFilm,l.print.film.map(v=>v*l.print.backlight)),r.uniform3fv(s.uSilver,l.print.silver),r.uniform1f(s.uScale,i);let c=this.printLights;r.uniform4fv(s.uSoftC,c.soft.C),r.uniform3fv(s.uSoftU,c.soft.U),r.uniform3fv(s.uSoftV,c.soft.V),r.uniform2fv(s.uSoftHalf,c.soft.half),r.uniform4fv(s.uBandC,c.band.C),r.uniform3fv(s.uBandU,c.band.U),r.uniform3fv(s.uBandV,c.band.V),r.uniform2fv(s.uBandHalf,c.band.half),r.uniform1f(s.uSilverFloor,c.floor),r.activeTexture(r.TEXTURE5),r.bindTexture(r.TEXTURE_2D,this.tex.mask),r.uniform1i(s.uMask,5)}setPrintLights(o){this.printLights=o}render(o){let t=this.gl,[e,i]=this.size,r=Ne(this.scene.world,o.exposure);t.disable(t.CULL_FACE),t.enable(t.DEPTH_TEST),t.depthFunc(t.LEQUAL),this.reflections&&this.mirrorPasses(o,r),t.bindFramebuffer(t.FRAMEBUFFER,null),t.viewport(0,0,e,i),t.enable(t.DEPTH_TEST),t.depthMask(!0),t.clearColor(r,r,r,1),t.clear(t.COLOR_BUFFER_BIT|t.DEPTH_BUFFER_BIT),t.useProgram(this.lit.p),this.litUniforms(this.lit,o,!1),t.bindVertexArray(this.litVao),t.drawArrays(t.TRIANGLES,0,this.litCount),this.drawPrintsAndGlass(o)}mirrorPasses(o,t){let e=this.gl,i=this.targets.refl;e.bindFramebuffer(e.FRAMEBUFFER,i.fb),e.viewport(0,0,i.w,i.h),e.clearColor(t,t,t,1),e.clear(e.COLOR_BUFFER_BIT|e.DEPTH_BUFFER_BIT),e.useProgram(this.lit.p),this.litUniforms(this.lit,o,!0),e.uniform2f(this.lit.u.uViewport,i.w,i.h),e.bindVertexArray(this.litVao),e.drawArrays(e.TRIANGLES,0,this.litCount),e.useProgram(this.print.p),this.printUniforms(o,{reflectPass:!0});for(let l of this.prints)e.bindVertexArray(l.vao),e.drawArrays(e.TRIANGLES,0,6);e.disable(e.DEPTH_TEST),e.useProgram(this.blur.p),e.bindVertexArray(this.blurVao);let r=u((l,c,v,h)=>{e.bindFramebuffer(e.FRAMEBUFFER,c.fb),e.viewport(0,0,c.w,c.h),e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,l.t),e.uniform1i(this.blur.u.uSrc,0),e.uniform2f(this.blur.u.uStep,v/l.w,h/l.h),e.drawArrays(e.TRIANGLES,0,3)},"pass"),s=this.targets;r(s.refl,s.blurA,.9,0),r(s.blurA,s.blurB,0,2.4),r(s.blurB,s.blurA,.9,0),r(s.blurA,s.blurB,0,5),e.enable(e.DEPTH_TEST)}drawPrintsAndGlass(o){let t=this.gl;t.useProgram(this.print.p),this.printUniforms(o);for(let r of this.prints)t.bindVertexArray(r.vao),t.drawArrays(t.TRIANGLES,0,6);t.enable(t.BLEND),t.blendFunc(t.ONE,t.ONE),t.depthMask(!1);let e=this.glass.find(r=>r.name==="backglass");if(e&&this.prints[0]){let r=e.corners[0][2],s=new Float32Array([1,0,0,0,0,1,0,0,0,0,-1,0,0,0,2*r,1]);this.printUniforms(o,{model:s,scale:.16}),t.bindVertexArray(this.prints[0].vao),t.drawArrays(t.TRIANGLES,0,6)}t.useProgram(this.glassProg.p);let i=this.glassProg.u;t.uniformMatrix4fv(i.uViewProj,!1,o.viewProj),t.uniform1f(i.uExposure,o.exposure),t.uniform3fv(i.uCam,o.eye),t.uniform1f(i.uAmbient,this.scene.world),this.strip&&(t.uniform3fv(i.uStripA,this.strip.a),t.uniform3fv(i.uStripB,this.strip.b),t.uniform1f(i.uStripL,this.strip.L*2.5));for(let r of this.glass)t.bindVertexArray(r.vao),t.drawArrays(t.TRIANGLES,0,6);t.depthMask(!0),t.disable(t.BLEND),t.bindVertexArray(null)}destroy(){let o=this.gl;this.disposeTargets();for(let t of Object.values(this.tex||{}))o.deleteTexture(t);o.deleteTexture(this.black),o.getExtension("WEBGL_lose_context")?.loseContext()}},Fe=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);function Ne(a,o){let t=a*o,e=t<.08?t-6.25*t*t:.04;return t=Math.max(0,t-e),t<=.0031308?t*12.92:1.055*Math.pow(t,1/2.4)-.055}u(Ne,"displayGrey");var Ve=u(a=>`assets/print-scene/${a}/`,"base"),Ie={"offscreen-shelter":{base:Ve("offscreen-shelter"),still:"assets/case-study/type3/offscreen-silver-shelter.jpg",label:"The silver OFF SCREEN poster, silver ink on red film, in a backlit bus-shelter panel at night. Drag to look around it; pinch or Ctrl and scroll to come closer.",orbit:{target:[-1.98,1.3,.58],yaw:[-30,22],pitch:[-4,10],distance:[1.5,5.2]},paving:13}};var je=46e5,G=.4,ke=18.5,q=.0042,ze=Math.pow(2,-1.55),Be=u(()=>globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches??!1,"prefersReducedMotion"),de=u(a=>/^(data:|blob:)/.test(a)?a:new URL(a,document.body.dataset.base||new URL("../",location.href).href).href,"resolveUrl"),H=u((a,o,t)=>Math.min(t,Math.max(o,a)),"clamp"),V=u(a=>a*Math.PI/180,"rad"),pe=u((a,o)=>[a[0]-o[0],a[1]-o[1],a[2]-o[2]],"sub"),Y=u((a,o)=>[a[1]*o[2]-a[2]*o[1],a[2]*o[0]-a[0]*o[2],a[0]*o[1]-a[1]*o[0]],"cross"),B=u(a=>{let o=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/o,a[1]/o,a[2]/o]},"norm");function De(a,o){let t=B(pe(o,a)),e=B(Y(t,[0,1,0])),i=Y(e,t);return new Float32Array([e[0],i[0],-t[0],0,e[1],i[1],-t[1],0,e[2],i[2],-t[2],0,-(e[0]*a[0]+e[1]*a[1]+e[2]*a[2]),-(i[0]*a[0]+i[1]*a[1]+i[2]*a[2]),t[0]*a[0]+t[1]*a[1]+t[2]*a[2],1])}u(De,"lookAt");function Ce(a,o,t,e){let i=1/Math.tan(a/2),r=1/(t-e);return new Float32Array([i/o,0,0,0,0,i,0,0,0,0,(e+t)*r,-1,0,0,2*e*t*r,0])}u(Ce,"perspective");function Oe(a,o){let t=new Float32Array(16);for(let e=0;e<4;e++)for(let i=0;i<4;i++){let r=0;for(let s=0;s<4;s++)r+=a[s*4+i]*o[e*4+s];t[e*4+i]=r}return t}u(Oe,"multiply");function Xe(a){let o=u(r=>{let s=B(r.d),l=B(Y(s,[0,1,0])),c=B(Y(l,s));return{C:[...r.p,r.power/(Math.PI*r.size[0]*r.size[1])],U:l,V:c,half:[r.size[0]/2,r.size[1]/2]}},"rect"),t=Object.fromEntries((a.printLights||[]).map(r=>[r.name,r])),e=o(t.silversoft),i=o(t.silverband);return{soft:e,band:i,floor:e.C[3]*.32}}u(Xe,"printLights");function Qe(a,o){let t=Be(),e=a.querySelector(".ps-still"),i=document.createElement("canvas");i.className="ps-canvas",i.tabIndex=0,i.setAttribute("role","img"),i.setAttribute("aria-label",o.label),a.append(i);let r;try{r=new X(i)}catch{return i.remove(),a.dataset.state="still",{destroy(){}}}let s=null,l=!1,c=!0,v=0,h=1,E=0,m=0,g=0,w=[],d={yaw:0,pitch:0,dist:1},f={yaw:0,pitch:0,dist:1},b={yaw:0,pitch:0},p={yaw:0,pitch:0,dist:1},T={yaw:[0,0],pitch:[0,0],dist:[1,1]},A=o.orbit.target,P=V(35),_=u(()=>{let n=Math.cos(d.pitch),x=[A[0]+d.dist*n*Math.sin(d.yaw),A[1]+d.dist*Math.sin(d.pitch),A[2]+d.dist*n*Math.cos(d.yaw)],[y,R]=r.size,M=Ce(P,y/R,.05,200),z=Oe(M,De(x,A));return{eye:x,viewProj:z,mirrorViewProj:z,mirrorEye:[x[0],-x[1],x[2]],exposure:ze}},"cam"),I=u(()=>{let n=a.getBoundingClientRect(),x=Math.min(window.devicePixelRatio||1,2),y=n.width*x,R=n.height*x,M=Math.sqrt(Math.min(1,je/Math.max(1,y*R)));y=Math.max(2,Math.round(y*M*h)),R=Math.max(2,Math.round(R*M*h)),r.resize(y,R)},"size"),L=u(()=>{!s||l||(r.render(_()),i.dataset.ready||(i.dataset.ready="",a.dataset.state="live"))},"draw"),be=u(()=>Math.abs(f.yaw-d.yaw)<1e-4&&Math.abs(f.pitch-d.pitch)<1e-4&&Math.abs(f.dist-d.dist)<1e-4&&Math.abs(b.yaw)<1e-5&&Math.abs(b.pitch)<1e-5,"settled"),j=u(()=>{f.yaw=H(f.yaw,T.yaw[0],T.yaw[1]),f.pitch=H(f.pitch,T.pitch[0],T.pitch[1]),f.dist=H(f.dist,T.dist[0],T.dist[1])},"keepIn"),$=u(n=>{if(v=0,l||!c)return;let x=g?Math.min(.05,(n-g)/1e3):1/60;if(g){let M=n-g;w.push(M),w.length>240&&w.shift(),E=M>ke?E+1:Math.max(0,E-1),m=M>40?m+1:0,m>=3&&w.length>3&&h>G?(h=Math.max(G,h*H(Math.sqrt(16.7/M),.5,.9)),E=0,m=0,I()):E>12&&(h>G?(h=Math.max(G,h*.85),I()):r.reflections=!1,E=0)}g=n,f.yaw+=b.yaw*x*60,f.pitch+=b.pitch*x*60;let y=Math.pow(.9,x*60);b.yaw*=y,b.pitch*=y,j();let R=1-Math.pow(t?0:.78,x*60);d.yaw+=(f.yaw-d.yaw)*R,d.pitch+=(f.pitch-d.pitch)*R,d.dist+=(f.dist-d.dist)*R,L(),be()?g=0:v=requestAnimationFrame($)},"tick"),S=u(()=>{!v&&c&&s&&(v=requestAnimationFrame($))},"wake"),U=new Map,k=null,F=null,xe=u(n=>{if(!(n.pointerType==="mouse"&&n.button!==0)){if(U.set(n.pointerId,[n.clientX,n.clientY]),i.setPointerCapture?.(n.pointerId),U.size===2){let[x,y]=[...U.values()];k={d:Math.hypot(x[0]-y[0],x[1]-y[1]),dist:f.dist}}F={x:n.clientX,y:n.clientY,t:performance.now()},b.yaw=b.pitch=0,i.dataset.held=""}},"onDown"),ge=u(n=>{if(!U.has(n.pointerId))return;if(U.set(n.pointerId,[n.clientX,n.clientY]),k&&U.size>=2){let[z,ie]=[...U.values()],Ae=Math.hypot(z[0]-ie[0],z[1]-ie[1]);f.dist=k.dist*(k.d/Math.max(1,Ae)),j(),S();return}if(!F)return;let x=n.clientX-F.x,y=n.clientY-F.y,R=performance.now();f.yaw-=x*q,f.pitch+=y*q*(n.pointerType==="touch"?0:.6);let M=Math.max(8,R-F.t);b.yaw=t?0:-x*q*(16/M)*.5,b.pitch=t||n.pointerType==="touch"?0:y*q*.6*(16/M)*.5,F={x:n.clientX,y:n.clientY,t:R},j(),S()},"onMove"),Q=u(n=>{U.delete(n.pointerId),U.size<2&&(k=null),U.size||((!F||performance.now()-F.t>80)&&(b.yaw=b.pitch=0),F=null,delete i.dataset.held,S())},"onUp"),J=u(()=>{f.yaw=p.yaw,f.pitch=p.pitch,f.dist=p.dist,b.yaw=b.pitch=0,S()},"home0"),we=u(n=>{(n.ctrlKey||n.metaKey)&&(n.preventDefault(),f.dist*=Math.exp(n.deltaY*.01),j(),S())},"onWheel"),D=null,ye=u(n=>{n.preventDefault(),D={dist:f.dist}},"onGestureStart"),Ee=u(n=>{D&&(n.preventDefault(),f.dist=D.dist/Math.max(.2,n.scale),j(),S())},"onGestureChange"),Te=u(()=>{D=null},"onGestureEnd"),Pe=u(n=>{if(n.metaKey||n.ctrlKey||n.altKey)return;let x=V(4);if(n.key==="ArrowLeft")f.yaw+=x;else if(n.key==="ArrowRight")f.yaw-=x;else if(n.key==="ArrowUp")f.pitch+=x/2;else if(n.key==="ArrowDown")f.pitch-=x/2;else if(n.key==="+"||n.key==="=")f.dist*=.85;else if(n.key==="-"||n.key==="_")f.dist/=.85;else return n.key==="0"?J():void 0;n.preventDefault(),j(),S()},"onKey");i.addEventListener("pointerdown",xe),i.addEventListener("pointermove",ge),i.addEventListener("pointerup",Q),i.addEventListener("pointercancel",Q),i.addEventListener("wheel",we,{passive:!1}),i.addEventListener("gesturestart",ye),i.addEventListener("gesturechange",Ee),i.addEventListener("gestureend",Te),i.addEventListener("dblclick",J),i.addEventListener("keydown",Pe);let Z=typeof IntersectionObserver=="function"?new IntersectionObserver(n=>{c=n.some(x=>x.isIntersecting),c&&(g=0,L(),S())},{rootMargin:"120px"}):null;Z?.observe(a);let ee=typeof ResizeObserver=="function"?new ResizeObserver(()=>{s&&(I(),L())}):null;ee?.observe(a);let te=u(n=>{n.preventDefault(),a.dataset.state="still",i.remove()},"onLost");i.addEventListener("webglcontextlost",te);let re=o.base;fetch(de(re+"scene.json")).then(n=>{if(!n.ok)throw new Error(`scene ${n.status}`);return n.json()}).then(async n=>{if(n.base=re,await r.load(n,de),l)return;r.setPrintLights(Xe(n)),r.paving=o.paving|0;let x=n.camera;P=2*Math.atan(x.sensor/2/x.lens/1.5),A=o.orbit.target;let y=pe(x.p,A);p.dist=Math.hypot(y[0],y[1],y[2]),p.yaw=Math.atan2(y[0],y[2]),p.pitch=Math.asin(y[1]/p.dist),Object.assign(d,p),Object.assign(f,p);let R=o.orbit;T.yaw=[p.yaw+V(R.yaw[0]),p.yaw+V(R.yaw[1])],T.pitch=[p.pitch+V(R.pitch[0]),p.pitch+V(R.pitch[1])],T.dist=[R.distance[0],R.distance[1]],s=n,I(),L()}).catch(()=>{l||(i.remove(),a.dataset.state="still")});let Re={destroy(){l=!0,v&&cancelAnimationFrame(v),Z?.disconnect(),ee?.disconnect(),i.removeEventListener("webglcontextlost",te),r.destroy(),i.remove(),delete a.printScene}};return a.printScene={test:{ready:u(()=>!!s&&i.isConnected&&"ready"in i.dataset,"ready"),state:u(()=>({yaw:d.yaw-p.yaw,pitch:d.pitch-p.pitch,dist:d.dist,scale:h,reflections:r.reflections,size:[...r.size],frames:w.length}),"state"),look:u((n,x,y)=>{f.yaw=p.yaw+V(n),f.pitch=p.pitch+V(x),y&&(f.dist=y),j(),S()},"look"),frames:u(()=>[...w],"frames"),renderer:u(()=>r,"renderer"),paving:u(n=>{r.paving=n|0,L()},"paving"),clearFrames:u(()=>{w.length=0},"clearFrames"),draw:L}},Re}u(Qe,"mountPrintScene");export{Qe as mountPrintScene,Se as prepareScene,Ie as printScenes};
