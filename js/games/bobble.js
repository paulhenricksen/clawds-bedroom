/* TOKEN BOBBLE - a market-stall homage to the 1994 bubble-shooter that ate everyone's lunch money.
   Two tiny Clawds, one crank, a hexagonal sky full of syntax, and a ceiling that keeps compacting. */
(() => {
const G = SS.G, C = SS.C;
const { rect, text, lerp, clamp, disc } = G, { sin, cos, abs, min, max, PI, floor, sqrt, hypot, random } = Math;
const BX = 64, BW = 128, TOP = 22, RH = 14, DEADROW = 11, DEADY = TOP + 158, LX = 128, LY = 195, FLOOR = 217, MAXA = 1.36, SPEED = 5.2;
const INK = '#140c20';

/* ================================================================ BUBBLES */
const KINDS = 'cbgypwtk'; // clay burst, blue hash, green tick, yellow token, purple semicolon, white braces, teal prompt, pink heart
const COL = { c: '#E0693F', b: '#2F6FE8', g: '#38A846', y: '#F2B51E', p: '#8E46D0', w: '#C9D2E4', t: '#16A8A8', k: '#F0589C', L: '#5B5870', X: '#2A2630', '*': '#ffffff' };
const SYM = {
  c: ['...x...', '.x.x.x.', '..xxx..', 'xxxxxxx', '..xxx..', '.x.x.x.', '...x...'], b: ['.xx.xx.', 'xxxxxxx', '.xx.xx.', '.xx.xx.', '.xx.xx.', 'xxxxxxx', '.xx.xx.'],
  g: ['.......', '.....xx', '....xxx', 'xx.xxx.', 'xxxxx..', '.xxx...', '..x....'], y: ['xxxxxxx', 'xxxxxxx', '..xxx..', '..xxx..', '..xxx..', '..xxx..', '..xxx..'],
  p: ['..xxx..', '..xxx..', '.......', '..xxx..', '..xxx..', '...xx..', '..xx...'], w: ['..x.x..', '.xx.xx.', '.x...x.', 'xx...xx', '.x...x.', '.xx.xx.', '..x.x..'],
  t: ['xx.....', '.xx....', '..xx...', '.xx....', 'xx.....', '.......', '...xxxx'], k: ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'],
  L: ['.xxxxx.', '.x...x.', '.x...x.', 'xxxxxxx', 'xxx.xxx', 'xxx.xxx', 'xxxxxxx'], X: ['.xxxxx.', 'xxxxxxx', 'x..x..x', 'xxxxxxx', '.xx.xx.', '.xxxxx.', '.x.x.x.'], '*': ['...x...', 'x..x..x', '.xxxxx.', '..xxx..', '.xxxxx.', 'x..x..x', '...x...']
};
const orbs = new Map();
function orb(k, r = 8, phase = 0) { // a glossy ball: dark rim, five tones, a hot spot and a bounce of light underneath
  const key = k + r + '|' + phase; let c = orbs.get(key); if (c) return c; const D = r * 2, [cv, g] = G.canvas(D, D), base = COL[k] || k;
  for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) {
    const dx = x + .5 - r, dy = y + .5 - r, d = hypot(dx, dy) / r; if (d > 1.0) continue; let col = base; if (k === '*') { const a = (Math.atan2(dy, dx) / PI * 3 + 6 + phase) % 6 | 0; col = ['#ff5a5a', '#ffb02e', '#ffe95a', '#4ad06a', '#4aa0ff', '#c07aff'][a]; }
    const l = -(dx * .5 + dy * .75) / r + sqrt(max(0, 1 - d * d)) * .35 - .12, rim = d > 1 - 1.25 / r;
    let s = rim ? -.68 : l > .62 ? .42 : l > .3 ? .2 : l > -.12 ? 0 : l > -.48 ? -.22 : -.38; if (!rim && d > 1 - 3.4 / r && dx * .5 + dy * .8 > r * .56) s = .16; if (!rim && ((x + y) & 1) && abs(l - .3) < .06) s = .2;
    g.fillStyle = G.shade(col, s); g.fillRect(x, y, 1, 1);
  }
  if (r <= 9 && SYM[k]) { const dark = k === 'w' || k === '*' || k === 'y', s = SYM[k]; const o = r - 4; for (const [ox, oy, col] of [[1, 1, dark ? 'rgba(255,255,255,.55)' : 'rgba(20,8,30,.55)'], [0, 0, dark ? '#2a1c3a' : k === 'L' ? '#a8a4c0' : '#fff']]) s.forEach((q, j) => { for (let i = 0; i < 7; i++) if (q[i] === 'x') rect(g, o + i + ox, o + j + oy, 1, 1, col); }); }
  const h = r / 8; g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(Math.round(r - 5 * h), Math.round(r - 6 * h), Math.round(3 * h), Math.max(1, Math.round(1 * h))); g.fillRect(Math.round(r - 6 * h), Math.round(r - 5 * h), Math.max(1, Math.round(1.2 * h)), Math.round(2 * h));
  orbs.set(key, cv); return cv;
}
const clawdOrb = {}; const faceOrb = k => { if (clawdOrb[k]) return clawdOrb[k]; const [c, g] = G.canvas(16, 16); g.drawImage(orb(G.shade(COL[k], -.35), 8), 0, 0); rect(g, 4, 5, 8, 6, COL[k]); rect(g, 2, 7, 2, 2, COL[k]); rect(g, 12, 7, 2, 2, COL[k]); for (const x of [4, 6, 9, 11]) rect(g, x, 11, 1, 2, COL[k]); rect(g, 5, 6, 1, 2, INK); rect(g, 10, 6, 1, 2, INK); return clawdOrb[k] = c; };
const grey = k => orb(G.shade('#6a6478', k === 'w' ? .2 : 0), 8);

/* ================================================================ ROUNDS (8 across, then 7, then 8...) */
const ROUNDS = [
  { n: 'HELLO WORLD', s: 9, m: ['ccbbyycc', 'cbbyycc', 'bbyyccbb', 'byyccbb'] },
  { n: 'MERGE CONFLICT', s: 9, m: ['ggyccygg', 'gyycyyg', 'gg.cc.gg', '.b.y.b.', '.bbyybb.', '..byb..'] },
  { n: 'SHIPPED WITH LOVE', s: 9, m: ['.kk..cc.', 'kkkwccc', 'kkkwwccc', 'kkkwccc', '.kkwwcc.', '.kkwcc.', '..kwwc..', '..kwc..', '...ww...'] },
  { n: 'SEMICOLON', s: 9, m: ['ttbbbbtt', 'tbpppbt', 'bbppppbb', 'tbpppbt', 'gtbttbtg', 'gbpppbg', 'gg.pp.gg', 'g.pp..g', '..pp....'] },
  { n: 'A FAMILIAR FACE', s: 9, m: ['bbyyyybb', 'kkkkkkk', 'cccccccc', 'cLcccLc', 'cLccccLc', 'yyyyyyy', '.c.cc.c.', '.c.c.c.'] },
  { n: 'STACK OVERFLOW', s: 8, m: ['bygkkgyb', 'bygkgyb', 'bygkkgyb', 'bygXgyb', 'kc.bb.ck', 'kc.y.ck', 'cy.yy.yc', 'c.....c'] },
  { n: 'WORKS ON MY CLOUD', s: 8, m: ['ttbbttbb', 'twwwwtt', 'wwwbwwww', 'wbwwbww', 'wwwwwbww', '.tb.tb.', '.tt.tb.b', '..b.t..'] },
  { n: 'LEGACY CODE', s: 8, m: ['ccggppcc', 'yygpgyy', 'yLbbbbLy', 'ggbcbyy', 'ppLccLbb', 'pp.c.bb'] },
  { n: 'SPAGHETTI', s: 8, m: ['ybcgybcg', 'ybcgybc', 'cybgcybg', 'gcybgcy', 'gc.bg.yb', 'y.gc.by', 'yb.gc.yb'] },
  { n: 'BINARY TREE', s: 7, m: ['pp.cc.gg', 'p.ybb.g', 'pyybbbgg', '.y.X.b.', 'ccyppbcc', 'c.yyb.c', 'kk....kk'] },
  { n: 'RACE CONDITION', s: 8, m: ['kkttyykk', 'gggLbbb', 'ktyLLytk', 'cccLggg', 'tkyccykt', 'bbbXccc', 'y......y'] },
  { n: 'THE CONTEXT WINDOW', s: 7, m: ['wwwwwwww', 'wcbgbcw', 'wbyppybw', 'wgpXpgw', 'wbyppybw', 'wcbgbcw', 'wwttttww', '..kkk..', '..k.kk..'] }
];
const WORLDS = ['MEADOW.TXT', 'THE DATA LAKE', 'CASTLE ON-PREM', 'LATENT SPACE'];
const DEV = { n: '/DEV/ROOM', s: 9, m: ['c*c*c*c*', 'kykykyk', 'XgbgbgbX', 'ptptptp', 'y.y.y.y.'] };

/* ================================================================ MUSIC (all original) */
const SEMI = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const tr = (n, k) => { const m = /^([A-G]#?)(\d)$/.exec(n), v = SEMI.indexOf(m[1]) + 12 * +m[2] + k; return SEMI[v % 12] + floor(v / 12); };
const tune = (bpm, lead, roots, o = {}) => ({ bpm, ch: [
  { wave: o.wave || 'pulse25', vol: o.lv || .12, vib: .005, notes: lead.join(' | ') },
  { wave: 'pulse12', vol: .07, pluck: 1, notes: roots.map(([r, q]) => (o.off || ['-:2', 'x', '-', 'x', '-', 'x', '-', 'x']).map(t => t.replace('x', [0, q ? 3 : 4, 7].map(k => tr(r, k + 24)).join('+'))).join(' ')).join(' | ') },
  { wave: 'tri', vol: .26, notes: roots.map(([r]) => (o.bass || [0, 0, 7, 7, 12, 12, 7, 7]).map((k, i) => tr(r, k) + (i ? '' : ':2')).join(' ')).join(' | ') },
  { wave: 'drums', vol: .13, notes: roots.map((r, i) => i % 4 === 3 ? 'k:2 h s h k:2 s s:1 s s:2' : (o.beat || 'k:2 h s h k h s h')).join(' | ') }] });
const LEAD_A = ['E5:2 G5 C6 G5 A5:3 G5:1 E5:4', 'F5:2 A5 G5 E5 D5:8', 'E5:2 G5 C6 G5 A5:3 B5:1 C6:4', 'D6:2 B5 G5 A5 G5:8', 'A5:3 A5:1 C6:2 A5 G5:3 G5:1 E5:4', 'F5:3 F5:1 A5:2 F5 E5:3 E5:1 C5:4', 'D5:2 E5 F5 G5 A5 B5 C6 D6', 'C6:4 G5:2 E5 C5:8',
  'A5:4 E5:2 A5 B5 A5 G5 E5', 'F5:4 C5:2 F5 G5 F5 E5 D5', 'E5:3 F5:1 G5:4 C5:2 E5 G5:4', 'D5:3 E5:1 D5:2 B4 G4:8', 'A5:4 E5:2 A5 C6:4 B5:2 A5', 'F5:2 A5 C6 A5 G5:4 F5:4', 'E5:2 D5 E5 F5 G5 F5 G5 A5', 'B5:4 G5:4 D6:4 B5:4'];
const ROOT_A = [['C2'], ['F2'], ['C2'], ['G2'], ['F2'], ['D2', 1], ['G2'], ['C2'], ['A1', 1], ['F2'], ['C2'], ['G2'], ['A1', 1], ['F2'], ['C2'], ['G2']];
const LEAD_B = ['A4:2 C5 E5 A5:4 G5:2 E5:4', 'F5:2 E5 D5 C5 B4:8', 'A4:2 C5 E5 A5:4 B5:2 C6:4', 'B5:2 A5 G#5 B5 E5:8', 'C6:3 B5:1 A5:2 G5 A5:3 G5:1 E5:4', 'F5:3 G5:1 A5:2 F5 E5:4 C5:4', 'D5:2 F5 A5 F5 E5 G#5 B5 D6', 'C6:2 B5 A5 E5 A5:8',
  'E5:4 G5:2 E5 C5:4 D5:2 E5', 'F5:4 A5:2 F5 D5:8', 'G5:4 B5:2 G5 D5:4 E5:2 F5', 'E5:6 D5:2 C5:8', 'A5:3 G5:1 F5:2 A5 C6:4 A5:4', 'G5:3 F5:1 E5:2 G5 C6:8', 'A5:2 F5 D5 F5 A5:4 D6:4', 'B5:4 G#5:4 E5:4 G#5:4'];
const ROOT_B = [['A1', 1], ['D2', 1], ['A1', 1], ['E2'], ['F2'], ['D2', 1], ['E2'], ['A1', 1], ['C2'], ['D2', 1], ['G2'], ['C2'], ['F2'], ['C2'], ['D2', 1], ['E2']];
const M = {
  title: tune(128, ['C5:2 E5 G5 E5 A5:4 G5:4', 'F5:2 E5 D5 F5 E5:8', 'C5:2 E5 G5 E5 A5:4 C6:4', 'B5:2 G5 A5 B5 C6:8', 'A5:2 C6 A5 F5 G5:4 E5:4', 'F5:2 A5 F5 D5 E5:4 C5:4', 'D5:3 E5:1 F5:2 D5 G5:4 B5:4', 'C6:2 G5 E5 G5 C6:4 -:4'], [['C2'], ['G2'], ['C2'], ['G2'], ['F2'], ['D2', 1], ['G2'], ['C2']], { wave: 'square', lv: .09 }),
  a: tune(136, LEAD_A, ROOT_A), b: tune(132, LEAD_B, ROOT_B, { bass: [0, 12, 0, 12, 7, 12, 0, 12] }), hot: tune(186, LEAD_B, ROOT_B, { bass: [0, 12, 0, 12, 0, 12, 0, 12], wave: 'square', lv: .09 }),
  win: { bpm: 150, ch: [{ wave: 'pulse25', vol: .16, notes: 'G5:2 G5:1 G5 C6:2 E6 D6:2 C6 E6:8' }, { wave: 'tri', vol: .26, notes: 'C3:4 E3 G3 C3:8' }] },
  lose: { bpm: 110, ch: [{ wave: 'pulse25', vol: .13, notes: 'E5:4 D#5 D5 C#5 | C5:12 -:4' }, { wave: 'tri', vol: .26, notes: 'A2:4 G#2 G2 F#2 | F2:12 -:4' }] },
  end: tune(100, ['G5:4 E5:4 C6:6 B5:2', 'A5:4 F5:4 G5:8', 'A5:4 B5:4 C6:4 E6:4', 'D6:6 C6:2 B5:8', 'C6:4 G5:4 A5:6 G5:2', 'F5:4 E5:4 D5:8', 'E5:2 F5 G5 A5 B5:4 D6:4', 'C6:16'], [['C2'], ['F2'], ['F2'], ['G2'], ['C2'], ['D2', 1], ['G2'], ['C2']], { off: ['x:4', 'x', 'x', 'x'], beat: 'k:4 h s h' })
};

/* ================================================================ BACKDROPS */
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const bgs = {};
function backdrop(w) {
  if (bgs[w]) return bgs[w]; const [c, g] = G.canvas(256, 224), r = seeded(w * 337 + 19);
  if (w === 0) { // MEADOW.TXT
    G.bands(g, 0, 0, 256, 150, ['#3f9be8', '#62b4f2', '#8accf8', '#b8e4fb', '#e2f5fa']); for (const [x, y, s] of [[24, 40, 1], [226, 62, .9], [206, 22, .6], [44, 92, .6]]) for (const [a, b, q] of [[-13, 3, 7], [-3, -3, 10], [9, 1, 8], [17, 5, 5]]) { disc(g, x + a * s, y + b * s + 2, q * s, '#bcdcf0'); disc(g, x + a * s, y + b * s, q * s, '#fff'); }
    for (const [b, a, f, col, lit] of [[140, 14, .024, '#5fb878', '#86d492'], [164, 11, .04, '#3f9f55', '#68c266'], [190, 6, .06, '#2f8544', '#55ad4c']]) for (let x = 0; x < 256; x++) { const y = b + sin(x * f + b) * a; rect(g, x, y, 1, 224 - y, col); rect(g, x, y, 1, 3, lit); if ((x + (y | 0)) % 2) rect(g, x, y + 3, 1, 1, lit); }
    for (const [x, y] of [[14, 158], [44, 172], [212, 156], [242, 170], [28, 196], [226, 198]]) { rect(g, x, y, 2, 24, '#1f6a34'); rect(g, x - 5, y + 13, 5, 3, '#3f9f55'); const p = r() > .5 ? '#ff7fb0' : '#ffcb4d'; for (let i = 0; i < 6; i++) disc(g, x + 1 + cos(i * 1.047) * 6, y + sin(i * 1.047) * 6, 3.4, G.shade(p, -.25)); for (let i = 0; i < 6; i++) disc(g, x + 1 + cos(i * 1.047) * 6, y - 1 + sin(i * 1.047) * 6, 2.6, p); disc(g, x + 1, y - 1, 4, '#fff6d8'); rect(g, x - 1, y - 2, 1, 2, INK); rect(g, x + 3, y - 2, 1, 2, INK); }
  } else if (w === 1) { // THE DATA LAKE
    G.bands(g, 0, 0, 256, 224, ['#48d0e0', '#2aa8d0', '#1c84b8', '#17659c', '#134c80', '#0f3664']); for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(220,255,255,.09)'; g.beginPath(); g.moveTo(i * 44 - 10, 0); g.lineTo(i * 44 + 12, 0); g.lineTo(i * 44 - 40, 224); g.lineTo(i * 44 - 84, 224); g.fill(); }
    for (let x = 0; x < 256; x++) { const y = 198 + sin(x * .05) * 5 + sin(x * .13) * 2; rect(g, x, y, 1, 30, '#c8a868'); rect(g, x, y, 1, 2, '#f0d898'); if (r() > .8) rect(g, x, y + 4 + r() * 14, 2, 1, '#a08048'); }
    for (const [x, h, col] of [[8, 80, '#2f9f6a'], [22, 54, '#3fbf7a'], [48, 64, '#25855a'], [206, 60, '#2f9f6a'], [228, 86, '#25855a'], [246, 58, '#3fbf7a']]) for (let y = 0; y < h; y++) { const X = x + sin(y * .14 + x) * 4; rect(g, X, 204 - y, 5 - y / h * 3, 1, col); if (y % 9 < 3) rect(g, X + (y % 18 < 9 ? 4 : -4), 204 - y, 4, 1, col); }
    for (const [x, y, s] of [[34, 200, 9], [214, 203, 8]]) { for (let i = 0; i < 5; i++) { rect(g, x - 8 + i * 4, y - s - (i % 2) * 6, 3, s + 6, '#e8607a'); disc(g, x - 7 + i * 4, y - s - (i % 2) * 6, 2.5, '#ff9aa8'); } }
    rect(g, 200, 174, 0, 0, '#000'); text(g, 'SELECT *', 30, 140, { small: true, align: 'center', color: '#2aa8d0' }); text(g, 'FROM LAKE', 226, 128, { small: true, align: 'center', color: '#2aa8d0' });
  } else if (w === 2) { // CASTLE ON-PREM
    G.bands(g, 0, 0, 256, 224, ['#120a2c', '#1e1244', '#331c5c', '#54286c', '#823a70', '#b8566a']); for (let i = 0; i < 70; i++) rect(g, r() * 256, r() * 110, 1, 1, r() > .6 ? '#fff' : '#a890d8'); disc(g, 30, 44, 19, '#f6ecc0'); disc(g, 37, 39, 16, '#1e1244');
    const tw = (x, w2, top) => { rect(g, x - 1, top - 1, w2 + 2, 224, INK); rect(g, x, top, w2, 224, '#4a4468'); rect(g, x, top, 4, 224, '#6a648c'); rect(g, x + w2 - 5, top, 5, 224, '#332e4e'); for (let k = 0; k < w2; k += 8) { rect(g, x + k - 1, top - 8, 6, 9, INK); rect(g, x + k, top - 7, 4, 8, '#5a5478'); } for (let y = top + 14; y < 210; y += 12) { rect(g, x + 7, y, w2 - 14, 8, '#1a1730'); rect(g, x + 7, y, w2 - 14, 1, '#6a648c'); for (let k = 0; k < 4; k++) rect(g, x + 10 + k * 4, y + 4, 2, 2, r() > .3 ? '#4aF07a' : '#ffb02e'); } };
    tw(4, 34, 112); tw(214, 36, 96); tw(40, 26, 150); tw(192, 26, 140); for (const [x, y] of [[20, 90], [232, 74]]) { rect(g, x, y, 1, 16, '#c8c0e0'); rect(g, x + 1, y, 13, 8, '#e0342f'); G.spark(g, x + 6, y + 4, 3, '#ffe9b0'); }
  } else { // LATENT SPACE
    G.bands(g, 0, 0, 256, 224, ['#05030f', '#0a0620', '#120a34', '#1c0f48', '#2a1458']); for (let i = 0; i < 70; i++) disc(g, 128 + (r() - .5) * 270, 120 + (r() - .5) * 110 + sin(i) * 10, 4 + r() * 13, ['#241050', '#341464', '#4a1a70', '#1c1a5c'][r() * 4 | 0]); for (let i = 0; i < 130; i++) rect(g, r() * 256, r() * 224, 1, 1, ['#fff', '#8fa8ff', '#ffb8e0', '#6a5aa8'][r() * 4 | 0]);
    g.drawImage(orb('#E0693F', 24), 4, 128); for (let x = -36; x < 37; x++) { const y = sqrt(max(0, 1 - x * x / 1300)) * 7; rect(g, 28 + x, 152 + y, 1, 2, '#ffd8a0'); if (abs(x) > 23) rect(g, 28 + x, 152 - y, 1, 2, '#c8946a'); } g.drawImage(orb('#3a9ab8', 14), 214, 40); g.drawImage(orb('#8a7ab0', 8), 238, 88); for (const [x, y] of [[212, 150], [236, 176], [18, 60], [44, 96]]) G.spark(g, x, y, 5, '#ffe9b0'); text(g, 'KING - MAN', 224, 118, { small: true, align: 'center', color: '#6a5ab8' }); text(g, '+ WOMAN =', 224, 126, { small: true, align: 'center', color: '#6a5ab8' }); text(g, 'CLAWD', 224, 134, { small: true, align: 'center', color: '#b8a8ff' });
  }
  // the well: tinted glass with a quiet quilt pattern, pipes for walls
  g.fillStyle = 'rgba(12,8,34,.74)'; g.fillRect(BX, 0, BW, 224); for (let y = TOP; y < DEADY; y += 16) for (let x = BX; x < BX + BW; x += 16) { g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 8; i++) { g.fillRect(x + i, y + 8 - i, 1, 1); g.fillRect(x + 8 + i, y + 1 + i, 1, 1); g.fillRect(x + i, y + 8 + i, 1, 1); g.fillRect(x + 15 - i, y + 8 + i, 1, 1); } }
  const P = [['#2f7f3f', '#5cc05c', '#b8f0a0'], ['#1c6a94', '#40a8cc', '#b8f4ff'], ['#4a3a78', '#7a68b0', '#c8b8f0'], ['#6a2a78', '#b050b8', '#ffb8f8']][w]; for (const x of [BX - 7, BX + BW]) { rect(g, x - 1, 0, 9, 224, INK); rect(g, x, 0, 7, 224, P[1]); rect(g, x, 0, 1, 224, P[0]); rect(g, x + 1, 0, 2, 224, P[2]); rect(g, x + 5, 0, 2, 224, P[0]); for (let y = 30; y < 224; y += 46) { rect(g, x - 2, y - 1, 11, 9, INK); rect(g, x - 1, y, 9, 7, P[1]); rect(g, x - 1, y, 9, 2, P[2]); rect(g, x - 1, y + 5, 9, 2, P[0]); } }
  rect(g, BX, FLOOR, BW, 8, INK); rect(g, BX, FLOOR + 1, BW, 7, P[0]); rect(g, BX, FLOOR + 1, BW, 2, P[1]); for (let x = BX; x < BX + BW; x += 8) rect(g, x, FLOOR + 3, 1, 5, INK);
  return bgs[w] = c;
}
function ambient(g, w, t) {
  if (w === 0) for (let i = 0; i < 5; i++) { const x = (i * 61 + t * (.2 + i * .05)) % 290 - 16, y = 60 + i * 24 + sin(t * .04 + i) * 9; if (x > BX - 14 && x < BX + BW + 8) continue; const f = (t >> 2) + i & 1; rect(g, x, y, 1, 3, INK); rect(g, x - 2 - f, y - 1, 2 + f, 2, ['#ffcb4d', '#fff', '#ff9ac0'][i % 3]); rect(g, x + 1, y - 1, 2 + f, 2, ['#ffcb4d', '#fff', '#ff9ac0'][i % 3]); }
  else if (w === 1) { for (let i = 0; i < 12; i++) { const x = i & 1 ? 6 + i * 4 : 200 + i * 4, y = 224 - (t * (.3 + i % 4 * .14) + i * 47) % 224; G.frame(g, x + sin(y * .07) * 3, y, 3, 3, '#c8f4ff'); } for (let i = 0; i < 3; i++) { const d = i & 1 ? -1 : 1, x = d > 0 ? (t * .35 + i * 90) % 300 - 20 : 276 - (t * .28 + i * 70) % 300, y = 72 + i * 38 + sin(t * .03 + i) * 4; if (x > BX - 20 && x < BX + BW + 14) continue; const c = ['#ffb02e', '#ff7f9a', '#b8a8ff'][i]; for (let k = -3; k <= 3; k++) { const q = 7 - abs(k) * 1.7; rect(g, x - q, y + k, q * 2, 1, c); } for (let k = 0; k < 4; k++) rect(g, x - d * (7 + k) - (d < 0 ? 0 : 1), y - k, 2, k * 2 + 1, c); rect(g, x + d * 4, y - 1, 1, 2, INK); } }
  else if (w === 2) { for (let i = 0; i < 4; i++) { const x = (t * (.5 + i * .1) + i * 80) % 300 - 20, y = 24 + i * 13 + sin(t * .06 + i * 2) * 8, f = (t >> 3) + i & 1; if (x > BX - 14 && x < BX + BW + 8) continue; rect(g, x - 1, y, 3, 2, INK); rect(g, x - 5, y - (f ? 2 : -1), 4, 1, INK); rect(g, x + 2, y - (f ? 2 : -1), 4, 1, INK); } }
  else for (let i = 0; i < 2; i++) { const q = (t + i * 170) % 340; if (q < 34) { const x = i ? 200 + q : 60 - q * 1.6, y = 14 + i * 40 + q * 1.2; for (let k = 0; k < 6; k++) rect(g, x - (i ? k * 2 : -k * 2), y - k * 2, 2, 1, k < 2 ? '#fff' : '#8fa8ff'); } }
}
/* chunky title lettering */
const logos = {};
function logo(str, sc, c1, c2, out) { const k = str + sc + c1 + c2 + out; if (logos[k]) return logos[k]; const w = str.length * 6 * sc + 10, h = 8 * sc + 10, [a, g] = G.canvas(w, h), [o, d] = G.canvas(w, h); text(g, str, 5, 4, { scale: sc }); g.globalCompositeOperation = 'source-atop'; for (let y = 0; y < h; y++) { const q = clamp((y - 4) / (7 * sc), 0, 1); rect(g, 0, y, w, 1, y - 4 < sc ? G.shade(c1, .6) : q < .5 ? c1 : (q < .62 && y & 1) ? c1 : c2); } const s = G.tint(a, out), e = sc > 2 ? 2 : 1; d.drawImage(s, e + 1, e + 1); for (let x = -e; x <= e; x++) for (let y = -e; y <= e; y++) d.drawImage(s, x, y); d.drawImage(a, 0, 0); return logos[k] = o; }
const big = (g, s, y, sc = 3, c1 = '#fff2a0', c2 = '#ff9a2a', out = INK, x = 128) => { const im = logo(s, sc, c1, c2, out); g.drawImage(im, Math.round(x - im.width / 2), Math.round(y)); };

/* ================================================================ THE GAME */
const arrow = (() => { const rows = ['.....o.....', '....owo....', '...owrwo...', '..owrrrwo..', '.owrrrrrdo.', 'owrrrrrrrdo', 'ooooorrdooo', '....orrdo..', '....orrdo..', '....oyydo..', '....orrdo..', '....orrdo..', '....orrdo..', '....oyydo..', '....orrdo..', '....orrdo..', '....orrdo..', '....orrdo..'].map(r => r.length < 11 ? r + '.' : r); return G.sprite(rows, { o: INK, w: '#ffe9d0', r: '#E86A4A', d: '#9c3626', y: '#ffcb4d' }); })();
const xy = (r, c, drop) => [BX + 8 + c * 16 + (r & 1 ? 8 : 0), TOP + 8 + (r + drop) * RH];
const cols = r => r & 1 ? 7 : 8;
const near = (r, c) => { const o = r & 1 ? 0 : -1; return [[r, c - 1], [r, c + 1], [r - 1, c + o], [r - 1, c + o + 1], [r + 1, c + o], [r + 1, c + o + 1]]; };

function create(api) {
  const rnd = api.rand, pick = api.pick;
  let scene = 'title', t = 0, clock = 0, fade = 0, fadeTo = null, menu = 0, isBest = false;
  const cheat = { laser: false, faces: false };
  let S = null; // the running game
  const go = (n, fn) => { if (!fadeTo) { fadeTo = { n, fn }; fade = 1; } };
  const enter = (n, fn) => { scene = n; t = 0; fadeTo = null; if (fn) fn(); if (n === 'title') api.music(M.title); if (n === 'ending') api.music(M.end); if (n === 'over') api.music(null); };

  const newGame = (lvl, o = {}) => { S = { score: 0, conts: 0, lvl, demo: !!o.demo, pops: 0, shots: 0, bigDrop: 0, flawless: true }; loadRound(lvl); };
  function loadRound(l) {
    const R = l === 'dev' ? DEV : ROUNDS[l]; Object.assign(S, { lvl: l, name: R.n, world: l === 'dev' ? 3 : floor(l / 3), every: R.s + min(4, S.tries || 0), left: R.s + min(4, S.tries || 0), drop: 0, grid: [], a: 0, av: 0, ball: null, cur: null, next: null, load: 0, phase: 'ready', pt: 0, idle: 0, fx: [], falls: [], note: null, wob: 0, shake: 0, crank: 0, cheer: 0, time: 0, stock: null, hot: false, prop: 0, kick: 0, combo: 0, low: 0, queue: 0, goal: null });
    for (let r = 0; r < 16; r++) S.grid.push(Array(cols(r)).fill(null)); R.m.forEach((row, r) => { for (let c = 0; c < cols(r); c++) { const k = row[c]; if (k && k !== '.') S.grid[r][c] = { k, in: r * 3 + c * 2 }; } }); prune(true);
    S.cur = draw1(); S.next = S.tries ? '*' : draw1(); if (!S.demo) api.music(S.world < 2 && l !== 'dev' ? M.a : M.b);
  }
  const cells = fn => { for (let r = 0; r < S.grid.length; r++) for (let c = 0; c < cols(r); c++) if (S.grid[r][c]) fn(S.grid[r][c], r, c); };
  const at = (r, c) => r >= 0 && r < S.grid.length && c >= 0 && c < cols(r) ? S.grid[r][c] : null;
  function colours() { const m = {}; cells(b => { if (COL[b.k] && KINDS.includes(b.k)) m[b.k] = (m[b.k] || 0) + 1; }); return m; }
  const draw1 = () => { const m = colours(), k = Object.keys(m); if (!k.length) return pick(['c', 'b', 'y']); let n = 0; const ready = {}; cells((o, r, c) => { const b = near(r, c); if (m[o.k] && b.slice(4).some(([x, y]) => !at(x, y)) && b.some(([x, y]) => at(x, y) && at(x, y).k === o.k)) ready[o.k] = 4; }); const w = k.map(x => { const v = 2 + min(5, m[x]) + (ready[x] || 0); n += v; return v; }); let q = random() * n; for (let i = 0; i < k.length; i++) if ((q -= w[i]) <= 0) return k[i]; return k[0]; }; // only ever colours that are still up there, leaning kindly towards useful ones
  function recheck() { const m = colours(); if (!Object.keys(m).length) return; for (const n of ['cur', 'next']) if (S[n] && KINDS.includes(S[n]) && !m[S[n]]) S[n] = draw1(); }
  const solid = () => { let n = 0; cells(b => { if (KINDS.includes(b.k)) n++; }); return n; };

  /* ---- flight. trace() is shared by the real ball, the dotted guide and the demo player, so the guide never lies */
  const hits = (x, y) => { if (y <= TOP + 8 + S.drop * RH) return true; const r0 = floor((y - TOP - 8) / RH) - S.drop; for (let r = max(0, r0 - 1); r <= r0 + 2 && r < S.grid.length; r++) for (let c = 0; c < cols(r); c++) if (S.grid[r][c]) { const p = xy(r, c, S.drop); if ((p[0] - x) ** 2 + (p[1] - y) ** 2 < 176) return true; } return false; };
  function move(b, d) { b.x += b.vx * d; b.y += b.vy * d; if (b.x < BX + 8) { b.x = 2 * (BX + 8) - b.x; b.vx = abs(b.vx); return 1; } if (b.x > BX + BW - 8) { b.x = 2 * (BX + BW - 8) - b.x; b.vx = -abs(b.vx); return 1; } return 0; }
  function snap(x, y) { let best = null, bd = 1e9; const r0 = Math.round((y - TOP - 8) / RH) - S.drop; for (let r = max(0, r0 - 1); r <= r0 + 1; r++) for (let c = 0; c < cols(r); c++) if (!S.grid[r][c] && (r === 0 || near(r, c).some(([a, b]) => at(a, b)))) { const p = xy(r, c, S.drop), d = hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = [r, c]; } } return best; }
  function trace(a, dots) { const b = { x: LX, y: LY, vx: sin(a), vy: -cos(a) }; let n = 0, wall = 0; while (n++ < 400) { wall += move(b, 2.6); if (dots && n % 4 === 0) dots.push([b.x, b.y, wall]); if (hits(b.x, b.y) || b.y < 0) break; } return snap(b.x, b.y); }

  function flood(r, c, k) { const seen = new Set(), out = [], q = [[r, c]]; while (q.length) { const [a, b] = q.pop(), id = a * 10 + b, o = at(a, b); if (seen.has(id) || !o) continue; if (!(a === r && b === c) && o.k !== k && o.k !== '*') continue; seen.add(id); out.push([a, b]); for (const n of near(a, b)) q.push(n); } return out; }
  function hanging() { const seen = new Set(), q = []; for (let c = 0; c < 8; c++) if (S.grid[0][c]) q.push([0, c]); while (q.length) { const [r, c] = q.pop(), id = r * 10 + c; if (seen.has(id) || !at(r, c)) continue; seen.add(id); for (const n of near(r, c)) q.push(n); } return seen; }
  function prune(silent) { const keep = hanging(), out = []; cells((b, r, c) => { if (!keep.has(r * 10 + c)) out.push([r, c]); }); if (silent) for (const [r, c] of out) S.grid[r][c] = null; return out; }

  function land() {
    const b = S.ball, p = snap(b.x, b.y); S.ball = null; if (!p) return; const [r, c] = p, k = b.k; S.grid[r][c] = { k, pop: 6 }; api.tone({ wave: 'sine', f: 520, f2: 260, d: .07, v: .22 }); S.load = 10; S.kick = 0;
    let gone = []; const add = l => l.forEach(q => { if (!gone.some(o => o[0] === q[0] && o[1] === q[1])) gone.push(q); }); const mines = near(r, c).filter(([a, d]) => at(a, d) && at(a, d).k === 'X');
    const blast = (a, d) => { const [x, y] = xy(a, d, S.drop); S.fx.push({ k: 'boom', x, y, t: 0, L: 26 }); S.shake = 8; api.sfx('boom'); add([[a, d]]); cells((o, e, f) => { const [u, v] = xy(e, f, S.drop); if (hypot(u - x, v - y) < 36) { if (o.k === 'X' && !(e === a && f === d) && !gone.some(q => q[0] === e && q[1] === f)) { add([[e, f]]); blast(e, f); } else add([[e, f]]); } }); };
    if (k === 'X') blast(r, c); else if (k === '*') { add([[r, c]]); for (const [a, d] of near(r, c)) { const o = at(a, d); if (o && KINDS.includes(o.k)) add(flood(a, d, o.k).filter(([e, f]) => S.grid[e][f].k === o.k)); } if (gone.length < 2) gone = []; }
    else { const m = flood(r, c, k); if (m.length >= 3) add(m); } if (mines.length && k !== 'X') { blast(...mines[0]); }
    const popped = gone.length; let i = 0; for (const [a, d] of gone) { const o = S.grid[a][d]; if (!o) continue; const [x, y] = xy(a, d, S.drop); S.fx.push({ k: 'pop', x, y, t: -(i++) * 2, L: 16, c: o.k }); S.grid[a][d] = null; }
    const loose = popped ? prune() : [], left = solid(); if (popped && !left) cells((o, a, d) => { if (!loose.some(q => q[0] === a && q[1] === d)) loose.push([a, d]); }); // no colours left: the legacy code falls over by itself
    for (const [a, d] of loose) { const o = S.grid[a][d]; if (!o) continue; const [x, y] = xy(a, d, S.drop); S.falls.push({ k: o.k, x, y, vx: rnd(-1.1, 1.1), vy: rnd(-1.6, 0), t: 0 }); S.grid[a][d] = null; }
    if (popped) {
      S.pops += popped + loose.length; S.combo++; const dp = loose.length ? 20 * 2 ** min(10, loose.length - 1) : 0, pt = popped * 10 * (1 + min(9, S.combo - 1)); S.score += pt + dp; const [x, y] = xy(r, c, S.drop); S.fx.push({ k: 'num', x, y: y - 4, t: 0, L: 40, s: String(pt), c: '#fff' }); if (dp) S.fx.push({ k: 'num', x: clamp(loose.reduce((q, o) => q + xy(o[0], o[1], 0)[0], 0) / loose.length, 84, 172), y: 172, t: -14, L: 70, s: String(dp), c: '#ffe95a', big: loose.length > 3 });
      for (let j = 0; j < min(9, popped); j++) api.tone({ wave: 'pulse25', f: 520 * 2 ** (j / 7 + min(5, S.combo - 1) / 12), f2: 1100 * 2 ** (j / 7), d: .07, v: .15, delay: j * .035 }); if (loose.length) for (let j = 0; j < min(8, loose.length); j++) api.tone({ wave: 'tri', f: 900 * 2 ** (-j / 6), f2: 300 * 2 ** (-j / 6), d: .16, v: .16, delay: .12 + j * .05 });
      S.cheer = loose.length > 3 ? 70 : 34; S.bigDrop = max(S.bigDrop, loose.length);
      if (loose.length >= 12) { note("YOU'RE ABSOLUTELY RIGHT!"); if (!S.demo) api.say("You're absolutely right!", { pitch: 1.4 }); } else if (loose.length >= 7) note(pick(['GARBAGE COLLECTED!', 'SHIP IT!', 'TOKENS SAVED!'])); else if (popped >= 7) note('GREAT BATCH!');
      if (left && !S.stock) { if (loose.length >= 8) S.stock = '*'; else if (popped >= 7 || S.combo === 5) S.stock = 'X'; if (S.stock) { S.next = S.stock; S.stock = null; api.sfx('powerup'); note(S.next === '*' ? 'WILDCARD * READY' : 'RM -RF READY'); } }
    } else S.combo = 0;
    recheck(); if (!left) { win(); return; }
    if (--S.left <= 0) { S.left = S.every; S.drop++; S.shake = 7; api.sfx('door'); api.tone({ wave: 'square', f: 70, f2: 45, d: .3, v: .3 }); note('COMPACTING CONVERSATION...', 80); }
    let low = 0; cells((o, a) => { low = max(low, a + S.drop); }); S.low = low; if (low >= DEADROW) { lose(); return; } const hot = low >= DEADROW - 2; if (hot !== S.hot && !S.demo) { S.hot = hot; api.music(hot ? M.hot : S.world < 2 && S.lvl !== 'dev' ? M.a : M.b); }
  }
  const note = (s, L = 70) => { S.note = { s, t: L }; };
  function win() { S.phase = 'clear'; S.pt = 0; const sec = S.time / 60; S.bonus = sec <= 6 ? 50000 : max(0, Math.round((75 - sec) / 69 * 50000 / 100)) * 100; S.score += S.bonus; if (!S.demo) { api.music(M.win, { loop: false }); if (S.lvl !== 'dev' && S.lvl + 1 < ROUNDS.length) api.save.set('round', max(api.save.get('round', 0), S.lvl + 1)); if (S.lvl === 3) api.toast('Semicolon removed. The build is now broken.'); } }
  function lose() { S.phase = 'dead'; S.pt = 0; S.flawless = false; if (!S.demo) { api.music(M.lose, { loop: false }); api.say('Context window exceeded', { pitch: .3 }); } }
  function fire() { if (S.ball || S.load > 0 || S.phase !== 'aim') return; S.ball = { x: LX, y: LY, vx: sin(S.a) * SPEED, vy: -cos(S.a) * SPEED, k: S.cur }; S.cur = null; S.shots++; S.idle = 0; S.kick = 8; api.tone({ wave: 'pulse25', f: 240, f2: 700, d: .12, v: .2 }); api.tone({ wave: 'noise', f: 2400, d: .05, v: .1 }); }

  /* the demo player (also used by the test bot): try many angles, keep the most destructive */
  function best(kk) {
    let bs = -1e9, ba = 0; const k = kk || S.cur; for (let i = -38; i <= 38; i++) { const a = i / 38 * 1.3, p = trace(a); if (!p) continue; const [r, c] = p; if (r + S.drop >= DEADROW) continue; S.grid[r][c] = { k }; let sc = -r * .6 - abs(i) * .004; if (k === '*' || k === 'X') { sc += near(r, c).filter(([x, y]) => at(x, y)).length * 3; } else { const m = flood(r, c, k); if (m.length >= 3) { const sv = m.map(([x, y]) => S.grid[x][y]); m.forEach(([x, y]) => { S.grid[x][y] = null; }); const l = prune().length; m.forEach(([x, y], j) => { S.grid[x][y] = sv[j]; }); sc += 12 + m.length + l * 2.2; } else sc += m.length * 3 - near(r, c).filter(([x, y]) => at(x, y) && at(x, y).k !== k).length * .5; if (near(r, c).some(([x, y]) => at(x, y) && at(x, y).k === 'X')) sc += 14; } S.grid[r][c] = null; if (sc > bs) { bs = sc; ba = a; } } return ba;
  }

  function control() {
    if (S.demo) { if (S.goal == null && !S.ball && S.load <= 0) S.goal = best() + rnd(-.02, .02); if (S.goal != null) { const d = S.goal - S.a; S.a += clamp(d, -.03, .03); S.crank += clamp(d, -.03, .03) * 6; if (abs(d) < .004 && S.idle > 24) { fire(); S.goal = null; } } return; }
    const h = api.held, m = api.mouse, d = h('left') ? -1 : h('right') ? 1 : 0; if (d) { S.av = min(1, S.av < .2 ? .2 : S.av + .06); const v = d * (h('l') || h('r') || h('down') ? .008 : .034 * S.av); S.a = clamp(S.a + v, -MAXA, MAXA); S.crank += v * 6; S.mouseAim = false; if (clock % 5 === 0) api.tone({ wave: 'square', f: 300 + S.a * 60, d: .015, v: .05 }); } else S.av = 0;
    if (h('up') && !d) { S.a *= .8; }
    if (m.moved && m.over) { m.moved = false; S.mouseAim = true; } if (S.mouseAim && m.over) { const q = clamp(Math.atan2(m.x - LX, LY - m.y), -MAXA, MAXA); S.crank += (q - S.a) * 6; S.a = m.y > LY + 8 ? S.a : q; }
    if (S.load <= 0 && !S.ball && api.pressed('a') && S.next && S.cur) { [S.cur, S.next] = [S.next, S.cur]; S.load = 6; api.sfx('move'); }
    if (api.pressed('b') || m.pressed && m.over) { if (S.ball || S.load > 0) S.queue = 14; else fire(); } else if (S.queue > 0) { S.queue--; if (!S.ball && S.load <= 0) { fire(); S.queue = 0; } }
  }
  function play() {
    S.pt++; if (S.shake > 0) S.shake *= .85; if (S.cheer > 0) S.cheer--; if (S.kick > 0) S.kick--; if (S.note && --S.note.t <= 0) S.note = null;
    for (const f of S.fx) f.t++; S.fx = S.fx.filter(f => f.t < f.L); for (const f of S.falls) { f.t++; f.vy += .28; f.x += f.vx; f.y += f.vy; if (f.x < BX + 8 || f.x > BX + BW - 8) { f.vx *= -1; f.x = clamp(f.x, BX + 8, BX + BW - 8); } if (f.y > FLOOR - 7 && !f.b) { f.b = 1; f.vy *= -.35; f.y = FLOOR - 7; } else if (f.y > FLOOR - 7 && f.b) { f.dead = 1; S.fx.push({ k: 'pop', x: f.x, y: f.y, t: 0, L: 12, c: f.k }); } } S.falls = S.falls.filter(f => !f.dead); cells(b => { if (b.pop > 0) b.pop--; if (b.in > -8) b.in--; });
    if (S.phase === 'ready') { if (S.pt > 105 || S.pt > 34 && (api.pressed('b') || api.pressed('start')) && !S.demo) { S.phase = 'aim'; S.pt = 0; } return; }
    if (S.phase === 'aim') {
      S.time++; control(); if (S.load > 0) S.load--; if (!S.cur && S.load <= 0 && !S.ball) { S.cur = S.next; S.next = draw1(); recheck(); } if (!S.cur && S.load <= 9 && !S.ball) { S.cur = S.next; S.next = draw1(); recheck(); }
      if (S.ball) { S.idle = 0; for (let i = 0; i < 2 && S.ball; i++) { if (move(S.ball, .5)) api.tone({ wave: 'sine', f: 700, f2: 900, d: .04, v: .12 }); if (hits(S.ball.x, S.ball.y)) land(); } }
      else { S.idle++; if (!S.demo && S.idle > 420 && S.idle % 60 === 0) api.sfx('blip'); if (S.idle === 420 && !S.demo) api.say('Hurry up!', { pitch: 1.5, rate: 1.2 }); if (S.idle > 720) fire(); }
      return;
    }
    if (S.phase === 'clear') { if (S.demo) { if (S.pt > 150) go('title'); return; } if (S.pt > 230 || S.pt > 70 && api.pressed('b')) { if (S.lvl === 'dev') { go('title'); S.phase = 'gone'; return; } if (S.lvl + 1 >= ROUNDS.length) { S.phase = 'gone'; go('ending', () => { isBest = api.score(S.score); api.save.set('round', 0); api.complete(); }); } else { S.phase = 'gone'; const l = S.lvl + 1; go('play', () => { S.tries = 0; loadRound(l); }); } } return; }
    if (S.phase === 'dead') { if (S.demo && S.pt > 150) { go('title'); return; } if (S.pt === 90 && !S.demo) { S.phase = 'cont'; S.pt = 0; S.count = 9; } return; }
    if (S.phase === 'cont') { if (S.pt % 66 === 0) { S.count--; api.sfx('blip'); } if (api.pressed('a')) { S.count--; api.sfx('blip'); } if (api.pressed('b') || api.pressed('start')) { api.sfx('coin'); S.conts++; S.tries = (S.tries || 0) + 1; S.phase = 'gone'; const l = S.lvl; go('play', () => { S.score = floor(S.score / 2 / 10) * 10; loadRound(l); }); } else if (S.count < 0) { S.count = 0; S.phase = 'gone'; isBest = api.score(S.score); go('over', () => api.sfx('lose')); } }
  }
  function update() {
    clock++; t++; if (fadeTo) { if (++fade === 16) { const q = fadeTo; enter(q.n, q.fn); fade = -16; } return; } if (fade < 0) fade++;
    const ok = api.pressed('b') || api.pressed('start') || api.mouse.pressed && api.mouse.over;
    if (scene === 'title') { const sv = api.save.get('round', 0); if (sv && (api.pressed('up') || api.pressed('down'))) { menu ^= 1; api.sfx('move'); t = 20; } if (!sv) menu = 0; if (ok && t > 8) { api.sfx('select'); const l = menu ? sv : 0; go('play', () => newGame(l)); } else if (t > 780) go('demo', () => newGame(pick([0, 2, 4, 6, 9]), { demo: true })); }
    else if (scene === 'demo') { if (ok || t > 1500) go('title'); else play(); } else if (scene === 'play') play();
    else if (scene === 'over') { if (t > 420 || t > 40 && ok) go('title'); } else if (scene === 'ending') { if (t > 1500 || t > 160 && ok) go('title'); }
  }

  /* ================================================================ DRAWING */
  const orbAt = (g, k, x, y, sc) => { const im = cheat.faces && KINDS.includes(k) ? faceOrb(k) : k === '*' ? orb('*', 8, clock >> 3 & 1 ? .5 : 0) : orb(k); if (sc && sc !== 1) { const w = Math.round(16 * sc); g.drawImage(im, Math.round(x - w / 2), Math.round(y - w / 2), w, w); } else g.drawImage(im, Math.round(x - 8), Math.round(y - 8)); };
  const plate = (g, x, y, w, h) => { rect(g, x, y, w, h, INK); rect(g, x + 1, y + 1, w - 2, h - 2, '#fff6d8'); rect(g, x + 2, y + 2, w - 4, h - 4, '#3a2468'); rect(g, x + 2, y + 2, w - 4, 1, '#5a3c98'); };
  function drawPlay(g) {
    g.save(); if (S.shake > .6) g.translate(0, Math.round((random() - .5) * S.shake)); g.drawImage(backdrop(S.world), 0, 0); ambient(g, S.world, clock);
    // the ceiling: a compactor on two pistons
    const cy = TOP + S.drop * RH; if (S.drop > 0) { rect(g, BX, 0, BW, cy, '#1a1430'); for (const x of [84, 164]) { rect(g, x - 1, 0, 10, cy, INK); rect(g, x, 0, 8, cy, '#8a94b0'); rect(g, x + 1, 0, 2, cy, '#e8f0ff'); rect(g, x + 6, 0, 2, cy, '#4a5270'); } } rect(g, BX, cy - 11, BW, 11, INK); rect(g, BX, cy - 10, BW, 8, '#e0a030'); for (let x = 0; x < BW; x += 12) for (let i = 0; i < 6; i++) rect(g, BX + x + i, cy - 9 + i, min(6, BW - x - i), 1, '#3a2a1c'); rect(g, BX, cy - 10, BW, 1, '#ffe08a'); rect(g, BX, cy - 3, BW, 1, '#8a5a14');
    for (let x = BX; x < BX + BW; x += 8) rect(g, x + (clock >> 3 & 7), DEADY, 4, 1, S.hot ? (clock & 8 ? '#ff5a3a' : '#ffcb4d') : 'rgba(255,255,255,.35)');
    const aim = S.phase === 'aim'; if (aim && !S.ball && S.cur && (cheat.laser || S.lvl === 'dev' || S.lvl < 6 || S.demo)) { const d = []; const p = trace(S.a, d), lim = cheat.laser || S.lvl < 3 ? 99 : S.lvl < 5 ? 14 : 8; d.forEach(([x, y], i) => { if (i < lim && i > 0) rect(g, x - 1, y - 1, (i + (clock >> 3)) % 3 ? 2 : 3, (i + (clock >> 3)) % 3 ? 2 : 3, (i + (clock >> 3)) % 3 ? 'rgba(255,255,255,.6)' : '#fff'); }); if (p && lim > 50) { const q = xy(p[0], p[1], S.drop); g.globalAlpha = .35; orbAt(g, S.cur, q[0], q[1]); g.globalAlpha = 1; } }
    const wob = aim && S.left <= 2 ? (S.left === 1 ? 1.4 : .7) : 0, dead = S.phase === 'dead' || S.phase === 'cont' || S.phase === 'gone' && S.low >= DEADROW;
    cells((b, r, c) => { let [x, y] = xy(r, c, S.drop); if (wob) x += Math.round(sin(clock * .9 + r) * wob); if (S.phase === 'ready' && b.in > 0) return; if (S.phase === 'ready' && b.in > -7) y -= (b.in + 7) * 1.5; if (dead && (S.phase !== 'dead' || S.pt > (DEADROW - r) * 5)) g.drawImage(grey(b.k), Math.round(x - 8), Math.round(y - 8)); else orbAt(g, b.k, x, y, b.pop > 0 ? 1 + (b.pop % 4 < 2 ? .1 : -.08) : 1); });
    for (const f of S.falls) orbAt(g, f.k, f.x, f.y);
    crew(g); if (S.ball) { orbAt(g, S.ball.k, S.ball.x, S.ball.y); }
    for (const f of S.fx) { if (f.t < 0) { if (f.k === 'pop') orbAt(g, f.c, f.x, f.y); continue; } const k = f.t / f.L; if (f.k === 'pop') { const c = COL[f.c] || '#fff'; if (k < .3) disc(g, f.x, f.y, 9 + k * 8, '#fff'); else for (let i = 0; i < 8; i++) { const a = i * PI / 4 + .2, r = 7 + k * 13; rect(g, f.x + cos(a) * r - 1, f.y + sin(a) * r - 1 + k * k * 8, k < .7 ? 3 : 2, k < .7 ? 3 : 2, i & 1 ? '#fff' : f.c === '*' ? '#ffe95a' : G.shade(c, .25)); } } else if (f.k === 'boom') { disc(g, f.x, f.y, 40 * (k < .4 ? k * 2.5 : 1), k < .25 ? '#fff' : k < .5 ? '#ffe95a' : 'rgba(255,120,40,' + (1 - k) + ')'); text(g, 'RM -RF', f.x, f.y - 2, { small: true, align: 'center', color: '#a01020' }); } }
    for (const f of S.fx) if (f.k === 'num' && f.t >= 0) text(g, f.s, clamp(f.x, 78, 178), f.y - f.t * .35, { align: 'center', color: f.big && clock & 4 ? '#fff' : f.c, outline: INK, scale: f.big ? 2 : 1 });
    g.restore(); hud(g);
    if (S.note && S.phase === 'aim') { const y = 150; const w = S.note.s.length * 4 + 10; rect(g, 128 - w / 2, y - 3, w, 11, INK); rect(g, 128 - w / 2 + 1, y - 2, w - 2, 9, '#fff6d8'); text(g, S.note.s, 128.5, y, { small: true, align: 'center', color: '#a02a4a' }); }
    if (S.phase === 'ready') { const s = S.pt, deep = ROUNDS[S.lvl] && ROUNDS[S.lvl].m.length > 5; if (deep && s > 24) { rect(g, BX, 86, BW, 44, 'rgba(12,8,34,.78)'); rect(g, BX, 86, BW, 1, '#ffcb4d'); rect(g, BX, 129, BW, 1, '#ffcb4d'); } if (s < 72) { big(g, S.lvl === 'dev' ? 'ROUND ?' : 'ROUND ' + (S.lvl + 1), 92, 2); const n = S.name; text(g, n, 128, 118, { align: 'center', small: n.length > 19, outline: INK, color: '#fff' }); if (S.lvl === 0) text(g, 'POP 3 OF A KIND', 128, 136, { align: 'center', color: '#ffe95a', outline: INK }); } else big(g, 'GO!', 96, 4, '#a0ffb0', '#2fc060'); }
    if (S.phase === 'clear' && S.pt > 20) { big(g, 'ROUND', 58, 3, '#a0f0ff', '#3a8aff'); big(g, 'CLEAR', 84, 3, '#a0f0ff', '#3a8aff'); text(g, 'TIME  ' + (S.time / 60).toFixed(1) + 's', 128, 116, { align: 'center', outline: INK }); if (S.pt > 50) text(g, 'BONUS ' + S.bonus, 128, 130, { align: 'center', color: '#ffe95a', outline: INK }); if (S.pt > 70 && clock & 16) text(g, api.btn('b') + ' NEXT', 128, 150, { align: 'center', color: '#fff', outline: INK }); }
    if (S.phase === 'dead' && S.pt > 40 || S.phase === 'cont') { rect(g, BX, 54, BW, 92, 'rgba(12,4,24,.8)'); big(g, 'CONTEXT', 58, 2, '#ffc0b0', '#e03a3a'); big(g, 'EXCEEDED', 76, 2, '#ffc0b0', '#e03a3a'); if (S.phase === 'cont') { text(g, 'CONTINUE? ' + max(0, S.count), 128, 104, { align: 'center', color: '#ffe95a', outline: INK }); text(g, api.btn('b') + ' INSERT TOKEN', 128, 119, { align: 'center', color: clock & 16 ? '#fff' : '#b8a8d8' }); text(g, ['TIP: BANK SHOTS OFF THE WALLS', 'TIP: ' + api.btn('a') + ' SWAPS YOUR BUBBLE', 'TIP: DROPS BEAT POPS', 'TIP: HAVE YOU TRIED BLOWING ON IT'][S.conts % 4], 128, 135, { small: true, align: 'center', color: '#8fd0ff' }); } }
    if (scene === 'demo') { if (clock & 32) text(g, 'DEMO - INSERT TOKEN', 128, 10, { align: 'center', small: true, color: '#fff', outline: INK }); }
  }
  function crew(g) { // two Clawds, one crank, no complaints
    const dead = S.phase === 'dead' || S.phase === 'cont', won = S.phase === 'clear', hurry = S.phase === 'aim' && S.idle > 420, turn = abs(S.crank - (S._c || 0)) > .001; S._c = S.crank;
    // launcher
    rect(g, 108, 208, 40, 10, INK); rect(g, 109, 209, 38, 8, '#6a7090'); rect(g, 109, 209, 38, 2, '#aab4d0'); rect(g, 109, 215, 38, 2, '#3a4060'); disc(g, LX, 198, 16, INK); for (let i = 0; i < 12; i++) { const a = S.a + i * PI / 6; rect(g, LX + cos(a) * 16 - 2, 198 + sin(a) * 16 - 2, 4, 4, INK); rect(g, LX + cos(a) * 15 - 1, 198 + sin(a) * 15 - 1, 3, 3, '#ffcb4d'); } disc(g, LX, 198, 14, '#c88a1c'); disc(g, LX, 197, 13, '#ffcb4d'); disc(g, LX, 198, 11, '#7a4a12'); disc(g, LX, 198, 10, '#2a1a3a');
    g.save(); g.translate(LX, LY); g.rotate(S.a); g.drawImage(arrow, -6, -31 + (S.kick > 4 ? 4 : 0)); g.restore(); if (S.cur && !S.ball) { const k = S.load > 0 ? S.load / 10 : 0; orbAt(g, S.cur, LX + k * 20, LY + k * 13 - sin(k * PI) * 9); }
    // crank and Clawd A
    const ca = S.crank * 1.6, cx = 109, cyy = 206; disc(g, cx, cyy, 5, INK); disc(g, cx, cyy, 4, '#aab4d0'); G.line(g, cx, cyy, cx + cos(ca) * 8, cyy + sin(ca) * 8, INK, 3); G.line(g, cx, cyy, cx + cos(ca) * 8, cyy + sin(ca) * 8, '#e8f0ff', 2); disc(g, cx + cos(ca) * 8, cyy + sin(ca) * 8, 2, '#e0342f');
    const eye = dead ? 'x' : S.hot ? 'big' : won || S.cheer ? 'happy' : (clock % 190 < 7 ? 'shut' : S.a < -.3 ? 'left' : S.a > .3 ? 'right' : 'up');
    G.clawd(g, 88, FLOOR, { scale: 2, pose: dead ? 'hurt' : won || S.cheer > 0 ? 'cheer' : turn ? 'walk' : 'stand', frame: turn ? floor(abs(S.crank * 3)) : clock >> 4, eyes: eye, hat: 'cap', hatColor: '#3f8fe0' });
    G.clawd(g, 171, FLOOR - (S.load > 5 ? 3 : 0) - (won ? abs(sin(clock * .2)) * 8 : 0), { scale: 2, face: -1, pose: dead ? 'hurt' : won || S.cheer > 0 || hurry ? 'cheer' : S.load > 0 ? 'jump' : 'stand', frame: clock >> 3, eyes: eye === 'left' ? 'right' : eye === 'right' ? 'left' : eye, hat: 'cap', hatColor: '#e0527a' });
    if (S.next && !won) { orbAt(g, S.next, 149, FLOOR - 8 + (S.load > 5 ? -2 : 0)); } if (S.hot && !dead) for (const x of [76, 184]) rect(g, x, 194 + (clock >> 2) % 9, 2, 3, '#9fe0ff');
    if (hurry) { const j = clock & 8 ? 1 : 0; rect(g, 170, 180, 2, 16, '#6a4a2a'); rect(g, 134, 164 + j, 58, 18, INK); rect(g, 135, 165 + j, 56, 16, clock & 8 ? '#ffe95a' : '#ff7a5a'); text(g, 'HURRY UP!', 163, 170 + j, { align: 'center', color: INK, small: false }); const n = Math.ceil((720 - S.idle) / 60); big(g, String(n), 118, 4, '#ffe0d0', '#ff3a2a'); }
  }
  function hud(g) {
    plate(g, 2, 3, 52, 40); text(g, 'SCORE', 28, 8, { small: true, align: 'center', color: '#ffb8d8' }); text(g, String(S.score).padStart(6, '0'), 28.5, 15, { align: 'center' }); text(g, 'BEST', 28, 27, { small: true, align: 'center', color: '#ffb8d8' }); text(g, String(max(S.score, api.best())), 28.5, 34, { small: true, align: 'center', color: '#ffe95a' });
    plate(g, 202, 3, 52, 46); text(g, 'ROUND', 228, 8, { small: true, align: 'center', color: '#8fe0ff' }); text(g, S.lvl === 'dev' ? '?' : String(S.lvl + 1), 228, 15, { align: 'center', scale: 2 }); text(g, G.wrap(S.name, 11), 228.5, S.name.length > 11 ? 33 : 36, { small: true, align: 'center', color: '#ffe95a' });
    plate(g, 202, 52, 52, 27); const n = S.left; text(g, 'COMPACT IN', 228.5, 57, { small: true, align: 'center', color: n <= 2 && clock & 8 ? '#ff7a5a' : '#8fe0ff' }); const pw = min(5, floor(46 / S.every)); for (let i = 0; i < S.every; i++) { const x = Math.round(228 - S.every * pw / 2) + i * pw; rect(g, x, 66, pw - 1, 8, INK); rect(g, x, 66, max(2, pw - 2), 7, i < n ? (n <= 2 ? '#ff5a3a' : n < 5 ? '#ffcb4d' : '#5CF28a') : '#2a1a4a'); }
    if (S.combo > 1) text(g, 'CHAIN ' + S.combo, 28, 48, { small: true, align: 'center', color: '#fff', outline: INK });
  }
  const WORD = 'BOBBLE';
  function drawTitle(g) {
    g.drawImage(titleBg(), 0, 0); ambient(g, 0, clock); for (let i = 0; i < 14; i++) { const y = 240 - (clock * (.3 + (i % 5) * .09) + i * 53) % 270, x = (i * 67) % 256 + sin(clock * .02 + i) * 9; const r = 5 + i % 4 * 2; g.globalAlpha = .55; g.drawImage(orb(COL[KINDS[i % 8]], r), Math.round(x - r), Math.round(y - r)); g.globalAlpha = 1; }
    const d = clamp(t / 26, 0, 1); big(g, 'TOKEN', 8 - (1 - d) * 70, 5, '#fff6a0', '#ff8a2a', '#5a1440');
    [...WORD].forEach((c, i) => { const k = clamp((t - 12 - i * 5) / 16, 0, 1), y = lerp(-40, 76, k) + (k >= 1 ? -abs(sin(clock * .05 - i * .6)) * 7 : 0), x = 33 + i * 38; const o = orb(COL['cbgykt'[i]], 20); disc(g, x + 2, y + 3, 20, 'rgba(20,10,60,.35)'); g.drawImage(o, x - 20, Math.round(y - 20)); text(g, c, x + 1.5, y - 10, { scale: 3, align: 'center', color: '#fff', outline: '#4a1450' }); });
    const sv = api.save.get('round', 0), st = 'PUSH ' + (api.input.touch ? 'START' : api.btn('start')) + (clock % 700 > 560 ? ' BUTTTON' : ' BUTTON'); const opts = sv ? ['NEW GAME', 'CONTINUE ROUND ' + (sv + 1)] : [st]; rect(g, 58, 106, 140, sv ? 32 : 20, 'rgba(30,14,70,.78)'); opts.forEach((s, i) => text(g, s, 128, 112 + i * 13, { align: 'center', color: menu === i ? (clock & 16 ? '#fff' : '#ffe95a') : '#a89ad0', shadow: INK })); if (sv) text(g, '>', 64, 112 + menu * 13, { color: '#ffe95a' });
    G.clawd(g, 58, 192, { scale: 4, pose: 'cheer', frame: clock >> 4, hat: 'cap', hatColor: '#3f8fe0' }); G.clawd(g, 198, 192, { scale: 4, face: -1, pose: 'cheer', frame: (clock >> 4) + 1, hat: 'cap', hatColor: '#e0527a' }); const by = 176 - abs(sin(clock * .06)) * 24; g.drawImage(orb('#E0693F', 14), 114, Math.round(by - 14)); G.spark(g, 128, by, 7, '#fff', clock * .03);
    rect(g, 0, 198, 256, 26, '#241048'); rect(g, 0, 198, 256, 1, '#ffcb4d'); text(g, api.btn('left') + '/' + api.btn('right') + ' AIM   ' + api.btn('b') + ' SHOOT   ' + api.btn('a') + ' SWAP', 128, 203, { small: true, align: 'center', color: '#fff' }); text(g, 'BEST ' + api.best(), 6, 214, { small: true, color: '#ffe95a' }); text(g, '(C) 1994-ISH  ALL RIGHTS REVERSED', 250, 214, { small: true, align: 'right', color: '#a89ad0' });
  }
  let tb = null; const titleBg = () => { if (tb) return tb; const [c, g] = G.canvas(256, 224); G.bands(g, 0, 0, 256, 170, ['#3a4ad0', '#5a72e8', '#7f9cf4', '#aac4fa', '#d8e6fc']); for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(255,255,255,.13)'; const a = i * PI / 7; g.beginPath(); g.moveTo(128, 90); g.lineTo(128 + cos(a) * 300, 90 + sin(a) * 300); g.lineTo(128 + cos(a + .22) * 300, 90 + sin(a + .22) * 300); g.fill(); } for (const [b, a, f, col, lit] of [[154, 10, .03, '#6ac87a', '#98e4a0'], [172, 8, .05, '#3f9f55', '#6acb68']]) for (let x = 0; x < 256; x++) { const y = b + sin(x * f + b) * a; rect(g, x, y, 1, 90, col); rect(g, x, y, 1, 3, lit); if (x & 1) rect(g, x, y + 3, 1, 1, lit); } return tb = c; };
  function drawEnding(g) {
    g.drawImage(titleBg(), 0, 0); const up = min(t * .25, 60); for (let i = 0; i < 26; i++) { const r = 6 + i % 5 * 2, y = 250 - (t * (.5 + i % 4 * .13) + i * 41) % 290, x = (i * 53) % 256 + sin(t * .03 + i) * 8; g.drawImage(orb(COL[KINDS[i % 8]], r), Math.round(x - r), Math.round(y - r)); }
    for (const [x, s, hc] of [[92, 1, '#3f8fe0'], [164, -1, '#e0527a']]) { const y = 170 - up + sin(t * .05 + s) * 4; g.globalAlpha = .4; g.drawImage(orb('#bfe8ff', 32), x - 32, Math.round(y - 32)); g.globalAlpha = 1; G.clawd(g, x, y + 14, { scale: 3, face: s, pose: 'cheer', frame: t >> 4, hat: 'cap', hatColor: hc }); rect(g, x - 20, y - 22, 8, 3, '#fff'); rect(g, x - 23, y - 18, 3, 6, '#fff'); }
    big(g, 'ALL CLEAR!', 6, 3); rect(g, 14, 146, 228, 72, INK); rect(g, 15, 147, 226, 70, '#fff6d8'); rect(g, 17, 149, 222, 66, '#3a2468'); const s = "The context window is empty, and\nso light it floats. The two Clawds\nwave goodbye, then remember they\nleft the crank running."; text(g, s.slice(0, max(0, (t - 40) * .7 | 0)), 26, 154, { lh: 11 }); if (t > 230) text(g, 'SCORE ' + S.score + '  POPS ' + S.pops + (isBest ? '  NEW BEST!' : ''), 128, 203, { align: 'center', color: '#ffe95a', small: true }); 
  }
  function drawOver(g) { g.drawImage(backdrop(3), 0, 0); rect(g, 0, 0, 256, 224, 'rgba(8,4,20,.82)'); big(g, 'GAME OVER', 50, 4, '#ffc0d8', '#d02a6a'); G.clawd(g, 92, 150, { scale: 3, pose: 'sleep', hat: 'cap', hatColor: '#3f8fe0' }); G.clawd(g, 164, 150, { scale: 3, pose: 'sleep', face: -1, hat: 'cap', hatColor: '#e0527a' }); text(g, 'z', 116, 116 - (clock >> 4) % 6, { color: '#fff' }); text(g, 'Z', 186, 112 - (clock >> 4) % 7, { color: '#fff' }); text(g, 'This conversation is full.\nStart a new one to keep popping.', 128, 164, { align: 'center', color: '#d8c8f8', lh: 12 }); text(g, 'SCORE ' + S.score + (isBest ? '  NEW BEST!' : ''), 128, 196, { align: 'center', color: '#ffe95a' }); }
  function draw(g) {
    if (scene === 'title') drawTitle(g); else if (scene === 'play' || scene === 'demo') drawPlay(g); else if (scene === 'ending') drawEnding(g); else drawOver(g);
    if (fade) { const k = (fadeTo ? fade : -fade) / 16; for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) { const q = clamp(k * 1.9 - (x + y) / 16 * .9, 0, 1); if (q > 0) disc(g, x * 32, y * 32, q * 24, INK); } }
  }
  api.music(M.title);
  return {
    update, draw, canPause: () => scene === 'play' && !fadeTo && (S.phase === 'aim' || S.phase === 'ready' && S.pt < 30),
    cheat(id) {
      if (id === 'konami') { cheat.faces = !cheat.faces; api.toast(cheat.faces ? 'Every bubble is now a Clawd. They are fine with this.' : 'The Clawds have left the bubbles.'); if (cheat.faces && S && scene === 'play') S.next = '*'; }
      if (id === 'laser') { cheat.laser = !cheat.laser; api.toast(cheat.laser ? 'Laser guide ON. Extended thinking for aiming.' : 'Laser guide OFF.'); }
      if (id === 'dev') { api.toast('You found /dev/room. The programmers left snacks.'); fadeTo = null; go('play', () => newGame('dev')); }
    },
    debug: {
      goto(n, l) { fadeTo = null; fade = 0; if (n === 'play') enter('play', () => newGame(l == null ? 0 : l)); else if (n === 'demo') enter('demo', () => newGame(l || 0, { demo: true })); else if (n === 'win') enter('ending', () => { if (!S) newGame(0); S.demo = false; isBest = api.score(S.score); api.music(M.end); api.complete(); }); else if (n === 'lose') { enter('play', () => newGame(l || 0)); S.low = DEADROW; lose(); } else { if (!S) newGame(0); enter(n); } },
      set(o) { Object.assign(S, o); }, best: k => best(k), rounds: () => ROUNDS.map((R, i) => { newGame(i); let n = 0; cells(() => n++); const full = R.m.join('').replace(/\./g, '').length; return { i, bad: R.m.map((x, r) => x.length !== cols(r) ? r + ':' + x.length : '').filter(Boolean).join(), n, full }; }),
      state() { const m = S && colours(); return { scene, t, phase: S && S.phase, lvl: S && S.lvl, score: S && S.score, a: S && S.a, cur: S && S.cur, next: S && S.next, ball: !!(S && S.ball), load: S && S.load, left: S && S.left, drop: S && S.drop, low: S && S.low, grid: S && S.grid.map(r => r.map(b => b ? b.k : '.').join('')), every: S && S.every, colours: m, solid: S ? solid() : 0, time: S && S.time, idle: S && S.idle, conts: S && S.conts, count: S && S.count }; }
    }
  };
}

SS.register({
  id: 'bobble', title: 'Token Bobble', homage: 'Puzzle Bobble (Bust-a-Move)', year: 1994, genre: 'Puzzle', plastic: '#3f8f7a',
  blurb: 'Point! Crank! POP! Two tiny Clawds versus one very full context window. Now with 40% more semicolon!',
  controls: [['left/right', 'Turn the crank'], ['b', 'Shoot'], ['a', 'Swap with next bubble'], ['down', 'Hold for fine aim'], ['up', 'Straighten up']],
  cheats: [{ id: 'laser', code: 'up up left right a', name: 'Laser guide on every round' }, { id: 'dev', code: 'left left up select', name: '/dev/room' }],
  label(g, w, h) {
    G.bands(g, 0, 0, w, h, ['#1f3ab0', '#3558d8', '#5a86f0', '#8ab4f8', '#c0dcfc']); for (let i = 0; i < 16; i++) { g.fillStyle = i & 1 ? 'rgba(255,255,255,.2)' : 'rgba(255,220,90,.16)'; const a = i * PI / 8; g.beginPath(); g.moveTo(128, 110); g.lineTo(128 + cos(a) * 300, 110 + sin(a) * 300); g.lineTo(128 + cos(a + .2) * 300, 110 + sin(a + .2) * 300); g.fill(); }
    [[24, 96, 22, 'g'], [232, 92, 24, 'p'], [16, 160, 18, 'y'], [246, 156, 20, 'k'], [70, 104, 12, 't'], [190, 108, 13, 'b'], [128, 186, 30, 'w']].forEach(([x, y, r, k]) => { disc(g, x + 3, y + 4, r, 'rgba(10,10,60,.35)'); g.drawImage(orb(COL[k], r), x - r, y - r); });
    G.clawd(g, 72, 182, { scale: 5, pose: 'cheer', hat: 'cap', hatColor: '#3f8fe0' }); G.clawd(g, 188, 182, { scale: 5, pose: 'cheer', frame: 1, face: -1, hat: 'cap', hatColor: '#e0527a' }); g.drawImage(orb(COL.c, 24), 104, 92); G.spark(g, 128, 116, 14, '#fff');
    const im = logo('TOKEN', 5, '#fff6a0', '#ff8a2a', '#5a1440'); g.drawImage(im, 128 - im.width / 2, -1); [...'BOBBLE'].forEach((c, i) => { const x = 28 + i * 40, y = 64 + (i & 1 ? 5 : -2); disc(g, x + 2, y + 3, 21, 'rgba(20,10,60,.4)'); g.drawImage(orb(COL['cbgykt'[i]], 21), x - 21, y - 21); text(g, c, x + 1.5, y - 10, { scale: 3, align: 'center', color: '#fff', outline: '#4a1450' }); });
    rect(g, 0, h - 11, w, 11, '#241048'); text(g, '12 ROUNDS! 8 COLOURS! 1 CRANK!', w / 2, h - 8, { small: true, align: 'center', color: '#ffe95a' });
  },
  create
});
})();
