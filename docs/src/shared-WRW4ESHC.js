import{a as f}from"./shared-AFROVTVC.js";var S=`#version 300 es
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
`,at=`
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
`,gt=`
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
`,xt=S+`
in vec3 aPos; in vec3 aNrm; in vec2 aUv; in float aMat; in vec3 aEmit;
uniform mat4 uViewProj;
uniform float uMirror;
out vec3 vPos; out vec3 vNrm; out vec2 vUv; flat out int vMat; out vec3 vEmit;
void main() {
  vPos = aPos; vNrm = aNrm; vUv = aUv; vMat = int(aMat + 0.5); vEmit = aEmit;
  vec3 p = aPos; p.y *= uMirror;
  gl_Position = uViewProj * vec4(p, 1.0);
}`,wt=S+K+at+gt+`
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
}`,yt=S+`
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
}`,Et=S+K+at+`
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
}`,Tt=S+`
in vec3 aPos; in vec3 aNrm;
uniform mat4 uViewProj;
out vec3 vPos; out vec3 vNrm;
void main() { vPos = aPos; vNrm = aNrm; gl_Position = uViewProj * vec4(aPos, 1.0); }`,Pt=S+K+`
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
}`,Rt=S+`
const vec2 P[3] = vec2[3](vec2(-1, -1), vec2(3, -1), vec2(-1, 3));
out vec2 vUv;
void main() { vec2 p = P[gl_VertexID]; vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0, 1); }`,At=S+`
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
}`;function ot(a,o,e){let t=a.createShader(o);if(a.shaderSource(t,e),a.compileShader(t),!a.getShaderParameter(t,a.COMPILE_STATUS)){let r=a.getShaderInfoLog(t);throw a.deleteShader(t),new Error(`Shader: ${r}`)}return t}f(ot,"compile");function D(a,o,e){let t=a.createProgram();if(a.attachShader(t,ot(a,a.VERTEX_SHADER,o)),a.attachShader(t,ot(a,a.FRAGMENT_SHADER,e)),a.linkProgram(t),!a.getProgramParameter(t,a.LINK_STATUS))throw new Error(`Program: ${a.getProgramInfoLog(t)}`);let r={},i=a.getProgramParameter(t,a.ACTIVE_UNIFORMS);for(let s=0;s<i;s++){let l=a.getActiveUniform(t,s);r[l.name.replace(/\[0\]$/,"")]=a.getUniformLocation(t,l.name)}return{p:t,u:r}}f(D,"program");function C(a,o,e,t,r,i=[0,0,0]){let s=[0,1,2,0,2,3];for(let l of s)a.push(...o[l],...e,...t[l],r,...i)}f(C,"pushQuad");function W(a,o,e,t,r){let[i,s,l]=o,[c,u,v]=e.map(w=>w/2),E=[[[1,0,0],[[i+c,s-u,l+v],[i+c,s-u,l-v],[i+c,s+u,l-v],[i+c,s+u,l+v]]],[[-1,0,0],[[i-c,s-u,l-v],[i-c,s-u,l+v],[i-c,s+u,l+v],[i-c,s+u,l-v]]],[[0,1,0],[[i-c,s+u,l+v],[i+c,s+u,l+v],[i+c,s+u,l-v],[i-c,s+u,l-v]]],[[0,-1,0],[[i-c,s-u,l-v],[i+c,s-u,l-v],[i+c,s-u,l+v],[i-c,s-u,l+v]]],[[0,0,1],[[i-c,s-u,l+v],[i+c,s-u,l+v],[i+c,s+u,l+v],[i-c,s+u,l+v]]],[[0,0,-1],[[i+c,s-u,l-v],[i-c,s-u,l-v],[i-c,s+u,l-v],[i+c,s+u,l-v]]]],m=[[0,0],[1,0],[1,1],[0,1]];for(let[w,p]of E)C(a,p,w,m,t,r)}f(W,"pushBox");function Lt(a){let o=[],e={ground_near:0,ground_far:1};for(let[r,i]of Object.entries(a.lightmaps))if(i.plane==="ground"){let[s,l]=i.bx,[c,u]=i.by,v=[[s,0,-c],[l,0,-c],[l,0,-u],[s,0,-u]];C(o,v,[0,1,0],[[0,0],[1,0],[1,1],[0,1]],e[r])}else{let[s,l]=i.bx,[c,u]=i.bz,v=-i.by;C(o,[[s,c,v],[l,c,v],[l,u,v],[s,u,v]],[0,0,1],[[0,0],[1,0],[1,1],[0,1]],2)}C(o,[[-130,-.14,4.3],[30,-.14,4.3],[30,-.14,34],[-130,-.14,34]],[0,1,0],[[0,0],[1,0],[1,1],[0,1]],5);for(let r of a.boxes)r.mat==="headlight"?W(o,r.c,r.s,6,[24,24,23.5]):W(o,r.c,r.s,r.mat==="curb"?4:3);for(let r of a.emitters)W(o,r.c,r.s,6,r.radiance);let t=a.posters.map(r=>({corners:r.corners,n:r.n}));return{lit:new Float32Array(o),prints:t,glass:a.glass}}f(Lt,"buildSceneGeometry");function Mt(a,o){let e=[[0,0],[1,0],[1,1],[0,1]],t=[];for(let r of[0,1,2,0,2,3])t.push(...a[r],...o,...e[r]);return new Float32Array(t)}f(Mt,"quadBuffer");var O=class{static{f(this,"SceneRenderer")}constructor(o){let e=o.getContext("webgl2",{antialias:!0,alpha:!1,depth:!0,stencil:!1,premultipliedAlpha:!1,powerPreference:"high-performance",preserveDrawingBuffer:!1});if(!e)throw new Error("WebGL2 unavailable");this.gl=e,this.canvas=o,this.lit=D(e,xt,wt),this.print=D(e,yt,Et),this.glassProg=D(e,Tt,Pt),this.blur=D(e,Rt,At),this.blurVao=e.createVertexArray(),this.targets=null,this.size=[0,0],this.reflections=!0,this.paving=0,this.black=e.createTexture(),e.bindTexture(e.TEXTURE_2D,this.black),e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,1,1,0,e.RGBA,e.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]))}async load(o,e){let t=this.gl;this.scene=o;let r=Lt(o);this.litVao=t.createVertexArray(),t.bindVertexArray(this.litVao);let i=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,i),t.bufferData(t.ARRAY_BUFFER,r.lit,t.STATIC_DRAW);let s=48,l=f((p,d,h,g)=>{let b=t.getAttribLocation(p.p,d);b<0||(t.enableVertexAttribArray(b),t.vertexAttribPointer(b,h,t.FLOAT,!1,s,g*4))},"attr");l(this.lit,"aPos",3,0),l(this.lit,"aNrm",3,3),l(this.lit,"aUv",2,6),l(this.lit,"aMat",1,8),l(this.lit,"aEmit",3,9),this.litCount=r.lit.length/12,this.prints=r.prints.map(p=>{let d=t.createVertexArray();t.bindVertexArray(d);let h=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,h),t.bufferData(t.ARRAY_BUFFER,Mt(p.corners,p.n),t.STATIC_DRAW);let g=32;for(let[b,R,A]of[["aPos",3,0],["aNrm",3,3],["aUv",2,6]]){let T=t.getAttribLocation(this.print.p,b);t.enableVertexAttribArray(T),t.vertexAttribPointer(T,R,t.FLOAT,!1,g,A*4)}return{vao:d,n:p.n,corners:p.corners}}),this.glass=r.glass.map(p=>{let d=t.createVertexArray();t.bindVertexArray(d);let h=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,h);let g=[];for(let b of[0,1,2,0,2,3])g.push(...p.corners[b],...p.n);t.bufferData(t.ARRAY_BUFFER,new Float32Array(g),t.STATIC_DRAW);for(let[b,R,A]of[["aPos",3,0],["aNrm",3,3]]){let T=t.getAttribLocation(this.glassProg.p,b);t.enableVertexAttribArray(T),t.vertexAttribPointer(T,R,t.FLOAT,!1,24,A*4)}return{vao:d,name:p.name,corners:p.corners,n:p.n}}),t.bindVertexArray(null);let c=f((p,{mips:d=!0}={})=>{let h=t.createTexture();t.bindTexture(t.TEXTURE_2D,h),t.pixelStorei(t.UNPACK_FLIP_Y_WEBGL,!0),t.texImage2D(t.TEXTURE_2D,0,t.RGB8,t.RGB,t.UNSIGNED_BYTE,p),t.pixelStorei(t.UNPACK_FLIP_Y_WEBGL,!1),d&&t.generateMipmap(t.TEXTURE_2D),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,d?t.LINEAR_MIPMAP_LINEAR:t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE);let g=t.getExtension("EXT_texture_filter_anisotropic");return g&&d&&t.texParameterf(t.TEXTURE_2D,g.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,t.getParameter(g.MAX_TEXTURE_MAX_ANISOTROPY_EXT))),h},"tex"),u=f(async p=>{let d=new Image;return d.decoding="async",d.src=e(o.base+p),await d.decode(),d},"image"),[v,E,m,w]=await Promise.all([u(o.lightmaps.ground_near.file),u(o.lightmaps.ground_far.file),u(o.lightmaps.wall_face.file),u(o.print.mask)]);this.tex={lm0:c(v),lm1:c(E),lm2:c(m),mask:c(w)},this.lightsFrom(o)}lightsFrom(o){let e=[],t=[],r=[],i=f((m,w,p,d,h)=>{e.push(...m,p),t.push(...w,Math.cos(h/2*Math.PI/180)),r.push(...d)},"add");for(let m of o.lights)if(m.name.startsWith("area")&&m.size[0]>2)for(let w=0;w<5;w++){let p=m.p[0]-m.size[0]/2+(w+.5)*(m.size[0]/5);i([p,m.p[1],m.p[2]],m.d,m.power/5,m.color,m.spread)}else i(m.p,m.d,m.power,m.color,m.spread);let s=o.print.film.map(m=>m*o.print.backlight*.6);for(let m of o.posters){let[w,p,d,h]=m.corners;for(let g=0;g<2;g++)for(let b=0;b<3;b++){let R=(g+.5)/2,A=(b+.5)/3,T=[0,1,2].map(L=>w[L]+(p[L]-w[L])*A+(h[L]-w[L])*R+m.n[L]*.02),Y=1.185*1.778/6,V=Math.max(...s);i(T,m.n,Math.PI*V*Y,s.map(L=>L/V),178)}}this.lights={pos:new Float32Array(e),dir:new Float32Array(t),col:new Float32Array(r),count:e.length/4};let l=[],c=[],u=[];for(let m of o.posters.slice(0,2)){let[w,p,,d]=m.corners,h=[0,1,2].map(T=>(m.corners[0][T]+m.corners[2][T])/2),g=[0,1,2].map(T=>p[T]-w[T]),b=[0,1,2].map(T=>d[T]-w[T]),R=Math.hypot(...g),A=Math.hypot(...b);l.push(...h,0),c.push(...g.map(T=>T/R)),u.push(...b.map(T=>T/A)),this.panelHalf=[R/2,A/2]}let v=.63;this.panel={C:new Float32Array(l),U:new Float32Array(c),V:new Float32Array(u),half:new Float32Array(this.panelHalf||[.6,.9]),rad:new Float32Array(o.print.film.map(m=>m*o.print.backlight*v))};let E=o.emitters.find(m=>m.name==="roofled");this.strip=E?{a:[E.c[0]-E.s[0]/2,E.c[1],E.c[2]],b:[E.c[0]+E.s[0]/2,E.c[1],E.c[2]],L:E.radiance[0]}:null}resize(o,e){let t=this.gl;if(this.size[0]===o&&this.size[1]===e&&this.targets)return;this.size=[o,e],this.canvas.width=o,this.canvas.height=e,this.disposeTargets();let r=f((u,v,E)=>{let m=t.createTexture();t.bindTexture(t.TEXTURE_2D,m),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,u,v,0,t.RGBA,t.UNSIGNED_BYTE,null),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE);let w=t.createFramebuffer();t.bindFramebuffer(t.FRAMEBUFFER,w),t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,m,0);let p=null;return E&&(p=t.createRenderbuffer(),t.bindRenderbuffer(t.RENDERBUFFER,p),t.renderbufferStorage(t.RENDERBUFFER,t.DEPTH_COMPONENT24,u,v),t.framebufferRenderbuffer(t.FRAMEBUFFER,t.DEPTH_ATTACHMENT,t.RENDERBUFFER,p)),t.bindFramebuffer(t.FRAMEBUFFER,null),{t:m,fb:w,rb:p,w:u,h:v}},"rt"),i=Math.max(2,Math.round(o/2)),s=Math.max(2,Math.round(e/2)),l=Math.max(2,Math.round(o/4)),c=Math.max(2,Math.round(e/4));this.targets={refl:r(i,s,!0),blurA:r(l,c,!1),blurB:r(l,c,!1)}}disposeTargets(){let o=this.gl;if(this.targets){for(let e of Object.values(this.targets))o.deleteTexture(e.t),o.deleteFramebuffer(e.fb),e.rb&&o.deleteRenderbuffer(e.rb);this.targets=null}}litUniforms(o,e,t){let r=this.gl,i=o.u;r.uniformMatrix4fv(i.uViewProj,!1,t?e.mirrorViewProj:e.viewProj),r.uniform1f(i.uMirror,t?-1:1),r.uniform1f(i.uExposure,e.exposure),r.uniform3fv(i.uCam,t?e.mirrorEye:e.eye),r.uniform1i(i.uReflectPass,t?1:0),r.uniform2f(i.uViewport,this.size[0],this.size[1]),r.uniform1f(i.uLmRange,this.scene.lmRange),r.uniform1f(i.uLmGain,.62),r.uniform1i(i.uPaving,this.paving|0),this.panel&&(r.uniform4fv(i.uPanelC,this.panel.C),r.uniform3fv(i.uPanelU,this.panel.U),r.uniform3fv(i.uPanelV,this.panel.V),r.uniform2fv(i.uPanelHalf,this.panel.half),r.uniform3fv(i.uPanelRad,this.panel.rad)),r.uniform1f(i.uAmbient,this.scene.world),r.uniform4fv(i.uLightPos,this.lights.pos),r.uniform4fv(i.uLightDir,this.lights.dir),r.uniform3fv(i.uLightCol,this.lights.col),r.uniform1i(i.uLightCount,this.lights.count);let s=f((c,u,v)=>{r.activeTexture(r.TEXTURE0+c),r.bindTexture(r.TEXTURE_2D,v),r.uniform1i(i[u],c)},"bind");s(0,"uLm0",this.tex.lm0),s(1,"uLm1",this.tex.lm1),s(2,"uLm2",this.tex.lm2);let l=!t&&this.reflections;s(3,"uRefl",l?this.targets.refl.t:this.black),s(4,"uReflBlur",l?this.targets.blurB.t:this.black)}printUniforms(o,{reflectPass:e=!1,model:t=Ut,scale:r=1}={}){let i=this.gl,s=this.print.u,l=this.scene;i.uniformMatrix4fv(s.uViewProj,!1,e?o.mirrorViewProj:o.viewProj),i.uniformMatrix4fv(s.uModel,!1,t),i.uniform1f(s.uMirror,e?-1:1),i.uniform1f(s.uExposure,o.exposure),i.uniform3fv(s.uCam,e?o.mirrorEye:o.eye),i.uniform1i(s.uReflectPass,e?1:0),i.uniform3fv(s.uFilm,l.print.film.map(u=>u*l.print.backlight)),i.uniform3fv(s.uSilver,l.print.silver),i.uniform1f(s.uScale,r);let c=this.printLights;i.uniform4fv(s.uSoftC,c.soft.C),i.uniform3fv(s.uSoftU,c.soft.U),i.uniform3fv(s.uSoftV,c.soft.V),i.uniform2fv(s.uSoftHalf,c.soft.half),i.uniform4fv(s.uBandC,c.band.C),i.uniform3fv(s.uBandU,c.band.U),i.uniform3fv(s.uBandV,c.band.V),i.uniform2fv(s.uBandHalf,c.band.half),i.uniform1f(s.uSilverFloor,c.floor),i.activeTexture(i.TEXTURE5),i.bindTexture(i.TEXTURE_2D,this.tex.mask),i.uniform1i(s.uMask,5)}setPrintLights(o){this.printLights=o}render(o){let e=this.gl,[t,r]=this.size,i=_t(this.scene.world,o.exposure);e.disable(e.CULL_FACE),e.enable(e.DEPTH_TEST),e.depthFunc(e.LEQUAL),this.reflections&&this.mirrorPasses(o,i),e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,t,r),e.enable(e.DEPTH_TEST),e.depthMask(!0),e.clearColor(i,i,i,1),e.clear(e.COLOR_BUFFER_BIT|e.DEPTH_BUFFER_BIT),e.useProgram(this.lit.p),this.litUniforms(this.lit,o,!1),e.bindVertexArray(this.litVao),e.drawArrays(e.TRIANGLES,0,this.litCount),this.drawPrintsAndGlass(o)}mirrorPasses(o,e){let t=this.gl,r=this.targets.refl;t.bindFramebuffer(t.FRAMEBUFFER,r.fb),t.viewport(0,0,r.w,r.h),t.clearColor(e,e,e,1),t.clear(t.COLOR_BUFFER_BIT|t.DEPTH_BUFFER_BIT),t.useProgram(this.lit.p),this.litUniforms(this.lit,o,!0),t.uniform2f(this.lit.u.uViewport,r.w,r.h),t.bindVertexArray(this.litVao),t.drawArrays(t.TRIANGLES,0,this.litCount),t.useProgram(this.print.p),this.printUniforms(o,{reflectPass:!0});for(let l of this.prints)t.bindVertexArray(l.vao),t.drawArrays(t.TRIANGLES,0,6);t.disable(t.DEPTH_TEST),t.useProgram(this.blur.p),t.bindVertexArray(this.blurVao);let i=f((l,c,u,v)=>{t.bindFramebuffer(t.FRAMEBUFFER,c.fb),t.viewport(0,0,c.w,c.h),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,l.t),t.uniform1i(this.blur.u.uSrc,0),t.uniform2f(this.blur.u.uStep,u/l.w,v/l.h),t.drawArrays(t.TRIANGLES,0,3)},"pass"),s=this.targets;i(s.refl,s.blurA,.9,0),i(s.blurA,s.blurB,0,2.4),i(s.blurB,s.blurA,.9,0),i(s.blurA,s.blurB,0,5),t.enable(t.DEPTH_TEST)}drawPrintsAndGlass(o){let e=this.gl;e.useProgram(this.print.p),this.printUniforms(o);for(let i of this.prints)e.bindVertexArray(i.vao),e.drawArrays(e.TRIANGLES,0,6);e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE),e.depthMask(!1);let t=this.glass.find(i=>i.name==="backglass");if(t&&this.prints[0]){let i=t.corners[0][2],s=new Float32Array([1,0,0,0,0,1,0,0,0,0,-1,0,0,0,2*i,1]);this.printUniforms(o,{model:s,scale:.16}),e.bindVertexArray(this.prints[0].vao),e.drawArrays(e.TRIANGLES,0,6)}e.useProgram(this.glassProg.p);let r=this.glassProg.u;e.uniformMatrix4fv(r.uViewProj,!1,o.viewProj),e.uniform1f(r.uExposure,o.exposure),e.uniform3fv(r.uCam,o.eye),e.uniform1f(r.uAmbient,this.scene.world),this.strip&&(e.uniform3fv(r.uStripA,this.strip.a),e.uniform3fv(r.uStripB,this.strip.b),e.uniform1f(r.uStripL,this.strip.L*2.5));for(let i of this.glass)e.bindVertexArray(i.vao),e.drawArrays(e.TRIANGLES,0,6);e.depthMask(!0),e.disable(e.BLEND),e.bindVertexArray(null)}destroy(){let o=this.gl;this.disposeTargets();for(let e of Object.values(this.tex||{}))o.deleteTexture(e);o.deleteTexture(this.black),o.getExtension("WEBGL_lose_context")?.loseContext()}},Ut=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);function _t(a,o){let e=a*o,t=e<.08?e-6.25*e*e:.04;return e=Math.max(0,e-t),e<=.0031308?e*12.92:1.055*Math.pow(e,1/2.4)-.055}f(_t,"displayGrey");var Ft=f(a=>`assets/print-scene/${a}/`,"base"),St={"offscreen-shelter":{base:Ft("offscreen-shelter"),still:"assets/case-study/type3/offscreen-silver-shelter.jpg",label:"The silver OFF SCREEN poster, silver ink on red film, in a backlit bus-shelter panel at night. Drag to look around it; pinch or Ctrl and scroll to come closer.",orbit:{target:[-1.98,1.3,.58],yaw:[-30,22],pitch:[-4,10],distance:[1.5,5.2]},paving:13}};var Nt=46e5,X=.4,Vt=18.5,G=.0042,It=Math.pow(2,-1.55),kt=f(()=>globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches??!1,"prefersReducedMotion"),st=f(a=>/^(data:|blob:)/.test(a)?a:new URL(a,document.body.dataset.base||new URL("../",location.href).href).href,"resolveUrl"),q=f((a,o,e)=>Math.min(e,Math.max(o,a)),"clamp"),N=f(a=>a*Math.PI/180,"rad"),nt=f((a,o)=>[a[0]-o[0],a[1]-o[1],a[2]-o[2]],"sub"),H=f((a,o)=>[a[1]*o[2]-a[2]*o[1],a[2]*o[0]-a[0]*o[2],a[0]*o[1]-a[1]*o[0]],"cross"),z=f(a=>{let o=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/o,a[1]/o,a[2]/o]},"norm");function jt(a,o){let e=z(nt(o,a)),t=z(H(e,[0,1,0])),r=H(t,e);return new Float32Array([t[0],r[0],-e[0],0,t[1],r[1],-e[1],0,t[2],r[2],-e[2],0,-(t[0]*a[0]+t[1]*a[1]+t[2]*a[2]),-(r[0]*a[0]+r[1]*a[1]+r[2]*a[2]),e[0]*a[0]+e[1]*a[1]+e[2]*a[2],1])}f(jt,"lookAt");function zt(a,o,e,t){let r=1/Math.tan(a/2),i=1/(e-t);return new Float32Array([r/o,0,0,0,0,r,0,0,0,0,(t+e)*i,-1,0,0,2*t*e*i,0])}f(zt,"perspective");function Bt(a,o){let e=new Float32Array(16);for(let t=0;t<4;t++)for(let r=0;r<4;r++){let i=0;for(let s=0;s<4;s++)i+=a[s*4+r]*o[t*4+s];e[t*4+r]=i}return e}f(Bt,"multiply");function Dt(a){let o=f(i=>{let s=z(i.d),l=z(H(s,[0,1,0])),c=z(H(l,s));return{C:[...i.p,i.power/(Math.PI*i.size[0]*i.size[1])],U:l,V:c,half:[i.size[0]/2,i.size[1]/2]}},"rect"),e=Object.fromEntries((a.printLights||[]).map(i=>[i.name,i])),t=o(e.silversoft),r=o(e.silverband);return{soft:t,band:r,floor:t.C[3]*.32}}f(Dt,"printLights");function Yt(a,o){let e=kt(),t=a.querySelector(".ps-still"),r=document.createElement("canvas");r.className="ps-canvas",r.tabIndex=0,r.setAttribute("role","img"),r.setAttribute("aria-label",o.label),a.append(r);let i;try{i=new O(r)}catch{return r.remove(),a.dataset.state="still",{destroy(){}}}let s=null,l=!1,c=!0,u=0,v=1,E=0,m=0,w=0,p=[],d={yaw:0,pitch:0,dist:1},h={yaw:0,pitch:0,dist:1},g={yaw:0,pitch:0},b={yaw:0,pitch:0,dist:1},R={yaw:[0,0],pitch:[0,0],dist:[1,1]},A=o.orbit.target,T=N(35),Y=f(()=>{let n=Math.cos(d.pitch),x=[A[0]+d.dist*n*Math.sin(d.yaw),A[1]+d.dist*Math.sin(d.pitch),A[2]+d.dist*n*Math.cos(d.yaw)],[y,P]=i.size,M=zt(T,y/P,.05,200),j=Bt(M,jt(x,A));return{eye:x,viewProj:j,mirrorViewProj:j,mirrorEye:[x[0],-x[1],x[2]],exposure:It}},"cam"),V=f(()=>{let n=a.getBoundingClientRect(),x=Math.min(window.devicePixelRatio||1,2),y=n.width*x,P=n.height*x,M=Math.sqrt(Math.min(1,Nt/Math.max(1,y*P)));y=Math.max(2,Math.round(y*M*v)),P=Math.max(2,Math.round(P*M*v)),i.resize(y,P)},"size"),L=f(()=>{!s||l||(i.render(Y()),r.dataset.ready||(r.dataset.ready="",a.dataset.state="live"))},"draw"),lt=f(()=>Math.abs(h.yaw-d.yaw)<1e-4&&Math.abs(h.pitch-d.pitch)<1e-4&&Math.abs(h.dist-d.dist)<1e-4&&Math.abs(g.yaw)<1e-5&&Math.abs(g.pitch)<1e-5,"settled"),I=f(()=>{h.yaw=q(h.yaw,R.yaw[0],R.yaw[1]),h.pitch=q(h.pitch,R.pitch[0],R.pitch[1]),h.dist=q(h.dist,R.dist[0],R.dist[1])},"keepIn"),$=f(n=>{if(u=0,l||!c)return;let x=w?Math.min(.05,(n-w)/1e3):1/60;if(w){let M=n-w;p.push(M),p.length>240&&p.shift(),E=M>Vt?E+1:Math.max(0,E-1),m=M>40?m+1:0,m>=3&&p.length>3&&v>X?(v=Math.max(X,v*q(Math.sqrt(16.7/M),.5,.9)),E=0,m=0,V()):E>12&&(v>X?(v=Math.max(X,v*.85),V()):i.reflections=!1,E=0)}w=n,h.yaw+=g.yaw*x*60,h.pitch+=g.pitch*x*60;let y=Math.pow(.9,x*60);g.yaw*=y,g.pitch*=y,I();let P=1-Math.pow(e?0:.78,x*60);d.yaw+=(h.yaw-d.yaw)*P,d.pitch+=(h.pitch-d.pitch)*P,d.dist+=(h.dist-d.dist)*P,L(),lt()?w=0:u=requestAnimationFrame($)},"tick"),_=f(()=>{!u&&c&&s&&(u=requestAnimationFrame($))},"wake"),U=new Map,k=null,F=null,ct=f(n=>{if(!(n.pointerType==="mouse"&&n.button!==0)){if(U.set(n.pointerId,[n.clientX,n.clientY]),r.setPointerCapture?.(n.pointerId),U.size===2){let[x,y]=[...U.values()];k={d:Math.hypot(x[0]-y[0],x[1]-y[1]),dist:h.dist}}F={x:n.clientX,y:n.clientY,t:performance.now()},g.yaw=g.pitch=0,r.dataset.held=""}},"onDown"),ft=f(n=>{if(!U.has(n.pointerId))return;if(U.set(n.pointerId,[n.clientX,n.clientY]),k&&U.size>=2){let[j,rt]=[...U.values()],bt=Math.hypot(j[0]-rt[0],j[1]-rt[1]);h.dist=k.dist*(k.d/Math.max(1,bt)),I(),_();return}if(!F)return;let x=n.clientX-F.x,y=n.clientY-F.y,P=performance.now();h.yaw-=x*G,h.pitch+=y*G*(n.pointerType==="touch"?0:.6);let M=Math.max(8,P-F.t);g.yaw=e?0:-x*G*(16/M)*.5,g.pitch=e||n.pointerType==="touch"?0:y*G*.6*(16/M)*.5,F={x:n.clientX,y:n.clientY,t:P},I(),_()},"onMove"),Q=f(n=>{U.delete(n.pointerId),U.size<2&&(k=null),U.size||((!F||performance.now()-F.t>80)&&(g.yaw=g.pitch=0),F=null,delete r.dataset.held,_())},"onUp"),J=f(()=>{h.yaw=b.yaw,h.pitch=b.pitch,h.dist=b.dist,g.yaw=g.pitch=0,_()},"home0"),ut=f(n=>{(n.ctrlKey||n.metaKey)&&(n.preventDefault(),h.dist*=Math.exp(n.deltaY*.01),I(),_())},"onWheel"),B=null,vt=f(n=>{n.preventDefault(),B={dist:h.dist}},"onGestureStart"),ht=f(n=>{B&&(n.preventDefault(),h.dist=B.dist/Math.max(.2,n.scale),I(),_())},"onGestureChange"),mt=f(()=>{B=null},"onGestureEnd"),dt=f(n=>{if(n.metaKey||n.ctrlKey||n.altKey)return;let x=N(4);if(n.key==="ArrowLeft")h.yaw+=x;else if(n.key==="ArrowRight")h.yaw-=x;else if(n.key==="ArrowUp")h.pitch+=x/2;else if(n.key==="ArrowDown")h.pitch-=x/2;else if(n.key==="+"||n.key==="=")h.dist*=.85;else if(n.key==="-"||n.key==="_")h.dist/=.85;else return n.key==="0"?J():void 0;n.preventDefault(),I(),_()},"onKey");r.addEventListener("pointerdown",ct),r.addEventListener("pointermove",ft),r.addEventListener("pointerup",Q),r.addEventListener("pointercancel",Q),r.addEventListener("wheel",ut,{passive:!1}),r.addEventListener("gesturestart",vt),r.addEventListener("gesturechange",ht),r.addEventListener("gestureend",mt),r.addEventListener("dblclick",J),r.addEventListener("keydown",dt);let Z=typeof IntersectionObserver=="function"?new IntersectionObserver(n=>{c=n.some(x=>x.isIntersecting),c&&(w=0,L(),_())},{rootMargin:"120px"}):null;Z?.observe(a);let tt=typeof ResizeObserver=="function"?new ResizeObserver(()=>{s&&(V(),L())}):null;tt?.observe(a);let et=f(n=>{n.preventDefault(),a.dataset.state="still",r.remove()},"onLost");r.addEventListener("webglcontextlost",et);let it=o.base;fetch(st(it+"scene.json")).then(n=>{if(!n.ok)throw new Error(`scene ${n.status}`);return n.json()}).then(async n=>{if(n.base=it,await i.load(n,st),l)return;i.setPrintLights(Dt(n)),i.paving=o.paving|0;let x=n.camera;T=2*Math.atan(x.sensor/2/x.lens/1.5),A=o.orbit.target;let y=nt(x.p,A);b.dist=Math.hypot(y[0],y[1],y[2]),b.yaw=Math.atan2(y[0],y[2]),b.pitch=Math.asin(y[1]/b.dist),Object.assign(d,b),Object.assign(h,b);let P=o.orbit;R.yaw=[b.yaw+N(P.yaw[0]),b.yaw+N(P.yaw[1])],R.pitch=[b.pitch+N(P.pitch[0]),b.pitch+N(P.pitch[1])],R.dist=[P.distance[0],P.distance[1]],s=n,V(),L()}).catch(()=>{l||(r.remove(),a.dataset.state="still")});let pt={destroy(){l=!0,u&&cancelAnimationFrame(u),Z?.disconnect(),tt?.disconnect(),r.removeEventListener("webglcontextlost",et),i.destroy(),r.remove(),delete a.printScene}};return a.printScene={test:{ready:f(()=>!!s&&r.isConnected&&"ready"in r.dataset,"ready"),state:f(()=>({yaw:d.yaw-b.yaw,pitch:d.pitch-b.pitch,dist:d.dist,scale:v,reflections:i.reflections,size:[...i.size],frames:p.length}),"state"),look:f((n,x,y)=>{h.yaw=b.yaw+N(n),h.pitch=b.pitch+N(x),y&&(h.dist=y),I(),_()},"look"),frames:f(()=>[...p],"frames"),renderer:f(()=>i,"renderer"),paving:f(n=>{i.paving=n|0,L()},"paving"),clearFrames:f(()=>{p.length=0},"clearFrames"),draw:L}},pt}f(Yt,"mountPrintScene");export{Yt as mountPrintScene,St as printScenes};
