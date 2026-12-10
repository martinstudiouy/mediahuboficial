/**
 * Shaders GLSL ES 3.0 de los loops cinematográficos.
 *
 * Regla de oro para que el loop no tenga corte: el tiempo solo entra como
 * ángulo TH = 2π·fase. El ruido se muestrea en 4D sobre un círculo
 * (x, y, r·cos TH, r·sin TH) y los movimientos usan senos/cosenos de TH por
 * una cantidad entera de vueltas (`cyc`). Así fase 0 y fase 1 dan el mismo cuadro.
 */

import type { CineStyle } from "./cine";

export const VERTEX = /* glsl */ `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const PRELUDE = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uPhase;
uniform float uSpeed;
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform float uSeed;
uniform float uP[8];
uniform vec3 uCam;
out vec4 fragColor;
#define TAU 6.28318530718
float TH; vec2 CS; float ASP; float PX; float SEEDH; vec2 SEEDV;

// Ruido simplex 4D: Ian McEwan, Stefan Gustavson (Ashima Arts), licencia MIT.
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
float mod289(float x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
float permute(float x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float taylorInvSqrt(float r) { return 1.79284291400159 - 0.85373472095314 * r; }
vec4 grad4(float j, vec4 ip) {
  const vec4 ones = vec4(1.0, 1.0, 1.0, -1.0);
  vec4 p, s;
  p.xyz = floor(fract(vec3(j) * ip.xyz) * 7.0) * ip.z - 1.0;
  p.w = 1.5 - dot(abs(p.xyz), ones.xyz);
  s = vec4(lessThan(p, vec4(0.0)));
  p.xyz = p.xyz + (s.xyz * 2.0 - 1.0) * s.www;
  return p;
}
float snoise(vec4 v) {
  const vec4 C = vec4(0.138196601125011, 0.276393202250021, 0.414589803375032, -0.447213595499958);
  vec4 i = floor(v + dot(v, vec4(0.309016994374947451)));
  vec4 x0 = v - i + dot(i, C.xxxx);
  vec4 i0;
  vec3 isX = step(x0.yzw, x0.xxx);
  vec3 isYZ = step(x0.zww, x0.yyz);
  i0.x = isX.x + isX.y + isX.z;
  i0.yzw = 1.0 - isX;
  i0.y += isYZ.x + isYZ.y;
  i0.zw += 1.0 - isYZ.xy;
  i0.z += isYZ.z;
  i0.w += 1.0 - isYZ.z;
  vec4 i3 = clamp(i0, 0.0, 1.0);
  vec4 i2 = clamp(i0 - 1.0, 0.0, 1.0);
  vec4 i1 = clamp(i0 - 2.0, 0.0, 1.0);
  vec4 x1 = x0 - i1 + C.xxxx;
  vec4 x2 = x0 - i2 + C.yyyy;
  vec4 x3 = x0 - i3 + C.zzzz;
  vec4 x4 = x0 + C.wwww;
  i = mod289(i);
  float j0 = permute(permute(permute(permute(i.w) + i.z) + i.y) + i.x);
  vec4 j1 = permute(permute(permute(permute(
      i.w + vec4(i1.w, i2.w, i3.w, 1.0)) + i.z + vec4(i1.z, i2.z, i3.z, 1.0))
      + i.y + vec4(i1.y, i2.y, i3.y, 1.0)) + i.x + vec4(i1.x, i2.x, i3.x, 1.0));
  vec4 ip = vec4(1.0 / 294.0, 1.0 / 49.0, 1.0 / 7.0, 0.0);
  vec4 p0 = grad4(j0, ip);
  vec4 p1 = grad4(j1.x, ip);
  vec4 p2 = grad4(j1.y, ip);
  vec4 p3 = grad4(j1.z, ip);
  vec4 p4 = grad4(j1.w, ip);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  p4 *= taylorInvSqrt(dot(p4, p4));
  vec3 m0 = max(0.6 - vec3(dot(x0, x0), dot(x1, x1), dot(x2, x2)), 0.0);
  vec2 m1 = max(0.6 - vec2(dot(x3, x3), dot(x4, x4)), 0.0);
  m0 = m0 * m0; m1 = m1 * m1;
  return 49.0 * (dot(m0 * m0, vec3(dot(p0, x0), dot(p1, x1), dot(p2, x2))) + dot(m1 * m1, vec2(dot(p3, x3), dot(p4, x4))));
}

/** Ruido que vuelve a su valor inicial al completar el ciclo. r = cuánto cambia por ciclo. */
float ln(vec2 p, float r) { return snoise(vec4(p + SEEDV, r * CS.x, r * CS.y)); }
float fbm(vec2 p, float r, int oct) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i >= oct) break;
    s += a * ln(p, r);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    r *= 1.4;
    a *= 0.5;
  }
  return s;
}
float h11(float n) { return fract(sin(n * 91.3458 + SEEDH * 7.31) * 47453.5453); }
vec2 h22(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))) + SEEDH * 3.7;
  return fract(sin(p) * 43758.5453);
}
/** Vueltas enteras por ciclo según la velocidad: garantiza el loop perfecto. */
float cyc(float b) { return max(1.0, floor(b * uSpeed + 0.5)); }
vec3 pal(float t) { t = clamp(t, 0.0, 1.0); return t < 0.5 ? mix(uC0, uC1, t * 2.0) : mix(uC1, uC2, t * 2.0 - 1.0); }
mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec4 resolve(vec4 acc) {
  vec3 col = acc.rgb / max(acc.a, 1e-4);
  col = mix(col, vec3(1.0), clamp(acc.a - 1.0, 0.0, 1.0) * 0.25);
  return vec4(col, clamp(acc.a, 0.0, 1.0));
}
`;

const MAIN = /* glsl */ `
void main() {
  TH = TAU * uPhase;
  CS = vec2(cos(TH), sin(TH));
  ASP = uRes.x / uRes.y;
  PX = 1.0 / uRes.y;
  SEEDH = fract(uSeed * 0.6180339) * 10.0;
  SEEDV = vec2(SEEDH * 9.7, SEEDH * 6.1);
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = (uv - 0.5) * vec2(ASP, 1.0);
  // Cámara virtual: zoom que respira, inclinación y paneo, todos periódicos.
  float z = 1.0 + uCam.y * 0.14 * (0.5 - 0.5 * cos(TH));
  p = rot2(uCam.z * 0.06 * sin(TH)) * p / z;
  p += uCam.x * 0.09 * vec2(sin(TH), 0.35 * sin(2.0 * TH));
  uv = p / vec2(ASP, 1.0) + 0.5;
  fragColor = clamp(style(p, uv), 0.0, 1.0);
}`;

const STYLES: Record<CineStyle, string> = {
  rays: /* glsl */ `
vec4 style(vec2 p, vec2 uv) {
  vec2 o = (vec2(uP[0], uP[1]) - 0.5) * vec2(ASP, 1.0);
  vec2 d = p - o;
  float r = length(d);
  vec2 dir = rot2(uP[6] * 0.18 * sin(TH * cyc(1.0))) * (d / max(r, 1e-4));
  float k = uP[2] * 0.12;
  float n1 = ln(dir * k, 0.55 * uSpeed) * 0.5 + 0.5;
  float n2 = ln(dir * k * 2.3 + 4.0, 0.8 * uSpeed) * 0.5 + 0.5;
  float beams = pow(clamp(n1 * 0.7 + n2 * 0.3, 0.0, 1.0), mix(7.0, 1.6, uP[3]));
  float fall = exp(-r * 1.1);
  float dust = fbm(p * 3.0, 0.7 * uSpeed, 3) * 0.5 + 0.5;
  float haze = uP[5] * 0.45 * exp(-r * 1.8) * (0.6 + 0.4 * dust);
  float a = beams * fall * uP[4] * (0.75 + 0.5 * dust) + haze;
  vec3 col = mix(uC1, uC0, clamp(fall * 1.2, 0.0, 1.0));
  col = mix(col, uC2, clamp(beams * 0.6, 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,

  flares: /* glsl */ `
vec4 style(vec2 p, vec2 uv) {
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float ba = TAU * h11(fi + 1.0);
    vec2 base = vec2(cos(ba), sin(ba)) * vec2(ASP * 0.55, 0.55);
    float ph = TAU * h11(fi + 3.0);
    vec2 c = base + uP[6] * 0.22 * vec2(cos(TH * cyc(1.0) + ph), sin(TH * cyc(1.0) + ph * 1.7));
    float rr = uP[5] * 0.6;
    vec2 dd = p - c;
    float n = ln(p * 1.2 + fi * 3.0, 0.5 * uSpeed) * 0.5 + 0.5;
    float leak = exp(-dot(dd, dd) / (rr * rr)) * (0.6 + 0.6 * n) * uP[4];
    vec3 col = i == 0 ? uC0 : (i == 1 ? uC1 : uC2);
    acc += vec4(col * leak, leak * 0.85);
  }
  vec2 src = (vec2(uP[0], uP[1]) - 0.5) * vec2(ASP, 1.0) + 0.03 * vec2(cos(TH * cyc(1.0)), sin(TH * cyc(1.0)));
  float ds = length(p - src);
  float core = exp(-ds * 14.0) * 1.2 + exp(-ds * 4.0) * 0.3;
  float streak = exp(-abs(p.y - src.y) * 90.0) * exp(-abs(p.x - src.x) * 1.6) * uP[3];
  float ghosts = 0.0;
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    vec2 g = -src * (0.3 + fk * 0.38);
    float gs = 0.03 + 0.035 * fk;
    float gd = length(p - g);
    ghosts += (1.0 - smoothstep(gs * 0.6, gs, gd)) * (k == 2 ? 0.08 : 0.16) + smoothstep(gs * 0.85, gs, gd) * (1.0 - smoothstep(gs, gs * 1.08, gd)) * 0.12;
  }
  float fl = (core + streak + ghosts) * uP[2];
  acc += vec4(mix(uC2, vec3(1.0), 0.55) * fl, fl);
  return resolve(acc);
}`,

  bokeh: /* glsl */ `
vec4 style(vec2 p, vec2 uv) {
  vec4 acc = vec4(0.0);
  int n = int(uP[0] + 0.5);
  for (int i = 0; i < 80; i++) {
    if (i >= n) break;
    float fi = float(i);
    float z = h11(fi * 1.7 + 0.3);
    vec2 c = (vec2(h11(fi + 11.1), h11(fi + 27.7)) - 0.5) * vec2(ASP * 1.1, 1.1);
    float cy = cyc(1.0 + floor(h11(fi + 5.5) * 2.0));
    float sg = h11(fi + 2.0) > 0.5 ? 1.0 : -1.0;
    float ph = TAU * h11(fi + 9.9);
    c += uP[3] * (0.05 + 0.08 * (1.0 - z)) * vec2(cos(TH * cy + ph), sin(sg * TH * cy + ph * 1.3));
    float r = uP[1] * (0.45 + z * 1.3);
    float soft = mix(0.04, 0.85, z * uP[2]);
    float d = length(p - c);
    float disk = 1.0 - smoothstep(r * (1.0 - soft), r, d);
    float ring = smoothstep(r * (1.0 - soft * 0.5) - 0.004, r, d) * disk * uP[5] * 1.5;
    float tw = 1.0 - uP[6] * 0.5 * (0.5 + 0.5 * sin(TH * cyc(1.0 + floor(h11(fi + 7.0) * 3.0)) + ph));
    float w = (disk * (0.35 + 0.4 * (1.0 - z)) + ring) * uP[4] * tw;
    acc += vec4(pal(h11(fi + 31.0)) * w, w);
  }
  return resolve(acc);
}`,

  particles: /* glsl */ `
vec4 style(vec2 p, vec2 uv) {
  vec4 acc = vec4(0.0);
  int mode = int(uP[3] + 0.5);
  float dens = uP[0];
  for (int L = 0; L < 6; L++) {
    float fl = float(L);
    float t, sc, fade = 1.0;
    vec2 q;
    float lid = fl * 7.0;
    if (mode == 0) {
      // Hacia la cámara: cada capa se acerca y vuelve a nacer lejos.
      float c = cyc(1.0);
      float u = fl / 6.0 + uPhase * c;
      t = fract(u);
      lid += mod(floor(u), c);
      sc = mix(16.0, 1.6, pow(t, 0.7));
      fade = smoothstep(0.0, 0.25, t) * (1.0 - smoothstep(0.8, 1.0, t));
      q = p * sc;
    } else {
      t = (fl + 0.5) / 6.0;
      sc = mix(16.0, 4.0, t);
      float c = cyc(0.6 + t);
      if (mode == 3) {
        float M = ceil(sc * ASP) + 1.0;
        q = p * sc; q.x -= uPhase * c * M;
        q.x = mod(q.x, M);
      } else {
        float M = ceil(sc) + 1.0;
        q = p * sc; q.y -= (mode == 1 ? 1.0 : -1.0) * uPhase * c * M;
        q.y = mod(q.y, M);
      }
    }
    vec2 cell = floor(q);
    vec2 f = fract(q) - 0.5;
    vec2 h = h22(cell + lid * 13.0);
    if (h.x > 0.22 + 0.3 * dens) continue;
    vec2 o = (h22(cell + lid * 5.0 + 3.1) - 0.5) * 0.6;
    float d = length(f - o) / sc;
    float rad = uP[1] * 0.0022 * (0.4 + t * 2.4 * uP[2]);
    float tw = 1.0 - uP[4] * 0.6 * (0.5 + 0.5 * sin(TH * cyc(2.0) + h.y * TAU));
    float core = 1.0 - smoothstep(rad * 0.3, rad, d);
    float halo = exp(-d / (rad * 2.5)) * 0.3 * uP[5];
    float w = (core + halo) * tw * fade * (0.5 + 0.5 * t);
    acc += vec4(pal(h.y) * w, w);
  }
  return resolve(acc);
}`,

  smoke: /* glsl */ `
vec4 style(vec2 p, vec2 uv) {
  vec2 q = p * uP[0] + uP[5] * 0.35 * vec2(sin(TH * cyc(1.0)), cos(TH * cyc(1.0)));
  float r = 0.35 * uSpeed;
  vec2 w = vec2(fbm(q + 1.7, r, 4), fbm(q + 8.3, r, 4));
  float n = fbm(q + uP[2] * 1.6 * w, r * 1.3, 5) * 0.5 + 0.5;
  n = clamp((n - 0.5) * uP[4] + 0.5, 0.0, 1.0);
  float m = uP[3] < 0.01 ? 1.0 : pow(clamp(1.0 - uv.y / (uP[3] * 1.25 + 0.05), 0.0, 1.0), 0.8);
  float a = smoothstep(0.25, 0.85, n) * uP[1] * m;
  vec3 col = pal(clamp(n * 1.2 - 0.1 + w.x * 0.3, 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0));
}`,

  nebula: /* glsl */ `
vec4 style(vec2 p, vec2 uv) {
  vec4 acc = vec4(0.0);
  vec2 q = p * uP[0];
  q = rot2(uP[4] * 1.5 * length(q)) * q;
  float r = 0.3 * uSpeed;
  vec2 w = vec2(fbm(q + 3.1, r, 3), fbm(q + 7.7, r, 3));
  float n = fbm(q * 1.4 + w * 0.8, r * 1.2, 5) * 0.5 + 0.5;
  float neb = smoothstep(0.35, 0.95, n) * uP[3];
  neb *= 1.0 - uP[5] * smoothstep(0.45, 0.75, fbm(q * 2.6 + 11.0, r, 4) * 0.5 + 0.5) * 0.8;
  vec3 nc = mix(uC0, uC1, clamp(w.x * 0.8 + 0.5, 0.0, 1.0));
  nc = mix(nc, uC2, smoothstep(0.72, 1.0, n));
  acc += vec4(nc * neb, neb);
  for (int L = 0; L < 2; L++) {
    float sc = L == 0 ? 60.0 : 130.0;
    vec2 sq = p * sc;
    vec2 cell = floor(sq);
    vec2 f = fract(sq) - 0.5;
    vec2 h = h22(cell + float(L) * 17.0);
    float exist = step(1.0 - uP[1] * (L == 0 ? 0.25 : 0.5), h.x);
    vec2 o = (h22(cell + 4.2) - 0.5) * 0.7;
    float d = length(f - o);
    float tw = 1.0 - uP[2] * (0.5 + 0.5 * sin(TH * cyc(1.0 + floor(h.y * 3.0)) + h.x * TAU));
    float st = exist * (1.0 - smoothstep(0.0, L == 0 ? 0.12 : 0.08, d)) * tw * (L == 0 ? 1.0 : 0.6);
    acc += vec4(mix(vec3(1.0), uC2, h.y * 0.5) * st, st);
  }
  return resolve(acc);
}`,

  clouds: /* glsl */ `
vec4 style(vec2 p, vec2 uv) {
  float hz = mix(0.15, 0.6, uP[4]);
  float dy = uv.y - hz;
  vec2 sun = vec2(0.0, mix(-0.55, 0.35, uP[0]));
  float sd = length(p - sun);
  vec3 sky = mix(uC1, uC0, smoothstep(-0.05, 0.6, dy));
  sky = mix(sky, uC1 * 0.45 + uC0 * 0.2, smoothstep(0.0, -0.4, dy));
  sky += uC2 * (exp(-sd * 3.0) * 0.8 + exp(-sd * 12.0)) * uP[3];
  sky = mix(sky, mix(uC2, vec3(1.0), 0.65), 1.0 - smoothstep(0.055, 0.065, sd));
  vec2 q = vec2(p.x * 0.6, p.y * 1.6) * uP[2] + vec2(uP[5] * 0.25 * sin(TH * cyc(1.0)), 0.0);
  float n = fbm(q, 0.3 * uSpeed, 5) * 0.5 + 0.5;
  float cov = smoothstep(1.0 - uP[1], 1.0 - uP[1] + 0.35, n) * smoothstep(-0.45, 0.05, dy + 0.3);
  vec3 cc = mix(uC0 * 0.6 + uC1 * 0.3, mix(uC1, vec3(1.0), 0.4), clamp(1.0 - sd * 1.2, 0.0, 1.0));
  cc += uC2 * exp(-sd * 4.0) * 0.6 * uP[3];
  return vec4(mix(sky, cc, cov * 0.9), 1.0);
}`,

  ink: /* glsl */ `
vec4 style(vec2 p, vec2 uv) {
  vec2 q = p * uP[1];
  float r = 0.3 * uSpeed * (0.5 + uP[3]);
  vec2 a1 = vec2(fbm(q, r, 4), fbm(q + vec2(5.2, 1.3), r, 4));
  vec2 a2 = vec2(fbm(q + uP[0] * 2.0 * a1 + vec2(1.7, 9.2), r * 1.2, 4), fbm(q + uP[0] * 2.0 * a1 + vec2(8.3, 2.8), r * 1.2, 4));
  float f = fbm(q + uP[0] * 2.0 * a2, r * 1.4, 4) * 0.5 + 0.5;
  f = clamp((f - 0.5) * uP[4] + 0.5, 0.0, 1.0);
  float edge = mix(0.35, 0.03, uP[2]);
  float m = smoothstep(0.45 - edge, 0.45 + edge, f);
  vec3 col = mix(uC0, uC1, clamp(length(a1) * 1.4, 0.0, 1.0));
  col = mix(col, uC2, smoothstep(0.6, 0.95, f));
  return vec4(col, m);
}`,

  mesh: /* glsl */ `
vec4 style(vec2 p, vec2 uv) {
  int n = int(uP[0] + 0.5);
  vec2 q = p / uP[3];
  float r = 0.25 * uSpeed;
  q += uP[2] * 0.25 * vec2(ln(q * 1.2, r), ln(q * 1.2 + 7.0, r));
  vec3 acc = vec3(0.0);
  float ws = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i >= n) break;
    float fi = float(i);
    vec2 c = (vec2(h11(fi + 1.3), h11(fi + 4.7)) - 0.5) * vec2(ASP, 1.0) * 0.9;
    c += uP[4] * 0.3 * vec2(sin(TH * cyc(1.0) + fi * 1.9), cos(TH * cyc(1.0 + mod(fi, 2.0)) + fi * 2.7));
    float w = 1.0 / pow(length(q - c) + 0.05, mix(4.0, 1.5, uP[1]));
    vec3 col = i == 0 ? uC0 : (i == 1 ? uC1 : (i == 2 ? uC2 : (i == 3 ? mix(uC0, uC2, 0.5) : (i == 4 ? mix(uC1, uC0, 0.5) : mix(uC2, uC1, 0.5)))));
    acc += col * w;
    ws += w;
  }
  return vec4(acc / ws, 1.0);
}`,

  water: /* glsl */ `
vec4 style(vec2 p, vec2 uv) {
  float r = 0.35 * uSpeed;
  vec2 q = p * uP[0] * 2.0;
  q += uP[2] * 0.4 * vec2(ln(q * 0.5, r), ln(q * 0.5 + 3.3, r));
  float c1 = 1.0 - abs(ln(q, r * 1.2));
  float c2 = 1.0 - abs(ln(q * 1.9 + 5.1, r * 1.6));
  float caus = (pow(c1, 8.0) * 0.7 + pow(c2, 10.0) * 0.5) * uP[1];
  vec3 col = mix(uC1 * 0.55, uC0, pow(clamp(uv.y, 0.0, 1.0), 1.0 + uP[3] * 2.0));
  col += uC2 * caus * (0.4 + 0.6 * uv.y);
  float s = ln(vec2((p.x + p.y * 0.5) * 6.0, 0.0), r) * 0.5 + 0.5;
  col += uC2 * pow(s, 3.0) * uP[4] * 0.35 * uv.y;
  return vec4(col, 1.0);
}`,

  embers: /* glsl */ `
vec4 style(vec2 p, vec2 uv) {
  vec4 acc = vec4(0.0);
  float dens = uP[0];
  for (int L = 0; L < 4; L++) {
    float fl = float(L);
    float t = (fl + 0.5) / 4.0;
    float sc = mix(14.0, 5.0, t);
    float M = ceil(sc) + 1.0;
    float c = cyc((0.6 + t) * (0.4 + uP[2] * 1.2));
    vec2 q = p * sc;
    q.y -= uPhase * c * M;
    vec2 cell = floor(q);
    vec2 f = fract(q) - 0.5;
    vec2 cw = vec2(cell.x, mod(cell.y, M));
    vec2 h = h22(cw + fl * 31.0);
    if (h.x > 0.2 + 0.3 * dens) continue;
    float ph = h.y * TAU;
    vec2 o = (h22(cw + 2.7) - 0.5) * 0.5;
    o.x += uP[3] * 0.18 * sin(TH * cyc(2.0) + ph);
    float d = length((f - o) * vec2(1.0, 0.75)) / sc;
    float rad = uP[1] * 0.0022 * (0.6 + t * 1.4);
    float fk = 0.6 + 0.4 * sin(TH * cyc(3.0 + floor(h.y * 3.0)) + ph * 3.0);
    float core = 1.0 - smoothstep(rad * 0.3, rad, d);
    float halo = exp(-d / (rad * 2.5)) * 0.35 * uP[4];
    float w = (core + halo) * fk * mix(1.0, 1.0 - smoothstep(0.3, 1.05, uv.y), 0.7);
    acc += vec4(pal(h.y) * w, w);
  }
  float heat = uP[5] * pow(clamp(1.0 - uv.y, 0.0, 1.0), 3.0) * (0.7 + 0.3 * (fbm(p * 2.0, 0.4 * uSpeed, 3) * 0.5 + 0.5));
  acc += vec4(uC0 * heat, heat);
  return resolve(acc);
}`,

  shapes: /* glsl */ `
float sdBox(vec2 q, vec2 b) { vec2 d = abs(q) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float sdPoly(vec2 q, float r, float n) {
  float a = atan(q.x, q.y) + 3.14159265;
  float b = TAU / n;
  return cos(floor(0.5 + a / b) * b - a) * length(q) - r;
}
vec4 style(vec2 p, vec2 uv) {
  int kind = int(uP[0] + 0.5);
  int mot = int(uP[1] + 0.5);
  int n = int(uP[2] + 0.5);
  float stroke = uP[4];
  float sides = floor(uP[6] + 0.5);
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 40; i++) {
    if (i >= n) break;
    float fi = float(i);
    float ang = fi / float(n) * TAU + h11(fi + 2.0) * 0.6;
    float rad = n == 1 ? 0.0 : uP[5] * 0.45 * (0.35 + 0.65 * h11(fi + 5.0));
    float s = uP[3] * (n == 1 ? 1.0 : 0.6 + 0.8 * h11(fi + 8.0));
    float rot = n == 1 ? 0.0 : h11(fi + 3.0) * TAU;
    float dir = h11(fi + 4.0) > 0.5 ? 1.0 : -1.0;
    float ph = h11(fi + 6.0) * TAU;
    if (mot == 0) ang += TH * cyc(1.0);
    vec2 c = vec2(cos(ang), sin(ang)) * rad * vec2(ASP * 0.75, 1.0);
    if (mot == 1) s *= 1.0 + 0.45 * sin(TH * cyc(1.0) + ph);
    if (mot == 2) rot += TH * cyc(1.0) * dir;
    if (mot == 3) c += 0.08 * vec2(sin(TH * cyc(1.0) + ph), sin(TH * cyc(2.0) + ph * 1.3));
    vec2 q = rot2(rot) * (p - c);
    float d;
    if (kind == 1) d = sdBox(q, vec2(s, s * mix(0.015, 0.2, stroke)));
    else if (kind == 4) d = abs(length(q) - s) - s * mix(0.02, 0.3, stroke);
    else {
      d = kind == 0 ? length(q) - s : (kind == 2 ? min(sdBox(q - vec2(0.0, s * 0.35), vec2(s * 0.62, s * 0.16)), sdBox(q, vec2(s * 0.16, s))) : sdPoly(q, s, sides));
      if (stroke < 0.99) d = abs(d) - s * mix(0.012, 0.2, stroke);
    }
    float fill = 1.0 - smoothstep(-PX * 1.5, PX * 1.5, d);
    float glow = exp(-max(d, 0.0) / (s * 0.4 + 0.01)) * uP[7] * 0.6;
    float w = fill + glow;
    acc += vec4(pal(h11(fi + 9.0)) * w, w);
  }
  return resolve(acc);
}`,
};

export function styleShader(style: CineStyle): string {
  return PRELUDE + STYLES[style] + MAIN;
}

export const COMPOSITE = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uL0;
uniform sampler2D uL1;
uniform sampler2D uL2;
uniform sampler2D uL3;
uniform int uN;
uniform int uBlend[4];
uniform float uOp[4];
uniform int uMask[4];
uniform vec3 uBg;
in vec2 vUv;
out vec4 o;
vec3 blendf(vec3 b, vec3 s, int m) {
  if (m == 1) return b + s;
  if (m == 2) return 1.0 - (1.0 - b) * (1.0 - s);
  if (m == 3) return b * s;
  if (m == 4) return mix(2.0 * b * s, 1.0 - 2.0 * (1.0 - b) * (1.0 - s), step(0.5, b));
  if (m == 5) return mix(2.0 * b * s + b * b * (1.0 - 2.0 * s), sqrt(b) * (2.0 * s - 1.0) + 2.0 * b * (1.0 - s), step(0.5, s));
  return s;
}
float maskf(int m, vec2 uv) {
  if (m == 1) return smoothstep(0.15, 0.75, uv.y);
  if (m == 2) return 1.0 - smoothstep(0.25, 0.85, uv.y);
  if (m == 3) return 1.0 - smoothstep(0.25, 0.85, uv.x);
  if (m == 4) return smoothstep(0.15, 0.75, uv.x);
  float r = length((uv - 0.5) * vec2(1.6, 1.0));
  if (m == 5) return 1.0 - smoothstep(0.15, 0.75, r);
  if (m == 6) return smoothstep(0.25, 0.8, r);
  return 1.0;
}
void main() {
  vec3 c = uBg;
  for (int i = 0; i < 4; i++) {
    if (i >= uN) break;
    vec4 s = i == 0 ? texture(uL0, vUv) : (i == 1 ? texture(uL1, vUv) : (i == 2 ? texture(uL2, vUv) : texture(uL3, vUv)));
    float a = s.a * uOp[i] * maskf(uMask[i], vUv);
    c = mix(c, clamp(blendf(c, s.rgb, uBlend[i]), 0.0, 1.0), a);
  }
  o = vec4(c, 1.0);
}`;

export const FINISH = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uPhase;
uniform float uGrain;
uniform float uVig;
uniform float uChroma;
uniform float uBlur;
uniform float uExpo;
uniform float uContrast;
uniform float uSat;
uniform float uTemp;
uniform int uLook;
uniform float uLookAmt;
in vec2 vUv;
out vec4 o;
float hashu(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z;
  return float(v.x) / 4294967295.0;
}
vec3 samp(vec2 uv) {
  if (uChroma <= 0.001) return texture(uTex, uv).rgb;
  vec2 d = (uv - 0.5) * uChroma * 0.012;
  return vec3(texture(uTex, uv + d).r, texture(uTex, uv).g, texture(uTex, uv - d).b);
}
vec3 look(vec3 c, int m) {
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  if (m == 1) return c * vec3(1.08, 1.0, 0.86) + vec3(0.02, 0.01, 0.0);
  if (m == 2) return c * vec3(0.88, 0.98, 1.1);
  if (m == 3) return mix(c, mix(vec3(0.05, 0.25, 0.3), vec3(1.0, 0.68, 0.42), smoothstep(0.05, 0.85, l)) * (0.6 + l), 0.4);
  if (m == 4) return mix(vec3(l), c, 0.7) * 0.82 + 0.09;
  if (m == 5) return mix(c, vec3(l) * vec3(1.25, 1.02, 0.62), 0.45) + vec3(0.02, 0.01, 0.0);
  if (m == 6) return vec3(smoothstep(0.0, 1.0, l));
  if (m == 7) { vec3 s = c * c * (3.0 - 2.0 * c); return mix(s, s * vec3(0.95, 1.02, 0.97), 1.0 - l) + vec3(0.015); }
  return c;
}
void main() {
  vec3 c;
  if (uBlur > 0.001) {
    vec2 r = uBlur * 0.012 * vec2(uRes.y / uRes.x, 1.0);
    c = samp(vUv) * 0.2;
    float tot = 0.2;
    for (int i = 0; i < 12; i++) {
      float fi = float(i);
      float a = fi * 2.39996;
      float rr = sqrt((fi + 0.5) / 12.0);
      float w = 1.0 - rr * 0.5;
      c += samp(vUv + vec2(cos(a), sin(a)) * rr * r) * w;
      tot += w;
    }
    c /= tot;
  } else {
    c = samp(vUv);
  }
  c *= exp2(uExpo);
  c.r += uTemp * 0.06;
  c.b -= uTemp * 0.06;
  c = (c - 0.5) * uContrast + 0.5;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = clamp(mix(vec3(l), c, uSat), 0.0, 1.0);
  c = mix(c, clamp(look(c, uLook), 0.0, 1.0), uLookAmt);
  vec2 d = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  c *= 1.0 - uVig * smoothstep(0.35, 1.0, length(d) * 1.25);
  // Grano: cambia cada cuadro pero depende de la fase, así también cierra el loop.
  float n = hashu(uvec3(uvec2(gl_FragCoord.xy), uint(floor(uPhase * 600.0))));
  c += (n - 0.5) * (uGrain * 0.12 + 1.0 / 255.0);
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
