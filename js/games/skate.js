/* TONY CLAWK'S PRO SCUTTLER
   A side-on park drawn by a tiny software 3D renderer (z-buffer, affine textures, dithered
   vertex light, whole-pixel vertices: wobbles and all) so it feels like a 1999 disc game that
   somebody squeezed onto a cartridge. Sections: renderer, textures, levels, tables, music,
   the skater, drawing, scenes. */
(() => {
const G = SS.G, C = SS.C;
const W = 256, H = 224, F = 335, HOR = 27;
const LZ = [25, 70, 115], EDGE = [2.5, 47.5, 92.5, 137.5];      // lane centres and lane borders (z grows away from you)
const { sin, cos, abs, min, max, sign, floor, round, PI, hypot, atan2 } = Math;
const clamp = G.clamp, lerp = G.lerp, D2R = PI / 180;
const fmt = n => String(floor(n)).replace(/\B(?=(\d{3})+$)/g, ',');

/* ================================================================= RENDERER */
let img, fb, zb;                                                  // made once, shared by every power-on
const cam = { x: 0, y: 130, d: 262, hor: HOR };
const P = new Float64Array(24);                                   // 4 projected corners: sx sy iz u v light
const BAYER = [0, .5, .125, .625, .75, .25, .875, .375, .1875, .6875, .0625, .5625, .9375, .4375, .8125, .3125];
const pack = (r, g, b) => (255 << 24 | clamp(b, 0, 255) << 16 | clamp(g, 0, 255) << 8 | clamp(r, 0, 255)) >>> 0;
/* 16 brightness steps of one colour: 10 is the true colour, shadows lean purple, highlights lean warm */
function shadeRGB(r, g, b, lv) {
  if (lv <= 10) { const m = .14 + .86 * lv / 10, q = (1 - m) * .5; return pack(r * m + 34 * q, g * m + 20 * q, b * m + 66 * q); }
  const m = (lv - 10) * .055; return pack(r + (255 - r) * m, g + (246 - g) * m, b + (225 - b) * m);
}
const rgbOf = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const ramps = new Map();
function ramp(hex) {
  let t = ramps.get(hex); if (t) return t; const [r, g, b] = rgbOf(hex), d = new Uint32Array(16);
  for (let i = 0; i < 16; i++) d[i] = shadeRGB(r, g, b, i);
  t = { d, k: 0, mu: 0, mv: 0, sh: 0 }; ramps.set(hex, t); return t;
}
function texFrom(cv) { // width 64 or 128, height 64
  const w = cv.width, h = cv.height, k = Math.log2(w), px = cv.getContext('2d').getImageData(0, 0, w, h).data, n = w * h, d = new Uint32Array(n * 16);
  for (let i = 0; i < n; i++) if (px[i * 4 + 3] > 100) for (let l = 0; l < 16; l++) d[l * n + i] = shadeRGB(px[i * 4], px[i * 4 + 1], px[i * 4 + 2], l);
  return { d, k, mu: w - 1, mv: h - 1, sh: k + 6 };
}
let zBias = 0;
function tri(a, b, c, T) {
  let t; if (P[a + 1] > P[b + 1]) { t = a; a = b; b = t; } if (P[b + 1] > P[c + 1]) { t = b; b = c; c = t; } if (P[a + 1] > P[b + 1]) { t = a; a = b; b = t; }
  const x0 = P[a], y0 = P[a + 1], x1 = P[b], y1 = P[b + 1], x2 = P[c], y2 = P[c + 1];
  if (y2 <= 0 || y0 >= H || y0 === y2) return;
  const den = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (!den) return; const q = 1 / den, e1 = (y2 - y0) * q, e2 = (y1 - y0) * q, f1 = (x1 - x0) * q, f2 = (x2 - x0) * q;
  const gr = (i, k) => k ? (P[c + i] - P[a + i]) * f1 - (P[b + i] - P[a + i]) * f2 : (P[b + i] - P[a + i]) * e1 - (P[c + i] - P[a + i]) * e2;
  const zx = gr(2, 0), zy = gr(2, 1), ux = gr(3, 0), uy = gr(3, 1), vx = gr(4, 0), vy = gr(4, 1), lx = gr(5, 0), ly = gr(5, 1);
  const z0 = P[a + 2] - zBias, u0 = P[a + 3], v0 = P[a + 4], l0 = P[a + 5], d = T.d, mu = T.mu, mv = T.mv, k = T.k, sh = T.sh;
  const s02 = (x2 - x0) / (y2 - y0), s01 = y1 > y0 ? (x1 - x0) / (y1 - y0) : 0, s12 = y2 > y1 ? (x2 - x1) / (y2 - y1) : 0;
  const ya = max(0, Math.ceil(y0 - .5)), yb = min(H, Math.ceil(y2 - .5));
  for (let y = ya; y < yb; y++) {
    const yc = y + .5, xa = x0 + (yc - y0) * s02, xb = yc < y1 ? x0 + (yc - y0) * s01 : x1 + (yc - y1) * s12;
    let l = Math.ceil((xa < xb ? xa : xb) - .5), r = Math.ceil((xa < xb ? xb : xa) - .5); if (l < 0) l = 0; if (r > W) r = W; if (l >= r) continue;
    const dx = l + .5 - x0, dy = yc - y0; let z = z0 + dx * zx + dy * zy, u = u0 + dx * ux + dy * uy, v = v0 + dx * vx + dy * vy, li = l0 + dx * lx + dy * ly;
    if (li > 14.9) li = 14.9; const by = (y & 3) << 2;
    for (let i = y * W + l, e = y * W + r, x = l; i < e; i++, x++) {
      if (z > zb[i]) { let s = li + BAYER[by | x & 3] | 0; if (s < 0) s = 0; else if (s > 15) s = 15; const px = d[s << sh | (v & mv) << k | u & mu]; if (px) { fb[i] = px; zb[i] = z; } }
      z += zx; u += ux; v += vx; li += lx;
    }
  }
}
let SX = 0, SY = 0, SK = 0;
const proj = (x, y, z) => { SK = F / (z + cam.d); SX = 128 + (x - cam.x) * SK; SY = cam.hor + (cam.y - y) * SK; };
/* static level mesh: 24 floats a quad (x y z u v light) x 4 */
class Mesh {
  constructor() { this.v = []; this.t = []; this.light = () => 0; }
  quad(tex, p, l) { for (let i = 0; i < 4; i++) { const q = p[i]; this.v.push(q[0], q[1], q[2], q[3] || 0, q[4] || 0, clamp((l.length ? l[i] : l) + this.light(q[0], q[1], q[2]), 0, 14.4)); } this.t.push(tex); }
  /* a wall facing the camera, chopped up so the light pools show */
  wall(tex, x0, x1, y0, y1, z, l = 9, o = {}) { const st = o.step || 32, us = o.us || 1, vs = o.vs || 1; for (let x = x0; x < x1 - .01; x += st) { const e = min(x1, x + st), u0 = (x - x0) * us + (o.u || 0), u1 = (e - x0) * us + (o.u || 0), v0 = o.v || 0, v1 = v0 + (y1 - y0) * vs; this.quad(tex, [[x, y1, z, u0, v0], [e, y1, z, u1, v0], [e, y0, z, u1, v1], [x, y0, z, u0, v1]], [l, l, l - (o.fade || 0), l - (o.fade || 0)]); } }
  /* a picture exactly once across a rectangle */
  pic(tex, x, y, w, h, z, l = 10, o = {}) { const U = (tex.frames ? tex.frames[0] : tex).mu + 1; this.quad(tex, [[x, y + h, z, 0, 0], [x + w, y + h, z, U - .01, 0], [x + w, y, z, U - .01, 63.9], [x, y, z, 0, 63.9]], l); }
  box(x, y, z, w, h, d, m, o = {}) { // m: tex/ramp or {front,top,side}
    const f = m.front || m, t = m.top || m, s = m.side || m, l = o.l == null ? 9 : o.l, st = o.step || 48;
    if (o.pic) this.pic(f, x, y, w, h, z, l); else this.wall(f, x, x + w, y, y + h, z, l, { step: st, us: o.us, vs: o.vs });
    for (let a = x; a < x + w - .01; a += st) { const e = min(x + w, a + st); this.quad(t, [[a, y + h, z + d, a - x, 0], [e, y + h, z + d, e - x, 0], [e, y + h, z, e - x, d], [a, y + h, z, a - x, d]], l + 2.5); }
    this.quad(s, [[x, y + h, z + d, 0, 0], [x, y + h, z, d, 0], [x, y, z, d, h], [x, y, z + d, 0, h]], l + 1); this.quad(s, [[x + w, y + h, z, 0, 0], [x + w, y + h, z + d, d, 0], [x + w, y, z + d, d, h], [x + w, y, z, 0, h]], l - 3);
  }
  done() { const n = this.t.length; this.f = new Float32Array(this.v); this.lo = new Float32Array(n); this.hi = new Float32Array(n); for (let i = 0; i < n; i++) { const x = [0, 6, 12, 18].map(k => this.f[i * 24 + k]); this.lo[i] = min(...x); this.hi[i] = max(...x); } this.v = null; return this; }
  draw(tick) {
    const f = this.f, wide = 128 * (cam.d + 190) / F + 4, x0 = cam.x - wide, x1 = cam.x + wide;
    for (let i = 0, n = this.t.length; i < n; i++) {
      if (this.hi[i] < x0 || this.lo[i] > x1) continue; let o = i * 24;
      for (let k = 0; k < 24; k += 6, o += 6) { const w = F / (f[o + 2] + cam.d); P[k] = round(128 + (f[o] - cam.x) * w); P[k + 1] = round(cam.hor + (cam.y - f[o + 1]) * w); P[k + 2] = w; P[k + 3] = f[o + 3]; P[k + 4] = f[o + 4]; P[k + 5] = f[o + 5]; }
      let T = this.t[i]; if (T.frames) T = T.frames[(tick >> T.rate) % T.frames.length]; tri(0, 6, 12, T); tri(0, 12, 18, T);
    }
  }
}
/* ---- moving boxes under a matrix: Clawd, boards, monitors ---- */
const mul = (a, b) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]; return o; };
const rX = a => { const c = cos(a), s = sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }, rY = a => { const c = cos(a), s = sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }, rZ = a => { const c = cos(a), s = sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const IDEN = [1, 0, 0, 0, 1, 0, 0, 0, 1], INK = ramp('#160c14');
const FACES = [[0, 1, 3, 2, 2, -1], [5, 4, 6, 7, 2, 1], [4, 0, 2, 6, 0, -1], [1, 5, 7, 3, 0, 1], [4, 5, 1, 0, 1, 1], [2, 3, 7, 6, 1, -1]]; // front back left right top bottom
const Q = new Float64Array(24);
let glow = 0;
function box(M, tx, ty, tz, ox, oy, oz, hx, hy, hz, T, faceTex) {
  for (let i = 0; i < 8; i++) {
    const x = ox + (i & 1 ? hx : -hx), y = oy + (i & 2 ? -hy : hy), z = oz + (i & 4 ? hz : -hz);
    const X = M[0] * x + M[1] * y + M[2] * z + tx, Y = M[3] * x + M[4] * y + M[5] * z + ty, Z = M[6] * x + M[7] * y + M[8] * z + tz, w = F / (Z + cam.d);
    Q[i * 3] = 128 + (X - cam.x) * w; Q[i * 3 + 1] = cam.hor + (cam.y - Y) * w; Q[i * 3 + 2] = w;
  }
  for (let f = 0; f < 6; f++) {
    const q = FACES[f], a = q[0] * 3, b = q[1] * 3, c = q[2] * 3, e = q[3] * 3;
    if ((Q[b] - Q[a]) * (Q[c + 1] - Q[a + 1]) - (Q[c] - Q[a]) * (Q[b + 1] - Q[a + 1]) <= 0) continue;
    const ax = q[4], s = q[5], l = T === INK ? 0 : clamp(8.2 + glow + s * (-M[ax] * 2.2 + M[3 + ax] * 3.6 - M[6 + ax] * 2.6), 1, 14.4), X = faceTex && faceTex[f] || T, U = X.mu + .99, V = X.mv + .99;
    for (let k = 0; k < 4; k++) { const i = q[k] * 3, o = k * 6; P[o] = Q[i]; P[o + 1] = Q[i + 1]; P[o + 2] = Q[i + 2]; P[o + 3] = k === 1 || k === 2 ? U : 0; P[o + 4] = k > 1 ? V : 0; P[o + 5] = l; }
    tri(0, 6, 12, X); tri(0, 12, 18, X);
  }
}
const obox = (M, x, y, z, ox, oy, oz, hx, hy, hz, T, ft, e = .9) => { zBias = .05; box(M, x, y, z, ox, oy, oz, hx + e, hy + e, hz + e, INK); zBias = 0; box(M, x, y, z, ox, oy, oz, hx, hy, hz, T, ft); };
function blob(x, y, z, r, slope) { // soft shadow, checkered at the rim
  proj(x, y, z); const k = SK, ry = r * k * .42, rx = r * k, cx = SX, cy = SY, lim = k * .985, tn = Math.tan(slope);
  for (let i = Math.ceil(-rx); i <= rx; i++) { const X = round(cx + i); if (X < 0 || X >= W) continue; const h = ry * Math.sqrt(1 - i * i / (rx * rx)), m = cy - i * tn; for (let Y = max(0, round(m - h)); Y <= m + h && Y < H; Y++) { const n = Y * W + X; if (zb[n] > k * 1.05 || zb[n] < lim * .9) continue; if (abs(i) > rx * .72 && X + Y & 1) continue; fb[n] = (fb[n] >>> 1 & 0x7f7f7f | 0xff000000) >>> 0; } }
}
function dot3(x, y, z, s, T, l = 12) { proj(x, y, z); const n = max(1, round(s * SK)), X = round(SX - n / 2), Y = round(SY - n / 2), c = T.d[l]; for (let j = max(0, Y); j < Y + n && j < H; j++) for (let i = max(0, X); i < X + n && i < W; i++) if (zb[j * W + i] < SK) fb[j * W + i] = c; }

/* ================================================================= TEXTURES (all drawn by hand, in code) */
const TX = {}; let texReady = false;
function buildTextures() {
  if (texReady) return; texReady = true;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, ri = n => floor(rnd() * n), pk = a => a[ri(a.length)];
  const paint = (w, f) => { const [c, g] = G.canvas(w, 64); f(g, (x, y, ww, h, col) => { g.fillStyle = col; g.fillRect(x, y, ww, h); }, w); return c; };
  const tex = (n, w, f) => TX[n] = texFrom(paint(w, f)), anim = (n, w, rate, k, f) => TX[n] = { rate, frames: [...Array(k).keys()].map(i => { seed = 99; return texFrom(paint(w, (g, R) => f(g, R, i))); }) };
  const speck = (R, w, cols, n, s = 2) => { for (let i = 0; i < n; i++) R(ri(w), ri(64), 1 + ri(s), 1, pk(cols)); };
  const slab = (base) => (g, R) => { R(0, 0, 64, 64, base); speck(R, 64, [G.shade(base, .1), G.shade(base, -.1), G.shade(base, .05)], 130, 5); R(0, 0, 64, 1, G.shade(base, -.35)); R(0, 1, 64, 1, G.shade(base, .16)); R(0, 32, 64, 1, G.shade(base, -.35)); R(0, 33, 64, 1, G.shade(base, .16)); R(0, 0, 1, 64, G.shade(base, -.3)); R(1, 0, 1, 64, G.shade(base, .14)); };
  tex('concrete', 64, slab('#8f8a94')); tex('asphalt', 64, slab('#6f7383')); tex('arena', 64, slab('#b08a62'));
  tex('grate', 64, (g, R) => { R(0, 0, 64, 64, '#9aa3b4'); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 16, y = j * 16; R(x, y, 16, 1, '#59607a'); R(x, y, 1, 16, '#59607a'); R(x + 1, y + 1, 15, 1, '#c4ccd8'); if ((i + j) % 2) for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) R(x + 3 + a * 2, y + 4 + b * 4, 1, 2, '#3c4258'); } });
  const ply = (a, dark) => (g, R) => { R(0, 0, 64, 64, a); for (let i = 0; i < 70; i++) R(ri(64), ri(64), 6 + ri(18), 1, pk([G.shade(a, -.1), G.shade(a, .1), G.shade(a, -.05)])); R(0, 0, 1, 64, dark); R(1, 0, 1, 64, G.shade(a, .22)); R(32, 0, 1, 64, dark); R(33, 0, 1, 64, G.shade(a, .22)); for (const x of [4, 29, 36, 61]) for (const y of [4, 28, 36, 60]) R(x, y, 1, 1, dark); R(10 + ri(30), 20, 14, 2, G.shade(a, -.22)); };
  tex('ply', 64, ply('#cf9a5c', '#7d5228')); tex('plyRed', 64, ply('#c9553f', '#6f2318')); tex('plyTeal', 64, ply('#3f9d9a', '#1a5357')); tex('plyBlue', 64, ply('#5475c8', '#26356f'));
  tex('frame', 64, (g, R) => { R(0, 0, 64, 64, '#4a2f22'); for (let x = 0; x < 64; x += 16) { R(x, 0, 4, 64, '#a87443'); R(x + 3, 0, 1, 64, '#6b4426'); } R(0, 0, 64, 4, '#c08a52'); R(0, 4, 64, 1, '#5b371f'); R(0, 30, 64, 4, '#a87443'); R(0, 34, 64, 1, '#5b371f'); });
  tex('cut', 64, (g, R) => { R(0, 0, 64, 64, '#4a4252'); R(0, 0, 64, 5, '#c7bfb4'); R(0, 5, 64, 2, '#7f7682'); speck(R, 64, ['#5d5366', '#3a3342', '#6b6074'], 90, 4); for (let i = 0; i < 9; i++) R(ri(60), 10 + ri(50), 4, 3, '#665b70'); });
  tex('dock', 64, (g, R) => { R(0, 0, 64, 64, '#777283'); speck(R, 64, ['#85808f', '#6a6577'], 80, 4); R(0, 0, 64, 7, '#1d1a22'); for (let x = -8; x < 64; x += 16) for (let y = 0; y < 7; y++) R(x + y, y, 8, 1, C.gold); R(0, 7, 64, 1, '#3a3546'); for (const x of [10, 42]) { R(x, 18, 12, 20, '#2a2630'); R(x + 1, 19, 10, 18, '#3b3644'); } });
  tex('hazard', 64, (g, R) => { R(0, 0, 64, 64, '#221d26'); for (let y = 0; y < 64; y++) for (let x = -16; x < 64; x += 16) R(x + y % 16, y, 8, 1, C.gold); });
  anim('rack', 64, 3, 4, (g, R, f) => { R(0, 0, 64, 64, '#15161f'); R(1, 0, 62, 64, '#2b2e3f'); R(4, 1, 56, 62, '#1a1c28'); for (let y = 2; y < 62; y += 8) { R(5, y, 54, 7, '#343950'); R(5, y, 54, 1, '#4d5474'); R(8, y + 2, 20, 1, '#1a1c28'); R(8, y + 4, 20, 1, '#1a1c28'); for (let i = 0; i < 7; i++) { const on = (i * 7 + y * 3 + f * (1 + (i + y) % 3)) % 4; R(32 + i * 3, y + 3, 2, 2, on === 0 ? '#5dff9a' : on === 1 ? '#1f7a4a' : on === 2 ? '#d97757' : '#20352c'); } R(55, y + 2, 3, 3, '#5fb6ff'); } });
  tex('rackSide', 64, (g, R) => { R(0, 0, 64, 64, '#262939'); R(0, 0, 2, 64, '#3d4259'); for (let y = 8; y < 60; y += 4) R(8, y, 40, 1, '#171925'); });
  tex('tin', 64, (g, R) => { R(0, 0, 64, 64, '#4a5674'); for (let x = 0; x < 64; x += 8) { R(x, 0, 2, 64, '#5f6d90'); R(x + 5, 0, 2, 64, '#38415c'); } R(0, 62, 64, 2, '#333b54'); speck(R, 64, ['#5a4a52', '#3e4660'], 26, 3); });
  tex('tinLow', 64, (g, R) => { R(0, 0, 64, 64, '#2f6f78'); for (let x = 0; x < 64; x += 8) { R(x, 0, 2, 64, '#3f8a92'); R(x + 5, 0, 2, 64, '#235861'); } R(0, 0, 64, 3, C.cream); R(0, 3, 64, 1, '#1d4249'); });
  tex('window', 64, (g, R) => { R(0, 0, 64, 64, '#38415c'); R(4, 4, 56, 56, '#1c2136'); const s = ['#33508f', '#4468ab', '#5f86c6', '#86acdc']; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { R(6 + i * 13, 6 + j * 13, 12, 12, s[(j + i) % 4 >> (rnd() > .8 ? 1 : 0)]); R(7 + i * 13, 7 + j * 13, 4, 1, '#c8e0f4'); } R(32, 19, 12, 12, '#10131f'); G.line(g, 32, 19, 43, 30, '#86acdc'); });
  tex('shutter', 64, (g, R) => { R(0, 0, 64, 64, '#8d97a8'); for (let y = 0; y < 64; y += 5) { R(0, y, 64, 1, '#c3ccd8'); R(0, y + 4, 64, 1, '#5a6378'); } R(0, 0, 3, 64, '#3b4256'); R(61, 0, 3, 64, '#3b4256'); G.text(g, 'BAY 16', 32, 24, { align: 'center', color: '#c03a2c' }); });
  const spray = (g, R, s, x, y, c1, c2, sc) => { G.text(g, s, x + 1, y + 1, { scale: sc, color: '#1a1020' }); G.text(g, s, x, y, { scale: sc, color: c1, outline: c2 }); };
  tex('mural', 128, (g, R) => { R(0, 0, 128, 64, '#2f6f78'); for (let x = 0; x < 128; x += 8) { R(x, 0, 2, 64, '#3f8a92'); R(x + 5, 0, 2, 64, '#235861'); } G.disc(g, 28, 34, 24, '#8e4bc9'); G.disc(g, 96, 30, 26, '#ff7fb0'); G.disc(g, 64, 44, 18, C.gold); G.clawd(g, 104, 58, { scale: 2, pose: 'cheer', eyes: 'shades' }); spray(g, R, 'CLAWD', 6, 10, '#fff', '#1a1020', 2); spray(g, R, 'WUZ HERE', 10, 34, C.gold, '#1a1020', 1); for (const [x, y, h] of [[14, 24, 9], [38, 26, 13], [55, 24, 7]]) R(x, y, 1, h, '#fff'); });
  const poster = (n, bg, draw) => tex(n, 64, (g, R) => { R(0, 0, 64, 64, '#d8d2c4'); R(2, 2, 60, 60, bg); draw(g, R); R(0, 0, 5, 5, '#e8e0a8'); R(59, 0, 5, 5, '#e8e0a8'); });
  poster('posterHang', '#5fb6ff', (g, R) => { R(0, 12, 64, 3, '#7a4a28'); G.clawd(g, 32, 40, { scale: 2, pose: 'hurt', eyes: 'big' }); R(17, 13, 4, 8, C.clay); R(43, 13, 4, 8, C.clay); G.text(g, 'HANG IN THERE', 32, 46, { small: true, align: 'center', color: '#1a1020' }); G.text(g, "IT'S COMPILING", 32, 54, { small: true, align: 'center', color: '#1a1020' }); });
  poster('posterLost', '#fff3d0', (g, R) => { G.text(g, 'LOST', 32, 5, { align: 'center', color: C.red, scale: 1 }); R(17, 16, 30, 20, '#2a2630'); R(19, 18, 26, 16, '#6b7a55'); G.text(g, '404', 32, 22, { align: 'center', color: '#d8e8b0' }); G.text(g, 'SEMICOLON', 32, 41, { small: true, align: 'center', color: '#333' }); G.text(g, 'LINE 847', 32, 49, { small: true, align: 'center', color: '#333' }); });
  poster('posterBand', '#241a3c', (g, R) => { G.spark(g, 32, 24, 19, C.clay, .2); G.text(g, 'THE NULL', 32, 40, { small: true, align: 'center', color: C.gold }); G.text(g, 'POINTERS', 32, 47, { small: true, align: 'center', color: C.gold }); G.text(g, 'LIVE! $0.00', 32, 55, { small: true, align: 'center', color: '#fff' }); });
  tex('staff', 64, (g, R) => { R(0, 0, 64, 64, '#2b2533'); R(4, 2, 56, 62, '#b5483a'); R(6, 4, 52, 58, '#c9594a'); R(6, 4, 52, 1, '#ea8a78'); R(11, 8, 42, 20, '#fff3d0'); G.text(g, 'DEV', 33, 11, { scale: 2, align: 'center', color: '#333' }); R(49, 34, 4, 6, C.gold); });
  // ---- school
  const brick = (R, w, a, m) => { R(0, 0, w, 64, m); for (let y = 0; y < 64; y += 8) for (let x = (y / 8 & 1) * -8; x < w; x += 16) { const c = pk([a, G.shade(a, .08), G.shade(a, -.1)]); R(x, y, 15, 7, c); R(x, y, 15, 1, G.shade(c, .2)); } };
  tex('brick', 64, (g, R) => brick(R, 64, '#b9563f', '#7b4a42'));
  tex('brickWin', 64, (g, R) => { brick(R, 64, '#b9563f', '#7b4a42'); R(8, 6, 48, 46, '#fff3d0'); R(10, 8, 44, 42, '#2c4a78'); for (const x of [10, 32]) { R(x + 1, 9, 20, 40, '#6fa6dc'); for (let i = 0; i < 14; i++) R(x + 2 + i, 12 + i, 5, 1, '#c5e4f8'); } R(6, 52, 52, 4, '#d9cdb4'); R(6, 55, 52, 1, '#7b4a42'); R(31, 8, 2, 42, '#fff3d0'); R(10, 28, 44, 2, '#fff3d0'); });
  tex('lockers', 64, (g, R) => { for (let i = 0; i < 4; i++) { const c = ['#d9a441', '#c98f33'][i & 1]; R(i * 16, 0, 16, 64, c); R(i * 16, 0, 1, 64, G.shade(c, .3)); R(i * 16 + 15, 0, 1, 64, '#7a5316'); for (let y = 6; y < 16; y += 3) R(i * 16 + 4, y, 8, 1, '#7a5316'); R(i * 16 + 11, 32, 2, 5, '#5b4218'); } });
  tex('doors', 64, (g, R) => { R(0, 0, 64, 64, '#d9cdb4'); for (const x of [4, 33]) { R(x, 4, 27, 60, '#2d6e5e'); R(x + 4, 9, 19, 24, '#a8d8f0'); R(x + 5, 10, 5, 22, '#e2f4fc'); R(x + 3, 40, 21, 3, C.gold); } });
  tex('sign', 128, (g, R) => { R(0, 0, 128, 64, '#d9cdb4'); R(2, 2, 124, 60, '#28425f'); R(4, 4, 120, 56, '#35597f'); G.text(g, 'TOKEN HIGH', 64, 9, { align: 'center', color: C.cream, shadow: '#16263a', scale: 2 }); G.text(g, 'HOME OF THE FIGHTING', 64, 32, { align: 'center', small: true, color: C.gold }); G.text(g, 'SEMICOLONS', 64, 41, { align: 'center', color: C.gold, shadow: '#16263a' }); G.text(g, 'EST. 200K B.C. (BEFORE COMPACTION)', 64, 53, { align: 'center', small: true, color: '#9cc0de' }); });
  tex('trim', 64, (g, R) => { R(0, 0, 64, 64, '#d9cdb4'); R(0, 0, 64, 2, '#fff8e6'); R(0, 40, 64, 24, '#b0a288'); for (let x = 0; x < 64; x += 8) R(x, 20, 4, 14, '#b0a288'); });
  tex('hedge', 64, (g, R) => { R(0, 0, 64, 64, '#2f7a3a'); for (let i = 0; i < 160; i++) { const x = ri(64), y = ri(64); R(x, y, 3, 2, pk(['#3f9b45', '#5dbb52', '#256332', '#3f9b45'])); } });
  tex('pool', 64, (g, R) => { R(0, 0, 64, 64, '#6fc3d8'); for (let i = 0; i < 64; i += 8) { R(i, 0, 1, 64, '#d8f2f6'); R(0, i, 64, 1, '#d8f2f6'); } for (let i = 0; i < 12; i++) R(ri(8) * 8 + 1, ri(8) * 8 + 1, 7, 7, pk(['#5fb0cc', '#82d0e0'])); });
  tex('steps', 64, (g, R) => { for (let x = 0; x < 64; x += 8) { R(x, 0, 8, 64, '#a9a3a8'); R(x, 0, 2, 64, '#e2dcd8'); R(x + 5, 0, 3, 64, '#645e6c'); } });
  tex('bus', 128, (g, R) => { R(0, 0, 128, 64, '#e8a820'); R(0, 0, 128, 3, '#ffd560'); R(0, 34, 128, 3, '#2a2230'); R(0, 48, 128, 2, '#2a2230'); for (let i = 0; i < 6; i++) { R(6 + i * 18, 8, 15, 20, '#2a2230'); R(7 + i * 18, 9, 13, 18, '#5f95c8'); R(8 + i * 18, 10, 4, 1, '#d8f0fc'); if (i % 2) { R(9 + i * 18, 18, 9, 7, C.clay); R(11 + i * 18, 20, 1, 2, '#1b1210'); R(15 + i * 18, 20, 1, 2, '#1b1210'); } } R(113, 8, 12, 40, '#c8860e'); R(115, 10, 8, 16, '#5f95c8'); G.text(g, 'TOKEN BUS', 60, 39, { align: 'center', color: '#2a2230' }); R(0, 56, 128, 8, '#55401a'); });
  tex('chalk', 128, (g, R) => { R(0, 0, 128, 64, '#8a5a34'); R(3, 3, 122, 58, '#2c5a48'); G.text(g, 'DETENTION:', 8, 8, { color: '#e8f4e8' }); G.text(g, 'I WILL NOT PUSH TO MAIN\nI WILL NOT PUSH TO MAIN\nI WILL NOT PUSH TO MAIN\nI WILL NOT PUSH TO MA', 8, 21, { small: true, color: '#b8d8c4', lh: 9 }); });
  // ---- competition
  anim('crowd', 128, 4, 2, (g, R, f) => { R(0, 0, 128, 64, '#231a38'); for (let r = 0; r < 4; r++) { R(0, r * 16 + 14, 128, 2, '#3a2c58'); for (let i = 0; i < 8; i++) { const k = (i * 5 + r * 3) % 7; G.clawd(g, i * 16 + 8 + (r & 1) * 4, r * 16 + 15 - ((f + i + r) % 2 ? 2 : 0), { pose: k < 4 ? 'cheer' : 'stand', color: [C.clay, C.clayLight, C.clay, '#c4664a', C.clay, '#e08a68', C.clayDark][k], hat: ['', 'cap', '', 'party', '', 'phones', 'band'][k], hatColor: ['', '#3157d5', '', '', '', '', '#1fa99a'][k] }); } } });
  const banner = (n, bg, fg, a, b) => tex(n, 128, (g, R) => { R(0, 0, 128, 64, bg); R(0, 0, 128, 3, G.shade(bg, .35)); R(0, 61, 128, 3, G.shade(bg, -.35)); const [c, q] = G.canvas(128, 34); G.text(q, a, 64, 4, { align: 'center', color: fg, scale: 2, shadow: '#1a1020' }); G.text(q, b, 64, 25, { align: 'center', small: true, color: '#fff' }); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, 128, 64); });
  banner('adCola', '#c9362c', '#fff', 'COMPACT', 'COLA. 200K CALORIES, SUMMARISED'); banner('adWax', '#2b7f6d', C.gold, 'BUGWAX', 'SHIPS WITH KNOWN ISSUES'); banner('adCup', '#3b2a74', C.gold, 'CUP \'99', 'THE CONTEXT CUP. MIND THE LIMIT.');
  // ---- items and gear
  [...'CLAUDE'].forEach((ch, i) => tex('L' + i, 64, (g, R) => { G.text(g, ch, 17, 6, { scale: 7, color: '#6b3a10' }); const [c2, g2] = G.canvas(64, 64); G.text(g2, ch, 13, 3, { scale: 7, color: C.gold }); g2.globalCompositeOperation = 'source-atop'; g2.fillStyle = '#fff0b0'; g2.fillRect(0, 0, 64, 18); g2.fillStyle = '#f09a2c'; g2.fillRect(0, 42, 64, 22); g.drawImage(c2, 0, 0); }));
  tex('vhs', 64, (g, R) => { R(2, 14, 60, 38, '#17131c'); R(4, 16, 56, 34, '#2c2636'); R(12, 19, 40, 15, '#fff3d0'); G.text(g, 'SECRET', 32, 21, { small: true, align: 'center', color: C.red }); G.text(g, 'DO NOT TAPE', 32, 28, { small: true, align: 'center', color: '#333' }); for (const x of [18, 40]) { G.disc(g, x + 3, 42, 5, '#0c0a10'); R(x + 2, 39, 2, 7, '#fff'); R(x, 41, 6, 2, '#fff'); } });
  tex('crt', 64, (g, R) => { R(0, 0, 64, 64, '#d8cba8'); R(0, 0, 64, 3, '#f0e6c8'); R(6, 6, 52, 42, '#8c8064'); R(9, 9, 46, 36, '#1a2a8c'); G.text(g, 'C:\\>', 13, 14, { color: '#fff' }); R(13, 26, 6, 2, '#fff'); G.text(g, ':(', 38, 28, { color: '#8fb0ff' }); R(46, 53, 8, 5, '#a89c7c'); R(8, 54, 14, 1, '#a89c7c'); });
  tex('back', 64, (g, R) => { R(0, 0, 64, 64, C.clay); G.spark(g, 32, 32, 22, C.cream, .13); });
  const deck = (n, a, b, f) => tex(n, 128, (g, R) => { R(0, 0, 128, 64, a); for (let i = -64; i < 128; i += 24) for (let y = 0; y < 64; y++) R(i + y, y, 10, 1, b); f(g, R); });
  deck('deck0', '#d8322c', '#a82018', g => { G.disc(g, 64, 32, 25, '#fff'); G.spark(g, 64, 32, 22, C.clay); }); deck('deck1', '#3157d5', '#4a7af0', g => G.text(g, '14', 64, 16, { scale: 4, align: 'center', color: '#fff', outline: '#10205a' })); deck('deck2', '#1fa99a', '#38c8b4', g => G.text(g, '5-7-5', 64, 20, { scale: 3, align: 'center', color: '#fff', outline: '#0b4a44' })); deck('deck3', '#3a2c58', '#5b3fb8', g => G.text(g, 'MMXC', 64, 20, { scale: 3, align: 'center', color: C.gold, outline: '#160c24' })); deck('deck4', '#5fb6ff', '#8ad0ff', g => G.text(g, 'QUACK', 64, 20, { scale: 3, align: 'center', color: C.gold, outline: '#28425f' }));
}
/* painted skies, 512 wide, copied straight into the frame buffer */
const skies = {};
function sky(kind) {
  if (skies[kind]) return skies[kind]; const [c, g] = G.canvas(512, H + 40), R = (x, y, w, h, col) => G.rect(g, x, y, w, h, col); let sd = 3; const rn = n => (sd = sd * 16807 % 2147483647) % n;
  if (kind === 'day') {
    G.bands(g, 0, 0, 512, 190, ['#3f7fd8', '#5a9ae6', '#7ab6f0', '#a0d0f4', '#cfe6ee', '#ffe6c0']);
    for (let i = 0; i < 9; i++) { const x = rn(470), y = 14 + rn(60), n = 3 + rn(3); for (let k = 0; k < n; k++) { const r = 5 + rn(7); G.disc(g, x + k * 9, y, r, '#fff'); R(x + k * 9 - r, y + 3, r * 2, 3, '#d5e4f4'); } }
    for (let x = 0; x < 512; x += 2) { const h = 26 + 9 * sin(x * 2 * PI / 256) + 5 * sin(x * 2 * PI / 64); R(x, 150 - h, 2, 200, '#7fa6c8'); R(x, 162 - h * .7, 2, 200, '#5f9470'); }
    for (let i = 0; i < 26; i++) { const x = rn(500), h = 10 + rn(16), y = 146 + rn(8); R(x, y - h, 16, h + 20, ['#e8d8c0', '#d8a890', '#c8d0d8'][i % 3]); R(x - 1, y - h - 3, 18, 3, '#a8564a'); R(x + 3, y - h + 4, 3, 3, '#5f7f98'); R(x + 10, y - h + 4, 3, 3, '#5f7f98'); }
  } else {
    G.bands(g, 0, 0, 512, H + 40, kind === 'arena' ? ['#0d0a1c', '#17102e', '#231744', '#331f58', '#4a2a68'] : ['#1a1424', '#231c30', '#2c2540']);
    if (kind === 'arena') for (let i = 0; i < 160; i++) R(rn(512), rn(220), 1, 1, ['#fff', '#ffcb4d', '#ff7fb0'][i % 3]);
  }
  return skies[kind] = new Uint32Array(g.getImageData(0, 0, 512, H + 40).data.buffer);
}
function clearTo(bg) { const ox = floor(cam.x * .22 + 5120) & 511, oy = clamp(round(40 - (cam.y - 130) * .3), 0, 40); for (let y = 0; y < H; y++) { const r = (y + oy) * 512, n = min(W, 512 - ox); fb.set(bg.subarray(r + ox, r + ox + n), y * W); if (n < W) fb.set(bg.subarray(r, r + W - n), y * W + n); } zb.fill(0); }

/* ================================================================= LEVELS */
const QR = 70, QA = 84 * D2R, QH = QR * (1 - cos(QA)), QW = QR * sin(QA), DECK = 40;
const ARC = 1, END = 2, STAIR = 4;
/* bank(x,up,top,down,h,lanes,opts) = funbox / pyramid / plateau, with optional things on top of it */
const bank = (x, up, top, down, h, lanes, o = {}) => ({ x, up, top, down, h, lanes, ...o }), pit = (x, r, flat, tx) => ({ x, pit: r, flat, tx });
const rail = (z, ...pts) => ({ z, pts, kind: 'rail' }), ledge = (z, x0, x1, y, o = {}) => ({ z, pts: [[x0, y], [x1, y]], kind: 'ledge', ...o });
const LEVELS = [
  { id: 'farm', name: 'THE SERVER FARM', sub: 'WAREHOUSE, SOMEWHERE COLD', len: 1960, sky: 'dark', floor: 'concrete', song: 0, start: 170, secs: 120, goals: [8000, 30000, 90000],
    hint: 'THE TAPE: LEFT WALL, BACK LANE, WAY UP. CROUCH FIRST.',
    feats: [bank(330, 56, 70, 56, 24, [1], { tx: 'ply' }), bank(520, 60, 0, 60, 30, [2], { tx: 'plyTeal' }), bank(690, 52, 0, 34, 20, [0], { tx: 'plyRed' }), pit(800, 46, 90, 'grate'),
      bank(1090, 70, 330, 74, 34, [1, 2], { tx: 'concrete', side: 'dock', stairs: 1, sub: [bank(1240, 44, 46, 44, 20, [2], { tx: 'plyBlue' })] }), bank(1130, 54, 0, 54, 24, [0], { tx: 'plyRed' }), bank(1640, 56, 40, 56, 26, [1], { tx: 'plyTeal' })],
    rails: [rail(70, [372, 42], [470, 42]), ledge(47.5, 540, 680, 15, { tex: 'rack' }), rail(115, [780, 18], [1000, 18]), ledge(47.5, 1160, 1490, 34, { bare: 1 }), rail(92.5, [1400, 52], [1494, 52], [1568, 18]), rail(47.5, [1600, 20], [1660, 34], [1770, 34]), ledge(92.5, 200, 310, 14, { tex: 'rack' })],
    letters: [[250, 1, 12], [421, 1, 62], [890, 0, 36], [890, 2, 44], [1330, 0, 62], [1960 - DECK - 4, 1, 112]], monitors: [[560, 0], [640, 1], [1040, 2], [1545, 0], [1500, 1, 0]], tape: [DECK + 5, 2, 158],
    gaps: [['HOT AISLE GAP', 796, 990, 0, 600], ['PIPELINE', 796, 990, 2, 300], ['LOADING ERROR', 1470, 1590, -1, 400]], door: [1700, 2] },
  { id: 'school', name: 'TOKEN HIGH', sub: "RECESS. DON'T TELL THE LINTER.", len: 2240, sky: 'day', floor: 'asphalt', song: 1, start: 170, secs: 120, goals: [10000, 50000, 140000],
    hint: 'THE TAPE: ON TOP OF THE TOKEN BUS. GRIND THE GUTTER.',
    feats: [bank(300, 54, 50, 54, 24, [0], { tx: 'plyBlue' }), bank(500, 84, 420, 92, 42, [1, 2], { tx: 'concrete', side: 'brick', stairs: 1, sub: [bank(690, 50, 0, 50, 22, [1], { tx: 'plyRed' })] }), bank(860, 56, 0, 56, 24, [0], { tx: 'plyTeal' }), pit(1270, 50, 120, 'pool'),
      bank(1590, 60, 60, 60, 28, [1], { tx: 'plyBlue' }), bank(1800, 58, 0, 58, 30, [0], { tx: 'plyRed' })],
    rails: [rail(92.5, [985, 60], [1004, 60], [1096, 18], [1130, 18]), rail(47.5, [990, 58], [1004, 58], [1096, 16], [1120, 16]), ledge(47.5, 420, 560, 15, { tex: 'trim', wide: 1 }), rail(25, [560, 18], [700, 18]), ledge(47.5, 600, 850, 42, { bare: 1 }), rail(70, [1250, 20], [1490, 20]), rail(128, [1600, 50], [1790, 50]), rail(70, [1632, 46], [1728, 46]), ledge(92.5, 1850, 2010, 15, { tex: 'trim', wide: 1 })],
    letters: [[379, 0, 58], [740, 1, 98], [1050, 1, 62], [1370, 1, 42], [1858, 0, 60], [2240 - DECK - 4, 2, 112]], monitors: [[250, 1], [760, 2], [900, 0], [1180, 1], [1760, 1]], tape: [1768, 2, 70],
    gaps: [['THE 8-BIT SET', 1000, 1096, -1, 500], ['DEEP END OF LEARNING', 1266, 1488, -1, 800], ['BUS FACTOR 1', 1590, 1640, 2, 400]], door: null },
  { id: 'comp', name: 'THE CONTEXT CUP', sub: '3 HEATS. 3 JUDGES. 1 WINDOW.', len: 1180, sky: 'arena', floor: 'arena', song: 2, start: 250, secs: 45, goals: null,
    feats: [bank(480, 58, 90, 58, 28, [1], { tx: 'plyRed' }), bank(380, 54, 0, 54, 26, [2], { tx: 'plyBlue' }), bank(720, 54, 0, 54, 26, [0], { tx: 'plyTeal' })],
    rails: [rail(70, [524, 46], [642, 46]), ledge(47.5, 250, 420, 15, { tex: 'trim', wide: 1 }), rail(92.5, [700, 18], [880, 18]), rail(25, [470, 20], [640, 20])], letters: [], monitors: [], tape: null, gaps: [['TRIPLE NESTED GAP', 520, 650, 1, 400]], door: null }
];
function makePath(def, lane) { // the ground of one lane as a line of points measured by distance travelled
  const X = [0], Y = [QH], fl = [], tx = [], sd = []; let base = 0;
  const to = (x, y, f = 0, t = def.floor, s = 'frame') => { X.push(x); Y.push(y); fl.push(f); tx.push(t); sd.push(s); };
  const arc = (x0, y0, R, dir, up, f, t) => { const n = 9; for (let i = 1; i <= n; i++) { const a = QA * (up ? i : n - i) / n; to(x0 + dir * (up ? R * sin(a) : R * sin(QA) - R * sin(a)), y0 + R * (1 - cos(a)), ARC | f, t); } };
  to(DECK, QH, 0, 'ply'); arc(DECK, 0, QR, 1, false, END, 'ply');
  const place = list => { for (const f of list.filter(f => f.pit || f.lanes.includes(lane)).sort((a, b) => a.x - b.x)) {
    to(f.x, base, 0, base ? f.under || def.floor : def.floor);
    if (f.pit) { const r = f.pit, d = r * (1 - cos(QA)), w = r * sin(QA); arc(f.x, -d, r, 1, false, 0, f.tx); to(f.x + w + f.flat, -d, 0, f.tx); arc(f.x + w + f.flat, -d, r, 1, true, 0, f.tx); }
    else { to(f.x + f.up, base + f.h, 0, f.tx, f.side); if (f.top) { if (f.sub) { base += f.h; place(f.sub); base -= f.h; } to(f.x + f.up + f.top, base + f.h, 0, f.tx, f.side); } to(f.x + f.up + f.top + f.down, base, f.stairs ? STAIR : 0, f.stairs ? 'steps' : f.tx, f.side); }
  } };
  place(def.feats); to(def.len - DECK - QW, 0); arc(def.len - DECK - QW, 0, QR, 1, true, END, 'ply'); to(def.len, QH, 0, 'ply');
  const s = [0], ang = []; for (let i = 1; i < X.length; i++) { s.push(s[i - 1] + hypot(X[i] - X[i - 1], Y[i] - Y[i - 1])); ang.push(atan2(Y[i] - Y[i - 1], X[i] - X[i - 1])); }
  return { X, Y, fl, tx, sd, s, ang, n: fl.length, len: s[s.length - 1] };
}
/* where am I on this path? answers land in these */
let hX = 0, hY = 0, hA = 0, hI = 0;
function atS(p, s) { s = clamp(s, 0, p.len); let i = 0; while (i < p.n - 1 && p.s[i + 1] <= s) i++; const k = (s - p.s[i]) / (p.s[i + 1] - p.s[i] || 1); hX = lerp(p.X[i], p.X[i + 1], k); hY = lerp(p.Y[i], p.Y[i + 1], k); hA = p.ang[i]; hI = i; }
function atX(p, x) { let i = 0; while (i < p.n - 1 && p.X[i + 1] <= x) i++; const k = clamp((x - p.X[i]) / (p.X[i + 1] - p.X[i] || 1), 0, 1); hX = x; hY = lerp(p.Y[i], p.Y[i + 1], k); hA = p.ang[i]; hI = i; return lerp(p.s[i], p.s[i + 1], k); }
const built = {};
function buildLevel(def) {
  if (built[def.id]) return built[def.id]; const m = new Mesh(), L = { def, m, paths: [0, 1, 2].map(i => makePath(def, i)) }, len = def.len, T = TX;
  const farm = def.id === 'farm', school = def.id === 'school', comp = def.id === 'comp';
  m.light = farm ? (x, y, z) => { const d = ((x + 120) % 240 - 120) / 105; return 3 * max(0, 1 - d * d) - 1.6 - max(0, y - 120) * .012; } : comp ? (x, y) => { const d = ((x + 95) % 190 - 95) / 80; return 2.6 * max(0, 1 - d * d) - .9 - max(0, y - 150) * .01; } : (x, y) => y > 100 ? 1 : .6;
  // ground tops
  L.paths.forEach((p, li) => { const z0 = EDGE[li], z1 = EDGE[li + 1]; for (let i = 0; i < p.n; i++) { const a = p.ang[i], len2 = p.s[i + 1] - p.s[i], n = Math.ceil(len2 / 30), l = 4.4 + 6.2 * cos(a) + 2.6 * sin(a), t = T[p.tx[i]] || T.concrete; for (let k = 0; k < n; k++) { const u0 = p.s[i] + len2 * k / n, u1 = p.s[i] + len2 * (k + 1) / n; atS(p, u0 + .001); const xa = lerp(p.X[i], p.X[i + 1], k / n), ya = lerp(p.Y[i], p.Y[i + 1], k / n), xb = lerp(p.X[i], p.X[i + 1], (k + 1) / n), yb = lerp(p.Y[i], p.Y[i + 1], (k + 1) / n), v0 = li * 32, v1 = v0 + 31.9; m.quad(t, [[xa, ya, z1, u0, v1], [xb, yb, z1, u1, v1], [xb, yb, z0, u1, v0], [xa, ya, z0, u0, v0]], l - (p.fl[i] & ARC ? .6 : 0)); } } });
  // side faces wherever a lane stands taller than the one in front of it
  for (let li = 0; li < 3; li++) { const p = L.paths[li], q = li ? L.paths[li - 1] : null, xs = [...new Set([...p.X, ...(q ? q.X : [])])].sort((a, b) => a - b), full = []; for (let i = 0; i + 1 < xs.length; i++) for (let x = xs[i]; x < xs[i + 1] - .01; x += 40) full.push([x, min(xs[i + 1], x + 40)]);
    for (const [xa, xb] of full) { atX(p, xa + .001); const ya = hY; const sdn = p.sd[hI]; atX(p, xb - .001); const yb = hY; let qa = -80, qb = -80; if (q) { atX(q, xa + .001); qa = hY; atX(q, xb - .001); qb = hY; } if (ya <= qa + .1 && yb <= qb + .1) continue; const top = max(ya, yb), t = q ? T[sdn] || T.frame : T.cut, y1a = max(ya, qa), y1b = max(yb, qb); m.quad(t, [[xa, y1a, EDGE[li], xa, q ? top - y1a : 0], [xb, y1b, EDGE[li], xb, q ? top - y1b : 0], [xb, qb, EDGE[li], xb, q ? top - qb : y1b - qb], [xa, qa, EDGE[li], xa, q ? top - qa : y1a - qa]], q ? 7.6 : 8); } }
  // steel coping, end walls
  const steel = ramp('#c9d2de'), cope = (x, y) => m.box(x - 1.5, y - 1.5, EDGE[0], 3, 3, 135, steel, { l: 11 });
  cope(DECK, QH); cope(len - DECK, QH); for (const f of def.feats) if (f.pit) { cope(f.x, 0); cope(f.x + 2 * f.pit * sin(QA) + f.flat, 0); }
  const side = (x, t, l) => { for (let y = QH - 2; y < 360; y += 64) for (let i = 0; i < 3; i++) m.quad(t, [[x, y + 64, EDGE[i], i * 45, 0], [x, y + 64, EDGE[i + 1], i * 45 + 45, 0], [x, y, EDGE[i + 1], i * 45 + 45, 64], [x, y, EDGE[i], i * 45, 64]], l); };
  if (!school) { side(0, T.tin, 7); side(len, T.tin, 6); } else { const w = (x, l) => { for (let i = 0; i < 3; i++) m.quad(T.brick, [[x, 130, EDGE[i], i * 45, 0], [x, 130, EDGE[i + 1], i * 45 + 45, 0], [x, QH, EDGE[i + 1], i * 45 + 45, 68], [x, QH, EDGE[i], i * 45, 68]], l); }; w(0, 9); w(len, 6); }
  // rails and ledges
  L.rails = def.rails.map(r => { const s = [0]; for (let i = 1; i < r.pts.length; i++) s.push(s[i - 1] + hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1])); return { ...r, s, len: s[s.length - 1], x0: r.pts[0][0], x1: r.pts[r.pts.length - 1][0] }; });
  const floorAt = (x, z) => { atX(L.paths[clamp(floor((z - EDGE[0]) / 45), 0, 2)], x); return hY; }, red = ramp(comp ? '#ffcb4d' : school ? '#5fb6ff' : '#e0762f'), post = ramp('#6d7488');
  for (const r of L.rails) {
    if (r.kind === 'ledge' && !r.bare) { const y0 = floorAt(r.x0 + 5, r.z - 1), d = r.wide ? 14 : 12; m.box(r.x0, y0, r.z - d / 2, r.x1 - r.x0, r.pts[0][1] - y0 - 2, d, { front: T[r.tex], top: T[r.tex === 'rack' ? 'rackSide' : r.tex], side: T[r.tex === 'rack' ? 'rackSide' : r.tex] }, { l: 9 }); m.box(r.x0 - 1, r.pts[0][1] - 2, r.z - d / 2 - 1, r.x1 - r.x0 + 2, 2, d + 2, steel, { l: 11 }); continue; }
    if (r.bare) { m.box(r.x0, r.pts[0][1] - 1, r.z - 1, r.x1 - r.x0, 2, 3, ramp('#ffcb4d'), { l: 11 }); continue; }
    for (let i = 1; i < r.pts.length; i++) { const [xa, ya] = r.pts[i - 1], [xb, yb] = r.pts[i]; m.quad(red, [[xa, ya, r.z + 1.5], [xb, yb, r.z + 1.5], [xb, yb, r.z - 1.5], [xa, ya, r.z - 1.5]], 13); m.quad(red, [[xa, ya, r.z - 1.5], [xb, yb, r.z - 1.5], [xb, yb - 3, r.z - 1.5], [xa, ya - 3, r.z - 1.5]], 9); }
    if (r.z < 126) { const n = max(1, round(r.len / 62)); for (let i = 0; i <= n; i++) { const x = lerp(r.x0 + 3, r.x1 - 3, i / n); let k = 0; while (k < r.pts.length - 2 && x > r.pts[k + 1][0]) k++; const y = lerp(r.pts[k][1], r.pts[k + 1][1], (x - r.pts[k][0]) / (r.pts[k + 1][0] - r.pts[k][0])) - 3, y0 = floorAt(x, r.z - .5); if (y0 > -10) m.box(x - 1, y0, r.z - 1, 2, y - y0, 2, post, { l: 8 }); } }
  }
  dress(L, m, def, floorAt); L.m.done(); return built[def.id] = L;
}
/* everything behind the back lane: set dressing */
function dress(L, m, def, floorAt) {
  const T = TX, z = 137.5, len = def.len, g = ramp;
  if (def.id === 'farm') {
    for (let x = 0; x < len; x += 64) { m.wall(T.tin, x, x + 64, 64, 128, z + 12, 8); m.wall((x / 64) % 3 === 1 ? T.window : T.tin, x, x + 64, 128, 192, z + 12, 9); m.wall(T.tin, x, x + 64, 192, 420, z + 12, 5); }
    m.wall(T.tinLow, 0, len, -44, 64, z + 12, 8.5, { v: 20 });
    for (const [a, n] of [[190, 3], [700, 2], [1010, 1], [1800, 1]]) for (let i = 0; i < n; i++) m.box(a + i * 44, 0, z + .5, 42, 76, 11, { front: T.rack, top: T.rackSide, side: T.rackSide }, { l: 10, pic: 1 });
    for (let i = 0; i < 6; i++) if (i !== 2 && i !== 3) m.box(1180 + i * 44, 34, z + .5, 42, 72, 11, { front: T.rack, top: T.rackSide, side: T.rackSide }, { l: 10, pic: 1 });
    m.pic(T.mural, 346, 2, 156, 78, z + 11, 10.5); m.pic(T.shutter, 1508, 0, 88, 74, z + 11, 10); m.pic(T.staff, 1700 - 21, 0, 42, 58, z + 11, 11); m.pic(T.posterHang, 560, 36, 78, 78, z + 11, 11); m.pic(T.posterLost, 1056, 44, 78, 78, z + 11, 11); m.pic(T.posterBand, 1272, 46, 78, 78, z + 11, 11); m.pic(T.posterBand, 96, 30, 78, 78, z + 11, 11);
    for (let x = 120; x < len; x += 240) { m.box(x - 1, 184, 69, 2, 80, 2, g('#20202c')); m.box(x - 16, 176, 58, 32, 8, 24, { front: g('#3f5a4a'), top: g('#2c4236'), side: g('#2c4236') }); m.box(x - 12, 173, 61, 24, 3, 18, g('#fff3c0'), { l: 14 }); }
    for (let x = 60; x < len; x += 120) if (x !== 420) m.box(x - 4, 0, z + 8, 8, 260, 4, g('#59627c'), { l: 8 });
    m.box(0, 214, 100, len, 10, 10, g('#4a5270'), { l: 7, step: 120 }); // cable tray
    for (const [x, c] of [[505, '#3157d5'], [990 + 20, '#c9362c'], [1830, '#3157d5']]) { m.box(x, 0, z - 13, 15, 20, 12, g(c), { l: 10 }); m.box(x - 1, 14, z - 14, 17, 2, 14, g('#dfe6ee'), { l: 10 }); }
  } else if (def.id === 'school') {
    const roof = 104, brk = x => x < 470 || x > 1130;
    for (let x = 0; x < 1240; x += 64) { const y0 = brk(x) ? 0 : 42; m.wall(T.brick, x, x + 64, y0, y0 + 24, z + 6, 9, { v: 40 }); m.pic((x / 64) % 5 === 3 ? T.brick : T.brickWin, x, y0 + 24, 64, 64, z + 6, 9.5); m.wall(T.trim, x, x + 64, y0 + 88, y0 + 98, z + 3, 11, { vs: 5 }); m.box(x, y0 + 98, z + 3, 64, 3, 20, g('#8d8494'), { l: 9, step: 64 }); }
    for (let x = 500; x < 1130; x += 64) m.wall(T.brick, x, min(1130, x + 64), 0, 42, z + 6, 8);
    m.box(706, 42, z - 8, 8, 92, 8, g('#efe4cc'), { l: 11 }); m.box(846, 42, z - 8, 8, 92, 8, g('#efe4cc'), { l: 11 }); m.pic(T.doors, 750, 42, 60, 62, z + 4, 11); m.box(700, 134, z - 12, 160, 6, 24, g('#efe4cc'), { l: 11 }); m.pic(T.sign, 704, 140, 152, 74, z - 8, 11); // front doors
    m.pic(T.lockers, 180, 0, 64, 52, z + 3, 10); m.pic(T.lockers, 244, 0, 64, 52, z + 3, 10); m.pic(T.chalk, 312, 10, 156, 78, z + 3, 11); m.pic(T.posterLost, 1138, 20, 78, 78, z + 3, 11); m.pic(T.posterHang, 612, 54, 78, 78, z + 3, 11);
    m.wall(T.hedge, 1240, len, 0, 34, z + 4, 10); for (let x = 1240; x < len; x += 128) { m.wall(T.hedge, x, x + 60, 34, 40, z + 4, 11); }
    for (const x of [1265, 1420, 1545, 1880, 1990, 2100]) { m.box(x, 0, z + 9, 9, 60, 8, g('#7a4a2c'), { l: 8 }); m.box(x - 24, 56, z + 1, 58, 34, 22, T.hedge, { l: 10 }); m.box(x - 14, 90, z + 4, 38, 20, 16, T.hedge, { l: 11 }); }
    m.box(1600, 8, z - 6, 190, 42, 30, { front: T.bus, top: g('#f4c04a'), side: T.brick }, { l: 10.5, pic: 1 }); m.box(1790, 8, z - 6, 26, 30, 30, g('#e8a820'), { l: 10 }); for (const x of [1625, 1752]) m.box(x, 0, z - 8, 20, 17, 8, g('#2a2630'), { l: 8 }); // the token bus
    m.box(130, 0, z - 6, 3, 128, 3, g('#c9d2de')); m.box(133, 100, z - 5, 40, 24, 1, g(C.clay), { l: 11 }); // flag pole
    for (const x of [1160, 2030]) { m.box(x, 0, z - 14, 16, 24, 14, g('#2f8f5a'), { l: 10 }); m.box(x - 1, 22, z - 15, 18, 3, 16, g('#24704a'), { l: 10 }); }
  } else {
    const ads = [T.adCola, T.adCup, T.adWax]; for (let x = 5, i = 0; x < len - 100; x += 156, i++) m.pic(ads[i % 3], x, 0, 156, 40, z + 2, 10.5); m.wall(ramp('#160c24'), 0, len, 40, 43, z + 2, 9); m.wall(ramp('#3b2a74'), 0, len, 0, 40, z + 3, 9);
    for (let r = 0; r < 3; r++) for (let x = -64; x < len + 64; x += 128) { const y = 42 + r * 62; m.pic(T.crowd, x, y, 128, 62, z + 6 + r * 14, 5.4 - r * 1.1); }
    for (let x = -64; x < len + 64; x += 64) m.wall(g('#2c2046'), x, x + 64, 222, 236, z + 40, 9);
    for (let x = 95; x < len; x += 190) { m.box(x - 14, 228, 110, 28, 12, 10, g('#59627c')); m.box(x - 11, 225, 111, 22, 4, 8, g('#fff8dc'), { l: 14 }); }
  }
}

/* ================================================================= TABLES */
const SKATERS = [
  { name: 'TONY CLAWK', bio: "THE BIRDCLAW HIMSELF.\nLANDED THE 900K CONTEXT\nWINDOW. ONCE.", air: 7, spd: 6, bal: 6, spin: 7, col: C.clay, hat: 'helmet', hc: '#26262e', deck: 'deck0', scale: 1 },
  { name: 'SONNET SLAMS', bio: 'FOURTEEN LINES, NO BAILS.\nMOSTLY RHYMES "GRIND"\nWITH "UNDEFINED".', air: 6, spd: 6, bal: 9, spin: 5, col: '#e08a66', hat: 'band', hc: '#3157d5', deck: 'deck1', scale: 1 },
  { name: 'HAIKU HEELFLIP', bio: 'VERY SMALL AND FAST\nSPINS BEFORE YOU FINISH THE\nSENTENCE. REFRIGERATOR.', air: 5, spd: 9, bal: 4, spin: 9, col: '#e59068', hat: 'cap', hc: '#1fa99a', deck: 'deck2', scale: .86 },
  { name: 'OPUS ONE-EIGHTY', bio: 'THINKS ABOUT THE TRICK FOR\nNINETY SECONDS. THEN DOES\nIT PERFECTLY.', air: 9, spd: 5, bal: 7, spin: 5, col: '#c4603f', hat: 'shades', hc: '#5b3fb8', deck: 'deck3', scale: 1.12 },
  { name: 'THE RUBBER DUCK', bio: 'LISTENS WHILE YOU EXPLAIN\nTHE TRICK. SOMEHOW YOU FIX\nIT YOURSELF. QUACK.', air: 8, spd: 8, bal: 8, spin: 8, col: '#ffcb3a', hat: 'duck', hc: '#f08a24', deck: 'deck4', scale: .95, secret: 1 }
];
/* flips: board turns (roll about its length, yaw, pitch end over end), frames */
const FLIPS = { '': ['CLICKFLIP', 100, 1, 0, 0, 20], l: ['BITFLIP', 120, 1, 0, 0, 20], r: ['SHELLFLIP', 120, -1, 0, 0, 20], u: ['P=NP IMPOSSIBLE', 200, 0, 0, 1, 25], d: ['GIT PUSH SHOVE-IT', 130, 0, 1, 0, 19], ul: ['HARD-CODED FLIP', 250, 1, .5, 1, 27], ur: ['VARIABLE FLIP', 220, -1, .5, 0, 24], dl: ['360 REFACTOR FLIP', 300, 1, 1, 0, 28], dr: ['DOUBLE CLICKFLIP', 280, 2, 0, 0, 28] };
/* grabs: body tilt z, tilt x, board lift, board yaw, board roll, which arm (0 back, 1 front, 2 both) */
const GRABS = { '': ['INDY-PENDENT CLAUSE', 200, .25, .35, 3, 0, .3, 1], l: ['MELON.MAP()', 220, -.35, .3, 3, -.3, .3, 0], r: ['METHOD()', 240, .5, -.5, 5, .3, -.6, 0], u: ['NULL GRAB', 230, -.55, .2, 4, 0, 0, 1], d: ['TAIL -F GRAB', 230, .6, .2, 4, 0, 0, 0], ul: ['STALE CACHE', 300, .2, -.6, 3, .5, -.5, 0], ur: ['MUTE ALL', 280, -.3, .5, 4, .8, .4, 1], dl: ['CANNONBALL.JS', 320, .1, .8, 6, 0, .2, 2], dr: ['SHIP IT AIR', 340, 1.1, .1, 5, 0, 0, 2] };
const GRINDS = { '': ['50-50 (FLAKY)', 100, 0, 0], u: ['NODE GRIND', 130, -.3, 0], d: ['TAIL CALL GRIND', 130, .3, 0], l: ['KEYBOARDSLIDE', 150, 0, 1.5], r: ['KEYBOARDSLIDE', 150, 0, 1.5], ul: ['CROOKED MERGE', 200, -.25, .45], ur: ['CROOKED MERGE', 200, -.25, .45], dl: ['BLUNT FEEDBACK', 220, .5, 1.4], dr: ['BLUNT FEEDBACK', 220, .5, 1.4] };
const SPECIALS = { duck: ['THE RUBBER DUCK', 2500], window: ['THE CONTEXT WINDOW 900', 4000], rainbow: ['RAINBOW TABLE FLIP', 2000], deploy: ['FRIDAY DEPLOY GRIND', 2000] };
const BAILS = ['SEGFAULT!', 'STACK OVERFLOW!', 'KERNEL PANIC!', 'UNHANDLED EXCEPTION!', 'WORKS ON MY MACHINE...', 'YOU MEANT TO DO THAT.', 'GREAT QUESTION. OW.', "YOU'RE ABSOLUTELY RIGHT,\nTHAT HURT."];
const VERBS = ['PERCOLATING', 'CLAUDING', 'SKEDADDLING', 'SCUTTLING', 'NOODLING', 'WAXING BOARDS', 'GRINDING BEANS'];
const TIPS = ["THE OLLIE WAS INVENTED IN 1978. YOUR OLLIE WAS INVENTED JUST NOW.", 'DO NOT REMOVE CARTRIDGE WHILE CLAWD IS IN THE AIR.', 'MEMORY CARD FULL? DELETE YOUR BROTHER\'S SAVE.', 'PADS ARE COOL. TELL YOUR MUM WE SAID SO.', 'IF THE GAME SKIPS, PUT THE CONSOLE UPSIDE DOWN.', 'PRESS SELECT TO CHANGE THE TAPE IN THE BOOMBOX.'];

/* ================================================================= MUSIC (three garage bands, all of them Clawd) */
const rep = (s, n) => Array(n).fill(s).join(' '), CH = { G: ['G2', 'G3+D4', 'G3+B3+D4'], D: ['D2', 'D3+A3', 'A3+D4+F#4'], Em: ['E2', 'E3+B3', 'G3+B3+E4'], C: ['C2', 'C3+G3', 'G3+C4+E4'], Dm: ['D2', 'D3+A3', 'A3+D4+F4'], Gm: ['G2', 'G3+D4', 'G3+Bb3+D4'], A: ['A2', 'A2+E3', 'A3+C#4+E4'], Bb: ['Bb2', 'Bb2+F3', 'Bb3+D4+F4'], F: ['F2', 'F2+C3', 'A3+C4+F4'], Am: ['A2', 'A2+E3', 'A3+C4+E4'], E: ['E2', 'E3+B3', 'G#3+B3+E4'] };
const chug = prog => prog.split(' ').map(c => rep(CH[c][1] + ':2', 6) + ` ${CH[c][1]}:4`).join(' | '), bass8 = prog => prog.split(' ').map(c => rep(CH[c][0] + ':2', 8)).join(' | '), skank = prog => prog.split(' ').map(c => rep(`-:2 ${CH[c][2]}:1 -:1`, 4)).join(' | ');
const walk = prog => prog.split(' ').map(c => { const r = CH[c][0], u = r.replace(/\d/, d => +d + 1); return `${r}:4 ${u}:2 ${r} ${r}:4 ${u}`; }).join(' | ');
const punk = 'k:2 h s k k h s h', fill = 'k:2 s s:1 s s s t:2 t t:1 t sc:2', ska = 'k:2 o ks o k o ks o';
const SONGS = [
  { name: 'STACK TRACE', by: 'THE NULL POINTERS', bpm: 184, ch: [
    { wave: 'pulse25', vol: .13, notes: 'D5:3 D5 B4:2 D5:4 E5 | D5:3 A4 B4:2 A4:8 | G5:3 G5 F#5:2 E5:4 D5 | E5:3 D5 C5:2 E5:8 | D5:3 D5 B4:2 D5:4 G5 | A5:3 F#5 D5:2 F#5:8 | G5:2 F#5 E5 D5 E5:4 B4 | C5:2 D5 E5 G5 E5:8 | G5:6 E5:2 G5:4 A5 | A5:6 F#5:2 D5:8 | B5:6 G5:2 D5:4 G5 | G5:4 F#5 E5:8 | E5:2 E5 G5 E5 D5:4 C5 | E5:2 E5 G5 A5 G5:8 | F#5:4 A5 D6:8 | C6:2 A5 F#5 D5 A4:8' },
    { wave: 'saw', vol: .1, gate: .7, notes: chug('G D Em C G D Em C C D G Em C C D D') }, { wave: 'tri', vol: .28, gate: .8, notes: bass8('G D Em C G D Em C C D G Em C C D D') }, { wave: 'drums', vol: .22, notes: rep(punk, 7) + ' ' + fill }] },
  { name: 'GARBAGE COLLECTION DAY', by: 'SKA TISSUE & THE HEAP', bpm: 152, ch: [
    { wave: 'pulse25', vol: .13, vib: .008, notes: 'A4:2 - D5 - F5:4 E5:2 D5 | A5:6 F5:2 D5:4 -:4 | Bb5:2 - A5 - G5:4 F5:2 E5 | A4:2 C#5 E5 G5 F5:4 E5 | D5:2 - F5 - A5:4 G5:2 F5 | D5:6 F5:2 Bb5:8 | C6:4 Bb5:2 A5 G5:4 E5 | A5:2 G5 E5 C#5 D5:8 | F5:4 D5:2 F5:6 G5:4 | G5:4 E5:2 G5:6 A5:4 | A5:2 A5 G5 F5 D5:8 | -:4 D5:2 F5 A5:4 D6 | D6:4 Bb5:2 F5:6 D5:4 | E5:2 G5 C6 G5 E5:8 | C#5:4 E5 A5 G5 | A5:2 - A5 - A4:8' },
    { wave: 'square', vol: .09, notes: skank('Dm Dm Gm A Dm Bb C A Bb C Dm Dm Bb C A A') }, { wave: 'tri', vol: .3, notes: walk('Dm Dm Gm A Dm Bb C A Bb C Dm Dm Bb C A A') }, { wave: 'drums', vol: .2, notes: rep(ska, 7) + ' k:2 o ks o s:1 s t t s:2 oc' }] },
  { name: 'SHIP IT FRIDAY', by: 'ROLLBACK SEASON', bpm: 176, ch: [
    { wave: 'pulse25', vol: .13, notes: 'A5:2 A5 - A5 G5 A5 C6:4 | A5:6 F5:2 C5:8 | G5:2 G5 - G5 E5 G5 C6:4 | B5:6 G5:2 D5:8 | E5:2 A5 C6 E6 D6:4 C6 | A5:4 C6:2 A5 F5:8 | G#5:4 B5 E6:8 | D6:2 C6 B5 G#5 E5:8 | C6:4 A5:2 C6:6 A5:4 | B5:4 G5:2 B5:6 D6:4 | C6:2 C6 B5 A5 E5:8 | A5:2 B5 C6 E6 C6:8 | F5:2 A5 C6 A5 F5:4 A5 | G5:2 B5 D6 B5 G5:4 B5 | C6:2 C6 - C6 B5 G5 E5:4 | G#5:4 B5 D6 E6' },
    { wave: 'saw', vol: .1, gate: .7, notes: chug('Am F C G Am F E E F G Am Am F G C E') }, { wave: 'tri', vol: .28, gate: .8, notes: bass8('Am F C G Am F E E F G Am Am F G C E') }, { wave: 'drums', vol: .22, notes: rep(punk, 7) + ' ' + fill }] },
  { name: 'LOADING SCREEN SUMMER', by: 'CLAWD & THE BAD SECTORS', bpm: 160, ch: [
    { wave: 'pulse25', vol: .14, notes: 'E5:2 G5 G5:4 A5:2 G5 E5:4 | D5:2 D5 E5 D5 B4:8 | C5:2 E5 E5:4 G5:2 E5 C5:4 | A4:4 C5 F5:8 | G5:2 G5 A5 G5 E5:4 C6 | B5:6 G5:2 D5:8 | A5:4 G5:2 E5 C5:4 E5 | F5:4 E5 D5 G4 | A5:2 C6 C6:4 A5:2 G5 F5:4 | G5:2 B5 B5:4 D6:2 B5 G5:4 | E5:2 G5 C6 G5 E5:8 | A5:4 E5 C5:8 | F5:2 F5 A5 F5 C6:4 A5 | G5:2 G5 B5 G5 D6:4 B5 | A5:2 F5 D5 F5 A5:4 D6 | B5:4 A5:2 G5 D5:4 F5:4' },
    { wave: 'square', vol: .08, notes: skank('C G Am F C G Am G F G C Am F G Dm G') }, { wave: 'tri', vol: .28, notes: walk('C G Am F C G Am G F G C Am F G Dm G') }, { wave: 'drums', vol: .2, notes: rep(ska, 3) + ' ' + fill }] }
];
const SONG_TITLE = SONGS[3];
/* ================================================================= THE CARTRIDGE */
function create(api) {
  buildTextures(); if (!img) { img = new ImageData(W, H); fb = new Uint32Array(img.data.buffer); zb = new Float32Array(W * H); }
  const logo = makeLogo();
  let scene = 'title', t = 0, tick = 0, shake = 0, L = null, p = null, run = null, demo = false, sel = 0, lv = 0, menuT = 0, fade = 0, after = null;
  let cup = null, winPage = 0, konami = false, moon = false, discoT = 0, songI = 0, boxT = 0, songName = null;
  const flags = { big: false }, parts = [], pops = []; let msg = '', msgT = 0;
  /* ------------ progress, kept on the "memory card" */
  const prog = api.save.get('prog', { farm: [0, 0, 0, 0, 0, 0], school: [0, 0, 0, 0, 0, 0], medal: 0, runs: 0, coach: 0 }), saveProg = () => api.save.set('prog', prog);
  const total = () => prog.farm.reduce((a, b) => a + b, 0) + prog.school.reduce((a, b) => a + b, 0), need = [0, 2, 5];
  sel = clamp(api.save.get('skater', 0), 0, 4); if (sel === 4 && !prog.medal) sel = 0;
  const roster = () => prog.medal ? 5 : 4;
  /* ------------ input: a person, or the attract-mode ghost */
  const ghost = { k: {}, o: {}, plan: 0, wait: 40 };
  const I = { h: b => demo ? !!ghost.k[b] : api.held(b), p: b => demo ? !!ghost.k[b] && !ghost.o[b] : api.pressed(b), r: b => demo ? !ghost.k[b] && !!ghost.o[b] : api.released(b) };
  const sfx = n => { if (!demo) api.sfx(n); }, tone = o => { if (!demo) api.tone(o); };
  const quack = () => { tone({ wave: 'saw', f: 620, f2: 380, d: .09, v: .2 }); tone({ wave: 'pulse12', f: 540, f2: 300, d: .13, v: .18, delay: .08 }); };
  const S = () => SKATERS[sel];

  /* ================= THE SKATER ================= */
  const GRAV = () => moon ? .1 : .205;
  const path = () => L.paths[p.lane];
  function newRun(i, isDemo) {
    lv = i; L = buildLevel(LEVELS[i]); demo = !!isDemo; const d = L.def; parts.length = pops.length = 0;
    p = { mode: 'ground', lane: 1, z: LZ[1], x: d.start, y: 0, s: 0, v: 0, vx: 0, vy: 0, dir: 1, a: 0, yaw: 0, yawV: 0, spin: 0, vert: 0, charge: 0, crouch: 0, dirs: [], air: 0, flip: null, grab: null, spec: null, man: null, bal: 0, balV: 0, balT: 0, rail: null, gBuf: 0, pop: 0, lock: 0, rev: 0, bailT: 0, rot: 0, blink: 0, push: 0, land: 0, sketch: 0, oy: 0, look: 1, board: null, wasVert: 0, gx0: 0, eyeT: 0, back: 0 };
    p.s = atX(path(), p.x);
    run = { lane0: 1, time: d.secs * 60, score: 0, shown: 0, spec: 0, on: false, combo: null, used: {}, banked: null, best: 0, bails: 0, over: 0, late: 0, letters: d.letters.map(() => 0), mon: d.monitors.map(() => 0), tape: 0, gaps: {}, fresh: [], stats: { air: 0, grind: 0 }, hit: 0 };
    cam.x = p.x; cam.y = 130; cam.d = 262; cam.hor = HOR;
  }
  const pop = (txt, col = C.gold, big = 0) => { if (demo) return; pops.push({ txt, col, t: 0, big }); if (pops.length > 3) pops.shift(); };
  function goal(i) { const key = L.def.id; if (demo || !prog[key] || prog[key][i]) return; prog[key][i] = 1; run.fresh.push(i); saveProg(); sfx('secret'); pop('GOAL: ' + goalText(LEVELS[lv], i), '#7dffb0', 1); }
  const goalText = (d, i) => i < 3 ? ['HIGH SCORE ', 'PRO SCORE ', 'SICK SCORE '][i] + fmt(d.goals[i]) : ['COLLECT C-L-A-U-D-E', 'SMASH 5 BEIGE MONITORS', 'FIND THE HIDDEN VHS TAPE'][i - 3];

  /* ---- combos ---- */
  function add(name, pts, mult = 1) {
    const c = run.combo || (run.combo = { base: 0, mult: 0, names: [], t: 0 }), n = run.used[name] | 0; run.used[name] = n + 1;
    c.base += round(pts * [1, .8, .6, .45, .35][min(n, 4)] / 10) * 10; c.mult += mult; c.names.push(name); c.t = 0; if (c.names.length > 40) c.names.shift();
  }
  function endSpin() { const n = floor((abs(p.spin) + 42) / 180); p.spin = 0; if (n < 1) return; const c = run.combo; if (c && c.names.length > (p.n0 || 0)) { c.names[c.names.length - 1] = n * 180 + ' ' + c.names[c.names.length - 1]; c.base += n * n * 60; c.mult += n; } else add(n * 180 + (n > 3 ? ' TOKEN TWIST' : ' SPIN'), 60 + n * n * 60, n); }
  function bank() {
    const c = run.combo; if (!c) return; run.combo = null; const v = round(c.base * c.mult); run.score += v; run.best = max(run.best, v); run.banked = { v, names: c.names, base: c.base, mult: c.mult, t: 0 };
    run.spec = min(1, run.spec + v / 7000 + .04); if (run.spec >= 1 && !run.on) { run.on = true; sfx('powerup'); pop('SPECIAL!', C.gold); }
    if (v >= 8000) { sfx('win'); say3(v); } else if (v > 600) sfx('coin'); else tone({ wave: 'pulse25', f: 700, d: .05, v: .12 });
    if (L.def.goals) L.def.goals.forEach((s, i) => { if (run.score >= s) goal(i); });
  }
  const say3 = v => { const w = v > 40000 ? 'UNREASONABLY EFFECTIVE!' : v > 20000 ? 'STATE OF THE ART!' : v > 12000 ? 'EMERGENT BEHAVIOUR!' : 'RADICAL!'; pop(w, '#ff9fd0', 1); if (!demo) api.say(w.toLowerCase(), { pitch: .3 }); };
  function bail(msg) {
    if (p.mode === 'bail') return; run.combo = null; run.spec = 0; run.on = false; run.bails++; const v = p.mode === 'ground' ? p.v * cos(p.a) : p.vx;
    p.lastV = v; p.vx = p.vert ? -p.vert * 1.1 : clamp(v * .6, -2.6, 2.6); p.vy = max(1.6, min(2.4, abs(p.v) * .4)); p.vert = 0; p.mode = 'bail'; p.bailT = 0; p.rot = p.rz || 0; p.flip = p.grab = p.spec = p.man = p.rail = null; p.charge = 0;
    p.board = { x: p.x, y: p.y + 4, vx: v * .9 + .5, vy: 3, r: 0 }; shake = 8; run.hit = 4; pop(msg || api.pick(BAILS), '#ff7a66', 1);
    for (let i = 0; i < 16; i++) puff(p.x, p.y + 12, p.z, [S().col, C.clayDark, C.cream][i % 3], 2.6, 2.4);
    tone({ wave: 'noise', f: 2400, f2: 300, d: .3, v: .4 }); tone({ wave: 'square', f: 150, f2: 60, d: .18, v: .25 }); tone({ wave: 'sine', f: 90, f2: 40, d: .2, v: .4, delay: .22 });
  }
  function puff(x, y, z, col, sp = 1.5, size = 2, up = 1) { if (parts.length > 90) parts.shift(); parts.push({ x, y, z, vx: api.rand(-sp, sp), vy: api.rand(0, sp) * up + .4, vz: api.rand(-sp, sp) * .5, c: ramp(col), s: size * api.rand(.6, 1.2), t: api.irand(18, 40) }); }

  /* ---- taking off, landing ---- */
  const popPow = () => 2.65 + (1.75 + S().air * .05) * min(1, p.charge / 24);
  function takeoff(vx, vy, o = {}) { p.mode = 'air'; p.vx = vx; p.vy = vy; p.air = 0; p.man = null; p.spin = 0; p.yawV = 0; p.vert = o.vert || 0; p.wasVert = p.vert; p.still = !p.vert && abs(vx) < 1; p.pop = o.pop || 0; p.gx0 = p.x; p.held = p.vert ? 0 : I.h('right') - I.h('left'); p.lane0 = p.lane; p.peak = p.y; p.fy = p.y; p.n0 = run.combo ? run.combo.names.length : 0; }
  function ollie(k = 1) {
    atS(path(), p.s); const a = hA, f = path().fl[hI], pw = popPow() * k, up = a * p.v > 0; p.charge = 0; tone({ wave: 'noise', f: 5200, f2: 1500, d: .07, v: .32 }); tone({ wave: 'square', f: 170, f2: 90, d: .05, v: .2 }); if (konami && !demo) quack();
    if (f & ARC && abs(a) > .75 && up) { p.x = hX; takeoff(0, abs(p.v) * .95 + pw * .72, { vert: sign(a) }); return; }
    if (f & ARC && abs(a) > .5 && !up) { takeoff(p.v * cos(a) + sign(p.v) * (1 + pw * .55) * abs(sin(a)), pw * .85); return; } // hopping out over the pit while dropping in
    takeoff(p.v * cos(a), p.v * sin(a) * (up ? .9 : .4) + pw);
  }
  function eta() { atX(path(), p.x); const d = p.y - hY, g = GRAV(); return (p.vy + Math.sqrt(max(0, p.vy * p.vy + 2 * g * d))) / g; }
  function land() {
    const P0 = path(); p.s = atX(P0, p.x); const a = hA, i = hI, wasVert = p.vert, imp = abs(p.vy); p.y = hY; p.a = a;
    let e = ((p.yaw / PI * 180) % 180 + 180) % 180; if (e > 90) e -= 180; const err = abs(e);
    if (p.vert) { p.v = -p.vert * clamp(imp * .82, 1.5, 6.4); if (P0.fl[i] & ARC) p.s += p.v; p.lock = p.vert; } else { p.v = p.vx * cos(a) + p.vy * sin(a) * .8; if (P0.fl[i] & ARC && a * p.vx > 0) p.v = sign(p.vx) * max(abs(p.v), abs(p.vx) * .85); if (abs(p.v) < .2) p.v = .2 * (p.dir || 1); }
    p.vert = 0; p.mode = 'ground'; p.gx1 = p.x;
    const fb0 = p.flip && p.flip.t / p.flip.d[5] < .72, gb = p.grab && !p.grab.rel && p.grab.t > 9, sp = p.spec && p.spec.t < p.spec.dur * .8;
    if (err > 62 || fb0 || gb || sp) { bail(gb ? 'HANDS FULL!\nLET GO BEFORE LANDING' : fb0 ? 'MID-FLIP COMMIT!\nFLIP AS SOON AS YOU JUMP' : prog.runs < 4 && !sp ? 'SIDEWAYS!\nFINISH THE SPIN, 180 OR 360' : null); return; }
    gapCheck(); endSpin(); p.flip = p.grab = p.spec = null; p.land = 9; p.crouch = 1;
    p.yaw = round(p.yaw / PI) % 2 ? PI + e * D2R : e * D2R; if (run.combo) { const c = run.combo; c.t = 0; if (err < 7 && p.air > 24) { c.base += 50 * c.mult; pop(wasVert ? 'PERFECT TRANSFER' : 'CLEAN MERGE', '#bff3ff'); } else if (err > 32) { c.base = round(c.base * .75 / 10) * 10; p.sketch = 24; p.v *= .8; pop('SKETCHY', '#ffb36b'); } }
    p.rev = wasVert ? 20 : 0; tone({ wave: 'noise', f: 2600, f2: 700, d: .09, v: .25 + min(.2, imp * .03) }); tone({ wave: 'sine', f: 130, f2: 60, d: .09, v: .3 }); for (let k = 0; k < 5; k++) puff(p.x, p.y + 1, p.z, '#d8d0c8', 1, 2, .3);
    if (wasVert && I.h('down')) revert(); const m = manualWanted(34); if (m && !wasVert && abs(p.a) < .7) startMan(m);
  }
  function revert() { p.rev = 0; if (!run.combo) return; add('REVERT --HARD', 100); p.yaw += PI * .98; run.combo.t = -16; p.v *= .95; tone({ wave: 'noise', f: 6500, f2: 2500, d: .22, v: .3 }); for (let i = 0; i < 8; i++) puff(p.x, p.y + 1, p.z, '#fff3d0', 1.6, 2, .4); }
  function gapCheck() { if (demo) return; for (const [n, a, b, lane, pts] of L.def.gaps) { if (lane >= 0 && lane !== p.lane) continue; const lo = min(p.gx0, p.x), hi = max(p.gx0, p.x); if (lo <= a + 6 && hi >= b - 6) { add(n, pts); pop('GAP: ' + n, '#9fe0ff'); sfx('whoosh'); run.gaps[n] = 1; } } }

  /* ---- manuals, balance ---- */
  const note = b => { p.dirs.push({ b, t: tick }); if (p.dirs.length > 4) p.dirs.shift(); };
  const last2 = w => { const n = p.dirs.length; if (n < 2) return ''; const a = p.dirs[n - 2], b = p.dirs[n - 1]; return tick - b.t < w && b.t - a.t < 24 ? a.b + b.b : ''; };
  const manualWanted = w => { const k = last2(w); return k === 'ud' ? 'MANUAL OVERRIDE' : k === 'du' ? 'NOSE MANUAL.PDF' : ''; };
  function startMan(n) { p.man = n; p.dirs.length = 0; add(n, 60); run.combo.t = 0; p.bal = api.rand(-.12, .12); p.balV = 0; p.balT = 0; p.rev = 0; tone({ wave: 'pulse25', f: 392, f2: 520, d: .08, v: .14 }); }
  function balance(inp) { // true when you have lost it
    p.balT++; const st = S().bal, k = (.0021 - st * .00009) * (1 + p.balT / 260); if (moon) return false;
    p.balV += p.bal * k * 1.5 + api.rand(-1, 1) * .0012 * (1 + p.balT / 300) + inp * .0048; p.balV *= .955; p.bal += p.balV; return abs(p.bal) > 1;
  }

  /* ---- on the ground ---- */
  function ground() {
    let P0 = path(); atS(P0, p.s); p.a = hA; const dir = I.h('right') - I.h('left'), f = P0.fl[hI], climb = hA * p.v > 0, vmax = 3.75 + S().spd * .09 + (p.charge > 0 ? .35 : 0);
    if (p.lock && (dir !== p.lock)) p.lock = 0; p.air = 0;
    p.v -= sin(hA) * GRAV() * (f & ARC ? climb ? .26 : .62 : climb ? .34 : .75);
    if (dir && !p.lock && !p.man && run.over < 1) { if (dir * p.v >= -.3) { if (abs(p.v) < vmax && abs(hA) < 1) { p.v += dir * (abs(p.v) < 2 ? .12 : .06); if (p.charge < 1 && ++p.push % 22 === 6 && abs(p.v) < 3.9) tone({ wave: 'noise', f: 1500, f2: 3200, d: .07, v: .1 }); } } else { p.v += dir * .15; if (tick % 4 === 0) puff(p.x, p.y + 1, p.z, '#fff3d0', .8, 2, .3); if (tick % 8 === 0) tone({ wave: 'noise', f: 5000, f2: 3000, d: .08, v: .12 }); } } else { p.push = 0; if (!climb || !(f & ARC)) p.v *= p.man ? .9985 : run.over ? .95 : p.charge ? .999 : .9955; }
    if (abs(p.v) > vmax) p.v *= .994; p.v = clamp(p.v, -7, 7); if (abs(p.v) > .3) p.dir = sign(p.v);
    if (p.mute && !I.h('b')) p.mute = 0; // the press that skipped the loading screen is not an ollie
    if (I.h('b') && !run.over && !p.mute) p.charge++; else if (p.charge && !I.r('b')) p.charge = 0;
    // sliding the body back round to face the camera after a 180
    p.yaw = ((p.yaw + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; p.yaw *= p.rev ? .92 : .84;
    // lanes and manuals
    if (I.p('up')) note('u'); if (I.p('down')) note('d'); if (I.p('left')) note('l'); if (I.p('right')) note('r');
    if (p.rev && (I.p('down') || I.p('l') || I.p('r'))) revert();
    if (!p.man) { const m = (I.p('up') || I.p('down')) && abs(p.v) > .8 && abs(p.a) < .7 && manualWanted(3); if (m) { startMan(m); if (p.was != null) laneTo(p.was); } else if (!run.over) { if (I.p('up')) { p.was = p.lane; laneTo(p.lane + 1); } else if (I.p('down')) { p.was = p.lane; laneTo(p.lane - 1); } if (p.mode !== 'ground') return; } P0 = path(); }
    else { if (run.combo) run.combo.base += tick % 6 === 0 ? 10 : 0; const lost = balance(I.h('up') - I.h('down')); if (lost && p.bal < 0) { bail(prog.runs < 4 && 'TIPPED OVER!\nUP/DOWN: NEEDLE IN THE MIDDLE'); return; } if (lost || abs(p.v) < .5) { p.man = null; if (run.combo) run.combo.t = 6; } }
    // rolling along, watching for the moment the ground falls away
    atS(P0, p.s); let i = hI; const ns = p.s + p.v, d = sign(p.v) || 1;
    for (let guard = 0; guard < 6; guard++) {
      const edge = d > 0 ? P0.s[i + 1] : P0.s[i]; if (d > 0 ? ns < edge : ns > edge) break; const j = i + d; if (j < 0 || j >= P0.n) break;
      const a1 = P0.ang[i] * d, a2 = P0.ang[j] * d, sp = abs(p.v);
      if (P0.fl[i] & ARC && a1 > 1.2 && a2 < .5) { // the coping
        const transfer = !(P0.fl[i] & END) && dir === d; p.x = P0.X[d > 0 ? i + 1 : i] - (transfer ? -d * 2 : d * .6); p.y = P0.Y[d > 0 ? i + 1 : i]; p.s = edge - d * .5;
        if (transfer) takeoff(d * max(1.7, sp * .35), max(1.6, sp * .72)); else takeoff(0, sp * 1.12 + .5, { vert: d, pop: 12 }); if (p.charge && p.vert) p.pop = 16; else p.charge = 0; tone({ wave: 'square', f: 900, d: .03, v: .12 }); return;
      }
      if (a1 > .12 && a1 - a2 > .12 && sp * sin(a1 - a2) > .85) { p.x = P0.X[d > 0 ? i + 1 : i] + d * .2; p.y = P0.Y[d > 0 ? i + 1 : i]; const c = p.charge; takeoff(p.v * cos(a1), sp * sin(a1) * 1.05, { pop: 7 }); p.charge = c; return; }
      i = j;
    }
    p.s = ns; if (p.s < 9) { p.s = 9; p.v = 1.3; } if (p.s > P0.len - 9) { p.s = P0.len - 9; p.v = -1.3; }
    atS(P0, p.s); p.x = hX; p.y = hY; p.a = hA; if (P0.fl[hI] & STAIR && tick % 3 === 0) { p.oy = 1.5; tone({ wave: 'noise', f: 1800, d: .03, v: .12 }); }
    if (I.r('b') && p.charge && !run.over) { ollie(); return; } if (I.p('y') && !run.over && !p.man) { p.charge = 9; ollie(); add('HARMLESS COMPLY', 100); return; }
    if (tick % 6 === 0 && abs(p.v) > .5) tone({ wave: 'noise', f: 500 + abs(p.v) * 260, d: .1, v: .02 + abs(p.v) * .007 }); if (tick % 11 === 0 && abs(p.v) > 2) tone({ wave: 'noise', f: 9000, d: .02, v: .05 });
    if (p.rev) p.rev--; if (run.combo && !p.man && ++run.combo.t > (p.rev ? 22 : 9)) bank();
  }
  function laneTo(n) { if (n < 0 || n > 2) return; atX(L.paths[n], p.x); const h = hY; if (h > p.y + 7) { p.oy = -2; tone({ wave: 'square', f: 180, d: .06, v: .16 }); return; } if (abs(p.a) > .9 && abs(h - p.y) > 3) return; const v = p.v * cos(p.a); p.lane = n; if (h < p.y - 5) { const c = p.charge; takeoff(v, .4, { pop: 8 }); p.charge = c; return; } p.s = atX(L.paths[n], p.x); p.y = hY; }

  /* ---- in the air ---- */
  const dirKey = () => (I.h('up') ? 'u' : I.h('down') ? 'd' : '') + (I.h('left') ? 'l' : I.h('right') ? 'r' : '');
  function air() {
    p.air++; const g = GRAV(), dir = I.h('right') - I.h('left'); p.charge = I.h('b') && p.pop > 0 ? p.charge + 1 : p.charge;
    if (I.p('up')) note('u'); if (I.p('down')) note('d'); if (I.p('left')) note('l'); if (I.p('right')) note('r');
    if (p.pop > 0) { p.pop--; if (I.r('b') && p.charge) { p.vy += popPow() * (p.vert ? .72 : .85); p.pop = 0; p.charge = 0; tone({ wave: 'noise', f: 5200, f2: 1500, d: .07, v: .32 }); if (konami) quack(); } } else if (!I.h('b')) p.charge = 0;
    const T = eta();
    // tricks
    if (!p.spec) {
      if (I.p('y') && !p.grab && !(p.flip && p.flip.t < p.flip.d[5] * .7)) { if (run.on && /ud|du/.test(last2(30))) special('rainbow', T); else { const d = FLIPS[dirKey()]; p.flip = { d, t: 0 }; add(d[0], d[1]); tone({ wave: 'noise', f: 3000, f2: 8000, d: .12, v: .16 }); } }
      if (I.p('a') && !p.grab && !(p.flip && p.flip.t < p.flip.d[5] * .7)) { const k = last2(30); if (run.on && k === 'du') special('duck', T); else if (run.on && (k === 'lr' || k === 'rl')) special('window', T); else { const d = GRABS[dirKey()]; p.grab = { d, t: 0, rel: 0 }; add(d[0], d[1]); tone({ wave: 'noise', f: 1500, f2: 3500, d: .08, v: .18 }); } }
    }
    if (p.flip && ++p.flip.t >= p.flip.d[5]) p.flip = null;
    if (p.grab) { const q = p.grab; if (q.rel) { if (++q.rel > 8) p.grab = null; } else { q.t++; if (q.t > 9 && tick % 3 === 0 && run.combo) run.combo.base += 20; if (!I.h('a')) q.rel = 1; } }
    if (p.spec) { const q = p.spec; q.t++; if (q.k === 'window' && q.t <= q.dur) { const a = 5 * PI / q.dur * q.dir; p.yaw += a; } if (q.k === 'rainbow') { if (tick % 2 === 0) puff(p.x, p.y + 4, p.z, ['#ff5f5f', '#ffb347', '#ffe14a', '#5dff9a', '#5fb6ff', '#b48aff'][tick / 2 % 6 | 0], .5, 3, .2); } if (q.t >= q.dur) p.spec = null; }
    // spinning. A direction you were already holding for speed does not count until you press it again.
    if (p.held && dir !== p.held) p.held = 0; if (p.still && dir && abs(p.vx) < 1.4) p.vx += dir * .05; const sd = p.held || p.spec || p.still ? 0 : dir, top = (5.3 + S().spin * .42) * D2R;
    if (sd && T > 7) p.yawV += clamp(sd * top - p.yawV, -.028, .028); else { p.yawV *= .86; const near = round(p.yaw / PI) * PI; if (!p.spec) { const k = T < 7 ? .05 : .09, dy = (near - p.yaw) * k; p.yaw += dy; if (abs(p.spin) > 60) p.spin += dy * 57.3; } }
    p.yaw += p.yawV; p.spin += p.yawV * 57.3;
    // moving
    p.vy -= g; p.x += p.vx; p.y += p.vy; if (p.y > p.peak) p.peak = p.y; run.stats.air = max(run.stats.air, p.peak - p.fy);
    if (p.x < 10 || p.x > L.def.len - 10) { p.x = clamp(p.x, 10, L.def.len - 10); p.vx *= -.4; tone({ wave: 'tri', f: 200, f2: 80, d: .11, v: .32 }); shake = 4; }
    // rails
    if (I.p('x') || I.p('b')) p.gBuf = 14; else if (p.gBuf) p.gBuf--; if ((p.gBuf || I.h('x')) && p.air > 2 && tryGrind()) return;
    atX(path(), p.x); if (p.y <= hY && p.vy < 1.5) { const dip = max(-20, p.y - hY); land(); p.oy = dip < -5 ? dip : 0; }
  }
  function special(k, T) { const d = SPECIALS[k]; p.spec = { k, t: 0, dur: clamp(T - 8, 24, k === 'window' ? 64 : 50), dir: p.yawV < 0 ? -1 : 1 }; add(d[0], d[1], k === 'window' ? 3 : 2); p.yawV = 0; p.spin = 0; p.yaw = round(p.yaw / PI) * PI; pop(d[0], C.gold, 1); sfx('powerup'); if (k === 'duck') quack(); if (!demo) api.say(d[0].toLowerCase()); run.stats[k] = 1; }
  const railAt = (r, x) => { let i = 0; while (i < r.pts.length - 2 && x > r.pts[i + 1][0]) i++; const a = r.pts[i], b = r.pts[i + 1], k = clamp((x - a[0]) / (b[0] - a[0]), 0, 1); return { y: lerp(a[1], b[1], k), s: lerp(r.s[i], r.s[i + 1], k), a: atan2(b[1] - a[1], b[0] - a[0]) }; };
  function tryGrind() {
    const reach = I.h('up') || I.h('down') ? 50 : 28; let best = null, bd = 99;
    for (const r of L.rails) { if (p.x < r.x0 - 8 || p.x > r.x1 + 8 || abs(r.z - p.z) > reach) continue; if (p.vx > 0 && p.x > r.x1 - 12 || p.vx < 0 && p.x < r.x0 + 12) continue; const q = railAt(r, p.x), dy = p.y - q.y; if (dy < -9 || dy > 17 || p.vy > 2.2) continue; const d = abs(r.z - p.z) + abs(dy); if (d < bd) { bd = d; best = [r, q]; } }
    if (!best) return false; const [r, q] = best, k = dirKey(), sp = run.on && /ud|du/.test(last2(30)), d = GRINDS[k];
    if (p.flip && p.flip.t / p.flip.d[5] < .55) return false; gapCheck(); endSpin(); p.rail = r; p.mode = 'grind'; p.gs = q.s; p.oy = p.y - q.y; p.y = q.y; p.gv = sign(p.vx || p.dir) * max(2.5, abs(p.vx)); p.flip = p.grab = p.spec = null; p.gd = sp ? [SPECIALS.deploy[0], 0, -.4, .8] : d; p.fire = sp; if (sp) { add(SPECIALS.deploy[0], 2000, 2); sfx('powerup'); pop(SPECIALS.deploy[0], C.gold, 1); } else add(d[0], d[1]);
    p.bal = api.rand(-.14, .14); p.balV = 0; p.balT = 0; p.yawV = 0; p.gBuf = 0; p.charge = 0; p.noB = I.h('b'); p.gx0 = p.x; p.glow = 0; p.dirs.length = 0; tone({ wave: 'square', f: 1500, f2: 700, d: .06, v: .2 }); tone({ wave: 'noise', f: 9000, d: .1, v: .25 }); return true;
  }
  function grind() {
    const r = p.rail, dir = I.h('right') - I.h('left'); let i = 0; while (i < r.pts.length - 2 && p.gs > r.s[i + 1]) i++; const a = atan2(r.pts[i + 1][1] - r.pts[i][1], r.pts[i + 1][0] - r.pts[i][0]); p.a = a;
    if (I.p('up')) note('u'); if (I.p('down')) note('d');
    p.gv -= sin(a) * GRAV() * .5; p.gv = sign(p.gv) * clamp(abs(p.gv) * .9985, 2.2, 6); p.gs += p.gv; p.z += (r.z - p.z) * .4; const near = round(p.yaw / PI) * PI; p.yaw += (near - p.yaw) * .3; run.stats.grind++;
    if (!I.h('b') && p.noB) { p.noB = false; p.charge = 0; } if (I.h('b') && !p.noB) p.charge++; if (run.combo && tick % 4 === 0) run.combo.base += 10;
    if (tick % 3 === 0) { tone({ wave: 'noise', f: r.kind === 'rail' ? 11000 : 6000, f2: r.kind === 'rail' ? 9000 : 4500, d: .06, v: .09 }); for (let k = 0; k < 2; k++) { puff(p.x - sign(p.gv) * 8, p.y + 1, p.z, p.fire ? pick3() : '#ffe27a', 1.5, 1.6, .8); } }
    const lost = balance(dir), off = p.gs <= 0 || p.gs >= r.len, q = clamp(p.gs, 0, r.len); let j = 0; while (j < r.pts.length - 2 && q > r.s[j + 1]) j++; const k = (q - r.s[j]) / (r.s[j + 1] - r.s[j]); p.x = lerp(r.pts[j][0], r.pts[j + 1][0], k); p.y = lerp(r.pts[j][1], r.pts[j + 1][1], k); p.vx = p.gv * cos(a); p.v = p.gv;
    const leave = (vy, c) => { const up = I.h('up') ? 1 : I.h('down') ? -1 : 0; let n = clamp(floor((p.z - EDGE[0] + up * 6) / 45), 0, 2); atX(L.paths[n], p.x); if (hY > p.y + 4) { n = max(0, n - 1); } p.lane = n; p.rail = null; p.fire = false; const x0 = p.gx0; takeoff(p.gv * cos(a), p.gv * sin(a) * .5 + vy); p.gx0 = x0; p.held = dir; p.charge = c; };
    if (lost) { p.vx = p.gv * .8; const z = p.z; leave(1, 0); p.z = z; bail(prog.runs < 4 && 'TIPPED OVER!\nLEFT/RIGHT: NEEDLE IN THE MIDDLE'); return; }
    if (off) { leave(1.35, 0); return; } if (I.r('b') && p.charge) { const pw = popPow() * .92; tone({ wave: 'noise', f: 5200, f2: 1500, d: .07, v: .3 }); if (konami) quack(); leave(pw, 0); }
  }
  const pick3 = () => api.pick(['#ff5f3a', '#ffb347', '#ffe14a']);
  function tumble() {
    p.bailT++; p.vy -= .2; p.x = clamp(p.x + p.vx, 14, L.def.len - 14); p.y += p.vy; atX(path(), p.x); const spd = abs(p.vx) + abs(p.vy) * .4;
    if (p.y <= hY) { p.y = hY; if (p.vy < -1.2) { p.vy *= -.42; tone({ wave: 'tri', f: 210, f2: 70, d: .11, v: .32 }); for (let i = 0; i < 4; i++) puff(p.x, p.y + 4, p.z, i % 2 ? S().col : '#d8d0c8', 1.6, 2); } else p.vy = 0; p.vx = p.vx * .93 - sin(hA) * .16; } p.a = hA;
    p.rot -= (p.vx >= 0 ? 1 : -1) * min(.3, spd * .07); const b = p.board; if (b) { b.vy -= .2; b.x = clamp(b.x + b.vx, 12, L.def.len - 12); b.y += b.vy; atX(path(), b.x); if (b.y < hY + 2) { b.y = hY + 2; b.vy = abs(b.vy) > 1 ? -b.vy * .4 : 0; b.vx *= .95; } b.r += b.vy ? .25 : 0; }
    if (I.p('b')) p.up = 1; if ((p.bailT > 74 || p.up && p.bailT > 36 && p.y <= hY) && !(run.over)) { p.up = 0; p.mode = 'ground'; p.s = atX(path(), p.x); p.y = hY; p.v = .6 * p.dir; p.vx = p.vy = 0; p.yaw = p.yawV = 0; p.rot = 0; p.board = null; p.blink = 50; p.lock = 0; p.spin = 0; p.z = lerp(p.z, LZ[p.lane], .5); tone({ wave: 'pulse25', f: 330, f2: 520, d: .1, v: .15 }); }
  }

  /* ---- one tick of a run ---- */
  function sim() {
    if (run.hit > 0) { run.hit--; return; } tick++;
    if (p.mode === 'ground') ground(); else if (p.mode === 'air') air(); else if (p.mode === 'grind') grind(); else tumble();
    if (p.mode !== 'grind') p.z += (LZ[p.lane] - p.z) * .19; p.oy *= .75; if (p.blink) p.blink--; if (p.land) p.land--; if (p.sketch) p.sketch--;
    p.crouch += ((p.charge > 0 && p.mode !== 'air' ? 1 : p.land > 3 ? .8 : p.mode === 'air' && p.vy > 0 ? .35 : .08) - p.crouch) * .3;
    if (!isFinite(p.x + p.y + p.v + p.z)) { const s = run; newRun(lv, demo); run = s; } // belt and braces
    for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.x += q.vx; q.y += q.vy; q.z += q.vz; q.vy -= .12; if (--q.t <= 0) parts.splice(i, 1); }
    for (let i = pops.length - 1; i >= 0; i--) if (++pops[i].t > (pops[i].big ? 110 : 70)) pops.splice(i, 1);
    if (run.on) { run.spec -= .00045; if (run.spec < .3) { run.on = false; run.spec = .2; } } else if (!run.combo) run.spec = max(0, run.spec - .00012);
    if (run.banked && ++run.banked.t > 80) run.banked = null; run.shown += Math.ceil((run.score - run.shown) * .15); if (shake) shake--;
    items(); follow();
    if (!demo) { if (run.time > 0) { if (--run.time === 0) { sfx('error'); pop(run.combo ? 'FINISH THE COMBO!' : 'TIME!', '#fff', 1); } else if (run.time <= 600 && run.time % 60 === 0) tone({ wave: 'square', f: 880, d: .06, v: .16 }); } else if (!run.over && (!run.combo && (p.mode === 'ground' || p.mode === 'bail') || ++run.late > 1500)) run.over = 1; if (run.over && ++run.over === 90) finish(); }
  }
  function items() {
    if (demo) return; const d = L.def, near = (x, z, y, w = 15, h = 22) => abs(p.x - x) < w + abs(p.v) * .4 && abs(p.z - z) < 25 && abs(p.y + 10 - y) < h;
    d.letters.forEach(([x, l, y], i) => { if (!run.letters[i] && near(x, LZ[l], y)) { run.letters[i] = 1; for (let k = 0; k < 10; k++) puff(x, y, LZ[l], C.gold, 1.6, 2); const n = run.letters.reduce((a, b) => a + b, 0); tone({ wave: 'pulse25', f: 523 * 2 ** (n * 2 / 12), d: .1, v: .2 }); tone({ wave: 'pulse25', f: 784 * 2 ** (n * 2 / 12), d: .2, v: .2, delay: .08 }); if (n === 6) goal(3); } });
    d.monitors.forEach(([x, l], i) => { if (run.mon[i] || p.mode === 'bail') return; atX(L.paths[l], x); if (near(x, LZ[l], hY + 10, 13, 18)) { run.mon[i] = 1; run.hit = 3; shake = 6; run.score += 100; sfx('boom'); tone({ wave: 'square', f: 1800, f2: 400, d: .15, v: .15 }); for (let k = 0; k < 18; k++) puff(x, hY + 12, LZ[l], ['#d8cba8', '#a89c7c', '#8fe0ff', '#1a2a8c'][k % 4], 2.6, 3.4); const n = run.mon.reduce((a, b) => a + b, 0); pop(n < 5 ? api.pick(['SMASHED! ', 'IT WAS BEIGE. ', 'CTRL ALT DEFEAT ']) + n + '/5' : '5/5 UPGRADED!', '#ffe9b0'); if (n === 5) goal(4); } });
    if (d.tape && !run.tape && near(d.tape[0], LZ[d.tape[1]], d.tape[2], 16, 24)) { run.tape = 1; goal(5); sfx('secret'); for (let k = 0; k < 16; k++) puff(d.tape[0], d.tape[2], LZ[d.tape[1]], '#ffe14a', 2, 2); }
    if (d.door && p.mode === 'ground' && p.lane === d.door[1] && abs(p.x - d.door[0]) < 24 && abs(p.v) < 1.6 && I.p('up')) { scene = 'dev'; t = 0; sfx('door'); }
  }
  function follow() { const len = L.def.len, tx = clamp(p.x + clamp((p.mode === 'air' || p.mode === 'grind' ? p.vx : p.v) * 15, -58, 58), 96, len - 96), ty = 130 + (p.y > 24 ? (p.y - 24) * .86 : p.y < 0 ? p.y * .55 : 0); cam.x += (tx - cam.x) * .085; cam.y += (ty - cam.y) * .16; cam.d += (262 + clamp(p.y - 44, 0, 170) * .4 - cam.d) * .08; }

  /* ---- attract mode: a ghost with decent taste ---- */
  function haunt() {
    ghost.o = ghost.k; const k = ghost.k = {}; if (ghost.hold > 0) { ghost.hold--; k.b = 1; }
    const end = p.x < 300 || p.x > L.def.len - 300; if (p.mode === 'ground') { const d = p.dir || 1; if (abs(p.a) < .9) k[d > 0 ? 'right' : 'left'] = 1; ghost.did = 0; ghost.spin = api.pick([0, 0, -1, 1]); if (!ghost.hold && --ghost.wait < 0) { ghost.hold = end ? 30 : 22; ghost.wait = api.irand(46, 110); } if (p.vert) k.b = 1; }
    else if (p.mode === 'air') { const T = eta(); if (T > 34 && !ghost.did) { ghost.did = 1; ghost.g = api.pick(['y', 'a', 'a']); ghost.dk = api.pick(['up', 'down', 'left', '']); } if (ghost.did && ghost.did < 3 && ghost.g === 'y') { k.y = 1; ghost.did++; if (ghost.dk) k[ghost.dk] = 1; } if (ghost.g === 'a' && ghost.did && T > 16) { k.a = 1; if (ghost.dk && ghost.did++ < 3) k[ghost.dk] = 1; } if (p.wasVert && T > 26 && ghost.spin) k[ghost.spin > 0 ? 'right' : 'left'] = 1; if (p.vy < 1) k.x = 1; }
    else if (p.mode === 'grind') { if (p.bal > .15) k.left = 1; else if (p.bal < -.15) k.right = 1; }
  }

  /* ================= DRAWING THE WORLD ================= */
  const dq = (T, a, l) => { for (let i = 0; i < 4; i++) { proj(a[i][0], a[i][1], a[i][2]); P[i * 6] = SX; P[i * 6 + 1] = SY; P[i * 6 + 2] = SK; P[i * 6 + 3] = a[i][3] || 0; P[i * 6 + 4] = a[i][4] || 0; P[i * 6 + 5] = l; } tri(0, 6, 12, T); tri(0, 12, 18, T); };
  function card(T, x, y, z, a, w, h) { const c = cos(a) * w, s = sin(a) * w, u = T.mu + .9; for (const k of [1.6, 0, -1.6]) { const ox = -sin(a) * k, oz = cos(a) * k; dq(T, [[x - c + ox, y + h, z - s + oz, 0, 0], [x + c + ox, y + h, z + s + oz, u, 0], [x + c + ox, y - h, z + s + oz, u, 63.9], [x - c + ox, y - h, z - s + oz, 0, 63.9]], k ? 11 : 4); } }
  /* Clawd in three dimensions. o: x y z yaw rz rx crouch sk + board and arm pose */
  function skater3D(o) {
    const sk = o.sk, sc = 1.8 * sk.scale, big = flags.big ? 1.55 : 1, M = mul(rZ(o.rz || 0), mul(rX(o.rx || 0), rY(o.yaw || 0))), pv = o.pivot || 0, px = o.px || 0;
    const tx = o.x + px - (M[0] * px + M[1] * pv), ty = o.y + pv - (M[3] * px + M[4] * pv), tz = o.z - (M[6] * px + M[7] * pv), lift = o.lift || 0, cr = o.crouch || 0;
    if (!o.noBoard) { const Mb = mul(M, mul(rY(o.bYaw || 0), mul(rZ(o.bPitch || 0), rX(o.bRoll || 0)))), by = 4 + lift; board3D(Mb, tx + M[1] * by, ty + M[4] * by, tz + M[7] * by, sk); }
    const col = ramp(sk.col), foot = (o.noBoard ? 0 : 5.2) + (o.hop || 0), leg = 2.5 * sc * (1 - .6 * cr), hx = 6 * sc * big, hy = 4 * sc * (1 - .13 * cr) * big, hz = 3.7 * sc * big, cy = foot + leg + hy, duck = sk.hat === 'duck';
    [-4.5, -2.5, 2.5, 4.5].forEach((lx, i) => { const kick = o.push && i === 0 ? sin(o.push * .28) : 0; obox(M, tx, ty, tz, lx * sc + kick * 5, foot + leg / 2 - (kick ? 2.5 : 0), kick ? -7 : 0, .62 * sc, leg / 2 + .6, 1.5 * sc, duck ? ramp('#f08a24') : col); });
    obox(M, tx, ty, tz, 0, cy, 0, hx, hy, hz, col, duck ? null : { 1: TX.back });
    const A = o.arms || [0, 0], arm = (s, a) => { if (a === 'grab') obox(M, tx, ty, tz, s * (hx + sc * .7), cy - hy * .9, -1, sc * .9, hy * .95, sc, col); else obox(M, tx, ty, tz, s * (hx + sc * 1.1), cy + (a - .1) * hy, -1, sc * 1.3, sc * .95, sc * 1.2, col); };
    if (!duck) { arm(-1, A[0]); arm(1, A[1]); } else { obox(M, tx, ty, tz, 0, cy - hy * .1, -hz - 2.5, hx * .38, hy * .22, 3, ramp('#f08a24')); obox(M, tx, ty, tz, hx + 2, cy + hy * .4, 0, 2.6, hy * .4, hz * .5, col); }
    const ink = ramp('#1b1210'), ez = -hz - .5, ey = cy + sc * big, lk = (o.look || 0) * .8 * sc, e = o.eyes || 'open', S1 = sc * big;
    for (const s of [-1, 1]) { const ex = s * 3.5 * S1 + lk; if (e === 'open') box(M, tx, ty, tz, ex, ey, ez, .62 * S1, 1.05 * S1, .4, ink); else if (e === 'shut') box(M, tx, ty, tz, ex, ey, ez, 1.1 * S1, .4 * S1, .4, ink); else if (e === 'happy') { box(M, tx, ty, tz, ex, ey + .4 * S1, ez, .5 * S1, .5 * S1, .4, ink); box(M, tx, ty, tz, ex - S1, ey - .4 * S1, ez, .5 * S1, .5 * S1, .4, ink); box(M, tx, ty, tz, ex + S1, ey - .4 * S1, ez, .5 * S1, .5 * S1, .4, ink); } else for (const [a, b] of [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]]) box(M, tx, ty, tz, ex + a * .9 * S1, ey + b * .9 * S1, ez, .5 * S1, .5 * S1, .4, ink); }
    const top = cy + hy, hc = ramp(sk.hc);
    if (sk.hat === 'helmet') { obox(M, tx, ty, tz, 0, top + .7 * S1, 0, hx * 1.02, 1 * S1, hz * 1.06, hc); obox(M, tx, ty, tz, 0, top + 2.1 * S1, 0, hx * .74, .6 * S1, hz * .74, hc, null, .5); box(M, tx, ty, tz, 0, top + 1.2 * S1, 0, .8 * S1, 1.7 * S1, hz * 1.12, ramp(C.cream)); }
    if (sk.hat === 'band') { box(M, tx, ty, tz, 0, top - .9 * S1, 0, hx * 1.03, .8 * S1, hz * 1.06, hc); box(M, tx, ty, tz, hx + 2.2 * S1, top - 1.4 * S1 + sin(tick * .4) * S1 * .4, 0, 1.6 * S1, .6 * S1, .8, hc); }
    if (sk.hat === 'cap') { obox(M, tx, ty, tz, 0, top + 1.1 * S1, 0, hx * .8, 1.4 * S1, hz * .95, hc); obox(M, tx, ty, tz, 0, top + .2 * S1, -hz - 2 * S1, hx * .62, .5 * S1, 2 * S1, hc); }
    if (sk.hat === 'shades') { box(M, tx, ty, tz, lk, ey + .5 * S1, ez - .4, 5.6 * S1, .5 * S1, .5, ramp('#121018')); for (const s of [-1, 1]) { box(M, tx, ty, tz, s * 3.3 * S1 + lk, ey, ez - .5, 1.9 * S1, 1.2 * S1, .6, ramp('#2b2440')); box(M, tx, ty, tz, s * 3.3 * S1 + lk - S1, ey + .5 * S1, ez - 1, .5 * S1, .4 * S1, .4, ramp('#bfe6ff')); } }
    if (o.duckHat) { obox(M, tx, ty, tz, 0, top + 4, 0, 6, 4, 4.5, ramp('#ffcb3a')); obox(M, tx, ty, tz, 3, top + 10, 0, 3.6, 3.4, 3.4, ramp('#ffcb3a')); obox(M, tx, ty, tz, 8, top + 9, 0, 2.2, 1.1, 1.8, ramp('#f08a24')); box(M, tx, ty, tz, 4, top + 11, -3.6, .8, .8, .4, ink); }
  }
  function board3D(Mb, x, y, z, sk) { const s = sk.scale, d = TX[sk.deck]; obox(Mb, x, y, z, 0, 0, 0, 15 * s, 1, 4.6 * s, ramp('#2c2a34'), { 5: d }, .7); for (const q of [-1, 1]) { obox(Mb, x, y, z, q * 17 * s, 1.4, 0, 2.6 * s, 1, 4.2 * s, ramp('#2c2a34'), { 5: d }, .7); for (const w of [-1, 1]) box(Mb, x, y, z, q * 10.5 * s, -2.4, w * 3.3 * s, 1.7, 1.6, 1.2, ramp(C.cream)); } }
  function poseOf() { // turn the state of the skater into a pose
    const o = { sk: S(), x: p.x, y: p.y + p.oy, z: p.z, yaw: p.yaw, rz: p.a, rx: 0, crouch: p.crouch, arms: [0, 0], look: p.dir * .9, eyes: 'open', pivot: 0 }, face = abs(((p.yaw % (2 * PI)) + 3 * PI) % (2 * PI) - PI) < 1.6;
    const s = -p.dir * .32; if (p.mode !== 'bail' && face) o.yaw += s;
    if (p.mode === 'ground') { if (p.push && abs(p.v) < 3.9 && p.crouch < .3) o.push = p.push; if (p.man) { const t0 = p.man[0] === 'M' ? 1 : -1; o.rz += p.dir * (t0 * .3 + p.bal * .16); o.px = -p.dir * t0 * 10; o.arms = [.5 + sin(tick * .3) * .3, .5 - sin(tick * .3) * .3]; o.eyes = 'open'; } if (p.sketch) { o.arms = [sin(tick * .9), -sin(tick * .9)]; o.rz += sin(tick * .7) * .1; } }
    if (p.mode === 'air') {
      o.pivot = 13; const lean = clamp(p.vx * .03, -.12, .12); o.rz = p.vert || p.wasVert ? p.vy > 0 ? p.wasVert * .5 : -p.wasVert * .1 * clamp(-p.vy, 0, 4) : clamp(p.vy * .09, -.25, .3) * p.dir - lean; o.arms = [.45, .45]; o.eyes = 'open';
      if (p.flip) { const d = p.flip.d, k = p.flip.t / d[5], q = k * k * (3 - 2 * k); o.bRoll = d[2] * 2 * PI * q; o.bYaw = d[3] * 2 * PI * q; o.bPitch = d[4] * 2 * PI * q; o.hop = sin(k * PI) * 7; o.lift = -sin(k * PI) * 1; o.crouch = .7; }
      if (p.grab) { const q = p.grab, d = q.d, k = q.rel ? 1 - q.rel / 9 : min(1, q.t / 8); o.rz += d[2] * k * -p.dir; o.rx = d[3] * k; o.lift = d[4] * k; o.bYaw = d[5] * k; o.bRoll = d[6] * k; o.crouch = .3 + .6 * k; if (k > .5) o.arms = d[7] === 2 ? ['grab', 'grab'] : d[7] ? [.8, 'grab'] : ['grab', .8]; if (k > .5) o.eyes = 'happy'; }
      if (p.spec) { const q = p.spec, k = min(1, q.t / 8, (q.dur - q.t) / 6 + .2); if (q.k === 'duck') { o.arms = [.9, .9]; o.bYaw = 0; o.lift = 0; o.bRoll = 0; o.rx = .15 * k; o.crouch = 0; o.duckHat = 1; o.eyes = 'happy'; o.boardArm = k; } if (q.k === 'window') { o.crouch = .9; o.arms = ['grab', .3]; o.eyes = 'shut'; } if (q.k === 'rainbow') { const a = q.t / q.dur; o.bRoll = 6 * PI * a; o.bYaw = 2 * PI * a; o.hop = sin(a * PI) * 9; o.eyes = 'happy'; } }
    }
    if (p.mode === 'grind') { o.rz = p.a + (p.gd[2] || 0) * p.dir + p.bal * -.3; o.bYaw = 0; if (p.gd[3]) o.yaw = p.yaw + p.gd[3] * .9 * p.dir; o.y -= 1; o.arms = [.5 + sin(tick * .35) * .4, .5 - sin(tick * .35) * .4]; if (abs(p.bal) > .65) o.eyes = 'happy'; }
    if (p.mode === 'bail') { o.pivot = 11; o.rz = p.rot; o.noBoard = 1; o.eyes = 'x'; o.crouch = .5; o.arms = [.9, .9]; if (p.vy === 0 && abs(p.vx) < .6) { o.rz = p.rot = round(p.rot / (PI / 2)) * PI / 2; } }
    return o;
  }
  function world(extra) { // paint the 3D frame into fb, then the canvas
    clearTo(sky(L.def.sky)); L.m.draw(tick); const d = L.def;
    if (d.id !== 'comp') {
      d.letters.forEach(([x, l, y], i) => { if (run && !demo && run.letters[i] || abs(x - cam.x) > 190) return; card(TX['L' + i], x, y + 4 + sin((tick + i * 20) * .06) * 2, LZ[l], tick * .05 + i, 10, 11); });
      d.monitors.forEach(([x, l], i) => { if (run && !demo && run.mon[i] || abs(x - cam.x) > 190) return; atX(L.paths[l], x); const y = hY; blob(x, y + .4, LZ[l], 13, 0); const M = rY(.3 + sin(i * 9) * .4), b = ramp('#d8cba8'); obox(M, x, y, LZ[l], 0, 3, 0, 11, 3, 8, b); obox(M, x, y, LZ[l], 0, 16, 0, 10, 9, 8, b, { 0: TX.crt }); });
      if (d.tape && !(run && run.tape) && abs(d.tape[0] - cam.x) < 200) card(TX.vhs, d.tape[0], d.tape[2], LZ[d.tape[1]] + 6, tick * .06, 12, 12);
    }
    if (extra) extra();
    for (const q of parts) dot3(q.x, q.y, q.z, q.s, q.c, q.t > 8 ? 12 : 9);
  }
  function hero() {
    const o = poseOf(), pathN = path(); atX(pathN, p.x); if (hY < p.y + 200) blob(p.x, hY + .5, p.z, clamp(19 - (p.y - hY) * .05, 9, 19), hA > 1.2 || hA < -1.2 ? 0 : hA); if (p.mode === 'air' && p.spec && p.spec.k === 'window') ring3D(p.x, p.y + 14, p.z); glow = discoT > 0 ? sin(tick * .5) * 3 : 0;
    if (!(p.blink && tick & 2)) { if (o.boardArm) { const sc = 1.8 * S().scale; o.noBoard = 1; skater3D(o); board3D(mul(rZ(1.5), rX(.3)), p.x + p.dir * 9 * sc * .95, p.y + 20, p.z - 2, S()); } else skater3D(o); }
    glow = 0; if (p.board) board3D(mul(rZ(p.board.r), rX(p.board.r * .7)), p.board.x, p.board.y, p.z - 8, S());
  }
  function ring3D(x, y, z) { const a = tick * .12; for (let i = 0; i < 6; i++) { const q = a + i * PI / 3, X = x + cos(q) * 32, Z = z + sin(q) * 26, Y = y + sin(q * 2) * 6; dq(ramp(i & 1 ? '#fff3d0' : '#5fb6ff'), [[X - 8, Y + 6, Z], [X + 8, Y + 6, Z], [X + 8, Y - 6, Z], [X - 8, Y - 6, Z]], 12); dq(ramp('#2b2440'), [[X - 7, Y + 4, Z - .6], [X + 7, Y + 4, Z - .6], [X + 7, Y - 5, Z - .6], [X - 7, Y - 5, Z - .6]], 9); } }
  const blit = g => { const s = shake > 0 ? round(sin(shake * 2.3) * min(3, shake * .5)) : 0; if (s) { G.rect(g, 0, 0, W, H, '#1a1420'); } g.putImageData(img, 0, s); };

  /* ================= HEADS-UP DISPLAY ================= */
  const T = (g, s, x, y, o) => G.text(g, s, x, y, o), CTR = (g, s, x, y, o) => G.text(g, s, x, y, { align: 'center', outline: '#1a1020', ...o });
  const box2 = (g, x, y, w, h, c = '#241a3c', e = C.gold) => { G.rect(g, x + 2, y + 2, w, h, 'rgba(0,0,0,.45)'); G.rect(g, x, y, w, h, '#160c24'); G.rect(g, x + 1, y + 1, w - 2, h - 2, e); G.rect(g, x + 2, y + 2, w - 4, h - 4, '#160c24'); G.rect(g, x + 3, y + 3, w - 6, h - 6, c); };
  function hud(g) {
    const s = fmt(run.shown); T(g, s, 8, 7, { color: '#fff', outline: '#1a1020', scale: 1 });
    G.rect(g, 7, 18, 64, 7, '#1a1020'); G.rect(g, 8, 19, 62, 5, '#3a2c58'); const w = 62 * run.spec; if (run.on) for (let i = 0; i < w; i += 4) G.rect(g, 8 + i, 19, min(4, w - i), 5, ['#ff5f3a', '#ffb347', '#ffe14a'][(i / 4 + (tick >> 2)) % 3 | 0]); else { G.rect(g, 8, 19, w, 5, '#e07a3a'); G.rect(g, 8, 19, w, 1, '#ffc08a'); }
    T(g, run.on ? 'SPECIAL' : 'SPECIAL', 8, 27, { small: true, color: run.on ? (tick & 8 ? C.gold : '#fff') : '#8f82a8', outline: '#1a1020' });
    const sec = Math.ceil(run.time / 60); CTR(g, floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'), 128, 6, { scale: 2, color: sec <= 10 && run.time & 16 ? '#ff7a66' : '#fff' });
    if (L.def.goals) { [...'CLAUDE'].forEach((ch, i) => T(g, ch, 208 + i * 7, 7, { color: run.letters[i] ? C.gold : '#8f82a8', outline: '#1a1020' })); const n = run.mon.reduce((a, b) => a + b, 0); for (let i = 0; i < 5; i++) { const x = 212 + i * 8; G.rect(g, x - 1, 18, 8, 8, '#1a1020'); G.rect(g, x, 19, 6, 5, i < n ? '#5d5270' : '#d8cba8'); G.rect(g, x + 1, 20, 4, 3, i < n ? '#3a2c58' : '#1a2a8c'); G.rect(g, x + 2, 24, 2, 1, i < n ? '#5d5270' : '#d8cba8'); } }
    else T(g, 'HEAT ' + (cup.heats.length + 1) + '/3', 248, 7, { align: 'right', outline: '#1a1020', color: C.gold });
    const c = run.combo, b = run.banked;
    if (c && c.names.length) { tricks(g, c.names, '#fff', '#fff'); CTR(g, fmt(c.base) + ' x ' + c.mult, 128, 211, { color: C.gold }); }
    else if (b) { const k = b.t < 40 || b.t & 4; if (k) { tricks(g, b.names, '#9fe8ff'); CTR(g, '+ ' + fmt(b.v), 128, 211, { color: b.t & 4 ? '#fff' : '#7dffb0', scale: b.v >= 8000 ? 1 : 1 }); } }
    if (menuT > 18 && run.time > 1) { G.rect(g, 60, 172, 136, 14, '#160c24'); G.rect(g, 62, 174, 132 * min(1, (menuT - 18) / 57), 10, '#c9553f'); T(g, 'KEEP HOLDING: END RUN', 128, 176, { align: 'center', color: '#fff' }); }
    if (p.mode === 'grind' || p.man) meter(g);
    if (boxT > 0 && songName) { const k = boxT > 160 ? (180 - boxT) / 20 : boxT < 20 ? boxT / 20 : 1, w = max(songName.name.length * 6, (songName.by.length + 3) * 4) + 34, x = round(-w + (w + 6) * k); y = 70; box2(g, x, y, w, 27, '#2b2440', '#8e4bc9'); G.rect(g, x + 6, y + 7, 20, 12, '#8d97a8'); G.rect(g, x + 6, y + 7, 20, 2, '#dfe6ee'); G.disc(g, x + 11, y + 14, 3, '#1a1020'); G.disc(g, x + 21, y + 14, 3, '#1a1020'); G.rect(g, x + 10 + (tick >> 3 & 1), y + 13, 2, 2, '#d8d0e0'); G.rect(g, x + 20 + (tick >> 3 & 1), y + 13, 2, 2, '#d8d0e0'); G.rect(g, x + 10, y + 4, 12, 1, '#8d97a8'); T(g, songName.name, x + 30, y + 5, { color: C.gold }); T(g, 'BY ' + songName.by, x + 30, y + 16, { small: true, color: '#cdbfe6' }); }
    pops.forEach((q, i) => { const y = 58 + i * 13 - (q.t < 8 ? 8 - q.t : 0), k = pops.length - 1; if (q.t < 6 || q.t < 95 || q.t & 2) { const lines = q.txt.split('\n'); lines.forEach((l, j) => CTR(g, l, 128, 40 + i * 14 + (y - 58 - i * 13) + (j + (k > 0 && pops.slice(0, i).filter(z => z.txt.includes('\n')).length)) * 10, { color: q.col })); } });
    if (!cup && prog.runs < 3 && prog.coach < 7 && !pops.length && run.time > 0 && t > 70) { const m = ['HOLD RIGHT TO ROLL. HOLD ' + api.btn('b') + ', LET GO: OLLIE', 'UP / DOWN CHANGES LANE', 'IN THE AIR: ' + api.btn('y') + ' + DIRECTION = FLIP', 'AIR: HOLD ' + api.btn('a') + ' = GRAB. LET GO TO LAND', 'JUMP AT A RAIL, TAP ' + api.btn('b') + ' TO GRIND', 'TAP UP, DOWN = MANUAL. LINKS TRICKS!', 'RIDE UP THE END RAMP AND SPIN: LEFT/RIGHT'][prog.coach]; const w = m.length * 6 + 10; G.rect(g, 128 - w / 2, 38, w, 13, 'rgba(22,12,36,.78)'); T(g, m, 128, 41, { align: 'center', color: '#ffe9b0' }); }
  }
  function coach() { if (cup || demo) return; const c = run.combo, n = c ? c.names.join('+') : '', d = [p.mode === 'air' && p.wasVert === 0 && p.air > 14, p.lane !== run.lane0, p.flip, p.grab && p.grab.t > 6, p.mode === 'grind', p.man, /(180|360|540|720|900)/.test(n)][prog.coach]; if (d) { prog.coach++; run.lane0 = p.lane; tone({ wave: 'pulse25', f: 880, d: .08, v: .12 }); if (prog.coach === 7) pop('YOU KNOW EVERYTHING. GO.', '#7dffb0'); } }
  function tricks(g, names, col) { const lines = G.wrap(names.map(n => n.replace(/ /g, '~')).join(' + '), 41).replace(/~/g, ' ').split('\n').slice(-2); lines.forEach((l, i) => CTR(g, l, 128, 201 - (lines.length - 1 - i) * 10, { color: col })); }
  function meter(g) {
    proj(p.x, p.y, p.z); const v = clamp(p.bal, -1, 1), hot = abs(v) > .62, c = hot ? '#ff5f3a' : abs(v) > .35 ? C.gold : '#7dffb0';
    if (p.man) { const x = clamp(round(SX) + 30, 8, 240), y = clamp(round(SY) - 40, 32, 150); G.rect(g, x - 1, y - 1, 8, 46, '#1a1020'); G.rect(g, x, y, 6, 44, '#4a3c68'); G.rect(g, x, y, 6, 7, '#c9a030'); G.rect(g, x, y + 36, 6, 8, '#c93a2c'); G.rect(g, x, y + 22, 6, 1, '#fff'); G.rect(g, x - 3, y + 20 - v * 20, 12, 4, '#1a1020'); G.rect(g, x - 2, y + 21 - v * 20, 10, 2, c); }
    else { const x = clamp(round(SX) - 26, 4, 200), y = clamp(round(SY) - 48, 34, 150); for (let i = 0; i <= 52; i++) { const h = round(((i - 26) / 26) ** 2 * 9); G.rect(g, x + i, y + h - 1, 1, 6, '#1a1020'); G.rect(g, x + i, y + h, 1, 4, abs(i - 26) > 18 ? '#c93a2c' : abs(i - 26) > 10 ? '#8a6a30' : '#4a3c68'); } const h = round(v * v * 9), X = x + 26 + round(v * 25); G.rect(g, X - 2, y + h - 4, 5, 11, '#1a1020'); G.rect(g, X - 1, y + h - 3, 3, 9, c); }
  }

  /* ================= SCENES ================= */
  const go = (s, o) => { scene = s; t = 0; menuT = 0; if (o) o(); };
  const fadeTo = f => { if (after) return; after = f; fade = 1; };
  function title() { go('title'); newRun(api.irand(0, 1), true); cup = null; api.music(SONG_TITLE); }
  function play(i) { demo = false; lv = i; L = LEVELS[i] && buildLevel(LEVELS[i]); go('load'); newRun(i); api.music(null); }
  function begin() { go('run'); p.mute = 1; songI = LEVELS[lv].song; tape(songI); prog.runs++; saveProg(); }
  function tape(i) { songI = i % SONGS.length; songName = SONGS[songI]; api.music(SONGS[songI], { restart: true }); boxT = 180; }
  function finish() { // the run is over
    api.score(run.score); if (cup) { go('judge'); cup.marks = marks(); api.music(null); demo = false; p.v = 0; } else { go('runend'); api.sfx(run.fresh.length ? 'win' : 'select'); }
  }
  function marks() { const s = 5 + 4.8 * (1 - Math.exp(-run.score / 9000)) - min(2, run.bails * .3), q = v => clamp(round(v * 10) / 10, .5, 9.9); return [q(s - .3), q(s + 1.1), q(s + api.rand(-.7, .7))]; }
  const RIVALS = [['SEGFAULT SAL', 9.1], ['NULL POINTER NEL', 8.3], ['RACE CONDITION RAY', 6.8], ['LEGACY LARS', 6.2], ['A GOOSE', 4.4]];
  function standings() { const h = [...cup.heats].sort((a, b) => b - a), mine = round((h[0] + h[1]) / 2 * 10) / 10; cup.mine = mine; cup.table = [...RIVALS.map(r => ({ n: r[0], s: r[1] })), { n: S().name, s: mine, me: 1 }].sort((a, b) => b.s - a.s || (b.me ? 1 : -1)); cup.rank = cup.table.findIndex(r => r.me); go('standings'); }
  function win(rank) { const first = !prog.medal; prog.medal = max(prog.medal, 3 - rank); saveProg(); cup = cup || { rank }; cup.rank = rank; cup.unlock = first; api.complete(); go('win'); newRun(2, true); p.x = 588; p.lane = 1; winPage = 0; cam.x = 588; cam.y = 118; parts.length = 0; api.music(SONG_TITLE, { restart: true }); }
  function lose() { go('lose'); newRun(2, true); cam.x = 588; cam.y = 118; api.music(null); api.sfx('lose'); }
  const ok = () => api.pressed('b') || api.pressed('start'), hop = d => { api.sfx('move'); return d; };

  function update() {
    t++; menuT++; if (discoT > 0) discoT--; if (msgT > 0) msgT--;
    if (after) { fade += 1; if (fade >= 14) { const f = after; after = null; f(); fade = -14; } } else if (fade < 0) fade++;
    if (scene === 'title') { haunt(); sim(); if (tick % 2400 === 2399) newRun(1 - lv, true); if (ok() && !after) { api.sfx('select'); fadeTo(() => { go('skater'); }); } }
    else if (scene === 'skater') { tick++; const n = roster(); if (api.repeat('left')) sel = hop((sel + n - 1) % n); if (api.repeat('right')) sel = hop((sel + 1) % n); if (after) return; if (ok()) { api.save.set('skater', sel); if (sel === 4) quack(); api.sfx('select'); fadeTo(() => { go('level'); const n = total(); lv = n >= 5 && !prog.medal ? 2 : n < 2 ? 0 : prog.school.some(q => q) ? min(lv, 1) : 1; /* never open on a padlock: the ghost on the title leaves lv anywhere */ }); } else if (api.pressed('a')) { api.sfx('back'); fadeTo(title); } }
    else if (scene === 'level') { tick++; if (api.repeat('left')) { lv = hop((lv + 2) % 3); menuT = 0; } if (api.repeat('right')) { lv = hop((lv + 1) % 3); menuT = 0; } if (after) return; if (ok()) { if (total() < need[lv]) { api.sfx('error'); shake = 8; } else { api.sfx('select'); fadeTo(() => { cup = lv === 2 ? { heats: [] } : null; play(lv); }); } } else if (api.pressed('a')) { api.sfx('back'); fadeTo(() => go('skater')); } }
    else if (scene === 'load') { if (t > 110 || (t > 20 && ok())) begin(); }
    else if (scene === 'run') { if (boxT > 0) boxT--; sim(); if (scene === 'run') coach(); if (api.pressed('select')) tape(songI + 1); if (!api.held('select')) menuT = 0; else if (menuT > 75 && run.time > 1) run.time = 1; }
    else if (scene === 'runend') { tick++; if (t > 30) { if (api.pressed('a')) { api.sfx('select'); fadeTo(() => play(lv)); } else if (ok()) { api.sfx('select'); const n = total(), was = n - run.fresh.length; if (was < 5 && n >= 5) lv = 2; else if (was < 2 && n >= 2) lv = 1; fadeTo(() => go('level')); } } }
    else if (scene === 'judge') { tick++; for (const [i, at] of [70, 120, 170].entries()) if (t === at) { api.tone({ wave: 'square', f: 300 + i * 90, d: .08, v: .25 }); api.tone({ wave: 'noise', f: 5000, d: .1, v: .25 }); if (i === 1) api.say("You're absolutely right!"); } if (t === 215) api.sfx(cup.marks[0] > 7 ? 'win' : 'select'); if (t > 225 && ok()) { const m = cup.marks; cup.heats.push(round((m[0] + m[1] + m[2]) / 3 * 10) / 10); fadeTo(() => cup.heats.length < 3 ? play(2) : standings()); } else if (t < 215 && t > 10 && ok()) t = 214; }
    else if (scene === 'standings') { if (t < 100 && t % 14 === 0) api.sfx('blip'); if (t === 100) api.sfx(cup.rank < 3 ? 'win' : 'lose'); if (t > 110 && ok()) fadeTo(() => cup.rank < 3 ? win(cup.rank) : lose()); }
    else if (scene === 'win') { tick++; if (t % 3 === 0) puff(588 + api.rand(-110, 110), 160, api.rand(10, 110), api.pick([C.gold, C.clay, C.cream, '#5fb6ff', '#ff7fb0', '#7dffb0']), .8, 3, .1); for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.x += q.vx * .4; q.y -= 1.1; if (q.y < 0) parts.splice(i, 1); } if (t > 50 && ok()) { api.sfx('blip'); t = 31; if (++winPage > 2) { winPage = 2; fadeTo(title); } } }
    else if (scene === 'lose') { tick++; if (t > 40 && ok()) { api.sfx('select'); fadeTo(() => { cup = { heats: [] }; play(2); }); } else if (t > 40 && api.pressed('a')) { api.sfx('back'); fadeTo(() => { cup = null; go('level'); api.music(SONG_TITLE); }); } }
    else if (scene === 'dev') { if (t > 20 && (ok() || api.pressed('a') || api.pressed('down'))) { api.sfx('door'); scene = 'run'; } if (t === 60) quack(); }
  }

  /* ---- scene painting ---- */
  const veil = (g, a, y = 0, h = H) => { g.globalAlpha = a; G.rect(g, 0, y, W, h, '#160c24'); g.globalAlpha = 1; };
  const stat = (g, n, v, x, y) => { T(g, n, x, y, { small: true, color: '#cdbfe6' }); for (let i = 0; i < 10; i++) { G.rect(g, x + 34 + i * 8, y - 1, 7, 7, '#160c24'); G.rect(g, x + 35 + i * 8, y, 5, 5, i < v ? (i > 6 ? C.gold : C.clay) : '#3a2c58'); } };
  const press = (g, s, y, o = {}) => { if (t & 32 || t < 32) CTR(g, s, o.x || 128, y, { color: '#fff', ...o }); };
  const dyn = f => { const c = { ...cam }; f(); Object.assign(cam, c); };
  function draw(g) {
    g.globalAlpha = 1;
    if (scene === 'title') {
      world(hero); blit(g); for (let i = 0; i < 6; i++) veil(g, .17, 0, 104 - i * 9); veil(g, .5, 190, 34);
      g.drawImage(logo, 128 - logo.width / 2 | 0, 10); T(g, 'DEMO', 248, 176, { align: 'right', small: true, color: tick & 16 ? C.gold : '#fff', outline: '#160c24' });
      press(g, 'PRESS ' + api.btn('start') + ' OR ' + api.btn('b'), 194); CTR(g, 'BEST RUN ' + fmt(api.best()) + '   GOALS ' + total() + '/12' + (prog.medal ? '   ' + ['', 'BRONZE', 'SILVER', 'GOLD'][prog.medal] : ''), 128, 208, { small: true, color: '#cdbfe6' }); CTR(g, '(C) 1999 NEVERSHIPPED INTERACTIVE. NO BIRDS WERE INVOLVED', 128, 216, { small: true, color: '#8f82a8' });
    } else if (scene === 'skater') {
      const s = S(); L = buildLevel(LEVELS[1]); dyn(() => { Object.assign(cam, { x: 234, y: 44, d: 84, hor: 70 }); const save = run; run = null; clearTo(sky('day')); L.m.draw(tick); run = save; blob(200, .5, 70, 15, 0); const pose = tick % 420; const o = { sk: s, x: 200, y: 0, z: 70, yaw: sin(tick * .02) * .9, arms: pose > 330 ? [.9 + sin(tick * .4) * .2, .9 - sin(tick * .4) * .2] : [sin(tick * .08) * .12, -sin(tick * .08) * .12], crouch: .08 + sin(tick * .08) * .07, look: 0, eyes: pose > 330 ? 'happy' : pose % 130 > 124 ? 'shut' : 'open' }; if (pose > 200 && pose < 240) { const k = (pose - 200) / 40; o.hop = sin(k * PI) * 13; o.lift = 2; o.bRoll = k * 2 * PI; o.crouch = .6; } skater3D(o); }); shake = 0; blit(g);
      veil(g, .72, 0, 26); CTR(g, 'CHOOSE YOUR SCUTTLER', 128, 9, { color: C.gold }); box2(g, 124, 36, 126, 146, '#2b2040', C.clay);
      T(g, s.name, 187, 45, { align: 'center', color: '#fff', shadow: '#160c14' }); stat(g, 'AIR', s.air, 132, 62); stat(g, 'SPEED', s.spd, 132, 74); stat(g, 'BALANCE', s.bal, 132, 86); stat(g, 'SPIN', s.spin, 132, 98); G.rect(g, 132, 112, 110, 1, '#5b4a78'); T(g, s.bio, 132, 120, { small: true, color: '#ffe9d0', lh: 9 });
      T(g, 'STANCE: ' + ['REGULAR', 'REGULAR EXPRESSION', 'GOOFY', 'UPRIGHT', 'WADDLE'][sel], 132, 154, { small: true, color: '#9fe0ff' }); T(g, 'SPONSOR: ' + ['BUGWAX', 'RHYMEZONE-ISH', 'TINY WHEELS CO', 'DEEP THOUGHTS', 'BATH'][sel], 132, 164, { small: true, color: '#9fe0ff' });
      const n = roster(); for (let i = 0; i < n; i++) G.rect(g, 63 - n * 5 + i * 10, 176, 6, 6, i === sel ? C.gold : '#160c24'); CTR(g, '<', 12 - (tick >> 4 & 1), 62, { scale: 2, color: C.gold }); CTR(g, '>', 114 + (tick >> 4 & 1), 62, { scale: 2, color: C.gold });
      veil(g, .72, 196, 28); CTR(g, 'LEFT/RIGHT: PICK   ' + api.btn('b') + ': OK   ' + api.btn('a') + ': BACK', 128, 206, {});
    } else if (scene === 'level') {
      const d = LEVELS[lv], lock = total() < need[lv]; L = buildLevel(d); dyn(() => { Object.assign(cam, { x: d.len / 2 + sin(menuT * .004 - .6) * (d.len / 2 - 150), y: 140, d: 262, hor: 6 }); const r = run; run = null; world(); run = r; }); shake = max(0, shake - 1); blit(g); if (lock) veil(g, .62, 0, 120);
      veil(g, .72, 0, 28); CTR(g, d.name, 128, 5, { color: C.gold }); CTR(g, d.sub, 128, 17, { small: true, color: '#fff' }); CTR(g, '<', 12 - (tick >> 4 & 1), 62, { scale: 2, color: C.gold }); CTR(g, '>', 246 + (tick >> 4 & 1), 62, { scale: 2, color: C.gold });
      if (lock) { G.rect(g, 116, 60, 24, 20, C.gold); G.rect(g, 118, 62, 20, 16, '#c98f33'); G.frame(g, 120, 48, 16, 14, C.gold); G.rect(g, 126, 67, 4, 7, '#160c24'); CTR(g, 'FINISH ' + need[lv] + ' GOALS TO UNLOCK. YOU HAVE ' + total() + '.', 128, 90, { small: true }); }
      box2(g, 14, 116, 228, 86, '#f4ead2', '#b98a54'); G.rect(g, 104, 110, 48, 10, '#59627c'); G.rect(g, 106, 111, 44, 2, '#aab2c4'); G.rect(g, 120, 107, 16, 5, '#59627c');
      if (d.goals) { for (let i = 0; i < 6; i++) { const y = 126 + i * 10, done = prog[d.id][i]; G.rect(g, 24, y, 8, 8, '#5b3b2a'); G.rect(g, 25, y + 1, 6, 6, '#fffaf0'); if (done) { G.line(g, 26, y + 3, 28, y + 6, C.red, 1); G.line(g, 28, y + 6, 33, y - 2, C.red, 1); G.line(g, 26, y + 4, 28, y + 7, C.red, 1); } T(g, goalText(d, i), 38, y, { color: done ? '#a08a6a' : '#3a2620' }); } T(g, d.hint, 128, 189, { align: 'center', small: true, color: '#a0522d' }); }
      else T(g, 'THREE 45 SECOND HEATS.\nTHE BEST TWO COUNT.\nTOP THREE GETS A MEDAL.\nBAILS COST POINTS. JUDGE 3\nIS RUNNING HOT TODAY.' + (prog.medal ? '\nYOUR MEDAL: ' + ['', 'BRONZE', 'SILVER', 'GOLD'][prog.medal] : ''), 28, 128, { color: '#3a2620', lh: 11 });
      veil(g, .6, 206, 18); CTR(g, api.btn('b') + ': DROP IN    ' + api.btn('a') + ': BACK    GOALS ' + total() + '/12', 128, 211, {});
    } else if (scene === 'load') {
      const d = LEVELS[lv]; G.bands(g, 0, 0, W, H, ['#160c24', '#241a3c', '#3a2458', '#5a2f5a', '#8a3f4a']); G.spark(g, 128, 92, 44 + sin(t * .1) * 4, '#7a3f72', t * .04); G.clawd(g, 128, 108, { scale: 3, pose: 'walk', frame: t >> 3, hat: { helmet: 'helmet', band: 'band', cap: 'cap' }[S().hat] || '', hatColor: S().hc, eyes: S().hat === 'shades' ? 'shades' : 'open', color: S().col });
      G.rect(g, 90, 109, 76, 4, '#160c14'); G.rect(g, 92, 109, 72, 2, '#c9553f'); G.disc(g, 104, 116, 3, C.cream); G.disc(g, 152, 116, 3, C.cream);
      CTR(g, d.name, 128, 18, { scale: d.name.length > 14 ? 2 : 2, color: C.gold }); CTR(g, cup ? 'HEAT ' + (cup.heats.length + 1) + ' OF 3' : d.sub, 128, 40, { small: true });
      const v = VERBS[(prog.runs * 3 + lv) % VERBS.length]; CTR(g, v + '...'.slice(0, 1 + (t >> 4) % 3), 128, 142, {}); G.rect(g, 48, 156, 160, 8, '#160c24'); G.rect(g, 50, 158, 156 * min(1, t < 80 ? t / 90 : .97), 4, C.clay); CTR(g, G.wrap(TIPS[(prog.runs + lv) % TIPS.length], 40), 128, 180, { small: true, color: '#ffe9d0', lh: 9 }); CTR(g, 'NOW READING FROM A CARTRIDGE. THIS IS FOR SHOW.', 128, 212, { small: true, color: '#c98a92' });
    } else if (scene === 'run') { world(hero); blit(g); if (discoT > 0) { g.globalAlpha = .12; G.rect(g, 0, 0, W, H, ['#ff5fa2', '#4ad0ff', '#ffe14a', '#7dffb0'][tick >> 4 & 3]); g.globalAlpha = 1; } hud(g); if (run.over) CTR(g, 'TIME!', 128, 90, { scale: 3, color: C.gold }); if (t < 70) { const k = t < 45 ? 'READY?' : 'SCUTTLE!'; CTR(g, k, 128, 103, { scale: 2, color: t < 45 ? '#fff' : C.gold }); } }
    else if (scene === 'runend') {
      world(hero); blit(g); veil(g, .55); const d = L.def; CTR(g, 'RUN OVER', 128, 10, { scale: 2, color: C.gold }); box2(g, 28, 34, 200, 60, '#2b2040', C.clay);
      T(g, 'SCORE', 42, 43, { color: '#cdbfe6' }); T(g, fmt(run.score), 214, 43, { align: 'right', color: '#fff' }); T(g, 'BEST COMBO', 42, 55, { color: '#cdbfe6' }); T(g, fmt(run.best), 214, 55, { align: 'right', color: '#fff' }); T(g, 'BAILS', 42, 67, { color: '#cdbfe6' }); T(g, String(run.bails), 214, 67, { align: 'right', color: run.bails ? '#ff7a66' : '#7dffb0' }); T(g, 'HIGH SCORE', 42, 79, { color: '#cdbfe6' }); T(g, fmt(api.best()), 214, 79, { align: 'right', color: run.score && run.score >= api.best() ? C.gold : '#fff' });
      box2(g, 28, 100, 200, 74, '#f4ead2', '#b98a54'); for (let i = 0; i < 6; i++) { const y = 107 + i * 10, done = prog[d.id][i], nw = run.fresh.includes(i); G.rect(g, 38, y, 8, 8, '#5b3b2a'); G.rect(g, 39, y + 1, 6, 6, '#fffaf0'); if (done) { G.line(g, 40, y + 3, 42, y + 6, C.red); G.line(g, 42, y + 6, 47, y - 2, C.red); } T(g, goalText(d, i), 52, y, { color: nw ? (t & 8 ? '#c93a2c' : '#e0762f') : done ? '#a08a6a' : '#3a2620' }); }
      const n = total(); CTR(g, n >= 5 ? 'THE CONTEXT CUP IS OPEN!' : n >= 2 ? (5 - n) + ' MORE GOAL' + (n === 4 ? '' : 'S') + ' OPENS THE CONTEXT CUP' : (2 - n) + ' MORE GOAL' + (n === 1 ? '' : 'S') + ' OPENS TOKEN HIGH', 128, 183, { color: '#9fe0ff' }); press(g, api.btn('b') + ': LEVELS    ' + api.btn('a') + ': GO AGAIN', 202);
    } else if (scene === 'judge') judge(g); else if (scene === 'standings') table(g); else if (scene === 'win') medal(g);
    else if (scene === 'lose') {
      dyn(() => { Object.assign(cam, { x: 596, y: 36, d: 104, hor: 58 }); clearTo(sky('arena')); L.m.draw(0); atX(L.paths[0], 588); blob(588, .5, 12, 14, 0); skater3D({ sk: S(), x: 588, y: 0, z: 12, yaw: .2, noBoard: 1, crouch: 1, eyes: 'shut', arms: [-.7, -.7], look: 0 }); const B = mul(rZ(.35), rX(PI)); board3D(B, 622, 6, 14, S()); }); blit(g); veil(g, .35); veil(g, .6, 0, 58);
      CTR(g, 'NO MEDAL', 128, 14, { scale: 3, color: '#ff7a66' }); CTR(g, 'YOU FINISHED ' + ['', '', '', '4TH', '5TH', '6TH, BEHIND A GOOSE'][cup && cup.rank || 3] + '.', 128, 44, {}); box2(g, 24, 172, 208, 42, '#2b2040', '#7d8aa8'); T(g, "GREAT ATTEMPT! SHALL I TRY AGAIN?", 128, 179, { align: 'center', small: true, color: '#ffe9d0' }); if (t & 32 || t < 32) T(g, api.btn('b') + ': TRY AGAIN   ' + api.btn('a') + ': GO PRACTISE', 128, 190, { align: 'center' }); T(g, 'NO RATE LIMIT ON RETRIES', 128, 203, { align: 'center', small: true, color: '#9fe0ff' });
    } else if (scene === 'dev') devroom(g);
    if (msgT > 0) { const y = 96 + (msgT > 140 ? (msgT - 140) * 3 : 0); G.rect(g, 0, y, W, 17, '#160c24'); G.rect(g, 0, y + 1, W, 1, C.gold); G.rect(g, 0, y + 15, W, 1, C.gold); T(g, msg, 128, y + 5, { align: 'center', color: msgT & 8 ? C.gold : '#fff' }); }
    if (fade) { const k = abs(fade) / 14; g.fillStyle = '#0c0814'; for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) { const s = clamp(k * 26 - (x + y) / 60, 0, 16); if (s > 0) g.fillRect(x + 8 - s / 2, y + 8 - s / 2, s, s); } }
  }
  const JUDGES = [['THE LINTER', '#c4603f', '', 'angry'], ['YES-MAN', C.clay, 'party', 'happy'], ['TEMP 1.0', '#e59068', 'wizard', 'star']];
  function judge(g) {
    dyn(() => { Object.assign(cam, { x: 588, y: 150, d: 262, hor: 20 }); clearTo(sky('arena')); L.m.draw(tick); }); blit(g); veil(g, .25); veil(g, .7, 0, 30); CTR(g, 'HEAT ' + (cup.heats.length + 1) + ': ' + fmt(run.score) + ' POINTS', 128, 7, { color: C.gold }); CTR(g, run.bails ? run.bails + ' BAIL' + (run.bails > 1 ? 'S' : '') + '. THE LINTER SAW THAT.' : 'ZERO BAILS. ZERO WARNINGS.', 128, 19, { small: true });
    JUDGES.forEach(([n, c, hat, eyes], i) => { const x = 46 + i * 82, up = t > 70 + i * 50;
      if (up) { const y = 60 + max(0, 8 - (t - 70 - i * 50)) * 6; G.rect(g, x - 20, y + 34, 3, 40, '#8a5a34'); G.rect(g, x - 25, y - 1, 50, 38, '#160c24'); G.rect(g, x - 24, y, 48, 36, '#fffaf0'); G.rect(g, x - 24, y + 32, 48, 4, '#d8cba8'); G.rect(g, x - 24, y, 48, 4, [C.clay, '#ff7fb0', '#8e4bc9'][i]); T(g, cup.marks[i].toFixed(1), x + 1, y + 10, { align: 'center', scale: 2, color: '#1a1020' }); }
      G.clawd(g, x, 166, { scale: 4, color: c, hat, eyes: up || t & 64 ? eyes : 'open', pose: up ? 'cheer' : 'stand', frame: up ? t >> 3 : t >> 5 });
      if (n === 'THE LINTER') { G.rect(g, x - 20, 132, 14, 2, '#1a1020'); G.rect(g, x + 6, 132, 14, 2, '#1a1020'); G.rect(g, x - 6, 134, 12, 2, '#1a1020'); } });
    G.rect(g, 0, 164, W, 60, '#160c24'); G.rect(g, 0, 166, W, 58, '#5b3427'); for (let x = 0; x < W; x += 32) G.rect(g, x, 166, 1, 30, '#3f2219'); G.rect(g, 0, 166, W, 4, '#b98a54'); G.rect(g, 0, 170, W, 1, '#3f2219'); JUDGES.forEach(([n], i) => { const x = 46 + i * 82; G.rect(g, x - 28, 175, 56, 13, '#160c24'); G.rect(g, x - 27, 176, 54, 11, '#e8d8a8'); T(g, n, x, 179, { align: 'center', small: true, color: '#3a2620' }); });
    const say = t > 215 ? null : t > 170 ? 'TEMP 1.0: "TASTES LIKE PURPLE."' : t > 120 ? 'YES-MAN: "YOU\'RE ABSOLUTELY RIGHT!"' : t > 70 ? 'THE LINTER: "MISSING SEMICOLON."' : 'THE JUDGES ARE THINKING...'; if (say) CTR(g, say, 128, 202, { color: '#ffe9d0' }); else { const m = cup.marks; CTR(g, 'HEAT SCORE ' + (round((m[0] + m[1] + m[2]) / 3 * 10) / 10).toFixed(1), 128, 194, { scale: 1, color: C.gold }); press(g, 'PRESS ' + api.btn('b'), 209); }
  }
  function table(g) { G.bands(g, 0, 0, W, H, ['#160c24', '#241a3c', '#3a2458', '#5a2f5a']); G.spark(g, 128, 112, 120, '#2f2050', t * .006); CTR(g, 'FINAL STANDINGS', 128, 14, { scale: 2, color: C.gold }); CTR(g, 'YOUR HEATS: ' + cup.heats.map(h => h.toFixed(1)).join('  ') + '   BEST TWO COUNT', 128, 36, { small: true }); cup.table.forEach((r, i) => { if (t < (6 - i) * 14) return; const y = 50 + i * 23; G.rect(g, 26, y + 2, 208, 19, 'rgba(0,0,0,.4)'); G.rect(g, 24, y, 208, 19, r.me ? C.clay : '#3a2c58'); G.rect(g, 24, y, 208, 2, r.me ? C.clayLight : '#5b4a78'); G.disc(g, 38, y + 9, 7, ['#ffcb4d', '#d5dce8', '#d08a4a', '#241a3c', '#241a3c', '#241a3c'][i]); T(g, String(i + 1), 39, y + 6, { align: 'center', color: i < 3 ? '#3a2620' : '#cdbfe6' }); T(g, r.n, 54, y + 6, { color: '#fff', shadow: '#241a3c' }); T(g, r.s.toFixed(1), 224, y + 6, { align: 'right', color: '#fff', shadow: '#241a3c' }); }); if (t > 110) press(g, 'PRESS ' + api.btn('b'), 200); }
  function medal(g) {
    const r = cup.rank || 0, hs = [[588, 44], [545, 30], [631, 18]], cast = [S(), { ...SKATERS[1], hat: 'cap', hc: '#8e4bc9', col: C.clayDark }, { ...SKATERS[2], hat: 'band', hc: C.red, col: C.clayLight, scale: 1 }], order = r === 0 ? [0, 1, 2] : r === 1 ? [1, 0, 2] : [1, 2, 0];
    dyn(() => { Object.assign(cam, { x: 588, y: 74, d: 214, hor: 60 }); clearTo(sky('arena')); L.m.draw(tick); hs.forEach(([x, h], i) => { obox(IDEN, x, 0, 20, 0, h / 2, 0, 20, h / 2, 13, ramp(['#ffcb4d', '#c9d2de', '#d08a4a'][i])); skater3D({ sk: cast[order[i]], x, y: h, z: 20, noBoard: 1, eyes: 'happy', yaw: sin(tick * .05 + i) * .3, arms: [.8 + sin(tick * .3 + i) * .3, .8 - sin(tick * .3 + i) * .3], hop: order[i] === 0 ? abs(sin(tick * .12)) * 9 : 0, crouch: .1, look: 0, duckHat: konami && order[i] === 0 }); }); for (const q of parts) dot3(q.x, q.y, q.z, 3, q.c, 12); }); blit(g); veil(g, .55, 0, 46);
    CTR(g, ['GOLD', 'SILVER', 'BRONZE'][r] + ' MEDAL!', 128, 8, { scale: 3, color: ['#ffcb4d', '#e4ebf4', '#e8a060'][r] }); CTR(g, 'THE CONTEXT CUP 1999', 128, 35, { small: true });
    box2(g, 12, 160, 232, 58, '#2b2040', C.clay); const page = [`${S().name} LANDS IT ALL.\nTHE CROWD REMEMBERS EVERY TRICK,\nRIGHT UP TO THE CONTEXT LIMIT.`, cup.unlock ? 'NEW SCUTTLER: THE RUBBER DUCK!\nHE HAS BEEN LISTENING THIS WHOLE\nTIME. FIND HIM AT SKATER SELECT.' : 'THE RUBBER DUCK NODS SLOWLY FROM\nTHE STANDS. HE ALWAYS KNEW.\nYOU TOLD HIM THE WHOLE PLAN.', 'A GAME BY CLAWD, CLAWD, CLAWD\nAND CLAWD. BIRDS HARMED: NONE.\nTHANKS FOR SCUTTLING!'][winPage]; T(g, page, 128, 168, { align: 'center', color: '#ffe9d0', lh: 11 }); if (t & 32) T(g, api.btn('b') + ' >', 236, 206, { align: 'right', small: true, color: C.gold });
  }
  function devroom(g) {
    G.rect(g, 0, 0, W, H, '#3a3350'); for (let y = 0; y < 130; y += 12) for (let x = (y / 12 & 1) * 12; x < W; x += 24) G.rect(g, x, y, 12, 12, '#433b5c'); G.rect(g, 0, 130, W, 94, '#7a5a48'); for (let y = 130; y < H; y += 10) G.rect(g, 0, y, W, 1, '#5f4436'); G.rect(g, 0, 128, W, 4, '#241a3c');
    box2(g, 34, 10, 188, 50, '#f4ead2', '#b98a54'); T(g, 'WELCOME TO THE DEV ROOM', 128, 17, { align: 'center', color: '#a0522d' }); T(g, 'FOUR CLAWDS, ONE BIG WINDOW, NO DOOR.\nWE CUT THE HOVERBOARD LEVEL AT 4AM.\nIF YOU FOUND THIS, YOU ARE THE QA TEAM.', 128, 31, { align: 'center', small: true, color: '#3a2620', lh: 9 });
    for (let i = 0; i < 4; i++) { const x = 40 + i * 58, y = 150 + (i & 1) * 26; G.rect(g, x - 24, y, 48, 5, '#c08a52'); G.rect(g, x - 24, y + 5, 48, 2, '#5b371f'); G.rect(g, x - 21, y + 7, 3, 20, '#5b371f'); G.rect(g, x + 18, y + 7, 3, 20, '#5b371f'); G.clawd(g, x - 2, y + 1, { scale: 2, frame: (t >> 3) + i, pose: 'walk', hat: ['phones', '', 'cap', 'wizard'][i], eyes: i === 1 ? 'shut' : 'open' }); G.rect(g, x + 4, y - 17, 20, 16, '#d8cba8'); G.rect(g, x + 6, y - 15, 16, 11, '#a89c7c'); G.rect(g, x + 10, y - 1, 8, 2, '#a89c7c'); }
    G.disc(g, 128, 208, 7, '#ffcb3a'); G.disc(g, 134, 198, 5, '#ffcb3a'); G.rect(g, 138, 198, 5, 2, '#f08a24'); G.rect(g, 135, 196, 1, 2, '#1b1210'); if (t > 60 && t < 130) CTR(g, 'QUACK (HE IS THE LEAD)', 190, 194, { small: true }); CTR(g, api.btn('b') + ': LEAVE QUIETLY', 60, 212, { small: true });
    box2(g, 20, 70, 96, 42, '#eef4f4', '#8d97a8'); T(g, 'TODO\n- GRAVITY (WONTFIX)\n- 15 GAMES BY FRIDAY\n- BIRDS???', 27, 77, { small: true, color: '#3157d5', lh: 8 }); box2(g, 138, 70, 98, 42, '#17224a', '#8d97a8'); G.disc(g, 216, 86, 7, '#fff3d0'); for (let i = 0; i < 9; i++) G.rect(g, 144 + i * 10, 100 - (i * 7 % 13), 8, 9 + (i * 7 % 13), '#0d1430'); for (let i = 0; i < 7; i++) G.rect(g, 147 + i * 12, 104 - (i % 3), 2, 2, t + i * 9 & 64 ? C.gold : '#5b4a28'); G.rect(g, 136, 109, 102, 3, '#8d97a8'); T(g, 'DAYS SINCE LAST BAIL: 0', 68, 118, { align: 'center', small: true, color: '#cdbfe6' });
  }

  title();
  return {
    update, draw, canPause: () => scene === 'run' && !after,
    cheat(id) {
      const pop = m => { msg = m; msgT = 160; };
      if (id === 'konami') { konami = flags.big = !flags.big; pop(flags.big ? 'BIG HEAD MODE! OLLIES NOW QUACK' : 'HEADS BACK TO NORMAL'); api.toast(flags.big ? 'Big head mode. It was 1999, it was the law.' : 'Head size restored to factory settings.'); quack(); if (run && !demo) { run.on = true; run.spec = 1; } }
      if (id === 'moon') { moon = !moon; pop(moon ? 'MOON PHYSICS + PERFECT BALANCE' : 'GRAVITY REINSTALLED'); }
      if (id === 'disco') { discoT = 3600; pop('DISCO CONTEXT! SPECIAL METER FULL'); if (run && !demo) { run.on = true; run.spec = 1; } }
    },
    debug: {
      goto(name, arg) {
        after = null; fade = 0; if (name === 'title') title(); else if (name === 'play' || name === 'farm') { cup = null; play(0); begin(); t = 71; } else if (name === 'school') { cup = null; play(1); begin(); t = 71; } else if (name === 'comp') { cup = { heats: [] }; play(2); begin(); t = 71; }
        else if (name === 'judge') { cup = { heats: [] }; play(2); run.score = arg || 9000; finish(); } else if (name === 'standings') { cup = { heats: arg || [8.1, 7.7, 6] }; standings(); } else if (name === 'runend') { cup = null; play(0); run.score = 6200; run.best = 1800; run.bails = 2; run.fresh = [0]; prog.farm[0] = 1; finish(); }
        else if (name === 'win') { cup = { heats: [], rank: arg || 0 }; win(arg || 0); } else if (name === 'lose') { cup = { heats: [], rank: 5 }; lose(); } else if (name === 'dev') { cup = null; play(0); begin(); scene = 'dev'; t = 0; } else go(name);
      },
      set(o) { Object.assign(p, o); if (o.x != null) { p.s = atX(path(), p.x); atS(path(), p.s); p.y = hY; p.z = LZ[p.lane]; cam.x = p.x; } if (o.time != null) run.time = o.time; if (o.special) { run.on = true; run.spec = 1; } if (o.prog) Object.assign(prog, o.prog); },
      state: () => ({ scene, t, tick, lv, sel, x: p.x, y: p.y, v: p.v, vx: p.vx, vy: p.vy, a: p.a, lane: p.lane, z: p.z, mode: p.mode, dir: p.dir, bal: p.bal, man: p.man, yaw: p.yaw, vert: p.vert, eta: p.mode === 'air' ? eta() : 0, flip: !!p.flip, grab: !!p.grab, spec: run.spec, on: run.on, score: run.score, best: run.best, time: run.time, over: run.over, bails: run.bails, combo: run.combo && { base: run.combo.base, mult: run.combo.mult, names: run.combo.names.slice() }, letters: run.letters, mon: run.mon, tape: run.tape, gaps: Object.keys(run.gaps), goals: { farm: prog.farm, school: prog.school }, total: total(), medal: prog.medal, stats: run.stats, demo, cup: cup && { heats: cup.heats, rank: cup.rank, marks: cup.marks }, len: L.def.len })
    }
  };
}

/* a logo that looks like it was sprayed on a mini ramp by somebody with homework due */
function makeLogo(bare) {
  const [out, o] = G.canvas(248, 84);
  const word = (s, sc, x, y, cols, edge, skew) => {
    const w = s.length * 6 * sc, h = 8 * sc, [a, ag] = G.canvas(w, h); G.text(ag, s, 0, 0, { scale: sc, color: '#fff' }); ag.globalCompositeOperation = 'source-atop'; cols.forEach((c, i) => G.rect(ag, 0, i * 7 * sc / cols.length, w, 7 * sc / cols.length + 1, c));
    ag.globalCompositeOperation = 'source-atop'; let r = 11; const rn = n => (r = r * 16807 % 2147483647) % n; for (let i = 0; i < w / 3; i++) { ag.fillStyle = edge; const X = rn(w), Y = rn(h); ag.fillRect(X, Y, 1 + rn(4), 1); }
    const put = (im, dx, dy) => { for (let j = 0; j < h; j++) o.drawImage(im, 0, j, w, 1, x + dx + round((h - j) * skew), y + dy + j, w, 1); }, k = G.tint(a, edge), hi = G.tint(a, '#fff3d0');
    for (let q = 5; q >= 3; q--) put(k, q, q); for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, 2], [-2, 2], [2, -2]]) put(k, dx, dy); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) put(hi, dx, dy); put(a, 0, 0);
  };
  word("TONY CLAWK'S", 2, 14, 7, ['#fff', '#ffe9b0', '#ffcb4d'], '#160c24', .15); word('PRO SCUTTLER', 3, 12, 34, ['#ffcb4d', '#f59a4a', '#d97757', '#c04a34', '#8a2a3a'], '#160c24', .15);
  o.fillStyle = '#160c24'; o.fillRect(178, 4, 60, 21); o.fillStyle = '#c93a2c'; o.fillRect(180, 6, 56, 17); G.text(o, 'SCUTTLE\nOR DIE()', 209, 8, { small: true, align: 'center', color: '#fff' });
  if (bare) return out;
  o.fillStyle = '#160c24'; o.fillRect(20, 67, 190, 6); o.fillRect(38, 72, 12, 7); o.fillRect(180, 72, 12, 7); o.fillStyle = '#5fb6ff'; o.fillRect(22, 68, 186, 3); o.fillStyle = C.cream; o.fillRect(40, 72, 8, 5); o.fillRect(182, 72, 8, 5); return out;
}

/* ================================================================= BOX ART */
function label(g, w, h) {
  G.bands(g, 0, 0, w, h, ['#2b1650', '#4a2068', '#8a2f66', '#d0503f', '#f0903a', '#ffcb4d']); G.disc(g, 176, 84, 52, '#ffe9a0'); G.disc(g, 176, 84, 46, '#fff6d0');
  for (let i = 0; i < 16; i++) { const x = i * 17, hh = 14 + (i * 37 % 26); G.rect(g, x, 128 - hh, 15, hh + 10, '#3a1a4a'); for (let k = 0; k < 4; k++) if ((i * 3 + k) % 3) G.rect(g, x + 3 + (k & 1) * 6, 132 - hh + (k >> 1) * 7, 3, 3, '#ffcb4d'); }
  for (let x = 0; x < 150; x++) { const y = 176 - 74 * (1 - Math.sqrt(max(0, 1 - ((150 - x) / 150) ** 2))) * 1.15; G.rect(g, x, y - 26 > 90 ? y - 26 : y - 26, 1, h, x % 24 < 1 ? '#7d5228' : '#cf9a5c'); G.rect(g, x, y - 26, 1, 3, '#f4d8a0'); if (x % 24 < 5) G.rect(g, x, y - 12, 1, h, '#a87443'); } G.rect(g, 150, 150, w, 60, '#cf9a5c'); G.rect(g, 150, 150, w, 3, '#f4d8a0'); for (let x = 168; x < w; x += 24) G.rect(g, x, 154, 5, 50, '#a87443'); for (let y = 90; y < 98; y++) G.rect(g, 0, y - 12, 9, 2, '#dfe6ee');
  g.save(); g.translate(150, 118); g.rotate(-.36); G.rect(g, -56, 26, 112, 9, '#160c24'); G.rect(g, -54, 28, 108, 4, '#d8322c'); G.rect(g, -54, 28, 108, 1, '#ff8a7a'); for (const x of [-36, 36]) { G.disc(g, x, 39, 7, '#160c24'); G.disc(g, x, 39, 5, C.cream); G.disc(g, x, 39, 2, '#8d8494'); }
  const im = { scale: 6, pose: 'jump', eyes: 'happy', hat: 'helmet', hatColor: '#34343f' }; for (const [a, b] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) G.clawd(g, a, 29 + b, { ...im, color: '#160c24', hatColor: '#160c24' }); G.clawd(g, 0, 29, im); g.restore();
  for (let i = 0; i < 7; i++) G.line(g, 20 + i * 9, 186 - i * 6, 62 + i * 7, 158 - i * 6, '#fff3d0', 1);
  const lg = makeLogo(true); g.drawImage(lg, 4, 2); G.rect(g, 0, 176, w, 16, '#160c24'); G.text(g, 'KICKFLIP YOUR CONTEXT WINDOW', 6, 180, { small: true, color: C.gold }); G.rect(g, 196, 170, 56, 20, '#fff'); G.rect(g, 198, 172, 52, 16, '#160c24'); G.text(g, 'RATED C\nFOR CLAWD', 224, 174, { small: true, align: 'center', color: '#fff' });
}

SS.register({
  id: 'skate', title: "Tony Clawk's Pro Scuttler", homage: "Tony Hawk's Pro Skater", year: 1999, genre: 'Extreme sports', plastic: '#4a4d57',
  blurb: 'Four legs! Four wheels! Zero knee pads! Two minutes to grind a server rack, find the secret tape and land the 900 before the context runs out!',
  controls: [['left/right', 'Push. In the air: spin'], ['b', 'Hold, let go to ollie. Tap at a rail to grind'], ['a', 'Grab: hold + direction. LET GO to land'], ['y', 'Flip trick + direction'], ['up/down', 'Change lane. Up then down: manual'], ['down', 'Landing off an end ramp: revert'], ['a', 'SPECIAL lit: left, right + grab = 900. Down, up + grab = the duck'], ['select', 'Next tape. Hold it to end the run early']],
  cheats: [{ id: 'moon', code: 'up up up a left left left a', name: 'Moon physics, perfect balance' }, { id: 'disco', code: 'left right left right up up select', name: 'Disco Context (special meter full)' }],
  label, create
});
})();
