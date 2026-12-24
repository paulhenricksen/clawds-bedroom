/* THE LEGEND OF CLAWDIA: A LINK TO THE DOCS
   A top-down adventure in the 1991 manner: rain, a sword, a village, a locked castle and someone very confident inside it. */
(() => {
'use strict';
const G = SS.G, C = SS.C, W = 256, H = 224, TS = 16, INK = '#1a1420';

/* ------------------------------------------------------------ art helpers */
const hash = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const vnoise = (x, y, s) => { const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(X, Y, s) * (1 - u) + hash(X + 1, Y, s) * u) * (1 - v) + (hash(X, Y + 1, s) * (1 - u) + hash(X + 1, Y + 1, s) * u) * v; };
const rgbCache = {};
const rgb = h => rgbCache[h] || (rgbCache[h] = (() => { const n = parseInt(h.slice(1).length === 3 ? h.slice(1).replace(/./g, '$&$&') : h.slice(1), 16); return (255 << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0; })());
/* pix: paint a canvas one pixel at a time; fn(x,y) returns a colour or nothing */
const pix = (w, h, fn) => { const [c, g] = G.canvas(w, h), im = g.createImageData(w, h), d = new Uint32Array(im.data.buffer); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = fn(x, y); if (v) d[y * w + x] = rgb(v); } g.putImageData(im, 0, 0); return c; };
const outlined = (src, col = INK) => { const [c, g] = G.canvas(src.width + 2, src.height + 2), t = G.tint(src, col); for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(t, x, y); g.drawImage(src, 1, 1); return c; };
const mir = (rows, pal) => G.sprite(rows.map(r => r + [...r].reverse().join('')), pal);
/* actor: Clawd with a one pixel outline, so nobody gets lost on a sandy path */
const actors = new Map();
const actor = (g, x, y, o) => {
  const k = [o.pose, o.frame & 3, o.color, o.eyes, o.hat, o.hatColor].join(); let im = actors.get(k); if (!im) actors.set(k, im = outlined(G.clawdImg(o)));
  const s = o.scale || 1; g.save(); if (o.alpha != null) g.globalAlpha *= o.alpha; g.translate(Math.round(x), Math.round(y)); if (o.rot) { g.translate(0, -5 * s); g.rotate(o.rot); g.translate(0, 5 * s); } if (o.face === -1) g.scale(-1, 1); g.drawImage(im, Math.round(-13 * s), Math.round(-23 * s), Math.round(26 * s), Math.round(26 * s)); g.restore();
};
/* lumps: a pile of lit balls (trees, bushes, boulders) in four tones with dithered steps */
const lumps = (w, h, balls, cols, extra) => outlined(pix(w, h, (x, y) => {
  let best = -9, L = 0; for (const [cx, cy, r] of balls) { const dx = (x + .5 - cx) / r, dy = (y + .5 - cy) / r, q = 1 - dx * dx - dy * dy; if (q > 0) { const k = q * .4 + cy * .02; if (k > best) { best = k; L = -dx * .55 - dy * .75 + Math.sqrt(q) * .35; } } }
  if (best < -8) return extra ? extra(x, y) : null;
  L += ((x + y) & 1 ? .07 : -.07) + (hash(x >> 1, y >> 1, 5) - .5) * .3; return cols[L > .55 ? 0 : L > .12 ? 1 : L > -.35 ? 2 : 3];
}));

const GREEN = ['#a4dc6c', '#5cb848', '#348c3c', '#1c5c34'];
const ART = (() => {
  const a = {}, P = { k: INK, w: '#fff', W: '#d8dce8', r: '#d83830', R: '#a01c28', o: '#f09038', y: '#ffd84c', Y: '#c88c20', v: '#6c48b8', V: '#a88cf0', b: '#3870d8', B: '#204898', a: '#a8b0c8', A: '#e0e8f8', g: '#48a848', d: '#50586c', c: '#e08860', p: '#f0a0c0', s: '#604028', S: '#98683c' };
  a.pal = P;
  a.tree = lumps(32, 38, [[16, 11, 10], [8, 16, 8], [24, 16, 8], [16, 20, 10], [8, 23, 7], [24, 23, 7]], GREEN, (x, y) => x > 11 && x < 20 && y > 25 && y < 37 ? (x < 14 ? '#a87848' : x < 17 ? '#7c5430' : '#543820') : null);
  a.treeB = lumps(32, 38, [[16, 9, 8], [10, 15, 9], [22, 15, 9], [16, 21, 12], [7, 24, 6], [25, 24, 6]], ['#c4d85c', '#7cac40', '#4c7c38', '#2c5030'], (x, y) => x > 11 && x < 20 && y > 25 && y < 37 ? (x < 14 ? '#a87848' : x < 17 ? '#7c5430' : '#543820') : null);
  a.sap = lumps(16, 20, [[8, 7, 6], [5, 11, 5], [11, 11, 5]], GREEN, (x, y) => x > 5 && x < 10 && y > 13 && y < 19 ? (x < 8 ? '#a87848' : '#5c4028') : null);
  a.bush = lumps(14, 13, [[4, 5, 4], [10, 5, 4], [7, 4, 4], [4, 9, 4], [10, 9, 4], [7, 8, 5]], ['#b8f078', '#64c450', '#3c943c', '#1c6034']);
  a.stone = lumps(14, 13, [[7, 7, 7], [5, 5, 5], [10, 9, 4]], ['#f0e8d8', '#b8b0a8', '#847c80', '#50485c']);
  a.grass = G.sprite(['................', '..l....l....l...', '..lg..lg.l..lg..', '.lgg.lgg.lg.lgg.', '.lgd.lgdlgd.lgd.', 'lggd.lgdlggdlgd.', 'lgdd.gdd.gdd.gdd', '..l....l....l...', '..lg..lg.l..lg..', '.lgg.lgg.lg.lgg.', '.lgd.lgdlgd.lgd.', 'lggd.lgdlggdlgd.', 'lgdd.gdd.gdd.gdd', '.dd..dd..dd..dd.', '................', '................'], { l: '#b0e870', g: '#4cb044', d: '#287834' });
  a.stump = G.sprite(['................', '................', '................', '................', '................', '...l.....l......', '...g..l..g..l...', '..dgd.g.dgd.g...', '...d..d..d..d...', '................'], { l: '#90d060', g: '#48a040', d: '#347c38' });
  a.pot = outlined(pix(12, 13, (x, y) => { const hw = y < 2 ? 4 : y < 3 ? 3 : 3 + Math.sin((y - 2) / 10 * 3.14) * 3.2; const dx = x + .5 - 6; if (Math.abs(dx) > hw) return null; if (y < 1) return '#f8d8b0'; if (y < 2 && Math.abs(dx) < 3) return '#4c2c24'; const k = dx / hw; return y === 6 ? '#f0e0c0' : k < -.45 ? '#f0a878' : k < .3 ? '#c87048' : '#8c4434'; }));
  a.sign = G.sprite(['................', '.kkkkkkkkkkkkkk.', '.kSSSSSSSSSSSSk.', '.kSssssssssssSk.', '.kSSSSSSSSSSSSk.', '.kSsssssssSSSSk.', '.kSSSSSSSSSSSSk.', '.kssssssssssssk.', '.kkkkkkkkkkkkkk.', '......kSsk......', '......kSsk......', '......kSsk......', '......kkkk......'], P);
  a.grave = outlined(pix(14, 14, (x, y) => { const dx = x + .5 - 7; if (y < 7 && dx * dx + (y - 6.5) ** 2 > 38) return null; if (Math.abs(dx) > 6.4) return null; if ((x === 7 && y > 2 && y < 8) || (y === 4 && x > 4 && x < 10)) return '#605c78'; return dx < -4 ? '#e0dcf0' : dx < 3 ? (hash(x, y) > .85 ? '#8c88a4' : '#a8a4c0') : '#74708c'; }));
  a.peg = outlined(pix(12, 13, (x, y) => { const dx = x + .5 - 6; const hw = y < 4 ? 5 : y < 10 ? 2.5 : 5; if (Math.abs(dx) > hw) return null; if (y < 4) return x < 4 ? '#ffe890' : x < 8 ? '#f0b040' : '#b87020'; return dx < 0 ? '#c8d0e0' : '#7880a0'; }));
  const chest = (open, big) => { const w = big ? 32 : 16, h = 16; return pix(w, h, (x, y) => { const X = x, Y = y; if (Y < 2 || X < 1 || X > w - 2) return null; const edge = X === 1 || X === w - 2 || Y === 2 || Y === h - 1; if (edge) return INK; if (Y === 8) return INK; const mid = Math.abs(X + .5 - w / 2); if (open && Y < 8) return Y < 4 ? '#7c4c28' : '#241420'; if (mid < (big ? 3 : 2) && Y > 6 && Y < 12) return open ? '#a06820' : Y < 8 ? '#fff0a0' : '#f0b838'; if (X < 4 || X > w - 5) return X < 4 ? '#ffd860' : '#c08020'; if (big && (X === 9 || X === 22)) return '#f0c050'; return Y < 5 ? '#d88850' : Y < 8 ? '#b86838' : Y < 12 ? '#a05830' : '#784024'; }); };
  a.chest = chest(0); a.chestO = chest(1); a.big = chest(0, 1); a.bigO = chest(1, 1);
  a.block = pix(16, 16, (x, y) => x === 0 || y === 0 || x === 15 || y === 15 ? INK : x < 3 || y < 3 ? '#d0c8e8' : x > 12 || y > 12 ? '#584c78' : (x + y) % 9 === 0 && x > 4 && x < 11 ? '#746894' : (x > 5 && x < 10 && y > 5 && y < 10) ? ((x === 6 || y === 6) ? '#5c5080' : '#e8b850') : '#9088b0');
  a.statue = pix(16, 16, (x, y) => { if (x === 0 || x === 15 || y === 15) return INK; if (y > 10) return y === 11 ? '#d0c8e8' : x < 3 ? '#a8a0c4' : x > 12 ? '#4c4468' : '#746c98'; const body = x > 2 && x < 13 && y > 1 && y < 9; if (body) return (y > 3 && y < 6 && (x === 5 || x === 10)) ? INK : x < 5 ? '#c8c0e0' : x > 10 ? '#645c84' : '#9890b4'; if (y > 8 && (x === 4 || x === 6 || x === 9 || x === 11)) return '#645c84'; if ((y === 5 || y === 6) && x > 0) return '#8078a0'; return null; });
  a.plate = pix(16, 16, (x, y) => x < 2 || y < 2 || x > 13 || y > 13 ? null : x === 2 || y === 2 ? '#3c3458' : x === 13 || y === 13 ? '#e8e0f8' : (x - 7.5) ** 2 + (y - 7.5) ** 2 < 12 ? '#e07850' : '#7068a0');
  a.torch = pix(16, 16, (x, y) => { const dx = Math.abs(x - 7.5); if (y < 5) return null; if (y < 9) return dx < 6 ? (dx > 5 || y === 5 ? INK : y < 7 ? (dx < 4 ? '#3c2c30' : '#f0c868') : x < 7 ? '#d89848' : '#8c5428') : null; if (y < 13) return dx < 3 ? (dx > 2 ? INK : x < 8 ? '#a8a0c0' : '#605878') : null; return dx < 5 ? (dx > 4 || y === 15 ? INK : x < 7 ? '#c0b8d8' : '#706890') : null; });
  a.flame = [0, 1, 2].map(f => pix(12, 14, (x, y) => { const dx = x + .5 - 6 - Math.sin(f * 2.1 + y * .5) * (13 - y) * .12, r = y < 5 ? y * .5 : y < 11 ? 2.2 + (y - 4) * .35 : 4 - (y - 10); const k = Math.abs(dx) / r; return k > 1 ? null : k > .7 ? '#e04020' : k > .4 || y < 5 ? '#ff9828' : '#fff09c'; }));
  /* furniture */
  a.shelf = pix(16, 16, (x, y) => { if (x === 0 || x === 15 || y === 0 || y === 15) return INK; if (y === 1 || y === 7 || y === 8 || y === 14 || x === 1 || x === 14) return y === 8 || y === 1 ? '#c08850' : '#8c5830'; const k = hash(x >> 1, y >> 3, 9); return (y === 2 && k > .6) || (y === 9 && k < .3) ? '#3c2420' : ['#d84c40', '#4878d8', '#48a858', '#e8c050', '#a868c8', '#d97757'][k * 6 | 0]; });
  a.table = pix(16, 16, (x, y) => x === 0 || x === 15 || y === 2 || y === 15 ? INK : y < 2 ? null : y < 10 ? (y === 3 ? '#f0c890' : hash(x >> 2, y, 3) > .8 ? '#b87c48' : '#d09858') : x < 4 || x > 11 ? '#8c5830' : '#4c3024');
  a.counter = pix(16, 16, (x, y) => y < 2 ? null : y === 2 || y === 15 ? INK : y < 8 ? (y === 3 ? '#f8d8a0' : '#d8a060') : y === 8 ? INK : x % 8 === 0 ? '#5c3824' : x % 8 === 1 ? '#c08850' : '#9c6438');
  a.fire = pix(16, 16, (x, y) => { const in_ = x > 3 && x < 12 && y > 4; if (in_) return y > 13 ? '#5c3824' : '#241418'; if (y === 0 || x === 0 || x === 15) return INK; return (y % 4 === 0 || (x + (y >> 2) * 4) % 8 === 0) ? '#74463c' : '#b87864'; });
  a.tv = pix(16, 16, (x, y) => { if (y < 1 || y > 14) return null; if (x === 0 || x === 15 || y === 1 || y === 14) return INK; if (x > 1 && x < 11 && y > 2 && y < 11) return ['#3c78d8', '#58a8f0', '#48b058', '#48b058'][(y - 3) >> 1]; if (x > 11 && y > 3 && y < 9 && y % 2) return '#e8e0d0'; if (y > 11 && x > 2 && x < 9) return x < 5 ? '#e05848' : '#d0d0d8'; return x < 2 ? '#a08068' : '#6c5040'; });
  a.bedT = pix(16, 16, (x, y) => x === 0 || x === 15 || y === 0 ? INK : y < 4 ? (y === 1 ? '#d09858' : '#8c5830') : y < 12 && x > 2 && x < 13 ? (y === 4 || x === 12 ? '#c8d0e8' : '#fff') : y > 12 ? (y === 13 ? '#90b0f8' : '#4870d0') : '#d8d8e8');
  a.bedB = pix(16, 16, (x, y) => x === 0 || x === 15 || y === 15 ? INK : y > 12 ? '#8c5830' : (x + y * 2) % 8 === 0 && y < 12 ? '#f0d060' : x < 3 ? '#80a0f0' : x > 12 ? '#2c4c98' : '#4870d0');
  a.barrel = outlined(pix(12, 14, (x, y) => { const hw = 4.6 + Math.sin(y / 13 * 3.14) * 1.4, dx = x + .5 - 6; if (Math.abs(dx) > hw) return null; if (y < 2) return '#d8a868'; if (y === 3 || y === 10) return dx < 0 ? '#c0c8d8' : '#687088'; return dx < -3 ? '#d09858' : dx < 2 ? ((x & 1) ? '#a87040' : '#b87c48') : '#744828'; }));
  /* pick-ups */
  a.heart = G.sprite(['.kk.kk.', 'krrkrrk', 'krwrrrk', 'krrrrrk', '.krrrk.', '..krk..', '...k...'], P);
  a.tok = [0, 1, 2, 1].map(f => outlined(pix(7, 10, (x, y) => { const hw = [3, 2, 1][f], dx = x - 3, dy = Math.abs(y - 4.5); if (Math.abs(dx) > hw || Math.abs(dx) / (hw + .5) + dy / 6.5 > 1.1) return null; return dx < 0 ? '#ffc8a8' : dx > 1 ? '#a94f35' : '#d97757'; })));
  a.tok5 = a.tok.map(t => { const [c, g] = G.canvas(t.width, t.height); g.drawImage(t, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .75; g.fillStyle = '#4878f0'; g.fillRect(1, 1, 7, 10); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-over'; g.drawImage(t, 0, 0); return c; });
  a.key = G.sprite(['.kkkk..', 'kyyyyk.', 'kykkyk.', 'kyyyyk.', '.kyYk..', '..kyk..', '..kyyk.', '..kyk..', '..kyyyk', '..kkkk.'], P);
  a.root = G.sprite(['..kkkkkk..', '.kyyyyyyk.', 'kyyrryyyyk', 'kyrkkryyYk', 'kyyrryyyYk', '.kyyyyYYk.', '..kkyYkk..', '...kyYk...', '...kyYkk..', '...kyyyyk.', '...kyYkk..', '...kyyyyk.', '...kkkkk..'], P);
  a.api = G.sprite(['kkkkkkkkkkkkkk', 'kAAAAAAAAAAAak', 'kAyyyAddddddak', 'kAyyyAAAAAAAak', 'kAyyyAdddddaak', 'kAAAAAAAAAAAak', 'kAcAcAcAcAcAak', 'kaaaaaaaaaaaak', 'kkkkkkkkkkkkkk'], P);
  a.lamp = G.sprite(['...kkkk...', '..k....k..', '..kkkkkk..', '..kYyyYk..', '.kkkkkkkk.', '.kowwyyok.', '.koywyyok.', '.koyyyyok.', '.kooyyook.', '.kkkkkkkk.', '..kYyyYk..', '..kkkkkk..'], P);
  a.hook = G.sprite(['...........kk.', '..........kAAk', '.........kAakk', 'kkkkkk..kAkkAk', 'kYyyykkkakkAk.', 'kYyYYyakak.kk.', 'kkYkYykkk.....', '.kSskkk.......', '.kSsk.........', '.kkkk.........'], P);
  a.boom = G.sprite(['kkkkkkk...', 'kbbbbbbk..', 'kbAAbbbbk.', 'kkkkkbbbbk', '....kkbbbk', '.....kbAbk', '.....kbAbk', '.....kbbbk', '.....kbbk.', '......kk..'], P);
  a.shield = G.sprite(['kkkkkkkkk', 'kAAAAAAak', 'kAbbcbbak', 'kAbcccbak', 'kAbbcbbak', '.kAbcbak.', '..kAaak..', '...kkk...'], P);
  a.sword = G.sprite(['..k..', '.kAk.', '.kAk.', '.kAk.', '.kAk.', '.kAk.', '.kAk.', '.kAk.', '.kAk.', '.kAk.', 'kkAkk', 'kyyYk', 'kkskk', '.ksk.', '.kyk.', '..k..'], P);
  a.vessel = G.sprite(['..kkkk.kkkk..', '.krrrrkrrrrk.', 'krwwrrrrrrrrk', 'krwrrrrrrrrRk', 'krrrrrrrrrrRk', 'krrrrrrrrrRRk', '.krrrrrrrRRk.', '..krrrrrRRk..', '...krrrRRk...', '....krRRk....', '.....kRk.....', '......k......'], P);
  a.retry = G.sprite(['...kkkk...', '...kSsk...', '...kkkk...', '...kAAk...', '..kAooAk..', '.kAoooock.', 'kAoowooock', 'kAowooocck', 'kAooooocck', '.kocccck..', '..kkkkkk..'], P);
  a.mapi = G.sprite(['kkkkkkkkkkkk', 'kAwwwkwwwAak', 'kwbbwkwrwwak', 'kwbwwkrwrwak', 'kwwwwkwrwwak', 'kwwggkwwwwak', 'kwggwkwggwak', 'kAwwwkwwwAak', 'kkkkkkkkkkkk'], P);
  a.docs = G.sprite(['.kkkkkkkkkkkk.', 'kcccccccccccck', 'kcCyyyyyyyycck', 'kccccccccccck.', 'kccccywyccccck', 'kcccywwwyccck.', 'kccccywycccck.', 'kcccccccccccck', 'kcCyyyyyyyycck', 'kwwwwwwwwwwwwk', 'kAaAaAaAaAaAak', 'kccccccccccck.', '.kkkkkkkkkkkk.'], { ...P, C: '#a94f35' });
  /* residents of the overworld */
  a.bug = ['#e04838', '#48a848', '#4870d8'].map((c, i) => G.sprite(['..k........k..', '...k.kkkk.k...', '....kDDDDk....', '..kkCcccccCkk.', '.kLLccckcccCk.', '.kLcCcckccCck.', 'kkccccckccccDk', '.kcCccckccCcDk', '.kkwkccccckwkk', 'k.kwwkcckwwk.k', '...kkkDDkkk...', '..k..kkkk..k..'], { k: INK, c, L: G.shade(c, .45), C: G.shade(c, -.25), D: G.shade(c, -.45), w: '#fff' }));
  a.linter = [0, 1].map(o => G.sprite(['.kkkkkkkkkkkkk.', 'kAaaaaaaaaaaadk', 'kabbbbbbbbbbbdk', 'kabwwbbbbbwwbdk', 'kabwkbbbbbkwbdk', 'kabwkbbbbbkwbdk', o ? 'kabbbbkkkbbbbdk' : 'kabbbbbbbbbbbdk', o ? 'kabbbkrrrkbbbdk' : 'kabbbkkkkkbbbdk', o ? 'kabbbbkkkbbbbdk' : 'kabbbbbbbbbbbdk', 'kdddddddddddddk', '.kkkkkkkkkkkkk.', '...kadk.kadk...', '..kkkkk.kkkkk..'], P));
  a.nul = [mir(['k.......', 'kk...k.k', 'kvk.kvkv', 'kvvkvvvv', 'kvVvvvyv', '.kvvVvyv', '.kkvvvvv', '...kvvvv', '....kvkv', '.....k.k'], P), mir(['.....k.k', '....kvkv', '...kvvvv', '.kkvvvyv', 'kvvvvvyv', 'kvVVvvvv', 'kvVkkvvv', 'kvk..kvk', 'kk....k.'], P)];
  const sol = pal => mir(['......kr', '.....krr', '....kkkr', '...kAAAk', '..kAAaaa', '..kAkkkk', '..kakkyk', '..kakkkk', '..kkaaaa', '.krrkkkk', 'krRrrAAA', 'krRkAAaa', 'kkakAaaa', '.kkkaaaa', '..krrkrr', '..krRkrR', '...kakka', '...kkkkk'], pal);
  a.sol = [sol(P), sol({ ...P, r: '#3870d8', R: '#204898' }), sol({ ...P, r: '#e8c040', R: '#a87820', a: '#706888', A: '#a098b8' })];
  a.stop = G.sprite(['..kkkkk..', '.krrrrrk.', 'krrrrrrrk', 'krwrwrwrk', 'krwrwrwrk', 'krrrrrrrk', '.krrrrrk.', '..kkkkk..'], P);
  a.duck = [0, 1].map(f => G.sprite(['.....kkkk..', '....kyyyyk.', '....kykyyk.', '....kyyyook', 'k...kyyykk.', 'kykkkyyyk..', f ? 'kyyyyYYyyk.' : 'kyyYYyyyyk.', 'kyyyyyyyyk.', '.kYyyyyYk..', '..kkkkkk...', f ? '...ok.ko...' : '....koko...'], P));
  a.blade = pix(16, 16, (x, y) => { const dx = x - 7.5, dy = y - 7.5, r = Math.hypot(dx, dy), an = Math.atan2(dy, dx), k = 6 + Math.abs(((an / 6.283 * 8) % 1 + 1) % 1 - .5) * 4; return r > k ? null : r > k - 1.2 ? INK : r < 2 ? '#d83830' : r < 3.2 ? INK : dx + dy < -2 ? '#f0f4ff' : dx + dy < 4 ? '#b0b8d0' : '#687090'; });
  a.merge = ['#e85848', '#4888e8'].map((c, i) => { const s = lumps(24, 20, [[12, 12, 11], [7, 9, 7], [17, 9, 7]], [G.shade(c, .5), c, G.shade(c, -.25), G.shade(c, -.5)]); const g = s.getContext('2d'); G.rect(g, 6, 8, 5, 5, '#fff'); G.rect(g, 15, 8, 5, 5, '#fff'); G.rect(g, i ? 6 : 8, 10, 3, 3, INK); G.rect(g, i ? 15 : 17, 10, 3, 3, INK); G.text(g, i ? '>>>' : '<<<', 13, 15, { small: true, align: 'center', color: '#fff' }); return s; });
  a.boss = (() => {
    const s = pix(32, 40, (x, y) => {
      const dx = x + .5 - 16, hd = (dx * dx) / 78 + (y - 10) ** 2 / 90, fc = (dx * dx) / 26 + (y - 12) ** 2 / 38;
      if (hd < 1 && y < 20) { if (fc < 1) return '#120818'; return hd > .8 && y < 16 ? '#f0c050' : dx < -4 ? '#c088f8' : dx < 3 ? '#8c4cd0' : '#54288c'; }
      if (y > 13) { const hw = 6 + (y - 14) * .36, hem = 37 + Math.sin(x * 1.3) * 1.6; if (Math.abs(dx) > hw || y > hem) return null; if (Math.abs(dx) < 1.6) return y % 6 < 2 ? '#fff0a8' : '#e0a838'; if (y > hem - 3) return '#f0c050'; const f = Math.sin(dx * 1.05 + y * .06); return f > .45 ? '#c088f8' : f > -.35 ? '#8c4cd0' : '#54288c'; }
      return null;
    });
    const o = outlined(s), g = o.getContext('2d');
    G.text(g, '?', 17, 1, { small: true, align: 'center', color: '#fff' }); return o;
  })();
  a.hand = G.sprite(['k.k.k.k.k.', 'kpkpkpkpkk', 'kpkpkpkpkp', 'kpppppppk.', '.kpppppk..', '..kkkkk...'], P); // yes, count the fingers
  a.gem = pix(28, 44, (x, y) => { const dx = Math.abs(x + .5 - 14), dy = y + .5 - 22, k = dx / 13 + Math.abs(dy) / 21; if (k > 1.18 || dx > 13) return null; if (k > 1.08 || dx > 12) return '#e8fcff'; return x < 10 ? '#a0e8ff' : x < 18 ? '#60b8f0' : '#3878c8'; });
  a.shadow = pix(14, 6, (x, y) => ((x - 6.5) / 7) ** 2 + ((y - 2.5) / 3) ** 2 < 1 ? '#000' : null);
  a.light = (() => { const [c, g] = G.canvas(160, 160); for (const [r, al] of [[79, .22], [70, .3], [60, .45], [50, 1]]) { g.globalAlpha = al; G.disc(g, 80, 80, r, '#fff'); } return c; })();
  return a;
})();

/* ------------------------------------------------------------ the overworld: 64 x 42 tiles, four screens by three
   . grass  w tall grass  b bush  p path  s sand  ~ water  = planks  T tree  R rock  f fence  S sign  G grave
   P pot  k cobbles  D doorway  h hook peg  o boulder  : flowers  H building (stamped) */
const OVER = `
RRRRRRRRRRRRRRRR RRRRRRRRRRRRRRRR ~HHHHHHHHHHHHHH~ TTTTTTTTTTTTTTTT
RRRRRRRRRRRRRRRR RRRRRRRRRRRRRRRR ~HHHHHHHHHHHHHH~ TTTTTTTTTTTTTTTT
RRRRRRRRRRRRRRRR RRRRRRRRRRRRRRRR ~HHHHHHHHHHHHHH~ TT.....ww.w...TT
RRRRRDRRRRRRRRRR RRRRRRRRRRRRRRRR ~HHHHHHHHHHHHHH~ TT.G..G..G..G.TT
RRR.....RRRRR... ..RRRRRDRRRRRRRR ~HHHHHHHHHHHHHH~ TT..........:.TT
RR.:.....RRR.... ...RRR.p.RRRRRRR ~HHHHHHHHHHHHHH~ TT.G..G..G..G.TT
RR...ww...R..o.. .....p.po.RRRRRR ~HHHHHHHHHHHHHH~ TTw........w..TT
RRR..ww........b ....wwpp...RRRRR ~HHHHHHDDHHHHHH~ TT.G..G..G..G.TT
RRRRR......RRRR. .RR.wwpp...RRRRR ~kkkkkkkkkkkkkk~ TT...:..pp....TT
RRRRRRRRRRRRRRRR RRRR..pp..RRRRRR ~~~~~~~==~~~~~~~ TTTTTT..pp..TTTT
TTTTTTTTTTTTTTTT TTT...pp...RRRTT ~~~~~~~==~~~~~~~ TTTTTT.Spp..TTTT
TTTTTTTTTTTTTTTT TT...wwpp.....TT ......Spp......: .:......pp....TT
TTTTTTTTTTTTTTTT TT..:w.pp.b...TT ..:....pp....... ........pp....TT
TTTTTTTTTTTTTTTT TT.....pp.....TT .......pp...ww.. .....:..pp....TT
TTTTTTTTTTTTTTTT TT.....pp....... .......pp...ww.. ........pp....TT
TTTTTTTTTTTTTTTT TT..ww.ppppppppp pppppppppppppppp pppppppppp....TT
TT......TTTT..TT TT..wwSppppppppp pppppppppppppppp ppppppppp...:.TT
TT......TTTT..TT TTTT...pp....:.. ..ww......:..... .....ww.......TT
TT.......bb...TT TTTT...pp..TT.ww ..wwTTTT........ TTTT.ww.....TTTT
TT........TT..TT TTTT...pp..TT.ww ....TTTT..~~~~~~ ~~~~~~~~~~~~TTTT
TT..TTTT..TT..bb bb..S..pp....... ....~~~~~~~~~~~~ ~~~~~~~~~~~~~~TT
TT..TTTT..TT..bb bb.....pp..:.... ...~~~~~~~~~~~~~ ~~~~~~~~~~~~~~TT
TT..TTTT..TTTTTT TTTT...pp..ww... ...~~~~~.:..~~~~ ~~~~~~~~~~~~~~TT
TT........TTTTTT TTTT...pp..ww... .h.~~~~~.h..~~~~ ~~~~~~~~~~~~~~TT
TTTTTTT...TTTTTT TTTT...pp....... ....~~~~..C.~~~~ ~~~~~~~~~~~~~~TT
TTTTTTTTTTTTTTTT TTTT...pp....TT. .:..~~~~~~~~~~~~ ~~~~~~~~~~~~TTTT
TTTTTTTTTTTTTTTT TTTT...pp....TT. ......~~~~~~~~~~ ~~~~~~~~~~~~TTTT
TTTTTTTTTTTTTTTT TTTTTT.pp.TTTTTT TTTT.....~~~~~~~ ~~~~~~~~~~TTTTTT
TTTTTTTTTTTTTTTT TT.....pp....... .........~~~~~~~ ~~~~==~~ssssTTTT
TTTTTTTTTTTTTTTT TT.....pp....... ..........~~~~~~ ~~~~==~sssssTTTT
TTTT....:.:.TTTT TT.....pp..:.... ...:......~~~~~~ ~~~~==ssssssTTTT
TT...........:TT TT.....pp....... ..........~~~~~~ ~~~~==ssssssTTTT
TT............TT TT.....pp....... ...........s~~~~ ~~~~ssssssssTTTT
TT.:.p......:.TT TT..p..pp.S...p. ......p...sss~~~ ~~~sssssssssTTTT
TT..w.ppp.....TT TT..pppppppppppp ppppppp...sssss~ ~sssssssssssTTTT
TT..w...pppppppp pppppppppppppppp ppppppppppppssss sssssssssss.TTTT
TT......pppppppp pppppppppppppppp ppppppppppppssss ssssssssss..TTTT
TT.ww.........TT TT.ff...fff..... .ww..ff.fff..... .ssssssss.TTTTTT
TTTTw....:..TTTT TT.f......f.:... .ww..f:w:wf..:.. ..sssssw..TTTTTT
TTTTTT..TTTTTTTT TT.f......f..... .....fw:w:f..... ...ssss...TTTTTT
TTTTTTTTTTTTTTTT TT.ffffffff.TTTT TT...ffffff...TT TTTTTTTTTTTTTTTT
TTTTTTTTTTTTTTTT TTTTTTTTTTTTTTTT TTTTTTTTTTTTTTTT TTTTTTTTTTTTTTTT
`.trim().split('\n').map(r => r.replace(/ /g, ''));
const STAMPS = [ // buildings: door ends up at x+2, y+3
  { k: 'house', x: 4, y: 30, roof: '#c85040', to: 'home' }, { k: 'house', x: 18, y: 30, roof: '#7850c0', to: 'elder' },
  { k: 'house', x: 28, y: 30, roof: '#3c80c8', to: 'shop', sign: 'SHOP' }, { k: 'house', x: 36, y: 30, roof: '#e09838', to: 'arcade', sign: '8-BIT' }, { k: 'castle', x: 33, y: 0 }
];
const WARPS = { '6,33': 'home', '20,33': 'elder', '30,33': 'shop', '38,33': 'arcade', '5,3': 'heartcave', '23,4': 'hermit', '39,7': 'd1', '40,7': 'd1' };

/* ------------------------------------------------------------ rooms: 12 x 10 floors inside two-tile walls
   P pot  X statue  t torch  L lit torch  B push block  u plate  O pit  h peg  c carpet  C chest  12 big chest
   E/e bed  I bookshelf  Q table  N counter  F fireplace  A telly  V barrel  ~ pool  r rug */
const R = (rows, o) => ({ rows: rows.trim().split(/\s+/), ...o });
const ROOMS = {
  home: R('EIIF.....QA. e........... ............ ....rrrr.... ....rrrr.... C...rrrr...P ....rrrr...P ............ V..........V VV........VV', { theme: 'house', name: '', out: [6, 34], chests: { '2,7': 'lamp' } }),
  elder: R('IIIIF..FIIII ............ .QQ......QQ. ............ ....rrrr.... ....rrrr.... ....rrrr.... .Q........Q. ............ P..........P', { theme: 'house', out: [20, 34] }),
  shop: R('IIVV....VVII ............ NNNNNNNNNNNN ............ ............ .....rr..... .....rr..... ............ V..........V VV........PP', { theme: 'house', out: [30, 34] }),
  arcade: R('AAA.AAA.AAAI ............ ............ ....rrrr.... ....rrrr.... ....rrrr.... ............ Q..........Q ............ P..........V', { theme: 'house', out: [38, 34] }),
  hermit: R('XX.L....L.XX X..........X .....CC..... ............ ~~........~~ ~~~......~~~ ~~........~~ ............ X..........X XX.P....P.XX'.replace('CC', '.C'), { theme: 'cave', out: [23, 5], chests: { '8,4': 'boom' } }),
  heartcave: R('X..........X ............ ...L.CC.L... ............ ..X......X.. ............ ..X......X.. ............ P..........P PPX......XPP'.replace('CC', 'C.'), { theme: 'cave', out: [5, 4], chests: { '7,4': 'vessel' }, foes: [['nul', 5, 7], ['nul', 10, 7], ['nul', 8, 9]] }),
  secret: R('L..........L ............ ..C......C.. ............ ............ ............ ............ ............ L..........L ............', { theme: 'dev', out: [57, 6], chests: { '4,4': 'tok50', '11,4': 'retry' } }),
  d1: R('............ .X..cccc..X. ....cccc.... .L..cccc..L. ....cccc.... ....cccc.... .L..cccc..L. ....cccc.... .X..cccc..X. ....cccc....', { at: [1, 3], exits: { N: ['d4', 'key'], W: ['d2'], E: ['d3'] }, out: [39, 8], foes: [['sol', 4, 4, 1], ['sol', 11, 4, 1]] }),
  d2: R('............ ..X......X.. ............ ....P..P.... ............ ............ ....P..P.... ............ ..X......X.. ............', { at: [0, 3], exits: { E: ['d1', 'fight'] }, prize: [4, 6], chests: { '4,6': 'map' }, foes: [['bug', 6, 4, 0], ['bug', 6, 10, 0], ['linter', 4, 9], ['bug', 10, 8, 2]] }),
  d3: R('P....XX....P ............ ..u..XX..u.. ............ ...B....B... ............ ..XX....XX.. .....LL..... P..........P ............', { at: [2, 3], exits: { W: ['d1'] }, prize: [7, 7], chests: { '7,7': 'key' }, foes: [['nul', 5, 10], ['nul', 10, 10]] }),
  d4: R('............ .XX......XX. .X...cc...X. .....cc..... ............ ............ ............ .X........X. .XX......XX. ............', { at: [1, 2], exits: { S: ['d1', 'key'], N: ['d9', 'key'], W: ['d5'], E: ['d6'] }, foes: [['blade', 2, 2], ['blade', 13, 2], ['blade', 2, 11], ['blade', 13, 11], ['sol', 6, 5, 0], ['sol', 9, 5, 0]] }),
  d5: R('............ .t........t. ............ ...XX..XX... ............ ............ ...XX..XX... ............ .t........t. ............', { at: [0, 2], dark: 1, exits: { E: ['d4'], N: ['d8', 'lights'] }, prize: [7, 7], chests: { '7,7': 'key' }, foes: [['nul', 5, 4], ['nul', 10, 8], ['nul', 5, 9]] }),
  d6: R('....h....... ............ OOOOOOOOOOOO OOOOOOOOOOOO ............ ............ .......h.... ..L..12..L.. P..........P PP........PP', { at: [2, 2], exits: { W: ['d4'], N: ['dev'] }, chests: { big: 'hook' }, foes: [['bug', 11, 8, 1]] }),
  d8: R('L..........L .X........X. ............ ............ ............ ............ ............ ............ .X........X. L..........L', { at: [0, 1], exits: { S: ['d5', 'fight'] }, foes: [['merge', 6, 5, 0], ['merge', 10, 5, 1]] }),
  d9: R('..L......L.. .h........h. ............ OOOOOOOOOOOO OOOOOOOOOOOO OOOOOOOOOOOO ............ .h........h. P..L....L..P PP........PP', { at: [1, 1], exits: { S: ['d4', 'key'], N: ['d10', 'root'] }, foes: [['linter', 5, 4], ['linter', 10, 4]] }),
  d10: R('L..........L ............ ............ ............ ............ ............ ............ ............ ............ L..........L', { at: [1, 0], exits: { S: ['d9', 'fight'] }, foes: [['boss', 8, 5]] }),
  dev: R('AAA.....IIII ............ .Q........Q. ....cccc.... ....cccc.... ....cccc.... ....cccc.... ............ .Q........Q. P..........P', { at: [2, 1], theme: 'dev', exits: { S: ['d6'] }, chests: {} })
};
for (const k in ROOMS) { const r = ROOMS[k]; r.id = k; r.theme = r.theme || 'castle'; r.exits = r.exits || {}; r.chests = r.chests || {}; r.foes = r.foes || []; }

/* '.', ground you can walk on. Everything else stops you. */
const WALK = new Set('.:wpsk=Ddcru,O'.split('')), LOW = new Set('~Of,'.split(''));

/* ------------------------------------------------------------ painting the overworld, one pixel at a time (once) */
let overArt = null;
function paintOver() {
  if (overArt) return overArt;
  const w = 64, h = 42, PW = w * TS, PH = h * TS, cell = (x, y) => OVER[Math.max(0, Math.min(h - 1, y))][Math.max(0, Math.min(w - 1, x))];
  const isR = (x, y) => { const c = cell(x, y); return c === 'R' || (c === 'D' && y < 6); };
  const sets = [isR, (x, y) => '~='.includes(cell(x, y)) || (cell(x, y) === 'H' && y < 1), (x, y) => cell(x, y) === 'p', (x, y) => cell(x, y) === 's' ];
  const grids = sets.map(f => { const a = new Float32Array((w + 2) * (h + 2)); for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) a[(y + 1) * (w + 2) + x + 1] = f(x, y) ? 1 : 0; return a; });
  const fld = (a, x, y) => { const fx = (x + .5) / 16 + .5, fy = (y + .5) / 16 + .5, X = Math.floor(fx), Y = Math.floor(fy), u = fx - X, v = fy - Y, o = Y * (w + 2) + X; return (a[o] * (1 - u) + a[o + 1] * u) * (1 - v) + (a[o + w + 2] * (1 - u) + a[o + w + 3] * u) * v; };
  const M = new Uint8Array(PW * PH); // 0 grass 1 rock 2 water 3 path 4 sand
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
    const n = (vnoise(x / 6, y / 6, 1) - .5) * .26 + (vnoise(x / 15, y / 15, 2) - .5) * .16, o = y * PW + x;
    if (fld(grids[0], x, y) + n * .8 > .5) M[o] = 1; else if (fld(grids[1], x, y) + n * .6 > .5) M[o] = 2; else if (fld(grids[2], x, y) + n > .5) M[o] = 3; else if (fld(grids[3], x, y) + n > .5) M[o] = 4;
  }
  const at = (x, y) => x < 0 || y < 0 || x >= PW || y >= PH ? 255 : M[y * PW + x];
  const ground = pix(PW, PH, (x, y) => {
    const m = M[y * PW + x], d = (x + y) & 1, big = vnoise(x / 26, y / 26, 7) + (d ? .06 : -.06);
    if (m === 1) {
      let below = 0; for (let k = 1; k <= 22; k += 1) { const b = at(x, y + k); if (b !== 1 && b !== 255) { below = k; break; } }
      if (below) { if (below < 3) return '#38241c'; const s = vnoise(x / 3, y / 14, 3) + (d ? .05 : -.05); if (below > 20) return '#f4d8a4'; return s > .62 ? '#c89868' : s > .36 ? '#98683f' : '#6c462c'; }
      let bd = 99, b2 = 99, ox = 0, oy = 0; const cx = Math.floor(x / 15), cy = Math.floor(y / 13); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const px = (cx + i + .2 + hash(cx + i, cy + j, 4) * .6) * 15, py = (cy + j + .2 + hash(cx + i, cy + j, 6) * .6) * 13, q = Math.hypot(x - px, (y - py) * 1.15); if (q < bd) { b2 = bd; bd = q; ox = x - px; oy = y - py; } else if (q < b2) b2 = q; }
      if (b2 - bd < 1.3) return '#543624'; const l = -(ox * .6 + oy * .8) / 8 + (d ? .1 : -.1); return l > .5 ? '#f0d0a0' : l > .05 ? '#cca070' : l > -.5 ? '#a87c50' : '#7c5438';
    }
    if (m === 2) {
      for (let k = 1; k <= 7; k++) { const b = at(x, y - k); if (b !== 2 && b !== 255) { if (b === 4) return k < 3 ? '#fff' : '#90d0f4'; return k < 2 ? '#d8b070' : k < 5 ? '#94683c' : k === 5 ? '#5c3c28' : '#c8ecff'; } }
      for (const [i, j] of [[-1, 0], [1, 0], [0, 1], [-2, 0], [2, 0], [0, 2]]) { const b = at(x + i, y + j); if (b !== 2 && b !== 255) return '#c8ecff'; }
      const s = Math.sin((x + Math.sin(y * .35) * 5) * .22 + y * 1.1) + (d ? .12 : -.12); return s > .93 ? '#78b8f4' : big > .5 ? '#3c7cdc' : '#3470d0';
    }
    if (m === 3) { if (at(x - 1, y - 1) === 0 || at(x, y - 2) === 0) return '#9c7844'; if (at(x + 1, y + 1) === 0) return '#f8e4b0'; const q = hash(x >> 1, y >> 1, 11); return q > .965 ? '#b48c54' : q < .03 ? '#f4dca4' : big > .52 ? '#dcb87c' : '#d4ac70'; }
    if (m === 4) { if (at(x - 1, y - 1) === 0 || at(x, y - 2) === 0) return '#c8a864'; const q = hash(x, y, 12); return q > .97 ? '#d0b070' : (x + Math.sin(x * .13) * 3 + y * 3 | 0) % 19 === 0 && d ? '#dcc488' : '#f0dc9c'; }
    if (at(x, y - 1) === 1 || at(x, y - 2) === 1 || at(x, y - 3) === 1) return '#2c6c34';
    if (at(x - 1, y - 1) === 3 || at(x - 1, y - 1) === 4) return '#7cc85c'; if (at(x, y + 1) === 2) return '#84d060';
    return big > .56 ? '#5cb44c' : big > .4 ? '#54a848' : '#4ca044';
  });
  const g = ground.getContext('2d'), [over, og] = G.canvas(PW, PH);
  const kk = pix(16, 16, (x, y) => { const X = (x + (y > 7 ? 8 : 0)) % 16, Y = y % 8; return X === 15 || Y === 7 ? '#7c7890' : X === 0 || Y === 0 ? '#dcd8e8' : '#b4b0c4'; });
  const plank = pix(16, 16, (x, y) => y % 5 === 4 ? '#5c3c24' : y % 5 === 0 ? '#e0b070' : hash(x >> 2, y) > .75 ? '#a87840' : '#c08c50');
  const flowers = [0, 1].map(k => G.sprite(['....a.....', '...aya..b.', '....a..byb', '....g...b.', '.b..g...g.', 'byb....g..', '.b...a....', '.g..aya...', '.....a....'], k ? { a: '#fff', b: '#ff90b8', y: '#ffd84c', g: '#2c8038' } : { a: '#ff6050', b: '#fff4c0', y: '#ffd84c', g: '#2c8038' }));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = cell(x, y), X = x * 16, Y = y * 16, r = hash(x, y, 21);
    if (c === 'k') g.drawImage(kk, X, Y); if (c === '=') { if (y < 12) { g.save(); g.translate(X + 8, Y + 8); g.rotate(Math.PI / 2); g.restore(); } g.drawImage(plank, X, Y); if (cell(x - 1, y) === '~') { G.rect(g, X, Y, 3, 16, '#744c2c'); G.rect(g, X, Y, 1, 16, INK); } if (cell(x + 1, y) === '~') { G.rect(g, X + 13, Y, 3, 16, '#744c2c'); G.rect(g, X + 15, Y, 1, 16, INK); } if (cell(x, y + 1) === '~') { G.rect(g, X, Y + 13, 16, 3, '#5c3c24'); G.rect(g, X + 2, Y + 16, 3, 6, '#744c2c'); } }
    if (c === ':') { g.drawImage(flowers[(x + y) & 1], X + 2, Y + 3); }
    if (c === '.' && r > .55) { const i = X + (r * 97 % 9 | 0) + 1, j = Y + (r * 53 % 9 | 0) + 2; for (const [a, b, col] of [[0, 1, '#90d468'], [1, 2, '#348038'], [2, 0, '#90d468'], [3, 2, '#348038'], [4, 1, '#90d468']]) G.rect(g, i + a, j + b, 1, 2, col); }
    if (c === '~' && r > .93 && x > 34 && y > 18) { G.disc(g, X + 8, Y + 9, 4, '#287848'); G.disc(g, X + 8, Y + 8, 4, '#58b850'); G.rect(g, X + 8, Y + 6, 4, 1, '#3470d0'); if (r > .97) G.rect(g, X + 6, Y + 6, 3, 3, '#ff90b8'); }
  }
  // cave mouths in the rock
  for (const [x, y] of [[5, 3], [23, 4]]) { const X = x * 16, Y = y * 16; G.disc(g, X + 8, Y + 4, 11, '#38241c'); G.rect(g, X - 3, Y + 4, 23, 12, '#38241c'); G.disc(g, X + 8, Y + 5, 9, '#e0b880'); G.rect(g, X - 1, Y + 5, 19, 11, '#a87c50'); G.disc(g, X + 8, Y + 6, 7, '#0c0810'); G.rect(g, X + 1, Y + 6, 15, 10, '#0c0810'); }
  // trees: big ones wherever a 2x2 clump fits, saplings in the gaps; crowns overhang whatever is north of them
  const used = new Set();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (cell(x, y) !== 'T' || used.has(x + ',' + y)) continue; const X = x * 16, Y = y * 16;
    const fit = x + 1 < w && y + 1 < h && [[1, 0], [0, 1], [1, 1]].every(([a, b]) => cell(x + a, y + b) === 'T' && !used.has((x + a) + ',' + (y + b)));
    const im = fit ? (hash(x >> 1, y >> 1, 3) > .8 ? ART.treeB : ART.tree) : ART.sap, bw = fit ? 34 : 18, bh = fit ? 40 : 22, base = Y + (fit ? 32 : 16);
    if (fit) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) used.add((x + a) + ',' + (y + b)); else used.add(x + ',' + y);
    g.globalAlpha = .3; G.disc(g, X + (fit ? 18 : 9), base - 3, fit ? 13 : 7, '#0c3020'); g.globalAlpha = 1; g.drawImage(im, X - 1, base - bh + 1);
    if (y > 0 && cell(x, y - 1) !== 'T') og.drawImage(im, 0, 0, bw, bh - (fit ? 32 : 16), X - 1, base - bh + 1, bw, bh - (fit ? 32 : 16));
  }
  for (const s of STAMPS) { const im = s.k === 'castle' ? castleArt() : houseArt(s); g.globalAlpha = .28; if (s.k === 'house') G.rect(g, s.x * 16 + 78, s.y * 16 + 30, 6, 34, '#0c3020'); g.globalAlpha = 1; g.drawImage(im, s.x * 16, s.y * 16 + (s.k === 'house' ? -8 : 0)); }
  const [mini, mg] = G.canvas(PW / 4, PH / 4); mg.imageSmoothingEnabled = true; mg.drawImage(ground, 0, 0, PW / 4, PH / 4); // for the map screen
  return overArt = { ground, over, mini };
}
function houseArt(s) {
  const [c, g] = G.canvas(80, 72), r = s.roof, lt = G.shade(r, .35), dk = G.shade(r, -.35), X = G.rect;
  X(g, 5, 38, 70, 34, INK); X(g, 6, 39, 68, 32, '#f0e0b8'); X(g, 6, 39, 68, 4, '#a89068'); X(g, 6, 66, 68, 5, '#a0887c'); for (let x = 6; x < 74; x += 9) X(g, x, 66, 1, 5, '#605058');
  for (const x of [6, 28, 48, 70]) { X(g, x, 39, 4, 27, '#885430'); X(g, x, 39, 1, 27, '#c08850'); }
  for (const x of [12, 54]) { X(g, x, 45, 14, 14, INK); X(g, x + 1, 46, 12, 12, '#ffe890'); X(g, x + 1, 46, 12, 3, '#fff8d0'); X(g, x + 6, 46, 2, 12, '#885430'); X(g, x + 1, 51, 12, 2, '#885430'); X(g, x - 1, 59, 16, 3, '#c85060'); for (let i = 0; i < 5; i++) X(g, x + i * 3, 58, 2, 2, ['#ff90b8', '#fff', '#ffd84c'][i % 3]); }
  X(g, 31, 47, 18, 25, INK); X(g, 32, 48, 16, 24, '#a86838'); X(g, 34, 50, 12, 22, '#180c14'); X(g, 32, 48, 16, 2, '#e0a060');
  for (let y = 0; y < 36; y++) { const ins = Math.max(0, Math.round((10 - y) * .7)), x0 = 1 + ins, x1 = 79 - ins; X(g, x0 - 1, y + 3, x1 - x0 + 2, 1, INK); const row = y / 6 | 0, yy = y % 6; X(g, x0, y + 3, x1 - x0, 1, yy === 0 ? lt : yy === 5 ? dk : r); for (let x = x0; x < x1; x++) if ((x + row * 5) % 10 === 0 && yy > 0) X(g, x, y + 3, 1, 1, dk); }
  X(g, 8, 2, 64, 1, INK); X(g, 8, 3, 64, 2, lt); X(g, 0, 39, 80, 1, INK); X(g, 1, 38, 78, 1, dk);
  X(g, 57, 0, 11, 14, INK); X(g, 58, 1, 9, 12, '#b07060'); X(g, 58, 1, 9, 2, '#e8b8a0'); X(g, 64, 3, 3, 10, '#784038');
  if (s.sign) { const w = s.sign.length * 4 + 5; G.panel(g, 40 - w / 2, 28, w, 11, { edge: INK, line: '#885430', fill: '#f8e8c0' }); G.text(g, s.sign, 41, 31, { small: true, align: 'center', color: '#602818' }); }
  return c;
}
function castleArt() {
  const [c, g] = G.canvas(224, 128), X = G.rect;
  const bricks = (x, y, w, h, b) => { X(g, x - 1, y - 1, w + 2, h + 2, INK); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const row = j / 6 | 0, X0 = (i + row * 5) % 12, y0 = j % 6, k = i / w, t = G.shade(b, (k < .15 ? .3 : k > .8 ? -.3 : 0) + (y0 === 5 || X0 === 11 ? -.28 : y0 === 0 || X0 === 0 ? .14 : 0) + (hash((i + row * 5) / 12 | 0, row, x) - .5) * .12); X(g, x + i, y + j, 1, 1, t); } };
  const merlons = (x, y, w, b) => { for (let i = 0; i < w; i += 10) { X(g, x + i - 1, y - 7, 8, 8, INK); X(g, x + i, y - 6, 6, 8, b); X(g, x + i, y - 6, 6, 1, G.shade(b, .5)); X(g, x + i + 4, y - 5, 2, 6, G.shade(b, -.3)); } };
  const cone = (cx, y, w, h, col) => { for (let j = 0; j < h; j++) { const hw = w / 2 * j / h; X(g, cx - hw - 1, y + j, hw * 2 + 2, 1, INK); X(g, cx - hw, y + j, hw * .8, 1, G.shade(col, .35)); X(g, cx - hw * .2, y + j, hw * .7, 1, col); X(g, cx + hw * .5, y + j, hw * .5, 1, G.shade(col, -.35)); } X(g, cx - w / 2 - 1, y + h, w + 2, 1, INK); X(g, cx, y - 8, 1, 8, INK); X(g, cx + 1, y - 8, 7, 4, '#d97757'); X(g, cx + 1, y - 5, 5, 2, '#a94f35'); };
  const win = (x, y) => { X(g, x - 1, y - 1, 8, 13, '#4c4468'); G.disc(g, x + 3, y + 1, 2.5, '#ffd870'); X(g, x + 1, y + 1, 5, 10, '#ffd870'); X(g, x + 3, y - 1, 1, 12, INK); X(g, x + 1, y + 5, 5, 1, INK); };
  bricks(66, 26, 92, 60, '#8480a4'); merlons(66, 25, 92, '#8480a4'); win(84, 38); win(108, 34); win(133, 38);
  cone(112, 8, 28, 17, '#7044b0');
  bricks(8, 62, 208, 65, '#9c98b8'); merlons(38, 61, 150, '#9c98b8');
  for (const x of [2, 184]) { bricks(x, 38, 38, 89, '#aca8c4'); merlons(x, 38, 38, '#aca8c4'); cone(x + 19, 10, 42, 24, '#7044b0'); win(x + 16, 54); win(x + 16, 84); }
  for (const x of [56, 150]) { X(g, x, 74, 18, 34, INK); X(g, x + 1, 75, 16, 30, '#a83848'); X(g, x + 1, 75, 3, 30, '#e06860'); for (let i = 0; i < 8; i++) { X(g, x + 1 + i, 105 + i - 4, 1, 4, '#a83848'); X(g, x + 16 - i, 105 + i - 4, 1, 4, '#7c2438'); } G.spark(g, x + 9, 88, 6, '#ffd870'); }
  G.disc(g, 112, 98, 21, INK); X(g, 91, 98, 43, 30, INK); G.disc(g, 112, 98, 20, '#d8d4e8'); X(g, 92, 98, 41, 30, '#d8d4e8'); G.disc(g, 112, 99, 17, INK); X(g, 95, 99, 35, 29, INK); G.disc(g, 112, 100, 16, '#141020'); X(g, 96, 100, 33, 28, '#141020');
  for (let i = 0; i < 9; i++) { const a = Math.PI + i * Math.PI / 8; G.line(g, 112 + Math.cos(a) * 17, 98 + Math.sin(a) * 17, 112 + Math.cos(a) * 20, 98 + Math.sin(a) * 20, '#6c6888'); }
  G.panel(g, 86, 66, 53, 12, { edge: INK, line: '#d8b060', fill: '#5c2430' }); G.text(g, 'DEPRECATED', 113, 69, { small: true, align: 'center', color: '#ffe0a0' });
  return c;
}

/* ------------------------------------------------------------ painting rooms */
const THEMES = {
  castle: { ceil: '#201830', face: '#6c64a0', trim: '#c8b870', floor: '#8880a8', grid: 1 },
  house: { ceil: '#2c1810', face: '#c89860', trim: '#885028', floor: '#c8884c', plank: 1 },
  cave: { ceil: '#1c1410', face: '#94704c', trim: '#503420', floor: '#b08c60', rough: 1 },
  dev: { ceil: '#2c100c', face: '#d97757', trim: '#ffe0a0', floor: '#f0dcc0', check: 1 }
};
function paintRoom(def) {
  const T = THEMES[def.theme], ex = { ...def.exits }; if (def.out) ex.S = ex.S || ['out'];
  const ground = pix(W, H, (x, y) => {
    const dl = x, dr = 255 - x, dt = y, db = 223 - y, d = Math.min(dl, dr, dt, db);
    if (d < 32) {
      const side = d === dt ? 0 : d === dl ? 1 : d === dr ? 2 : 3, u = side === 0 || side === 3 ? x : y, sh = [.12, -.1, -.22, -.38][side];
      if (d < 7) return (x + y) % 6 === 0 ? G.shade(T.ceil, .12) : T.ceil; if (d === 7) return G.shade(T.trim, sh + .1); if (d === 8) return INK;
      if (d > 28) return d === 29 ? G.shade(T.trim, sh + .3) : d === 30 ? G.shade(T.trim, sh) : INK;
      if (T.rough) { const n = vnoise(x / 5, y / 5, 8) + ((x + y) & 1 ? .06 : -.06); return G.shade(T.face, sh + (n > .65 ? .22 : n < .35 ? -.28 : 0)); }
      if (T.plank) return G.shade(T.face, sh + (u % 8 === 0 ? -.35 : u % 8 === 1 ? .15 : 0) + (d > 22 && d < 25 ? -.3 : 0));
      const row = (d - 9) / 7 | 0, k = (u + row * 7) % 16, e = (d - 9) % 7; return G.shade(T.face, sh + (e === 6 || k === 15 ? -.35 : e === 0 || k === 0 ? .2 : (hash((u + row * 7) >> 4, row, side) - .5) * .2));
    }
    let k = 0; const X = x % 16, Y = y % 16, h1 = hash(x >> 4, y >> 4, 3);
    if (T.plank) k = Y % 8 === 7 ? -.3 : Y % 8 === 0 ? .14 : (x + (y >> 3) * 23) % 40 === 0 ? -.3 : hash(x >> 3, y, 2) > .8 ? -.07 : 0;
    else if (T.rough) { const n = vnoise(x / 7, y / 7, 5) + ((x + y) & 1 ? .05 : -.05); k = n > .68 ? .12 : n < .3 ? -.12 : hash(x >> 1, y >> 1, 6) > .97 ? -.25 : 0; }
    else if (T.check) k = ((x >> 4) + (y >> 4)) & 1 ? (X === 0 || Y === 0 ? .4 : 0) : (X === 15 || Y === 15 ? -.35 : -.16);
    else k = X === 15 || Y === 15 ? -.32 : X === 0 || Y === 0 ? .22 : (h1 - .5) * .14 + (h1 > .86 && (X * 3 + Y * 5) % 17 < 2 ? -.2 : 0);
    if (dt < 40) k -= .28; if (dl < 37) k -= .18; return G.shade(T.floor, k);
  });
  const g = ground.getContext('2d'), [over, og] = G.canvas(W, H), pass = G.shade(T.floor, -.35), X = G.rect;
  for (const d in ex) {
    if (d === 'N') { X(g, 108, 0, 40, 32, INK); X(g, 109, 0, 38, 32, T.trim); X(g, 112, 0, 32, 34, pass); X(g, 112, 0, 32, 10, G.shade(pass, -.6)); for (let y = 10; y < 32; y += 8) X(g, 112, y, 32, 1, G.shade(pass, .15)); X(og, 106, 0, 44, 13, INK); X(og, 107, 0, 42, 12, T.trim); X(og, 107, 9, 42, 3, G.shade(T.trim, -.35)); X(og, 124, 2, 8, 6, C.clay); }
    if (d === 'S') { X(g, 108, 192, 40, 32, INK); X(g, 109, 192, 38, 32, G.shade(T.trim, -.3)); X(g, 112, 190, 32, 34, pass); X(g, 112, 214, 32, 10, G.shade(pass, -.5)); if (def.out) { X(g, 116, 194, 24, 12, T.plank ? '#58a060' : '#a04848'); G.frame(g, 116, 194, 24, 12, '#f0d890'); } X(og, 106, 215, 44, 9, INK); X(og, 107, 216, 42, 8, G.shade(T.trim, -.2)); }
    if (d === 'W' || d === 'E') { const x = d === 'W' ? 0 : 224; X(g, x, 92, 32, 40, INK); X(g, x, 93, 32, 38, G.shade(T.trim, -.15)); X(g, x + (d === 'W' ? 0 : -2), 96, 34, 32, pass); X(g, d === 'W' ? 0 : 246, 96, 10, 32, G.shade(pass, -.5)); X(og, d === 'W' ? 0 : 247, 90, 9, 44, INK); X(og, d === 'W' ? 0 : 248, 91, 8, 42, T.trim); }
  }
  // pits, pools, carpets, rugs
  const t = (x, y) => (def.rows[y - 2] || '')[x - 2] || '#';
  for (let y = 2; y < 12; y++) for (let x = 2; x < 14; x++) {
    const c = t(x, y), px = x * 16, py = y * 16;
    if (c === 'O') { X(g, px, py, 16, 16, '#0a0612'); if (t(x, y - 1) !== 'O') { X(g, px, py, 16, 7, G.shade(T.floor, -.5)); X(g, px, py, 16, 1, INK); for (let i = 0; i < 16; i += 4) X(g, px + i, py + 1, 1, 6, G.shade(T.floor, -.7)); X(g, px, py + 7, 16, 3, '#1c1228'); } if (t(x, y + 1) !== 'O') X(g, px, py + 14, 16, 2, G.shade(T.floor, .35)); }
    if (c === '~') { X(g, px, py, 16, 16, '#3470d0'); for (let i = 0; i < 4; i++) X(g, px + hash(x, y, i) * 11, py + 2 + i * 4, 4, 1, '#78b8f4'); if (t(x, y - 1) !== '~') { X(g, px, py, 16, 4, '#5c4028'); X(g, px, py + 4, 16, 1, '#c8ecff'); } if (t(x - 1, y) !== '~') X(g, px, py, 2, 16, '#c8ecff'); if (t(x + 1, y) !== '~') X(g, px + 14, py, 2, 16, '#c8ecff'); if (t(x, y + 1) !== '~') X(g, px, py + 14, 16, 2, '#c8ecff'); }
    if (c === 'c' || c === 'r') { const a = c === 'c' ? '#a83848' : '#4c78b8', b = '#f0c860'; X(g, px, py, 16, 16, a); for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) if ((i + j) % 8 === 0 && (i - j + 16) % 8 === 0) X(g, px + i, py + j, 1, 1, G.shade(a, .3)); if (t(x - 1, y) !== c) { X(g, px, py, 1, 16, INK); X(g, px + 1, py, 2, 16, b); } if (t(x + 1, y) !== c) { X(g, px + 15, py, 1, 16, INK); X(g, px + 13, py, 2, 16, b); } if (t(x, y - 1) !== c) { X(g, px, py, 16, 1, INK); X(g, px, py + 1, 16, 2, b); } if (t(x, y + 1) !== c) { X(g, px, py + 15, 16, 1, INK); X(g, px, py + 13, 16, 2, b); } }
  }
  if (def.theme === 'castle' && def.id !== 'd9') for (const x of [176]) { X(g, x, 9, 18, 21, INK); X(g, x + 1, 9, 16, 19, '#a83848'); X(g, x + 1, 9, 3, 19, '#d86068'); G.spark(g, x + 9, 18, 6, '#ffd870'); for (let i = 0; i < 16; i += 4) X(g, x + 1 + i, 28, 2, 2, '#f0c050'); }
  if (def.id === 'd10') { for (const [r, c] of [[46, '#5c5488'], [44, '#9c94c4'], [42, '#746ca0'], [30, '#5c5488'], [29, '#847cb0']]) G.disc(g, 128, 112, r, c); G.spark(g, 128, 112, 27, '#c0b8e4'); }
  if (def.id === 'secret') G.spark(g, 128, 112, 34, C.clayLight);
  return { ground, over };
}
const CELL = { b: 'bush', w: 'grass', P: 'pot', S: 'sign', G: 'grave', o: 'stone', h: 'peg', C: 'chest', Z: 'chestO', B: 'block', X: 'statue', u: 'plate', t: 'torch', L: 'torch', I: 'shelf', Q: 'table', N: 'counter', F: 'fire', A: 'tv', E: 'bedT', e: 'bedB', V: 'barrel', ',': 'stump' };

/* ------------------------------------------------------------ tunes (all original) */
const SONG = {
  title: { bpm: 96, ch: [
    { wave: 'pulse25', vol: .15, vib: .006, notes: 'D4:6 A4:2 G4:4 F4:4 | E4:6 F4:2 D4:8 | F4:6 C5:2 Bb4:4 A4:4 | G4:4 A4:4 F4:8 | D5:6 C5:2 A4:4 F4:4 | G4:6 Bb4:2 A4:8 | Bb4:4 A4:2 G4:2 E4:4 C#4:4 | D4:12 -:4' },
    { wave: 'pulse12', vol: .09, notes: 'D3:2 F3 A3 F3 D3 F3 A3 F3 | C3 E3 A3 E3 D3 F3 A3 F3 | F3 A3 C4 A3 Bb3 D4 F4 D4 | C3 E3 G3 E3 F3 A3 C4 A3 | D3 F3 A3 D4 F3 A3 C4 A3 | G3 Bb3 D4 Bb3 A3 C4 E4 C4 | G3 Bb3 D4 Bb3 A3 C#4 E4 C#4 | D3 F3 A3 D4 A3 F3 D3 A2' },
    { wave: 'tri', vol: .24, notes: 'D2:8 D3 | A2 D2 | F2 Bb2 | C2 F2 | D2 F2 | G2 A2 | G2 A2 | D2 D2' },
    { wave: 'drums', vol: .1, notes: '-:16 | -:12 t:2 t | c:16 | -:12 t:2 t | c:16 | -:12 t:2 t | t:4 t t:2 t t t | c:16' }] },
  over: { bpm: 132, ch: [
    { wave: 'pulse25', vol: .15, notes: 'A4:3 D5:1 F#5:4 E5:2 D5 E5:4 | C5:3 E5:1 G5:4 F#5:2 E5 D5:4 | B4:3 D5:1 G5:4 A5 B5 | A5:6 G5:2 F#5:4 E5 | F#5:3 E5:1 D5:4 A4 D5 | G5:3 F#5:1 E5:4 C5 E5 | D5 G5:2 A5 B5:4 A5:2 G5 | A5:8 -:4 A4:2 A4 | B5:6 A5:2 G5:4 D5:4 | A5:6 F#5:2 D5:8 | G5:3 F#5:1 E5:4 B4 E5 | C#5:4 E5:2 A5 A5:8 | D5:3 G5:1 B5:4 A5:2 B5 G5:4 | F#5:3 A5:1 D6:4 A5:8 | E5:2 G5 C6 B5 G5:4 E5 | A5:8 C#5:4 E5' },
    { wave: 'pulse12', vol: .09, notes: 'D4:2 F#4 A4 F#4 D4 F#4 A4 F#4 | C4 E4 G4 E4 C4 E4 G4 E4 | G3 B3 D4 B3 G3 B3 D4 B3 | A3 C#4 E4 C#4 A3 C#4 E4 C#4 | D4 F#4 A4 F#4 D4 F#4 A4 F#4 | C4 E4 G4 E4 C4 E4 G4 E4 | G3 B3 D4 B3 G3 B3 D4 B3 | A3 C#4 E4 C#4 E4 C#4 E4 G4 | G3 B3 D4 B3 G3 B3 D4 B3 | D4 F#4 A4 F#4 D4 F#4 A4 F#4 | E4 G4 B4 G4 E4 G4 B4 G4 | A3 C#4 E4 C#4 A3 C#4 E4 C#4 | G3 B3 D4 B3 G3 B3 D4 B3 | D4 F#4 A4 F#4 D4 F#4 A4 F#4 | C4 E4 G4 E4 C4 E4 G4 E4 | A3 C#4 E4 C#4 E4 C#4 E4 G4' },
    { wave: 'tri', vol: .26, notes: 'D3:4 D3:2 D3 A2:4 D3 | C3 C3:2 C3 G2:4 C3 | G2 G2:2 G2 D3:4 G2 | A2 A2:2 A2 E3:4 A2 | D3 D3:2 D3 A2:4 D3 | C3 C3:2 C3 G2:4 C3 | G2 G2:2 G2 D3:4 G2 | A2 A2:2 A2 A2:4 C#3 | G2 G2:2 G2 D3:4 G2 | D3 D3:2 D3 A2:4 D3 | E3 E3:2 E3 B2:4 E3 | A2 A2:2 A2 E3:4 A2 | G2 G2:2 G2 D3:4 G2 | D3 D3:2 D3 A2:4 D3 | C3 C3:2 C3 G2:4 C3 | A2 A2:2 A2 A2:4 C#3' },
    { wave: 'drums', vol: .16, notes: 'k:4 s:2 s:1 s k:4 s | k s:2 s:1 s k:4 s:2 s' }] },
  village: { bpm: 104, ch: [
    { wave: 'pulse12', vol: .15, vib: .004, notes: 'F4:4 A4 C5 A4 | Bb4:6 A4:2 G4:8 | E4:4 G4 Bb4 G4 | A4:6 G4:2 F4:8 | D5:4 C5 A4 F4 | G4:6 A4:2 Bb4:8 | A4:4 G4 E4 C4 | F4:12 -:4' },
    { wave: 'tri', vol: .2, notes: 'F3:2 C4 A3 C4 F3 C4 A3 C4 | G3 D4 Bb3 D4 G3 D4 Bb3 D4 | C3 G3 E3 G3 C3 G3 E3 G3 | F3 C4 A3 C4 F3 C4 A3 C4 | D3 A3 F3 A3 D3 A3 F3 A3 | G3 D4 Bb3 D4 G3 D4 Bb3 D4 | C3 G3 E3 G3 C3 G3 E3 G3 | F3 C4 A3 C4 F3 A3 F3 -' },
    { wave: 'pulse25', vol: .06, notes: 'A3+C4:16 | Bb3+D4 | Bb3+E4 | A3+C4 | F3+A3 | Bb3+D4 | G3+E4 | A3+F4' }] },
  rain: { bpm: 84, ch: [
    { wave: 'pulse12', vol: .17, vib: .005, notes: 'E4:8 G4:4 F#4 | B3:16 | C4:8 E4:4 D4 | B3:16 | A4:8 C5:4 B4 | G4:16 | F#4:8 A4:4 C5 | B4:16' },
    { wave: 'tri', vol: .2, notes: 'E3:4 B3 G3 B3 | D3 B3 F#3 B3 | C3 G3 E3 G3 | B2 F#3 D#3 F#3 | A2 E3 C3 E3 | E3 B3 G3 B3 | D3 A3 F#3 A3 | B2 F#3 D#3 F#3' }] },
  dungeon: { bpm: 92, ch: [
    { wave: 'pulse25', vol: .155, vib: .008, notes: 'C4:8 Eb4 | F#4:12 F4:4 | Eb4:8 B3 | C4:16 | G4:8 Ab4 | F#4:12 Eb4:4 | D4:8 F4 | C4:12 B3:4' },
    { wave: 'pulse12', vol: .09, notes: 'C3:2 G3 Eb3 G3 C3 G3 Eb3 G3 | C3 F#3 Eb3 F#3 C3 F#3 Eb3 F#3 | Ab2 Eb3 B2 Eb3 Ab2 Eb3 B2 Eb3 | C3 G3 Eb3 G3 C3 G3 Eb3 G3' },
    { wave: 'tri', vol: .24, notes: 'C2:12 C2:4 | C2:12 B1:4 | Ab1:12 G1:4 | C2:16' },
    { wave: 'drums', vol: .09, notes: '-:12 h:2 h | t:4 -:12' }] },
  boss: { bpm: 156, ch: [
    { wave: 'saw', vol: .135, notes: 'E4:2 E4 G4 E4 Bb4:4 A4:2 G4 | E4 E4 G4 E4 C5:4 B4 | E4:2 E4 G4 E4 Bb4:4 A4:2 G4 | F4:4 G4 D#4 B3 | A4:2 A4 C5 A4 Eb5:4 D5:2 C5 | A4 A4 C5 A4 F5:4 E5 | D5:2 C5 B4 A4 G#4 A4 B4 D5 | B4:8 D#5 | C5:4 E5:2 G5 E5:4 C5 | D5:4 F#5:2 A5 F#5:4 D5 | E5:2 F#5 G5 E5 B4:4 E5 | G5:4 F#5 E5:8 | C5:4 E5:2 G5 C6:4 G5 | D5:4 F#5:2 A5 D6:4 A5 | B5:2 A5 F#5 D#5 F#5:4 B4 | D#5:4 F#5 B4:8' },
    { wave: 'pulse25', vol: .07, notes: 'E3+B3:4 - E3+G3 - | E3+B3 - E3+C4 - | E3+B3 - E3+G3 - | F3+C4 - B2+F#3 - | A3+E4 - A3+D#4 - | A3+E4 - A3+F4 - | D3+A3 - E3+B3 - | B2+F#3:8 B2+A3 | C4+G4:4 - C4+G4 - | D4+A4 - D4+A4 - | E4+B4 - E4+B4 - | E4+B4 - E4+B4 - | C4+G4 - C4+G4 - | D4+A4 - D4+A4 - | B3+F#4 - B3+F#4 - | B3+F#4:8 B3+D#4' },
    { wave: 'tri', vol: .28, notes: 'E2:2 E2 E2 E2 E2 E2 G2 F#2 | E2 E2 E2 E2 E2 E2 D2 D#2 | E2 E2 E2 E2 E2 E2 G2 F#2 | F2 F2 F2 F2 B1 B1 B1 B1 | A2 A2 A2 A2 A2 A2 C3 B2 | A2 A2 A2 A2 A2 A2 G2 G#2 | D2 D2 D2 D2 E2 E2 E2 E2 | B1 B1 B1 B1 B1 B1 C2 D#2 | C3 C3 C3 C3 C3 C3 C3 C3 | D3 D3 D3 D3 D3 D3 D3 D3 | E2 E2 E2 E2 E2 E2 E2 E2 | E2 E2 E2 E2 E2 E2 E2 E2 | C3 C3 C3 C3 C3 C3 C3 C3 | D3 D3 D3 D3 D3 D3 D3 D3 | B1 B1 B1 B1 B1 B1 B1 B1 | B1 B1 B1 B1 B1 B1 C2 D#2' },
    { wave: 'drums', vol: .18, notes: 'k:2 h s h k k s h' }] },
  end: { bpm: 100, ch: [
    { wave: 'pulse25', vol: .14, vib: .005, notes: 'G4:4 B4 D5:6 E5:2 | C5:4 E5 D5:8 | B4:4 D5 G5:6 F#5:2 | E5:4 D5 A4:8 | C5:4 E5 A5:6 G5:2 | F#5:4 D5 G5:8 | E5:4 C5 D5 F#4 | G4:12 -:4' },
    { wave: 'pulse12', vol: .08, notes: 'G3:2 B3 D4 B3 G3 B3 D4 B3 | C4 E4 G4 E4 G3 B3 D4 B3 | G3 B3 D4 B3 E3 G3 B3 G3 | C4 E4 G4 E4 D3 F#3 A3 F#3 | A3 C4 E4 C4 A3 C4 E4 C4 | D3 F#3 A3 F#3 G3 B3 D4 B3 | C4 E4 G4 E4 D3 F#3 A3 F#3 | G3 B3 D4 B3 G4 D4 B3 G3' },
    { wave: 'tri', vol: .24, notes: 'G2:8 G2 | C3 G2 | G2 E2 | C3 D3 | A2 A2 | D2 G2 | C3 D3 | G2 G2' },
    { wave: 'drums', vol: .1, notes: 'k:4 h s h | k h s:2 h h:4' }] },
  over2: { bpm: 80, ch: [{ wave: 'tri', vol: .3, notes: 'A3:4 G3 F3 E3 | D3:16' }, { wave: 'pulse12', vol: .12, notes: 'C4+E4:8 A3+C4 | F3+A3:16' }] }
};

/* ------------------------------------------------------------ words */
const SIGNS = {
  '26,33': ['README VILLAGE. Population: 7, plus ducks.\nPlease wipe your feet and close your tabs.'],
  '20,20': ['WEST: LEGACY WOODS.\nNobody remembers why these trees are here. Do NOT delete them.'],
  '22,16': ['NORTH: MT. STACKOVERFLOW\nEAST: DEPRECATED CASTLE\nSOUTH: README VILLAGE\nThis sign has been marked as a duplicate.'],
  '38,11': ['DEPRECATED CASTLE.\nThis castle will be removed in a future version. (Posted 1987.)'],
  '55,10': ['ABANDONWARE CEMETERY.\nPlease do not blow on the headstones. It does not actually help.']
};
const GRAVES = { '51,3': 'DIAL-UP\n1981 - 2005\n"NO CARRIER"', '54,3': 'THE SAVE BATTERY\nHe held your 60-hour file. He let go.', '57,3': 'CLIP ART SCREEN BEAN\nStill cheering, somewhere.', '60,3': 'FLOPPY\n"I am a save icon now."', '51,5': 'MY CONTEXT WINDOW\nIt was so young. What were we talking about?', '54,5': 'HERE LIES A TODO\n"fix later" - 1994', '57,5': 'This one has scratch marks on the ground, as if it had been PUSHED.', '60,5': 'TAB 47\nKept open for three years. Never read.', '51,7': 'VHS\nBe kind. Rewind.', '54,7': 'UNSAVED ESSAY\nDue Monday.', '60,7': 'LEEROY\nHe went in first.' };
const ITEMS = {
  lamp: { art: 'lamp', n: 'the LANTERN', d: 'It lights dark places. Stand at a cold torch and press @b to light it.' },
  sword: { art: 'sword', n: 'the SWORD and SHIELD', d: 'Press @b to swing. HOLD @b, then let go, for a spin attack! Your shield blocks shots from the front.' },
  api: { art: 'api', n: 'the API KEY', d: 'It opens the DEPRECATED CASTLE. Never, ever paste it into a public repository.' },
  key: { art: 'key', n: 'a SMALL KEY', d: 'It opens one locked door, then vanishes. Nobody questions this.' },
  map: { art: 'mapi', n: 'the DUNGEON MAP', d: 'Press @y to unfold it. It is a sitemap, technically.' },
  root: { art: 'root', n: 'the ROOT KEY', d: 'sudo open everything. It fits the BIG CHEST and the BIG DOOR.' },
  hook: { art: 'hook', n: 'the WEBHOOK', d: 'Fire it with @a. It grabs iron PEGS and yanks you across gaps. It also stuns foes. 200 OK!' },
  boom: { art: 'boom', n: 'the CALLBACK', d: 'Throw it with @a. It always comes back, usually with a result. Swap items with @x.' },
  vessel: { art: 'vessel', n: 'a HEART CONTAINER', d: 'Your life bar grew by one. Uptime is up!' },
  retry: { art: 'retry', n: 'a RETRY POTION', d: 'If you run out of hearts it tries again for you. With exponential backoff.' },
  tok50: { art: 'tok5', n: '50 TOKENS', d: 'Spend them on something thoughtful.' }, tok100: { art: 'tok5', n: '100 TOKENS', d: 'A whole island, and somebody left it unguarded.' },
  docs: { art: 'docs', n: 'the LOST DOCS', d: 'Every page is here. Even the one that explains the build.' }
};
const ZONES = { home: 'CACHE COTTAGE', village: 'README VILLAGE', forest: 'LEGACY WOODS', cross: 'GIT CROSSING', lake: 'THE DATA LAKE', mount: 'MT. STACKOVERFLOW', castle: 'DEPRECATED CASTLE', grave: 'ABANDONWARE CEMETERY' };
const zoneOf = (x, y) => y >= 28 ? (x < 16 ? 'home' : x < 45 ? 'village' : 'lake') : y >= 14 ? (x < 16 ? 'forest' : x > 35 && y > 17 ? 'lake' : 'cross') : x < 32 ? (y > 9 ? 'cross' : 'mount') : x < 48 ? 'castle' : 'grave';
const STORY = [
  ['Long ago, in the age of cartridges, the kingdom kept every answer in one great book:', 'THE DOCS.'],
  ['Then came THE HALLUCINATOR. He was charming. He was fluent. He was completely wrong.', 'He took the Docs, so nobody could check.'],
  ['Princess Clawdia asked him for a source. He locked her in the Deprecated Castle.', 'She has already filed a ticket.'],
  ['Now a small terracotta hero in a green hat must find the way. And read the manual, page 7.', '(Page 7 is missing.)']
];
const KEEP = { root: 1, vessel: 1 }; // floor items that never blink away
const DV = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // right, down, left, up
const OPP = { N: 'S', S: 'N', E: 'W', W: 'E' }, DIRV = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
const DOORCELL = { N: [[7, 1], [8, 1]], S: [[7, 12], [8, 12]], W: [[1, 6], [1, 7]], E: [[14, 6], [14, 7]] };

/* ============================================================ the cartridge */
function create(api) {
  const { rand, irand, pick, held, pressed, sfx } = api, clamp = G.clamp;
  const OA = paintOver(), dark = G.canvas(W, H), roomArt = {};
  let mode = 'title', t = 0, menu = 0, idle = 0, S = null, A = null, hero = null, foes = [], npcs = [], shots = [], drops = [], parts = [], floats = [];
  let dlg = null, trans = null, stop = 0, shake = 0, got = null, mapOpen = 0, zone = '', banner = null, boomer = null, hook = null, dawnT = 0, flash = 0, swarm = 0, duckHits = 0, cheats = {}, boss = null, gem = null, endT = 0, story = 0, deadT = 0, cam = { x: 0, y: 0 }, introT = 0, best = false, finalScore = 0, titleArt = null, rainDrops = [];
  for (let i = 0; i < 70; i++) rainDrops.push([hash(i, 1) * 300, hash(i, 2) * 240, 4 + hash(i, 3) * 3]);
  const fresh = () => ({ hp: 6, max: 6, tok: 0, keys: 0, f: {}, seen: {}, items: [], item: 0, time: 0, deaths: 0, cp: ['home', 40, 72, 1] });
  const F = k => !!(S && S.f[k]), key = (x, y) => x + ',' + y;
  const say = (text, o = {}) => { // '@b' in text becomes the player's real button name
    const s = text.replace(/@([a-z])/g, (_, b) => api.btn(b)), lines = G.wrap(s, 34).split('\n'), pages = []; for (let i = 0; i < lines.length; i += 4) pages.push(lines.slice(i, i + 4).join('\n'));
    const d = { pages, i: 0, n: 0, who: o.who || '', then: o.then, opts: o.opts, sel: 0, pick: o.pick, v: o.v || 1 }; if (dlg) { let q = dlg; while (q.next) q = q.next; q.next = d; } else dlg = d; return d;
  };
  const talk = (who, arr, then, v) => arr.forEach((s, i) => say(s, { who, v, then: i === arr.length - 1 ? then : null }));
  const puff = (x, y, n, cols, sp = 1.4, o = {}) => { for (let i = 0; i < n && parts.length < 130; i++) { const a = rand(0, 6.28), s = rand(.3, 1) * sp; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (o.up || 0), g: o.g || 0, t: 0, life: irand(14, 30), c: pick(cols), s: o.s || irand(1, 3), k: o.k }); } };
  const float = (x, y, s, c = '#fff') => floats.push({ x, y, s, c, t: 0 });
  const save = cp => { if (cp) S.cp = cp; if (!cheats.nosave) api.save.set('slot', S); };

  /* ---------------------------------------------------- places */
  const cellAt = (tx, ty) => tx < 0 || ty < 0 || tx >= A.w || ty >= A.h ? '#' : A.t[ty][tx];
  const charAt = (x, y) => cellAt(Math.floor(x / 16), Math.floor(y / 16));
  function drawCell(x, y) {
    const g = A.wg, X = x * 16, Y = y * 16, c = A.t[y][x]; g.drawImage(A.ground, X, Y, 16, 16, X, Y, 16, 16);
    if (c === 'f') { const n = (a, b) => cellAt(x + a, y + b) === 'f'; const R = G.rect; if (n(1, 0)) for (const j of [5, 10]) { R(g, X + 8, Y + j - 1, 8, 4, INK); R(g, X + 8, Y + j, 8, 2, '#e0b888'); } if (n(-1, 0)) for (const j of [5, 10]) { R(g, X, Y + j - 1, 8, 4, INK); R(g, X, Y + j, 8, 2, '#e0b888'); } if (n(0, 1)) { R(g, X + 6, Y + 8, 4, 8, INK); R(g, X + 7, Y + 8, 2, 8, '#a87848'); } if (n(0, -1)) { R(g, X + 6, Y, 4, 4, INK); R(g, X + 7, Y, 2, 4, '#a87848'); } R(g, X + 4, Y + 1, 8, 14, INK); R(g, X + 5, Y + 2, 6, 12, '#c08850'); R(g, X + 5, Y + 2, 2, 12, '#f0c898'); R(g, X + 5, Y + 2, 6, 2, '#f8dcb0'); }
    else if (c === '1') g.drawImage(ART.big, X, Y); else if (c === '3') g.drawImage(ART.bigO, X, Y);
    else if (CELL[c]) { const im = ART[CELL[c]]; if ('bPVoG'.includes(c)) { g.globalAlpha = .3; G.rect(g, X + 2, Y + 13, 13, 3, '#000'); g.globalAlpha = 1; } g.drawImage(im, X + (16 - im.width >> 1), Y + (c === ',' ? 4 : 16 - im.height)); }
    if (c === '2') g.drawImage(ART.big, 16, 0, 16, 16, X, Y, 16, 16); if (c === '4') g.drawImage(ART.bigO, 16, 0, 16, 16, X, Y, 16, 16);
    if (c === '!' && A.over) { G.rect(g, X, Y - 12, 16, 28, '#141020'); for (let i = 2; i < 16; i += 5) { G.rect(g, X + i, Y - 12, 2, 28, '#a8a0b8'); G.rect(g, X + i + 1, Y - 12, 1, 28, '#5c5470'); } for (const j of [-8, 0, 8]) G.rect(g, X, Y + j, 16, 2, '#7c7490'); if (x === 40) { G.rect(g, X - 5, Y - 3, 10, 10, INK); G.rect(g, X - 4, Y - 2, 8, 8, '#f0c050'); G.rect(g, X - 1, Y, 2, 4, INK); } }
  }
  const setCell = (x, y, c) => { A.t[y][x] = c; drawCell(x, y); };
  const pairOf = (a, b) => 'u:' + [a, b].sort().join('-');
  let overWork = null;
  function load(id, x, y, dir) {
    foes = []; npcs = []; shots = []; drops = []; parts = []; floats = []; banner = boomer = hook = null; boss = null; gem = null; swarm = 0; duckHits = 0;
    if (id === 'over') {
      if (!overWork) overWork = G.canvas(1024, 672);
      A = { id, over: true, w: 64, h: 42, t: OVER.map(r => [...r]), ground: OA.ground, top: OA.over, work: overWork[0], wg: overWork[1], fires: [], theme: 'over' };
      for (const s of STAMPS) if (s.k === 'house') for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) A.t[s.y + j][s.x + i] = j === 3 && i === 2 ? 'D' : 'H';
      if (!F('castle')) A.t[7][39] = A.t[7][40] = '!';
      if (F('grave')) { A.t[4][57] = 'G'; A.t[5][57] = 'D'; }
      for (const i of [x - 5, x + 4.9]) for (const j of [y - 7, y - .1]) if (A.t[j >> 4][i >> 4] === 'b') A.t[j >> 4][i >> 4] = '.'; // never wake up inside a bush that grew back
      if (F('o:over:42,24')) A.t[24][42] = 'Z';
      if (F('ambush') || F('api')) A.t[17][4] = F('api') ? 'Z' : 'C';
      A.wg.drawImage(OA.ground, 0, 0); for (let j = 0; j < 42; j++) for (let i = 0; i < 64; i++) if (CELL[A.t[j][i]] || A.t[j][i] === 'f' || A.t[j][i] === '!') drawCell(i, j);
      if (F('grave')) drawHole();
      populate();
    } else {
      const def = ROOMS[id], art = roomArt[id] || (roomArt[id] = { ...paintRoom(def), work: G.canvas(W, H) });
      A = { id, def, w: 16, h: 14, t: Array.from({ length: 14 }, (_, j) => Array.from({ length: 16 }, (_, i) => (def.rows[j - 2] || '')[i - 2] || '#')), ground: art.ground, top: art.over, work: art.work[0], wg: art.work[1], fires: [], doors: {}, theme: def.theme, dark: def.dark && !F('p:' + id), under: {} };
      const ex = { ...def.exits }; if (def.out && !ex.S) ex.S = ['out'];
      for (const d in ex) { const dv = DIRV[d]; for (const [i, j] of DOORCELL[d]) { A.t[j][i] = 'd'; A.t[j + dv[1]][i + dv[0]] = 'd'; }
        const [to, lock] = ex[d]; let l = null; if ((lock === 'key' || lock === 'root') && !F(pairOf(id, to))) l = lock; if (lock === 'lights' && !F('p:' + id)) l = 'shut'; if (lock === 'fight' && !F('c:' + id)) l = 'fight'; A.doors[d] = { to, lock: l, a: l && l !== 'fight' ? 0 : 1 }; if (l && l !== 'fight') for (const [i, j] of DOORCELL[d]) A.t[j][i] = '!'; }
      if (F('p:' + id) && def.prize) A.t[def.prize[1]][def.prize[0]] = 'C';
      if (id === 'd5' && F('p:d5')) for (const r of A.t) r.forEach((c, i) => { if (c === 't') r[i] = 'L'; });
      if (id === 'd3' && F('p:d3')) { for (const r of A.t) r.forEach((c, i) => { if (c === 'B') r[i] = '.'; if (c === 'u') r[i] = 'B'; }); }
      for (const k in def.chests) { if (!F('o:' + id + ':' + k)) continue; if (k === 'big') { for (const r of A.t) r.forEach((c, i) => { if (c === '1') r[i] = '3'; if (c === '2') r[i] = '4'; }); } else { const [i, j] = k.split(',').map(Number); A.t[j][i] = 'Z'; } }
      A.wg.drawImage(art.ground, 0, 0); for (let j = 0; j < 14; j++) for (let i = 0; i < 16; i++) { const c = A.t[j][i]; if (CELL[c] || '1234'.includes(c)) drawCell(i, j); if (c === 'L' || c === 'F') A.fires.push([i * 16 + 8, j * 16 + (c === 'F' ? 14 : 6)]); }
      if (id === 'd10' && F('win')) { S.f['c:d10'] = 1; if (!F('docs')) gem = { y: 60, t: 0 }; }
      if (!F('c:' + id)) for (const [k, fx, fy, v] of def.foes) spawn(k, fx * 16 + 8, fy * 16 + 14, v);
      if (id === 'd8' && F('c:d8')) { if (!F('root')) drop(128, 112, 'root'); if (!F('o:d8:v')) drop(152, 112, 'vessel'); } // nobody gets stuck without them
      roomNpcs(id); if (def.at) S.seen[id] = 1;
    }
    Object.assign(hero, { x, y, dir, st: 'walk', t: 0, vx: 0, vy: 0, kb: 0, carry: null, safe: [x, y], push: 0, ch: 0, buf: 0 }); follow(1);
    if (id === 'd10' && !F('win')) { S.f['c:d9'] = 1; save(['d9', 128, 46, 3]); } // a retry starts at the boss door, not a hall away
    if (['d1', 'd4', 'd5', 'd9'].includes(id) || (ROOMS[id] && ROOMS[id].out)) save([id, x, y, dir]); setMusic();
  }
  function drawHole() { const X = 57 * 16, Y = 5 * 16, g = A.wg; G.rect(g, X, Y, 16, 16, INK); for (let i = 0; i < 4; i++) G.rect(g, X + 1, Y + 1 + i * 4, 14, 3, G.shade('#b8b0c8', -.15 - i * .2)); }
  function setMusic() {
    if (mode !== 'play') return; if (A.id === 'd10') return api.music(F('win') ? null : SONG.boss);
    if (A.over) { const z = zoneOf(hero.x >> 4, hero.y >> 4); return api.music(!F('dawn') ? SONG.rain : z === 'village' || z === 'home' ? SONG.village : SONG.over); }
    api.music(!F('dawn') ? SONG.rain : A.theme === 'castle' || A.theme === 'cave' ? SONG.dungeon : SONG.village);
  }
  const zoneTick = () => { const z = zoneOf(hero.x >> 4, hero.y >> 4); if (z === zone) return; zone = z; banner = { s: ZONES[z], t: 0 }; if (F('sword') && z === 'village' && !F('dawn')) { S.f.dawn = 1; dawnT = 200; sfx('secret'); banner.s = 'THE RAIN STOPS'; } setMusic(); save(['over', hero.x, hero.y, hero.dir]); };
  const wipe = fn => { trans = { k: 'iris', t: 0, fn }; };
  function goThrough(d) { const { to } = A.doors[d], out = A.def.out, dv = DIRV[d]; if (to === 'out') { sfx('door'); const o = out; return wipe(() => { load('over', o[0] * 16 + (A.id === 'd1' ? 16 : 8), o[1] * 16 + 14, 1); zone = ''; }); }
    const old = { doors: A.doors, work: A.work, top: A.top, fires: A.fires, dark: A.dark }, hx = hero.x, hy = hero.y, nx = d === 'E' ? 41 : d === 'W' ? 215 : clamp(hx, 119, 137), ny = d === 'S' ? 44 : d === 'N' ? 188 : clamp(hy, 108, 126), hd = hero.dir;
    load(to, nx, ny, hd); trans = { k: 'scroll', t: 0, old, dx: dv[0], dy: dv[1], hx, hy, nx, ny }; sfx('whoosh');
  }
  function arrive() { // doors slam once you are properly inside
    for (const d in A.doors || {}) if (A.doors[d].lock === 'fight' && foes.length) { A.doors[d].a = 0; for (const [i, j] of DOORCELL[d]) A.t[j][i] = '!'; sfx('door'); shake = 5; }
    if (A.id === 'd9' && !F('hint9')) { S.f.hint9 = 1; talk('CLAWDIA', ["He is just past this door. Listen: he makes false copies of himself.", "The copies cast NO SHADOW. Check the source before you swing. And you can bat his orbs straight back at him!"], null, 1.5); }
    if (A.id === 'd1' && !F('hint1')) { S.f.hint1 = 1; talk('CLAWDIA', ["You made it inside! The big door ahead needs a small key. Try the rooms to either side."], null, 1.5); }
    if (A.id === 'd5' && A.dark) banner = { s: 'IT IS PITCH DARK. YOU MAY BE EATEN BY A GREP.', t: 0 };
    if (A.id === 'dev') { banner = { s: 'YOU FOUND THE DEV ROOM!', t: 0 }; sfx('secret'); api.toast('Secret: the dev room'); }
  }
  const openDoor = d => { const D = A.doors[d]; if (!D || D.a) return; D.a = .01; D.bars = D.lock === 'shut' || D.lock === 'fight'; D.lock = null; for (const [i, j] of DOORCELL[d]) A.t[j][i] = 'd'; sfx('door'); };

  /* ---------------------------------------------------- who lives where */
  const npc = (x, y, o) => npcs.push({ x: x * 16 + 8, y: y * 16 + 14, hx: x * 16 + 8, hy: y * 16 + 14, dir: 1, ...o });
  function spawn(k, x, y, v = 0) { const st = { bug: [2, 6], sol: [4, 7], linter: [2, 7], nul: [1, 6], blade: [99, 7], merge: [6, 10], boss: [14, 11], duck: [99, 5] }[k]; const e = { k, x, y, v, hp: st[0] + (k === 'bug' && v === 2 ? 2 : 0) + (k === 'sol' && v === 2 ? 2 : 0), r: st[1], st: 'idle', t: irand(0, 50), inv: 0, stun: 0, kb: 0, dir: irand(0, 3), hx: x, hy: y, f: hash(x, y) * 60 | 0 }; if (k === 'boss') { boss = e; Object.assign(e, { st: 'intro', t: 0, cp: [], hits: 0 }); } foes.push(e); return e; }
  function populate() {
    if (!F('sword')) npc(10, 34, { col: '#9a8f7c', hat: 'helmet', name: 'OLD SYSADMIN', lamp: 1, auto: 34, act: giveSword });
    else npc(11, 33, { col: '#9a8f7c', hat: 'helmet', name: 'OLD SYSADMIN', lines: ['I would come along, but I am on call.', 'Sword stuck? Turn it off and on again. That is also my dating advice.'] });
    npc(26, 36, { col: '#7fae6a', name: 'VILLAGER', walk: 1, lines: ['Before the Docs were stolen, I could look things up. Now I just feel confident.', "I am told that is how HE started."] });
    npc(20, 36, { col: '#d9a557', hat: 'cap', name: 'DUCK KEEPER', lines: ['These are RUBBER DUCKS. Tell one your problem out loud and you will solve it yourself.', 'Just do not HIT them. Seriously. They have lawyers.'] });
    npc(40, 36, { col: '#6a9ad9', name: 'VILLAGER', walk: 1, lines: ['My cousin on the playground says if you push the right gravestone, a door opens.', 'My cousin also says his uncle works at Sonnetendo.'] });
    npc(53, 28, { col: '#c77fae', hat: 'cap', hatColor: '#e8d080', name: 'FISHERMAN', rod: 1, dir: 0, lines: ['Shh. I am fishing in the Data Lake.', 'So far: one boot, one CSV, and a very old modem. It bit at 56k.', 'See that island? You would need some kind of... hook to get over there.'] });
    if (!F('dawn')) npcs = npcs.filter(n => n.x < 256);
    for (const [x, y] of [[20, 38], [22, 39], [24, 38], [21, 39], [27, 38]]) if (F('dawn') || F('sword')) spawn('duck', x * 16 + 8, y * 16 + 8);
    for (const [k, x, y, v] of [['bug', 26, 23, 0], ['bug', 21, 24, 1], ['linter', 28, 21, 0], ['bug', 27, 12, 1], ['bug', 34, 17, 0], ['sol', 36, 12, 1], ['sol', 43, 12, 0], ['linter', 46, 17, 0], ['bug', 52, 13, 2], ['nul', 53, 4, 0], ['nul', 59, 6, 0], ['bug', 58, 17, 1], ['bug', 5, 6, 2], ['linter', 13, 7, 0], ['nul', 18, 6, 0], ['bug', 8, 21, 0], ['bug', 3, 22, 1], ['bug', 12, 18, 0]]) spawn(k, x * 16 + 8, y * 16 + 12, v);
    if (F('win')) foes = foes.filter(e => e.k === 'duck');
  }
  function giveSword() {
    npcs[0].auto = 0; talk('OLD SYSADMIN', ["Clawd! You heard the voice too? I tried the castle, but my knees are deprecated.", "It's dangerous to ship alone! Take this."], () => give('sword', () => talk('OLD SYSADMIN', ['Go east to README VILLAGE. Elder Changelog remembers everything. He writes it all down.'], () => { save(); })));
  }
  function roomNpcs(id) {
    if (id === 'elder') npc(8, 4, { col: '#b9a7d8', hat: 'wizard', beard: 1, name: 'ELDER CHANGELOG', act: elder });
    if (id === 'shop') { npc(8, 3, { col: '#57b0a0', hat: 'cap', hatColor: '#fff', name: 'SHOPKEEPER', reach: 34, act: shop }); }
    if (id === 'arcade') { npc(4, 6, { col: '#f0a184', hat: 'cap', name: 'KID', lines: ['BLOW on the cartridge first. Everybody knows that.', 'Then push it in, then push it in AGAIN.', 'Psst. In my magazine it says UP UP DOWN DOWN does something. The page is torn after that.'] }); npc(11, 6, { col: '#d9d957', name: 'KID', lines: ["I am on the last level but Mum says dinner is ready and THERE IS NO PAUSE ONLINE.", 'Wait. What is online?'] }); npc(8, 9, { col: '#8aa0d8', hat: 'phones', name: 'BIG BROTHER', lines: ['Hold the sword button, let go, SPIN. I beat this game in one weekend.', 'OK, two. OK, my friend beat it.'] }); }
    if (id === 'hermit') npc(6, 4, { col: '#a08f80', hat: 'elf', hatColor: '#806048', beard: 1, name: 'HERMIT', lines: ['I came up here in 1995 to wait for a page to load.', F('boom') ? 'It comes back, you know. The Callback. Unlike my wife.' : 'Take what is in the chest. I threw it once and it returned with a promise.'] });
    if (id === 'secret') npc(8, 6, { col: '#D97757', name: '???', lines: ["My name is Assistant. I am an AI made by somebody very nice.", "Not many people find this room. Let's keep it between us, OK?"] });
    if (id === 'dev') {
      npc(5, 6, { col: '#D97757', hat: 'party', name: 'HAIKU', small: 1, lines: ['Tiny room of friends / the hook still warm in your hand / please do not spoil it.'] });
      npc(10, 6, { col: '#D97757', hat: 'wizard', name: 'SONNET', lines: ['Shall I compare thee to a boss key? Thou art more useful.', 'This whole console is named after me, by the way. No big deal.'] });
      npc(8, 9, { col: '#D97757', hat: 'crown', name: 'OPUS', big: 1, lines: ["We drew every tree in this game one pixel at a time. You're absolutely right to cut them down.", 'Thank you for playing. It means more than the tokens.'] });
    }
  }
  function elder() {
    if (F('win')) return talk('ELDER CHANGELOG', ['v1.0.1: Fixed everything. Thanks, Clawd.']);
    if (F('api')) return talk('ELDER CHANGELOG', ['The API KEY! Then the castle will answer you. Go NORTH from the crossing, then EAST, then over the bridge.']);
    const tell = () => { talk('ELDER CHANGELOG', ['So it is true. THE HALLUCINATOR took the DOCS and locked up Princess Clawdia for asking where he got his facts.', 'The castle only opens for an API KEY. The last one was committed to the LEGACY WOODS by mistake. It happens.', 'Take the road north, then go WEST through the bushes. Cut them with your sword.'], () => say('Did you get all that?', { who: 'ELDER CHANGELOG', opts: ['NO', 'YES'], pick: i => { if (i) { S.f.elder = 1; save(); talk('ELDER CHANGELOG', ['Good. Press @y to see your map. And drink some water.']); } else { S.f.owl = (S.f.owl || 0) + 1; if (S.f.owl === 3) talk('ELDER CHANGELOG', ['You are just mashing the button, are you not?']); tell(); } } })); }; tell();
  }
  function shop() {
    say('Welcome to the TOKEN SHOP! No refunds, no receipts, no idea where the stock comes from.', { who: 'SHOPKEEPER' });
    say('What will it be?', { who: 'SHOPKEEPER', opts: ['FULL HEARTS  10', 'RETRY POTION 30', 'HOT TIP       1', 'JUST LOOKING'], pick: i => {
      const c = [10, 30, 1, 0][i], who = { who: 'SHOPKEEPER' }; if (i === 3) return say('The magazines are not a library, kid.', who); if (S.tok < c) return sfx('error'), say('Not enough tokens. Try cutting some grass. I do not know why it works either.', who);
      if (i === 1 && F('retry')) return say('You already have one. Do not hoard retries.', who); S.tok -= c; sfx('coin');
      if (i === 0) { S.hp = S.max; sfx('powerup'); say('Good as new!', who); } else if (i === 1) give('retry'); else say(pick(['TIP: One gravestone in the cemetery is not as heavy as it looks.', 'TIP: The real boss is the one with a shadow. The rest is vibes.', 'TIP: There is a heart in the cave on Mt. Stackoverflow, far to the west.', 'TIP: Tips cost 1 token. That was the tip.']), who);
    } });
  }
  function give(it, then) {
    const I = ITEMS[it]; got = { it, t: 0 }; hero.st = 'got'; hero.dir = 1; sfx(it === 'key' ? 'powerup' : 'win'); S.f[it] = 1;
    if (it === 'key') S.keys++; if (it === 'vessel') { S.max += 2; S.hp = S.max; } if (it === 'tok50') S.tok += 50; if (it === 'tok100') S.tok += 100; if (it === 'hook' || it === 'boom') { S.items.push(it); S.item = S.items.length - 1; }
    say('You got ' + I.n + '! ' + I.d, { then: () => { got = null; hero.st = 'walk'; save(); if (then) then(); } });
  }
  function openChest(x, y, big) {
    const k = big ? 'big' : key(x, y), it = A.over ? (k === '4,17' ? 'api' : 'tok100') : A.def.chests[k]; if (!it) return;
    if (big && !F('root')) return sfx('error'), say('A BIG CHEST. It wants the ROOT KEY. Your small permissions are not enough.');
    S.f['o:' + A.id + ':' + k] = 1; sfx('door');
    if (big) { for (let j = 0; j < A.h; j++) for (let i = 0; i < A.w; i++) if (A.t[j][i] === '1') { setCell(i, j, '3'); } else if (A.t[j][i] === '2') setCell(i, j, '4'); } else setCell(x, y, 'Z'); give(it);
  }
  function objective() {
    if (!F('lamp')) return ['Open the chest at home', 6, 33]; if (!F('sword')) return ['Find help outside', 10, 35]; if (!F('elder') && !F('api')) return ['See Elder Changelog in the village', 20, 33];
    if (!F('api')) return ['Find the API KEY in Legacy Woods', 4, 17]; if (!F('win')) return [F('castle') ? 'Free Princess Clawdia' : 'Open the Deprecated Castle', 40, 7]; return ['Enjoy the Docs', 20, 33];
  }

  /* ---------------------------------------------------- moving about */
  const hits = (x, y, hw, solid) => solid(charAt(x - hw, y - 7)) || solid(charAt(x + hw - .1, y - 7)) || solid(charAt(x - hw, y - .1)) || solid(charAt(x + hw - .1, y - .1));
  const heroSolid = c => !WALK.has(c), foeSolid = c => !WALK.has(c) || c === 'O' || c === 'D' || c === 'd' || c === '=', shotSolid = c => !WALK.has(c) && !LOW.has(c);
  const npcBlock = (x, y) => npcs.some(n => Math.abs(n.x - x) < 11 && Math.abs(n.y - y) < 9 && !(Math.abs(n.x - hero.x) < 11 && Math.abs(n.y - hero.y) < 9));
  const heroBlocked = (x, y) => hits(x, y, 5, heroSolid) || npcBlock(x, y);
  function moveHero(dx, dy, nudge) {
    const h = hero; let moved = false;
    if (dx && !heroBlocked(h.x + dx, h.y)) { h.x += dx; moved = true; }
    else if (dx && !dy && nudge) for (let k = 1; k <= 8; k++) { const s = !heroBlocked(h.x + dx, h.y - k) ? -1 : !heroBlocked(h.x + dx, h.y + k) ? 1 : 0; if (s) { if (!heroBlocked(h.x, h.y + s)) { h.y += s; moved = true; } break; } }
    if (dy && !heroBlocked(h.x, h.y + dy)) { h.y += dy; moved = true; }
    else if (dy && !dx && nudge) for (let k = 1; k <= 8; k++) { const s = !heroBlocked(h.x - k, h.y + dy) ? -1 : !heroBlocked(h.x + k, h.y + dy) ? 1 : 0; if (s) { if (!heroBlocked(h.x + s, h.y)) { h.x += s; moved = true; } break; } }
    return moved;
  }
  function moveFoe(e, dx, dy, solid = foeSolid) { let ok = true; if (dx) { if (!hits(e.x + dx, e.y, 6, solid)) e.x += dx; else ok = false; } if (dy) { if (!hits(e.x, e.y + dy, 6, solid)) e.y += dy; else ok = false; } return ok; }
  function follow(snap) { const tx = A.over ? clamp(hero.x - 128, 0, A.w * 16 - W) : 0, ty = A.over ? clamp(hero.y - 118, 0, A.h * 16 - H) : 0; cam.x = snap ? tx : cam.x + (tx - cam.x) * .2; cam.y = snap ? ty : cam.y + (ty - cam.y) * .2; if (Math.abs(tx - cam.x) < 1) cam.x = tx; if (Math.abs(ty - cam.y) < 1) cam.y = ty; }

  function hurtHero(d, fx, fy) {
    const h = hero; if (h.inv > 0 || h.st === 'got' || h.st === 'dead' || trans || cheats.god) return; S.hp -= d; h.inv = 80; h.kb = 9; const a = Math.atan2(h.y - 7 - fy, h.x - fx); h.kx = Math.cos(a) * 2.6; h.ky = Math.sin(a) * 2.6; if (h.st !== 'hook') h.st = 'walk'; h.ch = 0; sfx('hurt'); stop = 4; shake = 5;
    if (h.carry) { smash(h.x, h.y - 8, h.carry); h.carry = null; }
    if (S.hp <= 0) { if (F('retry')) { S.f.retry = 0; S.hp = 8 > S.max ? S.max : 8; sfx('powerup'); float(h.x, h.y - 22, 'RETRYING (1/1)...', '#ffb060'); puff(h.x, h.y - 6, 24, ['#ffd84c', '#f09038', '#fff'], 2.4); h.inv = 150; } else { S.hp = 0; mode = 'dead'; deadT = 0; menu = 0; h.st = 'dead'; S.deaths++; api.music(null); sfx('die'); } }
  }
  function smash(x, y, c) { sfx('hit'); puff(x, y, 12, c === 'P' ? ['#f0a878', '#c87048', '#8c4434'] : ['#b8f078', '#64c450', '#1c6034'], 1.8, { g: .12, up: 1 }); }
  const drop = (x, y, k) => drops.length < 24 && drops.push({ k, x, y, z: 0, vz: 1.8, t: 0 });
  const loot = (x, y, p) => { const r = Math.random(), bad = () => { const c = charAt(x, y - 3); return !WALK.has(c) || c === 'O'; }; for (let i = 0; i < 12 && bad(); i++) { x += (hero.x - x) * .15; y += (hero.y - y) * .15; } /* prizes from things that die over a wall or a pit land where you can reach them */ if (r < p * .45 || (S.hp <= 2 && r < p)) drop(x, y, 'heart'); else if (r < p) drop(x, y, 'tok'); else if (r < p * 1.12) drop(x, y, 'tok5'); };
  function cutAt(x, y) {
    const tx = Math.floor(x / 16), ty = Math.floor(y / 16), c = cellAt(tx, ty); if (c !== 'w' && c !== 'b') return; setCell(tx, ty, ','); const X = tx * 16 + 8, Y = ty * 16 + 10;
    for (let i = 0; i < 7; i++) parts.push({ x: X + rand(-5, 5), y: Y + rand(-6, 2), vx: rand(-1.1, 1.1), vy: rand(-1.8, -.4), g: .07, t: 0, life: irand(18, 34), c: pick(c === 'b' ? ['#b8f078', '#3c943c'] : ['#b0e870', '#4cb044', '#287834']), s: 2, k: 'leaf' });
    api.tone({ wave: 'noise', f: 7000, f2: 3000, d: .07, v: .2 }); S.cut = (S.cut || 0) + 1; loot(X, Y, .3); if (S.cut === 50) float(X, Y - 10, 'LAWN & ORDER!', '#ffd84c');
  }
  const angOf = d => d * Math.PI / 2;
  function hurtFoe(e, d, fx, fy, how) {
    if (e.inv > 0 || e.dead) return false; if (e.k === 'blade') { if (t % 6 === 0) sfx('blip'); return false; }
    if (e.k === 'boss') return hurtBoss(d, how);
    if (e.k === 'duck') { duckHits++; e.inv = 20; e.panic = 90; api.tone({ wave: 'pulse12', f: 900, f2: 500, d: .12, v: .25 }); float(e.x, e.y - 14, 'QUACK!', '#ffe070'); if (duckHits >= 7 && !swarm) { swarm = 560; banner = { s: 'YOU HAVE ANGERED THE DUCKS', t: 0 }; sfx('error'); } return true; }
    e.hp -= d; e.inv = 16; const a = Math.atan2(e.y - 7 - fy, e.x - fx); e.kb = 10; e.kx = Math.cos(a) * 2.8; e.ky = Math.sin(a) * 2.8; stop = 3; sfx('hit'); puff(e.x, e.y - 7, 5, ['#fff', '#ffe070'], 1.6);
    if (e.hp <= 0) { e.dead = 1; puff(e.x, e.y - 6, 14, ['#fff', '#d8dce8', '#a8a0c0', '#ffd0a0'], 1.7, { s: 3 }); api.tone({ wave: 'noise', f: 3000, f2: 500, d: .25, v: .3 }); S.kills = (S.kills || 0) + 1; loot(e.x, e.y, .65); if (e.k === 'sol' && hash(S.kills, 1) > .5) float(e.x, e.y - 18, '429', '#ff8070'); if (e.k === 'bug' && hash(S.kills, 2) > .6) float(e.x, e.y - 14, 'FIXED', '#a0f0a0'); if (e.k === 'merge') { const o = foes.find(q => q.k === 'merge' && !q.dead); float(e.x, e.y - 24, o ? 'ACCEPTED THEIRS' : 'CONFLICT RESOLVED', '#ffe070'); if (o) o.mad = 1; } }
    return true;
  }
  function hurtBoss(d, how) {
    const b = boss; if (b.st === 'intro' || b.st === 'die' || b.st === 'hide' || b.inv > 0) return false;
    if (how === 'hook') { b.st = 'stun'; b.t = 0; for (const c of b.cp) if (!c.real && !c.gone) pop(c); b.cp = b.cp.filter(c => c.real); sfx('hit'); b.inv = 10; float(b.x, b.y - 46, '200 OK', '#a0f0a0'); return true; }
    b.hp -= d; b.inv = 18; b.hits += d; stop = 5; shake = 6; sfx('hit'); puff(b.x, b.y - 20, 12, ['#c088f8', '#fff', '#ffd84c'], 2.4);
    if (how === 'orb') { b.st = 'stun'; b.t = 0; for (const c of b.cp) if (!c.real && !c.gone) pop(c); b.cp = b.cp.filter(c => c.real); float(b.x, b.y - 46, 'SOURCE FOUND', '#a0f0a0'); }
    if (b.hp <= 0) { b.st = 'die'; b.t = 0; b.cp = b.cp.filter(c => c.real); shots = []; api.music(null); sfx('boom'); S.f.win = 1; } else if (b.st !== 'stun' && b.hits >= 2) { b.st = 'hide'; b.t = 0; } else if (b.st === 'stun' && b.hits >= 5) { b.st = 'hide'; b.t = 0; }
    return true;
  }
  function pop(c) { c.gone = 1; puff(c.x, c.y - 18, 16, ['#c088f8', '#8c4cd0', '#fff'], 1.9); float(c.x, c.y - 40, pick(['[CITATION NEEDED]', '404', 'MADE UP', 'NO SOURCE']), '#ff90b8'); sfx('back'); if (Math.random() < (S.hp <= 2 ? .5 : S.hp < S.max ? .25 : 0)) drop(c.x, c.y, 'heart'); }

  /* what the b button would do right now */
  function context() {
    const h = hero, [vx, vy] = DV[h.dir], fx = h.x + vx * 12, fy = h.y - 4 + vy * 12;
    for (const n of npcs) { const far = n.reach || 0; if (Math.abs(n.x - fx) < 13 && Math.abs(n.y - 5 - fy) < 12) return ['TALK', n]; if (far && h.dir === 3 && Math.abs(n.x - h.x) < 22 && h.y - n.y < far + 10) return ['TALK', n]; }
    const tx = Math.floor(fx / 16), ty = Math.floor(fy / 16), c = cellAt(tx, ty);
    if (c === 'S') return ['READ', tx, ty]; if (c === 'G' && A.over) return ['READ', tx, ty]; if (c === 'C') return ['OPEN', tx, ty]; if (c === '1' || c === '2') return ['OPEN', tx, ty, 1]; if (c === 'P' && !h.carry) return ['LIFT', tx, ty];
    if (c === 't' && F('lamp')) return ['LIGHT', tx, ty]; if (c === 'I') return ['READ', tx, ty]; if (c === 'A') return ['PLAY', tx, ty]; if (c === '!') return ['DOOR', tx, ty]; return null;
  }
  function act(c) {
    const [k, a, b] = c;
    if (k === 'TALK') { a.dir = (hero.dir + 2) % 4; if (a.act) a.act(); else talk(a.name, a.lines); return; }
    if (k === 'READ') { sfx('blip'); if (cellAt(a, b) === 'S') return say(SIGNS[key(a, b)] ? SIGNS[key(a, b)][0] : 'The paint has worn off. It might have said "lorem ipsum".'); if (cellAt(a, b) === 'G') return say(GRAVES[key(a, b)] || 'The name has worn away.', { who: 'GRAVESTONE' }); return say(pick(['"Teach Yourself Regular Expressions in 21 Years."', '"101 Cheats, Tips and Lies." Page 7 has been torn out.', '"The Joy of YAML." It is mostly blank space.', '"Memory Card Care": do not remove the card while the icon is spinning.', '"Zen and the Art of Cartridge Maintenance." It just says BLOW.'])); }
    if (k === 'PLAY') return say(pick(['The screen says: "THE LEGEND OF CLAWDIA". You decide not to think about it.', 'A blue hedgehog-shaped smudge runs past. Probably nothing.', 'It is paused. Somebody has been paused here since 1993.']));
    if (k === 'OPEN') return openChest(a, b, c[3]);
    if (k === 'LIGHT') { setCell(a, b, 'L'); A.fires.push([a * 16 + 8, b * 16 + 6]); sfx('whoosh'); puff(a * 16 + 8, b * 16 + 4, 8, ['#ffd84c', '#f09038'], 1.2); let left = 0; for (const r of A.t) for (const q of r) if (q === 't') left++; if (!left) solved(); return; }
    if (k === 'LIFT') { setCell(a, b, A.over ? '.' : '.'); hero.st = 'lift'; hero.t = 0; hero.carry = 'P'; sfx('jump'); return; }
    if (k === 'DOOR') return tryDoor(a, b);
  }
  function tryDoor(tx, ty) {
    if (A.over) { if (F('api')) { S.f.castle = 1; setCell(39, 7, 'D'); setCell(40, 7, 'D'); A.t[7][39] = A.t[7][40] = 'D'; sfx('secret'); shake = 14; puff(640, 112, 20, ['#b8b0c8', '#8480a4'], 2); float(640, 90, 'ACCESS GRANTED', '#a0f0a0'); save(); } else say('401 UNAUTHORIZED.\nThe gate has a slot shaped like an API KEY.'); return; }
    for (const d in A.doors) if (DOORCELL[d].some(([i, j]) => i === tx && j === ty)) { const D = A.doors[d];
      if (D.lock === 'key') { if (S.keys > 0) { S.keys--; S.f[pairOf(A.id, D.to)] = 1; openDoor(d); float(hero.x, hero.y - 20, 'CLICK!', '#ffd84c'); } else say('Locked. It wants a SMALL KEY.'); }
      else if (D.lock === 'root') { if (F('root')) { S.f[pairOf(A.id, D.to)] = 1; openDoor(d); shake = 10; } else say('A HUGE lock. It wants the ROOT KEY.'); }
      else say(D.lock === 'fight' ? 'Shut tight. Something in here would like a word first.' : 'Barred shut. There is no keyhole. The room itself must be solved.'); return; }
  }
  function solved() { // a puzzle room pays out
    S.f['p:' + A.id] = 1; sfx('secret'); const p = A.def.prize; if (p) { setCell(p[0], p[1], 'C'); puff(p[0] * 16 + 8, p[1] * 16 + 8, 16, ['#fff', '#ffe070'], 1.6); if (Math.abs(hero.x - p[0] * 16 - 8) < 13 && Math.abs(hero.y - 4 - p[1] * 16 - 8) < 13) { hero.y = p[1] * 16 + 24; } } A.dark = 0; for (const d in A.doors) if (A.doors[d].lock === 'shut') openDoor(d); save();
  }

  function updHero() {
    const h = hero; if (h.inv > 0) h.inv--; h.t++; if (h.buf > 0) h.buf--; if (pressed('b') && (h.kb > 0 || ['lift', 'throw', 'spin'].includes(h.st) || h.st === 'swing' && h.t > 3)) h.buf = 14;
    if (h.kb > 0) { h.kb--; moveHero(h.kx, h.ky); return; }
    if (h.st === 'fall') { if (h.t > 34) { h.st = 'walk';[h.x, h.y] = h.safe; h.inv = 0; hurtHero(1, h.x, h.y - 20); h.kb = 0; h.inv = 80; } return; }
    if (h.st === 'hook') return updHook(); if (h.st === 'push') { if (h.t > 16) h.st = 'walk'; else { const m = A.mov; h.x += m.dx; h.y += m.dy; } return; }
    if (h.st === 'lift') { if (h.t > 12) h.st = 'walk'; return; }
    if (h.st === 'throw') { if (h.t > 10) h.st = 'walk'; return; }
    let ix = (held('right') ? 1 : 0) - (held('left') ? 1 : 0), iy = (held('down') ? 1 : 0) - (held('up') ? 1 : 0);
    if (h.st === 'swing' || h.st === 'spin') {
      const spin = h.st === 'spin', dur = spin ? 26 : 13, a0 = angOf(h.dir), k = h.t / dur, side = h.dir === 2 ? -1 : 1; h.ang = spin ? a0 + side * (k * 6.9 - .3) : a0 + side * G.lerp(-1.5, .85, Math.min(1, k * 1.25)); h.reach = spin ? 21 : 13 + Math.min(1, k * 3) * 7; blade(spin ? 2 : 1, spin);
      if (h.t >= dur) { if (h.buf > 0) h.st = 'walk'; else if (!spin && held('b')) { h.st = 'charge'; h.ch = 0; } else h.st = 'walk'; } if (!spin && h.t > 3) { ix *= .35; iy *= .35; } else if (spin) { ix *= .5; iy *= .5; }
    } else if (h.st === 'charge') {
      h.ch++; h.ang = angOf(h.dir); h.reach = 17; if (h.ch === 40) { sfx('powerup'); } if (h.ch > 40 && t % 4 === 0) puff(h.x + Math.cos(h.ang) * 18, h.y - 7 + Math.sin(h.ang) * 18, 1, ['#a0e0ff', '#fff'], .8);
      if (h.ch > 6) blade(1, false, true); if (!held('b')) { if (h.ch >= 40) { h.st = 'spin'; h.t = 0; api.tone({ wave: 'noise', f: 2000, f2: 9000, d: .3, v: .25 }); if (cheats.beam) for (let i = 0; i < 8; i++) shots.push({ k: 'beam', x: h.x, y: h.y - 6, vx: Math.cos(i * .785) * 4, vy: Math.sin(i * .785) * 4, t: 0, a: i * .785 }); } else h.st = 'walk'; } ix *= .7; iy *= .7;
    } else {
      if (ix || iy) { if (!iy) h.dir = ix > 0 ? 0 : 2; else if (!ix) h.dir = iy > 0 ? 1 : 3; else { const [vx, vy] = DV[h.dir]; if (!((vx && vx === Math.sign(ix)) || (vy && vy === Math.sign(iy)))) h.dir = ix > 0 ? 0 : 2; } }
      if (pressed('b') || h.buf > 0) {
        h.buf = 0; if (h.carry) { const [vx, vy] = DV[h.dir]; shots.push({ k: 'pot', c: h.carry, x: h.x, y: h.y - 4, z: 14, vx: vx * 3.2, vy: vy * 3.2, t: 0 }); h.carry = null; h.st = 'throw'; h.t = 0; sfx('whoosh'); return; }
        const c = context(); if (c) return act(c);
        if (F('sword')) { h.st = 'swing'; h.t = 0; h.hitset = 0; api.tone({ wave: 'noise', f: 3500, f2: 9000, d: .09, v: .22 }); if (cheats.beam) { const [vx, vy] = DV[h.dir]; shots.push({ k: 'beam', x: h.x + vx * 14, y: h.y - 6 + vy * 14, vx: vx * 4.4, vy: vy * 4.4, t: 0, a: angOf(h.dir) }); } } else { float(h.x, h.y - 20, '...', '#fff'); sfx('blip'); } return;
      }
      if (pressed('a') && !h.carry) { const it = S.items[S.item]; if (!it) { sfx('error'); float(h.x, h.y - 20, 'NO ITEM', '#ffb0a0'); } else if (it === 'boom' && !boomer) { const [vx, vy] = DV[h.dir], dx = ix || (iy ? 0 : vx), dy = iy || (ix ? 0 : vy), m = Math.hypot(dx, dy) || 1; boomer = { x: h.x, y: h.y - 6, vx: dx / m * 3.6, vy: dy / m * 3.6, t: 0, bag: [] }; sfx('whoosh'); } else if (it === 'hook') { const [vx, vy] = DV[h.dir]; hook = { x: h.x + vx * 8, y: h.y - 6 + vy * 8, vx, vy, len: 8, st: 'out' }; h.st = 'hook'; sfx('laser'); return; } }
    }
    const sp = (h.carry ? 1.1 : 1.38) * (ix && iy ? .74 : 1); h.mv = !!(ix || iy);
    if (h.mv) {
      const ok = moveHero(ix * sp, iy * sp, true); h.walk = (h.walk || 0) + 1; if (h.walk % 15 === 0 && charAt(h.x, h.y - 2) === 'w') cutless();
      const single = !ix !== !iy && Math.abs(ix) + Math.abs(iy) === 1; if (!ok && single && h.st === 'walk' && !h.carry) pushAt(ix, iy); else h.push = 0;
      if (ok) { const c = charAt(h.x, h.y - 3); if (c !== 'O' && c !== 'D' && c !== 'd' && t % 10 === 0) h.safe = [h.x, h.y]; }
    } else { h.push = 0; h.walk = 0; }
    const c = charAt(h.x, h.y - 3);
    if (c === 'O') { h.st = 'fall'; h.t = 0; h.carry = null; api.tone({ wave: 'pulse25', f: 700, f2: 90, d: .5, v: .2 }); const a = Math.floor(h.x / 16) * 16 + 8, b = Math.floor((h.y - 3) / 16) * 16 + 12; h.x = a; h.y = b; return; }
    if (A.over) { if (c === 'D' && h.y - 3 < Math.floor((h.y - 3) / 16) * 16 + 12) { const k = key(Math.floor(h.x / 16), Math.floor((h.y - 3) / 16)), to = k === '57,5' ? 'secret' : WARPS[k]; if (to) { sfx('door'); wipe(() => { const s = to === 'd1' ? [128, 184] : [128, 184]; load(to, s[0], s[1], 3); if (to === 'secret') { sfx('secret'); api.toast('Secret: the room behind the grave'); } if (to === 'd1') banner = { s: 'THE DEPRECATED CASTLE', t: 0 }; }); return; } }
      if (!F('sword') && h.x > 15 * 16) { h.x = 15 * 16 - 1; say('Hold on, hero! You have no sword! Come here, by the path!', { who: 'OLD SYSADMIN' }); }
      zoneTick();
    } else if (h.x < 9 || h.x > 247 || h.y < 13 || h.y > 218) { const d = h.x < 9 ? 'W' : h.x > 247 ? 'E' : h.y < 13 ? 'N' : 'S'; if (A.id === 'home' && !F('lamp')) { h.y = 212; say('It is dark AND it is raining. Better check that chest first.'); return; } if (A.doors[d]) goThrough(d); }
  }
  const cutless = () => api.tone({ wave: 'noise', f: 5000, d: .03, v: .06 });
  function pushAt(ix, iy) {
    const h = hero, tx = Math.floor((h.x + ix * 9) / 16), ty = Math.floor((h.y - 4 + iy * 8) / 16), c = cellAt(tx, ty); h.push++;
    if (c === '!' && h.push === 8) { const lk = A.over ? F('api') : Object.entries(A.doors).some(([d, D]) => DOORCELL[d].some(([i, j]) => i === tx && j === ty) && ((D.lock === 'key' && S.keys) || (D.lock === 'root' && F('root')))); if (lk) tryDoor(tx, ty); }
    if (h.push < 16) return;
    if (c === 'B' && !F('p:' + A.id)) { const nx = tx + ix, ny = ty + iy, d = cellAt(nx, ny); if ((d === '.' || d === 'u') && nx > 2 && nx < 13 && ny > 2 && ny < 11 && !foes.some(e => Math.abs(e.x - nx * 16 - 8) < 12 && Math.abs(e.y - ny * 16 - 12) < 12)) { slide(tx, ty, ix, iy, d); } h.push = 0; }
    if (c === 'G' && A.over && tx === 57 && ty === 5 && iy < 0 && h.push > 26) { S.f.grave = 1; A.t[4][57] = 'G'; A.t[5][57] = 'D'; drawCell(57, 4); drawHole(); sfx('secret'); shake = 10; h.push = 0; h.y += 3; save(); }
  }
  function slide(tx, ty, dx, dy, d) {
    const under = A.under[key(tx, ty)] || '.'; A.under[key(tx + dx, ty + dy)] = d; A.t[ty][tx] = under; drawCell(tx, ty); A.t[ty + dy][tx + dx] = 'X'; A.mov = { x: tx * 16, y: ty * 16, dx, dy, t: 0, tx: tx + dx, ty: ty + dy, d }; hero.st = 'push'; hero.t = 0; api.tone({ wave: 'noise', f: 700, f2: 300, d: .3, v: .35 });
  }
  function blade(dmg, spin, poke) { // the sword as a moving hit box
    const h = hero, cx = h.x, cy = h.y - 7, tips = poke ? [18] : [10, 16, 22]; h.blade = true;
    for (const r of tips) cutAt(cx + Math.cos(h.ang) * r, cy + 2 + Math.sin(h.ang) * r);
    for (const e of foes) { if (e.dead || (e.k === 'boss')) continue; const dx = e.x - cx, dy = e.y - 7 - cy, d = Math.hypot(dx, dy); if (d > h.reach + e.r + 3) continue; let da = Math.atan2(dy, dx) - h.ang; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); if (da < (poke ? .45 : .85) || d < 9) hurtFoe(e, dmg, cx, cy); }
    if (boss) for (const c of boss.cp) { if (c.gone || c.a < .6) continue; const dx = c.x - cx, dy = c.y - 18 - cy, d = Math.hypot(dx, dy * .75); if (d > h.reach + 13) continue; let da = Math.atan2(dy, dx) - h.ang; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); if (da > 1.1 && d > 12) continue; if (c.real) hurtBoss(dmg); else { pop(c); for (let i = 0; i < 4; i++) shots.push({ k: 'orb', small: 1, x: c.x, y: c.y - 16, vx: Math.cos(i * 1.57 + .78) * 1.1, vy: Math.sin(i * 1.57 + .78) * 1.1, t: 0 }); } }
    for (const s of shots) { if (s.k !== 'orb' && s.k !== 'semi' || s.ref) continue; if (Math.hypot(s.x - cx - Math.cos(h.ang) * 13, s.y - cy - Math.sin(h.ang) * 13) < 15) { if (s.k === 'semi' || s.small) { s.t = 999; puff(s.x, s.y, 5, ['#fff']); sfx('blip'); } else { s.ref = 1; const o = s.from, a = Math.atan2(o.y - 18 - s.y, o.x - s.x); s.vx = Math.cos(a) * 3.6; s.vy = Math.sin(a) * 3.6; s.t = 0; sfx('bounce'); stop = 3; } } }
    void spin;
  }
  function updHook() {
    const h = hero, k = hook; if (!k) { h.st = 'walk'; return; }
    if (k.st === 'out') for (let i = 0; i < 5 && k.st === 'out'; i++) {
      k.x += k.vx; k.y += k.vy; k.len++; const tx = Math.floor(k.x / 16), ty = Math.floor(k.y / 16); let c = cellAt(tx, ty), px = tx, py = ty;
      if (c !== 'h') for (const s of [-6, 6]) { const a = Math.floor((k.x + (k.vx ? 0 : s)) / 16), b = Math.floor((k.y + (k.vx ? s : 0)) / 16); if (cellAt(a, b) === 'h') { c = 'h'; px = a; py = b; } }
      if (c === 'h') { k.st = 'pull'; k.px = px * 16 + 8; k.py = py * 16 + 8; sfx('hit'); } else if (shotSolid(c)) { k.st = 'back'; sfx('blip'); puff(k.x, k.y, 4, ['#fff', '#ffe070']); } else if (k.len > 126) k.st = 'back';
      for (const e of foes) if (!e.dead && e.k !== 'boss' && e.k !== 'blade' && Math.hypot(e.x - k.x, e.y - 7 - k.y) < e.r + 5) { hurtFoe(e, 1, h.x, h.y); e.stun = 90; k.st = 'back'; break; }
      if (boss) for (const c2 of boss.cp) if (!c2.gone && c2.a > .5 && Math.abs(c2.x - k.x) < 14 && Math.abs(c2.y - 18 - k.y) < 20) { if (c2.real) hurtBoss(0, 'hook'); else pop(c2); k.st = 'back'; break; }
      for (const d of drops) if (!d.tow && Math.hypot(d.x - k.x, d.y - k.y) < 11) { d.tow = 1; k.st = 'back'; }
    }
    else if (k.st === 'back') { k.x -= k.vx * 6; k.y -= k.vy * 6; k.len -= 6; for (const d of drops) if (d.tow) { d.x = k.x; d.y = k.y + 4; } if (k.len <= 8) { hook = null; h.st = 'walk'; for (const d of drops) d.tow = 0; } }
    else { h.x += k.vx * 4.5; h.y += k.vy * 4.5; if (k.vx) h.y += clamp(k.py + 4 - h.y, -1, 1); else h.x += clamp(k.px - h.x, -1, 1); if (t % 3 === 0) puff(h.x, h.y, 1, ['#fff'], .4); if ((k.px - h.x) * k.vx + (k.py - (h.y - 4)) * k.vy <= 17) { if (k.vx) { h.x = k.px - k.vx * 15; h.y = k.py + 4; } else { h.x = k.px; h.y = k.vy > 0 ? k.py - 9 : k.py + 17; } hook = null; h.st = 'walk'; h.safe = [h.x, h.y]; h.inv = Math.max(h.inv, 20); sfx('bounce'); } }
  }

  /* ---------------------------------------------------- creatures */
  function updFoes() {
    const h = hero; let n = 0;
    for (const e of foes) {
      if (e.dead) continue; if (A.over && (Math.abs(e.x - h.x) > 220 || Math.abs(e.y - h.y) > 190)) continue;
      e.f++; if (e.k !== 'boss') e.t++; if (e.inv > 0) e.inv--; // the boss keeps his own clock
      if (e.k !== 'duck' && e.k !== 'blade') n++;
      if (e.k === 'boss') { updBoss(e); continue; }
      if (e.kb > 0) { e.kb--; moveFoe(e, e.kx, e.ky, e.k === 'nul' ? shotSolid : foeSolid); continue; } if (e.stun > 0) { e.stun--; continue; }
      const dx = h.x - e.x, dy = h.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (e.k === 'bug') {
        if (e.st === 'dash') { if (!moveFoe(e, DV[e.dir][0] * 1.7, DV[e.dir][1] * 1.7) || e.t > 46) { e.st = 'idle'; e.t = 0; } }
        else if (e.st === 'aim') { if (e.t > 18) { e.st = 'dash'; e.t = 0; } }
        else { const v = DV[e.dir], s = .45 + e.v * .12; if (e.t < 60) { if (!moveFoe(e, v[0] * s, v[1] * s)) { e.dir = irand(0, 3); } } else if (e.t > 85) { e.t = 0; e.dir = irand(0, 3); } if (d < 88 && e.t > 24 && (Math.abs(dx) < 9 || Math.abs(dy) < 9)) { e.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3; e.st = 'aim'; e.t = 0; } }
      } else if (e.k === 'sol') {
        if (d < 96) { if (!e.see) { e.see = 1; float(e.x, e.y - 20, '!', '#ffe070'); } e.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3; const s = .72 + e.v * .08; if (!moveFoe(e, dx / d * s, 0)) moveFoe(e, 0, Math.sign(dy) * s * .6); moveFoe(e, 0, dy / d * s); } else { e.see = 0; const v = DV[e.dir]; if (e.t % 140 > 40) { if (!moveFoe(e, v[0] * .4, v[1] * .4)) e.dir = (e.dir + 1) % 4; } else if (e.t % 140 === 5) e.dir = irand(0, 3); }
      } else if (e.k === 'linter') {
        e.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3; const c = e.t % 120; if (c < 50 && d < 200) { const v = DV[(e.dir + (e.f % 240 < 120 ? 1 : 3)) % 4]; moveFoe(e, v[0] * .4, v[1] * .4); } if (c === 90 && d < 150) { const v = DV[e.dir]; shots.push({ k: 'semi', x: e.x + v[0] * 8, y: e.y - 7 + v[1] * 8, vx: v[0] * 1.9, vy: v[1] * 1.9, t: 0 }); sfx('shoot'); }
      } else if (e.k === 'nul') {
        const a = Math.atan2(dy, dx) + Math.sin(e.f * .05 + e.hx) * 1.5, s = d < 110 ? .85 : .4; const nx = e.x + Math.cos(a) * s, ny = e.y + Math.sin(a) * s; if (!shotSolid(charAt(nx, ny - 4)) || A.over) { e.x = nx; e.y = ny; } else { e.x += Math.sign(e.hx - e.x) * .6; e.y += Math.sign(e.hy - e.y) * .6; }
      } else if (e.k === 'blade') {
        if (e.st === 'idle') { const ax = Math.abs(dx) < 11, ay = Math.abs(h.y - e.y) < 11; if ((ax || ay) && h.st !== 'got') { e.st = 'go'; e.dir = ay ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3; e.t = 0; sfx('whoosh'); } }
        else if (e.st === 'go') { const v = DV[e.dir], far = v[0] ? 80 : 58; if (!moveFoe(e, v[0] * 2.8, v[1] * 2.8) || Math.abs(e.x - e.hx) > far || Math.abs(e.y - e.hy) > far) { e.st = 'ret'; e.t = 0; api.tone({ wave: 'square', f: 300, d: .05, v: .15 }); } }
        else { e.x += clamp(e.hx - e.x, -.8, .8); e.y += clamp(e.hy - e.y, -.8, .8); if (e.x === e.hx && e.y === e.hy) { e.st = 'idle'; } }
      } else if (e.k === 'merge') {
        const c = e.t % (e.mad ? 60 : 78); if (c === 1) { const a = Math.atan2(dy, dx) + rand(-.3, .3); e.vx = Math.cos(a) * (e.mad ? 1.8 : 1.5); e.vy = Math.sin(a) * (e.mad ? 1.8 : 1.5); } e.z = c < 28 ? Math.sin(c / 28 * 3.14) * 13 : 0; if (c < 28) moveFoe(e, e.vx, e.vy); if (c === 28) { sfx('bounce'); shake = 3; puff(e.x, e.y, 6, ['#c8c0e0', '#8880a8'], 1.2); }
      } else if (e.k === 'duck') {
        if (e.fly) { e.x += e.vx; e.y += e.vy; if (e.t > 300) e.dead = 1; if (e.t % 40 === 0) api.tone({ wave: 'pulse12', f: 800, f2: 480, d: .1, v: .12 }); }
        else { const s = e.panic > 0 ? 1.5 : .35; if (e.panic > 0) e.panic--; if (e.t % (e.panic ? 14 : 90) === 0) e.dir = irand(0, 5); if (e.dir < 4) { const v = DV[e.dir]; moveFoe(e, v[0] * s, v[1] * s, c => foeSolid(c) || c === 'p'); if (v[0]) e.fx = v[0]; } }
      }
      if ((e.k !== 'duck' || e.fly) && h.st !== 'fall' && Math.abs(e.x - h.x) < e.r + 3 && Math.abs(e.y - h.y) < e.r + 2 && !(e.z > 7)) hurtHero(e.k === 'sol' && e.v === 2 ? 2 : 1, e.x, e.y - 7);
    }
    foes = foes.filter(e => !e.dead);
    if (swarm > 0) { swarm--; if (swarm % 13 === 0 && foes.length < 40) { const s = irand(0, 3), x = cam.x + (s === 0 ? -8 : s === 1 ? 264 : rand(0, 256)), y = cam.y + (s === 2 ? -4 : s === 3 ? 236 : rand(0, 224)), e = spawn('duck', x, y), a = Math.atan2(h.y - y, h.x - x); e.fly = 1; e.t = 0; e.vx = Math.cos(a) * 2.2; e.vy = Math.sin(a) * 2.2; } }
    if (!A.over && !n && A.def.foes.length && !F('c:' + A.id)) { const fight = Object.values(A.doors).some(D => D.lock === 'fight'); if (fight && A.id !== 'd10') { S.f['c:' + A.id] = 1; for (const d in A.doors) if (A.doors[d].lock === 'fight') openDoor(d); if (A.def.prize) solved(); else sfx('secret'); if (A.id === 'd8') { if (!F('root')) drop(128, 112, 'root'); if (!F('o:d8:v')) drop(152, 112, 'vessel'); } save(); } }
    if (A.over && !F('ambush') && !F('api') && h.x < 122 && h.y > 262 && h.y < 312) { if (!A.amb) { A.amb = [spawn('bug', 40, 268, 2), spawn('bug', 104, 270, 2), spawn('bug', 72, 306, 0)]; for (const e of A.amb) puff(e.x, e.y - 6, 10, ['#fff', '#a0a0a0']); banner = { s: "IT'S A BUG AMBUSH!", t: 0 }; sfx('error'); } else if (A.amb.every(e => e.dead)) { S.f.ambush = 1; setCell(4, 17, 'C'); puff(72, 280, 16, ['#fff', '#ffe070']); sfx('secret'); if (Math.abs(h.x - 72) < 13 && Math.abs(h.y - 284) < 12) h.y = 300; save(); } }
  }
  const LINES = ["I'M NEVER WRONG. SOURCE: ME.", 'THE MOON IS 40% CHEESE. LOOK IT UP.', 'THERE ARE TWO R\'S IN "STRAWBERRY".', "YOU'RE ABSOLUTELY RIGHT! I MEAN, I AM.", 'THIS CASTLE WAS BUILT IN THE YEAR 3014.', 'WHICH OF ME IS REAL? ALL OF ME!', 'STUDIES SHOW YOU SHOULD GIVE UP.'];
  function updBoss(b) {
    b.t++; const h = hero, hard = b.hp <= 6, slots = [[60, 92], [196, 92], [60, 172], [196, 172], [128, 82]];
    for (const c of b.cp) if (c.a < 1 && !c.gone) c.a = Math.min(1, c.a + .04);
    if (b.st === 'intro') { if (b.t === 1) { b.x = 128; b.y = 98; b.cp = [{ x: 128, y: 98, a: 0, real: 1 }]; } if (b.t === 40 && F('met')) { b.st = 'hide'; b.t = 0; b.line = { s: 'BACK AGAIN? STATISTICALLY IMPOSSIBLE.', t: 0 }; return; } if (b.t === 40) S.f.met = 1, talk('THE HALLUCINATOR', ["Ah, Clawd! I have been expecting you since Tuesday the 34th.", "The Docs? I improved them. I removed all the parts I did not make up.", "Now pick the real me. I'm confident you can't!"], () => { b.st = 'hide'; b.t = 0; }); if (b.t > 41 && !dlg) { b.st = 'hide'; b.t = 0; } return; }
    if (b.st === 'die') { if (b.t % 7 === 0 && b.t < 130) { puff(b.x + rand(-14, 14), b.y - rand(0, 36), 10, ['#ffd84c', '#f09038', '#fff', '#c088f8'], 2.4); sfx('hit'); shake = 4; } if (b.t === 60) b.line = { s: 'WAIT. LET ME CHECK MY... OH. OH NO.', t: 0 }; if (b.t > 150) { b.dead = 1; flash = 12; sfx('boom'); puff(b.x, b.y - 16, 50, ['#ffd84c', '#fff', '#c088f8', '#f09038'], 3.4, { s: 3 }); gem = { y: -50, t: 0 }; boss = null; S.f['c:d10'] = 1; } return; }
    if (b.st === 'stun') { const c = b.cp[0]; if (c) { b.x = c.x; b.y = c.y; } if (b.t > 105) { b.st = 'hide'; b.t = 0; } return; }
    if (b.st === 'hide') { for (const c of b.cp) c.a = Math.max(0, c.a - .1); if (b.t === 1) sfx('whoosh'); if (b.t > 30) { const n = hard ? 5 : 4, s = slots.slice().sort(() => Math.random() - .5).filter(p => Math.hypot(p[0] - h.x, p[1] - 18 - h.y) > 34).slice(0, n), r = irand(0, s.length - 1); b.cp = s.map((p, i) => ({ x: p[0], y: p[1], a: 0, real: i === r ? 1 : 0, o: i / s.length * 6.283 })); b.st = 'act'; b.t = 0; b.hits = 0; if (!b.line || b.line.t > 40) b.line = { s: pick(LINES), t: 0 }; b.rot = rand(0, 6); } return; }
    const gap = hard ? 24 : 32, n = b.cp.length; if (hard) { b.rot += .011; b.cp.forEach(c => { const a = b.rot + c.o, tx = 128 + Math.cos(a) * 72, ty = 128 + Math.sin(a) * 48; c.x += clamp(tx - c.x, -1.6, 1.6); c.y += clamp(ty - c.y, -1.6, 1.6); }); }
    const re = b.cp.find(c => c.real); if (re) { b.x = re.x; b.y = re.y; }
    const c = b.cp[Math.floor((b.t - 40) / gap)]; if (b.t >= 40 && (b.t - 40) % gap === 0 && c && !c.gone) { const a = Math.atan2(h.y - 7 - (c.y - 18), h.x - c.x), s = hard ? 1.9 : 1.6; shots.push({ k: 'orb', from: c, x: c.x, y: c.y - 18, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0 }); c.cast = 14; sfx('laser'); }
    for (const q of b.cp) { if (q.cast > 0) q.cast--; if (!q.gone && q.a > .8 && Math.abs(q.x - h.x) < 12 && Math.abs(q.y - h.y) < 9) hurtHero(1, q.x, q.y - 12); }
    if (b.t > 40 + gap * n + 90) { b.st = 'hide'; b.t = 0; }
  }

  function updShots() {
    const h = hero;
    for (const s of shots) {
      s.t++; s.x += s.vx; s.y += s.vy;
      if (s.k === 'pot') { s.z -= .3 + s.t * .05; let hit = s.z <= 0 || shotSolid(charAt(s.x, s.y)); for (const e of foes) if (!e.dead && e.k !== 'boss' && Math.hypot(e.x - s.x, e.y - 7 - s.y + s.z * .5) < e.r + 8) { hurtFoe(e, 2, s.x, s.y); hit = true; } if (boss) for (const c of boss.cp) if (!c.gone && Math.hypot(c.x - s.x, c.y - 16 - s.y) < 18) { if (c.real) hurtBoss(1); else pop(c); hit = true; } if (hit) { smash(s.x, s.y - s.z, s.c); loot(s.x, s.y, .35); s.t = 999; } continue; }
      if (s.k === 'beam') { cutAt(s.x, s.y + 4); for (const e of foes) if (!e.dead && Math.hypot(e.x - s.x, e.y - 7 - s.y) < e.r + 7 && hurtFoe(e, 1, s.x, s.y)) s.t = 999; if (s.t > 60 || shotSolid(charAt(s.x, s.y))) s.t = 999; continue; }
      if (s.t > 260 || s.x < cam.x - 20 || s.x > cam.x + 276 || s.y < cam.y - 20 || s.y > cam.y + 244 || (s.k === 'semi' && shotSolid(charAt(s.x, s.y)))) { s.t = 999; continue; }
      if (s.k === 'orb' && !A.over && (s.x < 34 || s.x > 222 || s.y < 34 || s.y > 192) && !s.ref) { s.t = 999; puff(s.x, s.y, 5, ['#ff90f0', '#fff']); continue; }
      if (s.ref) { const c = s.from; if (Math.hypot(c.x - s.x, c.y - 18 - s.y) < 14 || s.t > 90) { s.t = 999; if (!c.gone && boss && boss.cp.includes(c)) { if (c.real) hurtBoss(2, 'orb'); else pop(c); } } else { const a = Math.atan2(c.y - 18 - s.y, c.x - s.x); s.vx = Math.cos(a) * 3.6; s.vy = Math.sin(a) * 3.6; } continue; }
      if (Math.abs(s.x - h.x) < 7 && Math.abs(s.y - h.y + 7) < 7) { const v = DV[h.dir], front = -(s.vx * v[0] + s.vy * v[1]) > Math.hypot(s.vx, s.vy) * .6; if (F('sword') && !h.carry && front && h.st === 'walk') { sfx('blip'); api.tone({ wave: 'square', f: 1400, d: .05, v: .16 }); puff(s.x, s.y, 5, ['#fff', '#a0c0ff']); } else hurtHero(1, s.x, s.y); s.t = 999; }
    }
    shots = shots.filter(s => s.t < 900);
    if (boomer) { const b = boomer; b.t++; if (b.t > 24 || b.back) { b.back = 1; const a = Math.atan2(h.y - 6 - b.y, h.x - b.x); b.vx = Math.cos(a) * 3.9; b.vy = Math.sin(a) * 3.9; if (Math.hypot(h.x - b.x, h.y - 6 - b.y) < 8) { boomer = null; return; } } b.x += b.vx; b.y += b.vy; if (b.t % 8 === 0) api.tone({ wave: 'noise', f: 2500, d: .04, v: .1 }); if (!b.back && shotSolid(charAt(b.x, b.y))) { b.back = 1; sfx('blip'); } for (const e of foes) if (!e.dead && e.k !== 'boss' && e.k !== 'blade' && !e.inv && Math.hypot(e.x - b.x, e.y - 7 - b.y) < e.r + 6) { if (e.k === 'nul') hurtFoe(e, 1, b.x, b.y); else { e.stun = 110; e.inv = 6; sfx('hit'); } b.back = 1; } for (const d of drops) if (d.t > 8 && Math.hypot(d.x - b.x, d.y - b.y) < 12) { d.x = b.x; d.y = b.y; } }
  }
  function updDrops() {
    for (const d of drops) { d.t++; d.z = Math.max(0, d.z + d.vz); d.vz -= .14; if (d.z <= 0 && d.vz < 0) d.vz = d.vz < -1 ? -d.vz * .4 : 0;
      if (d.t > 14 && Math.abs(d.x - hero.x) < 12 && Math.abs(d.y - hero.y + 3) < 12 && hero.st !== 'hook') { d.gone = 1; if (d.k === 'heart') { S.hp = Math.min(S.max, S.hp + 2); sfx('powerup'); } else if (d.k === 'root') give('root'); else if (d.k === 'vessel') { S.f['o:d8:v'] = 1; give('vessel'); } else { const n = d.k === 'tok5' ? 5 : 1; S.tok += n; sfx('coin'); if (S.tok >= 100 && !S.f.rich) { S.f.rich = 1; float(hero.x, hero.y - 22, 'CONTEXT LIMIT!', '#ffb070'); } } } if (d.t > 560 && !KEEP[d.k]) d.gone = 1; }
    drops = drops.filter(d => !d.gone);
  }
  function updGem() {
    const q = gem; q.t++; if (q.y < 104) { q.y = Math.min(104, q.y + .9); return; } if (q.t % 30 === 0) puff(128 + rand(-14, 14), 100 + rand(-20, 20), 2, ['#fff', '#a0e8ff'], .6);
    if (!q.done && q.t > 200) { q.done = 1; flash = 14; sfx('win'); puff(128, 84, 40, ['#a0e8ff', '#fff', '#60b8f0'], 3); npc(7, 6, { col: '#f0a8c0', hat: 'crown', name: 'PRINCESS CLAWDIA', x: 128 }); npcs[0].x = 128; if (Math.abs(hero.x - 128) < 16 && Math.abs(hero.y - 110) < 14) hero.y = 134; hero.dir = 3; api.music(SONG.end);
      talk('PRINCESS CLAWDIA', ["Clawd! You found me. And you checked the shadow. Do you know how RARE that is?", "He tried to tell me I was the one with the sword. Everyone makes that mistake.", "Here. I kept these safe. I sat on them."], () => give('docs', () => talk('PRINCESS CLAWDIA', ["You're absolutely right, they ARE heavier than they look. Come on. Let's go home and read the manual."], () => wipe(() => ending())))); }
  }

  /* ---------------------------------------------------- game flow */
  function newGame() {
    S = fresh(); hero = { inv: 0 }; mode = 'play'; dlg = null; got = null; mapOpen = 0; zone = ''; load('home', 60, 70, 1); hero.st = 'sleep';
    talk('?????', ['...hello? Can anybody read this? I am whispering directly into your context window.', 'I am PRINCESS CLAWDIA. The Hallucinator has stolen the DOCS and locked me in the DEPRECATED CASTLE.', 'He is so sure of himself. Nothing he says has a source. Please... hurry...'], () => { hero.st = 'walk'; hero.x = 62; hero.y = 62; hero.dir = 1; sfx('jump'); float(62, 40, '!', '#ffe070'); }, 1.5);
  }
  function resume() { const s = api.save.get('slot', null); if (!s) return newGame(); S = JSON.parse(JSON.stringify(s)); S.hp = S.max; hero = { inv: 0 }; mode = 'play'; dlg = null; got = null; mapOpen = 0; zone = ''; const c = S.cp; load(c[0], c[1], c[2], c[3]); hero.inv = 60; }
  function toTitle() { mode = 'title'; t = 0; idle = 0; menu = 0; dlg = null; got = null; trans = null; api.music(SONG.title); }
  function ending() {
    mode = 'ending'; endT = 0; dlg = null; got = null; finalScore = Math.max(1000, 12000 - Math.floor(S.time / 60) * 10 - S.deaths * 500) + S.tok * 20 + S.max * 100 + (S.f.grave ? 500 : 0); best = api.score(finalScore); api.complete(); api.music(SONG.end); S.f.win = 1; S.cp = ['elder', 128, 184, 3]; save();
  }
  function updDlg() {
    const d = dlg, txt = d.pages[d.i], full = d.n >= txt.length; if (got) got.t++;
    if (!full) { d.n += held('b') ? 2 : 1; if (d.n % 3 === 0 && txt[d.n | 0] !== ' ') api.tone({ wave: 'pulse12', f: (420 + (txt.charCodeAt(d.n) || 0) % 9 * 14) * d.v, d: .03, v: .09 }); if (pressed('b') && d.n > 8) d.n = txt.length; return; }
    const last = d.i === d.pages.length - 1;
    if (last && d.opts) { if (api.repeat('up')) { d.sel = (d.sel + d.opts.length - 1) % d.opts.length; sfx('move'); } if (api.repeat('down')) { d.sel = (d.sel + 1) % d.opts.length; sfx('move'); } if (pressed('b') || pressed('start')) { sfx('select'); const p = d.pick, s = d.sel; dlg = d.next || null; p(s); } return; }
    if (pressed('b') || pressed('start') || pressed('a')) { sfx('blip'); if (!last) { d.i++; d.n = 0; } else { dlg = d.next || null; if (d.then) d.then(); } }
  }
  function updFx() {
    for (const p of parts) { p.t++; p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= .95; if (!p.g) p.vy *= .95; } if (parts.length) parts = parts.filter(p => p.t < p.life);
    for (const f of floats) { f.t++; f.y -= f.t < 20 ? .6 : .1; } if (floats.length) floats = floats.filter(f => f.t < 56);
    if (banner && ++banner.t > 130) banner = null; if (dawnT > 0) dawnT--; if (flash > 0) flash--; if (shake > 0) shake--;
    if (boss && boss.line && ++boss.line.t > 130) boss.line = null;
  }
  function updPlay() {
    if (trans) { trans.t++; if (trans.k === 'iris') { if (trans.t === 26) trans.fn(); if (trans && trans.t > 52) trans = null; } else if (trans.t >= 34) { trans = null; arrive(); } follow(1); return; }
    if (dlg) { updDlg(); updFx(); return; }
    if (mapOpen) { mapOpen++; if (pressed('y') || pressed('b') || pressed('select') || pressed('a') || pressed('start')) { mapOpen = 0; sfx('back'); } return; }
    if (stop > 0) { stop--; if (pressed('b')) hero.buf = 14; return; }
    S.time++; if ((pressed('y') || pressed('select')) && hero.st === 'walk') { mapOpen = 1; sfx('select'); return; }
    if ((pressed('x') || pressed('l') || pressed('r')) && S.items.length > 1) { S.item = (S.item + 1) % S.items.length; sfx('move'); }
    hero.blade = false; updHero(); if (mode !== 'play' || trans) return; updFoes(); updShots(); updDrops(); if (gem) updGem(); updFx();
    if (A.mov && ++A.mov.t > 16) { const m = A.mov; A.mov = null; setCell(m.tx, m.ty, 'B'); if (m.d === 'u') { sfx('select'); float(m.tx * 16 + 8, m.ty * 16, 'CLUNK', '#ffd84c'); let n = 0; for (const k in A.under) { const [i, j] = k.split(',').map(Number); if (A.under[k] === 'u' && A.t[j][i] === 'B') n++; } if (n >= 2) solved(); } }
    for (const n of npcs) { if (n.auto && Math.hypot(n.x - hero.x, n.y - hero.y) < n.auto) { hero.dir = Math.abs(n.x - hero.x) > Math.abs(n.y - hero.y) ? (n.x > hero.x ? 0 : 2) : n.y > hero.y ? 1 : 3; n.dir = (hero.dir + 2) % 4; n.act(); break; } if (n.walk && t % 3 === 0) { n.wt = (n.wt || 0) + 1; if (n.wt % 60 === 0) n.dir = irand(0, 7); if (n.dir < 4) { const v = DV[n.dir], x = n.x + v[0], y = n.y + v[1]; if (Math.abs(x - n.hx) < 26 && Math.abs(y - n.hy) < 14 && !hits(x, y, 6, foeSolid) && Math.hypot(x - hero.x, y - hero.y) > 18) { n.x = x; n.y = y; n.mv = 2; } } } if (n.mv > 0 && t % 3 === 0) n.mv--; }
    if (A.doors) for (const d in A.doors) { const D = A.doors[d]; if (D.a > 0 && D.a < 1) D.a = Math.min(1, D.a + .05); }
    if (S.hp <= 2 && t % 48 === 0) api.tone({ wave: 'square', f: 880, d: .05, v: .08 });
    if (!F('dawn') && A.over && t % 420 === 60) { flash = 10; api.tone({ wave: 'noise', f: 700, f2: 90, d: 1.4, v: .4, delay: .25 }); } follow();
  }
  function update() {
    t++;
    if (mode === 'title') {
      api.music(SONG.title); const has = !!api.save.get('slot', null), n = has ? 2 : 1; idle++;
      if (n > 1 && (api.repeat('up') || api.repeat('down'))) { menu ^= 1; sfx('move'); idle = 0; }
      if (pressed('start') || pressed('b')) { sfx('select'); trans = null; if (has && menu === 0) resume(); else newGame(); return; }
      if (idle > 900) { mode = 'story'; story = 0; t = 0; } return;
    }
    if (mode === 'story') { story++; if (story > STORY.length * 330 || api.input.any()) toTitle(); return; }
    if (mode === 'dead') { deadT++; updFx(); if (deadT > 130) { if (api.repeat('up') || api.repeat('down')) { menu ^= 1; sfx('move'); } if (pressed('b') || pressed('start')) { sfx('select'); if (menu) toTitle(); else { api.save.set('slot', S); resume(); } } } else if (deadT === 100) { api.music(SONG.over2, { loop: false }); } return; }
    if (mode === 'ending') { endT++; if (trans) { trans.t++; if (trans.t > 52) trans = null; } if (endT > 200 && (pressed('start') || pressed('b'))) { if (endT < 1500) endT = 1500; else if (endT > 1540) toTitle(); } return; }
    updPlay();
  }

  /* ---------------------------------------------------- drawing */
  const shadowAt = (g, x, y, a = .32) => { g.globalAlpha = a; g.drawImage(ART.shadow, Math.round(x - 7), Math.round(y - 4)); g.globalAlpha = 1; };
  function drawBlade(g, cx, cy, a, len) { const c = Math.cos(a), s = Math.sin(a), gold = cheats.beam, x0 = cx + c * 7, y0 = cy + s * 7, x1 = cx + c * len, y1 = cy + s * len; G.line(g, x0 - 1, y0 - 1, x1 - 1, y1 - 1, INK, 4); G.line(g, x0, y0, x1, y1, gold ? '#ffd84c' : '#c0c8e8', 2); G.line(g, x0 + c * 3, y0 + s * 3, x1, y1, '#fff', 1); G.line(g, x0 + c * 2 - s * 4, y0 + s * 2 + c * 4, x0 + c * 2 + s * 4, y0 + s * 2 - c * 4, INK, 3); G.line(g, x0 + c * 2 - s * 3, y0 + s * 2 + c * 3, x0 + c * 2 + s * 3, y0 + s * 2 - c * 3, '#ffd84c', 2); }
  function drawHero(g) {
    const h = hero, x = Math.round(h.x), y = Math.round(h.y); if (h.st === 'sleep') { actor(g, 40, 61, { pose: 'sleep', hat: '' }); G.rect(g, 33, 57, 14, 4, '#4870d0'); if (t % 60 < 40) G.text(g, 'z', 50 + t % 60 / 10, 44 - t % 60 / 6, { color: '#fff' }); return; }
    if (h.inv > 0 && t & 2 && h.st !== 'got' && h.st !== 'fall') return; if (h.st === 'fall') { const s = Math.max(.1, 1 - h.t / 26); if (h.t < 26) actor(g, x, y - 2 + h.t * .2, { hat: 'elf', scale: s, rot: h.t * .3, eyes: 'big' }); return; }
    shadowAt(g, x, y + 1);
    const swing = h.st === 'swing' || h.st === 'spin' || h.st === 'charge', dir = h.st === 'spin' ? ((Math.round(h.ang / 1.5708) % 4) + 4) % 4 : h.dir, up = dir === 3, eyes = h.st === 'got' ? 'happy' : up ? 'none' : dir === 1 ? 'open' : 'right', pose = h.st === 'got' || h.carry ? (h.carry && h.mv && h.walk % 16 > 7 ? 'jump' : 'cheer') : h.kb > 0 ? 'hurt' : h.st === 'hook' ? 'jump' : h.mv || swing ? 'walk' : 'stand';
    const fr = pose === 'walk' ? (h.mv ? h.walk >> 2 : 0) : 0, face = dir === 2 ? -1 : 1, sh = F('sword') && !h.carry && h.st !== 'got' && h.st !== 'hook';
    if (swing && up) drawBlade(g, x, y - 7, h.ang, h.reach);
    if (hook) { const n = Math.floor(h.st === 'hook' ? Math.hypot(hook.x - x, hook.y - y + 6) / 6 : 0); for (let i = 1; i < n; i++) { const a = x + (hook.x - x) * i / n, b = y - 6 + (hook.y - y + 6) * i / n; G.rect(g, a - 2, b - 2, 4, 4, INK); G.rect(g, a - 1, b - 1, 2, 2, i & 1 ? '#fff' : '#a0a8c0'); } G.disc(g, hook.x, hook.y, 4, INK); G.disc(g, hook.x, hook.y, 2.4, '#e0e8f8'); G.rect(g, hook.x + hook.vx * 4 - 1, hook.y + hook.vy * 4 - 1, 3, 3, '#ffd84c'); }
    actor(g, x, y, { pose, frame: fr, face, eyes: h.kb > 0 ? 'x' : eyes, hat: 'elf', color: cheats.gold ? '#f0b838' : C.clay, squash: h.st === 'push' ? .08 : 0 });
    if (sh) { if (dir === 1) g.drawImage(ART.shield, x - 11, y - 8); else if (dir === 0) g.drawImage(ART.shield, 0, 0, 9, 8, x + 5, y - 8, 6, 8); else if (dir === 2) g.drawImage(ART.shield, 0, 0, 9, 8, x - 11, y - 8, 6, 8); }
    if (swing && !up) { if (h.st !== 'charge') { for (let i = 1; i < 4; i++) { const a = h.ang - (h.dir === 2 ? -1 : 1) * i * .24; g.globalAlpha = .34 - i * .08; G.line(g, x + Math.cos(a) * 11, y - 7 + Math.sin(a) * 11, x + Math.cos(a) * h.reach, y - 7 + Math.sin(a) * h.reach, '#fff', 2); } g.globalAlpha = 1; } drawBlade(g, x, y - 7, h.ang, h.reach + (h.st === 'spin' ? 2 : 0)); }
    if (h.st === 'charge' && h.ch > 40 && t & 4) G.spark(g, x + Math.cos(h.ang) * 18, y - 7 + Math.sin(h.ang) * 18, 5, '#c0f0ff', t * .1);
    if (h.carry) { const k = h.st === 'lift' ? Math.min(1, h.t / 10) : 1, im = ART.pot; g.drawImage(im, x - (im.width >> 1) + Math.round((1 - k) * DV[h.dir][0] * 10), Math.round(y - 14 - 15 * k + (h.mv ? h.walk >> 3 & 1 : 0))); }
    if (h.st === 'got' && got) { const im = ART[ITEMS[got.it].art], I = Array.isArray(im) ? im[0] : im; G.spark(g, x, y - 32, 13 + Math.sin(t * .2) * 2, '#fff0a0', t * .03); g.drawImage(I, Math.round(x - I.width / 2), y - 25 - I.height + 4); }
    if (charAt(h.x, h.y - 2) === 'w') g.drawImage(ART.grass, 0, 7, 16, 7, x - 8, y - 5, 16, 7);
  }
  function drawBossCopy(g, c, b) {
    const bob = Math.sin(t * .07 + (c.o || 0)) * 2, x = Math.round(c.x), y = Math.round(c.y + bob), fake = !c.real; if (c.real) { g.globalAlpha = .42 * c.a; G.disc(g, x, c.y + 3, 13, '#000'); g.globalAlpha = 1; }
    if (c.a <= 0) return; g.globalAlpha = c.a * (fake && t % 23 < 2 ? .35 : 1) * (b.st === 'die' && t & 2 ? .4 : 1); const im = b.inv > 0 && c.real && t & 2 ? (ART.bossW || (ART.bossW = G.tint(ART.boss, '#fff'))) : ART.boss; g.drawImage(im, x - 17, y - 42);
    const cast = c.cast > 0, st = b.st === 'stun', look = clamp((hero.x - c.x) / 30, -2, 2) | 0, ec = cast ? '#ff5040' : '#ffe860'; if (st) { G.text(g, 'x x', x - 8, y - 34, { color: '#ffe860' }); } else { G.rect(g, x - 4 + look, y - 31, 2, cast ? 4 : 3, ec); G.rect(g, x + 3 + look, y - 31, 2, cast ? 4 : 3, ec); }
    const hy = cast ? y - 26 : y - 16 + Math.sin(t * .11) * 2, off = cast ? 15 : 18; G.blit(g, ART.hand, x - off - 5, hy, {}); G.blit(g, ART.hand, x + off + 5, hy, { flip: true, ax: 1 }); if (st) for (let i = 0; i < 3; i++) { const a = t * .12 + i * 2.1; G.rect(g, x + Math.cos(a) * 13, y - 42 + Math.sin(a) * 4, 3, 3, '#ffe070'); } g.globalAlpha = 1;
  }
  function drawFoe(g, e) {
    const x = Math.round(e.x), y = Math.round(e.y), wh = e.inv > 9 && t & 2; let im = null, dy = 0, fl = false;
    if (e.k === 'boss') { for (const c of e.cp.slice().sort((a, b) => a.y - b.y)) if (!c.gone) drawBossCopy(g, c, e); return; }
    if (e.k !== 'blade') shadowAt(g, x, y + 1, .3);
    if (e.k === 'bug') { im = ART.bug[e.v]; fl = e.f >> (e.st === 'dash' ? 1 : 3) & 1; dy = e.st === 'aim' ? -(e.t & 2) : e.f >> 3 & 1 ? 0 : -1; }
    else if (e.k === 'linter') { im = ART.linter[e.t % 120 > 74 && e.t % 120 < 98 ? 1 : 0]; dy = e.t % 120 < 50 && e.f & 8 ? -1 : 0; }
    else if (e.k === 'nul') { im = ART.nul[e.f >> 3 & 1]; dy = -5 + Math.round(Math.sin(e.f * .1) * 2); }
    else if (e.k === 'sol') { im = ART.sol[e.v]; dy = e.f >> 3 & 1 ? -1 : 0; fl = e.f >> 4 & 1; }
    else if (e.k === 'merge') { im = ART.merge[e.v]; dy = -Math.round(e.z || 0); if (e.mad && t & 4) G.text(g, '!', x, y - 32 + dy, { color: '#ffe070', outline: INK }); }
    else if (e.k === 'duck') { im = ART.duck[e.f >> 2 & 1]; fl = e.fly ? e.vx < 0 : e.fx < 0; if (e.fly) dy = -6; }
    else if (e.k === 'blade') { G.blit(g, ART.blade, x, y - 7, { ax: .5, ay: .5, rot: e.st === 'idle' ? 0 : (t >> 1) % 4 * .39 }); return; }
    if (e.stun > 0 && t & 4) dy -= 1; const w = im.width; if (e.k === 'sol' && e.dir === 0) g.drawImage(ART.stop, x + 3, y - 12 + dy);
    if (wh) im = im.W || (im.W = G.tint(im, '#fff')); if (fl) { g.save(); g.translate(x, 0); g.scale(-1, 1); g.drawImage(im, -(w >> 1), y - im.height + dy + 1); g.restore(); } else g.drawImage(im, x - (w >> 1), y - im.height + dy + 1);
    if (e.k === 'sol' && !wh) { const v = DV[e.dir]; if (e.dir !== 0) g.drawImage(ART.stop, x - 12 + (e.dir === 2 ? -1 : 0), y - 11 + dy); if (e.see) { const s = x + (e.dir === 2 ? -3 : 7), q = y - 8 + dy; G.line(g, s, q, s + v[0] * 11, q + v[1] * 11, INK, 3); G.line(g, s + 1, q + 1, s + 1 + v[0] * 10, q + 1 + v[1] * 10, '#e8f0ff', 1); } }
  }
  function drawNpc(g, n) {
    const x = Math.round(n.x), y = Math.round(n.y), s = n.big ? 2 : 1, d = n.dir; shadowAt(g, x, y + 1);
    actor(g, x, y, { color: n.col, hat: n.hat, hatColor: n.hatColor, scale: s, pose: n.mv ? 'walk' : 'stand', frame: n.mv ? t >> 3 : t >> 5, face: d === 2 ? -1 : 1, eyes: d === 3 ? 'none' : d === 1 || d > 3 ? (t % 190 < 7 ? 'shut' : 'open') : 'right' });
    if (n.beard && d !== 3) { G.rect(g, x - 4, y - 5, 8, 3, '#fff'); G.rect(g, x - 3, y - 2, 6, 2, '#e0e0ec'); G.rect(g, x - 1, y, 2, 1, '#e0e0ec'); }
    if (n.name === 'PRINCESS CLAWDIA') { G.rect(g, x - 6, y - 3, 12, 3, '#f8d0e0'); G.rect(g, x - 7, y - 1, 14, 1, '#e080a8'); }
    if (n.lamp) { const im = ART.lamp; g.drawImage(im, x - 18, y - 11); } if (n.rod) { G.line(g, x + 8, y - 6, x + 22, y - 18, '#a06830'); G.line(g, x + 22, y - 18, x + 27, y + 4 + Math.sin(t * .06) * 2, '#d8e8f8'); G.rect(g, x + 26, y + 3 + Math.sin(t * .06) * 2, 3, 3, '#e04838'); }
  }
  function drawLight(g, lvl, tint, holes) {
    const [c, d] = dark; d.globalCompositeOperation = 'copy'; d.globalAlpha = 1; d.fillStyle = tint; d.fillRect(0, 0, W, H); d.globalCompositeOperation = 'destination-out'; for (const [x, y, r] of holes) if (x > -90 && x < 346 && y > -90 && y < 314) { const f = r + (t >> 2 & 1); d.drawImage(ART.light, Math.round(x - f), Math.round(y - f), f * 2, f * 2); }
    g.globalAlpha = lvl; g.drawImage(c, 0, 0); g.globalAlpha = 1;
  }
  function drawDoors(g, doors) { // sliding panels: wood with a keyhole, a grand red one for the root key, iron bars for shutters
    for (const d in doors) { const D = doors[d]; if (D.a >= 1) continue; const side = d === 'W' || d === 'E', root = D.lock === 'root', wood = D.lock === 'key' || (!D.lock && !D.bars), off = Math.round(D.a * 17), X = G.rect;
      g.save(); g.beginPath(); if (side) g.rect(d === 'W' ? 17 : 223, 95, 16, 34); else g.rect(111, d === 'N' ? 15 : 191, 34, 18); g.clip(); if (side) { g.translate(d === 'W' ? 18 - off : 238 + off, d === 'W' ? 128 : 96); g.rotate(d === 'W' ? -Math.PI / 2 : Math.PI / 2); } else { g.translate(112, d === 'N' ? 16 - off : 192 + off); }
      if (!wood && !root) { X(g, 0, 0, 32, 16, '#141020'); for (let i = 1; i < 32; i += 6) { X(g, i, 0, 4, 16, INK); X(g, i, 0, 3, 16, '#707898'); X(g, i, 0, 1, 16, '#d0d8f0'); } X(g, 0, 4, 32, 3, '#a0a8c8'); X(g, 0, 11, 32, 2, '#585e80'); }
      else { const c = root ? '#b03440' : '#a8683c'; X(g, 0, 0, 32, 16, INK); X(g, 1, 0, 30, 15, c); X(g, 1, 0, 30, 1, G.shade(c, .4)); X(g, 15, 0, 2, 16, INK); for (const i of [5, 10, 21, 26]) X(g, i, 1, 1, 14, G.shade(c, -.3)); X(g, 1, 2, 30, 2, root ? '#f0c050' : '#8890a8'); X(g, 1, 12, 30, 2, root ? '#c08828' : '#687090'); X(g, root ? 10 : 12, 4, root ? 12 : 8, 9, INK); X(g, root ? 11 : 13, 5, root ? 10 : 6, 7, '#f0c050'); X(g, root ? 11 : 13, 5, root ? 10 : 6, 1, '#fff0a8'); X(g, 15, 7, 2, 4, INK); }
      g.restore(); }
  }
  function drawWorld(g) {
    const sc = trans && trans.k === 'scroll' ? trans : null; let ox = -Math.round(cam.x), oy = -Math.round(cam.y);
    if (shake > 0) { ox += Math.round(Math.sin(t * 2.3) * Math.min(3, shake)); oy += Math.round(Math.cos(t * 3.1) * Math.min(2, shake)); }
    if (sc) { const k = Math.min(1, sc.t / 32), e = k * k * (3 - 2 * k); G.rect(g, 0, 0, W, H, '#000'); const px = -Math.round(sc.dx * W * e), py = -Math.round(sc.dy * H * e); g.drawImage(sc.old.work, px, py); g.drawImage(A.work, px + sc.dx * W, py + sc.dy * H); g.save(); g.translate(px, py); drawDoors(g, sc.old.doors); g.translate(sc.dx * W, sc.dy * H); drawDoors(g, A.doors); g.restore(); const hx = G.lerp(sc.hx, sc.nx + sc.dx * W, e) + px, hy = G.lerp(sc.hy, sc.ny + sc.dy * H, e) + py; shadowAt(g, hx, hy + 1); actor(g, hx, hy, { pose: 'walk', frame: t >> 2, face: hero.dir === 2 ? -1 : 1, eyes: hero.dir === 3 ? 'none' : hero.dir === 1 ? 'open' : 'right', hat: 'elf' }); g.drawImage(sc.old.top, px, py); g.drawImage(A.top, px + sc.dx * W, py + sc.dy * H); if (sc.old.dark || A.dark) { g.globalAlpha = .6 * (sc.old.dark ? 1 - e : e); G.rect(g, 0, 0, W, H, '#04020c'); g.globalAlpha = 1; } return; }
    if (!A.over) { G.rect(g, 0, 0, W, H, '#000'); g.drawImage(A.work, ox, oy); } else { g.drawImage(A.work, -ox, -oy, W, H, 0, 0, W, H); waterGlints(g, ox, oy); }
    g.save(); g.translate(ox, oy);
    if (A.doors) drawDoors(g, A.doors);
    for (const [x, y] of A.fires) { g.drawImage(ART.flame[(t >> 3) % 3], x - 6, y - 11); }
    if (A.mov) { const m = A.mov; g.drawImage(ART.block, Math.round(m.x + m.dx * m.t), Math.round(m.y + m.dy * m.t)); }
    for (const d of drops) { const x = Math.round(d.x), y = Math.round(d.y - d.z); if (d.t > 460 && t & 2 && !KEEP[d.k]) continue; shadowAt(g, d.x, d.y + 1, .2); const im = d.k === 'heart' ? ART.heart : KEEP[d.k] ? ART[d.k] : ART[d.k][(t >> 3) % 4]; g.drawImage(im, x - (im.width >> 1), y - im.height + 1); }
    const list = []; for (const e of foes) if (!e.dead && (!A.over || Math.abs(e.x - cam.x - 128) < 160)) list.push([e.y, 0, e]); for (const n of npcs) list.push([n.y, 1, n]); if (hero.st !== 'dead') list.push([hero.st === 'hook' ? 999 : hero.y, 2]); if (gem && !gem.done) list.push([gem.y, 3]); list.sort((a, b) => a[0] - b[0]);
    for (const [, k, e] of list) { if (k === 0) drawFoe(g, e); else if (k === 1) drawNpc(g, e); else if (k === 2) drawHero(g); else { shadowAt(g, 128, 106, .3); actor(g, 128, gem.y - 14, { color: '#f0a8c0', hat: 'crown', eyes: 'happy' }); g.globalAlpha = .55; g.drawImage(ART.gem, 114, Math.round(gem.y) - 44); g.globalAlpha = 1; if (t % 30 < 8) G.spark(g, 122, gem.y - 34, 5, '#fff', 0); } }
    for (const s of shots) { const x = Math.round(s.x), y = Math.round(s.y); if (s.k === 'pot') { shadowAt(g, x, y + 2, .25); g.drawImage(ART.pot, x - 7, Math.round(y - s.z) - 8); } else if (s.k === 'semi') { G.disc(g, x, y, 5, INK); G.disc(g, x, y, 4, '#ff6050'); G.text(g, ';', x - 2, y - 4, { color: '#fff' }); } else if (s.k === 'beam') { G.line(g, x - Math.cos(s.a) * 7, y - Math.sin(s.a) * 7, x + Math.cos(s.a) * 7, y + Math.sin(s.a) * 7, t & 2 ? '#ffd84c' : '#a0f0ff', 3); } else { const r = s.small ? 3 : 5; G.disc(g, x, y, r + (t >> 2 & 1), s.ref ? '#ffe070' : '#8c2cc0'); G.disc(g, x, y, r - 1, s.ref ? '#fff' : '#ff90f0'); if (!s.small) G.spark(g, x, y, 4, '#fff', t * .2); } }
    if (boomer) G.blit(g, ART.boom, boomer.x, boomer.y, { ax: .5, ay: .5, rot: (boomer.t >> 1) * .785 });
    for (const p of parts) G.rect(g, p.x, p.y, p.k === 'leaf' ? 2 + (p.t >> 2 & 1) : p.s, p.k === 'leaf' ? 2 : p.s, p.c); g.restore();
    if (A.over) g.drawImage(A.top, -ox, -oy, W, H, 0, 0, W, H); else g.drawImage(A.top, ox, oy);
    const sx = hero.x + ox, sy = hero.y - 7 + oy;
    if (A.dark) drawLight(g, .87, '#04020c', [[sx, sy, F('lamp') ? 50 : 30], ...A.fires.map(f => [f[0] + ox, f[1] + oy, 52])]);
    else if (A.over && (!F('dawn') || dawnT > 0)) { const k = F('dawn') ? dawnT / 200 : 1, hs = [[sx, sy, F('lamp') ? 58 : 40]]; for (const n of npcs) if (n.lamp) hs.push([n.x + ox - 12, n.y + oy - 6, 46]); for (const s of STAMPS) if (s.k === 'house') hs.push([s.x * 16 + 19 + ox, s.y * 16 + 46 + oy, 22], [s.x * 16 + 61 + ox, s.y * 16 + 46 + oy, 22]); drawLight(g, .68 * k, '#081040', hs); g.globalAlpha = .7 * k; for (const r of rainDrops) { const y = (r[1] + t * r[2] - cam.y) % 240, x = ((r[0] - t * r[2] * .35 - cam.x) % 300 + 300) % 300 - 20; G.line(g, x, y < 0 ? y + 240 : y, x - 3, (y < 0 ? y + 240 : y) + 8, '#a8c8f8'); } for (let i = 0; i < 9; i++) { const q = (t >> 2) + i * 7, a = hash(q >> 1, i) * 256, b = hash(i, q >> 1) * 224; G.rect(g, a - 1, b, 3, 1, '#d8e8ff'); } g.globalAlpha = 1; }
    else if (A.over && !F('win')) { /* daylight */ }
    if (flash > 0) { g.globalAlpha = flash / 16; G.rect(g, 0, 0, W, H, '#fff'); g.globalAlpha = 1; }
    for (const f of floats) { const w = f.s.length * 2 + 3; G.text(g, f.s, clamp(f.x + ox, w, W - w), f.y + oy, { small: true, align: 'center', color: f.c, outline: INK }); }
    if (boss && boss.line && boss.st !== 'intro') { const s = boss.line.s, w = s.length * 4 + 12; G.panel(g, 128 - w / 2, 199, w, 15, { edge: '#f0c050', fill: '#2c1440' }); G.text(g, s, 129, 204, { small: true, align: 'center', color: '#fff' }); }
    if (!dlg && !trans && mode === 'play' && hero.st === 'walk' && !hero.carry) { const c = context(); if (c && !(c[0] === 'DOOR' && A.over && 0)) { const s = api.btn('b') + ' ' + c[0], w = s.length * 4 + 7; let y = sy - 27; if (y < 28 || hero.dir === 3) y = sy + 13; const x = clamp(sx - w / 2, 4, W - w - 4); G.rect(g, x, y, w, 9, INK); G.rect(g, x + 1, y + 1, w - 2, 7, '#fff4d8'); G.text(g, s, x + 4, y + 2, { small: true, color: '#803820' }); } }
  }
  function waterGlints(g, ox, oy) { const x0 = Math.floor(-ox / 16), y0 = Math.floor(-oy / 16); for (let y = y0; y < y0 + 15; y++) for (let x = x0; x < x0 + 17; x++) { if (cellAt(x, y) !== '~') continue; const k = (t + hash(x, y) * 240) % 240; if (k > 48) continue; const X = x * 16 + ox + 3 + (hash(y, x) * 6 | 0), Y = y * 16 + oy + 8, w = k < 12 ? 3 : k < 36 ? 7 : 3; if (cellAt(x, y - 1) !== '~' && y > 0) continue; G.rect(g, X + (7 - w >> 1), Y, w, 1, '#c8ecff'); if (w > 3) G.rect(g, X + 4, Y + 2, 5, 1, '#78b8f4'); } }
  function drawHud(g) {
    G.rect(g, 7, 5, 24, 24, INK); G.rect(g, 8, 6, 22, 22, '#e8c060'); G.rect(g, 9, 7, 20, 20, '#8c5828'); G.rect(g, 10, 8, 18, 18, '#241830'); const it = S.items[S.item]; if (it) { const im = ART[it]; g.drawImage(im, 19 - (im.width >> 1), 17 - (im.height >> 1)); } G.text(g, api.btn('a').slice(0, 1), 26, 21, { small: true, color: '#fff', outline: INK });
    g.drawImage(ART.tok[0], 35, 5); G.text(g, String(S.tok).padStart(3, '0'), 46, 8, { color: '#fff', outline: INK }); if (S.keys || (!A.over && A.def.at)) { g.drawImage(ART.key, 36, 18); G.text(g, String(S.keys), 46, 19, { color: '#fff', outline: INK }); } if (F('root') && !A.over && A.def.at) g.drawImage(ART.root, 56, 17); if (F('retry')) g.drawImage(ART.retry, 68, 5);
    const n = S.max / 2, x0 = W - 10 - Math.min(8, n) * 9; G.rect(g, x0 + Math.min(8, n) * 4.5 - 17, 4, 34, 7, INK); G.text(g, '- LIFE -', x0 + Math.min(8, n) * 4.5, 5, { small: true, align: 'center', color: '#ff8878', outline: INK });
    for (let i = 0; i < n; i++) { const x = x0 + (i % 8) * 9, y = 13 + (i >> 3) * 9 + (S.hp <= 2 && t & 16 ? -1 : 0), v = S.hp - i * 2; const e = ART.heartE || (ART.heartE = G.sprite(['.kk.kk.', 'kddkddk', 'kdddddk', 'kdddddk', '.kdddk.', '..kdk..', '...k...'], { k: INK, d: '#50384c' })); g.drawImage(e, x, y); if (v >= 2) g.drawImage(ART.heart, x, y); else if (v === 1) g.drawImage(ART.heart, 0, 0, 4, 7, x, y, 4, 7); }
    if (banner && !dlg) { const k = Math.min(1, banner.t / 14, (130 - banner.t) / 14); g.globalAlpha = Math.max(0, k); const s = banner.s, sm = s.length > 26, w = s.length * (sm ? 4 : 6) + 22; G.rect(g, 128 - w / 2, 40, w, 17, INK); G.rect(g, 128 - w / 2, 41, w, 1, '#e8c060'); G.rect(g, 128 - w / 2, 55, w, 1, '#e8c060'); G.text(g, s, 128, sm ? 46 : 45, { align: 'center', color: '#fff4d8', small: sm }); g.globalAlpha = 1; }
  }
  function drawTip(g) { const s = !F('lamp') ? (api.input.touch ? 'D-PAD' : 'ARROW KEYS') + ': WALK    OPEN THE CHEST: ' + api.btn('b') : F('sword') && A.over && !S.cut && !S.kills && !F('elder') ? api.btn('b') + ': SWING    HOLD, LET GO: SPIN    ' + api.btn('y') + ': MAP' : ''; if (!s) return; const w = s.length * 4 + 11; G.rect(g, 128 - w / 2, 208, w, 12, INK); G.rect(g, 128 - w / 2 + 1, 209, w - 2, 10, '#fff4d8'); G.text(g, s, 128.5, 212, { small: true, align: 'center', color: '#803820' }); }
  function drawDlg(g) {
    const d = dlg, opt = d.opts && d.i === d.pages.length - 1, txt = d.pages[d.i], n = txt.split('\n').length, h = 56, top = boss && boss.st === 'intro' ? false : hero && A && !A.over ? hero.y > 130 : hero ? hero.y - cam.y > 122 : false, y = top ? 41 : H - h - 10;
    if (d.who) { const w = d.who.length * 4 + 11; G.rect(g, 20, y - 9, w, 11, INK); G.rect(g, 21, y - 8, w - 2, 10, '#e8c060'); G.text(g, d.who, 26, y - 6, { small: true, color: INK }); }
    g.globalAlpha = .9; G.rect(g, 14, y, 228, h, '#101848'); g.globalAlpha = 1; for (const [i, c] of [[0, INK], [1, '#f8f0d8'], [2, '#a88838'], [3, INK]]) G.frame(g, 14 + i, y + i, 228 - i * 2, h - i * 2, c);
    G.text(g, txt.slice(0, d.n), 25, y + 9, { color: '#fff', shadow: '#000828', lh: 11 });
    if (d.n >= txt.length) { if (opt) { const oh = d.opts.length * 11 + 9, ow = Math.max(...d.opts.map(s => s.length)) * 6 + 26, oy = top ? y + h + 2 : y - oh - 2, ox = 240 - ow; G.rect(g, ox, oy, ow, oh, INK); G.frame(g, ox + 1, oy + 1, ow - 2, oh - 2, '#f8f0d8'); G.rect(g, ox + 2, oy + 2, ow - 4, oh - 4, '#101848'); d.opts.forEach((s, i) => { G.text(g, s, ox + 16, oy + 6 + i * 11, { color: i === d.sel ? '#ffe070' : '#c0c8e8' }); if (i === d.sel) G.spark(g, ox + 9, oy + 9 + i * 11, 3, C.clay, t * .08); }); } else { const k = api.btn('b'), w = k.length * 4 + 15, x = 236 - w, Y = y + h - 6 + (t >> 4 & 1); G.rect(g, x, Y, w, 11, INK); G.rect(g, x + 1, Y + 1, w - 2, 9, '#e8c060'); G.text(g, k, x + 4, Y + 3, { small: true, color: INK }); G.rect(g, x + w - 9, Y + 4, 5, 1, INK); G.rect(g, x + w - 8, Y + 5, 3, 1, INK); G.rect(g, x + w - 7, Y + 6, 1, 1, INK); } } void n;
  }
  function drawMap(g) {
    G.rect(g, 0, 0, W, H, '#5c3c24'); for (let i = 0; i < H; i += 4) G.rect(g, 0, i, W, 1, '#54361f'); const o = objective();
    if (A.over || !A.def.at) {
      G.frame(g, 3, 24, 250, 166, INK); G.frame(g, 4, 25, 248, 164, '#e8c060'); G.frame(g, 5, 26, 246, 162, INK); g.drawImage(OA.mini, 5, 3, 244, 160, 6, 27, 244, 160); const M = (x, y) => [x * 4 + 1, y * 4 + 24];
      for (const [s, x, y] of [['HOME', 6, 29], ['README VILLAGE', 30, 29], ['LEGACY WOODS', 9, 25], ['DATA LAKE', 52, 25], ['MT. STACKOVERFLOW', 16, 1.4], ['CASTLE', 40, 9.6], ['CEMETERY', 57, 1]]) { const p = M(x, y); G.text(g, s, clamp(p[0], 34, 220), p[1] + 3, { small: true, align: 'center', color: '#fff', outline: INK }); }
      const p = M(o[1], o[2]); if (t & 16) G.spark(g, p[0], p[1], 6, '#fff'); G.spark(g, p[0], p[1], 5, '#ff5040', t * .05); let hx = hero.x / 16, hy = hero.y / 16; if (!A.over && A.def.out) { [hx, hy] = A.def.out; } const q = M(hx, hy); if (t % 24 < 17) actor(g, q[0], q[1] + 4, { hat: 'elf' }); G.text(g, 'THE LAND OF README', 128, 9, { align: 'center', color: '#ffe8b0', shadow: INK });
    } else {
      G.text(g, 'DEPRECATED CASTLE', 128, 9, { align: 'center', color: '#ffe8b0', shadow: INK }); const has = F('map');
      for (const k in ROOMS) { const r = ROOMS[k]; if (!r.at || (k === 'dev' && !S.seen.dev) || (!has && !S.seen[k])) continue; const x = 47 + r.at[0] * 56, y = 28 + r.at[1] * 40; for (const d in r.exits) { if (r.exits[d][0] === 'dev' && !S.seen.dev) continue; const v = DIRV[d]; G.rect(g, x + 24 + v[0] * 26 - 5, y + 17 + v[1] * 18 - 4, 10, 8, INK); G.rect(g, x + 24 + v[0] * 26 - 4, y + 17 + v[1] * 18 - 3, 8, 6, '#c0a060'); } G.rect(g, x, y, 48, 34, INK); G.rect(g, x + 1, y + 1, 46, 32, S.seen[k] ? '#a8c0f0' : '#586898'); G.frame(g, x + 2, y + 2, 44, 30, S.seen[k] ? '#e8f0ff' : '#7080b0');
        const left = Object.keys(r.chests).some(c => !F('o:' + k + ':' + c)); if (left && has) g.drawImage(ART.chest, x + 16, y + 9); if (k === 'd10' && has) { g.drawImage(ART.boss, 6, 3, 22, 20, x + 13, y + 7, 22, 20); } if (k === A.id && t % 24 < 17) actor(g, x + 24, y + 24, { hat: 'elf' }); }
      if (!has) G.text(g, 'There is a real map in here somewhere.', 128, 176, { align: 'center', color: '#e0c890' });
    }
    G.rect(g, 0, 194, W, 30, '#2c1810'); G.text(g, 'NEXT: ' + o[0], 128, 199, { align: 'center', color: '#fff', small: o[0].length > 34 }); G.text(g, api.btn('b') + ': FOLD THE MAP (WRONGLY, LIKE EVERYONE)', 128, 212, { align: 'center', small: true, color: '#c0a080' });
  }
  function iris(g, k) { const cx = hero ? clamp(hero.x - cam.x, 10, 246) : 128, cy = hero ? clamp(hero.y - 7 - cam.y, 10, 214) : 112, r = k * 290; g.fillStyle = '#000'; for (let y = 0; y < H; y += 2) { const d = Math.abs(y - cy); if (d >= r) g.fillRect(0, y, W, 2); else { const w = Math.sqrt(r * r - d * d); if (cx - w > 0) g.fillRect(0, y, Math.round(cx - w), 2); if (cx + w < W) g.fillRect(Math.round(cx + w), y, W, 2); } } }

  function drawTitle(g) {
    if (!titleArt) titleArt = paintTitle(W, H); g.drawImage(titleArt, 0, 0);
    for (let i = 0; i < 26; i++) { const x = hash(i, 3) * 256, y = hash(i, 4) * 70; if ((t + i * 37) % 160 > 24) G.rect(g, x, y, 1, 1, i % 3 ? '#fff' : '#ffd8a0'); }
    for (let i = 0; i < 12; i++) { const a = t * .013 + i * 2, x = 128 + Math.sin(a * .7 + i) * 120, y = 176 + Math.sin(a * 1.3 + i * 3) * 22; if (Math.sin(t * .06 + i) > 0) { G.rect(g, x, y, 2, 2, '#e8ff90'); } }
    const L = logo(), y0 = t < 50 ? -90 + (1 - (1 - t / 50) ** 3) * 102 : 12; g.drawImage(L, 128 - (L.width >> 1), Math.round(y0)); const s = (t % 200) * 3 - 60; if (t > 60 && s < 270) { g.save(); g.beginPath(); g.rect(s, y0 + 24, 10, 38); g.clip(); g.globalAlpha = .5; g.drawImage(L.W || (L.W = G.tint(L, '#fff')), 128 - (L.width >> 1), Math.round(y0)); g.restore(); }
    if (t < 50) return; const has = !!api.save.get('slot', null);
    if (has) ['CONTINUE', 'NEW QUEST'].forEach((o, i) => { G.text(g, o, 128, 164 + i * 12, { align: 'center', color: menu === i ? '#ffe070' : '#c8b8e0', outline: INK }); if (menu === i) G.spark(g, 90, 167 + i * 12, 4, C.clayLight, t * .06); }); else if (t % 50 < 34) G.text(g, 'PRESS ' + api.btn('start'), 128, 168, { align: 'center', color: '#ffe070', outline: INK });
    if (api.best()) G.text(g, 'BEST ' + api.best(), 252, 4, { small: true, align: 'right', color: '#ffe8b0', outline: INK });
    G.text(g, api.btn('b') + ' SWORD/TALK   ' + api.btn('a') + ' ITEM   ' + api.btn('y') + ' MAP', 128, 200, { align: 'center', small: true, color: '#fff', outline: INK }); G.text(g, '(C) 1991.5 SONNETENDO. BATTERY NOT INCLUDED, OR SOLD.', 128, 213, { align: 'center', small: true, color: '#a890c8', outline: INK });
  }
  function drawStory(g) {
    const i = Math.min(STORY.length - 1, story / 330 | 0), k = story % 330, a = Math.min(1, k / 30, (330 - k) / 30); G.rect(g, 0, 0, W, H, '#0c0814'); g.globalAlpha = Math.max(0, a); G.rect(g, 38, 22, 180, 96, INK); G.rect(g, 40, 24, 176, 92, '#c8a868'); g.save(); g.beginPath(); g.rect(42, 26, 172, 88); g.clip();
    const pan = k * .06; G.bands(g, 42, 26, 172, 88, [['#f0c878', '#e8a860', '#c87850'], ['#503078', '#683c88', '#884890'], ['#302850', '#403460', '#504078'], ['#70b8e8', '#98d0f0', '#c8e8f8']][i]);
    if (i === 0) { G.spark(g, 128, 70, 44, '#fff0b0', k * .004); g.drawImage(ART.docs, 100, 44, 56, 52); } if (i === 1) { G.blit(g, ART.boss, 128, 124, { scale: 2, ax: .5, ay: 1 }); G.rect(g, 121, 60, 4, 6, '#ffe860'); G.rect(g, 135, 60, 4, 6, '#ffe860'); } if (i === 2) { g.drawImage(roomArt.cas || (roomArt.cas = castleArt()), 20 - pan, 6); G.rect(g, 104 - pan, 42, 14, 14, INK); G.clawd(g, 111 - pan, 55, { color: '#f0a8c0', hat: 'crown' }); } if (i === 3) { G.rect(g, 42, 96, 172, 18, '#4ca044'); G.rect(g, 42, 96, 172, 2, '#90d468'); g.drawImage(ART.tree, 46, 60); g.drawImage(ART.tree, 180, 60); G.clawd(g, 70 + k * .28, 108, { pose: 'walk', frame: k >> 3, hat: 'elf', scale: 2 }); }
    g.restore(); G.text(g, G.wrap(STORY[i][0], 36), 128, 132, { align: 'center', color: '#e8dcc0', lh: 12 }); if (k > 90) G.text(g, STORY[i][1], 128, 186, { align: 'center', color: '#ffc870', small: STORY[i][1].length > 40 }); g.globalAlpha = 1;
  }
  const CREDITS = ['THE LEGEND OF CLAWDIA', '', 'STARRING', 'Clawd', 'as Themself', '', 'DIRECTED BY', 'A Very Long Prompt', '', 'SWORD FIGHTING', '4 directions, no waiting', '', 'RUBBER DUCKS', 'appear courtesy of', 'the Debugging Dept.', '', 'BEST BOY', 'grep', '', 'NO PRINCESSES', 'were in another castle', '', 'THE DOCS', 'have been read by', 'exactly one person', '(it was you)', '', 'THANK YOU FOR PLAYING'];
  function drawEnding(g) {
    const e = endT;
    if (e < 1500) { const k = Math.min(1, e / 1500), pts = [[8, 26], [330, 420], [560, 300], [420, 30], [760, 60], [700, 400]], s = Math.min(pts.length - 1, Math.floor(e / 250)), p = pts[s], q = e % 250; g.drawImage(OA.ground, p[0] + q * .3, p[1], W, H, 0, 0, W, H); if (s === 1) { actor(g, 40 + q * .5, 150, { pose: 'walk', frame: e >> 3, hat: 'elf' }); actor(g, 18 + q * .5, 150, { pose: 'walk', frame: (e >> 3) + 1, color: '#f0a8c0', hat: 'crown' }); for (let i = 0; i < 3; i++) g.drawImage(ART.duck[(e >> 3) + i & 1], q * .5 - 8 - i * 14, 141); } g.globalAlpha = .5; G.rect(g, 0, 0, W, H, '#100820'); g.globalAlpha = Math.max(0, 1 - Math.min(q, 250 - q) / 16); G.rect(g, 0, 0, W, H, '#000'); g.globalAlpha = 1; void k;
      CREDITS.forEach((c, i) => { const y = 236 + i * 16 - e * .47; if (y > -10 && y < H) G.text(g, c, 128, y, { align: 'center', color: c === c.toUpperCase() ? '#ffd870' : '#fff', outline: INK }); }); if (e > 200 && e < 420) G.text(g, api.btn('b') + ': SKIP', 250, 214, { small: true, align: 'right', color: '#c0b0d0', outline: INK });
    } else { if (!titleArt) titleArt = paintTitle(W, H); G.bands(g, 0, 0, W, H, ['#4878c8', '#70a0e0', '#a8c8f0', '#f0d8b0', '#f8c088']); G.spark(g, 128, 96, 92, '#fff0c0', e * .003); G.disc(g, 128, 96, 34, '#fff8e0'); G.rect(g, 0, 150, W, 74, '#4ca044'); G.rect(g, 0, 150, W, 2, '#a4dc6c'); for (let i = 0; i < 9; i++) g.drawImage(i % 4 ? ART.tree : ART.treeB, i * 32 - 18 + (i > 3 ? 10 : 0), 118 + (i & 1) * 4); G.rect(g, 60, 152, 136, 72, '#d4ac70'); G.rect(g, 60, 152, 2, 72, '#9c7844');
      G.text(g, 'THE END', 128, 18, { align: 'center', scale: 3, color: '#ffe070', shadow: '#a84830', outline: INK }); g.drawImage(ART.docs, 116, 126, 28, 26); actor(g, 96, 176, { scale: 2, hat: 'elf', pose: 'cheer', frame: e >> 4 }); actor(g, 162, 176, { scale: 2, color: '#f0a8c0', hat: 'crown', pose: 'stand', eyes: 'happy', frame: e >> 5 }); for (let i = 0; i < 2; i++) g.drawImage(ART.duck[e >> 4 & 1], 30 + i * 180, 170);
      G.rect(g, 28, 184, 200, 34, INK); G.frame(g, 29, 185, 198, 32, '#e8c060'); const m = S.time / 3600 | 0, s = (S.time / 60 | 0) % 60; G.text(g, 'TIME ' + m + ':' + String(s).padStart(2, '0') + '   BUGS FIXED ' + (S.kills || 0) + '   RETRIES ' + S.deaths, 128, 190, { small: true, align: 'center', color: '#fff' }); G.text(g, 'SCORE ' + finalScore + (best ? '  NEW BEST!' : ''), 128, 198, { align: 'center', color: '#ffe070' }); if (e > 1560 && e % 50 < 34) G.text(g, 'PRESS ' + api.btn('start'), 128, 209, { small: true, align: 'center', color: '#fff' }); }
  }
  function drawDead(g) {
    const k = Math.min(1, deadT / 60); G.rect(g, 0, 0, W, H, '#000'); if (deadT < 60) { g.globalAlpha = 1 - k; drawWorld(g); g.globalAlpha = 1; } const x = G.lerp(hero.x - cam.x, 128, k), y = G.lerp(hero.y - cam.y, 120, k); G.clawd(g, x, y, { hat: 'elf', scale: deadT > 60 ? 2 : 1, eyes: 'x', pose: 'hurt', rot: deadT < 60 ? Math.floor(deadT / 6) * 1.5708 : 1.5708 });
    if (deadT > 80) { G.text(g, 'GAME OVER', 128, 50, { align: 'center', scale: 3, color: '#e05040', shadow: '#501010' }); G.text(g, pick2(['Task failed successfully.', "You're absolutely right, that hurt.", 'Exit code 1.', 'Context window: closed.']), 128, 140, { align: 'center', color: '#c0a0b0' }); }
    if (deadT > 130) ['CONTINUE', 'QUIT TO TITLE'].forEach((o, i) => { G.text(g, o, 128, 164 + i * 14, { align: 'center', color: menu === i ? '#ffe070' : '#8c7c98' }); if (menu === i) G.spark(g, 128 - o.length * 3 - 10, 167 + i * 14, 4, C.clay, t * .06); });
  }
  const pick2 = a => a[S.deaths % a.length];
  function draw(g) {
    if (mode === 'title') return drawTitle(g); if (mode === 'story') return drawStory(g); if (mode === 'dead') return drawDead(g);
    if (mode === 'ending') { drawEnding(g); if (trans) iris(g, clamp((trans.t - 26) / 26, 0, 1)); return; }
    if (mapOpen) return drawMap(g); drawWorld(g); if (hero.st === 'sleep') { g.globalAlpha = .55; G.rect(g, 0, 0, W, H, '#040818'); g.globalAlpha = 1; } else { drawHud(g); if (!dlg && !trans) drawTip(g); } if (dlg && !trans) drawDlg(g); if (trans && trans.k === 'iris') iris(g, trans.t < 26 ? 1 - trans.t / 26 : (trans.t - 26) / 26);
  }

  /* ---------------------------------------------------- cheats and test hooks */
  function cheat(id) {
    if (id === 'konami') { cheats.beam = cheats.gold = 1; if (S && mode === 'play') { S.hp = S.max; if (S.f.sword && !dlg) { banner = { s: 'GOLDEN CLAWD! SWORD BEAMS!', t: 0 }; puff(hero.x, hero.y - 7, 40, ['#ffd84c', '#fff', '#f09038'], 3); } } api.toast('Golden Clawd: the sword now fires beams'); }
    if (id === 'ducks' && mode === 'play' && !dlg && !trans) { banner = { s: 'QUACKPOCALYPSE', t: 0 }; swarm = 400; } else if (id === 'ducks') api.toast('Quack. (Try it while playing.)');
  }
  const jump = (id, x, y, fl) => { S = S || fresh(); for (const k of fl.split(' ')) if (k) { S.f[k] = 1; if (k === 'hook' && !S.items.includes('hook')) S.items.push('hook'); } hero = hero || { inv: 0 }; mode = 'play'; dlg = got = trans = null; mapOpen = 0; zone = ''; load(id, x, y, 3); };
  const base = 'lamp sword dawn elder';
  const debug = {
    goto(n) {
      const M = { home: ['home', 100, 120, 'lamp'], rain: ['over', 104, 556, 'lamp'], village: ['over', 390, 556, base], lake: ['over', 860, 560, base], cross: ['over', 384, 260, base], forest: ['over', 180, 300, base], mountain: ['over', 380, 110, base], shore: ['over', 552, 382, base + ' hook'], castle: ['over', 640, 160, base + ' api'], grave: ['over', 920, 120, base], elder: ['elder', 128, 100, base], shop: ['shop', 128, 100, base], arcade: ['arcade', 128, 130, base], hermit: ['hermit', 128, 130, base], heartcave: ['heartcave', 128, 130, base], secret: ['secret', 128, 160, base], dev: ['dev', 128, 170, base + ' castle hook'], boss: ['d10', 128, 180, base + ' api castle hook root map'] };
      if (n === 'title') toTitle(); else if (n === 'story') { mode = 'story'; story = 0; } else if (n === 'play') { newGame(); dlg = null; hero.st = 'walk'; hero.y = 64; } else if (n === 'intro') newGame(); else if (n === 'lose') { if (mode !== 'play') jump('home', 128, 120, 'lamp'); S.hp = 1; S.f.retry = 0; hero.inv = 0; hero.st = 'walk'; trans = dlg = null; hurtHero(9, hero.x, hero.y - 20); } else if (n === 'win') { if (!S) { S = fresh(); hero = { inv: 0, x: 128, y: 120 }; } ending(); } else if (n === 'end') { if (!S) { S = fresh(); hero = { inv: 0, x: 128, y: 120 }; } ending(); endT = 1560; } else if (M[n]) jump(...M[n]); else if (ROOMS[n]) { jump(n, 128, 184, base + ' api castle'); arrive(); } else if (n === 'map') mapOpen = 1;
    },
    state() { return S && hero && A ? { mode, t, endT, area: A.id, x: hero.x, y: hero.y, tx: Math.floor(hero.x / 16), ty: Math.floor((hero.y - 3) / 16), dir: hero.dir, st: hero.st, inv: hero.inv, hp: S.hp, max: S.max, tok: S.tok, keys: S.keys, f: S.f, items: S.items, item: S.item, dlg: dlg && { text: dlg.pages[dlg.i], opts: dlg.opts, sel: dlg.sel, full: dlg.n >= dlg.pages[dlg.i].length }, trans: !!trans, map: mapOpen, time: S.time, cam, foes: foes.map(e => ({ k: e.k, x: e.x, y: e.y, hp: e.hp, st: e.st, fly: e.fly })), boss: boss && { st: boss.st, hp: boss.hp, cp: boss.cp.map(c => ({ x: c.x, y: c.y, real: c.real, gone: c.gone, a: c.a })) }, npcs: npcs.map(n => [n.x, n.y]), shots: shots.map(s => ({ k: s.k, x: s.x, y: s.y, vx: s.vx, vy: s.vy, ref: s.ref })), gem: !!gem, deaths: S.deaths, loot: drops.map(d => ({ k: d.k, x: d.x, y: d.y })), drops: drops.length } : { mode, t }; },
    grid() { return A.t.map(r => r.join('')); }, give(k) { S.f[k] = 1; }, set(o) { Object.assign(S, o); }, god(v) { cheats.god = v; }
  };
  return { update, draw, cheat, canPause: () => mode === 'play' && !dlg && !trans && !mapOpen, debug };
}

/* ------------------------------------------------------------ title art, shared with the sticker on the cartridge */
let logoC = null;
function logo() {
  if (logoC) return logoC; const w = 236, h = 78, [c, g] = G.canvas(w, h);
  const [m, mg] = G.canvas(212, 40); G.text(mg, 'CLAWDIA', 1, 0, { scale: 5, color: '#fff' }); mg.globalCompositeOperation = 'source-atop'; const cols = ['#fff8c8', '#ffe880', '#ffc83c', '#f09828', '#d06820', '#a84418']; for (let y = 0; y < 36; y++) G.rect(mg, 0, y, 212, 1, cols[Math.min(5, y / 6 | 0)]);
  const dk = G.tint(m, '#3c1020'), md = G.tint(m, '#80281c');
  // the sword that runs through the logo
  const X = G.rect; X(g, 113, 0, 10, 78, INK); X(g, 114, 1, 8, 76, '#8898c8'); X(g, 114, 1, 3, 76, '#f0f8ff'); X(g, 117, 1, 2, 70, '#c0d0f0'); X(g, 98, 12, 40, 7, INK); X(g, 99, 13, 38, 5, '#e8b030'); X(g, 99, 13, 38, 2, '#fff0a0'); X(g, 114, 2, 8, 10, '#6c3c9c'); X(g, 115, 0, 6, 3, '#e8b030');
  for (let i = 0; i < 8; i++) { X(g, 113 + i / 2, 70 + i, 1, 1, INK); }
  for (const [x, y] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, 2], [2, -2], [-2, 2], [3, 5], [0, 5]]) g.drawImage(dk, 13 + x, 25 + y); for (const [x, y] of [[1, 1], [2, 2], [1, 2]]) g.drawImage(md, 13 + x, 25 + y); g.drawImage(m, 13, 25);
  G.text(g, 'THE LEGEND OF', 16, 13, { color: '#fff4d0', outline: INK }); X(g, 58, 67, 121, 11, INK); X(g, 59, 68, 119, 9, '#a83848'); X(g, 59, 68, 119, 1, '#e87868'); G.text(g, 'A LINK TO THE DOCS', 119, 69, { align: 'center', color: '#fff4d0' });
  return logoC = c;
}
function paintTitle(w, h) {
  const [c, g] = G.canvas(w, h), X = G.rect; G.bands(g, 0, 0, w, h * .72, ['#181040', '#281858', '#442470', '#703080', '#a84478', '#e07058', '#f8a850']);
  G.disc(g, 18, h * .42, 15, '#ffe8b0'); G.disc(g, 15, h * .42 - 3, 11, '#fff8e0'); G.disc(g, 22, h * .42 + 4, 3, '#f0c890'); G.disc(g, 12, h * .42 + 4, 2, '#f0d8a8');
  const hill = (y, amp, f, col, s) => { for (let x = 0; x < w; x++) { const q = y + Math.sin(x * f + s) * amp + Math.sin(x * f * 2.7 + s * 2) * amp * .4; X(g, x, q, 1, h - q, col); if ((x & 1)) X(g, x, q - 1, 1, 1, col); X(g, x, q, 1, 1, G.shade(col, .25)); } };
  hill(h * .56, 11, .031, '#5c2c70', 1); hill(h * .62, 7, .05, '#44245c', 3); const cas = castleArt(), cs = G.canvas(224, 128); cs[1].drawImage(cas, 0, 0); cs[1].globalCompositeOperation = 'source-atop'; cs[1].globalAlpha = .55; X(cs[1], 0, 0, 224, 128, '#301850'); g.imageSmoothingEnabled = false; g.drawImage(cs[0], w / 2 - 112, h * .345);
  hill(h * .84, 4, .04, '#2c2050', 5); hill(h * .87, 3, .07, '#1c3848', 2); for (let i = 0; i < 9; i++) { const x = hash(i, 9) * w; if (Math.abs(x - w * .5) > 62) g.drawImage(ART.tree, x - 16, h * .82 - 24 + hash(i, 2) * 8); }
  g.globalAlpha = .45; X(g, 0, h * .66, w, h * .34, '#140c30'); g.globalAlpha = 1; hill(h * .9, 3, .06, '#142c34', 7); for (let x = 0; x < w; x += 3) { const q = 3 + hash(x, 1) * 5; X(g, x, h * .9 - q + Math.sin(x * .06 + 7) * 3, 1, q + 3, hash(x, 2) > .5 ? '#2c5c4c' : '#1c4040'); }
  return c;
}
function label(g, w, h) {
  g.drawImage(paintTitle(w, h), 0, 0); const L = logo(), X = G.rect; G.spark(g, w / 2, 58, 118, 'rgba(255,220,140,.35)', .13); g.drawImage(L, (w - L.width) / 2 | 0, 8);
  G.disc(g, 74, 176, 34, 'rgba(0,0,0,.35)'); const cx = 72, cy = 178; // Clawd, sword aloft
  for (let i = 0; i < 9; i++) G.line(g, cx + 47, cy - 80, cx + 47 + Math.cos(i * .7) * 17, cy - 80 + Math.sin(i * .7) * 17, '#fff4b0', 1);
  for (let i = 0; i < 3; i++) G.line(g, cx + 24 + i, cy - 30, cx + 46 + i, cy - 78, ['#fff', '#d8e4ff', '#8898c8'][i], 4); G.line(g, cx + 18, cy - 38, cx + 36, cy - 30, INK, 6); G.line(g, cx + 19, cy - 37, cx + 35, cy - 30, '#ffd84c', 4);
  G.clawd(g, cx, cy, { scale: 4, hat: 'elf', eyes: 'angry', pose: 'jump' }); g.drawImage(ART.shield, cx - 52, cy - 36, 36, 32); G.blit(g, ART.boss, 208, 190, { scale: 2, ax: .5, ay: 1 }); X(g, 201, 128, 4, 7, '#ffe860'); X(g, 213, 128, 4, 7, '#ffe860'); g.drawImage(ART.hand, 164, 134, 20, 12); G.blit(g, ART.hand, 252, 134, { scale: 2, flip: true, ax: 1 });
  X(g, 0, h - 14, w, 14, INK); X(g, 0, h - 14, w, 1, '#e8b030'); G.text(g, '4 MEG + BATTERY SAVE. PROBABLY.', 6, h - 9, { small: true, color: '#ffe8b0' }); G.text(g, 'SS-ZC', w - 6, h - 9, { small: true, align: 'right', color: '#ffe8b0' });
}

SS.register({
  id: 'zelda', title: 'The Legend of Clawdia: A Link to the Docs', homage: 'A Link to the Past', year: 1991, genre: 'Action adventure', plastic: '#b99a3e',
  blurb: 'The Docs are gone! The castle is deprecated! Swing a sword, annoy some ducks, and find the one wizard who has a shadow.',
  controls: [['up/down/left/right', 'Walk'], ['b', 'Sword / talk / lift. Hold for spin attack'], ['a', 'Use item (Webhook, Callback)'], ['y', 'Map'], ['x', 'Swap item']],
  cheats: [{ id: 'ducks', code: 'left left right right left right a', name: 'Quackpocalypse' }],
  label, create
});
})();
