/* CLEMMINGS - tiny Clawds, one hatch, and complete faith in your judgement.
   The landscape is a real pixel mask: every hole, brick and crater is dug out of it. */
(() => {
'use strict';
const G = SS.G, C = SS.C, W = 256, H = 224, VH = 176, INK = '#120c18';
const FALL_MAX = 62, SPAWN_DROP = 12;

const hash = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const vnoise = (x, y, s) => { const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(X, Y, s) * (1 - u) + hash(X + 1, Y, s) * u) * (1 - v) + (hash(X, Y + 1, s) * (1 - u) + hash(X + 1, Y + 1, s) * u) * v; };
const rgbC = {}, rgb = h => rgbC[h] || (rgbC[h] = (() => { const n = parseInt(h.slice(1), 16); return (255 << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0; })());
const pix = (w, h, fn) => { const [c, g] = G.canvas(w, h), im = g.createImageData(w, h), d = new Uint32Array(im.data.buffer); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = fn(x, y); if (v) d[y * w + x] = rgb(v); } g.putImageData(im, 0, 0); return c; };

/* ------------------------------------------------------------ the clemmings themselves: 14 x 16 cells, feet at the bottom */
const BODY = { c: '#e88a62', d: '#b4583c', k: '#140c10', g: '#5fe04c', G: '#2f9a34', w: '#fff', y: '#ffd84c', b: '#5a8cf8', r: '#f04838', s: '#c8d0e0', n: '#8c5a34' };
const rowsOf = {
  walk: [
    ['.....gg.g.....', '....gggg......', '...cccccc.....', '...cccckck....', '..cccccccc....', '...cccccc.....', '...d..d.d.....'],
    ['......gg......', '....ggggg.....', '...cccccc.....', '...cccckck....', '...cccccccc...', '...cccccc.....', '....dd.d......'],
    ['.....gg.......', '...ggggg......', '...cccccc.....', '...cccckck....', '..cccccccc....', '...cccccc.....', '....d.dd......'],
    ['....g.gg......', '....gggg......', '...cccccc.....', '...cccckck....', '...cccccccc...', '...cccccc.....', '...d.d..d.....']],
  fall: [
    ['....g..g......', '.....gg.......', '.c.cccccc.c...', '..ccckckccc...', '...cccccc.....', '...cccccc.....', '...d.dd.d.....'],
    ['...g...g......', '.....gg.......', '...cccccc.....', '.cccckckcccc..', '...cccccc.....', '...cccccc.....', '...dd..dd.....']],
  float: [0, 1, 2, 3].map(i => ['....rrryyy....', '..rrrryyyybb..', '.rrrryyyybbbb.', '.r..r..y..b.b.', '......s.......', '......s.......', '......sgg.....', '....cccccc....', i & 1 ? '....cckcck....' : '....cckcck....', '...cccccccc...', '....cccccc....', i & 1 ? '.....d..d.....' : '....d..d......']),
  climb: [
    ['.....gg.......', '.....ccccc.c..', '.....cckck.c..', '.....cccccc...', '.....ccccc....', '......d..dd...'],
    ['......gg......', '.....ccccc....', '.....cckckcc..', '.....ccccc....', '.....cccccc...', '......dd..d...']],
  hoist: [['......gg......', '.....ccccc....', '.....cckckc...', '.....cccccc...', '.....d.d......']],
  dig: [0, 1, 2, 3].map(i => i < 2 ? ['.....gg.......', '....cccccc....', '....ckcckc....', '...cccccccc...', '....cccccc.s..', '....d.dd.dsss.'] : ['......gg......', '....cccccc.n..', '....ckcckcns..', '...cccccccsss.', '....cccccc....', '....dd..dd....']),
  bash: [0, 1, 2, 3].map(i => ['.....gg.......', '....cccccc....', '....ccckck....', i < 2 ? '....ccccccccy.' : '...cccccccy...', '....cccccc....', i & 1 ? '....d..d.d....' : '.....dd.d.....']),
  mine: [0, 1, 2, 3].map(i => i < 2 ? ['..........ss..', '.....gg..n..s.', '....ccccncc...', '....cccnck....', '...cccccc.....', '....cccccc....', '....d..d......'] : ['.....gg.......', '....cccccc....', '....ccckck....', '...cccccccn...', '....cccccc.ns.', '....d..d..ss..', '..........s...']),
  build: [0, 1, 2, 3].map(i => i < 2 ? ['.....gg.......', '....cccccc....', '....ccckck....', '...cccccccyyy.', '....cccccc....', '....d..d......'] : ['..............', '.....gg.......', '....cccccc....', '....ccckck....', '...ccccccc....', '....d..d.cyyy.']),
  shrug: [['.....gg.......', '....cccccc....', '..c.ckcckc.c..', '..cccccccccc..', '....cccccc....', '....d..d.d....']],
  block: [0, 1].map(i => ['.....gg.......', i ? '.c..cccccc..c.' : '....cccccc....', '.ccckkcckkccc.', i ? '....cckkcc....' : '.c..cckkcc..c.', '....cccccc....', '...dd....dd...']),
  ohno: [0, 1].map(i => ['....g..g......', '....cccccc....', i ? '..cckkcckkcc..' : '...ckkcckkc...', '...cccccccc...', '....cckkcc....', i ? '....d..dd.....' : '.....dd..d....']),
  splat: [['..............', '..c...gg...c..', '.cckccccckcc..', 'ccccccccccccdd']],
  drown: [0, 1].map(i => [i ? '..c...........' : '...........c..', '..c..gg....c..', '....cccccc....', '....ckcckc....', '.b..bbbbbb..b.']),
  burn: [0, 1].map(i => [i ? '...y....y.....' : '.....y....y...', '...yry.yry....', '...ryryryr....', '...rkrrkrr....', '..rrrryrrrr...', '...rrrrrr.....']),
  exit: [['.....gg.......', '....cccccc....', '....cccccc....', '...cccccccc...', '....cccccc....', '....d....d....'], ['..............', '......g.......', '.....cccc.....', '.....cccc.....', '.....d..d.....']]
};
const SPR = {}; // SPR[state][frame] = [facing right, facing left, white flash]
for (const k in rowsOf) SPR[k] = rowsOf[k].map(r => { const s = G.sprite(r, BODY); return [s, G.flip(s), G.tint(s, '#fff')]; });

/* job icons for the panel: a tool each, readable at a glance */
const IP = { ...BODY, K: '#05030a', e: '#707890', u: '#4a4a68', o: '#ff9030' };
const ICON = {
  climb: ['...gg...eee', '..cccccceee', '..cckckcwee', '..ccccccwee', '..cccc..eee', '..cccccceee', '...cccc.wee', '...d..ddwee', '........eee', '...y....eee', '..yyy...eee', '...y....eee'],
  float: ['....rry....', '..rrryybb..', '.rrrryybbb.', 'rrrrryybbbb', 'r..r.y.b..b', '.....s.....', '.....s.....', '....gsg....', '...ccccc...', '...ckckc...', '..ccccccc..', '....d.d....'],
  bomb: ['.......oy..', '......o..y.', '.....s.....', '....sss....', '..uuuuuuu..', '.uuswuuuuu.', '.uswuuuuuu.', '.uuuuuuuuu.', '.uuuuuuuuu.', '.uuuuuuuuu.', '..uuuuuuu..', '...uuuuu...'],
  block: ['....gg.....', 'c..cccc..c.', 'c.cccccc.c.', 'cccckckcccc', '.ccccccccc.', '...ckkc....', '..cccccc...', '..cccccc...', '...cccc....', '...d..d....', '..dd..dd...', '...........'],
  build: ['...........', '........yyy', '........nnn', '.....yyyyyy', '.....nnnnnn', '...yyyyyyyy', '...nnnnnnnn', '.yyyyyyyyyy', '.nnnnnnnnnn', 'yyyyyyyyyyy', 'nnnnnnnnnnn', '...........'],
  bash: ['..gg....n..', '.cccc..nnn.', '.ckck.nnnnn', '.ccccc.nnnn', '.cccccc.nnn', '.cccccccnnn', '.ccccc..nnn', '.cccc..nnnn', '.c..c.nnnnn', '.y......nn.', 'yyyyyyy.n..', '.y.........'],
  mine: ['..sssss....', '.ss...ssn..', '.s.....nns.', '......nn.ss', '.....nn...s', '....nn....s', '...nn......', '..nn.......', '.nn........', 'nn.........', 'n..........', '...........'],
  dig: ['....nnn....', '....nnn....', '.....n.....', '.....n.....', '.....n.....', '.....n.....', '...sssss...', '...swsss...', '...swsss...', '...sssss...', '....sss....', '.....s.....']
};
for (const k in ICON) ICON[k] = G.sprite(ICON[k], IP);

/* ------------------------------------------------------------ skills, in the order they sit on the panel */
const SK = ['climb', 'float', 'bomb', 'block', 'build', 'bash', 'mine', 'dig'];
const SKN = { climb: 'CLIMBER', float: 'FLOATER', bomb: 'BOMBER', block: 'BLOCKER', build: 'BUILDER', bash: 'BASHER', mine: 'MINER', dig: 'DIGGER' };
const STN = { walk: 'WALKER', fall: 'FALLER', climb: 'CLIMBER', float: 'FLOATER', dig: 'DIGGER', bash: 'BASHER', mine: 'MINER', build: 'BUILDER', shrug: 'SHRUGGER', block: 'BLOCKER', ohno: 'OH NO', hoist: 'CLIMBER', exit: 'SHIPPING' };
const PANEL = ['rr-', 'rr+', ...SK, 'pause', 'nuke', 'ff'], BW = 15, BX = 1, BY = 188, BH = 24;

/* ------------------------------------------------------------ tunes: jaunty, slightly wonky, all original */
const SONG = {
  title: { bpm: 126, ch: [
    { wave: 'pulse25', vol: .14, notes: 'G4:2 G4 B4 D5 E5:4 D5 | C5:2 E5 D5 B4 A4:4 D4 | G4:2 G4 B4 D5 G5:4 E5 | F#5:2 E5 D5 C5 B4:8 | E5:2 E5 G5 E5 D5:4 B4 | C5:2 D5 E5 C5 A4:4 F#4 | G4:2 B4 A4 C5 B4 D5 C5 F#4 | G4:4 D5 G5 -' },
    { wave: 'pulse12', vol: .08, notes: '-:2 B3+D4 - B3+D4 - C4+E4 - C4+E4 | - C4+E4 - C4+E4 - C4+D4 - C4+D4 | - B3+D4 - B3+D4 - C4+E4 - C4+E4 | - A3+D4 - A3+D4 - B3+D4 - B3+D4 | - C4+E4 - C4+E4 - B3+D4 - B3+D4 | - A3+E4 - A3+E4 - A3+D4 - A3+D4 | - B3+D4 - C4+E4 - B3+D4 - A3+D4 | - B3+D4 - B3+D4 B3+D4 - - -' },
    { wave: 'tri', vol: .26, notes: 'G2:4 D3 C3 G2 | A2 E3 D3 A2 | G2 D3 C3 G2 | D3 A2 G2 D2 | C3 G2 G2 D3 | A2 E3 D3 A2 | G2 C3 G2 D3 | G2 D3 G2:8' },
    { wave: 'drums', vol: .14, notes: 'k:2 h s h k h s h' }] },
  a: { bpm: 116, ch: [
    { wave: 'pulse12', vol: .14, notes: 'C5:2 E5 G5 E5 F5 E5 D5:4 | B4:2 D5 F5 D5 E5 D5 C5:4 | A4:2 C5 E5 C5 D5 C5 B4 A4 | G4:4 B4 D5 G5 | C5:2 E5 G5 C6 B5 A5 G5:4 | F5:2 A5 G5 E5 F5 D5 E5:4 | D5:2 F5 E5 C5 D5 B4 A4 B4 | C5:4 G4 C5:8 | A5:2 C6 A5 F5 G5:4 F5:4 | E5:2 G5 E5 C5 D5:4 E5:4 | D5:2 F5 A5 F5 E5 D5 F5:4 | B4:2 D5 G5 F5 D5:8 | A5:2 C6 A5 F5 A5:4 C6:4 | G5:2 E5 C5 E5 G5:4 E5:4 | F5:2 D5 B4 D5 F5 E5 D5 B4 | C5:4 E5 C5 -' },
    { wave: 'tri', vol: .24, notes: 'C3:4 G3 F3 G3 | G2 D3 C3 G3 | A2 E3 D3 F#3 | G2 D3 G3 F3 | C3 G3 E3 C3 | F2 C3 G2 C3 | D3 A2 G2 G2 | C3 G2 C3:8 | F2:4 C3 F3 C3 | C3 G2 C3 G3 | D3 A2 D3 F3 | G2 D3 G3 D3 | F2 C3 F3 C3 | C3 G2 E3 C3 | G2 D3 G2 B2 | C3 G2 C3:8' },
    { wave: 'pulse25', vol: .07, notes: '-:4 E4+G4 - E4+G4 | - F4+B4 - E4+G4 | - C4+E4 - C4+F#4 | - B3+D4 - B3+F4 | - E4+G4 - E4+G4 | - A3+C4 - G3+E4 | - D4+F4 - B3+F4 | - E4+G4 E4+G4 - | - A3+C4 - A3+C4 | - E4+G4 - E4+G4 | - D4+F4 - D4+F4 | - B3+D4 - B3+D4 | - A3+C4 - A3+C4 | - E4+G4 - E4+G4 | - B3+F4 - B3+F4 | - E4+G4 E4+G4 -' },
    { wave: 'drums', vol: .1, notes: 'k:4 h s h:2 h' }] },
  b: { bpm: 132, ch: [
    { wave: 'pulse25', vol: .12, notes: 'E5:3 C5:1 A4:4 C5:2 E5 C5:4 | D5:3 B4:1 G4:4 B4:2 D5 C5:4 | C5:3 A4:1 F4:4 B4:2 A4 G#4:4 | E4:4 G#4 B4 E5 | A5:3 G5:1 E5:4 D5:2 E5 C5:4 | B4:3 C5:1 D5:4 G4:2 B4 A4:4 | F4:2 A4 C5 F5 E5 D5 C5 B4 | A4:4 E4 A4 - | E5:3 G5:1 C6:4 B5:2 G5 E5:4 | D5:3 G5:1 B5:4 A5:2 G5 D5:4 | C5:3 E5:1 A5:4 G5:2 E5 C5:4 | B4:4 E5 G5:8 | A5:3 C6:1 A5:4 F5:2 G5 A5:4 | G5:3 E5:1 C5:4 D5:2 E5 G5:4 | F5:2 E5 D5 F5 A5 G5 F5 D5 | E5:4 G#4 B4 D5' },
    { wave: 'tri', vol: .26, notes: 'A2:2 A3 E3 A3 A2 A3 E3 A3 | G2 G3 D3 G3 A2 A3 E3 A3 | F2 F3 C3 F3 E2 E3 B2 E3 | E2 E3 B2 E3 G#2 G#3 B2 D3 | A2 A3 E3 A3 F2 F3 C3 F3 | G2 G3 D3 G3 A2 A3 E3 A3 | D3 A3 F3 A3 E3 B3 G#3 B3 | A2 E3 A3 E3 A2 - - - | C3 C4 G3 C4 C3 C4 G3 C4 | G2 G3 D3 G3 G2 G3 D3 G3 | A2 A3 E3 A3 A2 A3 E3 A3 | E2 E3 B2 E3 E2 E3 B2 E3 | F2 F3 C3 F3 F2 F3 C3 F3 | C3 G3 E3 G3 C3 G3 E3 G3 | D3 A3 F3 A3 D3 A3 F3 A3 | E3 B3 G#3 B3 E2 E3 G#2 B2' },
    { wave: 'drums', vol: .13, notes: 'k:2 h s h k k s h' }] },
  win: { bpm: 140, ch: [{ wave: 'pulse25', vol: .16, notes: 'C5:2 C5 G5 E5 C5 E5 G5:4 | A5:2 F5 G5 E5 C5:4 G4 | C5:2 D5 E5 F5 G5 A5 B5 G5 | C6:4 G5 C6 - | A5:2 A5 C6 A5 F5 A5 C6:4 | G5:2 E5 G5 C6 G5:8 | F5:2 D5 F5 A5 G5 F5 E5 D5 | C5:4 E5 C5 -' }, { wave: 'tri', vol: .26, notes: 'C3:4 E3 G3 C3 | F3 C3 E3 G2 | A2 D3 G2 B2 | C3 G2 C3 - | F3 C3 F3 C3 | C3 E3 G2 C3 | D3 A2 G2 B2 | C3 G2 C3 -' }, { wave: 'pulse12', vol: .08, notes: 'E4+G4:8 E4+G4 | F4+A4 E4+G4 | E4+A4 F4+B4 | E4+G4:12 -:4 | F4+A4:8 F4+A4 | E4+G4 E4+G4 | D4+F4 B3+F4 | E4+G4:12 -:4' }, { wave: 'drums', vol: .14, notes: 'k:2 h s h k h s s' }] }
};

/* ------------------------------------------------------------ ten levels
   terrain list: [kind, x, y, w, h, material] with kind r (rough earth), b (clean block), c (carve), e (ellipse); material 2 = steel
   sol = one way to do it, as plain conditions. The test bot replays these through real clicks, and the title screen shows them off. */
const LV = [
  { n: 'JUST dig();', code: '', style: 'dirt', w: 256, count: 10, need: 50, rr: 50, time: 3, hatch: [92, 18], exit: [204, 140], sk: { dig: 10 },
    tip: 'Pick DIGGER, then click a clemming.', t: [['r', 0, 140, 256, 36], ['r', 0, 88, 12, 60], ['r', 244, 88, 12, 60], ['r', 22, 80, 212, 18], ['r', 22, 34, 13, 60], ['r', 221, 34, 13, 60], ['e', 34, 140, 26, 9], ['e', 128, 176, 60, 30], ['b', 0, 160, 256, 16, 2]], sol: [{ s: 'dig', x: [100, 190] }] },
  { n: 'DROP TABLE CLEMMINGS;', code: 'DRPTBL', style: 'ice', w: 256, count: 10, need: 60, rr: 30, time: 3, hatch: [30, 4], exit: [216, 142], sk: { float: 10 },
    tip: 'Long falls hurt. Give them umbrellas.', t: [['r', 0, 142, 256, 34], ['r', 0, 44, 116, 15], ['b', 0, 0, 9, 50], ['r', 246, 80, 10, 70], ['e', 40, 59, 30, 9], ['r', 150, 60, 34, 8], ['e', 90, 142, 22, 7]], sol: [{ s: 'float', x: [16, 116], all: 10 }] },
  { n: 'BASH SCRIPTING', code: 'BASHRC', style: 'dirt', w: 320, count: 15, need: 60, rr: 50, time: 3, hatch: [44, 62], exit: [282, 130], sk: { bash: 5 },
    tip: 'Walls are only opinions. BASH them.', t: [['r', 0, 130, 320, 46], ['r', 0, 60, 11, 74], ['r', 108, 62, 40, 70], ['e', 128, 64, 27, 12], ['r', 204, 74, 30, 60], ['e', 219, 74, 22, 9], ['r', 309, 70, 11, 64]], sol: [{ s: 'bash', x: [98, 107], d: 1 }, { s: 'bash', x: [194, 203], d: 1 }] },
  { n: 'BUILD: PASSING', code: 'CMAKEX', style: 'pcb', w: 336, count: 12, need: 50, rr: 1, time: 4, hatch: [34, 58], exit: [306, 98], sk: { build: 8 },
    tip: 'BUILD at the edge. 12 bricks, no more.', t: [['r', 0, 120, 122, 56], ['b', 0, 60, 9, 64], ['r', 136, 109, 94, 67], ['r', 244, 98, 92, 78], ['b', 326, 50, 10, 50]], water: [[122, 160, 14], [230, 160, 14]], sol: [{ s: 'build', x: [112, 120], d: 1 }, { s: 'build', x: [220, 228], d: 1 }, { rr: 60 }] },
  { n: 'BLOCKING CALL', code: 'AWAITS', style: 'hell', w: 352, count: 16, need: 60, rr: 40, time: 4, hatch: [110, 34], exit: [46, 146], sk: { block: 3, dig: 3, bomb: 2 },
    tip: 'One brave BLOCKER can await everybody.', t: [['r', 62, 92, 208, 18], ['r', 62, 44, 12, 60], ['r', 18, 146, 206, 30], ['r', 18, 100, 11, 50], ['r', 212, 118, 13, 40], ['b', 18, 166, 206, 10, 2], ['r', 322, 60, 30, 116], ['e', 337, 62, 22, 14]], lava: [[224, 158, 98], [0, 166, 18]], sol: [{ s: 'block', x: [228, 246], d: 1 }, { s: 'dig', x: [120, 170] }] },
  { n: 'DATA MINING', code: 'PICKAX', style: 'pcb', w: 320, count: 20, need: 75, rr: 45, time: 4, hatch: [36, 12], exit: [284, 144], sk: { mine: 3, bash: 1 },
    tip: 'MINERS cut a slope. Mind which way they face.', t: [['r', 0, 60, 182, 116], ['r', 0, 20, 11, 50], ['r', 170, 24, 12, 40], ['r', 182, 144, 138, 5], ['b', 309, 90, 11, 60], ['b', 40, 148, 280, 28, 2]], sol: [{ s: 'mine', x: [56, 64], d: 1 }] },
  { n: 'CLIMB, FLOAT, REPEAT', code: 'SUDOUP', style: 'ice', w: 256, count: 8, need: 75, rr: 40, time: 4, hatch: [40, 62], exit: [214, 166], sk: { climb: 8, float: 8 },
    tip: 'Some clemmings need two jobs. Relatable.', t: [['r', 0, 124, 116, 52], ['r', 0, 60, 10, 70], ['b', 102, 58, 26, 118], ['e', 115, 58, 12, 6], ['r', 128, 166, 128, 10], ['r', 246, 90, 10, 80]], sol: [{ s: 'float', x: [14, 98], all: 8 }, { s: 'climb', x: [14, 98], all: 8 }] },
  { n: 'KABOOM IN PRODUCTION', code: 'KABOOM', style: 'hell', w: 288, count: 20, need: 60, rr: 60, time: 4, hatch: [70, 34], exit: [264, 146], sk: { bomb: 6 },
    tip: 'Five seconds from click to boom. Plan ahead.', t: [['r', 22, 90, 256, 7], ['b', 14, 36, 12, 61, 2], ['b', 274, 36, 14, 61, 2], ['b', 184, 84, 12, 92, 2], ['c', 184, 84, 12, 6], ['r', 196, 146, 92, 30], ['b', 280, 97, 8, 52, 2]], lava: [[0, 158, 184]], sol: [{ s: 'bomb', x: [118, 140], d: 1 }, { s: 'bomb', x: [118, 140], d: 1, w: 300 }] },
  { n: 'DEPRECATED API', code: 'LEGACY', style: 'pcb', w: 416, count: 20, need: 60, rr: 30, time: 5, hatch: [40, 30], exit: [386, 134], sk: { block: 2, dig: 2, bash: 3, build: 3 }, crush: [[178, 90]], flame: [[250, 90]],
    tip: 'Nobody survives a deprecated API. Go under.', t: [['r', 0, 90, 416, 86], ['r', 0, 40, 11, 60], ['c', 306, 100, 100, 42], ['r', 306, 90, 110, 11], ['r', 348, 134, 68, 42], ['b', 404, 90, 12, 86]], sol: [{ s: 'block', x: [138, 150], d: 1 }, { s: 'dig', x: [84, 104], d: 1 }, { s: 'bash', st: 'dig', y: [122, 126] }, { s: 'build', x: [324, 334], y: [134, 150], d: 1 }] },
  { n: 'THE FINAL PULL REQUEST', code: 'MERGED', style: 'dirt', w: 512, count: 30, need: 50, rr: 35, time: 6, hatch: [44, 18], exit: [478, 160], sk: { climb: 3, float: 3, bomb: 3, block: 3, build: 4, bash: 3, mine: 3, dig: 3 },
    tip: 'Everything you know. Nobody will review it.', t: [['r', 0, 70, 124, 106], ['r', 0, 20, 11, 60], ['r', 108, 22, 16, 60], ['r', 124, 100, 108, 76], ['r', 246, 89, 170, 87], ['b', 338, 34, 14, 56, 2], ['c', 392, 110, 120, 50], ['r', 392, 89, 120, 20], ['r', 392, 160, 120, 5], ['b', 344, 164, 168, 12, 2], ['c', 432, 158, 12, 18], ['b', 502, 89, 10, 75]], water: [[232, 160, 14], [432, 166, 12]], sol: [{ s: 'bash', x: [98, 107], d: 1 }, { s: 'build', x: [222, 230], d: 1 }, { s: 'mine', x: [286, 300], d: 1 }, { rr: 80 }, { s: 'build', x: [421, 430], y: [152, 166], d: 1 }] }
];

/* ------------------------------------------------------------ turning a terrain list into pixels */
const STY = {
  dirt: { sky: ['#0c1028', '#141838', '#1c2448', '#283058'], top: ['#a8f060', '#58c038', '#2c8830'], lt: '#d8a068', mid: '#a87044', dk: '#744628', ed: '#3c2418', far: '#1c2850' },
  ice: { sky: ['#0a1430', '#122048', '#1c3464', '#2c4c80'], top: ['#ffffff', '#e0f4ff', '#a8d8f8'], lt: '#a8dcf8', mid: '#68a8e0', dk: '#4478bc', ed: '#20386c', far: '#1c3868' },
  pcb: { sky: ['#0c0c1c', '#10182c', '#142838', '#183840'], top: ['#fff0a0', '#e8b840', '#a87820'], lt: '#48c088', mid: '#249068', dk: '#14604c', ed: '#0c3830', far: '#143444' },
  hell: { sky: ['#180810', '#280c18', '#401420', '#5c2020'], top: ['#ffd070', '#f08838', '#b04828'], lt: '#c06058', mid: '#8c3c44', dk: '#5c2434', ed: '#301020', far: '#4c1824' }
};
function buildTerrain(L) {
  const w = L.w, mask = new Uint8Array(w * VH), S = STY[L.style];
  const put = (x, y, m) => { if (x >= 0 && y >= 0 && x < w && y < VH) mask[y * w + x] = m; };
  for (const [k, x, y, a, b, m = 1] of L.t) {
    if (k === 'e') { for (let j = -b; j <= b; j++) for (let i = -a; i <= a; i++) if ((i / a) ** 2 + (j / b) ** 2 < 1 - vnoise((x + i) / 5, (y + j) / 5, 3) * .15) put(x + i, y + j, 1); continue; }
    for (let i = 0; i < a; i++) { const n = k === 'r' ? Math.round(vnoise((x + i) / 7, y, 4) * 2.4) : 0, u = k === 'r' ? Math.round(vnoise((x + i) / 6, y, 9) * 4) : 0; for (let j = n > b ? 0 : k === 'r' && b > 7 ? n - 1 : 0; j < b - (y + b < VH && b > 9 ? u : 0); j++) { if (k === 'r' && a < 40 && b > 40) { const e = Math.round(vnoise(x, (y + j) / 6, 5) * 2), f = Math.round(vnoise(x + a, (y + j) / 6, 6) * 2); if (i < e || i >= a - f) continue; } put(x + i, y + j, k === 'c' ? 0 : m); } }
  }
  const at = (x, y) => x < 0 || x >= w || y >= VH ? 1 : y < 0 ? 0 : mask[y * w + x];
  const img = pix(w, VH, (x, y) => {
    const m = at(x, y); if (!m) return null; const d = (x + y) & 1;
    if (m === 2) { const X = x % 16, Y = (y + 8) % 16; if (!at(x, y - 1)) return '#f0f4ff'; return X === 0 || Y === 0 ? '#c0c8d8' : X === 15 || Y === 15 ? '#484c64' : (X === 3 || X === 12) && (Y === 3 || Y === 12) ? '#e8ecf8' : (X === 4 || X === 13) && (Y === 4 || Y === 13) ? '#505468' : (x + y) % 32 < 8 && Y > 5 && Y < 10 ? '#d0a838' : '#848ca4'; }
    let up = 0; while (up < 5 && at(x, y - 1 - up)) up++; const tuft = 1 + Math.floor(hash(x, 7) * 3);
    if (up < 5 && up <= tuft + 1) return up === 0 ? S.top[0] : up < tuft ? S.top[1] : S.top[2];
    if (!at(x, y + 1) || !at(x + 1, y)) return S.ed; if (!at(x - 1, y)) return S.lt; if (!at(x, y + 2) || !at(x + 2, y)) return S.dk;
    if (L.style === 'pcb') { const X = x % 24, Y = y % 20, a = hash(x / 24 | 0, y / 20 | 0, 1); if (a > .72 && X > 5 && X < 18 && Y > 5 && Y < 15) return X === 6 || Y === 6 ? '#585870' : X === 17 || Y === 14 ? '#101018' : Y === 10 && X > 8 && X < 14 ? '#b0b0c8' : '#282838'; if (a > .72 && (Y === 4 || Y === 15) && X > 5 && X < 18 && X % 3 === 0) return '#e8d8a0'; if (a < .4 && (X === 6 || (Y === 10 && X > 6))) return S.lt; if (a < .4 && Math.hypot(X - 6, Y - 10) < 2.6) return '#f0c050'; return a > .4 && a < .6 && X === Y + 2 ? S.lt : hash(x, y, 2) > .96 ? S.dk : S.mid; }
    let bd = 99, b2 = 99, ox = 0, oy = 0; const cx = Math.floor(x / 11), cy = Math.floor(y / 9); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const px = (cx + i + hash(cx + i, cy + j, 4)) * 11, py = (cy + j + hash(cx + i, cy + j, 6)) * 9, q = Math.hypot(x - px, (y - py) * 1.2); if (q < bd) { b2 = bd; bd = q; ox = x - px; oy = y - py; } else if (q < b2) b2 = q; }
    if (b2 - bd < 1.1) return L.style === 'hell' ? (hash(cx, cy, 8) > .72 ? '#ff7830' : S.ed) : S.dk; const l = -(ox + oy * 1.2) / 7 + (d ? .12 : -.12); return l > .55 ? S.lt : l > -.5 ? S.mid : S.dk;
  });
  const T = { w, mask, img, g: img.getContext('2d') }; if (L.style !== 'pcb' && L.exit) bury(T); return T;
}
/* things somebody lost in the 90s, waiting in the ground for a clemming with a shovel */
const LOST = [
  (g, x, y) => { G.rect(g, x, y, 15, 15, '#20203c'); G.rect(g, x + 1, y + 1, 13, 13, '#3c50a8'); G.rect(g, x + 4, y + 1, 7, 5, '#c8d0e0'); G.rect(g, x + 8, y + 2, 2, 3, '#20203c'); G.rect(g, x + 3, y + 8, 9, 6, '#f0f0e0'); G.rect(g, x + 4, y + 10, 7, 1, '#e06048'); G.rect(g, x + 4, y + 12, 5, 1, '#8890a8'); }, // floppy
  (g, x, y) => { G.rect(g, x, y, 19, 12, '#241c28'); G.rect(g, x + 1, y + 1, 17, 10, '#605868'); G.rect(g, x + 2, y + 2, 15, 6, '#f0e0b0'); G.rect(g, x + 2, y + 2, 15, 2, '#e06048'); for (const i of [5, 13]) { G.disc(g, x + i, y + 6, 2, '#241c28'); G.rect(g, x + i, y + 6, 1, 1, '#fff'); } G.rect(g, x + 5, y + 9, 9, 2, '#383040'); }, // mixtape
  (g, x, y) => { G.rect(g, x, y, 15, 13, '#201c24'); G.rect(g, x + 1, y + 1, 13, 11, '#a0a0b0'); G.rect(g, x + 3, y + 2, 9, 7, '#e88a62'); G.rect(g, x + 5, y + 4, 1, 2, '#140c10'); G.rect(g, x + 9, y + 4, 1, 2, '#140c10'); G.rect(g, x + 4, y + 10, 7, 2, '#606074'); }, // the good cartridge
  (g, x, y) => { G.disc(g, x + 7, y + 7, 7, '#30283c'); G.disc(g, x + 7, y + 7, 6, '#d0d8f0'); G.line(g, x + 3, y + 4, x + 11, y + 10, '#a0f0d0', 1); G.line(g, x + 4, y + 3, x + 12, y + 9, '#f0b0e0', 1); G.disc(g, x + 7, y + 7, 2, '#30283c'); }, // 1000 free hours
  (g, x, y) => { const c = '#f4ecd8'; G.rect(g, x + 2, y + 2, 11, 7, '#584048'); G.rect(g, x + 3, y + 1, 9, 6, c); G.rect(g, x + 4, y + 3, 2, 2, '#201820'); G.rect(g, x + 9, y + 3, 2, 2, '#201820'); for (let i = 0; i < 4; i++) G.rect(g, x + 3 + i * 3, y + 8, 1, 4, c); G.rect(g, x, y + 4, 3, 1, c); G.rect(g, x + 12, y + 4, 3, 1, c); }, // an earlier model
  (g, x, y) => { G.disc(g, x + 6, y + 7, 7, '#38183c'); G.disc(g, x + 6, y + 7, 6, '#f070b8'); G.rect(g, x + 3, y + 4, 7, 6, '#c0e0a0'); G.rect(g, x + 5, y + 6, 1, 1, '#203018'); G.rect(g, x + 8, y + 6, 1, 1, '#203018'); G.rect(g, x + 5, y + 8, 4, 1, '#203018'); for (const i of [3, 6, 9]) G.rect(g, x + i, y + 11, 1, 1, '#ffe070'); } // virtual pet, presumed hungry
];
function bury(T) {
  const { mask, w, g } = T, put = []; for (let i = 0; i < 260 && put.length < w / 62; i++) { const x = hash(i, 11, w) * (w - 24) | 0, y = 24 + hash(i, 12, w) * (VH - 46) | 0; let ok = 1; for (let j = -5; j <= 19 && ok; j += 3) for (let k = -3; k <= 22 && ok; k += 3) if (mask[(y + j) * w + x + k] !== 1) ok = 0; if (!ok || put.some(p => Math.hypot(p[0] - x, p[1] - y) < 46)) continue; put.push([x, y]); LOST[(put.length * 5 + w) % LOST.length](g, x, y); }
}
function backdrop(L) { // parallax layer, half speed
  const S = STY[L.style], w = 256 + (L.w - 256) / 2 + 8, [c, g] = G.canvas(w, VH); G.bands(g, 0, 0, w, VH, S.sky);
  for (let i = 0; i < w / 6; i++) { const x = hash(i, 1, 2) * w | 0, y = hash(i, 2, 2) * 110 | 0; if (L.style !== 'hell') G.rect(g, x, y, 1, 1, hash(i, 3) > .7 ? '#fff' : '#7888b8'); }
  g.fillStyle = S.far; const q = L.style; for (let x = 0; x < w; x++) { let y = 118 + Math.sin(x * .03) * 12 + Math.sin(x * .071 + 2) * 7; if (q === 'pcb') y = 90 + Math.floor(hash(x / 14 | 0, 5) * 5) * 14; if (q === 'ice') y = 126 - Math.abs((x % 58) - 29) * 1.5 * (.6 + hash(x / 58 | 0, 3)); if (q === 'hell') y = 122 - Math.max(0, 30 - Math.abs(x % 90 - 45)) * 1.3; g.fillRect(x, y | 0, 1, VH); if (q === 'pcb' && x % 14 > 2 && x % 14 < 12) { g.fillStyle = '#28505c'; for (let j = (y | 0) + 4; j < VH; j += 7) if (hash(x / 14 | 0, j) > .55 && x % 3) g.fillRect(x, j, 1, 2); g.fillStyle = S.far; } }
  if (q === 'dirt') { G.disc(g, w - 60, 34, 13, '#f8f0c8'); G.disc(g, w - 54, 30, 11, S.sky[0]); } if (q === 'ice') G.spark(g, 60, 40, 16, '#5c88c8', .2); return c;
}

/* ------------------------------------------------------------ the simulation. One step is a twentieth of a second. */
function makeSim(L, fx) {
  const T = L.terrain || buildTerrain(L), { mask, w } = T, S = {
    L, T, cl: [], spawned: 0, saved: 0, dead: 0, rr: L.rr, wait: 26, steps: 0, sk: { ...L.sk }, limit: L.time * 60 * 20, nuke: 0, nukeI: 0, parts: [], used: 0, bricks: 0, id: 0, hats: 0, end: 0,
    crush: (L.crush || []).map(([x, y]) => ({ x, y, t: 0 })), solidAt: (x, y) => solid(x, y)
  };
  const solid = (x, y) => { x |= 0; y |= 0; return x < 0 || x >= w ? 1 : y < 0 || y >= VH ? 0 : mask[y * w + x]; };
  const clear = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= VH) return 0; const o = y * w + x, m = mask[o]; if (m === 1) { mask[o] = 0; T.g.clearRect(x, y, 1, 1); } return m; };
  const chip = (x, y, n, up = 1) => { for (let i = 0; i < n && S.parts.length < 90; i++) S.parts.push({ x, y, vx: (Math.random() - .5) * 2.2, vy: -Math.random() * 2 * up, t: 0, c: [STY[L.style].lt, STY[L.style].mid, STY[L.style].top[1]][i % 3] }); };
  const set = (c, st) => { c.st = st; c.f = 0; c.n = 0; };
  const die = (c, st) => { set(c, st); fx(st, c); };
  S.can = (c, k) => { // may this clemming take this job right now?
    if (['exit', 'ohno', 'splat', 'drown', 'burn', 'gone', 'hoist'].includes(c.st)) return false;
    if (k === 'climb') return !c.climb; if (k === 'float') return !c.floaty; if (k === 'bomb') return !c.fuse; if (c.st === 'block' || c.st === 'fall' || c.st === 'float' || c.st === 'climb') return false; if (k === c.st) return false; if (k === 'block') return !S.cl.some(o => o !== c && o.st === 'block' && Math.abs(o.x - c.x) < 12 && Math.abs(o.y - c.y) < 10); return true;
  };
  S.give = (c, k) => { if (!(S.sk[k] > 0) || !S.can(c, k)) return false; if (S.sk[k] < 99) S.sk[k]--; S.used++; if (k === 'climb') c.climb = 1; else if (k === 'float') c.floaty = 1; else if (k === 'bomb') c.fuse = 100; else { set(c, k); c.hit = 0; if (k === 'build') c.left = 12; } return true; };
  S.kick = () => { if (!S.nuke) { S.nuke = 1; S.spawned = L.count; } };
  const boom = c => { for (let j = -12; j <= 8; j++) for (let i = -11; i <= 11; i++) if ((i / 11.5) ** 2 + ((j + 1) / 10) ** 2 < 1) clear(c.x + i, c.y - 2 + j); chip(c.x, c.y - 4, 26, 2.2); for (let i = 0; i < 12 && S.parts.length < 110; i++) S.parts.push({ x: c.x, y: c.y - 5, vx: (Math.random() - .5) * 5, vy: -Math.random() * 4, t: 0, c: ['#fff', BODY.c, BODY.g, '#ffd84c'][i % 4] }); };
  function walk(c) {
    const nx = c.x + c.dir; let k = 0; while (k <= 6 && solid(nx, c.y - 1 - k)) k++;
    if (k > 6) { if (c.climb) { set(c, 'climb'); return; } c.dir = -c.dir; return; }
    c.x = nx; if (k) { c.y -= k; return; } let d = 0; while (d < 4 && !solid(c.x, c.y + d)) d++; if (d === 4) { set(c, 'fall'); c.fall = 0; } else c.y += d;
  }
  function stepOne(c) {
    c.f++; const ground = () => solid(c.x, c.y) || solid(c.x - 2, c.y) || solid(c.x + 2, c.y);
    if (c.fuse > 0 && !['exit', 'gone', 'splat', 'drown', 'burn'].includes(c.st)) { c.fuse--; if (c.fuse % 20 === 0 && c.fuse > 0) fx('tick', c); if (c.fuse === 0) { if (['fall', 'float', 'climb'].includes(c.st)) { boom(c); die(c, 'boom'); c.st = 'gone'; S.dead++; return; } set(c, 'ohno'); fx('ohno', c); } }
    switch (c.st) {
      case 'walk': walk(c); break;
      case 'fall': for (let i = 0; i < 3; i++) { if (solid(c.x, c.y)) { if (c.fall > FALL_MAX) { die(c, 'splat'); } else set(c, 'walk'); return; } c.y++; c.fall++; } if (c.floaty && c.fall > 14) set(c, 'float'); break;
      case 'float': for (let i = 0; i < (c.f < 6 ? 1 : 2); i++) { if (solid(c.x, c.y)) { set(c, 'walk'); return; } c.y++; } break;
      case 'climb': {
        if (c.f % 2) break; const wx = c.x + c.dir; if (!solid(wx, c.y - 1)) { let k = 1; while (k < 4 && !solid(wx + c.dir * k, c.y - 1)) k++; if (k < 4 && solid(wx + c.dir * k, c.y - 8)) { c.x += c.dir * k; break; } c.x = wx; set(c, 'hoist'); break; }
        if (solid(c.x, c.y - 8)) { const b = c.x - c.dir; if (!solid(b, c.y - 8) && !solid(b, c.y - 1) && c.n < 3) { c.x = b; c.n++; break; } c.dir = -c.dir; c.x += c.dir; set(c, 'fall'); c.fall = 0; break; } c.y--; break;
      }
      case 'hoist': if (c.f > 3) set(c, 'walk'); break;
      case 'dig': {
        if (c.f % 4) break; let st = 0, any = 0; for (let i = -4; i <= 4; i++) { const m = solid(c.x + i, c.y); if (m === 2) st = 1; if (m) any = 1; } if (st) { fx('clink', c); set(c, 'walk'); break; } if (!any) { set(c, 'fall'); c.fall = 0; break; } for (let i = -4; i <= 4; i++) clear(c.x + i, c.y); c.y++; if (c.f % 8 === 0) { fx('dig', c); chip(c.x + (c.f % 16 ? 4 : -4), c.y, 2); } break;
      }
      case 'bash': {
        if (!ground()) { set(c, 'fall'); c.fall = 0; break; } if (c.f % 2) break; let ahead = 0, st = 0; for (let i = 1; i <= 9; i++) for (const j of [3, 5, 7]) { const m = solid(c.x + c.dir * i, c.y - j); if (m === 2 && i < 6) st = 1; if (m && c.x + c.dir * i >= 0 && c.x + c.dir * i < w) ahead = 1; }
        if (st) { fx('clink', c); c.dir = -c.dir; set(c, 'walk'); break; } if (!ahead) { if (c.hit || c.f > 48) set(c, 'walk'); else walk(c); break; } c.hit = 1; for (let i = 0; i <= 5; i++) for (let j = 1; j <= 10; j++) if (i < 5 || (j > 2 && j < 9)) clear(c.x + c.dir * i, c.y - j); c.x += c.dir; let d = 0; while (d < 3 && !solid(c.x, c.y + d)) d++; if (d < 3) c.y += d; if (c.f % 10 === 0) { fx('dig', c); chip(c.x + c.dir * 5, c.y - 5, 2); } break;
      }
      case 'mine': {
        if (c.f % 3) break; let st = 0, any = 0; for (let i = -1; i <= 6; i++) for (let j = -8; j <= 2; j++) { const m = solid(c.x + c.dir * i, c.y + j); if (m === 2) st = 1; if (m && j >= 0) any = 1; } if (st) { fx('clink', c); c.dir = -c.dir; set(c, 'walk'); break; } if (!any) { set(c, 'fall'); c.fall = 0; break; }
        c.n++; c.x += c.dir; if (c.n % 3) c.y++; for (let i = -2; i <= 5; i++) for (let j = -10; j < 0; j++) if (i < 5 || (j > -9 && j < -1)) clear(c.x + c.dir * i, c.y + j); if (c.n % 5 === 0) { fx('dig', c); chip(c.x + c.dir * 5, c.y - 3, 2); } break;
      }
      case 'build': {
        if (c.f % 10) break; if (c.left <= 0) { set(c, 'shrug'); fx('shrug', c); break; } for (let i = 0; i < 6; i++) { const x = c.x + c.dir * i, y = c.y - 1; if (x >= 0 && x < w && y >= 0 && !mask[y * w + x]) { mask[y * w + x] = 1; T.g.fillStyle = i === 0 || i === 5 ? '#c08828' : c.left & 1 ? '#ffe070' : '#f8c040'; T.g.fillRect(x, y, 1, 1); } }
        c.left--; S.bricks++; c.y--; fx(c.left < 3 ? 'lastbrick' : 'brick', c); let hit = 0; for (let i = 1; i <= 2; i++) if (solid(c.x + c.dir * i, c.y - 2) || solid(c.x + c.dir * i, c.y - 8)) hit = 1; if (hit) { set(c, 'walk'); let k = 0; while (k <= 6 && solid(c.x + c.dir, c.y - 1 - k)) k++; if (k > 6) c.dir = -c.dir; } else c.x += c.dir * 2; break;
      }
      case 'shrug': if (c.f > 15) set(c, 'walk'); break;
      case 'block': if (!ground()) { set(c, 'fall'); c.fall = 0; } break;
      case 'ohno': if (!ground()) c.y += 3; if (c.f > 15) { boom(c); fx('boom', c); c.st = 'gone'; S.dead++; } break;
      case 'splat': if (c.f > 14) { c.st = 'gone'; S.dead++; } break;
      case 'drown': case 'burn': if (c.f > 20) { c.st = 'gone'; S.dead++; } break;
      case 'exit': if (c.f > 9) { c.st = 'gone'; S.saved++; fx('home', c); } break;
    }
    if (['gone', 'exit', 'splat', 'drown', 'burn'].includes(c.st)) return;
    if (c.st === 'walk' || c.st === 'float' || c.st === 'fall') for (const b of S.cl) if ((b.st === 'block' || (b.st === 'build' && b.dir === c.dir)) && Math.abs(b.y - c.y) < 9) { const dx = b.x - c.x; if (dx * c.dir > 0 && Math.abs(dx) < (b.st === 'block' ? 8 : 6) && c.st === 'walk') { c.dir = -c.dir; break; } } // builders get a polite queue: nobody walks off an unfinished bridge
    if (c.y > VH + 8) { c.st = 'gone'; S.dead++; fx('void', c); return; }
    for (const [x, y, ww] of L.water || []) if (c.x >= x && c.x < x + ww && c.y > y + 4) return die(c, 'drown'); for (const [x, y, ww] of L.lava || []) if (c.x >= x && c.x < x + ww && c.y > y + 2) return die(c, 'burn');
    for (const [x, y] of L.flame || []) if (Math.abs(c.x - x) < 5 && c.y > y - 14 && c.y < y + 6 && c.st !== 'ohno') return die(c, 'burn');
    for (const k of S.crush) if (k.t === 0 && Math.abs(c.x - k.x) < 3 && Math.abs(c.y - k.y) < 8) { k.t = 1; k.c = c; }
    const e = L.exit; if (e && Math.abs(c.x - e[0]) < 3 && Math.abs(c.y - e[1]) < 6 && !['ohno', 'fall', 'float', 'climb', 'block'].includes(c.st)) { set(c, 'exit'); c.x = e[0]; c.y = e[1]; fx('exit', c); }
  }
  S.step = () => {
    S.steps++; if (S.wait > 0) S.wait--; else if (S.spawned < L.count) { const c = { id: S.id++, x: L.hatch[0], y: L.hatch[1] + SPAWN_DROP, dir: 1, st: 'fall', f: 0, fall: 0, n: 0 }; if (L.athletes) { c.floaty = 1; } S.cl.push(c); S.spawned++; S.wait = 4 + Math.round((99 - S.rr) * .8); }
    if (S.nuke) { S.nuke++; if (S.nuke % 2 === 0) { const c = S.cl[S.nukeI++]; if (c && !c.fuse && c.st !== 'exit') c.fuse = 100; } }
    for (const c of S.cl) if (c.st !== 'gone') stepOne(c); if (S.cl.some(c => c.st === 'gone')) { if (S.nuke) S.nukeI -= S.cl.filter((c, i) => c.st === 'gone' && i < S.nukeI).length; S.cl = S.cl.filter(c => c.st !== 'gone'); }
    for (const k of S.crush) if (k.t > 0) { k.t++; if (k.t === 7) { fx('crush', { x: k.x, y: k.y }); for (const c of S.cl) if (Math.abs(c.x - k.x) < 9 && Math.abs(c.y - k.y) < 9 && (c === k.c || Math.abs(c.x - k.x) < 4)) { c.st = 'gone'; S.dead++; chip(k.x, k.y - 3, 8); } } if (k.t > 50) k.t = 0; }
    for (const p of S.parts) { p.x += p.vx; p.y += p.vy; p.vy += .28; p.t++; } S.parts = S.parts.filter(p => p.t < 26 && p.y < VH + 6);
    if (!S.end && ((S.spawned >= L.count && !S.cl.length) || S.steps >= S.limit)) S.end = S.steps;
  };
  return S;
}

/* one-line verdicts, by how the run compared with what was asked for */
const verdict = (pc, need) => pc === 100 ? ['Every single one! You read the whole spec, did you not?', "100%. You're absolutely right to be smug."][need & 1] : pc >= need + 20 ? 'Superb! Ship it. Ship it on a Friday.' : pc > need ? 'Nicely done. More than the ticket asked for.' : pc === need ? 'Exactly the required amount. We call that "scoped".' : pc >= need - 6 ? 'SO close. One more retry would have done it.' : pc >= need / 2 ? 'Partially complete, which is a kind of complete.' : pc > 0 ? 'Well, somebody got home. They have questions.' : 'Zero. ROCK BOTTOM. Have you tried saving them?';

/* ============================================================ the cartridge */
function create(api) {
  const { held, pressed, sfx, tone, irand } = api, clamp = G.clamp;
  let mode = 'title', t = 0, menu = 0, lv = 0, S = null, bg = null, cam = 0, camV = 0, cur = { x: 128, y: 90, lock: null }, sel = 'dig', paused = false, ff = false, hot = null, nukeT = 0, mx = -1, my = -1, res = null, code = '', cl = [0, 0], msg = null, hatchT = 0, infinite = false, party = false, xmas = false, waitT = 0, demo = null, idle = 0, endT = 0, pop = 0, said = false, minis = {}, ohnoT = 0, cv = 0, lonely = 0, moveT = 0, savedN = 0;
  const SAVE = () => api.save.get('best', {}), unlocked = () => { const b = SAVE(); let n = 0; while (n < LV.length - 1 && b[n] != null) n++; return Math.max(n, api.save.get('open', 0)); };
  const squeak = (a, b, d, v = .16) => tone({ wave: 'pulse12', f: a, f2: b, d, v });
  const quiet = () => mode === 'title' || demo;
  const fx = (k, c) => {
    if (k === 'splat') { if (!quiet()) squeak(900, 200, .16); tone({ wave: 'noise', f: 2200, f2: 500, d: .1, v: quiet() ? .06 : .3 }); } if (quiet()) return;
    if (k === 'ohno') { if (t - ohnoT > 20) { ohnoT = t; squeak(980, 820, .14, .2); tone({ wave: 'pulse12', f: 760, f2: 520, d: .26, v: .2, delay: .15 }); api.say('Oh no!', { pitch: 2, rate: 1.4 }); } }
    else if (k === 'boom') sfx('boom'); else if (k === 'tick') squeak(1200, 1200, .03, .1); else if (k === 'dig') tone({ wave: 'noise', f: 1800, f2: 900, d: .05, v: .12 }); else if (k === 'brick') tone({ wave: 'square', f: 520, d: .03, v: .1 }); else if (k === 'lastbrick') { tone({ wave: 'square', f: 1040, d: .04, v: .16 }); tone({ wave: 'square', f: 1040, d: .04, v: .16, delay: .08 }); } else if (k === 'clink') { tone({ wave: 'square', f: 1900, d: .05, v: .16 }); tone({ wave: 'square', f: 2500, d: .1, v: .1, delay: .04 }); }
    else if (k === 'exit') squeak(600, 1300, .14, .16); else if (k === 'home') pop = 10; else if (k === 'drown') sfx('splash'); else if (k === 'burn') tone({ wave: 'noise', f: 5000, f2: 1200, d: .35, v: .25 }); else if (k === 'crush') { sfx('hit'); tone({ wave: 'square', f: 90, f2: 40, d: .3, v: .3 }); msg = { s: pickMsg(c.x), x: c.x, y: c.y - 78, t: 0 }; } else if (k === 'void') squeak(700, 100, .3, .12); else if (k === 'shrug') squeak(500, 700, .08, .14);
  };
  const pickMsg = x => ['410 GONE', 'USE v2 INSTEAD', 'NO LONGER SUPPORTED'][(x + t) % 3];

  /* the title screen is a live level: the logo is made of dirt and the clemmings do not respect it */
  const titleLevel = (() => {
    const [c, g] = G.canvas(224, 34); G.text(g, 'CLEMMINGS', 0, 0, { scale: 4, color: '#fff' }); const d = g.getImageData(0, 0, 224, 34).data, t = [['r', 0, 158, 256, 18]];
    for (let y = 0; y < 28; y += 4) for (let x = 0; x < 216; x += 4) if (d[(y * 224 + x) * 4 + 3]) t.push(['b', 21 + x, 46 + y, 4, 4]); t.push(['b', 17, 40, 222, 6]);
    return { n: 'title', style: 'dirt', w: 256, count: 40, need: 0, rr: 46, time: 9, hatch: [28, 12], exit: [16, 158], sk: { dig: 99, bash: 99, build: 99, mine: 99, bomb: 99 }, t, athletes: 1 };
  })();
  let titleSim = null;
  const paintLogo = T => { // letters in warm terracotta, turf stays green
    const g = T.g; g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .62; ['#ffd9a0', '#ffb070', '#f08850', '#d86c40', '#b85034', '#94402c', '#743024'].forEach((c, i) => G.rect(g, 0, 46 + i * 4, 256, 4, c)); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  };
  function toTitle() { mode = 'title'; t = 0; idle = 0; menu = 0; demo = null; bg = backdrop(titleLevel); titleSim = makeSim(titleLevel, fx); paintLogo(titleSim.T); api.music(SONG.title); }
  function brief(i) { mode = 'brief'; lv = i; t = 0; demo = null; api.music(SONG.title); if (!minis[i]) minis[i] = buildTerrain(LV[i]).img; }
  function begin(i, asDemo) {
    lv = i; mode = 'play'; t = 0; const L = LV[i]; S = makeSim(L, fx); bg = backdrop(L); cam = clamp(L.hatch[0] - 128, 0, L.w - W); cur = { x: 128, y: 90, lock: null }; paused = false; ff = false; nukeT = 0; hatchT = 0; msg = null; said = false; res = null; demo = asDemo ? { i: 0, n: 0, w: 0, done: new Set() } : null; sel = (L.sol[0] || {}).s || 'dig'; lonely = 0; moveT = 0; savedN = 0;
    if (infinite && !demo) for (const k of SK) S.sk[k] = 99; api.music(i % 2 ? SONG.b : SONG.a);
  }
  function finish() {
    const L = LV[lv], pc = Math.floor(S.saved / L.count * 100), ok = pc >= L.need; if (demo) return toTitle(); mode = 'result'; t = 0; menu = 0; res = { pc, ok, need: L.need, saved: S.saved, time: S.steps / 20 | 0 }; api.music(null);
    if (ok) { const b = { ...SAVE() }; b[lv] = Math.max(b[lv] || 0, pc); api.save.set('best', b); api.save.set('open', Math.max(api.save.get('open', 0), Math.min(LV.length - 1, lv + 1))); let tot = 0; for (const k in b) tot += b[k]; res.best = api.score(tot * 10); sfx('win'); } else sfx('lose');
  }
  function victory() { mode = 'victory'; endT = 0; api.complete(); api.music(SONG.win); }

  /* ---------------------------------------------------- playing */
  const tipOf = i => i ? LV[i].tip : 'CLICK A CLEMMING TO MAKE IT DIG. OR ' + api.btn('a') + ' TO AIM, ' + api.btn('b') + ' TO GIVE.';
  const jobRank = c => (S.can(c, sel) ? 0 : 6) + (c.st === 'walk' ? 0 : 1);
  function under() { // nearest clemming to the cursor, favouring ones that could actually take the job
    const x = cur.x + cam, y = cur.y; if (cur.y >= VH) return null; let b = null, bd = 99; for (const c of S.cl) { if (['splat', 'drown', 'burn', 'exit'].includes(c.st)) continue; const d = Math.hypot(c.x - x, (c.y - 4 - y) * .9); if (d < 11 && d + jobRank(c) < bd) { bd = d + jobRank(c); b = c; } } return b;
  }
  function assign(c) {
    if (!c) return; if (S.give(c, sel)) { moveT = t; squeak(700, 1050, .07, .18); pop = 6; if (sel === 'block') msg = { s: 'AWAIT', x: c.x, y: c.y - 20, t: 0 }; } else { sfx('error'); msg = { s: S.sk[sel] > 0 ? (c.st === 'block' ? 'BUSY BLOCKING' : 'CANNOT DO THAT NOW') : 'NONE LEFT', x: c.x, y: c.y - 20, t: 0 }; }
  }
  function button(k, first) {
    if (k === 'rr-' || k === 'rr+') { const n = clamp(S.rr + (k === 'rr+' ? 1 : -1), LV[lv].rr, 99); if (n !== S.rr) { S.rr = n; if (n % 4 === 0) squeak(300 + n * 6, 300 + n * 6, .03, .1); } return; } if (!first) return;
    if (k === 'pause') { paused = !paused; sfx('blip'); } else if (k === 'ff') { ff = !ff; sfx('blip'); } else if (k === 'nuke') { if (nukeT > 0) { S.kick(); nukeT = 0; api.say('rm dash R F'); sfx('laser'); msg = { s: 'rm -rf ./clemmings', x: cam + 128, y: 60, t: -40, big: 1 }; } else { nukeT = 70; sfx('move'); } } else { sel = k; tone({ wave: 'pulse25', f: 420 + SK.indexOf(k) * 60, d: .06, v: .18 }); }
  }
  const panelAt = (x, y) => y >= BY && y < BY + BH && x >= BX && x < BX + PANEL.length * BW ? PANEL[(x - BX) / BW | 0] : null;
  const MM = () => { const L = LV[lv], w = 56, s = w / L.w; return { x: 199, y: BY, w, h: BH, s }; };
  function updPlay() {
    const L = LV[lv], m = api.mouse; if (hatchT < 60) hatchT++; if (hatchT === 12 && !demo) { sfx('door'); } if (hatchT === 34 && !said) { said = true; if (!demo) { api.say("Let's go!", { pitch: 1.8, rate: 1.2 }); squeak(620, 940, .12, .2); tone({ wave: 'pulse12', f: 940, f2: 780, d: .16, v: .2, delay: .14 }); } }
    // pointer
    const mv = m.over && (Math.abs(m.x - mx) > .5 || Math.abs(m.y - my) > .5); if ((mv || m.pressed) && !demo) { mx = m.x; my = m.y; cur.x = clamp(m.x, 0, 255); cur.y = clamp(m.y, 0, 223); cur.lock = null; cur.ptr = 1; }
    // d-pad
    const dx = (held('right') ? 1 : 0) - (held('left') ? 1 : 0), dy = (held('down') ? 1 : 0) - (held('up') ? 1 : 0);
    if (demo) { if (['b', 'start', 'a'].some(pressed) || m.pressed) return toTitle(); runDemo(); }
    else {
      if (dx || dy) { cv = Math.min(3.4, cv + .14); if (cv < 1.2) cv = 1.2; cur.ptr = 0; cur.lock = null; cur.x = clamp(cur.x + dx * cv, 2, 253); cur.y = clamp(cur.y + dy * cv, 2, 221); } else { if (cv > 0 && !cur.ptr) { cur.lock = under(); } cv = 0; }
      if (cur.lock) { const c = cur.lock; if (!S.cl.includes(c) || ['splat', 'drown', 'burn', 'exit'].includes(c.st)) cur.lock = null; else { cur.x += (c.x - cam - cur.x) * .5; cur.y += (c.y - 4 - cur.y) * .5; if (c.x - cam < 40 && cam > 0) camV = -1.6; if (c.x - cam > 216 && cam < L.w - W) camV = 1.6; } }
      if (pressed('l') || pressed('r')) { const av = SK.filter(k => L.sk[k] || infinite), i = av.indexOf(sel); sel = av[(i + (pressed('r') ? 1 : av.length - 1)) % av.length]; tone({ wave: 'pulse25', f: 420 + SK.indexOf(sel) * 60, d: .06, v: .18 }); }
      if (pressed('y')) button('ff', 1); if (pressed('x')) button('pause', 1); if (pressed('select')) button('nuke', 1);
      if (pressed('a')) { const list = S.cl.filter(c => !['splat', 'drown', 'burn', 'exit'].includes(c.st)).sort((p, q) => p.x - q.x); if (list.length) { const x = cur.x + cam, i = cur.lock ? list.indexOf(cur.lock) + 1 : list.findIndex(c => c.x > x); cur.lock = list[(i < 0 ? 0 : i) % list.length]; cur.ptr = 0; cam = clamp(cur.lock.x - 128, 0, L.w - W); cur.x = cur.lock.x - cam; cur.y = cur.lock.y - 4; sfx('move'); } }
      const click = pressed('b') || m.pressed, hold = held('b') || (m.down && cur.ptr); hot = panelAt(cur.x, cur.y);
      if (hot && (click || (hold && t % 3 === 0 && hot.startsWith('rr')))) button(hot, click); else if (cur.y >= BY) { const q = MM(); if (hold && cur.x >= q.x && cur.x < q.x + q.w) cam = clamp((cur.x - q.x) / q.s - 128, 0, L.w - W); } else if (click) {
        let c = cur.lock && S.can(cur.lock, sel) ? cur.lock : under(); if (c) assign(c); else if (!m.pressed && !cur.ptr) { let bd = 1e9; for (const o of S.cl) { const d = Math.hypot(o.x - cam - cur.x, o.y - cur.y) + jobRank(o) * 20; if (S.can(o, sel) && d < bd) { bd = d; c = o; } } if (c) { cur.lock = c; sfx('move'); } else sfx('error'); }
      }
      if (cur.y < VH && (cur.ptr ? m.over : dx)) { if (cur.x < 10) camV = -3; if (cur.x > 246) camV = 3; }
    }
    if (camV) { const c0 = cam; cam = clamp(cam + camV, 0, L.w - W); if (cur.lock) cur.x -= cam - c0; camV = 0; }
    // nothing more can happen once only blockers are left: say so for five seconds, then wrap up
    if (S.spawned >= L.count && S.cl.length > 0 && !S.nuke && S.cl.every(c => c.st === 'block' && !c.fuse)) { if (!paused && ++lonely > (demo ? 1 : ff ? 120 : 300)) { S.kick(); lonely = 0; } } else lonely = 0;
    if (S.saved !== savedN || S.spawned < L.count || S.nuke) { savedN = S.saved; moveT = t; }
    if (nukeT > 0) nukeT--; if (msg && ++msg.t > 50) msg = null; if (pop > 0) pop--; waitT = paused ? waitT + 1 : 0; if (paused || hatchT < 40) return;
    if (t % (ff ? 1 : 3) === 0) { S.step(); if (S.end && S.steps > S.end + 20) finish(); if (S.limit - S.steps === 600 && !demo) { sfx('error'); msg = { s: 'CONTEXT WINDOW CLOSING', x: cam + 128, y: 50, t: -50, big: 1 }; } }
  }
  /* plays a level from its list of conditions; the attract mode and the "show me" option use it */
  function runDemo() {
    const D = demo, L = LV[lv], q = L.sol[D.i]; if (!q) { ff = true; return; } if (q.rr) { S.rr = q.rr; D.i++; return; } if (D.w > 0) { if (t % 3 === 0) D.w--; return; }
    const c = S.cl.find(c => !D.done.has(c.id + q.s) && match(c, q)); const aim = c || S.cl[S.cl.length - 1]; if (aim) { cur.x += (aim.x - cam - cur.x) * .3; cur.y += (aim.y - 4 - cur.y) * .3; if (cur.x < 60) camV = -1.5; if (cur.x > 196) camV = 1.5; } sel = q.s; if (c && S.give(c, q.s)) { D.done.add(c.id + q.s); D.n++; if (!q.all || D.n >= q.all) { D.i++; D.n = 0; const nx = L.sol[D.i]; D.w = nx && nx.w || 0; } }
  }
  const match = (c, q) => (!q.x || (c.x >= q.x[0] && c.x <= q.x[1])) && (!q.y || (c.y >= q.y[0] && c.y <= q.y[1])) && (!q.d || c.dir === q.d) && (q.any || c.st === (q.st || 'walk') || (q.s === 'float' && c.st === 'fall')) && S.can(c, q.s);

  /* ---------------------------------------------------- everything around the game */
  const click = () => pressed('b') || pressed('start') || api.mouse.pressed;
  const LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', opts = () => ['PLAY', 'LEVELS', 'CODE'];
  const pointMenu = (n, y0, dy, x0 = 60, x1 = 196) => { const m = api.mouse; if (!m.over) return false; const i = Math.floor((m.y - y0) / dy), ok = m.x > x0 && m.x < x1 && i >= 0 && i < n; if (ok && (m.pressed || Math.abs(m.y - my) > .5 || Math.abs(m.x - mx) > .5)) { menu = i; mx = m.x; my = m.y; } return ok && m.pressed; };
  function update() {
    t++;
    if (mode === 'title') {
      api.music(SONG.title); idle++; if (titleSim && t % 3 === 0) { const s = titleSim; s.step(); if (s.steps % 46 === 20) { const c = s.cl.filter(c => c.st === 'walk' && c.y < 50 && c.x > 34 && c.x < 226); if (c.length) s.give(api.pick(c), api.pick(['dig', 'dig', 'mine', 'build', 'bomb'])); } if (s.end) { titleSim = makeSim(titleLevel, fx); paintLogo(titleSim.T); } }
      if (api.repeat('up')) { menu = (menu + 2) % 3; sfx('move'); idle = 0; } if (api.repeat('down')) { menu = (menu + 1) % 3; sfx('move'); idle = 0; }
      const m = api.mouse; if (m.pressed && m.over && titleSim && !(m.x > 60 && m.x < 196 && m.y > 91 && m.y < 135)) { const c = titleSim.cl.find(c => Math.hypot(c.x - m.x, c.y - 5 - m.y) < 10); if (c && titleSim.can(c, 'bomb')) { c.fuse = 1; squeak(980, 520, .2, .2); idle = 0; return; } }
      if (pointMenu(3, 92, 14) || pressed('b') || pressed('start')) { sfx('select'); idle = 0; if (menu === 0) brief(unlocked()); else if (menu === 1) { mode = 'levels'; menu = unlocked(); } else { mode = 'code'; code = ''; cl = [0, 0]; } return; }
      if (idle > 1300) { idle = 0; begin([0, 2, 5][irand(0, 2)], true); } return;
    }
    if (mode === 'levels') {
      const n = unlocked(); if (api.repeat('up')) { menu = Math.max(0, menu - 1); sfx('move'); } if (api.repeat('down')) { menu = Math.min(LV.length - 1, menu + 1); sfx('move'); } if (pressed('a')) { sfx('back'); return toTitle(); }
      if (pointMenu(LV.length, 34, 16, 4, 252) || pressed('b') || pressed('start')) { if (menu <= n) { sfx('select'); brief(menu); } else sfx('error'); } return;
    }
    if (mode === 'code') {
      if (api.repeat('left')) { cl[0] = (cl[0] + 8) % 9; sfx('move'); } if (api.repeat('right')) { cl[0] = (cl[0] + 1) % 9; sfx('move'); } if (api.repeat('up')) { cl[1] = (cl[1] + 2) % 3; sfx('move'); } if (api.repeat('down')) { cl[1] = (cl[1] + 1) % 3; sfx('move'); }
      const m = api.mouse; let hit = pressed('b'); if (m.over && m.y > 104 && m.y < 158 && m.x > 38 && m.x < 218) { const a = [(m.x - 38) / 20 | 0, (m.y - 104) / 18 | 0]; if (m.pressed) { cl = a; hit = true; } }
      if (pressed('a')) { if (!code) { sfx('back'); return toTitle(); } code = code.slice(0, -1); sfx('back'); } if (hit) { const i = cl[1] * 9 + cl[0]; if (i === 26) { code = code.slice(0, -1); sfx('back'); } else if (code.length < 6) { code += LET[i]; sfx('blip'); } if (code.length === 6) { const k = LV.findIndex(l => l.code === code); if (k > 0) { sfx('secret'); api.save.set('open', Math.max(k, api.save.get('open', 0))); brief(k); } else if (code === 'SANTAS') { xmas = !xmas; sfx('secret'); msg = { s: xmas ? 'HOLIDAY SPECIAL DEMO DISK LOADED' : 'BAH, HUMBUG', t: 0 }; code = ''; } else if (code === 'CLAUDE' || code === 'CLAWDS') { party = true; sfx('secret'); msg = { s: 'PARTY HATS FOR EVERYONE', t: 0 }; code = ''; } else { sfx('error'); msg = { s: 'WRONG CODE. DID YOU WRITE A 0 OR AN O?', t: 0 }; code = ''; } } } if (msg && ++msg.t > 140) msg = null; return;
    }
    if (mode === 'brief') { if (t > 12 && click()) { sfx('select'); begin(lv); } else if (pressed('a') || pressed('select')) { sfx('back'); toTitle(); } else if (pressed('y')) { sfx('select'); begin(lv, true); } return; }
    if (mode === 'play') return updPlay();
    if (mode === 'result') { if (t < 50) return; if (api.repeat('up') || api.repeat('down')) { menu ^= 1; sfx('move'); } if (pointMenu(2, 172, 13) || pressed('b') || pressed('start')) { sfx('select'); if (res.ok) { if (menu) brief(lv); else if (lv === LV.length - 1) victory(); else brief(lv + 1); } else if (menu) toTitle(); else brief(lv); } return; }
    if (mode === 'victory') { endT++; if (endT > 240 && click()) toTitle(); }
  }

  /* ---------------------------------------------------- drawing */
  function drawClem(g, c, ox) {
    const fr = SPR[c.st === 'gone' ? 'walk' : c.st] || SPR.walk, sp = { walk: 2, fall: 3, float: 4, climb: 4, dig: 4, bash: 2, mine: 4, build: 5, block: 14, ohno: 2, drown: 4, burn: 2, exit: 5 }[c.st] || 4, k = (c.f / sp | 0) % fr.length, im = fr[c.st === 'exit' ? Math.min(1, c.f / 5 | 0) : k][c.dir < 0 ? 1 : 0], x = Math.round(c.x - ox) - 7, y = c.y - im.height + (c.st === 'float' ? 0 : 0); if (x < -14 || x > W) return;
    g.drawImage(im, x, y); if (c.id === 7 && ['walk', 'build', 'bash'].includes(c.st)) { G.rect(g, x + 4 + (c.dir > 0 ? 1 : 0), y + 3, 5, 2, '#101018'); } // one of them is far too cool for this
    if (party && c.st !== 'splat' && c.st !== 'float') { const h = ['#ff5fa2', '#4ad0ff', '#ffe14a'][c.id % 3]; G.rect(g, x + 5, y - 1, 4, 2, h); G.rect(g, x + 6, y - 3, 2, 2, h); }
    if (xmas && !party && !['splat', 'float', 'drown', 'exit'].includes(c.st)) { G.rect(g, x + 4, y, 6, 1, '#fff'); G.rect(g, x + 5, y - 2, 4, 2, '#e83838'); G.rect(g, x + (c.dir > 0 ? 4 : 8), y - 3, 2, 1, '#e83838'); G.rect(g, x + (c.dir > 0 ? 3 : 10), y - 3, 1, 1, '#fff'); }
    if (c.fuse > 0) G.text(g, String(Math.ceil(c.fuse / 20)), x + 7, y - 8, { small: true, align: 'center', color: '#fff', outline: INK });
  }
  function drawHatch(g, L, ox, k) {
    const x = L.hatch[0] - ox - 18, y = L.hatch[1] - 6, a = clamp((k - 12) / 20, 0, 1); G.rect(g, x - 1, y - 1, 38, 10, INK); G.rect(g, x, y, 36, 8, '#a06838'); G.rect(g, x, y, 36, 2, '#e0a868'); G.rect(g, x, y + 6, 36, 2, '#5c3820'); for (const i of [2, 32]) { G.rect(g, x + i, y + 2, 2, 4, '#f0d060'); } G.rect(g, x + 7, y + 3, 22, 4, INK); G.text(g, 'INIT', x + 18.5, y + 2, { small: true, align: 'center', color: '#ffd870' });
    G.rect(g, x + 4, y + 8, 28, 3, '#08060c'); const w = Math.round(14 * (1 - a)), h = Math.round(12 * a); for (const s of [0, 1]) { const X = s ? x + 32 - Math.max(3, w) : x + 4; G.rect(g, X - 1, y + 8, Math.max(3, w) + 2, 3 + h, INK); G.rect(g, X, y + 8, Math.max(3, w), 2 + h, '#c08848'); G.rect(g, X, y + 8, 1, 2 + h, '#f0c080'); }
  }
  function drawExit(g, L, ox) {
    const [ex, ey] = L.exit, x = ex - ox, y = ey, X = G.rect; if (x < -40 || x > 296) return; X(g, x - 15, y - 24, 31, 24, INK); X(g, x - 14, y - 23, 29, 23, '#8c8298'); for (let j = 0; j < 23; j += 5) { X(g, x - 14, y - 23 + j + 4, 29, 1, '#584e68'); for (let i = (j % 2) * 4; i < 29; i += 8) X(g, x - 14 + i, y - 23 + j, 1, 4, '#584e68'); } X(g, x - 14, y - 23, 29, 1, '#d8d0e8'); X(g, x - 14, y - 23, 1, 23, '#d8d0e8'); G.disc(g, x, y - 10, 8, INK); X(g, x - 8, y - 10, 17, 10, INK); G.disc(g, x, y - 9, 6, '#2c50c8'); X(g, x - 6, y - 9, 13, 9, '#2c50c8'); const p = t >> 3 & 3; for (let i = 0; i < 3; i++) G.disc(g, x, y - 7, Math.max(0, 5 - ((i * 2 + p) % 6)), i & 1 ? '#80c0ff' : '#4880f0'); X(g, x - 18, y - 31, 37, 10, INK); X(g, x - 17, y - 30, 35, 8, '#c0b8d0'); X(g, x - 17, y - 30, 35, 1, '#f0ecff'); G.text(g, 'PROD', x + .5, y - 28, { small: true, align: 'center', color: '#30204c' });
    for (const s of [-1, 1]) { const q = x + s * 13; X(g, q - 1, y - 36, 3, 5, INK); X(g, q, y - 36, 1, 5, '#c08040'); const f = (t >> 2) + (s > 0 ? 1 : 0); G.disc(g, q, y - 39 + (f & 1), 3, '#f04820'); G.disc(g, q, y - 39 + (f >> 1 & 1), 2, '#ffa030'); X(g, q, y - 43 + (f & 1), 1, 5, '#ffe880'); }
  }
  function drawHaz(g, L, ox) {
    for (const [arr, a, b, c, d] of [[L.water, '#1c48b0', '#3478e0', '#a0e0ff', '#fff'], [L.lava, '#a02010', '#e85018', '#ffc040', '#fff0a0']]) for (const [x, y, w] of arr || []) { const X0 = Math.max(0, x - ox), X1 = Math.min(W, x + w - ox); if (X1 <= X0) continue; G.rect(g, X0, y + 3, X1 - X0, VH - y, a); for (let i = X0; i < X1; i++) { const q = i + ox, h = Math.round(Math.sin(q * .22 + t * .08) * 1.5 + Math.sin(q * .1 - t * .05)); g.fillStyle = b; g.fillRect(i, y + h, 1, 7); g.fillStyle = c; g.fillRect(i, y + h, 1, 1); if ((q + (t >> 3)) % 17 < 5) { g.fillRect(i, y + 9 + ((q / 17 | 0) & 1) * 4, 1, 1); } if ((q * 7 + (t >> 2)) % 61 === 0) { g.fillStyle = d; g.fillRect(i, y + h - 1, 1, 1); } } }
    for (const [x, y] of L.flame || []) { const X = x - ox; G.rect(g, X - 6, y - 4, 13, 5, INK); G.rect(g, X - 5, y - 3, 11, 3, '#8088a0'); G.rect(g, X - 5, y - 3, 11, 1, '#d0d8f0'); for (let i = 0; i < 5; i++) { const h = 8 + (Math.sin(t * .4 + i * 2) + 1) * 5; G.rect(g, X - 4 + i * 2, y - 4 - h, 2, h, '#f05020'); G.rect(g, X - 3 + i * 2, y - 4 - h * .6, 1, h * .6, '#ffe070'); } }
    if (S && mode === 'play') for (const k of S.crush) { const X = k.x - ox, top = k.y - 58, d = k.t === 0 ? 0 : k.t < 7 ? (k.t / 7) ** 2 * 30 : k.t < 14 ? 30 : Math.max(0, 30 - (k.t - 14)); G.rect(g, X - 30, top - 8, 61, 11, INK); G.rect(g, X - 29, top - 7, 59, 9, '#a83040'); G.rect(g, X - 29, top - 7, 59, 1, '#f08080'); G.text(g, 'DEPRECATED', X + 1, top - 5, { small: true, align: 'center', color: '#ffe8a0' }); G.rect(g, X - 4, top + 3, 9, d + 8, INK); G.rect(g, X - 3, top + 3, 7, d + 8, '#8890a8'); G.rect(g, X - 3, top + 3, 2, d + 8, '#d8e0f0'); G.rect(g, X - 13, top + 10 + d, 27, 18, INK); G.rect(g, X - 12, top + 11 + d, 25, 16, '#606880'); G.rect(g, X - 12, top + 11 + d, 25, 2, '#c0c8e0'); G.rect(g, X - 12, top + 23 + d, 25, 4, '#e0b030'); for (let i = 0; i < 25; i += 8) G.rect(g, X - 12 + i, top + 23 + d, 4, 4, INK); G.text(g, 'API', X + 1, top + 15 + d, { small: true, align: 'center', color: '#fff' }); }
  }
  function drawWorld(g, S, ox) {
    const L = S.L; g.drawImage(bg, -Math.round(ox * .5), 0); if (L.exit && L !== titleLevel) drawExit(g, L, ox); drawHaz(g, L, ox); g.drawImage(S.T.img, ox, 0, W, VH, 0, 0, W, VH); drawHatch(g, L, ox, L === titleLevel ? 60 : hatchT); if (L === titleLevel) drawExit(g, L, ox); for (const c of S.cl) drawClem(g, c, ox); for (const p of S.parts) G.rect(g, p.x - ox, p.y, 2, 2, p.c); if (xmas) for (let i = 0; i < 50; i++) G.rect(g, (hash(i, 1) * 256 + Math.sin(t * .02 + i) * 12 + 256) % 256, (hash(i, 2) * VH + t * (.3 + hash(i, 3) * .5)) % VH, 1 + (i & 1), 1 + (i & 1), '#fff');
  }
  function icon(g, k, x, y) {
    if (SK.includes(k)) { g.drawImage(ICON[k], x + 1, y + 9); return; }
    const X = G.rect; if (k === 'pause') { const c = paused ? '#ffe070' : '#d8d8f0'; X(g, x + 4, y + 10, 3, 9, c); X(g, x + 9, y + 10, 3, 9, c); } else if (k === 'ff') { for (const o of [2, 7]) for (let i = 0; i < 5; i++) X(g, x + o + i, y + 10 + i, 1, 9 - i * 2, ff ? '#ffe070' : '#d8d8f0'); } else if (k === 'nuke') { G.disc(g, x + 7, y + 13, 4, '#f06030'); G.disc(g, x + 7, y + 12, 3, '#ffc050'); X(g, x + 6, y + 15, 3, 6, '#f06030'); X(g, x + 4, y + 20, 7, 1, '#ffc050'); } else { X(g, x + 4, y + 14, 7, 2, '#d8d8f0'); if (k === 'rr+') X(g, x + 6, y + 11, 2, 7, '#d8d8f0'); }
  }
  function drawPanel(g, S) {
    const L = LV[lv]; G.rect(g, 0, VH, W, H - VH, '#181428'); G.rect(g, 0, VH, W, 1, '#8880a8'); const c = demo ? null : cur.lock || under(), extra = c ? (c.climb && c.floaty ? 'ATHLETE' : c.climb && c.st === 'walk' ? 'CLIMBER' : c.floaty && c.st === 'walk' ? 'FLOATER' : STN[c.st] || '') : ''; const left = Math.max(0, S.limit - S.steps) / 20 | 0;
    G.text(g, demo ? 'DEMO: PRESS ' + api.btn('b') : c ? extra : hot ? ({ 'rr-': 'SLOWER', 'rr+': 'FASTER', pause: 'PAUSE', nuke: 'RM -RF', ff: 'FAST FWD' }[hot] || SKN[hot]) : '', 3, 178, { color: '#7cf080' }); if (!demo) G.text(g, 'OUT ' + S.cl.length, 84, 178, { color: '#7cf080' }); G.text(g, 'IN ' + Math.floor(S.saved / L.count * 100) + '%', 138, 178, { color: pop > 0 ? '#fff' : S.saved / L.count * 100 >= L.need ? '#ffe070' : '#7cf080' }); G.text(g, 'TIME ' + (left / 60 | 0) + '-' + String(left % 60).padStart(2, '0'), 253, 178, { align: 'right', color: left < 30 && t & 16 ? '#ff6050' : '#7cf080' });
    PANEL.forEach((k, i) => { const x = BX + i * BW, s = SK.includes(k), n = s ? S.sk[k] || 0 : k === 'rr-' ? L.rr : k === 'rr+' ? S.rr : null, on = sel === k, dead = s && !n; G.rect(g, x, BY, BW - 1, BH, on ? '#fff' : '#58507c'); G.rect(g, x + 1, BY + 1, BW - 3, BH - 2, on ? '#5848a8' : dead ? '#221c34' : k === 'nuke' && nukeT > 0 && t & 4 ? '#a02020' : hot === k ? '#403868' : '#302850'); if (!on) G.rect(g, x + 1, BY + 1, BW - 3, 1, '#40386c'); if (dead) g.globalAlpha = .3; icon(g, k, x, BY); g.globalAlpha = 1; if (n != null && !(s && !n)) G.text(g, n >= 99 && s ? '--' : String(n).padStart(2, '0'), x + 7.5, BY + 2, { small: true, align: 'center', color: on ? '#ffe070' : '#fff' }); });
    const q = MM(); G.rect(g, q.x - 1, BY, q.w + 2, BH, '#8880a8'); G.rect(g, q.x, BY + 1, q.w, BH - 2, '#0c0a18'); g.save(); g.beginPath(); g.rect(q.x, BY + 1, q.w, BH - 2); g.clip(); const hh = BH - 2, y0 = BY + 1, sy = hh / VH; g.globalAlpha = .8; g.drawImage(S.T.img, q.x, y0, q.w, hh); g.globalAlpha = 1; for (const c of S.cl) G.rect(g, q.x + c.x * q.s, y0 + c.y * sy - 1, 1, 1, '#ffe070'); if (L.exit) G.rect(g, q.x + L.exit[0] * q.s - 1, y0 + L.exit[1] * sy - 3, 3, 3, t & 16 ? '#80c0ff' : '#fff'); G.frame(g, q.x + cam * q.s, BY + 1, W * q.s, BH - 2, '#fff'); g.restore();
    G.text(g, nukeT > 0 ? 'NUKE THEM ALL? PRESS AGAIN TO CONFIRM.' : lonely ? 'ONLY BLOCKERS LEFT. THEY WOULD WAIT FOREVER. WRAPPING UP...' : !paused && t - moveT > 1500 && (t >> 8 & 1) ? 'STUCK? ' + api.btn('select') + ' TWICE BLOWS IT ALL UP AND ENDS THE LEVEL.' : t < 420 || paused ? (paused ? waitT > 900 ? 'THEY ARE WAITING. THEY WOULD WAIT FOREVER.' : 'PAUSED. YOU CAN STILL HAND OUT JOBS.' : tipOf(lv)) : api.btn('l') + '/' + api.btn('r') + ' JOB  ' + api.btn('b') + ' GIVE  ' + api.btn('a') + ' NEXT CLEM  ' + api.btn('y') + ' FAST  ' + api.btn('x') + ' PAUSE', 128, 215, { small: true, align: 'center', color: nukeT > 0 ? '#ff8070' : t < 420 || paused ? '#ffe070' : '#a098c0' });
  }
  function drawCursor(g) {
    const c = demo ? null : cur.lock || under(), x = Math.round(c && cur.y < VH ? c.x - cam : cur.x), y = Math.round(c && cur.y < VH ? c.y - 4 : cur.y), col = c ? (S.can(c, sel) && S.sk[sel] > 0 ? '#fff' : '#ff9080') : '#b8b0d8', r = c ? 8 : 7;
    if (cur.y >= VH && !demo) { G.line(g, cur.x, cur.y, cur.x, cur.y + 8, INK, 3); G.line(g, cur.x, cur.y, cur.x, cur.y + 7, '#fff', 1); G.line(g, cur.x, cur.y, cur.x + 5, cur.y + 5, '#fff', 2); return; }
    for (const [o, k] of [[1, INK], [0, col]]) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const X = x + a * r + o, Y = y + b * r + o; G.rect(g, a < 0 ? X : X - 3, Y, 4, 1, k); G.rect(g, X, b < 0 ? Y : Y - 3, 1, 4, k); } if (!c) { G.rect(g, x - 2, y, 5, 1, col); G.rect(g, x, y - 2, 1, 5, col); }
  }
  function drawPlay(g) {
    const ox = Math.round(cam); drawWorld(g, S, ox); if (msg && msg.t > 0) { const w = msg.s.length * (msg.big ? 6 : 4), x = clamp(msg.x - ox, w / 2 + 3, W - w / 2 - 3); G.text(g, msg.s, x, msg.y - msg.t * .2, { small: !msg.big, align: 'center', color: '#fff', outline: INK }); } else if (msg && msg.big) G.text(g, msg.s, 128, msg.y, { align: 'center', color: '#5dff6a', outline: INK });
    if (lv === 0 && !S.used && !demo && !msg) { const c = S.cl.find(c => c.st === 'walk'); if (c) { const x = clamp(c.x - ox, 20, 236), y = c.y - 25 - (t >> 3 & 1); G.text(g, 'CLICK ME', x, y, { small: true, align: 'center', color: '#ffe070', outline: INK }); for (let i = 0; i < 3; i++) G.rect(g, x - 3 + i, y + 7 + i, 5 - i * 2, 1, '#ffe070'); } }
    if (hatchT > 30 && hatchT < 60 && !demo) G.text(g, "LET'S GO!", clamp(LV[lv].hatch[0] - ox, 34, 222), LV[lv].hatch[1] + 22, { align: 'center', color: '#fff', outline: INK }); if (paused && t & 16) G.text(g, 'PAUSED', 128, 6, { align: 'center', color: '#ffe070', outline: INK }); drawPanel(g, S); drawCursor(g);
  }
  let soilC = null; const soil = g => { if (!soilC) { const T = buildTerrain({ style: 'dirt', w: 256, t: [['b', 0, 0, 256, 176]] }); soilC = G.canvas(W, H); soilC[1].drawImage(T.img, 0, -8); soilC[1].drawImage(T.img, 0, 40, 256, 60, 0, 164, 256, 60); soilC[1].globalAlpha = .72; G.rect(soilC[1], 0, 0, W, H, '#1c1018'); } g.drawImage(soilC[0], 0, 0); };
  const mark = (g, x, y) => { const im = SPR.walk[(t >> 3) % 4][0]; g.drawImage(im, x, y); };
  function drawTitle(g) {
    drawWorld(g, titleSim, 0); G.rect(g, 0, VH, W, 48, '#181428'); G.rect(g, 0, VH, W, 1, '#8880a8'); G.text(g, "SMALL CLAWDS. BIG DROPS. YOU'RE THE PROMPT.", 128, 81, { small: true, align: 'center', color: '#ffe8b0', outline: INK });
    opts().forEach((o, i) => { const s = o === 'PLAY' ? (unlocked() ? 'CONTINUE: LEVEL ' + (unlocked() + 1) : 'PLAY') : o === 'LEVELS' ? 'CHOOSE A LEVEL' : 'ENTER A CODE', on = menu === i; G.text(g, s, 128, 95 + i * 14, { align: 'center', color: on ? '#ffe070' : '#d8d0e8', outline: INK }); if (on) mark(g, 128 - s.length * 3 - 20, 94 + i * 14); });
    G.text(g, 'POINT AND CLICK, OR D-PAD + ' + api.btn('b') + ' TO GIVE A JOB', 128, 182, { small: true, align: 'center', color: '#a8f0a8' }); G.text(g, api.btn('l') + '/' + api.btn('r') + ' CHANGE JOB   ' + api.btn('y') + ' FAST   ' + api.btn('x') + ' THINK', 128, 192, { small: true, align: 'center', color: '#a8f0a8' }); G.text(g, api.best() ? 'BEST ' + api.best() + ' OF 10000' : 'NO CLEMMINGS WERE CONSULTED', 128, 204, { small: true, align: 'center', color: '#ffe070' }); G.text(g, '(C) 1991 PSYGNATURE. DO NOT EAT THE DISKETTE.', 128, 214, { small: true, align: 'center', color: '#7870a0' });
  }
  function drawLevels(g) {
    soil(g); G.text(g, 'CHOOSE A LEVEL', 128, 10, { align: 'center', scale: 2, color: '#ffe070', outline: INK }); const n = unlocked(), b = SAVE(); LV.forEach((l, i) => { const y = 34 + i * 16, on = menu === i, op = i <= n; if (on) { G.rect(g, 6, y - 1, 244, 14, '#5848a8'); mark(g, 8, y + 3); } G.text(g, String(i + 1).padStart(2, ' ') + ' ' + (op ? l.n : '? ? ?'), 24, y + 2, { color: op ? '#fff' : '#786878' }); G.text(g, b[i] != null ? b[i] + '%' : op ? 'NEW' : 'LOCKED', 246, y + 4, { small: true, align: 'right', color: b[i] != null ? '#a8f0a8' : '#ffb060' }); }); G.text(g, api.btn('b') + ' SELECT   ' + api.btn('a') + ' BACK', 128, 208, { small: true, align: 'center', color: '#d0c0d8' });
  }
  function drawCode(g) {
    soil(g); G.text(g, 'ENTER CODE', 128, 24, { align: 'center', scale: 2, color: '#ffe070', outline: INK }); G.text(g, 'It is in the notebook by the TV.\nIf your sister has not drawn on it.', 128, 48, { align: 'center', color: '#e0d0d8' }); for (let i = 0; i < 6; i++) { const x = 74 + i * 18; G.rect(g, x, 76, 15, 18, INK); G.frame(g, x, 76, 15, 18, i === code.length ? '#ffe070' : '#8878a0'); if (code[i]) G.text(g, code[i], x + 5, 81, { color: '#fff' }); }
    for (let i = 0; i < 27; i++) { const x = 38 + (i % 9) * 20, y = 104 + (i / 9 | 0) * 18, on = cl[0] === i % 9 && cl[1] === (i / 9 | 0); G.rect(g, x, y, 18, 16, on ? '#5848a8' : '#2c2040'); if (on) G.frame(g, x, y, 18, 16, '#fff'); G.text(g, i === 26 ? '<' : LET[i], x + 7, y + 4, { color: on ? '#ffe070' : '#d8d0e8' }); } if (msg) G.text(g, msg.s, 128, 172, { small: true, align: 'center', color: '#ff9080', outline: INK }); G.text(g, api.btn('b') + ' TYPE   ' + api.btn('a') + ' DELETE / BACK', 128, 200, { small: true, align: 'center', color: '#d0c0d8' });
  }
  function drawBrief(g) {
    const L = LV[lv]; soil(g); G.rect(g, 14, 10, 228, 74, INK); G.frame(g, 15, 11, 226, 72, '#c0b0d8'); const s = Math.min(222 / L.w, 68 / VH), w = L.w * s, h = VH * s; G.rect(g, 17, 13, 222, 68, STY[L.style].sky[1]); g.drawImage(minis[lv], 128 - w / 2, 13 + (68 - h) / 2, w, h); const px = 128 - w / 2, py = 13 + (68 - h) / 2; if (t & 16) { G.rect(g, px + L.exit[0] * s - 2, py + L.exit[1] * s - 6, 4, 6, '#80c0ff'); G.rect(g, px + L.hatch[0] * s - 4, py + L.hatch[1] * s - 2, 8, 3, '#ffc070'); }
    G.text(g, 'LEVEL ' + (lv + 1), 128, 92, { align: 'center', color: '#ffb070', outline: INK }); G.text(g, L.n, 128, 104, { align: 'center', color: '#fff', outline: INK }); [['CLEMMINGS', L.count], ['TO BE SAVED', L.need + '%'], ['RELEASE RATE', L.rr], ['TIME', L.time + ' MINUTES'], ['CODE', L.code || 'NONE NEEDED']].forEach(([a, b], i) => { G.text(g, a, 122, 122 + i * 11, { align: 'right', color: ['#80c0ff', '#a8f0a8', '#ffb0c0', '#ffe070', '#d0a8ff'][i] }); G.text(g, String(b), 134, 122 + i * 11, { color: '#fff' }); });
    G.text(g, tipOf(lv), 128, 182, { small: true, align: 'center', color: '#ffe8b0' }); if (t % 50 < 36) G.text(g, 'PRESS ' + api.btn('b') + ' TO BEGIN', 128, 194, { align: 'center', color: '#ffe070', outline: INK }); G.text(g, api.btn('y') + ' SHOW ME HOW (NO SHAME)   ' + api.btn('a') + ' BACK', 128, 210, { small: true, align: 'center', color: '#b8a8c8' });
  }
  function drawResult(g) {
    soil(g); const r = res; G.text(g, r.time < LV[lv].time * 60 ? 'ALL CLEMMINGS ACCOUNTED FOR' : 'YOUR TIME IS UP', 128, 18, { align: 'center', color: '#80c0ff', outline: INK }); G.text(g, LV[lv].n, 128, 32, { align: 'center', color: '#fff', outline: INK }); const k = Math.min(1, t / 50); G.text(g, 'YOU SAVED', 122, 54, { align: 'right', color: '#a8f0a8' }); G.text(g, Math.round(r.pc * k) + '%', 134, 51, { scale: 2, color: r.ok ? '#a8f0a8' : '#ff9080', outline: INK }); G.text(g, 'YOU NEEDED', 122, 74, { align: 'right', color: '#d0c0d8' }); G.text(g, r.need + '%', 134, 74, { color: '#d0c0d8' });
    const n = LV[lv].count; for (let i = 0; i < n; i++) { const x = 128 - Math.min(n, 15) * 7 + (i % 15) * 14, y = 90 + (i / 15 | 0) * 13, up = i < r.saved * k; g.drawImage(up ? SPR.walk[(t + i * 5 >> 3) % 4][0] : SPR.splat[0][0], x, y + (up ? 0 : 5)); }
    if (t > 40) { G.text(g, G.wrap(verdict(r.pc, r.need), 36), 128, 122, { align: 'center', color: '#ffe8b0', outline: INK, lh: 12 }); if (r.ok && lv < LV.length - 1) G.text(g, 'CODE FOR LEVEL ' + (lv + 2) + ': ' + LV[lv + 1].code, 128, 152, { align: 'center', color: '#d0a8ff', outline: INK }); if (r.best) G.text(g, 'NEW HIGH SCORE!', 128, 164, { small: true, align: 'center', color: '#ffe070' }); (r.ok ? [lv === LV.length - 1 ? 'TAKE A BOW' : 'NEXT LEVEL', 'TRY FOR MORE'] : ['TRY AGAIN', 'QUIT TO TITLE']).forEach((s, i) => { G.text(g, s, 128, 175 + i * 13, { align: 'center', color: menu === i ? '#ffe070' : '#a898b0', outline: INK }); if (menu === i) mark(g, 128 - s.length * 3 - 20, 174 + i * 13); }); }
  }
  let vicBG = null;
  function drawVictory(g) {
    if (!vicBG) { const L = { style: 'dirt', w: 256, t: [['r', 0, 150, 256, 26], ['e', 128, 150, 74, 26]] }, T = buildTerrain(L); vicBG = G.canvas(W, H); G.bands(vicBG[1], 0, 0, W, H, ['#281858', '#503080', '#9048a0', '#e07088', '#ffb070', '#ffe0a0']); vicBG[1].drawImage(T.img, 0, 0); vicBG[1].drawImage(T.img, 0, 60, 256, 100, 0, 176, 256, 100); G.rect(vicBG[1], 0, 176, W, 48, 'rgba(24,14,30,.75)'); } g.drawImage(vicBG[0], 0, 0);
    G.spark(g, 128, 84, 60 + Math.sin(endT * .05) * 6, '#fff0c0', endT * .006); G.clawd(g, 128, 126, { scale: 4, pose: 'cheer', frame: endT >> 4, hat: 'crown' }); for (let i = 0; i < 16; i++) { const x = (endT * .5 + i * 17) % 290 - 16, d = (x - 128) / 74, y = Math.abs(d) < 1 ? 150 - Math.sqrt(1 - d * d) * 26 : 151, im = SPR.walk[(endT + i * 5 >> 3) % 4][0]; g.drawImage(im, x - 7, y - im.height); }
    for (let i = 0; i < 9; i++) { const y = (endT * .7 + i * 41) % 230 - 30, x = hash(i, 3) * 236 + Math.sin(endT * .03 + i) * 8, im = SPR.float[(endT >> 4) % 4][i & 1]; if (Math.abs(x - 124) > 46 || y < 40) if (y < 136) g.drawImage(im, x, y); } for (let i = 0; i < 40; i++) G.rect(g, (hash(i, 1) * 256 + Math.sin(endT * .04 + i) * 9) % 256, (hash(i, 2) * 224 + endT * (.6 + hash(i, 4))) % 176, 2, 2, ['#ff5fa2', '#4ad0ff', '#ffe14a', '#7cf080'][i & 3]);
    G.text(g, 'MERGED!', 128, 14, { scale: 3, align: 'center', color: '#ffe070', shadow: '#a84830', outline: INK }); const b = SAVE(); let tot = 0; for (const k in b) tot += b[k]; G.text(g, "Ten levels. Zero code reviews.\nYou're absolutely right: they WERE\nfollowing you on purpose.", 128, 180, { align: 'center', color: '#fff', lh: 10 }); G.text(g, 'AVERAGE SAVED ' + Math.round(tot / LV.length) + '%' + (endT > 240 ? '    PRESS ' + api.btn('start') : ''), 128, 213, { small: true, align: 'center', color: '#ffe070' });
  }
  function draw(g) { if (mode === 'title') drawTitle(g); else if (mode === 'levels') drawLevels(g); else if (mode === 'code') drawCode(g); else if (mode === 'brief') drawBrief(g); else if (mode === 'play') drawPlay(g); else if (mode === 'result') drawResult(g); else drawVictory(g); }
  function cheat(id) {
    if (id === 'konami') { party = !party; api.toast(party ? 'Party hats! Morale is up 400%.' : 'Hats off.'); if (mode === 'play' && party) for (let i = 0; i < 50; i++) S.parts.push({ x: cam + Math.random() * 256, y: 10, vx: (Math.random() - .5) * 3, vy: Math.random(), t: 0, c: ['#ff5fa2', '#4ad0ff', '#ffe14a'][i % 3] }); }
    if (id === 'sudo') { infinite = true; api.toast('sudo: every job, no limits'); if (S && mode === 'play' && !demo) for (const k of SK) S.sk[k] = 99; }
  }
  toTitle();
  const debug = {
    goto(n, i = 0) { if (n === 'title') toTitle(); else if (n === 'play') begin(i); else if (n === 'brief') brief(i); else if (n === 'levels') { mode = 'levels'; menu = 0; } else if (n === 'code') mode = 'code'; else if (n === 'demo') begin(i, true); else if (n === 'victory') victory(); else if (n === 'win') { if (!S || mode !== 'play') begin(i); S.saved = Math.ceil(LV[lv].count * .9); finish(); } else if (n === 'lose') { if (!S || mode !== 'play') begin(i); S.saved = 1; finish(); } },
    state() { return { mode, t, lv, sel, cam, paused, ff, menu, res, cur: { x: cur.x, y: cur.y, lock: cur.lock && cur.lock.id }, sim: S && { steps: S.steps, spawned: S.spawned, saved: S.saved, dead: S.dead, rr: S.rr, sk: S.sk, end: S.end, cl: S.cl.map(c => ({ id: c.id, x: c.x, y: c.y, dir: c.dir, st: c.st, climb: c.climb, floaty: c.floaty, fuse: c.fuse })) } }; },
    level(i) { return { ...LV[i], t: undefined }; }, open(n) { api.save.set('open', n); }
  };
  return { update, draw, cheat, canPause: () => mode === 'play' && !demo, debug };
}

/* ------------------------------------------------------------ box art */
function label(g, w, h) {
  const X = G.rect; G.bands(g, 0, 0, w, h, ['#102060', '#1c3c98', '#3068c8', '#60a0e8', '#a8d8f8']); G.spark(g, 190, 60, 90, 'rgba(255,255,255,.2)', .1);
  const T = buildTerrain({ style: 'dirt', w: 256, t: [['r', 0, 104, 150, 88], ['r', 150, 150, 106, 50], ['e', 60, 106, 66, 9]] }); g.drawImage(T.img, 0, 0); X(g, 0, 176, w, 16, INK);
  for (let i = 0; i < 6; i++) { const f = SPR.walk[i % 4][0]; g.drawImage(f, 4 + i * 23 - 4, 100 - f.height * 2 + (i === 5 ? 2 : 0), 28, f.height * 2); } for (const [x, y, k] of [[168, 74, 0], [210, 84, 1], [146, 112, 2]]) { const f = SPR.float[k][k & 1]; g.drawImage(f, x, y, 42, 36); } const s = SPR.splat[0][0]; g.drawImage(s, 222, 141, 28, 8); G.text(g, 'oh no', 214, 129, { color: '#fff', outline: INK });
  const [m, mg] = G.canvas(224, 40); G.text(mg, 'CLEMMINGS', 4, 4, { scale: 4, color: '#fff' }); mg.globalCompositeOperation = 'source-atop'; ['#c8ff80', '#80e048', '#48b838', '#ffd080', '#f0a050', '#d87840', '#a85030'].forEach((c, i) => X(mg, 0, 4 + i * 4, 224, 4, c)); const dk = G.tint(m, INK), rd = G.tint(m, '#7c2c1c'); for (const [a, b] of [[-3, 0], [3, 0], [0, -3], [0, 4], [-2, -2], [2, 2], [3, 4], [-2, 3], [2, -2]]) g.drawImage(dk, 18 + a, 8 + b); g.drawImage(rd, 20, 10); g.drawImage(m, 18, 8);
  X(g, 58, 46, 140, 12, INK); X(g, 59, 47, 138, 10, '#d84838'); G.text(g, 'SAVE THEM! (OR DO NOT)', 128.5, 50, { small: true, align: 'center', color: '#fff' }); G.text(g, '10 LEVELS. 8 JOBS. 0 COMMON SENSE.', 6, 182, { small: true, color: '#ffe070' }); G.text(g, 'SS-CLM', w - 5, 182, { small: true, align: 'right', color: '#c0b8d8' });
}
SS.register({
  id: 'lemmings', title: 'Clemmings', homage: 'Lemmings', year: 1991, genre: 'Puzzle', plastic: '#4a8f4f',
  blurb: 'They walk. They fall. They trust you completely. Hand out jobs and get enough tiny Clawds to production in one piece!',
  controls: [['up/down/left/right', 'Move the cursor (or just point)'], ['b', 'Give the job'], ['l/r', 'Change job'], ['a', 'Jump to next clemming'], ['y', 'Fast forward'], ['x', 'Pause and plan'], ['select', 'Nuke (press twice) to end a lost level']],
  cheats: [{ id: 'sudo', code: 'l r l r up up', name: 'sudo: unlimited jobs' }],
  label, create
});
})();
