// GLSL ES 3.00 for the hanging print scenes (src/print-hang-renderer.js).
// One surface program shades every material: the printed card and banner,
// bare card edge, metal (eyelets, the clip), powder-coated steel (the pole
// and its hardware), braided cord, woven strap and plain fabric. Everything
// that varies across a surface is attached to its own coordinates, never to
// the screen, so nothing crawls when a badge swings.

import { KEY_RAYS } from "./print-paper-model.js"

const common = `#version 300 es
precision highp float;
precision highp int;
`

const color = `
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
vec3 toSRGB(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
// Highlights roll off instead of clipping; a lit white card at rest stays
// exactly the artwork's white.
vec3 shoulder(vec3 c) { vec3 knee = vec3(0.94); return mix(c, knee + 0.06 * tanh((c - knee) / 0.06), step(knee, c)); }
const float PI = 3.14159265;
`

export const surfaceVertex = `${common}
in vec3 aPosition;
in vec3 aNormal;
in vec2 aUV;
uniform mat4 uViewProjection, uModel;
uniform mat3 uNormalMatrix;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vLocal;
out vec3 vLocalNormal;
out vec2 vUV;
void main() {
  vec4 world = uModel * vec4(aPosition, 1.0);
  vWorld = world.xyz;
  vLocal = aPosition;
  vLocalNormal = aNormal;
  vNormal = uNormalMatrix * aNormal;
  vUV = aUV;
  gl_Position = uViewProjection * world;
}`

// Materials (uMaterial):
// 0 printed card or fabric (uArt, in card uv), 1 bare card edge, 2 metal,
// 3 powder coat, 4 braided cord, 5 woven strap, 6 plain fabric (pockets).
export const surfaceFragment = `${common}
in vec3 vWorld;
in vec3 vNormal;
in vec3 vLocal;
in vec3 vLocalNormal;
in vec2 vUV;
out vec4 outColor;
uniform int uMaterial;
uniform vec3 uBase;
uniform float uRough, uMetal, uSheen;
uniform sampler2D uArt, uFibre;
uniform float uArtOn, uFlipU, uFibreScale, uGrain, uArtLod, uInkBlack;
uniform vec2 uSize;          // the printed piece in mm (uv 0..1 across it)
uniform vec3 uEye, uLight;
uniform float uKey, uAmbient, uExposure;
uniform vec4 uHoles;         // two holes through a card, local mm (x, y) each
uniform float uHoleRadius;   // 0: none
uniform vec4 uRingShade;     // the flanges round those holes: (outer radius, strength, offset x, offset y)
uniform vec4 uContact;       // a part lying on this face: local mm x0, x1, y0, y1
uniform float uContactShade;
uniform vec4 uSeams;         // fabric: pocket seams (y, mm from the bottom edge) and hems (x from each side)
uniform float uStitch;       // 0: no stitching drawn
uniform float uHex;          // powder coat: a hex socket on a bolt head (radius, mm in uv)
${color}

// Analytic studio: a dark floor, a light ceiling, the pale room behind the
// camera, the page behind the objects, a softbox where the key light is and
// a narrow strip on the right. The softbox is small enough that a flat face
// turned to the camera reflects the room, not the box: only curves and
// edges catch it, as on a real clip or pole. rough widens what a blurred
// reflection takes in.
// The softbox's reflection is up and to the left of the key light's centre:
// it is a large box whose middle lights the scene from near the camera while
// its far edge is what a turned metal edge reflects.
const vec3 SOFTBOX = vec3(-0.5, 0.62, 0.6);
vec3 studio(vec3 r, float rough) {
  vec3 c = mix(vec3(0.06, 0.06, 0.065), vec3(0.6, 0.6, 0.62), smoothstep(-0.6, 0.85, r.y));
  c = mix(c, vec3(0.78, 0.78, 0.79), smoothstep(0.3, 0.95, r.z) * 0.85);
  c = mix(c, vec3(0.66, 0.65, 0.63), (1.0 - smoothstep(-0.7, -0.1, r.z)) * 0.5);
  float spread = 0.05 + rough * 0.55;
  float key = smoothstep(cos(0.3 + spread), cos(0.16 + spread * 0.25), dot(r, normalize(SOFTBOX)));
  c += vec3(5.0, 4.96, 4.84) * key / (1.0 + 6.0 * spread * spread);
  vec3 stripDir = normalize(vec3(0.9, 0.05, 0.42));
  float strip = smoothstep(cos(0.16 + spread), cos(0.06 + spread * 0.25), dot(normalize(vec3(r.x, r.y * 0.35, r.z)), stripDir));
  c += vec3(1.6) * strip / (1.0 + 4.0 * spread * spread);
  return c;
}

float ggx(float nh, float a2) { float d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
float smithVis(float nl, float nv, float a2) {
  return 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2) + 1e-4);
}

// The tangent frame from screen derivatives (no tangents in the mesh).
mat3 frame(vec3 n, vec3 p, vec2 uv) {
  vec3 dp1 = dFdx(p), dp2 = dFdy(p);
  vec2 duv1 = dFdx(uv), duv2 = dFdy(uv);
  vec3 dp2perp = cross(dp2, n), dp1perp = cross(n, dp1);
  vec3 t = dp2perp * duv1.x + dp1perp * duv2.x;
  vec3 b = dp2perp * duv1.y + dp1perp * duv2.y;
  float s = inversesqrt(max(max(dot(t, t), dot(b, b)), 1e-20));
  return mat3(t * s, b * s, n);
}

// A periodic relief fades to flat as its period nears a pixel, so weaves
// never shimmer at a distance; the lost detail turns into roughness.
float detailFade(vec2 coord, float period) {
  vec2 w = fwidth(coord) / period;
  return 1.0 - smoothstep(0.25, 0.6, max(w.x, w.y));
}

vec3 light(vec3 albedo, vec3 n, vec3 v, float rough, float metal, float spec, float occlusion) {
  vec3 l = uLight;
  float nl = max(dot(n, l), 0.0), nv = max(dot(n, v), 1e-3);
  float hemi = 0.72 + 0.18 * n.y + 0.1 * n.z;
  vec3 diffuse = albedo * (uAmbient * hemi * occlusion + uKey * nl) * (1.0 - metal);
  float a = max(rough * rough, 0.002), a2 = a * a;
  vec3 h = normalize(l + v);
  vec3 f0 = mix(vec3(0.04), albedo, metal);
  vec3 fresnel = f0 + (1.0 - f0) * pow(1.0 - max(dot(h, v), 0.0), 5.0);
  // The key's own highlight is a sheen on paper, cloth and paint; on metal
  // the softbox is seen in the reflection instead (studio()).
  vec3 key = ggx(max(dot(n, h), 0.0), a2) * smithVis(nl, nv, a2) * fresnel * nl * uKey * spec * (1.0 - metal);
  vec3 r = reflect(-v, n);
  vec3 fr = f0 + (max(vec3(1.0 - rough), f0) - f0) * pow(1.0 - nv, 5.0);
  // Metal is its reflection; a dielectric shows the room only faintly.
  vec3 env = studio(r, rough) * fr * occlusion * spec * mix(0.35, 1.0, metal);
  return diffuse + min(key, vec3(3.0)) + env;
}

// Kajiya-Kay: fibres along t catch light in a band across them.
float fibreSheen(vec3 t, vec3 v, float power) {
  vec3 h = normalize(uLight + v);
  float th = dot(t, h);
  return pow(sqrt(max(1.0 - th * th, 0.0)), power);
}

void main() {
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(uEye - vWorld);
  vec3 c;
  if (uMaterial == 1) {
    if (uHoleRadius > 0.0 && min(distance(vLocal.xy, uHoles.xy), distance(vLocal.xy, uHoles.zw)) < uHoleRadius) discard;
    c = light(uBase, n, v, uRough, 0.0, uSheen, 1.0);
  } else if (uMaterial == 0) {
    // Holes punched for the eyelets: nothing of the card inside them.
    if (uHoleRadius > 0.0) {
      vec2 q = vLocal.xy;
      if (min(distance(q, uHoles.xy), distance(q, uHoles.zw)) < uHoleRadius) discard;
    }
    vec3 albedo = uBase;
    float ink = 0.0;
    if (uArtOn > 0.5) {
      vec2 uv = vec2(uFlipU > 0.5 ? 1.0 - vUV.x : vUV.x, vUV.y);
      vec3 art = texture(uArt, vec2(uv.x, 1.0 - uv.y), uArtLod).rgb;
      ink = clamp(1.0 - dot(art, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
      albedo = (uInkBlack + (1.0 - uInkBlack) * toLinear(art)) * uBase;
    }
    // The sheet's fibre, in millimetres, as on the book's pages.
    vec2 mm = vUV * uSize;
    vec4 fibre = texture(uFibre, mm / uFibreScale);
    vec3 fn = fibre.rgb * 2.0 - 1.0;
    float g = uGrain * (1.0 - 0.6 * ink);
    vec3 np = normalize(frame(n, vWorld, mm) * normalize(vec3(fn.xy * g * 0.9, 1.0)));
    if (dot(np, n) < 0.2) np = n;
    albedo *= 1.0 + (fibre.a - 0.5) * uGrain * 0.06;
    // Parts lying on the card shade it a little: the flanges of the eyelets
    // and the clip's jaw. The controller passes their outlines already moved
    // away from the light, in the card's own millimetres.
    float occlusion = 1.0;
    if (uRingShade.x > 0.0) {
      vec2 q = vLocal.xy - uRingShade.zw;
      float d = max(min(distance(q, uHoles.xy), distance(q, uHoles.zw)) - uRingShade.x, 0.0);
      occlusion *= 1.0 - uRingShade.y * (1.0 - smoothstep(0.0, 1.8, d));
    }
    if (uContactShade > 0.0) {
      vec2 q = vLocal.xy;
      vec2 outside = max(max(uContact.xz - q, q - uContact.yw), 0.0);
      occlusion *= 1.0 - uContactShade * (1.0 - smoothstep(0.0, 2.4, length(outside)));
    }
    float rough = uRough - 0.08 * ink;
    c = light(albedo, np, v, rough, 0.0, uSheen, occlusion);
  } else if (uMaterial == 2) {
    // Inside an eyelet's barrel the metal sees little of the room.
    float occlusion = 1.0;
    if (uHoleRadius > 0.0) {
      vec2 q = vLocal.xy - (distance(vLocal.xy, uHoles.xy) < distance(vLocal.xy, uHoles.zw) ? uHoles.xy : uHoles.zw);
      float inward = -dot(normalize(vLocalNormal.xy + 1e-5), normalize(q + 1e-5)) * length(vLocalNormal.xy);
      occlusion = mix(1.0, 0.28, smoothstep(0.2, 0.8, inward) * (1.0 - smoothstep(uHoleRadius, uHoleRadius + 1.2, length(q))));
    }
    c = light(uBase, n, v, uRough, 1.0, 1.0, occlusion);
  } else if (uMaterial == 3) {
    vec3 albedo = uBase;
    // A hex socket in a bolt head: a dark recess in its cap (the bolt's own
    // millimetres, its axis along z).
    if (uHex > 0.0 && vLocal.z > 4.6) {
      vec2 q = abs(vLocal.xy);
      float hex = max(q.x * 0.866 + q.y * 0.5, q.y);
      float edge = fwidth(hex);
      float socket = 1.0 - smoothstep(uHex - edge, uHex + edge, hex);
      albedo = mix(albedo, albedo * 0.15, socket);
    }
    c = light(albedo, n, v, uRough, 0.0, 1.0, 1.0);
  } else if (uMaterial == 4) {
    // Braided cord: two crossing sets of strands, a chevron of bumps along
    // it. u is millimetres along, v turns around.
    float around = vUV.y * uSize.x;
    vec2 q = vec2(vUV.x, around);
    float pitch = 1.9;
    float fade = detailFade(q, pitch);
    float s1 = (vUV.x + around) / pitch, s2 = (vUV.x - around) / pitch;
    vec2 grad = vec2(
      cos(6.2832 * s1) + cos(6.2832 * s2),
      cos(6.2832 * s1) - cos(6.2832 * s2)) * 0.32 * fade;
    mat3 tbn = frame(n, vWorld, q);
    vec3 np = normalize(tbn * normalize(vec3(-grad, 1.0)));
    vec3 t = normalize(tbn[0]);
    vec3 base = light(uBase, np, v, uRough, 0.0, 0.7, 1.0);
    float band = 0.5 + 0.5 * sin(6.2832 * s1) * sin(6.2832 * s2) * fade;
    c = base + vec3(uSheen) * fibreSheen(t, v, 22.0) * (0.55 + 0.45 * band) * uKey * max(dot(np, uLight) + 0.35, 0.0);
  } else if (uMaterial == 5) {
    // Woven strap: rows of small raised cells, the yarn running along it.
    vec2 q = vUV;
    vec2 cell = vec2(1.25, 0.95);
    float fade = detailFade(q, 0.95);
    vec2 f = q / cell;
    f.y += 0.5 * floor(f.x);
    vec2 s = sin(6.2832 * f);
    vec2 grad = vec2(cos(6.2832 * f.x) * abs(s.y), cos(6.2832 * f.y) * abs(s.x)) * 0.42 * fade;
    mat3 tbn = frame(n, vWorld, q);
    vec3 np = normalize(tbn * normalize(vec3(-grad, 1.0)));
    vec3 t = normalize(tbn[0]);
    float pit = 1.0 - 0.18 * fade * (1.0 - abs(s.x * s.y));
    c = light(uBase * pit, np, v, uRough, 0.0, 0.6, 1.0) + vec3(uSheen) * fibreSheen(t, v, 14.0) * uKey * max(dot(np, uLight) + 0.3, 0.0) * pit;
  } else {
    // Plain fabric: the pockets, and the banner's own cloth (with its art).
    vec3 albedo = uBase;
    vec2 mm = vUV * uSize;
    float ink = 0.0;
    if (uArtOn > 0.5) {
      vec3 art = texture(uArt, vec2(vUV.x, 1.0 - vUV.y), uArtLod).rgb;
      ink = clamp(1.0 - dot(art, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
      albedo = (uInkBlack + (1.0 - uInkBlack) * toLinear(art)) * uBase;
      // From behind, the dye shows through the knit, mirrored and paler.
      if (!gl_FrontFacing) { albedo = mix(uBase, albedo, 0.72); ink *= 0.72; }
    }
    // A fine knit: visible only up close.
    float fade = detailFade(mm, 0.55);
    vec2 k = sin(6.2832 * mm / 0.55);
    vec2 grad = vec2(cos(6.2832 * mm.x / 0.55) * k.y, cos(6.2832 * mm.y / 0.55) * k.x) * 0.25 * fade;
    vec3 np = normalize(frame(n, vWorld, mm) * normalize(vec3(-grad, 1.0)));
    // Stitching: dashed rows along the hems and the pocket seams.
    if (uStitch > 0.0) {
      float dash = step(0.38, fract(mm.x / 3.4));
      float dashY = step(0.38, fract(mm.y / 3.4));
      float lineW = 0.32;
      float seam = 0.0;
      for (int i = 0; i < 2; i++) {
        float y = i == 0 ? uSeams.x : uSeams.y;
        if (y > 0.0) seam = max(seam, (1.0 - smoothstep(lineW, lineW + fwidth(mm.y) * 1.2, abs(mm.y - y))) * dash);
      }
      for (int i = 0; i < 2; i++) {
        float x = i == 0 ? uSeams.z : uSize.x - uSeams.w;
        if (uSeams.z > 0.0) seam = max(seam, (1.0 - smoothstep(lineW, lineW + fwidth(mm.x) * 1.2, abs(mm.x - x))) * dashY);
      }
      seam *= detailFade(mm, 1.4);
      float thread = dot(albedo, vec3(0.2126, 0.7152, 0.0722)) > 0.2 ? 0.72 : 3.2;
      albedo = mix(albedo, albedo * thread + vec3(0.004), seam * 0.85);
      np = normalize(mix(np, n, seam));
    }
    c = light(albedo, np, v, uRough - 0.06 * ink, 0.0, uSheen, 1.0);
  }
  outColor = vec4(toSRGB(shoulder(c * uExposure)), 1.0);
}`

// The wall (the page) behind the badges: only their shadow is drawn, so the
// site's own background shows through. As the book's (print-paper-shaders.js):
// everything that hangs there is laid down on the wall along every ray of a light
// of a certain size (lightRays), so its shadow has its own shape, softer the
// further it hangs from the wall. The mask holds the share of the key light kept
// from each place (R) and how high what keeps it hangs (G, as a share of R). The
// room's light is left out: so far off the wall what is missing of it is a faint
// grey all over, and the stage's edge would cut it to a frame.
export const wallVertex = `${common}
in vec3 aPosition;
in vec3 aNormal;
in vec2 aUV;
uniform mat4 uViewProjection;
uniform float uWall;
out vec3 vWorld;
void main() {
  vWorld = vec3(aPosition.xy, uWall);
  gl_Position = uViewProjection * vec4(vWorld, 1.0);
}`

export const wallFragment = `${common}
in vec3 vWorld;
out vec4 outColor;
uniform sampler2D uMask;
uniform vec2 uMaskMin, uMaskSize;
uniform float uMaskCells, uMaskSoft, uKeyShare;
${color}
// The mask, or a coarser copy of it, between its texels as one smooth curve (a
// cubic B-spline in four reads).
float maskCurve(vec2 at, float level) {
  float cells = uMaskCells / exp2(level);
  vec2 st = at * cells - 0.5, i = floor(st), f = st - i, g = 1.0 - f;
  vec2 w0 = g * g * g / 6.0, w1 = (4.0 + f * f * (3.0 * f - 6.0)) / 6.0, w3 = f * f * f / 6.0;
  vec2 a = w0 + w1, b = 1.0 - a, p0 = (i - 0.5 + w1 / a) / cells, p1 = (i + 1.5 + w3 / b) / cells;
  return a.y * (a.x * textureLod(uMask, p0, level).r + b.x * textureLod(uMask, vec2(p1.x, p0.y), level).r)
       + b.y * (a.x * textureLod(uMask, vec2(p0.x, p1.y), level).r + b.x * textureLod(uMask, p1, level).r);
}
void main() {
  vec2 at = (vWorld.xy - uMaskMin) / uMaskSize;
  outColor = vec4(0.0);
  if (at.x <= 0.0 || at.y <= 0.0 || at.x >= 1.0 || at.y >= 1.0) return;
  vec2 near = textureLod(uMask, at, 5.0).rg;
  if (near.r <= 0.0) return;
  // The rays lie apart by a part of the soft edge they make: the mask is read as
  // much coarser as makes them one.
  float level = clamp(log2(max(near.g / near.r * uMaskSoft, 1.0)), 0.0, 4.0), low = min(floor(level), 3.0);
  float key = mix(maskCurve(at, low), maskCurve(at, low + 1.0), level - low);
  // Half a level to and fro, so that no rings show where a level ends.
  outColor = vec4(vec3(0.0), 1.0 - toSRGB(vec3(1.0 - key * uKeyShare)).g + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0);
}`

// One caster along one ray (an instance each), its share added to what it covers
// and never twice: rays are drawn nearer and nearer, and each caster nearer than
// the last (uDepth), so that a caster lying over itself fails the depth test.
export const maskVertex = `${common}
in vec3 aPosition;
uniform mat4 uModel;
uniform vec2 uRays[${KEY_RAYS}], uMaskMin, uMaskSize, uDepth;
uniform float uWall, uMaskCells, uMaskZ;
out float vHigh;
void main() {
  vec3 p = (uModel * vec4(aPosition, 1.0)).xyz;
  float high = max(p.z - uWall, 0.0), i = float(gl_InstanceID);
  vec2 q = p.xy + uRays[gl_InstanceID] * high, shake = fract(vec2(i) * vec2(1.7320508, 2.6457513)) - 0.5;
  vHigh = high / uMaskZ - fract(i * 2.2360680 + 0.5);
  gl_Position = vec4(((q - uMaskMin) / uMaskSize + shake / uMaskCells) * 2.0 - 1.0, uDepth.x - uDepth.y * i, 1.0);
}`

export const maskFragment = `${common}
in float vHigh;
out vec4 outColor;
void main() { outColor = vec4(1.0, vHigh > 0.0 ? 1.0 : 0.0, 0.0, 0.0) * ${(1 / KEY_RAYS).toFixed(8)}; }`
