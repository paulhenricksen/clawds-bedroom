/* SUPER CLAWD KART - eight critters, one floor, zero purple.
   The floor is real 8-bit "Mode 7": a 1024x1024 palettised map walked one scanline at a time, with palette cycling.
   The racers are tiny box models, ray-cast to pixels once per angle and then used as plain scaled sprites. */
(() => {
const G = SS.G, C = SS.C;
const TAU = Math.PI * 2, MAP = 1024, DS = 4; // DS = distance between track samples, in map pixels
const { clamp, lerp } = G;
const u32 = hex => { const n = parseInt(hex.slice(1), 16); return (0xff000000 | (n & 255) << 16 | (n & 0xff00) | n >> 16) >>> 0; };
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), s = t => t * t * (3 - 2 * t), u = s(x - xi), v = s(y - yi); return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v); };
const wrapA = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const fmt = f => { const s = f / 60, m = Math.floor(s / 60); return m + "'" + String(Math.floor(s % 60)).padStart(2, '0') + '"' + String(Math.floor(s * 100 % 100)).padStart(2, '0'); };
const ord = n => ['', 'ST', 'ND', 'RD'][n] || 'TH';

/* ---------------------------------------------------------------- the grid of heroes */
const DRIVERS = [
  { name: 'CLAWD', color: '#D97757', hat: 'cap', kart: '#E0342F', top: 1, acc: 1, turn: 1, wt: 1, size: 1, quip: 'Happy to help. Happier to win.', bars: [4, 4, 4] },
  { name: 'HAIKU', color: '#E9A23B', hat: 'party', kart: '#1FA99A', top: .985, acc: 1.35, turn: 1.08, wt: .7, size: .78, quip: 'Small kart. Quick answer. Gone.', bars: [3, 6, 5] },
  { name: 'SONNET', color: '#C9604A', hat: 'band', kart: '#3157D5', top: 1.005, acc: 1.1, turn: 1.03, wt: .95, size: 1, quip: 'Fourteen lines, all of them racing.', bars: [4, 5, 5] },
  { name: 'OPUS', color: '#A9583F', hat: 'wizard', kart: '#D9A21B', top: 1.03, acc: .8, turn: .94, wt: 1.4, size: 1.14, quip: 'Let me think... at 150 mph.', bars: [6, 2, 3] },
  { name: 'LINTY', color: '#59B04E', hat: 'elf', kart: '#2F7D3B', top: .99, acc: 1.15, turn: 1.1, wt: .8, size: .9, quip: 'Missing semicolon in lane 3.', bars: [3, 5, 6] },
  { name: 'REGEX', color: '#7FA7B8', hat: 'pirate', kart: '#2B2733', top: 1.01, acc: 1, turn: .98, wt: 1.05, size: 1, quip: '/^v(r+)oo+m$/g', bars: [5, 4, 4] },
  { name: 'KERNEL', color: '#8B8F98', hat: 'helmet', kart: '#5D6B2C', top: 1.02, acc: .85, turn: .96, wt: 1.3, size: 1.08, quip: 'I panic, but only sometimes.', bars: [5, 3, 3] },
  { name: 'DUCKY', color: '#F2CF3A', hat: 'phones', kart: '#E2762B', top: 1, acc: 1.05, turn: 1.04, wt: .85, size: .92, quip: 'Tell me your problem. Slowly.', bars: [4, 4, 5] }
];
const PTS = [9, 6, 3, 1, 0, 0, 0, 0];
/* ai = rivals' pace; lead = how much a rival eases off when far ahead of you; chase = how much it speeds up when far behind; gap = pace lost per place down the pecking order; items = patience before firing */
const CLASSES = [{ name: '50cc', max: 1.95, ai: .895, lead: .82, chase: 1.08, gap: .02, items: 1.8, sub: 'RELAXED' }, { name: '100cc', max: 2.3, ai: .925, lead: .85, chase: 1.1, gap: .014, items: 1.2, sub: 'SPICY' }, { name: '150cc', max: 2.65, ai: .985, lead: .9, chase: 1.13, gap: .012, items: 1, sub: 'VIBE MODE' }];

/* driver + kart as a list of solids: [kind, x0,x1, y0,y1, z0,z1, colour]. x = right, y = forward, z = up */
function model(d, o = {}) {
  const P = [], b = (x0, x1, y0, y1, z0, z1, c) => P.push([0, x0, x1, y0, y1, z0, z1, c]), wheel = (x, y, r, w) => P.push([1, x - w, x + w, y, r, 0, 0, '#2a2730']);
  const k = o.kart || d.kart, K2 = G.shade(k, .35), K3 = G.shade(k, -.35), body = o.color || d.color, s = (d.size || 1) * (o.head || 1);
  if (!o.noKart) {
    b(-5.5, 5.5, -9, 8, 1.6, 4.4, k); b(-3.8, 3.8, 8, 11.5, 1.6, 3.8, k); b(-1.3, 1.3, 3, 11.6, 3.8, 4.7, '#FAF3E7');      // tub, nose, stripe
    b(-7, 7, 11, 12.6, 1.2, 2.8, '#d9dce2'); b(-8, -5.5, -3.5, 4.5, 1.8, 4.2, K2); b(5.5, 8, -3.5, 4.5, 1.8, 4.2, K2);        // bumper, side pods
    b(-5, 5, -8.6, -7, 4, 8, K3); b(-4.2, 4.2, -11.5, -8.6, 2.6, 6, '#8b8f98'); b(-3.6, -1.4, -13, -11.5, 3.2, 5.2, '#4a4650'); b(1.4, 3.6, -13, -11.5, 3.2, 5.2, '#4a4650'); // seat, engine, pipes
    wheel(-8, -7.2, 3.5, 1.9); wheel(8, -7.2, 3.5, 1.9); wheel(-7.6, 7.4, 2.8, 1.6); wheel(7.6, 7.4, 2.8, 1.6);
    b(-2.2, 2.2, 3.4, 4.2, 4.7, 5.9, '#2a2730');
  }
  const z = o.noKart ? 2.4 : 4.2, e = (x0, x1, y0, y1, z0, z1, c) => b(x0 * s, x1 * s, y0 * s - 2, y1 * s - 2, z + z0 * s, z + z1 * s, c);
  if (o.noKart) for (const x of [-4.6, -2, 2, 4.6]) e(x - .7, x + .7, -1, 1, -2.4 / s, .2, body);
  e(-6, 6, -3.4, 3, 0, 8.6, body); const up = o.cheer ? 3 : 0; e(-8.2, -6, -1.4, 1.4, 3 + up, 5.2 + up, body); e(6, 8.2, -1.4, 1.4, 3 + up, 5.2 + up, body);
  e(-4.2, -2.8, 3, 3.25, 4.4, 6.8, '#1b1210'); e(2.8, 4.2, 3, 3.25, 4.4, 6.8, '#1b1210');
  const h = d.hat, T = 8.6;
  if (h === 'cap') { e(-5, 5, -3, 2.6, T, T + 2.2, '#d8322c'); e(-3.6, 3.6, -2, 1.8, T + 2.2, T + 3.2, '#d8322c'); e(-5, 5, 2.6, 5.4, T, T + .8, '#a4201f'); e(-1.2, 1.2, -3.2, -3, T + .4, T + 1.8, '#fff'); }
  if (h === 'party') { e(-3, 3, -2.8, 2.8, T, T + 2, '#ff5fa2'); e(-2, 2, -1.8, 1.8, T + 2, T + 4, '#4ad0ff'); e(-1, 1, -1, 1, T + 4, T + 6.4, '#ffe14a'); }
  if (h === 'band') { e(-6.3, 6.3, -3.7, 3.3, 7, 8.4, '#3157D5'); e(-1.4, -.2, -5.6, -3.7, 3.6, 8, '#3157D5'); e(.6, 1.8, -5, -3.7, 4.6, 8, '#5d80ee'); }
  if (h === 'wizard') { e(-7.4, 7.4, -4.8, 4.4, T, T + .9, '#24478f'); e(-4.6, 4.6, -3.2, 3, T + .9, T + 3.4, '#2f5bb5'); e(-3, 3, -2.6, 1.8, T + 3.4, T + 5.8, '#2f5bb5'); e(-1.5, 1.5, -2.2, .4, T + 5.8, T + 8.6, '#3f70d6'); e(-4.7, 4.7, -3.3, 3.1, T + .9, T + 1.8, C.gold); }
  if (h === 'elf') { e(-5.6, 5.6, -3.2, 3, T, T + 1.6, '#f4efe2'); e(-4.6, 4.6, -3.2, 2, T + 1.6, T + 3.6, '#c93a30'); e(-2.6, 2.6, -4.4, .4, T + 3.6, T + 5.4, '#c93a30'); e(-1.2, 1.2, -6.4, -4, T + 2.8, T + 5, '#fff'); }
  if (h === 'pirate') { e(-7, 7, -2.6, 2.4, T, T + 1.6, '#1c1a24'); e(-5, 5, -2.4, 2.2, T + 1.6, T + 4, '#1c1a24'); e(-1.6, 1.6, 2.2, 2.5, T + 1, T + 3.4, '#fff'); e(-1.6, 1.6, -2.7, -2.4, T + 1, T + 3.4, '#fff'); e(-7, 7, -2.7, 2.5, T, T + .5, C.gold); }
  if (h === 'helmet') { e(-6.4, 6.4, -3.8, 3.2, 6.6, T + 2.6, '#e9ecef'); e(-4.6, 4.6, -3, 2.4, T + 2.6, T + 3.6, '#e9ecef'); e(-1.2, 1.2, -4, 3.4, 6.8, T + 3.8, C.red); }
  if (h === 'phones') { e(-6, 6, -1, 1, T, T + 1.2, '#26232c'); e(-7.6, -6, -2, 2, 3.6, 7.8, '#3a3642'); e(6, 7.6, -2, 2, 3.6, 7.8, '#3a3642'); e(-3.4, 3.4, 3, 5.4, 2, 3.8, '#ef7d22'); }
  if (o.crown || h === 'crown') { e(-4, 4, -3, 3, T, T + 1.8, C.gold); for (const x of [-3.2, 0, 3.2]) e(x - .8, x + .8, 2, 3, T + 1.8, T + 3.6, C.gold); }
  return P;
}
/* orthographic ray-cast of a model into a sprite. Light comes from the upper left, shaded in flat tones, inked outline */
function cast(P, ang, ppu, W, H, gy, pit = .36) {
  const [cv, g] = G.canvas(W, H), im = g.createImageData(W, H), px = new Uint32Array(im.data.buffer), zb = new Float32Array(W * H).fill(999);
  const ca = Math.cos(ang), sa = Math.sin(ang), cp = Math.cos(pit), sp = Math.sin(pit), dx = -cp * sa, dy = cp * ca, dz = -sp;
  const tone = (hex, nx, ny, nz) => { const wx = nx * ca + ny * sa, wy = -nx * sa + ny * ca, l = -wx * .42 - wy * .38 + nz * .82; return u32(G.shade(hex, l > .7 ? .26 : l > .32 ? .06 : l > .05 ? -.14 : l > -.25 ? -.3 : -.42)); };
  const lut = new Map(), col = (i, hex, a, b, c) => { const k = i * 1000 + Math.round(a * 4 + 5) * 100 + Math.round(b * 4 + 5) * 10 + Math.round(c * 4 + 5); let v = lut.get(k); if (!v) { v = tone(hex, a, b, c); lut.set(k, v); } return v; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = (x + .5 - W / 2) / ppu, v = (gy - y - .5) / ppu, wy = v * sp - cp * 60, oz = v * cp + sp * 60, ox = u * ca - wy * sa, oy = u * sa + wy * ca; let best = 999, bc = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (p[0] === 0) {
        let t0 = -1e9, t1 = 1e9, ax = 0, a = (p[1] - ox) / dx, b = (p[2] - ox) / dx; if (a > b) { const q = a; a = b; b = q; } t0 = a; t1 = b;
        a = (p[3] - oy) / dy; b = (p[4] - oy) / dy; if (a > b) { const q = a; a = b; b = q; } if (a > t0) { t0 = a; ax = 1; } if (b < t1) t1 = b;
        a = (p[5] - oz) / dz; b = (p[6] - oz) / dz; if (a > b) { const q = a; a = b; b = q; } if (a > t0) { t0 = a; ax = 2; } if (b < t1) t1 = b;
        if (t0 < t1 && t0 < best) { best = t0; bc = ax === 0 ? col(i, p[7], dx > 0 ? -1 : 1, 0, 0) : ax === 1 ? col(i, p[7], 0, dy > 0 ? -1 : 1, 0) : col(i, p[7], 0, 0, 1); }
      } else { // wheel: cylinder along x
        const cy = p[3], r = p[4], A = dy * dy + dz * dz, B = (oy - cy) * dy + (oz - r) * dz, CC = (oy - cy) ** 2 + (oz - r) ** 2 - r * r, D = B * B - A * CC;
        if (D > 0) { const t = (-B - Math.sqrt(D)) / A, hx = ox + dx * t; if (t < best && hx > p[1] && hx < p[2]) { best = t; const ny = (oy + dy * t - cy) / r, nz = (oz + dz * t - r) / r; bc = col(i, '#35313c', 0, ny, nz); } }
        const xf = dx > 0 ? p[1] : p[2], t = (xf - ox) / dx; if (t < best) { const yy = oy + dy * t - cy, zz = oz + dz * t - r, q = yy * yy + zz * zz; if (q < r * r) { best = t; bc = q < r * r * .3 ? 0xffe6dfd9 : 0xff2a2023; } }
      }
    }
    if (best < 999) { zb[y * W + x] = best; px[y * W + x] = bc; }
  }
  const out = new Uint32Array(px), ink = 0xff1c1017;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, z = zb[i], n = [x ? zb[i - 1] : 999, x < W - 1 ? zb[i + 1] : 999, y ? zb[i - W] : 999, y < H - 1 ? zb[i + W] : 999];
    if (z === 999) { if (n.some(q => q < 999)) out[i] = ink; } else if (n.some(q => z - q > 5 && q < 999)) { const c = px[i]; out[i] = (0xff000000 | (c >> 17 & 0x7f) << 16 | (c >> 9 & 0x7f) << 8 | (c >> 1 & 0x7f)) >>> 0; }
  }
  px.set(out); g.putImageData(im, 0, 0); return cv;
}
const DIRS = 32, castCache = new Map();
/* sprite(driver index, angle, options): ang 0 = seen from behind, + = turned to the right */
function kartSprite(i, ang, o = {}) {
  const n = ((Math.round(ang / TAU * DIRS) % DIRS) + DIRS) % DIRS, key = i + '|' + n + '|' + (o.kart || '') + (o.color || '') + (o.head || '') + (o.noKart ? 'n' : '') + (o.cheer ? 'c' : '') + (o.big || 1) + (o.crown ? 'k' : '');
  let c = castCache.get(key); if (c) return c; const b = o.big || 1, z = Math.round(46 * b);
  c = cast(model(DRIVERS[i], o), n / DIRS * TAU + .0007, 1.72 * b, z, z, 38 * b); castCache.set(key, c); return c;
}

/* ---------------------------------------------------------------- little painters */
const ink = '#1c1420';
const outline = (c, col = ink) => { const [o, g] = G.canvas(c.width + 2, c.height + 2), t = G.tint(c, col); for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(t, x, y); g.drawImage(c, 1, 1); return o; };
const art = (w, h, f, line = ink) => { const [c, g] = G.canvas(w, h); f(g, (x, y, w, h, col) => G.rect(g, x, y, w, h, col), (x, y, r, col) => G.disc(g, x, y, r, col)); return line ? outline(c, line) : c; };
/* chunky lettering with a vertical gradient, a hard outline and a drop shadow */
const bigCache = new Map();
function big(str, s, cols, line = ink, drop = 0) {
  const key = [str, s, cols, line, drop].join(); let c = bigCache.get(key); if (c) return c;
  const w = G.width(str, { scale: s }), h = 8 * s, [a, g] = G.canvas(w, h); G.text(g, str, 0, 0, { scale: s, color: '#fff' }); g.globalCompositeOperation = 'source-in';
  const [b, q] = G.canvas(w, h); cols.forEach((k, i) => G.rect(q, 0, Math.floor(i * 7 * s / cols.length), w, h, k)); g.drawImage(b, 0, 0);
  let o = outline(outline(a, line), line); if (drop) { const [d, e] = G.canvas(o.width + drop, o.height + drop); e.drawImage(G.tint(o, '#00000088'), drop, drop); e.drawImage(o, 0, 0); o = d; }
  bigCache.set(key, o); return o;
}
const bush = (D, R, x, y, r, c) => { D(x, y, r, G.shade(c, -.3)); D(x - 1, y - 1, r - 1.5, c); D(x - r * .3, y - r * .35, r * .55, G.shade(c, .22)); for (let i = 0; i < r * 5; i++) { const a = hash(i, r * 9) * TAU, q = hash(i, 77) * r * .95; R(x + Math.cos(a) * q, y + Math.sin(a) * q, 2, 1, i & 1 ? G.shade(c, -.22) : G.shade(c, .3)); } };
const board = (lines, bg, fg) => art(64, 46, (g, R) => { R(10, 26, 4, 20, '#6b4a34'); R(50, 26, 4, 20, '#6b4a34'); R(10, 26, 1, 20, '#94694a'); R(50, 26, 1, 20, '#94694a'); R(0, 0, 64, 28, '#efe9dc'); R(2, 2, 60, 24, bg); R(2, 2, 60, 1, G.shade(bg, .35)); lines.forEach((l, i) => G.text(g, l, 32, lines.length > 1 ? 5 + i * 10 : 11, { align: 'center', small: l.length > 9, color: i ? '#fff' : fg })); });
let ART;
function makeArt() {
  if (ART) return ART; const A = ART = {};
  A.tree = art(44, 56, (g, R, D) => { R(19, 38, 7, 18, '#7a4c2e'); R(19, 38, 2, 18, '#a06b44'); bush(D, R, 13, 30, 12, '#2f8f3f'); bush(D, R, 31, 30, 12, '#2f8f3f'); bush(D, R, 22, 16, 15, '#3aa347'); });
  A.pipe = art(30, 34, (g, R) => { for (let i = 0; i < 26; i++) R(2 + i, 10, 1, 24, G.shade('#D97757', .4 - Math.abs(i - 7) * .05)); for (let i = 0; i < 30; i++) R(i, 0, 1, 11, G.shade('#D97757', .45 - Math.abs(i - 8) * .045)); R(2, 11, 26, 1, '#6b2f1f'); G.spark(g, 15, 22, 5, '#FAF3E7'); });
  A.tyres = art(26, 28, (g, R) => { for (let y = 0; y < 3; y++) { R(1, y * 9, 24, 9, y === 1 ? '#e8e4da' : '#2d2933'); R(1, y * 9, 24, 2, y === 1 ? '#fff' : '#524d5c'); R(1, y * 9 + 7, 24, 2, y === 1 ? '#a9a59b' : '#151218'); } });
  A.palm = art(56, 62, (g, R) => { for (let i = 0; i < 38; i++) { const x = 26 + Math.sin(i * .055) * 7; R(x, 61 - i, 5, 1, i % 5 < 2 ? '#7f5330' : '#a87646'); } for (let k = 0; k < 7; k++) { const a = -.2 - k * .46, L = 26; for (let i = 0; i < L; i++) { const x = 34 + Math.cos(a) * i, y = 24 + Math.sin(a) * i * .7 + i * i * .022; R(x - 2, y, 5, 2, i > L - 6 ? '#1d6f43' : k & 1 ? '#2f9a55' : '#45b867'); if (i % 3 === 0) R(x - 1, y + 2, 1, 3, '#1d6f43'); } } R(31, 24, 4, 4, '#6b3d22'); R(36, 26, 4, 4, '#8a5330'); });
  A.umbrella = art(44, 40, (g, R) => { R(21, 14, 2, 26, '#e8e4da'); for (let y = 0; y < 16; y++) { const w = Math.sqrt(1 - ((15 - y) / 16) ** 2) * 21; for (let x = -w; x < w; x++) R(22 + x, y, 1, 1, Math.floor((x / Math.max(1, w) + 1) * 3) & 1 ? '#FAF3E7' : C.clay); } });
  A.rock = art(34, 24, (g, R, D) => { D(12, 14, 10, '#7d7468'); D(23, 15, 9, '#6a6257'); D(10, 11, 6, '#a59b8c'); D(21, 11, 4, '#8d8476'); R(0, 22, 34, 2, '#00000000'); });
  A.crab = art(26, 18, (g, R) => { R(6, 6, 14, 8, '#e8503a'); R(7, 6, 12, 2, '#ff8a6e'); R(1, 2, 5, 5, '#e8503a'); R(20, 2, 5, 5, '#e8503a'); R(2, 2, 2, 2, '#1c1420'); R(22, 2, 2, 2, '#1c1420'); R(9, 3, 2, 4, '#fff'); R(15, 3, 2, 4, '#fff'); R(9, 4, 1, 2, '#000'); R(15, 4, 1, 2, '#000'); for (const x of [5, 8, 16, 19]) R(x, 14, 2, 3, '#b8351f'); });
  A.star = art(26, 26, (g, R) => { for (let y = 0; y < 26; y++) { const k = 1 - Math.abs(y - 12.5) / 13; R(13 - k * k * 12, y, k * k * 24 + 1, 1, y < 13 ? '#fff3b0' : C.gold); } R(9, 11, 2, 4, '#5a3b10'); R(15, 11, 2, 4, '#5a3b10'); });
  A.rack = art(30, 58, (g, R) => { R(0, 0, 30, 58, '#2b3350'); R(0, 0, 3, 58, '#54628f'); R(27, 0, 3, 58, '#1a2036'); for (let y = 4; y < 54; y += 7) { R(5, y, 20, 5, '#10152a'); R(7, y + 1, 9, 1, '#3e4b78'); R(7, y + 3, 9, 1, '#3e4b78'); R(18, y + 2, 2, 2, y % 3 ? '#4fe08a' : '#ffcb4d'); R(22, y + 2, 2, 2, '#5fb6ff'); } });
  A.boards = [board(['EAT TOKENS'], '#c23a2c', '#fff'), board(['404', 'CAFE'], '#1f6f8c', C.gold), board(['CTRL+Z', 'GARAGE'], '#2f7d3b', '#fff'), board(['CONTEXT', '200K AHEAD'], '#D97757', '#fff'), board(['VIBES', 'NEXT EXIT'], '#1b2a6b', C.gold), board(['LOCAL', 'MINIMUM'], '#10152a', '#4fe08a'), board(["YOU'RE", 'RIGHT!'], '#a4456a', '#fff')];
  A.gantry = art(200, 66, (g, R) => { R(2, 10, 8, 56, '#c9ccd4'); R(190, 10, 8, 56, '#c9ccd4'); R(2, 10, 2, 56, '#fff'); R(190, 10, 2, 56, '#fff'); for (let y = 34; y < 66; y += 8) { R(2, y, 8, 2, '#7c8090'); R(190, y, 8, 2, '#7c8090'); } R(0, 0, 200, 30, '#1f1b18'); for (let x = 0; x < 200; x += 8) { R(x, 0, 4, 4, '#fff'); R(x + 4, 26, 4, 4, '#fff'); } R(0, 5, 200, 20, '#D97757'); R(0, 5, 200, 2, '#F0A184'); G.text(g, 'S T A R T', 100, 8, { align: 'center', scale: 2, color: '#fff', shadow: '#8a3f28' }); G.spark(g, 16, 15, 7, '#fff'); G.spark(g, 184, 15, 7, '#fff'); });
  A.box = [0, 1, 2, 3].map(f => art(24, 24, (g, R) => { const w = [22, 18, 12, 18][f], x = 12 - w / 2; R(x, 1, w, 22, '#ffcb4d'); R(x, 1, w, 2, '#fff3b0'); R(x, 21, w, 2, '#b9791a'); R(x, 1, 2, 22, '#ffe48f'); R(x + w - 2, 1, 2, 22, '#d99a26'); R(x + 3, 4, w - 6, 16, '#3157D5'); if (f % 2 === 0 || 1) G.spark(g, 12, 12, w > 14 ? 6 : 4, '#fff', f * .2); }));
  A.coin = [0, 1, 2, 1].map((f, i) => art(14, 16, (g, R, D) => { const w = [12, 8, 3][f]; for (let y = 0; y < 16; y++) { const q = Math.sqrt(1 - ((y - 7.5) / 8) ** 2) * w / 2; R(7 - q, y, q * 2, 1, y < 4 ? '#fff0a8' : y > 12 ? '#c98718' : C.gold); } if (w > 5) { R(6, 4, 2, 8, '#b97712'); R(5, 4, 4, 2, '#b97712'); } }));
  A.green = art(18, 18, (g, R, D) => { D(9, 9, 8, '#2f9e46'); D(8, 7, 6, '#5fd873'); D(6, 5, 2, '#dcffe0'); R(8, 5, 3, 9, '#17652a'); R(6, 5, 7, 2, '#17652a'); });
  A.review = art(24, 20, (g, R) => { R(1, 0, 22, 14, '#e0342f'); R(0, 1, 24, 12, '#e0342f'); R(1, 1, 22, 2, '#ff8478'); R(4, 14, 6, 2, '#e0342f'); R(4, 16, 3, 2, '#e0342f'); G.line(g, 8, 4, 15, 10, '#fff', 2); G.line(g, 15, 4, 8, 10, '#fff', 2); });
  A.peel = art(24, 16, (g, R) => { R(9, 0, 6, 8, '#ffe14a'); R(10, 0, 3, 8, '#fff6b0'); R(11, 0, 2, 1, '#7a5a10'); for (const [x, y] of [[4, 8], [2, 11], [0, 13], [17, 8], [18, 11], [20, 13]]) R(x, y, 5, 3, '#ffd21f'); R(9, 8, 6, 6, '#f4bf12'); R(10, 14, 4, 2, '#d49a0a'); R(10, 9, 1, 2, '#5a3b10'); R(13, 9, 1, 2, '#5a3b10'); });
  A.turbo = art(20, 20, (g, R, D) => { R(5, 0, 10, 3, '#fff'); R(3, 2, 14, 14, '#ff6a3a'); R(3, 2, 3, 14, '#ff9d74'); R(14, 2, 3, 14, '#c43f16'); for (let i = 0; i < 5; i++) { R(6 + i, 6 + Math.abs(i - 2), 0, 0, '#fff'); } G.line(g, 10, 5, 7, 9, '#fff', 2); G.line(g, 7, 9, 12, 9, '#fff', 2); G.line(g, 12, 9, 8, 14, '#fff', 2); R(5, 16, 10, 3, '#8b8f98'); });
  A.think = art(22, 22, (g) => { G.spark(g, 11, 11, 10, C.gold); G.spark(g, 11, 11, 9, C.gold, .12); G.disc(g, 11, 11, 5, '#fff3b0'); G.rect(g, 9, 9, 1, 4, '#5a3b10'); G.rect(g, 13, 9, 1, 4, '#5a3b10'); });
  A.limit = art(18, 24, (g, R) => { for (let i = 0; i < 12; i++) R(10 - i * .5, i, 6, 1, i < 4 ? '#fff6b0' : C.gold); for (let i = 0; i < 12; i++) R(9 - i * .55, 11 + i, 6 - i * .45, 1, C.gold); R(4, 10, 12, 2, C.gold); });
  A.cloud = art(56, 34, (g, R, D) => { for (const [x, y, r] of [[13, 22, 11], [28, 16, 15], [43, 22, 11], [22, 24, 9], [36, 24, 9]]) D(x, y, r, '#b9cfe6'); for (const [x, y, r] of [[13, 20, 10], [28, 14, 14], [42, 20, 10], [28, 22, 9]]) D(x, y, r, '#fff'); R(20, 13, 6, 5, '#2b3350'); R(30, 13, 6, 5, '#2b3350'); R(26, 14, 4, 1, '#2b3350'); R(21, 14, 2, 2, '#9fd8ff'); R(31, 14, 2, 2, '#9fd8ff'); R(26, 21, 4, 1, '#2b3350'); R(17, 20, 3, 2, '#ffb3a0'); R(36, 20, 3, 2, '#ffb3a0'); });
  A.trophy = art(40, 48, (g, R, D) => { for (let y = 0; y < 26; y++) { const w = 13 - (y > 12 ? (y - 12) * .75 : 0); for (let x = -w; x < w; x++) R(20 + x, y, 1, 1, G.shade(C.gold, .55 - Math.abs(x + 5) * .07)); } G.frame(g, 1, 3, 8, 14, C.gold); G.frame(g, 31, 3, 8, 14, '#d99a26'); R(17, 26, 6, 8, '#d99a26'); R(12, 34, 16, 4, C.gold); R(8, 38, 24, 9, '#5a3324'); R(8, 38, 24, 2, '#8a5538'); G.spark(g, 20, 10, 7, '#a94f35'); });
  A.shadow = (() => { const [c, g] = G.canvas(40, 12); G.disc(g, 20, 6, 5, '#0000'); g.fillStyle = 'rgba(10,8,24,.5)'; for (let y = 0; y < 12; y++) { const w = Math.sqrt(1 - ((y - 5.5) / 6) ** 2) * 19; g.fillRect(20 - w | 0, y, w * 2 | 0, 1); } return c; })();
  return A;
}
const ITEMS = { green: { n: 'GREEN TOKEN', art: 'green' }, review: { n: 'RED REVIEW', art: 'review' }, peel: { n: 'SLIPPERY PROMPT', art: 'peel' }, turbo: { n: 'TURBO MODE', art: 'turbo' }, think: { n: 'EXTENDED THINKING', art: 'think' }, limit: { n: 'RATE LIMIT', art: 'limit' } };
const ITEMKEYS = Object.keys(ITEMS);

/* ---------------------------------------------------------------- tracks */
const ROAD = 0, ROUGH = 1, WALL = 2, DEEP = 3, BOOST = 4, RAMP = 5, WET = 6;
/* Lat = sideways offset from the racing line; al = distance along it; both in map pixels. fr = 0..1 around the lap. */
const TRACKS = [
  { name: 'HELLO WORLD CIRCUIT', tip: 'TIP: hit the gas as the 2nd lamp lights!', hw: 38, theme: 'grass', song: 'sunny',
    pts: [[150, 640], [140, 400], [190, 200], [350, 120], [500, 180], [560, 330], [690, 380], [790, 250], [900, 300], [905, 520], [860, 760], [740, 890], [590, 860], [510, 690], [390, 640], [310, 760], [250, 880], [170, 820]],
    boosts: [[.09, -12], [.47, 10], [.94, 0]], ramps: [.56], items: [.17, .43, .69], coins: [[.05, 14], [.26, -10], [.36, 10], [.52, 0], [.63, -14], [.77, 12], [.86, 0]], coffee: [[.31, 24], [.74, -24]] },
  { name: 'OFF-BY-ONE BEACH', tip: 'TIP: hold hop in a corner to slide. Sparks = boost.', hw: 37, theme: 'beach', song: 'beach',
    pts: [[520, 880], [320, 890], [160, 820], [120, 650], [230, 540], [370, 500], [380, 370], [240, 290], [190, 170], [330, 100], [520, 130], [620, 250], [600, 420], [700, 530], [850, 470], [920, 600], [860, 780], [710, 870]],
    boosts: [[.06, 0], [.445, -10], [.62, 8]], ramps: [.34, .8], items: [.14, .5, .74], coins: [[.1, 10], [.2, -12], [.3, 0], [.42, 12], [.56, -8], [.68, 10], [.86, 0], [.94, -10]], wood: [[.3, .4], [.575, .66]] },
  { name: 'GRADIENT ROAD', tip: 'TIP: downhill is good. Falling off is not.', hw: 42, theme: 'space', song: 'space',
    pts: [[290, 890], [480, 900], [660, 850], [840, 880], [930, 760], [840, 640], [670, 640], [570, 540], [670, 430], [850, 430], [930, 290], [840, 140], [650, 110], [490, 200], [330, 110], [160, 150], [100, 310], [190, 440], [330, 550], [250, 660], [110, 740], [140, 860]],
    boosts: [[.05, 0], [.33, 12], [.555, -10], [.8, 0]], ramps: [.21, .6], items: [.13, .46, .7], coins: [[.08, 12], [.18, 0], [.28, -12], [.4, 0], [.51, 12], [.65, -10], [.76, 10], [.9, 0]] }
];
const THEMES = {
  grass: { pal: ['#5cbf4a', '#4fae42', '#3f9638', '#8ade68', '#8d8f98', '#83858f', '#75777f', '#f4f1e8', '#d63a32', '#c9ccd2', '#c99a63', '#26222a', '#ffd84a', '#ffffff', '#6b4a32', '#a87a4a'], fx: { col: '#6b4', dust: '#c99a63' }, props: ['tree', 'tree', 'tree', 'pipe'], n: 46 },
  beach: { pal: ['#f0d79a', '#e6c884', '#e2bd78', '#d3a963', '#3fb8d8', '#3fb8d8', '#3fb8d8', '#3fb8d8', '#1f86c4', '#1f86c4', '#1f86c4', '#1f86c4', '#ffffff', '#c79a5c', '#a9713e', '#8c5a30', '#6e4425', '#ff8a6e', '#f4f1e8', '#d63a32', '#26222a'], props: ['palm', 'palm', 'umbrella', 'palm', 'crab', 'rock'], n: 62 },
  space: { pal: ['#000000', '#ffffff', '#ffe9a8', '#26222a', '#ff8a4d', '#d63a32'], props: [], n: 0 }
};
const PAD = 60; // first palette index of the animated boost chevrons (4 entries); 64..95 = the gradient, 48..49 = ramp stripes
const scratch = {};
function buildTrack(T) {
  if (T.map) return T; const n = MAP * MAP, th = THEMES[T.theme], raw = [], P = T.pts, L = P.length;
  for (let i = 0; i < L; i++) { const a = P[(i + L - 1) % L], b = P[i], c = P[(i + 1) % L], d = P[(i + 2) % L]; for (let k = 0; k < 40; k++) { const u = k / 40, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u); raw.push([f(0), f(1)]); } }
  let len = 0; const cum = [0]; for (let i = 1; i <= raw.length; i++) { const p = raw[i - 1], q = raw[i % raw.length]; len += Math.hypot(q[0] - p[0], q[1] - p[1]); cum.push(len); }
  const N = T.N = Math.round(len / DS), X = T.X = new Float32Array(N), Y = T.Y = new Float32Array(N), TX = T.TX = new Float32Array(N), TY = T.TY = new Float32Array(N), K = T.K = new Float32Array(N); T.len = len;
  for (let i = 0, j = 0; i < N; i++) { const s = i / N * len; while (cum[j + 1] < s) j++; const u = (s - cum[j]) / (cum[j + 1] - cum[j]), p = raw[j], q = raw[(j + 1) % raw.length]; X[i] = lerp(p[0], q[0], u); Y[i] = lerp(p[1], q[1], u); }
  for (let i = 0; i < N; i++) { const a = (i + 2) % N, b = (i + N - 2) % N, dx = X[a] - X[b], dy = Y[a] - Y[b], l = Math.hypot(dx, dy); TX[i] = dx / l; TY[i] = dy / l; }
  for (let i = 0; i < N; i++) { const a = (i + 6) % N, b = (i + N - 6) % N; K[i] = wrapA(Math.atan2(TY[a], TX[a]) - Math.atan2(TY[b], TX[b])) / (12 * DS); }
  // nearest sample + distance for every map pixel near the road
  const near = scratch.near || (scratch.near = new Uint16Array(n)), dist = scratch.dist || (scratch.dist = new Float32Array(n)); dist.fill(1e6); near.fill(0); const R = T.hw + 58;
  for (let i = 0; i < N; i++) { const cx = X[i], cy = Y[i], y0 = Math.max(0, cy - R | 0), y1 = Math.min(MAP - 1, cy + R | 0); for (let y = y0; y <= y1; y++) { const dy = y - cy, w = Math.sqrt(Math.max(0, R * R - dy * dy)), x0 = Math.max(0, cx - w | 0), x1 = Math.min(MAP - 1, cx + w | 0); for (let x = x0, o = y * MAP + x0; x <= x1; x++, o++) { const dx = x - cx, d = dx * dx + dy * dy; if (d < dist[o]) { dist[o] = d; near[o] = i; } } } }
  const map = T.map = new Uint8Array(n), surf = T.surf = new Uint8Array(n), hw = T.hw, at = f => Math.round(f * N) % N;
  const pads = (T.boosts || []).map(b => [b[0] * len, b[1]]), ramps = (T.ramps || []).map(f => f * len), wood = (T.wood || []).map(w => [w[0] * len, w[1] * len]), coffee = (T.coffee || []).map(c => [X[at(c[0])] - TY[at(c[0])] * c[1], Y[at(c[0])] + TX[at(c[0])] * c[1]]);
  // rails guard the nastier corners of the space track
  const rail = T.rail = new Uint8Array(N); if (T.theme === 'space') for (let i = 0; i < N; i++) if (Math.abs(K[i]) > .0085 || i < 60 || i > N - 50) for (let k = -14; k < 14; k++) rail[(i + k + N) % N] = 1;
  for (let y = 0, o = 0; y < MAP; y++) for (let x = 0; x < MAP; x++, o++) {
    const d2 = dist[o], d = d2 < 1e6 ? Math.sqrt(d2) : 999, i = near[o], ex = x - X[i], ey = y - Y[i], lat = d < 999 ? TX[i] * ey - TY[i] * ex : 0, al = i * DS + ex * TX[i] + ey * TY[i], h = hash(x, y); let c = 0, s = ROUGH;
    if (T.theme === 'grass') {
      c = (x >> 5 ^ y >> 5) & 1; if (h > .97) c = 2; else if (h < .02) c = 3; else if (hash(x >> 1, y >> 1) > .9975) c = h > .5 ? 12 : 13;
      if (d < hw + 9) { c = h > .8 ? 15 : 10; } if (d < hw + 4) { c = (al / 13 | 0) & 1 ? 7 : 8; s = ROAD; }
      if (d < hw - 3) { c = h > .9 ? 6 : h > .55 ? 5 : 4; s = ROAD; if (d > hw - 7 && d < hw - 4) c = 7; else if (Math.abs(lat) < 1.1 && (al / 16 | 0) & 1) c = 9; }
      if (x < 14 || y < 14 || x > MAP - 15 || y > MAP - 15) { s = WALL; c = (x + y >> 3) & 1 ? 8 : 7; }
      for (const q of coffee) { const e = Math.hypot(x - q[0], y - q[1]) + 3 * vnoise(x / 5, y / 5); if (e < 11) { s = WET; c = e < 9 && h > .1 ? 14 : 15; } }
    } else if (T.theme === 'beach') {
      const e = d + 16 * vnoise(x / 26, y / 26) - 8; let wd = false; for (const w of wood) if (al > w[0] && al < w[1]) wd = true;
      if (e > hw + 40 || (wd && d >= hw)) { c = 8 + ((x + y * 2 + 14 * vnoise(x / 18, y / 18) >> 2) & 3); s = DEEP; if (vnoise(x / 9, y / 15) > .8) c = 4 + (x + y >> 2 & 3); }
      else if (e > hw + 26) { c = 4 + ((d >> 2) & 3); s = WET; if (e < hw + 29) c = 12; } else if (e > hw + 20) c = 13; else c = h > .8 ? 3 : 2;
      if (wd && d >= hw && d < hw + 34 && s === DEEP) { s = DEEP; }
      if (d < hw) { s = ROAD; if (wd) { const m = al % 10; c = m < 1 ? 16 : (hash(al / 10 | 0, 3) > .5 ? 14 : 15); if (h > .93) c = 16; if (d > hw - 4) c = d > hw - 2 ? 16 : 18; } else { c = h > .86 ? 1 : 0; if (Math.abs(Math.abs(lat) - 11) < 2.5 && h > .3) c = 1; if (d > hw - 5) c = (al / 9 | 0) % 3 ? 18 : 17; } }
      if (x < 8 || y < 8 || x > MAP - 9 || y > MAP - 9) s = DEEP;
    } else {
      s = DEEP; c = 0;
      if (d < hw) { s = ROAD; const u = al / 18, v = (lat + 90) / 18, fu = u % 1, fv = v % 1; c = 64 + ((Math.floor(u) + (Math.floor(v) & 1) * 3) & 31); if (fu < .11 || fv < .11) c = 2; if (d > hw - 4) c = rail[i] ? ((al / 8 | 0) & 1 ? 1 : 5) : 2; }
      if (rail[i] && d > hw - 2 && d < hw + 5) { s = WALL; c = d > hw + 3 ? 3 : (al / 8 | 0) & 1 ? 1 : 5; }
      else if (d >= hw && d < hw + 3) { c = 4; }
    }
    if (d < hw - 6) {
      const st = al % len; if (st < 15) c = ((st / 5 | 0) + ((lat + 100) / 5 | 0)) & 1 ? (T.theme === 'beach' ? 18 : T.theme === 'space' ? 1 : 7) : T.theme === 'grass' ? 11 : T.theme === 'space' ? 3 : 20;
      for (const p of pads) if (al > p[0] && al < p[0] + 30 && Math.abs(lat - p[1]) < 13) { s = BOOST; c = PAD + ((al - Math.abs(lat - p[1]) + 60) / 5 & 3); if (Math.abs(lat - p[1]) > 11) c = T.theme === 'space' ? 3 : T.theme === 'beach' ? 20 : 11; }
      for (const p of ramps) if (al > p && al < p + 16) { s = RAMP; c = 48 + ((lat + al + 200) / 7 & 1); }
      for (let k = 0; k < 8; k++) { const ga = len - 26 - k * 17, gl = k & 1 ? 15 : -15; if (st > ga - 9 && st < ga + 9 && Math.abs(lat - gl) < 8 && (st > ga + 7 || (Math.abs(lat - gl) > 6 && st > ga))) c = T.theme === 'beach' ? 18 : T.theme === 'space' ? 1 : 7; }
    }
    map[o] = c; surf[o] = s;
  }
  // things that stand up
  const A = makeArt(), props = T.props = [], put = (type, x, y, img, sc, r) => props.push({ type, x, y, img, sc, r }), on = (f, lat) => { const i = at(f); return [X[i] - TY[i] * lat, Y[i] + TX[i] * lat]; };
  for (let k = 0, m = 0; k < 900 && m < th.n; k++) { const x = 30 + hash(k, 5) * 964, y = 30 + hash(k, 9) * 964, o = (y | 0) * MAP + (x | 0), d = Math.sqrt(dist[o]); if (surf[o] !== ROUGH || d < hw + 15) continue; if (props.some(p => Math.hypot(p.x - x, p.y - y) < (T.theme === 'beach' ? 34 : 44))) continue; const t = th.props[m % th.props.length]; put(t, x, y, A[t], t === 'tree' || t === 'palm' ? 1.7 : 1.2, t === 'crab' ? 0 : 8); m++; }
  [.13, .3, .46, .66, .83].forEach((f, k) => { const i = at(f), side = K[i] > 0 ? -1 : 1, [x, y] = on(f, side * (hw + 24)); if (T.theme === 'space') return; if (surf[(y | 0) * MAP + (x | 0)] !== DEEP) put('board', x, y, A.boards[(k + (T.theme === 'beach' ? 3 : 0)) % 7], 1.6, 9); });
  if (T.theme === 'space') { for (let k = 0; k < 26; k++) { const [x, y] = on(k / 26, k & 1 ? hw + 34 : -hw - 34); if (dist[(y | 0) * MAP + (x | 0)] < (hw + 20) ** 2) continue; put('float', x, y, k % 3 ? A.star : A.rack, 1.2, 0); } const [x, y] = on(.4, hw + 30); put('board', x, y, A.boards[5], 1.6, 0); const q = on(.88, -hw - 30); put('board', q[0], q[1], A.boards[3], 1.6, 0); }
  put('gantry', X[1], Y[1], A.gantry, 2.0, 0);
  T.boxes = []; for (const f of T.items) for (const l of [-24, -8, 8, 24]) { const [x, y] = on(f, l); T.boxes.push([x, y]); }
  T.tokens = []; for (const [f, l] of T.coins) for (let k = 0; k < 5; k++) { const [x, y] = on((f + k * 3.4 * DS / len) % 1, l + (k - 2) * 1.5); T.tokens.push([x, y]); }
  if (T.theme === 'grass') { T.secret = [430, 470]; T.boxes.push([430, 470]); for (let k = 0; k < 8; k++) T.tokens.push([430 + Math.cos(k * TAU / 8) * 22, 470 + Math.sin(k * TAU / 8) * 22]); for (let i = props.length; i--;) if (Math.hypot(props[i].x - 430, props[i].y - 470) < 60) props.splice(i, 1); }
  T.mini = miniMap(T, 68); T.pal = new Uint32Array(256); th.pal.forEach((h, i) => { T.pal[i] = u32(h); }); T.pal[48] = u32('#ffcb4d'); T.pal[49] = u32('#26222a'); if (T.theme === 'space') T.pal[0] = 0;
  return T;
}
function miniMap(T, sz) { const [c, g] = G.canvas(sz, sz), s = sz / MAP, ds = (col, r) => { for (let i = 0; i < T.N; i += 2) G.disc(g, T.X[i] * s, T.Y[i] * s, r, col); }; ds('#120e18', 3); ds(T.theme === 'beach' ? '#f0d79a' : T.theme === 'space' ? '#ffcb4d' : '#d9dbe2', 1.6); G.line(g, T.X[0] * s - T.TY[0] * 3, T.Y[0] * s + T.TX[0] * 3, T.X[0] * s + T.TY[0] * 3, T.Y[0] * s - T.TX[0] * 3, '#e0342f'); return c; }
const PADC = ['#fff6b0', '#ffcb4d', '#ff8a2b', '#e0442f'].map(u32), GRAD = [];
{ const stops = ['#D97757', '#F0A184', '#FFCB4D', '#e8f07a', '#4FB34A', '#1FA99A', '#5FB6FF', '#3157D5', '#1b2a6b', '#1FA99A', '#FFCB4D', '#E0342F']; for (let i = 0; i < 32; i++) { const p = i / 32 * stops.length, a = stops[p | 0], b = stops[((p | 0) + 1) % stops.length], f = p % 1, m = [1, 3, 5].map(k => Math.round(lerp(parseInt(a.substr(k, 2), 16), parseInt(b.substr(k, 2), 16), f)).toString(16).padStart(2, '0')).join(''); GRAD.push(u32('#' + m)); } }
const SEA = ['#8fe3ee', '#63cfe2', '#3fb8d8', '#63cfe2'].map(u32), DEEPC = ['#1f86c4', '#2a93cf', '#38a3da', '#2a93cf'].map(u32);
function cyclePal(T, t) { const p = T.pal; for (let i = 0; i < 4; i++) p[PAD + i] = PADC[(i + (t >> 2)) & 3]; if (T.theme === 'beach') for (let i = 0; i < 4; i++) { p[4 + i] = SEA[(i + (t >> 3)) & 3]; p[8 + i] = DEEPC[(i + (t >> 4)) & 3]; } if (T.theme === 'space') for (let i = 0; i < 32; i++) p[64 + i] = GRAD[(i + (t >> 2)) & 31]; }

/* skies: two wrapping strips per theme */
const skyCache = {};
function sky(theme) {
  if (skyCache[theme]) return skyCache[theme]; const W = 1024, H = 72, [a, g] = G.canvas(W, theme === 'space' ? 224 : H), [b, q] = G.canvas(W, 40);
  if (theme === 'space') {
    G.bands(g, 0, 0, W, 224, ['#05060f', '#080b1c', '#0b112a', '#0e1838', '#0b112a', '#080b1c', '#05060f']); for (let i = 0; i < 700; i++) { const x = hash(i, 1) * W, y = hash(i, 2) * 224, k = hash(i, 3); G.rect(g, x, y, k > .95 ? 2 : 1, k > .95 ? 2 : 1, k > .8 ? '#fff' : k > .5 ? '#9fb4e6' : '#52639c'); }
    for (let i = 0; i < 2600; i++) { const x = hash(i, 11) * W, y = 34 + Math.sin(x * TAU / W * 2) * 16 + (hash(i, 12) + hash(i, 13) - 1) * 26; G.rect(g, x, y, 1, 1, ['#1f4a6b', '#7a3f35', '#2f6f7d', '#3f5a9c'][i & 3]); }
    const planet = (x, y, r, c, ring) => { for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (xx * xx + yy * yy <= r * r) { const l = (-xx - yy) / r * .5 + Math.sin(yy * .6 + xx * .1) * .12 + ((xx + yy) & 1) * .08; G.rect(g, x + xx, y + yy, 1, 1, G.shade(c, clamp(l, -.75, .4))); } if (ring) for (let i = 0; i < 400; i++) { const t = i / 400 * TAU, X = Math.cos(t) * r * 1.8, Y = Math.sin(t) * r * .4; if (Y > 0 || Math.abs(X) > r) G.rect(g, x + X, y + Y + X * .2, 1, 1, i % 3 ? '#ffe1a0' : '#c9915a'); } };
    planet(170, 34, 17, '#D97757', true); planet(620, 24, 10, '#4aa7c9'); planet(860, 38, 22, '#caa24a'); G.text(g, 'HELLO', 500, 12, { small: true, color: '#31406f' });
  } else {
    G.bands(g, 0, 0, W, H, theme === 'beach' ? ['#2a8fe0', '#46a6ec', '#6cbdf2', '#97d3f5', '#c4e8f4', '#f4efd2'] : ['#3f8df0', '#5aa2f5', '#7cb9f8', '#a2d0fa', '#cbe6fb', '#eef6f4']);
    for (let i = 0; i < 13; i++) { const x = (i * 79 + hash(i, 3) * 30) % W, y = 8 + hash(i, 4) * 26, r = 6 + hash(i, 5) * 6; for (const k of [0, W]) for (const [dx, dy, s, c] of [[0, 2, 1, '#cfe3f4'], [r * 1.2, 4, .8, '#cfe3f4'], [-r * 1.2, 4, .75, '#cfe3f4'], [0, 0, 1, '#fff'], [r * 1.2, 2, .8, '#fff'], [-r * 1.2, 2, .75, '#fff']]) G.disc(g, x + dx - (x > W - 40 ? k : 0), y + dy, r * s, c); }
    if (theme === 'beach') { G.disc(g, 300, 22, 11, '#fff6c0'); G.disc(g, 300, 22, 9, '#ffe14a'); }
    for (let x = 0; x < W; x++) {
      const w = x / W * TAU;
      if (theme === 'grass') { const h1 = 17 + Math.sin(w * 5) * 6 + Math.sin(w * 11 + 1) * 4; G.rect(q, x, 40 - h1, 1, h1, '#6fae8f'); if ((x + (h1 | 0)) & 1) G.rect(q, x, 40 - h1, 1, 2, '#9fd0ab'); const h2 = 9 + Math.sin(w * 9 + 2) * 4 + Math.sin(w * 23) * 2; G.rect(q, x, 40 - h2, 1, h2, '#3f8f52'); G.rect(q, x, 40 - h2, 1, 1, '#7ccb6a'); if (x % 6 < 3) G.rect(q, x, 38 - h2, 1, 3, '#2f7a45'); }
      else { G.rect(q, x, 31, 1, 9, '#2f93cf'); if (hash(x, 5) > .7) G.rect(q, x, 32 + hash(x, 6) * 8, 3, 1, '#bfe9f5'); const isl = Math.max(0, Math.sin(w * 3 + 1) * 15 - 6 + Math.sin(w * 31) * 1.5); if (isl > 0) { G.rect(q, x, 32 - isl, 1, isl, '#3f8f6d'); G.rect(q, x, 32 - isl, 1, 2, '#78c48a'); G.rect(q, x, 31, 1, 1, '#f0d79a'); } }
    }
    if (theme === 'grass') for (const [x, h] of [[120, 24], [134, 32], [150, 20], [640, 28], [658, 22]]) { G.rect(q, x, 40 - h, 11, h, '#c9d3e6'); G.rect(q, x, 40 - h, 3, h, '#eef3fb'); for (let y = 42 - h; y < 34; y += 4) G.rect(q, x + 4, y, 5, 1, '#7f93bd'); }
  }
  return skyCache[theme] = { far: a, near: b };
}

/* ---------------------------------------------------------------- music. All home-made. */
const R = (s, n) => Array(n).fill(s).join(' ');
const CH = { C: 'E4+G4+C5', Am: 'E4+A4+C5', F: 'F4+A4+C5', G: 'D4+G4+B4', Dm: 'F4+A4+D5', Em: 'E4+G4+B4', D: 'D4+F#4+A4', Bm: 'D4+F#4+B4', E: 'E4+G#4+B4', A: 'E4+A4+C#5', Bb: 'D4+F4+Bb4', Eb: 'Eb4+G4+Bb4', Gm: 'D4+G4+Bb4', Cm: 'Eb4+G4+C5', Ab: 'Eb4+Ab4+C5' };
const ska = l => l.split(' ').map(c => R('-:2 ' + CH[c] + ':2', 4)).join(' | ');
const ROOT = { C: ['C3', 'G3', 'E3'], Am: ['A2', 'E3', 'C3'], F: ['F2', 'C3', 'A2'], G: ['G2', 'D3', 'B2'], Dm: ['D3', 'A3', 'F3'], Em: ['E3', 'B3', 'G3'], D: ['D3', 'A3', 'F#3'], Bm: ['B2', 'F#3', 'D3'], E: ['E3', 'B3', 'G#3'], A: ['A2', 'E3', 'C#3'], Bb: ['Bb2', 'F3', 'D3'], Eb: ['Eb3', 'Bb3', 'G3'], Gm: ['G2', 'D3', 'Bb2'], Cm: ['C3', 'G3', 'Eb3'], Ab: ['Ab2', 'Eb3', 'C3'] };
const walkB = l => l.split(' ').map(c => { const [r, f, t] = ROOT[c]; return `${r}:3 ${r}:1 ${f}:4 ${r}:3 ${t}:1 ${f}:4`; }).join(' | ');
const drive = l => l.split(' ').map(c => { const [r, f] = ROOT[c], up = r.replace(/\d/, d => +d + 1); return `${r}:2 ${r} ${up} ${r} ${r} ${f} ${up} ${f}`; }).join(' | ');
const SONGS = {
  title: { bpm: 152, ch: [
    { wave: 'pulse25', vol: .13, notes: 'E5:3 G5:3 C6:2 B5:2 G5:2 A5:4 | F5:3 A5:3 C6:2 B5:2 A5:2 G5:4 | E5:3 G5:3 C6:2 D6:2 C6:2 E6:4 | D6:3 C6:3 B5:2 G5:8 | A5:3 C6:3 A5:2 G5:2 E5:2 G5:4 | F5:3 E5:3 D5:2 F5:4 A5:4 | G5:2 -:2 G5:2 A5:2 B5:2 C6:2 D6:4 | C6:6 -:2 G5:2 E5:2 C5:4' },
    { wave: 'square', vol: .055, notes: ska('C F C G Am Dm G C') }, { wave: 'tri', vol: .24, notes: walkB('C F C G Am Dm G C') }, { wave: 'drums', vol: .17, notes: R('kh:2 h sh h kh k sh ho', 7) + ' k:2 s s h k s sk s' }] },
  sunny: { bpm: 160, ch: [
    { wave: 'pulse25', vol: .12, notes: 'D5:2 G5 B5 D6 -:2 B5 G5:4 | E5:2 A5 C6 E6 -:2 D6 C6:4 | B5:3 C6:1 D6:4 G5:3 A5:1 B5:4 | A5:2 F#5 D5 E5 F#5:6 -:2 | D5:2 G5 B5 D6 -:2 G6 F#6:4 | E6:2 D6 C6 A5 -:2 C6 B5:4 | A5:3 B5:1 C6:2 B5 A5 G5 F#5 A5 | G5:6 -:2 G5:2 D5 G5:4 | C6:4 E6:2 C6 B5:4 G5:4 | A5:4 C6:2 A5 G5:4 D5:4 | E5:2 F#5 G5 A5 B5 C6 D6 E6 | D6:6 C6:2 A5:4 F#5:4' },
    { wave: 'pulse12', vol: .05, notes: ska('G Am G D G Am D G C G Am D') }, { wave: 'tri', vol: .24, notes: walkB('G Am G D G Am D G C G Am D') }, { wave: 'drums', vol: .17, notes: R('kh:2 h sh h kh kh sh h', 3) + ' k:2 h s h k s s s' }] },
  beach: { bpm: 132, ch: [
    { wave: 'tri', vol: .17, notes: 'C5:3 E5:3 G5:2 A5:3 G5:3 E5:2 | F5:3 A5:3 C6:2 A5:4 -:4 | G5:3 B5:3 D6:2 C6:3 B5:3 A5:2 | G5:8 E5:2 F5 G5:4 | C6:3 B5:3 A5:2 G5:3 A5:3 E5:2 | F5:2 E5 D5 F5 A5:4 G5:2 -:2 | E5:3 G5:3 C6:2 B5:3 A5:3 D5:2 | C5:6 -:2 G5:2 A5 B5 -:2 | E5:3 A5:3 C6:2 B5:3 A5:3 E5:2 | F5:3 A5:3 C6:2 A5:4 F5:4 | G5:3 E5:3 C5:2 E5:4 G5:4 | D5:3 G5:3 B5:2 A5:6 -:2 | F5:3 A5:3 D6:2 C6:3 A5:3 F5:2 | A5:3 G5:3 F5:2 C5:4 F5:4 | G5:2 A5 B5 D6 C6 B5 A5 F5 | G5:6 -:2 G5:2 F5 E5 D5' },
    { wave: 'pulse12', vol: .055, notes: 'E4+G4:3 G4+C5:3 E4+G4:2 -:2 G4+C5:2 -:2 E4+G4:2 | F4+A4:3 A4+C5:3 F4+A4:2 -:2 A4+C5:2 -:2 F4+A4:2 | D4+G4:3 G4+B4:3 D4+G4:2 -:2 G4+B4:2 -:2 D4+G4:2 | E4+G4:3 G4+C5:3 E4+G4:2 -:2 G4+C5:2 -:2 E4+G4:2 | E4+A4:3 E4+B4:3 E4+A4:2 -:2 E4+C5:2 -:2 E4+A4:2 | F4+A4:3 A4+D5:3 F4+A4:2 -:2 A4+D5:2 -:2 F4+A4:2 | E4+G4:3 G4+C5:3 E4+G4:2 -:2 D4+G4:2 -:2 D4+G4:2 | E4+G4:3 G4+C5:3 E4+G4:2 -:2 D4+G4:2 -:2 D4+G4:2 | E4+A4:3 A4+C5:3 E4+A4:2 -:2 A4+C5:2 -:2 E4+A4:2 | F4+A4:3 A4+C5:3 F4+A4:2 -:2 A4+C5:2 -:2 F4+A4:2 | E4+G4:3 G4+C5:3 E4+G4:2 -:2 G4+C5:2 -:2 E4+G4:2 | D4+G4:3 G4+B4:3 D4+G4:2 -:2 G4+B4:2 -:2 D4+G4:2 | F4+A4:3 A4+D5:3 F4+A4:2 -:2 A4+D5:2 -:2 F4+A4:2 | F4+A4:3 A4+C5:3 F4+A4:2 -:2 A4+C5:2 -:2 F4+A4:2 | D4+G4:3 G4+B4:3 D4+G4:2 -:2 G4+B4:2 -:2 D4+G4:2 | D4+G4:3 G4+B4:3 D4+G4:2 -:2 G4+B4:2 -:2 D4+G4:2' },
    { wave: 'tri', vol: .22, notes: 'C3:3 G2:3 C3:2 E3:4 G3:4 | F2:3 C3:3 F3:2 A2:4 C3:4 | G2:3 D3:3 G3:2 B2:4 D3:4 | C3:3 G2:3 C3:2 G2:4 C3:4 | A2:3 E3:3 A3:2 G2:4 C3:4 | D3:3 A2:3 D3:2 F3:4 A2:4 | C3:3 G2:3 E3:2 G2:4 B2:4 | C3:3 G2:3 C3:2 G2:4 G2:4 | A2:3 E3:3 A3:2 E3:4 C3:4 | F2:3 C3:3 F3:2 C3:4 A2:4 | C3:3 G2:3 C3:2 E3:4 G2:4 | G2:3 D3:3 G3:2 D3:4 B2:4 | D3:3 A2:3 D3:2 A2:4 F2:4 | F2:3 C3:3 F3:2 C3:4 A2:4 | G2:3 D3:3 G3:2 D3:4 B2:4 | G2:3 D3:3 G3:2 B2:4 D3:4' }, { wave: 'drums', vol: .15, notes: 'kh:2 h:1 h sh:2 h t:2 h kh:1 h st:2' }] },
  space: { bpm: 168, ch: [
    { wave: 'pulse25', vol: .12, vib: .006, notes: 'G5:6 F5:2 Eb5:4 Bb5:4 | Ab5:6 G5:2 F5:4 C6:4 | Bb5:4 G5:2 Bb5 D6:6 Eb6:2 | C6:4 Bb5:4 F5:8 | G5:6 F5:2 Eb5:4 Bb5:4 | C6:6 Bb5:2 Ab5:4 Eb6:4 | D6:4 Bb5:2 D6 F6:6 Eb6:2 | Eb6:12 -:4 | C6:6 Bb5:2 Ab5:4 Eb5:4 | D6:6 C6:2 Bb5:4 F5:4 | Bb5:6 Ab5:2 G5:4 D5:4 | Eb5:4 G5:4 C6:8 | Ab5:4 C6:4 Eb6:4 C6:4 | D6:4 F6:4 D6:4 Bb5:4 | G6:6 F6:2 Eb6:4 Bb5:4 | F5:4 Ab5:4 Bb5:4 D6:4' },
    { wave: 'pulse12', vol: .06, notes: ['Eb4 G4 Bb4 G4', 'F4 Ab4 C5 Ab4', 'G4 Bb4 D5 Bb4', 'F4 Bb4 D5 Bb4', 'Eb4 G4 Bb4 G4', 'Eb4 Ab4 C5 Ab4', 'F4 Bb4 D5 Bb4', 'G4 Bb4 Eb5 Bb4', 'Eb4 Ab4 C5 Ab4', 'F4 Bb4 D5 Bb4', 'G4 Bb4 D5 Bb4', 'Eb4 G4 C5 G4', 'Eb4 Ab4 C5 Ab4', 'F4 Bb4 D5 Bb4', 'Eb4 G4 Bb4 G4', 'F4 Bb4 D5 Bb4'].map((b, i) => R(b.replace(' ', ':2 ').replace(/$/, ''), 2)).join(' | ') },
    { wave: 'tri', vol: .24, notes: drive('Eb Ab Gm Bb Eb Ab Bb Eb Ab Bb Gm Cm Ab Bb Eb Bb') }, { wave: 'drums', vol: .17, notes: R('kh:2 h sh h k k sh h', 3) + ' kh:2 h s k s s s s' }] },
  think: { bpm: 190, ch: [{ wave: 'pulse25', vol: .13, notes: 'C5:2 E5 C6:4 G5:2 C6 E6:4 | Eb5:2 G5 Eb6:4 Bb5:2 Eb6 G6:4 | F6:4 C6:2 A5 F5 A5 C6 F6 | D6:3 B5:3 G5:2 B5 D6 G6:4' }, { wave: 'tri', vol: .25, notes: drive('C Eb F G') }, { wave: 'drums', vol: .16, notes: 'k:2 h s h' }] },
  menu: { bpm: 118, ch: [{ wave: 'pulse12', vol: .15, notes: 'G4:2 C5 E5 -:2 D5 C5:4 -:2 | A4:2 C5 F5 -:2 E5 C5:4 -:2 | G4:2 B4 D5 -:2 F5 E5:4 D5:2 | C5:4 -:4 G4:2 A4 B4 - | C5:2 E5 A5 -:2 G5 E5:4 -:2 | F5:2 A5 G5 -:2 F5 C5:4 -:2 | D5:2 F5 A5 -:2 G5 F5:4 E5:2 | D5:4 B4:4 G4:2 A4 B4 D5' }, { wave: 'tri', vol: .24, notes: walkB('C F G C Am F Dm G') }, { wave: 'drums', vol: .13, notes: 'k:2 h s h k k s h' }] },
  results: { bpm: 126, ch: [{ wave: 'pulse25', vol: .12, notes: 'G5:2 E5 C5 E5 A5:4 G5 | F5:2 A5 C6 A5 G5:4 E5 | D5:2 F5 A5 F5 G5:4 B5 | C6:4 G5 E5 C5 | A5:2 C6 E6 C6 B5:4 A5 | G5:2 B5 G5 E5 D5:4 E5 | F5:2 A5 C6 A5 G5:4 F5 | D5:2 G5 B5 D6 B5:4 G5' }, { wave: 'tri', vol: .24, notes: walkB('C F G C Am Em F G') }, { wave: 'drums', vol: .14, notes: 'kh:2 h sh h' }] },
  podium: { bpm: 112, ch: [{ wave: 'pulse25', vol: .13, notes: 'G4:3 G4:1 C5:4 C5:3 D5:1 E5:4 | F5:3 E5:1 F5:4 A5:4 G5:4 | E5:3 F5:1 G5:4 C6:6 B5:2 | A5:4 B5:4 C6:8 | E5:3 E5:1 A5:4 A5:3 B5:1 C6:4 | B5:3 A5:1 G5:4 E5:8 | F5:3 G5:1 A5:4 D6:6 C6:2 | B5:4 A5:4 G5:8' }, { wave: 'square', vol: .05, notes: 'E4+G4:8 E4+G4 | F4+A4 F4+C5 | G4+C5 E4+G4 | F4+A4:4 D4+G4 E4+G4:8 | E4+A4:8 A4+C5 | G4+B4 E4+G4 | F4+A4 F4+A4 | D4+G4 D4+G4' }, { wave: 'tri', vol: .26, notes: 'C3:4 G2 C3 G2 | F2 C3 F2 C3 | C3 G2 A2 E3 | F2 G2 C3 C3 | A2 E3 A2 C3 | E3 B2 E3 B2 | D3 A2 F2 A2 | G2 D3 G2 B2' }, { wave: 'drums', vol: .15, notes: 'kc:4 s:3 s:1 k:4 s:2 s' }] },
  over: { bpm: 90, ch: [{ wave: 'tri', vol: .22, notes: 'G4:4 E4 F4 D4 | E4 C4 D4:2 B3 C4:4' }, { wave: 'pulse12', vol: .07, notes: 'C4+E4:8 G3+B3 | A3+C4 G3+B3:4 E3+C4' }] }
};
const fast = {}; const faster = k => fast[k] || (fast[k] = { ...SONGS[k], bpm: SONGS[k].bpm * 1.18 });
const VERBS = ['Clauding', 'Percolating tyres', 'Reticulating laps', 'Vibing', 'Warming the slicks', 'Compacting traffic', 'Untangling kerbs', 'Noodling on apexes'];

SS.register({
  id: 'kart', title: 'Super Clawd Kart', homage: 'Super Mario Kart', year: 1992, genre: 'Racing',
  plastic: '#7f8296', blurb: 'EIGHT racers! ONE cup! MODE 7-ish! Slide, hop and rate-limit your best friends!',
  controls: [['left/right', 'Steer'], ['b', 'Gas (hold it)'], ['a', 'Hop. Hold in a corner to slide'], ['y', 'Use item'], ['down', 'Brake / reverse'], ['select', 'Map / rear-view mirror'], ['l/r', 'Hop, for purists'], ['x', 'Item, for left thumbs']],
  cheats: [{ id: 'vibe', code: 'l r l r select', name: '150cc Vibe Mode' }, { id: 'bighead', code: 'select l select r', name: 'Large Language Heads' }],
  label(g, w, h) {
    G.bands(g, 0, 0, w, 92, ['#1f6fd8', '#3f8df0', '#66aef6', '#97cdfa', '#d3ecfb']); G.rect(g, 0, 84, w, h, '#4fae42');
    for (let y = 84; y < h; y++) { const k = (y - 80) / 112, hw = 12 + k * 170, cx = 128 + Math.sin(k * 2.2) * 26 - 14, st = Math.floor(9 / (k + .06)) & 1; if (st) G.rect(g, 0, y, w, 1, '#5cbf4a'); G.rect(g, cx - hw - 6 - k * 14, y, (hw + 6 + k * 14) * 2, 1, st ? '#fff' : '#d63a32'); G.rect(g, cx - hw, y, hw * 2, 1, st ? '#8d8f98' : '#858791'); }
    for (const [x, s] of [[22, 1], [58, .7], [212, .8], [244, 1.1]]) G.blit(g, makeArt().tree, x, 96, { ax: .5, ay: 1, scale: s });
    G.blit(g, kartSprite(5, 2.6), 62, 126, { ax: .5, ay: .83, scale: 1 }); G.blit(g, kartSprite(3, 3.6), 196, 130, { ax: .5, ay: .83, scale: 1 });
    G.blit(g, cast(model(DRIVERS[0]), 2.75, 4.9, 130, 118, 100, .3), 122, 178, { ax: .5, ay: .85 }); G.blit(g, makeArt().review, 218, 152, { ax: .5, ay: .5, scale: 1 }); G.blit(g, makeArt().peel, 30, 172, { ax: .5, ay: .5, scale: 1.5 });
    const a = big('SUPER', 2, ['#fff', '#ffe48f'], '#1b2a6b', 1), b = big('CLAWD', 4, ['#fff3b0', '#ffcb4d', '#ff8a2b', '#e0342f'], '#26123a', 3), c = big('KART', 4, ['#fff', '#cbe6fb', '#5fb6ff', '#3157D5'], '#26123a', 3);
    g.save(); g.transform(1, -.05, 0, 1, 0, 8); g.drawImage(b, 10, 16); g.drawImage(c, 146, 16); g.drawImage(a, 12, 0); g.restore(); G.rect(g, 0, h - 11, w, 11, '#1b2a6b'); G.text(g, 'MODE 7-ISH  *  1 PLAYER  *  0 PURPLE', w / 2, h - 8, { align: 'center', small: true, color: '#ffe48f' });
  },
  create(api) {
    const A = makeArt(), VH = 146, FOC = 200, CAMD = 42, CAMH = 15.2, HOR = 38;
    const [fc, fg] = G.canvas(256, 224), fim = fg.createImageData(256, 224), fpx = new Uint32Array(fim.data.buffer);
    let mode = 'title', t = 0, cls = api.save.get('cls', 0), auto = api.save.get('auto', api.input.touch), pick = 0, row = 0, unlocked = api.save.get('vibe', false), gold = false, bighead = false, bootleg = 0;
    let R0 = null, cup = null, next = null, fade = 0, msg = null, mirror = false, idle = 0, joke = '', newBest = false, confetti = [], sel = 0;
    const snd = { hop: () => api.tone({ wave: 'pulse25', f: 300, f2: 520, d: .09, v: .13 }), skid: () => api.tone({ wave: 'noise', f: 9000, f2: 6500, d: .08, v: .06 }), spin: () => api.tone({ wave: 'pulse12', f: 900, f2: 160, d: .5, v: .2, vib: .1 }), boost: () => { api.tone({ wave: 'noise', f: 1500, f2: 9000, d: .35, v: .22 }); api.tone({ wave: 'saw', f: 180, f2: 720, d: .3, v: .12 }); }, roll: () => api.tone({ wave: 'square', f: 700 + Math.random() * 500, d: .03, v: .07 }), bump: () => { api.tone({ wave: 'tri', f: 170, f2: 80, d: .1, v: .3 }); }, tick: () => api.tone({ wave: 'square', f: 523, d: .22, v: .2, hold: .7 }), go: () => api.tone({ wave: 'square', f: 1047, d: .6, v: .2, hold: .7 }) };
    const go = (m, f = true) => { if (f) { if (next) return; next = m; fade = 1; } else enter(m); };
    const say = (s, time = 80, col = '#fff') => { msg = { s, t: time, T: time, col }; };

    /* ------------------------------------------------ race setup */
    function newRace(ti, demo) {
      const T = buildTrack(TRACKS[ti]), order = demo ? [0, 1, 2, 3, 4, 5, 6, 7] : cup.grid; sky(T.theme);
      const me = demo ? -1 : pick, karts = order.map((d, slot) => {
        const i = (T.N - Math.round((26 + slot * 17) / DS)), lat = slot & 1 ? 15 : -15, a = Math.atan2(T.TY[i], T.TX[i]);
        return { d, D: DRIVERS[d], x: T.X[i] - T.TY[i] * lat, y: T.Y[i] + T.TX[i] * lat, m: a, vd: a, off: 0, v: 0, st: 0, z: 0, vz: 0, i, lap: 0, tok: 0, drift: 0, dt: 0, boost: 0, spin: 0, small: 0, star: 0, safe: 0, bx: 0, by: 0, fall: 0, resc: 0, item: null, roll: 0, use: 0, me: d === me, ai: d !== me, lane: (slot - 3.5) * 5, laneT: 0, skill: 1 - slot * .006, fin: 0, rank: slot + 1, surf: 0, stall: 0, bub: null, hopHeld: false };
      });
      if (!demo) { const riv = [...karts].filter(k => k.ai).sort((a, b) => (cup.pts[b.d] - cup.pts[a.d]) || a.d - b.d); riv.forEach((k, n) => { k.skill = 1.005 - n * CLASSES[cls].gap; }); }
      R0 = { T, ti, karts, me: karts.find(k => k.me) || karts[0], boxes: T.boxes.map(b => ({ x: b[0], y: b[1], off: 0 })), toks: T.tokens.map(b => ({ x: b[0], y: b[1], off: 0 })), shots: [], peels: [], parts: [], t: 0, ph: demo ? 'go' : 'intro', c: 0, orbit: demo ? 0 : Math.PI, cam: null, camA: 0, shake: 0, flash: 0, gasT: -1, fins: 0, time: 0, laps: [], demo, done: 0, cloud: null };
      R0.camA = R0.me.m; if (demo) for (const k of karts) { k.v = 1.6; k.lap = 1; }
      setCam();
    }
    function setCam() {
      const k = R0.me, o = R0.orbit, tgt = k.m + k.off * .35; R0.camA += wrapA(tgt - R0.camA) * .22; const a = R0.camA + o, h = CAMH + (R0.ph === 'intro' ? 26 * (1 - Math.min(1, R0.c / 90)) ** 2 : 0) + (R0.ph === 'intro' ? 0 : 0);
      const back = CAMD + (k.boost > 0 ? 5 : 0); R0.back = R0.back ? lerp(R0.back, back, .1) : back; R0.cam = { x: k.x - Math.cos(a) * R0.back, y: k.y - Math.sin(a) * R0.back, a, h: h + k.z * .25 };
    }
    const clsMax = () => CLASSES[cls].max;
    const surfAt = (T, x, y) => x < 0 || y < 0 || x >= MAP || y >= MAP ? (T.theme === 'grass' ? WALL : DEEP) : T.surf[(y | 0) * MAP + (x | 0)];
    const part = (x, y, z, col, o = {}) => { const P = R0.parts; if (P.length > 90) P.shift(); P.push({ x, y, z, vx: api.rand(-.3, .3), vy: api.rand(-.3, .3), vz: api.rand(.2, .8), life: 18, s: 2, col, ...o }); };

    /* ------------------------------------------------ one kart, one tick */
    function stepKart(k, gas, brake, steer, hop, hopP) {
      const T = R0.T, D = k.D; k.t = (k.t | 0) + 1;
      if (k.boost > 0) k.boost--; if (k.small > 0) k.small--; if (k.star > 0) { k.star--; if (k.me && !k.star && R0.ph === 'go') playSong(); } if (k.safe > 0) k.safe--; if (k.stall > 0) { k.stall--; gas = false; if (k.t % 3 === 0) part(k.x, k.y, 2, '#ddd'); }
      if (k.bub && --k.bub.t <= 0) k.bub = null;
      if (k.resc > 0) { // carried back by the cloud
        k.resc--; const i = k.i; k.x = lerp(k.x, T.X[i], .2); k.y = lerp(k.y, T.Y[i], .2); k.m = k.vd = Math.atan2(T.TY[i], T.TX[i]); k.z = Math.max(0, k.resc - 12) * .24; k.v = 0; k.off = 0; k.vz = 0; if (!k.resc) k.safe = 60; return;
      }
      if (k.fall > 0) { k.fall--; k.z -= 1.1; k.v *= .96; k.x += Math.cos(k.vd) * k.v; k.y += Math.sin(k.vd) * k.v; if (!k.fall) { k.resc = 46; if (k.me) { say('COMPACTING CONVERSATION...', 60, '#bfe9ff'); k.tok = Math.max(0, k.tok - 2); } k.i = safeSpot(k.i); } return; }
      const sf = k.z > .4 ? -1 : surfAt(T, k.x, k.y); k.surf = sf; const inv = k.star > 0;
      let max = clsMax() * D.top * (1 + Math.min(10, k.tok) * .008) * (k.rub || 1), acc = .034 * D.acc;
      if (k.small) max *= .68; if (inv) { max *= 1.16; acc *= 1.6; }
      const rough = sf === ROUGH || (sf === WET && T.theme === 'beach'); if (rough && !inv && k.boost <= 0) max *= sf === WET ? .62 : cls ? .5 : .6;
      if (k.boost > 0) { max *= 1.42; acc = .16; }
      if (k.spin > 0) { k.spin--; k.v *= .955; gas = false; steer = 0; k.drift = 0; }
      if (gas && !brake) { if (k.v < max) k.v = Math.min(max, k.v + acc * (1.12 - k.v / max)); else k.v = Math.max(max, k.v - .05); } else if (brake) k.v = Math.max(k.v > .02 ? 0 : -.55, k.v - .055); else k.v *= .985;
      if (k.v > max) k.v -= rough ? .07 : .03;
      // steering, hop and power slide
      k.st += (steer - k.st) * (k.ai ? .2 : .3); const grip = sf === WET && T.theme === 'grass' ? .05 : T.theme === 'space' ? .2 : .26, sp = Math.min(1, Math.abs(k.v) / 1.1) * (k.v < 0 ? -1 : 1);
      if (hopP) k.hb = 8; else if (k.hb > 0) k.hb--; // a hop pressed just before landing still counts
      if (k.hb > 0 && k.z <= 0 && k.spin <= 0 && k.v > .6 && !k.drift) { k.hb = 0; k.vz = 1.25; k.z = .1; if (k.me) snd.hop(); }
      if (k.z > 0 || k.vz > 0) { k.z += k.vz; k.vz -= .13; if (k.z <= 0) { k.z = 0; k.vz = 0; if (k.air > 14) { for (let i = 0; i < 6; i++) part(k.x, k.y, 1, T.theme === 'beach' ? '#f0d79a' : '#ccc'); if (k.me) snd.bump(); } k.air = 0; k.land = 16; } else { k.air = (k.air | 0) + 1; k.land = 0; } }
      if (k.land > 0) { k.land--; if (!hop) k.land = 0; else if (Math.abs(steer) > .3 && k.v > 1 && !k.drift && k.spin <= 0 && !rough) { k.drift = Math.sign(steer); k.dt = 0; k.land = 0; if (k.me) snd.skid(); } } // steer a moment late and the slide still catches
      if (k.drift) {
        if (!hop || k.v < .85 || (rough && k.boost <= 0)) { const lv = k.dt > 70 ? 2 : k.dt > 32 ? 1 : 0; if (lv && !rough) { k.boost = lv === 2 ? 48 : 26; if (k.me) snd.boost(); } k.drift = 0; }
        else { k.dt++; const into = steer * k.drift; k.m += k.drift * (.0245 + .0185 * Math.max(-.75, into)) * D.turn; k.off = lerp(k.off, k.drift * .55, .14); if (k.me && k.dt % 5 === 0) snd.skid(); }
      }
      if (!k.drift && k.spin <= 0) { k.m += k.st * .031 * D.turn * sp * (k.z > 0 ? .55 : 1) * (k.ai ? 1.35 : 1); k.off = lerp(k.off, k.st * .24, .2); if (Math.abs(k.st) > .7 && k.v > max * .93 && k.boost <= 0) k.v -= .012; }
      k.vd += wrapA(k.m - k.vd) * (k.z > 0 ? .06 : grip); k.x += Math.cos(k.vd) * k.v + k.bx; k.y += Math.sin(k.vd) * k.v + k.by; k.bx *= .84; k.by *= .84;
      // sparks and dust behind the rear wheels
      if (k.drift && k.z <= 0) { const c = k.dt > 70 ? ['#ffb03a', '#ff5a2a'] : k.dt > 32 ? ['#bfe9ff', '#5fb6ff'] : ['#ddd', '#aaa'], a = k.m + k.off, s = k.t & 1 ? 1 : -1; if (k.dt > 32 || k.t % 3 === 0) part(k.x - Math.cos(a) * 4 - Math.sin(a) * 4 * s, k.y - Math.sin(a) * 4 + Math.cos(a) * 4 * s, .5, c[k.t >> 1 & 1], { vz: k.dt > 32 ? 1 : .4, life: 13, s: k.dt > 32 ? 2.4 : 3 }); }
      if (rough && k.v > .7 && k.t % 4 === 0) part(k.x, k.y, .5, sf === WET ? '#dff8ff' : T.theme === 'beach' ? '#f0d79a' : k.t & 4 ? '#3f9638' : '#c99a63', { s: 3 }); if (k.boost > 0 && k.t & 1) part(k.x - Math.cos(k.m) * 6, k.y - Math.sin(k.m) * 6, 2, k.t & 2 ? '#ffcb4d' : '#ff6a2a', { vz: .1, life: 9, s: 4 });
      if (inv && k.t % 3 === 0) part(k.x, k.y, api.rand(1, 6), ['#fff3b0', '#ffcb4d', '#5fd873', '#5fb6ff'][k.t / 3 & 3], { life: 22 });
      // what is under the wheels
      if (sf === BOOST && k.boost < 20) { if (k.me && k.boost <= 0) snd.boost(); k.boost = 40; }
      if (sf === RAMP && k.z <= 0) { k.vz = 1.3 + Math.min(1, k.v * .42); k.z = .1; k.drift = 0; if (k.me) api.sfx('jump'); }
      if (sf === WET && T.theme === 'grass' && !inv && k.z <= 0 && k.v > 1.3 && !k.safe && !k.spin) { hurt(k, 30, 'COFFEE SPILL!'); }
      if (sf === WALL) { const i = k.i, nx = T.theme === 'grass' ? 512 - k.x : T.X[i] - k.x, ny = T.theme === 'grass' ? 512 - k.y : T.Y[i] - k.y, l = Math.hypot(nx, ny) || 1; k.x += nx / l * 3; k.y += ny / l * 3; k.bx += nx / l * .9; k.by += ny / l * .9; if (T.theme !== 'grass') k.m += clamp(wrapA(Math.atan2(T.TY[i], T.TX[i]) - k.m), -.12, .12); k.v *= .86; k.drift = 0; if (k.me) snd.bump(); }
      if (sf === DEEP && k.z <= .4) { if (inv && T.theme === 'beach' && k.star > 5) { k.v *= .98; } else { k.fall = 34; k.vz = 0; k.drift = 0; k.boost = 0; if (k.me) { if (T.theme === 'beach') { api.sfx('splash'); } else api.sfx('die'); } for (let i = 0; i < 8; i++) part(k.x, k.y, 1, T.theme === 'beach' ? '#fff' : '#ffcb4d', { vz: api.rand(1, 2.4), life: 26 }); } }
      // where are we on the lap? search nearby first, take real shortcuts into account when off the road
      let bi = k.i, bd = 1e9; const span = rough ? 50 : 14; for (let q = -span; q <= span; q++) { const i = (k.i + q + T.N) % T.N, d = (T.X[i] - k.x) ** 2 + (T.Y[i] - k.y) ** 2; if (d < bd) { bd = d; bi = i; } }
      if (k.me && bd > 5000) for (let i = 0; i < T.N; i += 3) { const d = (T.X[i] - k.x) ** 2 + (T.Y[i] - k.y) ** 2, f = (i - k.i + T.N) % T.N; if (d < bd && d < 1700 && f < T.N * .34) { bd = d; bi = i; } }
      const di = bi - k.i; k.i = bi; if (di < -T.N / 2) lapUp(k); else if (di > T.N / 2) k.lap--;
      k.prog = k.lap * T.N + k.i;
    }
    const safeSpot = i => { const T = R0.T; for (let q = 0; q < 60; q++) { const j = (i - q + T.N) % T.N; if (surfAt(T, T.X[j], T.Y[j]) === ROAD && !(T.ramps || []).some(f => { const d = (Math.round(f * T.N) - j + T.N) % T.N; return d < 12; })) return j; } return i; };
    function lapUp(k) {
      k.lap++; if (k.lap > (k.best || 0)) k.best = k.lap; else return;
      if (R0.demo) return;
      if (k.lap === 4 && !k.fin) { k.fin = ++R0.fins; k.time = R0.time; if (k.me) finish(); }
      else if (k.me && k.lap > 1) { R0.laps.push(R0.time); showCloud(k.lap === 3 ? 'FINAL' : 'LAP 2', 110); if (k.lap === 3) { [0, 1, 2, 3].forEach(i => api.tone({ wave: 'pulse25', f: 784 * 2 ** (i * 2 / 12), d: .09, v: .2, delay: i * .1 })); playSong(true); } else api.sfx('coin'); }
    }
    const playSong = () => !R0.demo && !R0.me.fin && api.music(R0.me.star > 0 ? SONGS.think : R0.me.lap >= 3 ? faster(R0.T.song) : SONGS[R0.T.song], { vol: .85 });
    const showCloud = (txt, time) => { R0.cloud = { txt, t: time, T: time }; };
    function hurt(k, n, why) { if (k.star > 0 || k.safe > 0 || k.spin > 0 || k.fall || k.resc) return false; k.spin = n; k.safe = n + 50; k.drift = 0; k.boost = 0; const lose = Math.min(k.tok, 3); k.tok -= lose; for (let i = 0; i < lose; i++) part(k.x, k.y, 4, C.gold, { vz: 2, vx: api.rand(-1, 1), vy: api.rand(-1, 1), life: 34, s: 4 }); if (k.me) { snd.spin(); R0.shake = 10; if (why) say(why, 70, '#ffb3a0'); } else if (!R0.demo && dist2(k, R0.me) < 9e4) api.tone({ wave: 'pulse12', f: 700, f2: 200, d: .3, v: .1 }); return true; }
    const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

    /* ------------------------------------------------ items */
    function giveItem(k) { if (k.item || k.roll) return; k.roll = k.me ? 70 : 40; }
    function rollItem(k) {
      const r = k.rank, w = r <= 1 ? { peel: 5, green: 4, turbo: 1 } : r <= 3 ? { peel: 3, green: 4, review: 3, turbo: 2 } : r <= 5 ? { green: 2, review: 4, turbo: 4, think: 1.4, peel: 1 } : { review: 3, turbo: 5, think: 3, limit: k.me ? 1.6 : .35 };
      let s = 0; for (const i in w) s += w[i]; let q = Math.random() * s; for (const i in w) if ((q -= w[i]) <= 0) return i; return 'turbo';
    }
    function useItem(k) {
      const it = k.item; if (!it || k.spin > 0 || k.fall || k.resc) return; k.item = null; if (k.me) R0.used = true; const a = k.m, cx = Math.cos(a), cy = Math.sin(a), near = !R0.demo && (k.me || dist2(k, R0.me) < 6e4);
      if (it === 'turbo') { k.boost = 62; if (near) snd.boost(); if (k.me) say('TURBO MODE', 40, C.gold); }
      if (it === 'peel') { R0.peels.push({ x: k.x - cx * 13, y: k.y - cy * 13, z: 6, own: k, t: 0 }); if (R0.peels.length > 14) R0.peels.shift(); if (near) api.sfx('bounce'); }
      if (it === 'green' || it === 'review') { let tgt = null; if (it === 'review') tgt = R0.karts.find(q => q.rank === k.rank - 1 && !q.fin) || null; R0.shots.push({ kind: it, x: k.x + cx * 12, y: k.y + cy * 12, vx: cx * 4.4, vy: cy * 4.4, own: k, tgt, i: k.i, t: 0 }); if (near) api.sfx('shoot'); if (tgt && tgt.me) say('INCOMING REVIEW!', 60, '#ff8478'); }
      if (it === 'think') { k.star = 420; if (k.me) { say('EXTENDED THINKING', 70, C.gold); playSong(); } else k.bub = { s: 'HMM...', t: 90 }; }
      if (it === 'limit') { if (!R0.demo) { R0.flash = 24; api.sfx('boom'); } say('429 RATE LIMITED!', 80, C.gold); for (const q of R0.karts) if (q !== k && !q.star && !q.fin && !q.fall) { q.small = 330; q.v *= .5; q.item = null; q.spin = 20; } }
    }
    function stepItems() {
      const T = R0.T;
      for (const b of R0.boxes) { if (b.off > 0) { b.off--; continue; } for (const k of R0.karts) if (k.z < 9 && !k.fall && !k.resc && dist2(k, b) < 95) { b.off = 260; giveItem(k); if (k.me) { api.sfx('blip'); for (let i = 0; i < 8; i++) part(b.x, b.y, 5, i & 1 ? '#fff' : C.gold, { vz: api.rand(.6, 1.6) }); if (T.secret && b.x === T.secret[0] && !R0.found) { R0.found = 1; api.sfx('secret'); say('VIBE-CODED SHORTCUT!', 90, '#5fd873'); k.item = 'think'; k.roll = 0; } } break; } }
      for (const b of R0.toks) { if (b.off > 0) { b.off--; continue; } for (const k of R0.karts) if (k.z < 6 && !k.fall && !k.resc && dist2(k, b) < 62) { b.off = 520; k.tok = Math.min(10, k.tok + 1); if (k.me) { api.sfx('coin'); R0.got = (R0.got | 0) + 1; } break; } }
      for (const p of R0.peels) { p.t++; if (p.z > 0) p.z = Math.max(0, p.z - .5); for (const k of R0.karts) if (!p.dead && k.z < 3 && dist2(k, p) < 58 && !(k === p.own && p.t < 40)) { p.dead = 1; hurt(k, 48, 'SLIPPED ON A PROMPT'); if (p.own.me && !k.me) say("YOU'RE ABSOLUTELY RIGHT!", 60, '#ffe48f'); } }
      R0.peels = R0.peels.filter(p => !p.dead);
      for (const s of R0.shots) {
        s.t++; if (s.kind === 'review') { let q = -1; for (let j = -4, bd = 1e9; j < 10; j++) { const i = (s.i + j + T.N) % T.N, d = (T.X[i] - s.x) ** 2 + (T.Y[i] - s.y) ** 2; if (d < bd) { bd = d; q = i; } } s.i = q; let tx = T.X[(q + 9) % T.N], ty = T.Y[(q + 9) % T.N]; if (s.tgt && dist2(s, s.tgt) < 9000) { tx = s.tgt.x; ty = s.tgt.y; } const a = Math.atan2(ty - s.y, tx - s.x), c = Math.atan2(s.vy, s.vx), na = c + clamp(wrapA(a - c), -.16, .16); s.vx = Math.cos(na) * 4; s.vy = Math.sin(na) * 4; if (s.tgt && s.tgt.me && s.t % 16 === 0) api.tone({ wave: 'square', f: 880, d: .05, v: .1 }); }
        s.x += s.vx; s.y += s.vy; const sf = surfAt(T, s.x, s.y); if (sf === WALL) { const i = s.i; if (s.kind === 'green') { if (T.theme === 'grass') { if (s.x < 16 || s.x > MAP - 16) s.vx *= -1; else s.vy *= -1; } else { let bi = 0, bd = 1e9; for (let j = 0; j < T.N; j += 2) { const d = (T.X[j] - s.x) ** 2 + (T.Y[j] - s.y) ** 2; if (d < bd) { bd = d; bi = j; } } const nx = T.X[bi] - s.x, ny = T.Y[bi] - s.y, l = Math.hypot(nx, ny) || 1, dt = (s.vx * nx + s.vy * ny) / l; if (dt < 0) { s.vx -= 2 * dt * nx / l; s.vy -= 2 * dt * ny / l; } } s.x += s.vx; s.y += s.vy; } } if ((sf === DEEP && s.kind === 'green') || s.t > (s.kind === 'green' ? 200 : 320)) s.dead = 1;
        for (const k of R0.karts) if (!s.dead && k.z < 6 && dist2(k, s) < 80 && !(k === s.own && s.t < 20)) { s.dead = 1; if (hurt(k, 52, s.kind === 'review' ? 'CHANGES REQUESTED!' : 'TOKENED!') && s.own.me && !k.me) { say(s.kind === 'review' ? 'CHANGES REQUESTED!' : 'NICE SHOT', 50, '#ffe48f'); k.bub = { s: api.pick(['OW!', 'HEY!', 'MY CACHE!', '%#!?']), t: 60 }; } }
        for (const p of R0.peels) if (!s.dead && dist2(p, s) < 60) { p.dead = s.dead = 1; }
        if (s.dead) for (let i = 0; i < 6; i++) part(s.x, s.y, 3, s.kind === 'review' ? '#ff8478' : '#5fd873', { vz: 1.2 });
      }
      R0.shots = R0.shots.filter(s => !s.dead);
    }

    /* ------------------------------------------------ rivals */
    function think(k) {
      const T = R0.T, me = R0.me; if (--k.laneT <= 0) { k.laneT = api.irand(70, 170); k.lane = api.rand(-22, 22); }
      const look = Math.round(13 + k.v * 4), i = (k.i + look) % T.N; let lane = k.lane;
      for (const p of R0.peels) { const q = dist2(k, p); if (q < 5200 && q > 100 && k.skill > .97) { const lat = T.TX[k.i] * (p.y - T.Y[k.i]) - T.TY[k.i] * (p.x - T.X[k.i]); if (Math.abs(lat - lane) < 12) lane = lat > 0 ? lat - 20 : lat + 20; } }
      const kk = T.K[(k.i + 8) % T.N]; if (Math.abs(kk) > .006) lane = lerp(lane, Math.sign(kk) * 12, .6);
      const tx = T.X[i] - T.TY[i] * lane, ty = T.Y[i] + T.TX[i] * lane, e = wrapA(Math.atan2(ty - k.y, tx - k.x) - k.m), steer = clamp(e * 3.2, -1, 1);
      if (!R0.demo && !k.me) { const gap = (k.prog || 0) - (me.prog || 0), c = CLASSES[cls]; k.rub = (c.ai - (cup.mercy * .025 + cup.mercy ** 2 * .012)) * k.skill * (gap > 240 ? (c.lead - cup.mercy * .05) * .95 : gap > 90 ? c.lead - cup.mercy * .03 : gap > 30 ? .5 + c.lead / 2 : gap < -130 ? c.chase : gap < -40 ? .65 + c.chase * .35 : 1) * (me.fin ? .97 : 1); } else k.rub = k.fin ? .8 : .97;
      const tight = Math.abs(T.K[(k.i + 12) % T.N]), brake = tight > .0135 && k.v > clsMax() * .9 && !k.boost;
      if (k.item && !k.fin) { if (!k.use) k.use = api.irand(40, 200) * CLASSES[cls].items | 0; if (--k.use <= 0) { k.use = 0; if (k.item === 'green' && k.rank > 1 && Math.abs(e) > .12) k.use = 12; else useItem(k); } }
      stepKart(k, R0.ph !== 'count' && R0.ph !== 'intro', brake, steer, false, false); if (Math.abs(k.st) > .75 && k.v > 1.2) k.off = lerp(k.off, k.st * .5, .1);
    }
    function collide() {
      const K = R0.karts; for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
        const a = K[i], b = K[j]; if (Math.abs(a.z - b.z) > 6 || a.fall || b.fall || a.resc || b.resc) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), r = 7.4; if (d >= r || d < .01) continue;
        if (a.star && !b.star) { hurt(b, 50, 'OUT-THOUGHT'); continue; } if (b.star && !a.star) { hurt(a, 50, 'OUT-THOUGHT'); continue; }
        if (b.small && !a.small && !b.me) hurt(b, 45); if (a.small && !b.small && !a.me) hurt(a, 45);
        const nx = dx / d, ny = dy / d, w = a.D.wt / (a.D.wt + b.D.wt), p = (r - d); a.x -= nx * p * (1 - w); a.y -= ny * p * (1 - w); b.x += nx * p * w; b.y += ny * p * w; const f = .85; a.bx -= nx * f * (1 - w) * 1.6; a.by -= ny * f * (1 - w) * 1.6; b.bx += nx * f * w * 1.6; b.by += ny * f * w * 1.6; if ((a.me || b.me) && R0.t - (R0.lastBump || 0) > 14) { snd.bump(); R0.lastBump = R0.t; if (Math.random() < .12) (a.me ? b : a).bub = { s: api.pick(['SORRY!', 'EXCUSE ME', 'BEEP', 'GOOD POINT!']), t: 60 }; }
      }
      for (const p of R0.T.props) if (p.r) for (const k of K) { if (k.z > 14 || k.fall || k.resc) continue; const d2 = dist2(p, k), r = p.r; if (d2 < r * r) { const d = Math.sqrt(d2) || 1, nx = (k.x - p.x) / d, ny = (k.y - p.y) / d; k.x = p.x + nx * r; k.y = p.y + ny * r; k.bx += nx * .8; k.by += ny * .8; k.v *= .72; if (k.me && R0.t - (R0.lastBump || 0) > 14) { snd.bump(); R0.lastBump = R0.t; } } }
    }
    function rank() { const s = [...R0.karts].sort((a, b) => (a.fin && b.fin) ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : (b.prog || -99) - (a.prog || -99)); s.forEach((k, i) => { k.rank = i + 1; }); R0.order = s; }

    function stepRace() {
      const r = R0, me = r.me, T = r.T; r.t++; cyclePal(T, r.t); if (r.flash > 0) r.flash--; if (r.shake > 0) r.shake--; if (r.cloud && --r.cloud.t <= 0) r.cloud = null; if (msg && --msg.t <= 0) msg = null;
      if (r.ph === 'intro') { r.c++; if (r.c > 5 && r.c < 116 && (api.pressed('b') || api.pressed('start'))) r.c = 116; r.orbit = Math.PI * (1 - Math.min(1, r.c / 110)) ** 2; if (r.c >= 130) { r.ph = 'count'; r.c = 0; r.orbit = 0; } setCam(); return; }
      const gasK = api.held('b') || api.held('up');
      if (r.ph === 'count') {
        r.c++; if (r.c === 50 || r.c === 100) snd.tick(); if (gasK && r.gasT < 0) r.gasT = r.c; if (!gasK) r.gasT = -1;
        if (r.c >= 150) { snd.go(); r.ph = 'go'; r.c = 0; playSong(); say('GO!', 50, '#5fd873'); if (r.gasT >= 97 && r.gasT <= 134) { me.boost = 70; me.v = 1.2; snd.boost(); say('ROCKET START!', 60, C.gold); r.rocket = 1; } else if (r.gasT >= 0 && r.gasT < 50) { me.stall = 45; say('TOO EAGER! WHEELSPIN', 60, '#ffb3a0'); } for (const k of r.karts) if (k.ai) { if (Math.random() < .3) k.boost = 20; else k.stall = api.irand(0, 10); } }
        if (r.t % 7 === 0) api.tone({ wave: 'saw', f: 48 + (gasK ? 30 : 0) + Math.random() * 6, d: .12, v: .05 });
        rank(); setCam(); return;
      }
      if (!r.demo && !me.fin) r.time++;
      for (const k of r.karts) {
        if (k.roll > 0 && --k.roll === 0) { k.item = rollItem(k); if (k.me) { api.sfx('select'); say(ITEMS[k.item].n, 45); } } if (k.me && k.roll % 5 === 4) snd.roll();
        if (k.ai || k.fin) think(k); else {
          const st = (api.held('right') ? 1 : 0) - (api.held('left') ? 1 : 0), hb = ['l', 'r', 'a'], hop = hb.some(api.held), hopP = hb.some(api.pressed), gas = auto || gasK;
          if (api.pressed('x') || api.pressed('y') || (auto && api.pressed('b'))) { if (k.item) useItem(k); else if (!k.roll) api.sfx('move'); }
          stepKart(k, gas, api.held('down') && !(gasK && st), st, // on a pad, a sloppy diagonal must not brake
            hop, hopP);
          if (r.t % 6 === 0) api.tone({ wave: 'saw', f: 52 + Math.abs(k.v) * 42 + (k.drift ? 14 : 0) + (r.t % 12 ? 3 : 0), d: .11, v: .045 });
          const dir = wrapA(k.m - Math.atan2(T.TY[k.i], T.TX[k.i])); k.wrong = Math.abs(dir) > 2 && k.v > .5 ? (k.wrong | 0) + 1 : 0; if (k.fall || k.resc) k.wrong = 0; if (k.wrong === 50) { showCloud('U-TURN', 100); api.sfx('error'); }
        }
      }
      if (!r.demo && !me.fin && r.fins >= 7) { me.fin = ++r.fins; me.time = r.time; finish(); }
      collide(); stepItems(); rank(); for (const p of r.parts) { p.x += p.vx; p.y += p.vy; p.z += p.vz; p.vz -= .08; if (p.z < 0) { p.z = 0; p.vz *= -.4; } p.life--; } r.parts = r.parts.filter(p => p.life > 0);
      if (me.fin && !r.demo) { r.done++; r.orbit = Math.min(Math.PI * .86, r.orbit + .03); if (r.done === 60) { const w = me.rank <= 4; api.say(w ? 'Finish' : 'Oh no'); } if (r.done > 250 || (r.done > 90 && (api.pressed('b') || api.pressed('start')))) endRace(); }
      setCam(); if (api.pressed('select') && !r.demo) { mirror = !mirror; api.sfx('move'); }
    }
    function finish() { const me = R0.me; const good = me.fin <= 4; api.music(null); api.sfx(good ? 'win' : 'lose'); say(me.fin === 1 ? 'YOU WIN!' : 'FINISH! ' + me.fin + ord(me.fin), 150, good ? C.gold : '#ffb3a0'); for (let i = 0; i < 24; i++) part(me.x, me.y, 6, api.pick([C.gold, C.clay, '#5fd873', '#5fb6ff', '#fff']), { vz: api.rand(1, 3), vx: api.rand(-1, 1), vy: api.rand(-1, 1), life: 60, s: 3 }); }
    function endRace() {
      if (cup.closed) return; cup.closed = true; rank(); const o = R0.order.map(k => k.d), pos = R0.me.rank; cup.last = { order: o, pos, time: R0.me.time || R0.time, laps: R0.laps, got: R0.got | 0 };
      if (pos <= 4) { o.forEach((d, i) => { cup.gain[d] = PTS[i]; }); cup.score += PTS[pos - 1] * 1000 + (R0.got | 0) * 20 + Math.max(0, 7200 - cup.last.time); cup.time += cup.last.time; } go('results');
    }
    const newCup = () => { cup = { race: 0, pts: Array(8).fill(0), gain: Array(8).fill(0), lives: 3, mercy: 0, score: 0, time: 0, grid: [] }; setGrid(); };
    const setGrid = o => { if (o) { cup.grid = [...o]; return; } const r = DRIVERS.map((d, i) => i).filter(i => i !== pick).sort((a, b) => hash(a, pick + 3) - hash(b, pick + 3)); r.splice(5, 0, pick); cup.grid = r; };
    const standings = () => DRIVERS.map((d, i) => i).sort((a, b) => cup.pts[b] - cup.pts[a] || (cup.last ? cup.last.order.indexOf(a) - cup.last.order.indexOf(b) : 0));

    /* ------------------------------------------------ scenes */
    function enter(m) {
      mode = m; t = 0; msg = null; idle = 0;
      if (m === 'title') { newRace(0, true); api.music(SONGS.title); newBest = false; }
      if (m === 'setup' || m === 'driver') api.music(SONGS.menu);
      if (m === 'load') { api.music(null); joke = api.pick(VERBS); cup.closed = false; cup.gain = Array(8).fill(0); }
      if (m === 'race') { [0, 4, 7, 4, 9, 7, 12].forEach((n, i) => api.tone({ wave: 'pulse25', f: 392 * 2 ** (n / 12), d: i === 6 ? .4 : .1, v: .16, delay: .2 + i * .12 })); }
      if (m === 'results') { api.music(cup.last.pos <= 4 ? SONGS.results : SONGS.over); sel = 0; }
      if (m === 'points') { cup.shown = cup.race; for (let i = 0; i < 8; i++) cup.pts[i] += cup.gain[i]; }
      if (m === 'podium') { api.music(SONGS.podium); confetti = Array.from({ length: 60 }, () => ({ x: api.rand(0, 256), y: api.rand(-200, 0), v: api.rand(.5, 1.4), c: api.pick([C.gold, C.clay, '#5fd873', '#5fb6ff', '#fff', '#ff7fb0']), p: api.rand(0, 6) })); const s = standings(), p = s.indexOf(pick); cup.place = p + 1; newBest = api.score(cup.score); if (p < 3) { api.complete(); api.say(p === 0 ? 'Gold cup. You are absolutely right.' : 'Congratulations'); if (cls === 1 && !unlocked) { unlocked = true; api.save.set('vibe', true); cup.unl = true; } } }
      if (m === 'over') { api.music(SONGS.over, { loop: false }); newBest = api.score(cup.score); }
    }
    const okay = () => api.pressed('b') || api.pressed('start');
    function update() {
      t++; if (fade > 0) { fade++; if (fade === 16) { if (next === 'race') newRace(cup.race); enter(next); next = null; } if (fade > 32) fade = 0; if (next) return; }
      if (mode === 'title') {
        stepRace(); if (msg) msg = null; idle++; if (api.pressed('select')) { bootleg++; api.sfx(bootleg === 5 ? 'secret' : 'move'); if (bootleg === 5) api.toast('Bootleg detected: SUPAR CLOD KRAT'); }
        if (okay()) { api.sfx('select'); go('setup'); }
      } else if (mode === 'setup') {
        const rows = 3; if (api.repeat('down')) { row = (row + 1) % rows; api.sfx('move'); } if (api.repeat('up')) { row = (row + rows - 1) % rows; api.sfx('move'); }
        const d = (api.repeat('right') ? 1 : 0) - (api.repeat('left') ? 1 : 0), n = unlocked ? 3 : 2; if (d) { api.sfx('move'); if (row === 0) { cls = (Math.min(cls, n - 1) + d + n) % n; api.save.set('cls', cls); } if (row === 1) { auto = !auto; api.save.set('auto', auto); } }
        if (api.pressed('a')) { api.sfx('back'); go('title'); } else if (okay()) { if (row === 1 && api.pressed('b')) { auto = !auto; api.save.set('auto', auto); api.sfx('move'); } else { api.sfx('select'); go('driver'); } }
      } else if (mode === 'driver') {
        const mv = (b, d) => { if (api.repeat(b)) { pick = (pick + d + 8) % 8; api.sfx('move'); } }; mv('right', 1); mv('left', -1); mv('down', 4); mv('up', 4); if (api.pressed('a')) { api.sfx('back'); go('setup'); } else if (okay()) { api.sfx('select'); newCup(); go('load'); }
      } else if (mode === 'load') { if (t === 3) buildTrack(TRACKS[cup.race]); if (t === 8 && !next) for (let d = 0; d < 8; d++) for (const a of [0, .2, -.2, .4, -.4]) kartSprite(d, a, kopt(d)); if (t > 70) go('race'); }
      else if (mode === 'race') stepRace();
      else if (mode === 'results') {
        if (cup.last.pos <= 4) { if (t > 40 && okay()) { api.sfx('select'); go('points'); } }
        else { if (api.pressed('up') || api.pressed('down')) { sel ^= 1; api.sfx('move'); } if (t > 40 && okay()) { if (sel === 0 && cup.lives > 0) { cup.lives--; cup.mercy++; /* rivals ease off a little on each retry */ api.sfx('select'); go('load'); } else { api.sfx('back'); go('over'); } } }
      } else if (mode === 'points') { if (t === 60) api.sfx('coin'); if (t > 70 && okay()) { api.sfx('select'); cup.race++; cup.mercy = 0; if (cup.race > 2) go('podium'); else { setGrid(cup.last.order); go('load'); } } }
      else if (mode === 'podium') { for (const c of confetti) { c.y += c.v; if (c.y > 226) c.y = -6; } if (t > 180 && okay()) { api.sfx('select'); go('title'); } }
      else if (mode === 'over') { if (t > 60 && okay()) { api.sfx('select'); go('title'); } }
    }

    /* ------------------------------------------------ rendering */
    const kopt = d => { const o = {}; if (bighead) o.head = 1.5; if (gold && d === pick) { o.kart = '#FFCB4D'; o.color = '#ffd24a'; } return o; };
    function floor(T, cam, W, H, hor) {
      const ca = Math.cos(cam.a), sa = Math.sin(cam.a), map = T.map, pal = T.pal, px = fpx, K = 65536, clear = T.theme === 'space', out = T.theme === 'beach' ? 9 : 0, half = W / 2;
      for (let y = hor + 1; y < H; y++) {
        const z = cam.h * FOC / (y - hor - .3), s = z / FOC; let u = (cam.x + ca * z + sa * s * half) * K, v = (cam.y + sa * z - ca * s * half) * K; const du = -sa * s * K, dv = ca * s * K; let o = y * 256; const big_ = z > 2600;
        for (let x = 0; x < W; x++, o++) { const mx = u / K, my = v / K; u += du; v += dv; if (mx >= 0 && my >= 0 && mx < MAP && my < MAP) px[o] = pal[map[(my | 0) << 10 | (mx | 0)]]; else px[o] = clear ? 0 : out ? pal[8 + ((mx + my * 2) >> 3 & 3)] : pal[(mx >> 5 ^ my >> 5) & 1]; }
      }
      fg.putImageData(fim, 0, 0, 0, hor + 1, W, H - hor - 1);
    }
    const list = [];
    function scene(g, cam, H, hor, o = {}) {
      const T = R0.T, S = sky(T.theme), a = ((cam.a % TAU) + TAU) % TAU, sx = Math.floor(a / TAU * 1024), W = 256;
      if (T.theme === 'space') { for (let x = -sx; x < W; x += 1024) if (x > -1024) g.drawImage(S.far, x, 0); G.rect(g, 0, hor, W, 1, '#1a2a4c'); }
      else { for (let x = -sx; x < W; x += 1024) if (x > -1024) g.drawImage(S.far, x, hor - 60); if (hor > 60) G.rect(g, 0, 0, W, hor - 60, T.theme === 'beach' ? '#2a8fe0' : '#3f8df0'); const s2 = Math.floor(a / TAU * 2048) % 1024; for (let x = -s2; x < W; x += 1024) if (x > -1024) g.drawImage(S.near, x, hor - 39); }
      floor(T, cam, W, H, hor); g.drawImage(fc, 0, hor + 1, W, H - hor - 1, 0, hor + 1, W, H - hor - 1);
      const ca = Math.cos(cam.a), sa = Math.sin(cam.a); list.length = 0;
      const add = (x, y, type, ref) => { const dx = x - cam.x, dy = y - cam.y, z = dx * ca + dy * sa; if (z < 14 || z > 620) return; const l = dy * ca - dx * sa, X = 128 + l * FOC / z; if (X < -140 || X > 396) return; list.push({ z, X, Y: hor + cam.h * FOC / z, s: CAMD / z, type, ref }); };
      for (const p of T.props) add(p.x, p.y, 0, p); for (const b of R0.boxes) if (!b.off) add(b.x, b.y, 1, b); for (const b of R0.toks) if (!b.off) add(b.x, b.y, 2, b); for (const p of R0.peels) add(p.x, p.y, 3, p); for (const p of R0.shots) add(p.x, p.y, 4, p); for (const k of R0.karts) if (!(o.skip && k.me)) add(k.x, k.y, 5, k); for (const p of R0.parts) add(p.x, p.y, 6, p);
      list.sort((p, q) => q.z - p.z); const px = FOC / CAMD; // pixels per map unit at scale 1
      const spr = (im, e, sc, up) => { const w = Math.max(1, Math.round(im.width * sc * e.s)), h = Math.max(1, Math.round(im.height * sc * e.s)); g.drawImage(im, Math.round(e.X - w / 2), Math.round(e.Y - h - up * e.s * px), w, h); };
      const shade = (e, w, up) => { const s = e.s * w; g.drawImage(A.shadow, Math.round(e.X - 20 * s), Math.round(e.Y - 6 * s), Math.round(40 * s), Math.round(12 * s)); };
      for (const e of list) {
        const r = e.ref, tt = R0.t;
        if (e.type === 0) { if (e.z < 30 && r.type !== 'gantry') continue; if (r.type === 'float') { spr(r.img, e, r.sc, 6 + Math.sin(tt * .04 + r.x) * 2); } else { if (r.type === 'crab') e.X += Math.sin(tt * .05 + r.x) * 10 * e.s; if (r.type !== 'gantry') shade(e, 1.1); spr(r.img, e, r.sc, 0); } }
        else if (e.type === 1) { shade(e, .55); spr(A.box[(tt >> 3) & 3], e, 1, 1.2 + Math.sin(tt * .1) * .5); }
        else if (e.type === 2) { shade(e, .3); spr(A.coin[(tt >> 3) & 3], e, .95, 1); }
        else if (e.type === 3) spr(A.peel, e, .85, r.z || 0); else if (e.type === 4) { shade(e, .5); spr(A[r.kind], e, 1, r.kind === 'review' ? 2.5 : .3); }
        else if (e.type === 6) { const s = Math.max(1, Math.round(r.s * e.s * 1.1)); G.rect(g, e.X - s / 2, e.Y - r.z * px * e.s - s, s, s, r.col); }
        else drawKart(g, e, r, cam, px, spr, shade);
      }
      if (T.theme === 'space' && o.main && R0.t % 2) G.rect(g, 0, hor + 1, W, 1, '#16254a');
    }
    function drawKart(g, e, k, cam, px, spr, shade) {
      const tt = R0.t, view = Math.atan2(k.y - cam.y, k.x - cam.x), sp = k.spin > 0 ? k.spin * .42 : 0, ang = wrapA(k.m + k.off + sp - view), im = kartSprite(k.d, ang, kopt(k.d)), sc = (k.small ? (k.small < 40 && k.small & 4 ? 1 : .55) : 1), e2 = k.fall ? { ...e, s: e.s * Math.max(.1, k.fall / 34) } : e;
      if (k.fall && k.fall < 6) return; if (k.z >= 0 && !k.fall) shade(e, sc); if (k.safe > 0 && !k.spin && k.safe & 4 && !k.fin) return;
      const wob = k.v > .3 && k.z <= 0 ? (tt >> 2 & 1) * (k.surf === ROUGH ? 1.2 : .5) : 0, w = Math.max(2, Math.round(46 * sc * e2.s)), X = Math.round(e.X - w / 2), Y = Math.round(e.Y - w * 39 / 46 - (k.fall ? k.z * .5 : k.z) * px * e.s - wob * e.s); let src = im;
      g.drawImage(src, X, Y, w, w);
      if (k.star > 0 && (k.star > 60 || k.star & 4)) { const key = 't' + (tt >> 2 & 3); im.tints = im.tints || {}; const q = im.tints[key] || (im.tints[key] = G.tint(im, ['#ffcb4d', '#5fd873', '#5fb6ff', '#ff8a6e'][tt >> 2 & 3])); g.globalAlpha = .38; g.globalCompositeOperation = 'lighter'; g.drawImage(q, X, Y, w, w); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      if (k.resc > 0 && e.s > .3) { const cw = 58 * e.s; g.drawImage(A.cloud, e.X - cw / 2, Y - cw * .62, cw, cw * .62); G.rect(g, e.X, Y - 3, 1, 8 * e.s, '#fff'); }
      if (k.bub && e.s > .35) { const w2 = k.bub.s.length * 4 + 5; G.rect(g, e.X - w2 / 2, Y - 9, w2, 9, ink); G.rect(g, e.X - w2 / 2 + 1, Y - 8, w2 - 2, 7, '#fff'); G.text(g, k.bub.s, e.X + 1, Y - 7, { small: true, align: 'center', color: '#1c1420' }); }
      if (!k.me && !k.bub && e.s > .42 && e.s < 1.05 && !R0.demo && k.rank < R0.me.rank && k.rank >= R0.me.rank - 1) G.text(g, k.D.name, e.X, Y - 3, { small: true, align: 'center', color: '#fff', outline: ink });
    }
    const head = (g, d, x, y, o = {}) => { const D = DRIVERS[d]; G.clawd(g, x, y, { color: gold && d === pick ? '#ffd24a' : D.color, hat: D.hat, hatColor: D.hat === 'wizard' ? '#2f5bb5' : D.hat === 'elf' ? '#c93a30' : D.hat === 'band' ? '#3157D5' : '', ...o }); };
    function drawRace(g) {
      const r = R0, me = r.me, sh = r.shake ? (r.shake & 2 ? 2 : -2) : 0; g.save(); g.beginPath(); g.rect(0, 0, 256, VH); g.clip(); g.translate(0, sh); scene(g, r.cam, VH, HOR, { main: true }); g.restore();
      if (r.flash && r.flash & 4) { g.globalAlpha = .7; G.rect(g, 0, 0, 256, VH, '#fff6b0'); g.globalAlpha = 1; }
      if (r.ph === 'intro') { const k = Math.min(1, r.c / 14, (130 - r.c) / 14); G.rect(g, 0, 58 - 0, 256 * k, 26, '#1b2a6b'); G.rect(g, 0, 58, 256 * k, 2, C.gold); G.rect(g, 0, 82, 256 * k, 2, C.gold); if (k === 1) { G.text(g, 'PROMPT CUP - RACE ' + (r.ti + 1), 128, 62, { small: true, align: 'center', color: '#ffe48f' }); G.text(g, r.T.name, 128, 71, { align: 'center', shadow: '#000' }); } bottom(g); return; }
      // hud over the picture
      G.text(g, fmt(r.time), 250, 5, { align: 'right', outline: ink, color: '#fff' }); if (r.laps.length) G.text(g, 'LAP ' + fmt(r.time - r.laps[r.laps.length - 1]), 250, 16, { align: 'right', small: true, outline: ink, color: '#ffe48f' });
      if (r.T.theme === 'space') G.text(g, 'LOSS ' + (2.4 / (1 + (Math.max(0, me.prog - r.T.N) || 0) * .02)).toFixed(4), 250, 24, { align: 'right', small: true, outline: ink, color: '#8fe3ee' });
      G.rect(g, 5, 5, 28, 28, ink); G.rect(g, 6, 6, 26, 26, me.item || me.roll ? '#fff' : '#c9ccd4'); G.rect(g, 8, 8, 22, 22, '#27407f'); const it = me.roll ? ITEMKEYS[(r.t >> 2) % 6] : me.item; if (it && !(me.item && r.t % 40 < 4)) { const im = A[ITEMS[it].art], s = Math.min(1, 22 / Math.max(im.width, im.height)); G.blit(g, im, 19, 19, { ax: .5, ay: .5, scale: s }); } if (me.item && !r.used) G.text(g, auto ? api.btn('b') : api.btn('y'), 36, 8, { outline: ink, color: '#ffe48f' });
      const col = me.rank === 1 ? ['#fff3b0', '#ffcb4d', '#ff9a2b'] : me.rank <= 4 ? ['#fff', '#bfe9ff', '#5fb6ff'] : ['#ffd0c0', '#ff8a6e', '#e0442f'], pn = big(String(me.rank), 4, col); g.drawImage(pn, 5, VH - 36); G.text(g, ord(me.rank), 31, VH - 13, { outline: ink, color: col[1] });
      G.blit(g, A.coin[0], 212, VH - 18); G.text(g, 'x' + String(me.tok).padStart(2, '0'), 228, VH - 13, { outline: ink, color: me.tok >= 10 ? C.gold : '#fff' });
      if (r.ph === 'count') lights(g); if (r.cloud) { const c = r.cloud, y = Math.min(16, (c.T - c.t) * 2 - 40, c.t * 2 - 44) + Math.sin(r.t * .1) * 2, x = 128 + Math.sin(r.t * .05) * 14; g.drawImage(A.cloud, x - 28, y); G.panel(g, x - 24, y + 36, 48, 18, { fill: c.txt === 'U-TURN' ? '#b8261f' : '#27407f' }); G.text(g, c.txt, x + 1, y + 42, { align: 'center' }); G.rect(g, x - 16, y + 32, 1, 5, '#fff'); G.rect(g, x + 15, y + 32, 1, 5, '#fff'); }
      if (msg) { const k = Math.min(1, (msg.T - msg.t) / 6), big_ = msg.s.length < 15; G.text(g, msg.s, 128, lerp(66, 60, k), { align: 'center', scale: big_ ? 2 : 1, color: msg.t % 8 < 4 || !big_ ? msg.col : '#fff', outline: ink }); }
      if (r.ti === 0 && (r.ph === 'count' || r.time < 420)) G.text(g, auto ? `${api.btn('a')} HOP+SLIDE   ${api.btn('b')} ITEM` : `${api.btn('b')} GAS   ${api.btn('a')} HOP+SLIDE   ${api.btn('y')} ITEM`, 128, VH - 8, { small: true, align: 'center', outline: ink, color: '#ffe48f' });
      if (!msg && r.ph === 'go' && !auto && !me.fin && !me.fall && !me.resc && !me.spin && !me.stall && me.v < .3 && r.time > 60 && r.t & 16) G.text(g, 'HOLD ' + api.btn('b') + ' TO DRIVE', 128, 62, { align: 'center', outline: ink, color: '#fff' });
      if (r.done > 90 && r.t & 16) G.text(g, 'PRESS ' + api.btn('b'), 128, 128, { align: 'center', outline: ink }); bottom(g);
    }
    function lights(g) { const c = R0.c, y = Math.min(12, c * 2 - 50), x = 150 + Math.sin(c * .06) * 5; G.rect(g, x - 2, y + 28, 1, 14, '#fff'); g.drawImage(A.cloud, x - 30, y); G.rect(g, x - 12, y + 40, 22, 52, ink); G.rect(g, x - 11, y + 41, 20, 50, '#d9a21b'); G.rect(g, x - 11, y + 41, 2, 50, '#ffe48f'); [50, 100, 150].forEach((k, i) => { const on = c >= k, cy = y + 50 + i * 16; G.disc(g, x - 1, cy, 7, ink); G.disc(g, x - 1, cy, 6, on ? (i === 2 ? '#3fdc5a' : '#ff4a3a') : i === 2 ? '#1d4a26' : '#5a1c18'); if (on) G.rect(g, x - 5, cy - 4, 3, 2, '#fff'); }); }
    function bottom(g) {
      const r = R0, T = r.T, y0 = VH; G.rect(g, 0, y0, 256, 224 - y0, ink); G.rect(g, 0, y0 + 1, 256, 1, '#8d8f98');
      if (mirror) { const k = r.me, a = k.m + Math.PI; g.save(); g.beginPath(); g.rect(0, y0 + 2, 256, 76); g.clip(); g.translate(256, y0 + 2); g.scale(-1, 1); scene(g, { x: k.x + Math.cos(k.m) * 4, y: k.y + Math.sin(k.m) * 4, a, h: 13 }, 76, 22, { skip: true }); g.restore(); G.text(g, 'OBJECTS IN MIRROR ARE SMARTER THAN THEY APPEAR', 128, 216, { small: true, align: 'center', outline: ink, color: '#fff' }); return; }
      G.rect(g, 0, y0 + 2, 256, 76, '#27407f'); for (let y = y0 + 2; y < 224; y += 8) for (let x = (y - y0 >> 3 & 1) * 8; x < 256; x += 16) G.rect(g, x, y, 8, 8, '#2c4890');
      G.panel(g, 4, y0 + 4, 74, 72, { fill: T.theme === 'beach' ? '#1f86c4' : T.theme === 'space' ? '#0b112a' : '#3f9638' }); g.drawImage(T.mini, 7, y0 + 6); const s = 68 / MAP;
      for (let i = 7; i >= 0; i--) { const k = r.order ? r.order[i] : r.karts[i], x = 7 + k.x * s, y = y0 + 6 + k.y * s; if (k.me) { G.rect(g, x - 3, y - 3, 6, 6, r.t & 8 ? '#fff' : ink); G.rect(g, x - 2, y - 2, 4, 4, k.D.color); } else { G.rect(g, x - 2, y - 2, 4, 4, ink); G.rect(g, x - 1, y - 1, 2, 2, G.shade(k.D.kart, .3)); } }
      const lap = clamp(r.me.lap, 1, 3); G.text(g, 'LAP', 84, y0 + 8, { color: '#ffe48f', shadow: ink }); G.text(g, lap + '/3', 106, y0 + 5, { scale: 2, shadow: ink }); G.text(g, T.name, 252, y0 + 6, { small: true, align: 'right', color: '#bcd0ff' }); G.text(g, CLASSES[cls].name + '  ' + api.btn('select') + ': MIRROR', 252, y0 + 14, { small: true, align: 'right', color: '#8fa6e0' });
      (r.order || r.karts).forEach((k, i) => { const x = 84 + (i >> 2) * 86, y = y0 + 23 + (i & 3) * 13; G.rect(g, x, y, 83, 12, k.me ? '#4f8cf0' : i & 1 ? '#1d3167' : '#213873'); G.text(g, String(i + 1), x + 3, y + 3, { color: i < 4 ? C.gold : '#c9ccd4' }); g.save(); g.beginPath(); g.rect(x + 11, y, 20, 12); g.clip(); head(g, k.d, x + 21, y + 14); g.restore(); G.text(g, k.D.name, x + 34, y + 3, { color: k.fin ? '#ffe48f' : '#fff' }); });
    }
    const checker = (g, y, h, off, c1, c2) => { for (let yy = 0; yy < h; yy += 8) for (let x = -16; x < 256; x += 16) { G.rect(g, x + (yy & 8) + off % 16, y + yy, 8, 8, c1); G.rect(g, x + 8 - (yy & 8) + off % 16 + (yy & 8 ? 0 : 0), y + yy, 8, 8, c2); } };
    function menuBack(g, title) {
      G.bands(g, 0, 0, 256, 224, ['#1b2a6b', '#22388a', '#2c4aa6', '#3a62c4', '#4f80da']); const o = t >> 1; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = (i * 32 + (j & 1) * 16 + o) % 288 - 16, y = j * 28 + 10; G.spark(g, x, y, 5, '#2c4aa6'); }
      G.rect(g, 0, 8, 256, 24, ink); G.rect(g, 0, 10, 256, 20, C.clay); G.rect(g, 0, 10, 256, 2, C.clayLight); g.drawImage(big(title, 2, ['#fff', '#ffe48f']), 8, 11); const w = big(title, 2, ['#fff', '#ffe48f']).width; for (let x = w + 16; x < 250; x += 6) for (let y = 0; y < 3; y++) G.rect(g, x, 11 + y * 6, 6, 6, ((x - w - 16) / 6 + y) & 1 ? '#fff' : ink);
    }
    function drawTitle(g) {
      const bl = bootleg >= 5; scene(g, { ...R0.cam, h: 19 }, 224, 66, { main: true });
      const demo = idle > 900 && idle % 1500 > 900; if (demo) { if (t & 32) G.text(g, 'DEMO', 128, 10, { align: 'center', scale: 2, outline: ink, color: '#fff' }); G.text(g, 'PRESS ' + api.btn('start'), 128, 206, { align: 'center', outline: ink }); return; }
      const a = bl ? 'CLOD' : 'CLAWD', b = bl ? 'KRAT' : 'KART', c1 = ['#fff3b0', '#ffcb4d', '#ff8a2b', '#e0342f'], c2 = ['#fff', '#cbe6fb', '#5fb6ff', '#3157D5']; let x = 14; const put = (s, cols, y0) => { for (const ch of s) { const im = big(ch, 5, cols, '#26123a', 3), dy = Math.max(0, Math.sin(t * .06 - x * .02) * 5 - 2.4) + (t < 40 ? Math.max(0, 40 - t - x * .05) * -4 : 0); g.drawImage(im, x, y0 - dy); x += 27; } };
      g.drawImage(big(bl ? 'SUPAR' : 'SUPER', 2, ['#fff', '#ffe48f'], '#26123a', 1), 16, 6); put(a, c1, 24); x = 122; put(b, c2, 62); const w = 6; for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) if (i < 14 - j) G.rect(g, 14 + i * w, 72 + j * w + Math.sin(t * .1 + i * .5) * 2, w, w, (i + j) & 1 ? '#fff' : ink);
      if (t & 32 || t < 60) G.text(g, bl ? 'PUSH START BOTTON' : 'PRESS START', 128, 178, { align: 'center', outline: ink, color: '#fff' });
      G.rect(g, 0, 194, 256, 30, '#1c1420'); G.rect(g, 0, 194, 256, 1, C.clay); G.text(g, `${api.btn('b')} GAS   ${api.btn('a')} HOP/SLIDE   ${api.btn('y')} ITEM   ${api.input.touch ? 'PAD' : 'ARROWS'} STEER`, 128, 199, { small: true, align: 'center', color: '#ffe48f' }); G.text(g, 'HI-SCORE ' + String(api.best()).padStart(6, '0'), 128, 207, { small: true, align: 'center', color: '#fff' }); G.text(g, bl ? '(C) 199X MADE IN BASEMENT. ALL WRONGS RESERVED' : '(C) 199X TERMINAL MOTORSPORT. NO PURPLE WAS USED', 128, 215, { small: true, align: 'center', color: '#9b8f96' });
    }
    function drawSetup(g) {
      menuBack(g, 'SETUP'); const rowY = [48, 92, 136], lab = ['ENGINE', 'GAS PEDAL', 'READY?'];
      rowY.forEach((y, i) => { const on = row === i; G.panel(g, 14, y, 228, 38, { fill: on ? '#4f8cf0' : '#1d3167', edge: on && t & 8 ? '#ffe48f' : '#fff' }); if (on) head(g, 0, 28, y + 26 + (t >> 3 & 1), { pose: 'walk', frame: t >> 3 }); G.text(g, lab[i], 44, y + 8, { color: '#ffe48f', shadow: ink });
        if (i === 0) { const c = CLASSES[cls]; G.text(g, '< ' + c.name + ' >', 232, y + 6, { align: 'right', scale: 2, shadow: ink }); G.text(g, c.sub, 44, y + 23, { small: true, color: '#fff' }); }
        if (i === 1) { G.text(g, auto ? '< AUTO >' : '< HOLD ' + api.btn('b') + ' >', 232, y + 6, { align: 'right', scale: 1, shadow: ink }); G.text(g, auto ? api.btn('b') + ' USES ITEMS INSTEAD. GOOD FOR THUMBS.' : 'THE CLASSIC. UP ALSO WORKS.', 44, y + 23, { small: true, color: '#fff' }); }
        if (i === 2) { G.text(g, 'PICK A DRIVER', 232, y + 8, { align: 'right', shadow: ink }); G.text(g, 'PROMPT CUP: 3 TRACKS, 3 LAPS, FINISH TOP 4', 44, y + 23, { small: true, color: '#fff' }); } });
      G.rect(g, 0, 184, 256, 40, ink); G.text(g, `Hold ${api.btn('a')} in a corner: slide. Blue or orange`, 128, 189, { align: 'center', color: '#fff' }); G.text(g, 'sparks mean a free boost when you let go.', 128, 200, { align: 'center', color: '#fff' }); G.text(g, `${api.btn('start')} OK    ${api.btn('a')} BACK    MEMORY CARD: WHAT IS A MEMORY CARD?`, 128, 213, { small: true, align: 'center', color: '#9b8f96' });
    }
    function drawDriver(g) {
      menuBack(g, 'DRIVER'); for (let i = 0; i < 8; i++) { const x = 8 + (i & 3) * 60, y = 38 + (i >> 2) * 52, on = i === pick; G.panel(g, x, y, 58, 50, { fill: on ? '#ffcb4d' : '#1d3167', edge: on ? (t & 8 ? '#fff' : C.clay) : '#8fa6e0' }); G.blit(g, kartSprite(i, on ? Math.PI + Math.sin(t * .08) * .6 : Math.PI - .45, kopt(i)), x + 29, y + 38, { ax: .5, ay: .87 }); G.text(g, DRIVERS[i].name, x + 29, y + 42, { small: true, align: 'center', color: '#fff', outline: ink }); }
      const D = DRIVERS[pick]; G.panel(g, 8, 144, 238, 62, { fill: '#1d3167' }); G.blit(g, kartSprite(pick, t * .05, { ...kopt(pick), big: 1.5 }), 48, 198, { ax: .5, ay: .83 }); G.text(g, D.name, 90, 149, { scale: 2, color: C.gold, shadow: ink });
      ['TOP SPEED', 'ZIP', 'HANDLING'].forEach((s, i) => { G.text(g, s, 90, 168 + i * 8, { small: true, color: '#bcd0ff' }); for (let k = 0; k < 6; k++) G.rect(g, 132 + k * 11, 168 + i * 8, 9, 5, k < D.bars[i] ? [C.clay, C.gold, '#5fd873'][i] : '#0f1c40'); }); G.text(g, D.quip, 90, 195, { small: true, color: '#fff' }); G.text(g, `${api.btn('b')} DRIVE!    ${api.btn('a')} BACK`, 128, 213, { small: true, align: 'center', color: '#fff', outline: ink });
    }
    function drawLoad(g) { const T = TRACKS[cup.race]; G.rect(g, 0, 0, 256, 224, ink); for (let i = 0; i < 6; i++) G.rect(g, 0, 40 + i * 26, 256, 1, '#2a1f2e'); G.text(g, 'RACE ' + (cup.race + 1) + ' OF 3', 128, 46, { align: 'center', color: '#ffe48f' }); G.text(g, T.name, 128, 62, { align: 'center', scale: T.name.length > 19 ? 1 : 2, color: '#fff' }); G.spark(g, 128, 112, 14 + Math.sin(t * .2) * 3, C.clay, t * .06); G.text(g, joke + '...', 128, 142, { align: 'center', color: C.clayLight }); G.blit(g, kartSprite(pick, 1.57, kopt(pick)), (t * 4.2) % 320 - 30, 196, { ax: .5, ay: .83 }); G.rect(g, 0, 197, 256, 1, '#5d5561'); G.text(g, T.tip, 128, 206, { align: 'center', small: true, color: '#bcd0ff' }); }
    function table(g, rows, y0, f) { rows.forEach((d, i) => { const slide = Math.max(0, 14 - t + i * 4) * 14, y = y0 + i * 18, me = d === pick; G.rect(g, 18 + slide, y, 220, 16, me ? '#4f8cf0' : i & 1 ? '#1d3167' : '#213873'); G.rect(g, 18 + slide, y, 220, 1, me ? '#bfe0ff' : '#3a55a0'); G.text(g, (i + 1) + ord(i + 1).toLowerCase(), 24 + slide, y + 5, { color: i < 3 ? C.gold : '#c9ccd4' }); g.save(); g.beginPath(); g.rect(46 + slide, y, 28, 16); g.clip(); head(g, d, 62 + slide, y + 17); g.restore(); G.text(g, DRIVERS[d].name, 82 + slide, y + 5, { color: '#fff' }); f(d, i, slide, y); }); }
    function drawResults(g) {
      const L = cup.last, ok = L.pos <= 4; menuBack(g, ok ? 'RESULTS' : 'RANKED OUT'); table(g, L.order, 38, (d, i, s, y) => { if (d === pick) G.text(g, fmt(L.time), 176 + s, y + 5, { align: 'right', color: '#ffe48f' }); if (ok) G.text(g, '+' + PTS[i], 230 + s, y + 5, { align: 'right', color: PTS[i] ? '#fff' : '#7f93bd' }); });
      if (ok) { G.text(g, `TOKENS GRABBED ${L.got}`, 128, 190, { align: 'center', color: '#fff', shadow: ink }); if (t & 16) G.text(g, 'PRESS ' + api.btn('b'), 128, 206, { align: 'center', outline: ink }); }
      else { G.panel(g, 24, 184, 208, 36, { fill: '#5a1c18' }); G.text(g, `TOP 4 NEEDED. RETRIES LEFT: ${cup.lives}`, 128, 189, { small: true, align: 'center', color: '#ffe48f' }); const o = [cup.lives > 0 ? 'REGENERATE RESPONSE' : 'NO RETRIES LEFT', 'GIVE UP']; o.forEach((s, i) => G.text(g, (sel === i ? '> ' : '  ') + s, 56, 198 + i * 10, { color: sel === i ? '#fff' : '#c98b80' })); }
    }
    function drawPoints(g) { menuBack(g, 'STANDINGS'); const s = standings(), k = clamp((t - 30) / 30, 0, 1); table(g, s, 38, (d, i, q, y) => { const g0 = cup.gain[d]; G.text(g, String(Math.round(cup.pts[d] - g0 * (1 - k))).padStart(2, ' '), 230 + q, y + 5, { align: 'right', color: '#fff' }); if (g0 && k < 1) G.text(g, '+' + g0, 206 + q, y + 5, { align: 'right', color: C.gold }); }); G.text(g, cup.shown < 2 ? 'NEXT: ' + TRACKS[cup.shown + 1].name : 'NEXT: THE PODIUM!', 128, 190, { align: 'center', color: '#ffe48f', shadow: ink }); if (t & 16 && t > 70) G.text(g, 'PRESS ' + api.btn('b'), 128, 206, { align: 'center', outline: ink }); }
    function drawPodium(g) {
      const s = standings(), p = cup.place, win = p <= 3; G.bands(g, 0, 0, 256, 150, ['#1b2a6b', '#27407f', '#3a62c4', '#5fa0e8', '#a2d0fa']); for (let i = 0; i < 70; i++) { const x = i * 11 % 256 + (i % 7), y = 128 + (i % 4) * 7, b = Math.sin(t * .15 + i) > .4 ? 2 : 0; G.rect(g, x, y - b, 7, 8, ['#a94f35', '#D97757', '#8a5b3a', '#4f7fa0', '#5b8a4a'][i % 5]); G.rect(g, x + 1, y + 2 - b, 1, 2, ink); G.rect(g, x + 5, y + 2 - b, 1, 2, ink); } G.rect(g, 0, 152, 256, 72, '#4fae42'); checker(g, 152, 8, 0, '#fff', ink); for (let i = 0; i < 90; i++) G.rect(g, hash(i, 1) * 256, 164 + hash(i, 2) * 60, 2, 1, i & 1 ? '#3f9638' : '#8ade68');
      const col = [[128, 42, '#ffcb4d'], [72, 31, '#d9dce2'], [184, 27, '#c98a52']]; col.forEach(([x, h, c], i) => { G.rect(g, x - 27, 186 - h, 54, h + 6, ink); G.rect(g, x - 26, 187 - h, 52, h + 4, c); G.rect(g, x - 26, 187 - h, 52, 3, G.shade(c, .5)); G.rect(g, x + 18, 190 - h, 8, h + 1, G.shade(c, -.25)); g.drawImage(big(String(i + 1), 3, ['#fff', '#fff3b0']), x - 10, 192 - h); const d = s[i], hopY = Math.abs(Math.sin(t * .11 + i)) * (i === 0 ? 5 : 4); G.blit(g, kartSprite(d, Math.PI + Math.sin(t * .05 + i) * .5, { ...kopt(d), noKart: true, cheer: true, big: 1.8, crown: i === 0 && gold }), x, 189 - h - hopY, { ax: .5, ay: .84 }); });
      if (!win) { G.blit(g, kartSprite(pick, Math.PI, { ...kopt(pick), noKart: true }), 232, 206, { ax: .5, ay: .84 }); }
      if (win) G.blit(g, A.trophy, 128, 49 + Math.sin(t * .05) * 2, { ax: .5, ay: .5, scale: 1 });
      for (const c of confetti) G.rect(g, c.x + Math.sin(t * .05 + c.p) * 8, c.y, t + c.p * 9 & 8 ? 3 : 1, 3, c.c);
      const h = win ? ['GOLD CUP!', 'SILVER CUP!', 'BRONZE CUP!'][p - 1] : p + ord(p) + ' OVERALL'; const im = big(h, 2, win ? ['#fff', '#ffe48f', '#ffcb4d'] : ['#fff', '#c9ccd4']); g.drawImage(im, 128 - im.width / 2 | 0, 6);
      G.rect(g, 0, 194, 256, 30, ink); G.text(g, win ? (p === 1 ? "You're absolutely right: you won." : 'A strong draft. Iterate for gold?') : 'No cup, but what a learning signal.', 128, 197, { align: 'center', color: '#ffe48f' }); G.text(g, cup.unl ? '150cc VIBE MODE UNLOCKED!' : `SCORE ${cup.score}   TOTAL ${fmt(cup.time)}${newBest ? '   NEW RECORD!' : ''}`, 128, 207, { small: true, align: 'center', color: '#fff' }); if (t > 180 && t & 16) G.text(g, 'PRESS ' + api.btn('b'), 128, 216, { small: true, align: 'center', color: '#5fd873' });
    }
    function drawOver(g) { G.rect(g, 0, 0, 256, 224, '#120e18'); for (let i = 0; i < 60; i++) { const y = (hash(i, 1) * 224 + t * (1 + hash(i, 3) * 2)) % 224; G.rect(g, hash(i, 2) * 256, y, 1, 5, '#2f3f6b'); } G.rect(g, 0, 160, 256, 64, '#1d1826'); G.rect(g, 0, 160, 256, 2, '#3a3148'); const im = big('GAME OVER', 3, ['#ffd0c0', '#ff8a6e', '#e0442f']); g.drawImage(im, 128 - im.width / 2 | 0, 40); G.blit(g, kartSprite(pick, 2.5, { ...kopt(pick), big: 1.8 }), 128, 164, { ax: .5, ay: .84 }); for (let i = 0; i < 4; i++) { const k = (t + i * 20) % 80; G.disc(g, 106 - k * .2 + i, 130 - k * .5, 2 + k * .06, k < 50 ? '#5d5561' : '#3a3148'); } G.text(g, "Out of retries. That's on us.", 128, 176, { align: 'center', color: '#fff' }); G.text(g, 'SCORE ' + cup.score + (newBest ? '  NEW RECORD!' : ''), 128, 190, { align: 'center', color: '#ffe48f' }); if (t > 60 && t & 16) G.text(g, 'PRESS ' + api.btn('b'), 128, 206, { align: 'center', color: '#c9ccd4' }); }

    enter('title');
    return {
      update, canPause: () => mode === 'race' && !next && R0.ph !== 'intro' && !R0.me.fin,
      draw(g) {
        ({ title: drawTitle, setup: drawSetup, driver: drawDriver, load: drawLoad, race: drawRace, results: drawResults, points: drawPoints, podium: drawPodium, over: drawOver })[mode](g);
        if (fade) { const k = fade < 16 ? fade / 15 : (32 - fade) / 16, n = Math.ceil(clamp(k, 0, 1) * 8); g.fillStyle = '#000'; for (let y = 0; y < 224; y += 16) for (let x = 0; x < 256; x += 16) g.fillRect(x + 8 - n, y + 8 - n, n * 2, n * 2); }
      },
      cheat(id) {
        if (id === 'konami') { gold = true; castCache.size > 900 && castCache.clear(); api.toast('Golden Clawd rolls out of the garage'); if (mode === 'race') { R0.me.star = 1200; R0.me.tok = 10; R0.me.item = 'turbo'; playSong(); say('GOLDEN CLAWD!', 90, C.gold); } }
        if (id === 'vibe') { unlocked = true; cls = 2; api.save.set('vibe', true); if (mode === 'race') say('VIBE MODE', 80, C.gold); }
        if (id === 'bighead') { bighead = !bighead; if (mode === 'race') say('LARGE LANGUAGE HEADS', 80, C.gold); }
      },
      debug: {
        goto(n, a) {
          next = null; fade = 0; if (!cup) newCup();
          const race = i => { newCup(); cup.race = i; newRace(i); enter('race'); };
          if (n === 'title' || n === 'setup' || n === 'driver') enter(n); else if (n === 'play' || n === 'race1') race(0); else if (n === 'race2') race(1); else if (n === 'race3') race(2);
          else if (n === 'green') { R0.ph = 'go'; R0.orbit = 0; playSong(); } else if (n === 'item') R0.me.item = a; else if (n === 'lap') { R0.me.lap = a; R0.me.best = a; }
          else if (n === 'results' || n === 'out' || n === 'points') { cup.last = { order: n === 'out' ? [3, 2, 5, 6, 1, pick, 4, 7].filter((v, i, q) => q.indexOf(v) === i) : [pick, ...[0, 1, 2, 3, 4, 5, 6, 7].filter(i => i !== pick)], pos: n === 'out' ? 6 : 1, time: 4321, laps: [], got: 17 }; if (n !== 'out') cup.last.order.forEach((d, i) => { cup.gain[d] = PTS[i]; }); enter(n === 'points' ? 'points' : 'results'); }
          else if (n === 'win') { cup.pts = DRIVERS.map((d, i) => (i === pick ? 27 : 14 - i)); enter('podium'); } else if (n === 'lose') enter('over'); else if (n === 'load') enter('load');
        },
        state() {
          const s = { mode, t, next, cls, pick, row, auto, sel }; if (cup) Object.assign(s, { race: cup.race, pts: cup.pts, lives: cup.lives, score: cup.score, place: cup.place, last: cup.last && { pos: cup.last.pos, time: cup.last.time } });
          if (R0 && mode === 'race') { const k = R0.me, T = R0.T, i = (k.i + 16) % T.N; Object.assign(s, { ph: R0.ph, c: R0.c, x: k.x, y: k.y, m: k.m, v: k.v, i: k.i, N: T.N, lap: k.lap, rank: k.rank, tok: k.tok, item: k.item, fin: k.fin, spin: k.spin, fall: k.fall, surf: k.surf, drift: k.drift, boost: k.boost, time: R0.time, rocket: R0.rocket | 0, err: wrapA(Math.atan2(T.Y[i] - k.y, T.X[i] - k.x) - k.m), falls: k.falls | 0, msg: msg && msg.s }); }
          return s;
        }
      }
    };
  }
});
})();
