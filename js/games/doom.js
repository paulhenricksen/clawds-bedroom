/* DOOMSCROLL - a market-stall tribute to the 1993 corridor shooter.
   Column raycaster with real floor/ceiling heights, slide-up doors, sky, light levels and a per-pixel z-buffer. */
(() => {
'use strict';
const G = SS.G, C = SS.C;
const VW = 256, VH = 184, F = 128, TAU = Math.PI * 2;
/* same as G.canvas, but tells the browser we are going to read the pixels back */
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; return [c, g]; };
const norm = a => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };

/* ================================================================ palette, textures, sprites
   Everything is painted once with canvas calls, then boiled down to colour indices so that the
   renderer can look colours up through 32 light levels, the way 1993 did it. */
let A = null;                                            // built on first create(), shared by later resets
const PMAX = 2048, palR = [0], palG = [0], palB = [0], palMap = new Map();
function colour(r, g, b) {
  r = r + 8 >> 4; g = g + 8 >> 4; b = b + 8 >> 4; r = Math.min(15, r); g = Math.min(15, g); b = Math.min(15, b);
  const k = r << 8 | g << 4 | b; let i = palMap.get(k); if (i) return i;
  if (palR.length >= PMAX) return 1;
  i = palR.length; palR.push(r * 17); palG.push(g * 17); palB.push(b * 17); palMap.set(k, i); return i;
}
function toIndex(cv) {                                   // column-major, 0 = transparent
  const w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data, o = new Uint16Array(w * h);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) { const i = (y * w + x) * 4; if (d[i + 3] > 100) o[x * h + y] = colour(d[i], d[i + 1], d[i + 2]); }
  return o;
}
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % 10000 / 10000; };
function grain(cv, k) {                                  // gritty 8-bit noise
  const g = cv.getContext('2d'), im = g.getImageData(0, 0, cv.width, cv.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = 1 + (Math.floor(rnd() * 3) - 1) * k; d[i] *= n; d[i + 1] *= n; d[i + 2] *= n; }
  g.putImageData(im, 0, 0);
}
function tex(fn, k = .09) { const [cv, g] = canvas(64, 64); fn(g, (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }); if (k) grain(cv, k); return toIndex(cv); }
/* sprites get an automatic dark outline plus a rim of light from the top left */
function finish(cv, line = '#140a10') {
  const w = cv.width, h = cv.height, g = cv.getContext('2d'), im = g.getImageData(0, 0, w, h), s = new Uint8ClampedArray(im.data), d = im.data;
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && s[(y * w + x) * 4 + 3] > 100;
  const n = parseInt(line.slice(1), 16);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (!on(x, y)) { if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) { d[i] = n >> 16; d[i + 1] = n >> 8 & 255; d[i + 2] = n & 255; d[i + 3] = 255; } else d[i + 3] = 0; continue; }
    let k = 1; if (!on(x - 1, y - 1) || !on(x, y - 2)) k = 1.28; else if (!on(x + 1, y + 1) || !on(x + 2, y + 2)) k = .66; else if (!on(x + 4, y + 3)) k = .84;
    d[i] = s[i] * k; d[i + 1] = s[i + 1] * k; d[i + 2] = s[i + 2] * k; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return cv;
}
function spr(w, h, fn, o = {}) { const [cv, g] = canvas(w, h); fn(g, (x, y, ww, hh, c) => { g.fillStyle = c; g.fillRect(x, y, ww, hh); }); if (o.line !== null) finish(cv, o.line); return { w, h, px: toIndex(cv), cv, s: o.s || 1 / 64, bright: !!o.bright, lift: o.lift || 0 }; }
function dissolve(sp, k) {                               // death frame: the picture falls apart into pixels
  const o = new Uint16Array(sp.px.length), h = sp.h;
  for (let x = 0; x < sp.w; x++) for (let y = 0; y < h; y++) { const c = sp.px[x * h + y]; if (!c) continue; const r = rnd(); if (r < k * .82) continue; const ny = Math.min(h - 1, Math.floor(y + (h - y) * k * (.55 + r * .5))), nx = G.clamp(Math.round(x + (x - sp.w / 2) * k * .5 * r), 0, sp.w - 1); o[nx * h + ny] = c; }
  return { ...sp, px: o, cv: null };
}
const poly = (g, pts, c) => { // filled polygon, hard pixel edges
  g.fillStyle = c; let y0 = 1e9, y1 = -1e9; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  for (let y = Math.floor(y0); y < y1; y++) { const xs = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], yy = y + .5; if ((a[1] <= yy) !== (b[1] <= yy)) xs.push(a[0] + (yy - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) g.fillRect(Math.round(xs[i]), y, Math.max(1, Math.round(xs[i + 1]) - Math.round(xs[i])), 1); }
};
const oval = (g, cx, cy, rx, ry, c) => { g.fillStyle = c; for (let y = -Math.floor(ry); y <= ry; y++) { const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - y * y / (ry * ry))) + .3); g.fillRect(Math.round(cx) - w, Math.round(cy) + y, w * 2 + 1, 1); } };
const teeth = (g, x, y, w, h, n, up, c = '#fff8e0') => { const s = w / n; for (let i = 0; i < n; i++) poly(g, up ? [[x + i * s, y + h], [x + (i + 1) * s, y + h], [x + (i + .5) * s, y]] : [[x + i * s, y], [x + (i + 1) * s, y], [x + (i + .5) * s, y + h]], c); };
const thumbDown = (g, x, y, c, d) => { g.fillStyle = d; g.fillRect(x, y, 8, 6); g.fillRect(x + 1, y + 6, 4, 4); g.fillRect(x + 1, y + 10, 3, 1); g.fillStyle = c; g.fillRect(x + 9, y - 1, 3, 7); g.fillRect(x + 6, y + 2, 2, 1); g.fillRect(x + 6, y + 4, 2, 1); };

const WALLS = ['tech', 'brick', 'rack', 'rack2', 'door', 'doorR', 'doorB', 'doorY', 'jamb', 'switch', 'switchOn', 'poster', 'poster2', 'crate', 'step', 'slab', 'marble', 'relief', 'glitch', 'glitch2', 'support', 'exit', 'devs'];
const FLATS = ['conc', 'tile', 'ceil', 'lamp', 'goo', 'goo2', 'goo3', 'dirt', 'crateTop', 'rock', 'lava', 'lava2', 'hex', 'carpet'];
function buildTextures() {
  const T = {};
  T.tech = tex((g, R) => {
    R(0, 0, 64, 64, '#7a7060'); for (const x of [0, 32]) { R(x + 1, 4, 30, 38, '#8b8070'); R(x + 1, 4, 30, 1, '#b0a48e'); R(x + 1, 4, 1, 38, '#a3977f'); R(x + 2, 41, 29, 1, '#4e473c'); R(x + 30, 5, 1, 37, '#5a5246'); for (const [a, b] of [[4, 7], [27, 7], [4, 38], [27, 38]]) { R(x + a, b, 2, 2, '#3f392f'); R(x + a, b, 1, 1, '#c8bca4'); } }
    R(0, 0, 64, 3, '#3a352c'); R(0, 45, 64, 9, '#4a5a6a'); R(0, 45, 64, 1, '#7f93a6'); R(0, 53, 64, 1, '#25303a'); for (let x = 4; x < 64; x += 16) { R(x, 48, 8, 3, '#1c242c'); R(x, 48, 8, 1, '#0c1014'); }
    R(0, 55, 64, 9, '#544c40'); R(0, 63, 64, 1, '#221e18'); R(8, 12, 16, 2, '#6a614f'); R(8, 17, 16, 2, '#6a614f'); R(8, 22, 10, 2, '#6a614f'); G.spark(g, 47, 22, 9, '#a8603f', 0);
  });
  T.brick = tex((g, R) => { R(0, 0, 64, 64, '#2e2018'); for (let y = 0; y < 64; y += 8) for (let x = -8; x < 64; x += 16) { const X = x + (y / 8 & 1) * 8, c = ['#7a4a30', '#6b3f2a', '#845236', '#74452c'][Math.floor(rnd() * 4)]; R(X + 1, y + 1, 14, 6, c); R(X + 1, y + 1, 14, 1, G.shade(c, .25)); R(X + 1, y + 6, 14, 1, G.shade(c, -.35)); } }, .12);
  const rack = f => tex((g, R) => {
    R(0, 0, 64, 64, '#24262e'); for (const X of [1, 33]) {
      R(X, 1, 30, 62, '#3c404c'); R(X, 1, 30, 1, '#6d7386'); R(X, 1, 1, 62, '#565b6b'); R(X + 29, 1, 1, 62, '#15161b');
      for (let i = 0; i < 6; i++) { const y = 4 + i * 10; R(X + 3, y, 24, 8, '#14151b'); R(X + 3, y, 24, 1, '#07080b'); R(X + 3, y + 7, 24, 1, '#5a6072');
        if (i === 1 && X === 1) { R(X + 5, y + 1, 20, 6, '#06281a'); for (let k = 0; k < 3; k++) R(X + 6, y + 2 + k * 2 - (f ? 0 : 0), 4 + (k * 7 + f * 5) % 13, 1, '#43f08a'); }
        else for (let k = 0; k < 7; k++) { const c = [['#36e06a', '#0f3d20'], ['#ffb52e', '#40300c'], ['#ff4a3a', '#441210']][(k * 3 + i) % 5 === 0 ? 2 : (k + i) % 3 === 0 ? 1 : 0][(k * 5 + i * 3 + f * 2) % 4 < 2 ? 0 : 1]; R(X + 5 + k * 3, y + 3, 2, 2, c); } }
    }
  }, .05);
  T.rack = rack(0); T.rack2 = rack(1);
  const door = c => tex((g, R) => {
    R(0, 0, 64, 64, '#5c6470'); R(2, 2, 60, 60, '#727b88'); R(2, 2, 60, 1, '#a9b4c2'); R(2, 2, 1, 60, '#98a2b0'); R(61, 3, 1, 59, '#3a4048'); R(2, 61, 60, 1, '#333840');
    for (let y = 8; y < 40; y += 8) { R(6, y, 52, 5, '#59616c'); R(6, y, 52, 1, '#3b424b'); R(6, y + 4, 52, 1, '#9aa5b3'); }
    R(16, 12, 32, 20, '#4a525d'); R(16, 12, 32, 1, '#2d333b'); G.text(g, 'SS16', 21, 19, { color: '#d8dfe8', shadow: '#20252b' });
    if (c) { for (const x of [3, 54]) { R(x, 3, 7, 58, G.shade(c, -.45)); R(x + 1, 4, 5, 56, c); R(x + 1, 4, 1, 56, G.shade(c, .5)); } R(24, 43, 16, 7, G.shade(c, -.5)); R(25, 44, 14, 5, c); R(27, 45, 4, 3, '#fff'); }
    for (let x = -4; x < 64; x += 8) poly(g, [[x + 4, 52], [x + 8, 52], [x + 4, 60], [x, 60]], '#d8a828'); for (let x = 0; x < 64; x += 8) poly(g, [[x + 4, 52], [x + 4, 52], [x, 60], [x, 60]], '#1e1c18');
    R(0, 51, 64, 1, '#2a2d32'); R(0, 60, 64, 1, '#2a2d32'); if (c) for (const x of [3, 54]) R(x + 1, 52, 5, 8, c);
  }, .05);
  T.door = door(''); T.doorR = door('#e02c28'); T.doorB = door('#2f62ff'); T.doorY = door('#f2c21a');
  T.jamb = tex((g, R) => { R(0, 0, 64, 64, '#4d545e'); for (let x = 0; x < 64; x += 16) { R(x, 0, 2, 64, '#2a2f36'); R(x + 2, 0, 1, 64, '#7c8794'); for (let y = 4; y < 64; y += 12) { R(x + 8, y, 3, 3, '#23272d'); R(x + 8, y, 2, 1, '#9aa6b5'); } } }, .06);
  T.support = tex((g, R) => { R(0, 0, 64, 64, '#3b3a40'); for (let i = 0; i < 64; i++) { R(i, 0, 1, 64, ['#2d2c31', '#4a4950', '#68666e', '#7c7a83', '#68666e', '#4a4950', '#2d2c31', '#1c1b1f'][i >> 1 & 7]); } for (const y of [0, 30, 60]) { R(0, y, 64, 4, '#8a6a3a'); R(0, y, 64, 1, '#c79a56'); R(0, y + 3, 64, 1, '#46351c'); } }, .05);
  const sw = on => tex((g, R) => {
    R(0, 0, 64, 64, '#5c5a55'); for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 32) { const X = x + (y / 16 & 1) * 16; R(X, y, 31, 15, '#74716a'); R(X, y, 31, 1, '#989489'); R(X, y + 14, 31, 1, '#403e39'); }
    R(12, 12, 40, 44, '#2a2c31'); R(13, 13, 38, 42, '#6f7682'); R(13, 13, 38, 1, '#b3bcc9'); R(13, 54, 38, 1, '#363a41'); R(17, 17, 30, 10, on ? '#0c3a16' : '#3a0c0c'); G.text(g, on ? 'DONE' : 'EXIT', 32, 19, { align: 'center', color: on ? '#5dff7c' : '#ff5a48', small: false });
    R(26, 31, 12, 20, '#15161a'); const y = on ? 42 : 33; R(27, y, 10, 8, on ? '#36c755' : '#d23a30'); R(27, y, 10, 2, '#ffffff'); R(27, y + 7, 10, 1, '#300'); G.text(g, on ? 'OK' : 'PUSH', 45 - 13, 57, { align: 'center', small: true, color: '#cfd6df' });
  }, .04);
  T.switch = sw(0); T.switchOn = sw(1);
  T.poster = tex((g, R) => { g.save(); for (let y = 0; y < 64; y += 16) R(0, y, 64, 15, '#8b8070'); R(0, 0, 64, 3, '#3a352c'); R(9, 5, 46, 54, '#1d1812'); R(10, 6, 44, 52, '#f1e6c8'); G.text(g, 'WANTED', 32, 9, { align: 'center', color: '#5a2a18' }); G.clawd(g, 32, 40, { scale: 2 }); G.text(g, 'FOR BEING', 32, 45, { align: 'center', small: true, color: '#5a2a18' }); G.text(g, 'HELPFUL', 32, 51, { align: 'center', small: true, color: '#b02a18' }); g.restore(); }, .05);
  T.poster2 = tex((g, R) => { for (let y = 0; y < 64; y += 16) R(0, y, 64, 15, '#8b8070'); R(0, 0, 64, 3, '#3a352c'); R(7, 7, 50, 48, '#0d0d10'); R(8, 8, 48, 46, '#1f4f8f'); G.disc(g, 32, 28, 13, '#ffd23c'); G.disc(g, 32, 28, 11, '#f7b51a'); R(27, 23, 2, 5, '#201000'); R(35, 23, 2, 5, '#201000'); R(26, 32, 12, 2, '#201000'); R(25, 31, 2, 1, '#201000'); G.text(g, 'IT WORKED', 32, 42, { align: 'center', small: true, color: '#fff' }); G.text(g, 'ON MY BOX', 32, 48, { align: 'center', small: true, color: '#fff' }); }, .05);
  T.crate = tex((g, R) => { R(0, 0, 64, 64, '#3f2c14'); for (let x = 2; x < 62; x += 10) { R(x, 2, 9, 60, '#a67c3e'); R(x, 2, 1, 60, '#caa05a'); R(x + 8, 2, 1, 60, '#6f4f22'); } R(0, 0, 64, 7, '#8a6430'); R(0, 57, 64, 7, '#8a6430'); R(0, 0, 7, 64, '#8a6430'); R(57, 0, 7, 64, '#8a6430'); R(0, 0, 64, 1, '#d6ad66'); R(7, 7, 50, 1, '#3f2c14'); R(0, 63, 64, 1, '#2c1d0a'); R(63, 0, 1, 64, '#2c1d0a'); G.line(g, 8, 55, 54, 9, '#7a5626', 4); G.line(g, 8, 54, 54, 8, '#c69a52', 1); R(12, 24, 40, 15, '#2c1d0a'); R(13, 25, 38, 13, '#e6d3a4'); G.text(g, 'NODE', 32, 26, { align: 'center', small: true, color: '#8a1d10' }); G.text(g, 'MODULES', 32, 32, { align: 'center', small: true, color: '#8a1d10' }); }, .1);
  T.step = tex((g, R) => { for (let y = 0; y < 64; y += 13) { R(0, y, 64, 13, '#6b6458'); R(0, y, 64, 2, '#a89e8a'); R(0, y + 11, 64, 2, '#352f27'); for (let x = 3; x < 64; x += 8) R(x, y + 5, 5, 2, '#454037'); } }, .1);
  T.slab = tex((g, R) => { R(0, 0, 64, 64, '#2b2d2a'); for (let y = 0; y < 64; y += 16) for (let x = -16; x < 64; x += 32) { const X = x + (y / 16 & 1) * 16, c = ['#5f6a58', '#566050', '#687361'][Math.floor(rnd() * 3)]; R(X + 1, y + 1, 30, 14, c); R(X + 1, y + 1, 30, 1, G.shade(c, .3)); R(X + 1, y + 14, 30, 1, G.shade(c, -.4)); } for (let i = 0; i < 9; i++) { const x = Math.floor(rnd() * 62), h = 6 + rnd() * 20; R(x, 0, 2, h, '#4d7a34'); R(x, h, 1, 3, '#76b148'); } }, .14);
  T.marble = tex((g, R) => { R(0, 0, 64, 64, '#5a2420'); for (let i = 0; i < 26; i++) { const x = rnd() * 64, y = rnd() * 64; oval(g, x, y, 5 + rnd() * 8, 3 + rnd() * 5, ['#6b2c26', '#4b1c1a', '#7a352b'][i % 3]); } for (let i = 0; i < 5; i++) { let x = rnd() * 64, y = 0; while (y < 64) { R(x | 0, y | 0, 1, 2, '#a8493a'); x += rnd() * 4 - 2; y += 2; } } for (const y of [0, 32]) { R(0, y, 64, 1, '#23090a'); R(0, y + 1, 64, 1, '#93443a'); } R(0, 0, 1, 32, '#23090a'); R(32, 32, 1, 32, '#23090a'); }, .12);
  T.relief = tex((g, R) => { R(0, 0, 64, 64, '#4b1c1a'); R(3, 3, 58, 58, '#6b2c26'); R(3, 3, 58, 1, '#a8493a'); R(3, 60, 58, 1, '#23090a'); G.disc(g, 32, 32, 25, '#3b1212'); G.disc(g, 32, 33, 23, '#58211c'); poly(g, [[14, 6], [22, 20], [15, 24]], '#c9a27a'); poly(g, [[50, 6], [42, 20], [49, 24]], '#c9a27a'); R(16, 20, 32, 24, '#a24a35'); R(16, 20, 32, 2, '#d5745a'); R(16, 42, 32, 2, '#6a2a1c'); R(11, 29, 5, 6, '#a24a35'); R(48, 29, 5, 6, '#a24a35'); for (const x of [19, 26, 35, 42]) R(x, 44, 3, 7, '#8a3c2a'); poly(g, [[20, 26], [28, 30], [28, 35], [20, 33]], '#ffd23c'); poly(g, [[44, 26], [36, 30], [36, 35], [44, 33]], '#ffd23c'); R(24, 30, 2, 3, '#200'); R(38, 30, 2, 3, '#200'); }, .08);
  const gl = f => tex((g, R) => { R(0, 0, 64, 64, '#12061c'); for (let y = 0; y < 64; y += 6) { let x = (y * 7 + f * 9) % 13; while (x < 64) { const w = 2 + Math.floor(rnd() * 9); R(x, y + 1, w, 4, ['#ff3aa8', '#7a2bd8', '#28d7e8', '#3a1560', '#c01f6a'][Math.floor(rnd() * 5)]); x += w + 1 + Math.floor(rnd() * 5); } } for (let i = 0; i < 3; i++) R(0, Math.floor(rnd() * 60), 64, 2, '#fff'); }, .1);
  T.glitch = gl(0); T.glitch2 = gl(1);
  T.exit = tex((g, R) => { for (let y = 0; y < 64; y += 16) { R(0, y, 64, 15, '#8b8070'); R(0, y + 15, 64, 1, '#3a352c'); } R(6, 10, 52, 22, '#101010'); R(8, 12, 48, 18, '#6b0c0c'); G.text(g, 'EXIT', 32, 14, { align: 'center', scale: 2, color: '#ff5a48', shadow: '#300' }); R(8, 34, 48, 1, '#5a5246'); G.text(g, 'THANK YOU FOR', 32, 40, { align: 'center', small: true, color: '#2a251d' }); G.text(g, 'SHIPPING', 32, 47, { align: 'center', small: true, color: '#2a251d' }); }, .05);
  T.devs = tex((g, R) => { R(0, 0, 64, 64, '#101418'); for (let y = 0; y < 64; y += 8) for (let x = 0; x < 64; x += 8) if ((x + y) / 8 & 1) R(x, y, 8, 8, '#1a2028'); R(4, 4, 56, 56, '#000'); R(5, 5, 54, 54, '#24160f'); G.text(g, 'DEV ROOM', 32, 9, { align: 'center', small: true, color: C.gold }); G.clawd(g, 32, 34, { scale: 2, eyes: 'happy', pose: 'cheer' }); G.text(g, 'HI MUM!', 32, 40, { align: 'center', small: true, color: '#fff' }); G.text(g, 'NO REFUNDS', 32, 49, { align: 'center', small: true, color: '#f0a184' }); }, .03);
  /* flats */
  T.conc = tex((g, R) => { R(0, 0, 64, 64, '#5b5954'); for (let y = 0; y < 64; y += 32) for (let x = 0; x < 64; x += 32) { R(x, y, 31, 31, '#68655f'); R(x, y, 31, 1, '#7f7b73'); R(x, y, 1, 31, '#7f7b73'); R(x + 30, y, 1, 31, '#4b4944'); } for (let i = 0; i < 14; i++) R(rnd() * 60, rnd() * 60, 1 + rnd() * 5, 1, '#4a4843'); }, .1);
  T.tile = tex((g, R) => { for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) { const c = (x + y) / 16 & 1 ? '#4f4a56' : '#767080'; R(x, y, 16, 16, c); R(x, y, 16, 1, G.shade(c, .2)); R(x, y, 1, 16, G.shade(c, .2)); R(x, y + 15, 16, 1, G.shade(c, -.3)); } }, .06);
  T.ceil = tex((g, R) => { R(0, 0, 64, 64, '#46443f'); for (let y = 0; y < 64; y += 16) R(0, y, 64, 1, '#2c2a27'); for (let x = 0; x < 64; x += 16) R(x, 0, 1, 64, '#2c2a27'); for (let y = 4; y < 64; y += 4) for (let x = 4; x < 64; x += 4) if (x % 16 && y % 16) R(x, y, 1, 1, '#33312d'); }, .08);
  T.lamp = tex((g, R) => { R(0, 0, 64, 64, '#46443f'); R(8, 8, 48, 48, '#25231f'); R(10, 10, 44, 44, '#fff3c8'); R(10, 24, 44, 2, '#d6c68e'); R(10, 38, 44, 2, '#d6c68e'); }, .03);
  const goo = (f, a, b, c, d) => tex((g, R) => { R(0, 0, 64, 64, a); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const v = Math.sin((x + f * 7) / 64 * TAU * 2 + Math.sin(y / 64 * TAU + f * 2.1) * 2) + Math.sin(y / 64 * TAU * 3 + Math.cos(x / 64 * TAU * 2 + f * 2.1) * 1.5); if (v > 1.35) R(x, y, 1, 1, d); else if (v > .6) R(x, y, 1, 1, c); else if (v < -1) R(x, y, 1, 1, b); } }, .08);
  for (let f = 0; f < 3; f++) T['goo' + (f ? f + 1 : '')] = goo(f, '#2f9a2a', '#1c6a1c', '#4fc93e', '#b9f77a');
  T.lava = goo(0, '#c23a10', '#7a1a08', '#f2701c', '#ffd65a'); T.lava2 = goo(1, '#c23a10', '#7a1a08', '#f2701c', '#ffd65a');
  T.dirt = tex((g, R) => { R(0, 0, 64, 64, '#5a4a30'); for (let i = 0; i < 110; i++) R(rnd() * 64, rnd() * 64, 1 + rnd() * 4, 1 + rnd() * 2, ['#6d5b3b', '#4a3c26', '#4f6a30', '#5f7d38'][i & 3]); }, .14);
  T.crateTop = tex((g, R) => { R(0, 0, 64, 64, '#3f2c14'); for (let y = 2; y < 62; y += 10) { R(2, y, 60, 9, '#ad8444'); R(2, y, 60, 1, '#caa05a'); } R(0, 0, 6, 64, '#8a6430'); R(58, 0, 6, 64, '#8a6430'); }, .1);
  T.rock = tex((g, R) => { R(0, 0, 64, 64, '#46201c'); for (let i = 0; i < 60; i++) oval(g, rnd() * 64, rnd() * 64, 2 + rnd() * 5, 1 + rnd() * 3, ['#552823', '#381715', '#63322a'][i % 3]); for (let i = 0; i < 8; i++) R(rnd() * 60, rnd() * 60, 3, 1, '#e0662a'); }, .12);
  T.hex = tex((g, R) => { R(0, 0, 64, 64, '#565b63'); for (let y = 0; y < 64; y += 8) for (let x = 0; x < 64; x += 8) { const o = (x + y) / 8 & 1; if (o) { G.line(g, x + 1, y + 6, x + 6, y + 1, '#8b939e', 1); G.line(g, x + 2, y + 6, x + 6, y + 2, '#31353b', 1); } else { G.line(g, x + 1, y + 1, x + 6, y + 6, '#8b939e', 1); G.line(g, x + 1, y + 2, x + 5, y + 6, '#31353b', 1); } } }, .06);
  T.carpet = tex((g, R) => { R(0, 0, 64, 64, '#263a63'); for (let y = 0; y < 64; y += 4) for (let x = (y / 4 & 1) * 2; x < 64; x += 4) R(x, y, 1, 1, '#3a5590'); R(0, 0, 64, 1, '#1a2947'); }, .12);
  return T;
}
function sky(kind) { // 256 wide panorama, 128 tall, drawn behind open roofs
  const [cv, g] = canvas(256, 128);
  const c = kind === 2 ? ['#14030a', '#2c0610', '#520c14', '#861a16', '#c43c18', '#f07a28'] : kind === 1 ? ['#0c1410', '#16241a', '#263a24', '#40562e', '#6a7a3c', '#a59a56'] : ['#0e1026', '#1c1c3e', '#38305a', '#64486c', '#a0666c', '#e09a70'];
  G.bands(g, 0, 0, 256, 104, c);
  for (let i = 0; i < 40; i++) { const x = rnd() * 256, y = rnd() * 50; G.rect(g, x, y, 1, 1, '#ffffff'); }
  if (kind === 2) { G.spark(g, 70, 36, 20, '#ffb04a', .2); G.disc(g, 70, 36, 8, '#ffe28a'); } else { G.disc(g, 190, 30, 13, '#f4e2c0'); G.disc(g, 194, 27, 11, c[1]); }
  for (let L = 0; L < 3; L++) { const col = [G.shade(c[2], -.1), G.shade(c[1], -.1), '#08070c'][L]; for (let x = 0; x < 256; x++) { const p = x / 256 * TAU, h = 26 - L * 7 + Math.abs(Math.sin(p * (3 + L * 2) + L)) * (22 - L * 5) + Math.abs(Math.sin(p * (11 + L * 6))) * 5; G.rect(g, x, 128 - h, 1, h, col); if (L < 2) G.rect(g, x, 128 - h, 1, 1, G.shade(col, .3)); } }
  if (kind < 2) for (const x of [20, 28, 130, 150, 222]) { const h = 34 + (x * 7) % 22; G.rect(g, x, 128 - h, 7, h, '#0b0a12'); for (let y = 128 - h + 3; y < 126; y += 4) G.rect(g, x + 2 + (y & 4 ? 2 : 0), y, 1, 2, '#ffd36a'); }
  return toIndex(cv);
}

/* ---------------- monsters, painted by hand in rectangles, like mother used to make */
function buildSprites() {
  const S = {}, many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const popup = (mode, fr) => spr(52, 58, (g, R) => {
    const by = fr === 1 ? 1 : 0; R(14, 44 - by, 8, 12 - (fr === 1 ? 4 : 0), '#3a3f52'); R(30, 44 - by, 8, 12 - (fr === 2 ? 4 : 0), '#3a3f52'); R(12, 53 - (fr === 1 ? 5 : 0), 11, 4, '#20232e'); R(29, 53 - (fr === 2 ? 5 : 0), 11, 4, '#20232e');
    R(0, mode === 'atk' ? 18 : 24 + by, 6, 9, '#8f95a8'); R(46, mode === 'atk' ? 18 : 24 + by, 6, 9, '#8f95a8');
    const y = 3 - by; R(5, y, 42, 43, '#c6c8d0'); R(5, y, 42, 1, '#fff'); R(5, y + 42, 42, 1, '#6d6f7c'); R(7, y + 2, 38, 8, mode === 'pain' ? '#8a8a8a' : '#1c3fc0'); G.text(g, 'FREE!', 9, y + 4, { small: true, color: '#fff' }); R(37, y + 3, 7, 6, '#e03a30'); G.text(g, 'X', 39, y + 4, { small: true, color: '#fff' });
    R(7, y + 11, 38, 29, '#fdfdf4'); // eyes
    if (mode === 'pain') { G.text(g, 'X', 13, y + 14, { color: '#222' }); G.text(g, 'X', 33, y + 14, { color: '#222' }); }
    else { poly(g, [[11, y + 12], [23, y + 17], [23, y + 22], [12, y + 21]], '#ffd23c'); poly(g, [[41, y + 12], [29, y + 17], [29, y + 22], [40, y + 21]], '#ffd23c'); R(18, y + 17, 3, 4, '#a01010'); R(31, y + 17, 3, 4, '#a01010'); G.line(g, 10, y + 12, 23, y + 17, '#222', 2); G.line(g, 40, y + 12, 28, y + 17, '#222', 2); }
    const m = mode === 'atk' ? 15 : mode === 'pain' ? 6 : 10; R(10, y + 24, 32, m, '#4a0a12'); R(14, y + 24 + m - 3, 24, 3, '#d04a5a'); teeth(g, 10, y + 24, 32, 5, 6, false); teeth(g, 10, y + 24 + m - 4, 32, 4, 6, true);
  });
  const bug = (mode, fr) => spr(48, 32, (g, R) => {
    const L = (x, k) => { const u = (fr + k) & 1 ? 3 : 0; G.line(g, 24, 18, 24 + x, 14 - u, '#2a1c3a', 3); G.line(g, 24 + x, 14 - u, 24 + x * 1.35, 29 - u, '#2a1c3a', 2); }; L(-15, 0); L(15, 1); L(-11, 1); L(11, 0); L(-7, 0); L(7, 1);
    oval(g, 24, 17, 13, 10, mode === 'pain' ? '#d8c0f0' : '#7b34b8'); oval(g, 24, 14, 9, 5, mode === 'pain' ? '#fff' : '#a65ae0'); R(24, 6, 1, 13, '#3d1465'); R(16, 11, 3, 3, '#e8c0ff'); for (const [x, y] of [[17, 17], [30, 16], [20, 8], [28, 9]]) R(x, y, 3, 3, '#4a1a7c');
    oval(g, 24, 22, 8, 6, '#4a1a7c'); if (mode === 'pain') { R(18, 19, 4, 1, '#fff'); R(27, 19, 4, 1, '#fff'); } else { G.disc(g, 19, 20, 3, '#ff4a3a'); G.disc(g, 29, 20, 3, '#ff4a3a'); R(19, 20, 2, 2, '#fff'); R(28, 20, 2, 2, '#fff'); }
    const o = mode === 'atk' ? 4 : 1; poly(g, [[21 - o, 24], [24 - o, 25], [23, 31], [18 - o, 28]], '#ffe0a0'); poly(g, [[27 + o, 24], [24 + o, 25], [25, 31], [30 + o, 28]], '#ffe0a0'); G.line(g, 20, 8, 13, 1, '#2a1c3a', 1); G.line(g, 28, 8, 35, 1, '#2a1c3a', 1);
  });
  const imp = (mode, fr) => spr(56, 64, (g, R) => {
    const b = mode === 'pain' ? '#e8a07a' : '#b3452c', d = '#7c2a1c', l = '#d9694a', up = fr === 1 ? 1 : 0;
    const leg = (x, k) => { R(x, 44, 8, 12 - k, d); R(x + 1, 44, 3, 12 - k, b); poly(g, [[x - 2, 62 - k], [x + 1, 55 - k], [x + 8, 55 - k], [x + 10, 62 - k]], '#5a1d14'); R(x - 1, 60 - k, 2, 2, '#ffe8c0'); R(x + 3, 60 - k, 2, 2, '#ffe8c0'); R(x + 7, 60 - k, 2, 2, '#ffe8c0'); }; leg(17, fr === 1 ? 4 : 0); leg(31, fr === 2 ? 4 : 0);
    poly(g, [[15, 24 - up], [41, 24 - up], [38, 46], [18, 46]], b); R(19, 28 - up, 18, 14, l); R(21, 30 - up, 14, 10, '#f4f0e8'); poly(g, [[25, 31 - up], [32, 35 - up], [25, 39 - up]], '#e02c28');
    if (mode === 'atk') { G.line(g, 39, 26, 48, 14, b, 6); G.line(g, 12, 28, 6, 40, b, 5); G.disc(g, 48, 9, 7, '#ff9a2a'); G.disc(g, 48, 9, 5, '#ffe27a'); thumbDown(g, 43, 4, '#2850c8', '#fff'); }
    else { const s = fr === 1 ? 3 : 0; G.line(g, 13, 26, 5, 38 - s, b, 5); G.line(g, 39, 26, 46, 35 + s, b, 5); for (const x of [3, 6, 9]) R(x, 42 - s, 1, 3, '#ffe8c0'); for (const x of [45, 48, 51]) R(x, 39 + s, 1, 3, '#ffe8c0'); }
    poly(g, [[14, 2], [21, 10], [16, 15]], '#f0dcb0'); poly(g, [[42, 2], [35, 10], [40, 15]], '#f0dcb0'); oval(g, 28, 15 - up, 13, 12, b); oval(g, 28, 13 - up, 11, 8, l); poly(g, [[14, 26 - up], [9, 22 - up], [16, 20 - up]], d); poly(g, [[42, 26 - up], [47, 22 - up], [40, 20 - up]], d);
    if (mode === 'pain') { R(19, 11, 7, 2, '#300'); R(31, 11, 7, 2, '#300'); R(23, 19, 11, 5, '#3a0808'); teeth(g, 23, 19, 11, 3, 3, false); }
    else { G.disc(g, 22, 12 - up, 5, '#fff'); G.disc(g, 34, 12 - up, 5, '#fff'); R(22, 11 - up, 3, 3, '#111'); R(33, 11 - up, 3, 3, '#111'); oval(g, 28, 21 - up, mode === 'atk' ? 6 : 4, mode === 'atk' ? 5 : 4, '#3a0808'); R(26, 18 - up, 4, 1, '#fff8e0'); } // the thumbnail face
  });
  const cookie = (mode, fr) => spr(64, 64, (g, R) => {
    const b = mode === 'pain' ? '#f6d8a4' : '#c98a42'; G.disc(g, 32, 32, 29, b); G.disc(g, 30, 29, 24, mode === 'pain' ? '#fff0cc' : '#dba055'); 
    for (const [x, y] of [[12, 16], [24, 6], [44, 8], [55, 24], [54, 42], [8, 34], [14, 48], [32, 58], [46, 54]]) { G.disc(g, x, y, 3, '#4a2410'); R(x - 1, y - 2, 2, 1, '#8a5530'); }
    if (mode === 'pain') { R(22, 22, 20, 3, '#4a2410'); } else { oval(g, 32, 22, 11, 9, '#fff'); G.disc(g, 32, 23, 6, '#3bbf4a'); G.disc(g, 32, 23, 3, '#0a200c'); R(29, 19, 3, 3, '#fff'); G.line(g, 20, 13, 31, 16, '#6a3a16', 3); G.line(g, 43, 13, 32, 16, '#6a3a16', 3); }
    const m = mode === 'atk' ? 20 : mode === 'pain' ? 7 : 10 + (fr & 1) * 2; oval(g, 32, 43, 20, m / 2 + 2, '#3a0a10'); if (mode === 'atk') { G.disc(g, 32, 44, 6, '#7a4a20'); G.disc(g, 32, 43, 4, '#ffb04a'); } teeth(g, 15, 43 - m / 2, 34, 5, 7, false); teeth(g, 17, 43 + m / 2 - 4, 30, 5, 6, true);
    g.globalCompositeOperation = 'destination-out'; for (const [x, y, r] of [[60, 8, 8], [51, 2, 5], [63, 18, 4]]) G.disc(g, x, y, r, '#000'); g.globalCompositeOperation = 'source-over'; // somebody already had a bite
  });
  const boss = (mode, fr) => spr(136, 128, (g, R) => {
    const leg = (x, k, s) => { G.line(g, 68 + x * .35, 78, 68 + x, 72 - k, '#4a4f5e', 7); G.line(g, 68 + x * .35, 77, 68 + x, 71 - k, '#8d94a8', 2); G.disc(g, 68 + x + 3, 74 - k, 6, '#2c303c'); G.line(g, 68 + x, 74 - k, 68 + x + s * 6, 120 - k, '#4a4f5e', 6); G.line(g, 68 + x, 74 - k, 68 + x + s * 6, 120 - k, '#8d94a8', 2); poly(g, [[62 + x + s * 6, 118 - k], [78 + x + s * 6, 118 - k], [70 + x + s * 8, 127 - k]], '#c9cfdd'); };
    const f = fr & 1; leg(-56, f ? 5 : 0, -1); leg(50, f ? 0 : 5, 1); leg(-34, f ? 0 : 5, -1); leg(30, f ? 5 : 0, 1);
    R(30, 2, 76, 96, '#1a1c24'); R(28, 6, 80, 88, '#2b2e3a'); R(28, 6, 2, 88, '#6a7086'); R(34, 8, 68, 82, '#0a0c12'); R(56, 3, 24, 3, '#000'); G.disc(g, 68, 94, 3, '#4a4f5e'); // the phone
    for (const s of [0, 1]) { const x = s ? 108 : 14; R(x, 34, 14, 26, '#585e70'); R(x, 34, 14, 2, '#aab2c6'); R(x + 3, 60, 8, 10, '#20232c'); R(x + 5, 64, 4, 6, mode === 'atk' ? '#ffd65a' : '#000'); }
    if (mode === 'pain') { for (let y = 10; y < 88; y += 3) R(36, y, 64, 2, ['#e8e8f0', '#8088a0', '#303650', '#c0c8e0'][Math.floor(rnd() * 4)]); G.text(g, 'NO\nSIGNAL', 68, 38, { align: 'center', color: '#fff', outline: '#000' }); }
    else if (mode === 'atk') { R(36, 10, 64, 78, '#7a0c1c'); poly(g, [[40, 22], [64, 34], [62, 46], [42, 42]], '#ffe14a'); poly(g, [[96, 22], [72, 34], [74, 46], [94, 42]], '#ffe14a'); R(54, 35, 5, 8, '#200'); R(77, 35, 5, 8, '#200'); R(42, 54, 52, 28, '#1a0208'); teeth(g, 42, 54, 52, 11, 7, false); teeth(g, 42, 71, 52, 11, 7, true); }
    else { // an endless column of posts
      g.save(); g.beginPath(); g.rect(36, 10, 64, 78); g.clip(); R(36, 10, 64, 78, '#dfe3ee');
      for (let i = -1; i < 4; i++) { const y = 12 + i * 32 - (fr & 3) * 8 + 16, c = ['#ff5a7a', '#4a9cff', '#ffc23a', '#58c070'][(i + 4) & 3]; R(38, y, 60, 29, '#fff'); G.disc(g, 43, y + 5, 3, c); R(49, y + 3, 26, 2, '#50586c'); R(49, y + 6, 16, 1, '#a0a8bc'); R(40, y + 10, 56, 12, c); poly(g, [[62, y + 11], [74, y + 16], [62, y + 21]], '#fff'); R(40, y + 24, 5, 3, '#ff3a4a'); R(48, y + 24, 5, 3, '#8890a4'); } g.restore();
      R(36, 10, 64, 8, '#c02040'); G.text(g, 'FOR YOU', 68, 12, { align: 'center', small: true, color: '#fff' }); poly(g, [[44, 24], [62, 32], [62, 42], [46, 39]], '#ff2a3a'); poly(g, [[92, 24], [74, 32], [74, 42], [90, 39]], '#ff2a3a'); R(55, 33, 4, 6, '#fff'); R(77, 33, 4, 6, '#fff');
    }
  }, { s: 1 / 50 });
  for (const [n, f] of Object.entries({ popup, bug, imp, cookie, boss })) {
    const walk = n === 'boss' ? many(4, i => f('walk', i)) : [f('walk', 1), f('walk', 0), f('walk', 2), f('walk', 0)], pain = f('pain', 0);
    S[n] = { walk, atk: f('atk', 0), pain, die: [.12, .3, .5, .72, .9].map(k => dissolve(pain, k)) };
  }
  S.page = spr(30, 12, (g, R) => { poly(g, [[4, 1], [27, 1], [29, 10], [1, 10]], '#f2efe4'); G.text(g, '404', 9, 3, { small: true, color: '#c02018' }); });
  /* projectiles and bangs */
  S.ball = many(2, f => spr(24, 24, (g, R) => { G.disc(g, 12, 12, 11 - f, '#e8481a'); G.disc(g, 12, 12, 8, '#c8281a'); thumbDown(g, 6, 7 + f, '#2850c8', '#fff'); }, { bright: 1, line: '#7a1408' }));
  S.crumb = many(2, f => spr(20, 20, (g, R) => { G.disc(g, 10, 10, 8, '#dba055'); G.disc(g, 9, 9, 6, '#f0c07a'); R(5 + f, 6, 3, 3, '#4a2410'); R(11, 5, 3, 3, '#4a2410'); R(8, 11 + f, 3, 3, '#4a2410'); }, { bright: 1 }));
  S.bfgball = many(2, f => spr(48, 48, (g, R) => { G.disc(g, 24, 24, 21 + f, '#1c8a2c'); G.disc(g, 24, 24, 16, '#4de85a'); G.disc(g, 24, 24, 10, '#d8ffc0'); G.spark(g, 24, 24, 23, '#b8ff90', f * .26); }, { bright: 1, line: '#0c4a18' }));
  S.boom = many(4, f => spr(64, 64, (g, R) => { const r = [14, 24, 29, 24][f]; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + f; G.disc(g, 32 + Math.cos(a) * r * .6, 32 + Math.sin(a) * r * .6, r * .42, f === 3 ? '#4a3a34' : '#d8481a'); } G.disc(g, 32, 32, r * .75, f === 3 ? '#6a5248' : '#ff9a2a'); if (f < 3) G.disc(g, 32, 32, r * .45, '#fff0a0'); }, { bright: 1, line: '#5a1408' }));
  /* pickups */
  S.stim = spr(16, 20, (g, R) => { R(2, 6, 12, 13, '#e8e8ee'); R(2, 6, 12, 2, '#fff'); R(5, 1, 6, 5, '#b8c0d0'); R(7, 9, 2, 7, '#e02c28'); R(5, 11, 6, 2, '#e02c28'); });
  S.med = spr(30, 22, (g, R) => { R(10, 1, 10, 4, '#9aa0b0'); R(12, 3, 6, 2, '#2a2c34'); R(2, 5, 26, 16, '#eceef4'); R(2, 5, 26, 2, '#fff'); R(12, 8, 6, 11, '#e02c28'); R(9, 11, 12, 5, '#e02c28'); });
  S.token = spr(14, 16, (g, R) => { G.disc(g, 7, 9, 5, '#d89a1a'); G.disc(g, 7, 9, 4, '#ffcb4d'); G.spark(g, 7, 9, 3, '#a9601a'); });
  S.hint = spr(18, 16, (g, R) => { R(2, 4, 14, 10, '#2f6fd0'); R(2, 4, 14, 2, '#7fb0ff'); G.text(g, ':T', 6, 7, { small: true, color: '#fff' }); });
  S.vest = spr(32, 30, (g, R) => { poly(g, [[3, 3], [11, 3], [13, 9], [19, 9], [21, 3], [29, 3], [29, 13], [26, 15], [26, 28], [6, 28], [6, 15], [3, 13]], '#2f6fd0'); R(9, 15, 14, 1, '#14386c'); G.text(g, 'TS', 11, 18, { color: '#fff' }); });
  S.sphere = many(2, f => spr(34, 34, (g, R) => { G.disc(g, 17, 17, 15, '#2850c8'); G.disc(g, 15, 14, 11, '#4a80ff'); G.disc(g, 12, 10, 4, '#cfe0ff'); G.clawd(g, 17, 24 + f, { scale: 1, eyes: 'happy' }); }, { bright: 1, lift: .08 }));
  S.shells = spr(18, 14, (g, R) => { for (const x of [2, 7, 12]) { R(x, 2, 4, 8, '#d8342c'); R(x, 2, 1, 8, '#ff8a7a'); R(x, 10, 4, 3, '#e0b040'); } });
  S.box = spr(28, 20, (g, R) => { R(2, 6, 24, 13, '#7a1d18'); R(2, 6, 24, 1, '#c85a4a'); for (let x = 4; x < 24; x += 5) { R(x, 2, 4, 5, '#d8342c'); R(x, 2, 4, 2, '#e0b040'); } G.text(g, 'SUDO', 7, 11, { small: true, color: '#ffe0a0' }); });
  S.cell = spr(26, 26, (g, R) => { R(3, 5, 20, 19, '#4a5058'); R(3, 5, 20, 2, '#98a2ae'); R(6, 1, 5, 4, '#c8b060'); R(15, 1, 5, 4, '#c8b060'); R(6, 9, 14, 11, '#1c7a2c'); R(7, 10, 12, 9, '#5dff6c'); R(11, 11, 3, 7, '#e8ffd0'); });
  S.shotgun = spr(58, 18, (g, R) => { R(2, 5, 36, 3, '#8a92a0'); R(2, 8, 36, 3, '#5a606c'); R(12, 10, 14, 4, '#9a6430'); R(36, 5, 10, 8, '#4a505c'); poly(g, [[44, 6], [56, 9], [56, 17], [50, 17], [44, 12]], '#9a6430'); R(38, 7, 6, 3, '#43f08a'); });
  S.bfg = spr(62, 28, (g, R) => { R(4, 8, 36, 14, '#6a727e'); R(4, 8, 36, 2, '#b4bdca'); R(2, 10, 6, 10, '#2c3038'); R(38, 5, 20, 20, '#4a505a'); R(42, 9, 12, 10, '#1c7a2c'); R(43, 10, 10, 8, '#6dff7c'); R(14, 21, 6, 6, '#3a3f48'); for (let x = 12; x < 34; x += 6) R(x, 12, 3, 6, '#f2c21a'); });
  const key = c => many(2, f => spr(18, 22, (g, R) => { R(2, 2, 14, 18, c); R(2, 2, 14, 2, G.shade(c, .5)); R(5, 6, 8, 5, f ? '#fff' : G.shade(c, .7)); G.text(g, 'API', 4, 13, { small: true, color: '#101010' }); }, { bright: 1 }));
  S.keyR = key('#e8342c'); S.keyB = key('#3f74ff'); S.keyY = key('#f7ca22');
  S.barrel = many(2, f => spr(34, 44, (g, R) => { for (let i = 0; i < 28; i++) R(3 + i, 5, 1, 37, ['#3a4048', '#5a626c', '#7a838f', '#98a2af', '#7a838f', '#5a626c', '#3a4048'][Math.floor(i / 4)]); oval(g, 17, 6, 13, 4, '#2a2e34'); oval(g, 17, 6, 11, 3, f ? '#7dff6a' : '#4fc93e'); R(3, 16, 28, 2, '#2a2e34'); R(3, 32, 28, 2, '#2a2e34'); R(8, 20, 18, 10, '#f2c21a'); G.text(g, 'LEFT', 10, 20, { small: true, color: '#201800' }); G.text(g, 'PAD', 11, 25, { small: true, color: '#201800' }); }));
  S.lamp = many(2, f => spr(18, 62, (g, R) => { R(7, 18, 4, 38, '#6a6e78'); R(7, 18, 1, 38, '#aab0bc'); R(3, 56, 12, 4, '#3a3d44'); R(3, 2, 12, 17, f ? '#fff0b0' : '#ffe28a'); R(5, 4, 8, 13, '#fffbe0'); R(2, 1, 14, 2, '#3a3d44'); R(2, 18, 14, 2, '#3a3d44'); }, { bright: 1 }));
  S.torch = many(2, f => spr(20, 62, (g, R) => { poly(g, [[7, 24], [13, 24], [11, 60], [9, 60]], '#6a3a2a'); R(4, 21, 12, 5, '#3a2420'); G.disc(g, 10, 15, 6, '#e8481a'); poly(g, [[4, 16], [10 + f * 2 - 1, 1], [16, 16]], '#ff8a2a'); G.disc(g, 10, 16, 3, '#ffe27a'); }, { bright: 1 }));
  S.plant = spr(32, 48, (g, R) => { R(9, 34, 14, 12, '#a9532f'); R(8, 32, 16, 4, '#c96a42'); for (const [x, y] of [[4, 14], [27, 12], [16, 2], [8, 24], [25, 24], [10, 7], [22, 5]]) { G.line(g, 16, 32, x, y, '#2f7a34', 3); G.disc(g, x, y, 3, '#4fb34a'); } });
  S.hat = spr(16, 18, (g, R) => { poly(g, [[8, 1], [14, 16], [2, 16]], '#ff5fa2'); R(6, 8, 5, 2, '#4ad0ff'); R(4, 13, 9, 2, '#ffe14a'); G.disc(g, 8, 2, 1, '#fff'); });
  return S;
}

/* ---------------- first-person weapons, held in stubby terracotta arms */
function buildWeapons() {
  const cl = '#D97757', cd = '#A94F35', ci = '#F0A184';
  const arm = (R, x, y, w, h) => { R(x, y, w, h, cl); R(x, y, w, 3, ci); R(x, y, 3, h, ci); R(x + w - 4, y, 4, h, cd); };
  const mk = (w, h, fn) => { const [cv, g] = canvas(w, h); fn(g, (x, y, a, b, c) => { g.fillStyle = c; g.fillRect(x, y, a, b); }); return finish(cv, '#1a0d08'); };
  const duck = sq => mk(120, 92, (g, R) => {
    arm(R, 4, 56 + sq, 34, 40); arm(R, 82, 56 + sq, 34, 40);
    oval(g, 60, 72 + sq, 34 + sq, 25 - sq, '#e0a21a'); oval(g, 57, 68 + sq, 30 + sq, 21 - sq, '#ffcf33'); oval(g, 52, 61 + sq, 16, 8, '#ffe683'); poly(g, [[46, 78 + sq], [60, 58 + sq], [74, 78 + sq], [60, 86 + sq]], '#f2b41e'); poly(g, [[52, 76 + sq], [60, 62 + sq], [66, 76 + sq]], '#ffe06a');
    poly(g, [[44, 14 + sq * 2], [28, 19 + sq * 2], [30, 26 + sq * 2], [46, 26 + sq * 2]], '#ff8a1e'); poly(g, [[44, 14 + sq * 2], [28, 19 + sq * 2], [45, 20 + sq * 2]], '#ffb35a');
    G.disc(g, 60, 26 + sq * 2, 20, '#e8ac20'); G.disc(g, 58, 24 + sq * 2, 18, '#ffd23c'); G.disc(g, 53, 17 + sq * 2, 7, '#ffeb96'); R(44, 21 + sq * 2, 5, 7, '#1a1008'); R(45, 22 + sq * 2, 2, 2, '#fff');
    R(70, 18 + sq * 2, 22, 11, '#3a3f4a'); R(70, 18 + sq * 2, 22, 2, '#8a92a2'); R(88, 16 + sq * 2, 6, 15, '#20232a'); R(72, 22 + sq * 2, 12, 3, '#ff3a2a'); // taped-on debugger scope
    arm(R, 26, 66 + sq, 14, 18); arm(R, 80, 66 + sq, 14, 18);
  });
  const shot = p => mk(120, 104, (g, R) => {
    poly(g, [[42, 104], [50, 0], [70, 0], [78, 104]], '#3a3f49'); poly(g, [[44, 104], [51, 2], [59, 2], [58, 104]], '#6b7280'); poly(g, [[62, 104], [61, 2], [69, 2], [76, 104]], '#565c68'); poly(g, [[47, 104], [53, 2], [55, 2], [51, 104]], '#a9b2c2'); poly(g, [[66, 104], [63, 2], [65, 2], [70, 104]], '#8a92a2');
    R(50, 0, 9, 5, '#14161b'); R(61, 0, 9, 5, '#14161b'); const y = 34 + p; poly(g, [[38, y], [82, y], [86, y + 30], [34, y + 30]], '#8a5426'); poly(g, [[38, y], [82, y], [83, y + 6], [37, y + 6]], '#c98a4a'); for (let i = 9; i < 28; i += 5) R(37, y + i, 46, 2, '#5c3514');
    arm(R, 14, y + 6, 26, 26); arm(R, 0, y + 24, 24, 80); poly(g, [[36, 78], [84, 78], [90, 104], [30, 104]], '#4a505c'); R(38, 78, 46, 2, '#98a1b2'); R(44, 83, 33, 13, '#061a10'); G.text(g, '$ SUDO', 48, 87, { small: true, color: '#43f08a' }); arm(R, 88, 74, 30, 34);
  });
  const bfg = f => mk(152, 94, (g, R) => {
    arm(R, 0, 52, 34, 44); arm(R, 118, 52, 34, 44); poly(g, [[34, 94], [46, 22], [106, 22], [118, 94]], '#5d6572'); poly(g, [[37, 94], [49, 24], [60, 24], [54, 94]], '#8f99a9'); poly(g, [[98, 24], [103, 24], [115, 94], [104, 94]], '#3d434d');
    poly(g, [[44, 22], [54, 4], [98, 4], [108, 22]], '#3a3f48'); poly(g, [[56, 4], [96, 4], [92, 14], [60, 14]], f ? '#d8ffc0' : '#2aa53c'); poly(g, [[62, 6], [90, 6], [87, 12], [65, 12]], f ? '#ffffff' : '#7dff6a');
    for (let i = 0; i < 6; i++) poly(g, [[46 + i * 11, 26], [52 + i * 11, 26], [47 + i * 11, 34], [41 + i * 11, 34]], '#f2c21a'); G.disc(g, 76, 58, 17, '#1d2026'); G.disc(g, 76, 58, 14, f ? '#a8ff90' : '#2aa53c'); G.disc(g, 74, 55, 9, f ? '#fff' : '#7dff6a'); G.line(g, 68, 66, 82, 50, '#e8ebf0', 4); R(79, 46, 8, 4, '#e8ebf0'); R(79, 46, 3, 8, '#e8ebf0'); G.text(g, 'BFG', 76, 80, { align: 'center', color: '#ffe8a0', shadow: '#201800' }); arm(R, 22, 66, 18, 22); arm(R, 112, 66, 18, 22);
  });
  const flash = c => { const [cv, g] = G.canvas(64, 64); G.disc(g, 32, 32, 20, c[0]); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i & 1 ? 20 : 31; poly(g, [[32 + Math.cos(a) * r, 32 + Math.sin(a) * r], [32 + Math.cos(a + .5) * 14, 32 + Math.sin(a + .5) * 14], [32 + Math.cos(a - .5) * 14, 32 + Math.sin(a - .5) * 14]], c[0]); } G.disc(g, 32, 32, 14, c[1]); G.disc(g, 32, 32, 8, '#fff'); return cv; };
  return { duck: [duck(0), duck(5)], shotgun: [shot(0), shot(14), shot(26)], bfg: [bfg(0), bfg(1)], flash: [flash(['#ff9a2a', '#ffe27a']), flash(['#4de85a', '#d8ffc0'])] };
}

/* ---------------- Clawd's face, 34x30, five stages of regret */
function face(g, x, y, tier, mode, look, god) {
  const R = (a, b, w, h, c) => G.rect(g, x + a, y + b, w, h, c), cl = tier > 3 ? '#b06a55' : tier > 2 ? '#c56f55' : C.clay, li = G.shade(cl, .3), dk = G.shade(cl, -.3);
  R(0, 14, 5, 7, cl); R(29, 14, 5, 7, dk); R(4, 3, 26, 25, cl); R(4, 3, 26, 2, li); R(4, 3, 2, 25, li); R(28, 5, 2, 23, dk); R(4, 26, 26, 2, dk);
  const dead = mode === 'dead', ex = 9 + look * 2, ex2 = 21 + look * 2, ey = 9;
  if (tier > 0) { R(5, 6, 4, 3, '#8a4a78'); R(6, 5, 2, 5, '#8a4a78'); }
  if (tier > 1) { g.save(); R(20, 4, 9, 4, '#f4dcb4'); R(23, 5, 3, 2, '#d8a878'); g.restore(); R(6, 20, 5, 2, '#8a4a78'); }
  if (tier > 2) { for (const [a, b] of [[15, 3], [16, 4], [15, 5], [16, 6], [17, 7], [16, 8]]) R(a, b, 1, 1, '#4a1c10'); R(24, 19, 5, 4, '#8a4a78'); }
  if (tier > 3) { R(4, 22, 3, 3, '#3a1c1c'); R(27, 26, 3, 2, '#3a1c1c'); R(10, 3, 3, 2, '#3a1c1c'); R(12, 25, 2, 3, '#3a1c1c'); }
  const eye = (a, side) => {
    if (dead) { for (let i = 0; i < 5; i++) { R(a - 1 + i, ey + 1 + i, 1, 1, '#1b1210'); R(a + 3 - i, ey + 1 + i, 1, 1, '#1b1210'); } return; }
    if (god) { R(a, ey, 4, 7, '#ffe14a'); R(a + 1, ey + 1, 2, 5, '#fff'); return; }
    if (mode === 'ouch') { R(a - 1, ey - 1, 6, 9, '#fff'); R(a + 1, ey + 2, 2, 3, '#1b1210'); return; }
    if (mode === 'grin') { R(a, ey + 1, 4, 2, '#1b1210'); R(a - 1, ey + 2, 1, 2, '#1b1210'); R(a + 4, ey + 2, 1, 2, '#1b1210'); return; }
    if (tier > 2 && side) { R(a - 1, ey, 6, 7, '#9a5a80'); R(a, ey + 4, 4, 2, '#1b1210'); return; }
    R(a, ey, 4, 7, '#1b1210'); R(a, ey, 1, 2, '#fff'); if (mode === 'rage') { if (side) { R(a + 1, ey - 3, 4, 2, '#1b1210'); R(a - 1, ey - 1, 3, 2, '#1b1210'); } else { R(a - 1, ey - 3, 4, 2, '#1b1210'); R(a + 2, ey - 1, 3, 2, '#1b1210'); } }
  };
  eye(ex, 0); eye(ex2, 1);
  if (mode === 'grin') { R(8, 18, 18, 6, '#1b1210'); R(9, 19, 16, 3, '#fff'); R(13, 19, 1, 3, '#aaa'); R(17, 19, 1, 3, '#aaa'); R(21, 19, 1, 3, '#aaa'); } else if (mode === 'ouch') { R(14, 19, 6, 6, '#4a1c10'); } else if (mode === 'rage') { R(11, 20, 12, 3, '#1b1210'); R(12, 21, 10, 1, '#fff'); } else if (dead) R(12, 21, 10, 2, '#4a1c10'); else if (tier > 1) R(14, 21, 7, 1, '#4a1c10');
  if (tier > 1 && !dead) { R(30, 6, 2, 4, '#8fd4ff'); R(31, 5, 1, 1, '#8fd4ff'); }
}

/* ================================================================ levels
   One character per cell. Letters that name a thing stand on the same floor as their neighbour. */
const THINGS = {
  '@': 'start', p: 'popup', g: 'bug', i: 'imp', c: 'cookie', Q: 'popup+', J: 'bug+', I: 'imp+', C: 'cookie+', Z: 'boss', B: 'barrel', T: 'lamp', V: 'plant', Y: 'torch',
  h: 'stim', H: 'med', t: 'token', a: 'hint', A: 'vest', O: 'sphere', n: 'shells', N: 'box', e: 'cell', S: 'shotgun', G: 'bfg', U: 'keyB', E: 'keyR', W: 'keyY'
};
const cell = (f, c, w, ft, ct, l, o) => ({ f, c, w, ft, ct, l, solid: false, goo: 0, door: null, secret: 0, seen: 0, flick: 0, sw: 0, ...o });
const wall = (w, o) => ({ ...cell(0, 0, w, 'conc', 'ceil', 6), solid: true, ...o });
const LEVELS = [
  { name: 'HANGAR 404', par: 60, sky: 0, fog: [6, 7, 12], face: 0, key: 'U', 
    leg: { '#': wall('tech'), R: wall('rack'), P: wall('poster'), q: wall('poster2'), X: wall('switch', { sw: 1 }), x: wall('exit'), '%': wall('brick'),
      '.': cell(0, 1.25, 'tech', 'conc', 'ceil', 6), '_': cell(0, 1.25, 'tech', 'carpet', 'lamp', 1), ':': cell(0, 2, 'tech', 'hex', 'ceil', 4), '~': cell(-.3, 2, 'tech', 'goo', 'ceil', 2, { goo: 1 }), '1': cell(.2, 1.9, 'step', 'conc', 'ceil', 5), '2': cell(.4, 1.9, 'step', 'conc', 'ceil', 4), '3': cell(.6, 1.9, 'step', 'conc', 'ceil', 3), '4': cell(.8, 1.9, 'step', 'carpet', 'lamp', 1),
      ',': cell(0, 1.9, 'tech', 'carpet', 'ceil', 5), o: cell(0, 2.6, 'brick', 'dirt', 'SKY', 1), w: cell(.6, 1.25, 'support', 'conc', 'ceil', 4) },
    map: [
      '################################',
      '####RRR###RRR###ooooooTooooooo##',
      '#444,,,R,,,,,,R#ooooooooooOooo##',
      '#4U4321,,,,p,,h#ooToooooooooTo##',
      '#444321,,,,,,,,#ooooooooooaaao##',
      '#444,,,R,,S,,,R#oooooooooooooo##',
      '#RqR,t,t,Q,,,VR#ooooooooottooo##',
      '##########d#####ww######.#######',
      '#######::::::T:::::#####.#######',
      '#######::~~~~~~~~::#####s#######',
      '#######::~~~~~~~~::##_....i...##',
      '#######::::i:::~~::##.B.......##',
      '#######~~~~~~::~~::##...R..R..##',
      '#######~~~~~~::~~p:b_.g...Q...##',
      '#######::::g:::~~::##...R..R..##',
      '#######:t::::::::::##.......B.##',
      '############...#####_.n..h...I##',
      '##n....q####...#########xd######',
      '##......#......P########._.#####',
      '##.@.__.d..p...q########._.#####',
      '##...__.#......P########._.#####',
      '##t.....####w#w##########X######',
      '##V....h####ooooo###############',
      '############ooooo###############',
      '################################'] },
  { name: 'LEGACY PLANT', par: 120, sky: 1, fog: [6, 10, 4], key: 'W',
    leg: { '#': wall('slab'), R: wall('rack'), P: wall('poster2'), D: wall('devs'), X: wall('switch', { sw: 1 }), x: wall('exit'), '=': wall('crate'), '|': wall('support'),
      '.': cell(0, 1.25, 'slab', 'conc', 'ceil', 8), '_': cell(0, 1.25, 'slab', 'tile', 'lamp', 2), ',': cell(0, 1.9, 'slab', 'conc', 'ceil', 7), ':': cell(0, 2.6, 'slab', 'hex', 'SKY', 2), '~': cell(-.3, 2.6, 'slab', 'goo', 'SKY', 1, { goo: 1 }), '-': cell(0, 1.25, 'slab', 'tile', 'ceil', 12), '*': cell(0, 1.25, 'slab', 'tile', 'lamp', 5, { flick: 1 }),
      '1': cell(.2, 2.6, 'step', 'hex', 'SKY', 2), '2': cell(.4, 2.6, 'step', 'hex', 'SKY', 2), '3': cell(.6, 2.6, 'step', 'hex', 'SKY', 2), '4': cell(.8, 2.6, 'step', 'hex', 'SKY', 1), '5': cell(.35, 1.9, 'crate', 'crateTop', 'ceil', 6), '6': cell(.7, 1.9, 'crate', 'crateTop', 'ceil', 5), '7': cell(1.05, 1.9, 'crate', 'crateTop', 'lamp', 2) },
    map: [
      '####################################',
      '############RRR##P#RRR##############',
      '###########............#############',
      '###########.i...__...i.x############',
      '###########.T..R__R..T.X############',
      '###########....R__R....#############',
      '###########.t..p..Q..t.#############',
      '################yy##################',
      '################..######----------##',
      '#777,,=,h##::::::::::::#-RRRR-RRR-##',
      '#7E6,,=,,##:c::::::::::#-R---g-R*-##',
      '#7765,,,,##::~~~~~~~~::#-R-RRR-R--##',
      '#,,,,,,,,##::~~4444~~::#---R*R-R-R##',
      '#,==,,==,##::1234A4~~::#-R-RW---gR##',
      '#,==,,==,##::~~4444~~::r*--RRRRR--##',
      '#,p,,i,,,##::~~~~~~~~::#-R---J--R-##',
      '#=,5,,=,n##:::::::::i::#-R-RR-R-R-##',
      '#=,,,,,,,,d::T::::::T::#---R--h-R-##',
      '#,,==,,B,##::::::::::::#-R-R-RR---##',
      '#H,==,,BN##g::::::::::g#nR---R*-Ri##',
      '##s#########m###..###m##-RRR-R-RR-##',
      '#..G_#######i###__###I##----a-----##',
      '#.e._###########dd########s#########',
      '#D####D######.S....h.####.._########',
      '#############.t.__.B.####.A_########',
      '#############...@_...####t.t########',
      '#############V.n....V###############',
      '####################################'] },
  { name: 'THE ALGORITHM', par: 150, sky: 2, fog: [26, 3, 5], key: 'U',
    leg: { '#': wall('marble'), R: wall('relief'), g: wall('glitch'), '|': wall('support'),
      '.': cell(0, 1.4, 'marble', 'rock', 'ceil', 6), '_': cell(0, 1.4, 'marble', 'tile', 'lamp', 1), ',': cell(0, 2, 'marble', 'rock', 'ceil', 7), ':': cell(0, 3.4, 'relief', 'rock', 'SKY', 1), '~': cell(-.3, 2, 'marble', 'lava', 'ceil', 1, { goo: 1 }), '=': cell(-.3, 3.4, 'marble', 'lava', 'SKY', 0, { goo: 1 }), '1': cell(.25, 3.4, 'step', 'tile', 'SKY', 1), '2': cell(.5, 3.4, 'step', 'tile', 'SKY', 1) },
    map: [
      '##############################',
      '###g::::::::::::::::::::::g###',
      '###:::::::::::Z::::::::::::###',
      '###::N:::::::::::::::::::H:###',
      '###:::::RR::::::::::RR:::::###',
      '###:Y:::RR::::::::::RR:::Y:###',
      '###:::::::::==::==:::::::::###',
      '###::h::::::==::==::::::n::###',
      '###:e:::::::::::::::::::e::###',
      '###:::::RR::::::::::RR:::::###',
      '###:Y:::RR::::::::::RR:::Y:###',
      '###::n:::::::1111:::::::h::###',
      '###::::::::::1221::::::::::###',
      '###g:::::::::1111:::::::::g###',
      '#############RbbR#############',
      '#############R..R#############',
      '######,,,,,,,,,,,,,,,,########',
      '##,,,,,R,,,,I,,,,,,R,,t#######',
      '##U,~~,,,,,,,,,,,,,,,,t#######',
      '##,,~~,R,,c,,,,,,c,R,pH#######',
      '###~~~,,,,,,,,,,,,,,,,########',
      '##,,i,,,,,,p,,,p,,,,,i########',
      '##############,,##############',
      '##############dd##############',
      '##########n__......_e#########',
      '##########..........s..#######',
      '##########.A..@.G...##O#######',
      '##########N___......_H########',
      '##############################'] }
];
const DOORS = { d: ['', 'door'], r: ['R', 'doorR'], b: ['B', 'doorB'], y: ['Y', 'doorY'], s: ['secret', ''], m: ['trap', ''] };
/* The third map wants 'g' for a glitch wall rather than a bug, so level legends win over thing letters. */

const SKILLS = [
  { n: "I'm too young to deploy.", d: 'Bugs apologise before biting.', dmg: .3, extra: 0, ammo: 2 },
  { n: 'Hey, not so many tokens.', d: 'For people with a meeting at three.', dmg: .5, extra: 0, ammo: 1.5 },
  { n: 'Hurt me plenty of tokens.', d: 'The way the readme intended.', dmg: .75, extra: 1, ammo: 1 },
  { n: 'Ultra-verbose.', d: 'Everything comes with an explanation.', dmg: 1.1, extra: 1, ammo: 1 },
  { n: 'Ultra-thinkmare!', d: 'Deleted things come back. Ask any DBA.', dmg: 1.4, extra: 1, ammo: 1.5, fast: 1 }
];
const MON = {
  popup: { hp: 24, r: .3, h: .85, spd: .02, pain: .55, atk: 'gun', rate: .42, name: 'POP-UP AD', col: ['#c6c8d0', '#1c3fc0', '#fff'] },
  bug: { hp: 16, r: .28, h: .5, spd: .038, pain: .7, atk: 'bite', rate: 0, name: 'HEISENBUG', col: ['#7b34b8', '#a65ae0', '#ff4a3a'] },
  imp: { hp: 50, r: .3, h: .95, spd: .023, pain: .5, atk: 'ball', rate: .5, name: 'CLICKBAIT IMP', col: ['#b3452c', '#d9694a', '#ffe8c0'] },
  cookie: { hp: 120, r: .42, h: .95, spd: .018, pain: .4, atk: 'crumb', rate: .55, fly: 1, name: 'THIRD-PARTY COOKIE', col: ['#c98a42', '#dba055', '#4a2410'] },
  boss: { hp: 1150, r: .85, h: 2.4, spd: .024, pain: .05, atk: 'boss', rate: .9, name: 'THE INFINITE FEED', col: ['#ff5a7a', '#4a9cff', '#ffc23a', '#2b2e3a'] }
};
const ITEMS = {
  stim: ['Picked up a sticking plaster.', p => p.hp < 100 && (p.hp = Math.min(100, p.hp + 10), 1)], med: ["Picked up a medkit you REALLY need!", p => p.hp < 100 && (p.hp = Math.min(100, p.hp + 25), 1)],
  token: ['Found a loose token. +1%', p => (p.hp = Math.min(200, p.hp + 1), 1), 1], hint: ['Picked up a type hint. +2% armour', p => (p.arm = Math.min(200, p.arm + 2), 1), 1],
  vest: ['Put on the TypeScript vest. Feels strict.', p => p.arm < 100 && (p.arm = 100, 1), 1], sphere: ['CONTEXT SPHERE! So much room in here!', p => (p.hp = Math.min(200, p.hp + 100), 1), 1],
  shells: ['Picked up 4 sudo shells.', (p, k) => p.shells < 50 && (p.shells = Math.min(50, p.shells + 4 * k), 1)], box: ['Picked up a box of sudo shells.', (p, k) => p.shells < 50 && (p.shells = Math.min(50, p.shells + 16 * k), 1)],
  cell: ['Picked up a compute cell.', (p, k) => p.cells < 200 && (p.cells = Math.min(200, p.cells + 40 * k), 1)],
  shotgun: ['The SUDO SHOTGUN! Permission granted.', (p, k) => { p.own[1] = 1; p.shells = Math.min(50, p.shells + 8 * k); return 2; }], bfg: ['The BIG FIXING GUN 9000! Oh, yes.', (p, k) => { p.own[2] = 1; p.cells = Math.min(200, p.cells + 80 * k); return 3; }],
  keyR: ['Picked up a red API key. Do not commit it.', p => (p.keys.R = 1)], keyB: ['Picked up a blue API key. Rotate it often.', p => (p.keys.B = 1)], keyY: ['Picked up a yellow API key. Uh oh.', p => (p.keys.Y = 1)]
};
const DEATHS = ['You were ratioed.', 'You have been unsubscribed from life.', 'Killed by an engagement metric.', 'Context window closed.', 'Process clawd exited with code 1.'];
const WEAPONS = [{ n: 'RUBBER DUCK', cool: 17 }, { n: 'SUDO SHOTGUN', cool: 56 }, { n: 'BIG FIXING GUN 9000', cool: 70 }];

/* ================================================================ music: all original, all grumpy */
const rep = (s, n) => Array(n).fill(s).join(' | ');
const riffA = 'E2:1 E2 E2:2 G2:2 E2:1 E2 A#2:2 A2:1 G2 E2:2 D2:2 | E2:1 E2 E2:2 G2:2 E2:1 E2 D3:2 B2 A#2 A2', riffB = 'A2:1 A2 A2:2 C3:2 A2:1 A2 D#3:2 D3:1 C3 A2:2 G2:2', riffC = 'C3:2 C3:1 C3 G2:2 C3:2 D3:2 D3:1 D3 F#3:2 D3:2', riffD = 'E2+B2:4 -:2 E2+B2:2 F2+C3:4 -:2 F2+C3:2 | G2+D3:4 -:2 G2+D3:2 A#2+F3:4 A2+E3:4';
const beat = 'kh:2 h sh h kh k sh h', sludge = 'D2:3 D2:1 -:2 D2 F2:4 D#2:4 | D2:3 D2:1 -:2 D2 G#2:4 G2:4 | D2:3 D2:1 -:2 D2 F2:4 D#2:4 | A#1:8 C2:8', swamp = 'D2:8 F1:4 D#2:4 | D2:8 G#1:4 G1:4 | D2:8 F1:4 D#2:4 | A#1:8 C2:8';
const drip = 'D4:1 A4 D5 A4 C5 A4 F4 A4 F4 C5 F4 C5 D#4 A#4 D#4 A#4 | D4 A4 D5 A4 C5 A4 F4 A4 D#4 G#4 C5 G#4 D4 G4 A#4 G4 | D4 A4 D5 A4 C5 A4 F4 A4 F4 C5 F4 C5 D#4 A#4 D#4 A#4 | A#3 F4 A#4 F4 D5 A#4 F4 D4 C4 G4 C5 G4 E5 C5 G4 E4';
const SONG = {
  title: { bpm: 92, ch: [{ wave: 'saw', vol: .15, notes: 'E2:6 E2:2 F2:4 E2:4 | E2:6 E2:2 A#2:4 A2:4 | E2:6 E2:2 F2:4 G2:4 | C3:8 B2:8 | G2:6 G2:2 A2:4 A#2:4 | B2:8 C3:8 | E2:6 E2:2 F2:4 G2:4 | A#2:8 B2:8' }, { wave: 'pulse12', vol: .13, vib: .01, notes: '-:16 | -:8 E4:4 D4:4 | B4:8 A4:4 B4:4 | G4:8 F#4:8 | D5:8 C5:4 D5:4 | D#5:8 E5:8 | B4:8 A4:4 D5:4 | D5:8 D#5:8' }, { wave: 'tri', vol: .22, notes: 'E2:8 B1:8 | E2:16 | E2:8 B1:8 | C2:8 B1:8 | G2:16 | B1:8 C2:8 | E2:16 | A#1:8 B1:8' }, { wave: 'drums', vol: .16, notes: 'k:6 k:2 s:4 t:2 t | k:6 k:2 s:8 | k:6 k:2 s:4 t:2 t | kc:8 st:4 s:2 s' }] },
  e1: { bpm: 158, ch: [{ wave: 'saw', vol: .15, gate: .8, notes: [rep(riffA, 2), rep(riffB, 2), riffA, rep(riffC, 2), riffA, rep(riffD, 2)].join(' | ') },
    { wave: 'tri', vol: .2, notes: [rep('E2:4 E2 A#1 E2 | E2:4 E2 D2 B1', 2), rep('A1:4 A1 A1 A1', 2), 'E2:4 E2 A#1 E2 | E2:4 E2 D2 B1', rep('C2:8 D2:8', 2), 'E2:4 E2 A#1 E2 | E2:4 E2 D2 B1', rep('E2:8 F2:8 | G2:8 A#1:4 A1:4', 2)].join(' | ') },
    { wave: 'pulse25', vol: .115, vib: .006, notes: '-:64 | E5:6 D5:2 C5:4 A4:4 | A4:4 C5:4 D5:4 C5:4 | B4:6 G4:2 D5:4 B4:4 | E5:4 B4:4 D5:4 A4:4 | G5:6 E5:2 F#5:6 D5:2 | G5:4 C5:4 A5:4 F#5:4 | E5:12 D5:4 | B4:4 E5:4 D5:8 | B4:8 C5:8 | D5:8 D5:4 C#5:4 | G5:6 E5:2 F5:4 C5:4 | D5:4 B4:4 D5:4 C#5:4' }, { wave: 'drums', vol: .16, notes: rep(beat, 12) + ' | ' + rep('kh:2 h h k sh h h kh', 3) + ' | kh:2 s s h ks s st st' }] },
  e2: { bpm: 112, ch: [{ wave: 'saw', vol: .15, notes: [sludge, 'G2:3 G2:1 -:2 G2 A#2:4 A2:4 | D2:3 D2:1 -:2 D2 F2:4 A2:4 | D#2:3 D#2:1 -:2 D#2 G2:4 F2:4 | A2:4 G2 E2 C#2', sludge].join(' | ') }, { wave: 'pulse12', vol: .06, notes: [drip, 'G3:1 D4 G4 D4 A#4 D4 G4 D4 G3 D4 G4 D4 A4 D4 G4 D4 | D4 A4 D5 A4 F4 A4 D5 A4 D4 A4 D5 A4 E5 A4 C5 A4 | D#4 G4 A#4 G4 D#5 G4 A#4 G4 D#4 G4 A#4 G4 D5 G4 A#4 G4 | A3 E4 A4 E4 C#5 E4 A4 E4 C#5 A4 G4 E4 C#5 A4 G4 E4', drip].join(' | ') }, { wave: 'pulse25', vol: .1, vib: .008, notes: '-:64 | D5:6 A#4:2 D5:4 F5:4 | A5:8 F5:4 D5:4 | G5:6 F5:2 D#5:4 A#4:4 | C#5:8 E5:8 | F5:8 D5:4 A#4:4 | D5:8 C5:4 A#4:4 | A5:6 F5:2 D5:4 A#4:4 | D5:4 F5:4 E5:4 C5:4' }, { wave: 'tri', vol: .22, notes: [swamp, 'G2:16 | D2:16 | D#2:16 | A1:16', swamp].join(' | ') }, { wave: 'drums', vol: .15, notes: rep('k:2 h h h s h k h', 3) + ' | k:2 h h h s h st t' }] },
  boss: { bpm: 172, ch: [{ wave: 'saw', vol: .15, gate: .8, notes: rep('F2:1 F2 F2 G#2 F2 F2 B2 A#2 F2 F2 F2 C3 B2:2 G#2:2', 4) + ' | ' + rep('C#2:1 C#2 C#2 F2 C#2 C#2 G2 F#2 D#2 D#2 D#2 G2 A#2:2 G2:2', 2) + ' | ' + rep('F2:1 F2 F2 G#2 F2 F2 B2 A#2 F2 F2 F2 C3 B2:2 G#2:2', 2) + ' | ' + rep('F2+C3:4 -:2 F2+C3:2 G#2+D#3:4 F#2+C#3:4 | F2+C3:4 -:2 F2+C3:2 B2+F#3:4 A#2+F3:4', 2) }, { wave: 'pulse25', vol: .115, notes: 'F4:4 -:4 G#4:4 F4:4 | B4:8 A#4:8 | F4:4 -:4 C5:4 B4:4 | G#4:16 | C#5:8 F5:8 | D#5:8 G4:8 | C5:4 B4 A#4 G#4 | F4:16 | G#4:6 C5:2 D#5:4 C#5:4 | C5:8 F#5:4 F5:4 | G#5:6 F5:2 D#5:4 C#5:4 | F5:8 D#5:4 D5:4' }, { wave: 'tri', vol: .22, notes: rep('F2:2 F2 F2 F2 F2 F2 G#1 B1', 4) + ' | ' + rep('C#2:2 C#2 C#2 C#2 D#2 D#2 D#2 D#2', 2) + ' | ' + rep('F2:2 F2 F2 F2 F2 F2 G#1 B1', 2) + ' | ' + rep('F2:8 G#1:4 F#2:4 | F2:8 B1:4 A#1:4', 2) }, { wave: 'drums', vol: .16, notes: rep('kh:1 k kh:2 sh:2 k kh:2 k sh h', 8) + ' | ' + rep('kh:4 h sh h:2 k', 3) + ' | s:2 s s s st st st st' }] },
  tally: { bpm: 120, ch: [{ wave: 'saw', vol: .13, notes: 'A2:2 A2 E3 A2 G2 G2 D3 G2 | F2:2 F2 C3 F2 E2 E2 B2 G#2 | D3 D3 A3 D3 C3 C3 G3 C3 | B2 B2 F3 B2 E3 E3 B2 G#2' }, { wave: 'pulse25', vol: .11, notes: 'C5:4 A4 B4 G4 | A4:8 G#4:8 | D5:4 F5 E5 C5 | D5:4 B4 G#4 B4' }, { wave: 'drums', vol: .14, notes: 'k:2 h s h k k s h | k:2 h s h k k s s' }] },
  end: { bpm: 100, ch: [{ wave: 'pulse25', vol: .12, vib: .006, notes: 'E5:4 D5:2 C5:2 D5:4 G4:4 | A4:4 C5 E5 D5 | C5:4 D5:2 E5:2 F5:4 A5:4 | G5:8 D5:8 | A5:6 G5:2 E5:4 C5:4 | F5:4 G5:2 A5:2 G5:8 | F5:6 E5:2 D5:4 B4:4 | C5:12 -:4' }, { wave: 'tri', vol: .2, notes: 'C3:4 G3 B2 G3 | A2:4 E3 G2 D3 | F2:4 C3 D3 A3 | G2:4 D3 G3 B2 | A2:4 E3 C3 E3 | F2 A2 C3 G2 | D3 A2 G2 D3 | C3 G2 C3 G2' }, { wave: 'pulse12', vol: .04, notes: 'C4+E4:8 B3+D4 | A3+C4 G3+B3 | F3+A3 F3+D4 | G3+B3 G3+D4 | A3+C4 A3+E4 | A3+F4 G3+E4 | F3+A3 F3+B3 | E3+G3 E3+G3' }, { wave: 'drums', vol: .1, notes: 'k:4 h s h | k:4 h s h | k:4 h s h | k:4 h s s' }] }
};

const END_TEXT = "The Infinite Feed has reached its end.\n\n\"You're all caught up,\" it whispers, and\nfor the first time in its life it means\nit. Somewhere a phone is put face down.\n\nYou holster the duck. Nobody asked for a\nsummary, so you do not give one.\n\nThe hangar is quiet. The tests are green.\nOutside, there is a thing called grass.\n\nSadly, the sequel is already in\npreproduction. It will have crafting.";
const READ_TEXT = [
  "HOW TO ORDER DOOMSCROLL",
  "You are playing the SHAREWARE episode.\nPlease copy it for all your freinds!\n\nFor the full game send $39.95, a blank\n3.5\" floppy and one (1) good question to\n\n  SUPER SONNET SOFTWARE\n  BEDROOM 2, UP THE STAIRS\n\nThe full version has 27 more levels, a\nbigger duck, and a manual that has been\nproof red.\n\nAllow 28 days for delivery.\nIf the cartridge do not work, blow it."
];
const toCanvas = sp => { if (sp.cv) return sp.cv; const [c, g] = G.canvas(sp.w, sp.h); for (let x = 0; x < sp.w; x++) for (let y = 0; y < sp.h; y++) { const i = sp.px[x * sp.h + y]; if (i) { g.fillStyle = `rgb(${palR[i]},${palG[i]},${palB[i]})`; g.fillRect(x, y, 1, 1); } } return sp.cv = c; };
/* tall chunky metal lettering for the logo */
function logo(str, sx, sy, cols, edge) {
  const [a, ga] = G.canvas(str.length * 6 * sx, 7 * sy), [t, gt] = G.canvas(str.length * 6, 8); G.text(gt, str, 0, 0, { color: '#fff' }); ga.drawImage(t, 0, 0, t.width, 7, 0, 0, a.width, a.height);
  ga.globalCompositeOperation = 'source-in'; const [b, gb] = G.canvas(a.width, a.height); G.bands(gb, 0, 0, a.width, a.height, cols); ga.drawImage(b, 0, 0);
  const [o, go] = G.canvas(a.width + 8, a.height + 10), dk = G.tint(a, edge), lt = G.tint(a, '#fff4d8'); for (let i = 6; i > 0; i--) go.drawImage(dk, 3 + (i >> 1), 2 + i); for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) go.drawImage(G.tint(a, '#0c0406'), 3 + x, 2 + y); go.drawImage(lt, 3, 2); go.drawImage(a, 3, 3); return o;
}
/* the box painting, shared by the title screen and the cartridge sticker */
function paintBox(g, w, h, plain) {
  G.bands(g, 0, 0, w, h * .8, ['#1a0410', '#3a0812', '#6a1414', '#a8301a', '#e0641e', '#ffb03a']);
  for (let x = 0; x < w; x++) { const y = h * .56 + Math.abs(Math.sin(x * .045)) * 16 + Math.abs(Math.sin(x * .13 + 1)) * 7; G.rect(g, x, y, 1, h, '#3a0f14'); G.rect(g, x, y, 1, 2, '#7a2a20'); }
  const put = (sp, x, y, s, flip) => { const c = toCanvas(sp); G.blit(g, c, x, y, { ax: .5, ay: 1, scale: s, flip }); };
  const S = A.S, gy = h * .8; if (!plain) put(S.boss.walk[1], w * .5, gy - 6, 1); else { G.disc(g, w / 2, gy - 34, 46, '#ffb03a'); G.disc(g, w / 2, gy - 34, 40, '#ffe27a'); } 
  put(S.cookie.atk, w * .13, gy - 26, 1); put(S.cookie.walk[0], w * .9, gy - 40, 1, true); put(S.imp.atk, w * .24, gy + 14, 1, true); put(S.imp.walk[0], w * .79, gy + 16, 1); put(S.popup.atk, w * .08, gy + 26, 1); put(S.popup.walk[1], w * .93, gy + 28, 1);
  for (let x = 0; x < w; x++) { const d = Math.abs(x - w / 2) / (w / 2), y = gy + 8 + d * d * 26 + Math.sin(x * .3) * 2; G.rect(g, x, y, 1, h - y, '#1c0a0c'); G.rect(g, x, y, 1, 2, '#6a2a1c'); if (x % 7 === 0) G.rect(g, x, y + 6 + x % 11, 4, 1, '#3a1616'); }
  put(S.bug.walk[0], w * .33, gy + 34, 1); put(S.bug.atk, w * .68, gy + 36, 1, true);
  const cx = w / 2, cy = gy + 12; G.clawd(g, cx, cy, { scale: 4, eyes: 'angry', pose: 'stand' }); // our marine
  G.rect(g, cx - 26, cy - 47, 52, 11, '#3f7a34'); G.rect(g, cx - 26, cy - 47, 52, 3, '#7ac05a'); G.rect(g, cx - 28, cy - 38, 56, 3, '#24481e'); G.rect(g, cx - 24, cy - 17, 48, 9, '#3f7a34'); G.rect(g, cx - 24, cy - 17, 48, 2, '#7ac05a'); G.rect(g, cx - 5, cy - 15, 10, 6, '#f2c21a');
  G.blit(g, toCanvas(S.shotgun), cx + 2, cy - 14, { ax: .5, ay: .5, flip: true, scale: 1 }); G.rect(g, cx - 14, cy - 18, 8, 9, C.clayLight); G.rect(g, cx + 15, cy - 16, 9, 9, C.clayLight); G.blit(g, A.W.flash[0], cx + 40, cy - 18, { ax: .5, ay: .5, alpha: .95 });
}

SS.register({
  id: 'doom', title: 'DOOMSCROLL', homage: 'Doom', year: 1993, genre: 'First-person shooter', plastic: '#3a3d44',
  blurb: 'The feed never ends. Your patience does. Bring a duck.',
  controls: [['up/down', 'Walk'], ['left/right', 'Turn'], ['b', 'Shoot (hold)'], ['a', 'Open / use'], ['l/r', 'Strafe'], ['x/y', 'Change weapon'], ['select', 'Automap']],
  cheats: [{ id: 'idkfc', code: 'left right left right a a', name: 'IDKFClawd: all keys, all guns' }, { id: 'map', code: 'up up down down select', name: 'IDDTheMap: see everything' }],
  label(g, w, h) {
    if (!A) A = build(); paintBox(g, w, h + 14, 1); const L = logo('DOOM', 9, 9, ['#dfe9f6', '#9fb4cc', '#5d7694', '#c0562a', '#ff9a2a', '#ffd65a'], '#3a0a0a'), M = logo('SCROLL', 6, 4, ['#ffe9a0', '#ffb03a', '#d8481a'], '#3a0a0a');
    g.drawImage(L, w / 2 - L.width / 2, 2); g.drawImage(M, w / 2 - M.width / 2 + 2, 66); G.rect(g, 0, h - 14, w, 14, '#0c0608'); G.text(g, 'KNEE-DEEP IN THE FEED', w / 2, h - 10, { align: 'center', color: '#ffb03a' });
    g.save(); g.translate(29, 106); G.rect(g, -27, -10, 54, 21, '#f2c21a'); G.frame(g, -27, -10, 54, 21, '#201000'); G.text(g, '3 WHOLE\nLEVELS', 0, -6, { align: 'center', color: '#201000', small: true, lh: 8 }); g.restore();
  },
  create
});
function build() { seed = 7; const a = { T: buildTextures(), S: buildSprites(), W: buildWeapons(), sky: [sky(0), sky(1), sky(2)] }; return a; }

/* ================================================================ the cartridge */
function create(api) {
  if (!A) A = build();
  const T = A.T, S = A.S, WP = A.W;
  const img = new ImageData(VW, VH), buf = new Uint32Array(img.data.buffer), zb = new Float32Array(VW * VH), cmap = new Uint32Array(32 * PMAX);
  const inv = new Float32Array(600), atan = new Float32Array(VW); for (let i = 0; i < 600; i++) inv[i] = F / (i + .5); for (let x = 0; x < VW; x++) atan[x] = Math.atan((x + .5) / F - 1);
  const [titleCv, tg] = G.canvas(256, 224); paintBox(tg, 256, 224); { const L = logo('DOOMSCROLL', 4, 7, ['#dfe9f6', '#9fb4cc', '#5d7694', '#c0562a', '#ff9a2a', '#ffd65a'], '#3a0a0a'); tg.drawImage(L, 128 - (L.width - 4) / 2, 8); }
  const flat = (name, tint) => { const [c, g] = G.canvas(256, 224), t = T[name], [q, qg] = G.canvas(64, 64); for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) { const i = t[x << 6 | y]; qg.fillStyle = `rgb(${palR[i] * tint | 0},${palG[i] * tint | 0},${palB[i] * tint | 0})`; qg.fillRect(x, y, 1, 1); } for (let x = 0; x < 256; x += 64) for (let y = 0; y < 224; y += 64) g.drawImage(q, x, y); return c; };
  const bgMenu = flat('marble', .45), bgEnd = flat('rock', .5), bgTally = paintMap();
  const [meltCv, meltG] = G.canvas(256, 224);

  let st = 'title', t = 0, tick = 0, menu = 0, skill = 2, melt = null, idle = 0, demo = false, demoBtn = {}, demoPrev = {}, party = 0, god = 0;
  let lv = 0, L = null, map = null, mw = 0, mh = 0, backup = null, mons = [], items = [], shots = [], parts = [], fx = [], doors = [], p = null, saved = null, total = 0, tally = null, castI = 0, castT = 0, castDead = 0;
  let shake = 0, msg = '', msgT = 0, big = '', bigT = 0, amap = false, showAll = false, flow = null, red = 0, gold = 0, exitT = 0, boss = null, bossDead = 0, stats = null, lookT = 0, look = 0, faceMode = '', faceT = 0, rage = 0, chain = 0, hitX = 0;

  const go = (s, music) => { st = s; t = 0; melt = { n: 0, snap: false, off: null }; let o = 8; melt.off = Array.from({ length: 128 }, () => (o = G.clamp(o + api.irand(-1, 1) * 5, 0, 40))); if (music !== undefined) api.music(music); };
  const say = (s, d = 150) => { msg = s; msgT = d; };
  const at = (x, y) => map[(y | 0) * mw + (x | 0)];
  const fresh = () => ({ hp: 100, arm: 0, shells: 0, cells: 0, own: [1, 0, 0], w: 0 });

  /* ------------------------------------------------ level loading */
  function load(n) {
    lv = n; const D = L = LEVELS[n], ex = SKILLS[skill].extra; mh = D.map.length; mw = Math.max(...D.map.map(r => r.length)); map = new Array(mw * mh); mons = []; items = []; shots = []; parts = []; fx = []; doors = []; boss = null; bossDead = 0; exitT = 0; chain = 0;
    stats = { kills: 0, kt: 0, items: 0, it: 0, sec: 0, st: 0, time: 0 }; const waiting = [], ch = (x, y) => (D.map[y] || '')[x] || '#';
    p = { x: 2, y: 2, z: 0, vx: 0, vy: 0, vz: 0, a: 0, turn: 0, eye: .62, dip: 0, bob: 0, bobA: 0, cool: 0, raise: 1, next: -1, flash: 0, kick: 0, dead: 0, keys: {}, tap: 0, ...JSON.parse(JSON.stringify(saved || fresh())) };
    const base = D.leg['.'], put = (x, y, d) => map[y * mw + x] = { ...d, vs: Math.max(1, Math.round(d.c / 1.3)) / (d.c || 1), x, y };
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
      const c = ch(x, y);
      if (D.leg[c]) put(x, y, D.leg[c]);
      else if (DOORS[c]) { const q = put(x, y, { ...base, c: 0, w: 'jamb', l: 6 }), wallTex = D.leg['#'].w; q.door = { kind: DOORS[c][0], tex: DOORS[c][1] || wallTex, h: 1.25, open: 0, dir: 0, wait: 0 }; q.vs = 1 / 1.25; doors.push(q); if (c === 's') { stats.st++; q.sec = 1; } }
      else waiting.push([x, y, c]);
    }
    for (const [x, y, c] of waiting) {
      let from = null; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [2, 0]]) { const q = map[(y + dy) * mw + x + dx], k = ch(x + dx, y + dy); if (q && !q.solid && !q.door && D.leg[k]) { from = D.leg[k]; break; } } put(x, y, from || base);
      let k = THINGS[c]; if (!k) { console.warn('doom: unknown map letter ' + c); continue; } const X = x + .5, Y = y + .5, z = at(X, Y).f;
      if (k === 'start') { p.x = X; p.y = Y; p.z = z; p.a = D.face != null ? D.face : -Math.PI / 2; continue; }
      const extra = k.endsWith('+'); k = k.replace('+', ''); if (extra && !ex) continue;
      if (k === 'boss' || MON[k]) { const m = spawn(k, X, Y, z); if (k === 'boss') boss = m; stats.kt++; }
      else if (k === 'barrel') mons.push({ k, x: X, y: Y, z, hp: 14, r: .27, h: .65, st: 'idle', t: 0, prop: 1 });
      else if (['lamp', 'torch', 'plant'].includes(k)) items.push({ k, x: X, y: Y, z, deco: 1 });
      else { items.push({ k, x: X, y: Y, z }); if (ITEMS[k][2]) stats.it++; }
    }
    // the colour map: 32 light levels sinking into this level's fog
    for (let s = 0; s < 32; s++) { const k = Math.pow(1 - s / 32, 1.15); for (let i = 0; i < palR.length; i++) { const r = palR[i] * k + D.fog[0] * (1 - k), g = palG[i] * k + D.fog[1] * (1 - k), b = palB[i] * k + D.fog[2] * (1 - k); cmap[s * PMAX + i] = (255 << 24 | b << 16 | g << 8 | r) >>> 0; } }
    flow = new Int16Array(mw * mh); amap = false; msgT = 0; red = gold = shake = 0; rage = 0; big = 'E1M' + (n + 1) + ': ' + D.name; bigT = 150; if (!demo) say(n === 0 ? `${api.btn('b')} shoots. ${api.btn('a')} opens doors.` : n === 1 ? 'It smells of old enterprise software.' : 'You hear endless scrolling.', 260); makeFlow();
  }
  const spawn = (k, x, y, z) => { const d = MON[k], m = { k, x, y, z, hp: d.hp, r: d.r, h: d.h, st: 'idle', t: api.irand(0, 40), d, dir: Math.random() * TAU, think: 0, fly: d.fly ? .25 : 0, walk: Math.random() * 20 }; mons.push(m); return m; };
  const music = () => demo ? null : [SONG.e1, SONG.e2, SONG.boss][lv];
  function start(n) { backup = null; load(n); go('play', music() || undefined); }
  /* dying to the boss should not mean clearing the lobby again */
  function restore() {
    load(lv); if (!backup) return; const b = backup; mons = mons.filter(m => m === boss || m.y < 14); items = items.filter(i => i.deco || i.y < 14);
    Object.assign(p, { x: 15, y: 15.6, z: 0, a: -Math.PI / 2, hp: 100, arm: Math.max(b.arm, 50), shells: Math.max(b.shells, 16), cells: Math.max(b.cells, 80), own: [1, 1, 1], w: 2, keys: { ...b.keys, B: 1 } }); stats.kills = b.kills; stats.items = b.items; stats.sec = b.sec; stats.time = b.time; makeFlow(); say('Restored from backup. It even worked.', 200);
  }
  function newGame() { god = 0; showAll = false; saved = null; total = 0; party = party > 0 ? 1 : 0; demo = false; start(0); }

  /* ------------------------------------------------ walking about */
  const canStand = (c, z, step = .42) => c && !c.solid && c.c - c.f > .78 && c.f - z <= step && c.c - Math.max(z, c.f) > .78;
  function fits(x, y, z, r, step) { for (const a of [-r, r]) for (const b of [-r, r]) if (!canStand(at(x + a, y + b), z, step)) return false; return true; }
  const blocker = (x, y, r, self) => { for (const m of mons) if (m !== self && m.st !== 'dead' && m.st !== 'die') { const dx = m.x - x, dy = m.y - y, q = m.r + r; if (dx * dx + dy * dy < q * q) return m; } return null; };
  function los(x0, y0, z0, x1, y1, z1) { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d * 9)); for (let i = 1; i < n; i++) { const k = i / n, c = at(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k), z = z0 + (z1 - z0) * k; if (!c || c.solid || z < c.f || z > c.c) return false; } return true; }
  const sees = m => los(m.x, m.y, m.z + m.fly + m.h * .8, p.x, p.y, p.z + .55);
  function makeFlow() { // how far is every cell from the player? monsters just roll downhill
    flow.fill(-1); const q = [(p.y | 0) * mw + (p.x | 0)]; flow[q[0]] = 0;
    for (let i = 0; i < q.length; i++) { const k = q[i], c = map[k]; for (const d of [1, -1, mw, -mw]) { const n = map[k + d]; if (!n || flow[k + d] >= 0 || n.solid) continue; if (n.door ? (n.door.kind && n.door.open < .9) : false) continue; if (c.f - n.f > .42) continue; flow[k + d] = flow[k] + 1; q.push(k + d); } }
  }
  function noise() { for (const m of mons) if (m.st === 'idle' && !m.prop) { const c = flow[(m.y | 0) * mw + (m.x | 0)]; if (c >= 0 && c < 11 && !shut(m)) wake(m); } }
  const shut = m => { let k = (m.y | 0) * mw + (m.x | 0), n = 0; while (flow[k] > 0 && n++ < 40) { let b = k; for (const d of [1, -1, mw, -mw]) if (flow[k + d] >= 0 && flow[k + d] < flow[b]) b = k + d; if (b === k) break; k = b; if (map[k].door && map[k].door.open < .3) return true; } return false; };
  function wake(m) { if (m.st !== 'idle') return; m.st = 'chase'; m.t = 0; m.think = api.irand(15, 45); growl(m); }
  function growl(m) { const d = Math.hypot(m.x - p.x, m.y - p.y), v = Math.max(.03, .2 - d * .015), f = { popup: 300, bug: 900, imp: 170, cookie: 90, boss: 55 }[m.k] || 100; api.tone({ wave: 'saw', f: f * 1.5, f2: f * .6, d: .35, v, vib: .08 }); if (m.k === 'bug') api.tone({ wave: 'square', f: 1400, f2: 700, d: .1, v: v * .6, delay: .1 }); if (m.k === 'boss') api.tone({ wave: 'noise', f: 500, f2: 90, d: .9, v: .3 }); }

  function hurt(n, sx, sy, why) {
    if (p.dead || exitT || bossDead) return; if (god) { faceMode = 'grin'; faceT = 20; return; }
    n = Math.max(1, Math.round(n * SKILLS[skill].dmg * (demo ? .5 : 1))); if (p.arm > 0) { const a = Math.min(p.arm, Math.ceil(n * .45)); p.arm -= a; n -= a; } p.hp -= n; red = Math.min(40, red + 8 + n); shake = Math.max(shake, 4);
    if (sx != null) { const a = norm(Math.atan2(sy - p.y, sx - p.x) - p.a); look = Math.abs(a) < .4 ? 0 : a < 0 ? -1 : 1; lookT = 50; hitX = Math.abs(a) < .7 ? 0 : look; } else hitX = 0; if (n > 15) { faceMode = 'ouch'; faceT = 40; } else if (faceMode !== 'ouch') { faceMode = 'rage'; faceT = 30; }
    api.sfx('hurt'); if (p.hp <= 0) { p.hp = 0; p.dead = 1; amap = false; api.sfx('die'); say(why || api.pick(DEATHS), 9999); if (!demo) { api.music(null); api.score(total + points()); } }
  }
  const points = () => stats.kills * 100 + stats.items * 50 + stats.sec * 500;
  const burst = (x, y, z, cols, n, sp = .035) => { for (let i = 0; i < n && parts.length < 220; i++) { const a = Math.random() * TAU, v = Math.random() * sp; parts.push({ x, y, z: z + Math.random() * .3 - .1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: Math.random() * .045, t: api.irand(25, 60), c: hexIdx(api.pick(cols)) }); } };
  function hit(m, n, push) {
    if (m.st === 'dead' || m.st === 'die') return; m.hp -= n;
    if (m.prop) { burst(m.x, m.y, m.z + .4, ['#98a2af', '#4fc93e'], 5); if (m.hp <= 0) { m.st = 'die'; m.t = 0; } return; }
    burst(m.x, m.y, m.z + m.fly + m.h * .55, m.d.col, m.k === 'boss' ? 4 : 7);
    if (m.hp <= 0) {
      m.st = 'die'; m.t = 0; stats.kills++; burst(m.x, m.y, m.z + m.fly + m.h * .5, party ? ['#ff5fa2', '#4ad0ff', '#ffe14a', '#5dff6a'] : m.d.col, party ? 40 : 26, .05); if (Math.random() < .5) fx.push({ kind: 'txt', s: api.pick(['404', 'CLOSED', 'POP!', 'BLOCKED', 'WONTFIX', 'UNSUB']), x: m.x, y: m.y, z: m.z + m.h, t: 0 });
      api.tone({ wave: 'noise', f: 4000, f2: 500, d: .25, v: .3 }); api.tone({ wave: 'pulse25', f: 700, f2: 90, d: .3, v: .18 });
      if (m === boss) { bossDead = 1; api.music(null); api.sfx('boom'); shots = []; for (const o of mons) if (o !== m && !o.prop && o.st !== 'dead' && o.st !== 'die') hit(o, 999); }
      return;
    }
    if (m.st === 'idle') wake(m); if (Math.random() < m.d.pain) { m.st = 'pain'; m.t = 0; api.tone({ wave: 'saw', f: 500, f2: 240, d: .12, v: .12 }); } if (push && m.k !== 'boss') { m.px = Math.cos(p.a) * .05; m.py = Math.sin(p.a) * .05; }
  }
  function explode(x, y, z, R, dmg) { fx.push({ kind: 'boom', x, y, z, t: 0 }); shake = Math.max(shake, 10); api.sfx('boom'); burst(x, y, z + .4, ['#ff9a2a', '#ffe27a', '#98a2af'], 20, .06); for (const m of mons) { const d = Math.hypot(m.x - x, m.y - y); if (d < R + m.r && los(x, y, z + .4, m.x, m.y, m.z + .4)) hit(m, dmg * (1 - d / (R + m.r) * .7)); } const d = Math.hypot(p.x - x, p.y - y); if (d < R) hurt(dmg * .4 * (1 - d / R * .7), x, y, 'You stood next to a legacy dependency.'); }

  /* ------------------------------------------------ the arsenal */
  function ray(a, dmg, sp) { // hitscan with a generous sideways allowance and full vertical auto-aim
    const dx = Math.cos(a), dy = Math.sin(a), ez = p.z + .55; let best = null, bt = 24;
    for (const m of mons) { if (m.st === 'dead' || m.st === 'die') continue; const x = m.x - p.x, y = m.y - p.y, q = x * dx + y * dy, off = Math.abs(x * dy - y * dx); if (q > 0 && q < bt && off < m.r + .07 && (los(p.x, p.y, ez, m.x, m.y, m.z + (m.fly || 0) + m.h * .6) || los(p.x, p.y, ez, m.x, m.y, m.z + (m.fly || 0) + m.h * .95))) { best = m; bt = q; } }
    if (best) { hit(best, dmg, 1); return true; }
    let d = 0; while (d < 20) { d += .06; const c = at(p.x + dx * d, p.y + dy * d); if (!c || c.solid || c.c < ez || c.f > ez) break; } d -= .1; const z = ez + (Math.random() - .5) * sp * 2 * Math.min(1, d / 4); for (let i = 0; i < 3 && parts.length < 220; i++) parts.push({ x: p.x + dx * d, y: p.y + dy * d, z, vx: -dx * .01 + (Math.random() - .5) * .014, vy: -dy * .01 + (Math.random() - .5) * .014, vz: .015, t: api.irand(8, 22), c: hexIdx(i ? '#a8a090' : '#ffe27a') }); return false;
  }
  function fire() {
    const w = p.w; if (w === 1 && p.shells < 1 || w === 2 && p.cells < 40) { api.sfx('move'); p.next = p.own[1] && p.shells > 0 ? 1 : 0; return; }
    p.cool = WEAPONS[w].cool; noise();
    if (w === 0) { p.flash = 5; p.kick = 7; ray(p.a + (Math.random() - .5) * .03, api.irand(8, 14), .1); api.tone({ wave: 'sine', f: 900, f2: 1500, d: .06, v: .22 }); api.tone({ wave: 'pulse25', f: 1400, f2: 700, d: .09, v: .12, delay: .05 }); api.tone({ wave: 'noise', f: 6000, f2: 1500, d: .09, v: .22 }); }
    else if (w === 1) { p.shells--; p.flash = 7; p.kick = 20; shake = Math.max(shake, 5); for (let i = 0; i < 7; i++) ray(p.a + (i - 3) * .028 + (Math.random() - .5) * .02, api.irand(7, 14), .2); api.tone({ wave: 'noise', f: 3500, f2: 300, d: .4, v: .5 }); api.tone({ wave: 'sine', f: 160, f2: 40, d: .25, v: .5 }); api.tone({ wave: 'noise', f: 2500, d: .05, v: .2, delay: .42 }); api.tone({ wave: 'noise', f: 3500, d: .06, v: .22, delay: .56 }); }
    else { p.cells -= 40; p.charge = 34; p.cool = 34 + 40; api.tone({ wave: 'saw', f: 80, f2: 900, d: .6, v: .25 }); api.tone({ wave: 'sine', f: 200, f2: 1800, d: .6, v: .2 }); }
  }
  function bfgLaunch() { p.flash = 12; p.kick = 24; shake = 8; shots.push({ k: 'bfgball', x: p.x + Math.cos(p.a) * .4, y: p.y + Math.sin(p.a) * .4, z: p.z + .4, vx: Math.cos(p.a) * .2, vy: Math.sin(p.a) * .2, vz: 0, t: 0, mine: 1 }); api.sfx('boom'); api.tone({ wave: 'saw', f: 1200, f2: 100, d: .5, v: .25 }); }
  function use() {
    for (let d = .3; d < 1.25; d += .15) {
      const c = at(p.x + Math.cos(p.a) * d, p.y + Math.sin(p.a) * d); if (!c) return;
      if (c.sw && !exitT) { c.w = 'switchOn'; exitT = 1; api.sfx('select'); api.tone({ wave: 'square', f: 90, f2: 180, d: .3, v: .3 }); say('Deploying...', 200); return; }
      if (c.door && c.door.open < 1) { openDoor(c); return; } if (c.solid) { api.tone({ wave: 'sine', f: 170, f2: 110, d: .13, v: .4 }); if (Math.random() < .1) say('Oof.', 40); return; }
    }
  }
  const twins = c => doors.filter(o => o.door.kind === c.door.kind && Math.abs(o.x - c.x) + Math.abs(o.y - c.y) <= 1);
  function openDoor(c, by) {
    const k = c.door.kind; if (k === 'trap') return; if (by && k) return;
    if (k && k.length === 1 && !p.keys[k]) { const n = { R: 'red', B: 'blue', Y: 'yellow' }[k]; if (msgT < 100) { say(`You need a ${n} API key to open this door.`); api.sfx('error'); } return; }
    for (const o of twins(c)) if (o.door.dir < 1) { o.door.dir = 1; o.door.wait = 0; } api.tone({ wave: 'noise', f: 500, f2: 1400, d: .5, v: .25 }); api.tone({ wave: 'saw', f: 60, f2: 110, d: .5, v: .2 });
    if (c.sec) { c.sec = 0; stats.sec++; say('A SECRET IS REVEALED!', 200); api.sfx('secret'); }
  }
  function doorTick() {
    for (const c of doors) {
      const d = c.door; if (d.dir) {
        d.open = G.clamp(d.open + d.dir * .028, 0, 1); if (d.open >= 1) { d.dir = 0; d.wait = d.kind === 'secret' || d.kind === 'trap' ? 1e9 : 240; }
        if (d.dir < 0 && inCell(c)) d.dir = 1; if (d.open <= 0) d.dir = 0;
      } else if (d.open >= 1 && --d.wait <= 0 && !inCell(c)) { d.dir = -1; api.tone({ wave: 'noise', f: 1400, f2: 400, d: .5, v: .15 }); }
      c.c = c.f + d.open * d.h;
    }
  }
  const inCell = c => { const n = (x, y, r) => x > c.x - r && x < c.x + 1 + r && y > c.y - r && y < c.y + 1 + r; return n(p.x, p.y, .3) || mons.some(m => m.st !== 'dead' && n(m.x, m.y, .3)); };

  /* ------------------------------------------------ monsters */
  function shootAt(m, k, da, sp) { const a = Math.atan2(p.y - m.y, p.x - m.x) + da, d = Math.max(.5, Math.hypot(p.x - m.x, p.y - m.y)), z = m.z + m.fly + m.h * (m.k === 'boss' ? .4 : .6); sp *= SKILLS[skill].fast ? 1.5 : 1; shots.push({ k, x: m.x + Math.cos(a) * m.r, y: m.y + Math.sin(a) * m.r, z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: (p.z + .38 - z) / d * sp, t: 0, from: m.k }); }
  function attack(m, d) {
    const a = m.d.atk; if (a !== 'gun' && a !== 'boss' && d < .95 + m.r) { hurt(api.irand(6, 13), m.x, m.y, m.k === 'bug' ? 'Bitten by a bug you could not reproduce.' : undefined); api.sfx('hit'); return; }
    if (a === 'gun') { api.tone({ wave: 'pulse12', f: 700, f2: 160, d: .12, v: .2 }); fx.push({ kind: 'boom', x: m.x + Math.cos(m.dir) * .2, y: m.y + Math.sin(m.dir) * .2, z: m.z + .4, t: 6, s: .3 }); if (sees(m) && Math.random() < G.clamp(1 - d * .085 - Math.hypot(p.vx, p.vy) * 4, .15, .85)) hurt(api.irand(4, 9), m.x, m.y, 'Closed by a pop-up. The irony.'); }
    else if (a === 'ball') { shootAt(m, 'ball', 0, .075); api.tone({ wave: 'noise', f: 900, f2: 3000, d: .3, v: .2 }); }
    else if (a === 'crumb') { shootAt(m, 'crumb', 0, .085); if (m.hp < 60) { shootAt(m, 'crumb', .22, .085); shootAt(m, 'crumb', -.22, .085); } api.tone({ wave: 'saw', f: 200, f2: 500, d: .2, v: .2 }); }
    else if (a === 'boss') {
      m.pat = ((m.pat || 0) + 1) % 4; const mad = m.hp < m.d.hp / 2;
      if (m.pat === 3 && mons.filter(o => !o.prop && o.st !== 'dead' && o.st !== 'die').length < 5) { const c = [[5, 7], [23, 7], [14, 9]].sort((a, b) => Math.hypot(b[0] - p.x, b[1] - p.y) - Math.hypot(a[0] - p.x, a[1] - p.y)); for (let i = 0; i < 2; i++) { const [x, y] = c[i]; if (!blocker(x + .5, y + .5, .4)) { const n = spawn(mad && i ? 'imp' : i ? 'bug' : 'popup', x + .5, y + .5, 0); n.st = 'chase'; stats.kt++; fx.push({ kind: 'boom', x: x + .5, y: y + .5, z: 0, t: 0 }); } } say('3 new posts since you last looked.', 100); api.sfx('powerup'); }
      else if (m.pat & 1) { for (let i = -2; i <= 2; i++) shootAt(m, 'ball', i * .2, .07); api.sfx('laser'); }
      else { m.volley = mad ? 6 : 4; }
    }
  }
  function monTick(m) {
    m.t++; if (m.st === 'dead') { if (SKILLS[skill].fast && !m.prop && m !== boss && m.t > 1500 && !blocker(m.x, m.y, .3) && Math.hypot(m.x - p.x, m.y - p.y) > 2) { m.hp = m.d.hp; m.st = 'chase'; stats.kills--; fx.push({ kind: 'boom', x: m.x, y: m.y, z: m.z, t: 0 }); } return; }
    if (m.st === 'die') { if (m.prop) { if (m.t === 9) { m.st = 'dead'; m.gone = 1; explode(m.x, m.y, m.z, 2.2, 95); } return; } if (m.t > (m === boss ? 170 : 26)) { m.st = 'dead'; m.t = 0; } if (m.fly > 0) m.fly = Math.max(0, m.fly - .015); return; }
    if (m.prop) return;
    const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy), d0 = m.d, spd = d0.spd * (SKILLS[skill].fast ? 1.6 : 1) * (m === boss && m.hp < d0.hp / 2 ? 1.35 : 1);
    if (m.px) { if (fits(m.x + m.px, m.y, m.z, m.r * .8, .1)) m.x += m.px; if (fits(m.x, m.y + m.py, m.z, m.r * .8, .1)) m.y += m.py; m.px *= .8; m.py *= .8; if (Math.abs(m.px) < .004) m.px = m.py = 0; }
    if (m.st === 'idle') { if (m.t % 9 === 0 && d < 11 && !p.dead && sees(m)) wake(m); return; }
    if (m.st === 'pain') { if (m.t > 14) { m.st = 'chase'; m.think = 12; } return; }
    if (m.st === 'atk') { m.dir = Math.atan2(dy, dx); if (m.t === (m.k === 'bug' ? 16 : 24)) attack(m, d); if (m.t > 40) { m.st = 'chase'; m.think = api.irand(25, 70) / (SKILLS[skill].fast ? 2 : 1); } return; }
    if (m.volley && m.t % 9 === 0) { m.volley--; shootAt(m, 'ball', (Math.random() - .5) * .12, .095); api.sfx('shoot'); }
    // chase: straight at you when close and visible, otherwise follow the flow field
    if (m.think-- <= 0 && !p.dead) {
      const v = d < 12 && sees(m); m.see = v; m.think = 14;
      if (v && (d < .95 + m.r && d0.atk !== 'gun' || d0.rate && Math.random() < d0.rate * (d < 9 ? 1 : .5))) { m.st = 'atk'; m.t = 0; return; }
      m.wob = (Math.random() - .5) * (d0.atk === 'bite' ? 1.4 : 1.9); if (d < 2.2 && d0.atk !== 'bite') m.wob *= 1.5;
    }
    let a; const me = (m.y | 0) * mw + (m.x | 0);
    if (m.see) a = Math.atan2(dy, dx) + (m.wob || 0); else { let b = me; for (const q of [1, -1, mw, -mw]) if (flow[me + q] >= 0 && (flow[b] < 0 || flow[me + q] < flow[b])) b = me + q; if (b === me) return; const c = map[b]; if (c.door && c.door.open < .9) { if (!c.door.kind && c.door.dir < 1) openDoor(c, 1); return; } a = Math.atan2(c.y + .5 - m.y, c.x + .5 - m.x); }
    m.dir += norm(a - m.dir) * .25; if (d < (d0.atk === 'bite' ? .62 : m.r + .55)) return; m.walk += spd * 5; const nx = m.x + Math.cos(m.dir) * spd, ny = m.y + Math.sin(m.dir) * spd, R = Math.min(.42, m.r * .85), step = d0.fly ? 1 : .42; let moved = false;
    const low = m === boss || true, gooOk = c => !c || !c.goo || at(m.x, m.y).goo || d0.fly || m === boss || !low;
    if (fits(nx, m.y, m.z, R, step) && gooOk(at(nx, m.y)) && !blocker(nx, m.y, m.r * .8, m) && Math.hypot(nx - p.x, m.y - p.y) > m.r + .25) { m.x = nx; moved = true; } if (fits(m.x, ny, m.z, R, step) && gooOk(at(m.x, ny)) && !blocker(m.x, ny, m.r * .8, m) && Math.hypot(m.x - p.x, ny - p.y) > m.r + .25) { m.y = ny; moved = true; }
    if (!moved) m.wob = (Math.random() - .5) * 5; const f = at(m.x, m.y).f; m.z += G.clamp(f - m.z, -.07, .07); if (d0.fly) m.fly = .25 + Math.sin(tick * .05 + m.r * 9) * .08; if (m === boss && Math.floor(m.walk) !== m.lastStep) { m.lastStep = Math.floor(m.walk); if (d < 14) { shake = Math.max(shake, 2); api.tone({ wave: 'sine', f: 90, f2: 35, d: .15, v: .3 }); } }
  }
  function shotTick(s) {
    s.t++; s.x += s.vx; s.y += s.vy; s.z += s.vz; const c = at(s.x, s.y); let end = !c || c.solid || s.z < c.f || s.z > c.c + (c.ct === 'SKY' ? 9 : 0) || s.t > 400;
    if (s.mine) { const m = blocker(s.x, s.y, .3); if (m && Math.abs(m.z + (m.fly || 0) + m.h / 2 - s.z - .1) < 1.6) end = true; if (end) { const bx = s.x - s.vx, by = s.y - s.vy; fx.push({ kind: 'green', x: bx, y: by, z: s.z - .3, t: 0 }); burst(bx, by, s.z, ['#5dff6c', '#d8ffc0', '#1c8a2c'], 50, .09); shake = 16; api.sfx('boom'); if (m) hit(m, 110); for (const o of mons) if (o.st !== 'dead' && o.st !== 'die' && Math.hypot(o.x - p.x, o.y - p.y) < 14 && (los(p.x, p.y, p.z + .6, o.x, o.y, o.z + o.h * .7) || los(bx, by, s.z, o.x, o.y, o.z + o.h * .7))) { hit(o, 120); fx.push({ kind: 'green', x: o.x, y: o.y, z: o.z + .1, t: 0, s: .6 }); } } }
    else { for (const m of mons) if (m.prop && m.st === 'idle' && Math.hypot(m.x - s.x, m.y - s.y) < .35) { hit(m, 20); end = true; } if (!p.dead && Math.hypot(s.x - p.x, s.y - p.y) < .32 && s.z > p.z - .1 && s.z < p.z + .95) { hurt(s.k === 'crumb' ? api.irand(9, 16) : api.irand(7, 14), s.x - s.vx * 9, s.y - s.vy * 9, s.from === 'boss' ? 'Consumed by the feed.' : s.k === 'crumb' ? 'You accepted all cookies.' : undefined); end = true; } if (end) { fx.push({ kind: 'boom', x: s.x - s.vx, y: s.y - s.vy, z: s.z - .15, t: 3, s: .35 }); api.tone({ wave: 'noise', f: 2500, f2: 300, d: .15, v: .12 }); } }
    return !end;
  }

  /* ------------------------------------------------ one tick of play */
  const H = b => demo ? !!demoBtn[b] : api.held(b), Pr = b => demo ? !!demoBtn[b] && !demoPrev[b] : api.pressed(b);
  function play() {
    if (melt && melt.n < 34) return; stats.time++; if (demo) { demoPrev = demoBtn; demoBtn = pilot(); }
    if (p.dead) {
      p.dead++; p.eye = Math.max(.16, p.eye - .012); if (p.dead > 50) { if (demo) { back(); return; } if (api.pressed('b') || api.pressed('start')) { restore(); go('play', music()); api.sfx('select'); return; } if (api.pressed('a') || api.pressed('select')) { back(); return; } }
    } else if (exitT) { if (++exitT > 45) { finish2(); return; } }
    else {
      const run = .0098, sl = Pr('left') || Pr('right'); if (H('left') !== H('right')) { p.turn = sl ? 1 : p.turn + 1; const v = p.turn < 7 ? .017 : Math.min(.047, .024 + p.turn * .0012); p.a = norm(p.a + (H('left') ? -v : v)); } else p.turn = 0;
      let f = (H('up') ? 1 : 0) - (H('down') ? 1 : 0), s = (H('r') ? 1 : 0) - (H('l') ? 1 : 0); if (f && s) { f *= .8; s *= .8; } p.vx += (Math.cos(p.a) * f - Math.sin(p.a) * s * .9) * run; p.vy += (Math.sin(p.a) * f + Math.cos(p.a) * s * .9) * run;
      if (Pr('a')) use(); if (Pr('select')) { amap = !amap; api.sfx('move'); }
      if (Pr('x') || Pr('y')) { let n = p.next >= 0 ? p.next : p.w; do n = (n + (Pr('x') ? 1 : 2)) % 3; while (!p.own[n]); if (n !== p.w) { p.next = n; say(WEAPONS[n].n, 60); } else { p.next = -1; } }
      if (p.next >= 0 && p.cool <= 0) { p.raise -= .09; if (p.raise <= 0) { p.w = p.next; p.next = -1; api.sfx('move'); } } else if (p.raise < 1) p.raise = Math.min(1, p.raise + .09);
      if (p.cool > 0) p.cool--; if (p.charge && --p.charge === 0) bfgLaunch(); if (Pr('b')) p.tap = 12; else if (p.tap > 0) p.tap--; if ((H('b') || p.tap > 0) && p.cool <= 0 && p.raise >= 1 && p.next < 0) { p.tap = 0; fire(); } rage = H('b') ? rage + 1 : 0; if (rage > 130 && faceT <= 0) { faceMode = 'rage'; faceT = 20; }
    }
    p.vx *= .855; p.vy *= .855; const R = .22, os = Math.hypot(p.vx, p.vy);
    if (H('up') && !demo && !p.dead && tick % 24 === 0 && msgT < 100) { const c = at(p.x + Math.cos(p.a) * .6, p.y + Math.sin(p.a) * .6); if (c && c.sw && !exitT) say(`${api.btn('a')} pushes the button.`, 60); else if (c && c.door && !c.door.dir && c.door.open < .1 && (!c.door.kind || p.keys[c.door.kind])) say(`${api.btn('a')} opens doors.`, 60); }
    if (os > .0004) { const X = p.x + p.vx, Y = p.y + p.vy, b1 = blocker(X, p.y, .2), b0 = blocker(p.x, p.y, .2); if (fits(X, p.y, p.z, R) && (!b1 || b1 === b0)) p.x = X; else p.vx *= .2; const b2 = blocker(p.x, Y, .2); if (fits(p.x, Y, p.z, R) && (!b2 || b2 === b0)) p.y = Y; else p.vy *= .2; }
    // stand on the highest floor under your four little feet
    let fl = -9; for (const a of [-R, R]) for (const b of [-R, R]) { const c = at(p.x + a, p.y + b); if (c && !c.solid) fl = Math.max(fl, c.f); }
    if (p.z < fl) { p.dip += fl - p.z; p.z = fl; p.vz = 0; } else if (p.z > fl) { p.vz -= .006; p.z += p.vz; if (p.z <= fl) { if (p.vz < -.05) { p.dip += .1; api.tone({ wave: 'sine', f: 140, f2: 80, d: .1, v: .3 }); } p.z = fl; p.vz = 0; } } p.dip *= .82; p.bobA += (Math.min(1, os / .058) - p.bobA) * .15; p.bob += .16;
    if (boss && !backup && !demo && p.y < 13.6 && !p.dead) { backup = { arm: p.arm, shells: p.shells, cells: p.cells, keys: { ...p.keys }, kills: stats.kills, items: stats.items, sec: stats.sec, time: stats.time }; say('Backup saved. That is never a good sign.', 200); api.tone({ wave: 'pulse12', f: 880, f2: 1320, d: .15, v: .15 }); }
    const here = at(p.x, p.y); if (here.goo && !p.dead && p.z < here.f + .05 && tick % 32 === 0) { hurt(L.sky === 2 ? 6 : 4, null, null, L.sky === 2 ? 'Roasted, and not politely.' : 'Dissolved in leaked tokens.'); }
    for (const it of items) if (!it.deco && !it.got && !p.dead && Math.abs(it.x - p.x) < .55 && Math.abs(it.y - p.y) < .55 && Math.abs(it.z - p.z) < .7) {
      const r = ITEMS[it.k][1](p, SKILLS[skill].ammo); if (!r) continue; it.got = 1; if (ITEMS[it.k][2]) stats.items++; gold = 14; say(ITEMS[it.k][0]);
      if (r > 1) { p.next = r - 1; faceMode = 'grin'; faceT = 90; api.sfx('powerup'); if (r === 3) api.say('Big fixing gun', { pitch: .1 }); } else if (it.k.startsWith('key')) { api.sfx('coin'); faceMode = 'grin'; faceT = 60; if (L.key === { keyR: 'E', keyB: 'U', keyY: 'W' }[it.k] && !chain) { chain = 1; for (const c of doors) if (c.door.kind === 'trap') { c.door.dir = 1; api.sfx('door'); say('Something, somewhere, just opened. Rude.', 220); } for (const m of mons) if (lv === 1 && !m.prop && at(m.x, m.y - 1) && at(m.x, m.y - 1).door) wake(m); } } else if (it.k === 'sphere') api.sfx('secret'); else api.tone({ wave: 'pulse25', f: 620, f2: 1240, d: .1, v: .16 });
    }
    items = items.filter(i => !i.got); doorTick(); if (tick % 14 === 0) makeFlow(); for (const m of mons) monTick(m); mons = mons.filter(m => !m.gone); shots = shots.filter(shotTick);
    if (bossDead) { bossDead++; if (bossDead % 11 === 0 && bossDead < 160) { fx.push({ kind: 'boom', x: boss.x + (Math.random() - .5) * 1.6, y: boss.y + (Math.random() - .5) * 1.6, z: Math.random() * 1.8, t: 0 }); api.sfx('boom'); shake = 10; burst(boss.x, boss.y, 1.2, boss.d.col, 20, .08); } if (bossDead === 60) say('"Wait, one more video--"', 120); if (bossDead > 260 && !p.dead) { finish2(); return; } }
    for (const q of parts) { q.x += q.vx; q.y += q.vy; q.vz -= .0022; q.z += q.vz; q.t--; const c = at(q.x, q.y); if (!c || c.solid) q.t = 0; else if (q.z < c.f) { q.z = c.f + .01; q.vz *= -.4; q.vx *= .6; q.vy *= .6; } } parts = parts.filter(q => q.t > 0); for (const f of fx) f.t++; fx = fx.filter(f => f.t < (f.kind === 'txt' ? 50 : 20));
    if (red > 0) red--; if (gold > 0) gold--; if (shake > 0) shake--; if (msgT > 0 && msgT < 9000) msgT--; if (bigT > 0) bigT--; if (p.flash > 0) p.flash--; if (p.kick > 0) p.kick *= .8; if (faceT > 0) faceT--; else faceMode = ''; if (--lookT < 0) { lookT = api.irand(30, 80); look = api.pick([-1, 0, 0, 1]); }
  }
  function finish2() { // level over
    if (demo) { back(); return; } const s = stats; total += points() + Math.max(0, (L.par * 2 - (s.time / 60 | 0)) * 5); if (lv === 2) { total += 2000 + skill * 1000; api.score(total); api.complete(); go('end', SONG.end); return; }
    saved = { hp: Math.max(p.hp, 75), arm: p.arm, shells: p.shells, cells: p.cells, own: p.own, w: p.w }; if (lv + 1 > api.save.get('level', 0)) api.save.set('level', lv + 1); tally = { k: 0, i: 0, s: 0, stage: 0, n: 0 }; go('tally', SONG.tally);
  }
  const back = () => { demo = false; demoBtn = {}; menu = 0; idle = 0; go('title', SONG.title); };

  /* ------------------------------------------------ autopilot: plays the attract-mode demo */
  function route(goal, brave) {
    const k0 = (p.y | 0) * mw + (p.x | 0), prev = new Int32Array(map.length).fill(-1); prev[k0] = k0; const q = [k0];
    for (let i = 0; i < q.length; i++) { const k = q[i], c = map[k]; if (i && goal(c)) { const r = []; let j = k; while (j !== k0) { r.unshift(map[j]); j = prev[j]; } return r; } if (c.solid) continue;
      for (const d of [1, -1, mw, -mw]) { const n = map[k + d]; if (!n || prev[k + d] >= 0) continue; if (n.solid && !goal(n)) continue; if (!n.solid && n.f - c.f > .42) continue; if (n.goo && !brave && !goal(n)) continue; if (n.door && n.door.open < 1) { const z = n.door.kind; if (z === 'trap' || z === 'secret' || z && !p.keys[z]) continue; } if (mons.some(m => m.prop && m.st === 'idle' && (m.x | 0) === n.x && (m.y | 0) === n.y)) continue; prev[k + d] = k; q.push(k + d); } } return null;
  }
  function pilot() {
    const o = {}; if (!p || p.dead || exitT) return o; let foe = null, fd = 10; for (const m of mons) if (!m.prop && m.st !== 'dead' && m.st !== 'die') { const d = Math.hypot(m.x - p.x, m.y - p.y); if (d < fd + (m === boss ? 12 : 0) && sees(m)) { foe = m; fd = Math.min(d, 10); if (m !== boss) fd = d; } }
    const aim = (x, y) => { const a = norm(Math.atan2(y - p.y, x - p.x) - p.a); if (a > .05) o.right = 1; else if (a < -.05) o.left = 1; return Math.abs(a); };
    const want = p.own[2] && p.cells >= 40 && boss ? 2 : p.own[1] && p.shells > 0 ? 1 : 0; if (p.w !== want && p.next < 0 && tick % 12 === 0) o.x = 1;
    const hop = items.find(i => ITEMS[i.k] && !i.deco && Math.hypot(i.x - p.x, i.y - p.y) < 1); const sick = p.hp < 45;
    if (foe && !(sick && tick % 400 < 160)) { const d = Math.hypot(foe.x - p.x, foe.y - p.y), a = aim(foe.x, foe.y); if (a < Math.atan(foe.r / d) + .04) o.b = 1; const side = (tick / 70 | 0) & 1; const sa = p.a + (side ? 1.57 : -1.57), c = at(p.x + Math.cos(sa) * .5, p.y + Math.sin(sa) * .5); if (c && !c.goo && !c.solid) o[side ? 'r' : 'l'] = 1; if (d < 1.6) o.down = 1; else if (d > 5 && a < .3 && !at(p.x + Math.cos(p.a) * .6, p.y + Math.sin(p.a) * .6).goo) o.up = 1; return o; }
    const has = (c, ks) => items.some(i => ks.includes(i.k) && (i.x | 0) === c.x && (i.y | 0) === c.y); const G1 = [];
    if (p.hp < 60) G1.push(c => has(c, ['med', 'stim', 'sphere'])); G1.push(c => has(c, ['shotgun', 'bfg']), c => has(c, ['keyR', 'keyB', 'keyY'])); if (p.shells < 14 && p.own[1]) G1.push(c => has(c, ['box', 'shells'])); if (boss && p.cells < 160) G1.push(c => has(c, ['cell'])); if (p.arm < 60) G1.push(c => has(c, ['vest'])); G1.push(c => c.sw); if (boss) G1.push(c => c.x === 14 && c.y === 11);
    let r = null; for (const f of G1) { r = route(f) || route(f, 1); if (r) break; } if (!r || !r.length) { if (hop) { if (aim(hop.x, hop.y) < .4) o.up = 1; } return o; }
    const c = r[0], n = r[1], a = aim(c.x + .5, c.y + .5); if (c.sw || c.solid) { if (a < .3) { if (tick % 8 === 0) o.a = 1; if (tick % 20 < 8) o.up = 1; } return o; } if ((c.door && c.door.open < .95) || (n && n.door && n.door.open < .95 && a < .3)) { if (tick % 10 === 0 && a < .3) o.a = 1; if (c.door && c.door.open < .95) { if (tick % 24 < 6) o.up = 1; return o; } }
    if (a < .55) o.up = 1; return o;
  }

  /* ================================================================ drawing the world */
  const hexCache = {}; function hexIdx(h) { if (hexCache[h]) return hexCache[h]; const n = parseInt(h.length === 4 ? h.slice(1).replace(/./g, '$&$&') : h.slice(1), 16); return hexCache[h] = colour(n >> 16, n >> 8 & 255, n & 255); }
  function render(ex, ey, ez, ang, hz) {
    const ca = Math.cos(ang), sa = Math.sin(ang), skyT = A.sky[L.sky], anim = tick >> 4, baseW = L.leg['#'].w;
    const at2 = { goo: T[['goo', 'goo2', 'goo3', 'goo2'][anim & 3]], lava: T[anim & 1 ? 'lava2' : 'lava'], rack: T[anim & 1 ? 'rack2' : 'rack'], glitch: T[(tick >> 2) & 1 ? 'glitch2' : 'glitch'] }, tx_ = n => at2[n] || T[n];
    const flick = [0, 0, 9, 0, 14, 2, 0, 12][(tick >> 2) * 5 & 7];
    for (let x = 0; x < VW; x++) {
      const cx = (x + .5) / F - 1, rx = ca - sa * cx, ry = sa + ca * cx, sx = rx < 0 ? -1 : 1, sy = ry < 0 ? -1 : 1, ddx = Math.abs(1 / rx), ddy = Math.abs(1 / ry);
      let mx = ex | 0, my = ey | 0, tx = (rx < 0 ? ex - mx : mx + 1 - ex) * ddx, ty = (ry < 0 ? ey - my : my + 1 - ey) * ddy, top = 0, bot = VH, cur = map[my * mw + mx], guard = 0; const su = Math.floor((ang + atan[x]) * 768 / TAU + 768) & 255;
      while (guard++ < 70 && top < bot) {
        let d, side; if (tx < ty) { d = tx; tx += ddx; mx += sx; side = 0; } else { d = ty; ty += ddy; my += sy; side = 1; } if (d < .002) d = .002;
        const nx = map[my * mw + mx]; if (!nx) break; nx.seen = 1; const lb = cur.l + (cur.flick ? flick : 0), k = F / d;
        if (ez > cur.f) { const h = ez - cur.f, y0 = Math.max(top, Math.ceil(hz + h * k - .5)); if (y0 < bot) { const ft = tx_(cur.ft); for (let y = y0, i = y0 * VW + x; y < bot; y++, i += VW) { const q = h * inv[y - hz]; let s = lb + q * 1.45 | 0; if (s > 31) s = 31; buf[i] = cmap[s * PMAX + ft[((ex + rx * q) * 64 & 63) << 6 | ((ey + ry * q) * 64 & 63)]]; zb[i] = q; } bot = y0; } }
        if (cur.c > ez) {
          const h = cur.c - ez, y1 = Math.min(bot, Math.ceil(hz - h * k - .5)); if (y1 > top) {
            if (cur.ct === 'SKY') { for (let y = top, i = top * VW + x; y < y1; y++, i += VW) { let v = y - hz + 127; if (v < 0) v = 0; else if (v > 127) v = 127; buf[i] = cmap[skyT[su << 7 | v]]; zb[i] = 99; } }
            else { const ct = T[cur.ct]; for (let y = top, i = top * VW + x; y < y1; y++, i += VW) { const q = h * inv[hz - 1 - y]; let s = lb + 2 + q * 1.45 | 0; if (s > 31) s = 31; buf[i] = cmap[s * PMAX + ct[((ex + rx * q) * 64 & 63) << 6 | ((ey + ry * q) * 64 & 63)]]; zb[i] = q; } } top = y1;
          }
        }
        if (top >= bot) break; let u = side ? ex + rx * d : ey + ry * d; u = (u - Math.floor(u)) * 64 | 0; if (side ? sy > 0 : sx < 0) u = 63 - u; let ws = lb + d * 1.45 + side * 2 | 0; if (ws > 31) ws = 31; const cm = ws * PMAX, dv = d / F;
        if (nx.solid) { const t0 = tx_(cur.door ? 'jamb' : nx.w), vs = cur.vs * 64, uo = u << 6; for (let y = top, i = top * VW + x; y < bot; y++, i += VW) { const z = ez - (y + .5 - hz) * dv; buf[i] = cmap[cm + t0[uo | (Math.floor(-z * vs) & 63)]]; zb[i] = d; } break; }
        if (nx.f > cur.f) { const y0 = Math.max(top, Math.ceil(hz + (ez - nx.f) * k - .5)); if (y0 < bot) { const t0 = tx_(nx.w), uo = u << 6; for (let y = y0, i = y0 * VW + x; y < bot; y++, i += VW) { const z = ez - (y + .5 - hz) * dv; buf[i] = cmap[cm + t0[uo | (Math.floor((nx.f - z) * 64) & 63)]]; zb[i] = d; } bot = y0; } }
        if (nx.c < cur.c && !(nx.ct === 'SKY' && cur.ct === 'SKY')) {
          const y1 = Math.min(bot, Math.ceil(hz - (nx.c - ez) * k - .5)); if (y1 > top) {
            const uo = u << 6, D = nx.door, lid = D ? nx.f + D.h : -9, tw = tx_(D || nx.w === 'step' || nx.w === 'crate' ? baseW : nx.w), td = D ? tx_(D.tex) : tw, vs = cur.vs * 64, ds = D ? 64 / D.h : 0;
            for (let y = top, i = top * VW + x; y < y1; y++, i += VW) { const z = ez - (y + .5 - hz) * dv; buf[i] = cmap[cm + (z < lid ? td[uo | (63 - Math.floor((z - nx.c) * ds) & 63)] : tw[uo | (Math.floor(-z * vs) & 63)])]; zb[i] = d; } top = y1;
          }
        }
        cur = nx;
      }
    }
  }
  function sprite(sp, x, y, z, ex, ey, ez, ca, sa, hz, o) {
    const dx = x - ex, dy = y - ey, tz = dx * ca + dy * sa; if (tz < .18) return; const k = F / tz, sc = (o && o.s || 1) * sp.s * k, sx = 128 + (dy * ca - dx * sa) * k, w = sp.w * sc, h = sp.h * sc, y1 = hz + (ez - z - sp.lift) * k, y0 = y1 - h, x0 = sx - w / 2; if (x0 > VW || x0 + w < 0 || y1 < 0 || y0 > VH) return;
    const c = at(x, y); let s = sp.bright ? tz * .5 | 0 : (c ? c.l : 0) + tz * 1.3 | 0; if (p.flash > 2 && !sp.bright) s -= 3; s = G.clamp(s, 0, 28); const cm = s * PMAX, X0 = Math.max(0, Math.ceil(x0 - .5)), X1 = Math.min(VW, Math.ceil(x0 + w - .5)), Y0 = Math.max(0, Math.ceil(y0 - .5)), Y1 = Math.min(VH, Math.ceil(y1 - .5)), is = 1 / sc, px = sp.px, sh = sp.h, fl = o && o.flip;
    for (let X = X0; X < X1; X++) { let u = (X + .5 - x0) * is | 0; if (u >= sp.w) u = sp.w - 1; if (fl) u = sp.w - 1 - u; const col = u * sh; for (let Y = Y0, i = Y0 * VW + X; Y < Y1; Y++, i += VW) { if (tz >= zb[i]) continue; let v = (Y + .5 - y0) * is | 0; if (v >= sh) v = sh - 1; const q = px[col + v]; if (q) { buf[i] = cmap[cm + q]; zb[i] = tz; } } }
  }
  function drawWorld(g) {
    const bob = p.dead ? 0 : Math.sin(p.bob * 1.25) * .035 * p.bobA, ez0 = p.z + p.eye + bob - p.dip, c0 = at(p.x, p.y), ez = Math.min(ez0, c0.c - .08), hz = 92 + (shake ? Math.round((Math.random() - .5) * Math.min(8, shake)) : 0) + (p.dead ? Math.min(20, p.dead >> 1) : 0), ca = Math.cos(p.a), sa = Math.sin(p.a), ex = p.x, ey = p.y;
    c0.seen = 1; render(ex, ey, ez, p.a, hz); const put = (sp, x, y, z, o) => sprite(sp, x, y, z, ex, ey, ez, ca, sa, hz, o), pick = v => Array.isArray(v) ? v[(tick >> 3) % v.length] : v;
    for (const it of items) put(pick(S[it.k]), it.x, it.y, it.z);
    for (const m of mons) {
      if (m.prop) { put(m.st === 'die' ? S.boom[1] : pick(S.barrel), m.x, m.y, m.z); continue; } const s = S[m.k]; if (m.st === 'dead') { if (m !== boss) put(S.page, m.x, m.y, m.z); continue; }
      const f = m.st === 'die' ? s.die[Math.min(4, m === boss ? m.t / 36 | 0 : m.t / 5 | 0)] : m.st === 'pain' ? s.pain : m.st === 'atk' && m.t > 6 && m.t < 32 || m.volley ? s.atk : m.st === 'idle' ? s.walk[(tick >> 4) + (m.x | 0) & 1 ? 1 : 3] : s.walk[Math.floor(m.walk * (m.k === 'boss' ? 1 : 1.6)) & 3]; put(f, m.x, m.y, m.z + m.fly); if (party && m.st !== 'die') put(S.hat, m.x + ca * -.02, m.y + sa * -.02, m.z + m.fly + f.h * f.s - .04);
    }
    for (const s of shots) put(pick(S[s.k]), s.x, s.y, s.z - (s.mine ? .35 : .18)); const F2 = [0, 1, 2, 3];
    for (const f of fx) if (f.kind === 'boom') put(S.boom[F2[Math.min(3, f.t / 5 | 0)]], f.x, f.y, f.z, { s: f.s || 1 }); else if (f.kind === 'green') put(S.bfgball[f.t >> 2 & 1], f.x, f.y, f.z, { s: (f.s || 1.6) * (1 - f.t / 26) });
    for (const q of parts) { const dx = q.x - ex, dy = q.y - ey, tz = dx * ca + dy * sa; if (tz < .15) continue; const k = F / tz, X = 128 + (dy * ca - dx * sa) * k | 0, Y = hz + (ez - q.z) * k | 0, n = Math.min(6, Math.max(1, k * .035 | 0)), c = cmap[Math.min(20, tz | 0) * PMAX + q.c]; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const xx = X + a, yy = Y + b; if (xx < 0 || yy < 0 || xx >= VW || yy >= VH) continue; const i = yy * VW + xx; if (tz < zb[i]) buf[i] = c; } }
    g.putImageData(img, 0, 0);
    for (const f of fx) if (f.kind === 'txt') { const dx = f.x - ex, dy = f.y - ey, tz = dx * ca + dy * sa; if (tz < .4 || !los(ex, ey, ez, f.x, f.y, f.z)) continue; const k = F / tz, X = 128 + (dy * ca - dx * sa) * k, Y = hz + (ez - f.z) * k - f.t * .4; if (X > 24 && X < 232 && Y > 12 && Y < 170) G.text(g, f.s, X, Y, { align: 'center', color: '#fff4c0', outline: '#401008' }); }
    if (!p.dead) {
      const wb = p.cool > 0 ? .15 : p.bobA, bx = Math.sin(p.bob * .62) * 11 * wb, by = Math.abs(Math.cos(p.bob * .62)) * 8 * wb + (1 - p.raise) * 100 + p.kick * .6, fire2 = p.flash > 0, W2 = p.w, fl = G.clamp(p.flash, 0, 6);
      if (W2 === 0) { if (fire2) G.blit(g, WP.flash[0], 122 + bx, 118 + by, { ax: .5, ay: .5, alpha: .95 }); G.blit(g, WP.duck[p.cool > 11 ? 1 : 0], 128 + bx, 184 + 32 + by, { ax: .5, ay: 1 }); }
      if (W2 === 1) { const pu = p.cool > 14 && p.cool < 40 ? (p.cool > 20 && p.cool < 34 ? 2 : 1) : 0; if (p.flash > 1) G.blit(g, WP.flash[0], 128 + bx, 82 + by, { ax: .5, ay: .5, scale: 1 }); G.blit(g, WP.shotgun[pu], 128 + bx, 184 + 16 + by + pu * 4, { ax: .5, ay: 1 }); }
      if (W2 === 2) { const ch = p.charge > 0, j = ch ? api.irand(-1, 1) : 0; if (fire2) G.blit(g, WP.flash[1], 128 + bx, 94 + by, { ax: .5, ay: .5, scale: 1 }); G.blit(g, WP.bfg[ch && p.charge & 2 || fire2 ? 1 : 0], 128 + bx + j, 184 + 3 + by, { ax: .5, ay: 1 }); }
      if (fl > 3) { g.globalAlpha = .08; G.rect(g, 0, 0, VW, VH, W2 === 2 ? '#a0ff90' : '#fff0b0'); g.globalAlpha = 1; }
    }
    if (red || p.dead) { g.globalAlpha = p.dead ? .42 : Math.min(.5, red * .014); G.rect(g, 0, 0, VW, VH, '#c80808'); if (hitX && !p.dead) for (let i = 0; i < 4; i++) G.rect(g, hitX < 0 ? 0 : VW - 24 + i * 6, 0, 24 - i * 6, VH, '#ff1010'); g.globalAlpha = 1; } else if (gold) { g.globalAlpha = gold * .014; G.rect(g, 0, 0, VW, VH, '#ffd040'); g.globalAlpha = 1; } else if (god && !demo) { g.globalAlpha = .07; G.rect(g, 0, 0, VW, VH, '#ffe8a0'); g.globalAlpha = 1; }
  }
  function drawMap(g) {
    G.rect(g, 0, 0, VW, VH, '#0a0806'); const s = 11, ox = 128 - p.x * s, oy = 90 - p.y * s; const ln = (x, y, w, h, c) => G.rect(g, ox + x * s, oy + y * s, w * s + 1, h * s + 1, c);
    for (const c of map) { if (!(c.seen || showAll) || c.solid) continue; if (c.goo) { g.globalAlpha = .5; ln(c.x, c.y, 1, 1, L.sky === 2 ? '#a03010' : '#1c6a1c'); g.globalAlpha = 1; } for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = map[(c.y + dy) * mw + c.x + dx]; if (!n) continue; let col = null; const hid = n.door && (n.door.kind === 'secret' || n.door.kind === 'trap') && n.door.open < .1; if (n.solid || hid) col = n.sw ? '#5dff6a' : hid && showAll ? '#ff50ff' : '#e04a2a'; else if (n.door && !c.door) col = { R: '#ff4030', B: '#5080ff', Y: '#ffe040' }[n.door.kind] || '#c8a060'; else if (Math.abs(n.f - c.f) > .1 && dx + dy > 0) col = '#7a5a30'; if (!col) continue; if (dx) ln(c.x + (dx > 0 ? 1 : 0), c.y, 0, 1, col); else ln(c.x, c.y + (dy > 0 ? 1 : 0), 1, 0, col); } }
    const dot = (x, y, c) => G.rect(g, ox + x * s - 1, oy + y * s - 1, 3, 3, c); if (showAll) { for (const m of mons) if (!m.prop && m.st !== 'dead') dot(m.x, m.y, '#ff5050'); for (const i of items) if (!i.deco) dot(i.x, i.y, '#60d0ff'); } const X = 128, Y = 90, a = p.a, c = '#fff'; const tip = [X + Math.cos(a) * 7, Y + Math.sin(a) * 7]; G.line(g, X - Math.cos(a) * 6, Y - Math.sin(a) * 6, tip[0], tip[1], c); for (const q of [2.5, -2.5]) G.line(g, tip[0], tip[1], tip[0] + Math.cos(a + q) * 5, tip[1] + Math.sin(a + q) * 5, c);
    G.rect(g, 0, 171, VW, 13, '#0a0806'); G.text(g, 'E1M' + (lv + 1) + ': ' + L.name, 4, 174, { color: '#e04a2a' }); G.text(g, `${api.btn('select')} to close`, 252, 174, { align: 'right', color: '#8a6a40' });
  }
  /* the status bar: beige metal, red numbers and one worried face */
  const [barCv, bg] = G.canvas(256, 40); { G.rect(bg, 0, 0, 256, 40, '#5c564c'); for (let i = 0; i < 700; i++) G.rect(bg, rnd() * 256, rnd() * 40, 2, 1, ['#666055', '#524c43', '#6e685c'][i % 3]); G.rect(bg, 0, 0, 256, 1, '#a49c8a'); G.rect(bg, 0, 39, 256, 1, '#2a261f'); const box = (x, w) => { G.rect(bg, x, 3, w, 34, '#2f2b25'); G.rect(bg, x + 1, 4, w - 1, 33, '#8a8272'); G.rect(bg, x + 1, 4, w - 2, 32, '#48433a'); }; box(2, 42); box(46, 50); box(98, 13); box(145, 50); box(197, 12); box(211, 43); G.rect(bg, 113, 1, 30, 38, '#1a1714'); G.rect(bg, 114, 2, 28, 36, '#3a4a3a'); for (const [s, x] of [['AMMO', 23], ['HEALTH', 71], ['ARMOUR', 170]]) G.text(bg, s, x, 29, { align: 'center', small: true, color: '#d8ceb8' }); }
  function drawBar(g) {
    g.drawImage(barCv, 0, 184); const n = (s, x, y) => G.text(g, s, x, y, { align: 'center', scale: 2, color: '#e8281c', shadow: '#4a0806' }); const am = p.w === 0 ? '--' : p.w === 1 ? p.shells : p.cells; if (p.w === 0) { G.text(g, 'INF', 23, 192, { align: 'center', scale: 2, color: '#e8281c', shadow: '#4a0806' }); } else n(am, 24, 192); n(p.hp + '%', 72, 192); n(p.arm + '%', 171, 192);
    for (let i = 0; i < 3; i++) G.text(g, String(i + 1), 103, 190 + i * 10, { small: true, color: p.own[i] ? (p.w === i ? '#fff' : '#ffd23c') : '#6e675a' }); const kc = { B: '#4a78ff', Y: '#ffd21e', R: '#ff3a2c' }; ['B', 'Y', 'R'].forEach((k, i) => { if (p.keys[k]) { G.rect(g, 199, 189 + i * 10, 8, 7, '#101010'); G.rect(g, 200, 190 + i * 10, 6, 5, kc[k]); G.rect(g, 201, 191 + i * 10, 2, 2, '#fff'); } });
    G.text(g, 'SUDO', 214, 190, { small: true, color: '#d8ceb8' }); G.text(g, p.shells + '/50', 251, 197, { align: 'right', small: true, color: '#ffd23c' }); G.text(g, 'CELL', 214, 206, { small: true, color: '#d8ceb8' }); G.text(g, p.cells + '/200', 251, 213, { align: 'right', small: true, color: '#ffd23c' });
    const tier = p.hp >= 80 ? 0 : p.hp >= 60 ? 1 : p.hp >= 40 ? 2 : p.hp >= 20 ? 3 : 4; g.save(); g.beginPath(); g.rect(111, 185, 34, 38); g.clip(); face(g, 111, 191 + (p.dead ? 5 : 0), p.dead ? 4 : tier, p.dead ? 'dead' : faceMode, faceMode ? 0 : look, god); g.restore();
  }
  function paintMap() { // the intermission painting
    const [c, g] = G.canvas(256, 224); G.bands(g, 0, 0, 256, 110, ['#12030a', '#2a0712', '#4a0e18', '#7a201c', '#b0482a']); for (let i = 0; i < 50; i++) G.rect(g, rnd() * 256, rnd() * 60, 1, 1, '#ffd8b0'); G.disc(g, 230, 38, 17, '#c8603a'); G.disc(g, 224, 33, 13, '#e08a5a'); G.disc(g, 230, 38, 3, '#9a4028'); G.disc(g, 236, 46, 4, '#9a4028');
    for (let y = 100; y < 224; y++) for (let x = 0; x < 256; x += 2) { const v = Math.sin(x * .05 + y * .09) + Math.sin(x * .021 - y * .06); G.rect(g, x, y, 2, 1, v > .9 ? '#5a2a20' : v > -.2 ? '#46201a' : '#341612'); } for (let x = 0; x < 256; x++) { const h = Math.abs(Math.sin(x * .04)) * 16; G.rect(g, x, 100 - h, 1, h + 3, '#341612'); G.rect(g, x, 100 - h, 1, 1, '#8a4030'); }
    const b = (x, y, f) => { G.disc(g, x, y + 4, 22, '#24100c'); f(x, y); }; for (let i = 0; i < 30; i++) { const k = i / 30, x = k < .5 ? G.lerp(48, 128, k * 2) : G.lerp(128, 210, k * 2 - 1), y = k < .5 ? G.lerp(196, 164, k * 2) : G.lerp(164, 128, k * 2 - 1); if (i & 1) G.rect(g, x, y, 4, 2, '#d8a060'); }
    b(48, 192, (x, y) => { G.rect(g, x - 18, y - 12, 36, 16, '#7a7060'); G.rect(g, x - 18, y - 12, 36, 2, '#b0a48e'); for (let i = 0; i < 4; i++) G.rect(g, x - 15 + i * 9, y - 6, 5, 10, '#2a2620'); G.rect(g, x - 4, y - 18, 8, 6, '#5a5246'); }); b(128, 160, (x, y) => { G.rect(g, x - 16, y - 8, 32, 12, '#5f6a58'); for (const q of [-12, 0, 9]) { G.rect(g, x + q, y - 24, 6, 18, '#7a866e'); G.rect(g, x + q, y - 24, 6, 2, '#c03020'); } G.rect(g, x - 16, y - 1, 32, 3, '#4fc93e'); }); b(210, 124, (x, y) => { poly(g, [[x - 20, y + 5], [x - 8, y - 26], [x + 8, y - 26], [x + 20, y + 5]], '#6b2c26'); G.rect(g, x - 7, y - 20, 14, 18, '#101018'); G.rect(g, x - 5, y - 18, 10, 14, '#ff5a7a'); });
    return c;
  }

  /* ------------------------------------------------ screens */
  const MENU = () => { const l = api.save.get('level', 0); return ['NEW GAME', ...(l ? ['CONTINUE E1M' + (l + 1)] : []), 'READ THIS!']; };
  const skull = (g, x, y) => { G.clawd(g, x, y + 9 + (t >> 4 & 1), { eyes: t >> 3 & 1 ? 'angry' : 'open', color: '#ff8a5a' }); };
  function update() {
    tick++; t++; if (melt) { melt.n++; if (melt.n > 60) melt = null; }
    if (st === 'play') { if (demo && t > 2 && (api.input.any() || t > 60 * 45)) { back(); return; } play(); return; }
    const ok = api.pressed('b') || api.pressed('start');
    if (st === 'title') {
      if (t === 2) api.music(SONG.title); if (ok && t > 10) { st = 'menu'; menu = 0; api.sfx('select'); idle = 0; return; } if (++idle > 60 * 14) { idle = 0; demo = true; skill = 2; saved = { ...fresh(), own: [1, 1, 0], shells: 30, w: 1 }; load(api.irand(0, 1)); go('play'); }
    } else if (st === 'menu') {
      const m = MENU(); if (api.repeat('down')) { menu = (menu + 1) % m.length; api.sfx('move'); } if (api.repeat('up')) { menu = (menu + m.length - 1) % m.length; api.sfx('move'); } if (api.pressed('a')) { st = 'title'; api.sfx('back'); }
      if (ok) { api.sfx('shoot'); if (m[menu] === 'READ THIS!') { go('read'); } else { contAt = m[menu].startsWith('CONT') ? api.save.get('level', 0) : 0; st = 'skill'; t = 0; } }
    } else if (st === 'skill') {
      if (api.repeat('down')) { skill = (skill + 1) % 5; api.sfx('move'); } if (api.repeat('up')) { skill = (skill + 4) % 5; api.sfx('move'); } if (api.pressed('a')) { st = 'menu'; api.sfx('back'); }
      if (ok) { api.sfx('shoot'); api.tone({ wave: 'noise', f: 2000, f2: 200, d: .5, v: .4 }); if (contAt) { saved = contAt === 1 ? { ...fresh(), own: [1, 1, 0], shells: 20, w: 1 } : { ...fresh(), own: [1, 1, 0], shells: 30, arm: 50, w: 1 }; total = 0; god = 0; showAll = false; start(contAt); } else newGame(); }
    } else if (st === 'read') { if (t > 20 && (ok || api.pressed('a'))) back(); }
    else if (st === 'tally') {
      const s = stats, T2 = [s.kt ? s.kills / s.kt * 100 : 100, s.it ? s.items / s.it * 100 : 100, s.st ? s.sec / s.st * 100 : 100]; const q = tally; if (t < 40) return;
      if (q.stage < 3) { const k = 'kis'[q.stage]; q[k] = Math.min(T2[q.stage], q[k] + 2.5); if (t % 5 === 0) api.tone({ wave: 'noise', f: 5000, f2: 1500, d: .06, v: .25 }); if (q[k] >= T2[q.stage]) { q.stage++; api.sfx('boom'); } if (ok) { q.k = T2[0]; q.i = T2[1]; q.s = T2[2]; q.stage = 3; api.sfx('boom'); } } else if (q.stage === 3) { if (++q.n > 30 && ok || q.n > 900) { q.stage = 4; q.n = 0; api.sfx('select'); } } else if (++q.n > 150 || q.n > 20 && ok) start(lv + 1);
    } else if (st === 'end') { if (t > 60 && ok) { if (t < END_TEXT.length * 2.2) t = END_TEXT.length * 3; else { castI = 0; castT = 0; castDead = 0; go('cast', SONG.e1); } } if (t < END_TEXT.length * 2.2 && t % 6 === 0) api.tone({ wave: 'square', f: 1200, d: .01, v: .05 }); }
    else if (st === 'cast') { castT++; if (castDead) { if (++castDead > 55) { castDead = 0; castT = 0; if (++castI > 5) { back(); } } } else if (castT > 20 && ok) { castDead = 1; api.sfx(castI < 5 ? 'boom' : 'powerup'); if (castI < 5) api.tone({ wave: 'noise', f: 3500, f2: 300, d: .4, v: .5 }); } }
  }
  let contAt = 0;
  function draw(g) {
    if (melt && !melt.snap) { meltG.drawImage(g.canvas, 0, 0); melt.snap = true; }
    if (st === 'title' || st === 'menu' || st === 'skill') {
      g.drawImage(titleCv, 0, 0); if (st === 'title') { for (let i = 0; i < 14; i++) { const y = 200 - (tick * (.4 + i % 4 * .2) + i * 47) % 210, x = (i * 71 + Math.sin(tick * .02 + i) * 12) % 256; G.rect(g, x, y, 1 + i % 2, 1 + i % 2, i % 3 ? '#ffb03a' : '#ff5a1a'); } G.rect(g, 0, 208, 256, 16, '#0c0608'); G.text(g, `${api.btn('b')}/${api.btn('start')}: start`, 8, 212, { color: t >> 5 & 1 ? '#ffd65a' : '#fff' }); G.text(g, 'BEST ' + api.best(), 248, 212, { align: 'right', color: '#ff8a5a' }); G.text(g, party ? 'PARTY MODE ARMED' : 'KNEE-DEEP IN THE FEED', 128, 66, { align: 'center', color: party ? '#ff7fb0' : '#ffd65a', outline: '#2a0408' }); }
      else {
        g.globalAlpha = .84; G.rect(g, 0, 70, 256, 154, '#080306'); g.globalAlpha = 1; if (st === 'menu') { MENU().forEach((s, i) => { G.text(g, s, 62, 94 + i * 24, { scale: 2, color: i === menu ? '#ffd65a' : '#d8481a', shadow: '#2a0408' }); if (i === menu) skull(g, 42, 97 + i * 24); }); G.text(g, `UP/DOWN walk, LEFT/RIGHT turn\n${api.btn('b')} shoot, ${api.btn('a')} open doors\n${api.btn('l')}/${api.btn('r')} strafe, ${api.btn('x')}/${api.btn('y')} change weapon\n${api.btn('select')} automap`, 128, 176, { align: 'center', color: '#c8a890', lh: 11 }); }
        else { G.text(g, 'CHOOSE YOUR SKILL LEVEL', 128, 90, { align: 'center', color: '#fff' }); SKILLS.forEach((s, i) => { G.text(g, s.n, 64, 108 + i * 17, { color: i === skill ? '#ffd65a' : '#e8582a', shadow: '#2a0408' }); if (i === skill) skull(g, 46, 105 + i * 17); }); G.text(g, SKILLS[skill].d, 128, 202, { align: 'center', color: '#c8a890' }); }
      }
    } else if (st === 'read') { g.drawImage(bgMenu, 0, 0); G.text(g, READ_TEXT[0], 128, 14, { align: 'center', color: '#ffd65a', shadow: '#000' }); G.text(g, READ_TEXT[1], 10, 34, { color: '#f0dcc8', shadow: '#000', lh: 10 }); G.text(g, `${api.btn('b')}: back`, 128, 208, { align: 'center', color: '#ff8a5a', shadow: '#000' }); G.clawd(g, 226, 122, { scale: 2, pose: 'walk', frame: t >> 3, eyes: 'happy' }); }
    else if (st === 'play') {
      if (amap) drawMap(g); else drawWorld(g); drawBar(g); if (msgT > 0 && !p.dead) G.text(g, msg, 4, 4, { color: '#ff8a5a', outline: '#200404' }); if (bigT > 0 && !amap && !p.dead) { G.text(g, big.split(': ')[0], 128, 48, { align: 'center', color: '#ffd65a', outline: '#200404' }); G.text(g, L.name, 128, 60, { align: 'center', scale: 2, color: '#ff5a30', outline: '#200404' }); }
      if (boss && boss.st !== 'idle' && !bossDead && !amap && !p.dead) { G.text(g, 'THE INFINITE FEED', 128, 16, { align: 'center', small: true, color: '#fff', shadow: '#000' }); G.rect(g, 68, 23, 120, 5, '#1a0508'); G.rect(g, 69, 24, 118 * Math.max(0, boss.hp / boss.d.hp), 3, '#ff3a4a'); }
      if (p.dead > 30) { G.text(g, 'YOU ARE DELETED', 128, 50, { align: 'center', scale: 2, color: '#fff', outline: '#4a0404' }); G.text(g, G.wrap(msg, 38), 128, 74, { align: 'center', color: '#ffd8b0', outline: '#4a0404' }); if (p.dead > 50 && !demo) G.text(g, `${api.btn('b')}: restore from backup\n\n${api.btn('a')}: rage quit`, 128, 108, { align: 'center', color: '#ffd65a', outline: '#4a0404' }); }
      if (demo) { if (t >> 5 & 1) G.text(g, 'DEMO', 128, 150, { align: 'center', scale: 2, color: '#fff', outline: '#000' }); }
    } else if (st === 'tally') {
      g.drawImage(bgTally, 0, 0); const q = tally, xy = [[48, 176], [128, 142], [210, 96]];
      if (q.stage < 4) { G.text(g, L.name, 128, 10, { align: 'center', scale: 2, color: '#ff5a30', outline: '#200404' }); G.text(g, 'FINISHED', 128, 30, { align: 'center', scale: 2, color: '#ffd65a', outline: '#200404' }); [['KILLS', q.k, 0], ['ITEMS', q.i, 1], ['SECRETS', q.s, 2]].forEach(([s, v, i]) => { if (q.stage < i) return; G.text(g, s, 30, 62 + i * 22, { scale: 2, color: '#ff5a30', outline: '#200404' }); G.text(g, Math.round(v) + '%', 226, 62 + i * 22, { align: 'right', scale: 2, color: '#fff', outline: '#200404' }); }); if (q.stage >= 3) { const f = s => (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); G.rect(g, 0, 196, 256, 28, '#140609'); G.text(g, `TIME ${f(stats.time / 60 | 0)}   PAR ${f(L.par)}`, 128, 200, { align: 'center', color: '#ffd65a' }); G.text(g, stats.time / 60 < L.par ? 'Under par! Did you even read the docs?' : 'Par was set by an intern with a script.', 128, 212, { align: 'center', color: '#c8a890' }); } }
      else { G.text(g, 'ENTERING', 128, 14, { align: 'center', scale: 2, color: '#ffd65a', outline: '#200404' }); G.text(g, LEVELS[lv + 1].name, 128, 36, { align: 'center', scale: 2, color: '#ff5a30', outline: '#200404' }); const [x, y] = xy[lv + 1]; if (t >> 4 & 1) { G.text(g, 'YOU ARE HERE', G.clamp(x, 44, 212), y - 26, { align: 'center', color: '#fff', outline: '#000' }); G.clawd(g, x, y - 2, { scale: 1, pose: 'cheer' }); } } for (let i = 0; i <= lv; i++) { const [x, y] = xy[i]; if (q.stage >= 4) G.text(g, 'X', x, y + 12, { align: 'center', color: '#5dff6a', scale: 2, outline: '#000' }); }
    } else if (st === 'end') { g.drawImage(bgEnd, 0, 0); G.text(g, END_TEXT.slice(0, Math.max(0, (t - 40) / 2.2 | 0)), 5, 14, { color: '#ffb0a0', shadow: '#200404', lh: 10 }); if (t > END_TEXT.length * 2.3) { G.text(g, 'FINAL SCORE ' + total, 128, 186, { align: 'center', color: '#ffd65a', shadow: '#000' }); if (t >> 5 & 1) G.text(g, `${api.btn('b')}: meet the cast`, 128, 204, { align: 'center', color: '#fff', shadow: '#000' }); } }
    else if (st === 'cast') {
      G.bands(g, 0, 0, 256, 150, ['#14030a', '#2c0610', '#520c14', '#861a16', '#c43c18', '#f07a28']); G.rect(g, 0, 150, 256, 74, '#2a1210'); G.rect(g, 0, 150, 256, 2, '#8a4030'); for (let i = 0; i < 20; i++) G.rect(g, (i * 53) % 256, 156 + (i * 17) % 44, 8, 1, '#4a2018'); oval(g, 128, 178, 44, 8, '#1a0a0a');
      const k = ['popup', 'bug', 'imp', 'cookie', 'boss'][castI]; if (k) { const s = S[k], f = castDead ? s.die[Math.min(4, castDead / 6 | 0)] : castT % 120 > 90 ? s.atk : s.walk[(castT >> 3) & 3]; if (!(castDead > 32)) G.blit(g, toCanvas(f), 128, k === 'cookie' ? 174 : 180, { ax: .5, ay: 1, scale: k === 'boss' ? 1 : 2 }); else G.blit(g, toCanvas(S.page), 128, 180, { ax: .5, ay: 1, scale: 2 }); } else { G.clawd(g, 128, 178, { scale: 5, pose: castDead ? 'cheer' : 'walk', frame: castT >> 3, eyes: castDead ? 'happy' : 'angry', hat: 'helmet', hatColor: '#4f9a40' }); }
      G.text(g, k ? MON[k].name : 'OUR HERO, CLAWD', 128, 14, { align: 'center', scale: 2, color: '#ffd65a', outline: '#200404' }); G.text(g, k ? ['Just wanted to tell you something.', 'Vanishes when you attach a debugger.', 'You will not BELIEVE what he throws.', 'Would like to know where you have been.', 'Finally offline.'][castI] : 'No ducks were harmed.', 128, 36, { align: 'center', color: '#ffe8d0', outline: '#200404' }); G.text(g, `${api.btn('b')}: ${k ? 'shoot' : 'the end'}`, 128, 208, { align: 'center', color: '#c8a890' });
    }
    if (melt && melt.snap) { let any = false; for (let c = 0; c < 128; c++) { const y = Math.max(0, (melt.n * 1.4 - melt.off[c]) * 4.6) | 0; if (y < 224) { any = true; g.drawImage(meltCv, c * 2, 0, 2, 224 - y, c * 2, y, 2, 224 - y); } } if (!any) melt.snap = 'done'; }
  }
  return {
    update, draw, canPause: () => st === 'play' && !demo && !p.dead && !(melt && melt.n < 34),
    cheat(id) {
      if (id === 'konami') { party = 1; if (st === 'play' && !p.dead) { god = god ? 0 : 1; p.hp = 200; say(god ? 'DEGREELESSNESS MODE ON. Hats for everyone!' : 'Degreelessness mode off. Hats stay.', 220); faceMode = 'grin'; faceT = 120; for (const m of mons) if (!m.prop && m.st !== 'dead') burst(m.x, m.y, m.z + 1, ['#ff5fa2', '#4ad0ff', '#ffe14a'], 6); } }
      if (st !== 'play' || !p || p.dead) return; if (id === 'idkfc') { p.own = [1, 1, 1]; p.shells = 50; p.cells = 200; p.arm = 200; p.keys = { R: 1, B: 1, Y: 1 }; say('Very happy ammo added. Keys too.', 200); faceMode = 'grin'; faceT = 90; } if (id === 'map') { showAll = !showAll; amap = !showAll; /* the SELECT that ends the code flips it back */ say('You have read the whole codebase.', 200); }
    },
    destroy() {},
    debug: {
      goto(n) {
        melt = null; demo = false; if (n === 'title') { st = 'title'; t = 0; } else if (n === 'menu' || n === 'skill') { st = n; t = 0; } else if (n === 'play' || n === 'e1m1') { newGame(); } else if (/^e1m[23]$/.test(n)) { saved = { ...fresh(), own: [1, 1, 0], shells: 24, w: 1 }; start(+n[3] - 1); }
        else if (n === 'win') { if (!stats) load(2); lv = 2; L = LEVELS[2]; finish2(); } else if (n === 'lose') { if (st !== 'play') newGame(); p.arm = 0; hurt(9999, p.x + 1, p.y); } else if (n === 'tally') { if (st !== 'play') newGame(); finish2(); } else if (n === 'cast') { castI = castT = castDead = 0; st = 'cast'; } else if (n === 'read') { st = 'read'; t = 0; } else if (n === 'demo') { idle = 1e6; st = 'title'; }
        if (melt) melt.n = 60; },
      tp(x, y, a) { p.x = x; p.y = y; p.a = a; p.z = at(x, y).f; }, set(o) { Object.assign(p, o); }, cast(i) { castI = i; }, pilot: () => st === 'play' && !(melt && melt.n < 34) ? pilot() : {}, skill(n) { skill = n; },
      state: () => ({ st, lv, t, tick, hp: p && p.hp, arm: p && p.arm, x: p && +p.x.toFixed(2), y: p && +p.y.toFixed(2), a: p && +p.a.toFixed(2), w: p && p.w, own: p && p.own, shells: p && p.shells, cells: p && p.cells, keys: p && p.keys, dead: p && p.dead, stats, total, boss: boss && boss.hp, bossSt: boss && boss.st, alive: mons.filter(m => !m.prop && m.st !== 'dead').length, awake: mons.filter(m => !m.prop && m.st === 'chase').length, cols: palR.length, god, party, demo, msg })
    }
  };
}
})();
