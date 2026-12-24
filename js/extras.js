/* Not on the shelf: broadcast television, the suspicious multicart, and side A of the summer mixtape. */
(() => {
'use strict';
const G = SS.G, C = SS.C, W = 256, H = 224;

/* ------------------------------------------------ mixtape (all original) */
SS.mixtape = [
  { name: 'Track 1: "Gradient Descent (Into Love)"', song: { bpm: 112, ch: [
    { wave: 'pulse25', vol: .13, notes: 'E5:3 D5:1 C5:4 G4:4 A4:2 C5:2 | D5:3 C5:1 A4:4 -:8 | F5:3 E5:1 D5:4 A4:4 C5:2 D5:2 | E5:6 D5:2 -:8 | G5:3 E5:1 C5:4 G4:4 A4:2 C5:2 | D5:3 E5:1 A5:4 -:4 G5:2 E5:2 | F5:4 E5:4 D5:4 B4:4 | D5:6 G4:4 -:6' },
    { wave: 'square', vol: .05, notes: 'C4+E4+G4:2 -:2 C4+E4+G4:2 -:2 C4+E4+G4:2 -:2 C4+E4+G4:2 -:2 A3+C4+E4:2 -:2 A3+C4+E4:2 -:2 A3+C4+E4:2 -:2 A3+C4+E4:2 -:2 F3+A3+C4:2 -:2 F3+A3+C4:2 -:2 F3+A3+C4:2 -:2 F3+A3+C4:2 -:2 G3+B3+D4:2 -:2 G3+B3+D4:2 -:2 G3+B3+D4:2 -:2 G3+B3+D4:2 -:2' },
    { wave: 'tri', vol: .26, notes: 'C3:6 C3:2 G2:4 C3:4 A2:6 A2:2 E2:4 A2:4 F2:6 F2:2 C3:4 F2:4 G2:6 G2:2 D3:4 B2:4' },
    { wave: 'drums', vol: .2, notes: 'k:4 s:4 k:2 k:2 s:4' }, { wave: 'drums', vol: .16, notes: 'h:2 h h o' }] } },
  { name: 'Track 2: "Smells Like Clean Syntax"', song: { bpm: 126, ch: [
    { wave: 'saw', vol: .13, gate: .7, notes: 'E3+B3:2 E3+B3 -:2 E3+B3:1 E3+B3 C3+G3:2 C3+G3 -:2 C3+G3:1 C3+G3 D3+A3:2 D3+A3 -:2 D3+A3:1 D3+A3 A2+E3:2 A2+E3 -:2 B2+F#3:2' },
    { wave: 'pulse12', vol: .15, notes: '-:32 -:32 B4:4 G4:2 B4 C5:4 E5 | D5:4 A4:2 D5 C#5:6 -:2 | B4:4 D5:2 E5 G5:4 E5 | F#5:4 D5:2 F#5 E5:8' },
    { wave: 'tri', vol: .3, notes: 'E2:2 E2 -:2 E2 C3 C3 -:2 C3 D3 D3 -:2 D3 A2 A2 -:2 B2' }, { wave: 'drums', vol: .24, notes: 'k:2 h s h k k s h' }] } },
  { name: 'Track 3: "Wonderweights"', song: { bpm: 88, ch: [
    { wave: 'tri', vol: .16, pluck: 1, notes: 'G4:2 B4 D5 B4 E4 G4 B4 G4 C4 E4 G4 E4 D4 F#4 A4 F#4' }, { wave: 'sine', vol: .16, vib: .008, notes: '-:32 D5:4 B4:4 G4:6 A4:2 C5:4 B4:4 A4:8 | D5:4 E5:4 D5:4 B4:4 G4:4 A4:4 G4:8' }, { wave: 'tri', vol: .22, notes: 'G2:8 E2:8 C3:8 D3:8' }, { wave: 'drums', vol: .12, notes: 'k:4 s:4 -:2 k:2 s:4' }] } },
  { name: 'Track 4: recorded off the radio, DJ talks over the start', song: { bpm: 138, ch: [
    { wave: 'pulse25', vol: .11, notes: 'A4:2 -:1 A4:1 C5:2 A4:2 E5:3 D5:1 C5:2 D5:2 | G4:2 -:1 G4:1 B4:2 G4:2 D5:3 C5:1 B4:2 G4:2 | F4:2 -:1 F4:1 A4:2 F4:2 C5:3 B4:1 A4:2 C5:2 | E5:4 D5:2 C5:2 B4:4 G#4:4 | A5:3 G5:1 F5:2 A5 C6:4 A5 | B5:3 A5:1 G5:2 B5 D6:4 B5 | G5:3 E5:1 B4:2 E5 G5:4 E5 | A5:2 E5 C5 E5 A5:8 | F5:2 -:1 F5:1 A5:2 F5 C6:4 A5 | G5:2 -:1 G5:1 B5:2 G5 D6:4 B5 | E5:2 G#5 B5 E6 D6 B5 G#5 E5 | B4:4 D5:2 C5 B4:4 G#4' }, { wave: 'saw', vol: .1, gate: .5, notes: 'A2:2 A3 A2 A3 A2 A3 A2 A3 G2 G3 G2 G3 G2 G3 G2 G3 F2 F3 F2 F3 F2 F3 F2 F3 E2 E3 E2 E3 E2 E3 G#2 G#3 | F2 F3 F2 F3 F2 F3 F2 F3 | G2 G3 G2 G3 G2 G3 G2 G3 | E2 E3 E2 E3 E2 E3 E2 E3 | A2 A3 A2 A3 A2 A3 A2 A3 | F2 F3 F2 F3 F2 F3 F2 F3 | G2 G3 G2 G3 G2 G3 G2 G3 | E2 E3 E2 E3 E2 E3 E2 E3 | E2 E3 E2 E3 E2 E3 G#2 G#3' }, { wave: 'drums', vol: .24, notes: 'k:4 ks:4' }, { wave: 'drums', vol: .16, notes: '-:2 o:2' }] } }
];

/* ------------------------------------------------ the other kids at school: critters, not likenesses */
const specs = R => { for (const x of [6, 14]) { R(x, 13, 4, 4, '#222'); R(x + 1, 14, 2, 2, '#fdeee2'); } R(10, 14, 4, 1, '#222'); R(8, 14, 1, 2, '#1b1210'); R(15, 14, 1, 2, '#1b1210'); };
const KID = {
  clawd: [{ eyes: 'happy' }, () => {}],
  sam: [{ color: '#6aa596' }, R => { R(6, 10, 12, 2, '#6b4a33'); R(7, 9, 9, 1, '#6b4a33'); R(6, 17, 12, 3, '#59606e'); R(11, 17, 2, 1, '#e9ecef'); }],
  dario: [{ color: '#D97757' }, R => { R(6, 10, 12, 2, '#33221a'); for (let i = 0; i < 4; i++) { R(6 + i * 3, 8 + (i & 1), 3, 2, i & 1 ? '#4a3226' : '#33221a'); R(7 + i * 3, 10, 1, 1, '#5e4233'); } R(5, 10, 1, 3, '#33221a'); R(18, 10, 1, 3, '#33221a'); specs(R); R(6, 18, 12, 2, '#2f4a86'); }],
  daniela: [{ color: '#D97757', eyes: 'happy' }, R => { R(5, 10, 14, 2, '#3a261d'); R(5, 12, 1, 6, '#3a261d'); R(18, 12, 1, 6, '#3a261d'); R(19, 14, 4, 6, '#f4f1ea'); R(20, 16, 2, 1, '#888'); R(20, 18, 2, 1, '#888'); }],
  ilya: [{ color: '#c2ab8c', eyes: 'big' }, R => { R(6, 17, 12, 3, '#33363f'); R(5, 11, 1, 3, '#5a4a3a'); R(18, 11, 1, 3, '#5a4a3a'); }],
  demis: [{ color: '#5b8def' }, R => { R(6, 10, 12, 2, '#2a2430'); specs(R); R(20, 15, 2, 2, '#fff'); R(20, 17, 2, 2, '#fff'); R(19, 19, 4, 2, '#fff'); }],
  mark: [{ color: '#4f7fe0' }, R => { for (let i = 0; i < 12; i++) R(6 + i, 10 - (i & 1), 1, 3, '#7a5638'); R(8, 18, 8, 1, '#ffcb4d'); R(6, 19, 12, 1, '#222'); }],
  elon: [{ color: '#9a9fa8', hat: 'helmet' }, R => { R(20, 8, 2, 8, '#e9ecef'); R(20, 7, 2, 1, '#d8322c'); R(19, 14, 4, 2, '#d8322c'); R(20, 16, 2, 2, '#ffb92e'); }],
  jensen: [{ color: '#7fae4a' }, R => { R(6, 10, 12, 2, '#cfd2d8'); R(6, 16, 12, 4, '#17171c'); R(4, 16, 2, 2, '#17171c'); R(18, 16, 2, 2, '#17171c'); R(11, 16, 2, 4, '#4a4a55'); R(7, 16, 2, 1, '#6a6a78'); }]
};
const kids = {}; SS.kid = (n, pose = 'stand', fr = 0) => kids[n + pose + (fr & 3)] || (kids[n + pose + (fr & 3)] = (() => { const [o, f] = KID[n], [c, g] = G.canvas(24, 24); g.drawImage(G.clawdImg({ ...o, pose, frame: fr }), 0, 0); const up = pose === 'cheer' || pose === 'walk' ? fr & 1 : 0; f((x, y, w, h, k) => G.rect(g, x, y - up, w, h, k)); return c; })());

/* ------------------------------------------------ what's on TV */
const weatherSong = { bpm: 84, ch: [{ wave: 'tri', vol: .14, pluck: 1, notes: 'E4+G4+B4:6 D4:2 E4:8 F4+A4+C5:6 E4:2 F4:8 D4+F4+A4:6 C4:2 D4:8 G4+B4+D5:8 F4:8 | G4+C5+E5:6 D5:2 C5:8 | F4+A4+C5:6 G4:2 A4:8 | D4+F4+C5:6 A4:2 F4:8 | D4+F4+B4:8 G4:8' }, { wave: 'sine', vol: .14, notes: '-:4 B4:2 C5 D5:8 -:4 C5:2 B4 A4:8 -:4 A4:2 B4 C5:8 B4:12 -:4 | -:4 E5:2 D5 C5:8 | -:4 A4:2 C5 E5:8 | -:4 F5:2 E5 D5:8 | G5:4 F5 D5 -' }, { wave: 'tri', vol: .18, notes: 'C3:16 F2:16 D3:16 G2:16 | A2 F2 D3 G2' }, { wave: 'drums', vol: .06, notes: 'h:2 h k h' }] };
const danceSong = { bpm: 122, ch: [{ wave: 'pulse25', vol: .13, notes: 'C5:2 -:2 Eb5:2 C5:2 -:2 Bb4:2 G4:4 | C5:2 -:2 Eb5:2 F5:2 -:2 Eb5:2 C5:4 | C5:2 -:2 Eb5:2 C5:2 -:2 Bb4:2 G4:4 | C5:2 -:2 Eb5:2 Ab5:2 -:2 G5:2 D5:4 | G5:4 Eb5:2 C5 F5:4 D5 | Eb5:4 C5:2 Ab4 D5:4 B4 | G5:4 Eb5:2 C5 Bb5:4 F5 | Eb5:2 C5 Eb5 Ab5 G5:8' }, { wave: 'tri', vol: .26, notes: 'C3:2 C3 C4 C3 Bb2 Bb2 Bb3 Bb2 Ab2 Ab2 Ab3 Ab2 G2 G2 G3 G2' }, { wave: 'drums', vol: .2, notes: 'k:2 h ks h' }] };
const boutSong = { bpm: 144, ch: [{ wave: 'saw', vol: .1, gate: .6, notes: 'D4:2 D4 F4 D4 G4 F4 D4 C4 | D4:2 D4 F4 D4 A4 G4 F4 E4 | Bb3:2 Bb3 D4 Bb3 F4 D4 C4 Bb3 | A3:2 C#4 E4 A4 G4:4 E4' }, { wave: 'tri', vol: .26, notes: 'D2:2 D3 D2 D3 D2 D3 D2 D3 | D2 D3 D2 D3 D2 D3 D2 D3 | Bb2 Bb3 Bb2 Bb3 Bb2 Bb3 Bb2 Bb3 | A2 A3 A2 A3 A2 A3 A2 A3' }, { wave: 'drums', vol: .2, notes: 'k:2 h s h k k s h' }] };
/* move by move: who acts, what the announcer yells, damage to [sam, dario] */
const BOUT = [
  ['', 'TONIGHT! FOR THE BELT!\nSAM VS. DARIO', 0, 0], ['sam', 'SAM OPENS WITH A\nSURPRISE LIVESTREAM!', 0, 9], ['dario', 'DARIO COUNTERS WITH A\n15,000 WORD ESSAY!', 8, 0], ['nap', 'THE CROWD IS STILL\nON PAGE TWO!', 0, 0], ['sam', 'SAM POSTS ONE\nMYSTERIOUS STRAWBERRY!', 0, 10],
  ['dario', 'DARIO CHECKS THE MOVE\nFOR SAFETY. IT PASSES!', 11, 0], ['sam', 'SAM RAISES MORE MONEY\nBETWEEN PUNCHES!', 0, 9], ['both', 'NEW MODEL! NEWER MODEL!\nNOBODY KNOWS THE NAMES!', 9, 9], ['board', 'THE BOARD STOPS THE FIGHT!\nTHE BOARD HAS LEFT!', 0, 0], ['jensen', 'WINNER: JENSEN, WHO SOLD\nTHEM BOTH THE GLOVES!', 0, 0]
];
const CH = [3, 5, 8, 9, 11, 13];
SS.register({
  id: 'antenna', title: 'Antenna TV', hidden: true, noBoot: true, unattended: true, controls: [['up/down', 'Change the channel']], label() {},
  create(api) {
    let t = 0, ch = SS.store.get('chan', 2) % CH.length, flip = 0, osd = 120, music = null; const noise = G.canvas(W, H);
    const songs = [null, weatherSong, danceSong, boutSong, null, null];
    const set = d => { ch = (ch + d + CH.length) % CH.length; SS.store.set('chan', ch); flip = 10; osd = 120; t = 0; api.tone({ wave: 'noise', f: 9000, d: .12, v: .12 }); if (CH[ch] === 3) SS.found && SS.found('tvstatic'); };
    const stat = (g, a = 1) => { const [c, q] = noise, im = q.createImageData(W, H), d = im.data; for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 200 | 0; d[i] = d[i + 1] = v; d[i + 2] = v + 12; d[i + 3] = 255; } q.putImageData(im, 0, 0); g.globalAlpha = a; g.drawImage(c, 0, 0); g.globalAlpha = 1; };
    const FORE = [['MON', 71, 'sun'], ['TUE', 68, 'cloud'], ['WED', 404, 'none'], ['THU', 72, 'rain'], ['FRI', 74, 'sun']];
    const draws = {
      3(g) { stat(g); if (t % 900 > 860) G.clawd(g, 128, 150, { scale: 6, alpha: .25 }); },
      5(g) { // the soothing weather loop
        G.bands(g, 0, 0, W, H, ['#1a1f7a', '#232c95', '#2f3cae', '#4a4fbf', '#7a5cb8', '#b06a9a']); G.rect(g, 0, 18, W, 24, '#e07b2a'); G.rect(g, 0, 40, W, 2, '#ffd36a'); G.spark(g, 20, 30, 9, '#fff'); const p = (t / 420 | 0) % 3; G.text(g, ['LOCAL FORECAST', 'EXTENDED OUTLOOK', 'YOUR LOCAL TOKENS'][p], 36, 26, { scale: 1, shadow: '#5a2408' }); G.text(g, '8:0' + (4 + p) + ' PM', 248, 26, { align: 'right', shadow: '#5a2408' });
        if (p === 0) G.text(g, 'TONIGHT: Mostly thoughtful with a\n30 percent chance of nuance. Lows\nnear 0.2. \n\nTOMORROW: Clear and concise,\nbecoming verbose by afternoon.\nHighs around 1.0.\n\nSATURDAY: Cartoons.', 22, 60, { lh: 14, shadow: '#000' });
        if (p === 1) FORE.forEach(([d, f, w], i) => { const x = 10 + i * 48; G.panel(g, x, 58, 44, 108, { fill: '#26308f', edge: '#aab4ff', line: '#101654' }); G.text(g, d, x + 22, 66, { align: 'center', color: '#ffd36a' }); if (w === 'sun') { G.disc(g, x + 22, 98, 9, '#ffcb4d'); G.spark(g, x + 22, 98, 15, '#ffcb4d', t * .01); } if (w !== 'sun' && w !== 'none') { G.disc(g, x + 16, 100, 7, '#fff'); G.disc(g, x + 26, 97, 9, '#fff'); G.rect(g, x + 12, 101, 22, 6, '#fff'); if (w === 'rain') for (let k = 0; k < 4; k++) G.rect(g, x + 12 + k * 6, 110 + (t / 4 + k * 3) % 10, 1, 4, '#8fd0ff'); } if (w === 'none') G.text(g, '?', x + 18, 92, { scale: 2, color: '#ff8a8a' }); G.text(g, String(f), x + 22, 140, { align: 'center', scale: f > 99 ? 1 : 2, shadow: '#000' }); });
        if (p === 2) G.text(g, 'INPUT .................. FAIR\nOUTPUT ............... BREEZY\nCONTEXT ......... 200K, HUMID\nLATENCY .................. LOW\nBUGS ............ HIGH POLLEN\n\nBike to the arcade index:\n         EXCELLENT', 26, 62, { lh: 14, shadow: '#000' });
        G.rect(g, 0, 196, W, 28, '#11164f'); const s = '  SCHOOL CLOSINGS: NONE. SORRY.   ***   LOST CAT ON MAPLE ST. ANSWERS TO "SUDO"   ***   POOL OPENS AT TEN   ***  '; const w = G.width(s), x = W - (t * .9) % (w + W); G.text(g, s, x, 206, { color: '#ffe9a8' });
      },
      8(g) { // music television
        const b = Math.floor(t / 14.75), hue = ['#ff5f8f', '#38d6c4', '#ffc53d', '#5a7bff'][b >> 2 & 3]; G.rect(g, 0, 0, W, H, G.shade(hue, -.55)); for (let i = 0; i < 9; i++) { const r = ((i * 26 + t * 1.2) % 234); g.strokeStyle = i % 2 ? hue : G.shade(hue, -.25); g.lineWidth = 7; g.strokeRect(128 - r * .75, 100 - r * .6, r * 1.5, r * 1.2); }
        for (let y = 172; y < 224; y += 13) for (let x = 0; x < W; x += 32) G.rect(g, x, y, 32, 13, ((x >> 5) + (y / 13 | 0) + b) % 2 ? G.shade(hue, .3) : G.shade(hue, -.3)); [[50, 3], [206, 3], [128, 6]].forEach(([x, s], i) => { const j = Math.abs(Math.sin(t * .1065 + i)); G.disc(g, x, 200, s * 6, 'rgba(0,0,0,.25)'); G.clawd(g, x, 200 - j * 12, { scale: s, pose: b % 8 > 5 ? 'cheer' : j > .5 ? 'jump' : 'stand', frame: t >> 3, eyes: i === 2 ? 'shades' : 'happy', hat: i === 2 ? '' : 'phones', face: b & 1 ? 1 : -1 }); });
        if (t % 1400 < 420) { G.text(g, 'Clawd & The Weights\n"Boot Scoot Buffer"\nHaikus From A Terminal\nConstitutional Records', 12, 152, { shadow: '#000', lh: 10 }); } G.text(g, 'CTV', 242, 14, { align: 'right', scale: 2, color: '#fff', outline: '#000' });
      },
      9(g) { // Saturday Night Benchmarks. A cartoon.
        const N = BOUT.length, i = (t / 230 | 0) % N, q = t % 230, [who, line] = BOUT[i]; let hs = 100, hd = 100; for (let k = 0; k <= i; k++) if (k < i || q > 60) { hs -= BOUT[k][2]; hd -= BOUT[k][3]; }
        G.bands(g, 0, 0, W, 150, ['#160f2e', '#1e1440', '#2b1a55', '#3a2168']); for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(255,240,190,.07)'; g.beginPath(); const x = 40 + k * 88, d = Math.sin(t * .02 + k) * 30; g.moveTo(x, 0); g.lineTo(x + d - 34, 160); g.lineTo(x + d + 34, 160); g.fill(); }
        for (let k = 0; k < 34; k++) G.disc(g, 4 + (k % 17) * 15.5 + (k > 16 ? 7 : 0), (k > 16 ? 118 : 108) + (who === 'nap' ? 3 : Math.abs(Math.sin(t * .12 + k * 1.7)) * -4), 6, ['#4a3a7a', '#5a4690', '#3f3170'][k % 3]); if (who === 'nap') for (let k = 0; k < 4; k++) G.text(g, 'z', 30 + k * 62, 96 - (t + k * 20) % 40 / 3, { color: '#cfc4ff' });
        G.rect(g, 0, 150, W, 74, '#d9d2c4'); G.rect(g, 0, 150, W, 3, '#fff'); for (let k = 0; k < 3; k++) G.rect(g, 0, 112 + k * 12, W, 2, ['#e0201c', '#fff', '#2f63c4'][k]); for (const x of [6, 244]) G.rect(g, x, 100, 6, 54, '#ffcb4d');
        const hit = q > 40 && q < 76 ? Math.sin((q - 40) / 36 * Math.PI) : 0, sx = 78 + (who === 'sam' || who === 'both' ? hit * 34 : who === 'dario' ? -hit * 8 : 0), dx = 178 - (who === 'dario' || who === 'both' ? hit * 34 : who === 'sam' ? -hit * 8 : 0), im = (n, x, y, s, f, pose) => { g.save(); g.imageSmoothingEnabled = false; g.translate(Math.round(x), Math.round(y)); g.scale(f * s, s); g.drawImage(SS.kid(n, pose, t >> 3), -12, -22); g.restore(); };
        if (who === 'jensen') { im('sam', 40, 192, 3, 1, 'stand'); im('dario', 216, 192, 3, -1, 'stand'); im('jensen', 128, 198, 5, 1, 'cheer'); for (let k = 0; k < 16; k++) { const y = (t * (1 + k % 4 * .17) + k * k * 53) % 200, x = (k * 97 + 11) % 248 + Math.sin(t * .07 + k) * 4; G.rect(g, x, y, 7, 4, '#6fbf5a'); G.rect(g, x + 3, y + 1, 1, 2, '#e9ffd9'); } }
        else { im('sam', sx, 196, 4, 1, who === 'sam' ? 'cheer' : 'stand'); im('dario', dx, 196, 4, -1, who === 'dario' ? 'cheer' : 'stand'); if (who === 'sam' && i === 4) { G.disc(g, 128, 150, 8, '#e0201c'); G.disc(g, 128, 156, 5, '#e0201c'); G.rect(g, 122, 140, 12, 3, '#3f9b3f'); } if (who === 'dario' && i === 2) for (let k = 0; k < 9; k++) G.rect(g, 112 + k % 2, 190 - k * 7 * Math.min(1, q / 60), 30, 6, k & 1 ? '#fff' : '#e4e0d2'); if (who === 'board') for (let k = 0; k < 4; k++) G.clawd(g, 60 + k * 18 + q * 1.3, 178, { scale: 1, pose: 'walk', frame: t >> 2, color: '#8b8f98', hat: 'wizard', hatColor: '#333' }); if (hit > .8) G.spark(g, 128, 156, 20, '#ffe14a', t); }
        const bar = (x, n, v, r) => { G.rect(g, x - 1, 17, 92, 9, '#000'); G.rect(g, r ? x + 90 - v * .9 : x, 18, v * .9, 7, v < 65 ? '#ffb92e' : '#5dff6a'); G.text(g, n, r ? x + 90 : x, 6, { align: r ? 'right' : 'left', shadow: '#000' }); }; bar(10, 'SAM', hs, 0); bar(134, 'DARIO', hd, 1);
        G.text(g, line, 128, 42, { align: 'center', lh: 12, outline: '#000', color: (t >> 4) & 1 || q > 50 ? '#fff' : '#ffe14a' }); G.text(g, 'SATURDAY NIGHT BENCHMARKS', 128, 72, { align: 'center', small: true, color: '#ffcb4d', outline: '#000' });
        G.rect(g, 0, 208, W, 16, '#11164f'); const s = 'A CARTOON. NO ACTUAL CEOS WERE BENCHMARKED IN THE MAKING OF THIS PROGRAM.   ***   ROUND TWO IN THE COMING WEEKS   ***   '; const w = G.width(s), x = -(t * .8) % w; G.text(g, s, x, 213, { color: '#ffe9a8' }); G.text(g, s, x + w, 213, { color: '#ffe9a8' });
      },
      11(g) { // but wait
        G.bands(g, 0, 0, W, H, ['#3a7bd5', '#5a93df', '#7fb0ea', '#a9cdf4']); G.rect(g, 0, 150, W, 74, '#8d5a34'); G.rect(g, 0, 150, W, 4, '#c98a54'); const p = (t / 260 | 0) % 5; G.clawd(g, 60, 158, { scale: 5, pose: t % 40 < 20 ? 'cheer' : 'stand', eyes: 'happy', frame: t >> 3 });
        G.rect(g, 128, 100, 56, 56, '#e9e2cf'); G.rect(g, 132, 104, 48, 30, '#223'); G.text(g, '>_', 140, 112, { scale: 2, color: '#5dff6a' }); G.rect(g, 136, 140, 40, 10, '#c9bfa6'); G.text(g, 'CHAT-O-MATIC', 156, 162, { align: 'center', color: '#fff', shadow: '#000' });
        const L = ['Tired of thinking ALONE?', 'It slices! It dices!\nIt summarizes!', "But wait! There's MORE\n...context!", 'Order in 10 minutes, get a\nSECOND OPINION free!', 'Results not typical. Batteries\nand GPU not included.']; G.text(g, L[p], 128, 24, { align: 'center', scale: 1, outline: '#12306b', color: '#fff', lh: 13 }); if ((t >> 4) & 1) G.panel(g, 176, 58, 72, 34, { fill: '#e0201c', edge: '#ffe14a' }); else G.panel(g, 176, 58, 72, 34, { fill: '#b81814', edge: '#ffe14a' }); G.text(g, '$19.95', 212, 66, { align: 'center', color: '#ffe14a' }); G.text(g, '+ S&H', 212, 78, { align: 'center', small: true }); G.rect(g, 0, 198, W, 18, '#12306b'); G.text(g, 'CALL 1-800-555-CLWD  NOW', 128, 203, { align: 'center', color: '#ffe14a' });
      },
      13(g) { ['#c9c9c9', '#c9c51f', '#1fc4c4', '#1fc42b', '#c41fc0', '#c4221f', '#1f28c4'].forEach((c, i) => G.rect(g, i * 37, 0, 37, 150, c)); ['#1f28c4', '#111', '#c41fc0', '#111', '#1fc4c4', '#111', '#c9c9c9'].forEach((c, i) => G.rect(g, i * 37, 150, 37, 18, c)); G.rect(g, 0, 168, W, 56, '#111'); G.panel(g, 48, 62, 160, 66, { fill: '#111' }); G.clawd(g, 78, 112, { scale: 2, pose: 'sleep' }); G.text(g, 'z', 96 + Math.sin(t * .05) * 2, 84 - (t % 60) / 6, { color: '#fff' }); G.text(g, 'WE NOW END OUR\nBROADCAST DAY.\nGO OUTSIDE.', 104, 76, { lh: 14 }); G.text(g, 'IF YOU CAN READ THIS, ADJUST THE ANTENNA', 128, 190, { small: true, align: 'center', color: '#777' }); }
    };
    return {
      update() { t++; if (flip) flip--; if (osd) osd--; if (music !== songs[ch]) { music = songs[ch]; api.music(music, { vol: .7 }); } if (SS.seated) { if (api.pressed('up')) set(1); if (api.pressed('down')) set(-1); } },
      draw(g) { draws[CH[ch]](g); if (flip) stat(g, .85); if (osd) G.text(g, String(CH[ch]).padStart(2, '0'), 240, 12, { align: 'right', scale: 3, color: '#5dff6a', outline: '#000' }); },
      next: () => set(1), cheat() { ch = 0; set(0); }, debug: { goto(n) { ch = +n || 0; t = 30; }, state: () => ({ ch: CH[ch] }) }
    };
  }
});

/* ------------------------------------------------ 9999999 IN 1 */
const FAKE = { mario: ['SUPER DARIO WORLD', 'JUMPING UNCLE'], sonic: ['FAST PURPLE RAT', 'HEDGE CAR 95'], zelda: ['ELF BOY LEGEND', 'GRASS CUTTER'], fighter: ['STREET ARGUE', 'SAM VS DARIO TURBO'], kart: ['DARIO KART 64K', 'ANGRY PARKING'], doom: ['CORRIDOR', 'DOOR SIMULATOR'], starfox: ['TRIANGLE WAR', 'SKY FROG'], jam: ['BIG HEAD BALL', 'NBA SAM'], tokemon: ['POCKET BEAST ORAGNE', 'GRASS WALK'], bomber: ['BOOM BOY', 'BAD ROOMMATE'], lemmings: ['STAIR PEOPLE', 'WALK THEN FALL'], bobble: ['BUBBLE BUBBLE BUBBLE', 'MARBLE CEILING'], monkey: ['TALKING PIRATE', 'READ THE GAME'], trail: ['SICK WAGON', 'OREGPT TRAIL'], skate: ['BOARD FALL', 'PLANK UNCLE 900'] };
const menuSong = { bpm: 156, ch: [{ wave: 'pulse12', vol: .13, notes: 'C5:1 E5 G5 E5 C5 E5 G5 E5 D5 F5 A5 F5 D5 F5 A5 F5 B4 D5 G5 D5 B4 D5 G5 D5 C5 E5 G5 C6 G5 E5 C5 G4 | F5 A5 C6 A5 F5 A5 C6 A5 E5 G5 C6 G5 E5 G5 C6 G5 | D5 F5 A5 F5 D5 F5 A5 F5 B4 D5 G5 D5 F5 D5 B4 G4 | A4 C5 E5 C5 A4 C5 E5 A5 F5 C5 A4 C5 F5 C5 A4 C5 | G4 B4 D5 G5 D5 B4 G4 B4 C5:2 G5 C6 - | G5:2 E5 C5 E5 F5 D5 A4 D5 | G5 D5 B4 D5 C5:4 -' }, { wave: 'tri', vol: .24, notes: 'C3:4 G3 D3 A3 G2 D3 C3 G3 | F2 C3 C3 G3 | D3 A3 G2 D3 | A2 E3 F2 C3 | G2 D3 C3 G2 | C3 G3 D3 A3 | G2 D3 C3 G2' }, { wave: 'drums', vol: .16, notes: 'k:2 h s h' }] };
SS.register({
  id: 'bootleg', title: '9999999 in 1', hidden: true, noBoot: true, homage: 'every flea market', year: '199?', genre: 'Yes', plastic: '#e8c51e', blurb: 'All game is different! No repeat! Quality is check by many uncle.', controls: [['up/down', 'Choice'], ['left/right', 'More choice'], ['b', 'GO GAME']], cheats: [], label: (g, w, h) => SS.paint.bootleg(g, w, h),
  create(api) {
    const ids = SS.cartIds(), list = []; for (let n = 0; n < 60; n++) { const id = ids[n % ids.length], f = FAKE[id] || [id]; list.push([id, n < ids.length ? f[0] : n < ids.length * 2 ? f[1] || f[0] : f[n % 2 % f.length] + ' ' + ['II', 'TURBO', 'NEW', '(FAST)', 'FIFA 98', 'GOLD'][(n * 7 + (n / 15 | 0)) % 6]]); }
    let i = 0, t = 0, msg = 0; api.music(menuSong);
    return {
      update() { t++; if (msg) msg--; if (api.repeat('down')) { i = (i + 1) % list.length; api.sfx('move'); } if (api.repeat('up')) { i = (i + list.length - 1) % list.length; api.sfx('move'); } if (api.repeat('right')) { i = (i + 10) % list.length; api.sfx('move'); } if (api.repeat('left')) { i = (i + list.length - 10) % list.length; api.sfx('move'); } if (api.pressed('b') || api.pressed('start') || api.pressed('a')) { api.sfx('select'); if (SS.bootlegLaunch) SS.bootlegLaunch(list[i][0], list[i][1]); } },
      draw(g) { G.bands(g, 0, 0, W, H, ['#0a1a5a', '#123083', '#1c4cae', '#2f74cf', '#58a4e4', '#9fd4f2']); for (let k = 0; k < 24; k++) G.rect(g, (k * 53 + t * (.2 + k % 3 * .2)) % W, (k * 37) % 120, 1, 1, '#fff'); G.disc(g, 208, 176, 30, '#ffe08a'); G.rect(g, 0, 196, W, 28, '#e0b064'); for (let k = 0; k < 6; k++) G.line(g, 34, 196, 34 + Math.cos(k * 1.05) * 26, 150 + Math.sin(k * 1.05) * 12, '#1f7a3a', 3); G.rect(g, 32, 150, 5, 48, '#7a4a22'); G.clawd(g, 212 + Math.sin(t * .03) * 14, 206, { scale: 2, pose: 'walk', frame: t >> 3, color: '#c98a3a' }); G.text(g, '9999999 IN 1', 128, 8, { align: 'center', scale: 2, color: (t >> 3) & 1 ? '#ffe14a' : '#ff8ad0', outline: '#5a0a3a' }); const p = i / 10 | 0; for (let k = 0; k < 10; k++) { const e = list[p * 10 + k]; if (!e) continue; const on = p * 10 + k === i, y = 34 + k * 14; if (on) G.rect(g, 22, y - 2, 212, 11, '#e0201c'); G.text(g, String(p * 10 + k + 1).padStart(7, '0') + '  ' + e[1], 28, y, { color: on ? '#fff' : '#ffef9a', shadow: '#00103a' }); if (on) G.clawd(g, 12, y + 9, { frame: t >> 3, pose: 'walk' }); } G.text(g, 'PAGE ' + (p + 1) + ' OF 1000000    PUSH THE ' + api.btn('b') + ' FOR ENJOY', 128, 178, { align: 'center', small: true, outline: '#00103a' }); },
      cheat() { i = 0; api.toast('The multicart bows to you. It is still only fifteen games.'); }, debug: { goto() {}, state: () => ({ i }) }
    };
  }
});
})();
