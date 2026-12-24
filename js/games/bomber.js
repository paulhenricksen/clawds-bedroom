/* BOMBERCLAWD '93 - four Clawds, one grid, no code review.
   13x11 tiles, corner-sliding movement, chain reactions, and CPU players that read a danger map before every step. */
(() => {
const G = SS.G, C = SS.C, R = G.rect, TAU = Math.PI * 2;
const GW = 13, GH = 11, OX = 24, OY = 32, INK = '#20131c'; // grid size and where tile 0,0 sits on screen
const DX = [1, -1, 0, 0], DY = [0, 0, 1, -1], DIRS = ['right', 'left', 'down', 'up'];
const FUSE = 150, BURN = 34;
const TEAM = [ // body colour, helmet, name
  { col: C.clay, hat: '#f6f2ea', name: 'CLAWD' }, { col: '#4f86e8', hat: '#bcd4ff', name: 'AZURE' }, { col: '#4bb35c', hat: '#c6f0b0', name: 'LINTY' }, { col: '#b27ce0', hat: '#ecccff', name: 'MAUVE' }
];
const ARENAS = [
  { name: 'GREENFIELD', sub: 'A BRAND NEW PROJECT. NO BUGS YET.', kick: 0, fire: 2, floor: ['#5fbf4e', '#54b045'], dark: '#3a8536', hard: ['#c9ccd8', '#f4f6ff', '#7f8496'], soft: ['#cf6d45', '#f0a176', '#8a3b25'], wall: ['#8a5a3a', '#b98055', '#5a3522'] },
  { name: 'COLD STORAGE', sub: 'EVERYONE GETS KICK. BOMBS SLIDE!', kick: 1, fire: 2, floor: ['#a9d4ee', '#98c6e6'], dark: '#6fa0cc', hard: ['#5f7fb8', '#a8c8f4', '#34507f'], soft: ['#d8f0fc', '#ffffff', '#7ab4dc'], wall: ['#3f5f98', '#6c92cc', '#243a66'] },
  { name: 'THE HOT PATH', sub: 'BIGGER FLAMES. OPTIMISE OR PERISH.', kick: 0, fire: 3, floor: ['#6a4a52', '#5f414a'], dark: '#3d2730', hard: ['#4a4654', '#8a8598', '#26232e'], soft: ['#3f8f6a', '#7ee0a0', '#1f4f3c'], wall: ['#7a2a24', '#d0562c', '#3f1218'] }
];
const LEVELS = [ // the three sizes of opponent
  { name: 'HAIKU', note: 'SMALL, QUICK, WALKS INTO THINGS', wait: 16, miss: .30, plant: .4, trap: 0, slip: .09 },
  { name: 'SONNET', note: 'A BALANCED CHALLENGE', wait: 10, miss: .2, plant: .6, trap: .2, slip: .07 },
  { name: 'OPUS', note: 'THINKS FIRST. THEN YOU EXPLODE.', wait: 0, miss: .02, plant: .9, trap: 1, slip: 0 }
];
const ITEMS = ['bomb', 'fire', 'speed', 'kick', 'skull', 'gold'];
const CURSES = [['slow', 'RATE LIMITED: SLOW'], ['mute', '429: NO BOMBS'], ['verbose', 'VERBOSE MODE'], ['flip', 'HALLUCINATING'], ['hot', 'TEMPERATURE 2.0']];

/* ================================================================ paint helpers */
function ell(g, cx, cy, rx, ry, c) { g.fillStyle = c; for (let y = -Math.floor(ry); y <= ry; y++) { const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))) + .35); g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1); } }
function poly(g, p, c) { g.fillStyle = c; let y0 = 1e9, y1 = -1e9; for (let i = 1; i < p.length; i += 2) { y0 = Math.min(y0, p[i]); y1 = Math.max(y1, p[i]); } for (let y = Math.floor(y0); y <= y1; y++) { const xs = [], yy = y + .5; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, ay = p[i + 1], by = p[j + 1]; if ((ay <= yy) !== (by <= yy)) xs.push(p[i] + (yy - ay) / (by - ay) * (p[j] - p[i])); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.round(xs[i]), b = Math.round(xs[i + 1]); if (b > a) g.fillRect(a, y, b - a, 1); } } }
function outline(src, col = INK) { const s = G.tint(src, col), [c, g] = G.canvas(src.width, src.height); for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.drawImage(s, x, y); g.drawImage(src, 0, 0); return c; }
function art(w, h, fn, col) { const [c, g] = G.canvas(w, h); fn(g); return col === null ? c : outline(c, col); }
function logo(str, scale, cols, edge = '#fff', dark = '#3a0d1c') {
  const w = str.length * 6 * scale + 12, h = 8 * scale + 12, [a, ag] = G.canvas(w, h); G.text(ag, str, 6, 5, { scale, color: '#fff' }); const [f, fg] = G.canvas(w, h); fg.drawImage(a, 0, 0); fg.globalCompositeOperation = 'source-atop'; cols.forEach((c, i) => R(fg, 0, 5 + i * 7 * scale / cols.length, w, 7 * scale / cols.length + 1, c));
  const [o, og] = G.canvas(w, h), D = G.tint(a, dark), E = G.tint(a, edge); for (let x = -4; x <= 4; x++) for (let y = -4; y <= 6; y++) if (x * x + y * y < 26) og.drawImage(D, x, y); for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) og.drawImage(E, x, y); og.drawImage(f, 0, 0); return o;
}

/* a helmeted Clawd, 28x30 cell, feet at (14,28). dir: 0 right 1 left 2 down 3 up */
function bomberSprite(team, dir, f, pose) {
  const T = TEAM[team], B = pose === 'ash' ? '#3a3238' : T.col, H = pose === 'ash' ? '#5a5058' : T.hat, hi = G.shade(B, .32), lo = G.shade(B, -.3), HL = G.shade(H, -.22), pom = ['#ff5f8f', '#ffd23f', '#ff8a3a', '#7dffd0'][team];
  return art(28, 30, g => {
    const bob = f & 1 ? 1 : 0, y = 13 - bob + (pose === 'win' && f & 1 ? -2 : 0), side = dir < 2, ph = f % 4;
    const legs = pose === 'win' ? [0, 0, 0, 0] : ph === 1 ? [2, 0, 2, 0] : ph === 3 ? [0, 2, 0, 2] : [0, 0, 0, 0], stride = side && ph & 1 ? (ph === 1 ? 1 : -1) : 0;
    [8, 11, 16, 19].forEach((x, i) => { const L = 4 - legs[i]; R(g, x + stride * (i & 1 ? 1 : -1), y + 11, 2, L + bob, lo); R(g, x + stride * (i & 1 ? 1 : -1), y + 10 + L + bob, 2, 1, INK); });
    R(g, 7, y, 14, 12, B); R(g, 7, y + 10, 14, 2, lo); R(g, 19, y + 3, 2, 8, lo); R(g, 7, y + 2, 1, 8, hi); // the box
    const ay = pose === 'win' ? y - 3 : y + 5 + (ph === 1 ? 1 : 0), by = pose === 'win' ? y - 3 : y + 5 + (ph === 3 ? 1 : 0); R(g, 4, ay, 3, 4, B); R(g, 4, ay, 3, 1, hi); R(g, 21, by, 3, 4, lo); R(g, 21, by, 3, 1, B);
    // helmet with bobble
    R(g, 6, y - 2, 16, 5, H); R(g, 8, y - 4, 12, 2, H); R(g, 10, y - 5, 8, 1, H); R(g, 9, y - 4, 5, 1, '#fff'); R(g, 20, y - 2, 2, 5, HL); R(g, 6, y + 2, 16, 1, HL); R(g, 6, y + 3, 1, 4, H); R(g, 21, y + 3, 1, 4, HL); R(g, 13, y - 7, 2, 2, HL); ell(g, 14, y - 9, 2, 2, pom); R(g, 13, y - 10, 1, 1, '#fff');
    if (dir === 3) { R(g, 9, y + 3, 10, 6, G.shade(B, -.15)); G.spark(g, 14, y + 6, 3, hi); return; }
    const e = '#1b1210', ex = dir === 0 ? 3 : dir === 1 ? -3 : 0, a = 10 + ex, b = 16 + ex;
    if (pose === 'win') for (const x of [a, b]) { R(g, x - 1, y + 5, 1, 2, e); R(g, x, y + 4, 2, 1, e); R(g, x + 2, y + 5, 1, 2, e); }
    else if (pose === 'ash') for (const x of [a, b]) { R(g, x - 1, y + 4, 4, 4, '#fff'); R(g, x, y + 5, 1, 2, e); }
    else { R(g, a, y + 4, 2, 4, e); R(g, b, y + 4, 2, 4, e); }
  });
}
function makeArt() {
  const A = { b: TEAM.map((_, t) => ({ walk: [0, 1, 2, 3].map(d => [0, 1, 2, 3].map(f => bomberSprite(t, d, f))), win: [0, 1].map(f => bomberSprite(t, 2, f, 'win')), ash: [0, 1].map(f => bomberSprite(t, 2, f, 'ash')) })) };
  // bombs: round, shiny, with a thinking spinner on the front
  A.bomb = [0, 1, 2, 3, 4, 5].map(f => art(24, 26, g => { const r = [6, 7, 7, 8, 7, 7][f]; ell(g, 12, 16, r, r, '#2a2c42'); ell(g, 11, 14, r - 2, r - 2, '#474c6e'); ell(g, 9, 12, 2, 2, '#dfe6ff'); R(g, 11, 16 - r - 3, 3, 3, '#8b8f9f'); G.line(g, 13, 16 - r - 3, 16, 16 - r - 5, '#e8c98a'); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + f * TAU / 36; G.line(g, 13, 17, 13 + Math.cos(a) * 3.4, 17 + Math.sin(a) * 3.4, i === f ? '#fff' : '#ff9a5a'); } }));
  A.duck = [0, 1, 2, 3, 4, 5].map(f => art(24, 26, g => { const q = [0, 1, 1, 2, 1, 1][f]; ell(g, 11, 18, 8 + (q >> 1), 6, '#ffd23f'); ell(g, 9, 16, 5, 3, '#fff08a'); ell(g, 14, 10 - (q >> 1), 5, 5, '#ffd23f'); R(g, 18, 10 - (q >> 1), 5, 3, '#ff8a2a'); R(g, 15, 8 - (q >> 1), 2, 3, INK); poly(g, [3, 18, 1, 10, 8, 14], '#ffd23f'); R(g, 13, 2, 3, 3, '#8b8f9f'); })); // rubber duck debugging
  A.spark = [0, 1, 2].map(i => art(12, 12, g => { G.spark(g, 6, 6, [3, 5, 4][i], ['#fff', '#ffe34a', '#ff8a2a'][i]); R(g, 5, 5, 2, 2, '#fff'); }, null));
  // flames, four sizes, as overlapping tongues
  const layers = [['#e4302c', 8], ['#ff8a1f', 6], ['#ffd83a', 4], ['#ffffff', 2]];
  A.fl = [0, 1, 2, 3].map(k => { const s = [.55, .85, 1, .6][k], mk = fn => art(16, 16, fn, null), wob = (i, w) => Math.round(Math.sin(i * 1.3 + k * 2) * w);
    const beam = (g, tip) => { for (const [c, w0] of layers) for (let x = 0; x < 16; x++) { let w = w0 * s; if (tip) w *= Math.sqrt(Math.max(0, 1 - ((x + (w0 < 8 ? 2 : 0)) / 16) ** 2.4)); w = Math.max(0, w + (w0 > 2 ? wob(x, 1) * .7 : 0)); if (w > .5) R(g, x, 8 - Math.round(w), 1, Math.round(w) * 2, c); } };
    const h = mk(g => beam(g, false)), e = mk(g => beam(g, true)), rot = (im, a) => mk(g => { g.translate(8, 8); g.rotate(a); g.translate(-8, -8); g.drawImage(im, 0, 0); }), c = mk(g => { for (const [cl, w0] of layers) { const w = w0 * s; ell(g, 8, 8, w, w, cl); R(g, 0, 8 - Math.round(w * .92), 16, Math.round(w * .92) * 2, cl); R(g, 8 - Math.round(w * .92), 0, Math.round(w * .92) * 2, 16, cl); } if (k === 1 || k === 2) G.text(g, 'rm', 5, 6, { small: true, color: '#c0301c' }); });
    return { c, h, v: rot(h, Math.PI / 2), e: [e, rot(e, Math.PI), rot(e, Math.PI / 2), rot(e, -Math.PI / 2)] }; });
  // power-ups
  const card = (c, fn) => art(16, 16, g => { R(g, 0, 0, 16, 16, INK); R(g, 1, 1, 14, 14, '#fff'); R(g, 2, 2, 12, 12, c); R(g, 2, 2, 12, 5, G.shade(c, .25)); fn(g); }, null);
  A.item = {
    bomb: card('#3f7fe0', g => { ell(g, 7, 9, 4, 4, INK); ell(g, 6, 8, 1, 1, '#fff'); G.line(g, 9, 5, 12, 3, '#ffe34a'); }), fire: card('#e8842a', g => { poly(g, [8, 2, 13, 9, 11, 14, 5, 14, 3, 9, 6, 8], '#e4302c'); poly(g, [8, 6, 11, 11, 9, 14, 6, 14, 5, 10], '#ffe34a'); R(g, 7, 11, 2, 3, '#fff'); }),
    speed: card('#2fae8a', g => { R(g, 4, 4, 4, 5, '#e4302c'); R(g, 4, 8, 8, 3, '#e4302c'); R(g, 4, 11, 9, 1, '#fff'); R(g, 1, 6, 2, 1, '#fff'); R(g, 1, 9, 2, 1, '#fff'); R(g, 4, 4, 4, 1, '#ff9a8a'); }), kick: card('#a05ad8', g => { R(g, 3, 3, 3, 7, C.clay); R(g, 3, 9, 6, 3, '#fff'); ell(g, 11, 8, 2, 2, INK); R(g, 8, 4, 1, 2, '#ffe34a'); R(g, 13, 4, 1, 2, '#ffe34a'); }),
    skull: card('#4a4458', g => { R(g, 4, 3, 8, 7, '#f4f4fa'); R(g, 5, 10, 6, 3, '#f4f4fa'); R(g, 5, 5, 2, 3, '#a02ac0'); R(g, 9, 5, 2, 3, '#a02ac0'); R(g, 6, 11, 1, 2, INK); R(g, 9, 11, 1, 2, INK); }), gold: card('#ffc928', g => { G.spark(g, 8, 8, 5, '#a94f20'); R(g, 7, 7, 2, 2, '#fff'); })
  };
  A.trophy = art(18, 20, g => { R(g, 5, 2, 8, 8, '#ffc928'); R(g, 6, 2, 2, 8, '#fff2a0'); R(g, 6, 10, 6, 2, '#d8921c'); R(g, 2, 3, 3, 2, '#ffc928'); R(g, 2, 5, 1, 3, '#ffc928'); R(g, 3, 7, 2, 1, '#ffc928'); R(g, 13, 3, 3, 2, '#d8921c'); R(g, 15, 5, 1, 3, '#d8921c'); R(g, 13, 7, 2, 1, '#d8921c'); R(g, 8, 12, 2, 3, '#d8921c'); R(g, 5, 15, 8, 3, '#8a3b25'); R(g, 5, 15, 8, 1, '#cf6d45'); });
  A.notrophy = G.tint(A.trophy, '#3a3050');
  A.face = TEAM.map(T => [0, 1].map(d => art(16, 14, g => { R(g, 3, 5, 10, 7, d ? '#5a5058' : T.col); R(g, 2, 3, 12, 3, d ? '#7a7078' : T.hat); R(g, 4, 2, 8, 1, d ? '#7a7078' : T.hat); if (d) { for (const x of [5, 9]) { R(g, x, 7, 1, 1, '#fff'); R(g, x + 1, 8, 1, 1, '#fff'); R(g, x, 9, 1, 1, '#fff'); R(g, x + 2, 7, 1, 1, '#fff'); R(g, x + 2, 9, 1, 1, '#fff'); } } else { R(g, 5, 7, 2, 3, INK); R(g, 9, 7, 2, 3, INK); } })));
  A.ghost = art(16, 18, g => { ell(g, 8, 9, 6, 6, '#fff'); R(g, 2, 9, 13, 5, '#fff'); for (let i = 0; i < 3; i++) R(g, 2 + i * 5, 14, 3, 2, '#fff'); R(g, 5, 8, 2, 3, INK); R(g, 10, 8, 2, 3, INK); ell(g, 8, 2, 5, 1, '#ffe34a'); });
  A.tiles = ARENAS.map((Z, z) => tiles(Z, z));
  return A;
}
/* one set of 16x16 tiles for each arena */
function tiles(Z, z) {
  const T = {}, [fa, fb] = Z.floor, [h, hh, hd] = Z.hard, [s, sh, sd] = Z.soft;
  T.floor = [0, 1].map(k => art(16, 16, g => { R(g, 0, 0, 16, 16, k ? fb : fa); if (z === 0) { for (const [x, y] of k ? [[3, 5], [10, 11]] : [[6, 3], [12, 9], [3, 12]]) { R(g, x, y, 1, 2, '#7fdc62'); R(g, x + 2, y + 1, 1, 2, '#3f9a3c'); } if (k) { R(g, 11, 4, 2, 2, '#fff'); R(g, 11, 4, 1, 1, '#ffe34a'); } } if (z === 1) { G.line(g, 2, 10, 8, 4, '#d8f0fc'); if (k) G.line(g, 9, 13, 13, 9, '#d8f0fc'); R(g, 15, 0, 1, 16, '#8cbade'); R(g, 0, 15, 16, 1, '#8cbade'); } if (z === 2) { R(g, 0, 0, 16, 1, '#7c5a62'); R(g, 0, 15, 16, 1, '#4a323a'); if (k) { R(g, 3, 7, 10, 1, '#4a323a'); R(g, 3, 9, 10, 1, '#4a323a'); R(g, 5, 7, 3, 1, '#ff8a2a'); } else { R(g, 2, 2, 1, 1, '#8a6a72'); R(g, 13, 2, 1, 1, '#8a6a72'); R(g, 2, 13, 1, 1, '#8a6a72'); R(g, 13, 13, 1, 1, '#8a6a72'); } } }, null));
  T.hard = art(16, 16, g => { R(g, 0, 0, 16, 16, hd); R(g, 1, 0, 14, 14, h); R(g, 1, 0, 14, 2, hh); R(g, 1, 0, 2, 13, hh); R(g, 13, 2, 2, 12, G.shade(h, -.2)); if (z === 0) { R(g, 4, 4, 8, 7, G.shade(h, -.1)); R(g, 4, 4, 8, 1, G.shade(h, -.35)); G.spark(g, 8, 7, 3, hh); } if (z === 1) { R(g, 1, 0, 14, 5, '#fff'); for (const x of [2, 6, 11]) R(g, x, 5, 2, 2, '#fff'); R(g, 4, 9, 8, 2, hd); } if (z === 2) { for (let x = 3; x < 13; x += 3) { R(g, x, 3, 2, 10, hh); R(g, x + 2, 3, 1, 10, hd); } R(g, 1, 13, 14, 1, '#ff6a2a'); } }, null);
  T.soft = art(16, 16, g => { R(g, 0, 0, 16, 16, sd); if (z === 0) { for (const [x, y, w] of [[1, 1, 8], [10, 1, 5], [1, 6, 3], [5, 6, 8], [14, 6, 1], [1, 11, 8], [10, 11, 5]]) { R(g, x, y, w, 4, s); R(g, x, y, w, 1, sh); } } if (z === 1) { R(g, 1, 1, 14, 13, s); R(g, 1, 1, 14, 2, sh); R(g, 1, 1, 2, 12, sh); ell(g, 8, 9, 3, 2, '#4a86b8'); R(g, 5, 11, 1, 2, '#4a86b8'); R(g, 11, 11, 1, 2, '#4a86b8'); R(g, 6, 5, 1, 2, '#4a86b8'); R(g, 10, 5, 1, 2, '#4a86b8'); G.line(g, 10, 3, 13, 6, '#fff'); } if (z === 2) { R(g, 1, 1, 14, 13, s); R(g, 1, 1, 14, 1, sh); R(g, 4, 4, 8, 7, INK); R(g, 5, 5, 6, 5, '#2a2c42'); G.text(g, 'IF', 5, 5, { small: true, color: '#7ee0a0' }); for (let i = 0; i < 4; i++) { R(g, 2 + i * 4, 2, 1, 1, '#ffd23f'); R(g, 2 + i * 4, 12, 1, 2, '#ffd23f'); } } }, null);
  T.burn = [0, 1, 2, 3].map(f => art(16, 16, g => { g.drawImage(T.soft, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .55; R(g, 0, 0, 16, 16, ['#fff', '#ffb02a', '#e4302c', '#3a1a1c'][f]); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < f * 26; i++) R(g, (i * 7) % 16, (i * 11 + (i >> 4) * 3) % 16, 2, 2, '#000'); }, null));
  const [w, wh, wd] = Z.wall; T.wall = art(16, 16, g => { R(g, 0, 0, 16, 16, w); R(g, 0, 0, 16, 2, wh); R(g, 0, 14, 16, 2, wd); R(g, 0, 7, 16, 1, wd); R(g, 0, 8, 16, 1, wh); R(g, 7, 2, 1, 5, wd); R(g, 8, 2, 1, 5, wh); R(g, 1, 9, 1, 5, wh); R(g, 0, 9, 1, 5, wd); }, null);
  // the whole board's backdrop, minus soft blocks
  T.board = art(256, 224, g => {
    for (let y = 0; y < 14; y++) for (let x = -1; x < 17; x++) g.drawImage(T.wall, x * 16 + 8, y * 16);
    R(g, OX - 3, OY - 3, GW * 16 + 6, GH * 16 + 6, wd); R(g, OX - 2, OY - 2, GW * 16 + 4, GH * 16 + 4, wh);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) g.drawImage(T.floor[(x + y) & 1], OX + x * 16, OY + y * 16);
    if (z === 0) for (const x of [6, 236]) for (let i = 0; i < 5; i++) { ell(g, x + 6, 48 + i * 38, 8, 7, '#2f7a34'); ell(g, x + 4, 45 + i * 38, 5, 4, '#5fc84e'); R(g, x + 8, 44 + i * 38, 2, 2, '#ff8ac0'); }
    if (z === 1) for (let x = 0; x < 256; x += 8) { const l = 3 + (x * 7 % 9); poly(g, [x, 16, x + 6, 16, x + 3, 16 + l], '#e8f8ff'); }
    if (z === 2) for (const x of [2, 238]) for (let i = 0; i < 4; i++) { R(g, x + 1, 40 + i * 46, 14, 30, '#1c1420'); for (let k = 0; k < 6; k++) R(g, x + 3, 43 + i * 46 + k * 4, 10, 2, k % 2 ? '#ff8a2a' : '#e4302c'); }
  }, null);
  return T;
}

/* ================================================================ tunes (all original) */
const rep = (s, n) => Array(n).fill(s).join(' ');
const pump = r => r.split(' ').map(n => `${n}2:2 ${n}2:1 ${n}2:1 ${n}3:2 ${n}2:2 -:2 ${n}2:2 ${n}3:2 ${n}2:2`).join(' ');
const CH = { Am: 'A3 C4 E4', F: 'A3 C4 F4', G: 'B3 D4 G4', E: 'G#3 B3 E4', Dm: 'A3 D4 F4', C: 'G3 C4 E4', Em: 'G3 B3 E4', Bb: 'Bb3 D4 F4', Gm: 'G3 Bb3 D4', D: 'A3 D4 F#4', A: 'A3 C#4 E4' };
const chop = s => s.split(' ').map(c => { const k = CH[c].split(' ').join('+'); return `-:2 ${k}:1 -:1 -:2 ${k}:2 -:2 ${k}:1 -:1 ${k}:2 -:2`; }).join(' ');
const roll = s => s.split(' ').map(c => { const [a, b, d] = CH[c].split(' '); return `${a}:1 ${b} ${d} ${b} ${a} ${b} ${d} ${b} ${a} ${b} ${d} ${b} ${a} ${b} ${d} ${b}`; }).join(' ');
const up = s => s.replace(/([A-G][#b]?)(\d)/g, (_, n, o) => n + (+o + 1)); // an octave higher
const SONGS = {
  title: { bpm: 138, ch: [
    { wave: 'pulse25', vol: .15, notes: 'A4:2 A4:1 C5:1 E5:2 D5 C5:4 A4:2 G4 | F4:2 A4 C5 F5 E5:6 -:2 | G4:2 G4:1 B4:1 D5:2 G5 F5:4 D5:2 B4 | C5:3 D5 E5:2 G#4:4 B4:4 | A4:2 A4:1 C5:1 E5:2 A5 G5:4 E5:2 C5 | F5:3 E5 C5:2 A4:4 C5:4 | D5:3 F5 A5:2 G#5:3 E5 B4:2 | A4:10 -:6' },
    { wave: 'pulse12', vol: .07, notes: chop('Am F G E Am F Dm Am') }, { wave: 'tri', vol: .28, notes: pump('A F G E A F D A') }, { wave: 'drums', vol: .2, notes: rep('k:2 h s h k k s o', 8) }] },
  battle: { bpm: 146, ch: [
    { wave: 'pulse25', vol: .13, notes: 'E5:2 -:1 E5:1 G5:2 E5 D5:3 C5:1 D5:4 | E5:2 -:1 E5:1 A5:2 G5 E5:4 -:4 | F5:2 -:1 F5:1 A5:2 F5 E5:3 D5:1 C5:4 | B4:2 D5 G5 F5 E5:4 D5:4 | E5:2 -:1 E5:1 G5:2 E5 D5:3 C5:1 A4:4 | C5:2 D5 E5 G5 A5:4 G5:4 | F5:3 E5 D5:2 F5:3 A5 G5:2 | E5:4 C5:4 A4:4 -:4 |' +
      'A5:6 G5:2 E5:4 C5:4 | D5:6 E5:2 F5:4 A5:4 | G5:6 E5:2 C5:4 E5:4 | B4:8 G#4:4 B4:4 | A5:3 A5 G5:2 A5:4 C6:4 | B5:3 A5 G5:2 D5:4 G5:4 | F5:2 E5 D5 C5 B4 C5 D5 E5 | A4:12 -:4' },
    { wave: 'pulse12', vol: .06, notes: roll('C Am F G C Am Dm Am Am Dm C E F G Dm Am') }, { wave: 'tri', vol: .28, notes: pump('C A F G C A D A A D C E F G D A') },
    { wave: 'drums', vol: .2, notes: rep('kh:2 h s h k h s oh | kh:2 h s k k h s s:1 s', 8) }] },
  frost: { bpm: 126, ch: [
    { wave: 'pulse12', vol: .14, notes: 'D5:4 A4:2 F5 E5:4 D5:2 C5 | D5:6 F5:2 A5:8 | Bb5:4 A5:2 F5 G5:4 F5:2 D5 | E5:12 -:4 | D5:4 A4:2 F5 G5:4 A5:2 C6 | Bb5:6 A5:2 F5:8 | G5:4 F5:2 E5 C#5:4 E5:4 | D5:12 -:4 | D5:6 F5:2 Bb5:4 A5:4 | C6:6 A5:2 F5:8 | Bb5:4 G5:4 D5:4 G5:4 | F5:6 E5:2 D5:8 | D5:6 F5:2 D6:4 Bb5:4 | C6:4 A5:4 F5:4 A5:4 | G5:4 Bb5:2 A5 G5:4 F5:4 | E5:8 C#5:4 E5:4' },
    { wave: 'tri', vol: .12, notes: up(roll('Dm Dm Bb C Dm Bb A Dm Bb F Gm Dm Bb F Gm A')) }, { wave: 'tri', vol: .28, notes: pump('D D Bb C D Bb A D Bb F G D Bb F G A') }, { wave: 'drums', vol: .17, notes: rep('k:2 h h s h k s o', 8) }] },
  forge: { bpm: 156, ch: [
    { wave: 'saw', vol: .13, notes: 'E4:2 E4:1 E4 G4:2 E4 A4 G4 E4 D4 | E4:2 E4:1 E4 G4:2 B4 D5:4 B4:4 | C5:2 C5:1 C5 B4:2 A4 G4 A4 B4 G4 | F#4:4 A4:4 B4:8 | E5:2 E5:1 E5 D5:2 B4 G4 A4 B4 D5 | E5:4 G5:4 F#5:4 D5:4 | C5:2 B4 A4 C5 B4 A4 G4 B4 | E4:12 -:4 | G4:6 E4:2 G4:4 C5:4 | A4:6 F#4:2 A4:4 D5:4 | B4:6 G4:2 B4:4 D5:4 | E5:6 D5:2 B4:8 | G4:2 G4:1 G4 C5:2 E5 D5:4 C5:4 | A4:2 A4:1 A4 C5:2 E5 G5:4 E5:4 | F#5:3 E5:3 D5:2 A4:4 D5:4 | E5:4 D5:2 B4 G4:4 B4:4' },
    { wave: 'pulse12', vol: .07, notes: chop('Em Em Am D Em C Am Em C D G Em C Am D Em') }, { wave: 'tri', vol: .3, notes: pump('E E A D E C A E C D G E C A D E') }, { wave: 'drums', vol: .22, notes: rep('k:2 k s h k k s o', 8) }] },
  hurry: { bpm: 184, ch: [{ wave: 'pulse25', vol: .13, notes: 'A5:1 -:1 A5:1 -:1 G#5:1 -:1 A5:1 -:1 C6:2 A5 E5 A5 | Bb5:1 -:1 Bb5:1 -:1 A5:1 -:1 Bb5:1 -:1 D6:2 Bb5 F5 Bb5 | A5:1 -:1 A5:1 -:1 G#5:1 -:1 A5:1 -:1 E6:2 C6 A5 E5 | F5:2 E5 D5 F5 E5 G#5 B5 E6 | D5:2 F5 A5 D6 C6 A5 F5 D5 | C5 E5 G5 C6 Bb5 G5 E5 C5 | Bb4 D5 F5 Bb5 A5 F5 D5 Bb4 | B5:1 -:1 B5:1 -:1 B5:2 G#5 E5 G#5 B5 D6' }, { wave: 'tri', vol: .3, notes: rep('A2:2', 8) + ' ' + rep('Bb2:2', 8) + ' ' + rep('A2:2', 8) + ' D2:2 D2 D2 D2 E2 E2 E2 E2 ' + ['D2', 'C3', 'Bb2', 'E2'].map(n => rep(n + ':2', 8)).join(' ') }, { wave: 'drums', vol: .22, notes: rep('kh:2 sh', 16) }] },
  win: { bpm: 150, ch: [{ wave: 'pulse25', vol: .15, notes: 'C5:2 C5:1 C5 E5:2 G5 F5 A5 G5:4 | C6:3 B5 A5:2 B5 G5 C6:4' }, { wave: 'pulse12', vol: .1, notes: 'E4:2 E4:1 E4 G4:2 C5 C5 F5 E5:4 | E5:3 D5 F5:2 G5 D5 E5:4' }, { wave: 'tri', vol: .28, notes: 'C3:8 F3:4 C3:4 | C3:4 F3:4 G3:4 C3:4' }] },
  end: { bpm: 124, ch: [
    { wave: 'pulse25', vol: .14, notes: 'G4:2 C5 E5 G5 E5:4 C5:4 | A4:2 C5 F5 A5 G5:8 | F5:3 E5 D5:2 B4:4 D5:4 | E5:12 -:4 | G4:2 C5 E5 G5 C6:4 G5:4 | A5:3 G5 F5:2 E5:4 D5:4 | F5:2 E5 D5 B4 G4:4 B4:4 | C5:12 -:4' },
    { wave: 'pulse12', vol: .07, notes: chop('C F G C C F G C') }, { wave: 'tri', vol: .26, notes: pump('C F G C C F G C') }, { wave: 'drums', vol: .16, notes: rep('kh:2 h s h', 16) }] }
};

/* ================================================================ the cartridge */
SS.register({
  id: 'bomber', title: "Bomberclawd '93", homage: 'Super Bomberman', year: 1993, genre: 'Friendship ending', plastic: '#e8e2d4',
  blurb: 'Four Clawds enter. One Clawd merges. Fifty megabits of sudo rm! Multitap not included, nor invented.',
  controls: [['up/down/left/right', 'Move. With the boot, walk into a bomb to kick it'], ['b', 'Drop a bomb, then leave (hold to fast forward once you are out)'], ['a', "Taunt: You're absolutely right! Stuns whoever is near"]],
  cheats: [{ id: 'duck', code: 'up down up down a', name: 'Rubber duck debugging' }],
  label(g, w, h) {
    g.imageSmoothingEnabled = false; G.bands(g, 0, 0, w, h, ['#7a1420', '#c0281c', '#e4522a', '#ff8a2a', '#ffc23a', '#ffe98a']);
    for (let i = 0; i < 20; i++) if (i & 1) { const a = i / 20 * TAU + .1; g.globalAlpha = .35; poly(g, [128, 110, 128 + Math.cos(a) * 260, 110 + Math.sin(a) * 260, 128 + Math.cos(a + .2) * 260, 110 + Math.sin(a + .2) * 260], '#fff2a0'); g.globalAlpha = 1; }
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; ell(g, 128 + Math.cos(a) * 92, 126 + Math.sin(a) * 50, 26, 22, i & 1 ? '#fff6d0' : '#ffd23f'); } ell(g, 128, 126, 96, 54, '#fff6d0'); ell(g, 128, 126, 82, 44, '#fff');
    const A = [bomberSprite(1, 0, 1), bomberSprite(3, 1, 1), bomberSprite(2, 1, 3), bomberSprite(0, 2, 1, 'win')]; G.blit(g, A[0], 6, 84, { scale: 3 }); G.blit(g, A[1], 170, 84, { scale: 3 }); G.blit(g, A[2], 146, 72, { scale: 2 }); G.blit(g, A[3], 72, 66, { scale: 4 });
    const L = logo('BOMBER', 6, ['#fff', '#fff2a0', '#ffd23f', '#ff9a1f', '#e4302c']), M = logo("CLAWD '93", 3, ['#fff', '#bcd4ff', '#4f86e8', '#2f49c9']); g.drawImage(L, 128 - L.width / 2, 2); g.drawImage(M, 128 - M.width / 2, 50);
    R(g, 0, 176, w, 16, INK); G.text(g, '1-1 PLAYERS! CHMOD 777 FUN!', 128, 180, { align: 'center', color: '#ffe34a' });
  },
  create(api) {
    const W = 256, H = 224, A = makeArt(), LOGO = logo('BOMBER', 6, ['#fff', '#fff2a0', '#ffd23f', '#ff9a1f', '#e4302c']), LOGO2 = logo("CLAWD '93", 3, ['#fff', '#bcd4ff', '#4f86e8', '#2f49c9']);
    let mode = 'title', t = 0, demo = false, level = 1, arena = 0, wins = [0, 0, 0, 0], score = 0, round = 1;
    let grid = [], item = [], fl = [], drops = null, bombs = [], P = [], fx = [], pops = [], clock = 0, hurry = 0, spiral = [], spi = 0, over = 0, winner = -1, shake = 0, falls = [], ff = false, blasts = 0;
    let ducks = false, sudo = false, party = 0, newBest = false, endT = 0, contT = 0, bestTaunt = 0, pity = 0;
    const at = (x, y) => y * GW + x, inb = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH, tx = p => G.clamp(Math.floor(p.x / 16), 0, GW - 1), ty = p => G.clamp(Math.floor(p.y / 16), 0, GH - 1);
    const pop = (s, x, y, c = '#fff', life = 60) => { if (pops.length < 14) pops.push({ s, x, y, c, t: 0, life }); };
    const puff = (x, y, vx, vy, life, kind, o) => { if (fx.length < 140) fx.push({ x, y, vx, vy, t: 0, life, kind, ...o }); };

    /* ---------- a round */
    function newRound() {
      const Z = ARENAS[arena]; grid = new Uint8Array(GW * GH); item = new Array(GW * GH).fill(null); fl = new Array(GW * GH).fill(null); bombs = []; fx = []; pops = []; falls = []; clock = 100 * 60; hurry = 0; spi = 0; over = 0; winner = -1; shake = 0; ff = false; blasts = 0;
      const free = new Set(); for (const [x, y] of [[0, 0], [1, 0], [0, 1], [12, 0], [11, 0], [12, 1], [0, 10], [1, 10], [0, 9], [12, 10], [11, 10], [12, 9]]) free.add(at(x, y));
      const soft = []; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const i = at(x, y); if (x & 1 && y & 1) grid[i] = 1; else if (!free.has(i) && Math.random() < .62) { grid[i] = 2; soft.push(i); } }
      drops = {}; const bag = [...Array(9).fill('bomb'), ...Array(9).fill('fire'), ...Array(6).fill('speed'), ...Array(Z.kick ? 1 : 3).fill('kick'), ...Array(3).fill('skull'), 'gold']; for (let i = soft.length - 1; i > 0; i--) { const j = api.irand(0, i);[soft[i], soft[j]] = [soft[j], soft[i]]; } bag.forEach((b, i) => { if (soft[i] != null) drops[soft[i]] = b; });
      const S = [[0, 0], [12, 0], [0, 10], [12, 10]]; P = TEAM.map((T, i) => ({ i, x: S[i][0] * 16 + 8, y: S[i][1] * 16 + 8, d: 2, f: 0, mv: false, sp: 1.05, max: 1, fire: Z.fire, kick: !!Z.kick, out: 0, alive: true, dead: 0, curse: null, ct: 0, bub: null, bt: 0, ai: i > 0 || demo ? { next: null, wait: api.irand(10, 50), step: 0, bad: null } : null, idle: 0, inv: 0, last: 0 }));
      const gift = demo ? 0 : pity + (level === 0 ? 1 : 0); P[0].max += gift; P[0].fire += gift; // a hotfix for the struggling
      if (sudo && !demo) Object.assign(P[0], { max: 8, fire: 8, kick: true, sp: 1.7 });
      // hurry-up spiral, clockwise from the top left, all the way in
      spiral = []; for (let r = 0; r < 6; r++) { for (let x = r; x < GW - r; x++) spiral.push([x, r]); for (let y = r + 1; y < GH - r; y++) spiral.push([GW - 1 - r, y]); for (let x = GW - 2 - r; x >= r; x--) spiral.push([x, GH - 1 - r]); for (let y = GH - 2 - r; y > r; y--) spiral.push([r, y]); } { const seen = new Set(); spiral = spiral.filter(([x, y]) => y < GH && !seen.has(at(x, y)) && seen.add(at(x, y))); } spiral = spiral.filter(([x, y]) => grid[at(x, y)] !== 1);
    }
    const tune = () => hurry ? SONGS.hurry : [SONGS.battle, SONGS.frost, SONGS.forge][arena];
    function title() { mode = 'title'; t = 0; demo = false; api.music(SONGS.title); }
    function startArena(n, again) { arena = n; pity = again ? Math.min(3, pity + 1) : 0; wins = [again ? wins[0] : 0, 0, 0, 0]; round = 1; mode = 'intro'; t = 0; newRound(); api.music(null); api.sfx('door'); }
    function startRound() { newRound(); mode = 'ready'; t = 0; }

    /* ---------- bombs and what they do */
    const bombAt = (x, y) => bombs.find(b => Math.floor(b.x / 16) === x && Math.floor(b.y / 16) === y);
    function rays(x, y, r, cb) { cb(x, y, 4, 0); for (let d = 0; d < 4; d++) for (let k = 1; k <= r; k++) { const X = x + DX[d] * k, Y = y + DY[d] * k; if (!inb(X, Y)) break; const c = grid[at(X, Y)]; if (c === 1) break; cb(X, Y, d, k === r ? 1 : 0); if (c >= 2) break; } }
    function plant(p, quiet) {
      const x = tx(p), y = ty(p); if (!p.alive || p.out >= p.max || (p.curse === 'mute' && !quiet) || bombAt(x, y) || grid[at(x, y)] || fl[at(x, y)]) return false;
      bombs.push({ x: x * 16 + 8, y: y * 16 + 8, t: p.curse === 'hot' ? 70 : FUSE, r: p.fire, o: p.i, vx: 0, vy: 0, born: 0 }); p.out++; if (!demo || p.i === 0) api.tone({ wave: 'tri', f: 190, f2: 110, d: .09, v: .3 }); return true;
    }
    function explode(b) {
      const x = G.clamp(Math.floor(b.x / 16), 0, GW - 1), y = G.clamp(Math.floor(b.y / 16), 0, GH - 1); b.gone = true; const o = P[b.o]; if (o) o.out = Math.max(0, o.out - 1); blasts++; shake = Math.min(8, shake + 3); let broke = 0;
      rays(x, y, b.r, (X, Y, d, tip) => {
        const i = at(X, Y), c = grid[i]; if (c === 2) { grid[i] = 3; fl[i] = null; burnT[i] = 24; broke++; if (b.o === 0) score += 10; for (let k = 0; k < 4; k++) puff(X * 16 + 8, Y * 16 + 8, api.rand(-1.4, 1.4), api.rand(-2, -.3), 24, 'chip', { g: .12, c: ARENAS[arena].soft[k % 3] }); return; } if (c === 3) return;
        if (item[i]) { if (!item[i].safe) { item[i] = null; puff(X * 16 + 8, Y * 16 + 8, 0, 0, 14, 'spark'); } }
        const f = fl[i]; if (f && d !== 4) { f.t = 0; f.kind = f.kind === 'c' || f.axis !== d >> 1 ? 'c' : f.kind === 'tip' && !tip ? 'mid' : f.kind; f.o = b.o; } else fl[i] = { t: 0, kind: d === 4 ? 'c' : tip ? 'tip' : 'mid', axis: d >> 1, d, o: b.o };
        const q = bombAt(X, Y); if (q && q !== b && !q.gone && q.t > 5) { q.t = 5; q.chain = (b.chain || 0) + 1; if (q.chain === 3) pop('MERGE CONFLICT!', 128 - OX, 60, '#ffe34a', 70); }
      });
      api.sfx('boom'); if (broke > 2 && b.o === 0) pop('SUDO RM -RF', b.x, b.y - 14, '#ffe34a');
    }
    const burnT = {};
    function stepBombs() {
      for (const b of bombs) {
        b.t--; b.born++; const sx = Math.sign(b.vx), sy = Math.sign(b.vy);
        if (sx || sy) { const cx = Math.floor(b.x / 16), cy = Math.floor(b.y / 16), mx = cx * 16 + 8, my = cy * 16 + 8, past = (b.x - mx) * sx + (b.y - my) * sy >= -2.6, nx = cx + sx, ny = cy + sy; const wall = !inb(nx, ny) || grid[at(nx, ny)] || bombs.some(q => q !== b && Math.floor(q.x / 16) === nx && Math.floor(q.y / 16) === ny) || P.some(p => p.alive && tx(p) === nx && ty(p) === ny); if (past && wall) { b.x = mx; b.y = my; b.vx = b.vy = 0; api.tone({ wave: 'tri', f: 210, f2: 130, d: .08, v: .32 }); } else { b.x += b.vx; b.y += b.vy; if (item[at(Math.floor(b.x / 16), Math.floor(b.y / 16))]) item[at(Math.floor(b.x / 16), Math.floor(b.y / 16))] = null; } }
        const i = at(G.clamp(Math.floor(b.x / 16), 0, GW - 1), G.clamp(Math.floor(b.y / 16), 0, GH - 1)); if (fl[i] && b.t > 5) b.t = 5;
      }
      for (const b of bombs) if (b.t <= 0 && !b.gone) explode(b); bombs = bombs.filter(b => !b.gone);
      for (let i = 0; i < fl.length; i++) { if (fl[i] && ++fl[i].t > BURN) fl[i] = null; if (grid[i] === 3 && --burnT[i] <= 0) { grid[i] = 0; if (drops[i]) { item[i] = { k: drops[i], t: 0 }; delete drops[i]; } } if (item[i]) item[i].t++; }
    }

    /* ---------- walking: lane-centred with corner sliding, so doorways never snag you */
    const open = (p, x, y) => inb(x, y) && grid[at(x, y)] === 0 && (!bombAt(x, y) || (tx(p) === x && ty(p) === y));
    function walk(p, d) {
      let sp = p.sp; if (p.curse === 'slow') sp = .5; const dx = DX[d], dy = DY[d], X = tx(p), Y = ty(p), cx = X * 16 + 8, cy = Y * 16 + 8, off = dx ? p.y - cy : p.x - cx, to = dx ? (cx - p.x) * dx : (cy - p.y) * dy, ahead = open(p, X + dx, Y + dy); p.d = d;
      if (ahead || to > .01) { const s = Math.min(Math.abs(off), sp); if (dx) p.y -= Math.sign(off) * s; else p.x -= Math.sign(off) * s; const go = Math.abs(off) > 5 ? sp * .5 : sp, st = ahead ? go : Math.min(go, to); p.x += dx * st; p.y += dy * st; return true; }
      const side = Math.sign(off); if (Math.abs(off) > 2.2 && open(p, X + (dx ? 0 : side), Y + (dx ? side : 0)) && open(p, X + dx + (dx ? 0 : side), Y + dy + (dx ? side : 0))) { if (dx) p.y += side * sp; else p.x += side * sp; return true; }
      const b = inb(X + dx, Y + dy) && bombAt(X + dx, Y + dy); if (b && p.kick && !b.vx && !b.vy) { b.vx = dx * 2.6; b.vy = dy * 2.6; api.sfx('bounce'); if (p.i === 0) score += 5; }
      return false;
    }
    function human(p) {
      const h = DIRS.map(b => api.held(b)), nw = DIRS.findIndex(b => api.pressed(b)); if (nw >= 0) p.last = nw; let list = [p.last, 0, 1, 2, 3].filter((d, i, a) => h[d] && a.indexOf(d) === i); if (p.curse === 'flip') list = list.map(d => d ^ 1);
      p.mv = false; for (const d of list) if (walk(p, d)) { p.mv = true; break; } if (list.length && !p.mv) p.d = list[0];
      if (list.length || api.pressed('b')) p.idle = 0; else if (++p.idle === 420) bubble(p, api.pick(['PERCOLATING...', 'CLAUDING...', 'MOONWALKING...', 'NOODLING...'])); if (api.pressed('b')) p.want = 8; if (p.want > 0) { p.want--; if (plant(p)) p.want = 0; else if (!p.want) { api.tone({ wave: 'square', f: 200, f2: 140, d: .06, v: .16 }); if (p.curse === 'mute') pop('429: NO BOMBS', p.x, p.y - 18, '#e08aff', 40); } } if (api.pressed('a') && t - bestTaunt > 40) { bestTaunt = t; bubble(p, "YOU'RE ABSOLUTELY RIGHT!"); api.sfx('blip'); const o = P.find(q => q.i && q.alive && Math.hypot(q.x - p.x, q.y - p.y) < 70); if (o) { o.ai.wait = 26; bubble(o, 'GREAT QUESTION!'); } }
    }
    const bubble = (p, s) => { p.bub = s; p.bt = 80; };

    /* ---------- CPU brains */
    function danger(extra) { // for each tile: when flames first arrive and when they are gone
      const from = new Float32Array(GW * GH).fill(1e9), to = new Float32Array(GW * GH); const list = bombs.map(b => ({ x: Math.floor(b.x / 16), y: Math.floor(b.y / 16), r: b.r, t: b.t })); if (extra) list.push(extra);
      const cells = list.map(b => { const c = []; rays(b.x, b.y, b.r, (X, Y) => c.push(at(X, Y))); return c; });
      for (let n = 0; n < 3; n++) for (let a = 0; a < list.length; a++) for (let b = 0; b < list.length; b++) if (a !== b && list[b].t > list[a].t + 6 && cells[a].includes(at(list[b].x, list[b].y))) list[b].t = list[a].t + 6;
      list.forEach((b, i) => { for (const c of cells[i]) { from[c] = Math.min(from[c], b.t); to[c] = Math.max(to[c], b.t + BURN); } });
      for (let i = 0; i < fl.length; i++) if (fl[i]) { from[i] = 0; to[i] = Math.max(to[i], BURN - fl[i].t); }
      if (hurry) for (let k = 0; k < 26 && spi + k < spiral.length; k++) { const [x, y] = spiral[spi + k], i = at(x, y), w = k * 9; if (w < from[i]) from[i] = w; to[i] = 1e9; } else if (clock < 43 * 60) for (let k = 0; k < 8; k++) { const [x, y] = spiral[k]; from[at(x, y)] = Math.min(from[at(x, y)], 60); to[at(x, y)] = 1e9; }
      return { from, to };
    }
    const Q = new Int16Array(GW * GH);
    function flood(p, D, block) { // reachable tiles with step counts, never stepping where flames will be
      const st = 16 / (p.curse === 'slow' ? .5 : p.sp), dist = new Int16Array(GW * GH).fill(-1), prev = new Int16Array(GW * GH).fill(-1), s = at(tx(p), ty(p)); let a = 0, b = 0; Q[b++] = s; dist[s] = 0;
      while (a < b) { const i = Q[a++], x = i % GW, y = i / GW | 0; for (let d = 0; d < 4; d++) { const X = x + DX[d], Y = y + DY[d]; if (!inb(X, Y)) continue; const j = at(X, Y); if (dist[j] >= 0 || grid[j] || j === block || bombAt(X, Y)) continue; const T = (dist[i] + 1) * st; if (T + st * .8 > D.from[j] && T - st * .8 < D.to[j]) continue; dist[j] = dist[i] + 1; prev[j] = i; Q[b++] = j; } }
      return { dist, prev, s, n: b };
    }
    const safeIn = (F, D) => { let best = -1, bd = 99; for (let i = 0; i < GW * GH; i++) if (F.dist[i] >= 0 && F.dist[i] < bd && D.from[i] > 1e8) { bd = F.dist[i]; best = i; } return best; };
    const firstStep = (F, g) => { let i = g; while (F.prev[i] >= 0 && F.prev[i] !== F.s) i = F.prev[i]; return i; };
    function worth(p, x, y, L) { let v = 0; rays(x, y, p.fire, (X, Y) => { if (grid[at(X, Y)] === 2) v += 9; for (const q of P) if (q !== p && q.alive && tx(q) === X && ty(q) === Y) v += 8 + L.trap * 8; }); return v; }
    function think(p) {
      const L = p.ai.boost || LEVELS[level], X = tx(p), Y = ty(p), here = at(X, Y), D = danger(), F = flood(p, D), ai = p.ai; ai.next = null;
      if (D.from[here] < 1e8) { // something is about to happen here
        if (Math.random() < L.miss * .35 && D.from[here] > 50) { ai.wait = 12; return; } const g = safeIn(F, D); if (g >= 0) { ai.next = firstStep(F, g); return; }
        let best = here, bt = D.from[here]; for (let d = 0; d < 4; d++) { const j = inb(X + DX[d], Y + DY[d]) ? at(X + DX[d], Y + DY[d]) : -1; if (j >= 0 && open(p, X + DX[d], Y + DY[d]) && D.from[j] > bt && !fl[j]) { bt = D.from[j]; best = j; } } if (best !== here) ai.next = best; else ai.wait = 4; return;
      }
      const canBomb = p.out < p.max && p.curse !== 'mute' && !bombAt(X, Y); let v = canBomb ? worth(p, X, Y, L) : 0;
      if (canBomb && (v > 0 || (L.trap && Math.random() < .3))) { // would I survive my own idea?
        const mine = { x: X, y: Y, r: p.fire, t: p.curse === 'hot' ? 70 : FUSE }, D2 = danger(mine), F2 = flood(p, D2), out = safeIn(F2, D2);
        if (out < 0) ai.bad = { ...ai.bad, [here]: t + 240 }; // no way out of here: look for a better spot
        else { let kill = false; if (Math.random() < L.trap) for (const q of P) if (q !== p && q.alive && Math.abs(q.x - p.x) + Math.abs(q.y - p.y) < 90) { if (D2.from[at(tx(q), ty(q))] < 1e8) { const E = flood(q, D2, here); if (safeIn(E, D2) < 0) kill = true; } }
          if (kill || (v > 0 && Math.random() < L.plant)) { if (plant(p)) { ai.next = firstStep(F2, out); if (Math.random() < L.slip * [1.6, 1.2, 1][arena]) { ai.next = null; ai.nap = 126; bubble(p, api.pick(['CLAUDING...', 'PERCOLATING...', 'HMM...'])); } // everyone gets lost in thought sometimes
          if (kill && Math.random() < .4) bubble(p, api.pick(['I TOOK THE LIBERTY...', 'LET ME FIX THAT', 'REFACTORING YOU'])); return; } } }
      }
      let best = -1, bs = -1e9; const near = P.filter(q => q !== p && q.alive).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      for (let i = 0; i < GW * GH; i++) { if (F.dist[i] < 0 || D.from[i] < 1e8) continue; const x = i % GW, y = i / GW | 0, it = item[i]; let s = -F.dist[i] * 1.6 + Math.random() * 2; if (it) s += it.k === 'skull' ? -14 : 24; if (!(ai.bad && ai.bad[i] > t)) s += Math.min(30, worth(p, x, y, L)); if (near) s -= (Math.abs(x - tx(near)) + Math.abs(y - ty(near))) * (.25 + L.trap * .35); if (hurry || clock < 48 * 60) s -= (Math.abs(x - 6) + Math.abs(y - 5)) * 2; if (i === here) s -= 3; if (s > bs) { bs = s; best = i; } }
      if (best >= 0 && best !== here) { ai.next = firstStep(F, best); if (L.miss && Math.random() < L.miss) ai.wait = api.irand(6, 26); } else ai.wait = 8 + L.wait; if (L.wait && Math.random() < .25) ai.wait += L.wait; if (level === 2 && ai.wait > 7 && Math.random() < .1) bubble(p, 'THINKING...');
    }
    function robot(p) {
      const ai = p.ai; p.mv = false; if (ai.nap > 0) { ai.nap--; return; } if (p.curse === 'verbose' && t % 20 === 0) plant(p, true);
      if (ai.wait > 0 && ai.next == null) { ai.wait--; if (ai.wait % 6 === 0) { const D = danger(); if (D.from[at(tx(p), ty(p))] < 1e8 && Math.random() > (ai.boost || LEVELS[level]).miss) ai.wait = 0; } return; }
      if (ai.next == null) { ai.wait = 0; think(p); ai.step = 0; if (ai.next == null) return; }
      const x = ai.next % GW, y = ai.next / GW | 0, gx = x * 16 + 8, gy = y * 16 + 8, dx = gx - p.x, dy = gy - p.y; if (Math.abs(dx) + Math.abs(dy) < p.sp + .1 || ++ai.step > 60) { if (ai.step <= 60) { p.x = gx; p.y = gy; } ai.next = null; return; }
      if (!open(p, x, y) || (fl[ai.next] && !fl[at(tx(p), ty(p))])) { ai.next = null; const cx = tx(p) * 16 + 8, cy = ty(p) * 16 + 8; p.x += G.clamp(cx - p.x, -p.sp, p.sp); p.y += G.clamp(cy - p.y, -p.sp, p.sp); return; }
      p.mv = walk(p, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 1) : dy > 0 ? 2 : 3);
    }

    /* ---------- people */
    const LAST = [['OUT OF CONTEXT', 'SEGFAULT', "I STAND CORRECTED"], ['REBASED!', '403 FORBIDDEN'], ['LINT ERROR!', 'NOT IN MY BRANCH'], ['HALLUCINATED A GAP', "YOU'RE RIGHT..."]];
    function kill(p, by) {
      if (!p.alive || p.inv) return; p.alive = false; p.dead = 1; p.by = by; p.mv = false; api.sfx('die'); pop(api.pick(LAST[p.i]), p.x, p.y - 20, TEAM[p.i].hat, 80); if (by === 0 && p.i) { score += 100; pop('+100', p.x, p.y - 6, '#ffe34a'); }
      const have = [...Array(p.max - 1).fill('bomb'), ...Array(Math.max(0, p.fire - ARENAS[arena].fire)).fill('fire')].slice(0, 3); const spots = []; for (let i = 0; i < GW * GH; i++) if (!grid[i] && !item[i] && !fl[i] && !bombAt(i % GW, i / GW | 0)) spots.push(i); for (const k of have) if (spots.length) { const i = spots.splice(api.irand(0, spots.length - 1), 1)[0]; item[i] = { k, t: 0, from: [p.x, p.y] }; }
      if (p.i === 0 && !demo) { api.music(null); }
    }
    // a human peeking 2 or 3 pixels past a corner is a graze, not a death
    const grazing = p => { const X = tx(p), Y = ty(p), ox = p.x - X * 16 - 8, oy = p.y - Y * 16 - 8, ok = (x, y) => inb(x, y) && !grid[at(x, y)] && !fl[at(x, y)]; return Math.abs(ox) >= 5 && ok(X + Math.sign(ox), Y) || Math.abs(oy) >= 5 && ok(X, Y + Math.sign(oy)); };
    function stepPeople() {
      for (const p of P) {
        if (p.bt) p.bt--; if (!p.alive) { p.dead++; continue; } if (p.ai) robot(p); else human(p); p.f += p.mv ? .1 + p.sp * .07 : 0; if (!p.mv) p.f = 0;
        const i = at(tx(p), ty(p)), it = item[i]; if (it && it.t > 4) { item[i] = null; take(p, it.k); }
        if (p.curse && --p.ct <= 0) p.curse = null; if (p.curse === 'verbose' && !p.ai && t % 14 === 0) plant(p, true);
        if (p.curse) for (const q of P) if (q !== p && q.alive && !q.curse && Math.abs(q.x - p.x) + Math.abs(q.y - p.y) < 11 && p.ct < 540) { q.curse = p.curse; q.ct = p.ct; p.curse = null; pop('CURSE DELEGATED', q.x, q.y - 18, '#e08aff'); break; }
        if (fl[i] && fl[i].t < BURN - 6 && !(sudo && p.i === 0 && !demo) && !(!p.ai && grazing(p))) kill(p, fl[i].o); if (grid[i] && p.alive) kill(p, -1);
      }
    }
    function take(p, k) {
      const me = p.i === 0; if (me) { score += 20; api.sfx(k === 'skull' ? 'error' : 'powerup'); }
      if (k === 'bomb') p.max = Math.min(8, p.max + 1); if (k === 'fire') p.fire = Math.min(8, p.fire + 1); if (k === 'speed') p.sp = Math.min(2.1, p.sp + .2); if (k === 'kick') p.kick = true; if (k === 'gold') { p.fire = 8; p.max = Math.min(8, p.max + 1); if (me) score += 1000; pop('GOLDEN PROMPT!', p.x, p.y - 18, '#ffe34a'); }
      if (k === 'skull') { const c = api.pick(CURSES); p.curse = c[0]; p.ct = 600; pop(c[1], p.x, p.y - 18, '#e08aff', 90); } else if (me && k !== 'gold') pop({ bomb: 'BOMB UP', fire: 'FIRE UP', speed: 'SPEED UP', kick: 'KICK!' }[k], p.x, p.y - 18, '#7dffb0', 40);
    }
    function stepHurry() {
      if (!hurry && clock <= 42 * 60) { hurry = 1; api.say('Hurry up!', { pitch: 1.2, rate: 1.2 }); api.sfx('error'); api.music(SONGS.hurry); }
      if (hurry) { hurry++; if (hurry > 100 && hurry % 9 === 0 && spi < spiral.length && !over) { const [x, y] = spiral[spi++]; falls.push({ x, y, t: 0 }); } }
      for (const f of falls) { f.t++; if (f.t === 14) { const i = at(f.x, f.y); grid[i] = 1; item[i] = null; fl[i] = null; delete drops[i]; const b = bombAt(f.x, f.y); if (b) { b.gone = true; if (P[b.o]) P[b.o].out = Math.max(0, P[b.o].out - 1); } for (const p of P) if (p.alive && tx(p) === f.x && ty(p) === f.y) { p.inv = 0; kill(p, -1); } bombs = bombs.filter(q => !q.gone); shake = Math.max(shake, 2); api.tone({ wave: 'noise', f: 900, f2: 300, d: .08, v: .2 }); } } falls = falls.filter(f => f.t < 16);
    }
    function stepRound() {
      if (!over) clock--; stepPeople(); stepBombs(); stepHurry(); if (shake) shake--;
      const live = P.filter(p => p.alive); if (!over && (live.length <= 1 || clock <= 0)) { over = 1; } if (over) { over++; if (over === 100) { winner = live.length === 1 ? live[0].i : -1; if (winner >= 0) { P[winner].won = 1; if (!demo) api.music(SONGS.win, { loop: false }); if (winner === 0) score += 500; } } if (over > 220) endRound(); }
    }
    function endRound() { if (demo) { title(); return; } if (winner >= 0) wins[winner]++; mode = 'score'; t = 0; if (winner < 0) api.sfx('back'); }
    function afterScore() {
      round++; if (wins[0] >= 2) { score += 2000; if (arena < 2) startArena(arena + 1); else { mode = 'ending'; t = 0; endT = 0; score += 5000 * (level + 1); newBest = api.score(score); api.complete(); api.music(SONGS.end); } } else if (wins.some(w => w >= 2)) { mode = 'lose'; t = 0; contT = 10; newBest = api.score(score); api.music(null); api.sfx('lose'); } else startRound();
    }
    function bits() { for (const q of fx) { q.t++; q.x += q.vx; q.y += q.vy; q.vy += q.g || 0; } fx = fx.filter(q => q.t < q.life); for (const q of pops) { q.t++; if (q.t < 24) q.y -= .5; } pops = pops.filter(q => q.t < q.life); }

    /* ================================================================ drawing */
    function drawBoard(g) {
      const T = A.tiles[arena], Z = ARENAS[arena], sx = shake ? (t & 1 ? 1 : -1) * Math.min(2, shake >> 1) : 0, X0 = OX + sx, Y0 = OY; g.drawImage(T.board, 0, 0);
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
        const i = at(x, y), c = grid[i], X = X0 + x * 16, Y = Y0 + y * 16; if (c === 1) g.drawImage(T.hard, X, Y); else if (c === 2) g.drawImage(T.soft, X, Y); else if (c === 3) g.drawImage(T.burn[G.clamp(3 - (burnT[i] / 6 | 0), 0, 3)], X, Y);
        if (!c && (y === 0 || grid[i - GW])) { R(g, X, Y, 16, 3, Z.dark); for (let k = 0; k < 16; k += 2) R(g, X + k, Y + 3, 1, 1, Z.dark); }
        const it = item[i]; if (it && !c) { const u = Math.min(1, it.t / 20), b = (it.t >> 4) & 1 && it.t > 20 ? 1 : 0; if (it.from && u < 1) { g.drawImage(A.item[it.k], Math.round(G.lerp(it.from[0] - 8, x * 16, u) + X0), Math.round(G.lerp(it.from[1] - 8, y * 16, u) - Math.sin(u * Math.PI) * 30 + Y0)); } else { R(g, X + 1, Y + 14, 14, 2, Z.dark); g.drawImage(A.item[it.k], X, Y - b); if ((it.t >> 2) % 14 === 0) R(g, X + 3, Y + 2 - b, 3, 1, '#fff'); } }
      }
      for (const b of bombs) { const f = [0, 1, 3, 5][(b.t < 40 ? t >> 2 : t >> 3) & 3], im = (ducks ? A.duck : A.bomb)[f], X = Math.round(b.x) + X0, Y = Math.round(b.y) + Y0; g.globalAlpha = .35; ell(g, X, Y + 6, 7, 2, '#000'); g.globalAlpha = 1; g.drawImage(im, X - 12, Y - 17 - (b.born < 8 ? 4 - (b.born >> 1) : 0)); g.drawImage(A.spark[(t >> 2) % 3], X - (ducks ? 4 : 1), Y - 21); if (b.t < 30 && (b.t >> 2) & 1) { g.globalAlpha = .4; ell(g, X, Y - 1, 7, 7, '#ff5a2a'); g.globalAlpha = 1; } }
      for (let i = 0; i < fl.length; i++) { const f = fl[i]; if (!f || grid[i]) continue; const k = f.t < 4 ? 0 : f.t < 10 ? 1 : f.t < 24 ? 2 - ((f.t >> 2) & 1) : f.t < 29 ? 1 : 3, S = A.fl[k], X = X0 + (i % GW) * 16, Y = Y0 + (i / GW | 0) * 16; g.drawImage(f.kind === 'c' ? S.c : f.kind === 'tip' ? S.e[f.d] : f.axis ? S.v : S.h, X, Y); }
      for (const f of falls) { const X = X0 + f.x * 16, Y = Y0 + f.y * 16; g.globalAlpha = .4; ell(g, X + 8, Y + 9, 3 + f.t * .4, 2 + f.t * .3, '#000'); g.globalAlpha = 1; if (f.t < 14) g.drawImage(T.hard, X, Y - (14 - f.t) * 9); }
      for (const q of fx) { const X = Math.round(q.x) + X0, Y = Math.round(q.y) + Y0; if (q.kind === 'chip') { R(g, X - 2, Y - 2, 4, 3, INK); R(g, X - 1, Y - 2, 3, 2, q.c); } else if (q.kind === 'spark') g.drawImage(A.spark[Math.min(2, q.t / 5 | 0)], X - 6, Y - 6); }
      for (const p of [...P].sort((a, b) => a.y - b.y)) drawBomber(g, p, X0, Y0);
      for (const p of P) if (p.bt && p.alive) { const w = G.width(p.bub, { small: true }) + 7, X = G.clamp(Math.round(p.x + X0 - w / 2), 4, W - w - 4), Y = Math.max(19, Math.round(p.y + Y0 - 36)); R(g, X - 1, Y - 1, w + 2, 11, INK); R(g, X, Y, w, 9, '#fff'); R(g, Math.round(p.x) + X0 - 1, Y + 9, 3, 3, '#fff'); G.text(g, p.bub, X + 4, Y + 2, { small: true, color: INK }); }
      for (const q of pops) { const w = G.width(q.s, { small: true }) / 2 + 3; G.text(g, q.s, G.clamp(q.x + X0, w, W - w), Math.max(20, q.y + Y0), { align: 'center', small: true, color: q.c, outline: INK }); }
    }
    function drawBomber(g, p, X0, Y0) {
      const X = Math.round(p.x) + X0, Y = Math.round(p.y) + Y0, B = A.b[p.i]; if (!p.alive) { if (p.dead < 50) { g.drawImage(B.ash[(p.dead >> 2) & 1], X - 14 + (p.dead < 24 && p.dead & 2 ? 1 : 0), Y - 21); } else if (p.dead < 120) { g.globalAlpha = Math.max(0, 1 - (p.dead - 50) / 70); g.drawImage(A.ghost, X - 8 + Math.round(Math.sin(p.dead * .12) * 4), Y - 14 - Math.round((p.dead - 50) * .6)); g.globalAlpha = 1; } return; }
      g.globalAlpha = .35; ell(g, X, Y + 7, 8, 2, '#000'); g.globalAlpha = 1; const im = p.won ? B.win[(t >> 3) & 1] : B.walk[p.d][Math.floor(p.f) % 4]; g.drawImage(im, X - 14, Y - 21); if (p.curse && (t >> 2) & 1) { g.globalAlpha = .65; g.drawImage(im.cur || (im.cur = G.tint(im, '#8a2ac0')), X - 14, Y - 21); g.globalAlpha = 1; }
      if (p.i === 0 && !demo && mode === 'ready') { const b = Math.round(Math.sin(t * .2) * 2); poly(g, [X - 5, Y - 34 + b, X + 5, Y - 34 + b, X, Y - 27 + b], INK); poly(g, [X - 4, Y - 33 + b, X + 4, Y - 33 + b, X, Y - 28 + b], '#ffe34a'); G.text(g, 'YOU', X, Y - 42 + b, { align: 'center', small: true, color: '#ffe34a', outline: INK }); }
      if (sudo && p.i === 0 && !demo) { const k = t % 20; if (k < 12) g.drawImage(A.spark[k >> 2], X - 6 + Math.round(Math.sin(t) * 10), Y - 20 + (k & 7)); }
    }
    function hud(g) {
      R(g, 0, 0, W, 17, INK); R(g, 0, 15, W, 1, '#ffb02a'); const xs = [3, 55, 157, 209]; P.forEach((p, i) => { const x = xs[i]; R(g, x - 1, 1, 46, 13, '#3a2636'); g.drawImage(A.face[i][p.alive ? 0 : 1], x, 0); for (let k = 0; k < 2; k++) { const X = x + 19 + k * 12, on = wins[i] > k; R(g, X, 3, 9, 9, on ? '#ffc928' : '#21121e'); if (on) { R(g, X, 3, 9, 1, '#fff2a0'); G.spark(g, X + 4, 7, 3, '#a94f20'); } } });
      const s = Math.max(0, Math.ceil(clock / 60)), warn = s <= 42 && (t >> 4) & 1; R(g, 106, 1, 46, 13, '#0c0710'); G.text(g, (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'), 129, 4, { align: 'center', color: warn ? '#ff4a3a' : '#7dffb0' });
      const p = P[0]; if (p && !demo) { R(g, 24, 212, 208, 11, INK); G.text(g, `BOMB ${p.max}  FIRE ${p.fire}  SPEED ${Math.round((p.sp - 1.05) / .2) + 1}  ${p.kick ? 'KICK' : '----'}`, 30, 215, { small: true, color: '#ffe34a' }); G.text(g, p.curse ? CURSES.find(c => c[0] === p.curse)[1].split(':')[0] : 'SCORE ' + score, 226, 215, { small: true, align: 'right', color: p.curse ? '#e08aff' : '#fff' }); }
    }
    function banner(g, s, c, y = 104, k = 1) { const h = Math.round(28 * k); R(g, 0, y - h / 2 + 7, W, h, INK); R(g, 0, y - h / 2 + 8, W, 1, c); R(g, 0, y + h / 2 + 5, W, 1, c); if (k >= 1) G.text(g, s, 128, y, { align: 'center', scale: 2, color: c, shadow: '#7a1420' }); }
    function rays2(g, c1, c2, cx, cy) { R(g, 0, 0, W, H, c1); for (let i = 0; i < 16; i += 2) { const a = i / 16 * TAU + t * .004; poly(g, [cx, cy, cx + Math.cos(a) * 300, cy + Math.sin(a) * 300, cx + Math.cos(a + TAU / 16) * 300, cy + Math.sin(a + TAU / 16) * 300], c2); } }
    function drawTitle(g) {
      rays2(g, '#e4522a', '#f0702f', 128, 100); for (let i = 0; i < 7; i++) { const x = ((i * 44 - t * .4) % 308 + 308) % 308 - 26, y = 118 + (i * 13) % 20; ell(g, x, y, 26, 18, '#ffb23a'); ell(g, x - 3, y - 3, 20, 13, '#ffd86a'); } R(g, 0, 134, W, 90, '#ffb23a');
      const T = A.tiles[0], o = (t >> 1) % 32; for (let x = -1; x < 9; x++) for (let y = 0; y < 5; y++) for (let k = 0; k < 2; k++) g.drawImage(T.floor[(k + y) & 1], x * 32 + k * 16 - o + 32 - 32, 150 + y * 16); R(g, 0, 149, W, 1, '#2f7a34'); for (let x = 0; x < 10; x++) g.drawImage(T.soft, x * 32 - o, 134);
      const f = (t >> 2) & 3; [[1, 44], [2, 170], [3, 212]].forEach(([i, x], k) => { G.blit(g, A.b[i].walk[0][(f + k) & 3], x - 28, 122 - (k === 1 ? 6 : 0), { scale: 2 }); }); G.blit(g, A.b[0].walk[0][f], 72, 98, { scale: 3 }); const bx = 28 - ((t >> 1) % 2), im = (ducks ? A.duck : A.bomb)[(t >> 3) % 6]; G.blit(g, im, bx - 32, 140, { scale: 2 }); g.drawImage(A.spark[(t >> 2) % 3], bx - 6, 138);
      const d = t < 30 ? -80 + t * 80 / 30 : 0, w = t < 60 && t > 28 ? Math.round(Math.sin(t) * (60 - t) / 8) : 0; g.drawImage(LOGO, 128 - LOGO.width / 2, 8 + d + w); g.drawImage(LOGO2, 128 - LOGO2.width / 2 + (t < 40 ? (40 - t) * 8 : 0), 60);
      R(g, 0, 194, W, 30, INK); R(g, 0, 194, W, 1, '#ffb02a'); if ((t >> 4) & 1 || t < 40) G.text(g, 'PRESS ' + api.btn('start') + ' OR ' + api.btn('b'), 128, 199, { align: 'center', color: '#fff' }); G.text(g, 'BEST ' + api.best() + '   1-1 PLAYERS   (C) 1993 CLAWDSOFT', 128, 213, { align: 'center', small: true, color: '#ffb02a' });
    }
    function drawMenu(g) {
      rays2(g, '#24407a', '#2c4d92', 128, 112); G.text(g, 'CHOOSE YOUR OPPONENTS', 128, 18, { align: 'center', color: '#ffe34a', outline: INK }); G.text(g, 'MODEL SIZE:', 128, 34, { align: 'center', small: true, color: '#fff', shadow: INK });
      LEVELS.forEach((L, i) => { const on = i === level, y = 46 + i * 34; G.panel(g, 28, y, 200, 30, { fill: on ? '#c0401c' : '#1a2a5a', edge: on ? '#ffe34a' : '#7a90c8' }); G.text(g, L.name, 74, y + 6, { color: on ? '#fff' : '#a8b8e0' }); G.text(g, L.note, 74, y + 18, { small: true, color: on ? '#ffe9b0' : '#7a90c8' }); G.blit(g, A.b[i + 1].walk[2][on ? (t >> 3) & 3 : 0], 36, y, {}); for (let k = 0; k < 3; k++) { const X = 200 + k * 9; ell(g, X, y + 10, 4, 4, INK); ell(g, X, y + 10, 3, 3, k <= i ? '#ffe34a' : on ? '#7a2410' : '#0f1a3c'); } if (on) G.text(g, '>', 17, y + 11, { color: '#ffe34a', outline: INK }); });
      G.panel(g, 28, 152, 200, 44, { fill: '#1a2a5a', edge: '#7a90c8' }); G.text(g, api.btn('b') + ': DROP A BOMB. THEN HIDE ROUND A CORNER.', 128, 159, { align: 'center', small: true, color: '#fff' }); G.text(g, 'BREAK BLOCKS, GRAB CARDS, LAST CLAWD WINS.', 128, 170, { align: 'center', small: true, color: '#fff' }); G.text(g, 'FIRST TO 2 TROPHIES TAKES THE ARENA. 3 ARENAS.', 128, 181, { align: 'center', small: true, color: '#fff' }); G.text(g, 'UP/DOWN: PICK   ' + api.btn('b') + ': GO', 128, 206, { align: 'center', color: '#7dffb0', outline: INK });
    }
    function drawScore(g) {
      rays2(g, '#3a1c5a', '#48246c', 128, 112); G.text(g, winner < 0 ? 'DRAW GAME' : TEAM[winner].name + ' WINS!', 128, 14, { align: 'center', scale: 2, color: winner < 0 ? '#fff' : '#ffe34a', outline: INK }); G.text(g, ARENAS[arena].name + '  ROUND ' + round, 128, 36, { align: 'center', small: true, color: '#e0c8ff' });
      P.forEach((p, i) => { const y = 48 + i * 36, on = i === winner; G.panel(g, 24, y, 208, 33, { fill: on ? '#c0401c' : '#24123c', edge: on ? '#ffe34a' : '#6a4a90' }); g.drawImage(on ? A.b[i].win[(t >> 3) & 1] : A.b[i].walk[2][0], 32, y + 2); G.text(g, TEAM[i].name, 66, y + 13, { color: '#fff', shadow: INK }); if (i === 0) G.text(g, 'YOU', 100, y + 15, { small: true, color: '#7dffb0' }); for (let k = 0; k < 2; k++) { const got = wins[i] > k, fresh = on && k === wins[i] - 1; const s = fresh && t < 24 ? 1 + (24 - t) / 12 : 1; G.blit(g, got ? A.trophy : A.notrophy, 158 + k * 34, y + 17, { ax: .5, ay: .5, scale: s }); } });
      if (winner < 0) G.text(g, 'EVERYBODY LOSES. VERY EFFICIENT.', 128, 198, { align: 'center', small: true, color: '#e0c8ff' }); if (t > 50 && (t >> 4) & 1) G.text(g, api.btn('b') + ': NEXT', 128, 208, { align: 'center', color: '#7dffb0', outline: INK });
    }
    const CREDITS = [['LEAD DEMOLITION', 'SUDO'], ['PATHFINDING', 'BREADTH FIRST, REGRETS LATER'], ['BLAST RADIUS', 'APPROVED BY NOBODY'], ['RUBBER DUCK', 'LISTENED TO EVERYTHING'], ['LOST MULTITAP', 'STILL UNDER THE BED'], ['NO BACKUPS WERE', 'AVAILABLE']];
    function drawEnding(g) {
      rays2(g, '#2f63dc', '#4a86f0', 128, 120); for (let i = 0; i < 40; i++) { const x = (i * 53 + Math.sin(t * .03 + i) * 8) % W, y = ((i * 37 + t * (1 + i % 3 * .3)) % 240) - 10; R(g, x, y, 3, (t + i * 5) % 16 < 8 ? 3 : 1, ['#ffe34a', '#ff5f8f', '#7dffb0', '#fff'][i % 4]); }
      G.text(g, 'CHAMPION!', 128, 12, { align: 'center', scale: 3, color: '#ffe34a', outline: '#7a1420' }); R(g, 78, 136, 100, 60, '#cf6d45'); R(g, 78, 136, 100, 3, '#f0a176'); R(g, 78, 192, 100, 4, '#8a3b25'); R(g, 30, 158, 48, 38, '#a8543a'); R(g, 30, 158, 48, 3, '#e89468'); R(g, 178, 166, 48, 30, '#a8543a'); R(g, 178, 166, 48, 3, '#e89468'); G.text(g, '1', 128, 152, { align: 'center', scale: 3, color: '#ffe34a', shadow: '#5a2418' }); G.text(g, '2', 54, 170, { align: 'center', scale: 2, color: '#fff', shadow: '#5a2418' }); G.text(g, '3', 202, 175, { align: 'center', scale: 2, color: '#fff', shadow: '#5a2418' });
      G.blit(g, A.b[0].win[(t >> 3) & 1], 86, 52, { scale: 3 }); G.blit(g, A.b[1].walk[2][0], 26, 102, { scale: 2 }); G.blit(g, A.b[2].win[(t >> 4) & 1], 174, 110, { scale: 2 }); G.blit(g, A.trophy, 184, 56 + Math.round(Math.sin(t * .1) * 3), { scale: 2 }); G.blit(g, A.b[3].ash[(t >> 4) & 1], 4, 172, {});
      R(g, 0, 196, W, 28, INK); const c = CREDITS[(endT / 150 | 0) % CREDITS.length]; if (endT < 220) G.text(g, 'ALL BRANCHES MERGED. BY FORCE.', 128, 200, { align: 'center', color: '#fff' }); else { G.text(g, c[0] + ': ' + c[1], 128, 201, { align: 'center', small: true, color: '#fff' }); } G.text(g, `SCORE ${score}${newBest ? ' NEW BEST!' : ''}` + (endT > 120 && (t >> 4) & 1 ? '   ' + api.btn('start') + ': TITLE' : ''), 128, 212, { align: 'center', small: true, color: '#ffe34a' });
    }

    title();
    return {
      update() {
        t++; bits(); const go = api.pressed('b') || api.pressed('start');
        if (mode === 'title') { if (go && t > 20) { api.sfx('select'); mode = 'menu'; t = 0; } else if (t > 900) { demo = true; arena = api.irand(0, 2); wins = [0, 0, 0, 0]; newRound(); mode = 'play'; t = 0; } }
        else if (mode === 'menu') { if (api.repeat('down')) { level = (level + 1) % 3; api.sfx('move'); } if (api.repeat('up')) { level = (level + 2) % 3; api.sfx('move'); } if (go && t > 4) { api.sfx('select'); score = 0; startArena(0); } else if (api.pressed('select')) title(); }
        else if (mode === 'intro') { if (t > 170 || (go && t > 30)) { mode = 'ready'; t = 0; } }
        else if (mode === 'ready') { if (t === 2) api.sfx('blip'); if (t === 60) { api.sfx('select'); api.say('Go!', { pitch: 1.2 }); } if (t > 74) { mode = 'play'; t = 0; api.music(tune()); } }
        else if (mode === 'play') {
          if (demo) { if (api.input.any()) { title(); return; } stepRound(); if (t > 2400) title(); return; }
          stepRound(); if (!P[0].alive && P[0].dead > 60 && mode === 'play') { if (api.held('b')) { ff = true; for (let i = 0; i < 3 && mode === 'play'; i++) stepRound(); } else ff = false; }
        } else if (mode === 'score') { if (t > 300 || (go && t > 40)) afterScore(); }
        else if (mode === 'lose') { if (t % 60 === 0) { contT--; if (contT >= 0) api.sfx('blip'); } if (go && t > 30 && contT >= 0) { score = 0; api.sfx('select'); startArena(arena, true); } else if (t > 30 && (contT < -2 || api.pressed('select') || (contT < 0 && go))) { api.sfx('back'); title(); } }
        else if (mode === 'ending') { endT++; if (go && endT > 120) title(); }
      },
      draw(g) {
        if (mode === 'title') drawTitle(g); else if (mode === 'menu') drawMenu(g); else if (mode === 'score') drawScore(g); else if (mode === 'ending') drawEnding(g);
        else if (mode === 'intro') { const T = A.tiles[arena], Z = ARENAS[arena], o = t % 32; R(g, 0, 0, W, H, INK); for (let y = -1; y < 8; y++) for (let x = -1; x < 9; x++) { g.drawImage(T.floor[0], x * 32 + o, y * 32 + o); g.drawImage(T.floor[1], x * 32 + 16 + o, y * 32 + o); g.drawImage((x + y) & 1 ? T.hard : T.soft, x * 32 + o, y * 32 + 16 + o); g.drawImage(T.floor[0], x * 32 + 16 + o, y * 32 + 16 + o); } g.globalAlpha = .45; R(g, 0, 0, W, H, INK); g.globalAlpha = 1; const k = Math.min(1, t / 14); R(g, 0, 70, W * k, 74, INK); R(g, 0, 72, W * k, 2, '#ffb02a'); R(g, 0, 140, W * k, 2, '#ffb02a'); if (k === 1) { G.text(g, 'ARENA ' + (arena + 1) + ' OF 3', 128, 82, { align: 'center', small: true, color: '#ffb02a' }); G.text(g, Z.name, 128, 94, { align: 'center', scale: 2, color: '#fff', shadow: '#c0281c' }); G.text(g, Z.sub, 128, 118, { align: 'center', small: true, color: '#ffe9b0' }); G.text(g, pity ? 'HOTFIX APPLIED: +' + pity + ' BOMB, +' + pity + ' FIRE. TROPHY KEPT.' : 'FIRST TO 2 TROPHIES', 128, 129, { align: 'center', small: true, color: '#7dffb0' }); } for (let i = 0; i < 4; i++) G.blit(g, A.b[i].walk[0][(t >> 2) & 3], ((t * 2 + i * 44) % 330) - 60, 156, { scale: 2 }); }
        else if (mode === 'lose') { R(g, 0, 0, W, H, '#160a1c'); for (let i = 0; i < 12; i++) { const y = (i * 41 + t * .3) % 240; R(g, (i * 67) % W, H - y, 2, 2, '#4a2a5a'); } const w = wins.findIndex(x => x >= 2); G.text(g, 'GAME OVER', 128, 24, { align: 'center', scale: 3, color: '#ff5a3a', outline: '#4a0d1c' }); G.blit(g, A.b[0].ash[(t >> 4) & 1], 60, 66, { scale: 3 }); if (w > 0) { G.blit(g, A.b[w].win[(t >> 3) & 1], 150, 94, { scale: 2 }); G.text(g, TEAM[w].name + ' TOOK THE ARENA', 128, 164, { align: 'center', color: TEAM[w].hat }); } if (contT >= 0) { G.text(g, 'CONTINUE? ' + contT, 128, 180, { align: 'center', color: '#fff' }); G.text(g, api.btn('b') + ': GIT RESET --HARD', 128, 192, { align: 'center', color: '#7dffb0' }); G.text(g, api.btn('select') + ': QUIT', 128, 203, { align: 'center', small: true, color: '#8a6a9a' }); } else G.text(g, 'PROCESS EXITED WITH CODE 1', 128, 180, { align: 'center', color: '#fff' }); G.text(g, 'TIP: BOMBS ARE ALSO DANGEROUS TO YOU', 128, 214, { align: 'center', small: true, color: '#8a6a9a' }); }
        else { drawBoard(g); hud(g); if (mode === 'ready') banner(g, t < 60 ? 'READY...' : 'GO!', '#ffe34a', 104, Math.min(1, t / 8)); if (hurry > 0 && hurry < 110) { const x = 320 - hurry * 6 + (hurry > 32 && hurry < 80 ? (hurry - 32) * 6 : hurry >= 80 ? 288 : 0); G.text(g, 'HURRY UP!', x, 96, { align: 'center', scale: 3, color: (t >> 2) & 1 ? '#ffe34a' : '#ff5a3a', outline: INK }); }
          if (over > 100 && !demo) banner(g, winner < 0 ? 'DRAW!' : TEAM[winner].name + (winner ? ' WINS' : ' WINS!!'), winner < 0 ? '#fff' : TEAM[winner].hat, 104, Math.min(1, (over - 100) / 8)); if (!demo && P[0] && !P[0].alive && P[0].dead > 60 && over < 90) { R(g, 60, 198, 136, 11, INK); G.text(g, 'HOLD ' + api.btn('b') + ': FAST FORWARD' + (ff ? ' >>' : ''), 128, 201, { align: 'center', small: true, color: '#fff' }); } if (demo) { G.text(g, 'DEMO', 128, 96, { align: 'center', scale: 2, color: (t >> 4) & 1 ? '#fff' : '#ffe34a', outline: INK }); G.text(g, 'PRESS ' + api.btn('start'), 128, 214, { align: 'center', color: '#fff', outline: INK }); } }
      },
      canPause() { return mode === 'play' && !demo; },
      cheat(id) { if (id === 'konami') { sudo = !sudo; api.toast(sudo ? 'Password accepted: hunter2. SUDO MODE.' : 'sudo revoked.'); if (sudo && P[0] && mode === 'play' && !demo) { Object.assign(P[0], { max: 8, fire: 8, kick: true, sp: 1.7, curse: null }); pop('SUDO MODE', P[0].x, P[0].y - 20, '#ffe34a', 90); } } if (id === 'duck') { ducks = !ducks; pop('QUACK.', P[0] ? P[0].x : 100, P[0] ? P[0].y - 20 : 60, '#ffe34a', 90); api.tone({ wave: 'saw', f: 620, f2: 380, d: .14, v: .2 }); api.tone({ wave: 'saw', f: 600, f2: 340, d: .16, v: .2, delay: .2 }); } },
      debug: {
        goto(n) { demo = false; if (n === 'title') title(); else if (n === 'menu') { mode = 'menu'; t = 0; } else if (n === 'play') { score = 0; startArena(0); mode = 'play'; t = 0; api.music(tune()); } else if (/^arena\d$/.test(n)) { startArena(+n[5] - 1); mode = 'play'; t = 0; } else if (n === 'win') { startArena(2); wins = [1, 1, 0, 0]; mode = 'play'; t = 0; for (const p of P) if (p.i) { p.alive = false; p.dead = 60; } } else if (n === 'ending') { startArena(2); wins = [2, 0, 1, 0]; afterScore(); } else if (n === 'lose') { startArena(0); wins = [0, 1, 0, 0]; mode = 'play'; t = 0; for (const p of P) if (p.i !== 1) { p.alive = false; p.dead = 60; } } else if (n === 'hurry') { startArena(0); mode = 'play'; t = 0; clock = 42 * 60 + 30; } else if (n === 'demo') { mode = 'title'; t = 900; } else if (n === 'intro') startArena(1); },
        level(n) { level = n; },
        // the test robot: what a careful human would press right now
        bot(skill = 1) { const p = P[0], k = {}; if (mode !== 'play' || !p.alive) return k; const keep = p.ai, st = [p.x, p.y, p.d, p.max]; p.ai = this.mem || (this.mem = { next: null, wait: 0, step: 0 }); p.ai.boost = LEVELS[skill]; const ob = bombs.length, oo = p.out, ox = p.x, oy = p.y; robot(p); if (bombs.length > ob) { bombs.pop(); p.out = oo; k.b = 1; } const dx = p.x - ox, dy = p.y - oy; if (Math.abs(dx) > .01 || Math.abs(dy) > .01 || p.mv) k[DIRS[p.d]] = 1; p.x = st[0]; p.y = st[1]; p.d = st[2]; p.ai = keep; return k; },
        sim(n, lv, sk, ar) { const o = { win: 0, draw: 0, time: 0, life: [0, 0, 0, 0] }; level = lv; demo = false; for (let k = 0; k < n; k++) { startArena(ar == null ? k % 3 : ar); mode = 'play'; P[0].ai = { next: null, wait: 0, step: 0, boost: LEVELS[sk] }; let c = 0; const seen = [0, 0, 0, 0]; while (over < 101 && c++ < 9000) { t++; stepRound(); bits(); P.forEach((p, i) => { if (p.alive) seen[i] = c; }); } if (winner === 0) o.win++; if (winner < 0) o.draw++; o.time += c / 60 / n; P.forEach((p, i) => { if (!p.alive) { const w = (i ? 'cpu ' : 'me ') + (p.by < 0 ? 'wall' : p.by === i ? 'self' : 'other'); o[w] = (o[w] || 0) + 1; } }); seen.forEach((s, i) => { o.life[i] += s / 60 / n; }); } return o; },
        world: () => ({ grid, item, bombs, fl, P, falls }),
        state() { return { mode, t, arena, round, wins: wins.slice(), score, clock, hurry, over, winner, level, bombs: bombs.length, me: P[0] ? { x: +P[0].x.toFixed(1), y: +P[0].y.toFixed(1), alive: P[0].alive, max: P[0].max, fire: P[0].fire, sp: P[0].sp, curse: P[0].curse } : null, alive: P.map(p => p.alive) }; }
      }
    };
  }
});
})();
