/* SUPER CLAWD WORLD - cartridge 01.
   A side-scrolling homage to the 16-bit platformers: momentum, slopes, spin jumps, a cape, pipes,
   a world map and a very large bug in a crown.
   Layout of this file: art helpers -> level builder and levels -> songs -> the game itself. */
(() => {
const G = SS.G, C = SS.C;
const T = 16, LH = 18, PH = LH * T;            // tile size, level height in tiles, in pixels
const R = G.rect, INK = '#2a1620';

/* tile codes ------------------------------------------------------------
   1 ground  2 one-way  3 pipe  4 block (see W.blk)  5 goo  6 metal  7 hidden block  9 token
   10 /  11 \   12+13 gentle /   14+15 gentle \                                            */
const SOLID = c => c === 1 || c === 3 || c === 4 || c === 6;
const SLOPE = c => c >= 10 && c <= 15;
const slopeY = (c, dx) => c === 10 ? 16 - dx : c === 11 ? dx : c === 12 ? 16 - dx / 2 : c === 13 ? 8 - dx / 2 : c === 14 ? dx / 2 : 8 + dx / 2;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

/* ====================================================== big logo lettering */
const LETTERS = {
  S: ['..#######.', '.########.', '###.......', '###.......', '.#######..', '..#######.', '.......###', '.......###', '.########.', '.#######..'],
  U: ['###....###', '###....###', '###....###', '###....###', '###....###', '###....###', '###....###', '####..####', '.########.', '..######..'],
  P: ['########..', '#########.', '###....###', '###....###', '#########.', '########..', '###.......', '###.......', '###.......', '###.......'],
  E: ['#########', '#########', '###......', '###......', '#######..', '#######..', '###......', '###......', '#########', '#########'],
  R: ['########..', '#########.', '###....###', '###....###', '#########.', '########..', '###.####..', '###..####.', '###...####', '###....###'],
  C: ['..######..', '.########.', '####..####', '###....##.', '###.......', '###.......', '###....##.', '####..####', '.########.', '..######..'],
  L: ['###......', '###......', '###......', '###......', '###......', '###......', '###......', '###......', '#########', '#########'],
  A: ['...####...', '..######..', '..######..', '.###..###.', '.###..###.', '###....###', '##########', '##########', '###....###', '###....###'],
  W: ['###......###', '###......###', '###......###', '###..##..###', '###..##..###', '###.####.###', '############', '#####..#####', '####....####', '.##......##.'],
  D: ['########..', '#########.', '###...####', '###....###', '###....###', '###....###', '###....###', '###...####', '#########.', '########..'],
  O: ['..######..', '.########.', '####..####', '###....###', '###....###', '###....###', '###....###', '####..####', '.########.', '..######..']
};
function smooth2x(m) { // the classic edge-aware pixel doubler: chunky letters, round corners
  const h = m.length, w = m[0].length, at = (x, y) => y >= 0 && y < h && x >= 0 && x < w ? m[y][x] : 0, o = Array.from({ length: h * 2 }, () => new Array(w * 2).fill(0));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = at(x, y), a = at(x, y - 1), b = at(x + 1, y), c = at(x - 1, y), d = at(x, y + 1);
    o[y * 2][x * 2] = c === a && c !== d && a !== b ? a : p; o[y * 2][x * 2 + 1] = a === b && a !== c && b !== d ? b : p;
    o[y * 2 + 1][x * 2] = d === c && d !== b && c !== a ? c : p; o[y * 2 + 1][x * 2 + 1] = b === d && b !== a && d !== c ? d : p;
  }
  return o;
}
function logoLetter(ch, passes, col) {
  let m = LETTERS[ch].map(r => [...r].map(c => c === '#' ? 1 : 0)); for (let i = 0; i < passes; i++) m = smooth2x(m);
  const h = m.length, w = m[0].length, e = passes > 1 ? 3 : 2, at = (x, y) => y >= 0 && y < h && x >= 0 && x < w && m[y][x];
  const [mask, mg] = G.canvas(w, h); mg.fillStyle = '#fff'; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y][x]) mg.fillRect(x, y, 1, 1);
  const [c, g] = G.canvas(w + e * 2, h + e * 2 + 3), dark = G.tint(mask, INK), side = G.tint(mask, G.shade(col, -.55));
  for (let dy = -e; dy <= e + 3; dy++) for (let dx = -e; dx <= e; dx++) if (dx * dx + Math.min(dy * dy, (dy - 3) * (dy - 3)) <= e * e + 1) g.drawImage(dark, e + dx, e + dy);
  for (let k = 3; k > 0; k--) g.drawImage(side, e, e + k);
  for (let y = 0; y < h; y++) {
    const k = y / h, face = G.shade(col, k < .5 ? .28 * (1 - k * 2) : -.22 * (k - .5) * 2);
    for (let x = 0; x < w; x++) if (m[y][x]) { const hi = !at(x - 1, y) || !at(x, y - 1) || (passes > 1 && (!at(x - 2, y) || !at(x, y - 2))), lo = !at(x + 1, y) || !at(x, y + 1); R(g, e + x, e + y, 1, 1, hi ? G.shade(col, .62) : lo ? G.shade(col, -.35) : face); }
  }
  return c;
}
function logoWord(word, passes, cols, arc = 0, gap = -1) {
  const ls = [...word].map((ch, i) => logoLetter(ch, passes, cols[i % cols.length])), w = ls.reduce((s, l) => s + l.width + gap, 0) - gap, h = ls[0].height;
  const [c, g] = G.canvas(w, h + Math.abs(arc) + 2); let x = 0;
  ls.forEach((l, i) => { const k = ls.length > 1 ? i / (ls.length - 1) * 2 - 1 : 0; g.drawImage(l, x, Math.round(arc * k * k)); x += l.width + gap; });
  return c;
}
let logoCache = null;
function logo() { // "SUPER / CLAWD / WORLD", every letter its own colour
  if (logoCache) return logoCache;
  const a = logoWord('SUPER', 1, ['#ffcb4d', '#ff7a4d', '#4fc35a', '#4f9dff', '#d968d8'], 4), b = logoWord('CLAWD', 2, [C.clay, '#f2a03d', C.clay, '#f2a03d', C.clay], 8, -2), d = logoWord('WORLD', 1, ['#4f9dff', '#4fc35a', '#ffcb4d', '#ff7a4d', '#d968d8'], 4);
  const w = b.width, [c, g] = G.canvas(w, 98); g.drawImage(a, 6, 0); g.drawImage(d, w - d.width - 4, 70); g.drawImage(b, 0, 20);
  return logoCache = c;
}

/* ====================================================== the hero, redrawn with outline and shading */
const heroCache = new Map();
function hero(o) { // {big,pose,f,col,eyes} -> 40x40 canvas, feet at y=36, centre x=20, facing right
  const big = !!o.big, pose = o.pose || 'stand', f = (o.f | 0) & 3, col = o.col || C.clay, eyes = o.eyes || '', key = [big, pose, f, col, eyes].join(); let c = heroCache.get(key); if (c) return c;
  let g;[c, g] = G.canvas(40, 40);
  let bw = big ? 20 : 14, bh = big ? 13 : 9, lg = big ? 5 : 3, aw = big ? 3 : 2, ah = big ? 4 : 3, ew = 2, eh = big ? 4 : 3, bob = 0, armY = 0, look = big ? 2 : 1, shut = false, back = false, legs, arms = 3;
  const spread = big ? [2, 6, 12, 16] : [1, 4, 8, 11], lw = 2; legs = spread.map(x => [x, lg]);
  if (pose === 'walk') { const s = [[0, 0], [1, 1], [0, 0], [-1, -1]][f]; bob = f & 1; const q = big ? 2 : 1; legs = spread.map((x, i) => { const up = (i + (f >> 1)) & 1; return [x + (f & 1 ? 0 : up ? q : -q) + s[0] * 0, lg - (up && !(f & 1) ? 1 : 0) + bob]; }); armY = f & 1 ? 0 : 1; }
  if (pose === 'jump') { armY = big ? -6 : -4; legs = spread.map((x, i) => [x + (i < 2 ? -1 : 1), i % 3 ? lg : lg - 2]); }
  if (pose === 'fall') { armY = big ? -5 : -3; legs = spread.map((x, i) => [x + (i < 2 ? -1 : 1), lg - 1]); }
  if (pose === 'duck') { bh = big ? 9 : 6; lg = 2; legs = spread.map(x => [x, 2]); armY = 1; }
  if (pose === 'slide') { bh = big ? 10 : 7; lg = 1; legs = [[bw - 1, 1], [bw + 1, 1]].map(l => l); armY = -3; }
  if (pose === 'skid') { look = big ? -3 : -2; armY = -2; legs = spread.map((x, i) => [x + (big ? 3 : 2), lg - (i & 1)]); }
  if (pose === 'spin') { if (f === 1 || f === 3) { bw = big ? 12 : 8; legs = [[1, lg - 1], [big ? 4 : 3, lg], [bw - 3, lg - 1]]; look = f === 1 ? 2 : -2; arms = 0; } else { look = 0; armY = big ? -2 : -1; } back = f === 2; }
  if (pose === 'front' || pose === 'dead' || pose === 'cheer') look = 0;
  if (pose === 'dead') { armY = big ? -6 : -4; legs = spread.map((x, i) => [x + (i < 2 ? -1 : 1), lg - 1]); }
  if (pose === 'cheer') { armY = (big ? -6 : -4) + (f & 1); bob = f & 1; legs = spread.map(x => [x, lg + bob]); }
  const x0 = 20 - (bw >> 1), y0 = 36 - lg - bh - bob, ay = y0 + (bh >> 1) - (big ? 0 : 1) + armY, parts = [[x0, y0, bw, bh]];
  if (arms) parts.push([x0 - aw, ay, aw + 1, ah], [x0 + bw - 1, ay, aw + 1, ah]);
  if (pose === 'slide') parts.push([x0 + bw, 36 - 5, 4, 2], [x0 + bw, 36 - 2, 4, 2]); else for (const [lx, ln] of legs) if (ln > 0) parts.push([x0 + lx, y0 + bh - 1, lw, ln + 1]);
  for (const [x, y, w, h] of parts) { R(g, x - 1, y, w + 2, h, INK); R(g, x, y - 1, w, h + 2, INK); }
  const hi = G.shade(col, .38), lo = G.shade(col, -.24), dk = G.shade(col, -.42);
  parts.forEach(([x, y, w, h], i) => R(g, x, y, w, h, i === 0 ? col : i < 3 && arms ? G.shade(col, .1) : lo));
  R(g, x0, y0, bw, big ? 2 : 1, hi); R(g, x0, y0, 1, bh - 1, hi); R(g, x0, y0 + bh - (big ? 3 : 2), bw, big ? 3 : 2, lo); R(g, x0 + bw - 1, y0 + 1, 1, bh - 1, lo); if (big) for (let i = 1; i < bw - 1; i += 2) R(g, x0 + i, y0 + bh - 4, 1, 1, lo); R(g, x0 + 1, y0 + bh - 1, bw - 2, 1, dk);
  if (!back) {
    const ey = y0 + (big ? 4 : 2), e1 = x0 + Math.round(bw * .2) + look, e2 = x0 + bw - Math.round(bw * .2) - ew + look, sq = pose === 'dead' || eyes === 'x';
    for (const [k, ex] of [e1, e2].entries()) {
      if (pose === 'spin' && (f & 1) && k === (f === 1 ? 0 : 1)) continue;
      if (sq) { R(g, ex - 1, ey, 1, 1, INK); R(g, ex + 1, ey, 1, 1, INK); R(g, ex, ey + 1, 1, 1, INK); R(g, ex - 1, ey + 2, 1, 1, INK); R(g, ex + 1, ey + 2, 1, 1, INK); }
      else if (pose === 'cheer' || eyes === 'happy') { R(g, ex - 1, ey + 2, 1, 1, INK); R(g, ex, ey + 1, 2, 1, INK); R(g, ex + 2, ey + 2, 1, 1, INK); }
      else if (pose === 'duck') R(g, ex - 1, ey + 1, 3, 1, INK);
      else if (eyes === 'shades') { R(g, ex - 1, ey, 5, 3, '#101018'); R(g, ex, ey, 1, 1, '#9fe0ff'); if (!k) R(g, ex, ey, e2 - e1, 1, '#101018'); }
      else { R(g, ex, ey, ew, eh, INK); if (big) R(g, ex, ey, 1, 1, '#fff'); }
    }
  } else { R(g, 20 - 2, y0 + 4, 4, 1, lo); }
  heroCache.set(key, c); return c;
}

/* ====================================================== enemies and items, hand-pushed pixels */
const A = {}; // art, filled once by makeArt()
function makeArt() {
  if (A.bug) return;
  const bugBody = ['..KKKKKKKKKK..', '.KLLLGGGGGGDK.', 'KLLGGGGGGGGGDK', 'KLGDGGGGGGDGDK', 'KGKKKGGGGKKKDK', 'KGWWWKGGKWWWDK', 'KGWKWGGGGWKWDK', 'KGWKWGGGGWKWDK', 'KDGGGGGGGGGGDK', '.KDGKWKKWKGDK.', '..KDDDDDDDDK..', '...KKKKKKKK...'];
  const mkBug = (g1, g2, g3, legCol) => {
    const body = G.sprite(bugBody, { K: INK, G: g1, L: g2, D: g3, W: '#fff' });
    return [0, 1, 2].map(f => { // f 2 = on its back, legs in the air
      const [c, g] = G.canvas(22, 19), leg = (x0, y0, x1, y1, x2, y2) => { G.line(g, x0, y0, x1, y1, INK, 2); G.line(g, x1, y1, x2, y2, legCol, 1); };
      for (const s of [-1, 1]) { const cx = 11 + (s < 0 ? -7 : 5), m = (f ^ (s < 0 ? 1 : 0)) & 1; leg(cx, 10, cx + s * 2, 8 + m, cx + s * 3, 12 + m); leg(cx, 13, cx + s * 2, 12 - m, cx + s * 3, 16); leg(cx - s * 2, 15, cx - s, 16, cx + s * m, 18); G.line(g, 11 + s * 3, 4, 11 + s * 5 - (s < 0 ? 0 : 1), 0 + m, INK); R(g, 11 + s * 5 - 1, m, 2, 2, g2); }
      g.drawImage(body, 4, 4); return c;
    });
  };
  A.bug = mkBug('#58c04c', '#b6ee7a', '#2f8040', '#e8b04a'); A.bugR = mkBug('#e8553f', '#ffa27a', '#a02f3a', '#e8b04a'); A.zombie = mkBug('#b7bfae', '#eef2e0', '#7d8580', '#8d78b8');
  A.heap = G.sprite(['....KKKKKK....', '..KKLLGGGDKK..', '.KLKKGGGKKGDK.', 'KLGKKGGGKKGGDK', 'KKKKKKKKKKKKKK', '.KLKLKKDKDKLK.'], { K: INK, G: '#b7bfae', L: '#eef2e0', D: '#7d8580' });
  // Flying Pointer: a mouse cursor that grew wings and opinions
  const cur = ['KK..........', 'KWK.........', 'KWWK........', 'KWWWK.......', 'KWWWWK......', 'KWKWWWK.....', 'KWKWKWWK....', 'KWWWKWWWK...', 'KWWWWWWWWK..', 'KWWWWWWWWWK.', 'KWRRRWWKKKKK', 'KWWWKWWK....', 'KWGK.KWWK...', 'KGK..KWGK...', 'KK....KWGK..', '......KGGK..', '.......KK...'];
  const cursor = G.sprite(cur, { K: INK, W: '#fff', G: '#b9c3dc', R: C.red });
  A.ptr = [0, 1].map(f => { const [c, g] = G.canvas(28, 24); const wing = s => { for (let i = 0; i < 9; i++) { const h = 6 - (i >> 1), x = s > 0 ? 17 + i : 9 - i, y = f ? 10 + i / 2 : 9 - i; R(g, x, y - 1, 1, h + 2, INK); R(g, x, y, 1, h, i % 3 === 2 ? '#8fc4ff' : '#dff0ff'); } }; wing(1); wing(-1); g.drawImage(cursor, 8, 4); return c; });
  // Merge Conflict: spikes, and eyes shaped like the markers
  A.conf = [0, 1].map(f => {
    const [c, g] = G.canvas(24, 22); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + f * .26, x = Math.cos(a), y = Math.sin(a); for (let r = 6; r < 12; r++) { const w = r < 8 ? 3 : r < 10 ? 2 : 1; R(g, 12 + x * r - w / 2 - .5, 11 + y * r * .92 - w / 2 - .5, w + 1, w + 1, INK); } }
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + f * .26; for (let r = 6; r < 10; r++) R(g, 12 + Math.cos(a) * r - .5, 11 + Math.sin(a) * r * .92 - .5, r < 8 ? 2 : 1, r < 8 ? 2 : 1, r > 8 ? '#fff' : '#ffd0c0'); }
    G.disc(g, 12, 11, 8, INK); G.disc(g, 12, 11, 7, '#c92a5b'); G.disc(g, 10, 9, 4, '#ec5a7c'); R(g, 7, 16, 11, 1, '#8b1a49');
    for (const [x, d] of [[8, 1], [16, -1]]) for (let i = -2; i <= 2; i++) R(g, x + d * (2 - Math.abs(i)) - (d > 0 ? 0 : 1), 10 + i, 2, 1, '#fff'); R(g, 10, 15, 5, 1, INK); return c;
  });
  // Hallucination: confident until you look at it
  A.hal = [0, 1].map(f => {
    const [c, g] = G.canvas(28, 26); const blob = (r, col) => { G.disc(g, 14, 11, r, col); for (let i = 0; i < 4; i++) G.disc(g, 14 - r + 3 + i * (r - 3) * 2 / 3, 11 + r - 2 + (i & 1) * 2, 3, col); };
    blob(11, INK); blob(10, f ? '#d9c8ff' : '#efe6ff'); G.disc(g, 11, 7, 4, '#fff'); R(g, 6, 18, 16, 1, '#c3a8f0');
    if (f) { R(g, 6, 9, 7, 6, '#efe6ff'); R(g, 15, 9, 7, 6, '#efe6ff'); G.frame(g, 6, 9, 7, 6, INK); G.frame(g, 15, 9, 7, 6, INK); R(g, 12, 17, 4, 1, INK); R(g, 4, 14, 2, 2, C.pink); R(g, 22, 14, 2, 2, C.pink); }
    else { R(g, 15, 6, 3, 5, INK); R(g, 21, 6, 3, 5, INK); R(g, 14, 5, 4, 1, INK); R(g, 21, 5, 4, 1, INK); R(g, 13, 13, 11, 5, INK); R(g, 14, 14, 9, 1, '#fff'); R(g, 16, 16, 7, 3, C.red); } return c;
  });
  // Pop-Up: lives in pipes, bites
  A.pop = [0, 1].map(f => {
    const [c, g] = G.canvas(24, 32); R(g, 1, 0, 22, 24, INK); R(g, 2, 1, 20, 22, '#e9edf7'); R(g, 2, 1, 20, 5, '#3157d5'); R(g, 2, 1, 20, 1, '#7fa0ff'); R(g, 16, 2, 5, 3, C.red); R(g, 18, 3, 1, 1, '#fff'); R(g, 3, 3, 9, 1, '#fff');
    R(g, 6, 8, 4, 4, INK); R(g, 14, 8, 4, 4, INK); R(g, 8, 9, 1, 2, '#fff'); R(g, 14, 9, 1, 2, '#fff'); R(g, 5, 7, 5, 1, INK); R(g, 14, 7, 5, 1, INK);
    const o = f ? 7 : 3; R(g, 4, 14, 16, o + 1, INK); for (let i = 0; i < 4; i++) { R(g, 5 + i * 4, 14, 2, 2, '#fff'); if (f) R(g, 7 + i * 4 - (i === 3 ? 1 : 0), 19, 2, 2, '#fff'); } if (f) R(g, 8, 17, 8, 2, C.red);
    R(g, 8, 24, 8, 8, INK); R(g, 9, 24, 6, 8, '#5a6275'); R(g, 10, 24, 2, 8, '#a8b0c4'); return c;
  });
  // The Deadline: a very heavy calendar
  A.dead = [0, 1].map(f => {
    const [c, g] = G.canvas(30, 34); R(g, 0, 2, 30, 32, INK); R(g, 1, 3, 28, 30, '#a7adc0'); R(g, 1, 3, 28, 2, '#e4e8f4'); R(g, 1, 3, 2, 30, '#d3d8e8'); R(g, 26, 5, 3, 28, '#6f7690'); R(g, 1, 30, 28, 3, '#6f7690');
    R(g, 3, 5, 23, 8, C.red); R(g, 3, 5, 23, 1, '#ff8f7a'); G.text(g, 'FRIDAY', 14, 7, { small: true, align: 'center' }); R(g, 7, 0, 3, 6, INK); R(g, 8, 1, 1, 4, '#fff'); R(g, 20, 0, 3, 6, INK); R(g, 21, 1, 1, 4, '#fff');
    if (f) { R(g, 6, 15, 7, 2, INK); R(g, 17, 15, 7, 2, INK); R(g, 7, 17, 5, 4, '#fff'); R(g, 18, 17, 5, 4, '#fff'); R(g, 9, 18, 2, 3, INK); R(g, 19, 18, 2, 3, INK); R(g, 6, 23, 18, 6, INK); for (let i = 0; i < 4; i++) { R(g, 7 + i * 4, 23, 3, 2, '#fff'); R(g, 8 + i * 4, 27, 3, 2, '#fff'); } }
    else { R(g, 7, 18, 5, 2, INK); R(g, 18, 18, 5, 2, INK); R(g, 10, 25, 10, 2, INK); } return c;
  });
  // Rate limit, delivered by cannon
  { const [c, g] = G.canvas(22, 16); G.disc(g, 8, 8, 7, INK); R(g, 8, 1, 10, 15, INK); G.disc(g, 8, 8, 6, '#3a3f58'); R(g, 8, 2, 9, 13, '#3a3f58'); R(g, 6, 3, 10, 2, '#8d95b8'); R(g, 18, 0, 3, 16, INK); R(g, 19, 1, 2, 14, '#c9a24a'); R(g, 3, 6, 3, 4, '#fff'); R(g, 3, 7, 1, 2, INK); R(g, 2, 5, 4, 1, INK); G.text(g, '429', 7, 7, { small: true, color: '#ffcb4d' }); A.b429 = c; }
  // tokens: a coin with the burst mark, four frames of spin
  A.tok = [10, 6, 2, 6].map((w, f) => { const [c, g] = G.canvas(14, 14), x = 7 - w / 2; for (let y = 0; y < 14; y++) { const k = Math.sqrt(Math.max(0, 1 - ((y - 6.5) / 7) ** 2)), ww = Math.max(2, Math.round((w + 2) * k)); R(g, 7 - ww / 2, y, ww, 1, '#8a4a12'); if (y > 0 && y < 13 && ww > 2) { R(g, 7 - ww / 2 + 1, y, ww - 2, 1, '#ffc93a'); R(g, 7 - ww / 2 + 1, y, 1, 1, '#fff3b0'); } } if (f === 0) { R(g, 6, 3, 2, 8, '#d97a1a'); R(g, 3, 6, 8, 2, '#d97a1a'); R(g, 4, 4, 1, 1, '#d97a1a'); R(g, 9, 4, 1, 1, '#d97a1a'); R(g, 4, 9, 1, 1, '#d97a1a'); R(g, 9, 9, 1, 1, '#d97a1a'); } else if (w === 6) R(g, 6, 3, 2, 8, '#d97a1a'); else R(g, 6, 1, 2, 12, '#fff3b0'); return c; });
  // Dragon Commits: big, rare, slightly smug
  A.drag = [0, 1, 2, 1].map(f => { const [c, g] = G.canvas(26, 30), rx = [12, 8, 3][f]; for (let y = 0; y < 30; y++) { const k = Math.sqrt(Math.max(0, 1 - ((y - 14.5) / 15) ** 2)), w = Math.round(rx * k); if (!w) continue; R(g, 13 - w, y, w * 2, 1, '#7a3a10'); if (w > 1 && y > 0 && y < 29) { R(g, 13 - w + 1, y, w * 2 - 2, 1, '#ffb92e'); R(g, 13 - w + 1, y, Math.max(1, w >> 2), 1, '#fff0a0'); R(g, 13 + w - 2, y, 1, 1, '#d97a1a'); } } if (f === 0) { const d = ['...GG....', '..GGGG.G.', '.GWGGGGG.', 'GGGGGG...', 'GG.GGGG..', '..GGGLG..', '.GGGLLG.G', '.GGLLGG.G', '..GGGGGG.', '..GG.GG..']; g.drawImage(G.sprite(d, { G: '#1f7a4a', L: '#8fe07a', W: '#fff' }), 5, 6, 18, 20); } else if (f === 1) R(g, 10, 7, 6, 16, '#1f7a4a'); return c; });
  // power-ups
  { const [c, g] = G.canvas(18, 17); R(g, 2, 0, 14, 17, INK); R(g, 0, 2, 18, 13, INK); R(g, 1, 1, 16, 15, INK); R(g, 2, 1, 14, 15, '#38a6e8'); R(g, 1, 3, 16, 11, '#38a6e8'); R(g, 2, 1, 14, 2, '#a8e4ff'); R(g, 1, 3, 2, 8, '#a8e4ff'); R(g, 2, 13, 14, 2, '#1f6fb8'); R(g, 3, 3, 12, 6, '#fff'); R(g, 4, 5, 10, 2, '#d9531f'); R(g, 5, 4, 1, 4, '#d9531f'); R(g, 12, 4, 1, 4, '#d9531f'); R(g, 8, 5, 2, 2, '#fff'); R(g, 5, 10, 2, 3, INK); R(g, 11, 10, 2, 3, INK); A.grow = c; }
  { const [c, g] = G.canvas(20, 18); const cl = ['....KKKKKKKKK...', '...KYYYOYYYYK...', '..KPPPPPPPPPPK..', '..KLPPPDPPPDPK..', '.KLPPPPDPPPDPPK.', '.KLPPYPDPPPDPPK.', '.KLPYYYDPYPDPPK.', 'KLPPPYPPPDPPDPPK', 'KLPPPDPPPDPPDPPK', 'KLPPDPPPPDPPPDPK', 'KLPPDPKPPDPKPDPK', '.KKPPK.KPPK.KPPK', '...KK...KK...KK.']; g.drawImage(G.sprite(cl, { K: INK, P: '#5a4be0', L: '#a89cff', D: '#3a2fa8', Y: '#ffcb4d', O: C.red }), 2, 2); A.cape = c; }
  A.life = hero({ col: '#58c04c', pose: 'front' });
  { const m = ['.S...S......', '..S...S.....', '.S...S......', 'KKKKKKKKKK..', 'KBBBBBBBBKKK', 'KWWWWWWWDK.K', 'KWKWWKWWDK.K', 'KWKWWKWWDKKK', 'KWWWWWWWDK..', 'KWWKKWWWDK..', 'KKDDDDDDKK..', '.KKKKKKKK...']; A.coffee = G.sprite(m, { S: '#fff', K: INK, B: '#6b3a1e', W: '#fff', D: '#c9cfe0' }); }
  A.floppy = G.sprite(['KKKKKKKKKKK.', 'KBBWWWWWBBKK', 'KBBWWKKWBBBK', 'KBBWWKKWBBBK', 'KBBBBBBBBBBK', 'KBBBBBBBBBBK', 'KBWWWWWWWWBK', 'KBWOOOOOOWBK', 'KBWWWWWWWWBK', 'KBWOOOOWWWBK', 'KKKKKKKKKKKK'], { K: INK, B: '#3157d5', W: '#fff', O: '#b9c3dc' });
  // blocks: 0-3 "?" shimmer, used, brick, readme, wood
  const block = (base, fn) => { const [c, g] = G.canvas(16, 16); R(g, 0, 0, 16, 16, INK); R(g, 1, 1, 14, 14, base); R(g, 1, 1, 14, 1, G.shade(base, .6)); R(g, 1, 1, 1, 14, G.shade(base, .6)); R(g, 1, 14, 14, 1, G.shade(base, -.35)); R(g, 14, 1, 1, 14, G.shade(base, -.35)); R(g, 0, 0, 1, 1, 'rgba(0,0,0,0)'); g.clearRect(0, 0, 1, 1); g.clearRect(15, 0, 1, 1); g.clearRect(0, 15, 1, 1); g.clearRect(15, 15, 1, 1); fn(g); return c; };
  const rivet = (g, c) => { for (const [x, y] of [[2, 2], [12, 2], [2, 12], [12, 12]]) R(g, x, y, 2, 2, c); };
  A.q = ['#ffbf2e', '#ffcf57', '#ffe08a', '#ffcf57'].map(b => block(b, g => { rivet(g, '#a85a10'); G.text(g, '?', 6, 5, { color: '#a85a10' }); G.text(g, '?', 5, 4, { color: '#fff' }); }));
  A.used = block('#a0714a', g => rivet(g, '#5a3520'));
  A.brick = block('#e08a4a', g => { R(g, 1, 7, 14, 1, '#8a4424'); R(g, 1, 8, 14, 1, '#f7b27a'); R(g, 7, 1, 1, 6, '#8a4424'); R(g, 8, 1, 1, 6, '#f7b27a'); R(g, 4, 8, 1, 6, '#8a4424'); R(g, 11, 8, 1, 6, '#8a4424'); R(g, 5, 8, 1, 6, '#f7b27a'); R(g, 12, 8, 1, 6, '#f7b27a'); });
  A.msg = block('#4f9dff', g => { R(g, 3, 3, 10, 10, '#fff'); for (let i = 0; i < 4; i++) R(g, 4, 4 + i * 2, i === 3 ? 4 : 8, 1, '#3157d5'); });
  A.cannon = [0, 1].map(d => { const c = block('#4a5070', g => { R(g, d ? 9 : 1, 3, 6, 10, INK); R(g, d ? 10 : 1, 4, 5, 8, '#1a1a28'); R(g, d ? 2 : 9, 4, 5, 2, '#8d95b8'); R(g, d ? 2 : 9, 9, 5, 1, '#2c3048'); }); return c; });
  A.king = [0, 1, 2].map(kingArt);
}
/* King Regression, 56x50, feet at the bottom. f: 0/1 walk, 2 tucked into his shell */
function kingArt(f) {
  const [c, g] = G.canvas(60, 56), col = '#7b3fc4', hi = '#b98aff', lo = '#4d2391', oval = (cx, cy, rx, ry, cc) => { for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(1 - (y / (ry + .5)) ** 2)); R(g, cx - w, cy + y, w * 2, 1, cc); } };
  if (f < 2) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const m = (f + i + (s > 0 ? 1 : 0)) & 1, x0 = 30 + s * 18, y0 = 36 + i * 4, x1 = 30 + s * (25 + (i === 1 ? 2 : 0)), y1 = 32 + i * 5 - m * 2, x2 = 30 + s * (27 - i), y2 = 53 - m * (i === 0 ? 3 : 0); G.line(g, x0, y0, x1, y1, INK, 4); G.line(g, x1, y1, x2, y2, INK, 4); G.line(g, x0 + 1, y0 + 1, x1 + 1, y1 + 1, '#e8b04a', 2); G.line(g, x1 + 1, y1 + 1, x2 + 1, y2, '#c98a2a', 2); }
  oval(30, 35, 23, 17, INK); oval(30, 35, 22, 16, col); oval(27, 30, 16, 10, '#9560e0'); oval(23, 26, 7, 4, hi);
  R(g, 29, 19, 2, 9, lo); for (const [x, y, r] of [[13, 34, 3], [47, 34, 3], [40, 25, 2], [15, 43, 2], [46, 43, 2]]) { G.disc(g, x, y, r, lo); }
  if (f < 2) { // face
    R(g, 16, 28, 12, 11, INK); R(g, 32, 28, 12, 11, INK); R(g, 17, 30, 10, 8, '#fff'); R(g, 33, 30, 10, 8, '#fff'); R(g, 22, 32, 4, 6, INK); R(g, 34, 32, 4, 6, INK); R(g, 23, 32, 1, 2, '#fff'); R(g, 35, 32, 1, 2, '#fff');
    G.line(g, 14, 26, 27, 30, INK, 3); G.line(g, 45, 26, 32, 30, INK, 3); R(g, 18, 41, 24, 7, INK); for (let i = 0; i < 5; i++) { R(g, 19 + i * 5, 41, 3, 3, '#fff'); if (i < 4) R(g, 21 + i * 5, 45, 3, 3, '#fff'); }
  } else { R(g, 8, 36, 44, 2, lo); for (let i = 0; i < 4; i++) R(g, 13 + i * 10, 42, 5, 2, hi); R(g, 20, 45, 20, 3, INK); R(g, 23, 46, 4, 1, C.gold); R(g, 33, 46, 4, 1, C.gold); }
  if (f < 2) { const cr = ['K...KK...K', 'YK.KYYK.KY', 'YYKYYYYKYY', 'YYYYRRYYYY', 'YBYYRRYYBY', 'OOOOOOOOOO']; g.drawImage(G.sprite(cr, { K: INK, Y: C.gold, R: C.red, B: '#4f9dff', O: '#c9851a' }), 18, 6, 24, 14); G.frame(g, 17, 9, 26, 12, INK); R(g, 18, 9, 5, 1, C.gold); }
  return c;
}

/* ====================================================== level builder */
function builder(def) {
  const w = def.w, L = { map: new Uint8Array(w * LH), sk: new Uint8Array(w * LH), blk: {}, en: [], plats: [], pipes: [], deco: [], ledges: [], commits: [], fakes: [], signs: [], ...def };
  let skin = def.skin || 0; const set = (x, y, v) => { if (x >= 0 && x < w && y >= 0 && y < LH) { L.map[y * w + x] = v; L.sk[y * w + x] = skin; } };
  const B = {
    L, set, skin(s) { skin = s; },
    fill(x0, y0, x1, y1, v = 1) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, v); },
    gnd(x0, x1, y) { B.fill(x0, y, x1, LH - 1); },
    goo(x0, x1, y = 16) { B.fill(x0, 13, x1, y - 1, 0); B.fill(x0, y, x1, LH - 1, 5); },
    up(x, y, n) { for (let i = 0; i < n; i++) { B.fill(x + 2 * i, y - i, x + 2 * i + 1, LH - 1); set(x + 2 * i, y - 1 - i, 12); set(x + 2 * i + 1, y - 1 - i, 13); } },
    dn(x, y, n) { for (let i = 0; i < n; i++) { B.fill(x + 2 * i, y + i + 1, x + 2 * i + 1, LH - 1); set(x + 2 * i, y + i, 14); set(x + 2 * i + 1, y + i, 15); } },
    upS(x, y, n) { for (let i = 0; i < n; i++) { B.fill(x + i, y - i, x + i, LH - 1); set(x + i, y - 1 - i, 10); } },
    dnS(x, y, n) { for (let i = 0; i < n; i++) { B.fill(x + i, y + i + 1, x + i, LH - 1); set(x + i, y + i, 11); } },
    ledge(x0, x1, y, col) { for (let x = x0; x <= x1; x++) if (!L.map[y * w + x]) set(x, y, 2); L.ledges.push({ x0, x1, y, col }); },
    plank(x0, x1, y) { for (let x = x0; x <= x1; x++) set(x, y, 2); L.ledges.push({ x0, x1, y, plank: 1 }); },
    tok(x, y, n = 1, m = 1) { for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) if (!L.map[(y + j) * w + x + i]) set(x + i, y + j, 9); },
    arc(x, y, n = 5) { for (let i = 0; i < n; i++) set(x + i, y - (i === 0 || i === n - 1 ? 0 : i === 1 || i === n - 2 ? 1 : 2), 9); },
    word(s, x, y) { const F = { C: '111100100100111', L: '100100100100111', A: '010101111101101', U: '101101101101111', D: '110101101101110', E: '111100110100111' }; [...s].forEach((ch, k) => { [...F[ch]].forEach((b, i) => { if (b === '1') set(x + k * 4 + i % 3, y + (i / 3 | 0), 9); }); }); },
    q(x, y, item = 'tok', n = 1) { set(x, y, 4); L.blk[y * w + x] = { x, y, k: 'q', item, n, bump: 0 }; },
    brick(x, y, item) { set(x, y, 4); L.blk[y * w + x] = { x, y, k: 'brick', item: item || '', n: 1, bump: 0 }; },
    msg(x, y, text) { set(x, y, 4); L.blk[y * w + x] = { x, y, k: 'msg', text, bump: 0 }; },
    hid(x, y, item = 'tok') { set(x, y, 7); L.blk[y * w + x] = { x, y, k: 'hid', item, n: 1, bump: 0 }; },
    en(k, x, y, o) { L.en.push({ k, x: x * T + 8, y: y * T, ...o }); },
    pipe(x, y, h, o = {}) { for (let j = 1; j <= h; j++) { set(x, y - j, 3); set(x + 1, y - j, 3); } L.pipes.push({ x, y: y - h, h, ...o }); if (o.pop) L.en.push({ k: 'pop', x: (x + 1) * T, y: (y - h) * T, t: o.ph || 0 }); },
    plat(k, x, y, ax, ay, sp, ph = 0, pw = 3) { L.plats.push({ k, bx: x * T, by: y * T, ax, ay, sp, ph, w: pw * T }); },
    todo(x0, x1, y) { for (let x = x0; x <= x1; x++) L.plats.push({ k: 'todo', bx: x * T, by: y * T, w: T }); },
    commit(x, y) { L.commits.push({ x: x * T + 8, y: y * T + 8 }); },
    deco(k, x, y, v) { L.deco.push({ k, x: x * T, y: y * T, v }); },
    cannon(x, y, d) { set(x, y, 4); L.blk[y * w + x] = { x, y, k: 'cannon', d, bump: 0 }; L.en.push({ k: 'cannon', x: x * T + 8, y: y * T + 16, d, t: x * 37 % 100 }); },
    fake(x0, y0, x1, y1) { B.fill(x0, y0, x1, y1, 0); L.fakes.push({ x0, y0, x1, y1 }); },
    room(x0, x1, y0, y1) { B.fill(x0, 0, x1, LH - 1); B.fill(x0 + 1, y0, x1 - 1, y1, 0); }
  };
  return B;
}

const LEVELS = [
  () => { // ------------------------------------------------------------ 1. GREENFIELD PROJECT
    const B = builder({ w: 236, name: 'GREENFIELD PROJECT', no: '1', bg: 'grass', song: 'day', spawn: [2.5, 14], goal: 203, cp: 98, areas: [{ x0: 0, x1: 212, bg: 'grass' }, { x0: 214, x1: 235, bg: 'vault', song: 'cave' }] });
    B.gnd(0, 28, 14); B.deco('sign', 4, 14, '>'); B.deco('bush', 9, 14, 3); B.deco('flower', 14, 14); B.deco('tree', 19, 14); B.deco('bush', 25, 14, 2);
    B.msg(7, 10, "README.MD\n{b} jumps. Hold it to jump higher. {a} is a spin jump. Keep running and Clawd picks up speed!");
    B.q(12, 10); B.en('bug', 17, 14); B.brick(16, 10); B.q(17, 10, 'grow'); B.brick(18, 10); B.q(19, 10); B.en('bug', 24, 14);
    B.ledge(22, 27, 11, 0); B.ledge(25, 29, 8, 1); B.tok(25, 7, 4); B.tok(23, 10, 2); B.commit(28, 4);
    B.up(29, 14, 2); B.gnd(33, 45, 12); B.deco('bush', 34, 12, 2); B.deco('flower', 38, 12); B.deco('tree', 41, 12); B.en('bug', 37, 12); B.en('bug', 43, 12); B.q(39, 8); B.q(40, 8, 'tok', 6); B.dnS(46, 12, 2);
    B.gnd(48, 53, 14); B.deco('fence', 49, 14, 3); B.arc(53, 11);
    B.gnd(57, 73, 14); B.pipe(60, 14, 2, { pop: 1 }); B.en('bug', 64, 14); B.en('bug', 66, 14); B.pipe(68, 14, 3, { pop: 1, ph: 100 }); B.deco('flower', 63, 14); B.tok(68, 8, 2); B.deco('bush', 71, 14, 2);
    B.plank(75, 77, 12); B.plank(80, 82, 11); B.en('ptr', 78, 10); B.tok(75, 10, 3); B.tok(80, 9, 3);
    B.gnd(85, 116, 14); B.ledge(87, 92, 11, 2); B.ledge(90, 96, 8, 0); B.en('bugR', 91, 11); B.en('bugR', 95, 8); B.deco('tree', 86, 14); B.q(93, 4, 'cape'); B.tok(91, 7, 2); B.tok(95, 7, 2);
    B.deco('bush', 101, 14, 3); B.msg(103, 10, "MERGE CONFLICTS\nToo spiky to stomp. Hop over them, or spin jump with {a} to bounce off safely."); B.en('conf', 108, 14); B.brick(110, 10); B.brick(111, 10, 'tok'); B.brick(112, 10);
    B.pipe(114, 14, 2, { to: { x: 217, y: 4, a: 1 } }); B.tok(114, 8, 2); B.tok(114, 9, 2); B.deco('arrow', 112, 14);
    B.todo(117, 121, 14); B.arc(117, 11);
    B.gnd(122, 131, 14); B.pipe(125, 14, 2, { id: 'back' }); B.en('ptr', 131, 9); B.msg(129, 10, "HOT TIP\nHold DOWN on a hill to slide. Bugs hate this one weird trick."); 
    B.up(132, 14, 3); B.gnd(138, 143, 11); B.deco('tree', 139, 11); B.tok(139, 10, 3); B.dn(144, 11, 3); B.gnd(150, 160, 14); B.en('bug', 151, 14); B.en('bug', 153, 14); B.en('bug', 155, 14); B.q(157, 10, 'grow'); B.deco('flower', 159, 14);
    B.commit(225, 12); B.plat('h', 162, 13, 26, 0, .022); B.tok(163, 10, 3);
    B.gnd(168, 181, 14); B.ledge(170, 175, 11, 1); B.ledge(173, 179, 8, 2); B.ledge(176, 180, 5, 0); B.en('bugR', 173, 11); B.en('ptr', 178, 10); B.commit(179, 2); B.tok(176, 4, 2); B.hid(171, 7, 'life'); B.en('conf', 178, 14);
    B.gnd(182, 212, 14); B.deco('bush', 183, 14, 3); B.fill(188, 13, 194, 13); B.fill(190, 12, 194, 12); B.fill(192, 11, 194, 11); B.tok(192, 9, 3); B.en('bug', 186, 14); B.deco('sign', 198, 14, 'GIT'); B.deco('fence', 206, 14, 4); B.deco('tree', 209, 14);
    B.skin(3); B.room(214, 235, 3, 13); B.tok(219, 6, 12, 1); B.tok(219, 8, 12, 1); B.tok(219, 10, 12, 1); B.fill(218, 11, 218, 13); B.q(222, 11); B.q(228, 11, 'life'); B.pipe(232, 14, 2, { to: 'back' });
    B.L.signs.push({ x: 219, y: 4, s: 'CACHE HIT! 90% OFF TOKENS' });
    return B.L;
  },
  () => { // ------------------------------------------------------------ 2. LEGACY CODEBASE
    const B = builder({ w: 212, skin: 1, name: 'LEGACY CODEBASE', no: '2', bg: 'cave', song: 'cave', spawn: [2.5, 14], goal: 201, cp: 90, areas: [{ x0: 0, x1: 211, bg: 'cave' }] });
    B.fill(0, 0, 211, 3); B.fill(0, 4, 1, 11); for (let x = 2; x < 212; x++) { const n = Math.floor(hash(x >> 1, 4) * 3); B.fill(x, 4, x, 3 + n); }
    B.gnd(0, 14, 14); B.deco('term', 9, 14, 0); B.msg(5, 10, "LEGACY CODEBASE\nLast touched in 1987. Nobody knows why any of it works. Please do not ask it."); B.gnd(15, 20, 12); B.en('bugR', 18, 12); B.deco('crystal', 12, 14); B.q(11, 10, 'tok', 5);
    B.goo(21, 25); B.plank(22, 25, 12); B.arc(21, 9);
    B.gnd(26, 37, 14); B.pipe(28, 14, 2, { pop: 1 }); B.q(31, 10, 'grow'); B.brick(32, 10); B.en('zombie', 32, 14); B.pipe(34, 14, 3, { pop: 1, ph: 90 }); B.deco('crystal', 30, 14);
    B.goo(38, 49); B.plat('h', 40, 13, 28, 0, .024, 0); B.plat('h', 46, 12, 26, 0, .024, 3.1); B.tok(40, 9, 3); B.tok(45, 8, 3);
    B.gnd(50, 66, 14); B.msg(52, 10, "HALLUCINATIONS\nThey only creep up when your back is turned. Look right at one: it goes shy and harmless."); B.deco('term', 55, 14, 1); B.en('hal', 57, 8); B.deco('rack', 57, 14); B.brick(54, 10); B.tok(56, 13, 5); B.en('bugR', 59, 14); B.fill(62, 13, 62, 13);
    B.fill(58, 1, 66, 6, 0); B.plank(58, 61, 6); B.commit(59, 3); B.plat('v', 63.4, 10.5, 0, 52, .028, 0, 3);
    B.fill(67, 8, 85, 17); B.fill(67, 2, 86, 7, 0); B.en('zombie', 72, 8); B.en('zombie', 78, 8); B.deco('rack', 74, 8); B.deco('crystal', 70, 8); B.tok(70, 7, 3); B.tok(76, 7, 3); B.q(75, 4, 'cape'); B.en('ptr', 84, 6);
    B.gnd(86, 101, 14); B.fake(77, 11, 85, 13); B.commit(78, 12); B.tok(80, 12, 4); B.deco('sign', 87, 14, '<'); B.deco('term', 94, 14, 0); B.en('bug', 97, 14); B.q(94, 10, 'grow');
    B.goo(102, 117); B.todo(102, 117, 14); B.deco('todo', 100, 14); B.en('ptr', 112, 9); B.tok(104, 11, 3); B.tok(110, 11, 4);
    B.gnd(118, 132, 14); B.en('bug', 121, 14); B.en('bug', 125, 14); B.en('bug', 127, 14); B.en('bug', 129, 14); B.msg(119, 10, "PRO TIP\nA stomped bug lands on its back. Walk into it to kick it at its friends. Teamwork!"); B.deco('rack', 131, 14); B.fill(123, 4, 128, 9); B.tok(129, 9, 3);
    B.goo(133, 145); for (let i = 0; i < 4; i++) B.plat('circ', 139, 10.5, 50, 44, .015, i * Math.PI / 2, 3); B.commit(140, 4); B.fill(134, 1, 146, 5, 0); B.tok(138, 10, 4);
    B.gnd(146, 160, 14); B.pipe(152, 14, 2, { pop: 1 }); B.pipe(156, 14, 3, { pop: 1, ph: 60 }); B.tok(156, 8, 2); B.deco('crystal', 149, 14); B.hid(154, 9, 'coffee');
    B.upS(161, 14, 4); B.gnd(165, 171, 10); B.q(167, 6, 'tok', 8); B.en('conf', 169, 10); B.dn(172, 10, 4); B.gnd(180, 211, 14); B.en('bug', 181, 14); B.en('bug', 183, 14); B.en('zombie', 186, 14);
    B.en('hal', 188, 10); B.goo(189, 192); B.plank(190, 191, 12); B.deco('term', 195, 14, 1); B.deco('crystal', 206, 14); B.fill(196, 4, 211, 4, 1); B.fill(205, 4, 211, 9, 1); B.brick(195, 10, 'life');
    return B.L;
  },
  () => { // ------------------------------------------------------------ 3. THE FRIDAY DEPLOY
    const B = builder({ w: 200, skin: 2, name: 'THE FRIDAY DEPLOY', no: '3', bg: 'ship', song: 'ship', spawn: [2.5, 12], goal: 0, cp: 88, areas: [{ x0: 0, x1: 176, bg: 'ship' }, { x0: 180, x1: 195, bg: 'hall', song: 'boss' }] });
    B.fill(0, 12, 12, 15); B.deco('prop', 0, 15); B.deco('lamp', 3, 12); B.msg(6, 8, "PERMISSION PROMPT\nShip the airship on a Friday at 4:59 PM? > 1. Yes  2. Yes, and don't ask again"); B.deco('flag', 11, 12);
    B.plank(14, 15, 11); B.fill(17, 12, 34, 15); B.cannon(25, 11, 0); B.deco('lamp', 19, 12); B.en('bugR', 22, 12); B.fill(28, 9, 34, 11); B.q(30, 5); B.q(31, 5, 'grow'); B.q(32, 5); B.en('zombie', 32, 9); B.deco('port', 29, 10); B.deco('port', 32, 10); B.deco('prop', 17, 15); B.tok(17, 11, 3);
    B.plat('h', 37, 10, 22, 0, .025); B.arc(35, 7);
    B.fill(41, 13, 59, 15); B.fill(43, 2, 58, 4); B.en('dead', 46, 5); B.en('dead', 50, 5, { t: 1 }); B.en('dead', 54, 5); B.tok(44, 12, 3); B.tok(48, 12, 2); B.tok(52, 12, 2); B.deco('port', 45, 3); B.deco('port', 51, 3); B.deco('lamp', 57, 13); B.deco('prop', 41, 15);
    B.todo(60, 66, 13); B.en('ptr', 65, 9); B.tok(62, 10, 3);
    B.fill(67, 11, 70, 13); B.fill(73, 9, 76, 11); B.fill(79, 7, 83, 9); B.en('bugR', 75, 9); B.en('ptr', 78, 4); B.tok(68, 10, 2); B.commit(82, 3); B.deco('port', 74, 10); B.deco('flag', 82, 7); B.tok(79, 6, 3);
    B.fill(85, 13, 106, 14); B.deco('lamp', 90, 13); B.fill(97, 12, 97, 12); B.cannon(97, 11, 0); B.q(94, 9, 'cape'); B.en('zombie', 102, 13); B.deco('prop', 85, 14); B.fill(104, 12, 106, 12);
    B.plank(97, 107, 17); B.commit(98, 15); B.tok(100, 16, 4); B.plank(108, 109, 15);
    B.plat('h', 110, 12, 30, 0, .022); B.plat('v', 115, 10.6, 0, 18, .024, 0, 4); B.tok(110, 9, 3); B.en('ptr', 114, 6);
    B.fill(120, 12, 141, 15); B.deco('prop', 120, 15); B.cannon(124, 11, 0); B.fill(128, 2, 137, 5); B.en('dead', 130, 6, { t: 1 }); B.en('dead', 134, 6); B.q(126, 8, 'grow'); B.deco('port', 131, 4); B.deco('lamp', 122, 12); B.hid(139, 8, 'life');
    B.plank(143, 146, 10); B.plank(147, 149, 7); B.commit(148, 3); B.en('ptr', 154, 5); B.tok(147, 6, 3); B.tok(143, 9, 3); B.plank(150, 153, 10);
    B.skin(3); B.deco('wall', 164, 8, 13); B.fill(154, 13, 176, 17); B.fill(164, 1, 176, 7); B.fill(173, 8, 176, 9); B.deco('torch', 163, 12); B.deco('torch', 168, 12); B.q(159, 9, 'grow'); B.q(160, 9); B.msg(166, 9, "BEYOND THIS DOOR\nKING REGRESSION. He was fixed in 1991. And '93. And '94. Stomp him 3 times."); B.en('bug', 161, 13); B.deco('door', 170, 13);
    B.L.door = { x: 170 * T + 16, y: 13 * T, to: { x: 183, y: 14, a: 1 } };
    B.room(180, 195, 1, 13); B.plank(182, 184, 11); B.plank(191, 193, 11); B.q(187, 9, 'grow'); B.q(188, 9); B.deco('banner', 183, 3); B.deco('banner', 191, 3); B.deco('throne', 187, 14); B.en('king', 192, 14);
    return B.L;
  },
  () => { // ------------------------------------------------------------ ?. the dev room
    const B = builder({ w: 104, name: 'THE DEV ROOM', no: '?', bg: 'night', song: 'title', spawn: [2.5, 14], goal: 95, cp: 0, areas: [{ x0: 0, x1: 103, bg: 'night' }] });
    B.gnd(0, 15, 14); B.msg(7, 10, "DEV ROOM\nWe told the publisher this was cut. You found all 9 Dragon Commits, so: thank you for playing. Really."); B.deco('tree', 11, 14); B.deco('bush', 3, 14, 2);
    B.plank(17, 45, 13); B.word('CLAUDE', 19, 7); B.q(54, 10, 'coffee'); B.plat('v', 44, 8.5, 0, 54, .02, 1.6, 2); B.plat('h', 48, 12, 24, 0, .02); B.gnd(52, 70, 14); B.deco('desk', 56, 14); B.deco('desk', 60, 14); B.deco('desk', 64, 14); B.deco('rack', 68, 14);
    B.msg(58, 10, "STICKY NOTE\nDear bug: it is not you, it is me. OK it is you. Signed, everyone on level 2."); B.hid(63, 9, 'life'); B.hid(64, 9, 'life'); B.hid(65, 9, 'life');
    B.up(71, 14, 3); B.gnd(77, 80, 11); B.dn(81, 11, 3); for (let i = 0; i < 4; i++) B.en('bug', 87 + i, 14); B.gnd(87, 103, 14); B.deco('bush', 98, 14, 3); B.tok(77, 10, 4); B.deco('tree', 78, 11); B.commit(42, 3); B.commit(66, 6); B.commit(79, 7);
    return B.L;
  }
];

/* ====================================================== painting levels to one long canvas */
const SK = [
  { base: '#d8a55e', d1: '#b9803f', d2: '#8f5b2c', hi: '#f0c98a', top: '#46bf46', topHi: '#a6ec64', topLo: '#1f7f3c', line: '#143a22', edge: '#3a2417' },
  { base: '#5b4a92', d1: '#46387a', d2: '#33285e', hi: '#8877c9', top: '#38b9a6', topHi: '#9af2dc', topLo: '#1c7480', line: '#10203c', edge: '#191030' },
  { base: '#a9653a', d1: '#834a2a', d2: '#5f321f', hi: '#d4905a', top: '#e2b06a', topHi: '#ffe0a0', topLo: '#8a5a34', line: '#2a1410', edge: '#2a1410' },
  { base: '#6f7896', d1: '#565e7c', d2: '#3f4560', hi: '#9fa9c8', top: '#a9b4d4', topHi: '#e4eaff', topLo: '#5c6484', line: '#1c1e30', edge: '#1c1e30' }
];
const LEDGE = [['#f2a6c0', '#e07fa4', '#ffd6e2'], ['#8fd0f2', '#5fa9dc', '#d2f0ff'], ['#f6d272', '#dba63c', '#fff0b8']];
let texCache = null;
function textures() {
  if (texCache) return texCache;
  return texCache = SK.map((s, k) => {
    const [c, g] = G.canvas(32, 32); R(g, 0, 0, 32, 32, s.base);
    if (k === 0) for (const [x, y, w] of [[3, 4, 6], [18, 2, 4], [12, 13, 7], [25, 11, 5], [2, 19, 5], [17, 23, 6], [7, 27, 4], [27, 27, 3]]) { R(g, x, y, w, 3, s.d1); R(g, x + 1, y + 3, w - 1, 1, s.d2); R(g, x, y, w - 2, 1, s.hi); }
    if (k === 1) { for (const [x, y, w, h] of [[0, 0, 15, 9], [16, 3, 15, 10], [6, 11, 13, 9], [21, 15, 10, 9], [0, 22, 14, 9], [15, 25, 16, 6]]) { R(g, x, y, w, h, s.d1); R(g, x, y, w - 1, 1, s.hi); R(g, x, y, 1, h - 1, s.base); R(g, x + 1, y + h - 1, w - 1, 1, s.d2); R(g, x + w - 1, y + 1, 1, h - 1, s.d2); } R(g, 9, 14, 1, 3, '#6fe0d0'); R(g, 11, 14, 2, 1, '#6fe0d0'); R(g, 11, 16, 2, 1, '#6fe0d0'); }
    if (k === 2) for (let y = 0; y < 32; y += 8) { R(g, 0, y, 32, 1, s.hi); R(g, 0, y + 6, 32, 1, s.d1); R(g, 0, y + 7, 32, 1, s.d2); const o = y % 16 ? 4 : 20; R(g, o, y, 1, 8, s.d2); R(g, o + 2, y + 3, 1, 1, s.d2); R(g, o - 2, y + 3, 1, 1, s.d2); R(g, (o + 13) % 32, y + 3, 6, 1, s.d1); }
    if (k === 3) for (let y = 0; y < 32; y += 8) { const o = y % 16 ? 8 : 0; for (let x = -16; x < 32; x += 16) { R(g, x + o, y, 15, 7, (x + y) % 32 === 0 ? '#7d86a6' : s.base); R(g, x + o, y, 15, 1, s.hi); R(g, x + o, y + 6, 15, 1, s.d1); R(g, x + o + 15, y, 1, 8, s.d2); } R(g, 0, y + 7, 32, 1, s.d2); }
    return c;
  });
}
const DECO = {
  wall(g, x, y, n) { for (let j = 0; j < 80; j += 10) for (let i = -10; i < n * 16; i += 20) { const o = j / 10 & 1 ? 10 : 0, w = Math.min(19, n * 16 - i - o), X = Math.max(0, i + o); if (w > 0) { R(g, x + X, y + j, i + o + 20 - X, 10, '#1e1a38'); R(g, x + X, y + j, i + o + 19 - X, 9, '#39335c'); R(g, x + X, y + j, i + o + 19 - X, 1, '#4d4678'); } } for (let j = 0; j < 80; j++) R(g, x - (hash(j >> 3, 7) * 7 | 0), y + j, 8, 1, '#1e1a38'); },
  sign(g, x, y, v) { R(g, x + 7, y - 14, 3, 14, INK); R(g, x + 8, y - 14, 1, 14, '#b9803f'); R(g, x - 4, y - 25, 26, 13, INK); R(g, x - 3, y - 24, 24, 11, '#e0a868'); R(g, x - 3, y - 24, 24, 1, '#ffe0b0'); R(g, x - 3, y - 14, 24, 1, '#a8683a'); G.text(g, v === '>' ? '-->' : v === '<' ? '<--?' : v, x + 9, y - 21, { small: v.length > 1, align: 'center', color: '#5a2a14' }); },
  arrow(g, x, y) { G.text(g, 'V', x + 48, y - 48, { color: '#ffcb4d', outline: INK, align: 'center' }); },
  bush(g, x, y, n) { for (let i = 0; i < n; i++) G.disc(g, x + 8 + i * 12, y - 6, 9 + (i & 1) * 2, '#14522f'); for (let i = 0; i < n; i++) { G.disc(g, x + 8 + i * 12, y - 6, 8 + (i & 1) * 2, '#2f9a48'); G.disc(g, x + 6 + i * 12, y - 9, 4, '#74d45a'); R(g, x + 5 + i * 12, y - 12, 3, 1, '#c4f58a'); } R(g, x - 3, y, n * 12 + 12, 6, '#2f9a48'); },
  flower(g, x, y) { for (const [dx, c, h] of [[2, '#fff', 9], [9, '#ffcb4d', 12]]) { R(g, x + dx, y - h, 1, h, '#1f7f3c'); R(g, x + dx - 2, y - 3, 2, 1, '#1f7f3c'); G.disc(g, x + dx, y - h - 2, 3, INK); G.disc(g, x + dx, y - h - 2, 2, c); R(g, x + dx, y - h - 2, 1, 1, C.red); } },
  tree(g, x, y) { R(g, x + 5, y - 26, 8, 26, INK); R(g, x + 6, y - 26, 6, 26, '#a8683a'); R(g, x + 7, y - 26, 2, 26, '#d8a55e'); for (const [dx, dy, r] of [[9, -46, 13], [-1, -34, 11], [19, -34, 11], [9, -32, 11]]) G.disc(g, x + dx, y + dy, r + 1, '#14522f'); for (const [dx, dy, r] of [[-1, -34, 11], [19, -34, 11], [9, -32, 11], [9, -46, 13]]) { G.disc(g, x + dx, y + dy, r, '#2f9a48'); G.disc(g, x + dx - 3, y + dy - 3, r - 5, '#58c04c'); R(g, x + dx - 6, y + dy - r + 4, 5, 2, '#c4f58a'); } for (const [dx, dy] of [[4, -44], [16, -36], [0, -30]]) { G.disc(g, x + dx, y + dy, 2, '#d97757'); R(g, x + dx - 1, y + dy - 1, 1, 1, '#ffe0c0'); } },
  fence(g, x, y, n) { R(g, x, y - 10, n * 16, 4, INK); R(g, x, y - 9, n * 16, 2, '#fff'); for (let i = 0; i < n * 2; i++) { R(g, x + i * 8, y - 14, 5, 14, INK); R(g, x + i * 8 + 1, y - 13, 3, 13, '#fff'); R(g, x + i * 8 + 3, y - 13, 1, 13, '#b9c3dc'); } },
  crystal(g, x, y) { for (const [dx, h, w, c, l] of [[0, 14, 5, '#2fae9f', '#b6fff0'], [5, 22, 7, '#d06ad8', '#ffd0ff'], [12, 11, 5, '#4f9dff', '#d0ecff']]) { for (let i = 0; i < h; i++) { const ww = i < 4 ? Math.max(1, w * i / 4) : w; R(g, x + dx + (w - ww) / 2 - 1, y - h + i, ww + 2, 1, INK); R(g, x + dx + (w - ww) / 2, y - h + i, ww, 1, c); R(g, x + dx + (w - ww) / 2, y - h + i, Math.max(1, ww / 3), 1, l); } } },
  term(g, x, y, v) { R(g, x, y - 26, 26, 20, INK); R(g, x + 1, y - 25, 24, 18, '#c9c2a8'); R(g, x + 1, y - 25, 24, 1, '#fff8dc'); R(g, x + 3, y - 23, 20, 14, '#0a2a18'); G.text(g, v ? '404' : 'A:/>', x + 5, y - 21, { small: true, color: '#5dff8a' }); G.text(g, v ? ':-(' : 'HI_', x + 5, y - 14, { small: true, color: '#5dff8a' }); R(g, x + 6, y - 6, 14, 6, INK); R(g, x + 7, y - 6, 12, 5, '#a8a188'); },
  rack(g, x, y) { R(g, x, y - 38, 20, 38, INK); R(g, x + 1, y - 37, 18, 36, '#3a3f58'); for (let i = 0; i < 6; i++) { R(g, x + 3, y - 35 + i * 6, 14, 4, '#1a1a28'); R(g, x + 4, y - 34 + i * 6, 2, 1, i % 3 ? '#5dff8a' : C.red); R(g, x + 8, y - 34 + i * 6, 7, 1, '#6f7690'); } R(g, x + 1, y - 37, 18, 1, '#8d95b8'); },
  todo(g, x, y) { R(g, x + 7, y - 12, 2, 12, INK); R(g, x - 5, y - 24, 30, 13, INK); R(g, x - 4, y - 23, 28, 11, '#ffcb4d'); G.text(g, '//TODO', x + 11, y - 20, { small: true, align: 'center', color: INK }); },
  lamp(g, x, y) { R(g, x + 6, y - 30, 4, 30, INK); R(g, x + 7, y - 30, 2, 30, '#c9a24a'); R(g, x + 2, y - 40, 12, 12, INK); R(g, x + 3, y - 39, 10, 9, '#ffe98a'); R(g, x + 5, y - 37, 4, 5, '#fff'); R(g, x + 4, y - 43, 8, 3, INK); },
  flag(g, x, y) { R(g, x + 6, y - 62, 4, 62, INK); R(g, x + 7, y - 62, 2, 62, '#d8a55e'); R(g, x + 10, y - 60, 32, 20, INK); R(g, x + 10, y - 59, 31, 18, '#7b3fc4'); R(g, x + 10, y - 59, 31, 2, '#b98aff'); G.text(g, 'WIP', x + 25, y - 54, { align: 'center', color: '#fff' }); },
  port(g, x, y) { G.disc(g, x + 8, y + 8, 7, INK); G.disc(g, x + 8, y + 8, 6, '#c9a24a'); G.disc(g, x + 8, y + 8, 4, '#24406a'); R(g, x + 6, y + 5, 3, 2, '#9fd8ff'); },
  torch(g, x, y) { R(g, x + 5, y - 32, 6, 12, INK); R(g, x + 6, y - 31, 4, 10, '#c9a24a'); R(g, x + 3, y - 35, 10, 4, INK); },
  door(g, x, y) { R(g, x - 4, y - 46, 40, 46, INK); R(g, x - 2, y - 44, 36, 44, '#c9a24a'); R(g, x, y - 42, 32, 42, INK); R(g, x + 1, y - 41, 30, 41, '#8a2f3f'); for (let i = 0; i < 4; i++) { R(g, x + 1 + i * 8, y - 41, 1, 41, '#5f1d2c'); R(g, x + 2 + i * 8, y - 41, 1, 41, '#c04a58'); } R(g, x + 1, y - 32, 30, 3, INK); R(g, x + 1, y - 12, 30, 3, INK); G.disc(g, x + 25, y - 20, 2, C.gold); G.text(g, 'PROD', x + 16, y - 24, { align: 'center', color: '#ffcb4d', outline: INK }); },
  banner(g, x, y) { R(g, x - 1, y, 24, 58, INK); R(g, x, y, 22, 56, '#9a2438'); R(g, x, y, 2, 56, '#d04a5a'); R(g, x, y + 48, 7, 8, '#9a2438'); g.clearRect(x + 8, y + 52, 6, 6); G.spark(g, x + 11, y + 22, 9, C.gold); R(g, x - 3, y - 2, 28, 4, '#c9a24a'); },
  throne(g, x, y) { R(g, x - 2, y - 52, 36, 52, INK); R(g, x, y - 50, 32, 50, '#c9851a'); R(g, x + 3, y - 46, 26, 46, '#6a2fa8'); R(g, x + 3, y - 46, 26, 2, '#b98aff'); R(g, x, y - 50, 32, 2, C.gold); R(g, x - 4, y - 18, 40, 18, INK); R(g, x - 3, y - 17, 38, 17, '#c9851a'); R(g, x - 3, y - 17, 38, 2, C.gold); G.text(g, 'V1.0', x + 16, y - 10, { small: true, align: 'center', color: INK }); },
  desk(g, x, y) { R(g, x, y - 14, 34, 4, INK); R(g, x + 1, y - 13, 32, 2, '#d8a55e'); R(g, x + 2, y - 10, 3, 10, INK); R(g, x + 29, y - 10, 3, 10, INK); R(g, x + 9, y - 30, 18, 14, INK); R(g, x + 10, y - 29, 16, 12, '#c9c2a8'); R(g, x + 12, y - 27, 12, 8, '#1b3a8a'); R(g, x + 13, y - 26, 7, 1, '#fff'); R(g, x + 13, y - 24, 9, 1, '#ffcb4d'); R(g, x + 15, y - 16, 6, 2, INK); }
};
function paintLevel(L) {
  const [cv, g] = G.canvas(L.w * T, PH), tex = textures(), at = (x, y) => x < 0 || x >= L.w || y >= LH ? 1 : y < 0 ? L.map[x] : L.map[y * L.w + x], mass = c => c === 1 || SLOPE(c);
  const texture = (k, x, y, w, h) => g.drawImage(tex[k], x & 31, y & 31, w, h, x, y, w, h);
  for (const l of [...L.ledges].filter(l => !l.plank).sort((a, b) => a.y - b.y)) { // big soft storybook hills you can stand on
    const [c, d, hi] = LEDGE[l.col], x = l.x0 * T, w = (l.x1 - l.x0 + 1) * T, y = l.y * T; let b = l.y; while (b < LH && at(l.x0, b) !== 1 && at(l.x1, b) !== 1) b++; const h = b * T - y;
    R(g, x + 1, y, w - 2, h, INK); R(g, x, y + 2, w, h - 2, INK); R(g, x + 1, y + 1, w - 2, h - 1, c);
    for (let yy = y + 12; yy < y + h; yy += 8) for (let xx = x + ((yy >> 3) & 1 ? 4 : 12); xx < x + w - 4; xx += 16) { R(g, xx, yy, 3, 3, d); R(g, xx, yy, 2, 1, hi); }
    R(g, x + 1, y + 1, w - 2, 7, '#46bf46'); R(g, x + 1, y + 1, w - 2, 2, '#a6ec64'); for (let xx = x + 1; xx < x + w - 1; xx += 4) R(g, xx, y + 7, 3, 2 + (hash(xx, y) * 3 | 0), '#1f7f3c'); R(g, x + w - 4, y + 9, 3, h - 9, d); R(g, x + 1, y + 9, 1, h - 9, hi);
  }
  for (const d of L.deco) if (DECO[d.k]) DECO[d.k](g, d.x, d.y, d.v);
  if (L.goal) { const x = L.goal * T, y = 14 * T; for (const px of [x - 20, x + 20]) { R(g, px - 1, y - 100, 8, 100, INK); for (let i = 0; i < 25; i++) R(g, px, y - 99 + i * 4, 6, 4, i & 1 ? '#fff' : C.clay); R(g, px, y - 99, 1, 99, '#fff'); G.disc(g, px + 3, y - 104, 6, INK); G.disc(g, px + 3, y - 104, 5, C.gold); R(g, px, y - 107, 2, 2, '#fff'); } }
  if (L.cp) { let gy = 0; while (at(L.cp, gy) !== 1 || gy < 6) gy++; const y = gy * T, x = L.cp * T; for (const px of [x - 8, x + 20]) { R(g, px, y - 46, 6, 46, INK); R(g, px + 1, y - 45, 4, 45, '#4f9dff'); R(g, px + 1, y - 45, 1, 45, '#d2f0ff'); G.disc(g, px + 3, y - 48, 4, INK); G.disc(g, px + 3, y - 48, 3, C.gold); } L.cpY = y; }
  for (let y = 0; y < LH; y++) for (let x = 0; x < L.w; x++) {
    const c = at(x, y), X = x * T, Y = y * T, k = L.sk[y * L.w + x], s = SK[k];
    if (c === 1) {
      texture(k, X, Y, T, T);
      const up = at(x, y - 1), dn = at(x, y + 1), lf = at(x - 1, y), rt = at(x + 1, y);
      if (k === 1 || k === 3) { if (hash(x, y) > .93) { R(g, X + 3, Y + 5, 9, 7, s.d2); G.text(g, hash(y, x) > .5 ? '{}' : '//', X + 4, Y + 6, { small: true, color: s.hi }); } }
      if (!mass(lf)) { R(g, X, Y, 1, T, s.edge); R(g, X + 1, Y, 2, T, s.hi); }
      if (!mass(rt)) { R(g, X + 15, Y, 1, T, s.edge); R(g, X + 12, Y, 3, T, s.d1); R(g, X + 14, Y, 1, T, s.d2); }
      if (!mass(dn) && y < LH - 1) { R(g, X, Y + 15, T, 1, s.edge); R(g, X, Y + 12, T, 3, s.d2); if (k === 1) { const n = 2 + hash(x, y) * 9 | 0; for (let i = 0; i < 3; i++) { const h = 3 + hash(x * 3 + i, y) * n | 0, w = 5 - i; R(g, X + i * 5, Y + 15, w, h, s.edge); R(g, X + i * 5 + 1, Y + 14, w - 2, h, s.d1); } } if (k === 2) { R(g, X, Y + 13, T, 2, '#c9a24a'); R(g, X + 6, Y + 13, 2, 2, '#fff0b8'); } }
      if (!mass(up)) {
        R(g, X, Y, T, 1, s.line); R(g, X, Y + 1, T, 2, s.topHi); R(g, X, Y + 3, T, 3, s.top); R(g, X, Y + 6, T, 1, s.topLo);
        if (k < 2) for (let i = 0; i < 4; i++) { const h = 1 + (hash(x * 4 + i, y) * 4 | 0); R(g, X + i * 4, Y + 6, 3, h, s.top); R(g, X + i * 4, Y + 6 + h, 3, 1, s.topLo); }
        else { R(g, X, Y + 7, T, 1, s.line); if (k === 2) { R(g, X + 3, Y + 4, 2, 2, s.topLo); R(g, X + 11, Y + 4, 2, 2, s.topLo); } }
        if (!mass(lf)) { R(g, X, Y, 1, 7, s.line); g.clearRect(X, Y, 1, 2); g.clearRect(X + 1, Y, 1, 1); } if (!mass(rt)) { R(g, X + 15, Y, 1, 7, s.line); g.clearRect(X + 15, Y, 1, 2); g.clearRect(X + 14, Y, 1, 1); }
      }
    } else if (SLOPE(c)) for (let i = 0; i < 16; i++) { const h = Math.floor(slopeY(c, i + .5)); if (h < 16) { texture(k, X + i, Y + h, 1, 16 - h); } const ln = 16 - h + 8; R(g, X + i, Y + h, 1, Math.min(1, ln), s.line); R(g, X + i, Y + h + 1, 1, 2, s.topHi); R(g, X + i, Y + h + 3, 1, 3, s.top); const e = 6 + (hash((x * 16 + i) >> 2, y) * 4 | 0); R(g, X + i, Y + h + 6, 1, e - 5, (i & 3) === 3 ? s.topLo : s.top); R(g, X + i, Y + h + e + 1, 1, 1, s.topLo); }
    else if (c === 2 && L.ledges.some(l => l.plank && l.y === y && x >= l.x0 && x <= l.x1)) { const l = x === 0 || at(x - 1, y) !== 2, r = at(x + 1, y) !== 2; R(g, X, Y, T, 9, INK); R(g, X + (l ? 1 : 0), Y + 1, T - (l ? 1 : 0) - (r ? 1 : 0), 7, '#c98a4b'); R(g, X + (l ? 1 : 0), Y + 1, T - (l ? 1 : 0) - (r ? 1 : 0), 2, '#ffdca0'); R(g, X, Y + 6, T, 2, '#8a5a2e'); R(g, X + 7, Y + 2, 1, 6, '#8a5a2e'); R(g, X + 3, Y + 4, 1, 1, INK); R(g, X + 12, Y + 4, 1, 1, INK); if (l || r) { R(g, X + (l ? 3 : 9), Y + 9, 4, 5, INK); R(g, X + (l ? 4 : 10), Y + 9, 2, 4, '#8a5a2e'); } }
  }
  for (const p of L.pipes) { // Unix pipes, obviously
    const x = p.x * T, y = p.y * T, h = p.h * T, col = p.to ? '#e8a33a' : '#2fa89c', bar = (X, Y, w, hh) => { R(g, X, Y, w, hh, INK); R(g, X + 1, Y + 1, w - 2, hh - 2, col); R(g, X + 2, Y + 1, 3, hh - 2, G.shade(col, .75)); R(g, X + 6, Y + 1, 5, hh - 2, G.shade(col, .35)); R(g, X + w - 9, Y + 1, 4, hh - 2, G.shade(col, -.25)); R(g, X + w - 5, Y + 1, 4, hh - 2, G.shade(col, -.5)); };
    bar(x + 2, y + 14, 28, h - 14); bar(x, y, 32, 15); R(g, x + 1, y + 13, 30, 1, G.shade(col, -.5)); if (h > 16) R(g, x + 3, y + 15, 26, 2, G.shade(col, -.55));
    if (h >= 32) { R(g, x + 14, y + 20, 4, 9, INK); R(g, x + 15, y + 21, 2, 7, '#fff'); }
  }
  for (const s of L.signs) G.text(g, s.s, s.x * T, s.y * T + 6, { color: '#ffe08a', shadow: INK });
  for (const f of L.fakes) { const [c, fg] = G.canvas((f.x1 - f.x0 + 1) * T, (f.y1 - f.y0 + 1) * T), k = 1; for (let y = 0; y < c.height; y += 16) for (let x = 0; x < c.width; x += 16) fg.drawImage(tex[k], (f.x0 * T + x) & 31, (f.y0 * T + y) & 31, 16, 16, x, y, 16, 16); R(fg, c.width - 1, 0, 1, c.height, SK[1].edge); R(fg, c.width - 4, 0, 3, c.height, SK[1].d2); f.img = c; }
  L.img = cv;
}

/* ====================================================== parallax backdrops */
const bgCache = {};
function wrapLayer(w, h, fn) { const [c, g] = G.canvas(w, h); for (const o of [-w, 0, w]) { g.save(); g.translate(o, 0); fn(g); g.restore(); } return c; }
function hillShape(g, cx, base, r, h, col, hi, lo, line, spots) {
  for (let x = -r; x <= r; x++) { const y = base - h * Math.sqrt(1 - (x / (r + 1)) ** 2), e = Math.abs(x) / r; R(g, cx + x, y, 1, base - y + 60, line); R(g, cx + x, y + 2, 1, base - y + 60, x > r * .55 ? lo : col); if (x < -r * .1 && x > -r * .75) R(g, cx + x, y + 2, 1, 4 + h * .10 * (1 - e), hi); if (x > r * .45 && x <= r * .55 && (x & 1)) R(g, cx + x, y + 2, 1, base - y + 60, lo); }
  if (spots) for (let i = 0; i < spots; i++) { const a = hash(cx + i, 3) * 1.4 - .7, d = .25 + hash(cx, i) * .5; R(g, cx + a * r * .8, base - h * d * Math.sqrt(1 - (a * .8) ** 2) + 6, 4, 6, lo); R(g, cx + a * r * .8, base - h * d * Math.sqrt(1 - (a * .8) ** 2) + 6, 3, 2, hi); }
}
function cloudShape(g, x, y, s, a, b, line) { const p = [[0, 0, 9], [12, -6, 12], [27, -3, 11], [38, 2, 8]]; if (line) for (const [dx, dy, r] of p) G.disc(g, x + dx * s, y + dy * s, r * s + 1, line); for (const [dx, dy, r] of p) G.disc(g, x + dx * s, y + dy * s + 2, r * s, b); for (const [dx, dy, r] of p) G.disc(g, x + dx * s - 1, y + dy * s - 1, r * s - 2, a); }
function backdrop(k) { // -> list of {img, fx (parallax), y, vx (drift)}
  if (bgCache[k]) return bgCache[k]; let out;
  const [sky, sg] = G.canvas(256, 224);
  if (k === 'grass' || k === 'night') {
    const n = k === 'night'; G.bands(sg, 0, 0, 256, 224, n ? ['#120c33', '#1b1450', '#2a1f70', '#46308f', '#6b45a8', '#9a63bd', '#d18cc4'] : ['#3f8ff0', '#58a6f7', '#73bafb', '#92cdfd', '#b3dffe', '#d3eefe', '#eef9ff']);
    if (n) { for (let i = 0; i < 70; i++) R(sg, hash(i, 1) * 256, hash(i, 2) * 130, 1, 1, i % 5 ? '#c9b8ff' : '#fff'); G.disc(sg, 200, 46, 17, '#fff6d8'); G.disc(sg, 193, 42, 14, '#1b1450'); }
    const T1 = n ? ['#4a3a95', '#6a55bb', '#382a78', '#281c5e'] : ['#8fd6c4', '#c4f0dc', '#6cbdb4', '#5aa6ac'], T2 = n ? ['#2f5a78', '#4a88a0', '#22425f', '#152c48'] : ['#5cc86c', '#b0ee84', '#38a05c', '#2a7a50'];
    out = [{ img: sky, fx: 0, y: 0 },
      { img: wrapLayer(384, 90, g => { for (const [x, y, s] of [[20, 50, 1], [120, 28, .8], [215, 56, 1.2], [320, 30, .9]]) cloudShape(g, x, y, s, n ? '#8a6cc4' : '#fff', n ? '#5f479c' : '#cfe6fb', n ? '#3a2a70' : '#8fbce8'); }), fx: .12, y: 14, vx: .05 },
      { img: wrapLayer(512, 150, g => { for (const [x, r, h] of [[60, 70, 84], [170, 52, 58], [262, 84, 104], [380, 60, 70], [460, 66, 88]]) hillShape(g, x, 110, r, h, T1[0], T1[1], T1[2], T1[3], 3); }), fx: .25, y: 84 },
      { img: wrapLayer(512, 130, g => { for (const [x, r, h] of [[20, 60, 48], [130, 74, 66], [240, 46, 36], [330, 70, 58], [440, 62, 44]]) hillShape(g, x, 90, r, h, T2[0], T2[1], T2[2], T2[3], 4); for (let x = 0; x < 512; x += 64) { G.disc(g, x + 20, 100, 16, T2[3]); G.disc(g, x + 20, 101, 15, T2[2]); G.disc(g, x + 48, 106, 13, T2[3]); G.disc(g, x + 48, 107, 12, T2[2]); G.disc(g, x + 16, 95, 6, T2[0]); } }), fx: .5, y: 118 }];
  } else if (k === 'cave') {
    G.bands(sg, 0, 0, 256, 224, ['#0d0820', '#130c30', '#1b1240', '#241852', '#2f2068', '#1b1240']);
    out = [{ img: sky, fx: 0, y: 0 },
      { img: wrapLayer(384, 224, g => { const lines = ['10 PRINT "HI"', '20 GOTO 10', 'REM ???', 'PERFORM UNTIL', '#DEFINE TRUE 0', 'IF (X = 1)', 'DO NOT DELETE']; for (let i = 0; i < 14; i++) G.text(g, lines[i % 7], (i * 97) % 370, 36 + i * 11, { small: true, color: i % 3 ? '#3b2f78' : '#2f5a80' }); }), fx: .12, y: 0 },
      { img: wrapLayer(512, 224, g => { for (const [x, w] of [[20, 34], [130, 22], [230, 44], [350, 26], [440, 36]]) for (let y = 0; y < 224; y++) { const k2 = Math.abs(y - 112) / 112, ww = w * (.42 + k2 * k2 * .9) + (hash(x, y >> 3) * 4 | 0); R(g, x - ww / 2, y, ww, 1, '#151033'); R(g, x - ww / 2 + 2, y, ww - 4, 1, '#372a72'); R(g, x - ww / 2 + 2, y, ww * .2, 1, '#5c4aa8'); R(g, x + ww / 2 - 6, y, 4, 1, '#281d58'); } }), fx: .28, y: 0 },
      { img: wrapLayer(512, 224, g => { for (let i = 0; i < 26; i++) { const x = i * 20 + hash(i, 9) * 10, h = 24 + hash(i, 5) * 46, w = 14 + hash(i, 6) * 10; for (let y = 0; y < h; y++) { const ww = w * (1 - y / h); R(g, x - ww / 2, 30 + y, ww, 1, '#241a52'); R(g, x - ww / 2, 30 + y, ww * .25, 1, '#4b3b92'); } const h2 = 16 + hash(i, 7) * 34; for (let y = 0; y < h2; y++) { const ww = w * 1.3 * (1 - y / h2); R(g, x + 8 - ww / 2, 176 - y, ww, 1, '#241a52'); R(g, x + 8 - ww / 2, 176 - y, ww * .25, 1, '#4b3b92'); } if (i % 5 === 1) { R(g, x + 2, 150, 3, 26, '#1f7f88'); R(g, x + 6, 158, 3, 18, '#2fae9f'); R(g, x + 2, 150, 1, 26, '#9af2dc'); } } R(g, 0, 176, 512, 48, '#241a52'); R(g, 0, 0, 512, 30, '#241a52'); }), fx: .5, y: 0 }];
  } else if (k === 'ship') {
    G.bands(sg, 0, 0, 256, 224, ['#1a1440', '#2f1d5c', '#552a72', '#8a3a78', '#c4526c', '#ec7d5a', '#ffb45e', '#ffdc86']); G.disc(sg, 176, 158, 27, '#ffe9a8'); G.disc(sg, 176, 158, 24, '#fff6d8'); for (let y = 0; y < 5; y++) R(sg, 140, 160 + y * 5, 72, 1 + (y >> 1), ['#ec7d5a', '#ffb45e'][y & 1]); for (let i = 0; i < 26; i++) R(sg, hash(i, 1) * 256, hash(i, 2) * 60, 1, 1, '#ffe0ff');
    out = [{ img: sky, fx: 0, y: 0 },
      { img: wrapLayer(384, 90, g => { for (const [x, y, s] of [[10, 40, 1.1], [90, 60, .7], [170, 36, 1.3], [290, 56, 1]]) cloudShape(g, x, y, s, '#d8688a', '#9a4680', '#6a3070'); }), fx: .1, y: 96, vx: .2 },
      { img: wrapLayer(512, 110, g => { for (const [x, y, s] of [[20, 60, 1.6], [110, 66, 1.4], [200, 58, 1.8], [310, 64, 1.5], [400, 58, 1.7], [480, 66, 1.3]]) cloudShape(g, x, y, s, '#f4a08a', '#b85a84', '#6a3070'); R(g, 0, 76, 512, 40, '#b85a84'); }), fx: .3, y: 150, vx: .5 }];
  } else { // vault / hall: indoors
    const hall = k === 'hall'; const b = hall ? ['#2b2145', '#3a2d5a', '#1e1734'] : ['#1f3352', '#2a4568', '#16263f']; R(sg, 0, 0, 256, 224, b[0]);
    for (let y = 0; y < 224; y += 12) for (let x = -24; x < 256; x += 24) { const o = y / 12 & 1 ? 12 : 0; R(sg, x + o, y, 23, 11, hash(x + o, y) > .7 ? b[1] : b[0]); R(sg, x + o, y, 23, 1, b[1]); R(sg, x + o, y + 11, 24, 1, b[2]); R(sg, x + o + 23, y, 1, 12, b[2]); }
    for (const x of hall ? [104, 152 - 48 + 48] : [30, 110, 190]) if (!hall) { R(sg, x, 60, 36, 60, INK); G.disc(sg, x + 18, 60, 18, INK); R(sg, x + 3, 60, 30, 57, '#4f9dff'); G.disc(sg, x + 18, 60, 15, '#4f9dff'); R(sg, x + 5, 56, 8, 58, '#9fd0ff'); R(sg, x + 17, 44, 2, 74, INK); R(sg, x + 3, 84, 30, 2, INK); }
    if (hall) { R(sg, 100, 30, 56, 66, INK); G.disc(sg, 128, 34, 28, INK); G.disc(sg, 128, 34, 25, '#c4526c'); R(sg, 103, 34, 50, 59, '#c4526c'); G.disc(sg, 128, 52, 19, '#ffb45e'); G.spark(sg, 128, 52, 17, '#a02f3a'); for (const x of [115, 140]) R(sg, x, 10, 2, 84, INK); R(sg, 103, 72, 50, 2, INK); }
    out = [{ img: sky, fx: hall ? 0 : .3, y: 0 }];
  }
  return bgCache[k] = out;
}

/* ====================================================== songs. Leads by hand, bass and chords from the chord names */
const NN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'], nn = m => NN[m % 12] + (Math.floor(m / 12) - 1);
const chord = s => { const m = /^([A-G][#b]?)(m?)$/.exec(s), r = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 }[m[1]]; return [r, r + (m[2] ? 3 : 4), r + 7]; };
const bass = (cs, st) => cs.split(' ').map(c => { const [r, , f] = chord(c), a = nn(36 + r), b = nn((r > 4 ? 24 : 36) + f), u = nn(48 + r); return { oom: `${a}:3 -:1 ${b}:3 -:1 ${a}:3 -:1 ${b}:2 ${a}:2`, drive: `${a}:2 ${a} ${u} ${a} ${a} ${u} ${a} ${b}`, slow: `${a}:6 ${b}:2 ${a}:4 ${u}:4`, gallop: `${a}:2 ${a}:1 ${a} ${u}:2 ${a} ${a}:2 ${a}:1 ${a} ${u}:2 ${b}` }[st]; }).join(' | ');
const comp = (cs, st) => cs.split(' ').map(c => { const n = chord(c).map(x => nn(60 + x)), k = n.join('+'), n2 = nn(72 + chord(c)[0]); return { off: `-:4 ${k}:2 -:2 -:4 ${k}:2 -:2`, skank: `-:2 ${k}:2 -:2 ${k}:2 -:2 ${k}:2 -:2 ${k}:2`, arp: Array(4).fill(`${n[0]}:1 ${n[1]} ${n[2]} ${n2}`).join(' '), pad: `${k}:16` }[st]; }).join(' | ');
const tune = (bpm, cs, lead, o) => ({ bpm, ch: [{ wave: o.w || 'pulse25', vol: o.v || .15, vib: .006, notes: lead }, { wave: 'tri', vol: .26, notes: bass(cs, o.b) }, { wave: o.cw || 'pulse12', vol: o.cv || .07, notes: comp(cs, o.c), pluck: 1 }, { wave: 'drums', vol: o.dv || .17, notes: o.d }] });
const SONG = {
  title: tune(134, 'C Am F G C Am Dm C', 'E5:4 G5:2 C6:6 B5:2 A5 | G5:3 E5:3 C5:2 E5:8 | F5:4 A5:2 C6:6 A5:2 F5 | G5:3 A5:3 G5:2 D5:8 | E5:4 G5:2 C6:6 D6:2 C6 | A5:3 B5:3 C6:2 E6:8 | D6:3 C6:3 A5:2 B5:3 A5:3 G5:2 | C6:6 G5:2 C6:4 -:4', { b: 'oom', c: 'skank', d: 'k:2 h s h k h s h | k:2 h s h k k s o' }),
  map: tune(116, 'G Em C D G Em C G', 'D5:3 B4:1 G4:2 B4 D5:4 E5:2 D5 | B4:3 G4:1 E4:2 G4 B4:8 | C5:3 E5:1 G5:2 E5 C5:4 D5:2 E5 | D5:6 A4:2 D5:8 | D5:3 B4:1 G4:2 B4 D5:4 E5:2 D5 | G5:3 F#5:1 E5:2 D5 B4:8 | C5:2 D5 E5 C5 D5 E5 F#5 D5 | G5:6 D5:2 G4:8', { w: 'pulse12', v: .17, b: 'oom', c: 'off', d: 'k:4 h k h:2 h' }),
  day: tune(162, 'F C Gm F F Gm C F Dm Am Bb C Dm Bb C F', 'C5:2 F5 A5 C6:4 A5:2 G5 F5 | G5:3 E5:3 C5:6 -:4 | D5:2 G5 Bb5 D6:4 C6:2 Bb5 G5 | A5:3 F5:3 C5:6 -:4 | A5:2 F5 A5 C6:4 D6:4 C6:2 | Bb5:2 G5 Bb5 D6:4 C6:2 Bb5 A5 | G5:4 A5:2 Bb5 G5:4 E5:4 | F5:6 A4:2 C5 F5:6 | -:2 D5 F5 A5 G5:4 F5:4 | -:2 C5 E5 G5 F5:4 E5:4 | -:2 Bb4 D5 F5 E5:4 D5:4 | C5:3 D5:3 E5:2 G5:8 | -:2 D5 F5 A5 D6:4 C6:4 | Bb5:3 A5:3 G5:2 F5:4 D5:4 | G5:2 G5 A5 Bb5 C6:4 E5:4 | F5:4 C5:2 A4 F4:8', { b: 'oom', c: 'off', d: 'k:2 h sh h k k sh h' }),
  cave: tune(106, 'Am Am F G Am D F E', 'A4:6 -:2 C5:2 B4 A4:4 | E5:10 -:6 | F5:6 -:2 E5:2 C5 A4:4 | B4:10 -:6 | A4:4 C5:2 E5 A5:4 G5:4 | F#5:8 D5:4 -:4 | F5:4 E5:2 C5 A4:4 C5:4 | B4:6 G#4:6 E4:4', { w: 'tri', v: .17, b: 'slow', c: 'arp', cv: .055, d: 'k:6 t:2 -:4 h:2 t', dv: .13 }),
  ship: tune(154, 'Dm Dm Bb C Dm Gm A Dm F C Gm Dm Bb F Gm A', 'A5:2 A5 D6 A5:4 F5:2 G5 A5 | D5:3 A4:3 F4:2 A4:8 | Bb4:2 D5 F5 Bb5:4 A5:2 G5 F5 | E5:3 G5:3 C6:2 G5:8 | A5:3 F5:3 D5:2 F5:4 A5:4 | G5:3 Bb5:3 D6:2 C6:4 Bb5:4 | A5:2 G5 F5 E5 C#5:4 E5:4 | D5:6 A4:2 D5:8 | A5:4 C6:2 A5 F5:4 A5 | G5:3 E5:3 C5:2 E5:8 | Bb5:4 D6:2 Bb5 G5:4 Bb5 | A5:3 F5:3 D5:2 F5:8 | F5:2 D5 Bb4 D5 F5:4 Bb5 | A5:2 F5 C5 F5 A5:4 C6 | Bb5:3 A5:3 G5:2 D5:4 G5 | E5:3 C#5:3 A4:2 C#5:4 E5', { w: 'saw', v: .125, b: 'gallop', c: 'off', d: 'k:2 k:1 k s:2 h k h s k:1 k' }),
  boss: tune(180, 'Em Em C B Em G Am B C D Em Em C D B B', 'E5:2 -:2 E5:2 G5 F#5 E5 D#5 E5 | B4:4 E5:2 F#5 G5:4 F#5:4 | G5:2 -:2 G5:2 C6 B5 G5 E5 C5 | D#5:4 F#5:4 B5:8 | E6:4 B5:2 G5 E5:4 G5:4 | D6:4 B5:2 G5 D5:4 G5:4 | C6:2 B5 A5 G5 F#5 E5 D#5 C5 | B4:4 D#5 F#5 B5 | C6:3 B5:3 G5:2 E5:4 G5:4 | D6:3 C6:3 A5:2 F#5:4 A5:4 | B5:2 G5 E5 G5 B5 G5 E5 B4 | E5:6 F#5:2 G5:8 | C6:2 C6 B5 C6 G5:4 E5:4 | D6:2 D6 C6 D6 A5:4 F#5:4 | B5:3 A5:3 F#5:2 D#5:4 F#5:4 | B5:4 A5:2 F#5 D#5:4 B4:4', { b: 'drive', c: 'arp', cv: .05, d: 'kh:2 h s h k k s h' }),
  end: tune(108, 'F C Dm Bb F C Bb F', 'A5:6 G5:2 F5:4 C5:4 | E5:6 F5:2 G5:8 | F5:6 E5:2 D5:4 A4:4 | D5:6 C5:2 Bb4:8 | C5:4 F5 A5 C6 | Bb5:6 A5:2 G5:8 | D6:4 C6 Bb5 G5 | F5:12 -:4', { b: 'slow', c: 'arp', d: 'k:4 s k s', dv: .12 }),
  clear: { bpm: 150, ch: [{ wave: 'pulse25', vol: .15, notes: 'F5:2 A5 C6 F6:4 E6:2 C6:4 | D6:2 C6 Bb5 G5 A5:4 C6:4 | F6:12 -:4' }, { wave: 'tri', vol: .26, notes: 'F3:4 C3 F3 C3 | Bb2:4 C3 F3 C3 | F2:12 -:4' }, { wave: 'pulse12', vol: .09, notes: 'A4+C5:4 C5+F5 A4+C5 E5+G5 | D5+F5:4 E5+G5 C5+F5 E5+G5 | A5+C6:12 -:4' }] },
  dead: { bpm: 150, ch: [{ wave: 'pulse25', vol: .18, notes: '-:4 E5:1 Eb5 D5 C#5 C5:4 -:2 A4:2 Ab4:4 -:2 F5:2 E5 C5 A4 F4 G4 B3 C4:4' }, { wave: 'tri', vol: .26, notes: '-:8 F3:4 -:4 F3:4 -:2 F3:2 E3 C3 A2 F2 G2:4 C2:4' }] },
  over: { bpm: 96, ch: [{ wave: 'pulse12', vol: .16, vib: .01, notes: 'E5:4 C5:2 A4:6 -:4 | D5:4 B4:2 G4:6 -:4 | F4:2 A4 C5 B4 C4:8' }, { wave: 'tri', vol: .26, notes: 'A2:8 E2:8 | G2:8 D3:8 | F2:4 G2:4 C2:8' }] }
};
const HURRY = {}; for (const k of ['day', 'cave', 'ship', 'title']) HURRY[k] = { ...SONG[k], bpm: SONG[k].bpm * 1.28 | 0 };

/* the attract mode: a real recorded run of level 1, replayed button by button like the carts used to do */
const DEMO = 'r72 rb24 ra12 rb12 r60 rb12 r12 rb24 ra12 rb12 r36 rb60 r12 rb12 b12 .12 r12 rb48 r12 .12 r12 rb36 r12 rb12 r36 rb12 r36 ra12 r24 rb48 ra12 .32 rb12 r36 rb48 r48 ra36 r12 rb12 r12 rb12 r12 rb12 b12 r36 ra12 r84';
const demoAt = (() => { let list = null; return t => { if (!list) list = DEMO.split(' ').filter(Boolean).map(s => { const m = /^([a-z.]+)(\d+)$/.exec(s); return m ? [m[1], +m[2]] : ['.', 1]; }); for (const [k, n] of list) { if (t < n) return k; t -= n; } return null; }; })();

const VERBS = ['Clauding', 'Percolating', 'Moseying', 'Noodling', 'Combobulating', 'Pondering', 'Schlepping', 'Reticulating'];
const HASHES = ['A1F9C3E', '0DDB1T5', 'C0FFEE1', 'DEC0DED', 'BADA55E', 'F00DCAF', '5EA51DE', 'FACADE7', 'B16B00K'];
const CHAIN = [100, 200, 400, 800, 1000, 2000, 4000, 8000];
const ITEM = { grow: [14, 15], cape: [16, 14], life: [14, 12], coffee: [11, 11] };
const SIZE = { bug: [14, 14], bugR: [14, 14], zombie: [14, 14], ptr: [14, 16], conf: [15, 15], hal: [18, 18], pop: [18, 0], dead: [26, 31], b429: [17, 12], king: [38, 32], cannon: [0, 0], ball: [12, 12] };

SS.register({
  id: 'mario', title: 'Super Clawd World', homage: 'Super Mario World', year: 1990, genre: 'Platformer', plastic: '#8d8fa3',
  blurb: 'Run, jump and spin through three gigantic worlds* of bugs! 16 MEGABITS of helpful, harmless hopping! (*worlds are levels)',
  controls: [['left/right', 'Walk. Keep going and Clawd picks up speed'], ['b', 'Jump (hold to go higher; with the cape, hold to glide)'], ['a', 'Spin jump: smashes bricks, bounces off spikes'], ['y', 'Hold to sprint straight away'], ['down', 'Duck, slide down hills, enter golden pipes'], ['select', 'Drop the item in your clipboard box']],
  cheats: [{ id: 'moon', code: 'left right left right a', name: 'Moon jump' }, { id: 'fixall', code: 'down down up up a', name: 'Fix all bugs on screen' }],

  label(g, w, h) {
    makeArt(); G.bands(g, 0, 0, w, h, ['#1f5fe0', '#3f8ff0', '#63b2fb', '#93d2ff', '#cdeeff', '#fff2c0']);
    g.save(); g.globalAlpha = .28; for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(134, 126); g.lineTo(134 + Math.cos(a) * 260, 126 + Math.sin(a) * 260); g.lineTo(134 + Math.cos(a + .16) * 260, 126 + Math.sin(a + .16) * 260); g.fill(); } g.restore();
    cloudShape(g, 14, 104, 1, '#fff', '#cfe6fb', '#6a9fdc'); cloudShape(g, 206, 92, .8, '#fff', '#cfe6fb', '#6a9fdc');
    hillShape(g, 40, 176, 66, 52, '#8fd6c4', '#c4f0dc', '#6cbdb4', '#3a8a90', 4); hillShape(g, 226, 178, 70, 66, '#8fd6c4', '#c4f0dc', '#6cbdb4', '#3a8a90', 4); hillShape(g, 128, 206, 150, 48, '#5cc86c', '#b0ee84', '#38a05c', '#14522f', 0);
    const big = hero({ big: true, pose: 'jump' }); g.imageSmoothingEnabled = false;
    // a cape worth the box art budget
    for (let i = 0; i < 58; i++) { const y = 116 + i * .55 + Math.sin(i * .16) * 6, hh = 22 + i * .5; R(g, 116 - i, y - 1, 1, hh + 2, INK); R(g, 116 - i, y, 1, hh, (i >> 3) & 1 ? '#4a3cc8' : '#5a4be0'); R(g, 116 - i, y, 1, 3, '#a89cff'); R(g, 116 - i, y + hh - 4, 1, 4, C.gold); }
    g.save(); g.translate(136, 130); g.rotate(-.1); g.drawImage(big, -60, -72, 120, 120); g.restore();
    g.drawImage(A.bugR[0], 188, 138, 44, 38); g.drawImage(A.ptr[0], 14, 96, 56, 48); g.drawImage(A.conf[0], 30, 146, 36, 33); g.drawImage(A.tok[0], 196, 104, 21, 21); g.drawImage(A.tok[1], 222, 114, 21, 21); g.drawImage(A.tok[3], 172, 112, 21, 21);
    const l = logo(); g.drawImage(l, Math.round((w - l.width) / 2), 2);
    R(g, 0, h - 15, w, 15, INK); R(g, 0, h - 14, w, 1, C.gold); G.text(g, 'SUPER SONNET 16', 6, h - 10, { color: '#FAF3E7' }); G.text(g, '16 MEGA-TOKENS + BATTERY', w - 6, h - 9, { small: true, align: 'right', color: C.gold });
    G.disc(g, 233, 158, 18, INK); G.disc(g, 233, 158, 17, C.red); G.text(g, 'NOW\nWITH\nCAPE', 233, 148, { small: true, align: 'center', color: '#fff' });
  },

  create(api) {
    makeArt(); const W0 = api.W, H0 = api.H, btn = s => s.replace(/\{(\w+)\}/g, (_, b) => api.btn(b));
    let scene = 'title', t = 0, W = null, L = null, run = null, prog = api.save.get('prog', null) || { done: [0, 0, 0, 0], commits: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], won: 0 };
    let fx = [], trans = null, sim = false, quiet = false, menu = 0, idle = 0, demoT = 0, node = 0, walk = null, blow = 0, over = 0, moon = false, shownScore = 0, newBest = false, mapReveal = 0, lastSong = null, saved = [];
    const cache = [], sfx = n => { if (!sim && !quiet) api.sfx(n); }, tone = o => { if (!sim && !quiet) api.tone(o); }, music = (s, o) => { if (!sim) { lastSong = s; api.music(s, o); } };
    const level = i => { if (!cache[i]) { cache[i] = LEVELS[i](); paintLevel(cache[i]); } return cache[i]; };
    const freshRun = () => ({ lives: 5, tokens: 0, score: 0, power: 0, reserve: 0, commits: 0 });
    const saveProg = () => api.save.set('prog', prog);
    const puff = (x, y, n, c, sp = 1.6, g = .08) => { if (sim || fx.length > 160) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (.3 + Math.random() * .7) * sp; fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .4, g, l: 16 + Math.random() * 16, c: Array.isArray(c) ? api.pick(c) : c, s: 1 + (Math.random() * 2.4 | 0) }); } };
    const say = (x, y, s, c = '#fff') => { if (!sim) fx.push({ x, y, vx: 0, vy: -.7, g: 0, l: 46, txt: String(s), c }); };

    /* ------------------------------------------------ world state: plain data only, so it can be cloned */
    function newWorld(i, atCp, r) {
      L = level(i); const cp = atCp && L.cp, sx = (cp ? L.cp + 1 : L.spawn[0]) * T, sy = cp ? L.cpY : L.spawn[1] * T;
      W = { lv: i, t: 0, ck: 0, phase: 'play', pt: 0, area: 0, map: L.map.slice(), blk: JSON.parse(JSON.stringify(L.blk)), en: L.en.map(e => ({ st: 'walk', vx: 0, vy: 0, w: SIZE[e.k][0], h: SIZE[e.k][1], face: -1, t: 0, on: false, alive: true, live: false, ox: e.x, oy: e.y, ...e })), items: [], plats: L.plats.map(p => ({ ...p, x: p.bx, y: p.by, dx: 0, dy: 0, st: 0, vy: 0 })),
        p: { x: sx, y: sy, vx: 0, vy: 0, w: 11, h: 12, face: 1, on: true, coyote: 0, buf: 0, sbuf: 0, spin: false, duck: false, slide: false, power: cp ? Math.max(1, r.power) : r.power, inv: 0, plat: -1, runT: 0, sl: 0, anim: 0, glide: false, skid: 0, chain: 0 },
        pi: {}, cam: { x: 0, y: 64, lead: 0 }, time: 400, star: 0, cp: !!cp, got: [0, 0, 0], run: r, shake: 0, stop: 0, ended: '', msg: '', boss: 0, pipe: null, drop: null, tape: 0, bonus: 0, flash: 0, warned: false };
      fx = []; W.cam.x = camClampX(sx - 110); W.cam.y = camY(); updatePlats(); return W;
    }
    const areaOf = () => L.areas[W.area], camClampX = x => { const a = L.areas[W ? W.area : 0]; return G.clamp(x, a.x0 * T, Math.max(a.x0 * T, (a.x1 + 1) * T - W0)); }, camY = () => G.clamp(W.p.y - 130, 0, 64);
    const at = (tx, ty) => tx < areaOf().x0 || tx > areaOf().x1 ? 1 : ty < 0 ? 0 : ty >= LH ? 0 : W.map[ty * L.w + tx], tileAt = (x, y) => at(Math.floor(x / T), Math.floor(y / T)), solidAt = (x, y) => SOLID(tileAt(x, y));
    const songNow = () => { const k = areaOf().song || L.song; return W.time < 60 && HURRY[k] ? HURRY[k] : SONG[k]; };

    /* ---- tile collision shared by hero, enemies and items. x = centre, y = feet */
    function move(e, hero) {
      const hw = e.w / 2, was = e.on; e.wall = 0; e.bonk = 0; const sl0 = SLOPE(tileAt(e.x, e.y - 1)) || SLOPE(tileAt(e.x, e.y + 1)) || SLOPE(tileAt(e.x + Math.sign(e.vx) * hw, e.y - 1)); e.x += e.vx;
      const s = e.vx > 0 ? 1 : e.vx < 0 ? -1 : 0;
      if (s) { const px = e.x + s * hw; for (let y = e.y - (sl0 ? 10 : 1); ; y -= 12) { const top = e.y - e.h + 1, yy = Math.max(y, top); if (solidAt(px, yy)) { const tx = Math.floor(px / T); e.x = s > 0 ? tx * T - hw - .01 : (tx + 1) * T + hw + .01; e.vx = 0; e.wall = s; break; } if (yy === top) break; } }
      const py = e.y; e.y += e.vy; e.on = false; e.sl = 0;
      if (e.vy >= 0) {
        const stick = was ? 5 + Math.abs(e.vx) : 0; let done = false;
        for (let r = Math.floor((e.y - 10) / T); r <= Math.floor((e.y + stick) / T); r++) { const c = at(Math.floor(e.x / T), r); if (!SLOPE(c)) continue; const sy = r * T + slopeY(c, e.x - Math.floor(e.x / T) * T); if (e.y >= sy - stick && e.y <= sy + 11 + e.vy) { e.y = sy; e.vy = 0; e.on = true; e.sl = c; done = true; break; } }
        if (!done) for (const fx2 of [e.x, e.x - hw + 1, e.x + hw - 1]) { const r = Math.floor(e.y / T), c = at(Math.floor(fx2 / T), r), top = r * T; if ((SOLID(c) && e.y - top <= e.vy + (was ? 6 : 3)) || (c === 2 && py <= top + 1.5 && !e.drop)) { e.y = top; e.vy = 0; e.on = true; break; } }
      } else {
        const ty = Math.floor((e.y - e.h) / T); let hit = null;
        for (const dx of [0, -hw + 1.5, hw - 1.5]) { const tx = Math.floor((e.x + dx) / T), c = at(tx, ty); if (SOLID(c) || (hero && c === 7 && py - e.h >= (ty + 1) * T - 2)) { hit = [tx, dx]; break; } }
        if (hit && hero && hit[1]) { // corner correction: nudge round the edge instead of clunking a fingertip on it
          const edge = hit[1] < 0 ? (hit[0] + 1) * T + hw : hit[0] * T - hw, d = edge - e.x; if (Math.abs(d) <= 4.5 && !solidAt(edge, e.y - e.h) && !solidAt(edge, e.y - 4)) { e.x = edge; hit = null; }
        }
        if (hit) { e.y = (ty + 1) * T + e.h; e.vy = .4; e.bonk = 1; if (hero) hitBlock(hit[0], ty); }
      }
    }
    function updatePlats() {
      for (const q of W.plats) {
        const ox = q.x, oy = q.y, a = W.ck * q.sp + q.ph;
        if (q.k === 'h') q.x = q.bx + q.ax * Math.sin(a); else if (q.k === 'v') q.y = q.by + q.ay * Math.sin(a); else if (q.k === 'circ') { q.x = q.bx + q.ax * Math.cos(a) - q.w / 2; q.y = q.by + q.ay * Math.sin(a); }
        else if (q.st > 0) { q.st++; if (q.st === 12 || q.st === 24 || q.st === 36) sfx('blip'); if (q.st > 48) { q.vy = Math.min(5, q.vy + .22); q.y += q.vy; } if (q.st > 260) { q.st = 0; q.vy = 0; q.y = q.by; } }
        q.dx = q.x - ox; q.dy = q.y - oy;
      }
    }
    /* ------------------------------------------------ blocks, tokens, items */
    function addToken(n = 1) { const r = W.run; for (let i = 0; i < n; i++) { r.tokens++; r.score += 10; if (r.tokens >= 100) { r.tokens -= 100; extraLife(W.p.x, W.p.y - 30); } } sfx('coin'); }
    function extraLife(x, y) { W.run.lives = Math.min(99, W.run.lives + 1); say(x, y, '1UP', '#9bea5a'); sfx('powerup'); }
    function points(n, x, y) { W.run.score += n; say(x, y, n); }
    function hitBlock(tx, ty) {
      const b = W.blk[ty * L.w + tx], c = at(tx, ty); if (!b || b.k === 'cannon' || b.bump > 0) { if (c === 1 || c === 6) sfx('move'); return; }
      const p = W.p, x = tx * T + 8, y = ty * T; b.bump = 10; sfx('bounce');
      for (const e of W.en) if (e.live && e.alive && Math.abs(e.x - x) < 15 && Math.abs(e.y - y) < 4 && 'bug bugR zombie conf'.includes(e.k)) kill(e, 'flip');
      if (W.map[(ty - 1) * L.w + tx] === 9) { W.map[(ty - 1) * L.w + tx] = 0; popTok(x, y - 8); }
      if (b.k === 'msg') { W.phase = 'msg'; W.pt = 0; W.msg = b.text; sfx('select'); return; }
      if (b.k === 'hid') { W.map[ty * L.w + tx] = 4; b.k = 'q'; }
      if (b.k === 'brick' && !b.item) { if (p.power > 0) { smash(tx, ty); } return; }
      if (b.k === 'used') return;
      if (b.item === 'tok') popTok(x, y - 8); else { let k = b.item; if (k === 'cape' && p.power === 0) k = 'grow'; W.items.push({ k, x, y: y + 15, vx: 0, vy: 0, w: ITEM[k][0], h: ITEM[k][1], on: false, t: 0, rise: 18, dir: p.x < x ? 1 : -1 }); sfx('door'); }
      if (--b.n <= 0) b.k = 'used';
    }
    function popTok(x, y) { addToken(); if (!sim) fx.push({ x, y, vx: 0, vy: -3.6, g: .2, l: 32, tok: 1 }); }
    function smash(tx, ty) { W.map[ty * L.w + tx] = 0; delete W.blk[ty * L.w + tx]; W.run.score += 50; sfx('boom'); if (!sim) for (const [a, b] of [[-1.2, -3.4], [1.2, -3.4], [-1.6, -1.8], [1.6, -1.8]]) fx.push({ x: tx * T + 8 + a * 3, y: ty * T + 8, vx: a, vy: b, g: .2, l: 50, chunk: 1 }); }
    function collect(it) {
      const p = W.p, r = W.run; it.dead = true; points(1000, it.x, it.y - 16);
      if (it.k === 'life') return extraLife(it.x, it.y - 26); if (it.k === 'coffee') { W.star = 600; sfx('powerup'); say(p.x, p.y - 40, 'CAFFEINATED!', '#ffcb4d'); return; }
      const lvl = it.k === 'cape' ? 2 : 1; if (p.power >= lvl) { r.reserve = Math.max(r.reserve, lvl); sfx('select'); return; }
      if (p.power === 1) r.reserve = Math.max(r.reserve, 1); W.from = p.power; p.power = lvl; W.phase = 'grow'; W.pt = 34; sfx('powerup'); if (lvl === 2) puff(p.x, p.y - 12, 20, ['#a89cff', '#5a4be0', C.gold], 2.4);
    }
    /* ------------------------------------------------ enemies */
    function kill(e, how) { e.alive = false; e.st = how; e.t = 0; if (how === 'flip') { e.vy = -3.4; e.vx = e.x < W.p.x ? -.8 : .8; } const n = W.p.chain++; if (n < CHAIN.length) points(CHAIN[n], e.x, e.y - 18); else extraLife(e.x, e.y - 18); if (how === 'puff') { puff(e.x, e.y - 8, 14, ['#fff', '#ffe08a', '#d9d0ff'], 2); sfx('hit'); } }
    function hurt() {
      const p = W.p; if (p.inv > 0 || W.star > 0 || W.phase !== 'play') return;
      if (p.power === 0) return die(); W.from = p.power; p.power = p.power === 2 ? 1 : 0; p.inv = 120; W.phase = 'grow'; W.pt = 28; sfx('hurt'); W.shake = 6; p.spin = false; if (W.run.reserve) dropReserve();
    }
    function die() { if (W.phase === 'dying') return; const p = W.p; W.phase = 'dying'; W.pt = 0; p.vx = 0; p.vy = 0; p.power = 0; W.star = 0; if (!quiet) music(SONG.dead, { loop: false }); sfx('hurt'); }
    function dropReserve() { const k = W.run.reserve === 2 ? 'cape' : 'grow'; W.run.reserve = 0; W.items.push({ k, x: W.cam.x + 128, y: W.cam.y + 30, vx: 0, vy: 0, w: 14, h: 14, on: false, t: 0, rise: 0, dir: 1, fall: 1 }); sfx('back'); }
    function stomp(e, inp) {
      const p = W.p; p.vy = inp.b || inp.a ? -5 : -3.5; p.on = false; p.y = Math.min(p.y, e.y - e.h + 2); W.stop = 3; puff(p.x, p.y, 6, '#fff', 1.4); sfx('bounce'); tone({ wave: 'noise', f: 2600, f2: 700, d: .07, v: .22 });
    }
    function spawnE(k, x, y, o) { W.en.push({ k, x, y, ox: x, oy: y, st: 'walk', vx: 0, vy: 0, w: SIZE[k][0], h: SIZE[k][1], face: 1, t: 0, on: false, alive: true, live: true, ...o }); }
    function stepEnemy(e, inp) {
      const p = W.p, near = e.x > W.cam.x - 48 && e.x < W.cam.x + W0 + 40; if (!e.live) { if (near && e.x > areaOf().x0 * T && e.x < areaOf().x1 * T + T) { e.live = true; e.face = p.x < e.x ? -1 : 1; } else return; }
      e.t++; if (!e.alive) { if (e.st === 'flip') { e.vy += .22; e.x += e.vx; e.y += e.vy; if (e.y > PH + 60) e.gone = true; } else if (e.t > 14) e.gone = true; return; }
      if (e.k !== 'king' && e.k !== 'cannon' && e.k !== 'dead' && e.k !== 'pop' && Math.abs(e.x - p.x) > 460) { e.live = false; if (e.k === 'b429' || e.st === 'kick') e.gone = true; return; }
      const dx = p.x - e.x, over_ = Math.abs(dx) < (p.w + e.w) / 2 - 2 && p.y > e.y - e.h + 2 && p.y - p.h < e.y - 2, fromTop = p.vy > e.vy - .2 && p.y < e.y - e.h * .45 && !p.on; let touch = over_ && W.phase === 'play', canStomp = true, spiky = false;
      const walker = e.k === 'bug' || e.k === 'bugR' || e.k === 'zombie' || e.k === 'conf';
      if (walker) {
        if (e.st === 'walk') { e.vx = e.face * (e.k === 'conf' ? .3 : e.k === 'zombie' ? .34 : .42); if (e.on && e.k !== 'bug') { const c = tileAt(e.x + e.face * 8, e.y + 4), c2 = tileAt(e.x + e.face * 8, e.y + 14); if (!c && !c2 || (c === 9 && !c2) || c === 5) { e.face *= -1; e.vx = -e.vx; } } }
        else if (e.st === 'back' || e.st === 'heap') { e.vx *= .8; if (e.t > (e.st === 'heap' ? 210 : 330)) { e.st = 'walk'; e.face = dx < 0 ? -1 : 1; } }
        e.vy = Math.min(4.4, e.vy + .26); const kv = e.vx; move(e);
        if (e.wall) { if (e.st === 'kick') { e.vx = -kv; e.face *= -1; sfx('move'); const tx = Math.floor((e.x + e.wall * 9) / T), ty = Math.floor((e.y - 6) / T); if (W.blk[ty * L.w + tx]) hitBlock(tx, ty); } else e.face = -e.wall; }
        if (e.y > PH + 30 || tileAt(e.x, e.y - 2) === 5) { e.gone = true; return; }
        for (const o of W.en) if (o !== e && o.live && o.alive && Math.abs(o.x - e.x) < 14 && Math.abs(o.y - e.y) < 14 && o.k !== 'cannon' && o.k !== 'pop') { if (e.st === 'kick' && o.k !== 'king' && o.k !== 'dead') { W.p.chain = Math.max(1, W.p.chain); kill(o, 'flip'); sfx('hit'); W.stop = 2; } else if (e.st === 'walk' && o.st === 'walk' && walker && o.k !== 'ptr' && o.k !== 'hal' && (o.x - e.x) * e.face > 0) e.face *= -1; }
        spiky = e.k === 'conf';
        if (touch && e.st === 'heap') touch = false;
        if (touch && e.st === 'back') { touch = false; if (e.t > 8) { e.st = 'kick'; e.t = 0; e.face = dx < 0 ? 1 : -1; if (Math.abs(dx) < 2) e.face = p.face; e.vx = e.face * 3.3; p.chain = 0; points(50, e.x, e.y - 18); sfx('shoot'); if (fromTop) p.vy = -3; } }
        if (touch && e.st === 'kick' && e.t < 14) touch = false;
      } else if (e.k === 'ptr') { e.x += Math.cos(e.t * .0153) * -.765; e.y = e.oy + Math.sin(e.t * .038) * 22; e.face = Math.cos(e.t * .0153) > 0 ? -1 : 1; }
      else if (e.k === 'hal') { const looking = p.face === (e.x > p.x ? 1 : -1); e.shy = looking; e.face = dx < 0 ? -1 : 1; if (!looking) { const tx = G.clamp(p.x, e.ox - 76, e.ox + 76) - e.x, d = Math.hypot(tx, p.y - 8 - e.y) || 1; e.vx = G.lerp(e.vx, tx / d * .61, .05); e.vy = G.lerp(e.vy, (p.y - 4 - e.y) / d * .51, .05); } else { e.vx *= .85; e.vy *= .85; touch = false; } e.x += e.vx; e.y += e.vy + Math.sin(e.t * .06) * .2; canStomp = false; }
      else if (e.k === 'pop') { const c = e.t % 240, close = Math.abs(dx) < 34 && c < 86; if (close && c === 85) e.t--; e.r = c < 86 ? 0 : c < 110 ? (c - 86) / 24 : c < 200 ? 1 : c < 220 ? 1 - (c - 200) / 20 : 0; e.h = e.r * 28; touch = e.r > .3 && Math.abs(dx) < (p.w + 14) / 2 && p.y > e.y - e.h + 4 && p.y - p.h < e.y; canStomp = false; }
      else if (e.k === 'dead') { if (e.st === 'walk') { e.y = e.oy + 31; if (Math.abs(dx) < 57 && p.y > e.y) { e.st = 'arm'; e.t = 0; } } else if (e.st === 'arm') { if (e.t > 32) { e.st = 'drop'; e.vy = 0; } } else if (e.st === 'drop') { e.vy = Math.min(6, e.vy + .4); e.y += e.vy; if (solidAt(e.x, e.y) || solidAt(e.x - 10, e.y)) { e.y = Math.floor(e.y / T) * T; e.vy = 0; e.st = 'rest'; e.t = 0; W.shake = 10; sfx('boom'); puff(e.x - 12, e.y, 6, '#d9d0c0'); puff(e.x + 12, e.y, 6, '#d9d0c0'); } } else if (e.st === 'rest') { if (e.t > 50) e.st = 'rise'; } else { e.y -= .7; if (e.y <= e.oy + 31) { e.y = e.oy + 31; e.st = 'walk'; } } canStomp = false; }
      else if (e.k === 'cannon') { touch = false; const c = e.t % 170, dir = e.d ? 1 : -1; if (c === 76 && near && dx * dir > 60 && dx * dir < 150) { puff(e.x + dir * 10, e.y - 10, 5, ['#ffb92e', '#fff'], .8, -.02); tone({ wave: 'square', f: 180, f2: 260, d: .1, v: .1 }); } /* fuse: never fired point-blank */ if (c === 100 && near && dx * dir > 72 && !W.en.some(o => o.k === 'b429' && o.src === e.ox)) { spawnE('b429', e.x + dir * 12, e.y - 3, { vx: dir * 1.2, face: dir, src: e.ox }); sfx('boom'); puff(e.x + dir * 12, e.y - 8, 10, ['#fff', '#c9c9d8'], 1.4, 0); } }
      else if (e.k === 'b429') { e.x += e.vx; if (e.t > 400) e.gone = true; }
      else if (e.k === 'ball') { e.vy += .14; e.x += e.vx; e.y += e.vy; if (e.y > 14 * T && e.vy > 0) { e.y = 14 * T; e.vy *= -.72; if (++e.st2 > 2) { e.gone = true; puff(e.x, e.y - 6, 10, ['#ec5a7c', '#fff']); } } spiky = true; }
      else if (e.k === 'king') { king(e, inp, touch, fromTop); return; }
      if (!touch) return;
      if (W.star > 0 || p.slide) return kill(e, 'flip');
      if (fromTop && canStomp && !spiky) {
        if (p.spin) { kill(e, 'puff'); p.vy = inp.a || inp.b ? -4.4 : -2.4; W.stop = 2; return; }
        stomp(e, inp);
        if (e.k === 'bug' || e.k === 'bugR') { if (e.st === 'kick') { e.st = 'back'; e.t = 0; e.vx = 0; } else { e.st = 'back'; e.t = 0; e.vx = 0; const n = p.chain++; points(CHAIN[Math.min(n, 7)], e.x, e.y - 18); } }
        else if (e.k === 'zombie') { e.st = 'heap'; e.t = 0; points(100, e.x, e.y - 18); tone({ wave: 'noise', f: 9000, f2: 3000, d: .15, v: .15 }); } else kill(e, 'flip');
        return;
      }
      if (fromTop && p.spin && (spiky || e.k === 'pop')) { p.vy = inp.a || inp.b ? -4.8 : -3.4; p.y = Math.min(p.y, e.y - e.h + 1); sfx('bounce'); tone({ wave: 'pulse12', f: 1400, f2: 2400, d: .08, v: .14 }); puff(p.x, p.y, 5, ['#fff', C.gold]); return; }
      if (p.spin && p.power === 2 && walker) return kill(e, 'puff');
      hurt();
    }
    function king(e, inp, touch, fromTop) {
      const p = W.p, rage = 3 - e.hp; if (e.hp === undefined) { e.hp = 3; e.st = 'talk'; e.t = 0; W.boss = 3; } e.st3 = (e.st3 | 0);
      const st = s => { e.st = s; e.t = 0; };
      if (e.st === 'talk') { if (e.t === 20) sfx('error'); if (e.t > 150) st('stalk'); }
      else if (e.st === 'stalk') { if (e.on) { e.face = p.x < e.x ? -1 : 1; e.vx = e.face * (.55 + rage * .25); } if (e.t > 100 - rage * 15) st(++e.st3 & 1 ? 'wind' : 'throw'); }
      else if (e.st === 'wind') { e.vx = 0; if (e.t > 26 && e.on) { e.vy = -5.6; e.vx = G.clamp((p.x - e.x) / 44, -2.1 - rage * .2, 2.1 + rage * .2); e.on = false; st('leap'); sfx('jump'); } }
      else if (e.st === 'leap') { if (e.on && e.t > 6) { W.shake = 12; sfx('boom'); puff(e.x - 16, e.y, 8, '#c9b8ff'); puff(e.x + 16, e.y, 8, '#c9b8ff'); e.vx = 0; st('land'); } }
      else if (e.st === 'land') { e.vx = 0; if (e.t > 34) st('stalk'); }
      else if (e.st === 'throw') { e.vx = 0; if (e.t === 24 || (rage > 0 && e.t === 44)) { spawnE('ball', e.x + e.face * 20, e.y - 26, { vx: e.face * (e.t === 24 ? 1.5 : 2.1), vy: -2.6, st2: 0 }); sfx('shoot'); } if (e.t > 70) st('stalk'); }
      else if (e.st === 'shell') { e.vx = e.face * (2 + rage * .35); if (e.t > 130 && e.on) st('land'); }
      else if (e.st === 'fall') { e.vx = 0; if (e.t % 9 === 1) { sfx(e.t % 18 === 1 ? 'boom' : 'hit'); puff(e.x + Math.sin(e.t) * 24, e.y - 18 + Math.cos(e.t * 1.7) * 16, 14, ['#fff', C.gold, C.clay, '#b98aff'], 2.6); W.shake = 6; } if (e.t === 120) { e.gone = true; W.flash = 14; sfx('boom'); puff(e.x, e.y - 16, 60, ['#fff', C.gold, C.clay, '#b98aff', '#7b3fc4'], 4); W.phase = 'won'; W.pt = 0; } }
      e.vy = Math.min(5, e.vy + .24); const kv = e.vx; if (e.st !== 'fall' || !e.on) move(e); if (e.wall && e.st === 'shell') { e.face = -e.wall; e.vx = -kv; sfx('move'); W.shake = 3; }
      if (!touch || e.st === 'fall') return;
      if (fromTop) {
        stomp(e, inp); p.vx = (p.x < e.x ? -1 : 1) * 2; if (e.st === 'shell') return; p.vy = -5;
        e.hp--; W.boss = e.hp; W.stop = 8; W.shake = 10; points(1000, e.x, e.y - 40); say(e.x, e.y - 52, ['', 'REVERTED TO V0.1', 'REVERTED TO V0.9'][e.hp] || 'FIXED!', '#ffcb4d'); sfx('hit');
        if (e.hp <= 0) { st('fall'); if (!sim) music(null); } else { st('shell'); e.face = p.x < e.x ? 1 : -1; }
      } else hurt();
    }
    /* ------------------------------------------------ one fixed step of the world. inp: {l r u d b a y s} */
    function step(inp) {
      const p = W.p, was = W.pi, press = k => inp[k] && !was[k]; W.pi = { ...inp }; W.t++; if (W.shake > 0) W.shake--; if (W.flash > 0) W.flash--;
      if (W.phase === 'msg') { W.pt++; if (W.pt > 12 && (press('b') || press('a') || press('s') || (!quiet && api.pressed('start')))) { W.phase = 'play'; sfx('back'); W.pi.b = true; } return; }
      const early = () => { if (press('b')) p.buf = 7; if (press('a')) p.sbuf = 7; }; // a press during a freeze still counts
      if (W.phase === 'grow') { early(); if (--W.pt <= 0) W.phase = 'play'; return; }
      if (W.phase === 'dying') { W.pt++; if (W.pt === 34) p.vy = -5.4; if (W.pt > 34) { p.vy += .2; p.y += p.vy; } if (W.pt > 150 || (W.pt > 70 && (press('b') || press('a')))) W.ended = 'dead'; return; }
      if (W.phase === 'pipe') { const q = W.pipe; W.pt++; if (q.out) { p.y -= 1; if (W.pt >= q.n) { W.phase = 'play'; p.vy = 0; p.on = true; } } else { p.y += .8; p.x = G.lerp(p.x, q.x, .3); if (W.pt === 40) teleport(q.to); } return; }
      if (W.stop > 0) { W.stop--; early(); if (p.vy === -3.5 && (press('b') || press('a'))) p.vy = -5; return; }
      W.ck++; for (const k in W.blk) if (W.blk[k].bump > 0) W.blk[k].bump--;
      if (W.phase === 'play') { if (!W.boss && W.ck % 40 === 0) { W.time--; if (W.time === 60) { W.warned = true; sfx('error'); say(p.x, p.y - 40, 'CACHE EXPIRING!', '#ffcb4d'); if (!quiet) music(songNow()); } if (W.time <= 0) return die(); } }
      if (W.star > 0) { W.star--; if (W.star % 6 === 0 && !sim) fx.push({ x: p.x + (Math.random() - .5) * 16, y: p.y - Math.random() * 20, vx: 0, vy: -.4, g: 0, l: 18, c: api.pick([C.gold, '#fff', C.pink]), s: 2 }); } if (p.inv > 0) p.inv--;
      if (W.phase === 'goal' || W.phase === 'won') { W.pt++; inp = W.phase === 'goal' ? { r: W.pt < 150 && W.pt > 6 } : {}; if (W.pt > (W.phase === 'goal' ? 270 : 150)) W.ended = W.phase === 'goal' ? 'clear' : 'win'; if (W.phase === 'won' && W.pt === 20) sfx('win'); }
      updatePlats();
      stepHero(inp, press);
      for (const e of W.en) { stepEnemy(e, inp); if (W.phase === 'dying') break; } W.en = W.en.filter(e => !e.gone); stepItems(); stepCam();
      // things you touch
      if (W.phase === 'play') {
        for (const [ox, oy] of [[0, 3], [-5, 8], [5, 8], [0, p.h - 2]]) { const tx = Math.floor((p.x + ox) / T), ty = Math.floor((p.y - oy) / T); if (at(tx, ty) === 9) { W.map[ty * L.w + tx] = 0; addToken(); puff(tx * T + 8, ty * T + 8, 5, ['#fff3b0', C.gold], 1.2, 0); } }
        L.commits.forEach((c, i) => { if (!W.got[i] && i < 3 && Math.abs(c.x - p.x) < 18 && Math.abs(c.y + 12 - p.y) < 24) { W.got[i] = 1; const n = W.got[0] + W.got[1] + W.got[2]; sfx('secret'); points(n * 1000, c.x, c.y - 18); say(c.x, c.y - 6, HASHES[(W.lv * 3 + i) % 9], '#9bea5a'); puff(c.x, c.y, 24, [C.gold, '#fff3b0', '#8fe07a'], 2.4); if (n === 3) extraLife(c.x, c.y - 32); } });
        if (L.cp && !W.cp && p.x > L.cp * T - 4 && p.x < L.cp * T + 40 && W.area === 0) { W.cp = true; sfx('select'); say(L.cp * T + 8, L.cpY - 58, 'AUTOSAVED', '#d2f0ff'); puff(L.cp * T + 8, L.cpY - 30, 14, ['#fff', C.gold]); if (p.power === 0) { W.from = 0; p.power = 1; W.phase = 'grow'; W.pt = 34; sfx('powerup'); } }
        W.tape = 14 * T - 14 - (.5 - .5 * Math.cos(W.ck * .035)) * 74;
        if (L.goal && p.x > L.goal * T - 6 && W.area === 0) { W.phase = 'goal'; W.pt = 0; const hit = Math.abs(p.y - p.h / 2 - W.tape) < p.h / 2 + 7, hh = Math.round((14 * T - 14 - W.tape) / 74 * 10); W.bonus = hit ? [500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 5000, 6000, 8000][hh] || 500 : 100; W.run.score += W.bonus; say(p.x, W.tape - 8, W.bonus, C.gold); W.tapeHit = hit; W.star = 0; p.slide = false; p.spin = false; W.timeWas = W.time; if (!quiet) music(SONG.clear, { loop: false }); puff(p.x, W.tape, 24, ['#fff', C.gold, C.clay], 2.4); for (const e of W.en) if (e.live && e.alive && e.k !== 'cannon' && e.k !== 'dead') { e.gone = true; W.run.score += 100; if (!sim) fx.push({ x: e.x, y: e.y - 8, vx: 0, vy: -3, g: .2, l: 30, tok: 1 }); } W.en = W.en.filter(e => !e.gone); }
        if (L.door && W.area === 0 && Math.abs(p.x - L.door.x) < 9 && p.on && p.y >= L.door.y - 1) { sfx('door'); teleport(L.door.to); }
        if (press('s') && W.run.reserve) dropReserve();
        if (p.y > PH + 24) { die(); W.pt = 30; } else if (tileAt(p.x, p.y - 3) === 5) { sfx('splash'); puff(p.x, p.y - 4, 20, ['#d06ad8', '#8d3fc0', '#ffd0ff'], 2.4); if (W.star > 0) W.star = 0; die(); }
      }
      if (W.phase === 'goal' && W.pt > 90 && W.time > 0) { const n = Math.min(5, W.time); W.time -= n; W.run.score += n * 10; if (W.pt % 4 === 0) sfx('blip'); }
    }
    function teleport(to) {
      const p = W.p; if (to === 'back') { const q = L.pipes.find(q => q.id === 'back'); W.area = 0; p.x = (q.x + 1) * T; p.y = q.y * T + 30; W.pipe = { out: true, n: 30 }; W.phase = 'pipe'; W.pt = 0; sfx('door'); }
      else { W.area = to.a; p.x = to.x * T; p.y = to.y * T; p.vx = p.vy = 0; W.phase = 'play'; p.on = false; }
      W.cam.x = camClampX(p.x - 128); W.cam.y = camY(); if (!quiet) music(songNow()); if (!sim) wipe = 16;
    }
    let wipe = 0;
    // how Clawd handles, in pixels per frame: speeds, then how fast he gets there, stops and turns
    const RUN = { trot: 1.55, sprint: 2.4, wait: 48, go: .07, ease: .025, push: .06, stop: .15, turn: .19, air: .075, airTurn: .13, drift: .015 };
    function stepHero(inp, press) {
      const p = W.p, tall = p.power > 0, dir = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
      if (p.plat >= 0 && p.on) { const q = W.plats[p.plat]; p.x += q.dx; p.y = q.y; if (solidAt(p.x + Math.sign(q.dx) * p.w / 2, p.y - 4)) p.x -= q.dx; }
      p.buf = press('b') ? 7 : Math.max(0, p.buf - 1); p.sbuf = press('a') ? 7 : Math.max(0, p.sbuf - 1);
      const standH = tall ? 20 : 12, duckH = tall ? 12 : 9; let roof = false; if (p.duck && tall) roof = solidAt(p.x - 4, p.y - standH) || solidAt(p.x + 4, p.y - standH);
      // slides and ducks
      if (p.on && inp.d && p.sl && !p.slide) { p.slide = true; sfx('whoosh'); }
      if (p.slide) { const s = { 10: -1, 11: 1, 12: -.6, 13: -.6, 14: .6, 15: .6 }[p.sl] || 0; p.vx = G.clamp(p.vx + s * .16, -3.4, 3.4); if (p.on && !p.sl) p.vx *= .985; if (s) p.face = s > 0 ? 1 : -1; if (p.on && !sim && W.ck % 3 === 0) puff(p.x - p.face * 6, p.y, 1, '#e9f7d0', .8); if ((p.on && !p.sl && Math.abs(p.vx) < .9) || (p.on && !p.sl && dir && dir !== Math.sign(p.vx))) p.slide = false; }
      if (p.on || roof) p.duck = (inp.d && !p.slide) || roof; p.h = p.duck || p.slide ? duckH : standH; p.w = tall ? 14 : 11;
      // enter pipes
      if (p.on && inp.d && !p.slide) for (const q of L.pipes) if (q.to && Math.abs(p.x - (q.x + 1) * T) < 11 && Math.abs(p.y - q.y * T) < 2) { W.phase = 'pipe'; W.pt = 0; W.pipe = { x: (q.x + 1) * T, to: q.to }; p.vx = 0; sfx('door'); return; }
      // run: a steady trot; keep going for over a second (or hold Y) and he eases up to a sprint
      const fast = p.runT > RUN.wait || inp.y, max = fast ? RUN.sprint : RUN.trot, canSteer = !p.slide && !(p.duck && p.on);
      if (canSteer && dir) {
        const turning = dir !== Math.sign(p.vx) && Math.abs(p.vx) > .4; p.skid = turning && p.on ? 6 : 0; if (turning && p.on && W.ck % 4 === 0) { puff(p.x + p.face * 4, p.y, 2, '#fff', .8); if (Math.abs(p.vx) > 1.6) tone({ wave: 'noise', f: 9000, d: .04, v: .08 }); }
        const v0 = Math.abs(p.vx); if (turning) { p.vx += dir * (p.on ? RUN.turn : RUN.airTurn); p.runT = 0; } else if (v0 < max) { p.vx += dir * (v0 >= RUN.trot ? inp.y ? RUN.push : RUN.ease : p.on ? RUN.go : RUN.air); if (Math.abs(p.vx) > max) p.vx = dir * max; } else if (p.on) p.vx -= dir * .04;
        if (p.on || !p.spin) p.face = dir;
      } else if (!p.slide) { const f = !p.on ? RUN.drift : p.duck ? .07 : RUN.stop; p.vx = Math.abs(p.vx) < f ? 0 : p.vx - Math.sign(p.vx) * f; p.skid = 0; }
      if (p.on) { if (Math.abs(p.vx) >= RUN.trot - .05 && dir === Math.sign(p.vx)) p.runT++; else p.runT = Math.max(0, p.runT - 3); if (Math.abs(p.vx) > 2.1 && W.ck % 8 === 0) puff(p.x - p.face * 8, p.y - 1, 1, '#fff', .5); }
      // jump: coyote time, buffer, variable height
      p.coyote = p.on ? 8 : p.coyote - 1;
      if ((p.buf > 0 || p.sbuf > 0) && p.coyote > 0 && W.phase !== 'goal') { p.spin = p.sbuf > 0; p.vy = -(4.8 + Math.min(2.6, Math.abs(p.vx)) * .29) * (p.spin ? .97 : 1); p.on = false; p.coyote = 0; p.buf = p.sbuf = 0; p.plat = -1; p.slide = false; p.chain = 0; p.held = true; puff(p.x, p.y, 3, '#fff', .7); if (p.spin) tone({ wave: 'pulse25', f: 300, f2: 760, d: .2, v: .18, arp: [0, 5, 12, 5, 12], arpT: .03 }); else sfx('jump'); }
      const hold = inp.b || inp.a; if (!hold) p.held = false; let g = p.vy < 0 && hold ? .2 : p.vy < 0 ? .42 : .3; if (moon) g *= .5; p.vy = Math.min(4.3, p.vy + g);
      p.glide = p.power === 2 && !p.spin && inp.b && p.vy > .9; if (p.glide) { p.vy = Math.max(.9, p.vy - .5); if (W.ck % 14 === 0) tone({ wave: 'noise', f: 2400, f2: 3400, d: .12, v: .05 }); }
      // walk
      const oldY = p.y, bigFall = p.vy > 3.6, wasOn = p.on; p.plat = -1; move(p, true);
      if (!p.on && p.vy >= 0) for (let i = 0; i < W.plats.length; i++) { const q = W.plats[i]; if (Math.abs(p.x - (q.x + q.w / 2)) < q.w / 2 + p.w / 2 - 2 && oldY <= q.y - q.dy + 4 && p.y >= q.y - (wasOn ? 4 : 0) && p.y < q.y + 12 && q.vy < 2) { p.y = q.y; p.vy = 0; p.on = true; p.plat = i; if (q.k === 'todo' && !q.st) q.st = 1; break; } }
      if (p.on) { if (!wasOn) { if (p.spin && p.power > 0) spinBreak(p); p.spin = false; p.glide = false; if (bigFall) { puff(p.x - 5, p.y, 3, '#fff', .8); puff(p.x + 5, p.y, 3, '#fff', .8); } } if (!p.slide) p.chain = 0; }
      const a = areaOf(); p.x = G.clamp(p.x, a.x0 * T + 6, (a.x1 + 1) * T - 6); p.anim += Math.abs(p.vx) * .11 + (p.spin ? .28 : 0);
    }
    function spinBreak(p) { for (const dx of [0, -5, 5]) { const tx = Math.floor((p.x + dx) / T), ty = Math.floor((p.y + 2) / T), b = W.blk[ty * L.w + tx]; if (b && b.k === 'brick' && at(tx, ty) === 4 && !b.item) { smash(tx, ty); p.on = false; p.vy = -2.6; return; } } }
    function stepItems() {
      const p = W.p;
      for (const i of W.items) {
        i.t++; if (i.rise > 0) { i.rise--; i.y -= .9; continue; }
        if (i.fall) { i.y += .9; i.x += Math.sin(i.t * .08) * .6; if (i.y > PH + 20) i.dead = true; }
        else if (i.k === 'cape') { i.vy = Math.min(.7, i.vy + .05); if (i.t === 19) i.vy = -2.2; i.vx = 0; const ox = i.x; move(i); i.x = ox + (i.on ? 0 : Math.sin(i.t * .07) * 1); }
        else { i.vx = i.dir * (i.k === 'coffee' ? 1.2 : .8); i.vy = Math.min(4, i.vy + .22); move(i); if (i.wall) i.dir = -i.wall; if (i.k === 'coffee' && i.on) i.vy = -3.6; if (i.y > PH + 30) i.dead = true; }
        if (W.phase === 'play' && Math.abs(i.x - p.x) < (i.w + p.w) / 2 + 1 && p.y > i.y - i.h - 1 && p.y - p.h < i.y + 1) collect(i);
      }
      W.items = W.items.filter(i => !i.dead);
    }
    function stepCam() {
      const p = W.p, c = W.cam; if (W.phase === 'goal') return; if (c.pin == null || (p.x - c.pin) * (c.way || 1) > 0) c.pin = p.x; else if (Math.abs(p.x - c.pin) > 28) { c.way = -(c.way || 1); c.pin = p.x; } /* only look the other way once he means it */ c.lead += G.clamp((c.way || 1) * 26 - c.lead, -.6, .6);
      const tx = camClampX(p.x - 128 + c.lead); c.x += G.clamp(tx - c.x, -5, 5); const sy = p.y - c.y; let ty = p.on ? camY() : sy < 60 ? p.y - 60 : sy > 176 ? p.y - 176 : c.y; ty = G.clamp(ty, 0, 64); c.y += G.clamp((ty - c.y) * .12, -4.5, 4.5);
    }

    /* ================================================== drawing the world */
    const CX = () => Math.round(W.cam.x), CY = () => Math.round(W.cam.y);
    function drawBg(g) {
      const bg = areaOf().bg, cy = W.cam.y; for (const l of backdrop(bg)) { const w = l.img.width, off = ((W.cam.x * l.fx + (l.vx || 0) * t) % w + w) % w, y = Math.round(l.y + (bg === 'cave' ? 0 : (64 - cy) * l.fx * .8)); for (let x = -off; x < W0; x += w) g.drawImage(l.img, Math.round(x), y); }
      if (bg === 'ship' && t % 900 > 885 && t % 4 < 2) { g.globalAlpha = .25; R(g, 0, 0, W0, H0, '#fff'); g.globalAlpha = 1; }
    }
    function spr(g, img, x, y, face, rot, sy) { g.save(); g.translate(Math.round(x), Math.round(y)); if (rot) g.rotate(rot); g.scale(face > 0 ? -1 : 1, sy || 1); g.drawImage(img, -(img.width >> 1), -img.height); g.restore(); }
    function drawCape(g, p, x, y, big) { // five little strips of cloth that trail behind
      const f = p.face, n = big ? 15 : 11, sp = Math.min(1, Math.abs(p.vx) / 2.4), air = p.on ? 0 : 1, top = y - (p.h > 13 ? 17 : 11), len = (p.glide ? 26 : 15 + sp * 9) * (big ? 1 : .75), bx = big ? 7 : 4; if (p.spin) { const w = 13 + Math.sin(p.anim * 3) * 2; for (let i = -w; i <= w; i++) { const yy = top + 3 + Math.abs(i) * .35 + Math.sin(p.anim * 4 + i * .5) * 1.5; R(g, x + i, yy - 1, 1, 9, INK); R(g, x + i, yy, 1, 7, i & 4 ? '#4a3cc8' : '#5a4be0'); R(g, x + i, yy + 5, 1, 2, C.gold); } return; }
      for (const pass of [0, 1]) for (let i = 0; i < n; i++) { const k = i / n, xx = Math.round(x - f * (bx + k * len * (.55 + sp * .45 + (p.glide ? .3 : 0)))) - (f > 0 ? 1 : 0), lift = p.glide ? 2 + Math.sin(t * .4 + i * .5) * 1.5 : k * (1 - sp) * 3 + Math.sin(t * .22 + i * .6) * sp * 2 * k - (p.vy > 1 && air ? k * 7 : 0), hh = (p.glide ? 7 : 12 - sp * 3) + k * 4; if (!pass) R(g, xx - 1, top + lift - 1, 5, hh + 2, INK); else { R(g, xx, top + lift, 3, hh, (i >> 1) % 3 ? '#5a4be0' : '#7a6cf4'); R(g, xx, top + lift, 3, 1, '#a89cff'); R(g, xx, top + lift + hh - 2, 3, 2, C.gold); } }
      
    }
    function drawHero(g, p, x, y) {
      let pose = 'stand', f = 0, big = p.power > 0, eyes = moon ? 'shades' : ''; const v = Math.abs(p.vx);
      if (W.phase === 'grow') big = (W.pt >> 2) & 1 ? W.from > 0 : p.power > 0; if (W.phase === 'dying') { pose = 'dead'; big = false; }
      else if (W.phase === 'pipe') pose = 'front'; else if (W.phase === 'won' || (W.phase === 'goal' && W.pt >= 150)) { pose = 'cheer'; f = t >> 3; }
      else if (p.slide) pose = 'slide'; else if (p.spin) { pose = 'spin'; f = Math.floor(p.anim) & 3; } else if (p.duck) pose = 'duck'; else if (!p.on) pose = p.vy < 0 ? 'jump' : 'fall'; else if (p.skid) pose = 'skid'; else if (v > .15) { pose = 'walk'; f = Math.floor(p.anim) & 3; } else if (t % 190 > 183) eyes = 'happy';
      if (p.inv > 0 && W.phase !== 'grow' && (p.inv >> 1) & 1) return; const col = W.star > 0 ? ['#ffcb4d', C.clay, '#ff7fb0', '#fff0b8'][(t >> 2) & 3] : C.clay;
      if (p.power === 2 && W.phase !== 'dying' && !(W.phase === 'grow' && !big)) drawCape(g, p, x, y, big);
      const im = hero({ big, pose, f, col, eyes }); g.save(); g.translate(Math.round(x), Math.round(y)); if (p.face < 0 && pose !== 'spin') g.scale(-1, 1); g.drawImage(im, -20, -36); g.restore();
      if (p.runT > 26 && p.on && !p.slide && v > 2.3) for (let i = 0; i < 3; i++) R(g, x - p.face * (16 + i * 4 + (t * 2 + i * 5) % 7), y - 4 - i * 5, 5, 1, '#fff');
    }
    function drawBlock(g, b, X, Y) {
      if (X < -16 || X > W0 || b.k === 'hid') return; const o = b.bump > 0 ? -Math.round(Math.sin(b.bump / 10 * Math.PI) * 6) : 0;
      g.drawImage(b.k === 'q' ? A.q[(t >> 3) % 8 > 3 ? 0 : (t >> 3) & 3] : b.k === 'used' ? A.used : b.k === 'msg' ? A.msg : b.k === 'cannon' ? A.cannon[b.d ? 1 : 0] : A.brick, X, Y + o);
    }
    function drawEnemy(g, e, cx, cy) {
      const x = e.x - cx, y = e.y - cy; if (x < -40 || x > W0 + 40) return; const f = (t >> 3) & 1, dead = !e.alive;
      if (e.k === 'bug' || e.k === 'bugR' || e.k === 'zombie') {
        const a = A[e.k]; if (e.st === 'heap') { const sh = e.t > 160 ? (t >> 1 & 1) : 0; spr(g, A.heap, x + sh, y, -1); if (t % 60 < 40) G.text(g, 'Z', x + 8 + (t % 60) / 8, y - 12 - (t % 60) / 6, { small: true, color: '#fff' }); return; }
        if (dead && e.st === 'puff') return; if (e.st === 'back' || e.st === 'kick' || dead) { const sh = e.st === 'back' && e.t > 260 ? (t >> 1 & 1) * 2 - 1 : 0; g.save(); g.translate(Math.round(x + sh), Math.round(y - 9)); if (e.st === 'kick') g.rotate(Math.floor(e.t / 3) * Math.PI / 2 * e.face); else g.scale(1, -1); g.drawImage(a[(t >> 2) & 1], -11, -10); g.restore(); return; }
        spr(g, a[(e.t >> 3) & 1], x, y + 1, e.face); return;
      }
      if (dead && e.st === 'puff') return;
      if (e.k === 'ptr') spr(g, A.ptr[dead ? 1 : (t >> 2) & 1], x, y + (dead ? 0 : 3), e.face, 0, dead ? -1 : 1);
      else if (e.k === 'conf') spr(g, A.conf[(e.t >> 3) & 1], x, y + 4, e.face); else if (e.k === 'ball') { g.save(); g.translate(Math.round(x), Math.round(y - 7)); g.rotate((e.t >> 2) * .6); g.drawImage(A.conf[0], -10, -9, 20, 18); g.restore(); }
      else if (e.k === 'hal') { g.globalAlpha = e.shy ? .45 : .95; spr(g, A.hal[e.shy ? 1 : 0], x, y + 5 + Math.sin(t * .08) * 2, -e.face); g.globalAlpha = 1; if (e.shy && t % 150 < 90) bubble(g, x, y - 24, "YOU'RE RIGHT!"); }
      else if (e.k === 'dead') { const im = A.dead[e.st === 'arm' || e.st === 'drop' || e.st === 'rest' ? 1 : 0]; if (e.st === 'walk' || e.st === 'rise') { R(g, x - 1, e.oy - cy - 1, 2, Math.max(0, y - 31 - (e.oy - cy)) + 2, INK); } spr(g, im, x + (e.st === 'arm' ? ((t >> 1) & 1) * 2 - 1 : 0), y + 1, -1); }
      else if (e.k === 'b429') spr(g, A.b429, x, y + 2, e.face); else if (e.k === 'king') { const shell = e.st === 'shell', fl = e.st === 'fall' && (t >> 1) & 1; if (fl) return; const im = A.king[shell || e.st === 'fall' ? 2 : e.st === 'stalk' ? (e.t >> 3) & 1 : 0], sq = e.st === 'wind' || e.st === 'land' ? .88 : e.st === 'leap' ? 1.06 : 1; if (shell) { g.save(); g.translate(Math.round(x), Math.round(y - 17)); g.scale((e.t >> 2) & 1 ? 1 : .8, 1); g.drawImage(im, -30, -36); g.restore(); } else spr(g, im, x, y + 2, -e.face, 0, sq); if (e.st === 'talk' && e.t > 20) bubble(g, x - 34, y - 62, 'IT WORKED IN\nTHE LAST VERSION!'); if (e.st === 'throw' && e.t < 24) G.text(g, '!', x, y - 66, { align: 'center', color: C.gold, outline: INK }); }
    }
    function bubble(g, x, y, s) { const w = G.width(s, { small: true }) + 7, h = s.split('\n').length * 7 + 5; x = G.clamp(x, w / 2 + 2, W0 - w / 2 - 2); R(g, x - w / 2, y - h, w, h, INK); R(g, x - w / 2 + 1, y - h + 1, w - 2, h - 2, '#fff'); R(g, x - 2, y, 5, 2, INK); R(g, x - 1, y - 1, 3, 2, '#fff'); G.text(g, s, x + 1, y - h + 3, { small: true, align: 'center', color: INK }); }
    function drawPlat(g, q, cx, cy) {
      const x = Math.round(q.x - cx + (q.st > 0 && q.st < 41 ? (t & 2) - 1 : 0)), y = Math.round(q.y - cy), w = q.w; if (x < -80 || x > W0 + 20) return;
      if (q.k === 'todo') { R(g, x, y, 16, 12, INK); R(g, x + 1, y + 1, 14, 10, '#e8b04a'); R(g, x + 1, y + 1, 14, 2, '#fff0b8'); R(g, x + 1, y + 9, 14, 2, '#9a5a1e'); G.text(g, '//', x + 5, y + 4, { small: true, color: '#7a3a10' }); return; }
      if (q.k === 'circ') { const X = Math.round(q.bx - cx), Y = Math.round(q.by - cy); G.line(g, X, Y, x + w / 2, y + 5, INK, 3); G.line(g, X, Y, x + w / 2, y + 5, '#8877c9', 1); if (!q.ph) { G.disc(g, X, Y, 7, INK); G.disc(g, X, Y, 5, '#c9a24a'); G.disc(g, X, Y, 2, '#fff0b8'); } }
      R(g, x, y, w, 11, INK); R(g, x + 1, y + 1, w - 2, 9, '#c9cfe0'); R(g, x + 1, y + 1, w - 2, 2, '#fff'); R(g, x + 1, y + 7, w - 2, 3, '#7d86a6'); for (let i = 4; i < w - 4; i += 8) { R(g, x + i, y + 4, 4, 2, (t >> 3) + (i >> 3) & 1 ? '#5dff8a' : '#2f8040'); } R(g, x + 4, y + 11, 6, 3, INK); R(g, x + w - 10, y + 11, 6, 3, INK); if (q.k === 'h' || q.k === 'v') { R(g, x + 5, y + 14, 4, 2 + (t >> 1 & 1) * 2, '#ffcb4d'); R(g, x + w - 9, y + 14, 4, 2 + (t >> 1 & 1) * 2, '#ffcb4d'); }
    }
    function drawWorld(g, hud = true) {
      const cx = CX(), cy = CY(), p = W.p; g.save(); drawBg(g); if (W.shake > 0) g.translate(0, ((W.shake & 2) - 1) * Math.min(4, W.shake * .5));
      for (const e of W.en) if (e.k === 'pop' && e.live && e.r > 0 && e.alive) { const x = e.x - cx, y = e.y - cy; if (x > -20 && x < W0 + 20) g.drawImage(A.pop[(t >> 4) & 1], 0, 0, 24, 32, Math.round(x - 12), Math.round(y - e.r * 28), 24, 32); }
      g.drawImage(L.img, cx, cy, W0, H0, 0, 0, W0, H0);
      // tiles that move: goo, tokens, blocks
      const x0 = Math.floor(cx / T), y0 = Math.floor(cy / T);
      for (let y = y0; y <= y0 + 14 && y < LH; y++) for (let x = x0; x <= x0 + 16; x++) { const c = W.map[y * L.w + x], X = x * T - cx, Y = y * T - cy; if (c === 9) g.drawImage(A.tok[(t >> 3) & 3], X + 1, Y + 1); else if (c === 5) { const top = W.map[(y - 1) * L.w + x] !== 5; R(g, X, Y + (top ? 4 : 0), T, T, '#7a2fae'); if (top) { for (let i = 0; i < 16; i += 2) { const h = Math.round(Math.sin((x * 16 + i) * .2 + t * .07) * 2); R(g, X + i, Y + 3 + h, 2, 3, '#ffb0ff'); R(g, X + i, Y + 5 + h, 2, 4, '#c95ad8'); } } const b = (t + x * 53) % 120; if (b < 40 && top) { G.disc(g, X + 8, Y + 12 - b / 6, 2, '#e88af0'); } if ((x + y) % 3 === 0) R(g, X + 4, Y + 11, 5, 1, '#9a48c8'); } }
      for (const k in W.blk) { const b = W.blk[k]; drawBlock(g, b, b.x * T - cx, b.y * T - cy); }
      for (const d of L.deco) { const X = d.x - cx, Y = d.y - cy; if (X < -80 || X > W0 + 20) continue; if (d.k === 'torch') { const f = (t >> 2) % 3; G.disc(g, X + 8, Y - 39, 4 + f % 2, '#d9531f'); G.disc(g, X + 8, Y - 38, 3, '#ffb92e'); R(g, X + 7 + f % 2, Y - 46 - f, 2, 5, '#ffb92e'); R(g, X + 7, Y - 38, 2, 3, '#fff0b8'); } if (d.k === 'prop') { R(g, X + 5, Y + 14, 6, 14, INK); R(g, X + 7, Y + 14, 2, 13, '#c9a24a'); const w = [26, 16, 5, 16][(t >> 1) & 3]; R(g, X + 8 - w, Y + 27, w * 2, 5, INK); R(g, X + 9 - w, Y + 28, w * 2 - 2, 2, '#fff0b8'); R(g, X + 9 - w, Y + 30, w * 2 - 2, 1, '#c9851a'); } }
      if (L.cp && W.area === 0) { const X = L.cp * T - cx, Y = L.cpY - cy; if (!W.cp) { R(g, X - 2, Y - 33, 22, 4, INK); R(g, X - 2, Y - 32, 22, 2, (t >> 3) & 1 ? '#fff' : C.gold); g.drawImage(A.floppy, X + 3, Y - 37 + Math.round(Math.sin(t * .1))); } }
      if (L.goal && W.area === 0) { const X = L.goal * T - cx, Y = W.tape - cy; if (W.phase !== 'goal' || !W.tapeHit) { R(g, X - 14, Y - 4, 34, 8, INK); R(g, X - 13, Y - 3, 32, 6, C.clay); R(g, X - 13, Y - 3, 32, 2, C.clayLight); G.text(g, 'MERGE', X + 3, Y - 2, { small: true, align: 'center', color: '#fff' }); } }
      L.commits.forEach((c, i) => { const X = c.x - cx, Y = c.y - cy; if (!W.got[i] && X > -20 && X < W0 + 20) g.drawImage(A.drag[(t >> 3) & 3], Math.round(X - 13), Math.round(Y - 15 + Math.sin(t * .06 + i) * 2)); });
      for (const i of W.items) { const X = i.x - cx, Y = i.y - cy, im = A[i.k]; if (i.k === 'life') spr(g, im, X, Y + 4, -1); else if (i.k === 'cape') spr(g, im, X, Y + 3, Math.sin(i.t * .07) > 0 ? 1 : -1); else spr(g, im, X, Y + 1, -1); if (i.rise > 0) { const tx = Math.floor(i.x / T), ty = Math.floor((i.y - 2) / T); for (const yy of [ty, ty + 1]) { const b = W.blk[yy * L.w + tx]; if (b) drawBlock(g, b, tx * T - cx, yy * T - cy); } } }
      for (const q of W.plats) drawPlat(g, q, cx, cy); for (const e of W.en) if (e.k !== 'pop' && e.k !== 'cannon' && e.live) drawEnemy(g, e, cx, cy);
      drawHero(g, p, p.x - cx, p.y - cy);
      if (W.phase === 'pipe') { const q = W.pipe.out ? L.pipes.find(q => q.id === 'back') : L.pipes.find(q => (q.x + 1) * T === W.pipe.x); if (q) g.drawImage(L.img, q.x * T, q.y * T, 32, q.h * T, q.x * T - cx, q.y * T - cy, 32, q.h * T); }
      for (const f of L.fakes) { const inside = p.x > f.x0 * T - 6 && p.x < (f.x1 + 1) * T + 8 && p.y > f.y0 * T && p.y < (f.y1 + 1) * T + 4; f.a = G.lerp(f.a == null ? 1 : f.a, inside ? .25 : 1, .12); g.globalAlpha = f.a; g.drawImage(f.img, f.x0 * T - cx, f.y0 * T - cy); g.globalAlpha = 1; }
      for (const f of fx) { const X = Math.round(f.x - cx), Y = Math.round(f.y - cy); if (f.txt) G.text(g, f.txt, G.clamp(X, f.txt.length * 3 + 2, W0 - f.txt.length * 3 - 2), Math.max(30, Y), { align: 'center', color: f.c, outline: INK }); else if (f.tok) g.drawImage(A.tok[(t >> 1) & 3], X - 7, Y - 7); else if (f.chunk) { R(g, X - 4, Y - 4, 8, 8, INK); R(g, X - 3, Y - 3, 6, 6, '#e08a4a'); R(g, X - 3, Y - 3, 6, 1, '#f7b27a'); } else R(g, X, Y, f.s, f.s, f.c); }
      g.restore(); if (hud) drawHud(g); if (W.flash > 0) { g.globalAlpha = W.flash / 14; R(g, 0, 0, W0, H0, '#fff'); g.globalAlpha = 1; }
      if (W.phase === 'msg') { const s = G.wrap(btn(W.msg), 32), n = s.split('\n').length, h = n * 11 + 26, y = 74 - h / 2; G.panel(g, 22, y, 212, h, { fill: '#1b2a6b', edge: '#fff', line: INK }); s.split('\n').forEach((ln, i) => G.text(g, ln, 32, y + 9 + i * 11, { color: i ? '#fff' : C.gold })); if ((t >> 4) & 1) G.text(g, api.btn('b') + ' >', 224, y + h - 13, { align: 'right', color: C.clayLight }); }
      if (W.phase === 'goal' && W.pt > 50) { G.text(g, 'CLAWD', 128, 56, { align: 'center', scale: 2, color: C.clayLight, outline: INK }); G.text(g, 'TASK COMPLETE!', 128, 78, { align: 'center', scale: 2, color: '#fff', outline: INK }); G.text(g, 'CACHE TTL ' + String(W.timeWas).padStart(3, '0') + ' x 10 = ' + W.timeWas * 10, 128, 104, { align: 'center', color: C.gold, outline: INK }); if (W.pt > 120) G.text(g, W.tapeHit ? 'RIBBON BONUS ' + W.bonus : "TESTS: 1 PASSED, 0 WRITTEN", 128, 118, { align: 'center', color: '#fff', outline: INK }); }
      if (W.phase === 'won' && W.pt > 30) G.text(g, 'REGRESSION FIXED!', 128, 70, { align: 'center', scale: 2, color: C.gold, outline: INK });
    }
    function drawHud(g) {
      const r = W.run, o = { outline: INK }; G.text(g, 'CLAWD', 10, 8, { color: C.clayLight, ...o }); g.drawImage(hero({ pose: 'front' }), 9, 20, 22, 17, 7, 17, 22, 17); G.text(g, 'x', 31, 22, { color: '#fff', ...o }); G.text(g, r.lives, 52, 22, { align: 'right', color: '#fff', ...o });
      for (let i = 0; i < 3; i++) { const x = 66 + i * 13; G.disc(g, x, 13, 5, INK); if (W.got[i]) { G.disc(g, x, 13, 4, '#ffb92e'); R(g, x - 2, 10, 2, 2, '#fff0a0'); R(g, x, 12, 2, 3, '#1f7a4a'); } else G.disc(g, x, 13, 3, 'rgba(255,255,255,.25)'); }
      G.frame(g, 112, 5, 30, 28, INK); G.frame(g, 113, 6, 28, 26, '#fff'); G.frame(g, 114, 7, 26, 24, C.blue); G.frame(g, 115, 8, 24, 22, INK); if (r.reserve) g.drawImage(r.reserve === 2 ? A.cape : A.grow, r.reserve === 2 ? 117 : 118, r.reserve === 2 ? 10 : 11);
      if (L.no) { G.text(g, 'TIME', 152, 8, { color: C.gold, ...o }); G.text(g, String(W.time).padStart(3, '0'), 176, 22, { align: 'right', color: W.time < 60 && (t >> 3) & 1 ? C.red : C.gold, ...o }); }
      g.drawImage(A.tok[0], 204, 5, 12, 12); G.text(g, 'x', 219, 8, { color: '#fff', ...o }); G.text(g, r.tokens, 246, 8, { align: 'right', color: '#fff', ...o }); G.text(g, r.score, 246, 22, { align: 'right', color: '#fff', ...o });
      if (W.boss > 0) { G.text(g, 'KING REGRESSION', 128, 38, { small: true, align: 'center', color: '#fff', ...o }); for (let i = 0; i < 3; i++) { const x = 112 + i * 12; R(g, x - 1, 46, 11, 6, INK); R(g, x, 47, 9, 4, i < W.boss ? C.red : '#4a3a48'); if (i < W.boss) R(g, x, 47, 9, 1, '#ff9a8a'); } }
    }
    const iris = (g, x, y, r) => { if (r > 300) return; for (let yy = 0; yy < H0; yy += 2) { const d = yy - y, w = Math.abs(d) < r ? Math.round(Math.sqrt(r * r - d * d) / 2) * 2 : 0; if (!w) R(g, 0, yy, W0, 2, '#000'); else { R(g, 0, yy, Math.max(0, x - w), 2, '#000'); R(g, x + w, yy, W0, 2, '#000'); } } };

    /* ================================================== world map */
    const NODES = [[44, 160], [104, 128], [190, 92], [200, 176]], ROADS = [[[44, 160], [44, 128], [104, 128]], [[104, 128], [150, 128], [150, 92], [190, 92]], [[190, 92], [224, 92], [224, 176], [200, 176]]], MAPNAME = ['GREENFIELD PROJECT', 'LEGACY CODEBASE', 'THE FRIDAY DEPLOY', 'THE DEV ROOM'];
    let mapImg = null; const allNine = () => prog.commits.slice(0, 3).every(c => c.every(Boolean)), open_ = i => i === 0 || (i < 3 ? !!prog.done[i - 1] : allNine());
    function paintMap() {
      const [c, g] = G.canvas(W0, H0); R(g, 0, 0, W0, H0, '#2467c8'); const land = [[52, 156, 34], [84, 136, 30], [124, 126, 28], [160, 104, 32], [196, 94, 34], [150, 132, 22], [214, 122, 22], [206, 172, 24], [216, 150, 18], [60, 128, 20]];
      for (const [o, col] of [[7, '#3f8ae0'], [5, '#8fd0f2'], [3, INK], [2, '#e8cf8a']]) for (const [x, y, r] of land) G.disc(g, x, y + (o === 3 ? 2 : 0), r + o, col); for (const [x, y, r] of land) G.disc(g, x, y - 1, r - 1, '#58c04c'); for (const [x, y, r] of land) G.disc(g, x - 3, y - 4, r - 8, '#74d45a');
      for (let i = 0; i < 90; i++) { const [x, y, r] = land[i % 10], a = hash(i, 3) * 6.28, d = hash(i, 4) * (r - 6); R(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 2, 1, i % 3 ? '#3a9a44' : '#b6ee7a'); }
      const tree = (x, y) => { G.disc(g, x, y, 6, INK); G.disc(g, x, y, 5, '#2f9a48'); G.disc(g, x - 1, y - 2, 2, '#a6ec64'); R(g, x - 1, y + 5, 3, 4, INK); }; for (const [x, y] of [[26, 146], [30, 166], [66, 176], [74, 164], [82, 116], [66, 112], [128, 146], [140, 144], [204, 118], [196, 130], [184, 184]]) tree(x, y);
      // the cave mountain, and a cloud bank that hides the airship dock
      for (let i = 0; i < 44; i++) { R(g, 104 - i * .62, 82 + i, i * 1.24 + 1, 1, INK); if (i > 1) { R(g, 105 - i * .62, 82 + i, i * 1.24 - 1, 1, i < 12 ? '#fff' : '#8d78b8'); R(g, 105 - i * .62, 82 + i, i * .3, 1, i < 12 ? '#fff' : '#b9a8e0'); R(g, 104 + i * .3, 82 + i, i * .3, 1, i < 10 ? '#c9cfe0' : '#5b4a92'); } } G.disc(g, 104, 120, 8, INK); R(g, 96, 120, 17, 7, INK);
      for (const [x, y, r] of [[34, 138, 8], [48, 142, 6]]) for (let k = -r; k <= r; k++) { const hh = Math.round(r * 1.3 * Math.sqrt(1 - (k / (r + 1)) ** 2)); R(g, x + k, y - hh, 1, hh, INK); R(g, x + k, y - hh + 1, 1, hh - 1, k < 0 ? '#c4f0dc' : '#6cbdb4'); } for (const [x, y] of [[20, 74], [236, 200], [120, 196], [90, 204], [20, 204]]) { R(g, x, y, 8, 1, '#8fd0f2'); R(g, x + 4, y + 3, 6, 1, '#8fd0f2'); }
      return c;
    }
    const roadLen = r => { let s = 0; for (let i = 1; i < r.length; i++) s += Math.abs(r[i][0] - r[i - 1][0]) + Math.abs(r[i][1] - r[i - 1][1]); return s; }, roadAt = (r, d) => { for (let i = 1; i < r.length; i++) { const n = Math.abs(r[i][0] - r[i - 1][0]) + Math.abs(r[i][1] - r[i - 1][1]); if (d <= n) { const k = n ? d / n : 0; return [G.lerp(r[i - 1][0], r[i][0], k), G.lerp(r[i - 1][1], r[i][1], k)]; } d -= n; } return r[r.length - 1]; };
    function drawMap(g) {
      if (!mapImg) mapImg = paintMap(); g.drawImage(mapImg, 0, 0); for (let i = 0; i < 26; i++) { const x = hash(i, 11) * 256, y = 50 + hash(i, 12) * 170; if (((t >> 4) + i) % 5 === 0 && g) { const inLand = [[52, 156, 42], [84, 136, 38], [124, 126, 36], [160, 104, 40], [196, 94, 42], [150, 132, 30], [214, 122, 30], [206, 172, 32], [216, 150, 26]].some(([a, b, r]) => (a - x) ** 2 + (b - y) ** 2 < r * r); if (!inLand) { R(g, x, y, 5, 1, '#d2f0ff'); R(g, x + 3, y + 2, 4, 1, '#8fd0f2'); } } }
      ROADS.forEach((r, i) => { if (!open_(i + 1)) return; const n = roadLen(r), lim = mapReveal && node === i ? n * Math.min(1, (90 - mapReveal) / 60) : n; for (let d = 8; d < Math.min(lim, n - 6); d += 7) { const [x, y] = roadAt(r, d); G.disc(g, x, y, 2, '#8a5a2e'); G.disc(g, x, y, 1, '#fff0b8'); } });
      NODES.forEach(([x, y], i) => { if (!open_(i) || (mapReveal > 20 && i === node + 1)) return; const col = prog.done[i] ? '#4f9dff' : (t >> 4) & 1 ? C.gold : C.red; R(g, x - 8, y - 3, 17, 9, INK); R(g, x - 7, y - 5, 15, 11, INK); R(g, x - 6, y - 4, 13, 8, col); R(g, x - 6, y - 4, 13, 2, G.shade(col, .5)); if (i === 3) G.text(g, '?', x + 1, y - 4, { align: 'center' }); });
      const by = Math.sin(t * .05) * 3, ax = 190, ay = 62 + by; if (open_(2)) { R(g, ax - 18, ay - 14, 36, 14, INK); G.disc(g, ax - 14, ay - 7, 7, INK); G.disc(g, ax + 14, ay - 7, 7, INK); R(g, ax - 17, ay - 13, 34, 12, '#7b3fc4'); G.disc(g, ax - 14, ay - 7, 6, '#7b3fc4'); G.disc(g, ax + 14, ay - 7, 6, '#7b3fc4'); R(g, ax - 14, ay - 12, 28, 3, '#b98aff'); G.text(g, 'FRI', ax, ay - 8, { small: true, align: 'center' }); R(g, ax - 10, ay, 1, 6, INK); R(g, ax + 9, ay, 1, 6, INK); R(g, ax - 14, ay + 6, 28, 7, INK); R(g, ax - 13, ay + 7, 26, 5, '#c98a4b'); R(g, ax - 13, ay + 7, 26, 1, '#ffdca0'); } else { cloudShape(g, ax - 28, ay + 14, 1.2, '#fff', '#cfe6fb', '#8fbce8'); cloudShape(g, ax - 8, ay + 26, .9, '#fff', '#cfe6fb', '#8fbce8'); }
      let [x, y] = NODES[node]; if (walk) [x, y] = roadAt(walk.r, walk.d); const im = hero({ big: run.power > 0, pose: walk ? 'walk' : 'stand', f: (t >> 3) & 3 }); g.save(); g.translate(Math.round(x), Math.round(y) + 1); if (walk && walk.face < 0) g.scale(-1, 1); g.drawImage(im, -20, -36); g.restore();
      // the frame around the parchment
      R(g, 0, 0, W0, 44, '#2a1620'); R(g, 0, 42, W0, 2, '#c9851a'); R(g, 0, 44, W0, 1, INK); for (const [x, y, w, h] of [[0, 44, 5, 180], [251, 44, 5, 180], [0, 219, 256, 5]]) { R(g, x, y, w, h, '#2a1620'); } g.drawImage(hero({ pose: 'front' }), 8, 18, 24, 19, 6, 20, 24, 19); G.text(g, 'x ' + run.lives, 34, 26, { color: '#fff' });
      G.text(g, 'WORLD 1 (OF 1)', 10, 8, { small: true, color: C.clayLight }); G.text(g, MAPNAME[node], 80, 10, { color: '#fff' }); const cs = prog.commits[node]; for (let i = 0; i < 3; i++) { const x = 85 + i * 13; G.disc(g, x, 30, 5, '#5a3a48'); if (cs[i]) { G.disc(g, x, 30, 4, '#ffb92e'); R(g, x - 1, 28, 2, 4, '#1f7a4a'); } } G.text(g, prog.done[node] ? 'SHIPPED' : 'IN PROGRESS', 248, 27, { small: true, align: 'right', color: prog.done[node] ? '#9bea5a' : C.gold }); g.drawImage(A.tok[0], 128, 24, 12, 12); G.text(g, 'x ' + run.tokens, 144, 26, { color: '#fff' });
      R(g, 5, 206, 246, 13, 'rgba(42,22,32,.78)'); G.text(g, 'LEFT/RIGHT: WALK   ' + api.btn('b') + ': ENTER LEVEL   ' + (allNine() && !prog.done[3] ? '(PSST: GO RIGHT)' : api.btn('select') + ': TITLE'), 128, 210, { small: true, align: 'center', color: '#fff' });
    }
    function mapStep() {
      if (mapReveal > 0) { mapReveal--; if (mapReveal === 80) sfx('secret'); return; }
      if (walk) { walk.d += walk.dir * 1.6; const [x] = roadAt(walk.r, walk.d), [x2] = roadAt(walk.r, walk.d + walk.dir); if (x2 !== x) walk.face = Math.sign(x2 - x); if (t % 10 === 0) sfx('move'); if (walk.d >= walk.n || walk.d <= 0) { node = walk.to; walk = null; sfx('blip'); } return; }
      const go = d => { const to = node + d; if (to < 0 || to > 3 || !open_(to)) { sfx('error'); return; } const r = ROADS[Math.min(node, to)], n = roadLen(r); walk = { r, n, d: d > 0 ? 0 : n, dir: d, to, face: 1 }; };
      if (api.pressed('right') || api.pressed(node === 2 ? 'down' : 'up')) go(1); else if (api.pressed('left') || (api.pressed(node === 3 ? 'up' : 'down'))) go(-1);
      else if (api.pressed('b') || api.pressed('start') || api.pressed('a')) { sfx('select'); to('card', () => startLevel(node, saved[node])); } else if (api.pressed('select')) { sfx('back'); to('title'); }
    }

    /* ================================================== scenes */
    let cardVerb = '', cardT = 0, winT = 0, best = 0;
    function to(s, fn) { if (trans) return; trans = { n: 0, s, fn }; }
    function startLevel(i, cp) { newWorld(i, cp, run); cardVerb = api.pick(VERBS); cardT = 0; music(null); }
    function setScene(s) { scene = s; t = 0; if (s === 'title') { quiet = false; idle = 0; menu = prog.done[0] ? 1 : 0; demoStart(); music(SONG.title); } if (s === 'map') { quiet = false; music(SONG.map); } if (s === 'play') { quiet = false; music(songNow()); } if (s === 'over') { over = 0; music(SONG.over, { loop: false }); } if (s === 'win') { winT = 0; music(SONG.end); } }
    function demoStart() { newWorld(0, false, freshRun()); demoT = 0; }
    function demoStep() { const k = demoAt(demoT++); const inp = {}; if (k) for (const c of k) if (c !== '.') inp[c] = true; const m = moon; moon = false; quiet = true; step(inp); quiet = false; moon = m; stepFx(); if (W.ended || W.phase === 'dying' && W.pt > 60 || k === null) return false; return true; }
    function stepFx() { for (const f of fx) { f.x += f.vx; f.y += f.vy; f.vy += f.g; f.l--; } if (fx.length) fx = fx.filter(f => f.l > 0); if (wipe > 0) wipe--; }
    const FIRST = () => { run = freshRun(); node = 0; saved = []; };
    function choose() { if (menu === 0) { prog = { done: [0, 0, 0, 0], commits: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], won: 0 }; saveProg(); } FIRST(); node = menu ? Math.min(2, prog.done.slice(0, 3).filter(Boolean).length) : 0; sfx('select'); to('map'); }
    const readInput = () => ({ l: api.held('left'), r: api.held('right'), u: api.held('up'), d: api.held('down') && !(SS.input.touch && !(W && (W.p.duck || W.p.slide || W.p.sl)) && (api.held('left') || api.held('right'))), b: api.held('b'), a: api.held('a'), y: api.held('y') || api.held('x'), s: api.held('select') });
    function titleStep() {
      if (!demoStep()) { demoStart(); if (idle > 900) idle = 0; } if (++idle === 900) demoStart(); if (blow > 0) { blow--; if (blow === 40) sfx('win'); if (!api.pressed('start') && !api.pressed('b')) return; blow = 0; } const any = ['up', 'down', 'left', 'right', 'a', 'b', 'x', 'y', 'start', 'select'].some(b => api.pressed(b));
      if (idle > 900) { if (any) { idle = 0; sfx('back'); } return; } if (any) idle = 0;
      if (api.pressed('select')) { blow = 110; sfx('whoosh'); return; }
      if (api.pressed('up') || api.pressed('down')) { menu = prog.done[0] ? 1 - menu : 0; sfx('move'); } if (api.pressed('b') || api.pressed('start')) choose();
    }
    function titleDraw(g) {
      drawWorld(g, false); const demo = idle > 900;
      if (demo) { if ((t >> 5) & 1) { G.text(g, 'DEMO', 128, 96, { align: 'center', scale: 2, outline: INK, color: '#fff' }); } R(g, 0, 208, W0, 16, 'rgba(42,22,32,.8)'); G.text(g, "WINNERS DON'T DROP TABLES. - THE MANAGEMENT", 128, 213, { small: true, align: 'center', color: '#fff' }); return; }
      const l = logo(), drop = Math.min(0, -130 + t * 5), j = blow > 40 ? Math.sin(t * 2.1) * 3 : 0; g.drawImage(l, Math.round((W0 - l.width) / 2 + j), 12 + drop); if (blow > 40) { for (let i = 0; i < 14; i++) { const k = (i * 37 + blow * 5) % 256; R(g, 256 - k, 30 + (i * 29) % 80 + Math.sin(blow * .1 + i) * 6, 3 + i % 4, 2, i & 1 ? '#d9d0c0' : '#fff'); } G.text(g, '* FFFFFFFFFF *', 128, 118, { align: 'center', color: '#fff', outline: INK }); } else if (blow > 0) G.text(g, 'MUCH BETTER. (IT WAS NEVER THE DUST)', 128, 118, { small: true, align: 'center', color: '#fff', outline: INK });
      const two = !!prog.done[0], y = 132; G.panel(g, 58, y - 6, 140, two ? 32 : 20, { fill: 'rgba(27,42,107,.92)', edge: C.gold, line: INK });
      if (two) { G.text(g, 'NEW GAME', 92, y, { color: menu ? '#9fb0e8' : '#fff' }); G.text(g, 'CONTINUE', 92, y + 12, { color: menu ? '#fff' : '#9fb0e8' }); g.drawImage(hero({ pose: 'stand' }), 9, 22, 22, 15, 66, y - 4 + menu * 12, 22, 15); } else if ((t >> 5) & 1 || t < 60) G.text(g, 'PRESS ' + api.btn('start') + ' OR ' + api.btn('b'), 128, y, { align: 'center', color: '#fff' });
      R(g, 0, 176, W0, 48, 'rgba(42,22,32,.82)'); R(g, 0, 176, W0, 1, C.gold); const b = api.best(); G.text(g, 'BEST ' + String(b).padStart(6, '0'), 128, 181, { align: 'center', color: C.gold }); G.text(g, api.btn('b') + ': JUMP    ' + api.btn('a') + ': SPIN JUMP    DOWN: DUCK / SLIDE', 128, 195, { small: true, align: 'center', color: '#fff' }); G.text(g, '(C) 1990-ISH CLAWDSOFT CO. ALL RIGHTS RESERVED-ISH', 128, 206, { small: true, align: 'center', color: '#b9a0a8' }); G.text(g, api.btn('select') + ': BLOW ON CARTRIDGE', 128, 215, { small: true, align: 'center', color: '#8a6f78' });
    }
    function cardDraw(g) {
      R(g, 0, 0, W0, H0, '#000'); G.text(g, 'CLAWD START !', 128, 58, { align: 'center', scale: 2, color: C.clayLight, shadow: '#5a2a1a' }); G.text(g, (L.no === '?' ? '' : 'LEVEL ' + L.no + '  ') + L.name, 128, 88, { align: 'center', color: '#fff' });
      g.drawImage(hero({ big: run.power > 0, pose: 'walk', f: (t >> 3) & 3 }), 92, 98); G.text(g, 'x  ' + run.lives, 136, 124, { color: '#fff' }); const sp = ['|', '/', '-', '\\'][(t >> 2) & 3]; G.text(g, sp + ' ' + cardVerb + '...', 128, 164, { align: 'center', color: C.clay }); const tip = ['TIP: RIBBON AT THE GOAL: HIT IT HIGH FOR A FAT BONUS', 'TIP: EACH LEVEL HIDES 3 DRAGON COMMITS', 'TIP: ALL 9 COMMITS UNLOCK SOMETHING WE DENY', 'TIP: ' + api.btn('select') + ' DROPS YOUR SPARE POWER-UP'][(run.lives + W.lv) % 4]; G.text(g, tip, 128, 190, { small: true, align: 'center', color: '#8b8f98' });
    }
    function levelEnded() {
      const i = W.lv, e = W.ended; W.ended = ''; run.power = W.p.power; run.commits = 0;
      const bank = () => { W.got.forEach((v, k) => { if (v) prog.commits[i][k] = 1; }); };
      saved[i] = e === 'dead' && W.cp; if (e === 'dead') { run.lives--; run.power = 0; run.reserve = 0; newBest = api.score(run.score); if (run.lives < 0) { run.lives = 0; to('over'); } else { const cp = W.cp, got = W.got; to('card', () => { startLevel(i, cp); W.got = got; }); } return; }
      bank(); const first = !prog.done[i]; prog.done[i] = 1; saveProg(); newBest = api.score(run.score); if (e === 'win') { prog.won = 1; saveProg(); api.complete(); to('win'); return; }
      if (i === 3) api.toast('You found the dev room. We said it was cut.'); node = i; to('map', () => { mapReveal = first && i < 2 || (allNine() && !prog.done[3] && i === 2) ? 90 : 0; });
    }
    /* ---- continue screen, styled after a certain terminal */
    function overDraw(g) {
      R(g, 0, 0, W0, H0, '#14100f'); G.text(g, 'CONTEXT LIMIT REACHED', 128, 26, { align: 'center', scale: 1, color: C.red }); G.text(g, 'GAME OVER', 128, 40, { align: 'center', scale: 3, color: '#fff', shadow: C.clayDark });
      G.clawd(g, 128, 112, { scale: 3, pose: 'sleep' }); G.text(g, 'z', 160 + (t >> 4) % 3, 80 - (t >> 3) % 8, { color: '#8b8f98' }); G.frame(g, 28, 126, 200, 62, C.clay); G.text(g, 'Do you want to proceed?', 38, 134, { color: '#fff' }); for (const [i, s] of ['1. Yes', "2. Yes, and don't ask again", '3. No, and tell Clawd why'].entries()) G.text(g, (over === i ? '> ' : '  ') + s, 38, 148 + i * 12, { color: over === i ? C.clayLight : '#8b8f98' });
      G.text(g, 'SCORE ' + run.score + (newBest ? '  NEW BEST!' : ''), 128, 200, { align: 'center', color: C.gold });
    }
    function overStep() { if (api.pressed('up')) { over = (over + 2) % 3; sfx('move'); } if (api.pressed('down')) { over = (over + 1) % 3; sfx('move'); } if (t > 20 && (api.pressed('b') || api.pressed('start'))) { sfx('select'); if (over < 2) { const n = node; run = freshRun(); if (over === 1) run.lives = 9; node = n; to('map'); } else to('title'); } }
    /* ---- the ending: party, cast list, tally */
    const CAST = [['CLAWD', 'HIMSELF'], ['BUG', 'WORKS AS INTENDED'], ['RED BUG', 'PALETTE SWAP, UNPAID'], ['FLYING POINTER', 'NULL AND PROUD'], ['MERGE CONFLICT', '<<<<<<< HEAD'], ['POP-UP', 'HAS 1 NEW OFFER'], ['HALLUCINATION', 'WON 3 OSCARS (IT SAYS)'], ['ZOMBIE PROCESS', 'PID 666, WON\'T DIE'], ['RATE LIMIT', 'TRY AGAIN IN 5 HOURS'], ['THE DEADLINE', 'WAS YESTERDAY'], ['KING REGRESSION', 'BACK IN VERSION 2.1']];
    function winDraw(g) {
      const w = winT, party = 460, castEnd = party + CAST.length * 100; for (const l of backdrop('grass')) { const W_ = l.img.width, off = (w * l.fx * .6) % W_; for (let x = -off; x < W0; x += W_) g.drawImage(l.img, Math.round(x), Math.round(l.y)); }
      R(g, 0, 178, W0, 46, '#d8a55e'); for (let x = 0; x < W0; x += 32) { g.drawImage(textures()[0], x, 184); g.drawImage(textures()[0], x, 216); } R(g, 0, 177, W0, 1, INK); R(g, 0, 178, W0, 2, '#a6ec64'); R(g, 0, 180, W0, 4, '#46bf46'); for (let x = 0; x < W0; x += 4) R(g, x, 184, 3, 1 + hash(x, 1) * 3, '#1f7f3c');
      if (w < party) { // the green tick is rescued, everyone gets cake
        for (let i = 0; i < 9; i++) { const x = 24 + i * 26; if (Math.abs(x - 128) < 30) continue; G.clawd(g, x, 178 - Math.abs(Math.sin(w * .09 + i)) * 8, { pose: 'cheer', frame: (w >> 3) + i, color: ['#58c04c', '#4f9dff', C.pink, C.gold, C.clay][i % 5], hat: 'party' }); }
        R(g, 106, 162, 44, 16, INK); R(g, 107, 163, 42, 15, '#fff'); R(g, 107, 168, 42, 3, C.pink); for (let i = 0; i < 3; i++) { R(g, 115 + i * 12, 155, 2, 7, '#4f9dff'); R(g, 115 + i * 12, 152 + (w >> 2) % 2, 2, 3, C.gold); }
        g.drawImage(hero({ big: true, pose: 'cheer', f: w >> 3 }), 48, 142); const y = 118 + Math.sin(w * .06) * 4; G.disc(g, 128, y, 17, INK); G.disc(g, 128, y, 15, '#46bf46'); G.disc(g, 124, y - 4, 8, '#74d45a'); G.line(g, 120, y, 126, y + 6, '#fff', 3); G.line(g, 126, y + 6, 136, y - 6, '#fff', 3);
        for (let i = 0; i < 5; i++) { const b = (w + i * 37) % 90, x = 30 + (i * 83 + ((w + i * 37) / 90 | 0) * 61) % 200, yy = 30 + (i * 29) % 40; if (b > 40) for (let k = 0; k < 12; k++) { const a = k / 6 * 3.1416, r = (b - 40) * .7; R(g, x + Math.cos(a) * r, yy + Math.sin(a) * r + (b - 40) * (b - 40) * .008, 2, 2, [C.gold, '#fff', C.pink, C.clay, '#9bea5a'][i]); } }
        G.panel(g, 14, 40, 228, 44, { fill: '#1b2a6b', edge: C.gold, line: INK }); G.text(g, 'CONGLATURATION!!! A WINNER IS CLAWD\nTHE GREEN CHECKMARK IS RESCUED.\nMAIN BRANCH IS HAPPY END.'.slice(0, Math.floor(w * .6)), 22, 48, { color: '#fff', lh: 11 });
      } else if (w < castEnd) {
        const i = Math.floor((w - party) / 100), k = (w - party) % 100, x = k < 30 ? G.lerp(300, 128, k / 30) : k > 80 ? G.lerp(128, -50, (k - 80) / 20) : 128, y = 178, f = (w >> 3) & 1; G.text(g, 'STARRING', 128, 24, { align: 'center', color: '#fff', outline: INK });
        const im = [null, A.bug[f], A.bugR[f], A.ptr[f], A.conf[f], A.pop[f], A.hal[f && k > 40 ? 1 : 0], A.zombie[f], A.b429, A.dead[1], A.king[f]][i]; if (!im) { g.save(); g.translate(Math.round(x), y); g.drawImage(hero({ big: true, pose: k < 30 || k > 80 ? 'walk' : 'cheer', f: w >> 3 }), -40, -72, 80, 80); g.restore(); } else g.drawImage(im, Math.round(x - im.width), y - im.height * 2 + (i === 3 || i === 6 || i === 8 ? -20 : 2), im.width * 2, im.height * 2);
        if (k > 24 && k < 86) { G.text(g, CAST[i][0], 128, 42, { align: 'center', scale: 2, color: C.gold, outline: INK }); G.text(g, CAST[i][1], 128, 64, { align: 'center', color: '#fff', outline: INK }); }
      } else {
        const n = prog.commits.slice(0, 3).flat().filter(Boolean).length; G.text(g, 'THE END?', 128, 22, { align: 'center', scale: 4, color: '#fff', outline: INK }); G.panel(g, 40, 66, 176, 70, { fill: '#1b2a6b', edge: C.gold, line: INK }); G.text(g, 'SCORE', 54, 78); G.text(g, run.score, 202, 78, { align: 'right', color: C.gold }); G.text(g, 'DRAGON COMMITS', 54, 92); G.text(g, n + '/9', 202, 92, { align: 'right', color: C.gold }); G.text(g, 'BEST', 54, 106); G.text(g, api.best(), 202, 106, { align: 'right', color: C.gold }); G.text(g, n === 9 ? 'THE DEV ROOM IS OPEN ON THE MAP' : 'FIND ALL 9 FOR A SECRET', 128, 121, { small: true, align: 'center', color: C.clayLight });
        g.drawImage(hero({ big: true, pose: 'cheer', f: w >> 3 }), 88, 106, 80, 80); if ((w >> 5) & 1) G.text(g, 'PRESS ' + api.btn('start'), 128, 200, { align: 'center', color: '#fff', outline: INK });
      }
    }

    setScene('title');
    const inst = {
      update() {
        t++; if (trans) { trans.n++; if (trans.n === 20) { if (trans.fn) trans.fn(); setScene(trans.s); } if (trans.n >= 40) trans = null; if (scene !== 'play') return; if (trans) { stepFx(); return; } }
        if (scene === 'title') titleStep(); else if (scene === 'map') mapStep(); else if (scene === 'card') { cardT++; if (cardT > 90 || (cardT > 25 && (api.pressed('b') || api.pressed('start')))) to('play'); }
        else if (scene === 'play') { step(readInput()); stepFx(); if (W.ended) levelEnded(); }
        else if (scene === 'over') overStep(); else if (scene === 'win') { winT++; const castEnd = 460 + CAST.length * 100; if (api.pressed('b') || api.pressed('start')) { sfx('select'); if (winT < 460) winT = 460; else if (winT < castEnd) winT = Math.min(castEnd, 460 + (Math.floor((winT - 460) / 100) + 1) * 100); else if (winT > castEnd + 20) to('title'); } }
      },
      draw(g) {
        if (scene === 'title') titleDraw(g); else if (scene === 'map') drawMap(g); else if (scene === 'card') cardDraw(g); else if (scene === 'play') { drawWorld(g); if (wipe > 0) iris(g, 128, 112, (16 - wipe) * 12); } else if (scene === 'over') overDraw(g); else winDraw(g);
        if (trans) { const k = trans.n < 20 ? 1 - trans.n / 20 : (trans.n - 20) / 20, x = scene === 'play' ? W.p.x - W.cam.x : 128, y = scene === 'play' ? G.clamp(W.p.y - W.cam.y - 10, 20, 200) : 112; iris(g, Math.round(x / 2) * 2, y, k * 260); }
      },
      canPause: () => scene === 'play' && !trans && W.phase === 'play',
      cheat(id) {
        if (id === 'moon') { moon = !moon; if (W && scene === 'play') say(W.p.x, W.p.y - 40, moon ? 'MOON BOOTS ON' : 'GRAVITY RESTORED', C.gold); }
        if (id === 'fixall' && scene === 'play') { let n = 0; for (const e of W.en) if (e.live && e.alive && e.k !== 'king' && e.k !== 'cannon' && Math.abs(e.x - W.cam.x - 128) < 150) { kill(e, 'puff'); n++; } say(W.p.x, W.p.y - 40, n ? "YOU'RE ABSOLUTELY RIGHT!" : 'NO BUGS FOUND (SUSPICIOUS)', C.gold); W.p.chain = 0; }
        if (id === 'konami') { if (!run) run = freshRun(); run.lives = 30; if (scene === 'play') { W.star = 1500; W.p.power = 2; W.run.reserve = 2; W.p.inv = 60; say(W.p.x, W.p.y - 40, 'OPUS MODE!', C.gold); puff(W.p.x, W.p.y - 12, 60, [C.gold, '#fff', C.pink, C.clay], 4); } else { prog.done = [1, 1, prog.done[2], prog.done[3]]; saveProg(); menu = 1; } api.say('Opus mode'); }
      },
      debug: {
        goto(n) {
          trans = null; if (!run) FIRST(); const lv = { play: 0, level1: 0, level2: 1, level3: 2, boss: 2, secret: 3, bonus: 0 }[n];
          if (lv != null) { startLevel(lv, false); setScene('play'); if (n === 'boss') { W.p.power = 1; teleport(L.door.to); } if (n === 'bonus') teleport(LEVELS[0] && L.pipes.find(q => q.to && q.to !== 'back').to); }
          else if (n === 'lose' || n === 'over') setScene('over'); else if (n === 'attract') { setScene('title'); idle = 901; } else setScene(n);
        },
        state: () => ({ scene, t, trans: !!trans, node, walking: !!walk, prog, run: run && { ...run }, moon, winT, lv: W && W.lv, x: W && W.p.x, y: W && W.p.y, vx: W && W.p.vx, vy: W && W.p.vy, on: W && W.p.on, power: W && W.p.power, phase: W && W.phase, area: W && W.area, time: W && W.time, got: W && W.got, boss: W && W.boss, commits: L && L.commits, cam: W && W.cam }),
        warp(x, y, area) { const p = W.p; if (area != null) W.area = area; p.x = x * T; p.y = y * T; p.vx = p.vy = 0; W.cam.x = camClampX(p.x - 128); W.cam.y = camY(); }, power(n) { W.p.power = n; }, world: () => W, set(k, v) { W[k] = v; }, setProg(p) { prog = p; }, winAt(n) { winT = n; },
        /* for the test bot: try button scripts on a cloned world and say how each one ends */
        fork(plans, tail) { const save = W, sfx0 = fx; sim = true; const out = plans.map(pl => { W = structuredClone(save); for (const [keys, n] of pl) { const inp = {}; for (const c of keys) if (c !== '.') inp[c] = true; for (let i = 0; i < n && !W.ended && W.phase !== 'dying'; i++) step(inp); } return { x: W.p.x, y: W.p.y, on: W.p.on, vx: W.p.vx, dead: W.phase === 'dying', phase: W.phase, area: W.area, power: W.p.power, inv: W.p.inv, got: W.got, boss: W.boss, score: W.run.score, lives: W.run.lives }; }); W = save; fx = sfx0; sim = false; return out; }
      }
    };
    return inst;
  }
});
})();
