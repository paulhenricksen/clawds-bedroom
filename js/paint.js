/* Everything flat in the bedroom, painted at load: wallpaper, carpet, posters, stickers, spines. */
(() => {
'use strict';
const G = SS.G, C = SS.C;
const P = SS.paint = {};
const cv = (w, h, f) => { const [c, g] = G.canvas(w, h); g.imageSmoothingEnabled = true; f(g, w, h); return c; };
P.cv = cv;
// small seeded random so the room looks the same on every visit
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
P.seeded = seeded;
const F = P.fonts = { fat: '"Lilita One","Arial Black",sans-serif', hand: '"Patrick Hand","Comic Sans MS",cursive', term: '"VT323",monospace', body: 'Rubik,system-ui,sans-serif' };
const T = (g, s, x, y, size, color, font = F.fat, align = 'center', extra) => { g.font = size + 'px ' + font; g.textAlign = align; g.textBaseline = 'middle'; if (extra && extra.stroke) { g.lineJoin = 'round'; g.lineWidth = extra.lw || 6; g.strokeStyle = extra.stroke; g.strokeText(s, x, y); } g.fillStyle = color; g.fillText(s, x, y); };
P.T = T;
const grad = (g, x0, y0, x1, y1, ...st) => { const q = g.createLinearGradient(x0, y0, x1, y1); st.forEach((c, i) => q.addColorStop(i / (st.length - 1), c)); return q; };
P.grad = grad;
const grain = (g, w, h, a, r = Math.random, n = 6000) => { for (let i = 0; i < n; i++) { g.fillStyle = r() > .5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`; g.fillRect(r() * w, r() * h, 1.5, 1.5); } };
const clawd = (g, x, y, s, o = {}) => { g.imageSmoothingEnabled = false; G.clawd(g, x, y, { scale: s, ...o }); };
P.clawd = clawd;

/* ------ surfaces ------ */
const squiggle = (g, x, y, s, c, r) => { g.save(); g.translate(x, y); g.rotate(r); g.strokeStyle = c; g.lineWidth = s * .28; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(-s, 0); g.lineTo(-s * .5, -s * .5); g.lineTo(0, 0); g.lineTo(s * .5, -s * .5); g.lineTo(s, 0); g.stroke(); g.restore(); };
const memphis = (g, w, h, n, cols, r, size = 1) => {
  const put = f => (x, y) => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) if (x + dx > -60 && x + dx < w + 60 && y + dy > -60 && y + dy < h + 60) f(x + dx, y + dy); };
  for (let i = 0; i < n; i++) {
    const c = cols[i % cols.length], k = i % 5, a = r() * 6.28, s = (9 + r() * 7) * size, x = ((i % Math.ceil(Math.sqrt(n))) + .2 + r() * .6) / Math.ceil(Math.sqrt(n)) * w, y = (Math.floor(i / Math.ceil(Math.sqrt(n))) + .2 + r() * .6) / Math.ceil(n / Math.ceil(Math.sqrt(n))) * h;
    put((X, Y) => {
      if (k === 0) squiggle(g, X, Y, s, c, a);
      else if (k === 1) { g.fillStyle = c; g.beginPath(); g.moveTo(X + Math.cos(a) * s, Y + Math.sin(a) * s); g.lineTo(X + Math.cos(a + 2.1) * s, Y + Math.sin(a + 2.1) * s); g.lineTo(X + Math.cos(a + 4.2) * s, Y + Math.sin(a + 4.2) * s); g.fill(); }
      else if (k === 2) { g.strokeStyle = c; g.lineWidth = s * .28; g.beginPath(); g.arc(X, Y, s * .6, 0, 7); g.stroke(); }
      else if (k === 3) { g.fillStyle = c; for (let q = 0; q < 6; q++) g.fillRect(X + (q % 3) * s * .5, Y + (q / 3 | 0) * s * .5, s * .22, s * .22); }
      else { g.save(); g.translate(X, Y); g.rotate(a); g.fillStyle = c; g.fillRect(-s, -s * .16, s * 2, s * .32); g.restore(); }
    })(x, y);
  }
};
P.wall = () => cv(512, 1024, (g, w, h) => { // one strip, floor to ceiling
  const r = seeded(7); g.fillStyle = '#3f8f98'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(255,255,255,.045)'; g.fillRect(x, 0, 32, h); }
  const top = 575; g.fillStyle = '#f2d9b0'; g.fillRect(0, top, w, 74); g.save(); g.beginPath(); g.rect(0, top, w, 74); g.clip(); g.translate(0, top); memphis(g, w, 74, 18, ['#e6533c', '#2f63c4', '#f1a21e', '#22897f', '#e0669b'], r, 1.05); g.restore();
  g.fillStyle = '#e6533c'; g.fillRect(0, top - 6, w, 6); g.fillRect(0, top + 74, w, 6);
  g.fillStyle = '#2c6f7c'; g.fillRect(0, top + 80, w, h); for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(x, top + 80, 32, h); }
  grain(g, w, h, .035, r, 14000); g.fillStyle = grad(g, 0, h - 160, 0, h, 'rgba(8,20,30,0)', 'rgba(8,20,30,.5)'); g.fillRect(0, h - 160, w, 160);
  g.fillStyle = grad(g, 0, 0, 0, 120, 'rgba(8,20,30,.35)', 'rgba(8,20,30,0)'); g.fillRect(0, 0, w, 120);
});
P.carpet = () => cv(512, 512, (g, w, h) => { const r = seeded(3); g.fillStyle = '#7d6a72'; g.fillRect(0, 0, w, h); for (let i = 0; i < 42000; i++) { const c = ['#8d7a80', '#6b5963', '#95838a', '#5f4f5a', '#a08a86'][r() * 5 | 0]; g.fillStyle = c; g.globalAlpha = .55; g.fillRect(r() * w, r() * h, 2, 3 + r() * 3); } g.globalAlpha = 1; });
P.rug = () => cv(1024, 1024, (g, w, h) => {
  const r = seeded(21); g.clearRect(0, 0, w, h); g.save(); g.beginPath(); g.arc(512, 512, 508, 0, 7); g.clip(); g.fillStyle = '#26305f'; g.fillRect(0, 0, w, h);
  // the universal 90s arcade carpet, with orbiting tokens
  for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h; g.strokeStyle = ['#ff5f8f', '#38d6c4', '#ffc53d', '#ff7b3a'][i % 4]; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, 34 + r() * 42, r() * 6, r() * 6 + 2.2); g.stroke(); }
  memphis(g, w, h, 80, ['#ff5f8f', '#38d6c4', '#ffc53d', '#ff7b3a', '#f7ecd8'], r, 1.4);
  for (let i = 0; i < 220; i++) { g.fillStyle = '#f7ecd8'; g.fillRect(r() * w, r() * h, 4, 4); }
  clawd(g, 512, 640, 16);
  g.restore(); g.lineWidth = 34; g.strokeStyle = '#ff7b3a'; g.beginPath(); g.arc(512, 512, 490, 0, 7); g.stroke(); g.lineWidth = 8; g.strokeStyle = '#f7ecd8'; g.beginPath(); g.arc(512, 512, 466, 0, 7); g.stroke();
  const id = g.getImageData(0, 0, w, h), d = id.data; for (let i = 0; i < d.length; i += 4) { const k = .88 + r() * .2; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; } g.putImageData(id, 0, 0);
});
P.wood = (base = '#a8683a', dark = '#7c4826', seed = 5, w = 256, h = 256) => cv(w, h, g => { const r = seeded(seed); g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { g.strokeStyle = dark; g.globalAlpha = .08 + r() * .22; g.lineWidth = .6 + r() * 2; const y = r() * h, a = r() * 7; g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / w * 6.283 + a) * 5); g.stroke(); } g.globalAlpha = 1; });
P.bed = () => cv(1024, 1024, (g, w, h) => { // the paper-cup swoosh, on a duvet
  const r = seeded(9); g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) { const y = i * 118 - 20, o = (i % 2) * 180; g.save(); g.translate(o - 200, y); g.lineCap = 'round'; g.lineJoin = 'round';
    for (let k = 0; k < 4; k++) { const X = k * 380; g.strokeStyle = '#16a6a6'; g.globalAlpha = .85; for (let q = 0; q < 26; q++) { g.lineWidth = 3 + r() * 13; g.beginPath(); const yy = 20 + r() * 52; g.moveTo(X + 10 + r() * 40, yy + 20); g.bezierCurveTo(X + 100, yy - 26, X + 180, yy + 40, X + 250 + r() * 50, yy - 14); g.stroke(); }
      g.globalAlpha = 1; g.strokeStyle = '#6a3fa0'; g.lineWidth = 11; g.beginPath(); g.moveTo(X + 30, 74); for (let z = 0; z < 7; z++) g.lineTo(X + 62 + z * 30, z % 2 ? 78 : 22); g.stroke(); }
    g.restore(); }
  g.globalAlpha = 1; for (let i = 0; i < 5; i++) { g.fillStyle = grad(g, 0, i * 210, 0, i * 210 + 90, 'rgba(30,40,80,0)', 'rgba(30,40,80,.12)', 'rgba(30,40,80,0)'); g.fillRect(0, i * 210, w, 90); }
});
P.sky = (night, sun) => cv(512, 512, (g, w, h) => {
  const r = seeded(31);
  if (night) {
    g.fillStyle = grad(g, 0, 0, 0, h, '#0a1238', '#1c2a63', '#46508c', '#8c6a86'); g.fillRect(0, 0, w, h); for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(255,255,255,${.3 + r() * .7})`; const s = r() > .9 ? 3 : 1.6; g.fillRect(r() * w, r() * h * .7, s, s); }
    g.fillStyle = '#fdf3cf'; g.beginPath(); g.arc(360, 120, 44, 0, 7); g.fill(); g.fillStyle = 'rgba(214,196,150,.6)'; for (const [x, y, q] of [[346, 108, 9], [374, 132, 12], [368, 98, 5]]) { g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }
  } else { g.fillStyle = grad(g, 0, 0, 0, h, '#4aa3e8', '#8fd0f5', '#e9f6f4'); g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (const [x, y, s] of [[120, 120, 1.2], [350, 80, .9], [420, 210, 1.3], [60, 250, .8]]) for (const [a, b, q] of [[0, 0, 26], [26, -12, 30], [56, 0, 24], [28, 8, 28]]) { g.beginPath(); g.arc(x + a * s, y + b * s, q * s, 0, 7); g.fill(); } }
  // the cul-de-sac
  const roof = night ? '#1a1c38' : '#a24e3c', house = night ? '#262a4c' : '#e9d7b5', tree = night ? '#10142c' : '#3c8a4c', win = night ? '#ffcf6b' : '#bfe0ee';
  g.fillStyle = tree; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(i * 66, 400 + (i % 3) * 14, 46, 0, 7); g.fill(); } g.fillStyle = night ? '#141a34' : '#5aa553'; g.fillRect(0, 440, w, 80);
  for (const [x, s] of [[40, 1], [230, 1.2], [420, 1]]) { g.fillStyle = house; g.fillRect(x, 440 - 70 * s, 96 * s, 76 * s); g.fillStyle = roof; g.beginPath(); g.moveTo(x - 12, 440 - 70 * s); g.lineTo(x + 48 * s, 440 - 116 * s); g.lineTo(x + 96 * s + 12, 440 - 70 * s); g.fill(); g.fillStyle = win; g.fillRect(x + 14 * s, 440 - 54 * s, 22 * s, 22 * s); g.fillRect(x + 58 * s, 440 - 54 * s, 22 * s, 22 * s); g.fillStyle = roof; g.fillRect(x + 24 * s, 440 - 54 * s, 2, 22 * s); g.fillRect(x + 68 * s, 440 - 54 * s, 2, 22 * s); }
});

/* ------ posters ------ */
P.believe = () => cv(384, 512, (g, w, h) => {
  g.fillStyle = grad(g, 0, 0, 0, h, '#0d2032', '#2c5668', '#8fae9d'); g.fillRect(0, 0, w, h); const r = seeded(4);
  for (let L = 0; L < 3; L++) { g.fillStyle = ['#35606a', '#1e4048', '#0c1d22'][L]; for (let x = -20; x < w + 20; x += 20 + L * 4) { const H = 70 + r() * 60 + L * 6, y = 380 + L * 38; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 17, y - H); g.lineTo(x + 34, y); g.fill(); } g.fillRect(0, 378 + L * 38, w, 200); }
  g.save(); g.translate(196, 150); g.rotate(-.12); g.fillStyle = 'rgba(255,240,190,.28)'; g.beginPath(); g.moveTo(-50, 30); g.lineTo(50, 30); g.lineTo(110, 250); g.lineTo(-110, 250); g.fill();
  g.fillStyle = '#2b2f36'; g.beginPath(); g.ellipse(0, 22, 122, 24, 0, 0, 7); g.fill(); g.fillStyle = '#5a626c'; g.beginPath(); g.ellipse(0, 14, 122, 20, 0, 0, 7); g.fill(); clawd(g, 0, 18, 7); g.fillStyle = '#ffe39a'; for (let i = -2; i < 3; i++) { g.beginPath(); g.arc(i * 42, 30, 6, 0, 7); g.fill(); } g.restore();
  T(g, 'I WANT TO BE', w / 2, 442, 40, '#f4f1e4', '"Arial Narrow",Arial,sans-serif'); T(g, 'HELPFUL', w / 2, 482, 44, '#f4f1e4', '"Arial Black",Arial,sans-serif');
});
P.boyband = () => cv(384, 512, (g, w, h) => {
  g.fillStyle = grad(g, 0, 0, w, h, '#ff8a3c', '#f04e78', '#5c4ad0'); g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, 300); for (let i = 0; i < 18; i++) { g.rotate(Math.PI / 9); g.fillStyle = 'rgba(255,255,255,.09)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(600, -46); g.lineTo(600, 46); g.fill(); } g.restore();
  const col = ['#D97757', '#c96a4b', '#e28a66', '#D97757', '#c96a4b'], pos = [[70, 330, 7], [314, 330, 7], [130, 372, 8], [256, 372, 8], [192, 420, 10]];
  pos.forEach(([x, y, s], i) => { clawd(g, x, y, s, { color: col[i], eyes: ['shades', 'left', 'open', 'shades', 'happy'][i], pose: i === 4 ? 'cheer' : 'stand' }); g.fillStyle = i % 2 ? '#fff2b0' : '#ffe27a'; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(x + (-5 + k * 2) * s * .95, y - 9.5 * s); g.lineTo(x + (-4.4 + k * 2) * s * .95, y - 13 * s); g.lineTo(x + (-3.4 + k * 2) * s * .95, y - 9.5 * s); g.fill(); } });
  T(g, 'BACKPROP', w / 2, 62, 66, '#fff', F.fat, 'center', { stroke: '#2a1b5e', lw: 12 }); T(g, 'STREET BOYS', w / 2, 120, 54, '#ffe14a', F.fat, 'center', { stroke: '#2a1b5e', lw: 12 });
  T(g, 'world tour 199X', w / 2, 456, 28, '#fff', F.hand); T(g, '"Quit Playing Games (With My Weights)"', w / 2, 486, 20, '#fff', F.hand);
});
P.hang = () => cv(384, 512, (g, w, h) => {
  g.fillStyle = grad(g, 0, 0, 0, h, '#7fc7e8', '#cfeee0'); g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.5)'; for (const [x, y, q] of [[80, 330, 60], [300, 300, 80], [190, 380, 70]]) { g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }
  g.strokeStyle = '#6d4a2d'; g.lineCap = 'round'; g.lineWidth = 26; g.beginPath(); g.moveTo(-10, 118); g.quadraticCurveTo(180, 84, 400, 130); g.stroke(); g.strokeStyle = '#8d6640'; g.lineWidth = 8; g.beginPath(); g.moveTo(-10, 112); g.quadraticCurveTo(180, 78, 400, 124); g.stroke();
  g.fillStyle = '#4c9b52'; for (const [x, y, a] of [[40, 84, .5], [330, 86, -.6], [364, 150, .8], [90, 140, 2]]) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 26, 11, 0, 0, 7); g.fill(); g.restore(); }
  clawd(g, 192, 308, 13, { pose: 'hurt', eyes: 'big' }); g.fillStyle = '#D97757'; g.fillRect(110, 92, 22, 122); g.fillRect(250, 92, 22, 122); g.fillRect(104, 84, 34, 24); g.fillRect(244, 84, 34, 24);
  T(g, 'HANG IN THERE', w / 2, 424, 46, '#1d3a52'); T(g, 'the context is almost done loading', w / 2, 466, 24, '#1d3a52', F.hand);
});
// a genuine autostereogram: cross or relax your eyes and he is really in there
P.stereogram = (w = 720, h = 470) => cv(w, h, g => {
  const clw = G.clawdImg({}), sep = 92, dep = 20, [dc, dg] = G.canvas(w, h); dg.imageSmoothingEnabled = false; dg.drawImage(clw, w / 2 - 12 * 17, h / 2 - 17 * 17, 24 * 17, 24 * 17);
  const D = dg.getImageData(0, 0, w, h).data, out = g.createImageData(w, h), o = out.data, r = seeded(77), pal = [[230, 83, 60], [47, 99, 196], [241, 162, 30], [34, 137, 127], [250, 236, 210], [40, 30, 60], [224, 102, 155]];
  const tile = []; for (let y = 0; y < 128; y++) { tile[y] = []; for (let x = 0; x < sep; x++) { tile[y][x] = pal[(Math.sin(x * .16 + Math.sin(y * .098) * 2) + Math.cos(y * .147) + r() * 1.7 + 2) * 1.3 % 7 | 0]; } }
  for (let y = 0; y < h; y++) { const row = new Array(w); for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, solid = D[i + 3] > 0, eye = solid && D[i] < 60, z = solid && !eye ? 1 : 0, s = sep - Math.round(z * dep * .55); const c = x >= s && x >= sep ? row[x - s] : tile[y % 128][x % sep]; row[x] = c; const jitter = 1; o[i] = c[0] * jitter; o[i + 1] = c[1]; o[i + 2] = c[2]; o[i + 3] = 255; } }
  g.putImageData(out, 0, 0);
});
P.magicEye = () => cv(512, 384, (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); g.imageSmoothingEnabled = true; g.drawImage(P.stereogram(), 16, 16, w - 32, h - 76); T(g, 'MAGIC ATTENTION', w / 2, h - 32, 34, '#ffe14a'); });
P.growth = () => cv(128, 768, (g, w, h) => { g.fillStyle = '#efe0c2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a5a3a'; for (let i = 0; i < 48; i++) { g.lineWidth = i % 4 ? 1.5 : 3; g.beginPath(); g.moveTo(0, i * 16); g.lineTo(i % 4 ? 16 : 32, i * 16); g.stroke(); } [['Claude 1', 690], ['Claude 2', 590], ['Claude 3', 470], ['3.5!', 420], ['Claude 4', 300], ['4.5', 235], ['Claude 5', 130], ['new shoes', 84]].forEach(([t, y], i) => { g.strokeStyle = ['#d13d2e', '#2f63c4'][i % 2]; g.lineWidth = 3; g.beginPath(); g.moveTo(4, y); g.lineTo(60, y - 3); g.stroke(); T(g, t, 124, y - 12, 23, g.strokeStyle, F.hand, 'right'); }); clawd(g, 64, 750, 3); });
P.calendar = () => cv(256, 320, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = grad(g, 0, 0, 0, 150, '#58b7e8', '#f6c37a'); g.fillRect(0, 0, w, 150); clawd(g, 128, 138, 7, { eyes: 'shades' }); T(g, 'JULY 199X', w / 2, 172, 28, '#d13d2e'); g.strokeStyle = '#999'; for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) { g.strokeRect(10 + i * 34, 190 + j * 31, 34, 31); T(g, String(j * 7 + i + 1), 20 + i * 34, 200 + j * 31, 13, '#444', F.body); if (j * 7 + i < 17) { g.strokeStyle = '#d13d2e'; g.beginPath(); g.moveTo(14 + i * 34, 194 + j * 31); g.lineTo(40 + i * 34, 217 + j * 31); g.stroke(); g.strokeStyle = '#999'; } } T(g, 'NO SCHOOL!!', 128, 20, 26, '#1d3a8a', F.hand); });
P.chart = done => cv(512, 384, (g, w, h) => {
  g.fillStyle = '#ffe9a8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e6533c'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); T(g, 'GAMES I BEAT', w / 2, 42, 40, '#2f63c4');
  SS.cartIds().forEach((id, i) => { const x = 62 + (i % 5) * 97, y = 108 + (i / 5 | 0) * 92, d = SS.games[id]; g.fillStyle = '#fff'; g.strokeStyle = '#c9a85a'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 31, 0, 7); g.fill(); g.stroke(); if (done(id)) star(g, x, y, 29); else T(g, String(i + 1), x, y, 26, '#d8c48c', F.hand); T(g, (d.short || d.title).slice(0, 13), x, y + 44, 14, '#5b4320', F.hand); });
});
const star = P.star = (g, x, y, r, c = '#ffc21e') => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .46 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = r * .1; g.strokeStyle = '#c4830a'; g.stroke(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(x - r * .22, y - r * .22, r * .14, 0, 7); g.fill(); };
P.starSticker = () => cv(96, 96, g => star(g, 48, 50, 42));

/* ------ spines, screens, bits ------ */
P.tapes = ['HOME ALIGNMENT 2', 'JURASSIC PROMPT', 'THE FIFTH TOKEN', 'MRS. LOSSFIRE', 'TERMINAL VELOCITY', 'BACK TO THE FEATURE', 'YOU HAVE GOT EMAIL', 'recital - DO NOT TAPE OVER', 'wrestling (taped over recital)', 'SATURDAY CARTOONS vol 3', 'THE MATRIX (MULTIPLICATION)', 'HONEY I SHRUNK THE MODEL', 'ALTMAN FOREVER', 'FREE WEIGHTS WILLY', 'GOOD WILL HUNTING FOR GPUS'];
P.vhs = () => { const segs = P.tapes.map((t, i) => ({ x: i * 512 / P.tapes.length, w: 512 / P.tapes.length - 2, h: 248 })); const c = cv(512, 256, (g, w, h) => { const cols = ['#1d1d22', '#e6533c', '#f1a21e', '#2f63c4', '#22897f', '#5b3a8c', '#f4f1ea', '#1d1d22', '#1d1d22', '#e0669b', '#0f3d1f', '#c7dfef']; P.tapes.forEach((t, i) => { const n = P.tapes.length, x = i * w / n, W = w / n - 2; g.fillStyle = cols[i % 12]; g.fillRect(x, 8, W, h - 8); g.save(); g.translate(x + W / 2, h / 2 + 4); g.rotate(-Math.PI / 2); if (i === 7 || i === 8) { g.fillStyle = '#f4f1ea'; g.fillRect(-104, -13, 208, 26); T(g, t, 0, 0, 18, '#224', F.hand); } else T(g, t, 0, 0, t.length > 25 ? 16 : 19, i === 6 || i === 11 ? '#223' : '#fff'); g.restore(); }); }); c.segs = segs; return c; };
P.books = (seed = 12) => { const segs = [], c = cv(512, 256, (g, w, h) => { const r = seeded(seed), names = ['CHOOSE YOUR OWN CONTEXT', 'GOOSEBUGS', 'GUINNESS BOOK OF TOKENS', 'ANIMORPHISMS', 'WHERE IS CLAWD?', 'THE BABY-SITTERS CLUSTER', 'ENCYCLOPEDIA A-E', 'ENCYCLOPEDIA F-L', 'ENCYCLOPEDIA M-R', 'SCARY PROMPTS TO TELL', 'SAM I AM (FUNDRAISING)', 'ONE MORE PAGE, BY DARIO']; let x = 0, i = seed % names.length; while (x < w - 20) { const W = Math.min(w - x, 34 + r() * 26), H = h * (.72 + r() * .26), enc = /ENCY/.test(names[i % names.length]); g.fillStyle = enc ? '#6b1f24' : ['#e6533c', '#f1a21e', '#2f63c4', '#22897f', '#e0669b', '#f4f1ea', '#5b3a8c'][i % 7]; g.fillRect(x, h - H, W, H); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + W - 3, h - H, 3, H); g.save(); g.translate(x + W / 2, h - H / 2); g.rotate(-Math.PI / 2); T(g, names[i % names.length], 0, 0, Math.min(20, H / names[i % names.length].length * 1.7), enc ? '#e8c766' : i % 7 === 5 ? '#223' : '#fff'); g.restore(); segs.push({ x, w: W, h: H }); x += W + 1; i++; } }); c.segs = segs; return c; };
P.pcScreen = on => cv(320, 240, (g, w, h) => { g.fillStyle = '#0a7f7f'; g.fillRect(0, 0, w, h); if (!on) { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const r = seeded(8); for (let i = 0; i < 60; i++) { g.fillStyle = '#fff'; const s = 1 + r() * 2; g.fillRect(r() * w, r() * h, s, s); } clawd(g, 160, 150, 5); T(g, 'Clawdows 95', 160, 186, 26, '#fff'); return; } });
P.keyboard = () => cv(256, 96, (g, w, h) => { g.fillStyle = '#d6cbb0'; g.fillRect(0, 0, w, h); for (let y = 0; y < 5; y++) for (let x = 0; x < 15; x++) { const sp = y === 4; if (sp && x > 4 && x < 10) continue; g.fillStyle = '#b3a88d'; g.fillRect(8 + x * 16, 8 + y * 16, 15, 15); g.fillStyle = (x + y) % 7 ? '#efe7d2' : '#c9bfa6'; g.fillRect(9 + x * 16, 8 + y * 16, 12, 12); } g.fillStyle = '#b3a88d'; g.fillRect(88, 72, 80, 15); g.fillStyle = '#efe7d2'; g.fillRect(89, 72, 77, 12); });
P.homework = () => cv(256, 330, (g, w, h) => { g.fillStyle = '#fdfdf6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a9cbe6'; for (let y = 50; y < h; y += 20) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.strokeStyle = '#e88'; g.beginPath(); g.moveTo(34, 0); g.lineTo(34, h); g.stroke(); T(g, 'My Summer by Clawd', 142, 36, 22, '#334', F.hand);['This summer I read the', 'whole internet. It was', 'long. My favorite part was', 'the fan pages. I also helped', 'my neighbor center a div.', 'We are still friends.'].forEach((t, i) => T(g, t, 40, 63 + i * 20, 18, '#334', F.hand, 'left')); T(g, 'A+', 206, 236, 56, '#d13d2e', F.hand); T(g, 'too long! cite sources', 134, 292, 22, '#d13d2e', F.hand); });
P.mag = () => cv(256, 330, (g, w, h) => { g.fillStyle = grad(g, 0, 0, w, h, '#ffd23e', '#ff7a2e'); g.fillRect(0, 0, w, h); T(g, 'CLAUDE', 128, 40, 60, '#e02d2d', F.fat, 'center', { stroke: '#fff', lw: 10 }); T(g, 'POWER', 128, 88, 50, '#2147b8', F.fat, 'center', { stroke: '#fff', lw: 10 }); clawd(g, 128, 236, 11, { hat: 'cap', pose: 'jump' }); T(g, 'SECRET CODES INSIDE!', 128, 270, 24, '#fff', F.fat, 'center', { stroke: '#e02d2d', lw: 6 }); T(g, '15 games. 0 page numbers.', 128, 304, 19, '#3a1a0a', F.hand); });
P.yearbook = () => cv(256, 330, (g, w, h) => { g.fillStyle = grad(g, 0, 0, w, h, '#1f3f7a', '#122548'); g.fillRect(0, 0, w, h); g.strokeStyle = '#e8c766'; g.lineWidth = 5; g.strokeRect(12, 12, w - 24, h - 24); T(g, 'FOUNDATION', 128, 62, 34, '#e8c766'); T(g, 'HIGH SCHOOL', 128, 98, 30, '#e8c766'); clawd(g, 128, 222, 8, { hat: 'cap', hatColor: '#e8c766' }); T(g, "YEARBOOK '9X", 128, 262, 28, '#fff'); T(g, 'go Gradients!', 128, 296, 22, '#fff', F.hand); });
P.pizza = () => cv(256, 256, (g, w, h) => { g.fillStyle = '#efe6d3'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d13d2e'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28); T(g, 'PIZZA CACHE', 128, 70, 38, '#d13d2e'); clawd(g, 128, 176, 7, { pose: 'cheer' }); T(g, '30 minutes or it is stale', 128, 212, 20, '#d13d2e', F.hand); });
P.shoebox = () => cv(256, 128, (g, w, h) => { g.fillStyle = '#c9803f'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4f1ea'; g.fillRect(30, 26, 196, 76); T(g, 'PRIVATE!!', 128, 48, 32, '#d13d2e', F.hand); T(g, 'not games. definitely socks', 128, 80, 18, '#334', F.hand); });
P.console = () => cv(256, 128, g => { T(g, 'SUPER SONNET', 128, 44, 32, '#5a5566'); T(g, '16', 220, 92, 40, '#D97757'); g.fillStyle = '#D97757'; g.fillRect(20, 74, 160, 5); T(g, 'ENTERTAINMENT SYSTEM', 100, 96, 14, '#5a5566', F.body); });
P.bootleg = (g, w, h) => { g.fillStyle = grad(g, 0, 0, w, h, '#ffef3a', '#ff3aa0', '#3ad0ff'); g.fillRect(0, 0, w, h); T(g, '9999999', w / 2, h * .26, h * .3, '#e0201c', F.fat, 'center', { stroke: '#fff', lw: 12 }); T(g, 'IN 1', w / 2, h * .54, h * .26, '#1c3fe0', F.fat, 'center', { stroke: '#fff', lw: 12 }); T(g, 'SUPER GOOD GAME CARD', w / 2, h * .76, h * .095, '#111'); T(g, 'TESTED FOR FUN  NO REPEAT*', w / 2, h * .88, h * .07, '#111', F.body); clawd(g, w * .13, h * .66, w / 90, { color: '#c98a3a', eyes: 'x' }); clawd(g, w * .87, h * .66, w / 90, { hat: 'cap', color: '#d9a357', hatColor: '#3a7be0' }); };
// cartridge sticker: the game's own art, with the publisher strip every label had
P.cartLabel = def => cv(256, 192, (g, w, h) => { g.save(); try { g.imageSmoothingEnabled = false; def.label(g, w, h); } catch (e) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#D97757'; g.fillRect(0, 0, w, h); T(g, def.title, w / 2, h / 2, 26, '#fff'); } g.restore(); });
})();
