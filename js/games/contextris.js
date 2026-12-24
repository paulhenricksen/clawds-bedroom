/* CONTEXTRIS - the game that came with the Haiku Boy (the handheld on the bed).
   Four shades of pea soup, seven pieces of context, one window to keep tidy. */
(() => {
const G = SS.G, R = G.rect;
const D0 = '#0f380f', D1 = '#306230', L1 = '#8bac0f', L0 = '#9bbc0f'; // darkest .. lightest. Nothing else is allowed on this screen.
const COLS = 10, ROWS = 18, CELL = 8, WX = 16;

/* pieces: cells for rotation 0 inside an n x n box; other rotations are computed */
const SHAPES = [
  { n: 4, c: [[0, 1], [1, 1], [2, 1], [3, 1]] }, { n: 2, c: [[0, 0], [1, 0], [0, 1], [1, 1]] }, { n: 3, c: [[1, 0], [0, 1], [1, 1], [2, 1]] },
  { n: 3, c: [[1, 0], [2, 0], [0, 1], [1, 1]] }, { n: 3, c: [[0, 0], [1, 0], [1, 1], [2, 1]] }, { n: 3, c: [[0, 0], [0, 1], [1, 1], [2, 1]] }, { n: 3, c: [[2, 0], [0, 1], [1, 1], [2, 1]] }
].map(s => { const r = [s.c]; for (let i = 1; i < 4; i++) r.push(r[i - 1].map(([x, y]) => [s.n - 1 - y, x])); return { n: s.n, r }; });
const KICKS = [[0, 0], [-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1], [-2, 0], [2, 0], [0, -2]];
const SPEED = [44, 39, 35, 31, 27, 24, 21, 18, 15, 13, 11, 9, 7, 5, 4, 3];
const CLEAR = ['', 'TRIM', 'SUMMARIZE', 'SUMMARIZE!', '/COMPACT'], PTS = [0, 40, 100, 300, 1200];
const HAIKU = ['Blocks fall like questions\nI answered every single\none in the wrong place', 'The window is full\nI remember the first line\nbut not the middle', 'A long, skinny piece\nwould have fixed everything, but\nit came yesterday', 'Please start a new chat\nthe old one has become tall\nand a bit wobbly'];

/* ---- music: polka bass, oom-pah chords and home-made folk tunes */
const N = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'], nn = m => N[m % 12] + (Math.floor(m / 12) - 1);
const tri = s => { const m = s.endsWith('m'), r = N.indexOf(m ? s.slice(0, -1) : s); return [r, r + (m ? 3 : 4), r + 7]; };
const polka = cs => cs.split(' ').map(c => { const [r, , f] = tri(c), a = nn(48 + r - (r > 6 ? 12 : 0)), b = nn(48 + f - 12); return `${a}:2 -:2 ${b}:2 -:2 ${a}:2 -:2 ${b}:2 -:2`; }).join(' | ');
const pah = cs => cs.split(' ').map(c => { const k = tri(c).map(x => nn(60 + x)).join('+'); return `-:2 ${k}:2 -:2 ${k}:2 -:2 ${k}:2 -:2 ${k}:2`; }).join(' | ');
const folk = (bpm, cs, lead, drums) => ({ bpm, ch: [{ wave: 'pulse25', vol: .15, notes: lead }, { wave: 'tri', vol: .25, notes: polka(cs) }, { wave: 'pulse12', vol: .05, notes: pah(cs), pluck: 1 }, { wave: 'drums', vol: .11, notes: drums }] });
const PLAY = folk(146, 'Dm Dm A A Dm Gm A Dm F C Gm A F C A Dm', 'D5:2 F5 A5 F5 D5:4 A4 | D5:2 E5 F5 G5 A5:8 | G5:2 E5 C#5 E5 G5:4 E5 | A5:2 G5 F5 E5 C#5:8 | D5:2 F5 A5 F5 D6:4 A5 | Bb5:2 A5 G5 F5 G5:8 | A5:2 G5 F5 E5 C#5:4 E5 | D5:4 D5:2 D5 D5:8 | F5:6 G5:2 A5:4 C6 | G5:6 A5:2 G5:8 | Bb5:6 A5:2 G5:4 F5 | E5:4 F5 E5 C#5 | C6:6 A5:2 F5:4 A5 | G5:6 F5:2 E5:4 C5 | A4:2 C#5 E5 G5 F5:4 E5 | D5:4 A4 D5:8', 'k:2 h s h');
const FAST = { ...PLAY, bpm: 184 };
const TITLE = folk(108, 'Am Dm E Am C G E Am', 'A4:4 C5:2 B4 A4:4 E5 | F5:4 E5:2 D5 A4:8 | B4:4 D5:2 C5 B4:4 G#4 | A4:4 C5 A4:8 | E5:4 G5:2 F5 E5:4 C5 | D5:4 F5:2 E5 D5:4 B4 | G#4:2 B4 E5 D5 C5:4 B4 | A4:12 -:4', 'k:4 h s h');
const PARTY = folk(176, 'G G C D G Em D G', 'G5:2 G5 D5 G5 B5:4 G5 | B5:2 A5 G5 A5 B5:8 | C6:2 B5 A5 G5 E5:4 G5 | F#5:2 G5 A5 B5 A5:8 | G5:2 G5 D5 G5 B5:4 D6 | E6:2 D6 B5 G5 E5:8 | F#5:2 A5 D6 C6 B5:4 A5 | G5:4 D5:2 D5 G5:8', 'k:2 h s h');

let tiles = null;
function makeTiles() {
  if (tiles) return tiles; const mk = rows => G.sprite(rows, { 0: D0, 1: D1, 2: L1, 3: L0 });
  return tiles = [
    mk(['00000000', '01111110', '01333310', '01311210', '01311210', '01322210', '01111110', '00000000']), mk(['00000000', '03333320', '03000020', '03033020', '03033020', '03000020', '02222220', '00000000']),
    mk(['00000000', '03333320', '03222210', '03222210', '03222210', '03222210', '02111110', '00000000']), mk(['00000000', '03232320', '02323230', '03232320', '02323230', '03232320', '02323230', '00000000']),
    mk(['00000000', '01111110', '01000010', '01033010', '01033010', '01000010', '01111110', '00000000']), mk(['00000000', '02222220', '02111120', '02100120', '02100120', '02111120', '02222220', '00000000']),
    mk(['00000000', '03111130', '01311310', '01133110', '01133110', '01311310', '03111130', '00000000']), mk(['10101010', '00000001', '10000000', '00000001', '10000000', '00000001', '10000000', '01010101'].map(r => r.replace(/0/g, '.'))),
    mk(['11111112', '11111112', '11111112', '22222222', '11121111', '11121111', '11121111', '22222222'])
  ];
}
const clawd = (g, x, y, o) => G.clawd(g, x, y, { color: D1, eyeColor: L0, ...o });
function bigTitle(g, s, x, y, k) { G.text(g, s, x, y, { align: 'center', scale: k, color: L0, outline: D0 }); }

SS.register({
  id: 'contextris', title: 'Contextris', homage: 'the block game every handheld came with', year: 1990, genre: 'Puzzle', plastic: '#9a9a8c', hidden: true, screen: { w: 160, h: 144 },
  blurb: 'From the makers of a much larger window! Stack context, clear lines, and never, ever ask where the long one is.',
  controls: [['left/right', 'Move'], ['b', 'Turn'], ['a', 'Turn back'], ['down', 'Fall faster'], ['up', 'Drop'], ['select', 'Keep this piece for later']],
  cheats: [{ id: 'compact', code: 'select select left right a', name: 'Free /compact: squash the bottom 4 rows' }],
  label(g, w, h) {
    const t = makeTiles(); g.imageSmoothingEnabled = false; R(g, 0, 0, w, h, L0); for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) if ((x + y) % 32 === 0) R(g, x, y, 16, 16, L1);
    const H = [2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 2]; H.forEach((n, i) => { for (let j = 0; j < n; j++) g.drawImage(t[(i * 3 + j * 2) % 7], i * 24 - 4, h - 16 - (j + 1) * 24, 24, 24); });
    for (const [x, y] of SHAPES[2].r[2]) g.drawImage(t[2], 158 + x * 24, 62 + y * 24, 24, 24); clawd(g, 74, 122, { scale: 5, pose: 'cheer', eyes: 'big' });
    R(g, 0, 8, w, 44, D0); R(g, 0, 11, w, 38, D1); G.text(g, 'CONTEXTRIS', w / 2, 17, { align: 'center', scale: 4, color: L0, shadow: D0 }); R(g, 0, h - 16, w, 16, D0); G.text(g, 'HAIKU BOY  *  5-7-5 IN 1', w / 2, h - 12, { align: 'center', color: L0 });
  },

  create(api) {
    const T = makeTiles(), W = api.W, H = api.H;
    let scene = 'title', t = 0, mode = 0, start = 0, idle = 0, link = 0, demo = false, blank = 0, haiku = 0, isBest = false;
    let grid, cur, next, hold, canHold, bag, score, lines, level, grav, lock, resets, clearing, popup, shake, longs, overT, winT, plan, combo, drops = [], pid = 0, soft = true, guard = 0, early = 0;
    const sfx = o => { if (!demo) api.tone(o); }, cells = p => SHAPES[p.k].r[p.r].map(([x, y]) => [p.x + x, p.y + y]);
    const fits = p => cells(p).every(([x, y]) => x >= 0 && x < COLS && y < ROWS && (y < 0 || grid[y][x] < 0));
    const goal = () => mode === 0 ? 40 : 0;
    function draw7() { if (longs > 0) { longs--; return 0; } if (!bag.length) { bag = [0, 1, 2, 3, 4, 5, 6]; for (let i = 6; i > 0; i--) { const j = api.irand(0, i);[bag[i], bag[j]] = [bag[j], bag[i]]; } } return bag.pop(); }
    function spawn(k) { cur = { k, r: 0, x: k === 1 ? 4 : 3, y: k === 0 ? -1 : 0 }; grav = 0; lock = 0; resets = 0; plan = null; pid++; soft = demo || !api.held('down'); /* let go before rushing the next one, like the real handheld */ if (!fits(cur)) { cur.y--; if (!fits(cur)) { gameOver(); return; } }
      if (early) { const d = early; early = 0; turn(d); } }
    function newGame(asDemo) { demo = !!asDemo; grid = Array.from({ length: ROWS }, () => Array(COLS).fill(-1)); bag = []; longs = 0; score = 0; lines = 0; level = asDemo ? 4 : start; hold = -1; canHold = true; clearing = null; popup = null; shake = 0; combo = 0; drops = []; pid = guard = early = 0; next = draw7(); spawn(draw7()); go('play'); if (!demo) api.music(PLAY); }
    function go(s) { scene = s; t = 0; blank = 8; }
    function toTitle() { demo = false; idle = 0; link = 0; go('title'); api.music(TITLE); }
    function gameOver() { if (demo) return toTitle(); go('over'); overT = 0; api.music(null); api.sfx('die'); haiku = api.irand(0, HAIKU.length - 1); isBest = api.score(score); }
    const full = () => { let top = ROWS; for (let y = 0; y < ROWS; y++) if (grid[y].some(c => c >= 0)) { top = y; break; } let n = 0; for (const r of grid) for (const c of r) if (c >= 0) n++; return Math.min(99, Math.round(((ROWS - top) / ROWS * .75 + n / (ROWS * COLS) * .5) * 100)); };

    function tryMove(dx, dy) { const p = { ...cur, x: cur.x + dx, y: cur.y + dy }; if (!fits(p)) return false; cur = p; if (dx && resets < 12) { lock = 0; resets++; } return true; }
    function turn(d) { const r = (cur.r + d + 4) % 4; for (const [x, y] of KICKS) { const p = { ...cur, r, x: cur.x + x, y: cur.y + y }; if (fits(p)) { cur = p; if (resets < 12) { lock = 0; resets++; } sfx({ wave: 'pulse25', f: 620, f2: 880, d: .05, v: .16 }); return; } } sfx({ wave: 'square', f: 150, d: .04, v: .1 }); }
    const ghostY = () => { const p = { ...cur }; while (fits(p)) p.y++; return p.y - 1; };
    function swap() { if (!canHold) { sfx({ wave: 'square', f: 150, d: .06, v: .14 }); return; } const k = cur.k; if (hold < 0) { hold = k; const n = next; next = draw7(); spawn(n); } else { const h = hold; hold = k; spawn(h); } canHold = false; sfx({ wave: 'pulse12', f: 440, f2: 700, d: .08, v: .16 }); }
    function settle() {
      for (const [x, y] of cells(cur)) if (y >= 0) grid[y][x] = cur.k; canHold = true; sfx({ wave: 'noise', f: 1800, f2: 500, d: .07, v: .28 }); sfx({ wave: 'sine', f: 130, f2: 60, d: .08, v: .3 });
      if (cells(cur).every(([, y]) => y < 0)) return gameOver();
      const rows = []; grid.forEach((r, y) => { if (r.every(c => c >= 0)) rows.push(y); });
      if (rows.length) {
        clearing = { rows, t: 0 }; cur = null; combo++; const n = rows.length, up = start + Math.floor((lines + n) / 5); popup = { s: CLEAR[n], sub: up > level ? 'LEVEL ' + up : n === 4 ? 'CONTEXT FREED' : combo > 1 ? 'COMBO x' + combo : '', t: n === 4 ? 58 : 36 }; // said while nothing is falling, so it never hides a piece for long
        if (n === 4) { [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => sfx({ wave: 'pulse25', f: 330 * 2 ** (s / 12), d: .12, v: .2, delay: i * .05 })); shake = 14; } else for (let i = 0; i < n + 1; i++) sfx({ wave: 'pulse25', f: 440 * 2 ** (i * 4 / 12), d: .1, v: .18, delay: i * .06 }); }
      else { combo = 0; const n = next; next = draw7(); spawn(n); }
    }
    function finishClear() {
      const n = clearing.rows.length, was = level; for (const y of clearing.rows) { grid.splice(y, 1); grid.unshift(Array(COLS).fill(-1)); } clearing = null; lines += n; score += PTS[n] * (level + 1) + (combo > 1 ? 20 * combo * (level + 1) : 0); level = Math.max(level, start + Math.floor(lines / 5));
      if (level > was) { [0, 5, 9, 12].forEach((s, i) => sfx({ wave: 'tri', f: 523 * 2 ** (s / 12), d: .1, v: .28, delay: .1 + i * .07 })); }
      if (!demo && goal() && lines >= goal()) { isBest = api.score(score); winT = 0; go('win'); api.music(PARTY); return; }
      const k = next; next = draw7(); spawn(k);
    }
    /* a small brain for the demo: try every landing spot, dislike holes and towers */
    function think() {
      let best = null; for (let r = 0; r < 4; r++) for (let x = -2; x < COLS; x++) {
        const p = { k: cur.k, r, x, y: cur.y }; if (!fits(p)) continue; while (fits(p)) p.y++; p.y--; const g = grid.map(q => q.slice()); let ok = true; for (const [cx, cy] of cells(p)) if (cy < 0) ok = false; else g[cy][cx] = p.k; if (!ok) continue;
        const kept = g.filter(q => q.some(c => c < 0)), cl = ROWS - kept.length; while (kept.length < ROWS) kept.unshift(Array(COLS).fill(-1)); let holes = 0, sum = 0, bump = 0, last = -1; for (let c = 0; c < COLS; c++) { let top = ROWS; for (let y = 0; y < ROWS; y++) if (kept[y][c] >= 0) { if (top === ROWS) top = y; } else if (top < ROWS) holes++; const h = ROWS - top; sum += h; if (last >= 0) bump += Math.abs(h - last); last = h; }
        const v = cl * .76 - sum * .51 - holes * .9 - bump * .18; if (!best || v > best.v) best = { v, r, x };
      } return best || { r: 0, x: cur.x };
    }
    function control() { // -> what the player wants this tick
      if (!demo) return { l: api.repeat('left', 11, 3), r: api.repeat('right', 11, 3), d: soft && api.held('down'), u: api.pressed('up') && !guard, b: api.pressed('b'), a: api.pressed('a'), h: api.pressed('select') || api.pressed('y') || api.pressed('x') };
      if (t % 5) return {}; if (!plan) plan = think(); if (cur.r !== plan.r) return { b: true }; if (cur.x < plan.x) return { r: true }; if (cur.x > plan.x) return { l: true }; return { d: true, u: t % 3 === 0 };
    }
    function playStep() {
      if (shake > 0) shake--; if (popup && --popup.t <= 0) popup = null; drops = drops.filter(d => --d.t > 0);
      if (guard > 0) guard--;
      if (clearing) { if (!demo) { if (api.pressed('b')) early = 1; if (api.pressed('a')) early = -1; } if (++clearing.t >= (clearing.rows.length === 4 ? 40 : 26)) finishClear(); return; } if (!cur) return;
      if (!soft && !api.held('down')) soft = true; const c = control(); if (c.h) { swap(); return; } if (c.b) turn(1); if (c.a) turn(-1);
      if (c.l && tryMove(-1, 0)) sfx({ wave: 'square', f: 330, d: .025, v: .1 }); if (c.r && tryMove(1, 0)) sfx({ wave: 'square', f: 330, d: .025, v: .1 });
      if (c.u) { const y = ghostY(), n = y - cur.y; for (const [cx, cy] of cells(cur)) drops.push({ x: cx, y0: Math.max(0, cy), y1: cy + n, t: 8 }); cur.y = y; score += n * 2; shake = 4; settle(); return; }
      const grounded = !fits({ ...cur, y: cur.y + 1 });
      if (grounded) { grav = 0; if (++lock > 30 || (c.d && lock > 8)) { settle(); guard = 12; } } // the guard: a drop meant for the piece that just locked must not throw the next one
      else { const sp = c.d ? Math.min(3, SPEED[Math.min(level, SPEED.length - 1)]) : SPEED[Math.min(level, SPEED.length - 1)]; if (++grav >= sp) { grav = 0; cur.y++; if (c.d) { score++; } lock = 0; } }
      if (scene === 'play' && !demo && t % 30 === 0) api.music(full() > 78 ? FAST : PLAY);
    }

    /* ------------------------------------------------ drawing */
    const box = (g, x, y, w, h) => { R(g, x, y, w, h, D0); R(g, x + 1, y + 1, w - 2, h - 2, L0); R(g, x + 2, y + 2, w - 4, h - 4, D1); R(g, x + 3, y + 3, w - 6, h - 6, L0); }, sm = (g, s, x, y, c = D0, a) => G.text(g, s, x, y, { small: true, color: c, align: a });
    const stitch = (g, y) => { for (let x = 0; x < W; x += 16) { R(g, x, y, 16, 8, D0); for (const [a, b] of [[7, 1], [6, 2], [8, 2], [5, 3], [9, 3], [6, 4], [8, 4], [7, 5]]) R(g, x + a, y + b, 1, 1, L0); R(g, x + 7, y + 3, 1, 1, L1); R(g, x + 1, y + 2, 1, 3, L1); R(g, x + 14, y + 2, 1, 3, L1); R(g, x, y + 3, 3, 1, L1); R(g, x + 13, y + 3, 3, 1, L1); } };
    const piece = (g, k, cx, cy, s) => { const c = SHAPES[k].r[0], xs = c.map(p => p[0]), ys = c.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1; for (const [x, y] of c) g.drawImage(T[k], Math.round(cx - w * s / 2 + (x - x0) * s), Math.round(cy - h * s / 2 + (y - y0) * s), s, s); };
    const [back, bg] = G.canvas(W, H); // the bricks, the dots and the empty boxes never change: paint them once
    R(bg, 0, 0, W, H, L1); for (let y = 0; y < H; y += 4) for (let x = (y >> 2) & 1 ? 2 : 0; x < W; x += 4) R(bg, x, y, 1, 1, L0);
    for (let y = 0; y < H; y += 8) { bg.drawImage(T[8], 8, y); bg.drawImage(T[8], 96, y); R(bg, 0, y, 8, 8, D0); R(bg, 3, y + 2, 2, 4, L1); R(bg, 2, y + 3, 4, 2, L1); } R(bg, 15, 0, 1, H, D0); R(bg, 96, 0, 1, H, D0); R(bg, 104, 0, 1, H, D0); R(bg, WX, 0, 80, H, L0);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if ((x + y) % 2 === 0) R(bg, WX + x * CELL + 4, y * CELL + 4, 1, 1, L1); for (const [y, h] of [[1, 20], [22, 25], [48, 32], [81, 22], [104, 39]]) box(bg, 107, y, 51, h);
    function drawPlay(g) {
      g.drawImage(back, 0, 0); const sy = shake > 0 ? (shake >> 1) & 1 : 0;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const c = grid[y][x]; if (c >= 0) g.drawImage(T[c], WX + x * CELL, y * CELL + sy); }
      if (pid <= 4 && !lines && !demo && scene === 'play') [[api.btn('b'), 'TURN'], ['UP', 'DROP'], ['DOWN', 'FASTER'], [api.btn('select'), 'HOLD']].forEach(([k, s], i) => { sm(g, k, WX + 34, 50 + i * 9, D0, 'right'); sm(g, s, WX + 41, 50 + i * 9, D1); }); // printed on the back wall for the first few pieces
      for (const d of drops) R(g, WX + d.x * CELL + 3, d.y0 * CELL, d.t > 4 ? 2 : 1, (d.y1 - d.y0) * CELL, L1);
      if (scene === 'play' && cur) { const gy = ghostY(); if (gy !== cur.y) for (const [x, y] of cells({ ...cur, y: gy })) if (y >= 0) g.drawImage(T[7], WX + x * CELL, y * CELL); const blink = lock > 14 && (t >> 1) & 1; for (const [x, y] of cells(cur)) if (y >= 0) { g.drawImage(T[cur.k], WX + x * CELL, y * CELL); if (blink) R(g, WX + x * CELL + 2, y * CELL + 2, 4, 4, L0); } }
      if (clearing) { const k = clearing.t; for (const y of clearing.rows) { if (k < 14) { if ((k >> 2) & 1) R(g, WX, y * CELL, 80, 8, D0); } else { const w = Math.min(40, (k - 13) * 4); R(g, WX + 40 - w, y * CELL, w * 2, 8, L0); } } }
      // side panel
      sm(g, 'SCORE', 112, 4); G.text(g, score, 154, 10, { align: 'right', color: D0 }); sm(g, 'LEVEL', 112, 27); G.text(g, level, 154, 26, { align: 'right', color: D0 }); sm(g, 'LINES', 112, 38); sm(g, goal() ? lines + '/' + goal() : lines, 154, 38, D0, 'right');
      sm(g, 'NEXT', 112, 52); if (next != null) piece(g, next, 133, 67, 8); sm(g, 'HOLD', 112, 85); if (hold >= 0) piece(g, hold, 143, 92, 5); else sm(g, api.btn('select'), 143, 90, D1, 'center');
      const f = full(); sm(g, 'CONTEXT', 112, 108); sm(g, f + '% FULL', 112, 115, f > 78 && (t >> 3) & 1 ? L1 : D0); R(g, 111, 122, 43, 5, D0); R(g, 112, 123, 41, 3, L0); R(g, 112, 123, Math.round(41 * f / 100), 3, f > 78 && (t >> 2) & 1 ? D0 : D1); clawd(g, 145, 140, { pose: f > 78 ? 'hurt' : popup && popup.s === '/COMPACT' ? 'cheer' : (t >> 4) & 7 ? 'stand' : 'duck', frame: t >> 3 }); sm(g, f > 90 ? 'EEK' : f > 78 ? 'UM' : f > 50 ? 'HMM' : 'OK', 113, 133, D1);
      if (popup) { const big = popup.s === '/COMPACT', y = 44, w = 74, h = popup.sub ? 25 : 16; R(g, WX + 3, y - 1, w, h + 2, D0); R(g, WX + 4, y, w - 2, h, big && (t >> 2) & 1 ? L0 : L1); G.text(g, popup.s, WX + 40, y + 5, { align: 'center', color: D0 }); if (popup.sub) sm(g, popup.sub, WX + 40, y + 16, D0, 'center'); }
      if (demo) { R(g, WX, 0, 80, 9, D0); if ((t >> 4) & 1) sm(g, 'DEMO - PRESS A KEY', WX + 40, 2, L0, 'center'); }
    }
    const [town, tg] = G.canvas(W, 64); let lit = -1;
    function skyline(g, y) { if (lit !== t >> 5) { lit = t >> 5; tg.clearRect(0, 0, W, 64); towers(tg, 64); } g.drawImage(town, 0, y - 64); }
    function towers(g, y) { // a data centre with ambitions
      for (const [x, w, h, k] of [[0, 18, 26, 0], [16, 14, 40, 1], [30, 22, 20, 0], [108, 16, 24, 0], [122, 18, 44, 1], [140, 20, 30, 0]]) { R(g, x, y - h, w, h, D1); R(g, x, y - h, 1, h, D0); for (let yy = y - h + 4; yy < y - 3; yy += 5) for (let xx = x + 3; xx < x + w - 2; xx += 4) R(g, xx, yy, 2, 2, (xx * 7 + yy * 3 + (t >> 5)) % 5 ? L1 : L0); if (k) { const c = x + (w >> 1); for (let i = 0; i < 12; i++) { const ww = [1, 1, 1, 3, 5, 7, 8, 8, 7, 6, 5, 6][i]; R(g, c - ww, y - h - 12 + i, ww * 2, 1, i % 3 === 2 ? L1 : D1); } R(g, c - 1, y - h - 17, 2, 6, D0); } }
    }
    const [front, fg] = G.canvas(W, H); R(fg, 0, 0, W, H, L0); G.disc(fg, 80, 60, 34, L1); R(fg, 0, 112, W, 32, D0); stitch(fg, 0);
    function drawTitle(g) {
      g.drawImage(front, 0, 0); for (let i = 0; i < 10; i++) { const x = (i * 53) % 160, y = (i * 31 + (t >> 1)) % 110; R(g, x, y, 1, 2, D1); } skyline(g, 112);
      R(g, 6, 15, 148, 24, D0); R(g, 7, 16, 146, 22, D1); [...'CONTEXTRIS'].forEach((c, i) => { const y = 20 + (t < 60 ? -Math.max(0, 40 - Math.max(0, t * 2 - i * 5)) : Math.round(Math.sin(t * .06 + i * .7) * 1.2)); G.text(g, c, 11 + i * 14, y, { scale: 2, color: L0, shadow: D0 }); });
      const f = (t >> 3) & 3; clawd(g, 80, 110, { scale: 3, pose: f & 1 ? 'duck' : 'cheer', frame: f, face: (t >> 5) & 1 ? -1 : 1 }); // the squat dance
      sm(g, 'THINK INSIDE THE WINDOW', 80, 42, D0, 'center'); if (link > 0) { R(g, 12, 60, 136, 26, D0); R(g, 13, 61, 134, 24, L0); G.text(g, 'LINK CABLE NOT FOUND', 80, 65, { align: 'center', color: D0 }); sm(g, 'FRIEND NOT FOUND EITHER', 80, 76, D1, 'center'); }
      const sel = (s, x, y, on) => sm(g, (on ? '>' : ' ') + s, x, y, on ? L0 : L1); sel('40 LINES', 14, 116, mode === 0); sel('ENDLESS', 62, 116, mode === 1); sm(g, 'LEVEL <' + start + '>', 146, 116, L0, 'right'); if ((t >> 5) & 1) sm(g, 'PRESS ' + api.btn('start') + ' OR ' + api.btn('b'), 80, 126, L0, 'center');
      sm(g, ['UP/DOWN: GAME   LEFT/RIGHT: LEVEL', api.btn('b') + ' TURN   UP DROP   DOWN FASTER', 'BEST ' + api.best() + '   4XAA NOT INCLUDED'][Math.floor(t / 150) % 3], 80, 136, L1, 'center');
    }
    function drawOver(g) {
      drawPlay(g); const n = Math.min(ROWS, overT >> 1); for (let y = 0; y < n; y++) for (let x = 0; x < COLS; x++) g.drawImage(T[8], WX + x * CELL, (ROWS - 1 - y) * CELL);
      if (overT > 50) { R(g, 6, 20, 148, 104, D0); R(g, 7, 21, 146, 102, L0); R(g, 9, 23, 142, 12, D0); G.text(g, 'GAME OVER', 80, 26, { align: 'center', color: L0 }); G.text(g, 'CONTEXT LIMIT REACHED', 80, 40, { align: 'center', color: D0 }); R(g, 20, 51, 120, 1, L1); const s = HAIKU[haiku], c = Math.floor((overT - 60) * .7); let k = 0; s.toUpperCase().split('\n').forEach((ln, i) => { sm(g, ln.slice(0, Math.max(0, c - k)), 80 - ln.length * 2, 57 + i * 9, D1); k += ln.length; }); clawd(g, 80, 101, { pose: 'sleep' }); sm(g, 'SCORE ' + score + (isBest ? '  NEW BEST!' : ''), 80, 105, D0, 'center'); if ((t >> 4) & 1) sm(g, api.btn('b') + ' NEW CHAT    ' + api.btn('a') + ' TITLE', 80, 114, D1, 'center'); }
    }
    function drawWin(g) { // the big launch
      const w = winT, lift = Math.max(0, w - 260), alt = lift * lift * .0045, space = alt > 190, gy = Math.round(118 + Math.min(200, alt * .6)), ry = space ? 65 + Math.sin(w * .05) * 2 : Math.max(60, gy - alt); R(g, 0, 0, W, H, space ? D0 : L0);
      if (space) { for (let i = 0; i < 34; i++) { const y = (i * 47 + w * (1 + i % 3)) % 144; if (y > 92 && w > 480) continue; R(g, (i * 71) % 160, y, 1, 1 + i % 3, i % 3 ? D1 : L0); } } else { G.disc(g, 126, 32 + alt * .3, 15, L1); if (gy < 200) { g.save(); g.translate(0, gy - 118); skyline(g, 118); g.restore(); R(g, 0, gy, W, 60, D0); for (let x = 0; x < W; x += 8) R(g, x, gy + 2, 4, 1, D1); } }
      const jx = lift > 0 && !space ? (w >> 1 & 1) : 0, x = 80 + jx, y = Math.round(ry); // rocket
      if (!space && lift < 60) { R(g, 60, y - 50, 4, 50, D0); for (let i = 0; i < 5; i++) R(g, 56, y - 46 + i * 10, 12, 1, D0); }
      for (let i = 0; i < 62; i++) { const ww = i < 18 ? Math.round(Math.sqrt(i / 18) * 11) : 11; R(g, x - ww - 1, y - 62 + i, ww * 2 + 2, 1, D0); R(g, x - ww, y - 62 + i, ww * 2, 1, i < 14 ? D1 : space ? L0 : L1); R(g, x + ww - 4, y - 62 + i, 3, 1, D1); } R(g, x - 11, y - 14, 22, 3, D1); for (const s of [-1, 1]) for (let i = 0; i < 16; i++) R(g, s > 0 ? x + 11 : x - 11 - (i >> 1), y - 16 + i, (i >> 1) + 1, 1, i & 1 ? D1 : space ? L1 : D0);
      G.disc(g, x, y - 34, 9, D0); G.disc(g, x, y - 34, 8, L0); clawd(g, x, y - 30, { pose: 'stand', eyes: 'happy', frame: w >> 3, eyeColor: L0 });
      if (lift > 0) { for (let i = 0; i < 16; i++) { const k = (w * 3 + i * 7) % 26; R(g, x - 6 + (i * 5) % 13, y + k, 3, 4, k < 9 ? L0 : k < 17 ? L1 : D1); } if (!space) for (let i = 0; i < 14; i++) { const k = (lift + i * 5) % 40; G.disc(g, 80 + (i % 2 ? 1 : -1) * k * 1.7, gy - 3 + (i % 3) * 2, 3 + k / 6, i % 3 ? L1 : D1); } }
      if (!space && alt < 60) for (const [i, cx] of [18, 38, 112, 134].entries()) clawd(g, cx, gy, { color: D0, pose: ((w >> 3) + i) & 1 ? 'duck' : 'cheer', frame: w >> 3, face: i & 1 ? -1 : 1 });
      const say = lift > 0 ? '' : w < 90 ? '40 LINES CLEARED!' : w < 140 ? '3' : w < 190 ? '2' : w < 240 ? '1' : 'CLAUDING...'; if (say) { R(g, 0, 8, W, 20, D0); G.text(g, say, 80, say.length > 1 ? 14 : 11, { align: 'center', color: L0, scale: say.length > 1 ? 1 : 2 }); } else if (lift < 60) { R(g, 0, 8, W, 20, D0); G.text(g, 'LIFT OFF!', 80, 11, { align: 'center', scale: 2, color: L0 }); }
      if (space) { const s2 = w - 480; if (s2 > 0) { G.text(g, 'CONTEXT WINDOW: CLEAR', 80, 98, { align: 'center', color: L0 }); sm(g, 'THE CLOUD IS SOMEBODY ELSE\'S WINDOW', 80, 108, L1, 'center'); G.text(g, 'SCORE ' + score, 80, 118, { align: 'center', color: L0 }); if ((t >> 4) & 1) sm(g, (isBest ? 'NEW BEST!   ' : '') + 'PRESS START', 80, 132, L1, 'center'); } }
    }

    toTitle(); blank = 0;
    return {
      update() {
        t++; if (blank > 0) blank--;
        if (scene === 'title') {
          idle++; if (link > 0) link--; if (['up', 'down', 'left', 'right', 'a', 'x', 'y'].some(b => api.pressed(b))) idle = 0;
          if (api.pressed('up') || api.pressed('down')) { mode = 1 - mode; api.sfx('move'); } if (api.repeat('left', 16, 6) && start > 0) { start--; api.sfx('move'); } if (api.repeat('right', 16, 6) && start < 9) { start++; api.sfx('move'); }
          if (api.pressed('select')) { link = 120; idle = 0; api.sfx('error'); } if (t > 8 && (api.pressed('start') || api.pressed('b'))) { api.sfx('select'); newGame(false); } else if (idle > 900) { api.music(null); newGame(true); }
        } else if (scene === 'play') { if (demo && (t > 2400 || api.input.any())) { toTitle(); return; } playStep(); }
        else if (scene === 'over') { overT++; if (overT === 50) api.sfx('lose'); if (overT > 70) { if (api.pressed('b') || api.pressed('start')) { api.sfx('select'); newGame(false); } else if (api.pressed('a')) { api.sfx('back'); toTitle(); } } }
        else if (scene === 'win') { winT++; if (winT === 1) { api.complete(); api.sfx('win'); } if (winT > 90 && winT < 250 && (winT - 90) % 50 === 1) api.sfx('blip'); if (winT > 260 && winT < 470 && winT % 12 === 0) api.tone({ wave: 'noise', f: 900 + (winT - 260) * 6, f2: 300, d: .3, v: .22 }); if (winT > 100 && winT < 480 && (api.pressed('b') || api.pressed('start'))) winT = 480; else if (winT > 500 && (api.pressed('b') || api.pressed('start'))) { api.sfx('select'); toTitle(); } }
      },
      draw(g) { if (scene === 'title') drawTitle(g); else if (scene === 'play') drawPlay(g); else if (scene === 'over') drawOver(g); else drawWin(g); if (blank > 4) R(g, 0, 0, W, H, L0); },
      canPause: () => scene === 'play' && !demo,
      cheat(id) {
        if (scene !== 'play' || demo) { if (id === 'konami') { start = 9; link = 0; api.sfx('powerup'); } return; }
        if (id === 'konami') { longs = 10; next = 0; popup = { s: 'LONG ONES', sub: 'FOR DAYS', t: 90 }; } if (id === 'compact') { for (let i = 0; i < 4; i++) { grid.pop(); grid.unshift(Array(COLS).fill(-1)); } if (clearing) { clearing.rows = clearing.rows.map(y => y + 4).filter(y => y < ROWS); if (!clearing.rows.length) { clearing = null; const n = next; next = draw7(); spawn(n); } } for (let i = 0; cur && !fits(cur) && i < 6; i++) cur.y--; popup = { s: '/COMPACT', sub: 'THIS ONE\'S FREE', t: 80 }; shake = 14; }
      },
      debug: {
        goto(n) { if (n === 'title') toTitle(); else if (n === 'win') { if (!grid) newGame(false); winT = 0; go('win'); api.music(PARTY); } else if (n === 'lose') { newGame(false); gameOver(); } else if (n === 'demo') newGame(true); else newGame(false); },
        state: () => ({ scene, t, score, lines, level, demo, cur, next, hold, clearing: !!clearing, full: grid ? full() : 0, winT, overT, pid, gridS: grid && grid.map(q => q.slice()) }), plan: () => cur && think(), winAt(n) { winT = n; }
      }
    };
  }
});
})();
