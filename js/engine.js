/* SUPER SONNET 16 - the pretend console every cartridge runs on.
   Everything here is original: pixel font, sprite helpers, chip synth, input, and the machine itself.
   See ENGINE.md for the cartridge contract. */
(() => {
'use strict';
const SS = window.SS = { W: 256, H: 224, games: {}, order: [] };
SS.register = def => { SS.games[def.id] = def; if (!SS.order.includes(def.id)) SS.order.push(def.id); };

/* ---------------------------------------------------------------- storage */
const mem = {};
SS.store = {
  get(k, d) { try { const v = localStorage.getItem('ss16.' + k); return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : d; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem('ss16.' + k, JSON.stringify(v)); } catch (e) { /* private window: keep it in memory */ } }
};

/* ---------------------------------------------------------------- input */
const BTN = ['up', 'down', 'left', 'right', 'a', 'b', 'x', 'y', 'l', 'r', 'start', 'select'];
const KEYMAP = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyZ: 'b', Space: 'b', KeyX: 'a', KeyA: 'y', KeyS: 'x', KeyQ: 'l', KeyW: 'r',
  Enter: 'start', ShiftLeft: 'select', ShiftRight: 'select'
};
const KEYNAME = { b: 'Z', a: 'X', y: 'A', x: 'S', l: 'Q', r: 'W', start: 'ENTER', select: 'SHIFT', up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT' };
const Input = SS.input = {
  enabled: false, touch: false,
  src: { key: {}, touch: {}, pad: {}, test: {} },
  now: {}, prev: {}, latch: {}, rep: {},
  mouse: { x: 128, y: 112, down: false, pressed: false, over: false, _latch: false, moved: false },
  set(src, b, v) { if (v && !this.src[src][b]) this.latch[b] = 1; this.src[src][b] = v ? 1 : 0; },
  clear() { for (const s in this.src) this.src[s] = {}; this.latch = {}; this.mouse.down = false; this.mouse._latch = false; },
  poll() { // once per tick
    this.readPad();
    for (const b of BTN) {
      this.prev[b] = this.now[b] | 0;
      this.now[b] = (this.src.key[b] | this.src.touch[b] | this.src.pad[b] | this.src.test[b] | (this.latch[b] | 0)) ? 1 : 0;
      this.rep[b] = this.now[b] ? (this.rep[b] | 0) + 1 : 0;
    }
    this.latch = {};
    const m = this.mouse; m.pressed = m._latch; m._latch = false;
  },
  held(b) { return !!this.now[b]; },
  pressed(b) { return !!(this.now[b] && !this.prev[b]); },
  released(b) { return !!(!this.now[b] && this.prev[b]); },
  repeat(b, delay = 16, rate = 5) { const r = this.rep[b] | 0; return r === 1 || (r > delay && (r - delay) % rate === 0); },
  any() { return BTN.some(b => this.pressed(b)); },
  name(b) { return this.touch ? b.toUpperCase() : (KEYNAME[b] || b.toUpperCase()); },
  _padBad: false,
  readPad() {
    if (this._padBad || !navigator.getGamepads) return;
    let g; try { g = [...navigator.getGamepads()].find(p => p && p.connected); } catch (e) { this._padBad = true; return; }
    if (!g) { if (this._hadPad) { this.src.pad = {}; this._hadPad = false; } return; }
    this._hadPad = true;
    const p = i => g.buttons[i] && g.buttons[i].pressed, ax = g.axes[0] || 0, ay = g.axes[1] || 0, q = this;
    const s = (b, v) => { v = v ? 1 : 0; if ((q.src.pad[b] | 0) !== v) q.set('pad', b, v); };
    s('b', p(0)); s('a', p(1)); s('y', p(2)); s('x', p(3)); s('l', p(4)); s('r', p(5)); s('select', p(8)); s('start', p(9));
    s('up', p(12) || ay < -.5); s('down', p(13) || ay > .5); s('left', p(14) || ax < -.5); s('right', p(15) || ax > .5);
  }
};
addEventListener('keydown', e => {
  if (!Input.enabled || e.metaKey || e.ctrlKey || e.altKey) return;
  const b = KEYMAP[e.code]; if (!b) return;
  if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if ((e.code === 'Enter' || e.code === 'Space') && e.target && e.target.closest && e.target.closest('button:not([data-b]),a[href]')) return; // someone tabbed to a real button and means it
  e.preventDefault(); Input.touch = false; if (!e.repeat) Input.set('key', b, 1);
});
addEventListener('keyup', e => { const b = KEYMAP[e.code]; if (b) Input.set('key', b, 0); });
addEventListener('blur', () => Input.clear());

/* ---------------------------------------------------------------- sound */
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const freqOf = n => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); if (!m) throw Error('Bad note "' + n + '"'); return 440 * 2 ** ((NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12 - 69) / 12); };
const songCache = new WeakMap();
function parseSong(song) {
  let p = songCache.get(song); if (p) return p;
  p = { step: 60 / (song.bpm || 120) / 4, ch: [] };
  for (const c of song.ch) {
    let t = 0, len = 2; const ev = [];
    for (const tok of c.notes.trim().split(/[\s|]+/)) {
      if (!tok) continue;
      const [n, l] = tok.split(':'); if (l) len = +l; if (!(len > 0)) throw Error('Bad length in "' + tok + '"');
      if (n !== '-') {
        if (c.wave === 'drums') { if (!/^[kshoctx]+$/.test(n)) throw Error('Bad drum "' + n + '"'); ev.push({ t, d: len, drum: n }); }
        else ev.push({ t, d: len, f: n.split('+').map(freqOf) });
      }
      t += len;
    }
    p.ch.push({ ...c, ev, len: t });
  }
  p.len = Math.max(...p.ch.map(c => c.len));
  p.uneven = p.ch.some(c => p.len % c.len !== 0);
  if (p.uneven) console.warn('Song channels do not line up:', p.ch.map(c => c.len).join(','));
  songCache.set(song, p); return p;
}
const Snd = SS.snd = {
  ctx: null, muted: SS.store.get('muted', false), log: [], live: 0, last: {},
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume().catch(() => {}); return; }
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; // browsers refuse sound before the first click
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      const c = this.ctx = new C();
      this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : .5;
      const comp = c.createDynamicsCompressor(); this.master.connect(comp); comp.connect(c.destination);
      this.tv = c.createGain(); this.tvLP = c.createBiquadFilter(); this.tvLP.type = 'lowpass'; this.tvLP.frequency.value = 7500; this.tv.connect(this.tvLP); this.tvLP.connect(this.master);
      this.room = c.createGain(); this.room.connect(this.master);
      const n = c.sampleRate, buf = this.noise = c.createBuffer(1, n, n), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      const pulse = duty => { const N = 24, re = new Float32Array(N), im = new Float32Array(N); for (let i = 1; i < N; i++) { re[i] = 2 * Math.sin(2 * Math.PI * i * duty) / (i * Math.PI); im[i] = 2 * (1 - Math.cos(2 * Math.PI * i * duty)) / (i * Math.PI); } return c.createPeriodicWave(re, im); };
      this.waves = { pulse25: pulse(.25), pulse12: pulse(.125) };
    } catch (e) { this.ctx = null; }
  },
  setMuted(m) { this.muted = m; SS.store.set('muted', m); if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : .5, this.ctx.currentTime, .02); if (m) try { speechSynthesis.cancel(); } catch (e) { /* no voices */ } },
  /* tone({wave,f,f2,d,v,delay,a,vib,arp}). hold = fraction of the note at full volume; pluck = a quick strum that still rings a little */
  tone(o, bus, at) {
    if (this.log.length < 400) this.log.push(o);
    const c = this.ctx; if (!c || c.state !== 'running' || this.muted) return; if (!at && this.live > 40) return; // muted makes nothing at all; a pile-up of effects is thinned before a phone starts to crackle
    const t = at || c.currentTime + (o.delay || 0), d = o.d || .1, v = (o.v == null ? .3 : o.v), g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .003));
    if (o.hold) g.gain.setValueAtTime(v, t + d * o.hold); else if (o.pluck) g.gain.exponentialRampToValueAtTime(v * .3, t + d * .8);
    g.gain.exponentialRampToValueAtTime(.0008, t + d); g.connect(bus || this.tv);
    let s; const w = o.wave || 'square';
    if (w === 'noise') {
      s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const r = (o.f || 4000) / 8000; s.playbackRate.setValueAtTime(r, t);
      if (o.f2) s.playbackRate.exponentialRampToValueAtTime(o.f2 / 8000, t + d); s.connect(g); s.start(t, Math.random()); s.stop(t + d + .02);
    } else {
      s = c.createOscillator(); if (this.waves[w]) s.setPeriodicWave(this.waves[w]); else s.type = ({ tri: 'triangle', saw: 'sawtooth', sine: 'sine' })[w] || 'square';
      const f = o.f || 440; s.frequency.setValueAtTime(f, t);
      if (o.arp) o.arp.forEach((n, i) => s.frequency.setValueAtTime(f * 2 ** (n / 12), t + i * (o.arpT || .05)));
      if (o.f2) s.frequency.exponentialRampToValueAtTime(Math.max(1, o.f2), t + d);
      if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 6; lg.gain.value = f * o.vib; l.connect(lg); lg.connect(s.frequency); l.start(t); l.stop(t + d + .02); }
      s.connect(g); s.start(t); s.stop(t + d + .02);
    }
    this.live++; s.onended = () => { this.live--; g.disconnect(); };
  },
  drum(ch, t, v, bus) {
    for (const k of ch) {
      if (k === 'k') this.tone({ wave: 'sine', f: 150, f2: 40, d: .14, v: v * 1.6 }, bus, t);
      else if (k === 's') { this.tone({ wave: 'noise', f: 7000, d: .13, v: v * .9 }, bus, t); this.tone({ wave: 'tri', f: 220, f2: 120, d: .08, v: v * .7 }, bus, t); }
      else if (k === 'h') this.tone({ wave: 'noise', f: 15000, d: .035, v: v * .45 }, bus, t);
      else if (k === 'o') this.tone({ wave: 'noise', f: 13000, d: .16, v: v * .4 }, bus, t);
      else if (k === 'c') this.tone({ wave: 'noise', f: 9000, f2: 5000, d: .6, v: v * .6 }, bus, t);
      else if (k === 't') this.tone({ wave: 'sine', f: 200, f2: 90, d: .16, v: v * 1.2 }, bus, t);
    }
  },
  play(name) { const s = SFX[name]; if (!s) { console.warn('No sfx "' + name + '"'); return; } const now = this.ctx ? this.ctx.currentTime : 0; if (now && now - this.last[name] < .03) { if (this.log.length < 400) this.log.push(...s); return; } this.last[name] = now; for (const o of s) this.tone(o); }, // ten bombs in one tick make one boom, not ten stacked ones
  makePlayer(busName) {
    // every tune gets its own little fader, so stop and pause are silent at once instead of leaving long notes ringing
    const self = this, AHEAD = .2; let cur = null, timer = null, held = false;
    const cut = () => { if (!cur || !cur.bus) return; const b = cur.bus, t = self.ctx.currentTime; cur.bus = null; b.gain.setValueAtTime(1, t); b.gain.linearRampToValueAtTime(0, t + .03); setTimeout(() => b.disconnect(), 6000); };
    const seek = pos => cur.p.ch.forEach((ch, i) => { const st = pos / cur.p.step + .001; let r = Math.floor(st / ch.len), k = ch.ev.findIndex(e => r * ch.len + e.t >= st); if (k < 0) { k = 0; r++; } cur.rep[i] = r; cur.idx[i] = k; if (!cur.loop && r * ch.len >= cur.p.len) cur.idx[i] = ch.ev.length; });
    const P = {
      song: null,
      play(song, o = {}) {
        if (song === P.song && cur && !o.restart) return; P.stop(); const p = parseSong(song); P.song = song;
        cur = { p, loop: o.loop !== false, vol: o.vol == null ? 1 : o.vol, t0: 0, last: 0, bus: null, idx: p.ch.map(() => 0), rep: p.ch.map(() => 0) };
        timer = setInterval(P.pump, 30); P.pump();
      },
      pump() {
        const c = self.ctx; if (!cur || !c || c.state !== 'running' || held) return;
        const now = c.currentTime, S = cur.p.step; let alive = false;
        if (!cur.t0) cur.t0 = now + .06; else if (now - cur.last > .3) cur.t0 += now - cur.last; // the page hung: carry on from there rather than skipping ahead
        cur.last = now; if (!cur.bus) { cur.bus = c.createGain(); cur.bus.connect(self[busName]); }
        cur.p.ch.forEach((ch, i) => {
          let guard = 0;
          while (ch.ev.length && guard++ < 64) {
            if (cur.idx[i] >= ch.ev.length) { if (!cur.loop && (cur.rep[i] + 1) * ch.len >= cur.p.len) break; cur.idx[i] = 0; cur.rep[i]++; }
            const e = ch.ev[cur.idx[i]], at = cur.t0 + (cur.rep[i] * ch.len + e.t) * S; if (at > now + AHEAD) break;
            cur.idx[i]++; if (at < now - .05) continue; const v = (ch.vol == null ? .2 : ch.vol) * cur.vol;
            if (e.drum) self.drum(e.drum, Math.max(at, now), v, cur.bus);
            else for (const f of e.f) self.tone({ wave: ch.wave, f, d: Math.max(.05, e.d * S * (ch.gate || .92)), v: v / Math.sqrt(e.f.length), hold: ch.pluck ? 0 : .7, pluck: ch.pluck, vib: ch.vib || 0 }, cur.bus, Math.max(at, now));
          }
          if (cur.loop || cur.idx[i] < ch.ev.length || now < cur.t0 + cur.p.len * S) alive = true;
        });
        if (!alive) P.stop();
      },
      stop() { clearInterval(timer); timer = null; cut(); cur = null; P.song = null; },
      get paused() { return held; },
      set paused(v) { v = !!v; if (v === held) return; held = v; const c = self.ctx; if (!cur || !c || !cur.t0) return; if (v) { cur.pos = Math.max(0, c.currentTime - cur.t0); cut(); } else { cur.last = c.currentTime; cur.t0 = cur.last + .06 - (cur.pos || 0); seek(cur.pos || 0); } },
      get playing() { return !!cur; }
    };
    return P;
  },
  say(text, o = {}) { // robotic 16-bit announcer; always pair it with on-screen text
    if (this.muted || !this.ctx) return;
    try { const u = new SpeechSynthesisUtterance(text); u.rate = o.rate || 1.05; u.pitch = o.pitch == null ? .4 : o.pitch; u.volume = o.vol || .8; u.lang = 'en-US'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* no voices */ }
  }
};
const SFX = SS.sfx = {
  jump: [{ wave: 'pulse25', f: 260, f2: 620, d: .16, v: .24 }],
  bounce: [{ wave: 'pulse25', f: 210, f2: 600, d: .13, v: .26 }],
  coin: [{ wave: 'pulse25', f: 1175, d: .05, v: .16 }, { wave: 'pulse25', f: 880, d: .05, v: .16, delay: .045 }, { wave: 'pulse25', f: 1760, d: .2, v: .17, delay: .09 }],
  blip: [{ wave: 'square', f: 660, d: .05, v: .17 }],
  move: [{ wave: 'square', f: 494, d: .045, v: .17 }],
  select: [{ wave: 'pulse25', f: 523, d: .06, v: .2 }, { wave: 'pulse25', f: 784, d: .06, v: .2, delay: .06 }, { wave: 'pulse25', f: 1047, d: .14, v: .2, delay: .12 }],
  back: [{ wave: 'pulse25', f: 523, d: .06, v: .18 }, { wave: 'pulse25', f: 330, d: .14, v: .24, delay: .06 }],
  shoot: [{ wave: 'pulse12', f: 980, f2: 180, d: .13, v: .23 }],
  laser: [{ wave: 'saw', f: 1600, f2: 200, d: .18, v: .16 }],
  hit: [{ wave: 'noise', f: 5000, f2: 1200, d: .1, v: .35 }, { wave: 'square', f: 160, f2: 70, d: .1, v: .25 }],
  hurt: [{ wave: 'saw', f: 420, f2: 110, d: .24, v: .24 }],
  die: [{ wave: 'pulse25', f: 520, f2: 480, d: .12, v: .22 }, { wave: 'pulse25', f: 440, f2: 80, d: .6, v: .24, delay: .14 }],
  boom: [{ wave: 'noise', f: 3000, f2: 200, d: .55, v: .44 }, { wave: 'sine', f: 120, f2: 30, d: .4, v: .5 }],
  powerup: [0, 4, 7, 12, 16, 19].map((n, i) => ({ wave: 'pulse25', f: 392 * 2 ** (n / 12), d: .08, v: .18, delay: i * .055 })),
  win: [0, 4, 7, 12, 7, 12, 16].map((n, i) => ({ wave: 'pulse25', f: 523 * 2 ** (n / 12), d: i === 6 ? .5 : .11, v: .2, delay: i * .1 })),
  lose: [7, 5, 3, 0].map((n, i) => ({ wave: 'tri', f: 262 * 2 ** (n / 12), d: i === 3 ? .7 : .2, v: .32, delay: i * .2 })),
  door: [{ wave: 'noise', f: 900, f2: 300, d: .3, v: .3 }],
  splash: [{ wave: 'noise', f: 6000, f2: 900, d: .35, v: .3 }],
  whoosh: [{ wave: 'noise', f: 1200, f2: 7000, d: .22, v: .2 }],
  secret: [0, 2, 6, 8, 11, 14, 18].map((n, i) => ({ wave: 'pulse25', f: 392 * 2 ** (n / 12), d: .13, v: .18, delay: i * .09 })),
  error: [{ wave: 'square', f: 196, d: .12, v: .24 }, { wave: 'square', f: 147, d: .2, v: .24, delay: .13 }],
  pause: [{ wave: 'pulse25', f: 587, d: .07, v: .2 }, { wave: 'pulse25', f: 784, d: .07, v: .2, delay: .08 }, { wave: 'pulse25', f: 440, d: .16, v: .2, delay: .16 }]
};

/* ---------------------------------------------------------------- pixels */
const F57 = '000000000000005F00000007000700147F147F14242A7F2A12231308646236495620500008070300001C2241000041221C002A1C7F1C2A08083E080800807030000808080808000060600020100804023E5149453E00427F40007249494946' +
  '2141494D331814127F1027454545393C4A49493141211109073649494936464949291E0000140000004034000000081422411414141414004122140802015909063E415D594E7C1211127C7F494949363E414141227F4141413E7F49494941' +
  '7F090909013E414151737F0808087F00417F41002040413F017F081422417F404040407F021C027F7F0408107F3E4141413E7F090909063E4151215E7F09192946264949493203017F01033F4040403F1F2040201F3F4038403F6314081463' +
  '03047804036159494D43007F4141410204081020004141417F04020102044040404040000307080020545478407F284444383844444428384444287F385454541800087E090218A4A49C787F0804047800447D40002040403D007F10284400' +
  '00417F40007C047804787C080404783844444438FC1824241818242418FC7C08040408485454542404043F44243C4040207C1C2040201C3C4030403C44281028444C9090907C4464544C440008364100000077000000413608000201020402';
const fontBytes = F57.match(/../g).map(h => parseInt(h, 16));
// 3x5 capitals for tight HUDs: each glyph is 15 bits, rows top to bottom
const small = {};
('A:010101111101101 B:110101110101110 C:011100100100011 D:110101101101110 E:111100110100111 F:111100110100100 G:011100101101011 H:101101111101101 I:111010010010111 J:001001001101010 K:101101110101101 L:100100100100111 M:101111111101101 N:110101101101101 O:010101101101010 P:110101110100100 Q:010101101110011 R:110101110101101 S:011100010001110 T:111010010010010 U:101101101101111 V:101101101101010 W:101101111111101 X:101101010101101 Y:101101010010010 Z:111001010100111 ' +
 '0:111101101101111 1:010110010010111 2:110001010100111 3:110001010001110 4:101101111001001 5:111100110001110 6:011100111101111 7:111001010010010 8:111101111101111 9:111101111001110 .:000000000000010 ,:000000000010100 !:010010010000010 ?:110001010000010 -:000000111000000 +:000010111010000 /:001001010100100 %:101001010100101 (:001010010010001 ):100010010010100 \':010010000000000 *:101010101000000 =:000111000111000 <:001010100010001 >:100010001010100 $:011110010011110 #:101111101111101 &:010101010101011 ":101101000000000 _:000000000000111 [:011010010010011 ]:110010010010110').split(' ').forEach(s => { small[s[0]] = s.slice(2); });
small[':'] = '000010000010000'; small[' '] = '000000000000000';

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };
const glyphs = new Map();
function glyph(ch, color, sm) {
  const k = (sm ? 's' : 'n') + ch + color; let c = glyphs.get(k); if (c) return c;
  const [cv, g] = mk(sm ? 3 : 5, sm ? 5 : 8); g.fillStyle = color;
  if (sm) { const b = small[ch] || small['?']; for (let i = 0; i < 15; i++) if (b[i] === '1') g.fillRect(i % 3, i / 3 | 0, 1, 1); }
  else { let i = ch.charCodeAt(0) - 32; if (i < 0 || i > 94) i = 31; for (let x = 0; x < 5; x++) { const b = fontBytes[i * 5 + x]; for (let y = 0; y < 8; y++) if (b >> y & 1) g.fillRect(x, y, 1, 1); } }
  if (glyphs.size > 6000) glyphs.clear(); glyphs.set(k, cv); return cv;
}
const clean = s => String(s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/\u00e9/g, 'e').replace(/\u00d7/g, 'x');
const C = SS.C = { clay: '#D97757', clayDark: '#A94F35', clayLight: '#F0A184', cream: '#FAF3E7', ink: '#1F1B18', black: '#000', white: '#fff', gold: '#FFCB4D', sky: '#5FB6FF', leaf: '#4FB34A', red: '#E0342F', blue: '#3157D5', purple: '#8E4BC9', grey: '#8B8F98', teal: '#1FA99A', pink: '#FF7FB0' };

const G = SS.G = {
  C, canvas: mk,
  /* text(ctx,str,x,y,{color,align,scale,shadow,outline,small}) - '\n' makes new lines */
  text(ctx, str, x, y, o = {}) {
    const lines = clean(str).split('\n'), sm = !!o.small, s = o.scale || 1, cw = (sm ? 4 : 6) * s, lh = (o.lh || (sm ? 7 : 10)) * s;
    ctx.imageSmoothingEnabled = false;
    lines.forEach((ln, li) => {
      if (sm) ln = ln.toUpperCase(); const w = ln.length * cw - s; let X = Math.round(o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x); const Y = Math.round(y + li * lh);
      const put = (dx, dy, col) => { for (let i = 0; i < ln.length; i++) if (ln[i] !== ' ') { const q = glyph(ln[i], col, sm); ctx.drawImage(q, X + i * cw + dx, Y + dy, q.width * s, q.height * s); } };
      if (o.outline) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) put(a * s, b * s, o.outline);
      if (o.shadow) put(s, s, o.shadow);
      put(0, 0, o.color || '#fff');
    });
  },
  width(str, o = {}) { return Math.max(...String(str).split('\n').map(l => l.length)) * (o.small ? 4 : 6) * (o.scale || 1); },
  wrap(str, chars) { const out = []; for (const para of String(str).split('\n')) { let l = ''; for (const w of para.split(' ')) { if ((l + ' ' + w).trim().length > chars) { out.push(l); l = w; } else l = (l + ' ' + w).trim(); } out.push(l); } return out.join('\n'); },
  /* sprite(['.xx.','x..x'],{x:'#f00'}) -> canvas. Unknown characters and '.' or ' ' are transparent. */
  sprite(rows, pal) { const [c, g] = mk(Math.max(...rows.map(r => r.length)), rows.length); rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const p = pal[r[x]]; if (p) { g.fillStyle = p; g.fillRect(x, y, 1, 1); } } }); return c; },
  flip(src) { const [c, g] = mk(src.width, src.height); g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0); return c; },
  tint(src, color) { const [c, g] = mk(src.width, src.height); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); return c; },
  /* blit(ctx,canvas,x,y,{flip,scale,ax,ay,alpha,rot}) ax/ay = anchor 0..1 */
  blit(ctx, img, x, y, o = {}) { const s = o.scale || 1, w = img.width * s, h = img.height * s, ax = (o.ax || 0) * w, ay = (o.ay || 0) * h; ctx.save(); ctx.imageSmoothingEnabled = false; if (o.alpha != null) ctx.globalAlpha *= o.alpha; ctx.translate(Math.round(x), Math.round(y)); if (o.rot) ctx.rotate(o.rot); if (o.flip) ctx.scale(-1, 1); ctx.drawImage(img, Math.round(-ax), Math.round(-ay), w, h); ctx.restore(); },
  rect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },
  frame(ctx, x, y, w, h, c) { ctx.fillStyle = c; x |= 0; y |= 0; w |= 0; h |= 0; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h); },
  panel(ctx, x, y, w, h, o = {}) { G.rect(ctx, x, y, w, h, o.edge || '#fff'); G.rect(ctx, x + 1, y + 1, w - 2, h - 2, o.line || '#000'); G.rect(ctx, x + 2, y + 2, w - 4, h - 4, o.fill || '#1b2a6b'); },
  disc(ctx, cx, cy, r, c) { ctx.fillStyle = c; cx = Math.round(cx); cy = Math.round(cy); r = Math.max(0, r); for (let y = -Math.floor(r); y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y) + .3); ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1); } },
  line(ctx, x0, y0, x1, y1, c, t = 1) { ctx.fillStyle = c; x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy, n = 0; while (n++ < 2000) { ctx.fillRect(x0, y0, t, t); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } },
  /* banded sky with checker dithering between bands, the 16-bit way */
  bands(ctx, x, y, w, h, cols) { const n = cols.length, bh = h / n; cols.forEach((c, i) => { G.rect(ctx, x, Math.floor(y + i * bh), w, Math.ceil(bh) + 1, c); if (i) { ctx.fillStyle = cols[i]; const yy = Math.floor(y + i * bh); for (let k = 0; k < w; k += 2) { ctx.fillRect(x + k, yy - 1, 1, 1); ctx.fillRect(x + k + 1, yy - 2, 1, 1); if (k % 4 === 0) ctx.fillRect(x + k, yy - 3, 1, 1); } } }); },
  lerp: (a, b, t) => a + (b - a) * t, clamp: (v, a, b) => v < a ? a : v > b ? b : v,
  shade(hex, k) { const n = parseInt(hex.slice(1).length === 3 ? hex.slice(1).replace(/./g, '$&$&') : hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join(''); },

  /* ------------ CLAWD, the star of the show ------------
     clawd(ctx, x, y, opts): x = centre, y = the ground under the feet.
     Natural size 16 wide x 10 tall (24x24 cell). opts: pose, frame, face, scale, color, eyes, hat, hatColor, rot, alpha, squash */
  clawd(ctx, x, y, o = {}) {
    const img = G.clawdImg(o), s = o.scale || 1; ctx.save(); ctx.imageSmoothingEnabled = false; if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    ctx.translate(Math.round(x), Math.round(y)); if (o.rot) { ctx.translate(0, -5 * s); ctx.rotate(o.rot); ctx.translate(0, 5 * s); } if (o.face === -1) ctx.scale(-1, 1);
    const q = o.squash || 0; ctx.drawImage(img, Math.round(-12 * s * (1 + q)), Math.round(-22 * s * (1 - q)), Math.round(24 * s * (1 + q)), Math.round(24 * s * (1 - q))); ctx.restore();
  },
  clawdImg(o = {}) {
    const pose = o.pose || 'stand', fr = (o.frame | 0) & 3, col = o.color || C.clay, eyes = o.eyes || (pose === 'hurt' ? 'x' : pose === 'sleep' ? 'shut' : pose === 'cheer' ? 'happy' : 'open'), hat = o.hat || '', hc = o.hatColor || '';
    const key = [pose, fr, col, eyes, hat, hc].join(); let im = clawdCache.get(key); if (im) return im;
    const [cv, g] = mk(24, 24), R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, ink = o.eyeColor || '#1b1210'; // body cell: x 4..19, feet at y 21
    let bob = 0, top = 12, bodyH = 8, legs = [2, 2, 2, 2], arm = 16, lx = [7, 9, 14, 16];
    if (pose === 'walk') { bob = fr & 1 ? 1 : 0; legs = fr === 1 ? [1, 2, 1, 2] : fr === 3 ? [2, 1, 2, 1] : [2, 2, 2, 2]; }
    if (pose === 'jump') { arm = 13; legs = [1, 2, 2, 1]; lx = [6, 9, 14, 17]; }
    if (pose === 'cheer') { arm = fr & 1 ? 12 : 13; bob = fr & 1; }
    if (pose === 'duck') { top = 15; bodyH = 6; legs = [1, 1, 1, 1]; arm = 18; }
    if (pose === 'hurt') { arm = 13; lx = [6, 9, 14, 17]; }
    if (pose === 'sleep') { top = 14; bodyH = 8; legs = [0, 0, 0, 0]; arm = 19; }
    if (pose === 'stand' && fr & 1) { arm = 17; }
    const T = top - bob; R(6, T, 12, bodyH, col);
    R(4, arm - bob, 2, 2, col); R(18, arm - bob, 2, 2, col);
    lx.forEach((x, i) => { if (legs[i]) R(x, T + bodyH, 1, legs[i] + (pose === 'walk' ? bob * (legs[i] > 1 ? 1 : 0) : 0), col); });
    const ey = T + 2, E = (x, side) => {
      if (eyes === 'open') R(x, ey, 1, 2, ink); else if (eyes === 'big') R(x, ey, 2, 2, ink); else if (eyes === 'shut') R(x - (side ? 1 : 0), ey + 1, 2, 1, ink);
      else if (eyes === 'happy') { R(x - 1, ey + 1, 1, 1, ink); R(x, ey, 1, 1, ink); R(x + 1, ey + 1, 1, 1, ink); }
      else if (eyes === 'x') { R(x - 1, ey - 1, 1, 1, ink); R(x + 1, ey - 1, 1, 1, ink); R(x, ey, 1, 1, ink); R(x - 1, ey + 1, 1, 1, ink); R(x + 1, ey + 1, 1, 1, ink); }
      else if (eyes === 'angry') { R(x, ey, 1, 2, ink); R(side ? x + 1 : x - 1, ey - 1, 1, 1, ink); }
      else if (eyes === 'right') R(x + 1, ey, 1, 2, ink); else if (eyes === 'left') R(x - 1, ey, 1, 2, ink); else if (eyes === 'up') R(x, ey - 1, 1, 2, ink); else if (eyes === 'star') { R(x, ey - 1, 1, 3, C.gold); R(x - 1, ey, 3, 1, C.gold); }
      else if (eyes === 'shades') { R(x - (side ? 2 : 1), ey - 1, 4, 3, '#111'); R(9, ey - 1, 6, 1, '#111'); R(x - (side ? 1 : 0), ey - 1, 1, 1, '#9fd8ff'); }
    };
    E(8, 0); E(15, 1); // eyes sit two pixels in from each side of the body
    const h = (c, d) => hc || c;
    if (hat === 'cap') { R(7, T - 3, 9, 3, h('#d8322c')); R(9, T - 4, 5, 1, h('#d8322c')); R(15, T - 1, 5, 1, G.shade(h('#d8322c'), -.3)); }
    if (hat === 'band') { R(6, T + 1, 12, 1, h('#d8322c')); R(3, T + 1, 3, 1, h('#d8322c')); R(2, T + 2, 2, 1, h('#d8322c')); }
    if (hat === 'pirate') { R(5, T - 2, 14, 2, '#1c1a24'); R(7, T - 4, 10, 2, '#1c1a24'); R(9, T - 5, 6, 1, '#1c1a24'); R(11, T - 4, 2, 2, '#fff'); }
    if (hat === 'helmet') { R(6, T - 3, 12, 4, h('#fff')); R(8, T - 4, 8, 1, h('#fff')); R(11, T - 4, 2, 5, G.shade(h('#ffffff'), -.35)); }
    if (hat === 'crown') { R(7, T - 2, 10, 2, C.gold); R(7, T - 4, 2, 2, C.gold); R(11, T - 4, 2, 2, C.gold); R(15, T - 4, 2, 2, C.gold); R(11, T - 2, 2, 1, C.red); }
    if (hat === 'wizard') { R(5, T - 1, 14, 1, h('#5b3fb8')); R(8, T - 3, 8, 2, h('#5b3fb8')); R(9, T - 5, 6, 2, h('#5b3fb8')); R(11, T - 8, 3, 3, h('#5b3fb8')); R(10, T - 3, 1, 1, C.gold); }
    if (hat === 'party') { R(9, T - 2, 6, 2, '#ff5fa2'); R(10, T - 4, 4, 2, '#4ad0ff'); R(11, T - 6, 2, 2, '#ffe14a'); }
    if (hat === 'elf') { R(6, T - 2, 12, 2, h('#3f9b3f')); R(7, T - 4, 9, 2, h('#3f9b3f')); R(4, T - 5, 5, 2, h('#3f9b3f')); R(3, T - 4, 2, 2, h('#3f9b3f')); }
    if (hat === 'phones') { R(7, T - 2, 10, 1, '#222'); R(5, T - 1, 2, 5, '#222'); R(17, T - 1, 2, 5, '#222'); }
    clawdCache.set(key, cv); return cv;
  },
  /* the little burst mark, drawn as chunky pixels */
  spark(ctx, x, y, r, c = C.clay, rot = 0) { for (let i = 0; i < 12; i++) { const a = rot + i * Math.PI / 6, k = r * (i % 2 ? .72 : 1); G.line(ctx, x + Math.cos(a) * r * .15, y + Math.sin(a) * r * .15, x + Math.cos(a) * k, y + Math.sin(a) * k, c, r > 14 ? 2 : 1); } }
};
const clawdCache = new Map();

/* ---------------------------------------------------------------- the machine */
class Machine {
  constructor(o = {}) {
    this.w = o.w || SS.W; this.h = o.h || SS.H;[this.canvas, this.g] = mk(this.w, this.h); this.canvas.className = 'ss-screen';
    this.boot = o.boot !== false; this.state = 'off'; this.t = 0; this.acc = 0; this.last = 0; this.history = []; this.player = Snd.makePlayer('tv'); this.quiet = !!o.quiet;
    this.onComplete = o.onComplete || (() => {}); this.onToast = o.onToast || (() => {}); this.onExit = o.onExit || (() => {}); this.inputOn = true; this.draw();
  }
  insert(def) { this.def = def; if (this.state !== 'off') this.reset(); }
  eject() { this.kill(); this.def = null; if (this.state !== 'off') { this.state = 'static'; this.t = 0; } }
  power(on, o = {}) { this.kill(); this.bad = !!o.bad; this.state = on ? (this.def ? (this.bad ? 'glitch' : 'boot') : 'static') : 'off'; this.t = 0; if (on) { if (!this.quiet) Snd.init(); if (this.state === 'boot' && (!this.boot || this.def.noBoot)) this.start(); } this.draw(); }
  reset() { this.power(true, { bad: false }); }
  kill() { if (this.inst && this.inst.destroy) try { this.inst.destroy(); } catch (e) { console.error(e); } this.inst = null; this.paused = false; this.player.stop(); this.player.paused = false; this.history = []; }
  start() {
    const def = this.def, m = this, id = def.id;
    this.state = 'game'; this.t = 0; this.history = [];
    const api = this.api = {
      W: this.w, H: this.h, G, C, input: Input, mouse: Input.mouse, id,
      held: b => Input.held(b), pressed: b => Input.pressed(b), released: b => Input.released(b), repeat: (b, d, r) => Input.repeat(b, d, r), btn: b => Input.name(b),
      sfx: n => Snd.play(n), tone: o => Snd.tone(o), music: (s, o) => { if (!s) m.player.stop(); else m.player.play(s, o); }, say: (t, o) => Snd.say(t, o),
      save: { get: (k, d) => SS.store.get(id + '.' + k, d), set: (k, v) => SS.store.set(id + '.' + k, v) },
      best: () => SS.store.get(id + '.best', 0),
      score(s) { const b = SS.store.get(id + '.best', 0); if (s > b) { SS.store.set(id + '.best', s); return true; } return false; },
      complete() { if (!SS.store.get(id + '.done', false)) { SS.store.set(id + '.done', true); m.onComplete(id); } },
      toast: t => m.onToast(t),
      rand: (a, b) => a + Math.random() * (b - a), irand: (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick: a => a[Math.floor(Math.random() * a.length)]
    };
    try { this.inst = def.create(api); } catch (e) { this.crash(e); }
  }
  crash(e) { console.error(e); this.err = String(e && e.message || e); this.kill(); this.state = 'crash'; this.t = 0; }
  frame(now) { // call every animation frame
    if (!this.last) this.last = now; let dt = Math.min(100, now - this.last); this.last = now; this.acc += dt; let n = 0;
    while (this.acc >= 16.6 && n++ < 5) { this.acc -= 16.667; this.tick(); } if (this.acc > 34) this.acc = 0;
    const still = this.state === 'game' && !!this.inst && (this.paused || (!this.inputOn && !this.def.unattended)), was = this._still; this._still = still ? this.inst : null; if (still && was === this.inst && this._stillP === this.paused) return 0; this._stillP = this.paused; // frozen picture: nothing to repaint or upload
    if (n) this.draw(); else this._still = null; return n;
  }
  tick() {
    this.t++; const seated = this.inputOn; if (seated) Input.poll();
    if (this.state === 'boot') { if (this.t === 34) for (const [i, n] of [0, 7, 12, 16].entries()) Snd.tone({ wave: i === 3 ? 'tri' : 'pulse25', f: 392 * 2 ** (n / 12), d: .5 - i * .05, v: .16, delay: i * .09 }); if (this.t > 130 || (seated && this.t > 40 && Input.any())) this.start(); return; }
    if (this.state !== 'game' || !this.inst) return;
    if (!seated && !this.def.unattended) return; // nobody is holding the controller: the game waits politely
    for (const b of BTN) if (Input.pressed(b)) { this.history.push(b); if (this.history.length > 16) this.history.shift(); this.checkCheats(); }
    if (Input.pressed('start') && this.inst.canPause && this.inst.canPause()) { this.paused = !this.paused; this.player.paused = this.paused; Snd.play('pause'); return; }
    if (this.paused) return;
    try { this.inst.update(); } catch (e) { this.crash(e); }
  }
  checkCheats() {
    if (!this.inst || !this.inst.cheat) return; const h = this.history.join(' ');
    for (const c of [{ id: 'konami', code: 'up up down down left right left right b a' }, ...(this.def.cheats || [])]) if (h.endsWith(c.code)) { this.history = []; Snd.play('secret'); try { this.inst.cheat(c.id); } catch (e) { this.crash(e); } return; }
  }
  draw() {
    const g = this.g, W = this.w, H = this.h, t = this.t; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = false;
    if (this.state === 'off') { G.rect(g, 0, 0, W, H, '#050507'); return; }
    if (this.state === 'game' && this.inst) {
      try { this.inst.draw(g); } catch (e) { this.crash(e); return; }
      if (this.paused) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .55; G.rect(g, 0, 0, W, H, '#000'); g.globalAlpha = 1; G.text(g, 'PAUSE', W / 2, H / 2 - 8, { align: 'center', scale: 2, outline: '#000' }); if (H > 200) G.text(g, 'THINKING...', W / 2, H / 2 + 14, { align: 'center', small: true, color: '#F0A184' }); }
      return;
    }
    if (this.state === 'static') { // channel 3, nothing plugged in
      const im = g.createImageData(W, H), d = im.data; for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 190 | 0; d[i] = d[i + 1] = v; d[i + 2] = v + 14; d[i + 3] = 255; } g.putImageData(im, 0, 0); G.text(g, 'CH 03', W - 14, 14, { align: 'right', scale: 2, color: '#5dff6a', outline: '#000' }); return;
    }
    if (this.state === 'glitch') {
      const s = t >> 4; G.rect(g, 0, 0, W, H, s % 5 === 0 ? '#5b2fa0' : '#101010'); for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 8) { const r = Math.abs(Math.sin(x * 12.98 + y * 78.23 + (s >> 1) * 3.1) * 43758.5) % 1; if (r > .55) G.rect(g, x, y, 8, 8, ['#d97757', '#2fc3a0', '#fff', '#3157d5', '#000', '#ffcb4d'][r * 977 % 6 | 0]); else if (r > .4) G.text(g, String.fromCharCode(33 + (r * 9999 % 90 | 0)), x, y); } return;
    }
    if (this.state === 'crash') { G.rect(g, 0, 0, W, H, '#1a1ad0'); G.text(g, 'SOFTWARE FAILURE', W / 2, 30, { align: 'center', color: '#fff' }); G.text(g, "You're absolutely right,\nthat should not have happened.\n\n" + G.wrap(this.err || '', 36) + '\n\nPress RESET on the console.', W / 2, 60, { align: 'center', color: '#fff' }); return; }
    if (this.state === 'boot') {
      G.rect(g, 0, 0, W, H, '#0c0a10'); const k = Math.min(1, t / 34), y = G.lerp(-20, H / 2 - 6, k), small_ = W < 200;
      if (t > 34) { const r = Math.min(46, (t - 34) * 4); G.spark(g, W / 2, H / 2 - 14, r, '#3a201a', t * .01); }
      G.clawd(g, W / 2, y, { scale: small_ ? 2 : 3, pose: k < 1 ? 'jump' : t < 50 ? 'duck' : t > 70 ? 'cheer' : 'stand', frame: t >> 3 });
      if (t > 40) { G.text(g, small_ ? 'HAIKU BOY' : 'SUPER SONNET 16', W / 2, H / 2 + 14, { align: 'center', scale: small_ ? 1 : 2, color: '#FAF3E7', shadow: '#A94F35' }); }
      if (t > 60 && !small_) G.text(g, 'HELPFUL. HARMLESS. 16 BITS.', W / 2, H / 2 + 38, { align: 'center', small: true, color: '#F0A184' });
      if (t > 60 && !small_) G.text(g, '(C) 199X LICENSED BY NOBODY IN PARTICULAR', W / 2, H - 16, { align: 'center', small: true, color: '#5d5561' }); return;
    }
    G.rect(g, 0, 0, W, H, '#000');
  }
}
SS.cartIds = () => SS.rack.filter(id => SS.games[id]);
/* the order on the wall */
SS.rack = ['mario', 'sonic', 'zelda', 'fighter', 'kart', 'doom', 'starfox', 'jam', 'tokemon', 'bomber', 'lemmings', 'bobble', 'monkey', 'trail', 'skate'];
SS.Machine = Machine; SS.parseSong = parseSong;
})();
