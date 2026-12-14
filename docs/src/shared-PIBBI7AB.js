import{a as v}from"./shared-AFROVTVC.js";var N=`#version 300 es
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
`,bt=`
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
`,Et=N+`
in vec3 aPos; in vec3 aNrm; in vec2 aUv; in float aMat; in vec3 aEmit;
uniform mat4 uViewProj;
uniform float uMirror;
out vec3 vPos; out vec3 vNrm; out vec2 vUv; flat out int vMat; out vec3 vEmit;
void main() {
  vPos = aPos; vNrm = aNrm; vUv = aUv; vMat = int(aMat + 0.5); vEmit = aEmit;
  vec3 p = aPos; p.y *= uMirror;
  gl_Position = uViewProj * vec4(p, 1.0);
}`,xt=N+K+at+bt+`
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
// The paving of the stills: 600 × 300 mm concrete pavers, stack bond, 4 mm joints, a tint per paver.
vec3 pavers(vec2 b) {
  vec2 g = b / vec2(0.6, 0.3);
  float tint = mix(1.0, 0.9, step(0.5, hash12(floor(g) + 7.0)));
  float joint = max(lines(b.x, 0.6, 0.004), lines(b.y, 0.3, 0.004));
  float n = fbm(b * 4.0);
  vec3 c = vec3(0.16, 0.16, 0.157) * tint;
  c = mix(c, c * 0.6, smoothstep(0.3, 0.7, n) * 0.25);
  return mix(c, c * 0.25, joint);
}
void main() {
  if (uReflectPass == 1 && (vMat <= 1 || vMat == 5 || vPos.y < -0.002)) discard;
  vec3 N = normalize(vNrm);
  vec3 V = normalize(uCam - vPos);
  vec2 b = vec2(vPos.x, -vPos.z);   // Blender's ground coordinates
  vec3 col;
  if (vMat == 6) {
    col = vEmit;
  } else if (vMat <= 1) {
    vec3 L = vMat == 0 ? lm(uLm0, vUv) : lm(uLm1, vUv);
    col = pavers(b) * L;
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
    float wet = smoothstep(0.42, 0.56, pud);
    float joint = max(lines(b.x, 0.6, 0.004), lines(b.y, 0.3, 0.004));
    vec2 suv = gl_FragCoord.xy / uViewport;
    vec2 wob = (vec2(vnoise(b * 9.0), vnoise(b * 9.0 + 5.3)) - 0.5) * 0.004;
    vec3 sharp = texture(uRefl, suv + wob).rgb;
    vec3 soft = texture(uReflBlur, suv + wob * 2.0).rgb;
    float nv = max(dot(N, V), 0.0);
    float F = 0.03 + 0.97 * pow(1.0 - nv, 5.0);
    float k = mix(0.35, 1.0, wet) * (1.0 - joint * 0.85) * (vMat == 5 ? 0.8 : 1.0);
    outc += mix(soft, sharp, wet) * clamp(F * 2.2 + 0.06, 0.0, 1.0) * k;
  }
  frag = vec4(outc, 1.0);
}`,gt=N+`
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
}`,wt=N+K+at+`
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
}`,Rt=N+`
in vec3 aPos; in vec3 aNrm;
uniform mat4 uViewProj;
out vec3 vPos; out vec3 vNrm;
void main() { vPos = aPos; vNrm = aNrm; gl_Position = uViewProj * vec4(aPos, 1.0); }`,yt=N+K+`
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
}`,Tt=N+`
const vec2 P[3] = vec2[3](vec2(-1, -1), vec2(3, -1), vec2(-1, 3));
out vec2 vUv;
void main() { vec2 p = P[gl_VertexID]; vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0, 1); }`,Pt=N+`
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
}`;function it(a,i,e){let t=a.createShader(i);if(a.shaderSource(t,e),a.compileShader(t),!a.getShaderParameter(t,a.COMPILE_STATUS)){let o=a.getShaderInfoLog(t);throw a.deleteShader(t),new Error(`Shader: ${o}`)}return t}v(it,"compile");function X(a,i,e){let t=a.createProgram();if(a.attachShader(t,it(a,a.VERTEX_SHADER,i)),a.attachShader(t,it(a,a.FRAGMENT_SHADER,e)),a.linkProgram(t),!a.getProgramParameter(t,a.LINK_STATUS))throw new Error(`Program: ${a.getProgramInfoLog(t)}`);let o={},r=a.getProgramParameter(t,a.ACTIVE_UNIFORMS);for(let n=0;n<r;n++){let c=a.getActiveUniform(t,n);o[c.name.replace(/\[0\]$/,"")]=a.getUniformLocation(t,c.name)}return{p:t,u:o}}v(X,"program");function G(a,i,e,t,o,r=[0,0,0]){let n=[0,1,2,0,2,3];for(let c of n)a.push(...i[c],...e,...t[c],o,...r)}v(G,"pushQuad");function W(a,i,e,t,o){let[r,n,c]=i,[l,u,h]=e.map(E=>E/2),R=[[[1,0,0],[[r+l,n-u,c+h],[r+l,n-u,c-h],[r+l,n+u,c-h],[r+l,n+u,c+h]]],[[-1,0,0],[[r-l,n-u,c-h],[r-l,n-u,c+h],[r-l,n+u,c+h],[r-l,n+u,c-h]]],[[0,1,0],[[r-l,n+u,c+h],[r+l,n+u,c+h],[r+l,n+u,c-h],[r-l,n+u,c-h]]],[[0,-1,0],[[r-l,n-u,c-h],[r+l,n-u,c-h],[r+l,n-u,c+h],[r-l,n-u,c+h]]],[[0,0,1],[[r-l,n-u,c+h],[r+l,n-u,c+h],[r+l,n+u,c+h],[r-l,n+u,c+h]]],[[0,0,-1],[[r+l,n-u,c-h],[r-l,n-u,c-h],[r-l,n+u,c-h],[r+l,n+u,c-h]]]],d=[[0,0],[1,0],[1,1],[0,1]];for(let[E,m]of R)G(a,m,E,d,t,o)}v(W,"pushBox");function At(a){let i=[],e={ground_near:0,ground_far:1};for(let[o,r]of Object.entries(a.lightmaps))if(r.plane==="ground"){let[n,c]=r.bx,[l,u]=r.by,h=[[n,0,-l],[c,0,-l],[c,0,-u],[n,0,-u]];G(i,h,[0,1,0],[[0,0],[1,0],[1,1],[0,1]],e[o])}else{let[n,c]=r.bx,[l,u]=r.bz,h=-r.by;G(i,[[n,l,h],[c,l,h],[c,u,h],[n,u,h]],[0,0,1],[[0,0],[1,0],[1,1],[0,1]],2)}G(i,[[-130,-.14,4.3],[30,-.14,4.3],[30,-.14,34],[-130,-.14,34]],[0,1,0],[[0,0],[1,0],[1,1],[0,1]],5);for(let o of a.boxes)o.mat==="headlight"?W(i,o.c,o.s,6,[24,24,23.5]):W(i,o.c,o.s,o.mat==="curb"?4:3);for(let o of a.emitters)W(i,o.c,o.s,6,o.radiance);let t=a.posters.map(o=>({corners:o.corners,n:o.n}));return{lit:new Float32Array(i),prints:t,glass:a.glass}}v(At,"buildSceneGeometry");function Lt(a,i){let e=[[0,0],[1,0],[1,1],[0,1]],t=[];for(let o of[0,1,2,0,2,3])t.push(...a[o],...i,...e[o]);return new Float32Array(t)}v(Lt,"quadBuffer");var O=class{static{v(this,"SceneRenderer")}constructor(i){let e=i.getContext("webgl2",{antialias:!0,alpha:!1,depth:!0,stencil:!1,premultipliedAlpha:!1,powerPreference:"high-performance",preserveDrawingBuffer:!1});if(!e)throw new Error("WebGL2 unavailable");this.gl=e,this.canvas=i,this.lit=X(e,Et,xt),this.print=X(e,gt,wt),this.glassProg=X(e,Rt,yt),this.blur=X(e,Tt,Pt),this.blurVao=e.createVertexArray(),this.targets=null,this.size=[0,0],this.reflections=!0,this.black=e.createTexture(),e.bindTexture(e.TEXTURE_2D,this.black),e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,1,1,0,e.RGBA,e.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]))}async load(i,e){let t=this.gl;this.scene=i;let o=At(i);this.litVao=t.createVertexArray(),t.bindVertexArray(this.litVao);let r=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,r),t.bufferData(t.ARRAY_BUFFER,o.lit,t.STATIC_DRAW);let n=48,c=v((m,f,x,p)=>{let g=t.getAttribLocation(m.p,f);g<0||(t.enableVertexAttribArray(g),t.vertexAttribPointer(g,x,t.FLOAT,!1,n,p*4))},"attr");c(this.lit,"aPos",3,0),c(this.lit,"aNrm",3,3),c(this.lit,"aUv",2,6),c(this.lit,"aMat",1,8),c(this.lit,"aEmit",3,9),this.litCount=o.lit.length/12,this.prints=o.prints.map(m=>{let f=t.createVertexArray();t.bindVertexArray(f);let x=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,x),t.bufferData(t.ARRAY_BUFFER,Lt(m.corners,m.n),t.STATIC_DRAW);let p=32;for(let[g,P,L]of[["aPos",3,0],["aNrm",3,3],["aUv",2,6]]){let y=t.getAttribLocation(this.print.p,g);t.enableVertexAttribArray(y),t.vertexAttribPointer(y,P,t.FLOAT,!1,p,L*4)}return{vao:f,n:m.n,corners:m.corners}}),this.glass=o.glass.map(m=>{let f=t.createVertexArray();t.bindVertexArray(f);let x=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,x);let p=[];for(let g of[0,1,2,0,2,3])p.push(...m.corners[g],...m.n);t.bufferData(t.ARRAY_BUFFER,new Float32Array(p),t.STATIC_DRAW);for(let[g,P,L]of[["aPos",3,0],["aNrm",3,3]]){let y=t.getAttribLocation(this.glassProg.p,g);t.enableVertexAttribArray(y),t.vertexAttribPointer(y,P,t.FLOAT,!1,24,L*4)}return{vao:f,name:m.name,corners:m.corners,n:m.n}}),t.bindVertexArray(null);let l=v((m,{mips:f=!0}={})=>{let x=t.createTexture();t.bindTexture(t.TEXTURE_2D,x),t.pixelStorei(t.UNPACK_FLIP_Y_WEBGL,!0),t.texImage2D(t.TEXTURE_2D,0,t.RGB8,t.RGB,t.UNSIGNED_BYTE,m),t.pixelStorei(t.UNPACK_FLIP_Y_WEBGL,!1),f&&t.generateMipmap(t.TEXTURE_2D),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,f?t.LINEAR_MIPMAP_LINEAR:t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE);let p=t.getExtension("EXT_texture_filter_anisotropic");return p&&f&&t.texParameterf(t.TEXTURE_2D,p.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,t.getParameter(p.MAX_TEXTURE_MAX_ANISOTROPY_EXT))),x},"tex"),u=v(async m=>{let f=new Image;return f.decoding="async",f.src=e(i.base+m),await f.decode(),f},"image"),[h,R,d,E]=await Promise.all([u(i.lightmaps.ground_near.file),u(i.lightmaps.ground_far.file),u(i.lightmaps.wall_face.file),u(i.print.mask)]);this.tex={lm0:l(h),lm1:l(R),lm2:l(d),mask:l(E)},this.lightsFrom(i)}lightsFrom(i){let e=[],t=[],o=[],r=v((d,E,m,f,x)=>{e.push(...d,m),t.push(...E,Math.cos(x/2*Math.PI/180)),o.push(...f)},"add");for(let d of i.lights)if(d.name.startsWith("area")&&d.size[0]>2)for(let E=0;E<5;E++){let m=d.p[0]-d.size[0]/2+(E+.5)*(d.size[0]/5);r([m,d.p[1],d.p[2]],d.d,d.power/5,d.color,d.spread)}else r(d.p,d.d,d.power,d.color,d.spread);let n=i.print.film.map(d=>d*i.print.backlight*.6);for(let d of i.posters){let[E,m,f,x]=d.corners;for(let p=0;p<2;p++)for(let g=0;g<3;g++){let P=(p+.5)/2,L=(g+.5)/3,y=[0,1,2].map(M=>E[M]+(m[M]-E[M])*L+(x[M]-E[M])*P+d.n[M]*.02),B=1.185*1.778/6,F=Math.max(...n);r(y,d.n,Math.PI*F*B,n.map(M=>M/F),178)}}this.lights={pos:new Float32Array(e),dir:new Float32Array(t),col:new Float32Array(o),count:e.length/4};let c=[],l=[],u=[];for(let d of i.posters.slice(0,2)){let[E,m,,f]=d.corners,x=[0,1,2].map(y=>(d.corners[0][y]+d.corners[2][y])/2),p=[0,1,2].map(y=>m[y]-E[y]),g=[0,1,2].map(y=>f[y]-E[y]),P=Math.hypot(...p),L=Math.hypot(...g);c.push(...x,0),l.push(...p.map(y=>y/P)),u.push(...g.map(y=>y/L)),this.panelHalf=[P/2,L/2]}let h=.63;this.panel={C:new Float32Array(c),U:new Float32Array(l),V:new Float32Array(u),half:new Float32Array(this.panelHalf||[.6,.9]),rad:new Float32Array(i.print.film.map(d=>d*i.print.backlight*h))};let R=i.emitters.find(d=>d.name==="roofled");this.strip=R?{a:[R.c[0]-R.s[0]/2,R.c[1],R.c[2]],b:[R.c[0]+R.s[0]/2,R.c[1],R.c[2]],L:R.radiance[0]}:null}resize(i,e){let t=this.gl;if(this.size[0]===i&&this.size[1]===e&&this.targets)return;this.size=[i,e],this.canvas.width=i,this.canvas.height=e,this.disposeTargets();let o=v((u,h,R)=>{let d=t.createTexture();t.bindTexture(t.TEXTURE_2D,d),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,u,h,0,t.RGBA,t.UNSIGNED_BYTE,null),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE);let E=t.createFramebuffer();t.bindFramebuffer(t.FRAMEBUFFER,E),t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,d,0);let m=null;return R&&(m=t.createRenderbuffer(),t.bindRenderbuffer(t.RENDERBUFFER,m),t.renderbufferStorage(t.RENDERBUFFER,t.DEPTH_COMPONENT24,u,h),t.framebufferRenderbuffer(t.FRAMEBUFFER,t.DEPTH_ATTACHMENT,t.RENDERBUFFER,m)),t.bindFramebuffer(t.FRAMEBUFFER,null),{t:d,fb:E,rb:m,w:u,h}},"rt"),r=Math.max(2,Math.round(i/2)),n=Math.max(2,Math.round(e/2)),c=Math.max(2,Math.round(i/4)),l=Math.max(2,Math.round(e/4));this.targets={refl:o(r,n,!0),blurA:o(c,l,!1),blurB:o(c,l,!1)}}disposeTargets(){let i=this.gl;if(this.targets){for(let e of Object.values(this.targets))i.deleteTexture(e.t),i.deleteFramebuffer(e.fb),e.rb&&i.deleteRenderbuffer(e.rb);this.targets=null}}litUniforms(i,e,t){let o=this.gl,r=i.u;o.uniformMatrix4fv(r.uViewProj,!1,t?e.mirrorViewProj:e.viewProj),o.uniform1f(r.uMirror,t?-1:1),o.uniform1f(r.uExposure,e.exposure),o.uniform3fv(r.uCam,t?e.mirrorEye:e.eye),o.uniform1i(r.uReflectPass,t?1:0),o.uniform2f(r.uViewport,this.size[0],this.size[1]),o.uniform1f(r.uLmRange,this.scene.lmRange),o.uniform1f(r.uLmGain,.62),this.panel&&(o.uniform4fv(r.uPanelC,this.panel.C),o.uniform3fv(r.uPanelU,this.panel.U),o.uniform3fv(r.uPanelV,this.panel.V),o.uniform2fv(r.uPanelHalf,this.panel.half),o.uniform3fv(r.uPanelRad,this.panel.rad)),o.uniform1f(r.uAmbient,this.scene.world),o.uniform4fv(r.uLightPos,this.lights.pos),o.uniform4fv(r.uLightDir,this.lights.dir),o.uniform3fv(r.uLightCol,this.lights.col),o.uniform1i(r.uLightCount,this.lights.count);let n=v((l,u,h)=>{o.activeTexture(o.TEXTURE0+l),o.bindTexture(o.TEXTURE_2D,h),o.uniform1i(r[u],l)},"bind");n(0,"uLm0",this.tex.lm0),n(1,"uLm1",this.tex.lm1),n(2,"uLm2",this.tex.lm2);let c=!t&&this.reflections;n(3,"uRefl",c?this.targets.refl.t:this.black),n(4,"uReflBlur",c?this.targets.blurB.t:this.black)}printUniforms(i,{reflectPass:e=!1,model:t=Mt,scale:o=1}={}){let r=this.gl,n=this.print.u,c=this.scene;r.uniformMatrix4fv(n.uViewProj,!1,e?i.mirrorViewProj:i.viewProj),r.uniformMatrix4fv(n.uModel,!1,t),r.uniform1f(n.uMirror,e?-1:1),r.uniform1f(n.uExposure,i.exposure),r.uniform3fv(n.uCam,e?i.mirrorEye:i.eye),r.uniform1i(n.uReflectPass,e?1:0),r.uniform3fv(n.uFilm,c.print.film.map(u=>u*c.print.backlight)),r.uniform3fv(n.uSilver,c.print.silver),r.uniform1f(n.uScale,o);let l=this.printLights;r.uniform4fv(n.uSoftC,l.soft.C),r.uniform3fv(n.uSoftU,l.soft.U),r.uniform3fv(n.uSoftV,l.soft.V),r.uniform2fv(n.uSoftHalf,l.soft.half),r.uniform4fv(n.uBandC,l.band.C),r.uniform3fv(n.uBandU,l.band.U),r.uniform3fv(n.uBandV,l.band.V),r.uniform2fv(n.uBandHalf,l.band.half),r.uniform1f(n.uSilverFloor,l.floor),r.activeTexture(r.TEXTURE5),r.bindTexture(r.TEXTURE_2D,this.tex.mask),r.uniform1i(n.uMask,5)}setPrintLights(i){this.printLights=i}render(i){let e=this.gl,[t,o]=this.size,r=Ut(this.scene.world,i.exposure);e.disable(e.CULL_FACE),e.enable(e.DEPTH_TEST),e.depthFunc(e.LEQUAL),this.reflections&&this.mirrorPasses(i,r),e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,t,o),e.enable(e.DEPTH_TEST),e.depthMask(!0),e.clearColor(r,r,r,1),e.clear(e.COLOR_BUFFER_BIT|e.DEPTH_BUFFER_BIT),e.useProgram(this.lit.p),this.litUniforms(this.lit,i,!1),e.bindVertexArray(this.litVao),e.drawArrays(e.TRIANGLES,0,this.litCount),this.drawPrintsAndGlass(i)}mirrorPasses(i,e){let t=this.gl,o=this.targets.refl;t.bindFramebuffer(t.FRAMEBUFFER,o.fb),t.viewport(0,0,o.w,o.h),t.clearColor(e,e,e,1),t.clear(t.COLOR_BUFFER_BIT|t.DEPTH_BUFFER_BIT),t.useProgram(this.lit.p),this.litUniforms(this.lit,i,!0),t.uniform2f(this.lit.u.uViewport,o.w,o.h),t.bindVertexArray(this.litVao),t.drawArrays(t.TRIANGLES,0,this.litCount),t.useProgram(this.print.p),this.printUniforms(i,{reflectPass:!0});for(let c of this.prints)t.bindVertexArray(c.vao),t.drawArrays(t.TRIANGLES,0,6);t.disable(t.DEPTH_TEST),t.useProgram(this.blur.p),t.bindVertexArray(this.blurVao);let r=v((c,l,u,h)=>{t.bindFramebuffer(t.FRAMEBUFFER,l.fb),t.viewport(0,0,l.w,l.h),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,c.t),t.uniform1i(this.blur.u.uSrc,0),t.uniform2f(this.blur.u.uStep,u/c.w,h/c.h),t.drawArrays(t.TRIANGLES,0,3)},"pass"),n=this.targets;r(n.refl,n.blurA,.9,0),r(n.blurA,n.blurB,0,2.4),r(n.blurB,n.blurA,.9,0),r(n.blurA,n.blurB,0,5),t.enable(t.DEPTH_TEST)}drawPrintsAndGlass(i){let e=this.gl;e.useProgram(this.print.p),this.printUniforms(i);for(let r of this.prints)e.bindVertexArray(r.vao),e.drawArrays(e.TRIANGLES,0,6);e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE),e.depthMask(!1);let t=this.glass.find(r=>r.name==="backglass");if(t&&this.prints[0]){let r=t.corners[0][2],n=new Float32Array([1,0,0,0,0,1,0,0,0,0,-1,0,0,0,2*r,1]);this.printUniforms(i,{model:n,scale:.16}),e.bindVertexArray(this.prints[0].vao),e.drawArrays(e.TRIANGLES,0,6)}e.useProgram(this.glassProg.p);let o=this.glassProg.u;e.uniformMatrix4fv(o.uViewProj,!1,i.viewProj),e.uniform1f(o.uExposure,i.exposure),e.uniform3fv(o.uCam,i.eye),e.uniform1f(o.uAmbient,this.scene.world),this.strip&&(e.uniform3fv(o.uStripA,this.strip.a),e.uniform3fv(o.uStripB,this.strip.b),e.uniform1f(o.uStripL,this.strip.L*2.5));for(let r of this.glass)e.bindVertexArray(r.vao),e.drawArrays(e.TRIANGLES,0,6);e.depthMask(!0),e.disable(e.BLEND),e.bindVertexArray(null)}destroy(){let i=this.gl;this.disposeTargets();for(let e of Object.values(this.tex||{}))i.deleteTexture(e);i.deleteTexture(this.black),i.getExtension("WEBGL_lose_context")?.loseContext()}},Mt=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);function Ut(a,i){let e=a*i,t=e<.08?e-6.25*e*e:.04;return e=Math.max(0,e-t),e<=.0031308?e*12.92:1.055*Math.pow(e,1/2.4)-.055}v(Ut,"displayGrey");var _t=v(a=>`assets/print-scene/${a}/`,"base"),St={"offscreen-shelter":{base:_t("offscreen-shelter"),still:"assets/case-study/type3/offscreen-silver-shelter.jpg",label:"The silver OFF SCREEN poster, silver ink on red film, in a backlit bus-shelter panel at night. Drag to look around it; pinch or Ctrl and scroll to come closer.",orbit:{target:[-1.98,1.3,.58],yaw:[-30,22],pitch:[-4,10],distance:[1.5,5.2]}}};var Ft=46e5,H=.4,Nt=18.5,j=.0042,Vt=Math.pow(2,-1.55),It=v(()=>globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches??!1,"prefersReducedMotion"),nt=v(a=>/^(data:|blob:)/.test(a)?a:new URL(a,document.body.dataset.base||new URL("../",location.href).href).href,"resolveUrl"),q=v((a,i,e)=>Math.min(e,Math.max(i,a)),"clamp"),V=v(a=>a*Math.PI/180,"rad"),st=v((a,i)=>[a[0]-i[0],a[1]-i[1],a[2]-i[2]],"sub"),Y=v((a,i)=>[a[1]*i[2]-a[2]*i[1],a[2]*i[0]-a[0]*i[2],a[0]*i[1]-a[1]*i[0]],"cross"),z=v(a=>{let i=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/i,a[1]/i,a[2]/i]},"norm");function Bt(a,i){let e=z(st(i,a)),t=z(Y(e,[0,1,0])),o=Y(t,e);return new Float32Array([t[0],o[0],-e[0],0,t[1],o[1],-e[1],0,t[2],o[2],-e[2],0,-(t[0]*a[0]+t[1]*a[1]+t[2]*a[2]),-(o[0]*a[0]+o[1]*a[1]+o[2]*a[2]),e[0]*a[0]+e[1]*a[1]+e[2]*a[2],1])}v(Bt,"lookAt");function Dt(a,i,e,t){let o=1/Math.tan(a/2),r=1/(e-t);return new Float32Array([o/i,0,0,0,0,o,0,0,0,0,(t+e)*r,-1,0,0,2*t*e*r,0])}v(Dt,"perspective");function Ct(a,i){let e=new Float32Array(16);for(let t=0;t<4;t++)for(let o=0;o<4;o++){let r=0;for(let n=0;n<4;n++)r+=a[n*4+o]*i[t*4+n];e[t*4+o]=r}return e}v(Ct,"multiply");function zt(a){let i=v(r=>{let n=z(r.d),c=z(Y(n,[0,1,0])),l=z(Y(c,n));return{C:[...r.p,r.power/(Math.PI*r.size[0]*r.size[1])],U:c,V:l,half:[r.size[0]/2,r.size[1]/2]}},"rect"),e=Object.fromEntries((a.printLights||[]).map(r=>[r.name,r])),t=i(e.silversoft),o=i(e.silverband);return{soft:t,band:o,floor:t.C[3]*.32}}v(zt,"printLights");function qt(a,i){let e=It(),t=a.querySelector(".ps-still"),o=document.createElement("canvas");o.className="ps-canvas",o.tabIndex=0,o.setAttribute("role","img"),o.setAttribute("aria-label",i.label),a.append(o);let r;try{r=new O(o)}catch{return o.remove(),a.dataset.state="still",{destroy(){}}}let n=null,c=!1,l=!0,u=0,h=1,R=0,d=0,E=[],m={yaw:0,pitch:0,dist:1},f={yaw:0,pitch:0,dist:1},x={yaw:0,pitch:0},p={yaw:0,pitch:0,dist:1},g={yaw:[0,0],pitch:[0,0],dist:[1,1]},P=i.orbit.target,L=V(35),y=v(()=>{let s=Math.cos(m.pitch),b=[P[0]+m.dist*s*Math.sin(m.yaw),P[1]+m.dist*Math.sin(m.pitch),P[2]+m.dist*s*Math.cos(m.yaw)],[w,T]=r.size,A=Dt(L,w/T,.05,200),C=Ct(A,Bt(b,P));return{eye:b,viewProj:C,mirrorViewProj:C,mirrorEye:[b[0],-b[1],b[2]],exposure:Vt}},"cam"),B=v(()=>{let s=a.getBoundingClientRect(),b=Math.min(window.devicePixelRatio||1,2),w=s.width*b,T=s.height*b,A=Math.sqrt(Math.min(1,Ft/Math.max(1,w*T)));w=Math.max(2,Math.round(w*A*h)),T=Math.max(2,Math.round(T*A*h)),r.resize(w,T)},"size"),F=v(()=>{!n||c||(r.render(y()),o.dataset.ready||(o.dataset.ready="",a.dataset.state="live"))},"draw"),M=v(()=>Math.abs(f.yaw-m.yaw)<1e-4&&Math.abs(f.pitch-m.pitch)<1e-4&&Math.abs(f.dist-m.dist)<1e-4&&Math.abs(x.yaw)<1e-5&&Math.abs(x.pitch)<1e-5,"settled"),I=v(()=>{f.yaw=q(f.yaw,g.yaw[0],g.yaw[1]),f.pitch=q(f.pitch,g.pitch[0],g.pitch[1]),f.dist=q(f.dist,g.dist[0],g.dist[1])},"keepIn"),$=v(s=>{if(u=0,c||!l)return;let b=d?Math.min(.05,(s-d)/1e3):1/60;if(d){let A=s-d;E.push(A),E.length>240&&E.shift(),R=A>Nt?R+1:Math.max(0,R-1),A>40&&E.length>3&&h>H?(h=Math.max(H,h*q(Math.sqrt(16.7/A),.5,.9)),R=0,B()):R>12&&(h>H?(h=Math.max(H,h*.85),B()):r.reflections=!1,R=0)}d=s,f.yaw+=x.yaw*b*60,f.pitch+=x.pitch*b*60;let w=Math.pow(.9,b*60);x.yaw*=w,x.pitch*=w,I();let T=1-Math.pow(e?0:.78,b*60);m.yaw+=(f.yaw-m.yaw)*T,m.pitch+=(f.pitch-m.pitch)*T,m.dist+=(f.dist-m.dist)*T,F(),M()?d=0:u=requestAnimationFrame($)},"tick"),_=v(()=>{!u&&l&&n&&(u=requestAnimationFrame($))},"wake"),U=new Map,D=null,S=null,ct=v(s=>{if(!(s.pointerType==="mouse"&&s.button!==0)){if(U.set(s.pointerId,[s.clientX,s.clientY]),o.setPointerCapture?.(s.pointerId),U.size===2){let[b,w]=[...U.values()];D={d:Math.hypot(b[0]-w[0],b[1]-w[1]),dist:f.dist}}S={x:s.clientX,y:s.clientY,t:performance.now()},x.yaw=x.pitch=0,o.dataset.held=""}},"onDown"),lt=v(s=>{if(!U.has(s.pointerId))return;if(U.set(s.pointerId,[s.clientX,s.clientY]),D&&U.size>=2){let[C,ot]=[...U.values()],pt=Math.hypot(C[0]-ot[0],C[1]-ot[1]);f.dist=D.dist*(D.d/Math.max(1,pt)),I(),_();return}if(!S)return;let b=s.clientX-S.x,w=s.clientY-S.y,T=performance.now();f.yaw-=b*j,f.pitch+=w*j*(s.pointerType==="touch"?0:.6);let A=Math.max(8,T-S.t);x.yaw=e?0:-b*j*(16/A)*.5,x.pitch=e||s.pointerType==="touch"?0:w*j*.6*(16/A)*.5,S={x:s.clientX,y:s.clientY,t:T},I(),_()},"onMove"),Q=v(s=>{U.delete(s.pointerId),U.size<2&&(D=null),U.size||((!S||performance.now()-S.t>80)&&(x.yaw=x.pitch=0),S=null,delete o.dataset.held,_())},"onUp"),J=v(()=>{f.yaw=p.yaw,f.pitch=p.pitch,f.dist=p.dist,x.yaw=x.pitch=0,_()},"home0"),ft=v(s=>{(s.ctrlKey||s.metaKey)&&(s.preventDefault(),f.dist*=Math.exp(s.deltaY*.01),I(),_())},"onWheel"),k=null,ut=v(s=>{s.preventDefault(),k={dist:f.dist}},"onGestureStart"),vt=v(s=>{k&&(s.preventDefault(),f.dist=k.dist/Math.max(.2,s.scale),I(),_())},"onGestureChange"),ht=v(()=>{k=null},"onGestureEnd"),mt=v(s=>{if(s.metaKey||s.ctrlKey||s.altKey)return;let b=V(4);if(s.key==="ArrowLeft")f.yaw+=b;else if(s.key==="ArrowRight")f.yaw-=b;else if(s.key==="ArrowUp")f.pitch+=b/2;else if(s.key==="ArrowDown")f.pitch-=b/2;else if(s.key==="+"||s.key==="=")f.dist*=.85;else if(s.key==="-"||s.key==="_")f.dist/=.85;else return s.key==="0"?J():void 0;s.preventDefault(),I(),_()},"onKey");o.addEventListener("pointerdown",ct),o.addEventListener("pointermove",lt),o.addEventListener("pointerup",Q),o.addEventListener("pointercancel",Q),o.addEventListener("wheel",ft,{passive:!1}),o.addEventListener("gesturestart",ut),o.addEventListener("gesturechange",vt),o.addEventListener("gestureend",ht),o.addEventListener("dblclick",J),o.addEventListener("keydown",mt);let Z=typeof IntersectionObserver=="function"?new IntersectionObserver(s=>{l=s.some(b=>b.isIntersecting),l&&(d=0,F(),_())},{rootMargin:"120px"}):null;Z?.observe(a);let tt=typeof ResizeObserver=="function"?new ResizeObserver(()=>{n&&(B(),F())}):null;tt?.observe(a);let et=v(s=>{s.preventDefault(),a.dataset.state="still",o.remove()},"onLost");o.addEventListener("webglcontextlost",et);let rt=i.base;fetch(nt(rt+"scene.json")).then(s=>{if(!s.ok)throw new Error(`scene ${s.status}`);return s.json()}).then(async s=>{if(s.base=rt,await r.load(s,nt),c)return;r.setPrintLights(zt(s));let b=s.camera;L=2*Math.atan(b.sensor/2/b.lens/1.5),P=i.orbit.target;let w=st(b.p,P);p.dist=Math.hypot(w[0],w[1],w[2]),p.yaw=Math.atan2(w[0],w[2]),p.pitch=Math.asin(w[1]/p.dist),Object.assign(m,p),Object.assign(f,p);let T=i.orbit;g.yaw=[p.yaw+V(T.yaw[0]),p.yaw+V(T.yaw[1])],g.pitch=[p.pitch+V(T.pitch[0]),p.pitch+V(T.pitch[1])],g.dist=[T.distance[0],T.distance[1]],n=s,B(),F()}).catch(()=>{c||(o.remove(),a.dataset.state="still")});let dt={destroy(){c=!0,u&&cancelAnimationFrame(u),Z?.disconnect(),tt?.disconnect(),o.removeEventListener("webglcontextlost",et),r.destroy(),o.remove(),delete a.printScene}};return a.printScene={test:{ready:v(()=>!!n&&o.isConnected&&"ready"in o.dataset,"ready"),state:v(()=>({yaw:m.yaw-p.yaw,pitch:m.pitch-p.pitch,dist:m.dist,scale:h,reflections:r.reflections,size:[...r.size],frames:E.length}),"state"),look:v((s,b,w)=>{f.yaw=p.yaw+V(s),f.pitch=p.pitch+V(b),w&&(f.dist=w),I(),_()},"look"),frames:v(()=>[...E],"frames"),renderer:v(()=>r,"renderer"),clearFrames:v(()=>{E.length=0},"clearFrames"),draw:F}},dt}v(qt,"mountPrintScene");export{qt as mountPrintScene,St as printScenes};
