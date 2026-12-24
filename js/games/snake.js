/* SNAKE_CASE. A hidden extra: the game on the chunky 1999 phone.
   112x84 two-tone LCD, 4px cells. Everything goes through the lcd list so the last frame can linger as a ghost. */
(() => {
const G = SS.G, W = 112, H = 84, ON = '#43523d', OFF = '#c7f0d8';
const CELL = 4, COLS = 27, ROWS = 18, FX = 2, FY = 10;          // the field: 27x18 cells inside a one pixel frame
const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const TICKS = [0, 16, 14, 12, 10, 9, 8, 7, 6, 5];               // game ticks per step for speed 1..9
const GOAL = 50, GRACE = 8;                                      // GRACE: ticks you may dither with your nose against the wall, like the real phone

/* two-tone sprites. x = dark, o = light (punches a hole), . = see through */
const HEAD = { // Clawd in five pixels: a box with two eyes, looking where he is going
  right: ['xxxxx', 'xxoxo', 'xxoxo', 'xxxxx', 'xxxxx'], left: ['xxxxx', 'oxoxx', 'oxoxx', 'xxxxx', 'xxxxx'], up: ['xoxox', 'xoxox', 'xxxxx', 'xxxxx', 'xxxxx'], down: ['xxxxx', 'xxxxx', 'xoxox', 'xoxox', 'xxxxx']
};
const TOKEN = ['.xx.', 'xoox', 'xoox', '.xx.'];
const CRITTERS = [ // the bonus bugs, 8x4: a beetle, a butterfly, a tiny Clawd, a snail
  ['x.xxxx.x', '.xoxxox.', 'xxxxxxxx', '.x.xx.x.'], ['xx.xx.xx', 'xoxxxxox', '.xxxxxx.', 'xx.xx.xx'], ['.xxxxxx.', 'xxoxxoxx', '.xxxxxx.', '.x.xx.x.'], ['..xxx.x.', '.xoxoxx.', '.xxxxxx.', 'xxxxxxx.']
];
const CLAWD = ['..xxxxxxxxxxxx..', '..xxxxxxxxxxxx..', '..xxoxxxxxxoxx..', 'xxxxoxxxxxxoxxxx', 'xxxxxxxxxxxxxxxx', '..xxxxxxxxxxxx..', '..xxxxxxxxxxxx..', '...x.x....x.x...', '...x.x....x.x...'];
const TUNE = { bpm: 200, ch: [{ wave: 'square', vol: .11, notes: 'E5:2 G5 A5 - E5 G5 B5 - | A5 G5 E5 D5 E5:4 -:4 | D5:2 F5 G5 - D5 F5 A5 - | G5 E5 D5 B4 C5:4 -:4 | C5:2 E5 A5 - C5 E5 G5 - | F5 E5 D5 C5 D5:4 -:4 | E5:2 G5 C6 - B5 A5 G5 - | F5 D5 B4 D5 C5:4 -:4' }] };
const RING = { bpm: 180, ch: [{ wave: 'square', vol: .16, notes: 'B5:1 - B5 - E6 - B5 - B5 - G5 - A5 - B5 -' }] };
const WIN = { bpm: 180, ch: [{ wave: 'square', vol: .11, notes: 'C5:2 E5 G5 C6 G5 C6 E6:8 -:4' }] };

SS.register({
  id: 'snake', title: 'Snake_Case', homage: 'Snake', year: 1999, genre: 'Phone game', plastic: '#3d4a63', hidden: true, screen: { w: W, h: H },
  blurb: 'The battery lasts two weeks. Your lunch break does not. Eat tokens, get long, do not eat yourself.',
  controls: [['d-pad', 'Steer'], ['b', 'Select'], ['a', 'Back to the menu']],
  cheats: [{ id: 'slim', code: 'up down up down a', name: 'Truncate: drop half your tail' }],
  label(g, w, h) {
    G.rect(g, 0, 0, w, h, '#2c3750'); G.rect(g, 12, 12, w - 24, h - 24, '#1b2235'); G.rect(g, 16, 16, w - 32, h - 32, OFF);
    for (let y = 18; y < h - 18; y += 4) G.rect(g, 16, y, w - 32, 1, '#bbe4cc');
    G.text(g, 'SNAKE', w / 2, 26, { align: 'center', scale: 5, color: ON }); G.text(g, '_CASE', w / 2, 64, { align: 'center', scale: 5, color: ON });
    const seg = [[28, 160], [28, 136], [28, 112], [52, 112], [76, 112], [76, 136], [100, 136], [124, 136], [124, 112], [148, 112]]; for (const [x, y] of seg) { G.rect(g, x, y, 24, 24, ON); G.rect(g, x + 4, y + 4, 16, 16, '#5b6e53'); }
    G.rect(g, 172, 108, 30, 32, ON); G.rect(g, 192, 116, 5, 8, OFF); G.rect(g, 178, 116, 5, 8, OFF); for (const x of [174, 180, 191, 197]) G.rect(g, x, 140, 3, 5, ON);
    G.disc(g, 222, 126, 7, ON); G.disc(g, 222, 126, 3, OFF); G.text(g, '1 PLAYER. 2 COLOURS.', w / 2 + 8, 160, { align: 'center', color: ON });
  },
  create(api) {
    let t = 0, mode = 'title', row = 0, speed = api.save.get('speed', 4), walls = api.save.get('walls', false), won = false;
    let body, dir, queue, grow, food, bug, score, eaten, clock, over, msg, msgSeen = 0, pop, record, leave = false, deaf = 0, nose = 0, idle = 0, longest = 0, demo = false;
    const [lcd, L] = G.canvas(W, H), [ghost, gg] = G.canvas(W, H), [mask, mg] = G.canvas(W, H);

    /* key beeps: every phone key has its own dual tone, like it or not */
    const DTMF = { up: [697, 1336], left: [770, 1209], right: [770, 1477], down: [852, 1336], a: [941, 1209], b: [941, 1336], start: [941, 1477], select: [697, 1209] };
    const key = b => { const [p, q] = DTMF[b]; api.tone({ wave: 'sine', f: p, d: .07, v: .1 }); api.tone({ wave: 'sine', f: q, d: .07, v: .1 }); };
    const beep = (f, d = .06, delay = 0, v = .14) => api.tone({ wave: 'square', f, d, v, delay });

    /* ---- drawing, two tones only */
    const px = (x, y, w = 1, h = 1) => { L.fillStyle = ON; L.fillRect(x | 0, y | 0, w, h); }, clr = (x, y, w, h) => { L.fillStyle = OFF; L.fillRect(x | 0, y | 0, w, h); };
    const spr = (rows, x, y) => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = r[i]; if (c === 'x') px(x + i, y + j); else if (c === 'o') clr(x + i, y + j, 1, 1); } });
    const text = (s, x, y, o = {}) => G.text(L, s, x, y, { color: o.inv ? OFF : ON, ...o }), center = (s, y, o) => text(s, W / 2, y, { align: 'center', ...o });
    const box = (x, y, w, h) => { clr(x - 1, y - 1, w + 2, h + 2); G.frame(L, x, y, w, h, ON); px(x + 1, y + h, w, 1); px(x + w, y + 1, 1, h); };
    const softkeys = (a, b) => { px(0, H - 9, W, 1); text(a, 2, H - 7, { small: true }); if (b) text(b, W - 2, H - 7, { small: true, align: 'right' }); };

    /* ---- rules */
    const at = (x, y) => body.some(s => s[0] === x && s[1] === y), wrap = (v, n) => (v + n) % n;
    function free(w = 1) { for (let i = 0; i < 400; i++) { const x = api.irand(0, COLS - w), y = api.irand(0, ROWS - 1); let ok = true; for (let k = -1; k <= w; k++) if (at(x + k, y) || (food && food[0] === x + k && food[1] === y)) ok = false; if (ok) return [x, y]; } for (let y = 0; y < ROWS; y++) for (let x = 0; x <= COLS - w; x++) if (!at(x, y)) return [x, y]; return [0, 0]; }
    function newGame() {
      body = [[9, 9], [8, 9], [7, 9], [6, 9]]; dir = 'right'; queue = []; grow = 0; food = null; bug = null; score = 0; eaten = 0; clock = 0; over = 0; msg = null; pop = null; leave = false; nose = 0; won = false; record = false; food = free(); mode = 'play'; api.music(null); longest = 4;
      api.save.set('speed', speed); api.save.set('walls', walls); beep(523); beep(784, .1, .07);
    }
    const die = why => { over = 1; mode = 'dying'; msg = null; api.why = why; beep(220, .12, 0, .2); beep(165, .12, .14, .2); beep(110, .4, .28, .2); if (demo) return; longest = Math.max(longest, body.length); if (api.score(score)) record = score > 0; };
    function steer() { for (const b in DIR) if (api.pressed(b)) { idle = 0; key(b); const ref = queue.length ? queue[queue.length - 1] : dir; if (queue.length < 2 && DIR[b][0] !== -DIR[ref][0] && b !== ref) queue.push(b); } }
    function step() {
      if (queue.length) { const q = queue.shift(); if (DIR[q][0] !== -DIR[dir][0] || DIR[q][1] !== -DIR[dir][1]) dir = q; }
      let x = body[0][0] + DIR[dir][0], y = body[0][1] + DIR[dir][1];
      const out = walls && (x < 0 || y < 0 || x >= COLS || y >= ROWS); x = wrap(x, COLS); y = wrap(y, ROWS);
      const tail = grow > 0 ? body.length : body.length - 1, bite = out || body.some((s, i) => i < tail && s[0] === x && s[1] === y);
      if (bite) { if (nose || demo) die(out ? 'IndexError' : 'RecursionError'); else { nose = 1; clock = TICKS[speed] - GRACE; } return; } nose = 0; // one last chance to turn
      body.unshift([x, y]); if (grow > 0) grow--; else body.pop();
      if (food && x === food[0] && y === food[1]) {
        score += speed + (walls ? 2 : 0); grow++; eaten++; pop = { x, y, t: 0 }; beep(880, .04); beep(1320, .07, .04); food = null; food = free();
        if (eaten % 5 === 0 && !bug) { const [bx, by] = free(2); bug = { x: bx, y: by, left: 40, kind: (eaten / 5 - 1) % 4 }; beep(1568, .04); beep(1865, .04, .06); beep(2093, .06, .12); }
        if (eaten === 13 && !msgSeen && !demo) { msg = { t: 0, page: 0 }; msgSeen = 1; api.music(RING, { loop: false }); }
      }
      if (bug) { if (y === bug.y && (x === bug.x || x === bug.x + 1)) { const n = bug.left * speed; score += n; pop = { x, y, t: 0, n }; for (let i = 0; i < 6; i++) beep(784 + i * 140, .05, i * .045); bug = null; } else if (--bug.left <= 0) { bug = null; beep(300, .08); } }
      if (body.length + grow >= GOAL && !won && !demo) { won = true; mode = 'win'; clock = 0; longest = body.length + grow; record = api.score(score) || record; api.music(WIN, { loop: false }); api.complete(); }
    }
    /* the attract mode plays itself, greedily and not very well */
    function autopilot() { const [hx, hy] = body[0], goal = bug ? [bug.x, bug.y] : food; let best = null, bd = 1e9; for (const d in DIR) { if (DIR[d][0] === -DIR[dir][0] && DIR[d][1] === -DIR[dir][1]) continue; const x = wrap(hx + DIR[d][0], COLS), y = wrap(hy + DIR[d][1], ROWS); if (at(x, y)) continue; const q = Math.abs(x - goal[0]) + Math.abs(y - goal[1]); if (q < bd) { bd = q; best = d; } } if (best && best !== dir) queue = [best]; }

    const MENU = () => ['NEW GAME', 'SPEED', 'WALLS', 'TOP SCORE'];
    const toTitle = () => { mode = 'title'; leave = false; demo = false; over = 0; idle = 0; clock = 0; api.music(TUNE); };
    toTitle();
    return {
      update() {
        t++; if (pop && ++pop.t > 26) pop = null; if (deaf) { deaf = 0; return; } // the last key of a cheat is not also a menu key
        if (mode === 'title') {
          clock++; const any = ['up', 'down', 'left', 'right', 'a', 'b', 'start', 'select'].find(b => api.pressed(b)); if (any) { key(any); idle = 0; } else if (++idle > 900) { newGame(); speed = api.save.get('speed', 4); demo = true; return; }
          if (api.repeat('up')) row = (row + 3) % 4; if (api.repeat('down')) row = (row + 1) % 4;
          if (row === 1) { if (api.repeat('left', 14, 6)) speed = Math.max(1, speed - 1); if (api.repeat('right', 14, 6)) speed = Math.min(9, speed + 1); if (api.pressed('b')) speed = speed % 9 + 1; }
          if (row === 2 && (api.pressed('left') || api.pressed('right') || api.pressed('b'))) walls = !walls;
          else if (row === 3 && api.pressed('b')) { mode = 'top'; clock = 0; return; } if (api.pressed('start') || (row === 0 && api.pressed('b'))) newGame(); return;
        }
        if (mode === 'top') { clock++; if (clock > 6 && (api.pressed('b') || api.pressed('a') || api.pressed('start'))) { key('a'); toTitle(); } return; }
        if (demo && ['up', 'down', 'left', 'right', 'a', 'b', 'start'].some(b => api.pressed(b))) { key('b'); toTitle(); return; }
        if (mode === 'play') {
          if (msg) { // MOM always wins
            msg.t++; if (msg.t > 20 && (api.pressed('b') || api.pressed('a'))) { key('b'); if (msg.page < 2) { msg.page++; msg.t = 10; if (msg.page === 2) api.toast('Reply sent: "5 MIN"'); } else { msg = null; clock = -30; queue = []; api.music(null); } } return;
          }
          if (leave) { if (api.pressed('a')) { key('a'); toTitle(); } else if (['b', 'start', 'up', 'down', 'left', 'right'].some(b => api.pressed(b))) { key('b'); leave = false; clock = -20; } return; }
          if (demo) { if (clock % 7 === 0) autopilot(); } else steer(); if (api.pressed('a') && !demo) { key('a'); leave = true; return; } if (nose && queue.length) clock = TICKS[speed]; if (++clock >= (demo ? 7 : TICKS[speed])) { clock = 0; step(); } return;
        }
        if (mode === 'dying') { if (++over > 70) { if (demo) { toTitle(); return; } mode = 'over'; clock = 0; } return; }
        if (mode === 'over' || mode === 'win') { if (++clock > 24) { if (api.pressed('b') || api.pressed('start')) { key('b'); if (mode === 'win') { mode = 'play'; clock = -40; queue = []; } else newGame(); } else if (api.pressed('a')) { key('a'); toTitle(); } } }
      },
      draw(g) {
        L.globalAlpha = 1; clr(0, 0, W, H);
        if (mode === 'title') {
          for (let i = 0; i < 4; i++) px(1 + i * 3, 7 - i * 2, 2, i * 2 + 1); px(W - 7, 1, 5, 7); clr(W - 6, 2, 3, 5); if ((t >> 5) & 1) px(W - 6, 5, 3, 2); else px(W - 6, 2, 3, 5); px(W - 6, 0, 3, 1);
          center('SNAKE_CASE', 1); px(0, 10, W, 1);
          const wig = (t >> 3) & 1, n = 13; for (let i = 0; i < n; i++) { const x = ((t >> 1) + i * 4) % (W + 72) - 60; px(x, 17 + (((x >> 2) & 1) ^ wig), 3, 3); } spr(HEAD.right, ((t >> 1) + n * 4) % (W + 72) - 60, 15);
          MENU().forEach((s, i) => { const y = 26 + i * 12, inv = i === row; if (inv) px(0, y - 2, W, 11); text(s, 4, y, { inv }); if (i === 1) { for (let k = 0; k < 9; k++) { const h = 1 + ((k + 1) * 7 / 9 | 0); if (k < speed) { L.fillStyle = inv ? OFF : ON; L.fillRect(50 + k * 5, y + 7 - h, 4, h); } else { L.fillStyle = inv ? OFF : ON; L.fillRect(50 + k * 5, y + 6, 4, 1); } } text(String(speed), W - 4, y, { inv, align: 'right' }); } if (i === 2) text(walls ? 'ON' : 'OFF', W - 4, y, { inv, align: 'right' }); if (i === 3) text(String(api.best()), W - 4, y, { inv, align: 'right' }); });
          softkeys(row === 1 || row === 2 ? '</>:CHANGE' : `${api.btn('b')}:SELECT`, `GROW TO ${GOAL}`);
        } else if (mode === 'top') { center('TOP SCORE', 6); px(24, 15, 64, 1); center(String(api.best()), 24, { scale: 3 }); center('2ND: YOUR SISTER', 52, { small: true }); center('BATTERY: 13 DAYS LEFT', 60, { small: true }); softkeys(`${api.btn('b')}:BACK`); }
        else {
          text(String(score).padStart(4, '0'), 1, 1); if (demo) center('DEMO', 1); else { const n = Math.min(GOAL, body.length + grow); G.frame(L, 28, 2, 34, 5, ON); px(29, 3, Math.round(32 * n / GOAL), 3); text(n + '/' + GOAL, 65, 2, { small: true }); }
          if (bug) { spr(CRITTERS[bug.kind], W - 20, 2); text(String(bug.left).padStart(2, '0'), W - 1, 2, { small: true, align: 'right' }); }
          if (walls) { px(0, 8, W, 2); px(0, H - 2, W, 2); px(0, 8, 2, H - 8); px(W - 2, 8, 2, H - 8); } else { px(0, 8, W, 1); for (let x = 0; x < W; x += 4) px(x, H - 1, 2, 1); for (let y = 10; y < H; y += 4) { px(0, y, 1, 2); px(W - 1, y, 1, 2); } }
          const blink = mode === 'dying' && (over >> 3) & 1; if (!blink) for (let i = body.length - 1; i > 0; i--) { // body: 3px blocks, bridged so it reads as one creature
            const [x, y] = body[i], [nx, ny] = body[i - 1], X = FX + x * CELL, Y = FY + y * CELL, last = i === body.length - 1; if (last) px(X + 1, Y + 1, 2, 2); else px(X, Y, 3, 3); if (nx - x === 1) px(X + 2, Y + (last ? 1 : 0), 2, last ? 2 : 3); else if (nx - x === -1) px(X - 1, Y + (last ? 1 : 0), 2, last ? 2 : 3); else if (ny - y === 1) px(X + (last ? 1 : 0), Y + 2, last ? 2 : 3, 2); else if (ny - y === -1) px(X + (last ? 1 : 0), Y - 1, last ? 2 : 3, 2); if (!last && i % 2) clr(X + 1, Y + 1, 1, 1); }
          if (!blink) { const [x, y] = body[0], im = HEAD[queue[0] || dir]; spr(im, FX + x * CELL - 1, FY + y * CELL - 1); }
          if (food) spr((t >> 4) & 1 ? TOKEN : ['.xx.', 'xxxx', 'xxxx', '.xx.'], FX + food[0] * CELL, FY + food[1] * CELL); if (bug && (bug.left > 10 || t & 8)) spr(CRITTERS[bug.kind], FX + bug.x * CELL, FY + bug.y * CELL);
          if (pop) { const X = FX + pop.x * CELL + 2, Y = FY + pop.y * CELL + 2; if (pop.n) text('+' + pop.n, Math.max(1, Math.min(W - 18, X - 6)), Math.max(12, Y - 6 - (pop.t >> 1)), { small: true }); else if (pop.t < 10) for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) px(X + a * (2 + pop.t / 2), Y + b * (2 + pop.t / 2)); }
          if (msg) {
            if (msg.page === 0) { box(6, 18, 100, 50); const s = (t >> 3) & 1; for (const r of s ? [0, 1] : [0]) { G.frame(L, 15 - r, 27 - r, 19 + r * 2, 13 + r * 2, ON); } G.line(L, 15, 27, 24, 34, ON); G.line(L, 33, 27, 24, 34, ON); text('1 message', 42, 25); text('received', 42, 35); text(api.btn('b') + ':READ', 100, 58, { small: true, align: 'right' }); }
            else if (msg.page === 1) { box(6, 14, 100, 58); px(6, 14, 100, 10); text('MOM', 10, 16, { inv: true }); text('18:02', 102, 17, { inv: true, small: true, align: 'right' }); text('DINNER. NOW.', 12, 29); text('not in 5 min.', 12, 40); text('NOW.', 12, 51); text(api.btn('b') + ':REPLY', 102, 64, { small: true, align: 'right' }); }
            else { box(6, 22, 100, 40); text('Reply:', 12, 27); text('"5 min"', 12, 37); const n = Math.min(1, (msg.t - 10) / 40); px(12, 50, 60 * n, 3); text(n < 1 ? 'SENDING' : 'SENT', 102, 53, { small: true, align: 'right' }); }
          }
          if (leave) { box(12, 26, 88, 32); center('Give up?', 31); center(`${api.btn('b')}:PLAY ON  ${api.btn('a')}:MENU`, 47, { small: true }); }
          if (mode === 'over') { box(9, 16, 94, 54); center(record ? 'NEW RECORD!' : 'GAME OVER', 21); center(api.why === 'IndexError' ? 'INDEXERROR: FELL OFF' : 'OVERFLOW: ATE YOURSELF', 32, { small: true }); center(`GREW TO ${body.length + grow} OF ${GOAL}`, 39, { small: true }); center('SCORE ' + score, 47);  center(`${api.btn('b')}:AGAIN  ${api.btn('a')}:MENU`, 61, { small: true }); }
          if (mode === 'win') { box(5, 12, 102, 66); { const y = 22 - ((t >> 3) & 1); spr(CLAWD, 48, y); px(50, y - 3, 12, 2); for (const x of [50, 55, 60]) px(x, y - 6, 2, 4); } center('snake_is_long', 33); center(`LENGTH ${body.length + grow}. SCORE ${score}.`, 43, { small: true }); center('LONGER THAN MOST EMAILS', 51, { small: true }); center("YOU'RE ABSOLUTELY LONG!", 59, { small: true }); center(`${api.btn('b')}:KEEP GOING ${api.btn('a')}:MENU`, 69, { small: true }); }
        }
        /* LCD response: pixels that just went off stay grey for a moment */
        mg.globalCompositeOperation = 'source-over'; mg.clearRect(0, 0, W, H); mg.drawImage(lcd, 0, 0); g.drawImage(lcd, 0, 0); g.globalAlpha = .28; g.globalCompositeOperation = 'darken'; g.drawImage(ghost, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; gg.globalAlpha = .45; gg.drawImage(mask, 0, 0); gg.globalAlpha = 1;
      },
      canPause() { return mode === 'play' && !msg && !demo && !leave; },
      cheat(id) {
        deaf = 1; leave = false;
        if (mode !== 'play') { if (id === 'konami') { speed = 9; walls = true; beep(1760, .3); api.toast('Speed 9. Walls on. You asked for this.'); } return; }
        if (id === 'slim') { body = body.slice(0, Math.max(4, body.length >> 1)); beep(700, .2); } if (id === 'konami') { const [bx, by] = free(2); bug = { x: bx, y: by, left: 99, kind: 2 }; score += 100; api.toast('A 99-second Clawd appeared on the phone.'); }
      },
      debug: {
        goto(n) { if (n === 'title') toTitle(); else { newGame(); if (n === 'win') { grow = GOAL - 5; food = [11, 9]; } if (n === 'lose') { walls = true; body = [[25, 9], [24, 9], [23, 9], [22, 9]]; } if (n === 'msg') { eaten = 12; msgSeen = 0; food = [10, 9]; } if (n === 'bug') { eaten = 4; food = [10, 9]; } if (n === 'demo') { demo = true; } } },
        state() { return { mode, body, dir, food, bug, score, len: body ? body.length + (grow || 0) : 0, speed, walls, row, msg: msg && msg.page, demo, won, leave, best: api.best(), clock, cols: COLS, rows: ROWS }; }
      }
    };
  }
});
})();
