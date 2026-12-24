/* SONNET THE HEDGEHOG - a very fast poem about going right.
   Ground is a per-pixel height curve with real slope physics; loops are circles you enter at the bottom and leave at the bottom. */
(() => {
const G = SS.G, C = SS.C, TAU = Math.PI * 2;
const INK = '#26121c';
const HAIKU = [['small', 'clay', 'feet', 'run', 'fast'], ['sev', 'en', 'teen', 'to', 'kens', 'of', 'thought'], ['the', 'cur', 'sor', 'still', 'blinks']];
const GLUE = [[], [0, 1, 3], [1]]; // syllables that join up: seven-teen, to-kens, cur-sor

/* ================================================================ paint helpers */
function ell(g, cx, cy, rx, ry, c) { g.fillStyle = c; for (let y = -Math.floor(ry); y <= ry; y++) { const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))) + .35); g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1); } }
function poly(g, p, c) { // hard-edged scanline fill, p = [x,y,x,y...]
  g.fillStyle = c; let y0 = 1e9, y1 = -1e9; for (let i = 1; i < p.length; i += 2) { y0 = Math.min(y0, p[i]); y1 = Math.max(y1, p[i]); }
  for (let y = Math.floor(y0); y <= y1; y++) {
    const xs = [], yy = y + .5; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, ay = p[i + 1], by = p[j + 1]; if ((ay <= yy) !== (by <= yy)) xs.push(p[i] + (yy - ay) / (by - ay) * (p[j] - p[i])); }
    xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.round(xs[i]), b = Math.round(xs[i + 1]); if (b > a) g.fillRect(a, y, b - a, 1); }
  }
}
function outline(src, col = INK) { const s = G.tint(src, col), [c, g] = G.canvas(src.width, src.height); for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.drawImage(s, x, y); g.drawImage(src, 0, 0); return c; }
function art(w, h, fn, col) { const [c, g] = G.canvas(w, h); fn(g); return col === null ? c : outline(c, col); }
const R = G.rect;
/* chunky chrome logo lettering */
function logo(str, scale, cols, edge = '#fff', dark = '#1a1040') {
  const w = str.length * 6 * scale + 10, h = 8 * scale + 10, [a, ag] = G.canvas(w, h); G.text(ag, str, 5, 5, { scale, color: '#fff' });
  const [f, fg] = G.canvas(w, h); fg.drawImage(a, 0, 0); fg.globalCompositeOperation = 'source-atop'; cols.forEach((c, i) => R(fg, 0, 5 + i * 7 * scale / cols.length, w, 7 * scale / cols.length + 1, c));
  const [o, og] = G.canvas(w, h), D = G.tint(a, dark), E = G.tint(a, edge);
  for (let x = -4; x <= 4; x++) for (let y = -4; y <= 5; y++) if (x * x + y * y < 22) og.drawImage(D, x, y);
  for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) og.drawImage(E, x, y);
  og.drawImage(f, 0, 0); return o;
}

/* ================================================================ the star: Clawd in a quill wig and red trainers.
   44x44 cell, feet at (22,38), facing right. */
function heroSprite(pose, f, gold) {
  const B = gold ? '#ffb24a' : C.clay, BH = gold ? '#ffe08a' : C.clayLight, BL = gold ? '#d8792a' : C.clayDark;
  const Q = gold ? '#ffd83a' : '#5746d6', QH = gold ? '#fff6b0' : '#9488ff', QL = gold ? '#d99a1c' : '#352a97';
  return art(44, 44, g => {
    const shoe = (x, y, r = 0) => { R(g, x, y - 5, 2, 2, B); R(g, x, y - 3, 3, 1, '#fff'); R(g, x - 1, y - 2, 5, 2, '#e4302c'); R(g, x + 1, y - 2, 1, 1, '#ff9a8a'); R(g, x - 1, y, 6 - r, 1, '#fff'); };
    if (pose === 'ball') { // spinning quills
      const a = f * TAU / 8; ell(g, 22, 27, 11, 11, Q); ell(g, 22, 27, 9, 9, QL);
      for (let i = 0; i < 6; i++) { const b = a + i * TAU / 6, x = 22 + Math.cos(b) * 8, y = 27 + Math.sin(b) * 8; poly(g, [22 + Math.cos(b - .6) * 4, 27 + Math.sin(b - .6) * 4, x + Math.cos(b) * 5, y + Math.sin(b) * 5, 22 + Math.cos(b + .7) * 9, 27 + Math.sin(b + .7) * 9], i % 2 ? QH : Q); }
      const cx = 22 + Math.cos(a) * 3, cy = 27 + Math.sin(a) * 3; ell(g, cx, cy, 5, 5, B); ell(g, cx - 1, cy - 1, 2, 2, BH);
      const rx = 22 + Math.cos(a + 2.4) * 8, ry = 27 + Math.sin(a + 2.4) * 8; ell(g, rx, ry, 3, 2, '#e4302c'); R(g, rx, ry, 2, 1, '#fff'); return;
    }
    let dx = 0, dy = 0, h = 14, arms = 27, eye = 'open', ex = 0; const legs = [0, 0, 0, 0], lx = [12, 18, 24, 30];
    if (pose === 'walk') { const c = [0, 1, 2, 3, 2, 1]; lx.forEach((_, i) => { const k = (f + i * 3) % 6, s = Math.sin(k / 6 * TAU); lx[i] += Math.round(s * 3); legs[i] = Math.max(0, Math.round(Math.cos(k / 6 * TAU) * 3)); }); dy = c[f % 6] > 1 ? -1 : 0; dx = 1; }
    if (pose === 'run') { dx = 3; dy = (f & 1) ? 0 : 1; arms = 28; }
    if (pose === 'skid') { dx = -3; dy = 1; arms = 16; eye = 'big'; lx[0] = 16; lx[1] = 22; lx[2] = 29; lx[3] = 35; }
    if (pose === 'duck') { dy = 6; h = 10; arms = 28; eye = 'shut'; }
    if (pose === 'up') eye = 'up';
    if (pose === 'spring') { dy = -3; arms = f & 1 ? 14 : 16; lx[0] = 14; lx[1] = 19; lx[2] = 23; lx[3] = 28; legs[1] = legs[2] = -2; eye = 'happy'; }
    if (pose === 'hurt') { dy = -3; arms = 17; eye = 'x'; lx[0] = 9; lx[3] = 34; legs[0] = 3; legs[3] = 3; }
    if (pose === 'tap') { eye = 'glare'; arms = 26; if (f & 1) legs[3] = 3; }
    if (pose === 'sleep') { dy = 5; h = 11; arms = 30; eye = 'shut'; if (f & 1) { dy = 6; h = 10; } }
    if (pose === 'cheer') { arms = f & 1 ? 13 : 16; eye = 'happy'; dy = f & 1 ? -2 : 0; if (f & 1) legs[0] = legs[1] = legs[2] = legs[3] = 2; }
    const X = 12 + dx, Y = 18 + dy, W = 20;
    // quills behind
    const sway = pose === 'run' ? [2, 0, -2, -1][f % 4] : pose === 'hurt' || pose === 'spring' ? -3 : (f & 1 && pose === 'walk') ? 1 : 0;
    const spike = (ax, ay, tx, ty, bx, by) => { poly(g, [ax, ay, tx, ty, bx, by], Q); poly(g, [(ax * 2 + bx) / 3, (ay * 2 + by) / 3, tx, ty, bx, by], QL); G.line(g, ax, ay, (ax + tx * 3) / 4, (ay + ty * 3) / 4, QH); };
    const long = pose === 'run' ? 3 : 0;
    spike(X + 2, Y + 6, X - 11 - long, Y + 11 + sway, X + 3, Y + h);
    spike(X + 1, Y, X - 13 - long, Y + 2 + sway, X + 2, Y + 8);
    spike(X + 14, Y - 5, X - 9 - long, Y - 9 + sway, X + 1, Y + 3);
    // back arm, legs
    R(g, X - 3, arms, 4, 3, BL);
    if (pose === 'run') { // the wheel of feet
      for (const cx of [15, 29]) { const a = f * TAU / 4; ell(g, cx + 1, 34, 7, 4, '#a51f22'); ell(g, cx + 1, 34, 5, 2, '#e4302c'); for (let i = 0; i < 3; i++) { const b = a + i * TAU / 3; R(g, cx + Math.cos(b) * 5, 33 + Math.sin(b) * 3, 3, 1, '#fff'); } }
    } else if (pose !== 'sleep') lx.forEach((x, i) => shoe(x, 37 - legs[i]));
    else { shoe(13, 37); shoe(28, 37); }
    // body
    R(g, X, Y, W, h, B); R(g, X, Y, W, 1, BH); R(g, X + W - 2, Y + 1, 1, h - 3, BH); R(g, X, Y + h - 2, W, 2, BL); R(g, X, Y + 2, 2, h - 3, BL);
    // wig fringe over the forehead
    poly(g, [X - 1, Y + 6, X + 1, Y - 2, X + 7, Y - 6, X + 14, Y - 6, X + 19, Y - 1, X + 20, Y + 2, X + 14, Y + 1, X + 11, Y + 4, X + 7, Y + 1, X + 4, Y + 6], Q);
    G.line(g, X + 3, Y - 3, X + 7, Y - 5, QH); G.line(g, X + 8, Y - 5, X + 13, Y - 5, QH); G.line(g, X + 14, Y - 4, X + 17, Y - 2, QH);
    // front arm
    R(g, X + W, arms, 4, 3, B); R(g, X + W, arms, 4, 1, BH);
    if (pose === 'tap') { R(g, X + 7, arms, 9, 3, BL); R(g, X + 8, arms, 7, 1, BH); }
    // two square eyes
    const e = '#1b1210', ey = Y + 5, a = X + 8 + ex, b = X + 15 + ex;
    if (eye === 'open') { R(g, a, ey, 2, 4, e); R(g, b, ey, 2, 4, e); }
    if (eye === 'big') { R(g, a, ey - 1, 3, 5, e); R(g, b, ey - 1, 3, 5, e); R(g, a + 1, ey, 1, 1, '#fff'); R(g, b + 1, ey, 1, 1, '#fff'); }
    if (eye === 'up') { R(g, a, ey - 2, 2, 4, e); R(g, b, ey - 2, 2, 4, e); }
    if (eye === 'shut') { R(g, a - 1, ey + 2, 4, 1, e); R(g, b - 1, ey + 2, 4, 1, e); }
    if (eye === 'happy') for (const x of [a, b]) { R(g, x - 1, ey + 1, 1, 2, e); R(g, x, ey, 2, 1, e); R(g, x + 2, ey + 1, 1, 2, e); }
    if (eye === 'x') for (const x of [a, b]) { for (let i = 0; i < 4; i++) { R(g, x - 1 + i, ey + i, 1, 1, e); R(g, x + 2 - i, ey + i, 1, 1, e); } }
    if (eye === 'glare') { R(g, a, ey + 1, 2, 3, e); R(g, b, ey + 1, 2, 3, e); R(g, a - 1, ey, 4, 1, e); R(g, b - 1, ey, 4, 1, e); }
  });
}

/* ================================================================ everything else that moves */
const FUNC_COLS = ['#7ee0ff', '#ffd45a', '#ff9ac8', '#a8f07a', '#c9a8ff'];
function makeArt() {
  const A = { hero: {}, gold: {} };
  for (const [p, n] of [['walk', 6], ['run', 4], ['ball', 8], ['stand', 1], ['skid', 1], ['duck', 1], ['up', 1], ['spring', 2], ['hurt', 1], ['tap', 2], ['sleep', 2], ['cheer', 2]])
    for (const k of ['hero', 'gold']) A[k][p] = Array.from({ length: n }, (_, i) => heroSprite(p, i, k === 'gold'));
  // tokens: gold coins with a burst cut in the middle
  A.token = [7, 5, 2, 5].map((w, i) => art(18, 18, g => {
    ell(g, 9, 9, w, 7, '#ffc21e'); if (w > 2) { ell(g, 9, 9, w - 1, 6, '#fff0a0'); ell(g, 9, 9, w - 1.6, 5, '#f7a80c'); const k = w === 7 ? 1 : .6; for (let a = 0; a < 8; a++) G.line(g, 9, 9, 9 + Math.cos(a * TAU / 8) * 3.4 * k, 9 + Math.sin(a * TAU / 8) * 3.4, '#a94f20'); R(g, 9 - w * .5, 4, 1, 2, '#fff'); } else R(g, 8, 4, 1, 9, '#fff0a0');
  }, '#7a3a08'));
  A.glint = [0, 1, 2, 3].map(i => art(13, 13, g => { const r = [2, 5, 4, 1][i]; R(g, 6 - r, 6, r * 2 + 1, 1, '#fff'); R(g, 6, 6 - r, 1, r * 2 + 1, '#fff'); R(g, 5, 5, 3, 3, '#ffe98a'); }, null));
  // a freed function: a tiny pair of braces on legs
  A.func = FUNC_COLS.map(c => [0, 1].map(f => art(18, 16, g => { R(g, 3, 3, 12, 8, c); R(g, 3, 3, 12, 1, '#fff'); R(g, 3, 10, 12, 1, G.shade(c, -.3)); R(g, 6, 5, 1, 3, INK); R(g, 11, 5, 1, 3, INK); R(g, f ? 4 : 6, 11, 2, f ? 2 : 3, G.shade(c, -.3)); R(g, f ? 12 : 10, 11, 2, f ? 2 : 3, G.shade(c, -.3)); R(g, 2, 1, 2, 2, c); R(g, 14, 1, 2, 2, c); })));
  // Rolybug: ladybird on a unicycle
  A.roly = [0, 1].map(f => art(38, 32, g => {
    ell(g, 20, 14, 12, 10, '#d92f2a'); ell(g, 18, 11, 8, 5, '#ff6a55'); g.clearRect(6, 19, 30, 13); R(g, 9, 18, 23, 2, '#7a1420');
    ell(g, 22, 10, 2, 2, INK); ell(g, 15, 14, 2, 2, INK); ell(g, 27, 15, 2, 2, INK); G.line(g, 20, 4, 21, 18, '#7a1420');
    ell(g, 7, 14, 5, 6, '#3a6fe0'); ell(g, 6, 12, 3, 3, '#7fb0ff'); R(g, 3, 13, 3, 3, '#fff'); R(g, 3, 14, 2, 2, INK); G.line(g, 6, 8, 3, 3, '#d8d8e8'); R(g, 2, 2, 2, 2, C.gold);
    ell(g, 20, 24, 5, 5, '#55586a'); ell(g, 20, 24, 3, 3, '#c9cce0'); R(g, f ? 18 : 20, f ? 24 : 22, f ? 5 : 1, f ? 1 : 5, '#55586a'); R(g, 31, 14, 4, 3, '#8b8f9f'); R(g, 34 + f, 13, 2, 2, '#ffb030');
  }));
  // Buzzword: a wasp that only speaks in jargon
  A.buzz = [0, 1].map(f => art(44, 34, g => {
    poly(g, f ? [20, 12, 12, 1, 30, 1, 27, 12] : [20, 12, 8, 5, 26, 5, 27, 12], '#d8f4ff'); R(g, 18, f ? 3 : 6, 7, 1, '#fff');
    ell(g, 24, 16, 11, 6, '#ffc928'); ell(g, 22, 13, 8, 2, '#fff08a'); for (const x of [20, 25, 30]) R(g, x, 11, 2, 11, '#4a3410'); poly(g, [34, 14, 42, 18, 34, 20], '#c9cce0');
    ell(g, 11, 15, 6, 6, '#3fa65a'); ell(g, 10, 13, 4, 3, '#86dd8c'); R(g, 6, 13, 4, 4, '#fff'); R(g, 6, 14, 2, 3, INK); R(g, 16, 22, 4, 5, '#8b8f9f'); R(g, 14, 26, 6, 3, '#55586a');
  }));
  // Stack-overfish
  A.fish = [0, 1].map(f => art(26, 32, g => { ell(g, 13, 13, 8, 11, '#e4483a'); ell(g, 10, 12, 4, 8, '#ff8a6a'); R(g, 7, 2, 12, f ? 6 : 2, INK); if (f) { for (let i = 0; i < 4; i++) { R(g, 8 + i * 3, 2, 2, 2, '#fff'); R(g, 8 + i * 3, 6, 2, 2, '#fff'); } } R(g, 15, 10, 4, 4, '#fff'); R(g, 16, 10, 2, 3, INK); poly(g, [13, 20, 4, 30, 22, 30], '#ffc928'); poly(g, [20, 12, 25, 16, 20, 19], '#ffc928'); G.line(g, 13, 24, 13, 29, '#c07a10'); }));
  // Regex: nobody knows how it works
  A.regex = art(30, 26, g => { ell(g, 15, 13, 11, 9, '#8b4ad0'); ell(g, 13, 9, 7, 3, '#c79aff'); R(g, 5, 12, 21, 7, '#241038'); G.text(g, '/.*/', 8, 13, { small: true, color: '#7dffb0' }); R(g, 9, 21, 3, 3, '#5a2a90'); R(g, 18, 21, 3, 3, '#5a2a90'); R(g, 14, 1, 2, 4, '#c9cce0'); R(g, 13, 1, 4, 2, '#ff5a7a'); });
  A.aster = [0, 1].map(f => art(15, 15, g => { for (let i = 0; i < 4; i++) { const a = i * TAU / 8 + f * .4; G.line(g, 7 - Math.cos(a) * 5, 7 - Math.sin(a) * 5, 7 + Math.cos(a) * 5, 7 + Math.sin(a) * 5, '#e8ecff', 1); } ell(g, 7, 7, 3, 3, '#aab0d0'); R(g, 6, 5, 2, 1, '#fff'); }));
  // Race condition: two-wheeled hopping cricket
  A.hop = [0, 1].map(f => art(34, 32, g => { const y = f ? 0 : 5; ell(g, 17, 11 + y, 10, 7, '#28a89a'); ell(g, 14, 8 + y, 6, 3, '#8af0dc'); R(g, 6, 9 + y, 5, 4, '#fff'); R(g, 6, 10 + y, 2, 3, INK); G.line(g, 9, 5 + y, 5, 1 + y, '#e8ecff'); G.line(g, 13, 4 + y, 11, y, '#e8ecff'); R(g, 14, 6 + y, 9, 7, '#fff'); G.text(g, f ? 'A' : 'B', 17, 7 + y, { small: true, color: '#d92f2a' }); if (f) { G.line(g, 24, 14, 29, 20, '#c9cce0', 2); G.line(g, 29, 20, 21, 28, '#c9cce0', 2); G.line(g, 12, 16, 9, 26, '#c9cce0', 2); } else { G.line(g, 24, 18, 30, 12, '#c9cce0', 2); G.line(g, 30, 13, 26, 28, '#c9cce0', 2); G.line(g, 12, 20, 9, 27, '#c9cce0', 2); } R(g, 6, 28, 7, 2, '#ffb030'); R(g, 20, 28, 9, 2, '#ffb030'); }));
  // monitors
  A.monitor = { };
  const icon = {
    token: g => g.drawImage(A.token[0], 3, 1), shoes: g => { R(g, 6, 9, 8, 4, '#e4302c'); R(g, 6, 13, 12, 3, '#fff'); R(g, 6, 9, 3, 1, '#fff'); R(g, 13, 11, 5, 2, '#e4302c'); }, shield: g => { ell(g, 12, 10, 7, 7, '#4a9bff'); ell(g, 12, 10, 5, 5, '#bfe4ff'); ell(g, 12, 10, 3, 3, '#4a9bff'); },
    star: g => { poly(g, [12, 2, 14, 8, 20, 8, 15, 12, 17, 18, 12, 14, 7, 18, 9, 12, 4, 8, 10, 8], '#ffe34a'); }, life: g => { R(g, 6, 5, 12, 10, C.clay); R(g, 6, 3, 12, 3, '#5746d6'); R(g, 3, 4, 3, 3, '#5746d6'); R(g, 9, 8, 2, 3, INK); R(g, 14, 8, 2, 3, INK); }, dud: g => { G.text(g, '404', 7, 8, { small: true, color: '#ff6a6a' }); }, static: g => { for (let i = 0; i < 60; i++) R(g, 3 + (i * 37) % 18, 2 + (i * 53) % 16, 2, 1, i & 1 ? '#fff' : '#6a7090'); }
  };
  for (const k in icon) A.monitor[k] = art(32, 34, g => { R(g, 2, 3, 28, 24, '#9aa0b8'); R(g, 2, 3, 28, 2, '#dfe4f4'); R(g, 28, 5, 2, 22, '#6a7090'); R(g, 5, 6, 22, 18, '#141830'); const [c, cg] = G.canvas(24, 20); icon[k](cg); g.drawImage(c, 4, 5); R(g, 5, 6, 22, 1, '#2f3868'); R(g, 7, 27, 18, 2, '#6a7090'); R(g, 4, 29, 24, 4, '#9aa0b8'); R(g, 4, 29, 24, 1, '#dfe4f4'); });
  A.broken = art(32, 14, g => { poly(g, [4, 12, 5, 3, 9, 7, 13, 1, 17, 8, 22, 3, 27, 12], '#6a7090'); R(g, 4, 9, 24, 4, '#9aa0b8'); R(g, 4, 9, 24, 1, '#dfe4f4'); });
  // springs
  const spr = c => [0, 1].map(f => art(30, 34, g => { const y = f ? 4 : 22; for (let i = 0; i < (f ? 6 : 2); i++) { R(g, 8, y + 5 + i * 4, 14, 2, i & 1 ? '#c9cce0' : '#8b8f9f'); } R(g, 4, 30, 22, 3, '#6a7090'); R(g, 4, 30, 22, 1, '#c9cce0'); R(g, 2, y, 26, 5, c); R(g, 2, y, 26, 1, G.shade(c, .5)); R(g, 2, y + 4, 26, 1, G.shade(c, -.35)); }));
  A.spring = { y: spr('#ffc928'), r: spr('#e4302c') };
  // lamp post / checkpoint
  A.lamp = [0, 1].map(f => art(20, 58, g => { R(g, 8, 14, 4, 42, '#7a86c8'); R(g, 8, 14, 1, 42, '#d8def8'); R(g, 5, 53, 10, 4, '#4a5190'); R(g, 7, 24, 6, 2, '#4a5190'); if (!f) { ell(g, 10, 8, 6, 6, '#3f63e0'); ell(g, 8, 6, 2, 2, '#bfd4ff'); } }));
  A.lampHead = art(18, 18, g => { ell(g, 9, 9, 6, 6, '#e4302c'); ell(g, 7, 7, 2, 2, '#ffd0c0'); for (let i = 0; i < 8; i++) G.line(g, 9, 9, 9 + Math.cos(i * TAU / 8) * 4, 9 + Math.sin(i * TAU / 8) * 4, '#ffe98a'); });
  // Dr. Deprecated: a beige tower-PC-headed scientist with a magnificent moustache
  A.doc = [0, 1, 2].map(m => art(46, 40, g => { // 0 smug 1 shouting 2 ouch
    R(g, 10, 4, 26, 21, '#d9ccaa'); R(g, 10, 4, 26, 2, '#f6eed4'); R(g, 33, 6, 3, 19, '#a89a78'); R(g, 13, 8, 19, 13, '#16302a'); R(g, 13, 8, 19, 1, '#0c1a18');
    if (m === 2) { for (const x of [16, 25]) for (let i = 0; i < 4; i++) { R(g, x + i, 10 + i, 1, 1, '#ff8a6a'); R(g, x + 3 - i, 10 + i, 1, 1, '#ff8a6a'); } } else { R(g, 16, 11, 4, 4, '#7dffb0'); R(g, 25, 11, 4, 4, '#7dffb0'); R(g, 17, 12 + (m & 1), 2, 2, '#0c1a18'); R(g, 26, 12 + (m & 1), 2, 2, '#0c1a18'); G.line(g, 14, 8, 20, 10, '#7dffb0'); G.line(g, 25, 10, 31, 8, '#7dffb0'); }
    if (m) R(g, 19, 21, 8, 4, '#4a1420');
    poly(g, [22, 16, 13, 17, 4, 24, 3, 20, 1, 26, 12, 25, 22, 21], '#8a8f9f'); poly(g, [23, 16, 32, 17, 41, 24, 42, 20, 44, 26, 33, 25, 23, 21], '#8a8f9f'); G.line(g, 13, 17, 21, 16, '#d8def8'); G.line(g, 24, 16, 32, 17, '#d8def8');
    R(g, 21, 0, 3, 4, '#8a8f9f'); R(g, 20, 0, 5, 2, '#e4302c'); R(g, 11, 26, 24, 12, '#f4f4fa'); R(g, 21, 26, 4, 12, '#c9cce0'); R(g, 22, 27, 2, 8, '#e4302c'); R(g, 13, 30, 6, 4, '#ffe98a');
  }));
  A.pod = [0, 1].map(f => art(88, 46, g => { ell(g, 44, 14, 36, 18, '#59616f'); g.clearRect(0, 0, 88, 13); ell(g, 44, 16, 34, 13, '#59616f'); R(g, 6, 12, 76, 5, '#c9cce0'); R(g, 6, 12, 76, 1, '#fff'); R(g, 6, 16, 76, 1, '#4a5190'); ell(g, 30, 24, 12, 4, '#7d8696'); for (let i = 0; i < 6; i++) R(g, 12 + i * 12, 19, 7, 3, i & 1 ? '#ffc928' : '#26121c'); G.text(g, 'V0.1', 37, 24, { small: true, color: '#ffc928' }); for (const x of [22, 58]) { R(g, x, 29, 9, 4, '#33394a'); poly(g, [x, 33, x + 9, 33, x + 5 + f, f ? 43 : 39], '#ffb030'); poly(g, [x + 2, 33, x + 7, 33, x + 4, 37], '#fff0a0'); } }));
  A.ball = art(38, 38, g => { ell(g, 19, 19, 16, 16, '#3a3f55'); ell(g, 17, 16, 12, 12, '#565d7c'); ell(g, 13, 11, 5, 4, '#a9b2d8'); G.text(g, 'LEGACY', 8, 18, { small: true, color: '#ffc928', shadow: '#26121c' }); });
  A.pop = art(34, 24, g => { R(g, 1, 1, 32, 22, '#c9cce0'); R(g, 2, 2, 30, 6, '#2a4fc8'); R(g, 26, 3, 5, 4, '#e4302c'); G.text(g, 'x', 27, 1, { small: false, color: '#fff' }); poly(g, [8, 10, 13, 20, 3, 20], '#ffc928'); R(g, 7, 13, 2, 4, INK); R(g, 7, 18, 2, 1, INK); R(g, 16, 11, 13, 1, '#4a5190'); R(g, 16, 14, 11, 1, '#4a5190'); R(g, 18, 17, 9, 4, '#8b8f9f'); });
  A.capsule = [0, 1].map(o => art(64, 60, g => { R(g, 8, 44, 48, 13, '#7d8696'); R(g, 8, 44, 48, 2, '#dfe4f4'); R(g, 4, 55, 56, 4, '#4a5190'); if (!o) { ell(g, 32, 31, 24, 19, '#8fa4d8'); g.clearRect(0, 44, 64, 1); ell(g, 32, 31, 24, 19, '#8fa4d8'); R(g, 8, 44, 48, 13, '#7d8696'); R(g, 8, 44, 48, 2, '#dfe4f4'); ell(g, 24, 22, 6, 6, '#dce8ff'); for (const [x, c] of [[17, 0], [27, 1], [37, 2]]) g.drawImage(A.func[c][0], x - 4, 28); for (let x = 14; x < 52; x += 9) R(g, x, 18, 2, 27, '#4a5190'); } else { poly(g, [8, 44, 4, 30, 12, 36, 14, 44], '#8fa4d8'); poly(g, [56, 44, 60, 30, 52, 36, 50, 44], '#8fa4d8'); } R(g, 24, o ? 9 : 5, 16, 6, '#e4302c'); R(g, 24, o ? 9 : 5, 16, 2, '#ff8a7a'); R(g, 28, 11, 8, 4, '#c9cce0'); if (o) g.clearRect(20, 4, 24, 14); G.text(g, 'PRIVATE:', 17, 49, { small: true, color: '#fff' }); }));
  A.boom = [0, 1, 2, 3, 4].map(i => art(38, 38, g => { const r = [6, 12, 16, 15, 12][i]; if (i < 3) { ell(g, 19, 19, r, r, '#ff9a2a'); ell(g, 19, 19, r * .7, r * .7, '#ffe98a'); ell(g, 19, 19, r * .35, r * .35, '#fff'); } for (let k = 0; k < 7; k++) { const a = k * TAU / 7 + i * .3, d = r * .85; ell(g, 19 + Math.cos(a) * d, 19 + Math.sin(a) * d, i < 3 ? 4 : 5 - i, i < 3 ? 4 : 5 - i, i < 2 ? '#ffc928' : '#c9ccd8'); } }, i => i));
  A.sign = {}; // end post faces
  A.sign.doc = art(50, 40, g => { R(g, 1, 1, 48, 38, '#c9cce0'); R(g, 4, 4, 42, 32, '#8fa4d8'); g.drawImage(A.doc[0], 2, 4); R(g, 1, 1, 48, 1, '#fff'); });
  A.sign.clawd = art(50, 40, g => { R(g, 1, 1, 48, 38, '#ffc928'); R(g, 4, 4, 42, 32, '#7ee0ff'); g.drawImage(A.hero.cheer[0], 5, -1); R(g, 4, 34, 42, 2, '#3fae3a'); R(g, 1, 1, 48, 1, '#fff'); });
  A.life = art(20, 16, g => { R(g, 4, 5, 12, 8, C.clay); poly(g, [4, 9, 1, 4, 6, 2, 13, 2, 16, 5, 16, 7, 4, 8], '#5746d6'); R(g, 8, 8, 1, 3, INK); R(g, 12, 8, 1, 3, INK); R(g, 5, 13, 3, 1, '#e4302c'); R(g, 11, 13, 3, 1, '#e4302c'); });
  A.log = art(14, 10, g => { ell(g, 6, 5, 5, 3.4, '#b0673a'); R(g, 3, 3, 7, 1, '#e8a46a'); R(g, 4, 6, 6, 1, '#7a3f20'); });
  A.bumper = [0, 1].map(f => art(40, 40, g => { const r = f ? 17 : 15; ell(g, 20, 20, r, r, '#ff4f9a'); ell(g, 20, 20, r - 2, r - 2, '#fff'); ell(g, 20, 20, r - 5, r - 5, f ? '#ffe34a' : '#3f63e0'); G.spark(g, 20, 20, r - 6, f ? '#e4302c' : '#ffe34a'); }));
  A.flower = [0, 1].map(f => art(24, 38, g => { R(g, 11, 14, 2, 23, '#2c8a2e'); ell(g, 7, 30, 4, 2, '#4fc23a'); ell(g, 17, 27, 4, 2, '#4fc23a'); for (let i = 0; i < 8; i++) { const a = (i + f * .5) * TAU / 8; ell(g, 12 + Math.cos(a) * 7, 10 + Math.sin(a) * 7, 2.4, 2.4, i & 1 ? '#ffd83a' : '#fff'); } ell(g, 12, 10, 4, 4, '#a94f35'); R(g, 10, 9, 1, 2, INK); R(g, 14, 9, 1, 2, INK); }));
  return A;
}

/* ================================================================ the ground */
class Path { // height curve: ys[i] is the ground at x0+i, NaN is thin air
  constructor(x0, ys, kind) { this.x0 = x0; this.n = ys.length; this.ys = Float32Array.from(ys); this.kind = kind; this.an = new Float32Array(this.n); for (let i = 0; i < this.n; i++) { let a = Math.max(0, i - 4), b = Math.min(this.n - 1, i + 4); while (a < i && isNaN(this.ys[a])) a++; while (b > i && isNaN(this.ys[b])) b--; const d = b > a ? (this.ys[b] - this.ys[a]) / (b - a) : 0; this.an[i] = d === d ? Math.atan(d) : 0; } }
  y(x) { const i = x - this.x0, k = Math.floor(i); if (k < 0 || k >= this.n) return NaN; const a = this.ys[k], b = k + 1 < this.n ? this.ys[k + 1] : a; return b === b ? a + (b - a) * (i - k) : a; }
  ang(x) { const k = Math.floor(x - this.x0); return k < 0 || k >= this.n ? 0 : this.an[k]; }
}
class Bridge { constructor(x, w, y) { Object.assign(this, { x0: x, n: w, w, by: y, sag: 0, at: .5, kind: 'bridge' }); } y(x) { const u = (x - this.x0) / this.w; if (u < 0 || u > 1) return NaN; const t = u < this.at ? u / this.at : (1 - u) / (1 - this.at); return this.by + this.sag * Math.sin(G.clamp(t, 0, 1) * Math.PI / 2); } ang() { return 0; } }
class Mover { constructor(o) { Object.assign(this, { kind: 'mover', dx: 0, dy: 0, t: 0 }, o); this.x0 = this.bx - this.w / 2; this.yy = this.by; this.n = this.w; } y(x) { return x < this.x0 || x > this.x0 + this.w ? NaN : this.yy; } ang() { return 0; } step() { this.t++; const s = Math.sin(this.t / this.per * TAU + (this.ph || 0)), nx = this.bx - this.w / 2 + (this.ax || 0) * s, ny = this.by + (this.ay || 0) * s; this.dx = nx - this.x0; this.dy = ny - this.yy; this.x0 = nx; this.yy = ny; } }

/* turtle that lays track left to right */
class Track {
  constructor(y, zone) { this.ys = []; this.cy = y; this.zone = zone; this.ents = []; this.isles = []; this.loops = []; this.bridges = []; this.movers = []; this.tubes = []; this.deco = []; this.goal = 0; }
  get x() { return this.ys.length; }
  flat(n) { for (let i = 0; i < n; i++) this.ys.push(this.cy); return this; }
  to(n, dy) { const y = this.cy; for (let i = 1; i <= n; i++) this.ys.push(y + dy * (1 - Math.cos(Math.PI * i / n)) / 2); this.cy = y + dy; return this; }
  line(n, dy) { const y = this.cy, k = Math.min(24, n / 3); for (let i = 1; i <= n; i++) { const e = i < k ? i * i / (2 * k) : i > n - k ? n - k - (n - i) ** 2 / (2 * k) : i - k / 2; this.ys.push(y + dy * e / (n - k)); } this.cy = y + dy; return this; }
  ramp(n, dy) { const y = this.cy; for (let i = 1; i <= n; i++) this.ys.push(y + dy * (i / n) ** 2); this.cy = y + dy; return this; } // take-off curve: ends steep
  bowl(n, d) { const y = this.cy; for (let i = 1; i <= n; i++) this.ys.push(y + d * Math.sin(Math.PI * i / n) ** 1.3); return this; }
  waves(n, amp, k) { const y = this.cy; for (let i = 1; i <= n; i++) this.ys.push(y - amp * (1 - Math.cos(TAU * k * i / n)) / 2); return this; }
  pit(n, dy = 0) { for (let i = 0; i < n; i++) this.ys.push(NaN); this.cy += dy; return this; }
  step(dy) { this.cy += dy; return this; }
  loop(r = 54) { this.flat(r + 34); this.loops.push({ x: this.x, y: this.cy, r }); return this.flat(r + 34); }
  bridge(w) { this.bridges.push(new Bridge(this.x, w, this.cy)); return this.pit(w); }
  e(type, dx, up = 0, o = {}) { this.ents.push({ type, x: this.x + dx, up, follow: true, ...o }); return this; } // follows the ground
  a(type, dx, up = 0, o = {}) { this.ents.push({ type, x: this.x + dx, y: this.cy - up, ...o }); return this; } // fixed in the air
  tok(dx, n, up = 14, gap = 20) { for (let i = 0; i < n; i++) this.e('token', dx + i * gap, up); return this; }
  arc(dx, w, h, n, base = 16) { for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : .5; this.a('token', dx + u * w, base + h * Math.sin(Math.PI * u)); } return this; }
  isle(dx, w, up, bend = 0) { const ys = []; for (let i = 0; i <= w; i++) ys.push(this.cy - up + bend * Math.sin(Math.PI * i / w)); this.isles.push(new Path(this.x + dx, ys, 'isle')); return this; }
  mover(dx, up, o) { this.movers.push(new Mover({ bx: this.x + dx, by: this.cy - up, w: 44, per: 220, ...o })); return this; }
  d(type, dx, o = {}) { this.deco.push({ type, x: this.x + dx, ...o }); return this; }
  finish(name, sub) {
    const main = new Path(0, this.ys, 'main'); let deep = 0; for (const y of this.ys) if (y > deep) deep = y;
    for (const e of this.ents) if (e.follow) { let y = main.y(e.x); if (isNaN(y)) y = this.cy; e.y = y - e.up; e.gy = y; }
    return { zone: this.zone, name, sub, main, W: this.ys.length, H: Math.round(deep + 90), ents: this.ents, isles: this.isles, loops: this.loops, bridges: this.bridges, movers: this.movers, tubes: this.tubes, deco: this.deco };
  }
}

/* ================================================================ the acts */
function buildAct(n, btn) {
  if (n === 0) {
    const t = new Track(360, 0); // IAMBIC HILLS, line one
    t.d('sign', 118, { s: 'HOLD RIGHT.\nTHAT IS THE GAME.' }).d('palm', 40).d('bush', 200).d('palm', 262).tok(190, 4).flat(300);
    t.d('sign', 40, { s: btn('b') + ' = JUMP\nBUGS HATE IT' }).e('roly', 262).d('bush', 150).flat(300);
    t.tok(30, 6, 14, 28).d('palm', 100).to(130, -34).to(170, 54).e('flower', 20).flat(40);
    t.isle(20, 110, 66).arc(40, 70, 0, 4, 82).e('monitor', 160, 0, { item: 'token' }).d('totem', 10).e('syl', 74, 104, { fixedUp: 1 }).flat(230);
    t.d('sign', 26, { s: 'DOWN + ' + btn('b') + '\nTHEN LET GO: ZOOM' }).flat(110).tok(0, 8, 14, 26).line(230, 110).flat(30);
    t.d('sign', 12, { s: 'LOOP AHEAD\nWHILE(TRUE){}' }).loop(52).e('flower', 6).flat(60);
    t.d('palm', 40).e('roly', 120).d('bush', 60).to(150, -30).tok(-60, 3).flat(50);
    t.arc(10, 108, 26, 5, 24).a('fish', 64, -40).bridge(128).e('lamp', 60).d('palm', 100).flat(160);
    t.e('buzz', 262, 60).e('spring', 40, 0, { c: 'y' }).isle(66, 130, 130).a('monitor', 160, 130, { item: 'shield' }).a('syl', 100, 158).isle(230, 90, 110).a('token', 250, 126).a('token', 270, 126).a('token', 290, 126).tok(130, 5).flat(280);
    t.waves(420, 46, 3).e('roly', -70).tok(-400, 10, 14, 40).d('palm', -210).e('flower', -8);
    t.flat(60).e('spikes', 40).flat(110).to(180, 70).tok(-150, 5, 14, 30);
    // the ski jump
    t.d('sign', 10, { s: 'MIND THE GAP\n(IN THE DATA)' }).flat(70).line(170, 80).e('dash', 12, 0, { v: 8 }).flat(36).ramp(110, -72).arc(6, 170, 40, 7, 40).a('syl', 92, 92).pit(150, 72).flat(50);
    t.e('buzz', 130, 64).d('totem', 80).d('palm', 160).e('monitor', 200, 0, { item: 'shoes' }).flat(260).to(120, -40).e('flower', 30).tok(10, 6, 14, 26).flat(180);
    t.bowl(260, 80).tok(-220, 9, 14, 22).e('roly', 104).d('bush', 30).flat(120);
    t.isle(10, 90, 62).isle(130, 80, 118).isle(250, 120, 168).a('syl', 340, 196).a('monitor', 276, 168, { item: 'life' }).a('token', 40, 78).a('token', 60, 78).a('token', 160, 134).a('token', 180, 134).e('roly', 160).d('palm', 330).tok(220, 4).flat(400);
    t.tok(10, 7, 14, 30).line(240, 120).flat(20).loop(58).e('dash', 6).flat(90).tok(0, 5).to(200, -80).ramp(70, -34).step(34).flat(20);
    t.a('syl', -10, 100).e('roly', 180).e('roly', 230).d('palm', 70).d('totem', 130).d('bush', 210).flat(330).to(160, 40);
    t.e('goal', 170).d('palm', 60).d('palm', 260).d('bush', 300).flat(460);
    return t.finish('IAMBIC HILLS', 'LINE 1');
  }
  if (n === 1) {
    const t = new Track(330, 0); // IAMBIC HILLS, line two
    t.d('palm', 30).d('palm', 150).d('bush', 90).tok(130, 5).e('flower', 200).flat(240).e('spring', 30, 0, { c: 'r' }).a('syl', 30, 220).isle(110, 150, 200, -14).a('monitor', 200, 212, { item: 'shield' }).a('token', 140, 224).a('token', 160, 226).flat(150);
    t.tok(10, 9, 14, 26).line(280, 140).e('roly', 60).e('dash', 108, 0, { v: 8 }).flat(130).ramp(120, -60).arc(10, 110, 34, 5, 34).pit(120, 50).flat(80);
    t.e('buzz', 70, 66).d('totem', 20).d('palm', 130).flat(170).to(140, -60).e('syl', 50, 64).flat(90).d('sign', -60, { s: 'SPEED LIMIT:\n200K' });
    t.waves(330, 60, 2).tok(-300, 9, 14, 32).e('dash', 20, 0, { v: 8.2 }).flat(60).loop(56).e('dash', 4, 0, { v: 8.2 }).flat(30).loop(56).flat(40).tok(-20, 4);
    t.e('lamp', 60).tok(84, 4, 14, 18).e('roly', 250).d('palm', 100).d('bush', 210).flat(320);
    t.mover(50, 0, { ay: 34, per: 200 }).mover(140, 20, { ay: 34, per: 200, ph: 2 }).mover(230, 0, { ax: 26, per: 240 }).a('syl', 140, 92).a('fish', 96, -60).a('fish', 186, -60).pit(280).flat(60);
    t.d('sign', 20, { s: 'YOU ARE\nABSOLUTELY RIGHT.\nKEEP GOING RIGHT.' }).e('monitor', 130, 0, { item: 'star' }).flat(180).e('roly', 60).e('roly', 110).e('roly', 160).e('buzz', 240, 50).tok(30, 9, 14, 24).flat(280);
    t.bowl(280, 100).tok(-240, 9, 14, 24).a('syl', -140, 60).e('flower', 24).flat(80);
    // hidden high road: a spring behind the totem
    t.e('spring', 40, 0, { c: 'r' }).d('totem', 40).isle(100, 200, 230, 10).a('token', 130, 240).a('token', 150, 238).a('token', 170, 236).a('token', 190, 236).a('syl', 220, 252).d('note', 200, { up: 252, s: 'DEV NOTE: IF YOU CAN READ THIS\nWE FORGOT TO DELETE IT' }).a('monitor', 268, 228, { item: 'life' }).e('buzz', 260, 60).e('spikes', 160).e('spikes', 184).flat(340);
    t.tok(10, 8, 14, 30).line(260, 130).e('dash', 14, 0, { v: 9 }).flat(40).ramp(130, -84).arc(8, 200, 50, 8, 46).a('syl', 108, 124).a('fish', 100, -110).pit(190, 90).flat(70);
    t.e('lamp', 20).tok(48, 4, 14, 18).e('roly', 200).d('palm', 90).d('bush', 160).flat(260).to(200, -90).tok(-160, 6, 14, 26).e('monitor', 80, 0, { item: 'token' }).e('monitor', 116, 0, { item: 'dud' }).flat(180);
    t.isle(10, 90, 66).isle(140, 90, 120).a('token', 40, 82).a('token', 60, 82).a('syl', 186, 146).e('buzz', 230, 70).e('roly', 200).flat(280);
    t.tok(10, 6, 14, 30).line(210, 110).flat(10).loop(64).flat(40).e('flower', 0).e('roly', 120).to(160, -40).flat(60).arc(6, 116, 24, 5, 22).a('fish', 64, -40).bridge(128).flat(60);
    t.e('goal', 170).d('palm', 40).d('totem', 260).d('palm', 330).flat(460);
    return t.finish('IAMBIC HILLS', 'LINE 2');
  }
  if (n === 2) {
    const t = new Track(340, 1); // RHYME PLANT
    t.d('sign', 60, { s: 'RHYME PLANT\nNIGHT SHIFT' }).tok(150, 4).d('pipe', 130).flat(260).e('dash', 10, 0, { v: 7 }).tok(40, 7, 14, 26).line(230, 110).e('hop', 66).e('dash', 108, 0, { v: 8 }).flat(130).ramp(110, -70).arc(8, 130, 36, 6, 36).pit(130, 60).flat(60);
    t.a('bumper', 120, 96).a('bumper', 180, 128).a('bumper', 240, 96).a('token', 150, 140).a('token', 210, 140).a('token', 180, 90).a('syl', 180, 176).d('pipe', 40).e('spring', 60, 0, { c: 'y' }).flat(330);
    t.e('regex', 100, 46).tok(170, 4).flat(260).e('dash', 0).loop(56).e('dash', 0).loop(56).flat(50);
    t.e('lamp', 20).tok(40, 3, 14, 16);
    { const x = t.x + 90, y = t.cy; t.tubes.push([x, y - 12, x + 60, y - 12, x + 100, y - 60, x + 60, y - 120, x + 120, y - 180, x + 220, y - 150, x + 260, y - 210, x + 360, y - 200, x + 400, y - 200]); t.isle(480, 170, 186); t.a('syl', 540, 212).a('monitor', 590, 186, { item: 'token' }).a('token', 500, 202).a('token', 520, 202).a('monitor', 628, 186, { item: 'shoes' }); }
    t.d('sign', 40, { s: 'PNEUMATIC\nPIPELINE CI/CD' }).e('hop', 260).e('hop', 340).e('spikes', 430).e('regex', 560, 40).tok(280, 6).flat(700);
    t.to(160, 70).tok(-140, 5, 14, 28).e('lamp', 24).flat(70).mover(56, 0, { ax: 30, per: 190, w: 48 }).mover(170, 26, { ay: 40, per: 170, w: 48 }).mover(280, 0, { ax: 30, per: 210, ph: 3, w: 48 }).a('token', 170, 90).a('token', 60, 40).a('token', 280, 40).a('syl', 226, 108).pit(336).flat(70);
    t.e('monitor', 60, 0, { item: 'shield' }).e('lamp', 110).d('pipe', 200).flat(240).e('dash', 0).tok(30, 14, 14, 26).waves(420, 70, 2).e('dash', 10).line(200, 90).loop(66).flat(20);
    t.a('bumper', 90, 60).a('bumper', 150, 100).a('bumper', 210, 60).a('bumper', 270, 100).a('bumper', 330, 60).a('token', 120, 90).a('token', 180, 90).a('token', 240, 90).a('token', 300, 90).a('syl', 240, 150).e('hop', 200).e('hop', 300).flat(420);
    t.e('spring', 30, 0, { c: 'r' }).isle(80, 200, 210, 12).a('monitor', 250, 206, { item: 'life' }).a('token', 120, 230).a('token', 145, 228).a('token', 170, 228).a('monitor', 212, 200, { item: 'star' }).e('regex', 200, 44).e('spikes', 290).e('spikes', 314).d('sign', 110, { s: 'NO OVERFITTING\nON THE CATWALK' }).flat(400);
    t.tok(0, 9, 14, 26).line(230, 120).e('dash', 14, 0, { v: 9 }).flat(40).ramp(130, -90).arc(8, 190, 50, 8, 50).a('syl', 100, 130).pit(180, 100).e('lamp', 30).flat(120).e('hop', 80).e('regex', 190, 50).tok(50, 6).flat(260);
    t.e('goal', 170).d('pipe', 60).d('pipe', 280).flat(460);
    return t.finish('RHYME PLANT', 'LINE 3');
  }
  const t = new Track(300, 1); // the last stanza: arena
  t.d('pipe', 30).d('pipe', 330).tok(60, 8, 14, 20).isle(24, 64, 50).isle(296, 64, 50).flat(384);
  return t.finish('RHYME PLANT', 'LAST STANZA');
}

/* ================================================================ scenery */
const PAL = [
  { a: '#cf6d45', a2: '#e89468', b: '#8f3f28', b2: '#a8543a', edge: '#5a2418' },
  { a: '#4a3f9a', a2: '#6d61c8', b: '#2c2468', b2: '#3b3284', edge: '#150f38' }
];
function soilPattern(g, z) {
  const P = PAL[z], [c, q] = G.canvas(64, 64);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const k = (x + y) & 1, X = x * 16, Y = y * 16; R(q, X, Y, 16, 16, k ? P.a : P.b); R(q, X, Y, 16, 1, k ? P.a2 : P.b2); R(q, X, Y, 1, 16, k ? P.a2 : P.b2); R(q, X + 1, Y + 15, 15, 1, k ? P.b2 : P.edge); if (z && k) { R(q, X + 3, Y + 3, 2, 2, P.b); R(q, X + 11, Y + 11, 2, 2, P.b); } if (!z && k) { R(q, X + 4, Y + 11, 2, 1, P.b2); R(q, X + 10, Y + 5, 3, 1, P.a2); } if (z && !k && (x * 3 + y) % 5 === 0) { R(q, X + 5, Y + 5, 6, 6, '#19123e'); R(q, X + 6, Y + 6, 4, 4, '#39d8c8'); R(q, X + 6, Y + 6, 4, 1, '#b8fff4'); } }
  G.spark(q, 24, 8, 5, z ? '#8d80ea' : '#f5b48c'); G.spark(q, 56, 40, 5, z ? '#8d80ea' : '#f5b48c');
  return g.createPattern(c, 'repeat');
}
function column(g, z, x, y, h, wx, pat, bottom) { // one pixel wide slice of land with its topping
  g.fillStyle = pat; g.fillRect(x, y, 1, h); g.fillStyle = 'rgba(20,6,16,.28)'; if (h > 78) g.fillRect(x, y + 78 + ((wx & 1) ? 0 : 2), 1, h - 78); if (h > 130) g.fillRect(x, y + 130 + ((wx & 1) ? 0 : 2), 1, h - 130);
  if (z === 0) {
    const k = ((wx % 10) + 10) % 10, d = 8 + (k < 5 ? k : 10 - k) + ((wx >> 3) % 3 === 0 ? 3 : 0); g.fillStyle = '#1f6a2a'; g.fillRect(x, y, 1, d + 2); g.fillStyle = '#3fae3a'; g.fillRect(x, y, 1, d); g.fillStyle = '#7be04a'; g.fillRect(x, y, 1, 5 + (k > 6 ? 2 : 0)); g.fillStyle = '#d2ff7a'; g.fillRect(x, y, 1, 1); if ((wx * 7) % 13 === 0) { g.fillStyle = '#7be04a'; g.fillRect(x, y - 3, 1, 3); }
  } else {
    g.fillStyle = '#150f38'; g.fillRect(x, y, 1, 13); g.fillStyle = '#8f86e8'; g.fillRect(x, y, 1, 11); g.fillStyle = '#e4deff'; g.fillRect(x, y, 1, 2); const s = (wx >> 0) % 24; g.fillStyle = s < 12 ? '#ffc928' : '#26121c'; g.fillRect(x, y + 4, 1, 4); if (s === 0 || s === 12) { g.fillStyle = '#5a50b8'; g.fillRect(x, y + 2, 1, 9); }
  }
  if (bottom) { g.fillStyle = PAL[z].edge; g.fillRect(x, y + h - 2, 1, 2); }
}
function loopArt(r, z) { // ring drawn once, pixel by pixel, in polar coordinates
  const th = 18, S = (r + th + 2) * 2, c = S / 2, P = PAL[z], [cv, g] = G.canvas(S, S), im = g.createImageData(S, S), d = im.data, cache = {};
  const hex = h => cache[h] || (cache[h] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + .5 - c, dy = y + .5 - c, q = Math.hypot(dx, dy) - r; if (q < 0 || q > th) continue; const a = Math.atan2(dy, dx) + Math.PI, k = Math.floor(a / TAU * 28), j = q > 11 ? 1 : 0; let col;
    if (q > th - 1.4) col = P.edge; else if (z === 0) { const w = 5 + ((a * r | 0) % 6 < 3 ? 2 : 0); col = q < 1 ? '#d2ff7a' : q < w - 2 ? '#7be04a' : q < w ? '#3fae3a' : q < w + 1 ? '#1f6a2a' : (k + j) & 1 ? P.a : P.b; if (q > th - 3) col = P.edge; } else { col = q < 1.6 ? '#e4deff' : q < 4 ? '#8f86e8' : q < 8 ? ((Math.floor(a / TAU * 40) & 1) ? '#ffc928' : '#26121c') : q < 10 ? '#8f86e8' : (k & 1) ? P.a : P.b; if (k % 4 === 0 && q > 11 && q < 15) col = '#39d8c8'; }
    const v = hex(col), i = (y * S + x) * 4; d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return cv;
}
function decoArt(kind, z, s) {
  if (kind === 'palm') return art(86, 112, g => { // trunk of terracotta rings, big soft fronds
    for (let i = 0; i < 74; i += 1) { const x = 40 + Math.sin(i / 74 * 1.5) * 9 - (74 - i) * .05; R(g, x, 38 + i, 8, 1, (i % 9) < 7 ? '#c8703f' : '#7a3a20'); R(g, x + 1, 38 + i, 2, 1, (i % 9) < 7 ? '#f0a874' : '#a8543a'); }
    const frond = (a, l, c, hi) => { let px = 43, py = 36; for (let i = 0; i < l; i++) { const u = i / l; const x = 43 + Math.cos(a) * i, y = 36 + Math.sin(a) * i + u * u * l * .75, w = Math.round(9 * Math.sin(Math.min(1, u * 1.25 + .12) * Math.PI) ** .7) || 1; R(g, x, y - 1, 2, w + ((i >> 1) % 3), c); R(g, x, y - 1, 2, Math.max(1, w >> 2), hi); px = x; py = y; } return px + py; };
    frond(-2.75, 40, '#1f7a34', '#3fae3a'); frond(-.4, 40, '#1f7a34', '#3fae3a'); frond(-2.2, 36, '#2f9a38', '#7be04a'); frond(-.95, 36, '#2f9a38', '#7be04a'); frond(3.05, 30, '#2f9a38', '#5fc846'); frond(.1, 30, '#2f9a38', '#5fc846'); frond(-1.6, 26, '#3fae3a', '#b6f05a');
    ell(g, 39, 39, 4, 4, '#8f3f28'); ell(g, 48, 40, 4, 4, '#a8543a'); ell(g, 38, 38, 1, 1, '#f0a874');
  }, '#14301c');
  if (kind === 'bush') return art(64, 30, g => { for (const [x, y, r] of [[14, 20, 10], [30, 14, 13], [48, 19, 11]]) { ell(g, x, y, r, r, '#1f7a34'); ell(g, x - 1, y - 2, r - 2, r - 3, '#3fae3a'); ell(g, x - 3, y - 5, r * .5, r * .4, '#8be858'); } for (const [x, y] of [[12, 18], [28, 10], [38, 18], [50, 16]]) { ell(g, x, y, 2, 2, '#ff9ac8'); R(g, x, y, 1, 1, '#ffe34a'); } g.clearRect(0, 28, 64, 2); }, '#14301c');
  if (kind === 'totem') return art(30, 82, g => { ['#cf6d45', '#5746d6', '#cf6d45'].forEach((c, i) => { const y = 14 + i * 22; R(g, 4, y, 22, 21, c); R(g, 4, y, 22, 2, G.shade(c, .4)); R(g, 24, y + 2, 2, 19, G.shade(c, -.35)); R(g, 9, y + 7, 3, 5, INK); R(g, 18, y + 7, 3, 5, INK); if (i === 1) R(g, 9, y + 15, 12, 2, '#fff'); else R(g, 1, y + 10, 3, 4, c), R(g, 26, y + 10, 3, 4, G.shade(c, -.35)); }); poly(g, [2, 14, 15, 1, 28, 14], '#3fae3a'); G.line(g, 4, 12, 14, 2, '#b6f05a'); });
  if (kind === 'pipe') return art(60, 120, g => { for (const [x, c] of [[8, '#2f8f9a'], [34, '#8a3f8f']]) { R(g, x, 0, 16, 119, c); R(g, x + 2, 0, 3, 119, G.shade(c, .5)); R(g, x + 12, 0, 4, 119, G.shade(c, -.4)); for (let y = 18 + x; y < 119; y += 38) { R(g, x - 3, y, 22, 7, G.shade(c, .15)); R(g, x - 3, y, 22, 1, '#fff'); R(g, x - 3, y + 6, 22, 1, G.shade(c, -.5)); } } ell(g, 30, 70, 10, 10, '#c9cce0'); ell(g, 30, 70, 8, 8, '#141830'); G.line(g, 30, 70, 35, 64, '#ff5a7a'); R(g, 26, 74, 9, 2, '#39d8c8'); }, '#0d0828');
  // wooden (or neon) signposts with words of wisdom
  const w = Math.max(40, G.width(s, { small: true }) + 12), n = s.split('\n').length, h = n * 7 + 10;
  return art(w + 2, h + 30, g => { R(g, w / 2 - 3, h, 6, 30, z ? '#565d7c' : '#7a3f20'); R(g, w / 2 - 3, h, 2, 30, z ? '#a9b2d8' : '#c07a4a'); R(g, 1, 1, w, h, z ? '#191440' : '#e8b06a'); R(g, 1, 1, w, 1, z ? '#ff5fc0' : '#ffe0a0'); R(g, 1, h - 1, w, 2, z ? '#39d8c8' : '#a86a34'); if (z) { R(g, 1, 1, 1, h, '#ff5fc0'); R(g, w, 1, 1, h, '#39d8c8'); } G.text(g, s, w / 2 + 1, 7, { align: 'center', small: true, color: z ? '#9ffcf0' : '#4a2010' }); });
}
function makeBackdrop(z) {
  const L = {}, W = 512, wrap = (fn, w, h) => { const [c, g] = G.canvas(w, h); for (const o of [-w, 0, w]) { g.save(); g.translate(o, 0); fn(g); g.restore(); } return c; };
  if (z === 0) {
    L.sky = art(16, 160, g => G.bands(g, 0, 0, 16, 160, ['#2f7be8', '#3f8ff0', '#58a6f6', '#7cc0fa', '#a4d8fc', '#cdeefd']), null);
    L.cloud = [0, 1, 2].map(k => wrap(g => { for (let i = 0; i < 4; i++) { const x = (i * 137 + k * 61) % W, y = 24 - k * 2, s = [1.25, .95, .65][k]; for (const [dx, dy, r] of [[-26, 5, 9], [-12, -2, 12], [6, -5, 14], [22, 2, 10], [34, 7, 6]]) { ell(g, x + dx * s, y + dy * s, r * s, r * s, '#fff'); } for (const [dx, dy, r] of [[-26, 9, 7], [-8, 6, 9], [12, 6, 9], [28, 9, 5]]) ell(g, x + dx * s, y + dy * s, r * s * 1.2, r * s * .6, ['#d4ecff', '#dff2ff', '#eaf8ff'][k]); } }, W, 48));
    L.far = wrap(g => { for (const [x, h, w] of [[40, 62, 90], [130, 80, 110], [250, 56, 100], [330, 88, 120], [450, 66, 100]]) { poly(g, [x - w / 2, 96, x, 96 - h, x + w / 2, 96], '#7f95dc'); poly(g, [x, 96 - h, x + w / 2, 96, x + 6, 96], '#6478c8'); poly(g, [x - h * .16, 96 - h + 16, x, 96 - h, x + h * .16, 96 - h + 16, x + 4, 96 - h + 11, x - 3, 96 - h + 18], '#eef6ff'); } for (let x = 0; x < W; x += 4) R(g, x, 90 + ((x >> 2) % 3), 4, 6, '#8fb0ec'); }, W, 96);
    L.hill = wrap(g => { for (const [x, r, c] of [[60, 50, 0], [170, 66, 1], [300, 54, 0], [420, 70, 1]]) { const a = c ? '#3f9f5a' : '#4fb35c'; ell(g, x, 92, r, 58 + c * 12, a); ell(g, x - 8, 84, r * .7, 44 + c * 8, G.shade(a, .16)); for (let i = 0; i < 9; i++) ell(g, x - r * .7 + (i * 37) % (r * 1.4), 58 + (i * 23) % 34, 3, 2, G.shade(a, -.18)); if (c) { R(g, x - 6, 34, 12, 60, '#7ec8f8'); R(g, x - 4, 34, 2, 60, '#fff'); R(g, x + 2, 38, 1, 56, '#d8f2ff'); ell(g, x, 34, 8, 3, '#2c7a40'); } } for (let x = 0; x < W; x += 1) R(g, x, 86 - ((x % 14) < 7 ? x % 7 : 7 - x % 7), 1, 12, '#2f8a48'); }, W, 96);
    L.sea = wrap(g => { R(g, 0, 0, W, 66, '#2f7fd8'); for (let i = 0; i < 90; i++) { const y = (i * 29) % 66, w = 4 + (y / 6 | 0) + i % 7; R(g, (i * 83) % W, y, w, 1, i % 3 ? '#66b4f4' : '#d8f4ff'); } }, W, 66);
  } else {
    L.sky = art(16, 160, g => G.bands(g, 0, 0, 16, 160, ['#0b0628', '#140a3c', '#221054', '#3a176c', '#5c2080', '#8a2f8c']), null);
    L.star = wrap(g => { for (let i = 0; i < 70; i++) R(g, (i * 97) % W, (i * 61) % 90, i % 9 ? 1 : 2, 1, i % 4 ? '#8f86d8' : '#fff'); ell(g, 380, 30, 17, 17, '#ffe9b0'); ell(g, 375, 25, 10, 9, '#fff8dc'); ell(g, 387, 36, 3, 3, '#e8c98a'); }, W, 96);
    L.far = wrap(g => { for (let i = 0; i < 22; i++) { const x = i * 24, h = 40 + (i * 53) % 62, w = 22; R(g, x, 110 - h, w, h, '#2a1560'); R(g, x, 110 - h, w, 1, '#5a34a0'); for (let y = 114 - h; y < 108; y += 6) for (let k = 3; k < w - 3; k += 5) if ((i * 7 + y * 3 + k) % 5 < 2) R(g, x + k, y, 2, 3, (i + k) % 3 ? '#ffcb6a' : '#ff7fd0'); } }, W, 110);
    L.near = wrap(g => {
      const B = [[0, 86, 58, 'ODE'], [70, 58, 72, ''], [120, 104, 64, 'TOKENS'], [196, 70, 60, ''], [262, 116, 70, 'RHYME'], [344, 64, 60, ''], [410, 96, 66, '7-7-7']];
      for (const [x, h, w, s] of B) { R(g, x, 124 - h, w, h, '#160b3c'); R(g, x, 124 - h, w, 2, '#6a40c0'); R(g, x, 124 - h, 1, h, '#3c2280'); for (let y = 132 - h + (s ? 18 : 0); y < 120; y += 9) for (let k = 5; k < w - 5; k += 8) if ((x + y * 5 + k * 3) % 7 < 4) R(g, x + k, y, 4, 5, (y + k) % 4 ? '#3fd0c8' : '#ffd45a'); if (s) { const q = G.width(s) + 7; R(g, x + w / 2 - q / 2, 128 - h, q, 14, '#ff4fa8'); R(g, x + w / 2 - q / 2 + 1, 129 - h, q - 2, 12, '#26082c'); G.text(g, s, x + w / 2 + .5, 131 - h, { align: 'center', color: '#ffb0e0' }); } }
      R(g, 0, 118, W, 8, '#0f0730'); for (let x = 0; x < W; x += 16) { R(g, x, 118, 8, 2, '#ff4fa8'); R(g, x + 8, 118, 8, 2, '#3fd0c8'); }
    }, W, 126);
    L.sea = wrap(g => { R(g, 0, 0, W, 66, '#26104e'); for (let i = 0; i < 110; i++) { const y = (i * 29) % 66, w = 3 + (y / 7 | 0) + i % 8; R(g, (i * 83) % W, y, w, 1, ['#ff4fa8', '#7a3ad0', '#3fd0c8'][i % 3]); } }, W, 66);
  }
  return L;
}

/* ================================================================ tunes (all original) */
const rep = (s, n) => Array(n).fill(s).join(' ');
const walk = (r, o = 2) => `${r}${o}:3 ${r}${o}:1 ${r}${o + 1}:2 ${r}${o}:2 ${r}${o}:2 ${r}${o + 1}:2 ${r}${o}:2 ${r}${o + 1}:2`;
const bass = roots => roots.split(' ').map(r => walk(r)).join(' ');
const CH = { F: 'A3 C4 F4', G: 'B3 D4 G4', Em: 'G3 B3 E4', Am: 'A3 C4 E4', C: 'G3 C4 E4', Dm: 'A3 D4 F4', Cm: 'G3 C4 Eb4', Ab: 'Ab3 C4 Eb4', Bb: 'Bb3 D4 F4', Gm: 'G3 Bb3 D4', Fm: 'Ab3 C4 F4', Eb: 'G3 Bb3 Eb4', D: 'A3 D4 F#4', E: 'G#3 B3 E4', A: 'A3 C#4 E4', Bm: 'B3 D4 F#4' };
const arps = s => s.split(' ').map(c => { const [a, b, d] = CH[c].split(' '); return `${a}:2 ${b} ${d} ${b} ${d} ${b} ${a} ${b}`; }).join(' ');
const stabs = s => s.split(' ').map(c => { const k = CH[c].split(' ').join('+'); return `-:4 ${k}:2 -:4 ${k}:2 -:2 ${k}:2`; }).join(' ');
const DR = 'kh:2 h s:2 h k:1 k kh:2 s:2 oh:2', DR2 = 'kh:2 h s:2 h kh:2 h s:2 s:1 s:1';
const SONGS = {
  title: { bpm: 152, ch: [
    { wave: 'pulse25', vol: .15, notes: 'D5:6 E5:2 F#5:4 A5:4 | B5:6 A5:2 F#5:4 D5:4 | G5:3 F#5 E5:2 D5:4 E5:4 | F#5:8 -:4 A4:2 B4 | D5:6 E5:2 F#5:4 B5:4 | A5:3 G5 F#5:2 E5:4 D5:4 | E5:3 F#5 G5:2 C#5:4 E5:4 | D5:10 -:6' },
    { wave: 'pulse12', vol: .07, notes: arps('D G Em A D Bm A D') }, { wave: 'tri', vol: .26, notes: bass('D G E A D B A D') }, { wave: 'drums', vol: .2, notes: rep(DR, 7) + ' ' + DR2 }] },
  hills: { bpm: 158, ch: [
    { wave: 'pulse25', vol: .15, notes: 'A4:3 C5 F5:2 E5:3 C5 A4:2 | B4:3 D5 G5:2 F5:3 D5 B4:2 | G5:4 E5:2 B4 E5:4 D5:2 E5 | C5:6 B4:2 A4:4 -:4 | A4:3 C5 F5:2 A5:3 G5 F5:2 | G5:3 F5 D5:2 B4:3 D5 G5:2 | E5:4 G5:2 E5 C5:4 D5:2 E5 | C5:8 -:4 G4:2 A4 |' +
      'D5:4 F5:2 A5:6 G5:2 F5 | G5:4 D5:2 B4:6 -:4 | E5:2 G5 C5:4 E5:2 G5 B5:4 | A5:8 G5:4 E5:4 | F5:3 E5 D5:2 A4:3 D5 F5:2 | E5:3 D5 B4:2 G4:3 B4 D5:2 | C5:2 E5 G5 C5 E5 G5 A5 B5 | G5:10 -:6' },
    { wave: 'pulse12', vol: .075, notes: arps('F G Em Am F G C C Dm G C Am Dm G C G') },
    { wave: 'tri', vol: .27, notes: bass('F G E A F G C C D G C A D G C G') }, { wave: 'drums', vol: .2, notes: rep(rep(DR, 3) + ' ' + DR2, 4) }] },
  plant: { bpm: 144, ch: [
    { wave: 'pulse25', vol: .14, notes: 'C5:2 -:1 C5:1 G5:2 Eb5:4 F5:2 Eb5 D5 | Eb5:3 C5 Ab4:2 C5:4 -:4 | F5:2 -:1 F5:1 Ab5:2 C6:4 Bb5:2 Ab5 F5 | G5:3 F5 D5:2 B4:4 -:4 | C5:2 Eb5 G5 Bb5 A5:4 G5:2 F5 | Eb5:3 F5 G5:2 C5:4 -:2 Bb4 | Ab4:2 C5 Eb5 G5 F5:3 Eb5 D5:2 | C5:10 -:6 |' +
      'G5:6 Ab5:2 G5:4 Eb5:4 | F5:6 G5:2 F5:4 D5:4 | Eb5:3 F5 G5:2 Bb5:4 G5:4 | C5:8 -:4 C5:2 D5 | Eb5:6 F5:2 Eb5:4 C5:4 | D5:6 Eb5:2 D5:4 Bb4:4 | C5:3 D5 Eb5:2 F5:3 Ab5 G5:2 | G5:12 -:4' },
    { wave: 'pulse12', vol: .075, notes: stabs('Cm Ab Fm G Cm Cm Ab Cm Eb Bb Eb Cm Ab Bb Fm G') },
    { wave: 'saw', vol: .1, notes: bass('C Ab F G C C Ab C Eb Bb Eb C Ab Bb F G') }, { wave: 'drums', vol: .22, notes: rep('k:2 h s h k:1 k h:2 s:2 o:2 | ' + DR2, 8) }] },
  boss: { bpm: 168, ch: [
    { wave: 'saw', vol: .13, notes: 'E4:3 G4 B4:2 A4:4 F#4:4 | E4:3 G4 B4:2 D5:8 | E4:3 G4 B4:2 E5:4 D5:4 | D#5:4 B4 F#4:8 | E5:3 D5 B4:2 E5:3 D5 B4:2 | G5:3 F#5 D5:2 B4:4 -:4 | C5:3 B4 A4:2 C5:3 D5 E5:2 | D#5:8 B4:4 F#4:4 | G4:2 G4 C5 E5 G5:4 E5 | A4:2 A4 D5 F#5 A5:4 F#5 | G5:3 F#5 E5:2 B4:8 | E5:2 G5 B5 G5 E5:4 B4 | C5:3 E5 G5:2 C5:3 E5 G5:2 | D5:3 F#5 A5:2 D5:3 F#5 A5:2 | B5:4 A5:2 F#5 D#5:4 F#5 | B4:2 D#5 F#5 D#5 B4:4 -' },
    { wave: 'pulse12', vol: .08, notes: 'E/B E/B E/B B/F# E/B G/D A/E B/F# C/G D/A E/B E/B C/G D/A B/F# B/F#'.split(' ').map(c => { const [r, f] = c.split('/').map(n => n + (n < 'C' ? 4 : 5)); return `${r}:1 -:3 ${r}:1 -:1 ${f}:1 -:5 ${r}:1 -:3`; }).join(' ') },
    { wave: 'tri', vol: .3, notes: ['E2', 'E2', 'E2', 'B2', 'E2', 'G2', 'A2', 'B2', 'C3', 'D3', 'E2', 'E2', 'C3', 'D3', 'B2', 'B2'].map(r => rep(`${r}:2`, 8)).join(' ') }, { wave: 'drums', vol: .23, notes: rep('k:2 k s k k k s s:1 s', 8) }] },
  star: { bpm: 190, ch: [
    { wave: 'pulse25', vol: .14, notes: 'C5:2 E5 G5 C6 B5 G5 E5 G5 | D5 F5 A5 D6 C6 A5 F5 A5 | E5 G5 B5 E6 D6 B5 G5 B5 | F5 A5 C6 A5 G5 B5 D6 B5 | A5:4 C6:2 E6 D6:4 C6 | B5:4 D6:2 G5 B5:8 | C6:2 A5 F5 A5 C6 D6 C6 A5 | G5:2 B5 D6 G6 F6 D6 B5 G5' }, { wave: 'tri', vol: .28, notes: bass('C D E F A G F G') }, { wave: 'drums', vol: .22, notes: rep('kh:2 h s h', 8) }] },
  clear: { bpm: 150, ch: [{ wave: 'pulse25', vol: .18, notes: 'E5:2 G5 C6 B5:4 C6:2 G5 E5:2 | -:2 B5:2 A5 F5 G5:4 D5:2 E5 C5:2 | C5:10 -:4' }, { wave: 'pulse12', vol: .1, notes: 'C5:2 E5 G5 G5:4 G5:2 E5 C5:2 | -:2 G5:2 F5 C5 D5:4 B4:2 B4 G4:2 | E4:10 -:4' }, { wave: 'tri', vol: .28, notes: 'C3:6 G2:4 C3:6 -:2 | F2:6 G2:6 G2:4 | C2:10 -:4' }] },
  over: { bpm: 96, ch: [{ wave: 'pulse25', vol: .15, notes: 'E5:4 D5:4 C5:4 B4:4 | A4:6 G#4:2 A4:8' }, { wave: 'tri', vol: .28, notes: 'A2:8 E2:8 | F2:4 E2:4 A2:8' }] },
  end: { bpm: 112, ch: [
    { wave: 'pulse25', vol: .13, notes: 'G4:4 C5:2 D5 E5:8 | F5:4 E5:2 C5 A4:8 | D5:4 E5:2 F5 G5:4 E5:4 | D5:12 -:4 | G4:4 C5:2 D5 G5:8 | A5:4 G5:2 F5 E5:4 C5:4 | D5:4 F5:2 E5 D5:4 B4:4 | C5:12 -:4' },
    { wave: 'pulse12', vol: .07, notes: arps('C F G G C F G C') }, { wave: 'tri', vol: .26, notes: ['C', 'F', 'G', 'G', 'C', 'F', 'G', 'C'].map(r => `${r}3:4 ${r}2:4 ${r}3:4 ${r}2:4`).join(' ') }, { wave: 'drums', vol: .12, notes: rep('k:4 h s h', 8) }] }
};

/* ================================================================ the cartridge */
SS.register({
  id: 'sonic', title: 'Sonnet the Hedgehog', homage: 'Sonic the Hedgehog', year: 1991, genre: 'Going fast', plastic: '#2f49c9',
  blurb: 'He is quick! He is blue-ish! He rhymes under pressure! Loops, tokens and attitude, now with 40% more syllables.',
  controls: [['left/right', 'Run (hold it. keep holding it.)'], ['b', 'Jump. On bugs, and on TVs'], ['down', 'Roll while running'], ['down + b', 'Spin dash: hold down, tap jump to rev up, then let go of down'], ['up', 'Look up and wonder']],
  cheats: [{ id: 'select', code: 'up down left right a', name: 'Stanza select' }],
  label(g, w, h) {
    G.bands(g, 0, 0, w, h, ['#1d3fc0', '#2f63dc', '#4a8bf0', '#7cc0fa', '#c4e8ff']);
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; poly(g, [128, 104, 128 + Math.cos(a) * 240, 104 + Math.sin(a) * 240, 128 + Math.cos(a + .17) * 240, 104 + Math.sin(a + .17) * 240], i % 2 ? '#3f74e4' : '#6fb2f8'); }
    const lp = loopArt(66, 0); g.imageSmoothingEnabled = false; g.drawImage(lp, 128 - lp.width / 2, 100 - lp.height / 2 + 6);
    const pat = soilPattern(g, 0); for (let x = 0; x < w; x++) column(g, 0, x, 162 + Math.round(Math.sin(x / 40) * 4), 40, x, pat);
    const A = heroSprite('run', 1, false); for (const [x, a] of [[18, .25], [42, .45]]) G.blit(g, A, x, 56, { scale: 3, alpha: a }); G.blit(g, A, 72, 56, { scale: 3 });
    const t = art(18, 18, q => { ell(q, 9, 9, 7, 7, '#ffc21e'); ell(q, 9, 9, 5, 5, '#fff0a0'); ell(q, 9, 9, 4, 4, '#f7a80c'); G.spark(q, 9, 9, 3, '#a94f20'); }, '#7a3a08'); for (const [x, y] of [[202, 128], [224, 116], [212, 96]]) G.blit(g, t, x, y, { scale: 1.5 });
    const L = logo('SONNET', 6, ['#fff8b0', '#ffe34a', '#ffb020', '#ff7a1a', '#e4302c']); g.drawImage(L, 128 - L.width / 2, 2);
    R(g, 40, 58, 176, 15, '#1a1040'); R(g, 42, 59, 172, 13, '#e4302c'); G.text(g, 'THE HEDGEHOG', 129, 62, { align: 'center', color: '#fff', shadow: '#7a1420' });
    R(g, 0, 176, w, 16, '#12102c'); G.text(g, 'NOW WITH BLAST REASONING', 128, 180, { align: 'center', color: '#ffe34a' });
  },
  create(api) {
    const W = 256, H = 224, A = makeArt(), BG = [makeBackdrop(0), makeBackdrop(1)], LOGO = logo('SONNET', 6, ['#fff8b0', '#ffe34a', '#ffb020', '#ff7a1a', '#e4302c']), decoCache = {}, loopCache = {};
    let mode = 'title', t = 0, act = 0, lvl = null, chunks = [], ents = [], parts = [], shots = [], loose = [], p = null, cam = { x: 0, y: 0 }, shake = 0, flash = 0, hitstop = 0;
    let score = 0, lives = 3, tokens = 0, time = 0, check = null, got = [[], [], []], demo = false, bot = null, tally = null, boss = null, sel = 0, superNext = false, pops = [], lifeAt = 100, endT = 0, unlocked = !!api.save.get('select', false), contT = 0, blowMsg = 0, boss0 = 0, combo = 0, newBest = false;
    const K = { left: 0, right: 0, up: 0, down: 0, jump: 0, jp: 0 };
    const syls = () => got.reduce((n, a) => n + a.filter(Boolean).length, 0);
    const say = (s, x, y, c) => { if (pops.length < 14) pops.push({ s, x, y, t: 0, c: c || '#fff' }); };
    const part = (x, y, vx, vy, life, kind, o) => { if (parts.length < 150) parts.push({ x, y, vx, vy, life, t: 0, kind, g: 0, ...o }); };

    const verse = a => HAIKU[a].map((w, i) => (got[a][i] ? w : '_'.repeat(w.length)) + (GLUE[a].includes(i) ? '' : ' ')).join('').trim();

    /* ---------- level loading */
    function load(n, keep) {
      act = n; lvl = buildAct(n, api.btn); chunks = []; parts = []; shots = []; loose = []; pops = []; boss = null; tally = null; combo = 0;
      const was = boss0; boss0 = 0; ents = lvl.ents.map(e => ({ ...e, t: 0, gone: false, hx: e.x, hy: e.y, vx: 0, vy: 0, f: 0 }));
      let k = 0; for (const e of ents) if (e.type === 'syl') { e.i = k++; e.word = (HAIKU[n] || [])[e.i] || '?'; if (got[n] && got[n][e.i]) e.gone = true; }
      if (keep && check) { for (const e of ents) if (e.type === 'lamp' && e.x <= check.x) e.on = 1; } else { check = null; time = 0; }
      const x = check ? check.x : 60; tokens = 0; lifeAt = 100;
      p = { x, y: lvl.main.y(x), xs: 0, ys: 0, gs: 0, a: 0, da: 0, ground: true, surf: lvl.main, face: 1, ball: false, jumping: false, spin: 0, rev: 0, wf: 0, vl: 0, skid: 0, lock: 0, inv: 0, hurt: false, dead: 0, loop: null, th: 0, tube: null, shield: false, star: 0, shoes: 0, gold: 0, idle: 0, f: 0, pose: 'stand', look: 0, lag: 0, spring: 0, off: 0, side: 1 };
      if (superNext) { superNext = false; goSuper(); }
      cam.x = G.clamp(p.x - 110, 0, Math.max(0, lvl.W - W)); cam.y = n === 3 ? 112 : G.clamp(p.y - 140, 0, lvl.H - H); shake = 0;
      if (n === 3) boss = { x: 300, y: -60, t: 0, hits: keep && was ? Math.min(8, was + 1) : 8, flash: 0, st: 'enter', a: 0, dir: -1, say: '', sayT: 0, dead: 0, capsule: null };
      bot = { jump: 0, lx: p.x, stuck: 0, dash: 0 };
    }
    function goSuper() { p.gold = 1800; tokens += 50; flash = 12; api.sfx('powerup'); say('SUPER SONNET!', p.x, p.y - 40, '#ffe34a'); if (mode === 'play') api.music(SONGS.star); }
    const levelTune = () => p && (p.star || p.gold) ? SONGS.star : act === 3 ? SONGS.boss : lvl.zone ? SONGS.plant : SONGS.hills;
    function begin(n) { load(n, false); mode = 'card'; t = 0; api.music(levelTune()); }
    function title() { mode = 'title'; t = 0; demo = false; api.music(SONGS.title); }
    function newGame(n = 0) { score = 0; lives = 3; got = [[], [], []]; demo = false; check = null; begin(n); }

    /* ---------- scenery chunks: 256 wide slices of land, painted once */
    function deco(d, z) { const k = d.type + (d.s || '') + z; return decoCache[k] || (decoCache[k] = decoArt(d.type, z, d.s || '')); }
    const loopImg = (r, z) => loopCache[r + '_' + z] || (loopCache[r + '_' + z] = loopArt(r, z));
    function tubePts(q) { if (q.pts) return q.pts; const o = []; for (let i = 0; i + 3 < q.length; i += 2) { const P = k => [q[G.clamp(k, 0, q.length - 2)], q[G.clamp(k, 0, q.length - 2) + 1]], a = P(i - 2), b = P(i), c = P(i + 2), d = P(i + 4), n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 4); for (let j = 0; j < n; j++) { const u = j / n, f = m => .5 * (2 * b[m] + (c[m] - a[m]) * u + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * u * u + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * u * u * u); o.push([f(0), f(1)]); } } q.pts = o; return o; }
    function chunk(i) {
      if (chunks[i]) return chunks[i]; const [c, g] = G.canvas(W, lvl.H), ox = i * W, z = lvl.zone, pat = soilPattern(g, z); g.translate(-ox, 0);
      for (const d of lvl.deco) { if (d.type === 'note') { if (d.x > ox - 200 && d.x < ox + 460) G.text(g, d.s, d.x, lvl.main.y(d.x) - d.up - 34, { align: 'center', small: true, color: '#fff', shadow: '#1f3f7a' }); continue; } const im = deco(d, z), y = lvl.main.y(d.x); if (d.x + im.width < ox || d.x - im.width > ox + W || isNaN(y)) continue; g.drawImage(im, Math.round(d.x - im.width / 2), Math.round(y - im.height + (d.type === 'sign' ? 2 : 4))); }
      for (const q of lvl.tubes) { const P = tubePts(q); for (const [r, col] of [[17, '#0d0828'], [16, '#c9cce0'], [14, '#5a6aa8'], [12, '#2a2458']]) for (let k = 0; k < P.length; k++) ell(g, P[k][0], P[k][1], r, r, col); for (let k = 0; k < P.length; k += 14) { ell(g, P[k][0], P[k][1], 3, 3, '#39d8c8'); } }
      for (const L of lvl.loops) { if (L.x + L.r + 30 < ox || L.x - L.r - 30 > ox + W) continue; const im = loopImg(L.r, z), s = im.width; g.drawImage(im, 0, 0, s, s / 2 + L.r + 2, Math.round(L.x - s / 2), Math.round(L.y - L.r - s / 2), s, s / 2 + L.r + 2); }
      for (const q of lvl.isles) { if (q.x0 + q.n < ox || q.x0 > ox + W) continue; for (let k = 0; k < q.n; k++) { const e = Math.min(k, q.n - 1 - k), h = Math.min(34, 13 + Math.sqrt(e) * 3.2) + (z ? 0 : (k >> 3) % 3); column(g, z, q.x0 + k, Math.round(q.ys[k]), Math.round(z ? 24 : h), q.x0 + k, pat, true); } R(g, q.x0 - 1, q.ys[0] + 1, 1, 11, PAL[z].edge); R(g, q.x0 + q.n, q.ys[q.n - 1] + 1, 1, 11, PAL[z].edge); }
      for (let x = ox; x < ox + W; x++) { const y = lvl.main.ys[x]; if (y === y && y !== undefined) { const Y = Math.round(y); column(g, z, x, Y, lvl.H - Y, x, pat); const l = lvl.main.ys[x - 1], r = lvl.main.ys[x + 1]; if (x > 0 && l !== l) R(g, x, Y, 2, lvl.H, PAL[z].edge); if (r !== r && r !== undefined) R(g, x - 1, Y, 2, lvl.H, PAL[z].edge); } }
      chunks[i] = c; const far = Object.keys(chunks); if (far.length > 14) for (const k of far) if (Math.abs(k - i) > 6) delete chunks[k]; return c;
    }

    /* ---------- hero physics */
    const nrm = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
    const centre = () => { const h = p.ball || p.spin ? 10 : 12; return [p.x + Math.sin(p.a) * h, p.y - Math.cos(p.a) * h]; };
    function lift(xs, ys) { const [x, y] = centre(), h = 11; p.ground = false; p.loop = null; p.surf = null; p.coy = 0; p.x = x; p.y = y + h; p.da = p.a; p.a = 0; p.xs = xs; p.ys = ys; p.gs = 0; }
    function letGo() { lift(p.gs * Math.cos(p.a), p.gs * Math.sin(p.a)); p.coy = 6; } // a few ticks of grace to still jump off a ledge
    function land(s, y) {
      const a = s.ang(p.x); p.gs = p.xs * Math.cos(a) + p.ys * Math.sin(a) * (Math.abs(a) > .3 ? .8 : 0); p.y = y; p.a = a; p.surf = s; p.ground = true; p.jumping = false; p.spring = 0; combo = 0; if (p.hurt) { p.hurt = false; p.gs = 0; p.inv = 120; }
      if (p.ball && K.down && Math.abs(p.gs) > 1) p.ball = true; else p.ball = false; if (s.kind === 'mover') p.gs -= s.dx; for (let i = 0; i < 3; i++) part(p.x + (i - 1) * 5, p.y - 2, (i - 1) * .7, -.4, 14, 'dust');
    }
    function jump() { const a = p.a, v = p.gs; p.ball = true; const c = Math.cos(a), s = Math.sin(a); lift(v * c + 6.5 * s, v * s - 6.5 * c); p.jumping = true; p.jb = 0; p.push = 0; if (p.surfMove) p.xs += p.surfMove; api.sfx('jump'); }
    function runGround() {
      const top = p.gold ? 9 : p.shoes ? 9 : 6, acc = (p.shoes || p.gold ? .094 : .047), sn = Math.sin(p.a);
      p.surfMove = p.surf && p.surf.kind === 'mover' ? p.surf.dx : 0;
      if (p.spin) { // winding up
        if (K.jp) { p.rev = Math.min(8, p.rev + 2); api.tone({ wave: 'saw', f: 200 + p.rev * 50, f2: 500 + p.rev * 90, d: .14, v: .14 }); } p.rev *= .985; if (t % 3 === 0) part(p.x - p.face * 9, p.y - 2, -p.face * api.rand(1, 3), -api.rand(.2, 1.6), 16, 'dust');
        if (!K.down) { p.spin = 0; p.ball = true; p.gs = p.face * (8 + p.rev / 2); p.lag = 14; api.sfx('whoosh'); api.tone({ wave: 'saw', f: 300, f2: 900, d: .3, v: .14 }); } p.gs *= p.spin ? .8 : 1;
      } else if (K.down && Math.abs(p.gs) < .6 && !p.ball) { p.gs *= .7; if (K.jp) { p.spin = 1; p.rev = 0; p.jb = 0; api.tone({ wave: 'saw', f: 180, f2: 420, d: .16, v: .15 }); return; } }
      else if (K.jp || p.jb) { jump(); if (!K.jump && p.ys < -3.5) p.ys = -3.5; return; }
      else if (K.down && Math.abs(p.gs) > 1 && !p.ball) { p.ball = true; api.tone({ wave: 'noise', f: 3000, f2: 900, d: .12, v: .12 }); }
      if (p.spin) { /* stay put */ } else if (p.ball) {
        p.gs += sn * (Math.sign(sn) === Math.sign(p.gs) ? .27 : .08); if (Math.abs(p.gs) > .024) p.gs -= Math.sign(p.gs) * .024; const d = (K.right ? 1 : 0) - (K.left ? 1 : 0); if (d && d !== Math.sign(p.gs) && !p.lock) p.gs += d * .125; if (Math.abs(p.gs) < .45 && Math.abs(sn) < .1) p.ball = false;
      } else {
        const f = .125 * sn; if (Math.abs(f) > .05 || Math.abs(p.gs) > .1) p.gs += f; const d = p.lock ? 0 : (K.right ? 1 : 0) - (K.left ? 1 : 0), ducking = K.down && Math.abs(p.gs) < 1;
        if (d && !ducking) { if (p.gs * d < 0) { p.gs += d * .5; if (Math.abs(p.gs) > 3 && t % 4 === 0) { part(p.x, p.y - 2, d * .5, -.6, 16, 'dust'); if (t % 12 === 0) api.tone({ wave: 'pulse12', f: 1500, f2: 900, d: .08, v: .07 }); } p.skid = Math.abs(p.gs) > 2.4 ? 8 : p.skid; } else { p.face = d; if (Math.abs(p.gs) < top) p.gs = d * Math.min(top, Math.abs(p.gs) + acc); } }
        else if (Math.abs(p.gs) > .05) p.gs -= Math.sign(p.gs) * Math.min(Math.abs(p.gs), .047); else p.gs = 0;
      }
      if (p.lock) p.lock--; if (p.skid) p.skid--; p.gs = G.clamp(p.gs, -13, 13); if (Math.abs(p.gs) > .3 && !p.skid && !p.spin) p.face = Math.sign(p.gs);
      // travel, in small bites so no corner is ever missed
      let left = Math.abs(p.gs), dir = Math.sign(p.gs);
      if (p.surfMove) p.x += p.surfMove;
      while (left > 0 && p.ground) {
        const s = Math.min(3, left); left -= s;
        if (p.loop) { p.th += dir * s / p.loop.r; const L = p.loop; if (p.th >= TAU || p.th <= 0) { p.x = L.x + (p.th <= 0 ? -1 : 1); p.side = p.th <= 0 ? -1 : 1; p.y = L.y; p.a = 0; p.loop = null; if (dir > 0 && p.th >= TAU && !L.done) { L.done = 1; score += 100; say('100', p.x, p.y - 40); } } else { p.x = L.x + Math.sin(p.th) * L.r; p.y = L.y - L.r + Math.cos(p.th) * L.r; p.a = nrm(-p.th); } continue; }
        const nx = p.x + dir * s * Math.cos(p.a);
        if (p.surf === lvl.main) { let into = null; for (const L of lvl.loops) if ((p.x < L.x && nx >= L.x && dir > 0) || (p.x > L.x && nx <= L.x && dir < 0)) into = L; if (into && Math.abs(p.gs) > .5) { p.loop = into; p.th = dir > 0 ? .02 : TAU - .02; continue; } }
        const ny = p.surf.y(nx);
        if (isNaN(ny)) { const other = lvl.main.y(nx); if (p.surf !== lvl.main && Math.abs(other - p.y) < 8) { p.surf = lvl.main; continue; } let br = null; for (const b of lvl.bridges) if (Math.abs(b.y(nx) - p.y) < 14) br = b; if (br) { p.surf = br; p.x = nx; p.y = br.y(nx); p.a = 0; continue; } letGo(); p.x = nx; break; }
        const na = p.surf.ang(nx), drop = p.surf.y(nx + dir * 9) - (ny + dir * 9 * Math.tan(p.a)); // is the hill falling away faster than we are?
        if (Math.abs(p.gs) > 4 && dir * p.a < -.12 && drop > 5) { letGo(); break; }
        p.x = nx; p.y = ny; p.a = na;
      }
      if (p.ground && p.loop) { const c = Math.cos(p.th); if (Math.abs(p.gs) < 2.4 && c < .6) { const s = p.th; letGo(); p.lock = 20; if (s > Math.PI * .5 && s < Math.PI * 1.5) p.ball = p.ball || false; } }
      if (p.ground && !p.loop) { const y = p.surf.y(p.x); if (y === y) p.y = y; else if (p.surf.kind === 'mover' || p.surf.kind === 'bridge') { const m = lvl.main.y(p.x); if (Math.abs(m - p.y) < 10) p.surf = lvl.main; else letGo(); } }
    }
    function runAir() {
      const top = p.gold || p.shoes ? 9 : 6, acc = p.shoes || p.gold ? .19 : .094, d = p.lock ? 0 : (K.right ? 1 : 0) - (K.left ? 1 : 0); if (p.lock) p.lock--;
      if (p.coy) { p.coy--; if (p.jb && p.ys > -2 && !p.hurt) { p.coy = p.jb = 0; p.ys = -6.5; p.ball = p.jumping = true; api.sfx('jump'); } }
      if (!p.hurt) { if (d) { if (!(p.xs * d >= top)) p.xs += d * acc; p.face = d; } if (p.jumping && !K.jump && p.ys < -3.5) p.ys = -3.5; if (p.ys < 0 && p.ys > -4 && Math.abs(p.xs) > .125 && !d) p.xs *= .97; }
      p.ys = Math.min(11, p.ys + (p.hurt ? .1875 : .21875)); p.da *= .86; if (p.spring) p.spring--;
      const n = Math.ceil(Math.max(Math.abs(p.xs), Math.abs(p.ys)) / 6) || 1;
      for (let i = 0; i < n && !p.ground; i++) {
        const ox = p.x, oy = p.y; let nx = p.x + p.xs / n, ny = p.y + p.ys / n, best = null, by = 1e9; const m = lvl.main.y(nx), was = lvl.main.y(ox);
        if (m === m && ny > m + 26 && was !== was) { p.xs = 0; nx = ox; } // pit wall
        p.x = nx; p.y = ny; const my = lvl.main.y(nx);
        if (my === my && ny >= my) { if (p.ys >= 0 || lvl.main.ang(nx) * p.xs < 0 || ny > my + 4) { best = lvl.main; by = my; } }
        if (p.ys >= 0) for (const L of [lvl.isles, lvl.bridges, lvl.movers]) for (const s of L) { if (nx < s.x0 - 2 || nx > s.x0 + s.n + 2) continue; const y = s.y(nx), py = s.y(ox); if (y === y && ny >= y && oy <= (py === py ? py : y) + 5 + (s.dy > 0 ? s.dy : -(s.dy || 0)) && y < by) { best = s; by = y; } }
        if (best) land(best, by);
      }
    }
    function loseTokens(x) {
      if (p.inv || p.star || p.gold || p.dead || p.hurt || p.tube) return; p.spin = 0;
      if (p.shield) { p.shield = false; api.sfx('hurt'); } else if (tokens > 0) {
        const n = Math.min(tokens, 24); for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i >> 1) * .4 * (i & 1 ? 1 : -1) + .1, v = i < 12 ? 4.2 : 2.4; loose.push({ x: p.x, y: p.y - 14, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0 }); }
        tokens = 0; api.tone({ wave: 'pulse25', f: 1800, f2: 500, d: .1, v: .2 }); for (let i = 0; i < 5; i++) api.tone({ wave: 'pulse12', f: 2100 - i * 190, d: .1, v: .13, delay: .06 + i * .05 });
      } else { die(); return; }
      lift(p.x < x ? -2 : 2, -4); p.hurt = true; p.ball = false; p.jumping = false; shake = 6; hitstop = 4;
    }
    function die() { if (p.dead) return; if (boss) boss0 = boss.hits; p.dead = 1; p.ys = -7; p.xs = 0; p.a = 0; p.loop = null; p.ground = false; p.tube = null; p.spin = 0; p.ball = false; p.star = p.gold = 0; api.sfx('die'); api.music(null); hitstop = 8; }
    function bounceOff(y) { if (p.ground) return; if (p.ys > 0 && p.y - 8 < y) p.ys = K.jump ? -p.ys * .98 - .4 : Math.max(-4.5, -p.ys); else if (p.ys > 0) p.ys -= 1; else p.ys += 1; p.jumping = true; }
    function pop(e, pts) {
      e.gone = true; combo++; const s = pts || [100, 200, 500, 1000][Math.min(3, combo - 1)]; score += s; say(String(s), e.x, e.y - 18); part(e.x, e.y - 8, 0, 0, 20, 'boom'); part(e.x, e.y - 12, api.rand(-1, 1), -3.4, 260, 'func', { g: .16, c: api.irand(0, 4), floor: 1 }); api.sfx('hit'); api.tone({ wave: 'pulse25', f: 700, f2: 1400, d: .12, v: .16, delay: .05 }); if (hitstop < 2) hitstop = 2;
    }
    function addTokens(n) { tokens += n; score += n * 10; if (tokens >= lifeAt) { lifeAt += 100; lives++; api.sfx('powerup'); say('1UP', p.x, p.y - 40, '#7dffb0'); } }
    const armed = () => p.ball || p.spin || p.star || p.gold;
    function hero() {
      p.f++; if (p.inv) p.inv--; if (p.star && --p.star === 0) api.music(levelTune()); if (p.shoes) p.shoes--; if (p.gold) { if (--p.gold === 0) api.music(levelTune()); }
      if (p.dead) { p.dead++; p.y += p.ys; p.ys += .22; if (p.dead > 100) { if (demo) { title(); return; } if (--lives <= 0) { mode = 'over'; t = 0; contT = 10; newBest = api.score(score); api.music(SONGS.over, { loop: false }); } else { load(act, true); mode = 'card'; t = 0; api.music(levelTune()); } } return; }
      if (p.tube) { const T = p.tube; p.off += 2; p.ball = true; const P = T.pts, i = Math.floor(p.off); if (i >= P.length - 1) { p.tube = null; p.ground = false; p.xs = 7; p.ys = -1; p.a = 0; p.ball = true; api.sfx('whoosh'); } else { p.x = P[i][0]; p.y = P[i][1] + 10; if (t % 10 === 0) api.tone({ wave: 'sine', f: 300 + i * 2, d: .06, v: .12 }); } return; }
      if (p.ground) runGround(); else runAir();
      p.x = G.clamp(p.x, 12, lvl.W - 12); if (p.x <= 12 && p.gs < 0) p.gs = 0;
      if (act === 3) { if (p.x > lvl.W - 13 && p.gs > 0) p.gs = 0; }
      if (p.y > lvl.H + 24 && !p.dead) { if (demo) title(); else die(); return; }
      // poses
      const v = Math.abs(p.gs); let q = 'stand';
      if (p.hurt) q = 'hurt'; else if (p.ball || p.spin) q = 'ball'; else if (!p.ground) q = p.spring ? 'spring' : v > 5 || Math.abs(p.xs) > 5 ? 'run' : 'walk'; else if (p.skid) q = 'skid'; else if (v > 5.4) q = 'run'; else if (v > .15) q = 'walk'; else if (K.down) q = 'duck'; else if (K.up) q = 'up';
      if (q === 'stand' && p.ground && !K.left && !K.right) { p.idle++; if (p.idle > 210) q = 'tap'; if (p.idle > 660) q = 'sleep'; if (p.idle === 330) say('WELL?', p.x + 20, p.y - 34); if (p.idle === 520) say('ANY DAY NOW.', p.x, p.y - 34); if (p.idle > 700 && p.idle % 70 === 0) part(p.x + 12, p.y - 24, .3, -.4, 60, 'z'); if (p.idle > 220 && p.idle < 660 && p.idle % 26 === 0) api.tone({ wave: 'tri', f: 180, d: .03, v: .16 }); } else p.idle = 0;
      p.pose = q; const an = p.ground ? v : Math.max(2, Math.abs(p.xs)); p.wf = ((p.wf || 0) + (q === 'ball' ? .25 + an * .06 : .06 + an * .055)) % 480;
      if (p.shoes && t % 3 === 0 && v > 3) part(p.x, p.y - 10, 0, 0, 10, 'ghost', { pose: q, f: Math.floor(p.wf), a: p.a, face: p.face }); if (p.gold && t % 3 === 0) part(p.x + api.rand(-14, 14), p.y - api.rand(0, 30), 0, -.4, 20, 'glint'); if (p.star && t % 3 === 0) part(p.x + Math.cos(t * .3) * 18, p.y - 12 + Math.sin(t * .3) * 18, 0, 0, 16, 'glint');
    }

    /* ---------- things that live in the level */
    const near = (e, r, ry, oy = 12) => { const [cx, cy] = centre(); return Math.abs(e.x - cx) < r + 7 && Math.abs(e.y - oy - cy) < ry + 9; };
    function things() {
      for (const m of lvl.movers) m.step(); for (const b of lvl.bridges) { const on = p.ground && p.surf === b; b.at = on ? G.clamp((p.x - b.x0) / b.w, .08, .92) : b.at; b.sag += ((on ? 10 * Math.sin(Math.PI * b.at) : 0) - b.sag) * .2; }
      for (const e of ents) {
        if (e.gone || Math.abs(e.x - cam.x - 128) > 230) { if (!e.gone && e.enemy !== 0 && Math.abs(e.hx - cam.x - 128) > 330 && (e.type === 'buzz' || e.type === 'hop')) { e.x = e.hx; e.y = e.hy; } continue; } e.t++;
        switch (e.type) {
          case 'token': if (near(e, 7, 8, 0) && !p.hurt) { e.gone = true; addTokens(1); part(e.x, e.y, 0, 0, 14, 'glint'); api.sfx('coin'); } break;
          case 'syl': if (near(e, 14, 11, 0)) { e.gone = true; if (!demo) got[act][e.i] = 1; score += 500; api.tone({ wave: 'tri', f: 523 * 2 ** ([0, 2, 4, 7, 9, 12, 14][e.i] / 12), d: .4, v: .3 }); api.tone({ wave: 'pulse12', f: 1046 * 2 ** ([0, 2, 4, 7, 9, 12, 14][e.i] / 12), d: .5, v: .12, delay: .06 }); say('"' + e.word + '"', e.x, e.y - 14, '#ffe34a'); for (let i = 0; i < 8; i++) part(e.x, e.y, Math.cos(i) * 1.6, Math.sin(i) * 1.6, 20, 'glint'); if (!demo && got[act].filter(Boolean).length === HAIKU[act].length) { say('PERFECT LINE!', e.x, e.y - 30, '#7dffb0'); score += 2000; api.sfx('secret'); } } break;
          case 'monitor': if (near(e, 14, 14, 14)) { if (armed()) { openBox(e); if (!p.ground) bounceOff(e.y - 14); } else if (p.ground && Math.abs(p.y - e.y) < 20) { const s = Math.sign(p.x - e.x) || -1; p.x = e.x + s * 21; if (p.gs * s < 0) { p.gs = 0; if ((p.push = (p.push || 0) + 1) === 30) { say(api.btn('b') + ': JUMP ON IT!', e.x, e.y - 46, '#ffe34a'); p.push = -90; } } } else if (!p.ground && p.ys > 0 && p.y < e.y - 16) { p.ys = -3; } } break;
          case 'spring': if (Math.abs(p.x - e.x) < 16 && Math.abs(p.y - e.y) < 14 && (p.ys >= 0 || p.ground) && !p.dead && !p.loop) { const v = e.c === 'r' ? 11.6 : 9.2, xs = p.ground ? p.gs * Math.cos(p.a) : p.xs; lift(xs * .75, -v); p.ball = false; p.hurt = false; p.jumping = false; p.spring = 60; e.f = 12; api.tone({ wave: 'pulse25', f: 300, f2: 1100, d: .28, v: .22, vib: .04 }); } if (e.f) e.f--; break;
          case 'dash': if (p.ground && Math.abs(p.x - e.x) < 18 && Math.abs(p.y - e.y) < 12 && !e.f) { p.gs = Math.max(e.v || 11, p.gs); p.face = 1; e.f = 30; p.lag = 10; api.sfx('whoosh'); api.tone({ wave: 'saw', f: 200, f2: 1200, d: .25, v: .14 }); } if (e.f) e.f--; break;
          case 'spikes': if (Math.abs(p.x - e.x) < 15 && p.y > e.y - 13 && p.y < e.y + 6) loseTokens(e.x); break;
          case 'lamp': if (!e.on && p.x > e.x && p.x < e.x + 200 && Math.abs(p.y - e.y) < 150) { e.on = 1; e.f = 60; check = { x: e.x }; api.sfx('select'); say('CONTEXT SAVED', e.x, e.y - 60, '#ffe34a'); } if (e.f) e.f--; break;
          case 'bumper': { const [cx, cy] = centre(), dx = cx - e.x, dy = cy - e.y, d = Math.hypot(dx, dy); if (d < 26 && !p.dead) { const a = Math.atan2(dy, dx); if (p.ground) { lift(Math.cos(a) * 5, -5); } p.xs = Math.cos(a) * 6; p.ys = Math.sin(a) * 6.6; p.ball = true; p.jumping = false; p.hurt = false; e.f = 8; if ((e.n = (e.n || 0) + 1) <= 10) { score += 10; say('10', e.x, e.y - 16); } api.sfx('bounce'); api.tone({ wave: 'pulse12', f: 900, d: .08, v: .16 }); } if (e.f) e.f--; break; }
          case 'goal': if (!e.on && p.x > e.x) { e.on = 1; e.f = 130; api.sfx('coin'); lvl.end = 1; time = time | 0; } if (e.f) { e.f--; if (e.f % 9 === 0) { api.tone({ wave: 'pulse12', f: 1300, d: .05, v: .1 }); part(e.x + api.rand(-26, 26), e.y - api.rand(20, 60), 0, 0, 14, 'glint'); } if (!e.f) { if (demo) { title(); return; } mode = 'tally'; t = 0; makeTally(); } } break;
          case 'flower': break;
          default: badnik(e);
        }
      }
      for (const L of lvl.tubes) { const P = tubePts(L); if (p.ground && !p.tube && Math.abs(p.x - P[0][0]) < 12 && Math.abs(p.y - 12 - P[0][1]) < 14 && p.gs > .5) { lift(0, 0); p.tube = { pts: P }; p.off = 0; api.sfx('whoosh'); } }
      for (const s of shots) { s.x += s.vx; s.y += s.vy; if (s.g) { s.vy += s.g; const m = lvl.main.y(s.x); if (s.y > m - 6) { if (s.pop) { part(s.x, s.y - 6, 0, 0, 18, 'boom'); api.sfx('boom'); s.t = 999; } } } s.t++; const [cx, cy] = centre(); if (Math.abs(s.x - cx) < 7 + (s.r || 4) && Math.abs(s.y - cy) < 8 + (s.r || 4) && s.t < 900 && !p.dead) { if (s.pop && armed() && p.ys > 0) { s.t = 999; part(s.x, s.y, 0, 0, 18, 'boom'); bounceOff(s.y); score += 100; say('X', s.x, s.y - 10); api.sfx('hit'); } else { loseTokens(s.x); s.t = 999; } } }
      shots = shots.filter(s => s.t < 260 && Math.abs(s.x - cam.x - 128) < 200);
      for (const l of loose) { l.t++; l.x += l.vx; l.y += l.vy; l.vy += .12; const m = lvl.main.y(l.x); if (l.y > m - 6 && l.vy > 0) { l.y = m - 6; l.vy *= -.72; l.vx *= .92; } for (const s of lvl.isles) { const y = s.y(l.x); if (l.vy > 0 && l.y > y - 6 && l.y < y + 6) { l.y = y - 6; l.vy *= -.72; } } const [cx, cy] = centre(); if (l.t > 40 && !p.dead && Math.abs(l.x - cx) < 16 && Math.abs(l.y - cy) < 18) { l.t = 999; addTokens(1); score -= 10; api.sfx('coin'); part(l.x, l.y, 0, 0, 14, 'glint'); } }
      loose = loose.filter(l => l.t < 250);
    }
    function openBox(e) {
      e.gone = true; part(e.x, e.y - 14, 0, 0, 20, 'boom'); part(e.x, e.y, 0, 0, 1e9, 'broken'); api.sfx('boom'); score += 10; const it = e.item;
      if (it === 'token') { addTokens(10); say('+10 TOKENS', e.x, e.y - 34, '#ffe34a'); api.sfx('coin'); } if (it === 'shoes') { p.shoes = 1000; say('OVERCLOCKED', e.x, e.y - 34, '#ff9a8a'); api.sfx('powerup'); }
      if (it === 'shield') { p.shield = true; say('CONTEXT SHIELD', e.x, e.y - 34, '#7ee0ff'); api.sfx('powerup'); } if (it === 'star') { p.star = 900; say('TEMPERATURE 0!', e.x, e.y - 34, '#ffe34a'); api.music(SONGS.star); }
      if (it === 'life') { lives++; say('1UP', e.x, e.y - 34, '#7dffb0'); api.sfx('powerup'); } if (it === 'dud') { say("404: PRIZE NOT FOUND", e.x, e.y - 34, '#ff9a8a'); api.sfx('error'); }
    }
    function badnik(e) {
      const dx = p.x - e.x, gy = lvl.main.y(e.x);
      if (e.type === 'roly') { if (!e.vx) e.vx = -.7; e.x += e.vx; e.y = gy; if (Math.abs(e.x - e.hx) > 54 || isNaN(gy)) { e.x -= e.vx; e.vx *= -1; e.y = lvl.main.y(e.x); } if (e.t % 40 === 0) part(e.x + (e.vx < 0 ? 12 : -12), e.y - 16, 0, -.3, 20, 'dust'); }
      else if (e.type === 'buzz') { if (!e.st) { e.x += dx < 0 ? -1.1 : 1.1; e.y = e.hy + Math.sin(e.t * .08) * 4; if (Math.abs(dx) < 86 && e.t > 40) { e.st = 1; e.w = 0; } } else { e.w++; if (e.w === 45 && !p.dead) { const [cx, cy] = centre(), d = Math.hypot(cx - e.x, cy - e.y) || 1; shots.push({ x: e.x + Math.sign(dx) * -2, y: e.y + 10, vx: (cx - e.x) / d * 1.7, vy: (cy - e.y) / d * 1.7, t: 0, word: api.pick(['SYNERGY', 'AGILE', 'LEVERAGE', 'PIVOT']) }); api.sfx('shoot'); } if (e.w > 90) e.x += e.fd * 1.6; if (e.w > 260) e.st = 0; } if (e.w !== undefined && e.w > 90) { /* flying off */ } else e.fd = dx < 0 ? -1 : 1; }
      else if (e.type === 'fish') { e.k = (e.k === undefined ? (e.x * 7 | 0) % 90 : e.k) + 1; const u = e.k % 130; e.y = e.hy + 90 - 170 * Math.sin(Math.min(1, u / 92) * Math.PI); e.vy = u < 46 ? -1 : 1; if (u === 1) api.sfx('splash'); if (u > 92) return; }
      else if (e.type === 'regex') { e.y = e.hy + Math.sin(e.t * .05) * 5; e.x = e.hx + Math.sin(e.t * .016) * 26; if (!p.dead && !p.star && !p.gold) { const [cx, cy] = centre(); for (let i = 0; i < 3; i++) { const a = e.t * .05 + i * TAU / 3; if (Math.abs(e.x + Math.cos(a) * 24 - cx) < 11 && Math.abs(e.y - 12 + Math.sin(a) * 24 - cy) < 12) { loseTokens(e.x); return; } } } }
      else if (e.type === 'hop') { if (e.ay === undefined) { e.ay = 0; e.w = 20; } if (e.w > 0) { e.w--; e.y = gy; if (!e.w) { e.ay = -4.4; e.vx = dx < 0 ? -1.5 : 1.5; if (Math.abs(e.x + e.vx * 30 - e.hx) > 110) e.vx *= -1; } } else { e.x += e.vx; e.y += e.ay; e.ay += .2; if (e.y >= gy || isNaN(gy)) { if (isNaN(gy)) { e.x -= e.vx * 2; } e.y = lvl.main.y(e.x) || e.hy; e.w = 34; } } }
      if (!p.dead && near(e, 12, 9)) { if (armed()) { if (!p.ground && !p.star && !p.gold) bounceOff(e.y - 12); pop(e); } else loseTokens(e.x); }
    }

    /* ---------- Dr. Deprecated */
    const QUIPS = ['THIS HEDGEHOG IS DEPRECATED!', 'USE v2 INSTEAD! THERE IS NO v2!', 'SCHEDULED FOR REMOVAL SINCE 1987!', 'IT WORKS ON MY MACHINE!', 'HAVE YOU TRIED ENDING?', 'I AM LOAD-BEARING!'];
    const bark = s => { boss.say = s; boss.sayT = 130; };
    function bossStep() {
      const b = boss, floor = 300; b.t++; if (b.flash) b.flash--; if (b.sayT) b.sayT--;
      if (b.dead) {
        b.dead++; if (b.dead < 130) { b.y += .15; if (b.dead % 7 === 0) { part(b.x + api.rand(-34, 34), b.y + api.rand(-20, 24), 0, 0, 20, 'boom'); api.sfx('boom'); shake = 4; } } else if (b.dead < 330) { b.x += 2.4; b.y -= 1.1; if (b.dead % 9 === 0) part(b.x - 20, b.y, 0, -.4, 30, 'dust'); if (b.dead === 140) bark('I WILL BE BACK IN LEGACY MODE!'); }
        if (b.dead === 200) b.capsule = { x: 192, y: -40, v: 0, open: 0 }; const c = b.capsule;
        if (c) { if (c.y < floor) { c.v += .2; c.y += c.v; if (c.y >= floor) { c.y = floor; shake = 8; api.sfx('boom'); } } else if (!c.open && Math.abs(p.x - c.x) < 26 && p.y < floor - 40 && p.ys >= 0) { c.open = 1; p.ys = -5; score += 1000; api.sfx('win'); lvl.end = 1; api.music(null); } else if (!c.open && p.ground && Math.abs(p.x - c.x) < 36 && p.y > floor - 20) { p.x = c.x + (p.x < c.x ? -36 : 36); p.gs = 0; } if (c.open) { c.open++; if (c.open < 100 && c.open % 4 === 0) part(c.x + api.rand(-16, 16), floor - 24, api.rand(-2, 2), -api.rand(2, 4.5), 300, 'func', { g: .16, c: api.irand(0, 4), floor: 1 }); if (c.open === 140) { mode = 'tally'; t = 0; makeTally(); } } } return;
      }
      if (b.st === 'enter') { b.y += (floor - 104 - b.y) * .03; b.x += (300 - b.x) * .03; if (b.t === 30) bark(QUIPS[0]); if (b.t > 120) { b.st = 'swing'; b.t = 0; } }
      else if (b.st === 'swing') { b.x += b.dir * (.9 + (8 - b.hits) * .1); if (b.x < 70 || b.x > 314) { b.x = G.clamp(b.x, 70, 314); b.dir *= -1; } b.y = floor - 104 + Math.sin(b.t * .05) * 4; b.a = Math.sin(b.t * .042) * 1.25; }
      else if (b.st === 'hover') { b.y += (floor - 128 - b.y) * .05; b.x += b.dir * 1.6; if (b.x < 60 || b.x > 324) { b.x = G.clamp(b.x, 60, 324); b.dir *= -1; } if (b.t % 46 === 0) { shots.push({ x: b.x, y: b.y + 24, vx: api.rand(-.7, .7), vy: 0, g: .07, t: 0, pop: 1, r: 9 }); api.sfx('back'); } if (b.t > 230) { b.st = 'aim'; b.t = 0; b.side = p.x < 192 ? 1 : -1; bark('DROP TABLE PLAYERS!'); } }
      else if (b.st === 'aim') { b.x += (192 + b.side * 158 - b.x) * .07; b.y += (floor - 44 - b.y) * .07; if (b.t > 60) b.y += Math.sin(b.t * 1.6); if (b.t > 90) { b.st = 'charge'; b.t = 0; api.sfx('whoosh'); } }
      else if (b.st === 'charge') { b.x -= b.side * 4.4; b.y = floor - 42; if (b.t % 4 === 0) part(b.x + b.side * 36, floor - 6, b.side, -.6, 20, 'dust'); if (Math.abs(b.x - (192 - b.side * 158)) < 6 || b.t > 90) { b.st = 'hover'; b.t = 0; b.dir = b.side; } }
      if (p.dead) return; const [cx, cy] = centre();
      if (b.st === 'swing') { const X = b.x + Math.sin(b.a) * 76, Y = b.y + 12 + Math.cos(b.a) * 76; if (Math.hypot(X - cx, Y - cy) < 23) loseTokens(X); }
      if (Math.abs(cx - b.x) < 42 && Math.abs(cy - b.y + 4) < 30 && b.st !== 'enter') {
        if (armed() && !p.hurt) { if (!b.flash) { b.hits--; b.flash = 40; score += 100; hitstop = 5; shake = 5; api.sfx('hit'); api.tone({ wave: 'square', f: 220, f2: 90, d: .2, v: .25 }); if (b.hits === 4) { b.st = 'hover'; b.t = 0; bark('FINE! NO MORE BACKWARDS COMPATIBILITY!'); part(b.x, b.y + 60, 0, 0, 20, 'boom'); } else if (b.hits && b.hits % 2) bark(QUIPS[api.irand(1, 5)]); if (b.hits <= 0) { b.dead = 1; b.capsule = null; shots = []; score += 1000; say('1000', b.x, b.y - 30); api.music(null); bark('UNHANDLED EXCEPTION!!'); } } p.xs = Math.sign(cx - b.x || 1) * Math.max(2.4, Math.abs(p.xs)); p.ys = cy < b.y ? -4.6 : 3; if (p.ground) { p.gs = Math.sign(cx - b.x || 1) * 5; } }
        else if (!b.flash) loseTokens(b.x);
      }
      if (b.t % 420 === 200 && tokens === 0) { ents.push({ type: 'token', x: 60, y: 280, hx: 60, hy: 280, t: 0 }, { type: 'token', x: 324, y: 280, hx: 324, hy: 280, t: 0 }); }
    }

    /* ---------- tally */
    function makeTally() { const s = time / 60, tb = act === 3 ? 5000 : s < 40 ? 10000 : s < 60 ? 5000 : s < 90 ? 3000 : s < 120 ? 1000 : 500, k = act < 3 ? got[act].filter(Boolean).length : syls(); tally = { rows: [['TIME BONUS', tb], ['TOKEN BONUS', tokens * 100], ['SYLLABLES', k * 500]], done: 0, k }; api.music(SONGS.clear, { loop: false }); newBest = false; }
    function nextAct() { if (act < 3) begin(act + 1); else { mode = 'ending'; endT = 0; t = 0; newBest = api.score(score); api.complete(); api.save.set('select', true); unlocked = true; api.music(SONGS.end); parts = []; } }

    /* ---------- the ghost in the machine: attract-mode autopilot (also used by the test robot) */
    function pilot() {
      const k = {}; if (!p || p.dead) return k; const b = bot, [cx, cy] = centre(), v = p.ground ? p.gs : p.xs; if (act === 3 && boss) return pilotBoss(k);
      k.right = 1; if (b.jump > 0) { b.jump--; k.jump = 1; return k; } if (p.loop || p.tube) return k;
      if (b.dash > 0) { b.dash--; k.right = 0; k.down = b.dash > 6 ? 1 : 0; k.jump = b.dash > 10 && b.dash < 34 && b.dash % 8 < 4 ? 1 : 0; if (b.dash < 6) k.right = 1; return k; }
      if (Math.abs(p.x - b.lx) > 24) { b.lx = p.x; b.stuck = 0; } else if (++b.stuck > 50) { b.stuck = 0; b.n = (b.n || 0) + 1; if (b.n % 3) b.dash = 44; else b.jump = 22; return k; }
      if (!p.ground) return k; const look = 14 + Math.max(0, v) * 9; let go = 0;
      for (const e of ents) if (!e.gone && ['roly', 'hop', 'regex', 'spikes', 'buzz', 'monitor'].includes(e.type)) { const d = e.x - cx; if (d > 0 && d < look + (e.type === 'spikes' ? 10 : 14) && Math.abs(e.y - 10 - cy) < 40) go = e.type === 'spikes' ? 26 : 16; }
      const S = p.surf || lvl.main; for (let d = 4; d < 12 + v * 3; d += 4) { const y = S.y(p.x + d); if (isNaN(y) && isNaN(lvl.main.y(p.x + d)) && !lvl.bridges.some(q => !isNaN(q.y(p.x + d)))) go = 30; } // edge ahead
      if (p.surf && p.surf.kind === 'mover') { const m = p.surf, nx = lvl.movers.find(q => q.bx > m.bx + 10); go = 0; k.right = p.x < m.x0 + m.w - 12 ? 1 : 0; const gap = nx ? nx.x0 - (m.x0 + m.w) : 0; if (p.x >= m.x0 + m.w - 14 && (!nx || (gap < 62 && nx.yy > m.yy - 40))) { go = 30; k.right = 1; } b.stuck = 0; } else if (go === 30) { const nx = lvl.movers.find(q => q.x0 + q.w > p.x + 10 && q.x0 < p.x + 150); if (nx && isNaN(lvl.main.y(p.x + 90)) && nx.x0 - p.x > 74) { go = 0; k.right = 0; b.stuck = 0; } }
      if (go) { b.jump = go; k.jump = 1; } return k;
    }
    function pilotBoss(k) {
      const b = boss, c = b.capsule; if (b.dead && !c) return k; if (bot.jump > 0) { bot.jump--; k.jump = 1; }
      let tx = b.x, hop = 0; const d = Math.abs(p.x - (b.dead ? c.x : b.x)), home = p.x < b.x ? -1 : 1;
      if (b.dead) { tx = c.x; hop = d < 62 && d > 20 && c.y >= 300; }
      else if (b.st === 'swing') { // wait beside the pod, leap in while the ball is on the far side
        const X = b.x + Math.sin(b.a) * 76, room = p.x < b.x ? b.x > 120 : b.x < 264, far = (X - b.x) * home < -18, back = Math.cos(b.t * .042) * Math.sin(b.a) > -.3;
        if (!p.ground) tx = p.hurt || b.flash ? b.x + home * 130 : b.x; else if (far && back && d < 84) { hop = 1; tx = b.x; } else tx = room || far ? b.x + home * 112 : b.x - home * 112;
        if (p.ground && !hop && Math.abs(X - p.x) < 46 && Math.abs(b.a) < .7) hop = 1;
      } else if (b.st === 'hover') { hop = d < 50 && !b.flash; for (const s of shots) if (s.pop && Math.abs(s.x - p.x) < 34 && s.y > 200 && s.y < 280) { tx = p.x + (p.x > s.x && p.x < 340 || p.x < 40 ? 60 : -60); hop = 0; } }
      else if (b.st === 'aim') tx = 192 - b.side * 140; else if (b.st === 'charge') { tx = p.x; hop = d < 100; if (!p.ground) tx = b.x; } else tx = 120;
      if (p.x < tx - 6) k.right = 1; else if (p.x > tx + 6) k.left = 1; if (p.ground && hop && !bot.jump) { bot.jump = 26; k.jump = 1; } return k;
    }

    /* ---------- camera */
    function camera(snap) {
      let look = G.clamp((p.ground ? p.gs * Math.cos(p.a) : p.xs) * 9, -60, 60); if (p.loop) look = 0; p.look += (look - p.look) * .06; if (p.lag) p.lag--; let tx = p.x - 118 + p.look, ty = p.loop ? p.loop.y - p.loop.r - 122 : p.y - 134; if (p.idle > 0 && K.up) p.vl = Math.min(60, (p.vl || 0) + 2); else if (p.idle === 0 && p.pose === 'duck') p.vl = Math.max(-60, (p.vl || 0) - 1.5); else p.vl = (p.vl || 0) * .85; ty -= p.vl;
      if (act === 3) tx = G.clamp(p.x - 128 + (boss && !boss.dead ? G.clamp((boss.x - p.x) * .45, -72, 72) : 0), 0, lvl.W - W); // keep one eye on the doctor
      const ms = p.lag ? 5 : 15; cam.x += G.clamp((tx - cam.x) * .22, -ms, ms); let dy = ty - cam.y; if (!p.ground && !p.tube) dy = dy < -26 ? dy + 26 : dy > 26 ? dy - 26 : 0; cam.y += G.clamp(dy * .2, -12, 12);
      if (lvl.end && act < 3) { const g = ents.find(e => e.type === 'goal'); cam.x = Math.min(cam.x, g.x - 118); } cam.x = G.clamp(cam.x, 0, lvl.W - W); cam.y = act === 3 ? 112 : G.clamp(cam.y, -80, lvl.H - H);
    }
    function readKeys() {
      const pj = K.jump; if (demo) { const k = pilot(); for (const b of ['left', 'right', 'up', 'down', 'jump']) K[b] = k[b] ? 1 : 0; K.jp = K.jump && !pj; } else { for (const b of ['left', 'right', 'up', 'down']) K[b] = api.held(b) ? 1 : 0; K.jump = api.held('b') || api.held('a') ? 1 : 0; K.jp = api.pressed('b') || api.pressed('a'); }
      if (p) { if (K.jp) p.jb = 6; else if (p.jb && !hitstop) p.jb--; } // a press just before landing still counts
      if (lvl && lvl.end) { K.left = K.up = K.down = K.jump = 0; K.jp = false; K.right = act === 3 ? 0 : 1; }
    }
    function bits() { for (const q of parts) { q.t++; q.x += q.vx; q.y += q.vy; q.vy += q.g; if (q.floor && lvl) { const y = lvl.main.y(q.x); if (q.y > y - 1 && q.vy > 0) { q.y = y - 1; q.vy = -2.6; if (Math.abs(q.vx) < 1.5) q.vx = q.vx < 0 ? -1.7 : 1.7; } } } parts = parts.filter(q => q.t < q.life && (q.life < 1e6 || Math.abs(q.x - cam.x) < 700)); for (const q of pops) { q.t++; q.y -= q.t < 20 ? .9 : .1; } pops = pops.filter(q => q.t < 70); if (shake) shake--; if (flash) flash--; }

    /* ================================================================ drawing */
    function backdrop(g, z, cx, cy, tt) {
      const L = BG[z], strip = (im, y, off) => { const o = ((Math.floor(off) % 512) + 512) % 512; g.drawImage(im, -o, y); if (o > 256) g.drawImage(im, 512 - o, y); }, v = Math.round(G.clamp((cy - 150) * -.07, -14, 16)), hz = 128 + v;
      for (let x = 0; x < 256; x += 16) g.drawImage(L.sky, 0, 0, 16, 160, x, 0, 16, hz + 2);
      if (z === 0) { strip(L.cloud[2], hz - 66, cx * .04 + tt * .06); strip(L.cloud[1], hz - 96, cx * .07 + tt * .12); strip(L.cloud[0], hz - 128, cx * .11 + tt * .2); strip(L.far, hz - 90, cx * .1); }
      else { strip(L.star, hz - 124, cx * .02); strip(L.far, hz - 104, cx * .08); strip(L.near, hz - 112, cx * .18); }
      for (let i = 0; i < 11; i++) { const o = (((cx * (.14 + i * .035) + Math.sin(tt * .03 + i) * 3) | 0) % 512 + 512) % 512, y = hz + i * 6; g.drawImage(L.sea, 0, i * 6, 512, 6, -o, y, 512, 6); if (o > 256) g.drawImage(L.sea, 0, i * 6, 512, 6, 512 - o, y, 512, 6); }
      R(g, 0, hz + 66, 256, 60, z ? '#1c0b40' : '#2468b8'); for (let i = 0; i < 26; i++) { const y = hz + 68 + (i * 17) % 50, x = ((i * 71 - cx * (.55 + (y - hz) * .002) + Math.sin(tt * .04 + i) * 5) % 280 + 280) % 280 - 20; R(g, x, y, 12 + i % 9, 1, z ? ['#ff4fa8', '#3fd0c8'][i & 1] : i & 1 ? '#66b4f4' : '#bfe6ff'); }
      if (z === 0) strip(L.hill, hz - 62, cx * .2);
    }
    function drawHero(g, x, y, o = {}) {
      const set = (p.gold ? A.gold : A.hero)[p.pose], n = set.length, slow = p.pose === 'tap' ? p.idle / 13 : p.pose === 'sleep' ? p.idle / 40 : p.pose === 'spring' ? t / 5 : p.wf, im = set[Math.floor(o.f != null ? o.f : slow) % n]; if (p.inv && !p.dead && (t & 3) < 2) return;
      g.save(); g.translate(Math.round(x), Math.round(y)); const a = p.ground ? p.a : p.da; if (a && p.pose !== 'ball') { g.rotate(Math.round(a / (Math.PI / 16)) * Math.PI / 16); } else if (a && p.ground) { g.translate(Math.round(Math.sin(p.a) * 11), Math.round(-Math.cos(p.a) * 11) + 11); }
      if (p.face < 0) g.scale(-1, 1); if (p.spin) { g.scale(1.12, .9); } g.drawImage(im, -22, -38); g.restore();
      if (p.shield) { const [cx, cy] = [x + Math.sin(p.ground ? p.a : 0) * 12, y - Math.cos(p.ground ? p.a : 0) * 12]; g.globalAlpha = .28 + .1 * Math.sin(t * .3); G.disc(g, cx, cy, 18, '#5fc0ff'); g.globalAlpha = 1; for (let i = 0; i < 9; i++) { const b = i / 9 * TAU + t * .1; R(g, cx + Math.cos(b) * 18, cy + Math.sin(b) * 18, 2, 2, '#e4f8ff'); } }
      if (p.spin) for (let i = 0; i < 3; i++) R(g, x - p.face * (12 + ((t * 3 + i * 7) % 18)), y - 4 - i * 6, 8, 1, '#fff');
    }
    function drawEnt(g, e, ox, oy) {
      const x = Math.round(e.x - ox), y = Math.round(e.y - oy), put = (im, dx, dy, f) => G.blit(g, im, x + dx, y + dy, { flip: f, ax: .5, ay: 1 });
      switch (e.type) {
        case 'token': g.drawImage(A.token[(t >> 3) & 3], x - 9, y - 9); break;
        case 'syl': { const s = e.word, w = G.width(s) + 9, yy = y + Math.round(Math.sin(t * .07 + e.x) * 3), k = (t >> 2) % 40; R(g, x - w / 2 - 1, yy - 8, w + 2, 17, INK); R(g, x - w / 2, yy - 7, w, 15, '#ffc928'); R(g, x - w / 2 + 1, yy - 6, w - 2, 13, '#fff8e0'); R(g, x - w / 2 + 1, yy + 5, w - 2, 2, '#e8d0a0'); G.text(g, s, x + .5, yy - 3, { align: 'center', color: '#a94f35' }); if (k < 10) g.drawImage(A.glint[k * .4 | 0], x - w / 2 + k * 3 - 6, yy - 14); break; }
        case 'monitor': put(A.monitor[(t & 31) < 5 ? 'static' : e.item], 0, 1); break;
        case 'spring': put(A.spring[e.c][e.f ? 1 : 0], 0, 1); break;
        case 'dash': { const k = (t >> 2) % 3; R(g, x - 20, y - 5, 40, 5, INK); R(g, x - 19, y - 5, 38, 4, '#2a4fc8'); for (let i = 0; i < 3; i++) { const c = i === k ? '#fff' : '#ffc928', X = x - 15 + i * 12; poly(g, [X, y - 9, X + 7, y - 9, X + 12, y - 4, X + 7, y, X, y, X + 5, y - 4], INK); poly(g, [X + 1, y - 8, X + 6, y - 8, X + 10, y - 4, X + 6, y - 1, X + 1, y - 1, X + 6, y - 4], c); } break; }
        case 'spikes': for (let i = 0; i < 4; i++) { const X = x - 12 + i * 8; poly(g, [X - 4, y + 1, X, y - 17, X + 4, y + 1], INK); poly(g, [X - 3, y, X, y - 14, X + 3, y], '#aab0d0'); G.line(g, X - 1, y - 6, X - 1, y - 1, '#fff'); } break;
        case 'lamp': g.drawImage(A.lamp[e.on ? 1 : 0], x - 10, y - 56); if (e.on) { const a = e.f * .3; g.drawImage(A.lampHead, x - 9 + Math.round(Math.sin(a) * 9), y - 57 - Math.round(Math.cos(a) * 9) + (e.f ? 9 : 9)); } break;
        case 'bumper': { const w = Math.round(Math.sin(t * .05 + e.x) * 2); g.drawImage(A.bumper[e.f ? 1 : 0], x - 20, y - 20 + w); break; }
        case 'flower': g.drawImage(A.flower[(t >> 4) & 1], x - 12, y - 36); break;
        case 'goal': { const s = e.f ? Math.cos(e.f * .35) : 1, w = Math.max(2, Math.abs(Math.round(50 * s))), im = e.f ? ((e.f * .35 / Math.PI + .5 | 0) & 1 ? A.sign.clawd : A.sign.doc) : e.on ? A.sign.clawd : A.sign.doc; R(g, x - 3, y - 26, 6, 27, INK); R(g, x - 2, y - 26, 4, 26, '#c9cce0'); R(g, x - 2, y - 26, 1, 26, '#fff'); R(g, x - 9, y - 3, 18, 4, '#6a7090'); g.drawImage(im, x - (w >> 1), y - 64, w, 40); break; }
        case 'roly': put(A.roly[(t >> 2) & 1], 0, 2, e.vx > 0); break;
        case 'buzz': put(A.buzz[(t >> 1) & 1], 0, 6, e.fd > 0); if (e.w > 25 && e.w < 45) G.disc(g, x + (e.fd > 0 ? 8 : -8), y + 5, (e.w - 25) / 5, t & 2 ? '#fff' : '#ff9a2a'); break;
        case 'fish': if ((e.k % 130) <= 92) { G.blit(g, A.fish[(t >> 3) & 1], x, y - 10, { ax: .5, ay: .5, rot: e.vy > 0 ? Math.PI : 0 }); } break;
        case 'regex': put(A.regex, 0, 0); for (let i = 0; i < 3; i++) { const a = e.t * .05 + i * TAU / 3; g.drawImage(A.aster[(t >> 3) & 1], Math.round(x + Math.cos(a) * 24 - 7), Math.round(y - 12 + Math.sin(a) * 24 - 7)); } break;
        case 'hop': put(A.hop[e.w > 0 ? 0 : 1], 0, 1, e.vx > 0); break;
      }
    }
    function drawPart(g, q, ox, oy) {
      const x = Math.round(q.x - ox), y = Math.round(q.y - oy), u = q.t / q.life; if (x < -40 || x > 296) return;
      if (q.kind === 'dust') { const r = 2 + u * 3; if (u < .8 || q.t & 1) { G.disc(g, x, y, r, '#fff'); G.disc(g, x + 1, y + 1, r * .6, '#d8dcec'); } } else if (q.kind === 'boom') g.drawImage(A.boom[Math.min(4, u * 5 | 0)], x - 19, y - 19); else if (q.kind === 'glint') g.drawImage(A.glint[Math.min(3, u * 4 | 0)], x - 6, y - 6);
      else if (q.kind === 'func') { const im = A.func[q.c][q.vy < 0 ? 0 : 1]; G.blit(g, im, x, y, { ax: .5, ay: 1, flip: q.vx < 0 }); } else if (q.kind === 'broken') g.drawImage(A.broken, x - 16, y - 13); else if (q.kind === 'z') G.text(g, 'Z', x + Math.sin(q.t * .1) * 3, y, { color: '#fff', outline: '#26121c' });
      else if (q.kind === 'ghost') { const s = A.hero[q.pose]; g.globalAlpha = .35 * (1 - u); G.blit(g, s[q.f % s.length], x, y - 9, { ax: .5, ay: .5, rot: q.a, flip: q.face < 0 }); g.globalAlpha = 1; }
    }
    function drawBoss(g, ox, oy) {
      const b = boss, x = Math.round(b.x - ox), y = Math.round(b.y - oy);
      if (b.capsule) { const c = b.capsule; g.drawImage(A.capsule[c.open ? 1 : 0], Math.round(c.x - ox - 32), Math.round(c.y - oy - 57)); }
      if (b.st === 'swing' && !b.dead) { const X = Math.sin(b.a), Y = Math.cos(b.a); for (let i = 1; i < 6; i++) { G.disc(g, x + X * i * 12, y + 14 + Y * i * 12, 4, INK); G.disc(g, x + X * i * 12, y + 14 + Y * i * 12, 3, '#aab0d0'); } g.drawImage(A.ball, Math.round(x + X * 76 - 19), Math.round(y + 12 + Y * 76 - 19)); }
      const hurt = b.flash && (b.flash >> 1) & 1, f = b.dead ? 2 : b.flash ? 2 : b.sayT && (b.sayT >> 3) & 1 ? 1 : 0; g.save(); g.translate(x, y); const face = b.st === 'charge' || b.st === 'aim' ? -b.side : b.dir; if (face > 0) g.scale(-1, 1);
      g.drawImage(A.doc[f], -23, -39); g.drawImage(A.pod[(t >> 2) & 1], -44, -12); if (hurt) { g.globalAlpha = .7; g.drawImage(b.w1 || (b.w1 = G.tint(A.doc[0], '#fff')), -23, -39); g.drawImage(b.w2 || (b.w2 = G.tint(A.pod[0], '#fff')), -44, -12); } g.restore();
      if (b.st === 'aim' && b.t > 30 && (t >> 3) & 1) G.text(g, '!', G.clamp(x, 12, 244), y - 50, { align: 'center', scale: 2, color: '#ffe34a', outline: '#e4302c' });
    }
    function world(g) {
      const sx = shake ? (t & 1 ? 2 : -2) : 0, ox = Math.round(cam.x) + sx, oy = Math.round(cam.y) + (shake ? (t & 2 ? 1 : -1) : 0), z = lvl.zone; backdrop(g, z, cam.x, cam.y, t);
      const c0 = Math.max(0, Math.floor(ox / W)), c1 = Math.min(Math.floor((lvl.W - 1) / W), Math.floor((ox + W) / W)); for (let i = c0; i <= c1; i++) g.drawImage(chunk(i), i * W - ox, -oy);
      for (const b of lvl.bridges) { if (b.x0 > ox + W || b.x0 + b.w < ox) continue; const n = Math.round(b.w / 12); G.line(g, b.x0 - ox - 2, b.by - oy - 18, b.x0 - ox + b.w + 2, b.by - oy - 14, '#5a2418'); for (const xx of [b.x0 - 3, b.x0 + b.w]) { R(g, xx - ox, b.by - oy - 22, 5, 24, INK); R(g, xx - ox + 1, b.by - oy - 21, 3, 22, '#c8703f'); } for (let i = 0; i < n; i++) { const X = b.x0 + (i + .5) * b.w / n; g.drawImage(A.log, Math.round(X - ox - 6), Math.round(b.y(X) - oy - 1)); } }
      for (const m of lvl.movers) { const x = Math.round(m.x0 - ox), y = Math.round(m.yy - oy); if (x > W || x < -60) continue; R(g, x - 1, y - 1, m.w + 2, 16, INK); if (z) { R(g, x, y, m.w, 14, '#5a50b8'); R(g, x, y, m.w, 2, '#e4deff'); for (let i = 0; i < m.w; i += 12) R(g, x + i, y + 4, 6, 4, '#ffc928'); R(g, x + 6, y + 15, 8, 3 + ((t >> 1) & 3), '#39d8c8'); R(g, x + m.w - 14, y + 15, 8, 3 + ((t >> 1) & 3), '#39d8c8'); } else { R(g, x, y, m.w, 14, '#cf6d45'); R(g, x, y, m.w, 5, '#7be04a'); R(g, x, y, m.w, 1, '#d2ff7a'); for (let i = 0; i < m.w; i += 16) R(g, x + i, y + 6, 8, 7, '#8f3f28'); } }
      for (const e of ents) if (!e.gone && e.x > ox - 60 && e.x < ox + W + 60) drawEnt(g, e, ox, oy);
      for (const l of loose) if (l.t < 180 || l.t & 2) g.drawImage(A.token[(l.t >> 2) & 3], Math.round(l.x - ox - 9), Math.round(l.y - oy - 9));
      if (boss) drawBoss(g, ox, oy);
      for (const q of parts) if (q.kind === 'ghost' || q.kind === 'broken') drawPart(g, q, ox, oy);
      if (p) { if (p.tube) { g.save(); drawHero(g, p.x - ox, p.y - oy); g.restore(); g.globalAlpha = .4; for (const d of [6, 7]) R(g, p.x - ox - 12, p.y - oy - 10 - d, 24, 1, '#fff'); g.globalAlpha = 1; } else drawHero(g, p.x - ox, p.y - oy); }
      for (const L of lvl.loops) if (p && !p.loop && Math.abs(L.x - p.x) < L.r + 60 && p.x > L.x) { const im = loopImg(L.r, z), s = im.width; g.drawImage(im, s / 2 + L.r * .55, 0, s / 2 - L.r * .55, s / 2 + L.r + 2, Math.round(L.x - ox + L.r * .55), Math.round(L.y - L.r - s / 2 - oy), s / 2 - L.r * .55, s / 2 + L.r + 2); }
      for (const s of shots) { const x = Math.round(s.x - ox), y = Math.round(s.y - oy); if (s.pop) G.blit(g, A.pop, x, y, { ax: .5, ay: .5 }); else { G.disc(g, x, y, 4, INK); G.disc(g, x, y, 3, t & 2 ? '#fff' : '#ff9a2a'); if (s.word) G.text(g, s.word, x, y - 12, { align: 'center', small: true, color: '#fff', shadow: INK }); } }
      for (const q of parts) if (q.kind !== 'ghost' && q.kind !== 'broken') drawPart(g, q, ox, oy);
      for (const q of pops) { const s = G.width(q.s) / 2 + 2; G.text(g, q.s, G.clamp(q.x - ox, s, W - s), Math.max(46, q.y - oy), { align: 'center', color: q.c, outline: INK }); }
      if (flash) { g.globalAlpha = flash / 14; R(g, 0, 0, W, H, '#fff'); g.globalAlpha = 1; }
    }
    const mmss = f => { const s = f / 60 | 0; return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
    function hud(g) {
      const o = { color: '#ffe34a', outline: INK }, w = { color: '#fff', outline: INK, align: 'right' }; G.text(g, 'SCORE', 8, 8, o); G.text(g, String(score), 92, 8, w); G.text(g, 'TIME', 8, 20, o); G.text(g, mmss(time), 92, 20, w); G.text(g, 'TOKENS', 8, 32, { color: tokens === 0 && (t >> 4) & 1 ? '#ff4a3a' : '#ffe34a', outline: INK }); G.text(g, String(tokens), 92, 32, w);
      g.drawImage(A.life, 6, H - 20); G.text(g, 'x' + lives, 28, H - 14, { color: '#fff', shadow: INK });
      if (act < 3) { const L = HAIKU[act], n = L.length; for (let i = 0; i < n; i++) { const x = W - 10 - (n - i) * 11, on = got[act][i]; R(g, x, 8, 10, 10, INK); R(g, x + 1, 9, 8, 8, on ? '#fff8e0' : '#2f4f9a'); if (on) G.text(g, L[i][0], x + 3, 10, { color: '#a94f35' }); } }
      else if (boss && !boss.dead) { R(g, W - 86, 7, 78, 10, INK); for (let i = 0; i < 8; i++) R(g, W - 84 + i * 9.4, 9, 8, 6, i < boss.hits ? (boss.flash & 2 ? '#fff' : '#e4302c') : '#4a2030'); G.text(g, 'DR. DEPRECATED', W - 8, 21, { align: 'right', small: true, color: '#fff', shadow: INK }); }
      if (boss && boss.sayT) { const s = G.wrap(boss.say, 26), n = s.split('\n').length, wd = G.width(s) + 12; R(g, 128 - wd / 2 - 1, 45, wd + 2, n * 10 + 8, INK); R(g, 128 - wd / 2, 46, wd, n * 10 + 6, '#f6eed4'); G.text(g, s, 128, 50, { align: 'center', color: '#4a2010' }); }
      if (demo) { if ((t >> 5) & 1) G.text(g, 'DEMO', 128, 60, { align: 'center', scale: 2, color: '#fff', outline: INK }); G.text(g, 'PRESS START TO DRIVE YOURSELF', 128, 190, { align: 'center', color: '#ffe34a', outline: INK }); }
    }
    function drawTitle(g) {
      const scroll = t * 1.4; backdrop(g, 0, scroll, 190, t); const cx = 128, cy = 98;
      const pat = drawTitle.pat || (drawTitle.pat = (() => { const [c, q] = G.canvas(512, 50), P = soilPattern(q, 0); for (let x = 0; x < 512; x++) column(q, 0, x, 6 + Math.round(Math.sin(x / 512 * TAU * 3) * 3), 50, x, P); return c; })()), o = Math.floor(scroll * 1.6) % 512; g.drawImage(pat, -o, 180); if (o > 256) g.drawImage(pat, 512 - o, 180);
      // the winged ring emblem
      const r = Math.min(62, t * 4); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const f = Math.sin(t * .06) * 3; poly(g, [cx + s * 44, cy - 18 + i * 12, cx + s * (112 - i * 14), cy - 32 + i * 14 + f, cx + s * (104 - i * 14), cy - 18 + i * 13 + f, cx + s * 44, cy - 2 + i * 10], i & 1 ? '#c9dcff' : '#fff'); G.line(g, cx + s * 44, cy - 18 + i * 12, cx + s * (112 - i * 14), cy - 32 + i * 14 + f, '#3a3f8a'); }
      G.disc(g, cx, cy, r + 4, '#1a1040'); G.disc(g, cx, cy, r + 2, '#ffc21e'); G.disc(g, cx, cy, r - 3, '#a94f20'); G.disc(g, cx, cy, r - 5, '#2f49c9'); if (r > 50) { G.disc(g, cx, cy + 5, r - 14, '#3f68e4'); for (let i = 0; i < 9; i++) R(g, cx - 40 + (i * 37) % 80, cy - 40 + (i * 23) % 60, 2, 2, '#bfd4ff'); }
      if (t > 14) { const y = cy + 44 - Math.min(1, (t - 14) / 12) * 14, wag = Math.sin(t * .16) * 3; const im = A.hero[t > 40 ? 'cheer' : 'spring'][0]; g.save(); g.beginPath(); g.rect(0, 0, 256, cy + 26); g.clip(); g.drawImage(im, cx - 66, y - 114 + 4, 132, 132); g.restore(); if (t > 40) { const hx = cx + 47, hy = cy - 30 + wag; R(g, hx - 5, hy + 2, 14, 13, INK); R(g, hx - 4, hy + 3, 12, 11, C.clay); R(g, hx - 4, hy + 3, 12, 2, C.clayLight); G.blit(g, A.token[(t >> 3) & 3], hx + 3, hy - 9, { scale: 2, ax: .5, ay: .5 }); } }
      const ly = t < 30 ? G.lerp(240, 116, t / 30) : 116; g.drawImage(LOGO, 128 - LOGO.width / 2, ly); if (t > 34) { R(g, 52, ly + 52, 152, 15, '#1a1040'); R(g, 54, ly + 53, 148, 13, '#e4302c'); R(g, 54, ly + 53, 148, 1, '#ff9a8a'); G.text(g, 'THE HEDGEHOG', 129, ly + 56, { align: 'center', color: '#fff', shadow: '#7a1420' }); }
      if (t > 60) { if ((t >> 4) & 1 || t % 2 < 0) G.text(g, 'PRESS ' + api.btn('start') + ' OR ' + api.btn('b'), 128, 190, { align: 'center', color: '#fff', outline: INK }); G.text(g, 'BEST ' + api.best(), 128, 203, { align: 'center', color: '#ffe34a', outline: INK }); G.text(g, '(C) 1991 CLAWDSOFT. BLOW HERE IF BLURRY.', 128, 216, { align: 'center', small: true, color: '#fff', shadow: INK }); }
      if (t < 22) { R(g, 0, 0, W, H, '#0008'); }
      if (unlocked && t > 60) G.text(g, 'STANZA SELECT UNLOCKED', 128, 6, { align: 'center', small: true, color: '#7dffb0', shadow: INK });
    }
    function drawCard(g) {
      world(g); hud(g); const k = t < 24 ? 1 - t / 24 : t > 96 ? (t - 96) / 22 : 0, x = Math.round(k * k * 300), n = act === 3 ? '7-7-7' : ['5', '7', '5'][act]; g.save();
      R(g, 0, 0, 58 - x * .6, H, INK); poly(g, [0, 0, 54 - x * .6, 0, 54 - x * .6, H, 0, H], '#e4302c'); for (let y = 0; y < H; y += 16) poly(g, [54 - x * .6, y, 64 - x * .6, y + 8, 54 - x * .6, y + 16], '#e4302c'); g.save(); g.translate(18 - x * .6, 214); g.rotate(-Math.PI / 2); G.text(g, 'SONNET', 0, 0, { scale: 4, color: '#ffc928', shadow: '#7a1420' }); g.restore();
      const nm = lvl.name; G.text(g, nm, 246 + x, 78, { align: 'right', scale: 2, color: '#fff', outline: INK }); G.text(g, act === 3 ? 'FINAL BOSS' : 'ZONE', 246 + x, 100, { align: 'right', scale: 2, color: '#ffe34a', outline: INK }); G.disc(g, 218 - x, 140, 21, INK); G.disc(g, 218 - x, 140, 19, '#2f49c9'); G.text(g, act === 3 ? '!' : String(act + 1), 219 - x, 131, { align: 'center', scale: 2.5 | 0, color: '#fff', outline: INK }); G.text(g, lvl.sub, 188 - x, 137, { align: 'right', color: '#fff', outline: INK });
      G.text(g, act === 3 ? 'POP HIM 8 TIMES' : 'FIND ' + n + ' SYLLABLES', 246 + x, 170, { align: 'right', color: '#7dffb0', outline: INK }); g.restore(); if (t < 8) { g.globalAlpha = 1 - t / 8; R(g, 0, 0, W, H, '#000'); g.globalAlpha = 1; }
    }
    function drawTally(g) {
      world(g); hud(g); const x = Math.round(Math.max(0, 1 - t / 24) ** 2 * 280); const s = act === 3 ? 'SONNET DEBUGGED THE DOCTOR' : 'SONNET GOT THROUGH ' + ['LINE ONE', 'LINE TWO', 'LINE THREE'][act]; G.text(g, s, 128 - x, 60, { align: 'center', color: '#fff', outline: INK });
      G.panel(g, 44 + x, 78, 168, 66, { fill: '#2f49c9', edge: '#ffe34a', line: INK }); tally.rows.forEach((r, i) => { G.text(g, r[0], 54 + x, 88 + i * 13, { color: '#ffe34a', shadow: INK }); G.text(g, String(r[1]), 202 + x, 88 + i * 13, { align: 'right', shadow: INK }); }); G.text(g, 'SCORE', 54 + x, 129, { color: '#fff', shadow: INK }); G.text(g, String(score), 202 + x, 129, { align: 'right', shadow: INK });
      if (act < 3) { const str = verse(act); G.text(g, str, 128 - x, 154, { align: 'center', color: tally.k === HAIKU[act].length ? '#7dffb0' : '#fff', outline: INK }); if (tally.k === HAIKU[act].length) G.text(g, 'PERFECT LINE!', 128 - x, 168, { align: 'center', color: '#ffe34a', outline: INK }); }
      if (tally.done && (t >> 4) & 1) G.text(g, api.btn('b') + ': CONTINUE', 128, 188, { align: 'center', color: '#fff', outline: INK });
    }
    function drawEnding(g) {
      const n = syls(), all = n === 17, e = endT; G.bands(g, 0, 0, W, 150, all ? ['#2a1a6a', '#5a2f9a', '#b04a9a', '#f07a7a', '#ffb06a', '#ffe0a0'] : ['#1a2a6a', '#3a4fa0', '#8a6ab0', '#e08a8a', '#ffc08a', '#ffe8b8']); G.disc(g, 128, 132, 34, '#fff0b8'); G.disc(g, 128, 132, 30, '#fff8dc');
      R(g, 0, 150, W, 16, all ? '#8a4a8a' : '#4a78b8'); const L = BG[0], o = (e * .2 | 0) % 512; g.drawImage(L.hill, -o, 76); if (o > 256) g.drawImage(L.hill, 512 - o, 76); const pat = drawTitle.pat; if (pat) g.drawImage(pat, 0, 164); else { drawTitle(g); return; } R(g, 0, 212, W, 12, '#8f3f28');
      for (let i = 0; i < 9; i++) { const X = 14 + i * 28 + Math.sin(e * .02 + i) * 6, J = Math.abs(Math.sin(e * .09 + i * 1.3)) * 14; if (Math.abs(X - 128) > 30) g.drawImage(A.func[i % 5][(e >> 3) & 1], Math.round(X - 9), Math.round(160 - J)); } const im = (all ? A.gold : A.hero)[e % 240 > 200 ? 'tap' : 'cheer'][(e >> 3) & 1]; g.drawImage(im, 128 - 44, 172 - 78, 88, 88); if (all) for (let i = 0; i < 5; i++) g.drawImage(A.glint[(e >> 3) + i & 3], 90 + (i * 31 + e) % 80, 100 + (i * 23) % 60);
      const show = a => verse(a);
      if (e < 760) { for (let a = 0; a < 3; a++) if (e > 50 + a * 90) G.text(g, show(a), 128, 16 + a * 14, { align: 'center', color: '#fff', outline: '#26121c' }); if (e > 330) G.text(g, all ? '17/17. A PERFECT HAIKU. CLAWD IS GOLDEN.' : n + '/17 SYLLABLES. THE CRITICS WANT MORE.', 128, 62, { align: 'center', small: true, color: all ? '#ffe34a' : '#ffd8c0', shadow: INK }); }
      else { const CR = [['DIRECTED BY', 'A MARKOV CHAIN'], ['HEDGEHOG CONSULTANT', 'A TERRACOTTA BLOCK'], ['LOOPS', 'WHILE(TRUE), BREAK'], ['PHYSICS', 'SINE, COSINE & HOPE'], ['QUILL WIG BY', 'MUM, FROM A DUSTER'], ['DR. DEPRECATED', 'STILL IN PRODUCTION'], ['NO FUNCTIONS WERE', 'HARMED, ONLY CALLED'], ['THANK YOU FOR', 'PLAYING. GO OUTSIDE?']], i = ((e - 760) / 150 | 0) % CR.length; G.text(g, CR[i][0], 128, 18, { align: 'center', small: true, color: '#ffe34a', shadow: INK }); G.text(g, CR[i][1], 128, 30, { align: 'center', color: '#fff', outline: INK }); }
      if (e > 330) { G.text(g, 'FINAL SCORE ' + score + (newBest ? ' NEW BEST!' : ''), 128, 192, { align: 'center', color: '#ffe34a', outline: INK }); if ((e >> 4) & 1) G.text(g, api.btn('start') + ': TITLE', 128, 208, { align: 'center', color: '#fff', outline: INK }); }
    }

    /* ================================================================ main loop */
    title();
    return {
      update() {
        t++;
        const go = api.pressed('start') || api.pressed('b');
        if (mode === 'title') {
          if (t === 34) { api.say('Sonnet!', { pitch: 1.3 }); api.sfx('powerup'); }
          if (go && t > 20) { api.sfx('select'); if (unlocked) { mode = 'select'; sel = 0; t = 0; } else newGame(); return; }
          if (t > 1000) { demo = true; score = 0; lives = 1; got = [[], [], []]; load(api.pick([0, 0, 2])); mode = 'play'; t = 0; api.music(levelTune()); }
        } else if (mode === 'select') {
          if (api.repeat('down')) { sel = (sel + 1) % 5; api.sfx('move'); } if (api.repeat('up')) { sel = (sel + 4) % 5; api.sfx('move'); } if (api.pressed('a') && t > 4) { api.sfx('back'); title(); return; } if (go && t > 4) { if (sel === 4) { api.sfx('secret'); sel = 4; blowMsg = 180; } else { api.sfx('select'); newGame(sel); } } if (blowMsg) blowMsg--;
        } else if (mode === 'card') { for (const m of lvl.movers) m.step(); if (t > 118 || (t > 40 && go)) { mode = 'play'; t = 0; } }
        else if (mode === 'play') {
          if (demo && (api.input.any() || t > 1500)) { title(); return; } readKeys(); bits(); if (hitstop) { hitstop--; return; } if (!lvl.end) time++; hero(); if (mode !== 'play') return; if (!p.dead) things(); if (mode !== 'play') return; if (boss) bossStep(); if (mode !== 'play') return; if (!p.dead) camera();
        } else if (mode === 'tally') {
          bits(); if (p && act < 3) { K.right = 1; if (p.x < lvl.W - 20) hero(); } if (t > 90 && !tally.done) { let any = 0; for (const r of tally.rows) { const d = Math.min(r[1], go ? 1e9 : Math.max(100, r[1] > 3000 ? 200 : 100)); r[1] -= d; score += d; if (d) any = 1; } if (any) { if (t % 3 === 0) api.sfx('blip'); } else { tally.done = t; api.sfx('coin'); } } else if (tally.done && (t - tally.done > 260 || (go && t - tally.done > 6))) nextAct();
        } else if (mode === 'over') {
          if (t % 60 === 0) { contT--; if (contT >= 0) api.sfx('blip'); } if (go && t > 30 && contT >= 0) { lives = 3; score = 0; api.sfx('select'); load(act, true); mode = 'card'; t = 0; api.music(levelTune()); } else if (contT < -3) title();
        } else if (mode === 'ending') { endT++; if (endT > 330 && go) title(); }
      },
      draw(g) {
        if (mode === 'title') drawTitle(g); else if (mode === 'card') drawCard(g); else if (mode === 'tally') drawTally(g); else if (mode === 'ending') drawEnding(g); else if (mode === 'play') { world(g); hud(g); if (p.dead > 60) { g.globalAlpha = Math.min(1, (p.dead - 60) / 40); R(g, 0, 0, W, H, '#000'); g.globalAlpha = 1; } }
        else if (mode === 'select') { backdrop(g, 1, t, 190, t); G.panel(g, 26, 16, 204, 192, { fill: '#1a1040', edge: '#ff4fa8', line: INK }); G.text(g, 'STANZA SELECT', 128, 26, { align: 'center', scale: 2, color: '#ffe34a', outline: INK }); ['IAMBIC HILLS  LINE 1', 'IAMBIC HILLS  LINE 2', 'RHYME PLANT   LINE 3', 'DR. DEPRECATED', 'SOUND TEST'].forEach((s, i) => G.text(g, (i === sel ? '> ' : '  ') + s, 46, 72 + i * 16, { color: i === sel ? '#7dffb0' : '#fff', outline: INK })); G.text(g, blowMsg ? 'SOUND TEST RESULT: YES, THERE IS SOUND.' : 'YOU FOUND THE MENU FROM THE MAGAZINE', 128, 170, { align: 'center', small: true, color: '#ffb0e0', shadow: INK }); G.text(g, api.btn('b') + ' = GO   ' + api.btn('a') + ' = BACK', 128, 190, { align: 'center', outline: INK }); }
        else if (mode === 'over') { R(g, 0, 0, W, H, '#120a24'); for (let i = 0; i < 40; i++) R(g, (i * 97) % W, (i * 61) % H, 1, 1, '#5a4a8a'); const k = Math.min(1, t / 40); G.text(g, 'GAME', 128 - (1 - k) * 200 - 34, 40, { align: 'center', scale: 3, color: '#ffe34a', outline: '#7a1420' }); G.text(g, 'OVER', 128 + (1 - k) * 200 + 42, 40, { align: 'center', scale: 3, color: '#ffe34a', outline: '#7a1420' }); if (contT >= 0) { g.drawImage(A.hero[contT < 4 ? 'sleep' : 'tap'][(t >> 4) & 1], 128 - 44, 82, 88, 88); G.text(g, 'CONTINUE? ' + contT, 128, 76, { align: 'center', color: '#fff' }); G.text(g, api.btn('b') + ': RETRY FROM LAST CONTEXT', 128, 180, { align: 'center', color: '#7dffb0' }); G.text(g, 'CONTEXT WINDOW IS RUNNING OUT', 128, 198, { align: 'center', small: true, color: '#8f86d8' }); } else { g.drawImage(A.hero.sleep[(t >> 5) & 1], 128 - 44, 82, 88, 88); G.text(g, 'CONVERSATION ENDED', 128, 180, { align: 'center', color: '#fff' }); } G.text(g, 'SCORE ' + score + (newBest ? '  NEW BEST!' : ''), 128, 210, { align: 'center', small: true, color: '#fff' }); }
      },
      canPause() { return mode === 'play' && !demo && !(p && p.dead); },
      cheat(id) { if (id === 'konami') { if ((mode === 'play' && p && !p.dead) || mode === 'card') { goSuper(); api.music(SONGS.star); } else superNext = true; api.toast('Clawd ate the quill wig. SUPER SONNET armed.'); } if (id === 'select') { unlocked = true; if (mode === 'title') { t = Math.max(t, 61); } else if (mode !== 'play') title(); else { title(); } } },
      debug: {
        goto(n) {
          if (n === 'title') title(); else if (n === 'play') { newGame(0); mode = 'play'; t = 0; } else if (/^act\d$/.test(n)) { newGame(+n[3] - 1); mode = 'play'; t = 0; } else if (n === 'boss') { newGame(3); mode = 'play'; t = 0; } else if (n === 'win') { newGame(3); got = [[1, 1, 1, 1, 1], [1, 1, 0, 1, 1, 0, 1], [1, 1, 1, 1, 1]]; mode = 'tally'; makeTally(); score = 43210; } else if (n === 'ending') { got = HAIKU.map(l => l.map(() => 1)); act = 3; nextAct(); } else if (n === 'lose') { newGame(0); mode = 'play'; lives = 1; tokens = 0; die(); } else if (n === 'demo') { t = 1000; mode = 'title'; } else if (n === 'select') { unlocked = true; mode = 'select'; t = 0; }
          else if (/^x\d+$/.test(n)) { const x = +n.slice(1), y = lvl.main.y(x); p.x = x; p.y = isNaN(y) ? 100 : y; p.ground = !isNaN(y); p.surf = lvl.main; p.gs = 0; p.a = lvl.main.ang(x); p.loop = null; cam.x = x - 120; cam.y = p.y - 130; }
        },
        bot() { return mode === 'play' ? pilot() : {}; },
        set(o) { Object.assign(p, o.p || {}); if (o.tokens != null) tokens = o.tokens; if (o.lives) lives = o.lives; },
        map(n) { load(n); const [c, g] = G.canvas(lvl.W / 2, lvl.H / 2); g.scale(.5, .5); R(g, 0, 0, lvl.W, lvl.H, '#7cc0fa'); t = 0; for (let i = 0; i * W < lvl.W; i++) g.drawImage(chunk(i), i * W, 0); for (const e of ents) drawEnt(g, e, 0, 0); for (const b of lvl.bridges) R(g, b.x0, b.by, b.w, 6, '#b0673a'); for (const m of lvl.movers) R(g, m.x0, m.yy, m.w, 10, '#fff'); return c.toDataURL(); },
        scan() { // only what a player can see: things on screen, pits on screen, the boss
          if (!p || !lvl) return null; const on = x => x > cam.x - 10 && x < cam.x + W + 10, solid = x => !isNaN(lvl.main.y(x)) || lvl.bridges.some(q => !isNaN(q.y(x))); let pit = null; for (let x = p.x; x < cam.x + W; x += 4) if (!solid(x)) { let e = x; while (e < cam.x + W && !solid(e)) e += 4; pit = [x, e]; break; }
          return { ents: ents.filter(e => !e.gone && on(e.x)).map(e => ({ type: e.type, x: e.x, y: e.y })), pit, movers: lvl.movers.filter(m => on(m.x0) || on(m.x0 + m.w)).map(m => ({ x: m.x0, w: m.w, y: m.yy })), shots: shots.map(s => ({ x: s.x, y: s.y, pop: s.pop })), boss: boss && { x: boss.x, y: boss.y, a: boss.a, st: boss.st, flash: boss.flash, dead: boss.dead, side: boss.side, cap: boss.capsule && boss.capsule.x, capY: boss.capsule && boss.capsule.y }, on: p.surf && p.surf.kind, inv: p.inv, hurt: p.hurt, ball: p.ball, tube: !!p.tube };
        },
        state() { return { mode, act, t, score, lives, tokens, time, syl: syls(), x: p ? Math.round(p.x) : 0, y: p ? Math.round(p.y) : 0, gs: p ? +p.gs.toFixed(2) : 0, ys: p ? +p.ys.toFixed(2) : 0, ground: p && p.ground, loop: !!(p && p.loop), dead: p ? p.dead : 0, W: lvl ? lvl.W : 0, H: lvl ? lvl.H : 0, hits: boss ? boss.hits : null, bst: boss ? boss.st : null, bdead: boss ? boss.dead : 0 }; }
      }
    };
  }
});
})();
