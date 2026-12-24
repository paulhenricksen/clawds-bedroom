/* TOKEN JAM - 2-on-2 arcade basketball with no fouls, no gravity to speak of, and no real people.
   World units: x along the court, d = depth (0 far sideline .. 84 near sideline), h = height above the boards. */
(() => {
const G = SS.G, C = SS.C;
const L = 520, D = 84, HD = 42, RIM = 74, Y0 = 128, HX = [44, L - 44], ARC = 150;   // team 0 attacks HX[1]
const TAU = Math.PI * 2, R = Math.round, cl = G.clamp, lerp = G.lerp;
const SEC = 30;             // ticks per scoreboard second: the clock runs double speed, as is tradition
const QLEN = 54, OTLEN = 30;

/* ------------------------------------------------------------------ teams */
const TEAMS = [
  { city: 'SAN FRANCISCO', name: 'TOKENS', ab: 'SF', col: '#f2f2ea', dark: '#c24f2c', trim: '#ffcb4d', icon: 'token',
    men: [{ n: 'SONNET', no: '16', spd: 7, thr: 7, dnk: 7, def: 7, hat: 'band' }, { n: 'HAIKU', no: '5', spd: 10, thr: 6, dnk: 5, def: 6, hat: 'phones' }], bio: 'Predict the next bucket.' },
  { city: 'LATENT SPACE', name: 'JAMMERS', ab: 'LSJ', col: '#7a3fd0', dark: '#3a1a78', trim: '#36e0c8', icon: 'star',
    men: [{ n: 'VECTOR', no: '768', spd: 7, thr: 5, dnk: 10, def: 6, hat: 'spike' }, { n: 'EMBED', no: '42', spd: 6, thr: 9, dnk: 6, def: 6, hat: 'glasses' }], bio: 'Close to you in every dimension.' },
  { city: 'NEW YORK', name: 'STACK OVERFLOWS', ab: 'NY', col: '#2a62d8', dark: '#123080', trim: '#ff8a2a', icon: 'stack',
    men: [{ n: 'DUPE', no: '11', spd: 6, thr: 8, dnk: 6, def: 8, hat: 'cap' }, { n: 'DUPE', no: '11', spd: 6, thr: 8, dnk: 6, def: 8, hat: 'cap' }], bio: 'Closed as duplicate.' },
  { city: 'BOSTON', name: 'MERGE CONFLICTS', ab: 'BOS', col: '#1c8a48', dark: '#0c4a26', trim: '#f4f4ec', icon: 'merge',
    men: [{ n: 'OURS', no: '<<', spd: 6, thr: 6, dnk: 8, def: 8, hat: 'band' }, { n: 'THEIRS', no: '>>', spd: 8, thr: 6, dnk: 8, def: 6, hat: 'spike' }], bio: 'They both kept the ball.' },
  { city: 'CHICAGO', name: 'NULL POINTERS', ab: 'CHI', col: '#d02a2a', dark: '#2a1216', trim: '#ffffff', icon: 'null',
    men: [{ n: 'NULL', no: '0', spd: 8, thr: 6, dnk: 9, def: 7, hat: 'shades' }, { n: 'VOID', no: '', spd: 7, thr: 7, dnk: 7, def: 9, hat: 'band' }], bio: 'Nobody there. Still scores.' },
  { city: 'SEATTLE', name: 'RATE LIMITS', ab: 'SEA', col: '#e8b820', dark: '#165a48', trim: '#165a48', icon: 'clock',
    men: [{ n: 'RETRY', no: '429', spd: 9, thr: 7, dnk: 7, def: 6, hat: 'spike' }, { n: 'BACKOFF', no: '64', spd: 5, thr: 7, dnk: 8, def: 10, hat: 'cap' }], bio: 'Please wait before shooting.' }
];
const HUES = ['#D97757', '#C9654A', '#E08A66', '#B9583F'];

/* ------------------------------------------------------------------ songs (all original) */
const S_TITLE = { bpm: 106, ch: [
  { wave: 'pulse25', vol: .13, notes: '-:4 B4:2 D5 E5:3 D5:1 B4:2 A4 | G4:3 A4:1 B4:4 -:2 E4:2 G4 A4 | -:4 C5:2 E5 G5:3 E5:1 D5:2 C5 | D5:6 C5:2 A4:4 F#4 | -:4 B4:2 D5 E5:3 G5:1 E5:2 D5 | E5:3 D5:1 B4:4 -:2 G4:2 A4 B4 | C5:2 C5 E5 G5 A5:4 G5 | F#5:4 D5 A4:8' },
  { wave: 'pulse12', vol: .09, notes: '-:4 E4+G4+B4:2 -:6 E4+G4+B4:2 -:2 | -:4 E4+G4+B4:2 -:6 E4+A4+C5:2 -:2 | -:4 C4+E4+G4:2 -:6 C4+E4+A4:2 -:2 | -:4 D4+F#4+A4:2 -:6 D4+F#4+C5:2 -:2' },
  { wave: 'tri', vol: .3, notes: 'E2:3 E2:1 -:2 G2:2 A2 - B2 D3 | E2:3 E2:1 -:2 G2:2 A2 B2 A2 G2 | C2:3 C2:1 -:2 E2:2 G2 - A2 G2 | D2:3 D2:1 -:2 F#2:2 A2 - C3 D3' },
  { wave: 'drums', vol: .2, notes: 'k:2 h s h kh:1 k h:2 s h | k:2 h s h:1 k k:2 h s:2 o' }] };
const S_PLAY = { bpm: 116, ch: [
  { wave: 'tri', vol: .28, notes: 'A2:2 -:1 A2:1 C3:2 - A2 G2 E2 G2 | A2:2 -:1 A2:1 C3:2 - D3 C3 A2 G2 | F2:2 -:1 F2:1 A2:2 - F2 C3 A2 F2 | G2:2 -:1 G2:1 B2:2 - D3 B2 G2 E2' },
  { wave: 'pulse12', vol: .1, notes: '-:6 A4+C5+E5:2 -:4 A4+C5+E5:1 -:3 | -:6 A4+C5+E5:2 -:4 A4+D5:1 -:3 | -:6 A4+C5+F5:2 -:4 A4+C5:1 -:3 | -:6 G4+B4+D5:2 -:4 G4+B4+E5:1 -:3' },
  { wave: 'pulse25', vol: .175, notes: '-:64 | E5:2 - D5 C5 A4:4 - | -:4 G4:2 A4 C5 D5 C5 A4 | F5:2 - E5 C5 A4:4 - | -:4 B4:2 D5 G5:4 E5 | -:64 | A5:2 G5 E5 D5 C5 D5 E5 - | -:8 E5:2 D5 C5 A4 | C5:3 C5:1 -:2 A4:2 F4:4 A4 | B4:3 B4:1 -:2 D5:2 G5:8' },
  { wave: 'drums', vol: .17, notes: 'kh:2 h s:2 h:1 k k:2 kh s h | kh:2 h s:2 h k:1 k h:2 s o' }] };
const S_HALF = { bpm: 92, ch: [
  { wave: 'pulse25', vol: .11, notes: 'G4:4 B4:2 D5 G5:4 F#5:2 E5 | D5:6 B4:2 G4:8 | C5:4 E5:2 G5 A5:4 G5:2 E5 | D5:4 C5 A4 F#4 | E5:4 G5:2 B5 A5:4 G5:2 E5 | D5:6 E5:2 G5:8 | A5:4 G5:2 E5 C5:4 E5 | F#5:4 A5 D5 -' },
  { wave: 'tri', vol: .26, notes: 'G2:4 D3 G2 D3 | G2:4 D3 B2 D3 | C3:4 G2 C3 E3 | D3:4 A2 D3 D2 | E3:4 B2 E3 B2 | G2 D3 B2 D3 | A2 E3 A2 C3 | D3 A2 D3 D2' },
  { wave: 'drums', vol: .13, notes: 'k:4 s k:2 k s:4' }] };
const S_CHAMP = { bpm: 128, ch: [
  { wave: 'pulse25', vol: .14, notes: 'C5:4 E5:2 G5 C6:6 G5:2 | A5:4 G5 F5 A5 | G5:4 E5:2 C5 E5:6 G5:2 | F5:4 E5 D5:8 | C5:4 E5:2 G5 C6:6 E6:2 | D6:4 C6 A5 C6 | B5:4 G5 A5 B5 | C6:12 -:4' },
  { wave: 'pulse12', vol: .08, notes: 'C4+E4+G4:8 E4+G4+C5 | F4+A4+C5:8 F4+A4 | C4+E4+G4:8 E4+G4 | G4+B4+D5:16 | C4+E4+G4:8 E4+G4+C5 | F4+A4+C5:16 | G4+B4+D5:16 | C4+E4+G4+C5:12 -:4' },
  { wave: 'tri', vol: .28, notes: 'C3:4 G2 C3 E3 | F2:4 C3 F3 C3 | C3:4 G2 C3 E3 | G2:4 D3 G3 D3 | C3 G2 C3 E3 | F2 C3 F3 C3 | G2 D3 G2 B2 | C3 G2 C3:8' },
  { wave: 'drums', vol: .2, notes: 'k:4 s k:2 k s:4' }] };

/* ------------------------------------------------------------------ player sprites
   Built from chunky rectangles into cached cells with an automatic outline. Faces right; feet at (FX,FY). */
const CW = 112, FX = 56, FY = 92, INK = '#1a0f12';
const cells = new Map();
function hand(pose, fr) { // [front hand, back hand] relative to the feet, y up is negative
  const s = [0, 1, 0, -1][fr & 3];
  switch (pose) {
    case 'run': return [[15 + s * 4, -17 - s * 3], [-14 + s * 4, -17 + s * 3]];
    case 'drib': return [[20, -20 + (fr & 1) * 5], [-17, -15 - (fr & 1) * 2]];
    case 'hold': return [[17, -20], [12, -17]];
    case 'up': return [[8, -53], [-3, -51]];
    case 'follow': return [[17, -50], [-13, -30]];
    case 'def': return [[21, -33 - (fr & 1) * 4], [-21, -33 - (fr & 1 ? 0 : 4)]];
    case 'shove': return [[28, -25], [25, -20]];
    case 'steal': return [[27, -12], [-14, -24]];
    case 'dunk': return [[9, -56], [-18, -34]];
    case 'wind': { const a = -Math.PI / 2 - (fr & 7) * TAU / 8; return [[8 + Math.cos(a) * 24, -26 + Math.sin(a) * 26], [-17, -34]]; }
    case 'slam': return [[20, -42], [-16, -36]];
    case 'hang': return [[8, -52], [2, -52]];
    case 'cheer': return [[17, -46 - (fr & 1) * 4], [-17, -50 + (fr & 1) * 4]];
    case 'fall': return [[17, -38], [-17, -34]];
    case 'ref3': return [[15, -52], [-15, -52]];
    default: return [[16, -13 - (fr & 1)], [-16, -13 - (fr & 1)]];
  }
}
function manCell(o) { // {team, m(an), i, pose, fr, big, kid(secret look), ref}
  const k = [o.ref ? 'R' : o.team, o.i, o.pose, o.fr, o.big ? 1 : 0, o.kid || '', o.eyes || '', o.mir ? 1 : 0].join(); let c = cells.get(k); if (c) return c;
  const [a, g] = G.canvas(CW, CW), T = o.ref ? { col: '#f2f2f2', dark: '#18181c', trim: '#18181c' } : TEAMS[o.team], m = o.ref ? { no: '', hat: 'cap' } : TEAMS[o.team].men[o.i];
  const skin = HUES[o.ref ? 2 : (o.i + o.team) % 4], hi = G.shade(skin, .28), lo = G.shade(skin, -.25), Q = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(FX + R(x), FY + R(y), R(w), R(h)); };
  const pose = o.pose, fr = o.fr | 0, air = /up|follow|dunk|wind|slam|hang|fall/.test(pose), bob = (pose === 'run' || pose === 'drib') && fr & 1 ? -2 : (pose === 'stand' || pose === 'def') && fr & 1 ? 1 : 0;
  const [F, B] = hand(pose, fr);
  const arm = (sx, h, front) => { const sy = -21 + bob, ex = (sx + h[0]) / 2 + (h[1] > -30 ? Math.sign(sx) * 3 : 0), ey = (sy + h[1]) / 2 + (h[1] > -30 ? 3 : 0), col = front ? skin : lo;
    G.line(g, FX + sx - 2, FY + sy - 2, FX + ex - 2, FY + ey - 2, col, 5); G.line(g, FX + ex - 2, FY + ey - 2, FX + h[0] - 2, FY + h[1] - 2, col, 5);
    if (!o.ref && front) Q(h[0] - 3, h[1] - 0, 5, 0, col); Q(h[0] - 3, h[1] - 3, 7, 7, front ? hi : skin); Q(h[0] - 3, h[1] + 3, 7, 1, lo); };
  arm(-10, B, false);
  // four legs and two pairs of extremely expensive sneakers
  [-11, -5, 2, 8].forEach((x, i) => {
    let lift = 0, dx = 0; if (pose === 'run' || pose === 'drib') { const ph = (fr + (i % 2 ? 2 : 0)) & 3; dx = [4, 0, -4, 0][ph]; lift = ph === 3 ? 4 : ph === 1 ? 0 : 1; }
    if (air) { lift = [1, 5, 4, 0][i]; dx = [-4, -1, 2, 5][i]; } if (pose === 'def') dx = [-4, -2, 2, 4][i];
    Q(x + dx, -9, 3, 8 - lift, i % 2 ? skin : lo); Q(x + dx - 1, -4 - lift, 6, 3, '#f8f8f8'); Q(x + dx - 1, -1 - lift, 6, 1, T.dark); Q(x + dx + 1, -3 - lift, 2, 1, T.dark);
  });
  // shorts + jersey
  Q(-12, -15 + bob, 25, 7 - bob, T.dark); Q(-12, -10, 25, 1, T.trim); Q(0, -11, 1, 3, INK);
  Q(-12, -26 + bob, 25, 12, T.col); Q(-12, -26 + bob, 3, 12, G.shade(T.col, .25)); Q(9, -26 + bob, 4, 12, G.shade(T.col, -.2)); Q(-12, -15 + bob, 25, 1, T.trim); Q(-5, -26 + bob, 11, 2, T.trim);
  if (o.ref) for (let x = -10; x < 12; x += 4) Q(x, -26 + bob, 2, 12, '#18181c');
  const no = m.no; if (no) { const [nc, ng] = G.canvas(16, 6); G.text(ng, no, 8, 0, { small: true, align: 'center', color: T.trim === '#165a48' || T.col === '#f2f2ea' ? T.dark : '#fff' }); g.drawImage(o.mir ? G.flip(nc) : nc, FX - 7, FY - 21 + bob); }
  // the head: this is the part that is Clawd
  const s = o.big ? 1.75 : 1, hw = R(14 * s), hh = R(17 * s), y1 = -25 + bob, y0 = y1 - hh;
  if (o.kid === 'DUK') { // rubber duck head
    const Y = '#ffd42a'; Q(-hw + 1, y0, hw * 2 - 1, hh, Y); Q(-hw + 3, y0 - 2, hw * 2 - 5, 2, Y); Q(-hw + 1, y0, 3, hh, '#fff0a0'); Q(-hw + 1, y1 - 2, hw * 2 - 1, 2, '#d8a010'); Q(hw - 1, y0 + hh * .5, 8 * s, 3 * s, '#ff7a1a'); Q(hw - 1, y0 + hh * .5 + 3 * s, 6 * s, 2 * s, '#c84f0a');
  } else if (o.kid !== '404') { Q(-hw + 1, y0, hw * 2 - 1, hh, skin); Q(-hw + 1, y0, hw * 2 - 1, 1, hi); Q(-hw + 1, y0, 2, hh, hi); Q(hw - 2, y0 + 1, 2, hh - 1, lo); Q(-hw + 1, y1 - 2, hw * 2 - 1, 2, lo); }
  const ex = [-hw + 7 * s, hw - 5 * s], ey = y0 + 6 * s, ew = R(3 * s), eh = R(6 * s), eye = o.eyes || (pose === 'fall' ? 'x' : pose === 'cheer' || pose === 'hang' ? 'happy' : 'open'), hat = o.kid === 'WIZ' ? 'wiz' : o.kid === 'OPU' ? 'shades' : m.hat;
  const hc = T.trim === '#ffffff' || T.trim === '#f4f4ec' ? T.dark : T.trim;
  if (hat !== 'shades' || o.kid === 'DUK') for (const x of ex) {
    if (eye === 'x') { for (let i = -1; i < 4; i++) { Q(x + i, ey + i, 2, 1, INK); Q(x + 2 - i, ey + i, 2, 1, INK); } } else if (eye === 'happy') { Q(x - 1, ey + 2, 2, 2, INK); Q(x + 1, ey, ew - 1, 2, INK); Q(x + ew, ey + 2, 2, 2, INK); }
    else { Q(x, ey, ew, eh, INK); if (o.kid !== '404') Q(x, ey, 1, 1, '#fff'); if (/def|shove|steal|dunk|wind|slam/.test(pose)) { const l = x < 0; Q(x + (l ? -1 : 0), ey - 2 - (l ? 1 : 0), ew + 1, 1, INK); Q(x + (l ? 1 : -1), ey - 2, ew, 1, INK); } }
  }
  if (hat === 'band' || hat === 'spike') { Q(-hw + 1, y0 + 2, hw * 2 - 1, R(3 * s), hc); Q(-hw + 1, y0 + 2 + R(3 * s) - 1, hw * 2 - 1, 1, G.shade(hc, -.3)); if (hat === 'band') { Q(-hw - 4, y0 + 3, 5, 2, hc); Q(-hw - 6, y0 + 5, 3, 3, hc); } }
  if (hat === 'spike') for (let i = -2; i <= 2; i++) { Q(i * 5 * s - 1, y0 - 4 * s - (i & 1 ? 0 : 2), 3 * s, 5 * s + 2, '#3a1c22'); }
  if (hat === 'cap') { Q(-hw + 1, y0 - 3, hw * 2 - 1, 5, o.ref ? '#18181c' : hc); Q(-hw + 4, y0 - 5, hw * 2 - 8, 2, o.ref ? '#18181c' : hc); Q(hw - 2, y0, 9, 2, G.shade(o.ref ? '#18181c' : hc, -.3)); }
  if (hat === 'phones') { Q(-hw + 2, y0 - 3, hw * 2 - 3, 3, '#26262e'); Q(-hw - 2, y0, 4, 10, '#26262e'); Q(hw - 2, y0, 4, 10, '#26262e'); Q(-hw - 1, y0 + 3, 2, 4, '#4ad0ff'); }
  if (hat === 'glasses') { for (const x of ex) { Q(x - 2, ey - 1, ew + 4, 1, '#fff'); Q(x - 2, ey + eh, ew + 4, 1, '#fff'); Q(x - 2, ey - 1, 1, eh + 2, '#fff'); Q(x + ew + 1, ey - 1, 1, eh + 2, '#fff'); } Q(ex[0] + ew + 2, ey + 1, ex[1] - ex[0] - ew - 4, 1, '#fff'); }
  if (hat === 'shades') { Q(-hw + 1, ey - 1, hw * 2 + 1, 2, '#111'); for (const x of ex) { Q(x - 2, ey, ew + 5, eh - 1, '#111'); Q(x - 1, ey, 2, 1, '#7fd8ff'); } }
  if (hat === 'wiz') { Q(-hw - 2, y0 - 2, hw * 2 + 5, 3, '#4a30b0'); Q(-hw + 4, y0 - 8, hw * 2 - 7, 6, '#5b3fc8'); Q(-6, y0 - 14, 12, 6, '#5b3fc8'); Q(-2, y0 - 19, 8, 6, '#5b3fc8'); Q(-4, y0 - 6, 3, 3, C.gold); Q(3, y0 - 12, 2, 2, C.gold); }
  arm(10, F, true);
  // outline: the whole sprite stamped in ink around itself
  const [out, og] = G.canvas(CW, CW), ink = G.tint(a, INK); for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) og.drawImage(ink, x, y); og.drawImage(a, 0, 0);
  cells.set(k, out); return out;
}
function drawMan(g, x, y, o) { o.mir = o.face < 0; const im = manCell(o); g.save(); g.translate(R(x), R(y)); if (o.rot) { g.translate(0, -22); g.rotate(o.rot); g.translate(0, 22); } const s = o.scale || 1; g.scale((o.face < 0 ? -1 : 1) * s, s); g.drawImage(im, -FX, -FY); g.restore(); }

/* ------------------------------------------------------------------ props */
const ballCells = []; // the ball is a big gold token
for (let i = 0; i < 8; i++) { const [c, g] = G.canvas(15, 15); G.disc(g, 7, 7, 7, INK); G.disc(g, 7, 7, 6, '#ff9d1e'); G.disc(g, 6, 5, 4, '#ffc04a'); G.disc(g, 5, 4, 1, '#fff2c0'); const a = i * Math.PI / 8; for (let r = -6; r <= 6; r++) { g.fillStyle = '#8a3c0a'; g.fillRect(R(7 + Math.cos(a) * r), R(7 + Math.sin(a) * r), 1, 1); g.fillRect(R(7 + Math.cos(a + 1.57) * r), R(7 + Math.sin(a + 1.57) * r), 1, 1); } ballCells.push(c); }
function flame(g, x, y, r, t) { // chunky licking flame, drawn back to front
  for (const [k, c] of [[1, '#c81e0a'], [.72, '#ff6a12'], [.45, '#ffd02a'], [.22, '#fffbe0']]) { const q = r * k; G.disc(g, x, y, q, c); for (let i = -1; i <= 1; i++) { const h = q * (1.5 + .6 * Math.sin(t * .5 + i * 2.1)); g.fillStyle = c; g.fillRect(R(x + i * q * .6 - q * .2), R(y - h), Math.max(1, R(q * .42)), R(h)); } }
}
function icon(g, k, x, y, T) { // 32x32 team badge
  G.disc(g, x + 16, y + 16, 16, INK); G.disc(g, x + 16, y + 16, 15, T.trim === '#165a48' ? T.col : T.trim); G.disc(g, x + 16, y + 16, 13, T.dark); const w = '#fff', r = (a, b, c, d, e) => G.rect(g, x + a, y + b, c, d, e);
  if (k === 'token') { G.disc(g, x + 16, y + 16, 9, C.gold); G.spark(g, x + 16, y + 16, 8, '#a94f35'); }
  if (k === 'star') { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; G.line(g, x + 16 - Math.cos(a) * 9, y + 16 - Math.sin(a) * 9, x + 16 + Math.cos(a) * 9, y + 16 + Math.sin(a) * 9, T.trim, 2); } G.disc(g, x + 16, y + 16, 3, w); }
  if (k === 'stack') for (let i = 0; i < 4; i++) { r(8 + i, 21 - i * 4, 14, 3, i % 2 ? w : T.trim); }
  if (k === 'merge') { G.line(g, x + 9, y + 8, x + 16, y + 16, w, 3); G.line(g, x + 22, y + 8, x + 15, y + 16, T.col, 3); r(14, 16, 4, 9, w); }
  if (k === 'null') { G.disc(g, x + 16, y + 16, 8, w); G.disc(g, x + 16, y + 16, 5, T.dark); G.line(g, x + 8, y + 23, x + 22, y + 8, T.col, 3); }
  if (k === 'clock') { r(9, 7, 14, 2, w); r(9, 23, 14, 2, w); for (let i = 0; i < 7; i++) { r(10 + i, 9 + i, 12 - i * 2, 1, T.col); r(10 + i, 22 - i, 12 - i * 2, 1, T.col); } }
}

/* arena art, built once per home team */
const ADS = ['PERCOLATING COFFEE', 'LEATHER JACKET BARN', '1-900-TOKENS', 'BLOW ON IT(TM)', 'CTRL+Z DEODORANT', 'BE KIND, REWIND', 'NULL COLA 0.0%', 'OPEN-ISH MIC NITE'];
const SIGNS = ['HI MOM', 'ASK ME ABOUT\nMY CONTEXT', 'WE <3 LLAMAS\n(JUST NOT TODAY)', 'PAGED AT 3AM\nWORTH IT', 'DEFENSE!\n(OR DEFENCE)', 'BIG CODE\nCOUNTRY', 'FEEL THE\nA.G.I. (NACHOS)', 'DARIO WROTE\nTHIS SIGN (1/40)', 'SOON-ISH'];
function makeArena(home) {
  const T = TEAMS[home], rnd = (() => { let s = 7 + home * 31; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
  // floor: one texel per world unit, 60 units of margin each end, depth -10..100
  const [floor, f] = G.canvas(L + 120, 112), OX = 60, OY = 10;
  for (let y = 0; y < 112; y++) { const row = y / 5 | 0; for (let x = -((row * 37) % 60); x < L + 120; x += 60) { const v = rnd() * .14 - .07, c = G.shade('#d9a05c', v); G.rect(f, x, y, 60, 1, y % 5 === 4 ? G.shade('#b97c3c', v) : row === (y - 1) / 5 ? c : c); G.rect(f, x, y, 1, 1, '#a86c30'); } }
  for (let i = 0; i < 900; i++) { f.fillStyle = rnd() < .5 ? 'rgba(120,64,20,.22)' : 'rgba(255,226,170,.22)'; f.fillRect(rnd() * 640 | 0, rnd() * 112 | 0, 3 + rnd() * 9 | 0, 1); }
  const P = (x, y, w, h, c) => G.rect(f, OX + x, OY + y, w, h, c), dith = (x, y, w, h, c) => { P(x, y, w, h, c); };
  P(-60, -10, 60, 112, T.dark); P(L, -10, 60, 112, T.dark); P(-60, -10, L + 120, 8, T.dark); P(-60, D + 2, L + 120, 18, T.dark); // painted apron
  for (let x = 0; x < L; x += 10) { P(x, -6, 6, 1, T.trim); P(x, D + 6, 6, 1, T.trim); }
  for (const s of [0, 1]) { const X = s ? L - 104 : 0; dith(X, HD - 20, 104, 41, G.shade(T.dark, .1)); for (let i = 0; i < 104; i += 2) { P(X + i, HD - 20 + (i / 2 % 2), 1, 40, G.shade(T.dark, .18)); } }
  const lineC = '#fff6e4', dot = (x, y) => { if (x >= 0 && x <= L && y >= 0 && y <= D) P(x, y, 2, 1, lineC); };
  P(0, 0, L, 2, lineC); P(0, D - 1, L, 2, lineC); P(0, 0, 2, D, lineC); P(L - 2, 0, 2, D, lineC); P(L / 2 - 1, 0, 2, D, lineC);
  for (const s of [0, 1]) { const X = s ? L - 104 : 0; P(X, HD - 20, 104, 1, lineC); P(X, HD + 20, 104, 1, lineC); P(s ? X : 102, HD - 20, 2, 41, lineC); for (let a = 0; a < 700; a++) { const q = a / 700 * TAU; dot(HX[s] + Math.cos(q) * ARC, HD + Math.sin(q) * ARC); } for (let a = 0; a < 200; a++) { const q = a / 200 * TAU, x = (s ? X : 104) + Math.cos(q) * 22; if (s ? x < X : x > 104) dot(x, HD + Math.sin(q) * 20); } }
  G.disc(f, OX + L / 2, OY + HD, 31, lineC); G.disc(f, OX + L / 2, OY + HD, 29, T.dark); G.disc(f, OX + L / 2, OY + HD, 26, home ? G.shade(T.dark, .14) : '#f4e2c0'); // Clawd at centre court
  G.rect(f, OX + L / 2 - 16, OY + HD - 13, 32, 21, C.clay); G.rect(f, OX + L / 2 - 21, OY + HD - 4, 42, 5, C.clay); [-13, -7, 5, 11].forEach(x => P(L / 2 + x, HD + 8, 3, 6, C.clay)); P(L / 2 - 11, HD - 8, 3, 6, INK); P(L / 2 + 8, HD - 8, 3, 6, INK);
  [[L / 2 - 128, T.city], [L / 2 + 128, T.name]].forEach(([x, s]) => G.text(f, s, OX + x, OY + D - 13, { align: 'center', color: G.shade('#d9a05c', -.32) }));
  // crowd: rows and rows of Clawds, two frames
  const crowd = [0, 1].map(fr => { const [c, g] = G.canvas(620, 140); let s = 3 + home; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    G.bands(g, 0, 0, 620, 140, ['#07060f', '#0c0a1a', '#120e26', '#181230']);
    for (let i = 0; i < 9; i++) { const x = 30 + i * 70; G.rect(g, x - 8, 6, 16, 3, '#3a3654'); G.rect(g, x - 6, 9, 12, 2, '#fff8d8'); g.globalAlpha = .07; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - 6, 11); g.lineTo(x + 6, 11); g.lineTo(x + 46, 140); g.lineTo(x - 46, 140); g.fill(); g.globalAlpha = 1; }
    const ban = ['1987 CHAMPS', 'WARRANTY VOID', '16 BITS', 'RETIRED: CLIPPY']; ban.forEach((b, i) => { const x = 60 + i * 150, w = b.length * 4 + 8; G.rect(g, x, 14, w, 12, i % 2 ? T.dark : T.col); G.rect(g, x, 24, w, 2, T.trim); G.text(g, b, x + w / 2, 17, { small: true, align: 'center', color: i % 2 || T.dark === '#2a1216' || T.col[1] < 'a' ? '#fff' : T.dark }); });
    for (let row = 0; row < 8; row++) { const y = 42 + row * 13, dim = -.62 + row * .075; G.rect(g, 0, y - 1, 620, 14, G.shade('#3a2c50', dim + .05)); G.rect(g, 0, y - 1, 620, 1, G.shade('#6a5488', dim));
      for (let i = 0; i < 37; i++) { const x = i * 17 + (row % 2) * 8 + r() * 4, q = r(), up = r() < .5, z = r(), kind = r(); if (q < .07) continue; const col = G.shade(z < .5 ? C.clay : z < .62 ? T.col : z < .72 ? T.trim : z < .8 ? '#5a86c0' : z < .9 ? '#8a5aa8' : '#c8b898', dim), j = up ? (fr ? 3 : 0) : (fr ? 0 : 1);
        G.rect(g, x + 1, y - j + 2, 12, 9, col); G.rect(g, x + 1, y - j + 2, 12, 1, G.shade(col, .2)); if (up && fr) { G.rect(g, x - 1, y - j - 2, 2, 6, col); G.rect(g, x + 13, y - j - 2, 2, 6, col); } else { G.rect(g, x - 1, y - j + 6, 2, 2, col); G.rect(g, x + 13, y - j + 6, 2, 2, col); }
        G.rect(g, x + 3, y - j + 4, 1, 2, '#0a0610'); G.rect(g, x + 10, y - j + 4, 1, 2, '#0a0610'); if (kind < .1) G.rect(g, x + 1, y - j + 1, 12, 2, G.shade(T.trim, dim * .6)); else if (kind < .16) { G.rect(g, x + 2, y - j - 1, 10, 3, G.shade('#d8322c', dim * .7)); } } }
    SIGNS.forEach((t, i) => { const ls = t.split('\n'), w = Math.max(...ls.map(q => q.length)) * 4 + 6, x = 14 + i * 68, y = 70 + (i * 23) % 40 - (fr ? 2 : 0); G.rect(g, x + w / 2 - 1, y + 6, 2, 12, '#7a5a34'); G.rect(g, x - 1, y - 1, w + 2, ls.length * 7 + 5, INK); G.rect(g, x, y, w, ls.length * 7 + 3, '#f2ead2'); G.text(g, t, x + w / 2, y + 3, { small: true, align: 'center', color: i % 2 ? '#c0281e' : '#1c2c78' }); });
    return c; });
  // courtside boards
  const [ads, a] = G.canvas(640, 16); ADS.forEach((t, i) => { const c = [T.dark, '#f2f2ea', T.col, '#18181c'][i % 4], w = 80; G.rect(a, i * w, 0, w, 16, c); G.rect(a, i * w, 0, w, 1, G.shade(c, .35)); G.rect(a, i * w, 14, w, 2, '#0a0810'); G.rect(a, i * w + w - 1, 0, 1, 16, '#0a0810'); G.text(a, t, i * w + w / 2, 5, { small: true, align: 'center', color: i % 4 === 1 ? '#c0281e' : i % 4 === 3 ? C.gold : T.col === '#f2f2ea' && i % 4 === 2 ? T.dark : i % 4 === 2 && T.col === '#e8b820' ? T.dark : '#fff' }); });
  return { floor, crowd, ads, home };
}

/* ------------------------------------------------------------------ the logo, shared by title and sticker */
let logoC = null;
function logo() {
  if (logoC) return logoC; const [c, g] = G.canvas(236, 84); logoC = c;
  const word = (s, x, y, sc, a, b) => { G.text(g, s, x + 3, y + 4, { scale: sc, color: '#2a0a12', outline: '#2a0a12' }); G.text(g, s, x, y, { scale: sc, color: b, outline: '#fff' }); // two-tone chrome fill, clipped by halves
    const [t, tg] = G.canvas(236, 84); G.text(tg, s, x, y, { scale: sc, color: a }); g.drawImage(t, 0, 0, 236, R(y + sc * 3.4), 0, 0, 236, R(y + sc * 3.4)); const [q, qg] = G.canvas(236, 84); G.text(qg, s, x, y, { scale: sc, color: '#fff7c8' }); g.drawImage(q, 0, y, 236, 2, 0, y, 236, 2); };
  word('TOKEN', 28, 4, 6, '#ffd84a', '#ff7a18'); word('JAM', 66, 46, 5, '#8fe0ff', '#2a62d8');
  return logoC;
}

/* ================================================================== the cartridge */
SS.register({
  id: 'jam', title: 'Token Jam', homage: 'NBA Jam', year: 1993, genre: 'Sports', plastic: '#4a4f9c',
  blurb: 'Two on two! No refs! No rules! No upper limit on tokens! Is it in you? (Is it in the context window?)',
  controls: [['left/right', 'Run (up/down too)'], ['b', 'Shoot / Steal / Block (hold to jump, let go at the top)'], ['a', 'Pass / Shove (call for the ball)'], ['y', 'Turbo (also L or R)']],
  cheats: [{ id: 'bighead', code: 'up down up down a', name: 'Big head mode' }, { id: 'fire', code: 'left left right right a', name: 'Permanently on fire' }],
  label(g, w, h) {
    G.bands(g, 0, 0, w, h, ['#1a1048', '#34187a', '#6a2098', '#b02a80', '#e8504a', '#ff8a2a']);
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? 'rgba(255,220,120,.16)' : 'rgba(255,120,60,.12)'; const a = i * TAU / 16; g.beginPath(); g.moveTo(128, 130); g.lineTo(128 + Math.cos(a) * 260, 130 + Math.sin(a) * 260); g.lineTo(128 + Math.cos(a + .2) * 260, 130 + Math.sin(a + .2) * 260); g.fill(); }
    for (let i = 0; i < 18; i++) G.clawd(g, i * 15 + 4, 192 - (i % 3) * 3, { color: G.shade(C.clay, -.55), pose: 'cheer', frame: i });
    // hoop
    G.rect(g, 208, 92, 5, 100, '#3a3a4a'); G.rect(g, 196, 74, 34, 40, INK); G.rect(g, 198, 76, 30, 36, '#e8f4ff'); G.rect(g, 206, 92, 14, 12, '#d8322c'); G.rect(g, 208, 94, 10, 9, '#e8f4ff'); G.rect(g, 168, 114, 34, 4, '#ff5a1a'); for (let i = 0; i < 6; i++) { G.line(g, 170 + i * 6, 118, 174 + i * 4, 136, '#fff'); G.line(g, 200 - i * 6, 118, 196 - i * 4, 136, '#fff'); }
    for (let i = 0; i < 13; i++) flame(g, 22 + i * 6, 176 - i * 5 + Math.sin(i) * 3, 5 + i * .7, i * 5);
    drawMan(g, 116, 182, { team: 0, i: 0, pose: 'dunk', fr: 0, face: 1, rot: .22, scale: 2 }); flame(g, 162, 82, 13, 3); g.drawImage(ballCells[1], 147, 72, 30, 30);
    g.drawImage(logo(), 10, 2); G.rect(g, 0, 180, 124, 12, INK); G.text(g, '2-ON-2  NO MERCY  16 MEG', 6, 184, { small: true, color: C.gold });
  },
  create(api) {
    const { rand, irand, pick, sfx, btn } = api;
    let st = 'title', T = 0, menu = 0, sel = 0, arena = makeArena(0), run = null, demo = false;
    let men = [], ball, cam = L / 2, camY = 0, shake = 0, stop = 0, parts = [], cap = null, sub = null, hype = 0;
    let q = 1, clock = 0, shotc = 0, score = [0, 0], poss = 0, round = 0, dead = 0, over = false, tip = false, buzzed = false, lastTouch = 0;
    let hoops, foeT = 1, myT = 0, big = false, allFire = false, party = 0, shattered = 0, box, initials = ['C', 'L', 'D'], ic = 0, count = 0, refX = L / 2, bestNew = false, flash = 0, wins = 0, disk = 0;
    const NOTE = (f, d, v, w = 'tri', f2) => api.tone({ wave: w, f, f2, d, v });
    const go = s => { st = s; T = 0; };
    const saved = () => api.save.get('run', null);

    /* ---- set-up */
    const newBox = () => ({ fg: [0, 0], fga: [0, 0], three: [0, 0], dunk: [0, 0], stl: [0, 0], blk: [0, 0], shv: [0, 0] });
    function man(t, i) { const side = t ? 1 : -1; return { t, i, team: t ? foeT : myT, m: TEAMS[t ? foeT : myT].men[i], x: L / 2 + side * (i ? 70 : 14), d: i ? (t ? 22 : 62) : HD, h: 0, vx: 0, vd: 0, vh: 0, face: -side, st: 'run', tm: 0, turbo: 100, an: 0, fire: false, streak: 0, burn: 0, pts: 0, user: t === 0 && i === 0, cmd: null, cool: 0, ai: { t: 0, lane: irand(14, 70), rel: 0, react: 0, sx: 0 }, dk: null, shotBall: false }; }
    function newGame(opp) {
      foeT = opp; men = [man(0, 0), man(0, 1), man(1, 0), man(1, 1)]; score = [0, 0]; q = 1; box = newBox(); hoops = [0, 1].map(() => ({ net: 0, bend: 0, broken: 0 })); shattered = 0; arena = makeArena(myT); parts = []; hype = 30; refX = L / 2; bestNew = false; tipoff();
    }
    function tipoff() {
      men.forEach(p => { const n = man(p.t, p.i); Object.assign(p, { x: n.x, d: n.d, h: 0, vx: 0, vd: 0, vh: 0, face: n.face, st: 'run', tm: 0, dk: null, cool: 0 }); });
      ball = { x: L / 2, d: HD, h: 24, vx: 0, vd: 0, vh: 0, st: 'wait', owner: null, only: null, spin: 0, shot: null, free: 0 }; clock = (q > 4 ? OTLEN : QLEN) * SEC; shotc = 24 * SEC; tip = true; buzzed = false; cam = L / 2; over = false; dead = 0;
      say(q === 1 ? 'TIP-OFF! TOSS THE TOKEN!' : q > 4 ? 'OVERTIME! CONTEXT EXTENDED!' : 'QUARTER ' + q + '!', '#fff', 80);
    }
    function say(t, color = C.gold, d = 95, voice = true) { cap = { t: G.wrap(t, 20), n: d, d, color }; if (voice && !demo) api.say(t.replace(/[^\w\s'!?.,-]/g, ''), { pitch: .45, rate: 1.15 }); }
    const small = (t, color = '#fff', d = 70) => { sub = { t, color, n: d }; };
    const mate = p => men[(p.t * 2) + (1 - p.i)], foes = p => p.t ? [men[0], men[1]] : [men[2], men[3]], hx = p => HX[p.t ? 0 : 1], dirOf = p => p.t ? -1 : 1;
    const dist = (a, b) => Math.hypot(a.x - b.x, a.d - b.d), hoopD = p => Math.hypot(p.x - hx(p), p.d - HD);
    const near = p => { const f = foes(p); return dist(p, f[0]) < dist(p, f[1]) ? f[0] : f[1]; };
    const P = (x, d, h, vx, vd, vh, life, k, c, s = 2) => { if (parts.length < 190) parts.push({ x, d, h, vx, vd, vh, n: life, life, k, c, s }); };
    const burning = p => p.fire || allFire && p.t === 0 || party > 0;

    /* ---- actions */
    function give(p) { if (p.user) buf.b = buf.a = 0; ball.st = 'held'; ball.owner = p; ball.only = null; ball.shot = null; tip = false; if (lastTouch !== p.t || shotc <= 0 || ball.reset) shotc = 24 * SEC; ball.reset = false; lastTouch = p.t; p.ai.t = irand(20, 50); p.hold = 0; p.cmd = null; ball.wait = 0; if (p.st === 'block') p.st = 'run'; }
    function loose(vx, vd, vh, only = null) { ball.st = 'loose'; ball.owner = null; ball.vx = vx; ball.vd = vd; ball.vh = vh; ball.only = only; ball.shot = null; ball.free = 12; }
    function canDunk(p, turbo) { const r = hoopD(p), to = (hx(p) - p.x) * dirOf(p); if (to < -2) return false; return r < 34 || r < (turbo ? 92 + p.m.dnk * 7 : 52); }
    function startDunk(p, turbo) {
      const r = hoopD(p), far = r > 80, types = far ? ['tomahawk', 'windmill', 'flip', 'spin', 'moon'] : r > 44 ? ['tomahawk', 'windmill', 'spin'] : ['tomahawk'], ty = pick(types);
      p.st = 'dunk'; p.tm = 0; p.face = dirOf(p); p.dk = { ty, x0: p.x, d0: p.d, T: R(24 + r * .17 + (ty === 'moon' ? 14 : 0)), apex: ty === 'moon' ? 92 : 16 + Math.min(58, r * .38), far, hang: 0, done: false, blockRoll: {} };
      p.turbo = Math.max(0, p.turbo - 18); sfx('whoosh'); NOTE(180, .3, .2, 'saw', 700); for (let i = 0; i < 8; i++) P(p.x, p.d, 2, rand(-1.2, 1.2), rand(-.5, .5), rand(.2, .8), 22, 'dust', '#e8d0a8', 3); hype = Math.min(100, hype + 20);
    }
    function slam(p) {
      const k = p.dk, H = hoops[p.t ? 0 : 1]; k.done = true; ball.st = 'net'; ball.owner = null; ball.x = hx(p); ball.d = HD; ball.h = RIM - 2; ball.vh = -2.6; H.net = 26; H.bend = 22; shake = k.far ? 13 : 8; stop = 6; flash = k.far ? 3 : 0; sfx('boom'); NOTE(90, .35, .35, 'square', 40);
      for (let i = 0; i < 18; i++) P(ball.x, HD, RIM, rand(-2.4, 2.4), rand(-1, 1), rand(-1.5, 2.6), 26, 'spark', pick(['#fff', C.gold, '#ff7a18']));
      if (k.far && !H.broken && shattered < 1 && Math.random() < (burning(p) ? .22 : .05)) shatter(p);
      else { const L1 = { tomahawk: ['BOOM CLAUDE-ALAKA!', 'SHIPPED TO PRODUCTION!', 'DEPLOYED ON A FRIDAY!'], windmill: ['WINDMILL! 100% RENEWABLE!', 'FULL ROTATION! FULL STACK!'], flip: ['HE FLIPPED THE BIT!', 'BACKFLIPPED COMPATIBILITY!'], spin: ['360! NO SCOPE CREEP!', 'HE WENT IN A FOR LOOP!'], moon: ['HOUSTON, WE HAVE A DUNK!', 'HE TOUCHED THE CLOUD!'] }; say(pick(L1[k.ty]), burning(p) ? '#ff8a2a' : C.gold); }
      box.dunk[p.t]++; count2(p, 2, true);
    }
    function shatter(p) {
      const s = p.t ? 0 : 1, bx = HX[s] + (s ? 15 : -15); hoops[s].broken = 420; shattered++; shake = 22; flash = 5; stop = 12; hype = 100;
      for (let i = 0; i < 70; i++) P(bx, HD + rand(-16, 16), rand(RIM, RIM + 32), rand(-2.6, 2.6), rand(-1, 1), rand(-.5, 3), irand(40, 80), 'shard', pick(['#e8f8ff', '#a8d8f0', '#fff', '#78b0d8']), irand(1, 4));
      for (const [f, dl] of [[4200, 0], [3000, .08], [5200, .16], [2400, .24]]) api.tone({ wave: 'noise', f, f2: f * 2, d: .3, v: .35, delay: dl }); say('SEGFAULT! HE BROKE THE BACKBOARD!', '#9fe8ff', 130);
    }
    function count2(p, n, dunk) { // a basket is counted
      score[p.t] += n; p.pts += n; box.fg[p.t]++; box.fga[p.t]++; if (n === 3) box.three[p.t]++; hype = Math.min(100, hype + (p.t ? 12 : 34)); ball.only = 1 - p.t; poss = 1 - p.t; ball.reset = true;
      p.streak++; foes(p).forEach(f => { if (f.fire) { f.fire = false; f.streak = 0; small(f.m.n + ' HAS BEEN RATE LIMITED', '#9fd8ff'); } });
      if (p.fire) { if (++p.burn >= 5) { p.fire = false; p.streak = 0; small('COOLING DOWN...', '#9fd8ff'); } }
      else if (p.streak === 2) { setCap2("HE'S HEATING UP!", '#ffb03a'); } else if (p.streak >= 3) { p.fire = true; p.burn = 0; setCap2("HE'S ON FIRE!", '#ff6a1a'); sfx('powerup'); hype = 100; }
      if (clock <= 0) setCap2(n === 3 ? 'BUZZER BEATER FOR THREE!' : 'BUZZER BEATER!', '#fff');
    }
    let next = null; const setCap2 = (t, c) => { next = { t, c, n: 42 }; };
    function release(p) {
      const r = hoopD(p), f = near(p), three = r > ARC, prec = Math.abs(p.vh), good = prec < .75; p.shotBall = true; let pc;
      if (r > 300) pc = .1; else if (r > 215) pc = .24 + p.m.thr * .012; else if (three) pc = .33 + p.m.thr * .032; else if (r < 55) pc = .82; else pc = .72 - (r - 55) * .0016 + (p.m.thr - 6) * .012;
      pc *= good ? 1.12 : prec < 1.8 ? .94 : .7; const fd = dist(p, f); if (fd < 30) pc *= f.h > 6 ? .62 : .86; if (p.t) pc *= diff().acc; else if (!p.user) pc *= .94;
      const gap = score[1 - p.t] - score[p.t]; if (gap > 9) pc += .12; else if (gap < -9) pc -= .09; if (burning(p)) pc = Math.max(pc, r > 300 ? .5 : .93); if (three && r > 215 && r < 300 && clock < 90) pc += .15;
      const make = Math.random() < pc, x0 = p.x + p.face * 6, h0 = p.h + 54, tx = hx(p) + (make ? 0 : pick([-9, 9, 7]) + rand(-2, 2)), td = HD + (make ? 0 : rand(-6, 6)), n = R(32 + r * .115), g = .14;
      Object.assign(ball, { st: 'shot', owner: null, x: x0, d: p.d, h: h0, vx: (tx - x0) / n, vd: (td - p.d) / n, vh: (RIM + 3 - h0) / n + g * n / 2, shot: { p, n, t: 0, make, pts: three ? 3 : 2, r, rattle: make && Math.random() < .16 ? 1 : 0, touched: {}, good } });
      NOTE(520, .08, .12, 'pulse25', 760); if (p.user && good) small('PERFECT RELEASE', '#8fffb0', 40); if (three && !p.t) hype = Math.min(100, hype + 10);
    }
    function pass(p) { const m = mate(p); if (m.st === 'fall') return; const n = Math.max(9, R(dist(p, m) / 6.2)); Object.assign(ball, { st: 'pass', owner: null, x: p.x + p.face * 14, d: p.d, h: p.h + 24, to: m, n, t: 0, h0: p.h + 24, from: p, tried: {} }); p.face = m.x > p.x ? 1 : -1; p.st = 'shove'; p.tm = 8; p.hit = true; sfx('move'); NOTE(300, .1, .14, 'noise', 900); }
    function knock(v, dir, hard) { v.st = 'fall'; v.tm = hard ? 62 : 46; v.vx = dir * (hard ? 3.6 : 2.6); v.vh = 1.6; v.h = Math.max(v.h, 1); v.dk = null; sfx('hit'); shake = Math.max(shake, 4); if (ball.owner === v) { ball.x = v.x; ball.d = v.d; ball.h = v.h + 20; loose(dir * rand(.6, 1.8), rand(-.8, .8), 2.4); } for (let i = 0; i < 5; i++) P(v.x, v.d, 30, rand(-1.5, 1.5), rand(-.4, .4), rand(.6, 2), 26, 'star', C.gold); }
    const DEMO = { spd: .98, acc: .95, stl: .008, shv: .004, blk: .4, iq: .6 };
    // every continue quietly takes the edge off the next opponent
    const diff = () => { if (demo) return DEMO; const e = Math.min(4, run && run.ease || 0), k = LV[Math.min(2, round)]; return e ? { spd: k.spd - e * .03, acc: k.acc - e * .07, stl: k.stl * (1 - e * .2), shv: k.shv * (1 - e * .2), blk: k.blk * (1 - e * .15), iq: k.iq * (1 - e * .12) } : k; };
    const LV = [{ spd: .82, acc: .68, stl: .002, shv: .001, blk: .18, iq: .2 }, { spd: .86, acc: .77, stl: .003, shv: .0016, blk: .25, iq: .35 }, { spd: .87, acc: .8, stl: .0035, shv: .0018, blk: .27, iq: .42 }];

    /* ---- brains. Every player, human or not, ends up as one of these intents */
    let buf = { b: 0, a: 0 }, got = 99; // a press made mid-animation is remembered for a moment; a press right after a steal is not a wild heave
    function human() { const h = api.held, u = men[0], has = ball.owner === u; got = has ? got + 1 : 0; for (const k of ['b', 'a']) buf[k] = api.pressed(k) ? 10 : Math.max(0, buf[k] - 1); const free = u.st === 'run' && ball.st !== 'wait' && (has || u.cool <= 0 || ball.owner === men[1]), fire = k => { if (!buf[k] || !free) return false; buf[k] = 0; return !(k === 'b' && has && got < 14 && hoopD(u) > ARC); }; return { mx: (h('right') ? 1 : 0) - (h('left') ? 1 : 0), md: (h('down') ? 1 : 0) - (h('up') ? 1 : 0), turbo: h('y') || h('x') || h('l') || h('r'), shoot: fire('b'), held: h('b'), pass: fire('a') }; }
    function think(p) {
      const I = { mx: 0, md: 0, turbo: false, shoot: false, held: false, pass: false }, a = p.ai, m = mate(p), k = p.t ? diff() : { spd: 1, stl: .009, shv: .0035, blk: .5, iq: .65 }, dir = dirOf(p);
      const to = (x, d, r = 5) => { const dx = x - p.x, dd = d - p.d, n = Math.hypot(dx, dd); if (n > r) { I.mx = dx / n; I.md = dd / n; } return n; };
      if (a.t > 0) a.t--; if (p.st === 'shoot') { I.held = p.vh > a.rel; return I; } if (p.st === 'dunk') { I.held = (p.tm & 63) < 50; return I; }
      if (ball.owner === p) {
        p.hold = (p.hold | 0) + 1; const r = hoopD(p), f = near(p), fd = dist(p, f), ahead = (f.x - p.x) * dir > 0; if (a.t <= 0) { a.t = irand(26, 60); a.lane = ahead && fd < 60 ? (f.d > HD ? irand(10, 34) : irand(50, 76)) : irand(20, 64); }
        const chill = !p.t && !demo && !p.cmd && m.st !== 'fall'; // the human's team-mate waits to be told
        if (chill && r < 170 && r > 96 && p.hold < 110) to(p.x, a.lane); else to(hx(p) - dir * 8, r < 70 ? HD : a.lane);
        I.turbo = p.turbo > 30 && (fd < 70 || r < 175) && (p.t ? p.hold > 14 : p.hold > 10); const late = shotc < 5 * SEC || clock < 3 * SEC;
        if (p.cmd === 'shoot') { p.cmd = null; I.shoot = true; I.turbo = true; a.rel = rand(-.4, .6); } else if (p.cmd === 'pass') { p.cmd = null; I.pass = true; }
        else if (canDunk(p, I.turbo && p.turbo > 5) && (r < 60 || Math.random() < .05 + k.iq * .06) && !(chill && p.hold < 70 && fd < 40)) { I.shoot = true; }
        else if (r < 205 && r > 70 && fd > 34 && Math.random() < (chill ? .004 : .02 + p.m.thr * .003)) { I.shoot = true; I.turbo = false; a.rel = rand(-1.6, 1.2) * (1.3 - k.iq); a.jumper = true; }
        else if (late && Math.random() < .12 && (r < 260 || clock < 50)) { I.shoot = true; a.rel = rand(-1, 1); }
        else if (fd < 26 && p.hold > 24 && dist(m, near(m)) > 34 && Math.random() < .02 + k.iq * .02) I.pass = true; else if (!p.t && !demo && p.hold > 130 && dist(m, near(m)) > 30 && Math.random() < .03) I.pass = true;
        return I;
      }
      if (ball.owner === m) { // get open
        if (a.t <= 0) { a.t = irand(50, 100); a.sx = pick([70, 120, 160, 172]); a.lane = m.d > HD ? irand(10, 32) : irand(52, 76); } to(hx(p) - dir * a.sx, a.lane, 8); I.turbo = p.turbo > 60 && Math.abs(hx(p) - dir * a.sx - p.x) > 90; return I;
      }
      if (ball.owner) { // defend
        const o = ball.owner, f = foes(p), mine = dist(p, o) + (p.user ? 0 : 0) < dist(m, o) + 6 - (m.st === 'fall' ? 999 : 0), v = !p.t && !demo ? (men[0].st !== 'fall' && dist(men[0], o) < 60 ? mate(o) : o) : mine ? o : mate(o), own = HX[p.t ? 1 : 0], away = Math.sign(own - v.x) || 1, gap = v === o ? 15 : 34;
        const lag = v.x + v.vx * 6; const n = to(lag + away * gap, lerp(v.d, HD, .22), 5); I.turbo = p.turbo > 25 && n > 34; if (n < 8) p.face = o.x > p.x ? 1 : -1;
        const od = dist(p, o); if (p.cool <= 0 && od < 26 && o.st === 'run') { const h = Math.random(); if (h < k.stl) I.shoot = true; else if (h < k.stl + k.shv) { I.pass = true; } }
        if (o.st === 'shoot' && od < 36 || o.st === 'dunk' && od < 44) { if (!a.react) a.react = Math.random() < k.blk ? irand(4, 11) : 99; else if (a.react < 90 && --a.react <= 0) { I.shoot = true; I.jump = true; a.react = 99; } } else a.react = 0;
        return I;
      }
      // ball is loose or in the air
      const tgt = ball.st === 'shot' ? { x: hx(ball.shot.p) - Math.sign(hx(ball.shot.p) - L / 2) * 26, d: HD + (p.i ? 14 : -14) } : ball; const mineIsClose = dist(p, ball) <= dist(m, ball) + (m.user ? -8 : 0);
      if (ball.st === 'pass') { to(ball.to.x, ball.to.d, 16); return I; }
      if (ball.only != null && ball.only !== p.t) { to(HX[p.t ? 1 : 0] - dir * -150, p.i ? 24 : 60, 10); I.turbo = p.turbo > 70; return I; }
      if (ball.only === p.t || mineIsClose || ball.st === 'shot') { if (ball.only === p.t && !mineIsClose && ball.wait < 100) to(L / 2 - dir * 40, p.i ? 22 : 62, 8); else to(tgt.x + (ball.vx || 0) * 4, tgt.d, 3); I.turbo = p.turbo > 35 && ball.st === 'loose' && k.iq > .5; if (ball.st === 'loose' && ball.only == null && ball.h > 46 && ball.h < 84 && dist(p, ball) < 22 && Math.random() < .08 + (tip ? .03 : k.iq * .08)) { I.shoot = true; I.jump = true; } }
      else to(hx(p) - dir * 160, a.lane, 10);
      return I;
    }
    function act(p, I) {
      const has = ball.owner === p, fire = burning(p), tb = I.turbo && p.turbo > 0 && (I.mx || I.md); p.tb = tb && p.st === 'run'; if (p.cool > 0) p.cool--; p.tm++;
      if (fire) p.turbo = 100; else if (p.tb) p.turbo = Math.max(0, p.turbo - .52); else p.turbo = Math.min(100, p.turbo + (I.turbo ? .1 : .34));
      if (p.h > 0 && /run|stun|steal|shove|cheer/.test(p.st)) { p.h += p.vh; p.vh -= .15; if (p.h <= 0) { p.h = 0; p.vh = 0; } }
      if (p.st === 'run') {
        let sp = (1.28 + p.m.spd * .045) * (p.tb ? 1.62 : 1) * (has ? .95 : 1) * (p.t ? diff().spd : 1); const n = Math.hypot(I.mx, I.md) || 1; p.vx = lerp(p.vx, I.mx / n * sp, p.tb ? .16 : .24); p.vd = lerp(p.vd, I.md / n * sp * .78, .26);
        if (Math.abs(I.mx) > .2) p.face = Math.sign(I.mx); const v = Math.hypot(p.vx, p.vd); p.moving = v > .3; const o = p.an | 0; p.an += p.moving ? .09 + v * .055 : .04; if (has && (o >> 1) !== ((p.an | 0) >> 1)) NOTE(105, .06, .13, 'tri', 70);
        if (p.tb && T % 4 === 0) P(p.x - p.face * 8, p.d, 3, -p.face * .4, 0, .3, 14, 'dust', '#f0dcb8', 2); if (p.tb && !fire && p.user && T % 26 === 0) NOTE(3000, .05, .04, 'noise', 5000);
        if (has) {
          if (I.shoot) { if (!(p.ai.jumper && !p.user) && canDunk(p, I.turbo && p.turbo > 3)) startDunk(p, I.turbo); else { p.st = 'shoot'; p.tm = 0; p.vh = 3.1; p.vx *= .5; p.vd *= .4; p.shotBall = false; p.face = dirOf(p); sfx('jump'); } p.ai.jumper = false; } else if (I.pass) pass(p);
        } else if (p.t === 0 && p.user && ball.owner === mate(p) && !(I.turbo && dist(p, near(p)) < 32)) { if (I.pass) { ball.owner.cmd = 'pass'; small('CALLING FOR IT!'); sfx('blip'); } if (I.shoot) { ball.owner.cmd = 'shoot'; small('SHOOT IT!'); sfx('blip'); } }
        else if (I.pass && p.cool <= 0) { p.st = 'shove'; p.tm = 0; p.hit = false; p.cool = p.user ? 18 : 34; p.turbo = Math.max(0, p.turbo - 8); const v = near(p); if (dist(p, v) < 40) p.face = v.x > p.x ? 1 : -1; NOTE(500, .1, .12, 'noise', 1600); }
        else if (I.shoot && p.cool <= 0) { const o = ball.owner; if (o && o.t !== p.t && o.st === 'run' && dist(p, o) < 34 && !I.jump) { p.st = 'steal'; p.tm = 0; p.hit = false; p.cool = p.t && !demo ? 56 : p.user ? 18 : 24; p.face = o.x > p.x ? 1 : -1; NOTE(800, .07, .1, 'noise', 2400); } else { p.st = 'block'; p.tm = 0; p.vh = 3.3 + (I.turbo ? .35 : 0) + p.m.def * .015; p.vx *= .8; p.cool = 12; sfx('jump'); } }
      } else if (p.st === 'shoot') { p.h += p.vh; p.vh -= .15; if (has && p.tm > 4 && (!I.held || p.vh < -1.5)) release(p); if (p.h <= 0 && p.tm > 3) { if (ball.owner === p) release(p); p.h = 0; p.vh = 0; p.st = 'run'; } }
      else if (p.st === 'block') { p.h += p.vh; p.vh -= .15; p.vx *= .985; if (p.h <= 0) { p.h = 0; p.vh = 0; p.st = 'run'; } }
      else if (p.st === 'shove') { p.vx = lerp(p.vx, p.hit ? 0 : p.face * 2.2, .3); p.vd *= .8; if (!p.hit && p.tm < 11) for (const f of foes(p)) if (f.st !== 'fall' && f.h < 16 && Math.abs(f.d - p.d) < 17 && (f.x - p.x) * p.face > -4 && Math.abs(f.x - p.x) < 31) { p.hit = true; box.shv[p.t]++; const keep = ball.owner === f && Math.random() < (p.t ? .45 : .28); if (keep) { f.vx = p.face * 2.6; f.st = 'stun'; f.tm = 0; sfx('hit'); small('HELD ON TO IT!'); } else { knock(f, p.face, true); if (!p.t) hype = Math.min(100, hype + 8); if (Math.random() < .4) small(pick(['FORCE PUSHED!', 'NO CODE OF CONDUCT!', 'THE REF SAW NOTHING', 'LGTM!']), '#ffb0a0'); } break; } if (p.tm > 17) p.st = 'run'; }
      else if (p.st === 'steal') { p.vx *= .85; p.vd *= .85; const o = ball.owner; if (!p.hit && p.tm === 6 && o && o.t !== p.t && o.st === 'run' && dist(p, o) < 32) { p.hit = true; let c = .46 + (p.m.def - o.m.spd) * .02; if (p.t && !demo) c = .38; if (burning(o)) c *= .5; if (o.tb) c *= .75; if (Math.random() < c) { box.stl[p.t]++; o.st = 'stun'; o.tm = 0; give(p); p.st = 'run'; sfx('coin'); say(pick(p.t ? ['PICKPOCKETED!', 'CACHE MISS!'] : ['STOLEN! IT WAS OPEN SOURCE!', 'YOINK! CHERRY-PICKED!', 'PROMPT INTERCEPTION!']), p.t ? '#ff9f9f' : '#8fffb0', 60); hype = Math.min(100, hype + 12); } else NOTE(200, .06, .12); } if (p.tm > 16) p.st = 'run'; }
      else if (p.st === 'stun') { p.vx *= .9; p.vd *= .9; if (p.tm > 20) p.st = 'run'; }
      else if (p.st === 'fall') { if (p.h > 0) { p.h = Math.max(0, p.h + p.vh); p.vh -= .15; } p.vx *= .94; p.vd *= .9; if (--p.dn <= 0 || p.dn == null) p.dn = 0; p.fall = (p.fall | 0) + 1; if (p.fall > (p.user ? 40 : 54)) { p.st = 'run'; p.fall = 0; p.h = 0; } }
      else if (p.st === 'cheer') { p.vx *= .8; p.vd *= .8; }
      else if (p.st === 'dunk') dunkStep(p, I);
      if (p.st !== 'fall') p.fall = 0;
      if (p.st !== 'dunk') { p.x = cl(p.x + p.vx, 6, L - 6); p.d = cl(p.d + p.vd, 3, D - 3); }
      if (fire && T % 3 === 0) P(p.x + rand(-9, 9), p.d + .5, p.h + rand(6, 34), rand(-.3, .3) - p.vx * .2, 0, rand(.5, 1.3), 18, 'flame', 0, 5);
    }
    function dunkStep(p, I) {
      const k = p.dk, u = Math.min(1, p.tm / k.T), dir = dirOf(p), ex = hx(p) - dir * 15, ox = p.x;
      if (!k.done) {
        p.x = lerp(k.x0, ex, u); p.d = lerp(k.d0, HD + 1, u); p.h = 4 * k.apex * u * (1 - u) + 36 * u; p.vx = p.x - ox; if (k.far || burning(p)) { P(p.x - dir * 6, p.d - 1, p.h + 16, -dir * .4, 0, rand(-.2, .5), 20, 'flame', 0, 7); }
        for (const f of foes(p)) if (f.st === 'block' && !k.blockRoll[f.i] && Math.abs(f.x + f.face * 6 - p.x) < 24 && Math.abs(f.d - p.d) < 18 && f.h > 10 && Math.abs(f.h - p.h) < 40) { k.blockRoll[f.i] = 1; const c = (f.user ? .5 : f.t ? diff().blk * .42 : .22) + (f.m.def - p.m.dnk) * .02 - (burning(p) ? .15 : 0); if (Math.random() < c) { ball.x = p.x; ball.d = p.d; ball.h = p.h + 50; knock(p, -dir, false); loose(-dir * rand(1.5, 2.6), rand(-.7, .7), 1.5); rejected(f); return; } }
        if (p.tm >= k.T) slam(p);
      } else { k.hang++; p.x = ex; p.h = 24 + Math.sin(k.hang * .3) * 1.5; p.vx = 0; if (k.hang > 14 && (!I.held || k.hang > 46)) { p.st = 'block'; p.tm = 9; p.vh = -.5; p.h = 24; p.dk = null; p.vx = -dir * .6; } }
    }
    function rejected(p) { box.blk[p.t]++; stop = 5; shake = 7; sfx('hit'); hype = Math.min(100, hype + 25); say(pick(p.t ? ['REJECTED! CHANGES REQUESTED!', 'BLOCKED BY CORS!', 'ACCESS DENIED!'] : ['REJECTED! CHANGES REQUESTED!', 'GET THAT OUT OF MY REPO!', 'BLOCKED BY CORS!', '403! FORBIDDEN!']), p.t ? '#ff9f9f' : '#8fffb0', 80); }

    /* ---- the ball */
    function handAt(p) { // where the ball sits while held
      const f = p.face; if (p.st === 'shoot') return [p.x + f * 4, p.h + 58]; if (p.st === 'dunk') { const k = p.dk, hd = k.ty === 'windmill' ? hand('wind', windF(p))[0] : hand('dunk', 0)[0]; return [p.x + f * hd[0], p.h - hd[1] + 5]; }
      if (p.st === 'run' && p.moving !== undefined) { const ph = (p.an / 2) % 1; return [p.x + f * 20, 7 + Math.abs(Math.cos(ph * Math.PI)) * 14]; } return [p.x + f * 16, p.h + 20];
    }
    const windF = p => cl(R(p.tm / p.dk.T * 8), 0, 8) & 7;
    function moveBall() {
      const b = ball; b.spin += .15 + Math.abs(b.vx || 0) * .05; if (b.free > 0) b.free--;
      if (b.st === 'held') { const p = b.owner, [x, h] = handAt(p); b.x = x; b.d = p.d + .6; b.h = h; b.vx = p.vx; if (burning(p) && T % 2) P(b.x, b.d, b.h, rand(-.3, .3), 0, rand(.3, .9), 14, 'flame', 0, 4); return; }
      if (b.st === 'wait') { if (++dead > 46) { b.st = 'loose'; b.vh = 3.55; b.vx = b.vd = 0; b.free = 26; dead = 0; NOTE(1900, .18, .16, 'square', 2100); } return; }
      if (b.st === 'pass') {
        b.t++; const u = b.t / b.n, m = b.to; b.x = lerp(b.x, m.x + m.face * 8, 1 / Math.max(1, b.n - b.t + 1)); b.d = lerp(b.d, m.d, 1 / Math.max(1, b.n - b.t + 1)); b.h = lerp(b.h0, m.h + 22, u) + Math.sin(u * Math.PI) * 7;
        for (const f of foes(b.from)) if (!b.tried[f.i] && f.st !== 'fall' && b.t > 4 && dist(f, b) < 13 && b.h > f.h && b.h < f.h + 50) { b.tried[f.i] = 1; if (Math.random() < (f.user ? .7 : f.t ? .18 + diff().iq * .2 : .4)) { box.stl[f.t]++; give(f); sfx('coin'); say(pick(['MAN IN THE MIDDLE!', 'PACKET INTERCEPTED!']), f.t ? '#ff9f9f' : '#8fffb0', 60); return; } }
        if (b.t >= b.n) { if (m.st === 'fall') loose(rand(-1, 1), rand(-1, 1), 1); else give(m); } return;
      }
      if (b.st === 'net') { b.h += b.vh; b.vh = Math.max(-3.4, b.vh - .06); b.x = lerp(b.x, HX[b.x > L / 2 ? 1 : 0], .2); if (b.h < 8) { const o = b.only; loose((b.x > L / 2 ? -1 : 1) * .3, .3, 1.4, o); b.free = 6; NOTE(105, .08, .16, 'tri', 70); } return; }
      if (b.st === 'shot') {
        const s = b.shot; s.t++; b.x += b.vx; b.d += b.vd; b.h += b.vh; b.vh -= .14; if (burning(s.p)) P(b.x, b.d, b.h, 0, 0, .3, 18, 'flame', 0, 6);
        for (const f of foes(s.p)) if (f.st === 'block' && !s.touched[f.i] && Math.abs(b.x - f.x) < 17 && Math.abs(b.d - f.d) < 17 && b.h < f.h + 66 && b.h > f.h + 22) {
          s.touched[f.i] = 1; if (b.vh < 0 && b.h > RIM - 4 && s.t > s.n * .55) { say('GOALTENDING! PREMATURE GARBAGE COLLECTION!', '#ff9f9f', 100); small('BASKET COUNTS'); b.st = 'net'; b.x = hx(s.p); b.d = HD; b.h = RIM; b.vh = -1; hoops[s.p.t ? 0 : 1].net = 14; count2(s.p, s.pts); return; }
          if (b.vh > 0 && Math.random() < (f.user ? .85 : .6)) { loose(-Math.sign(b.vx || 1) * rand(1, 2.4), rand(-.8, .8), 1.4); s.p.streak = s.p.fire ? s.p.streak : 0; rejected(f); return; }
        }
        if (s.t >= s.n) {
          const H = hoops[s.p.t ? 0 : 1];
          if (s.make && s.rattle) { s.rattle = 0; b.vh = 1.55; b.vx = b.vd = 0; b.x = hx(s.p) + 4; s.n = s.t + 22; H.bend = 6; NOTE(420, .12, .2, 'square', 380); small('ON THE RIM...', '#fff', 26); return; }
          if (s.make) { b.st = 'net'; b.x = hx(s.p); b.d = HD; b.vh = -1.5; H.net = 20; NOTE(3500, .2, .22, 'noise', 900); if (!s.p.t) sfx('coin'); const user = s.p.t === 0;
            if (s.pts === 3) say(pick(s.r > 230 ? ['FROM ANOTHER TIME ZONE!', 'FROM THE EDGE NETWORK!'] : ['THREE POINTS! NPM INSTALL!', 'FROM WAY DOWNSTREAM!', 'THREE! ZERO-SHOT!', 'TRIPLE BACKTICKS!']), user ? C.gold : '#c8d8ff', 80); else if (Math.random() < .7) say(pick(['COMPILES FIRST TRY!', "YOU'RE ABSOLUTELY RIGHT!", 'NOTHING BUT .NET!', 'ALL TESTS PASSED!', 'ONE IN THE BUCKET! (S3)']), user ? '#fff' : '#c8d8ff', 64); count2(s.p, s.pts); }
          else { box.fga[s.p.t]++; if (!burning(s.p)) s.p.streak = 0; else if (s.p.fire && Math.random() < .5) { s.p.fire = false; s.p.streak = 0; } H.bend = 9; H.net = 4; NOTE(330, .16, .26, 'square', 250); NOTE(90, .1, .2); if (clock > 0) shotc = 24 * SEC; loose(-Math.sign(hx(s.p) - L / 2) * rand(.5, 2.1), rand(-1.1, 1.1), rand(1.7, 2.7)); b.free = 4; if (Math.random() < .35) small(pick(['HALLUCINATED THAT ONE', 'OFF BY ONE ERROR', 'CLANG! 500!', 'WRONG ANSWER, CONFIDENTLY']), '#ffd0c0'); }
        } return;
      }
      // loose
      b.x += b.vx; b.d += b.vd; b.h += b.vh; b.vh -= .14; if (b.h < 7) { b.h = 7; if (b.vh < -.6) NOTE(105, .07, Math.min(.2, -b.vh * .05), 'tri', 70); b.vh = b.vh < -.6 ? -b.vh * .68 : 0; b.vx *= .82; b.vd *= .82; } if (b.x < 8 || b.x > L - 8) { b.vx *= -.7; b.x = cl(b.x, 8, L - 8); } if (b.d < 3 || b.d > D - 3) { b.vd *= -.7; b.d = cl(b.d, 3, D - 3); }
      if (b.free > 0) return; b.wait = (b.wait | 0) + 1; if (b.wait > 300) b.only = null; let bp = null, bd = 17;
      for (const p of men) { if (b.only != null && b.only !== p.t || !(p.st === 'run' || p.st === 'block' || p.st === 'steal')) continue; const n = dist(p, b) - (p.user ? 4 : 0); if (n < bd && b.h > p.h - 4 && b.h < p.h + (p.st === 'block' ? 62 : 44)) { bd = n; bp = p; } }
      if (bp) { const reb = bp.st === 'block' && !tip; give(bp); sfx('blip'); if (reb) small('REBOUND ' + bp.m.n + '!', bp.t ? '#c8d8ff' : '#fff', 45); }
    }

    /* ---- one tick of basketball */
    function playTick() {
      if (stop > 0) { stop--; return; } if (party > 0) party--;
      men.forEach(p => { const I = p.user && !demo ? human() : think(p); act(p, ball.st === 'wait' ? { mx: 0, md: 0 } : I); });
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) { const a = men[i], b = men[j]; if (a.h > 10 || b.h > 10 || a.st === 'fall' || b.st === 'fall') continue; const n = dist(a, b); if (n < 19 && n > .01) { const k = (19 - n) / n * .25; a.x -= (b.x - a.x) * k; a.d -= (b.d - a.d) * k; b.x += (b.x - a.x) * k; b.d += (b.d - a.d) * k; } }
      moveBall(); hoops.forEach(H => { if (H.net > 0) H.net--; if (H.bend > 0) H.bend--; if (H.broken > 0 && --H.broken === 0) { small('NEW BACKBOARD: RMA APPROVED', '#9fe8ff'); sfx('powerup'); } });
      if (ball.st !== 'wait' && ball.st !== 'net' && !(ball.only != null)) {
        if (clock > 0) { clock--; if (clock <= 5 * SEC && clock % SEC === 0 && clock) NOTE(880, .06, .16, 'square'); if (clock === 0) { buzzed = true; NOTE(160, .8, .3, 'saw'); } }
        if (ball.st === 'held' && ball.owner.st !== 'shoot' && ball.owner.st !== 'dunk') { shotc--; if (shotc < 5 * SEC && shotc % SEC === 0 && ball.owner.t === 0) NOTE(1200, .05, .12, 'square'); if (shotc <= 0) { const o = ball.owner; NOTE(160, .5, .26, 'saw'); say('SHOT CLOCK! REQUEST TIMED OUT!', '#ff9f9f'); loose(0, 0, 1, 1 - o.t); ball.reset = true; } } else if (ball.st === 'loose' || ball.st === 'pass') { /* shot clock keeps its breath */ }
      }
      if (clock <= 0) { const live = ball.st === 'shot' || men.some(p => (p.st === 'dunk' && !p.dk.done) || p.st === 'shoot' && ball.owner === p) || ball.st === 'net' && ball.h > 20; if (!live && !next) { dead++; if (dead > 40) endQuarter(); } }
    }
    function endQuarter() {
      dead = 0; const lead = score[0] - score[1]; ball.st = 'dead'; ball.owner = null;
      if (demo) { go('title'); api.music(S_TITLE); return; }
      if ((q >= 4 && lead !== 0) || (q === 3 && Math.abs(lead) >= 20)) { over = true; men.forEach(p => { p.st = p.t === (lead > 0 ? 0 : 1) ? 'cheer' : 'run'; p.h = 0; p.vx = p.vd = 0; p.moving = false; }); bestNew = api.score(score[0]) && score[0] > 0; api.music(null); say(q === 3 ? 'MERCY RULE! PR MERGED EARLY!' : lead > 0 ? 'FINAL BUZZER!\nYOU WIN!' : 'FINAL BUZZER!\nROLLED BACK!', lead > 0 ? C.gold : '#ff9f9f', 160); sfx(lead > 0 ? 'win' : 'lose'); go('final'); return; }
      q++; if (q === 3) { go('half'); api.music(S_HALF); } else { go('break'); api.sfx('select'); }
    }
    function common() { // camera, particles, captions
      const u = men[0], lead = ball.owner ? ball.owner.face * 26 : 0, tx = cl(ball.x * .64 + u.x * .36 + lead * .8, 116, L - 116); cam += (tx - cam) * .085; const top = Math.max(ball.h, ...men.map(p => p.st === 'dunk' ? p.h + 44 : 0)); camY += (cl((top - 86) * .7, 0, 42) - camY) * .14;
      if (shake > 0) shake -= .7; if (flash > 0) flash--; hype = Math.max(12, hype - .12); refX += ((ball.x < L / 2 ? ball.x + 104 : ball.x - 104) - refX) * .025;
      for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx; p.d += p.vd; p.h += p.vh; if (/shard|spark|star|conf/.test(p.k)) { p.vh -= p.k === 'conf' ? .012 : .1; if (p.h < 0) { p.h = 0; p.vh *= -.4; p.vx *= .6; } } if (--p.n <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); } }
      if (cap && --cap.n <= 0) cap = null; if (sub && --sub.n <= 0) sub = null; if (next && --next.n <= 0) { say(next.t, next.c, 100); next = null; }
    }

    /* ---- flow */
    const OPPS = t => { const last = t === 4 ? 5 : 4, o = [0, 1, 2, 3, 4, 5].filter(i => i !== t && i !== last); return [o[irand(0, 1)], o[irand(2, 3)], last]; }; // three different teams
    function startRun(r) { run = r; myT = r.team; round = r.round; foeT = r.opps[round]; go('versus'); api.music(S_TITLE); sfx('powerup'); }
    function begin() { newGame(run.opps[round]); api.music(S_PLAY, { vol: .8 }); go('play'); demo = false; }
    function startDemo() { demo = true; round = 2; myT = irand(0, 5); newGame((myT + irand(1, 5)) % 6); q = 4; clock = 26 * SEC * 2; go('play'); api.music(S_PLAY, { vol: .5 }); }
    const kid = () => { const s = initials.join(''); return ['DUK', 'WIZ', '404', 'OPU'].includes(s) ? s : ''; };
    const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    function champ() { go('champ'); wins = api.save.get('rings', 0) + 1; api.save.set('rings', wins); api.save.set('run', null); api.complete(); api.music(S_CHAMP); sfx('win'); api.say('World champions! Of the bedroom!'); parts = []; }

    function update() {
      T++;
      const ok = api.pressed('b') || api.pressed('start');
      if (st === 'title') {
        const n = saved() ? 2 : 1; if (T === 1) { api.music(S_TITLE); menu = saved() ? 1 : 0; } if (n > 1 && (api.pressed('up') || api.pressed('down'))) { menu = 1 - menu; sfx('move'); }
        if (api.pressed('select')) { disk++; sfx('coin'); } if (ok && T > 6) { sfx('select'); if (menu && saved()) { initials = (saved().ini || 'CLD').split(''); startRun(saved()); } else { sel = 0; go('team'); } } if (T > 900) startDemo(); return;
      }
      if (st === 'team') { const o = sel; if (api.repeat('left')) sel = sel % 3 ? sel - 1 : sel + 2; if (api.repeat('right')) sel = sel % 3 < 2 ? sel + 1 : sel - 2; if (api.pressed('up') || api.pressed('down')) sel = (sel + 3) % 6; if (o !== sel) sfx('move'); if (api.pressed('a')) { sfx('back'); go('title'); } else if (ok) { sfx('select'); ic = 0; go('ini'); } return; }
      if (st === 'ini') {
        const v = (api.repeat('down', 14, 4) ? 1 : 0) - (api.repeat('up', 14, 4) ? 1 : 0); if (v) { initials[ic] = ALPHA[(ALPHA.indexOf(initials[ic]) + v + 36) % 36]; sfx('blip'); } if (api.pressed('left')) { ic = Math.max(0, ic - 1); sfx('move'); } if (api.pressed('right')) { ic = Math.min(2, ic + 1); sfx('move'); }
        if (api.pressed('a')) { if (ic) ic--; else go('team'); sfx('back'); } else if (api.pressed('start') || api.pressed('b') && ic === 2) { const s = initials.join(''); if (kid() || s === 'BIG') { sfx('secret'); if (s === 'BIG') big = true; api.toast('Secret initials: ' + s); } else sfx('select'); startRun({ team: sel, opps: OPPS(sel), round: 0, ini: s }); api.save.set('run', run); } else if (api.pressed('b')) { ic++; sfx('blip'); } return;
      }
      if (st === 'versus') { if (T === 40) { NOTE(80, .5, .4, 'square', 40); shake = 8; } if (shake > 0) shake -= .7; if (T > 60 && ok || T > 420) begin(); return; }
      if (st === 'play') { if (demo && api.input.any()) { demo = false; go('title'); api.music(S_TITLE); return; } playTick(); if (st === 'play') common(); return; }
      if (st === 'break') { common(); if (T > 100 || T > 30 && ok) { tipoff(); go('play'); } return; }
      if (st === 'half') { common(); if (T > 1500 || T > 40 && ok) { api.music(S_PLAY, { vol: .8 }); tipoff(); go('play'); } return; }
      if (st === 'final') {
        common(); men.forEach(p => { p.an += .12; }); if (score[0] > score[1] && T % 3 === 0) P(cam + rand(-130, 130), rand(0, D), 120, rand(-.3, .3), 0, -.6, 160, 'conf', pick([C.gold, C.clay, '#4ad0ff', '#ff5fa2', '#8fffb0']), 2);
        if (T > 400 || T > 70 && ok) { if (score[0] > score[1]) { round++; run.round = round; run.ease = 0; if (round >= 3) champ(); else { api.save.set('run', run); foeT = run.opps[round]; startRun(run); } } else { count = 9; go('cont'); api.music(null); } } return;
      }
      if (st === 'cont') { if (T % 62 === 0) { count--; NOTE(300 - (9 - count) * 14, .2, .2, 'square'); } if (T > 20 && ok) { sfx('coin'); run.ease = (run.ease | 0) + 1; api.save.set('run', run); startRun(run); return; } if (api.pressed('a') || count < 0) { sfx('lose'); go('title'); } return; }
      if (st === 'champ') { if (T % 40 === 1) { const x = rand(30, 226), y = rand(20, 80), c = pick([C.gold, '#ff5fa2', '#4ad0ff', '#8fffb0']); NOTE(400, .3, .16, 'noise', 100); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; P(x, 0, y, Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5, 40, 'fw', c, 2); } } for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx; p.h += p.vh; p.vh += .02; if (--p.n <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); } } if (T > 200 && ok || T > 3000) { go('title'); } }
    }

    /* ================================================================ drawing */
    const S = d => .88 + d * .0024, sx = (x, d) => 128 + (x - cam) * S(d), sy = (d, h) => Y0 + d - h + camY;
    function drawArena(g) {
      const c = arena, fr = hype > 70 ? (T >> 2) & 1 : hype > 35 ? (T >> 3) & 1 : (T >> 5) & 1, cx = R(cl(310 - (cam - L / 2) * .72 - 128 - 2 * (310 - 128) + 182, -364, 0)); G.rect(g, 0, 0, 256, 40, '#07060f'); g.drawImage(c.crowd[fr], R(-182 - (cam - L / 2) * .72), R(-20 + camY));
      if (hype > 40) for (let i = 0; i < 3; i++) { const h = Math.abs(Math.sin((T >> 2) * 12.9 + i * 78.2) * 43758.5) % 1, k = Math.abs(Math.sin((T >> 2) * 3.7 + i * 11.1) * 9631.7) % 1; if (h * 100 < hype) { const x = R(k * 256), y = R(34 + h * 60 + camY); G.rect(g, x - 2, y, 5, 1, '#fff'); G.rect(g, x, y - 2, 1, 5, '#fff'); } }
      g.drawImage(c.ads, R(-192 - (cam - L / 2) * S(-10)), R(Y0 - 25 + camY));
      const y1 = R(Y0 - 10 + camY); for (let y = y1; y < 224; y++) { const d = y - Y0 - camY, s = S(d), w = 256 / s; g.drawImage(c.floor, cam - w / 2 + 60, cl(R(d + 10), 0, 111), w, 1, 0, y, 256, 1); }
      // scorer's table and a modem that is definitely still dialling
      const tx = sx(L / 2, -6), ty = sy(-6, 0); G.rect(g, tx - 34, ty - 14, 68, 14, INK); G.rect(g, tx - 33, ty - 13, 66, 12, '#4a3a6a'); G.rect(g, tx - 33, ty - 13, 66, 2, '#8a78b0'); G.text(g, 'SS16 SPORTS', tx, ty - 8, { small: true, align: 'center', color: C.gold }); G.clawd(g, tx - 20, ty - 13, { hat: 'phones', frame: T >> 4 }); G.clawd(g, tx + 18, ty - 13, { hat: 'phones', eyes: 'happy', color: HUES[1], frame: (T >> 4) + 1 });
    }
    function hoop(g, s, front) {
      const H = hoops[s], dir = s ? -1 : 1, bx = HX[s] - dir * 15, bend = H.bend ? Math.sin(H.bend * 1.1) * H.bend * .22 : 0, b0 = [sx(bx, HD - 17) + dir * 4, sy(HD - 17, 0)], b1 = [sx(bx, HD + 17) - dir * 4, sy(HD + 17, 0)], rx = sx(HX[s], HD), ry = sy(HD, RIM) + bend;
      if (!front) {
        const px = sx(bx - dir * 26, HD), py = sy(HD, 0); G.rect(g, px - 13, py - 9, 26, 10, INK); G.rect(g, px - 12, py - 8, 24, 8, TEAMS[arena.home].dark); G.rect(g, px - 12, py - 8, 24, 2, TEAMS[arena.home].trim); G.rect(g, px - 4, py - 94, 8, 87, INK); G.rect(g, px - 3, py - 93, 6, 85, '#4a5068'); G.rect(g, px - 3, py - 93, 2, 85, '#8a92b0');
        const mx = (b0[0] + b1[0]) / 2; G.line(g, px, py - 92, mx, py - 88, INK, 5); G.line(g, px, py - 91, mx, py - 87, '#6a7290', 3); G.line(g, px, py - 70, mx, py - 82, '#4a5068', 2);
        if (!H.broken) { const x0 = b0[0], x1 = b1[0], n = Math.abs(x1 - x0); // glass, seen at an angle
          g.fillStyle = INK; g.beginPath(); g.moveTo(x0 - 1, b0[1] - 108); g.lineTo(x1 + 1, b1[1] - 108); g.lineTo(x1 + 1, b1[1] - 70); g.lineTo(x0 - 1, b0[1] - 70); g.fill(); g.fillStyle = '#bfe4f8'; g.globalAlpha = .86; g.beginPath(); g.moveTo(x0, b0[1] - 106); g.lineTo(x1, b1[1] - 106); g.lineTo(x1, b1[1] - 72); g.lineTo(x0, b0[1] - 72); g.fill(); g.globalAlpha = 1;
          G.line(g, x0, b0[1] - 107, x1, b1[1] - 107, '#fff', 2); G.line(g, x0, b0[1] - 73, x1, b1[1] - 73, '#fff', 2); const q = (k, h) => [lerp(x0, x1, k), lerp(b0[1], b1[1], k) - h]; const [ax, ay] = q(.3, 94), [bx2, by] = q(.7, 94), [cx, cy] = q(.7, 80), [dx, dy] = q(.3, 80); G.line(g, ax, ay, bx2, by, '#e0342f', 1); G.line(g, bx2, by, cx, cy, '#e0342f', 1); G.line(g, cx, cy, dx, dy, '#e0342f', 1); G.line(g, dx, dy, ax, ay, '#e0342f', 1); }
        G.line(g, (b0[0] + b1[0]) / 2, ry, rx - dir * 9, ry, '#c8400a', 3);
        for (let i = -9; i <= 9; i++) { const y = Math.sqrt(1 - i * i / 90) * 4; G.rect(g, rx + i, ry - y, 1, 2, '#b8380a'); }
      } else {
        const n = H.net, sw = n ? Math.sin(n * .6) * n * .16 : 0, len = 17 + (n ? Math.sin(n * .5) * 3 : 0); g.fillStyle = '#fff';
        for (let i = 0; i <= 6; i++) for (const k of [1, -1]) { const a = -9 + i * 3, b = a * .55 + k * 3 * .9; for (let j = 0; j < len; j++) { const u = j / len; if ((j + i) % 5 === 4) continue; g.globalAlpha = .95 - u * .15; g.fillRect(R(rx + lerp(a, cl(b, -6, 6), u) + sw * u * u), R(ry + 3 + j - Math.abs(a) * .2), 1, 1); } } g.globalAlpha = 1;
        for (let i = -9; i <= 9; i++) { const y = Math.sqrt(1 - i * i / 90) * 4; G.rect(g, rx + i, ry + y, 1, 2, '#ff6a1a'); if (i % 3 === 0) G.rect(g, rx + i, ry + y, 1, 1, '#ffb060'); }
      }
    }
    function poseOf(p) {
      const has = ball.owner === p, i = p.an | 0; if (p.st === 'shoot') return [p.shotBall ? 'follow' : 'up', 0]; if (p.st === 'block') return ['up', 0]; if (p.st === 'shove') return ['shove', 0]; if (p.st === 'steal') return ['steal', 0]; if (p.st === 'fall' || p.st === 'stun') return ['fall', 0]; if (p.st === 'cheer') return ['cheer', i & 1];
      if (p.st === 'dunk') return p.dk.done ? [p.dk.hang < 5 ? 'slam' : 'hang', 0] : p.dk.ty === 'windmill' ? ['wind', windF(p)] : ['dunk', 0];
      if (has) return ['drib', p.moving ? i & 3 : (p.an / 1 | 0) & 1]; if (p.moving) return ['run', i & 3]; return [ball.owner && ball.owner.t !== p.t ? 'def' : 'stand', i & 1];
    }
    function drawPlayer(g, p) {
      const [pose, fr] = poseOf(p), x = sx(p.x, p.d), y = sy(p.d, p.h); let rot = 0, face = p.face;
      if (p.st === 'fall') rot = -p.face * cl(p.fall / 8, 0, 1) * 1.45 * (p.fall > (p.user ? 32 : 46) ? .4 : 1); else if (p.st === 'dunk' && !p.dk.done) { const u = p.tm / p.dk.T; if (p.dk.ty === 'flip') rot = -p.face * u * TAU; else if (p.dk.ty === 'spin') face = (u * 6 | 0) % 2 ? -p.face : p.face; else rot = p.face * .25 * Math.sin(u * Math.PI); } else if (p.tb) rot = p.face * .1;
      drawMan(g, x, y + (p.st === 'fall' && p.h < 2 ? 6 : 0), { team: p.team, i: p.i, pose, fr, face, rot, big: big || kid() === 'BIG', kid: p.user && !demo ? kid() : '' });
      if (p.st === 'fall' && p.h < 2) for (let i = 0; i < 3; i++) { const a = T * .15 + i * 2.1; G.rect(g, x - p.face * 18 + Math.cos(a) * 12, y - 22 + Math.sin(a) * 4, 2, 2, C.gold); }
    }
    function drawBall(g, x, y) { g.drawImage(ballCells[(ball.spin * 2 | 0) & 7], R(x - 7), R(y - 7)); }
    function drawParts(g, back) { for (const p of parts) { if ((p.k === 'flame' || p.k === 'dust' || p.d < 0) !== back) continue; const x = sx(p.x, p.d), y = sy(p.d, p.h), u = p.n / p.life; if (p.k === 'flame') { const r = p.s * u; G.disc(g, x, y, r, u > .66 ? '#ffe04a' : u > .33 ? '#ff7a18' : '#b81e0a'); } else if (p.k === 'dust') { g.globalAlpha = u * .7; G.disc(g, x, y, p.s * (1.4 - u * .5), p.c); g.globalAlpha = 1; } else if (p.k === 'star') { G.rect(g, x - 1, y, 3, 1, p.c); G.rect(g, x, y - 1, 1, 3, p.c); } else G.rect(g, x, y, p.s, p.k === 'conf' ? 1 + ((p.n >> 3) & 1) * 2 : p.s, p.c); } }
    function shadow(g, x, d, w) { const X = sx(x, d), Y = sy(d, 0); g.globalAlpha = .34; for (let i = -3; i <= 3; i++) { const q = w * Math.sqrt(1 - i * i / 12); G.rect(g, X - q, Y + i, q * 2, 1, '#28100a'); } g.globalAlpha = 1; }
    function drawGame(g) {
      g.save(); if (shake > 0) g.translate(R(rand(-1, 1) * shake * .5), R(rand(-1, 1) * shake * .5));
      drawArena(g); const rf = manCell({ ref: true, i: 0, pose: ball.shot && ball.shot.pts === 3 || cap && /THREE|NPM|TRIPLE/.test(cap.t) ? 'ref3' : 'stand', fr: (T >> 4) & 1 }); g.drawImage(rf, R(sx(refX, -4)) - FX, R(sy(-4, 0)) - FY);
      men.forEach(p => shadow(g, p.x, p.d, Math.max(7, 15 - p.h * .06))); if (ball.st !== 'dead') shadow(g, ball.x, ball.d, Math.max(2, 6 - ball.h * .025));
      const u = men[0]; if (!demo && u.st !== 'fall') { const X = sx(u.x, u.d), Y = sy(u.d, 0), c = burning(u) ? '#ff7a18' : '#fff25a'; for (let a = 0; a < 26; a++) { const q = a / 26 * TAU + T * .05; if (a % 4 < 3) G.rect(g, X + Math.cos(q) * 17, Y + Math.sin(q) * 5, 2, 1, c); } }
      drawParts(g, true); const list = [...men].sort((a, b) => a.d - b.d); let done = false, bd = false; const bDraw = () => { if (bd || ball.st === 'dead') return; bd = true; const X = sx(ball.x, ball.d), Y = sy(ball.d, ball.h), p = ball.owner || ball.shot && ball.shot.p; if (p && burning(p)) flame(g, X, Y, 9, T); drawBall(g, X, Y); }, H = () => { if (done) return; done = true; hoop(g, 0, false); hoop(g, 1, false); if (ball.st === 'net' || ball.st === 'shot' && ball.vh < 0 && Math.abs(ball.x - HX[ball.x > L / 2 ? 1 : 0]) < 14 && ball.h < RIM + 5) bDraw(); hoop(g, 0, true); hoop(g, 1, true); };
      for (const p of list) { if (p.d >= HD) H(); if (!ball.owner && ball.d <= p.d && ball.st !== 'net') { if (ball.d >= HD) H(); if (!(ball.st === 'shot' && Math.abs(ball.d - HD) < 8)) bDraw(); } const back = ball.owner === p && p.st === 'dunk' && p.dk.ty !== 'spin'; if (back) bDraw(); drawPlayer(g, p); if (ball.owner === p) bDraw(); } H(); bDraw(); drawParts(g, false);
      if (!demo) { const X = cl(sx(u.x, u.d), 10, 246), Y = Math.max(34, sy(u.d, u.h) - (big ? 66 : 54) - ((T >> 4) & 1)), off = Math.abs(sx(u.x, u.d) - X) > 4; G.text(g, initials.join(''), X, Y - 6, { small: true, align: 'center', color: '#fff25a', outline: '#000' }); G.rect(g, X - 3, Y, 7, 2, '#000'); G.rect(g, X - 2, Y, 5, 1, '#fff25a'); G.rect(g, X - 1, Y + 1, 3, 1, '#fff25a'); G.rect(g, X, Y + 2, 1, 1, '#fff25a'); if (off) G.text(g, X < 128 ? '<' : '>', X, 120, { color: '#fff25a', outline: '#000', scale: 2, align: 'center' }); }
      g.restore(); if (flash > 0) { g.globalAlpha = .5; G.rect(g, 0, 0, 256, 224, '#fff'); g.globalAlpha = 1; }
      hud(g); captions(g);
    }
    const time = () => { const s = Math.ceil(clock / SEC); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
    function hud(g) {
      G.rect(g, 0, 0, 256, 27, '#08070e'); G.rect(g, 0, 27, 256, 1, '#c8a038'); G.rect(g, 0, 28, 256, 1, '#000');
      for (const t of [0, 1]) { const K = TEAMS[t ? foeT : myT], x = t ? 158 : 3, p = men[t * 2]; G.rect(g, x, 2, 95, 23, K.dark); G.rect(g, x, 2, 95, 1, G.shade(K.dark, .35)); G.rect(g, t ? x + 91 : x, 2, 4, 23, K.col); G.rect(g, t ? x + 90 : x + 4, 2, 1, 23, K.trim);
        G.text(g, String(score[t]), t ? x + 4 : x + 92, 6, { scale: 2, align: t ? 'left' : 'right', color: '#fff', shadow: '#000' }); const nx = t ? x + 88 : x + 7; G.text(g, K.name.length > 9 ? K.ab : K.name, nx, 4, { small: true, align: t ? 'right' : 'left', color: '#fff' });
        men.slice(t * 2, t * 2 + 2).forEach((m, i) => { const bx = t ? x + 48 : x + 7, by = 12 + i * 6, f = burning(m); G.rect(g, bx, by, 40, 4, '#000'); const w = R(38 * m.turbo / 100); G.rect(g, t ? bx + 39 - w : bx + 1, by + 1, w, 2, f ? (T & 4 ? '#ffd02a' : '#ff6a12') : m.user ? '#5dff6a' : t ? '#ff8a8a' : '#4ab0ff'); }); }
      G.rect(g, 100, 2, 56, 23, '#1c0c08'); G.frame(g, 100, 2, 56, 23, '#5a4a3a'); G.text(g, time(), 104, 5, { color: clock < 10 * SEC && T & 16 ? '#fff' : '#ff5a2a' }); G.text(g, q > 4 ? 'OT' : 'Q' + q, 153, 6, { small: true, align: 'right', color: C.gold }); const sc = Math.ceil(shotc / SEC); G.text(g, 'SHOT', 105, 17, { small: true, color: '#a08a78' }); G.text(g, String(Math.max(0, sc)).padStart(2, '0'), 153, 15, { align: 'right', color: sc < 6 ? '#ff4a3a' : '#5dff6a' });
    }
    function captions(g) {
      if (cap) { const a = cap.d - cap.n, sc = 2, lines = cap.t.split('\n'), y = 36 + (a < 6 ? (6 - a) * -4 : 0); if (cap.n > 12 || cap.n & 2) lines.forEach((l, i) => { const jit = a < 10 ? (a & 1 ? 1 : -1) : 0; G.text(g, l, 128 + jit, y + i * 18, { scale: sc, align: 'center', color: a < 8 && a & 2 ? '#fff' : cap.color, outline: '#1a0810' }); }); }
      if (sub) G.text(g, sub.t, 128, 212, { align: 'center', color: sub.color, outline: '#000' });
      if (!demo && round === 0 && q === 1 && clock > (QLEN - 36) * SEC && !sub && st === 'play') { const has = ball.owner === men[0]; G.rect(g, 0, 210, 256, 14, 'rgba(0,0,0,.6)'); G.text(g, ball.owner && ball.owner.t ? btn('b') + ' STEAL/BLOCK  ' + btn('a') + ' SHOVE  ' + btn('y') + ' TURBO' : has ? btn('b') + ' SHOOT  ' + btn('a') + ' PASS  HOLD ' + btn('y') + ' TURBO+' + btn('b') + ' DUNK' : ball.st === 'loose' || ball.st === 'wait' ? btn('b') + ' JUMP FOR IT' : btn('a') + ' CALL FOR PASS  ' + btn('b') + ' "SHOOT IT!"', 128, 214, { small: true, align: 'center', color: '#fff' }); }
      if (demo && T & 32) G.text(g, 'DEMO - PRESS START', 128, 200, { align: 'center', color: '#fff', outline: '#000' });
    }
    function glow(g) { G.bands(g, 0, 0, 256, 224, ['#0c0830', '#1c1050', '#341a74', '#5a2288', '#8a2a86', '#c83a68', '#f0643a']); }
    function drawTitle(g) {
      glow(g); g.save(); g.translate(0, 6); for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + T * .003; g.fillStyle = 'rgba(255,190,90,.10)'; g.beginPath(); g.moveTo(128, 60); g.lineTo(128 + Math.cos(a) * 300, 60 + Math.sin(a) * 300); g.lineTo(128 + Math.cos(a + .24) * 300, 60 + Math.sin(a + .24) * 300); g.fill(); } g.restore();
      for (let i = 0; i < 19; i++) { const h = Math.abs(Math.sin(i * 3 + (T >> 3) * .8)) * 4; G.clawd(g, i * 14 + 3, 222 - h, { color: G.shade(C.clay, -.62), pose: 'cheer', frame: (T >> 3) + i }); }
      G.rect(g, 0, 176, 256, 26, '#c8843c'); G.rect(g, 0, 176, 256, 2, '#ffdc98'); G.rect(g, 0, 200, 256, 24, '#7a3a24'); for (let i = 0; i < 22; i++) { G.rect(g, i * 12 - 4, 200, 1, 24, '#5a2818'); G.rect(g, i * 12 + (T * 0), 178, 1, 22, '#a86a2c'); }
      const y = 10 + Math.max(0, 26 - T) * -5; for (let i = 0; i < 15; i++) flame(g, 30 + i * 14, y + 34 + Math.sin(i * 2.2) * 6, 9 + (i * 7 % 5), T + i * 9); g.drawImage(logo(), 10, y);
      // two rivals either side, ball spinning on one hand
      drawMan(g, 40, 196, { team: 0, i: 0, pose: 'hold', fr: 0, face: 1, big: true, scale: 1 }); g.drawImage(ballCells[(T >> 2) & 7], 51, 168); drawMan(g, 216, 196, { team: 4, i: 0, pose: 'def', fr: (T >> 4) & 1, face: -1, big: true });
      const s = saved(), o = ['NEW TOURNAMENT'].concat(s ? ['CONTINUE (GAME ' + (s.round + 1) + ')'] : []); G.panel(g, 66, 104, 124, 20 + o.length * 12, { fill: '#180c38', edge: C.gold }); o.forEach((t, i) => G.text(g, (menu === i ? (T & 16 ? '>' : ' ') : ' ') + t, 72, 114 + i * 12, { color: menu === i ? C.gold : '#c8b8e8' }));
      G.text(g, 'PRESS ' + btn('b') + ' OR ' + btn('start'), 128, 152, { align: 'center', small: true, color: '#fff', outline: '#30104a' }); G.text(g, 'BEST GAME ' + api.best() + ' PTS   RINGS ' + api.save.get('rings', 0), 128, 162, { align: 'center', small: true, color: '#ffe8a8', outline: '#30104a' });
      G.rect(g, 0, 204, 256, 20, '#180818'); G.text(g, btn('b') + ' SHOOT/STEAL  ' + btn('a') + ' PASS/SHOVE  ' + btn('y') + ' TURBO', 128, 207, { align: 'center', small: true, color: '#fff' }); G.text(g, disk > 2 ? 'NO REAL ATHLETES WERE TOKENIZED. NICE FINGERS.' : '(C)1993 BOOTLEG SPORTS. WINNERS DONT USE EVAL()', 128, 215, { align: 'center', small: true, color: '#a888a8' });
    }
    function drawTeam(g) {
      glow(g); G.text(g, 'CHOOSE YOUR TEAM', 128, 8, { align: 'center', scale: 2, color: C.gold, outline: '#2a0a12' });
      TEAMS.forEach((t, i) => { const x = 12 + i % 3 * 80, y = 30 + (i / 3 | 0) * 42, on = i === sel; G.rect(g, x - 1, y - 1, 74, 38, on ? (T & 8 ? '#fff' : C.gold) : '#0a0618'); G.rect(g, x + 1, y + 1, 70, 34, t.dark); G.rect(g, x + 1, y + 1, 70, 3, t.col); icon(g, t.icon, x + 3, y + 3, t); G.text(g, t.ab, x + 53, y + 15, { align: 'center', color: '#fff', shadow: '#000' }); });
      const t = TEAMS[sel]; G.panel(g, 8, 116, 240, 86, { fill: t.dark, edge: t.trim }); G.text(g, t.city + ' ' + t.name, 128, 121, { align: 'center', color: '#fff', shadow: '#000' }); G.text(g, t.bio, 128, 132, { align: 'center', small: true, color: G.shade(t.trim === '#165a48' ? '#ffe888' : t.trim, .3) });
      t.men.forEach((m, i) => { const x = 14 + i * 118; drawMan(g, x + 24, 196, { team: sel, i, pose: 'stand', fr: (T >> 4) & 1, face: 1 }); G.text(g, m.n, x + 48, 142, { color: C.gold }); [['SPD', m.spd], ['3PT', m.thr], ['DNK', m.dnk], ['DEF', m.def]].forEach(([n, v], j) => { G.text(g, n, x + 48, 154 + j * 10, { small: true, color: '#fff' }); for (let k = 0; k < 10; k++) G.rect(g, x + 63 + k * 4, 154 + j * 10, 3, 5, k < v ? (k > 6 ? '#ff6a2a' : '#ffcb4d') : 'rgba(0,0,0,.4)'); }); });
      G.text(g, 'D-PAD PICK   ' + btn('b') + ' CONFIRM   ' + btn('a') + ' BACK', 128, 210, { small: true, align: 'center', color: '#fff', outline: '#400a20' });
    }
    function drawIni(g) {
      glow(g); G.text(g, 'ENTER YOUR INITIALS', 128, 26, { align: 'center', scale: 2, color: C.gold, outline: '#2a0a12' }); G.panel(g, 40, 58, 176, 92, { fill: '#180c38', edge: C.gold });
      initials.forEach((c, i) => { const x = 80 + i * 48; if (i === ic) { G.rect(g, x - 18, 70, 36, 54, '#3a2070'); if (T & 16) { G.text(g, '^', x, 64, { align: 'center', color: '#fff' }); } } G.text(g, c, x, 80, { align: 'center', scale: 5, color: i === ic ? '#fff' : '#ffb03a', shadow: '#000' }); }); G.text(g, 'UP/DOWN CHANGE  ' + btn('b') + ' NEXT  ' + btn('start') + ' DONE', 128, 136, { small: true, align: 'center', color: '#c8b8e8' });
      drawMan(g, 128, 212, { team: sel, i: 0, pose: 'cheer', fr: (T >> 3) & 1, face: 1, kid: kid(), big: big || initials.join('') === 'BIG' }); G.text(g, 'RUMOUR: SOME\nINITIALS ARE\nNOT LIKE THE\nOTHERS', 10, 176, { small: true, color: '#fff' }); G.text(g, 'MY COUSIN SAYS\n"DUK" WORKS.\nHE ALSO SAYS HE\nWORKS AT SS16.', 180, 176, { small: true, color: '#ffe0b0' });
    }
    function drawVersus(g) {
      const a = TEAMS[myT], b = TEAMS[foeT], k = cl(T / 34, 0, 1), e = 1 - (1 - k) ** 3; G.rect(g, 0, 0, 256, 224, '#08070e'); g.save(); if (shake > 0) g.translate(R(rand(-1, 1) * shake * .6), R(rand(-1, 1) * shake * .6));
      const half = (t, s) => { g.save(); g.translate(s * (1 - e) * 200, 0); g.fillStyle = t.dark; g.beginPath(); if (s < 0) { g.moveTo(0, 24); g.lineTo(150, 24); g.lineTo(104, 186); g.lineTo(0, 186); } else { g.moveTo(256, 24); g.lineTo(152, 24); g.lineTo(106, 186); g.lineTo(256, 186); } g.fill(); for (let i = 0; i < 9; i++) { g.fillStyle = G.shade(t.dark, .08 + (i % 2) * .06); const y = 24 + i * 18; g.fillRect(s < 0 ? 0 : 162 - i * 5, y, s < 0 ? 132 - i * 5 : 100 + i * 5, 7); } const T0 = s < 0 ? myT : foeT; icon(g, t.icon, s < 0 ? 8 : 216, 30, t);
        [0, 1].forEach(i => drawMan(g, s < 0 ? 34 + i * 48 : 222 - i * 48, 178, { team: T0, i, pose: 'cheer', fr: ((T >> 3) + i) & 1, face: -s, kid: s < 0 && !i ? kid() : '', big })); g.restore(); };
      half(a, -1); half(b, 1); G.rect(g, 0, 22, 256, 2, C.gold); G.rect(g, 0, 186, 256, 2, C.gold); G.text(g, ['QUARTER FINAL-ISH', 'SEMI FINAL(2).DOC', 'THE FINAL_FINAL'][round], 128, 4, { align: 'center', scale: 2, color: C.gold }); if (T > 36) { flame(g, 128, 112, 20, T); G.text(g, 'VS', 130, 98, { align: 'center', scale: 4, color: '#fff', outline: '#5a0a10' }); }
      G.text(g, a.ab, 74, 38, { align: 'center', scale: 2, color: '#fff', outline: '#000' }); G.text(g, b.ab, 190, 38, { align: 'center', scale: 2, color: '#fff', outline: '#000' }); G.text(g, a.name, 6, 192, { color: '#fff' }); G.text(g, b.name, 250, 192, { align: 'right', color: '#fff' }); g.restore();
      const tip = ['HOLD ' + btn('y') + ' AND PRESS ' + btn('b') + ' NEAR THE ARC FOR A FLAMING DUNK', '3 BASKETS IN A ROW SETS YOU ON FIRE. THIS IS GOOD', 'LAST GAME. LET GO OF ' + btn('b') + ' AT THE TOP OF YOUR JUMP'][round]; G.text(g, tip, 128, 206, { small: true, align: 'center', color: '#ffe0a0' }); if (T > 60 && T & 32) G.text(g, 'PRESS ' + btn('b'), 128, 215, { small: true, align: 'center', color: '#fff' });
    }
    const half4 = () => { const r = n => (score[0] * 7 + score[1] * 13 + n * 17) % 89; return [['TOKENS BURNED', 12000 + r(1) * 411, 9000 + r(2) * 377], ['"YOU\'RE ABSOLUTELY RIGHT"', r(3), r(4)], ['HALLUCINATED ASSISTS', r(5) % 9, r(6) % 12], ['TABS OPEN ON THE BENCH', 40 + r(7), 212]]; };
    function drawHalf(g) {
      const a = TEAMS[myT], b = TEAMS[foeT]; glow(g); G.text(g, 'HALFTIME REPORT', 128, 6, { align: 'center', scale: 2, color: C.gold, outline: '#2a0a12' }); G.panel(g, 8, 26, 240, 142, { fill: '#140a30', edge: C.gold });
      icon(g, a.icon, 136, 31, a); icon(g, b.icon, 200, 31, b); G.text(g, 'BROUGHT TO YOU BY\nBLOW ON IT(TM)\nCARTRIDGE CARE', 16, 38, { small: true, color: '#b8a8e0' });
      const rows = [['SCORE', score[0], score[1]], ['FIELD GOALS', box.fg[0] + '/' + box.fga[0], box.fg[1] + '/' + box.fga[1]], ['THREES', box.three[0], box.three[1]], ['ABSURD DUNKS', box.dunk[0], box.dunk[1]], ['STEALS + BLOCKS', box.stl[0] + box.blk[0], box.stl[1] + box.blk[1]], ['FORCE PUSHES', box.shv[0], box.shv[1]], ...half4()];
      rows.forEach((r, i) => { if (T < 10 + i * 9) return; const y = 68 + i * 9.6; if (i % 2 === 0) G.rect(g, 11, y - 2, 234, 9, '#241450'); G.text(g, String(r[0]), 16, y, { small: true, color: i > 5 ? '#ffb0c8' : '#fff' }); G.text(g, String(r[1]), 152, y, { small: true, align: 'center', color: '#ffe88a' }); G.text(g, String(r[2]), 216, y, { small: true, align: 'center', color: '#ffe88a' }); });
      G.rect(g, 0, 170, 256, 30, '#160a30'); for (let i = 0; i < 17; i++) G.clawd(g, i * 16 + (T >> 4 & 1), 184 - (i + (T >> 3) & 1) * 2, { color: '#3a2258', eyeColor: '#160a30', pose: i % 3 ? 'stand' : 'cheer', frame: T >> 3 }); G.rect(g, 0, 184, 256, 16, '#4a2a6a'); G.rect(g, 0, 184, 256, 1, '#8a5ab0'); // the crowd behind the boards
      G.rect(g, 0, 200, 256, 24, '#c8843c'); G.rect(g, 0, 200, 256, 2, '#ffdc98'); for (let i = 0; i < 5; i++) { const x = 38 + i * 45, f = (T >> 3) + i, y = 206 - Math.abs(Math.sin(T * .12 + i)) * 7; g.globalAlpha = .3; G.rect(g, x - 15, 206, 30, 2, '#3a1808'); g.globalAlpha = 1; G.clawd(g, x, y, { scale: 2, pose: 'cheer', frame: f, eyes: 'happy', hat: i === 2 ? 'party' : '' }); for (const s of [-1, 1]) { const py = y - 18 + ((f & 1) ? s * 4 : -s * 4); G.disc(g, x + s * 18, py, 5, i % 2 ? a.trim : a.col); G.disc(g, x + s * 18 - 1, py - 1, 2, '#fff'); } } if (T > 40) G.text(g, 'PRESS ' + btn('b') + ' FOR THE SECOND HALF', 128, 214, { small: true, align: 'center', color: '#fff', outline: '#5a2810' });
    }
    function drawCont(g) {
      G.bands(g, 0, 0, 256, 224, ['#100810', '#1c0c18', '#2c1020', '#401426']); G.text(g, 'CONTINUE?', 128, 24, { align: 'center', scale: 3, color: '#ff6a4a', outline: '#200408' }); G.text(g, String(Math.max(0, count)), 128, 58, { align: 'center', scale: 6, color: T % 62 < 8 ? '#fff' : C.gold, outline: '#200408' });
      G.rect(g, 0, 176, 256, 48, '#6a4028'); G.rect(g, 0, 176, 256, 2, '#a86a40'); G.rect(g, 74, 160, 108, 7, INK); G.rect(g, 75, 161, 106, 5, '#b07a44'); G.rect(g, 84, 167, 5, 20, '#7a4a28'); G.rect(g, 168, 167, 5, 20, '#7a4a28'); drawMan(g, 128, 172, { team: myT, i: 0, pose: 'fall', fr: 0, face: 1, eyes: 'x', kid: kid() }); g.drawImage(ballCells[0], 190, 178);
      G.clawd(g, 40, 200, { scale: 2, eyes: T & 32 ? 'left' : 'right', hat: 'cap' }); G.text(g, 'COACH: "HAVE YOU TRIED\nMAKING THE SHOT?"', 66, 192, { small: true, color: '#ffe0c0' }); G.text(g, btn('b') + ' INSERT TOKEN (REMATCH)   ' + btn('a') + ' GIVE UP', 128, 213, { small: true, align: 'center', color: '#fff' }); G.text(g, score[0] + ' - ' + score[1], 128, 108, { align: 'center', scale: 2, color: '#fff' });
    }
    function drawChamp(g) {
      G.bands(g, 0, 0, 256, 224, ['#06041a', '#0c0830', '#181048', '#281860', '#3c2070']); for (const s of [-1, 1]) { const a = Math.sin(T * .02 * s) * 20; for (const [w, c] of [[34, 'rgba(255,230,160,.10)'], [20, 'rgba(255,240,190,.12)']]) { g.fillStyle = c; g.beginPath(); g.moveTo(128 + s * 122, 0); g.lineTo(128 + a + w, 172); g.lineTo(128 + a - w, 172); g.fill(); } } for (const p of parts) G.rect(g, p.x, p.h, p.n > 14 ? 2 : 1, p.n > 14 ? 2 : 1, p.n > 30 ? '#fff' : p.c);
      G.text(g, 'CHAMPIONS!', 128, 10, { align: 'center', scale: 4, color: T & 16 ? C.gold : '#fff2b0', outline: '#5a1a10' }); G.text(g, TEAMS[myT].city + ' ' + TEAMS[myT].name, 128, 44, { align: 'center', color: '#fff', shadow: '#000' });
      G.rect(g, 0, 172, 256, 52, '#8a5228'); G.rect(g, 0, 172, 256, 2, '#e8b070'); G.rect(g, 84, 152, 88, 26, INK); G.rect(g, 85, 153, 86, 24, '#d8d8e8'); G.rect(g, 85, 153, 86, 3, '#fff'); G.text(g, '1', 128, 160, { align: 'center', scale: 2, color: '#a83a20' });
      // trophy: one enormous token
      const ty = 74 + Math.sin(T * .06) * 2; G.spark(g, 128, ty + 8, 34, '#5a3a90', T * .01); G.disc(g, 128, ty + 8, 14, INK); G.disc(g, 128, ty + 8, 13, C.gold); G.disc(g, 125, ty + 5, 8, '#ffe89a'); G.spark(g, 128, ty + 8, 10, '#b8601c'); [0, 1].forEach(i => drawMan(g, 110 + i * 38, 152, { team: myT, i, pose: 'cheer', fr: ((T >> 3) + i) & 1, face: i ? -1 : 1, kid: i ? '' : kid(), big }));
      for (let i = 0; i < 7; i++) G.clawd(g, 12 + i * 39 + (i > 2 ? 4 : 0), 198 - Math.abs(Math.sin(T * .1 + i)) * 6, { scale: 1, pose: 'cheer', frame: (T >> 3) + i, hat: ['party', '', 'cap', 'crown', '', 'party', 'wizard'][i] });
      const cr = ['RINGS EARNED: ' + wins, 'YOU BEAT THREE TEAMS OF FIVE. NOBODY CHECKED.', 'PROGRAMMING: CLAWD   ART: ALSO CLAWD', 'BALL PHYSICS: VIBES', 'NO BACKBOARDS WERE REFUNDED', 'SECRET INITIALS: OPU  WIZ  404  BIG', 'SEND PROOF OF WIN ON VHS FOR A FREE POSTER', 'THANK YOU FOR PLAYING. TOUCH GRASS (DEPRECATED)'], i = (T / 170 | 0) % cr.length; G.rect(g, 0, 204, 256, 12, '#180818'); G.text(g, cr[i], 128, 207, { small: true, align: 'center', color: '#ffe8b8' }); if (T > 200 && T & 32) G.text(g, 'PRESS ' + btn('b'), 128, 218, { small: true, align: 'center', color: '#fff' });
    }
    function draw(g) {
      if (st === 'title') drawTitle(g); else if (st === 'team') drawTeam(g); else if (st === 'ini') drawIni(g); else if (st === 'versus') drawVersus(g); else if (st === 'half') drawHalf(g); else if (st === 'cont') drawCont(g); else if (st === 'champ') drawChamp(g);
      else { drawGame(g); if (st === 'break') { G.panel(g, 58, 84, 140, 52, { fill: '#140a30', edge: C.gold }); G.text(g, q > 4 ? 'TIED UP!' : 'END OF Q' + (q - 1), 128, 91, { align: 'center', scale: 2, color: C.gold }); G.text(g, TEAMS[myT].ab + ' ' + score[0] + '  -  ' + score[1] + ' ' + TEAMS[foeT].ab, 128, 112, { align: 'center' }); G.text(g, pick2(['HYDRATE. THEN REHYDRATE THE DOM.', 'COMPACTING CONVERSATION...', 'CRITICAL THINKING... SCHEMING...']), 128, 125, { small: true, align: 'center', color: '#c8b8e8' }); } if (st === 'final' && T > 60) { const w = score[0] > score[1]; G.panel(g, 48, 86, 160, 66, { fill: w ? '#14301c' : '#30101a', edge: w ? C.gold : '#ff8a7a' }); G.text(g, w ? 'VICTORY!' : 'DEFEAT', 128, 93, { align: 'center', scale: 2, color: w ? C.gold : '#ff9f9f' }); G.text(g, score[0] + ' - ' + score[1], 128, 113, { align: 'center', scale: 2 }); G.text(g, bestNew ? 'NEW BEST: ' + score[0] + ' POINTS!' : men[0].pts >= men[1].pts ? 'MVP: ' + initials.join('') + ' ' + men[0].pts + ' PTS' : 'MVP: ' + men[1].m.n + '. AWKWARD.', 128, 134, { small: true, align: 'center', color: '#fff' }); G.text(g, 'PRESS ' + btn('b'), 128, 143, { small: true, align: 'center', color: '#c8c8d8' }); } }
    }
    const pick2 = a => a[(q + round) % a.length];

    return {
      update, draw,
      canPause: () => st === 'play' && !demo,
      cheat(id) {
        if (id === 'bighead') { big = !big; say(big ? 'BIG HEAD MODE!' : 'NORMAL HEAD MODE', C.gold, 90); }
        if (id === 'fire') { allFire = !allFire; say(allFire ? 'THIS IS FINE!' : 'EXTINGUISHED', '#ff7a18', 90); }
        if (id === 'konami') { party = 1200; big = true; hype = 100; say('EVERYTHING IS ON FIRE!', '#ff7a18', 130); api.toast('Token Jam: everybody burns, everybody wins'); if (hoops && st === 'play') shatter(men[0]); }
      },
      debug: {
        goto(n) {
          demo = false; const R0 = { team: 0, opps: [1, 2, 4], round: 0, ini: initials.join('') };
          if (n === 'title') go('title'); else if (n === 'team') go('team'); else if (n === 'ini') go('ini'); else if (n === 'versus') startRun(R0); else if (n === 'demo') startDemo();
          else { run = R0; myT = 0; round = 0; if (n === 'play') begin(); else if (n === 'half') { newGame(1); score = [21, 18]; q = 3; go('half'); } else if (n === 'win') { newGame(1); champ(); } else if (n === 'lose') { newGame(1); score = [12, 30]; q = 4; over = true; endQuarter(); } else if (n === 'final3') { round = 2; run.round = 2; begin(); } else if (n === 'fire') { begin(); men[0].fire = true; give(men[0]); clock -= 600; } else if (n === 'shatter') { begin(); give(men[0]); men[0].x = 330; clock -= 600; startDunk(men[0], true); shatter(men[0]); } }
        },
        state: () => ({ st, T, q, clock: clock / SEC, shotc: shotc / SEC, score, round, demo, ball: ball && { st: ball.st, x: R(ball.x), d: R(ball.d), h: R(ball.h), owner: ball.owner ? ball.owner.t * 2 + ball.owner.i : -1, only: ball.only }, men: men.map(p => ({ x: R(p.x), d: R(p.d), h: R(p.h), vh: +p.vh.toFixed(2), st: p.st, turbo: R(p.turbo), fire: p.fire, pts: p.pts, cool: p.cool, streak: p.streak })), box, count, parts: parts.length })
      }
    };
  }
});
})();
