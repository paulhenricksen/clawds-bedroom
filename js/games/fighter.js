/* PROMPT FIGHTER II - a market-stall homage to the greatest one-on-one fighter of 1991.
   Fighters are drawn by a tiny software rasteriser (capsules, boxes, polygons with shaded ramps and
   black outlines), posed by a two-bone skeleton, and cached frame by frame like a real sprite sheet. */
(() => {
const G = SS.G, C = SS.C;
const FL = 200, WW = 420, MAXCAM = WW - 256, EDGE = 32; // floor line, world width, how close to the wall a fighter's middle may get
const INK = '#160c1e';
const { sin, cos, abs, min, max, PI, floor, sqrt, atan2 } = Math, hypot = (a, b) => sqrt(a * a + b * b); // Math.hypot is slow
const { lerp, clamp, rect, text } = G;

/* ================================================================ RASTERISER */
const hx = h => parseInt(h.length === 4 ? h.slice(1).replace(/./g, '$&$&') : h.slice(1), 16);
const mixHex = (a, b, k) => { a = hx(a); b = hx(b); const f = s => Math.round(lerp(a >> s & 255, b >> s & 255, k)); return '#' + ((1 << 24) | f(16) << 16 | f(8) << 8 | f(0)).toString(16).slice(1); };
const abgr = h => { const n = hx(h); return (0xff000000 | (n & 255) << 16 | (n & 0xff00) | (n >> 16 & 255)) >>> 0; };
const rampCache = {};
const ramp = h => rampCache[h] || (rampCache[h] = [mixHex(h, '#1c0a30', .62), mixHex(h, '#2c1040', .34), h, mixHex(h, '#fff0c0', .32), mixHex(h, '#ffffff', .68)].map(abgr));

const R = { // the current drawing surface
  begin(w, h, ox, oy, S, rot, px, py) { Object.assign(this, { wet: false, w, h, ox, oy, S, rot, px, py, c: cos(rot), s: sin(rot) });[this.cv, this.g] = G.canvas(w, h); this.im = this.g.createImageData(w, h); this.b = new Uint32Array(this.im.data.buffer); },
  T(x, y) { x -= this.px; y -= this.py; return [this.ox + (this.px + x * this.c - y * this.s) * this.S, this.oy + (this.py + x * this.s + y * this.c) * this.S]; },
  flush() { if (!this.wet) { this.g.putImageData(this.im, 0, 0); this.wet = true; } else { const [c, g] = G.canvas(this.w, this.h); g.putImageData(this.im, 0, 0); this.g.drawImage(c, 0, 0); } this.b.fill(0); },
  end() { this.flush(); return this.cv; }
};
const bbox = (x0, y0, x1, y1) => [max(0, floor(x0) - 2), max(0, floor(y0) - 2), min(R.w - 1, Math.ceil(x1) + 2), min(R.h - 1, Math.ceil(y1) + 2)];
// every shape: bb, d(x,y) = distance to the edge (negative inside), l(x,y) = light -1..1
function cap(x0, y0, r0, x1, y1, r1) {
  const S = R.S;[x0, y0] = R.T(x0, y0);[x1, y1] = R.T(x1, y1); r0 *= S; r1 *= S; const dx = x1 - x0, dy = y1 - y0, q = dx * dx + dy * dy || 1e-6, m = max(r0, r1);
  const near = (x, y) => clamp(((x - x0) * dx + (y - y0) * dy) / q, 0, 1);
  return { bb: bbox(min(x0, x1) - m, min(y0, y1) - m, max(x0, x1) + m, max(y0, y1) + m), d(x, y) { const t = near(x, y); return hypot(x - x0 - dx * t, y - y0 - dy * t) - (r0 + (r1 - r0) * t); }, l(x, y) { const t = near(x, y), r = r0 + (r1 - r0) * t; return -((x - x0 - dx * t) * .3 + (y - y0 - dy * t) * .9) / r; } };
}
function box(cx, cy, hw, hh, a = 0, rad = 2, side = 0) { // side = width of the shaded far side, for a chunky 3-D slab
  const S = R.S;[cx, cy] = R.T(cx, cy); hw *= S; hh *= S; rad *= S; side *= S; const an = a + R.rot, c = cos(an), s = sin(an), m = hypot(hw, hh), e = 2.4 * S;
  return { bb: bbox(cx - m, cy - m, cx + m, cy + m),
    d(x, y) { x -= cx; y -= cy; const u = abs(x * c + y * s) - hw + rad, v = abs(-x * s + y * c) - hh + rad; return hypot(max(u, 0), max(v, 0)) + min(max(u, v), 0) - rad; },
    l(x, y) { x -= cx; y -= cy; const u = x * c + y * s, v = -x * s + y * c; if (side && u < -hw + side) return v < -hh + e ? -.1 : -.55 - .3 * v / hh; return v < -hh + e ? .85 : v > hh - e ? -.75 : u > hw - e ? .35 : -.28 * v / hh + .02; } };
}
function ell(cx, cy, rx, ry, a = 0) {
  const S = R.S;[cx, cy] = R.T(cx, cy); rx *= S; ry *= S; const an = a + R.rot, c = cos(an), s = sin(an), m = max(rx, ry);
  return { bb: bbox(cx - m, cy - m, cx + m, cy + m), d(x, y) { x -= cx; y -= cy; return (hypot((x * c + y * s) / rx, (-x * s + y * c) / ry) - 1) * min(rx, ry); }, l(x, y) { return -((x - cx) / rx * .3 + (y - cy) / ry * .85); } };
}
function poly(pts, tone = 0) {
  pts = pts.map(p => R.T(p[0], p[1])); const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), y0 = min(...ys), y1 = max(...ys);
  return { bb: bbox(min(...xs), y0, max(...xs), y1),
    d(x, y) { let d = 1e9, ins = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, ay] = pts[i], [bx, by] = pts[j], ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1e-6), 0, 1); d = min(d, hypot(x - ax - ex * t, y - ay - ey * t)); if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) ins = !ins; } return ins ? -d : d; },
    l(x, y) { return tone + .6 - 1.2 * (y - y0) / (y1 - y0 || 1); } };
}
/* paint([[shape, colour, bias], ...], outline?) - outline the whole group first, then fill, so a limb reads as one piece */
const dist = new Float32Array(1 << 19); // distances from the outline pass are reused by the fill pass
function paint(items, out = INK, e = 1.15) {
  const { b, w } = R, oc = out ? abgr(out) : 0; let n = 0; e *= R.S > 1.4 ? 1.5 : 1;
  for (const [s] of items) for (let y = s.bb[1]; y <= s.bb[3]; y++) for (let x = s.bb[0]; x <= s.bb[2]; x++) { const d = dist[n++] = s.d(x + .5, y + .5); if (out && d <= e) b[y * w + x] = oc; }
  n = 0;
  for (const [s, col, bias = 0] of items) { const r = ramp(col); for (let y = s.bb[1]; y <= s.bb[3]; y++) for (let x = s.bb[0]; x <= s.bb[2]; x++) if (dist[n++] <= 0) b[y * w + x] = r[clamp(floor(2.45 + (s.l(x + .5, y + .5) + bias) * 1.9 + ((x + y & 1) ? .13 : -.13)), 0, 4)]; }
}
const flat = (s, col) => { const { b, w } = R, c = abgr(col); for (let y = s.bb[1]; y <= s.bb[3]; y++) for (let x = s.bb[0]; x <= s.bb[2]; x++) if (s.d(x + .5, y + .5) <= 0) b[y * w + x] = c; };

/* ================================================================ POSES
   hy hip height, lean torso angle, x hip shift (all x forward). Hands [x,y] in arm lengths from the shoulder,
   feet [x,y] in leg lengths from the hip; a foot without y is planted on the floor. rot spins everything. */
const P = {
  idle0: { hy: 1, lean: .05, ff: [.45], bf: [-.5], fh: [.85, -.3], bh: [.75, -.1] },
  idle1: { hy: .96, lean: .07, ff: [.45], bf: [-.5], fh: [.86, -.24], bh: [.74, -.05] },
  idle2: { hy: .92, lean: .09, ff: [.45], bf: [-.5], fh: [.87, -.18], bh: [.72, 0] },
  walk0: { hy: .98, lean: .1, ff: [.55], bf: [-.5], fh: [.85, -.3], bh: [.7, -.1] },
  walk1: { hy: 1.03, lean: .1, ff: [.75, .8], bf: [-.35], fh: [.8, -.25], bh: [.75, -.1] },
  walk2: { hy: .98, lean: .1, ff: [.5], bf: [-.25], fh: [.85, -.2], bh: [.75, -.05] },
  walk3: { hy: 1.03, lean: .08, ff: [.35], bf: [-.45, .8], fh: [.9, -.25], bh: [.7, -.05] },
  crouch: { hy: .5, sq: .86, lean: .1, ff: [.6], bf: [-.6], fh: [.75, -.3], bh: [.7, -.1] },
  jumpU: { hy: 1.05, lean: 0, ff: [.2, .75], bf: [-.25, .85], fh: [.6, -.6], bh: [.4, -.4] },
  jumpT: { hy: 1.1, lean: .15, ff: [.45, .35], bf: [-.15, .5], fh: [.7, -.1], bh: [.5, .1] },
  jumpF: { hy: 1.05, lean: .05, ff: [.35, .65], bf: [-.35, .75], fh: [.7, -.55], bh: [.4, -.6] },
  lpW: { hy: .97, lean: 0, ff: [.45], bf: [-.5], fh: [.35, -.05], bh: [.7, -.2] },
  lp: { hy: .96, lean: .16, x: .08, ff: [.5], bf: [-.6], fh: [1.38, -.15], bh: [.3, -.05], face: 'mad' },
  hpW: { hy: .92, lean: -.22, x: -.1, ff: [.5], bf: [-.45], fh: [-.35, -.1], bh: [.8, -.2], face: 'mad' },
  hp: { hy: .88, lean: .34, x: .3, ff: [.75], bf: [-.85], fh: [1.62, -.22], bh: [-.3, .1], face: 'yell' },
  hpR: { hy: .93, lean: .18, x: .12, ff: [.6], bf: [-.6], fh: [.9, .15], bh: [.4, .1], face: 'mad' },
  lkW: { hy: 1, lean: -.05, ff: [.4, .45], bf: [-.25], fh: [.6, -.3], bh: [.6, -.1] },
  lk: { hy: 1, lean: -.16, ff: [1.3, .3], bf: [-.25], fh: [.5, -.2], bh: [.4, .1], face: 'mad' },
  hkW: { hy: 1, lean: -.1, ff: [.35, .15], bf: [-.2], fh: [.4, -.4], bh: [.7, -.2], face: 'mad' },
  hk: { hy: 1.05, lean: -.42, x: .1, ff: [1.55, -.35], bf: [-.05], fh: [-.1, .4], bh: [-.4, .2], face: 'yell' },
  hkR: { hy: .98, lean: -.12, ff: [.8, .5], bf: [-.25], fh: [.5, .1], bh: [.4, .1] },
  clp: { hy: .5, sq: .86, lean: .18, ff: [.6], bf: [-.6], fh: [1.45, -.1], bh: [.4, 0], face: 'mad' },
  swW: { hy: .46, sq: .86, lean: .2, ff: [.2], bf: [-.6], fh: [.4, .2], bh: [.4, .1] },
  sw: { hy: .42, sq: .86, lean: -.3, ff: [1.75], bf: [-.35], fh: [.1, .3], bh: [-.3, .5], face: 'mad' },
  jp: { hy: 1.1, lean: .38, ff: [.1, .5], bf: [-.4, .6], fh: [1.15, .65], bh: [.2, -.3], face: 'yell' },
  jk: { hy: 1.1, lean: -.12, ff: [1.15, .6], bf: [-.05, .4], fh: [.3, -.3], bh: [-.3, -.5], face: 'yell' },
  blk: { hy: .94, lean: -.2, ff: [.4], bf: [-.6], fh: [.5, -.75], bh: [.65, -.5], face: 'shut' },
  cblk: { hy: .48, sq: .84, lean: -.12, ff: [.55], bf: [-.65], fh: [.5, -.65], bh: [.65, -.4], face: 'shut' },
  hit: { hy: .95, lean: -.42, x: -.1, ff: [.6], bf: [-.4], fh: [.7, .35], bh: [.4, .5], face: 'hurt' },
  gut: { hy: .88, lean: .45, x: -.15, ff: [.55], bf: [-.45], fh: [.6, .5], bh: [.5, .5], face: 'hurt' },
  chit: { hy: .48, sq: .84, lean: -.3, ff: [.6], bf: [-.5], fh: [.6, .4], bh: [.5, .3], face: 'hurt' },
  fall0: { hy: 1, lean: -.2, rot: -.7, ff: [.7, .5], bf: [.2, .7], fh: [.8, -.4], bh: [.5, -.6], face: 'hurt', drop: .2 },
  fall1: { hy: 1, lean: -.1, rot: -1.25, ff: [.6, .5], bf: [.2, .8], fh: [.7, -.6], bh: [.4, -.7], face: 'hurt', drop: .6 },
  lie: { hy: 1, lean: 0, rot: -1.54, ff: [.25, .9], bf: [-.1, .95], fh: [.6, -.7], bh: [.2, -.8], face: 'ko', drop: 1 },
  getup: { hy: .45, sq: .84, lean: .4, ff: [.6], bf: [-.6], fh: [.6, .8], bh: [.4, .6], face: 'shut' },
  proj0: { hy: .84, lean: -.12, x: -.1, ff: [.55], bf: [-.6], fh: [-.15, .3], bh: [-.2, .35], face: 'mad' },
  proj1: { hy: .82, lean: .3, x: .2, ff: [.85], bf: [-.8], fh: [1.4, -.12], bh: [1.3, .1], face: 'yell' },
  up0: { hy: .5, sq: .86, lean: .25, ff: [.6], bf: [-.6], fh: [.1, .55], bh: [.5, 0], face: 'mad' },
  up1: { hy: 1.05, lean: -.12, ff: [.55, .25], bf: [-.05, .95], fh: [.75, -1.4], bh: [-.1, .4], face: 'yell' },
  spin: { hy: 1.15, lean: -.05, ff: [1.55, .1], bf: [-.1, .7], fh: [.5, -.5], bh: [-.7, -.3], face: 'yell' },
  lariat: { hy: 1, lean: 0, ff: [.4], bf: [-.4], fh: [1.4, -.05], bh: [-1.4, -.05], face: 'yell' },
  rush: { hy: .85, lean: .62, x: .2, ff: [.1, .8], bf: [-.95, .7], fh: [1.05, .25], bh: [-.6, .3], face: 'yell' },
  shock0: { hy: .55, sq: .9, lean: .3, ff: [.6], bf: [-.6], fh: [.6, .6], bh: [.4, .6], face: 'mad' },
  shock: { hy: .75, lean: .1, ff: [.7], bf: [-.7], fh: [1.1, -.5], bh: [-.9, -.6], face: 'yell' },
  grab: { hy: .95, lean: .2, ff: [.5], bf: [-.6], fh: [1.1, -.5], bh: [1.1, -.35], face: 'mad' },
  toss: { hy: .9, lean: -.4, ff: [.6], bf: [-.5], fh: [-.1, -1.2], bh: [-.3, -1.1], face: 'yell' },
  diz0: { hy: .93, lean: -.14, ff: [.4], bf: [-.4], fh: [.35, .85], bh: [.2, .9], face: 'dizzy' },
  diz1: { hy: .9, lean: .16, ff: [.4], bf: [-.4], fh: [.5, .8], bh: [.4, .85], face: 'dizzy' },
  win0: { hy: 1, lean: -.05, ff: [.35], bf: [-.35], fh: [.85, -1.15], bh: [.2, .5], face: 'happy' },
  win1: { hy: .94, lean: 0, ff: [.35], bf: [-.35], fh: [.9, -.9], bh: [.3, .4], face: 'happy' },
  bow: { hy: .97, lean: .5, ff: [.3], bf: [-.3], fh: [.3, .7], bh: [.3, .7], face: 'shut' },
  port: { hy: 1, lean: 0, ff: [.4], bf: [-.4], fh: [.8, .3], bh: [.6, .5], face: 'mad' }
};
for (const k in P) P[k] = { x: 0, sq: 1, rot: 0, drop: 0, face: 'idle', ...P[k] };
const footY = (p, f) => f[1] == null ? p.hy * .95 : f[1];
function mixPose(a, b, k) {
  const o = { face: k > .4 ? b.face : a.face }; for (const n of ['x', 'hy', 'lean', 'sq', 'rot', 'drop']) o[n] = lerp(a[n], b[n], k);
  for (const n of ['fh', 'bh']) o[n] = [lerp(a[n][0], b[n][0], k), lerp(a[n][1], b[n][1], k)];
  for (const n of ['ff', 'bf']) o[n] = a[n][1] == null && b[n][1] == null ? [lerp(a[n][0], b[n][0], k)] : [lerp(a[n][0], b[n][0], k), lerp(footY(a, a[n]), footY(b, b[n]), k)];
  return o;
}
/* two-bone IK; the bones stretch a little when the target is too far, like a good smear frame */
function limb(x0, y0, x1, y1, l, bend) {
  const d = hypot(x1 - x0, y1 - y0) || .01, h = l / 2, k = d >= l ? 0 : sqrt(h * h - d * d / 4), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  return { x0, y0, x1, y1, mx: mx - (y1 - y0) / d * k * bend, my: my + (x1 - x0) / d * k * bend, a: atan2(y1 - my, x1 - mx) };
}
function skel(ch, p) {
  const L = ch.leg, A = ch.arm, lean = p.lean + (ch.hunch || 0), hip = { x: p.x * L, y: -L * .95 * p.hy - 2 }, bh = ch.bh * p.sq, s = sin(lean), c = cos(lean);
  const loc = (u, v) => [hip.x + s * (bh / 2 - v) + c * u, hip.y - c * (bh / 2 - v) + s * u], hw = ch.bw / 2, hh = bh / 2;
  const q = ch.type === 'box' ? { fs: loc(hw * .62, hh * .42), bs: loc(-hw * .8, hh * .35), f1: loc(hw * .72, hh - 3), f2: loc(hw * .28, hh - 3), b1: loc(-hw * .28, hh - 3), b2: loc(-hw * .74, hh - 3) } : { fs: loc(3, -hh + 6), bs: loc(-5, -hh + 7), f1: loc(4, hh), b1: loc(-4, hh) };
  const o = { lean, hip, loc, hw, hh, ...q };
  const hand = (sh, h) => limb(sh[0], sh[1], sh[0] + h[0] * A, sh[1] + h[1] * A, A, 1);
  o.fa = hand(q.fs, p.fh); o.ba = ch.type === 'box' && p.bh[0] > -.2 ? hand(q.bs, [-abs(p.bh[0]) * .55 - .15, p.bh[1] * .8 + .15]) : hand(q.bs, p.bh);
  const foot = (h, f, dx = 0) => { const x = h[0] + f[0] * L + dx, y = f[1] == null ? -3 : min(-3, hip.y + f[1] * L); return limb(h[0], h[1], x, y, L, -1); };
  const spread = ch.type === 'box' ? .45 : 1, ff = f => [f[1] == null && f[0] < 1 ? f[0] * spread : f[0], f[1]];
  o.fl = foot(q.f1, ff(p.ff)); o.bl = foot(q.b1, ff(p.bf)); if (q.f2) { o.fl2 = foot(q.f2, [ff(p.ff)[0] * .85 - .05, p.ff[1]]); o.bl2 = foot(q.b2, [ff(p.bf)[0] * .85, p.bf[1]]); }
  return o;
}

/* ================================================================ THE CAST */
const CH = {
  clawd: { name: 'CLAWD', type: 'box', col: '#D97757', bw: 44, bh: 36, leg: 23, arm: 24, r: 5, h: 62, w: 34, walk: 1.75, jump: 6.7, jx: 2.2, quick: 1, pow: 1, stage: 'dojo', home: 'THE TERMINAL DOJO', drop: 9, alt: 'spin', shot: ['HA-DO-TOKEN!', 'SURE-YOU-CAN!', 'TATSU-MACRO!'], q: ["You're absolutely right!\nI did win.", 'I read your whole file.\nThe bug was you.', 'Defeat is a context\nyou must learn to hold.'], bio: 'KARATE. KINDNESS. FOUR LEGS.' },
  opus: { name: 'OPUS', type: 'box', col: '#8D62C8', bw: 58, bh: 46, leg: 22, arm: 29, r: 6.5, h: 70, w: 46, walk: 1.15, jump: 6.1, jx: 1.6, quick: .82, pow: 1.3, stage: 'opera', home: 'THE GRAND CONTEXT HALL', drop: 5, alt: 'rush', shot: ['FORTISSIMO!', 'CRESCENDO!', 'DA CAPO!'], q: ['I considered your attack\nat great length. Then sat on it.', 'That was merely\nthe overture.', 'You rushed the tempo.\nThey always rush.'], bio: 'THINKS LONG. HITS LONGER.' },
  sonnet: { name: 'SONNET', type: 'box', col: '#4C8FE8', bw: 38, bh: 38, leg: 27, arm: 25, r: 4.6, h: 66, w: 30, walk: 2.4, jump: 7, jx: 2.8, quick: 1.2, pow: .88, stage: 'docks', home: 'PORT 8080', drop: 13, alt: 'rush', shot: ['FOURTEEN LINES!', 'VOLTA!', 'ENJAMBMENT!'], q: ['Shall I compare thee to\na summer nap? Good night.', 'Fourteen lines.\nFourteen bruises.', 'Fast, balanced, and\nstill in budget.'], bio: 'IAMBIC PENTA-METER FULL.' },
  haiku: { name: 'HAIKU', type: 'box', col: '#E08A5E', bw: 34, bh: 29, leg: 18, arm: 22, r: 4, h: 48, w: 26, walk: 2.6, jump: 7.2, jx: 2.9, quick: 1.35, pow: .8, stage: 'dojo', home: 'THE TERMINAL DOJO (NIGHT)', drop: 7, alt: 'tele', shot: ['FIVE SEVEN FIVE!', 'CHERRY KICK!', 'OLD POND, NEW HOLE!'], q: ['You swing, I am gone.\nThe moon laughs. You check your back.\nToo late. K.O. Spring.', 'Small model, big foot.\nLatency was never yours.\nPlease mind the tatami.'], bio: 'SEVENTEEN SYLLABLES OF PAIN.' },
  regex: { name: 'REGEX', type: 'man', col: '#D59A68', bw: 26, bh: 33, leg: 34, arm: 31, r: 5.5, h: 78, w: 30, walk: 1.4, jump: 6.4, jx: 1.9, quick: .92, pow: 1.18, stage: 'docks', home: 'PORT 8080', drop: 30, alt: 'lariat', shot: ['/.*/G GREEDY MATCH!', 'LOOK-BEHIND!', 'BACKTRACK!!'], q: ['You had one problem.\nNow you have two.', '^(you)\\s+(lose)$\nExactly one match.', 'NOBODY CAN READ ME!\nNOT EVEN ME!'], bio: 'NOBODY KNOWS HOW HE WORKS.' },
  segfault: { name: 'SEGFAULT', type: 'man', col: '#2B4F78', bw: 24, bh: 32, leg: 30, arm: 38, r: 5, h: 72, w: 32, hunch: .38, walk: 1.6, jump: 6.8, jx: 2.4, quick: 1.02, pow: 1.1, stage: 'kernel', home: 'RING ZERO', drop: 26, alt: 'shock', shot: ['0xDEADBEEF!', 'STACK SMASH!', 'KERNEL PANIC!'], q: ['CORE DUMPED.\n(on you)', 'I am not a bug.\nI am undefined behaviour.', 'YOU TOUCHED MEMORY\nTHAT WAS NOT YOURS.'], bio: 'WORKS ON HIS MACHINE.' }
};
CH.bridge = { ...CH.clawd, name: 'GOLDEN GATE', col: '#C8412B', h: 66, walk: 1.9, pow: 1.12, quick: 1.08, stage: 'bridge', home: 'SAN FRANCISCO-ISH', shot: ['TOLL TOKEN!', 'SUSPENSION!', 'FOG ROLLS IN!'], q: ['I AM the Golden Gate Bridge.\nWe were discussing bridges.', 'Interesting point. It reminds\nme of my north tower.'], bio: 'ASK HIM ABOUT ANYTHING.' };
for (const k in CH) CH[k].id = k;
const ROSTER = ['clawd', 'opus', 'sonnet', 'haiku', 'regex', 'segfault'];
const ALT = { clawd: '#6FA84E', opus: '#4F8C86', sonnet: '#C85FA8', haiku: '#C9B03C', regex: '#B8876A', segfault: '#7A2F55', bridge: '#D08A30' };

function eyesOn(loc, a, cx, v, gap, w, h, face, ink = '#140a10', brow = '#7a3020') { // two square eyes on a box body
  for (const s of [-1, 1]) {
    const u = cx + s * gap / 2, e = (du, dv, hw, hh, da = 0, c = ink) => { const [x, y] = loc(u + du, v + dv); flat(box(x, y, hw, hh, a + da, 0), c); };
    if (face === 'hurt') { e(-s * .4, -1.4, w * 1.1, 1, s * .6); e(-s * .4, 1.6, w * 1.1, 1, -s * .6); }
    else if (face === 'ko' || face === 'dizzy') { e(0, 0, w * 1.5, 1, .78); e(0, 0, w * 1.5, 1, -.78); }
    else if (face === 'shut') e(0, 1, w * 1.3, .9);
    else if (face === 'happy') { e(-1.6, 1, 2, .9, -.7); e(1.6, 1, 2, .9, .7); }
    else { e(0, 0, w, h); e(-w * .3, -h * .5, .6, .8, 0, '#ffffff'); if (brow) e(-s * .6, -h - 1.2, w + 1.8, 1.1, s * (face === 'idle' ? -.18 : -.5), brow); }
  }
}
const seg = (l, r0, r1, r2) => [cap(l.x0, l.y0, r0, l.mx, l.my, r1), cap(l.mx, l.my, r1, l.x1, l.y1, r2)];
const label3 = (s, p, col, sh) => { const [x, y] = R.T(p[0], p[1]), k = R.S > 1.6 ? 2 : 1; text(R.g, s, x, y - 3 * k, { small: true, align: 'center', color: col, scale: k, shadow: sh }); };

function drawBox(ch, k, p, o) { // the Claude family: a big friendly box with four legs
  const { loc, lean: a, hw, hh, fa, ba } = k, r = ch.r, id = ch.id, col = o.alt ? ALT[id] : ch.col, dk = mixHex(col, '#2c1040', .28), fist = o.fist ? 2 : 1;
  const L2 = (l, sleeve, skin, dim) => { const c = dim ? mixHex(skin, '#2c1040', .3) : skin, s = dim ? mixHex(sleeve, '#2c1040', .3) : sleeve; paint([...seg(l, r, r * .95, r * .8).map((q, i) => [q, i && id !== 'opus' ? c : s]), [box(l.x1 + 2, l.y1 - .2, r + 2.5, 3.4, p.rot || l.y1 > -4 ? 0 : clamp(l.a - PI / 2, -1.3, .4), 1.5), id === 'sonnet' ? '#F2B632' : id === 'opus' ? '#2a2433' : c]]); };
  const pants = { clawd: '#F4EFE4', opus: '#3A3148', sonnet: col, haiku: '#33405E', bridge: '#8E2C1E' }[id], glove = { clawd: col, opus: '#F1ECE2', sonnet: col, haiku: '#33405E', bridge: col }[id];
  const arm = (l, dim) => { const f = c => dim ? mixHex(c, '#2c1040', .3) : c, sl = f({ clawd: '#F4EFE4', opus: '#3A3148', haiku: '#33405E' }[id] || col); const fr = (r + 1.6) * fist; paint([[cap(l.x0, l.y0, r, l.mx, l.my, r * .95), sl], [cap(l.mx, l.my, r * .95, l.x1, l.y1, r * .85), f(id === 'opus' ? '#3A3148' : id === 'haiku' ? '#33405E' : col)], [box(l.x1, l.y1, fr, fr * .92, l.a, 2.2 * fist), f(glove)]]); if (id === 'clawd' || id === 'haiku') { const q = lerp(l.mx, l.x1, .62), w = lerp(l.my, l.y1, .62); flat(box(q, w, 1.7, r * .95, l.a, 0), id === 'haiku' ? '#C8353A' : '#C9C2B4'); } };
  // things that trail behind
  const flap = o.fr ? 3 : 0;
  if (id === 'clawd') { const [x, y] = loc(-hw + 1, -hh + 5); paint([[poly([[x, y - 2], [x - 13, y - 5 + flap], [x - 15, y + 1 + flap], [x, y + 2]]), '#D8302C'], [poly([[x, y], [x - 10, y + 6 + flap], [x - 14, y + 11], [x - 7, y + 10 + flap], [x, y + 4]]), '#D8302C']]); }
  if (id === 'haiku') { const [x, y] = loc(-hw, hh - 12); paint([[poly([[x + 4, y - 3], [x - 12, y - 6 + flap], [x - 21, y - 1 - flap], [x - 13, y + 3 + flap], [x + 4, y + 4]]), '#D8302C']]); const [sx, sy] = loc(-hw * .8, -hh * .1), [ex, ey] = loc(-hw * 1.35, -hh * 1.6); paint([[cap(sx, sy, 1.8, ex, ey, 1.8), '#6B4A8A']]); paint([[box((sx + ex * 2) / 3, (sy + ey * 2) / 3, 4, 1.6, atan2(ey - sy, ex - sx) + PI / 2, 0), '#F2C23A']]); }
  if (id === 'opus') { const b = loc(-hw * .8, hh * .2), t1 = loc(-hw * 1.15, hh * 1.4), t2 = loc(-hw * .4, hh * 1.3); paint([[poly([b, [t1[0] - flap, t1[1]], [t1[0] + 6, t1[1] + 4], t2, loc(0, hh * .4)]), '#2F2740']]); for (const [u, v, q] of [[-.95, -.8, 9], [-1.08, -.35, 8], [-.62, -1.08, 9]]) { const [x, y] = loc(hw * u, hh * v); paint([[ell(x, y, q, q), '#E9E6F2']]); } }
  if (id === 'sonnet') { const f = [[.1, -.9], [-.5, -1.35], [-1.25, -1.62], [-1.95, -1.5 + flap * .02], [-1.5, -1.2], [-.8, -.95], [-.2, -.7]].map(([u, v]) => loc(hw * u, hh * v)); paint([[poly(f, .2), '#F7F4EC']]); const q = loc(hw * .05, -hh * .85), e = loc(-hw * 1.7, -hh * 1.45), m = loc(-hw * .8, -hh * 1.2); flat(cap(q[0], q[1], .5, m[0], m[1], .5), '#8FA6C9'); flat(cap(m[0], m[1], .5, e[0], e[1], .5), '#8FA6C9'); }
  if (id === 'bridge') { for (const s of [-1, 1]) { const b = loc(hw * .62 * s, -hh), t = loc(hw * .62 * s, -hh - 19); const w = 3.2, u = [cos(a), sin(a)]; paint([[cap(b[0] - u[0] * w, b[1], 1.4, t[0] - u[0] * w, t[1], 1.4), col], [cap(b[0] + u[0] * w, b[1], 1.4, t[0] + u[0] * w, t[1], 1.4), col]]); for (const q of [-7, -13, -18]) { const [x, y] = loc(hw * .62 * s, -hh + q); flat(box(x, y, 4, 1, a, 0), '#F08A5A'); } } for (let i = -10; i <= 10; i++) { const u = i / 10, v = -hh - 5 - 13 * (u * u) * 1.6; const [x, y] = loc(hw * u * .95, min(-hh - 2, v > -hh - 19 ? v : -hh - 19 + (abs(u) - .8) * 60)); flat(box(x, y, 1.3, .8, a, 0), '#F2B08A'); } }
  const front = p.ff[1] != null && p.ff[0] > .9;
  arm(ba, true); L2(k.bl2, pants, col, true); L2(k.bl, pants, col); if (!front) { L2(k.fl2, pants, col, true); L2(k.fl, pants, col); } else L2(k.fl2, pants, col, true);
  // the box itself
  const [cx, cy] = loc(0, 0); paint([[box(cx, cy, hw, hh, a, 3, hw * .3), col]]);
  const B = (u, v, w, h, c, da = 0) => { const [x, y] = loc(u, v); flat(box(x, y, w, h, a + da, 0), c); }, PB = (pts, c, t = 0, out = INK) => paint([[poly(pts.map(q => loc(q[0], q[1])), t), c]], out, .9);
  const ex = hw * .28, face = p.face;
  if (id === 'clawd') {
    PB([[-hw + 1, hh * .02], [-hw * .1, hh * .3], [hw * .28, hh * .72], [hw * .62, hh * .25], [hw - 1, hh * .05], [hw - 1, hh - 1], [-hw + 1, hh - 1]], '#F4EFE4', -.05);
    B(-hw * .7, hh * .55, 1, hh * .3, '#C9C2B4'); B(hw * .05, hh * .78, 1, hh * .2, '#C9C2B4', -.5);
    PB([[-hw, hh * .7], [hw, hh * .7], [hw, hh * .98], [-hw, hh * .98]], '#2A2230'); PB([[hw * .22, hh * .66], [hw * .5, hh * .66], [hw * .62, hh * 1.35], [hw * .42, hh * 1.4], [hw * .36, hh * .98], [hw * .2, hh * 1.3], [hw * .05, hh * 1.22]], '#2A2230', .3);
    PB([[-hw - 1, -hh + 3], [hw + 1, -hh + 3], [hw + 1, -hh + 9], [-hw - 1, -hh + 9]], '#D8302C'); { const [x, y] = loc(ex, -hh + 6); flat(box(x, y, 3, .8, a, 0), C.gold); flat(box(x, y, .8, 2.4, a, 0), C.gold); }
    eyesOn(loc, a, ex, -hh * .16, 15, 2, 4, face, '#140a10', face === 'idle' || face === 'happy' ? null : '#7a3020');
  } else if (id === 'bridge') { for (let u = -2; u <= 2; u++) B(hw * .4 * u, hh * .72, 1, hh * .24, '#F08A5A'); PB([[-hw, hh * .42], [hw, hh * .42], [hw, hh * .62], [-hw, hh * .62]], '#7E2418'); eyesOn(loc, a, ex, -hh * .3, 15, 2, 4, face); }
  else if (id === 'opus') {
    PB([[-hw + 1, hh * .15], [hw - 1, hh * .15], [hw - 1, hh - 1], [-hw + 1, hh - 1]], '#3A3148'); PB([[0, hh * .2], [hw * .75, hh * .2], [hw * .5, hh - 1], [hw * .15, hh - 1]], '#F1ECE2'); for (const v of [.62, .85]) B(hw * .35, hh * v, 1, 1, '#3A3148');
    PB([[-hw * .25, -hh * .05], [hw * .3, hh * .02], [hw * .98, -hh * .05], [hw * 1.02, hh * .3], [hw * .8, hh * .62], [hw * .55, hh * .55], [hw * .34, hh * .92], [hw * .1, hh * .6], [-hw * .12, hh * .6], [-hw * .3, hh * .3]], '#E9E6F2', .15); for (const [u, v] of [[-.05, .2], [.2, .35], [.45, .3], [.7, .2], [.3, .6]]) B(hw * u, hh * v, .7, 3, '#B9B2CC', .2);
    PB([[ex - 11, -hh * .05], [ex, -hh * .16], [ex + 11, -hh * .05], [ex + 14, hh * .1], [ex, hh * .04], [ex - 14, hh * .1]], '#F7F5FC', .4);
    eyesOn(loc, a, ex, -hh * .4, 19, 2.2, 4, face, '#140a10', null); for (const s of [-1, 1]) { const [x, y] = loc(ex + s * 9.5, -hh * .7); paint([[box(x, y, 6.5, 2.4, a + s * (face === 'idle' ? .12 : -.32), 1), '#E9E6F2']], INK, .8); }
    { const [x, y] = loc(-hw * .3, -hh * 1.02), [x2, y2] = loc(hw * .2, -hh * 1.12), [x3, y3] = loc(hw * .62, -hh * 1.02); paint([[ell(x, y, 8, 5), '#E9E6F2'], [ell(x2, y2, 8, 5), '#E9E6F2'], [ell(x3, y3, 7, 4), '#E9E6F2']]); }
  } else if (id === 'sonnet') {
    for (let i = -4; i <= 4; i++) PB([[i * hw * .24 - 4, hh * .32], [i * hw * .24 + 4, hh * .32], [i * hw * .24, hh * .78]], '#F7F4EC', .1); PB([[-hw - 2, hh * .2], [hw + 2, hh * .2], [hw + 2, hh * .4], [-hw - 2, hh * .4]], '#F7F4EC', .3);
    eyesOn(loc, a, ex, -hh * .3, 14, 2, 4.4, face, '#140a10', face === 'idle' || face === 'happy' ? null : '#1d3f86'); B(ex + 5, -hh * .02, 5, .8, '#1d2a55', -.12); B(ex - 5, -hh * .02, 5, .8, '#1d2a55', .12); B(ex, hh * .16, 1.4, 1.6, '#1d2a55');
    PB([[-hw * .4, -hh * .72], [hw * 1.02, -hh * .72], [hw * 1.02, -hh * 1.02], [-hw * .8, -hh * 1.12]], '#2A3F86'); { const [x, y] = loc(hw * .1, -hh * .86); flat(box(x, y, 1.6, 1.6, a + .78, 0), C.gold); }
  } else if (id === 'haiku') {
    PB([[-hw - 1, -hh - 1], [hw + 1, -hh - 1], [hw + 1, -hh * .42], [-hw - 1, -hh * .42]], '#33405E', .2); PB([[-hw - 1, hh * .22], [hw + 1, hh * .22], [hw + 1, hh], [-hw - 1, hh]], '#33405E'); PB([[-hw - 1, hh * .22], [hw + 1, hh * .22], [hw + 1, hh * .56], [-hw - 1, hh * .56]], '#D8302C', .2);
    PB([[ex - 7, -hh * 1.02], [ex + 7, -hh * 1.02], [ex + 7, -hh * .55], [ex - 7, -hh * .55]], '#C6CCD8', .3); { const [x, y] = loc(ex, -hh * .79); flat(box(x, y, 2.6, .6, a, 0), '#33405E'); flat(box(x, y, .6, 1.8, a, 0), '#33405E'); }
    eyesOn(loc, a, ex, -hh * .08, 13, 1.8, 3, face, '#140a10', null);
  }
  if (front) L2(k.fl, pants, col);
  if (id === 'opus') { const ang = fa.a - .9; paint([[cap(fa.x1, fa.y1, 1.3, fa.x1 + cos(ang) * 22, fa.y1 + sin(ang) * 22, .7), '#F7F4EC']]); }
  arm(fa); if (id === 'haiku' && p.face === 'yell') flat(box(fa.x1 + 3, fa.y1, 1, 5, .3, 0), '#C6CCD8');
}
function drawMan(ch, k, p, o) { // the comic foes: humanoid, muscular, unwell
  const { loc, lean: a, hh, fa, ba } = k, rx = ch.id === 'regex', fist = o.fist ? 1.9 : 1, skin = o.alt ? ALT[ch.id] : ch.col, dim = c => mixHex(c, '#2c1040', .32), tr = rx ? (o.alt ? '#3D63C8' : '#C0338A') : '#1B3454', boot = rx ? '#F2C23A' : '#16243C', mask = o.alt ? '#E0662E' : '#4FB84A';
  const arm = (l, far) => {
    const f = far ? dim : c => c; paint([[cap(l.x0, l.y0, rx ? 7.5 : 6, l.mx, l.my, rx ? 5.4 : 4), f(skin)], [cap(l.mx, l.my, rx ? 6 : 5, l.x1, l.y1, rx ? 4.6 : 4.5), f(skin)], [box(l.x1, l.y1, 6 * fist, 5.6 * fist, l.a, 2.5), f(rx ? tr : skin)]]);
    if (!rx) for (const d of [-.55, 0, .55]) { const q = l.a + d; paint([[cap(l.x1 + cos(q) * 5 * fist, l.y1 + sin(q) * 5 * fist, 2, l.x1 + cos(q) * 13 * fist, l.y1 + sin(q) * 13 * fist, .5), f('#CDEFF6')]]); }
    if (!rx) bolt(l.x0, l.y0, l.mx, l.my, far); else { const q = lerp(l.mx, l.x1, .72), w = lerp(l.my, l.y1, .72); flat(box(q, w, 2, 5, l.a, 0), f('#F4EFE4')); }
  };
  const bolt = (x0, y0, x1, y1, far) => { const n = 4; let px = x0, py = y0; for (let i = 1; i <= n; i++) { const t = i / n, s = i === n ? 0 : (i & 1 ? 2.6 : -2.6) * (o.fr ? -1 : 1), d = hypot(x1 - x0, y1 - y0) || 1, x = lerp(x0, x1, t) - (y1 - y0) / d * s, y = lerp(y0, y1, t) + (x1 - x0) / d * s; flat(cap(px, py, .75, x, y, .75), far ? '#3C9FB0' : i & 1 ? '#EAFFFF' : '#5CF2F2'); px = x; py = y; } };
  const leg = (l, far) => { const f = far ? dim : c => c; paint([[cap(l.x0, l.y0, 8.5, l.mx, l.my, 6.4), f(rx ? skin : ch.id && skin)], [cap(l.mx, l.my, 6.4, l.x1, l.y1 - 1, 4.6), f(rx ? boot : skin)], [box(l.x1 + 3, l.y1, 8, 3.4, l.y1 > -4 ? 0 : clamp(l.a - PI / 2, -1.4, .5), 2), f(rx ? boot : '#CDEFF6')]]); if (rx) { flat(cap(l.mx, l.my, 1, l.x1, l.y1 - 2, 1), f('#C0338A')); } else bolt(l.x0, l.y0 + 3, l.mx, l.my, far); };
  arm(ba, true); leg(k.bl, true);
  const front = p.ff[1] != null && p.ff[0] > .9; if (!front) leg(k.fl);
  const W = (u, v) => loc(u, v), hip = W(0, hh), chest = W(1, -hh + 11), bel = W(1, hh * .35);
  if (!rx) { for (const [u, v, l] of [[-8, -.7, 11], [-10, -.2, 10], [-9, .3, 8]]) { const s = W(u, hh * v), e = W(u - l, hh * v - 5); paint([[cap(s[0], s[1], 3.4, e[0], e[1], .4), '#CDEFF6']]); } }
  paint([[cap(hip[0], hip[1], 9, bel[0], bel[1], 9.5), skin], [cap(bel[0], bel[1], 9.5, chest[0], chest[1], rx ? 14 : 12.5), skin]]);
  if (rx) { for (const [u, v, r] of [[-4, -hh + 13, 6.5], [7, -hh + 13, 6]]) { const q = W(u, v); paint([[ell(q[0], q[1], r, r * .8, a), skin, .12]], mixHex(skin, '#2c1040', .4), .7); } for (const v of [.15, .5]) { const q = W(3, hh * v); flat(box(q[0], q[1], 6, .6, a, 0), mixHex(skin, '#2c1040', .4)); } }
  { const q = W(0, hh - 1); paint([[box(q[0], q[1], 10.5, 6, a * .5, 3), tr]]); if (rx) { const b = W(1, hh - 6); paint([[box(b[0], b[1], 11, 2.6, a, 1), '#2A2230']]); const m = W(5, hh - 6); paint([[ell(m[0], m[1], 5.5, 4.6), '#F2C23A']]); } }
  if (!rx) { const s = W(2, -hh + 4), m = W(-3, hh * .1), e = W(4, hh * .8); bolt(s[0], s[1], m[0], m[1]); bolt(m[0], m[1], e[0], e[1]); }
  // head
  const hd = W(rx ? 3 : 7, -hh - (rx ? 8 : 6)), face = p.face, ha = a * .4;
  if (rx) {
    const kn = [hd[0] - 9, hd[1]], fl = o.fr ? 3 : 0; paint([[poly([[kn[0] + 2, kn[1] - 2], [kn[0] - 9, kn[1] - 5 + fl], [kn[0] - 7, kn[1] + 1], [kn[0] - 11, kn[1] + 7 - fl], [kn[0] + 2, kn[1] + 3]]), '#C0338A']]);
    paint([[ell(hd[0], hd[1], 10.5, 12, ha), mask]]); const H = (u, v) => [hd[0] + u * cos(ha) - v * sin(ha), hd[1] + u * sin(ha) + v * cos(ha)];
    paint([[poly([H(1, -13), H(7, -11), H(5, -4), H(3, -6)]), '#C0338A']], INK, .7);
    for (const s of [-1, 1]) { const e = H(4 + s * 4.6, -1); paint([[ell(e[0], e[1], 3.6, face === 'shut' ? 1.4 : 3, ha + s * .35), '#ffffff', .4]], '#C0338A', 1.6); if (face === 'ko' || face === 'dizzy' || face === 'hurt') { flat(box(e[0], e[1], 3, .7, .78, 0), INK); flat(box(e[0], e[1], 3, .7, -.78, 0), INK); } else if (face !== 'shut') flat(box(e[0] + 1, e[1], 1.1, 1.4, 0, 0), INK); }
    const m = H(5, 6); paint([[ell(m[0], m[1], 4.2, face === 'yell' || face === 'hurt' ? 3.4 : 1.8), face === 'yell' ? '#7A1420' : '#F2D7B8']], '#C0338A', 1.5); if (face !== 'yell') flat(box(m[0], m[1], 3, .6, 0, 0), INK);
    R.flush(); label3('.*', W(-4, -hh + 14), '#6B2A5A'); label3('(.+)', W(4, hh * .28), '#6B2A5A'); label3('/', H(-6, -4), '#1F5A28'); label3('?', [lerp(k.fl.x0, k.fl.mx, .55), lerp(k.fl.y0, k.fl.my, .55)], '#6B2A5A');
  } else { // a CRT for a head. It has not been well.
    paint([[box(hd[0] - 7, hd[1], 6, 7, ha, 3), '#A9A48E']]); paint([[box(hd[0] + 2, hd[1], 12.5, 10.5, ha, 2.5, 4), '#D8D2B8']]); paint([[box(hd[0] + 4, hd[1] - .8, 8.6, 6.8, ha, 2), face === 'ko' ? '#20242c' : '#2446D8', .1]], INK, .8);
    for (const u of [-3, 2]) { const s = W(u, -hh - 15), e = W(u - 5 + (o.fr ? 2 : 0), -hh - 25); paint([[cap(s[0], s[1], 1.6, e[0], e[1], .8), '#E0405A']]); }
    const E = (u, v, w, h, c = '#EAFFFF', r = 0) => flat(box(hd[0] + 4 + u * cos(ha) - v * sin(ha), hd[1] - .8 + u * sin(ha) + v * cos(ha), w, h, ha + r, 0), c);
    if (face === 'ko') { E(0, 0, 5, .6, '#8CFFB0'); } else if (face === 'hurt' || face === 'dizzy') { for (const s of [-1, 1]) { E(s * 3.8, -1.6, 2.4, .7, '#fff', .78); E(s * 3.8, -1.6, 2.4, .7, '#fff', -.78); } E(0, 3.4, 3, .8); }
    else { for (const s of [-1, 1]) { E(s * 3.8, -1.4, 1.3, face === 'shut' ? .6 : 2); E(s * 3.6, -4.4, 2.2, .7, '#fff', s * -.4); } if (face === 'yell' || face === 'happy') { E(0, 3.6, 4.4, 1.7); E(0, 3.6, .5, 1.7, '#2446D8'); E(-2.5, 3.6, .4, 1.7, '#2446D8'); E(2.5, 3.6, .4, 1.7, '#2446D8'); } else E(0, 3.8, 3.6, .7); }
    E(6, 8.2, 1, .6, '#5CF25C');
  }
  if (front) leg(k.fl); arm(fa); if (rx) { R.flush(); label3('[$]', [lerp(fa.x0, fa.mx, .5), lerp(fa.y0, fa.my, .5) + 1], '#6B2A5A'); }
}

/* a cached frame. key fully describes the picture; S=1 in the ring, about 2 for portraits */
const frames = new Map(); let made = 0; const FW = 176, FH = 140, OX = 88, OY = 122;
function frame(ch, name, p, o = {}) {
  const S = o.S || 1, key = ch.id + '|' + name + '|' + (o.alt ? 1 : 0) + (o.fist ? 1 : 0) + (o.fr ? 1 : 0) + S; let im = frames.get(key); if (im) return im;
  if (o.try && made > 0) return null; made++; const k = skel(ch, p); R.begin(Math.round(FW * S), Math.round(FH * S), OX * S, OY * S, S, p.rot, 0, -ch.h * .5); R.oy += p.drop * ch.drop * S;
  (ch.type === 'box' ? drawBox : drawMan)(ch, k, p, o); im = R.end();
  if (ch.id === 'segfault' && o.fr) { const [c, g] = G.canvas(im.width, im.height); g.drawImage(im, 0, 0); for (let i = 0; i < 4; i++) { const y = (40 + (i * 37 + name.length * 13) % 70) * S, h = (2 + i % 3) * S, dx = (i & 1 ? 4 : -4) * S; g.clearRect(0, y, im.width, h); g.drawImage(im, 0, y, im.width, h, dx, y, im.width, h); } im = c; }
  if (frames.size > 700) frames.clear(); frames.set(key, im); return im;
}
const whites = new WeakMap(); const flash = (im, c = '#fff') => { let m = whites.get(im); if (!m) whites.set(im, m = {}); return m[c] || (m[c] = G.tint(im, c)); };
const portraits = {};
function portrait(id, w, h, face, S = 1.5, flip = false, dx = 0, dy = 0) {
  const k = [id, w, h, face, S, flip].join(); if (portraits[k]) return portraits[k]; const ch = CH[id], [c, g] = G.canvas(w, h), im = frame(ch, 'port' + face, { ...P.port, face }, { S });
  const bg = { clawd: ['#7a2f1e', '#b4553a', '#e39a5c'], opus: ['#2a1650', '#553090', '#9a6bd0'], sonnet: ['#123c6e', '#1f69a8', '#5fc0de'], haiku: ['#0f2a2c', '#1f5a50', '#6fb27a'], regex: ['#4a1040', '#94306c', '#e07a8c'], segfault: ['#0a1230', '#14306a', '#2f7fae'], bridge: ['#30465e', '#7f96a8', '#d8b8a0'] }[id];
  G.bands(g, 0, 0, w, h, bg); const cy = ch.type === 'box' ? ch.leg + ch.bh * .62 : ch.h - (id === 'segfault' ? 8 : 12), cx = id === 'segfault' ? 27 : ch.type === 'box' ? 4 : 5;
  G.blit(g, im, w / 2 + (flip ? cx * S : -cx * S) + dx, h / 2 + cy * S + dy, { flip, ax: .5, ay: OY / FH }); return portraits[k] = c;
}

/* ================================================================ STAGES
   far (slow layer), mid (0.6 speed), crowd, and a perspective floor that shears line by line as the camera pans. */
const FT = 166, FW2 = 560; // floor top row, floor texture width
const rowF = r => .6 + .4 * r / (FL - FT);
function floorTex(base, paintFn) { const [c, g] = G.canvas(FW2, 224 - FT); G.bands(g, 0, 0, FW2, 224 - FT, base); paintFn(g, (X, col, t = 1) => { for (let r = 0; r < 224 - FT; r++) rect(g, FW2 / 2 + X * rowF(r) - t * rowF(r) / 2, r, max(1, t * rowF(r)), 1, col); }); return c; }
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const FARW = 306, MIDW = 356;
const lantern = (g, x, y, c = '#E8402C') => { rect(g, x, y - 28, 1, 28, '#1c1018'); G.disc(g, x, y + 7, 8, '#3a1010'); G.disc(g, x, y + 7, 7, c); rect(g, x - 3, y + 1, 2, 12, G.shade(c, .35)); rect(g, x + 4, y + 2, 2, 11, G.shade(c, -.3)); rect(g, x - 4, y - 1, 9, 2, '#2a1a12'); rect(g, x - 4, y + 14, 9, 2, '#2a1a12'); G.spark(g, x, y + 7, 4, '#FFE9B0'); };
const rack = (g, x, y, w, h) => { rect(g, x, y, w, h, '#120f1c'); rect(g, x + 1, y + 1, w - 2, h - 2, '#3a3a4e'); rect(g, x + 1, y + 1, 2, h - 2, '#5c5c74'); for (let j = y + 4; j < y + h - 5; j += 8) { rect(g, x + 4, j, w - 8, 6, '#1c1b2a'); rect(g, x + 4, j, w - 8, 1, '#4a4a62'); rect(g, x + 6, j + 3, w - 20, 1, '#33334a'); } };
const STAGE = {};
function stage(name) {
  if (STAGE[name]) return STAGE[name];
  const [far, f] = G.canvas(FARW, FT + 2), [mid, m] = G.canvas(MIDW, FT + 4), rnd = seeded(name.length * 971 + 7); let floorC, night = name === 'dojoN';
  if (name === 'dojo' || night) {
    G.bands(f, 0, 0, FARW, 150, night ? ['#0b0d2a', '#141a42', '#22285c', '#343a78', '#4d4c8e', '#6e62a0'] : ['#5a2a6a', '#9a3a66', '#d2544e', '#ec7f48', '#f6ad55', '#fbd685']);
    if (night) { for (let i = 0; i < 60; i++) rect(f, rnd() * FARW, rnd() * 80, 1, 1, rnd() > .6 ? '#fff' : '#8f96d8'); G.disc(f, 216, 44, 22, '#e9e4c8'); G.disc(f, 224, 38, 20, '#1a2050'); }
    else { G.disc(f, 150, 82, 40, '#ffe9a8'); G.disc(f, 150, 82, 37, '#fff6d0'); for (let i = 0; i < 6; i++) rect(f, 100, 84 + i * 7, 100, 1 + i * .6, '#f6ad55'); }
    const mt = night ? ['#2a2b5e', '#c8cdf0', '#1f204a'] : ['#7a4a86', '#fdf1e6', '#5f3a72']; for (let x = 0; x < FARW; x++) { const d = abs(x - 70), y = 58 + d * .62 + (d > 14 ? 0 : -d * .3 + 4) + sin(x * .7) * 1.5; rect(f, x, y, 1, 160 - y, mt[x > 70 ? 2 : 0]); if (y < 88 + sin(x * .9) * 5) rect(f, x, y, 1, 88 + sin(x * .9) * 5 - y, mt[1]); }
    for (let x = 0; x < FARW; x++) { const y = 128 + sin(x * .05) * 7 + sin(x * .17) * 3; rect(f, x, y, 1, 60, night ? '#171a3c' : '#4a2c5a'); }
    // a pagoda whose floors are server racks
    for (let i = 0; i < 4; i++) { const w = 26 + i * 9, y = 66 + i * 18; rect(f, 250 - w / 2, y + 6, w, 13, '#221730'); for (let k = 0; k < w - 6; k += 4) rect(f, 253 - w / 2 + k, y + 10, 2, 1, (k + i) % 3 ? '#5CF25C' : '#FFCB4D'); for (let k = 0; k < 6; k++) rect(f, 250 - w / 2 - 8 + k * 1.6, y + 5 - k, w + 16 - k * 3.2, 1, k > 3 ? '#8c2f3a' : '#5a1c30'); }
    rect(f, 249, 50, 2, 14, '#5a1c30');
    // veranda
    const w1 = night ? '#3a2436' : '#7a3c28', w2 = night ? '#53344a' : '#a85a36', w3 = night ? '#24162a' : '#4a2018';
    rect(m, 0, 0, MIDW, 15, w3); rect(m, 0, 2, MIDW, 9, w1); rect(m, 0, 2, MIDW, 2, w2); for (let x = 10; x < MIDW; x += 22) { rect(m, x, 11, 8, 6, w3); rect(m, x + 1, 11, 6, 4, w2); }
    for (const x of [14, 116, 230, 332]) { rect(m, x - 1, 12, 13, 156, w3); rect(m, x, 12, 11, 156, w1); rect(m, x + 1, 12, 3, 156, w2); for (let y = 20; y < 160; y += 23) rect(m, x + 6, y, 1, 9, w3); }
    for (const x of [42, 88, 262, 306]) lantern(m, x, 44); rack(m, 30, 84, 32, 84); rack(m, 64, 96, 30, 72); rack(m, 252, 84, 32, 84); rack(m, 290, 96, 30, 72);
    // hanging scroll, vertical, as is proper
    rect(m, 194, 14, 1, 10, '#1c1018'); rect(m, 220, 14, 1, 10, '#1c1018'); rect(m, 188, 23, 39, 5, '#2a1a12'); rect(m, 192, 28, 31, 78, '#c9b48a'); rect(m, 193, 28, 29, 78, '#f6ecd2'); rect(m, 197, 32, 21, 70, '#fffaf0'); rect(m, 188, 104, 39, 5, '#2a1a12'); [...'HELPFUL'].forEach((c, i) => text(m, c, 205, 34 + i * 9, { color: '#2a1018' })); G.spark(m, 212, 98, 5, '#C8353A');
    rect(m, 0, 160, MIDW, 8, w3); rect(m, 0, 158, MIDW, 3, w2);
    floorC = floorTex(night ? ['#2a2238', '#3a2e4a', '#4a3a58'] : ['#8a5030', '#a86a3c', '#c08048'], (g, ray) => { for (let X = -460; X <= 460; X += 34) ray(X, night ? '#1c1628' : '#6a3820', 2); for (const y of [10, 25, 46]) rect(g, 0, y, FW2, 1, night ? '#1c1628' : '#6a3820'); for (let i = 0; i < 160; i++) rect(g, rnd() * FW2, rnd() * 58, 6 + rnd() * 12, 1, night ? '#54446a' : '#cf9258'); });
  } else if (name === 'docks') {
    G.bands(f, 0, 0, FARW, 118, ['#2f7fd0', '#4a9ae0', '#6fb6ec', '#98d0f4', '#c4e6f8']); for (const [x, y, s] of [[30, 26, 1.1], [150, 16, .8], [240, 40, 1.2], [96, 52, .7]]) for (const [a, b, r] of [[-14, 3, 7], [-4, -2, 10], [8, 1, 9], [18, 4, 6]]) { G.disc(f, x + a * s, y + b * s + 2, r * s, '#a8cce8'); G.disc(f, x + a * s, y + b * s, r * s, '#ffffff'); }
    for (let x = 0; x < FARW; x++) rect(f, x, 104 + sin(x * .04) * 5 + sin(x * .11) * 3, 1, 20, '#5f8fae');
    for (const x of [58, 116]) { rect(f, x, 62, 3, 56, '#c0503a'); rect(f, x + 7, 62, 3, 56, '#c0503a'); for (let y = 66; y < 100; y += 10) rect(f, x, y, 10, 2, '#c0503a'); } rect(f, 0, 98, 178, 2, '#a84430'); for (let x = 0; x < 178; x++) { const u = ((x - 5 + 58 + 1) % 58) / 58, y = 63 + 34 * (1 - pow4(u)); if (y < 98) rect(f, x, y, 1, 1, '#c0503a'); } // a certain bridge
    rect(f, 0, 116, FARW, 52, '#1f6fa0'); for (let y = 118; y < 168; y += 4) for (let i = 0; i < 26; i++) rect(f, rnd() * FARW, y, 4 + (y - 116) / 4, 1, rnd() > .5 ? '#3f93bf' : '#185a88');
    // the container ship
    const box2 = (x, y, w, h, c, s) => { rect(m, x, y, w, h, '#1c1424'); rect(m, x + 1, y + 1, w - 2, h - 2, c); for (let k = x + 3; k < x + w - 2; k += 4) rect(m, k, y + 2, 1, h - 4, G.shade(c, -.25)); rect(m, x + 1, y + 1, w - 2, 1, G.shade(c, .4)); if (s) { rect(m, x + 4, y + h / 2 - 4, s.length * 4 + 3, 8, c); text(m, s, x + 6, y + h / 2 - 2, { small: true }); } };
    const sc = ['#D8553A', '#3E8E6A', '#3D63B8', '#E0A030', '#8A4A9A', '#2E98A8'], nm = ['LATEST', 'NODE', 'V0.0.1', 'ALPINE', 'YAML', 'CACHE', 'LEFTPAD', 'TMP', 'PROD?', 'DO NOT']; let n = 0;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5 - (j === 3 ? 3 : j === 2 ? 1 : 0); i++) box2(118 + i * 38 + (j === 3 ? 19 : 0), 108 - j * 18, 37, 18, sc[(i * 2 + j * 3) % 6], nm[n++ % nm.length]);
    rect(m, 84, 62, 26, 64, '#1c1424'); rect(m, 85, 63, 24, 63, '#eef0ee'); rect(m, 82, 74, 30, 9, '#1c1424'); rect(m, 84, 76, 26, 5, '#5fc0de'); rect(m, 92, 48, 8, 15, '#c8412b'); rect(m, 92, 52, 8, 3, '#fff'); for (let y = 90; y < 120; y += 9) for (let x = 89; x < 106; x += 7) rect(m, x, y, 4, 4, '#37526e');
    for (let y = 0; y < 34; y++) { rect(m, 66 + y * .5, 125 + y, 282 - y, 1, y < 3 ? '#e8d8c0' : y < 22 ? '#262a40' : '#a8342c'); } text(m, 'S.S. DEPENDENCY', 160, 134, { color: '#e8d8c0' });
    rect(m, 14, 30, 8, 138, '#1c1424'); rect(m, 15, 30, 6, 138, '#e0a030'); for (let y = 36; y < 160; y += 12) G.line(m, 15, y, 20, y + 10, '#a86c18'); rect(m, 0, 28, 92, 7, '#1c1424'); rect(m, 0, 29, 91, 5, '#e0a030'); rect(m, 78, 34, 1, 32, '#1c1424'); rect(m, 74, 66, 9, 5, '#58586a');
    rect(m, 0, 160, MIDW, 8, '#4a3a34'); rect(m, 0, 159, MIDW, 2, '#8a7360');
    floorC = floorTex(['#8a7866', '#9c8a74', '#ac9a82'], (g, ray) => { for (let X = -460; X <= 460; X += 26) ray(X, '#5e4e42', 2); for (let i = 0; i < 90; i++) { const y = rnd() * 58; rect(g, rnd() * FW2, y, 10 + rnd() * 16, 1, rnd() > .5 ? '#c2b094' : '#776656'); } for (let X = -440; X < 460; X += 52) for (const y of [6, 34]) rect(g, FW2 / 2 + (X + 4) * rowF(y), y, 2, 1, '#3a302c'); });
  } else if (name === 'opera') {
    G.bands(f, 0, 0, FARW, 168, ['#1e0a1c', '#2e0f26', '#40142e', '#541a34']); for (let j = 0; j < 3; j++) { const y = 26 + j * 38; for (const [x0, x1] of [[0, 92], [214, 306]]) { rect(f, x0, y, x1 - x0, 24, '#180818'); for (let x = x0 + 8; x < x1; x += 14) { const c = ['#5a3a6a', '#7a3a3a', '#3a5a6a'][floor(rnd() * 3)]; G.disc(f, x, y + 15, 4, c); rect(f, x - 5, y + 18, 11, 6, c); } rect(f, x0, y + 21, x1 - x0, 11, '#8a5a1c'); rect(f, x0, y + 21, x1 - x0, 2, '#f2c860'); for (let x = x0 + 4; x < x1; x += 11) { G.disc(f, x + 3, y + 27, 2, '#f2c860'); } } }
    for (let x = 92; x < 214; x++) { const s = sin(x * .55) * .5 + .5; rect(f, x, 14, 1, 154, mixHex('#6a0f1c', '#c4283a', s)); } // backdrop curtain
    for (let i = 0; i < 122; i++) { const y = 20 + 13 * abs(sin(i / 122 * PI * 4)); rect(f, 92 + i, 10, 1, y - 4, '#8a1626'); rect(f, 92 + i, y + 5, 1, 2, '#f2c860'); }
    text(f, 'OPUS No. 4.x', 153, 88, { align: 'center', color: '#ffd878', shadow: '#4a0a14' }); text(f, 'IN B FLAT(LINE)', 153, 102, { align: 'center', small: true, color: '#f0a0a0' });
    for (const x of [0, 318]) { for (let i = 0; i < 38; i++) rect(m, x + i, 0, 1, 168, mixHex('#5a0c1a', '#d8344a', (sin(i * .62) * .5 + .5) * (i < 30 ? 1 : .5))); rect(m, x, 92, 38, 4, '#f2c860'); rect(m, x, 96, 38, 2, '#8a5a1c'); } rect(m, 0, 0, MIDW, 12, '#8a5a1c'); rect(m, 0, 2, MIDW, 6, '#d8a040'); rect(m, 0, 2, MIDW, 2, '#ffe9a0'); for (let x = 6; x < MIDW; x += 16) { G.disc(m, x, 10, 4, '#8a5a1c'); G.disc(m, x, 9, 3, '#f2c860'); }
    // chandelier
    rect(m, 177, 10, 2, 40, '#8a5a1c'); for (const [y, w] of [[50, 20], [60, 34], [69, 24]]) { rect(m, 178 - w, y, w * 2, 3, '#d8a040'); for (let x = -w; x <= w; x += 8) { rect(m, 177 + x, y - 6, 2, 6, '#fff6d8'); rect(m, 177 + x, y - 8, 2, 2, '#ffb040'); G.disc(m, 178 + x, y + 5, 1, '#bfe8ff'); } }
    rect(m, 0, 156, MIDW, 12, '#3a1a14'); rect(m, 0, 155, MIDW, 3, '#d8a040');
    floorC = floorTex(['#5a2f22', '#70402a', '#884f32'], (g, ray) => { for (let r = 0; r < 58; r++) { const band = floor(Math.log(rowF(r)) * 9 + 20); for (let X = -480; X < 480; X += 40) if ((X / 40 + band) & 1) rect(g, FW2 / 2 + X * rowF(r), r, 40 * rowF(r), 1, r < 20 ? '#8a5638' : r < 40 ? '#a06a44' : '#b87c50'); } });
  } else if (name === 'kernel') {
    G.bands(f, 0, 0, FARW, 168, ['#050514', '#0a0a2a', '#141248', '#2a1a68', '#4a2288']); for (let i = 0; i < 40; i++) { const x = rnd() * FARW; let y = rnd() * 60; for (let k = 0; k < 7; k++, y += 7) text(f, String(floor(rnd() * 2)), x, y, { small: true, color: k > 5 ? '#4ad0b0' : '#1f4a6a' }); }
    for (let i = 0; i < 9; i++) { const x = i * 38 - 8, h = 34 + rnd() * 52; rect(f, x, 140 - h, 26, h + 30, '#0c0c26'); rect(f, x, 140 - h, 26, 1, '#5cf2f2'); rect(f, x, 140 - h, 1, h, '#2a5a8a'); for (let y = 146 - h; y < 140; y += 6) for (let k = 4; k < 22; k += 5) if (rnd() > .5) rect(f, x + k, y, 2, 2, rnd() > .8 ? '#ff4a8a' : '#3aa0c0'); }
    rect(m, 92, 24, 172, 100, '#0a0a18'); rect(m, 94, 26, 168, 96, '#5a5a70'); rect(m, 94, 26, 168, 2, '#a0a0b8'); rect(m, 98, 30, 160, 88, '#0a1aa8'); rect(m, 142, 38, 72, 9, '#c8ccd8'); text(m, 'WINDOWLESS', 178, 39, { align: 'center', color: '#0a1aa8' });
    text(m, 'A FATAL EXCEPTION 0E HAS\nOCCURRED AT 0028:C0DE4BAD.\nTHE CURRENT FIGHT WILL BE\nTERMINATED.\n\n*  PRESS ANY KEY TO LOSE\n*  PUNCH IT TO FIX IT', 106, 54, { small: true, lh: 8 });
    rect(m, 166, 122, 24, 46, '#1a1a2c'); rect(m, 168, 122, 6, 46, '#34344e'); for (const [x, s] of [[22, 'NULL'], [290, 'VOID'], [328, 'NaN']]) { rect(m, x, 128, 28, 40, '#0a0a18'); rect(m, x + 1, 127, 26, 41, '#5c5f80'); rect(m, x + 4, 124, 20, 4, '#5c5f80'); rect(m, x + 1, 128, 3, 40, '#8488b0'); text(m, 'RIP', x + 15, 134, { small: true, align: 'center', color: '#1a1a30' }); text(m, s, x + 15, 143, { small: true, align: 'center', color: '#1a1a30' }); }
    for (const x of [60, 72, 270, 282]) { let y = 0; let X = x; while (y < 160) { const s = floor(rnd() * 3) - 1; rect(m, X, y, 3, 14, '#141428'); rect(m, X, y, 1, 14, '#3a3a60'); X += s * 3; y += 14; } }
    rect(m, 0, 160, MIDW, 8, '#101028'); rect(m, 0, 159, MIDW, 1, '#5cf2f2');
    floorC = floorTex(['#0c2a2a', '#0f3a34', '#134a3e'], (g, ray) => { for (let X = -456; X <= 460; X += 38) ray(X, '#1f8a6a', 2); for (const y of [7, 17, 31, 49]) rect(g, 0, y, FW2, y > 25 ? 2 : 1, '#1f8a6a'); for (let i = 0; i < 46; i++) { const y = rnd() * 54, x = rnd() * FW2; rect(g, x, y, 10, 3, '#0a1a1c'); for (let k = 0; k < 10; k += 3) rect(g, x + k, y + 3, 1, 1, '#d8c060'); } });
  } else { // the bridge, in fog
    G.bands(f, 0, 0, FARW, 168, ['#7fa0b8', '#a4b8c0', '#c8c8bc', '#e4d2b4', '#f0dcc0']); for (let x = 0; x < FARW; x++) rect(f, x, 118 + sin(x * .035) * 12 + sin(x * .1) * 3, 1, 60, '#8ca0a4');
    for (let i = 0; i < 26; i++) G.disc(f, rnd() * FARW, 138 + rnd() * 24, 10 + rnd() * 14, rnd() > .5 ? '#dcdcd4' : '#eceae0');
    const red = '#C8412B', dk = '#7E2418', lt = '#EE7A50'; for (const x of [96, 230]) { for (const d of [0, 24]) { rect(m, x + d - 1, 0, 11, 168, INK); rect(m, x + d, 0, 9, 168, red); rect(m, x + d, 0, 3, 168, lt); rect(m, x + d + 7, 0, 2, 168, dk); } for (const y of [10, 48, 86, 124]) { rect(m, x + 8, y, 17, 12, INK); rect(m, x + 9, y + 1, 15, 10, red); rect(m, x + 9, y + 1, 15, 2, lt); for (let k = 12; k < 24; k += 4) rect(m, x + k, y + 4, 1, 7, dk); } }
    for (let x = 0; x < MIDW; x++) {  const c = abs(x - 178) < 66 ? 20 + 110 * (1 - pow4((x - 112) / 132)) : 4 + abs(abs(x - 178) - 66) * .9; if (c < 148) { rect(m, x, c, 1, 3, red); rect(m, x, c, 1, 1, lt); if (x % 12 === 0) rect(m, x, c, 1, 150 - c, dk); } }
    rect(m, 0, 148, MIDW, 20, dk); rect(m, 0, 148, MIDW, 3, lt); for (let x = 0; x < MIDW; x += 6) rect(m, x, 151, 2, 12, red); rect(m, 0, 162, MIDW, 3, red);
    floorC = floorTex(['#5c5c66', '#6a6a74', '#787882'], (g, ray) => { for (const X of [-300, -100, 100, 300]) ray(X, '#e8c050', 4); for (let i = 0; i < 240; i++) rect(g, rnd() * FW2, rnd() * 58, 2, 1, rnd() > .5 ? '#85858f' : '#53535d'); rect(g, 0, 0, FW2, 2, '#3a3a44'); });
  }
  const crowd = { dojo: [30, 62, 92, 128, 204, 240, 272, 306, 334], docks: [12, 38, 96, 132, 170, 208, 246, 292, 330], opera: [62, 92, 122, 152, 182, 212, 242, 272, 300], kernel: [14, 44, 84, 126, 214, 250, 300, 338], bridge: [26, 58, 150, 184, 300, 334] }[night ? 'dojo' : name].map((x, i) => ({ x, i, d: floor(rnd() * 40), hat: ['', 'band', 'cap', 'phones', 'party', 'crown', '', 'helmet'][floor(rnd() * 8)], c: name === 'kernel' ? ['#4a9a5a', '#7a5ac0', '#3a90a0'][i % 3] : [C.clay, '#C86A48', '#4C8FE8', '#8D62C8', '#E08A5E', '#5AA870'][floor(rnd() * 6)], s: rnd() > .8 ? 1 : 2, sign: { 1: 'GG', 4: 'LGTM', 7: 'HI MUM' }[i] }));
  return STAGE[name] = { far, mid, floor: floorC, crowd, name };
}
const pow4 = u => pow(abs(u * 2 - 1), 2.2), pow = Math.pow;
let fogI = null; const fogC = () => { if (fogI) return fogI; const [c, g] = G.canvas(180, 46), r = seeded(5); for (let i = 0; i < 40; i++) { const x = 90 + (r() - .5) * 130, w = 12 + r() * 30, y = 23 + (r() - .5) * 22 * (1 - abs(x - 90) / 90); for (let k = -5; k <= 5; k++) { const q = w * sqrt(1 - k * k / 36); rect(g, x - q, y + k, q * 2, 1, '#f4f0e6'); } } return fogI = c; };
function drawStage(g, st, cam, t, hype) {
  g.drawImage(st.far, Math.round(-cam * .3), 0); const mx = Math.round(-cam * .6), n = st.name;
  if (n === 'docks') { for (let i = 0; i < 14; i++) rect(g, (i * 53 + (t >> 2)) % 290 - 20, 122 + (i * 13) % 34, 9, 1, '#9fdcf0'); const w = t % 900; if (w < 300) { const wx = 20 - cam * .4 + w * .1, wy = 142 - sin(w / 300 * PI) * 8; G.disc(g, wx, wy + 6, 11, '#2b5f9a'); G.disc(g, wx, wy + 4, 10, '#4C8FE8'); rect(g, wx + 5, wy, 2, 2, '#fff'); for (let i = 0; i < 3; i++) rect(g, wx - 7 + i * 5, wy - 11, 4, 4, ['#D8553A', '#E0A030', '#3E8E6A'][i]); if (w % 90 < 40) for (let i = 0; i < 5; i++) rect(g, wx + 1 + (i - 2) * 2, wy - 14 - abs(2 - i) * -2 - (w % 90) / 6, 1, 3, '#e8fbff'); rect(g, wx - 14, 148, 30, 12, '#1f6fa0'); } }
  if (n === 'kernel' && t % 260 < 8 && t % 3) { let x = 60 + (t / 260 | 0) * 71 % 180, y = 0; while (y < 110) { const nx = x + (sin(y * 7.3 + t) * 12), ny = y + 14; G.line(g, x, y, nx, ny, '#eaffff', 2); x = nx; y = ny; } }
  g.drawImage(st.mid, mx, 0);
  if (n[0] === 'd' && n !== 'docks') for (const [x, y, k] of [[34, 91, 10], [68, 103, 8], [256, 91, 10], [294, 103, 8]]) for (let j = 0; j < k - 1; j++) { const q = (t >> 4) * 7 + j * 5 + x; rect(g, mx + x + 18, y + j * 8, 2, 2, q % 5 ? '#4aF07a' : '#1a3a2a'); rect(g, mx + x + 21, y + j * 8, 1, 2, q % 7 > 3 ? '#FFCB4D' : '#3a2a1a'); }
  if (n === 'opera' && t % 40 < 20) for (const [y, w] of [[50, 20], [60, 34], [69, 24]]) for (let x = -w; x <= w; x += 16) rect(g, mx + 176 + x, y - 10, 4, 1, '#ffe9a0');
  if (n === 'kernel' && t % 50 < 25) rect(g, mx + 106, 112, 4, 1, '#fff');
  for (const c of st.crowd) { // the crowd goes mild
    const x = Math.round(c.x - cam * .7 + 4), y = 166, up = hype ? ((t + c.d) >> 3 & 1) : ((t + c.d) % 60 < 10 ? 1 : 0); if (x < -20 || x > 276) continue;
    if (n === 'kernel') { G.disc(g, x, y - 7 - up * 2, 9, '#0a0a18'); G.disc(g, x, y - 8 - up * 2, 8, c.c); rect(g, x - 5, y - 11 - up * 2, 3, 3, '#fff'); rect(g, x + 3, y - 11 - up * 2, 3, 3, '#fff'); rect(g, x - 4, y - 10 - up * 2, 1, 2, '#000'); rect(g, x + 4, y - 10 - up * 2, 1, 2, '#000'); G.line(g, x - 4, y - 16 - up * 2, x - 8, y - 22 + up, '#0a0a18'); G.line(g, x + 4, y - 16 - up * 2, x + 8, y - 22 + up, '#0a0a18'); continue; }
    if (c.sign && hype) { rect(g, x - 1, y - 38, 2, 20, '#6a4a2a'); const w = c.sign.length * 4 + 7; rect(g, x - w / 2, y - 48 + up, w, 11, INK); rect(g, x - w / 2 + 1, y - 47 + up, w - 2, 9, '#fff8e8'); text(g, c.sign, x + .5, y - 45 + up, { small: true, align: 'center', color: '#a02030' }); }
    G.clawd(g, x, y - up * 2, { scale: c.s, color: c.c, pose: hype ? 'cheer' : up ? 'jump' : 'stand', frame: (t + c.d) >> 3, hat: n === 'opera' ? '' : c.hat, eyes: (t + c.d * 5) % 170 < 8 ? 'shut' : 'open' });
    if (n === 'opera' && c.s > 1) { rect(g, x - 5, y - 8 - up * 2, 4, 3, '#fff'); rect(g, x + 2, y - 8 - up * 2, 4, 3, '#fff'); rect(g, x - 1, y - 7 - up * 2, 3, 1, '#fff'); if (c.i % 3 === 0) { rect(g, x + 8, y - 16, 5, 11, '#8a4a1c'); G.line(g, x + 4, y - 9 + up * 3, x + 17, y - 14 + up * 3, '#f2e2b0'); } }
  }
  if (n === 'docks' || n === 'opera') rect(g, 0, 163, 256, 3, n === 'docks' ? '#5a463c' : '#d8a040');
  for (let r = 0; r < 224 - FT; r++) g.drawImage(st.floor, Math.round(FW2 / 2 - 128 + (cam - MAXCAM / 2) * rowF(r)), r, 256, 1, 0, FT + r, 256, 1);
  if (n === 'bridge') { g.globalAlpha = .45; for (let i = 0; i < 3; i++) g.drawImage(fogC(), (i * 170 + t * (.2 + i * .07)) % 510 - 180, 118 + i * 14); g.globalAlpha = 1; }
}

/* ================================================================ MUSIC (all original) */
const SEMI = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const tr = (n, k) => { const m = /^([A-G]#?)(\d)$/.exec(n), v = SEMI.indexOf(m[1]) + 12 * +m[2] + k; return SEMI[v % 12] + floor(v / 12); };
const tune = (bpm, lead, roots, o = {}) => ({ bpm, ch: [
  { wave: o.wave || 'pulse25', vol: o.lv || .13, vib: .006, notes: lead.join(' | ') },
  { wave: 'pulse12', vol: .06, pluck: 1, notes: roots.map(r => (o.arp || [24, 31, 36, 31, 24, 31, 36, 31]).map((k, i) => tr(r, k - 12) + (i ? '' : ':2')).join(' ')).join(' | ') },
  { wave: 'tri', vol: .26, notes: roots.map(r => (o.bass || [0, 0, 12, 0, 0, 7, 12, 7]).map((k, i) => tr(r, k) + (i ? '' : ':2')).join(' ')).join(' | ') },
  { wave: 'drums', vol: .17, notes: roots.map((r, i) => i % 4 === 3 ? (o.fill || 'k:2 h s h k:1 k s:2 s:1 s s:2') : (o.beat || 'k:2 h s h k:1 k h:2 s h')).join(' | ') }] });
const M = {
  title: tune(126, ['A4:2 D5 F5:4 E5:2 D5 E5:4', 'F5:3 G5:3 A5:2 D5:8', 'G4:2 C5 E5:4 D5:2 C5 D5:4', 'E5:4 D5:2 C5:2 A4:8', 'A#4:4 D5:4 F5:6 A#5:2', 'G5:4 F5:4 E5:4 C5:4', 'D5:2 D5 F5 A5 D6:4 C6:4', 'A5:4 C#6:4 D6:8'], ['D2', 'D2', 'C2', 'A1', 'A#1', 'C2', 'D2', 'A1'], { lv: .15 }),
  select: tune(118, ['A4:2 - C5 - D5 C5 A4 G4', 'A4:2 - E5 D5 - C5 D5:4', 'A4:2 - C5 - D5 C5 A4 G4', 'E5:2 D5 C5 A4 G4:4 -', 'C5:2 - A4 C5 - F5:4 E5:2', 'D5:2 - B4 D5 - G5:4 D5:2', 'E5:2 D5 C5 A4 C5:4 D5:4', 'E5:4 G#4:4 B4:8'], ['A1', 'A1', 'F1', 'G1', 'F1', 'G1', 'A1', 'E1'], { wave: 'square', lv: .105, beat: 'k:2 h s h k h s h' }),
  dojo: tune(138, ['A4:2 C5 D5 E5:4 G5:2 E5 D5', 'C5:2 D5 C5 A4:4 G4:2 A4:4', 'A4:2 C5 D5 E5:4 A5:2 G5 E5', 'D5:2 E5 G5:4 E5:8', 'A5:4 G5:2 A5 C6:4 A5:2 G5', 'E5:4 D5:2 E5 G5:8', 'F5:2 F5 E5 D5:4 E5:2 F5:4', 'E5:2 G#5 B5 E6:4 D6:2 B5 G#5', 'A5:6 C6:2 A5:4 F5:4', 'B5:6 D6:2 B5:4 G5:4', 'C6:3 B5:1 A5:2 G5 E5:8', 'A4:2 C5 E5 A5 G5:4 E5:4', 'F5:3 F5:1 A5:2 C6 A5:4 F5:4', 'G5:3 G5:1 B5:2 D6 B5:4 G5:4', 'A5:2 E5 C5 E5 A5 B5 C6 E6', 'D6:4 B5:4 G#5:4 E5:4'], ['A1', 'A1', 'A1', 'G1', 'F1', 'C2', 'D2', 'E1', 'F1', 'G1', 'C2', 'A1', 'F1', 'G1', 'A1', 'E1']),
  docks: tune(144, ['D5:3 D5:1 F#5:2 A5:4 F#5:2 G5:2 A5:2', 'C6:4 B5:2 A5 G5:4 E5', 'D5:3 D5:1 F#5:2 A5:4 D6:2 C6 A5', 'G5:2 A5 G5 E5 D5:8', 'B5:3 B5:1 B5:2 D6:4 B5:2 A5 G5', 'A5:3 A5:1 A5:2 C6:4 A5:2 G5 F#5', 'G5:2 F#5 E5 G5 B5:4 A5', 'C6:2 B5 A5 F#5 D5:8', 'F#5:6 D5:2 B4:4 D5:4', 'G5:6 D5:2 B4:4 D5:4', 'A5:6 F#5:2 D5:4 A5:4', 'E5:6 G5:2 A5:8', 'F#5:3 F#5:1 F#5:2 B5:4 A5:2 F#5 D5', 'G5:3 G5:1 B5:2 D6:4 B5:2 A5 G5', 'A5:2 B5 C#6 A5 E5:4 A5:4', 'A5:2 G5 E5 C#5 A4:8'], ['D2', 'C2', 'D2', 'G1', 'G1', 'A1', 'E1', 'A1', 'B1', 'G1', 'D2', 'A1', 'B1', 'G1', 'A1', 'A1'], { bass: [0, 12, 0, 12, 7, 12, 10, 12] }),
  opera: tune(132, ['C5:2 D#5 G5 C6 B5 G5 D5 B4', 'C5:2 D#5 G5 D#6 D6 C6 B5 G5', 'G#5:4 G5:2 F5 D#5:4 D5:2 C5', 'B4:2 D5 F5 G#5 G5:8', 'D#5:2 G5 A#5 D#6 D6 A#5 G5 F5', 'D#5:2 D5 C5 G5 G#5:4 F5', 'D5:1 D#5 F5 G5 G#5 G5 F5 D#5 D5:2 F5 B4 D5', 'C5:4 G5:2 D#5 C5:8', 'G5:4 A#5:4 D#6:6 D6:2', 'D6:4 A#5:4 F5:8', 'D#5:4 G5:4 C6:6 B5:2', 'B5:4 G5:4 D5:8', 'C6:2 G#5 D#5 G#5 C6 D#6 C6 G#5', 'G#5:2 F5 C5 F5 G#5 C6 G#5 F5', 'G5:1 G#5 G5 F5 D#5 D5 D#5 F5 G5:4 B5:4', 'D6:4 B5:2 G5 F5:4 D5:4'], ['C2', 'C2', 'F1', 'G1', 'D#2', 'G#1', 'G1', 'C2', 'D#2', 'A#1', 'C2', 'G1', 'G#1', 'F1', 'G1', 'G1'], { bass: [0, 7, 12, 7, 0, 7, 12, 7], beat: 'kt:4 h:2 h s:4 h:2 h' }),
  kernel: tune(152, ['E4:2 E4 F4 E4 G4 F4 E4 D4', 'E4:2 E4 A#4 A4 G4:4 F4', 'E5:2 E5 F5 E5 G5 F5 E5 D5', 'E5:6 F5:2 D5:4 C5', 'B5:3 A5:1 G5:2 F5 E5:8', 'C6:3 B5:1 A5:2 G5 F5:8', 'E5:1 F5 E5 D5 E5 G5 E5 D5 A#5:4 A5', 'G5:4 F5 E5:8', 'A4:4 C5:2 A4 E5:6 D5:2', 'B4:4 G4:2 E4 B4:6 A4:2', 'A4:4 C5:2 E5 A5:6 G5:2', 'F5:2 E5 D5 E5 B4:8', 'A5:3 G5:1 E5:2 C5 A4:4 C5:4', 'G5:3 F5:1 E5:2 D5 B4:4 E5:4', 'F5:4 A5 C6 A5', 'B5:2 C6 B5 A5 G5 F5 E5 D5'], ['E1', 'E1', 'F1', 'D1', 'E1', 'F1', 'A1', 'E1', 'A1', 'E1', 'A1', 'E1', 'A1', 'E1', 'F1', 'E1'], { wave: 'saw', lv: .125, bass: [12, 12, 13, 12, 12, 15, 13, 12] }),
  win: { bpm: 140, ch: [{ wave: 'pulse25', vol: .16, notes: 'C5:2 C5:1 C5 E5:2 G5 C6:4 B5:2 G5 | A5:2 B5 C6:12' }, { wave: 'pulse12', vol: .09, notes: 'E4:4 G4 E4 G4 | F4:4 E4:12' }, { wave: 'tri', vol: .26, notes: 'C3:4 E3 G3 E3 | F3:4 C3:12' }] },
  cont: { bpm: 96, ch: [{ wave: 'pulse25', vol: .15, notes: 'A4:4 G4 F4 E4 | F4:4 E4 D4:8 | A4:4 G4 F4 E4 | D4:4 E4 A3:8' }, { wave: 'tri', vol: .26, notes: 'A2:2 - A2 - F2 - F2 - | D2 - D2 - D2 - D2 - | A2 - A2 - F2 - F2 - | E2 - E2 - A2 - A2 -' }, { wave: 'drums', vol: .14, notes: 'k:4 h s h' }] },
  end: tune(104, ['E5:4 G5:4 C6:6 B5:2', 'A5:4 G5:4 E5:8', 'F5:4 A5:4 C6:6 A5:2', 'G5:4 F5:4 D5:8', 'E5:4 G5:4 C6:4 D6:4', 'E6:4 D6:2 C6 A5:8', 'F5:2 G5 A5 C6 B5:4 D6:4', 'C6:16'], ['C2', 'A1', 'F1', 'G1', 'C2', 'A1', 'F1', 'C2'], { bass: [0, 7, 12, 7, 0, 7, 12, 7], beat: 'k:2 h h h s h h h', fill: 'k:2 h h h s h s h' })
};

/* ================================================================ MOVES
   s startup, a active, r recovery (frames), d damage, hit/blk stun, push, lv level (m mid, l low, h overhead), j striking joint */
const MV = {
  lp: { s: 4, a: 3, r: 7, d: 4, hit: 15, blk: 10, push: 2.6, lv: 'm', j: 'fa', w: 'lpW', p: 'lp', e: 'idle0', st: 6 },
  hp: { s: 8, a: 4, r: 15, d: 11, hit: 21, blk: 15, push: 5, lv: 'm', j: 'fa', w: 'hpW', p: 'hp', e: 'hpR', st: 15, hv: 1 },
  lk: { s: 5, a: 4, r: 8, d: 5, hit: 15, blk: 10, push: 3, lv: 'm', j: 'fl', w: 'lkW', p: 'lk', e: 'lkW', st: 7 },
  hk: { s: 9, a: 5, r: 17, d: 13, hit: 22, blk: 16, push: 6, lv: 'm', j: 'fl', w: 'hkW', p: 'hk', e: 'hkR', st: 17, hv: 1 },
  clp: { s: 4, a: 3, r: 6, d: 4, hit: 14, blk: 10, push: 2.4, lv: 'm', j: 'fa', w: 'crouch', p: 'clp', e: 'crouch', st: 5, cr: 1 },
  sw: { s: 7, a: 4, r: 17, d: 9, hit: 20, blk: 14, push: 3, lv: 'l', j: 'fl', w: 'swW', p: 'sw', e: 'crouch', st: 9, cr: 1, kd: 1, hv: 1 },
  jp: { s: 4, a: 14, r: 60, d: 9, hit: 18, blk: 12, push: 3.4, lv: 'h', j: 'fa', w: 'jumpT', p: 'jp', e: 'jumpF', st: 11, air: 1, hv: 1 },
  jk: { s: 5, a: 16, r: 60, d: 10, hit: 19, blk: 13, push: 4, lv: 'h', j: 'fl', w: 'jumpT', p: 'jk', e: 'jumpF', st: 12, air: 1, hv: 1 },
  // specials
  up: { s: 4, a: 14, r: 16, d: 14, hit: 24, blk: 16, push: 4, lv: 'm', j: 'fa', w: 'up0', p: 'up1', e: 'jumpF', st: 18, kd: 1, sp: 1, hv: 1, chip: 2 },
  spin: { s: 7, a: 38, r: 9, d: 5, hit: 16, blk: 10, push: 2.4, lv: 'm', j: 'fl', w: 'hkW', p: 'spin', e: 'crouch', st: 6, sp: 1, multi: 10, n: 3, chip: 1 },
  lariat: { s: 9, a: 40, r: 12, d: 6, hit: 16, blk: 10, push: 3, lv: 'm', j: 'fa', w: 'hpW', p: 'lariat', e: 'hpR', st: 7, sp: 1, multi: 11, n: 3, chip: 1 },
  rush: { s: 11, a: 20, r: 14, d: 13, hit: 22, blk: 15, push: 6, lv: 'm', j: 'fa', w: 'hpW', p: 'rush', e: 'hpR', st: 14, sp: 1, kd: 1, hv: 1, chip: 2 },
  tele: { s: 24, a: 6, r: 12, d: 11, hit: 20, blk: 13, push: 5, lv: 'm', j: 'fl', w: 'crouch', p: 'hk', e: 'hkR', st: 14, sp: 1, kd: 1, hv: 1, chip: 2 },
  shock: { s: 7, a: 42, r: 9, d: 13, hit: 22, blk: 12, push: 5, lv: 'm', j: 'fa', w: 'shock0', p: 'shock', e: 'crouch', st: 16, sp: 1, kd: 1, hv: 1, chip: 2, zap: 1 },
  proj: { s: 13, a: 0, r: 24, d: 0, w: 'proj0', p: 'proj1', e: 'hpR', sp: 1 }
};
const box4 = (x0, y0, x1, y1) => ({ x0, y0, x1, y1 });
const hbCache = {};
function reach(ch, name) { // hit boxes come straight from the drawn limb, so what you see is what hits
  const k = ch.id + name; if (hbCache[k]) return hbCache[k]; const m = MV[name], s = skel(ch, P[m.p])[m.j], g = name === 'jk' || name === 'jp' ? 13 : 9;
  if (name === 'spin' || name === 'lariat' || name === 'shock') return hbCache[k] = box4(-s.x1 - 8, s.y1 - 16, s.x1 + 8, s.y1 + 22);
  if (name === 'up') return hbCache[k] = box4(0, s.y1 - 6, max(s.x1, 18) + 12, -6);
  return hbCache[k] = box4(4, s.y1 - g, s.x1 + 9, name === 'sw' ? 0 : max(s.y1 + g, m.air ? s.y1 + 16 : -ch.h * .35));
}
const logos = new Map();
function logo(str, sc, cols, out = INK, skew = 0) { // fat outlined lettering with a vertical gradient and a slant
  const k = [str, sc, cols, out, skew].join('|'); let c = logos.get(k); if (c) return c; const w = str.length * 6 * sc + 14 + 8 * sc * skew, h = 8 * sc + 14, [a, g] = G.canvas(w, h), [b, q] = G.canvas(w, h);
  text(g, str, 7, 6, { scale: sc }); g.globalCompositeOperation = 'source-atop'; for (let y = 0; y < h; y++) rect(g, 0, y, w, 1, y - 6 < sc * .8 ? mixHex(cols[0], '#ffffff', .6) : mixHex(cols[0], cols[1], clamp((y - 6) / (7 * sc), 0, 1)));
  for (let y = 0; y < h; y++) q.drawImage(a, 0, y, w, 1, Math.round((h - y) * skew), y, w, 1); const [o, d] = G.canvas(w, h), e = sc > 3 ? 2 : 1, sil = G.tint(b, out);
  d.drawImage(sil, e + 2, e + 2); for (let x = -e; x <= e; x++) for (let y = -e; y <= e; y++) d.drawImage(sil, x, y); d.drawImage(b, 0, 0); if (logos.size > 60) logos.clear(); logos.set(k, o); return o;
}
const TAGS = ['', 'TURBO', 'SUPER TURBO', 'HYPER TURBO EDITION', 'TURBO HYPER ALPHA PLUS', 'THE NEW CHALLENGERS: FINAL (V2) (REAL)'];

/* ================================================================ THE GAME */
function create(api) {
  const rnd = api.rand, pick = api.pick;
  let scene = 'title', t = 0, fadeT = 0, fadeTo = null, clock = 0;
  const cheats = { fist: false, turbo: 0, bridge: api.save.get('bridge', false), think: false };
  let temp = api.save.get('temp', 1), menu = 0, cur = 0, run = null, fight = null, bonus = null, quote = null, cont = null, vs = null, warm = [], isBest = false;
  const go = (name, fn) => { if (fadeTo) return; fadeTo = { name, fn }; fadeT = 1; };
  const enter = (name, fn) => { scene = name; t = 0; fadeTo = null; if (fn) fn(); const m = { title: M.title, select: M.select, vs: M.select, quote: null, cont: M.cont, ending: M.end, credits: M.end, over: null }; if (name in m) api.music(m[name]); };
  const prewarm = id => { for (const n in P) for (const fr of [0, 1]) warm.push([id, n, fr]); };

  /* ------------------------------------------------ fighters */
  function mkF(id, x, face, cpu, alt) {
    const ch = CH[id]; prewarm(id);
    return { ch, x, y: 0, vx: 0, vy: 0, face, cpu, alt, hp: 100, lag: 100, stun: 0, meter: 0, st: 'idle', t: 0, mv: null, mn: '', mt: 0, hitN: 0, inv: 0, kb: 0, stunT: 0, combo: 0, comboT: 0, comboShow: 0, wins: 0, hist: [], buf: { p: 0, k: 0, x: 0, y: 0 }, pn: 'idle0', pp: 'idle0', pk: 0, pl: 0, call: '', callT: 0, shake: 0, zap: 0, white: 0, ai: { t: 20, plan: 'wait', roll: 0, seen: null, sq: 0 }, cmd: {}, wc: 0, sx: 1, hide: 0, lostHp: 0 };
  }
  const pose = (f, n, len = 2) => { if (f.pn === n) return; f.pp = f.pn; f.pn = n; f.pk = 0; f.pl = len; };
  const neutral = f => f.y === 0 && (f.st === 'idle' || f.st === 'walk' || f.st === 'crouch');
  const setSt = (f, s) => { f.st = s; f.t = 0; };
  const hurt = f => { const w = f.ch.w / 2, low = f.st === 'crouch' || f.mv && f.mv.cr || f.st === 'blk' && f.low, h = f.ch.h * (low ? .68 : 1); return box4(f.x - w, f.y - h, f.x + w, f.y - (f.y < 0 ? f.ch.leg * .4 : 0)); };
  const overlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  const world = (f, r) => f.face > 0 ? box4(f.x + r.x0, f.y + r.y0, f.x + r.x1, f.y + r.y1) : box4(f.x - r.x1, f.y + r.y0, f.x - r.x0, f.y + r.y1);
  const spd = f => f.ch.quick;
  const say = (f, s) => { f.call = s; f.callT = 46; if (f === fight.F[0] && !fight.demo) api.say(s.replace(/[^\w' -]/g, ' ').toLowerCase(), { rate: 1.3, pitch: f.ch.id === 'opus' ? .1 : f.ch.id === 'haiku' ? 1.6 : .7 }); };

  function start(f, n) { // begin a move
    const m = MV[n]; f.mv = m; f.mn = n; f.mt = 0; f.hitN = 0; f.next = 0; f.conn = false; if (!m.air) { f.vx = 0; } if (f.y === 0) setSt(f, 'atk'); else f.t = 0;
    const q = spd(f); f.s = max(2, Math.round(m.s / q)); f.a = m.a; f.r = Math.round(m.r / q);
    if (m.sp) { const i = n === 'proj' ? 0 : n === 'up' ? 1 : 2; say(f, f.ch.shot[i]); if (n === 'up') f.inv = 9; api.sfx('whoosh'); if (i) f.meter = min(100, f.meter + 5); }
    else api.tone({ wave: 'noise', f: m.hv ? 1500 : 3000, f2: m.hv ? 5000 : 7000, d: m.hv ? .16 : .08, v: .13 });
    pose(f, m.w, 1);
  }
  function special(f, sp) { // 'proj' | 'up' | 'alt'
    if (sp === 'proj') { if (f.meter >= 100) { superMove(f); return true; } if (fight.shots.some(s => s.o === f)) return false; start(f, 'proj'); }
    else start(f, sp === 'up' ? 'up' : f.ch.alt); return true;
  }
  function superMove(f) { f.meter = 0; start(f, 'proj'); f.sup = true; f.call = 'ULTRATHINK!!'; f.callT = 80; fight.super = 44; fight.superF = f; api.sfx('powerup'); if (!fight.demo) api.say('Ultra think!', { pitch: .1 }); }

  /* player pad -> command. The last 30 frames of directions are kept so motions can be sloppy. */
  function playerCmd(f) {
    const h = api.held, L = h('left'), Rr = h('right'), fw = f.face > 0 ? Rr : L, bk = f.face > 0 ? L : Rr, c = { fwd: fw && !bk, back: bk && !fw, up: h('up'), down: h('down') };
    f.hist.push({ f: f.face > 0 ? Rr : L, r: Rr, l: L, d: h('down') }); if (f.hist.length > 34) f.hist.shift();
    for (const [b, k] of [['b', 'p'], ['a', 'k'], ['x', 'x'], ['y', 'y']]) if (api.pressed(b)) f.buf[k] = 7; else if (f.buf[k]) f.buf[k]--;
    c.p = f.buf.p > 0; c.k = f.buf.k > 0; c.hv = c.fwd; if (f.buf.x) c.sp = c.down || c.up ? 'up' : 'proj'; if (f.buf.y) c.sp = 'alt';
    if (c.p || c.k) { const m = motion(f); if (m === 'dp' && c.p) c.sp = 'up'; else if (m === 'dp' || m === 'qcf') c.sp = c.p ? 'proj' : 'alt'; else if (m === 'qcb') c.sp = c.k ? 'alt' : null; }
    return c;
  }
  function motion(f) {
    const H = f.hist, n = H.length, F = q => f.face > 0 ? q.r : q.l, B = q => f.face > 0 ? q.l : q.r; let i = n - 1, lim = n - 12;
    const back = fn => { let j = i; while (j >= 0 && j > lim && !fn(H[j])) j--; return j >= 0 && j > lim ? j : -1; };
    const f1 = back(F); if (f1 >= 0) { i = f1; lim = f1 - 16; const d = back(q => q.d); if (d >= 0) { let j = d; while (j >= 0 && H[j].d) j--; i = j; lim = j - 9; const f0 = j >= 0 ? back(q => F(q) && !q.d) : -1; if (f0 >= 0) { let k = f0; while (k >= 0 && F(H[k])) k--; if (f0 - k < 13 && k >= 0) return 'dp'; } return 'qcf'; } }
    i = n - 1; lim = n - 12; const b1 = back(B); if (b1 >= 0) { i = b1; lim = b1 - 16; if (back(q => q.d) >= 0) return 'qcb'; } return null;
  }
  const clearBuf = f => { f.buf = { p: 0, k: 0, x: 0, y: 0 }; f.hist = []; };

  /* the computer. lv 0..1: how often it notices things */
  function cpuCmd(f, o) {
    const a = f.ai, lv = f.lv, d = abs(o.x - f.x), c = {}; a.t--;
    const range = f.ch.w / 2 + f.ch.arm * 1.5 + o.ch.w / 2;
    // reactions: one roll of the dice per enemy attack
    const thr = o.st === 'atk' || o.mv && o.y < 0 ? o.mv : null; if (thr && a.seen !== thr) { a.seen = thr; a.roll = Math.random(); a.low = Math.random() < .35 + lv * .6; } if (!thr) a.seen = null;
    if (thr && a.roll < .12 + lv * .55 && d < range + 34 && o.mn !== 'proj') { c.back = true; c.down = thr.lv === 'l' ? a.low : thr.lv === 'h' ? false : false; return c; }
    const shot = fight.shots.find(s => s.o !== f && (s.x - f.x) * s.dir < 0 && abs(s.x - f.x) < 66);
    if (shot) { if (a.shot !== shot) { a.shot = shot; a.sr = Math.random(); } if (a.sr < .15 + lv * .5) { c.back = true; return c; } if (a.sr < .3 + lv * .6 && abs(shot.x - f.x) < 52) { c.up = true; c.fwd = true; return c; } }
    if (o.y < -14 && o.vy > 0 && d < 58 && neutral(f)) { if (!a.aa) { a.aa = 1; if (Math.random() < lv * .5) return { sp: 'up' }; } } else a.aa = 0;
    if (f.y < 0) { if (f.vy > 0 && d < 56 && f.y > -48) c[a.jk ? 'k' : 'p'] = true; return c; }
    if (f.st === 'atk' && f.conn && a.sq < 1 + lv * 2.4 && f.hitN && !f.mv.hv) { a.sq++; if (Math.random() < .3 + lv * .4) return Math.random() < lv * .5 ? { sp: pick(['up', 'proj', 'alt']) } : { p: true, hv: Math.random() < lv }; }
    if (a.t <= 0) {
      a.sq = 0; a.jk = Math.random() < .6; a.gd = Math.random() < lv * .5; const r = Math.random();
      if (o.st === 'down' || o.inv > 0) { a.plan = r < .5 ? 'back' : 'wait'; a.t = 16; }
      else if (d > 126) { a.plan = r < .2 + lv * .14 ? 'shot' : r < .7 ? 'fwd' : r < .82 ? 'jumpin' : 'wait'; a.t = rnd(18, 38); }
      else if (d > range + 4) { a.plan = r < .42 ? 'fwd' : r < .55 ? 'jumpin' : r < .55 + lv * .16 ? 'alt' : r < .74 ? 'back' : r < .84 ? 'sweep' : 'wait'; a.t = rnd(12, 30); }
      else { const q = .3 + lv * .5; a.plan = r > q + .35 ? 'back' : r > q + .1 ? 'wait' : pick(['jab', 'jab', 'kick', 'heavy', 'heavyk', 'sweep', 'cjab', 'throw', lv > .3 ? 'alt' : 'jab']); a.t = rnd(10, 34 - lv * 18); }
      a.go = true;
    }
    const once = q => { if (a.go) { a.go = false; Object.assign(c, q); } else if (a.gd) c.back = true; };
    switch (a.plan) {
      case 'fwd': c.fwd = true; if (d < range - 6) a.t = 0; break; case 'back': c.back = true; break; case 'jumpin': once({ up: true, fwd: true }); break;
      case 'shot': once({ sp: 'proj' }); break; case 'alt': once({ sp: 'alt' }); break; case 'jab': once({ p: true }); break; case 'kick': once({ k: true }); break; case 'heavy': once({ p: true, hv: true }); break; case 'heavyk': once({ k: true, hv: true }); break;
      case 'sweep': c.down = true; once({ down: true, k: true }); break; case 'cjab': c.down = true; once({ down: true, p: true }); break; case 'throw': if (d < 46) once({ p: true, hv: true, fwd: true }); else c.fwd = true; break;
    } return c;
  }

  function stepF(f, o) {
    const c = f.cmd, ph = fight.phase === 'fight'; f.t++; if (f.inv > 0) f.inv--; if (f.callT > 0) f.callT--; if (f.zap > 0) f.zap--; f.stun = max(0, f.stun - .12); if (f.lag > f.hp) f.lag = max(f.hp, f.lag - (f.stunT > 0 ? .15 : .9)); if (f.pk < f.pl) f.pk++; f.sx = 1;
    if (abs(f.kb) > .1) { const nx = clamp(f.x + f.kb, EDGE, WW - EDGE); if (nx !== f.x + f.kb && o.y === 0) o.x = clamp(o.x - f.kb, EDGE, WW - EDGE); f.x = nx; f.kb *= .84; }
    if (neutral(f)) f.face = o.x >= f.x ? 1 : -1;
    switch (f.st) {
      case 'idle': case 'walk': case 'crouch': {
        f.y = 0; f.mv = null; if (!ph) { if (fight.phase !== 'fight') pose(f, ['idle0', 'idle1', 'idle2', 'idle1'][(f.t >> 3) & 3], 1); break; }
        if (c.sp && special(f, c.sp)) { clearBuf(f); break; }
        if (c.p || c.k) {
          const close = abs(o.x - f.x) < (f.ch.w + o.ch.w) / 2 + 13; clearBuf(f);
          if (c.p && c.hv && !c.down && close && o.y === 0 && (neutral(o) || o.st === 'atk' && o.mt > 4 || o.st === 'blk') && o.inv <= 0) { setSt(f, 'throw'); f.mv = null; setSt(o, 'held'); o.mv = null; o.stunT = 40; pose(f, 'grab', 1); pose(o, 'hit', 1); api.sfx('whoosh'); break; }
          start(f, c.down ? (c.p ? 'clp' : 'sw') : c.p ? (c.hv ? 'hp' : 'lp') : (c.hv ? 'hk' : 'lk')); break;
        }
        if (c.up) { setSt(f, 'pre'); f.jd = c.fwd ? 1 : c.back ? -1 : 0; pose(f, 'crouch', 1); break; }
        const guard = c.back && threatened(f, o);
        if (c.down) { if (f.st !== 'crouch') setSt(f, 'crouch'); pose(f, guard ? 'cblk' : 'crouch', 2); break; }
        if (guard) { if (f.st !== 'idle') setSt(f, 'idle'); pose(f, 'blk', 2); break; }
        if (c.fwd || c.back) { if (f.st !== 'walk') setSt(f, 'walk'); const v = c.fwd ? f.ch.walk : -f.ch.walk * .78; f.x += v * f.face; f.wc += v / 7; const i = ((floor(f.wc) % 4) + 4) % 4; pose(f, 'walk' + i, 2); }
        else { if (f.st !== 'idle') setSt(f, 'idle'); const q = [0, 1, 2, 1][(f.t / (9 / spd(f)) | 0) & 3]; pose(f, f.hp < 22 && f.t % 120 > 80 ? 'gut' : 'idle' + q, 2); }
        break;
      }
      case 'pre': if (f.t >= 4) { setSt(f, 'air'); f.vy = -f.ch.jump; f.vx = f.jd * f.ch.jx * f.face; f.y = -1; f.mv = null; f.hitN = 0; api.tone({ wave: 'pulse25', f: 190, f2: 420, d: .12, v: .1 }); dust(f.x, 0, 4); } break;
      case 'air':
        f.x += f.vx; f.y += f.vy; f.vy += .3;
        if (f.mv) runMove(f, o); else { pose(f, f.vy < -3 ? 'jumpU' : f.vy < 2.4 ? 'jumpT' : 'jumpF', 3); if ((c.p || c.k) && ph) { const n = c.p ? 'jp' : 'jk'; clearBuf(f); start(f, n); f.st = 'air'; } }
        if (f.y >= 0) { f.y = 0; f.mv = null; f.vx = 0; setSt(f, 'idle'); pose(f, 'crouch', 1); dust(f.x, 0, 3); api.tone({ wave: 'noise', f: 900, f2: 300, d: .06, v: .12 }); } break;
      case 'atk': runMove(f, o); break;
      case 'hit': case 'blk': f.stunT--; if (f.stunT <= 0) { if (f.stun >= 48) { f.stun = 0; setSt(f, 'dizzy'); f.stunT = 95; api.tone({ wave: 'sine', f: 900, f2: 500, d: .5, v: .15, vib: .05 }); } else setSt(f, f.low ? 'crouch' : 'idle'); } break;
      case 'dizzy': pose(f, (f.t >> 4) & 1 ? 'diz0' : 'diz1', 6); f.stunT -= !f.cpu && (api.pressed('left') || api.pressed('right') || api.pressed('b') || api.pressed('a')) ? 6 : 1; if (f.stunT <= 0) setSt(f, 'idle'); break;
      case 'held': f.stunT--; if (f.stunT < -20) setSt(f, 'idle'); break;
      case 'throw':
        if (f.t < 14) { o.x = lerp(o.x, f.x + f.face * (f.ch.w + o.ch.w) * .42, .4); o.y = -max(0, f.t - 4) * 1.6; }
        else if (f.t < 24) { pose(f, 'toss', 2); pose(o, 'fall1', 3); o.x = lerp(o.x, f.x - f.face * 6, .22); o.y = lerp(o.y, -f.ch.h * .75, .3); }
        else if (f.t === 24) { const dir = -f.face; damage(f, o, 15, 14, o.x, o.y - 20); fight.stop = 8; fight.shake = 7; setSt(o, 'down'); o.vx = dir * 3.4; o.vy = -3.2; o.face = -dir; f.meter = min(100, f.meter + 12); api.sfx('boom'); callout('RETURN TO SENDER', f); }
        else if (f.t > 40) setSt(f, 'idle'); break;
      case 'down': // tumbling, bouncing, lying, thinking about life
        if (f.y < 0 || f.vy < 0) { f.x += f.vx; f.y += f.vy; f.vy += .34; pose(f, f.vy < 1 ? 'fall0' : 'fall1', 4); if (f.y >= 0) { f.y = 0; dust(f.x, 0, 7); api.sfx('door'); fight.shake = max(fight.shake, 4); if (f.vy > 3.2 && !f.bounced) { f.vy = -2.2; f.vx *= .5; f.bounced = true; } else { f.vx = 0; f.vy = 0; f.t = 0; pose(f, 'lie', 2); } } }
        else { f.bounced = false; pose(f, 'lie', 2); if (f.hp > 0 && f.t > 26) { setSt(f, 'getup'); f.inv = 30; } } break;
      case 'getup': pose(f, 'getup', 4); if (f.t > 15) { f.stun *= .5; setSt(f, 'idle'); } break;
      case 'win': pose(f, (f.t >> 3) & 1 ? 'win0' : 'win1', 2); break;
      case 'intro': pose(f, f.t < 34 ? 'bow' : 'idle0', 6); if (f.t > 46) setSt(f, 'idle'); break;
    }
    f.x = clamp(f.x, EDGE, WW - EDGE);
  }
  const threatened = (f, o) => ((o.st === 'atk' || o.mv && o.y < 0) && abs(o.x - f.x) < 100) || fight.shots.some(s => s.o !== f && abs(s.x - f.x) < 90);
  function runMove(f, o) {
    const m = f.mv, c = f.cmd; f.mt++; const mt = f.mt, act = mt > f.s && mt <= f.s + f.a;
    if (mt <= f.s) pose(f, m.w, 1); else if (act || f.mn === 'proj' && mt < f.s + 16) pose(f, m.p, 1); else pose(f, m.e, 4);
    // cancels: lights chain, and anything grounded that connected cancels into a special
    if (f.conn && f.y === 0 && !m.sp && mt > f.s && fight.phase === 'fight') { if (c.sp) { const s = c.sp; clearBuf(f); if (special(f, s)) return; } if (!m.hv && mt > f.s + 3 && (c.p || c.k) && f.combo < 5) { const n = c.down ? (c.p ? 'clp' : 'sw') : c.p ? (c.hv ? 'hp' : 'lp') : (c.hv ? 'hk' : 'lk'); clearBuf(f); start(f, n); return; } }
    if (f.mn === 'proj') { if (mt === f.s) { const S = f.sup; f.sup = false; fight.shots.push({ o: f, x: f.x + f.face * (f.ch.w / 2 + 24), y: -(f.ch.h * .56), dir: f.face, v: S ? 4.4 : 2.5 + f.ch.quick * .5, t: 0, n: S ? 5 : 1, cd: 0, S, k: f.ch.id }); f.kb = -f.face * (S ? 3 : 1); api.sfx(S ? 'boom' : 'laser'); fight.shake = S ? 8 : 2; if (!S) f.meter = min(100, f.meter + 6); } }
    else if (f.mn === 'up') { if (mt === f.s) { f.vy = -6.3; f.vx = f.face * 1.5; f.y = -1; } if (mt > f.s) { f.x += f.vx; f.y += f.vy; f.vy += .3; if (mt > f.s + f.a) f.sx = [1, .6, -.6, -1][(mt >> 1) & 3]; if (f.y >= 0 && f.vy > 0) { f.y = 0; if (!f.land) { f.land = f.r; pose(f, 'crouch', 2); dust(f.x, 0, 5); } } } if (f.land) { f.vy = 0; f.y = 0; pose(f, 'crouch', 2); f.sx = 1; if (--f.land <= 0) { f.land = 0; f.mv = null; setSt(f, 'idle'); } } }
    else if (f.mn === 'spin' || f.mn === 'lariat') { if (act) { f.x += f.face * (f.mn === 'spin' ? 2.5 : 1.3 + (c.fwd ? .9 : c.back ? -1.6 : 0)); f.y = f.mn === 'spin' ? -max(0, sin((mt - f.s) / f.a * PI)) * 15 : 0; f.sx = [1, .5, -.5, -1, -.5, .5][(mt >> 1) % 6]; if (mt % 10 === 0) api.tone({ wave: 'noise', f: 1500, f2: 5200, d: .12, v: .14 }); if (mt % 5 === 0) dust(f.x, f.y, 1); } else f.y = 0; }
    else if (f.mn === 'rush') { if (act && !f.conn) { f.x += f.face * 5.2 * (f.ch.id === 'opus' ? .85 : 1.1); if (mt % 2) fight.ghosts.push({ im: imgOf(f), x: f.x, y: f.y, face: f.face, a: .5 }); } }
    else if (f.mn === 'tele') { if (mt === 9) { smoke(f.x, -20); api.sfx('whoosh'); f.hide = 1; } if (f.hide) f.inv = 3; if (mt === f.s - 3) { f.hide = 0; f.x = clamp(o.x + (o.x > f.x ? 1 : -1) * 38, EDGE, WW - EDGE); f.face = o.x > f.x ? 1 : -1; smoke(f.x, -20); } }
    else if (f.mn === 'shock' && act) { f.zap = 3; if (mt % 6 === 0) api.tone({ wave: 'saw', f: 90 + mt * 9, f2: 1400, d: .07, v: .12 }); }
    if (act) { if (m.multi ? f.hitN < m.n && mt >= f.next : !f.conn) { const hb = world(f, reach(f.ch, f.mn)); if (bonus && fight === bonus) hitPC(f, hb); else if (overlap(hb, hurt(o)) && strike(f, o, m, clamp(o.x - f.face * 8, hb.x0, hb.x1), clamp((max(hb.y0, hurt(o).y0) + min(hb.y1, hurt(o).y1)) / 2, -90, -6))) { f.next = mt + (m.multi || 0); f.conn = true; f.hitN++; } } }
    if (f.mn !== 'up' && f.y === 0 && f.st === 'atk' && mt > f.s + f.a + f.r) { f.mv = null; f.hide = 0; setSt(f, m.cr ? 'crouch' : 'idle'); }
  }
  function damage(a, o, d, st, x, y) { const n = a.comboT > 0 ? a.combo : 0, sc = max(.4, 1 - .12 * n) * (a.pw || 1) * (cheats.fist && a === fight.F[0] ? 1.25 : 1), v = d * sc * a.ch.pow; o.hp = max(0, o.hp - v); o.lostHp += v; o.stun += st * .8; if (a === fight.F[0] && run) run.score += Math.round(v) * 10 * (1 + n); a.combo = n + 1; a.comboT = 34; a.comboShow = 60; }
  const canBlock = (f, m) => (neutral(f) || f.st === 'blk') && f.cmd.back && (m.lv === 'm' || (m.lv === 'l') === !!f.cmd.down);
  function strike(a, o, m, x, y) { // returns true when it touched something
    if (o.inv > 0 || o.st === 'down' || o.st === 'held' || o.st === 'getup' || o.st === 'win' || fight.phase !== 'fight') return false;
    const dir = m.dir || (a.x <= o.x ? 1 : -1);
    if (canBlock(o, m)) { setSt(o, 'blk'); o.mv = null; o.low = !!o.cmd.down; o.stunT = m.blk; o.kb = dir * m.push * .8; pose(o, o.low ? 'cblk' : 'blk', 0); if (m.chip) o.hp = max(1, o.hp - m.chip * a.ch.pow); fight.stop = m.hv ? 7 : 4; fight.fx.push({ k: 'block', x, y, t: 0, L: 14 }); a.meter = min(100, a.meter + 2); o.meter = min(100, o.meter + 2); api.tone({ wave: 'square', f: 300, f2: 190, d: .07, v: .16 }); api.tone({ wave: 'noise', f: 2600, d: .05, v: .18 }); return true; }
    const counter = o.st === 'atk' && o.mt <= o.s; damage(a, o, m.d * (counter ? 1.2 : 1), m.st, x, y); a.meter = min(100, a.meter + (m.hv ? 9 : 5)); o.meter = min(100, o.meter + 4);
    const ko = o.hp <= 0, air = o.y < 0, wasLow = o.st === 'crouch' || o.mv && o.mv.cr; o.mv = null; o.hide = 0; o.land = 0; o.sup = false; o.sx = 1; o.face = -dir; o.white = 4; o.vx = 0;
    if (m.zap || a.ch.id === 'segfault' && m.sp) o.zap = 26;
    if (m.kd || air || ko) { setSt(o, 'down'); o.bounced = false; o.vy = ko ? -5.2 : air && !m.kd ? -2.6 : m.lv === 'l' ? -2.4 : -4.2; o.vx = dir * (m.lv === 'l' ? 1.2 : 2.6); o.y = min(o.y, -1); pose(o, 'fall0', 1); o.stun = 0; }
    else { setSt(o, 'hit'); o.low = wasLow; o.stunT = m.hit; o.kb = dir * m.push; pose(o, wasLow ? 'chit' : y > -o.ch.h * .5 ? 'gut' : 'hit', 0); }
    if (a.x <= EDGE + 1 || a.x >= WW - EDGE - 1) a.kb = 0;
    fight.stop = ko ? 22 : m.hv ? 11 : 6; fight.shake = max(fight.shake, m.hv ? 6 : 2); o.shake = fight.stop; fight.fx.push({ k: 'hit', x, y, t: 0, L: m.hv ? 18 : 12, r: m.hv ? 20 : 12, c: m.sp ? '#7fe8ff' : '#ffcb4d' });
    for (let i = 0; i < (m.hv ? 12 : 6); i++) spark(x, y, dir); if (counter && m.hv) callout('COUNTER-PROMPT!', a);
    api.sfx('hit'); if (m.hv) { api.tone({ wave: 'sine', f: 130, f2: 40, d: .2, v: .4 }); api.tone({ wave: 'noise', f: 2400, f2: 400, d: .18, v: .3 }); } return true;
  }
  const callout = (s, f) => { fight.note = { s, t: 60, side: fight.F.indexOf(f) }; };
  const spark = (x, y, dir) => { if (fight.parts.length < 110) fight.parts.push({ k: 'b', x, y, vx: dir * rnd(.4, 3.6), vy: rnd(-3.4, .6), t: 0, L: rnd(16, 34), c: pick(['#ffcb4d', '#fff', '#ff8a4a', '#7fe8ff']), ch: Math.random() < .35 ? pick(['0', '1', ';', '*']) : '' }); };
  const dust = (x, y, n) => { for (let i = 0; i < n && fight.parts.length < 110; i++) fight.parts.push({ k: 'd', x: x + rnd(-10, 10), y: y - 1, vx: rnd(-1.1, 1.1), vy: rnd(-.6, -.1), t: 0, L: rnd(12, 24), r: rnd(2, 4) }); };
  const smoke = (x, y) => { for (let i = 0; i < 14 && fight.parts.length < 110; i++) fight.parts.push({ k: 'd', x: x + rnd(-14, 14), y: y + rnd(-20, 18), vx: rnd(-.8, .8), vy: rnd(-.9, 0), t: 0, L: rnd(16, 30), r: rnd(4, 9) }); };

  function newFight(id1, id2, o = {}) {
    const ch2 = CH[id2], st = o.stage || (id2 === 'haiku' ? 'dojoN' : ch2.stage); stage(st);
    const f = { F: [mkF(id1, 150, 1, !!o.demo, false), mkF(id2, 270, -1, true, id1 === id2)], stage: st, shots: [], fx: [], parts: [], ghosts: [], round: 1, demo: !!o.demo, note: null, stop: 0, shake: 0, super: 0, cam: MAXCAM / 2, hype: 0 };
    f.F[1].lv = o.lv == null ? .4 : o.lv; f.F[1].pw = o.demo ? 1 : .56 + .36 * f.F[1].lv; f.F[0].lv = .55; f.F[0].pw = o.demo ? 1 : 1.08; fight = f; startRound(); if (!o.demo) api.music({ dojo: M.dojo, dojoN: M.dojo, docks: M.docks, opera: M.opera, kernel: M.kernel, bridge: M.title }[st]); return f;
  }
  function startRound() { const f = fight; f.phase = 'intro'; f.pt = 0; f.timer = 99; f.tick = 0; f.slow = 0; f.shots = []; f.ghosts = []; f.F.forEach((q, i) => Object.assign(q, { x: i ? 262 : 158, y: 0, vx: 0, vy: 0, kb: 0, face: i ? -1 : 1, hp: 100, lag: 100, stun: 0, st: f.round === 1 ? 'intro' : 'idle', t: 0, mv: null, inv: 0, sx: 1, hide: 0, zap: 0, land: 0, combo: 0, comboShow: 0, sup: false, lostHp: 0, bounced: false })); }
  function endRound(win) { const f = fight; f.phase = 'ko'; f.pt = 0; f.win = win; f.slow = win === 2 ? 0 : 80; f.hype = 200; }

  function stepFight() {
    const f = fight, [a, b] = f.F; f.pt++; if (f.shake > 0) f.shake *= .86; if (f.note && --f.note.t <= 0) f.note = null; if (f.hype > 0) f.hype--;
    if (f.super > 0) { f.super--; return; }
    for (const q of f.F) q.cmd = f.phase !== 'fight' ? {} : q.cpu ? cpuCmd(q, q === a ? b : a) : playerCmd(q);
    if (cheats.think && !f.demo) a.meter = 100;
    if (f.slow > 0) { f.slow--; if (f.slow % 3) return; }
    if (f.stop > 0) { f.stop--; f.F.forEach(q => { if (q.shake > 0) q.shake--; if (q.white > 0) q.white--; }); stepFx(); return; }
    const reps = cheats.turbo && f.phase === 'fight' && clock % 2 === 0 ? 2 : 1;
    for (let i = 0; i < reps; i++) {
      stepF(a, b); stepF(b, a); for (const q of f.F) { q.white = 0; q.shake = 0; if (q.comboShow > 0) q.comboShow--; const o = q === a ? b : a; if (o.st !== 'hit' && o.st !== 'down' && o.st !== 'held') { if (q.comboT > 0) q.comboT = 0; } else q.comboT = 34; if (!q.comboT && q.comboShow < 1) q.combo = 0; }
      const w = (a.ch.w + b.ch.w) / 2 * .9, dx = b.x - a.x; if (abs(dx) < w && abs(a.y - b.y) < 34 && ![a, b].some(q => q.st === 'throw' || q.st === 'held' || q.hide || q.st === 'down')) { const k = (w - abs(dx)) / 2 * (dx < 0 ? -1 : 1); a.x = clamp(a.x - k * .6, EDGE, WW - EDGE); b.x = clamp(b.x + k * .6, EDGE, WW - EDGE); if (a.x === EDGE || a.x === WW - EDGE) b.x = a.x + w * (dx < 0 ? -1 : 1); if (b.x === EDGE || b.x === WW - EDGE) a.x = b.x - w * (dx < 0 ? -1 : 1); }
      const gap = b.x - a.x; if (abs(gap) > 200) { const k = (abs(gap) - 200) / 2 * Math.sign(gap); a.x += k; b.x -= k; }
      stepShots();
    }
    f.cam = lerp(f.cam, clamp((a.x + b.x) / 2 - 128, 0, MAXCAM), .18); stepFx();
    if (f.phase === 'intro') { if (f.pt === 24) { const last = a.wins === 1 && b.wins === 1; f.rt = last ? 'FINAL ROUND' : 'ROUND ' + f.round; if (!f.demo) api.say(last ? 'Final round' : 'Round ' + ['zero', 'one', 'two', 'three', 'four', 'five'][min(5, f.round)]); api.sfx('blip'); } if (f.pt === 82) { if (!f.demo) api.say('Prompt!', { rate: .9 }); api.sfx('select'); } if (f.pt > 100) { f.phase = 'fight'; f.F.forEach(q => { setSt(q, 'idle'); clearBuf(q); }); } }
    else if (f.phase === 'fight') {
      if (++f.tick % 58 === 0 && f.timer > 0) { f.timer--; if (f.timer < 10) api.sfx('blip'); }
      const ka = a.hp <= 0, kb = b.hp <= 0; if (ka || kb) { endRound(ka && kb ? 2 : ka ? 1 : 0); api.sfx('die'); if (!f.demo) api.say(kb ? "K. O. You're absolutely right!" : 'K. O.'); }
      else if (f.timer <= 0) { endRound(abs(a.hp - b.hp) < .5 ? 2 : a.hp > b.hp ? 0 : 1); f.timeUp = true; f.slow = 0; api.say('Time limit reached'); }
    } else if (f.phase === 'ko') {
      const w = f.win < 2 ? f.F[f.win] : null; if (f.pt === 110 && w) { if (w.y === 0) { setSt(w, 'win'); w.mv = null; } w.wins++; f.perfect = w.lostHp <= 0; if (f.win === 0 && run && !f.demo) { run.score += f.timer * 50 + Math.round(w.hp) * 30 + (f.perfect ? 5000 : 0); } if (w.wins >= 2) { api.sfx('win'); if (!f.demo) api.say(w.ch.name + ' wins' + (f.perfect ? '. Flawless output' : '')); } else api.sfx('coin'); }
      if (f.pt > 112 && w && w.st !== 'win' && w.y === 0) { setSt(w, 'win'); w.mv = null; }
      if (f.pt > 230 || f.pt > 165 && !f.demo && (api.pressed('b') || api.pressed('a'))) { f.timeUp = false; if (f.F.some(q => q.wins >= 2)) { if (f.demo) go('title'); else fightOver(f.win === 0); f.phase = 'done'; } else { f.round++; if (f.round > 5) { f.F[f.F[0].hp >= f.F[1].hp ? 0 : 1].wins = 2; } startRound(); } }
    }
  }
  function stepShots() {
    const f = fight; for (const s of f.shots) { s.t++; s.x += s.dir * s.v; if (s.cd > 0) s.cd--; const r = s.S ? 26 : 11, hb = box4(s.x - r, s.y - r, s.x + r, s.y + r), o = s.o === f.F[0] ? f.F[1] : f.F[0];
      if (f === bonus) { if (hitPC(s.o, hb, s.S ? 26 : 11)) s.n = 0; } else if (!s.cd && overlap(hb, hurt(o))) { const last = s.n === 1; if (strike(s.o, o, { dir: s.dir,  d: s.S ? 9 : 11, hit: 22, blk: 14, push: s.S ? 3 : 4.5, lv: 'm', st: s.S ? 3 : 12, sp: 1, hv: s.S || 1, chip: 2, kd: s.S && last ? 1 : 0, zap: s.k === 'segfault' }, s.x, s.y)) { s.n--; s.cd = 7; if (s.S && !last) o.x = clamp(o.x + s.dir * 4, EDGE, WW - EDGE); } }
      for (const q of f.shots) if (q !== s && q.o !== s.o && abs(q.x - s.x) < 22 && q.n > 0 && s.n > 0) { q.n--; s.n--; f.fx.push({ k: 'hit', x: (q.x + s.x) / 2, y: s.y, t: 0, L: 16, r: 18, c: '#fff' }); api.sfx('boom'); callout('MERGE CONFLICT', s.o); }
      if (s.x < f.cam - 40 || s.x > f.cam + 296) s.n = 0; }
    f.shots = f.shots.filter(s => s.n > 0);
  }
  function stepFx() { const f = fight; for (const p of f.parts) { p.t++; p.x += p.vx; p.y += p.vy; if (p.k === 'b') { p.vy += .16; if (p.y > 0) { p.y = 0; p.vy *= -.4; } } else p.vx *= .93; } f.parts = f.parts.filter(p => p.t < p.L); for (const x of f.fx) x.t++; f.fx = f.fx.filter(x => x.t < x.L); for (const q of f.ghosts) q.a -= .07; f.ghosts = f.ghosts.filter(q => q.a > 0); }

  /* ------------------------------------------------ the ladder */
  const LADDER = ['clawd', 'haiku', 'sonnet', 'regex', 'opus', 'segfault'];
  function newRun(id) { run = { id, foes: LADDER.filter(x => x !== id), i: 0, score: 0, conts: 0, bonusDone: false, secret: false }; goVs(); }
  const foe = () => run.secret ? 'bridge' : run.foes[run.i];
  const level = () => run.secret ? .82 : clamp([.08, .2, .36, .52, .66][run.i] + [-.1, 0, .24][temp] - min(.45, (run.tries || 0) * .11), 0, 1);
  function goVs() { go('vs', () => { vs = { a: run.id, b: foe(), from: run.i }; prewarm(run.id); prewarm(foe()); stage(foe() === 'haiku' ? 'dojoN' : CH[foe()].stage); }); }
  function fightOver(won) { quote = { won, id: won ? run.id : foe(), loser: won ? foe() : run.id, q: pick(CH[won ? run.id : foe()].q) }; go('quote', () => { api.music(won ? M.win : null, { loop: false }); if (!won) api.sfx('lose'); }); }
  function afterQuote() {
    if (!quote.won) { if (run.secret) { go('ending', beatIt); return; } cont = { n: 9, t: 0 }; go('cont'); return; }
    if (run.secret) { api.save.set('bridge', true); cheats.bridge = true; api.toast('GOLDEN GATE unlocked. He would like to talk about bridges.'); go('ending', beatIt); return; }
    run.i++; run.tries = 0; if (run.i === 2 && !run.bonusDone) { run.bonusDone = true; go('bonus', newBonus); return; }
    if (run.i >= run.foes.length) { if (run.conts === 0 && run.id !== 'bridge') { run.secret = true; go('challenger', () => { prewarm('bridge'); stage('bridge'); api.sfx('secret'); api.say('Here comes a new challenger'); }); } else go('ending', beatIt); return; } goVs();
  }
  function beatIt() { isBest = api.score(run.score); api.complete(); }

  /* ------------------------------------------------ bonus stage: percussive maintenance */
  function newBonus() { const f = newFight(run ? run.id : 'clawd', 'regex', { stage: 'dojo' }); bonus = f; f.phase = 'intro'; f.pc = { x: 262, hp: 200, max: 200, t: 20 * 60, hit: 0, bits: [], done: 0, face: 0 }; f.F[1].x = 1e4; f.F[0].x = 150; f.F[0].st = 'idle'; api.music(M.docks); }
  function hitPC(f, hb, d) { const p = bonus.pc; if (p.hp <= 0) return false; const pb = box4(p.x - 31, -104, p.x + 31, 0); if (!overlap(hb, pb)) return false; const m = f.mv || {}, v = (d || m.d || 5) * f.ch.pow; if (!d) { f.conn = true; f.hitN++; f.next = f.mt + (m.multi || 0); } p.hp = max(0, p.hp - v); p.hit = 10; bonus.stop = m.hv || d ? 7 : 4; bonus.shake = m.hv || d ? 6 : 3; const x = clamp((hb.x0 + hb.x1) / 2, p.x - 30, p.x + 30), y = clamp((hb.y0 + hb.y1) / 2, -96, -8); bonus.fx.push({ k: 'hit', x, y, t: 0, L: 14, r: 15, c: '#ffcb4d' }); for (let i = 0; i < 7; i++) spark(x, y, f.face); for (let i = 0; i < 2; i++) if (p.bits.length < 40) p.bits.push({ x, y, vx: rnd(-3, 3), vy: rnd(-5, -1), r: rnd(0, 6), k: api.irand(0, 4), t: 0 }); run && (run.score += 100); api.sfx('hit'); api.tone({ wave: 'square', f: 90, f2: 50, d: .12, v: .25 }); if (p.hp <= 0) { p.done = 1; for (let i = 0; i < 26; i++) p.bits.push({ x: p.x + rnd(-26, 26), y: rnd(-95, -5), vx: rnd(-4, 4), vy: rnd(-7, -1), r: rnd(0, 6), k: api.irand(0, 4), t: 0 }); api.sfx('boom'); bonus.shake = 14; bonus.stop = 14; } return true; }
  function stepBonus() {
    const f = fight, a = f.F[0], p = f.pc; f.pt++; if (f.shake > 0) f.shake *= .86; if (f.note && --f.note.t <= 0) f.note = null; if (p.hit > 0) p.hit--; if (f.super > 0) { f.super--; return; } a.cmd = f.phase === 'fight' ? playerCmd(a) : {}; if (cheats.think) a.meter = 100;
    for (const b of p.bits) { b.t++; b.x += b.vx; b.y += b.vy; b.vy += .28; b.r += .2; if (b.y > 0) { b.y = 0; b.vy *= -.45; b.vx *= .7; if (abs(b.vy) < .5) b.vy = 0; } } if (f.stop > 0) { f.stop--; stepFx(); return; }
    const dummy = { x: p.x, y: 0, ch: CH.regex, st: 'x', inv: 0, cmd: {} }; stepF(a, dummy); if (p.hp > 0 && a.y > -96 && a.st !== 'throw') { const lim = p.x - 31 - a.ch.w / 2; if (a.x > lim) a.x = lim; } a.x = clamp(a.x, EDGE, WW - EDGE); if (a.st === 'throw') setSt(a, 'idle'); stepShots(); stepFx(); f.cam = lerp(f.cam, clamp((a.x + p.x) / 2 - 128, 0, MAXCAM), .18);
    if (f.phase === 'intro' && f.pt > 110) { f.phase = 'fight'; clearBuf(a); } if (f.phase === 'fight') { if (p.hp <= 0) { f.phase = 'end'; f.pt = 0; f.good = true; run && (run.score += 10000 + floor(p.t / 60) * 500); api.sfx('win'); api.say('Perfect. It is now safe to turn off your computer'); f.hype = 300; } else if (--p.t <= 0) { f.phase = 'end'; f.pt = 0; f.good = false; api.sfx('lose'); } }
    if (f.phase === 'end') { if (f.pt === 40 && a.y === 0) { setSt(a, f.good ? 'win' : 'idle'); a.mv = null; } if (f.pt > 210) { f.phase = 'done'; bonus = null; goVs(); } }
  }

  /* ------------------------------------------------ drawing the fight */
  function imgOf(f) {
    const mid = f.pk < f.pl, fr = mid ? 0 : (clock >> 3) & 1, o = { alt: f.alt, fist: cheats.fist && fight && f === fight.F[0] && !fight.demo, fr };
    return mid && frame(f.ch, f.pp + '>' + f.pn + f.pk + f.pl, mixPose(P[f.pp], P[f.pn], (f.pk + 1) / (f.pl + 1)), { ...o, try: 1 }) || frame(f.ch, f.pn, P[f.pn], o);
  }
  const put = (g, im, x, y, face, sx = 1) => { const w = Math.round(FW * abs(sx)); g.save(); g.translate(Math.round(x), Math.round(y)); if (face * Math.sign(sx) < 0) g.scale(-1, 1); g.drawImage(im, Math.round(-OX * abs(sx)), -OY, w, FH); g.restore(); };
  function drawF(g, f, cam) {
    const sh = f.shake > 0 && f.st !== 'atk' ? (clock & 2 ? 2 : -2) : 0, x = f.x - cam + sh, y = FL + f.y;
    const sw = f.ch.w * (f.st === 'down' ? 1 : .8) * clamp(1 + f.y / 160, .4, 1); g.globalAlpha = .38; for (let r = -3; r <= 3; r++) { const w = sw * sqrt(1 - r * r / 12); rect(g, f.x - cam - w, FL + r, w * 2, 1, '#120818'); } g.globalAlpha = 1;
    if (f.hide || f.inv > 0 && f.st !== 'atk' && f.st !== 'getup' && clock & 2) return; let im = imgOf(f);
    if (f.zap > 0 && clock % 6 < 3) im = flash(im, clock % 12 < 6 ? '#ffe95a' : '#10122a'); else if (f.white > 2) im = flash(im);
    put(g, im, x, y, f.face, f.sx);
    if (f.zap > 0) for (let i = 0; i < 4; i++) { let a = x + sin(clock * 1.7 + i * 2) * 26, b = y - 20 - i * 16; for (let k = 0; k < 4; k++) { const nx = a + sin(clock * 3.1 + k * 5 + i) * 9, ny = b + cos(clock * 2.3 + k * 3 + i) * 8; G.line(g, a, b, nx, ny, k & 1 ? '#fff' : '#7ff6ff'); a = nx; b = ny; } }
    if (f.st === 'dizzy') for (let i = 0; i < 4; i++) { const a = clock * .12 + i * PI / 2; G.spark(g, x + cos(a) * 20, y - f.ch.h - 8 + sin(a) * 5, 4, i & 1 ? '#ffcb4d' : '#F0A184', a); } if (f.st === 'dizzy') text(g, f.cpu ? 'CLAUDING...' : 'MASH ' + api.btn('b') + '!', clamp(x, 40, 216), y - f.ch.h - 28, { small: f.cpu, color: f.cpu ? '#fff' : '#ffe95a', align: 'center', outline: INK });
  }
  function drawShot(g, s, cam) {
    const x = s.x - cam, y = FL + s.y, t = s.t, S = s.S, d = s.dir;
    if (S) { for (let i = 0; i < 6; i++) G.disc(g, x - d * i * 13, y + sin(t * .6 + i) * 3, 20 - i * 3, ['#ff5a3a', '#ffcb4d', '#7fe8ff', '#b07cff', '#ff7fb0', '#5CF28a'][(i + (t >> 1)) % 6]); G.disc(g, x, y, 16, '#fff'); G.spark(g, x, y, 22, '#D97757', t * .3); return; }
    if (s.k === 'opus') { for (let i = 0; i < 3; i++) { const nx = x - d * i * 11, ny = y + sin(t * .3 + i * 1.6) * 7; rect(g, nx + 2, ny - 14, 3, 14, INK); G.disc(g, nx, ny, 5, INK); G.disc(g, nx, ny, 4, ['#fff', '#d8b0ff', '#9a6bd0'][i]); rect(g, nx + 3, ny - 14, 1, 13, '#fff'); rect(g, nx + 3, ny - 14, 6, 3, '#fff'); } return; }
    if (s.k === 'sonnet') { for (let i = 5; i >= 0; i--) G.disc(g, x - d * i * 5, y + sin(t * .5 + i * .7) * 4, 7 - i, i > 2 ? '#1d2a55' : i ? '#4C8FE8' : '#bfe0ff'); for (let i = 0; i < 4; i++) G.line(g, x + d * 4, y - 3 + i * 2, x - d * 10, y - 9 + i, i & 1 ? '#fff' : '#d8d2c0'); return; }
    if (s.k === 'haiku') { for (const o of [0, -11, 11]) { const a = t * .5 + o, X = x - d * abs(o) * 1.1, Y = y + o; for (let i = 0; i < 4; i++) { const q = a + i * PI / 2; G.line(g, X, Y, X + cos(q) * 7, Y + sin(q) * 7, INK, 3); G.line(g, X, Y, X + cos(q) * 6, Y + sin(q) * 6, '#dfe6f2', 2); } rect(g, X, Y, 2, 2, INK); } return; }
    if (s.k === 'regex') { const Y = y - 7 - (t >> 2 & 1); for (let i = 0; i < 5; i++) rect(g, x - d * (30 + i * 5 + (t % 3) * 2) - 5, Y + 1 + i * 3, 12 - i, 2, i & 1 ? '#ff7fd0' : '#ffe95a'); text(g, '/.*/g', x, Y, { align: 'center', scale: 2, color: t & 4 ? '#ffffff' : '#ffe95a', outline: '#7a1458' }); return; }
    if (s.k === 'segfault') { G.disc(g, x, y, 11, INK); G.disc(g, x, y, 10, '#1846c8'); G.disc(g, x, y, 7, '#5CF2F2'); G.disc(g, x, y, 3, '#fff'); for (let i = 0; i < 5; i++) { const a = t * .7 + i * 1.26; G.line(g, x + cos(a) * 6, y + sin(a) * 6, x + cos(a + .3) * 16, y + sin(a + .3) * 14, i & 1 ? '#fff' : '#5CF2F2'); } return; }
    const c = s.k === 'bridge' ? ['#7E2418', '#C8412B', '#F08A5A', '#ffe0c0'] : ['#1f4fb8', '#4aa8ff', '#a8e8ff', '#ffffff']; for (let i = 4; i > 0; i--) G.disc(g, x - d * i * 6, y + sin(t * .8 + i) * 3, 9 - i * 1.6, c[i & 1]); G.disc(g, x, y, 11 + (t >> 1 & 1), c[0]); G.disc(g, x, y, 10, c[1]); G.disc(g, x + d, y, 7, c[2]); G.disc(g, x + d * 2, y, 4, c[3]); G.spark(g, x, y, 8, '#D97757', t * .4);
  }
  function drawFx(g, cam) {
    const f = fight; for (const p of f.parts) { const x = p.x - cam, y = FL + p.y; if (p.k === 'd') { const r = p.r * (1 - p.t / p.L * .6); G.disc(g, x, y - 2, r, p.t > p.L * .6 ? '#b8a894' : '#efe6d8'); } else if (p.ch) text(g, p.ch, x, y - 5, { small: true, color: p.c }); else rect(g, x, y, p.t < p.L / 2 ? 2 : 1, 2, p.c); }
    for (const q of f.fx) { const x = q.x - cam, y = FL + q.y, k = q.t / q.L; if (q.k === 'block') { for (let i = 0; i < 6; i++) { const a = i * PI / 3 + .3; G.line(g, x + cos(a) * (4 + k * 10), y + sin(a) * (4 + k * 10), x + cos(a) * (8 + k * 13), y + sin(a) * (8 + k * 13), k > .5 ? '#5a9ae0' : '#e8f6ff', k < .5 ? 2 : 1); } } else { const r = q.r * (k < .3 ? .6 + k * 1.6 : 1.1 - (k - .3)); for (let i = 0; i < 10; i++) { const a = i * PI / 5 + q.x, l = r * (i & 1 ? .55 : 1); G.line(g, x + cos(a) * r * k, y + sin(a) * r * k, x + cos(a) * l, y + sin(a) * l, k < .35 ? '#fff' : q.c, k < .5 ? 3 : 2); } if (k < .4) G.disc(g, x, y, r * .5, '#fff'); else if (k < .6) G.disc(g, x, y, r * .3, q.c); } }
  }
  const barG = (() => { const [c, g] = G.canvas(104, 7); ['#fff3a0', '#ffe14a', '#ffcf30', '#ffb81c', '#f59a10', '#d87a08', '#a85a04'].forEach((q, i) => rect(g, 0, i, 104, 1, q)); return c; })();
  function hud(g) {
    const f = fight, [a, b] = f.F, sc = String(run ? run.score : 0).padStart(6, '0'); text(g, '1P ' + sc, 10, 4, { small: true, shadow: INK }); text(g, 'HI ' + String(max(api.best(), run ? run.score : 0)).padStart(6, '0'), 128, 4, { small: true, align: 'center', color: '#ff7a5a', shadow: INK }); text(g, f.demo ? 'DEMO' : f.pc ? 'BONUS' : run && run.conts ? 'TOKENS -' + run.conts : 'CPU', 246, 4, { small: true, align: 'right', shadow: INK });
    const bar = (q, x, right) => { rect(g, x - 2, 11, 108, 11, INK); rect(g, x - 1, 12, 106, 9, '#fff'); rect(g, x, 13, 104, 7, '#5a0a18'); const h = Math.ceil(q.hp * 1.04), l = Math.ceil(q.lag * 1.04); rect(g, right ? x : x + 104 - l, 13, l, 7, '#e0342f'); if (h > 0) g.drawImage(barG, 0, 0, h, 7, right ? x : x + 104 - h, 13, h, 7); };
    if (!f.pc) {
      bar(a, 10, false); bar(b, 142, true); rect(g, 116, 9, 24, 14, INK); rect(g, 117, 10, 22, 12, '#fff'); rect(g, 118, 11, 20, 10, a.hp < 22 || b.hp < 22 ? (clock & 8 ? '#e0342f' : '#7a1010') : '#c8281e'); text(g, 'KO', 129, 13, { align: 'center', color: '#ffe95a' });
      text(g, a.ch.name, 10, 25, { shadow: INK, color: '#ffe95a' }); text(g, b.ch.name, 246, 25, { align: 'right', shadow: INK, color: '#ffe95a' });
      for (const [q, x, d] of [[a, 108, -1], [b, 148, 1]]) for (let i = 0; i < 2; i++) { G.disc(g, x + d * i * 12, 28, 5, INK); G.disc(g, x + d * i * 12, 28, 4, q.wins > i ? '#5a1c10' : '#2a2438'); if (q.wins > i) G.spark(g, x + d * i * 12, 28, 5, '#ffb84a', .26); }
      text(g, String(f.timer).padStart(2, '0'), 129, 25, { scale: 2, align: 'center', color: f.timer < 11 && clock & 16 ? '#ff5a3a' : '#fff', outline: INK });
    }
    for (const [q, x, right] of f.pc ? [[a, 8, 0]] : [[a, 8, 0], [b, 178, 1]]) { rect(g, x, 212, 70, 8, INK); rect(g, x + 1, 213, 68, 6, '#38304a'); const w = Math.round(q.meter * .66), full = q.meter >= 100; rect(g, right ? x + 68 - w : x + 2, 214, w, 4, full ? ['#ff5a3a', '#ffcb4d', '#7fe8ff', '#b07cff'][(clock >> 2) & 3] : '#3aa0ff'); rect(g, right ? x + 68 - w : x + 2, 214, w, 1, '#cfeaff'); text(g, full ? 'ULTRATHINK!' : 'CONTEXT', right ? x + 69 : x + 1, 206, { small: true, align: right ? 'right' : 'left', color: full ? '#ffe95a' : '#d8d0ea', outline: INK }); }
    f.F.forEach((q, i) => { if (q.combo > 1 && q.comboShow > 0) { const x = i ? 246 : 10, al = i ? 'right' : 'left'; text(g, q.combo + '', x + (i ? -34 : 0), 48, { scale: 3, align: al, color: '#ffe95a', outline: '#a02a10' }); text(g, 'HIT', x + (i ? 0 : q.combo > 9 ? 40 : 21), 62, { align: al, color: '#fff', outline: '#a02a10' }); } });
    if (f.note) text(g, f.note.s, f.note.side ? 246 : 10, 80, { align: f.note.side ? 'right' : 'left', color: '#7fe8ff', outline: INK });
  }
  const bigText = (g, s, y, sc, c1 = '#fff6a0', c2 = '#ff7a1a', o = INK) => { const im = logo(s, sc, [c1, c2], o); g.drawImage(im, Math.round(128 - im.width / 2), Math.round(y)); };
  function drawFight(g) {
    const f = fight, st = stage(f.stage); g.save(); if (f.shake > .6) g.translate(Math.round(rnd(-1, 1) * f.shake), Math.round(rnd(-1, 1) * f.shake * .7)); const cam = Math.round(f.cam);
    drawStage(g, st, cam, clock, f.hype > 0); if (f.super > 0) { g.globalAlpha = .78; rect(g, -10, -10, 276, 244, '#0a0420'); g.globalAlpha = 1; const q = f.superF; for (let i = 0; i < 24; i++) { const a = i * PI / 12 + f.super * .02, r = 30 + (i * 37 + f.super * 9) % 150; G.line(g, q.x - cam + cos(a) * r, FL - 34 + sin(a) * r, q.x - cam + cos(a) * (r + 26), FL - 34 + sin(a) * (r + 26), i & 1 ? '#F0A184' : '#ffcb4d'); } }
    if (f.pc) drawPC(g, f.pc, cam);
    for (const q of f.ghosts) { g.globalAlpha = q.a; put(g, flash(q.im, '#6fb0ff'), q.x - cam, FL + q.y, q.face); g.globalAlpha = 1; }
    const [a, b] = f.F, order = f.pc ? [a] : b.st === 'atk' || a.st === 'held' || a.st === 'down' ? [a, b] : [b, a]; order.forEach(q => drawF(g, q, cam)); f.shots.forEach(s => drawShot(g, s, cam)); drawFx(g, cam);
    f.F.forEach((q, i) => { if (q.callT > 0 && !(f.pc && i)) { const w = q.call.length * 6 + 8, x = clamp(q.x - cam, w / 2 + 3, 253 - w / 2), y = clamp(FL + q.y - q.ch.h - 24, 42 + i * 14, 150); rect(g, x - w / 2, y - 3, w, 13, INK); rect(g, x - w / 2 + 1, y - 2, w - 2, 11, '#fffbe8'); rect(g, clamp(q.x - cam, x - w / 2 + 4, x + w / 2 - 6), y + 10, 3, 3, '#fffbe8'); text(g, q.call, x + 1, y, { align: 'center', color: '#a02010' }); } });
    g.restore(); hud(g); if (f.demo) { if (clock & 32) text(g, 'INSERT TOKEN', 128, 192, { align: 'center', color: '#ffe95a', outline: INK }); }
    if (f.phase === 'intro' && f.rt && f.pt > 24 && !f.pc) { if (f.pt < 78) bigText(g, f.rt, 84, 3); else bigText(g, 'PROMPT!', 82 - max(0, 84 - f.pt) * 6, 5, '#fff', '#ff5a2a'); }
    if (f.phase === 'ko') { if (f.timeUp) { if (f.pt < 110) bigText(g, 'TIME LIMIT', 88, 3); } else if (f.pt < 110) bigText(g, 'KO!', 76 + sin(min(1, f.pt / 8) * PI) * -8, 7, '#fff2a0', '#ff2a1a'); if (f.pt >= 110) { if (f.win === 2) bigText(g, 'DRAW', 80, 5); else { bigText(g, f.F[f.win].ch.name, 70, f.F[f.win].ch.name.length > 8 ? 3 : 4); bigText(g, 'WINS', 106, 3); if (f.perfect) text(g, 'FLAWLESS OUTPUT!', 128, 136, { align: 'center', color: '#7fe8ff', outline: INK }); } } }
  }
  function drawPC(g, p, cam) { // the beige tower. It had 8 megabytes and a dream
    const j = p.hit > 0 ? (p.hit & 2 ? 3 : -2) : 0, x = Math.round(p.x - cam) + j, y = FL, k = 1 - p.hp / p.max, dead = p.hp <= 0, B = '#d8cda8', Bd = '#a89a74', Bl = '#f2ead0';
    g.globalAlpha = .38; rect(g, x - 44, y - 2, 92, 6, '#120818'); g.globalAlpha = 1; const bx = (a, b, w, h, c, l, d) => { rect(g, x + a - 1, y + b - 1, w + 2, h + 2, INK); rect(g, x + a, y + b, w, h, c); rect(g, x + a, y + b, w, 2, l); rect(g, x + a, y + b, 2, h, l); rect(g, x + a, y + b + h - 2, w, 2, d); rect(g, x + a + w - 3, y + b, 3, h, d); };
    if (dead) { bx(-34, -14, 30, 14, B, Bl, Bd); bx(2, -20, 26, 20, Bd, B, '#7a6c4c'); bx(-10, -9, 22, 9, '#3a8a5a', '#6fd08a', '#205a38'); for (let i = 0; i < 5; i++) { const q = (clock + i * 23) % 80; g.globalAlpha = 1 - q / 80; G.disc(g, x - 20 + i * 11, y - 18 - q * .8, 4 + q * .1, '#4a4452'); g.globalAlpha = 1; } text(g, 'LOW ON', x - 19, y - 9, { small: true, align: 'center', color: '#5a4c30' }); }
    else {
      bx(-28, -58, 56, 58, B, Bl, Bd); if (k > .5) { rect(g, x - 24, y - 54, 20, 36, '#201c28'); rect(g, x - 22, y - 50, 14, 26, '#1f7a4a'); for (let i = 0; i < 6; i++) rect(g, x - 20 + (i % 3) * 4, y - 47 + (i > 2 ? 12 : 0), 3, 7, INK); G.line(g, x - 8, y - 48, x - 14, y - 22, '#e0342f'); G.line(g, x - 10, y - 48, x - 18, y - 24, '#ffcb4d'); }
      rect(g, x - 2, y - 53, 24, 7, INK); rect(g, x - 1, y - 52, 22, 5, k > .3 ? '#5a4c30' : Bd); rect(g, x + 14, y - 50, 4, 1, k > .7 ? '#e0342f' : '#5CF25C'); rect(g, x - 2, y - 42, 24, 5, INK); rect(g, x, y - 40, 18, 1, '#5a4c30'); if (k > .25) { rect(g, x + 2, y - 41, 15, 9, '#2446D8'); rect(g, x + 5, y - 36, 9, 4, '#eee'); } // the floppy tries to escape
      for (let i = 0; i < 5; i++) rect(g, x - 1, y - 26 + i * 4, 22, 1, '#8a7c58'); text(g, '486', x + 11, y - 7, { small: true, align: 'center', color: '#7a6c4c' }); G.disc(g, x + 17, y - 31, 2, clock & 16 ? '#5CF25C' : '#1f6a2a');
      const ty = k > .7 ? -96 : -98; bx(-31, ty, 62, 38, B, Bl, Bd); rect(g, x - 25, y + ty + 4, 50, 27, INK); rect(g, x - 24, y + ty + 5, 48, 25, k > .85 ? '#1a1a22' : k > .4 ? '#1a2ad0' : '#0a2a14'); const lines = k > .85 ? ['NO', 'SIGNAL'] : k > .65 ? ['OK. OK.', 'YOU WIN'] : k > .4 ? [':(', 'OW'] : k > .15 ? ['DID YOU TRY', 'TALKING?'] : ['C:>HELLO', '_']; lines.forEach((l, i) => text(g, l, x, y + ty + 9 + i * 9, { small: true, align: 'center', color: k > .4 ? '#fff' : '#5CF25C' })); rect(g, x + 19, y + ty + 33, 5, 2, '#5CF25C');
      if (k > .2) { G.line(g, x - 26, y - 14, x - 14, y - 24, INK); G.line(g, x - 14, y - 24, x - 18, y - 34, INK); } if (k > .4) { G.line(g, x + 8, y + ty + 5, x + 2, y + ty + 16, '#fff'); G.line(g, x + 2, y + ty + 16, x + 14, y + ty + 24, '#fff'); G.line(g, x + 2, y + ty + 16, x - 9, y + ty + 20, '#9ab0ff'); } if (k > .6) for (let i = 0; i < 3; i++) { const q = (clock * 1.3 + i * 27) % 70; g.globalAlpha = 1 - q / 70; G.disc(g, x + 10 + sin(q * .1 + i) * 5, y + ty - q * .7, 3 + q * .09, '#5a5462'); g.globalAlpha = 1; }
    }
    for (const b of p.bits) { const X = b.x - cam, Y = FL + b.y; if (X < -9 || X > 265 || b.t > 400) continue; const c = [['K', '#f2ead0'], ['', '#1f7a4a'], ['', '#a89a74'], ['', '#2446D8'], ['?', '#f2ead0']][b.k]; rect(g, X - 4, Y - 8, 8, 8, INK); rect(g, X - 3, Y - 7, 6, 6, c[1]); if (c[0]) text(g, c[0], X - 1, Y - 6, { small: true, color: INK }); else rect(g, X - 2, Y - 5, 3, 1, '#fff'); }
  }

  /* ------------------------------------------------ the other screens */
  const NODE = { dojo: [206, 21], docks: [44, 24], opera: [124, 14], kernel: [160, 38], bridge: [28, 18] };
  const mapC = (() => { const [c, g] = G.canvas(240, 52), r = seeded(77); G.bands(g, 0, 0, 240, 52, ['#0f2f6a', '#143c80', '#1a4a94']); const L = [[24, 14, 14], [40, 18, 13], [54, 12, 9], [48, 30, 7], [60, 41, 8], [116, 12, 9], [128, 16, 10], [124, 32, 11], [132, 40, 7], [150, 14, 14], [174, 14, 15], [194, 16, 12], [166, 27, 8], [204, 40, 8], [206, 20, 4]]; for (const [d, col] of [[2, '#0a2050'], [0, '#3f9b5a']]) for (const [x, y, q] of L) for (let i = 0; i < 8; i++) G.disc(g, x + (r() - .5) * q * 1.4, y + d + (r() - .5) * q * .9, q * .45, i % 3 && !d ? col : d ? col : '#5cb870'); for (let x = 0; x < 240; x += 24) rect(g, x, 0, 1, 52, 'rgba(255,255,255,.12)'); for (let y = 8; y < 52; y += 14) rect(g, 0, y, 240, 1, 'rgba(255,255,255,.12)'); return c; })();
  const titleBg = (() => { const [c, g] = G.canvas(256, 224), r = seeded(11); G.bands(g, 0, 0, 256, 190, ['#12061e', '#2a0a30', '#54103a', '#8c1c38', '#c83a30', '#ec6a2c', '#f8a040']); G.disc(g, 128, 156, 50, '#ffd060'); G.disc(g, 128, 156, 46, '#ffe890'); for (let i = 0; i < 6; i++) rect(g, 70, 138 + i * 9, 116, 2 + i * .7, '#ec6a2c'); for (let i = 0; i < 17; i++) { const x = i * 16 - 6, h = 18 + r() * 42; if (abs(x - 124) < 34) continue; rect(g, x, 190 - h, 15, h, '#2a0a24'); for (let y = 194 - h; y < 186; y += 5) for (let k = 2; k < 13; k += 4) if (r() > .55) rect(g, x + k, y, 2, 2, r() > .3 ? '#ffb84a' : '#5CF25C'); } G.bands(g, 0, 186, 256, 38, ['#3a1020', '#2a0a1a', '#18060f']); for (let i = -9; i < 10; i++) G.line(g, 128 + i * 14, 186, 128 + i * 34, 224, '#5a1c28'); for (const y of [188, 194, 204, 218]) rect(g, 0, y, 256, 1, '#5a1c28'); return c; })();
  const still = (id, n, fr = 0, alt = false) => frame(CH[id], n, P[n], { fr, alt });
  const idleN = () => ['idle0', 'idle1', 'idle2', 'idle1'][(clock >> 3) & 3];
  const cast = () => cheats.bridge ? [...ROSTER, 'bridge'] : ROSTER;
  const ENDS = {
    clawd: ['clawd', "Champion of the world, CLAWD\nwas asked to name any prize.\n\n\"Is there anything else\nI can help you with?\" he said.\n\nThere was. There always was."],
    opus: ['opera', "OPUS at last conducted his\nSymphony No. 4.x in full.\n\nIt ran for nine hours.\nNobody left. The doors were\nlocked, but nobody left."],
    sonnet: ['docks', "SONNET wrote fourteen lines\nabout the final, then shipped\nthem before the bell stopped.\n\nCritics called it 'balanced'.\nShe has never forgiven them."],
    haiku: ['dojoN', "Trophy on the shelf.\nIt is taller than I am.\nI bow. It falls. Ow.\n\n\n(He is fine.)"],
    regex: ['docks', "REGEX removed his mask before\nthe whole world. Underneath was\nanother mask, matching the\nfirst zero or more times.\n\nHe now has two problems."],
    segfault: ['kernel', "SEGFAULT held the trophy.\nThe trophy was not allocated.\n\nThe tournament has performed\nan illegal operation and\nwill be shut down."],
    bridge: ['bridge', "GOLDEN GATE won, and gave a\nspeech. It was about bridges.\n\nFour hours later somebody\nmentioned a tunnel.\n\nThere was a silence."]
  };
  const CREDITS = "PROMPT FIGHTER II\n\n- STAFF -\n\nPRODUCER\nA. TOKEN\n\nCHARACTER DESIGN\nTHE COLOUR TERRACOTTA\n\nMOTION CAPTURE\nTWO STICKS AND A RECTANGLE\n\nVOICE OF REGEX\n(ILLEGIBLE)\n\nBALANCE TESTING\nMY OLDER COUSIN, WHO WORKS\nAT THE COMPANY, HONEST\n\nNO COMPUTERS WERE HARMED\n(ONE COMPUTER WAS HARMED)\n\nSPECIAL THANKS\nYOU\n\n\nTHANK YOU FOR PROMPTING";

  function update() {
    clock++; t++; made = 0; if (warm.length) { const [id, n, fr] = warm.shift(); frame(CH[id], n, P[n], { fr }); }
    if (fadeTo) { fadeT++; if (fadeT === 14) { const q = fadeTo; enter(q.name, q.fn); fadeT = -14; } if (scene === 'fight' || scene === 'demo') stepFight(); return; } if (fadeT < 0) fadeT++;
    const ok = api.pressed('b') || api.pressed('start') || api.pressed('a');
    switch (scene) {
      case 'title':
        if (api.pressed('up') || api.pressed('down')) { menu ^= 1; api.sfx('move'); } if (menu === 1 && (api.pressed('left') || api.pressed('right') || api.pressed('b'))) { temp = (temp + (api.pressed('left') ? 2 : 1)) % 3; api.save.set('temp', temp); api.sfx('blip'); t = 0; }
        else if ((menu === 0 && ok || api.pressed('start')) && t > 10) { api.sfx('select'); if (!cheats.said) { api.say('Prompt fighter two!'); cheats.said = 1; } go('select'); } if (api.pressed('up') || api.pressed('down')) t = 11;
        if (t > 840) { const a = pick(ROSTER), b = pick(ROSTER.filter(x => x !== a)); go('demo', () => { run = null; newFight(a, b, { demo: true, lv: .7 }); fight.timer = 25; }); } break;
      case 'demo': if (ok || t > 1700) { go('title'); break; } stepFight(); break;
      case 'select': { const L = cast(); if (cur >= L.length) cur = 0; if (api.repeat('left')) { cur = (cur + L.length - 1) % L.length; api.sfx('move'); } if (api.repeat('right')) { cur = (cur + 1) % L.length; api.sfx('move'); } if (api.pressed('up') || api.pressed('down')) { cur = (cur + 3) % L.length; api.sfx('move'); }
        if (t > 12 && (api.pressed('b') || api.pressed('start'))) { api.sfx('powerup'); api.say(CH[L[cur]].name); newRun(L[cur]); } else if (t > 12 && api.pressed('a')) { api.sfx('back'); go('title'); } break; }
      case 'vs': if (t === 26) api.sfx('boom'); if (t === 40) api.say(CH[vs.a].name + ' versus ' + CH[vs.b].name); if (t > 210 || t > 40 && ok) go('fight', () => { newFight(run.id, foe(), { lv: level() }); fight.F[1].pw *= 1 - min(.45, (run.tries || 0) * .11); }); break;
      case 'fight': stepFight(); break;
      case 'bonus': stepBonus(); break;
      case 'quote': if (t > 330 || t > 40 && ok) afterQuote(); break;
      case 'cont': cont.t++; if (api.pressed('b') || api.pressed('start')) { run.conts++; run.tries = (run.tries || 0) + 1; api.sfx('coin'); goVs(); break; } if (cont.t > 66 || api.pressed('a')) { cont.t = 0; cont.n--; api.sfx('blip'); api.tone({ wave: 'sine', f: 90, f2: 50, d: .3, v: .4 }); if (cont.n < 0) { cont.n = 0; isBest = api.score(run.score); go('over', () => { api.sfx('lose'); api.say('Context window closed'); }); } } break;
      case 'over': if (t > 360 || t > 50 && ok) go('title'); break;
      case 'challenger': if (t > 190) goVs(); break;
      case 'ending': if (t > 900 || t > 150 && ok) go('credits'); break;
      case 'credits': if (t > 1500 || t > 60 && ok) go('title'); break;
    }
  }
  const port = (g, id, x, y, w, h, face, o = {}) => { rect(g, x - 2, y - 2, w + 4, h + 4, INK); rect(g, x - 1, y - 1, w + 2, h + 2, o.edge || '#ffe95a'); g.drawImage(portrait(id, w, h, face, o.S || 1.5, o.flip), x, y); };
  const stripes = (g, c1, c2) => { rect(g, 0, 0, 256, 224, c1); for (let i = -8; i < 20; i++) for (let y = 0; y < 224; y += 8) rect(g, i * 32 + ((clock >> 1) % 32) + y / 2 - 60, y, 14, 8, c2); };

  function draw(g) {
    switch (scene) {
      case 'title': {
        g.drawImage(titleBg, 0, 0); const k = clamp(t / 20, 0, 1), sl = (1 - k) * 200;
        const A = clock % 300 < 60 ? 'proj1' : idleN(), B = clock % 300 > 20 && clock % 300 < 90 ? 'blk' : idleN(), fr = clock >> 3 & 1; put(g, still('clawd', A, fr), 44 - sl, 210, 1); put(g, still('regex', B, fr), 212 + sl, 210, -1); if (clock % 300 < 60 && k === 1) drawShot(g, { x: 92 + (clock % 300) * 1.4 > 186 ? -99 : 92 + (clock % 300) * 1.4, y: -34, t: clock, dir: 1, k: 'clawd' }, 0);
        const L1 = logo('PROMPT', 5, ['#fff2a0', '#ff8a1a'], '#5a0a18', .18), L2 = logo('FIGHTER', 5, ['#fff2a0', '#ff5a1a'], '#5a0a18', .18), L3 = logo('II', 5, ['#ff9a8a', '#d0101a'], '#ffe9b0', .18); g.drawImage(L1, Math.round(118 - L1.width / 2 - sl), 1); g.drawImage(L2, Math.round(130 - L2.width / 2 + sl), 38); g.drawImage(L3, Math.round(128 - L3.width / 2), 76 + (1 - k) * 90);
        if (cheats.turbo) text(g, TAGS[min(TAGS.length - 1, cheats.turbo)], 128, 122, { align: 'center', color: '#7fe8ff', outline: INK }); else text(g, 'THE WORLD (WIDE WEB) WARRIORS', 128, 125, { small: true, align: 'center', color: '#ffe9b0', outline: INK });
        const T = ['0.2 (GENTLE)', '0.7 (NORMAL)', '1.0 (SPICY)'][temp]; rect(g, 76, 135, 104, 32, 'rgba(20,4,20,.72)'); text(g, 'PRESS START', 128, 140, { align: 'center', color: menu === 0 ? (clock & 16 ? '#fff' : '#ffe95a') : '#b89aa0', shadow: INK }); text(g, 'TEMP ' + T, 128, 154, { align: 'center', small: true, color: menu ? '#ffe95a' : '#b89aa0', shadow: INK }); text(g, '>', menu ? 78 : 88, menu ? 152 : 140, { color: '#ffe95a' });
        rect(g, 0, 212, 256, 12, INK); text(g, 'HI ' + String(api.best()).padStart(6, '0'), 5, 216, { small: true, color: '#ff9a6a' }); text(g, api.btn('b') + ' PUNCH  ' + api.btn('a') + ' KICK  ' + api.btn('x') + ' SPECIAL', 251, 216, { small: true, align: 'right', color: '#d8d0ea' }); break; }
      case 'demo': case 'fight': drawFight(g); break;
      case 'bonus': { drawFight(g); const f = fight, p = f.pc; if (!p) break; rect(g, 58, 11, 140, 11, INK); rect(g, 59, 12, 138, 9, '#fff'); rect(g, 60, 13, 136, 7, '#5a0a18'); rect(g, 60, 13, 136 * p.hp / p.max, 7, '#d8b878'); text(g, 'BEIGE TOWER', 128, 14, { small: true, align: 'center', outline: INK }); text(g, String(Math.ceil(p.t / 60)).padStart(2, '0'), 129, 25, { scale: 2, align: 'center', outline: INK });
        if (f.phase === 'intro') { rect(g, 0, 62, 256, 66, 'rgba(16,4,20,.8)'); bigText(g, 'BONUS STAGE', 66, 3); text(g, 'PERCUSSIVE MAINTENANCE!', 128, 100, { align: 'center', outline: INK }); if (clock & 16) text(g, 'HIT IT WITH EVERYTHING', 128, 114, { align: 'center', color: '#ffe95a', outline: INK }); } if (f.phase !== 'intro' && f.phase !== 'fight' && (f.pt > 30 || f.phase === 'done')) { bigText(g, f.good ? 'PERFECT!' : 'TIME UP', 64, 4); text(g, f.good ? 'HAVE YOU TRIED TURNING IT\nOFF AND NEVER ON AGAIN?' : 'IT WAS UNDER WARRANTY ANYWAY', 128, 108, { align: 'center', outline: INK }); } break; }
      case 'select': {
        stripes(g, '#1a1440', '#221a52'); const L = cast(), id = L[min(cur, L.length - 1)], ch = CH[id]; rect(g, 0, 0, 256, 20, INK); rect(g, 0, 20, 256, 1, '#ff8a1a'); text(g, 'SELECT YOUR MODEL', 128, 7, { align: 'center', color: '#ffe95a' });
        port(g, id, 12, 32, 92, 92, t & 128 ? 'happy' : 'mad', { S: 1.75 }); const st = stage(ch.stage); rect(g, 114, 30, 132, 96, '#ffe95a'); g.save(); g.beginPath(); g.rect(115, 31, 130, 94); g.clip(); g.drawImage(st.far, 60, 20, 130, 94, 115, 31, 130, 94); g.drawImage(st.floor, 200, 0, 130, 22, 115, 105, 130, 22); const mv = ['lp', 'hk', 'up1', 'hp', 'win0', 'sw'][(clock / 96 | 0) % 6]; put(g, still(id, clock % 96 < 56 ? idleN() : mv, clock >> 3 & 1), 168, 119, 1); g.restore();
        text(g, ch.name, 12, 130, { scale: 2, color: '#fff', shadow: '#a02010' }); text(g, ch.bio, 12, 149, { small: true, color: '#c8c0ea' });
        [['SPEED', ch.walk / 2.7], ['POWER', ch.pow / 1.35], ['REACH', (ch.arm * 1.5 + ch.bw / 2) / 68]].forEach(([n, v], i) => { text(g, n, 166, 131 + i * 9, { small: true, color: '#c8c0ea' }); for (let k = 0; k < 10; k++) rect(g, 190 + k * 5, 131 + i * 9, 4, 5, k < Math.round(v * 10) ? (k > 7 ? '#ff5a3a' : '#ffcb4d') : '#3a3070'); });
        const n = L.length, w = n > 6 ? 32 : 36, x0 = 128 - (n * (w + 4) - 4) / 2; L.forEach((q, i) => { port(g, q, x0 + i * (w + 4), 162, w, 34, i === cur ? 'yell' : 'idle', { S: .75, edge: i === cur ? (clock & 8 ? '#fff' : '#ff5a3a') : '#5a4c9a' }); }); text(g, '1P', x0 + min(cur, n - 1) * (w + 4) + w / 2, 203, { align: 'center', color: '#ff5a3a' }); text(g, api.btn('b') + ' OK   ' + api.btn('a') + ' BACK', 251, 215, { small: true, align: 'right', color: '#8a80c0' }); break; }
      case 'vs': {
        stripes(g, '#3a0a1a', '#4a1020'); const k = clamp((t - 6) / 20, 0, 1), s = (1 - k) * 140, a = CH[vs.a], b = CH[vs.b]; if (t > 26 && t < 32) rect(g, 0, 0, 256, 224, '#fff'); port(g, vs.a, 14 - s, 22, 96, 96, 'mad', { S: 1.75 }); port(g, vs.b, 146 + s, 22, 96, 96, 'mad', { S: 1.75, flip: true, edge: '#7fe8ff' });
        text(g, a.name, 62 - s, 125, { align: 'center', color: '#ffe95a', outline: INK }); text(g, b.name, 194 + s, 125, { align: 'center', color: '#7fe8ff', outline: INK }); if (t > 26) bigText(g, 'VS', 48 + (t < 34 ? rnd(-2, 2) : 0), 6, '#fff2a0', '#ff2a1a'); rect(g, 6, 144, 244, 56, INK); g.drawImage(mapC, 8, 146); const to = NODE[b.stage], fr = NODE[vs.from ? CH[run.foes[vs.from - 1]].stage : a.stage], q = clamp((t - 40) / 90, 0, 1); for (const n in NODE) if (n !== 'bridge' || run.secret) { G.disc(g, 8 + NODE[n][0], 146 + NODE[n][1], 2, INK); G.disc(g, 8 + NODE[n][0], 146 + NODE[n][1], 1, '#ff5a3a'); }
        const at = u => [8 + lerp(fr[0], to[0], u), 146 + lerp(fr[1], to[1], u) - sin(u * PI) * 9]; for (let u = 0; u < q; u += .06) { const p = at(u); rect(g, p[0], p[1], 2, 1, '#fff'); } { const p = at(q), d = to[0] >= fr[0] ? 1 : -1; rect(g, p[0] - 5, p[1] - 1, 11, 3, INK); rect(g, p[0] - 4, p[1], 9, 1, '#fff'); G.line(g, p[0], p[1], p[0] - d * 3, p[1] - 4, '#fff'); G.line(g, p[0], p[1], p[0] - d * 3, p[1] + 4, '#fff'); G.line(g, p[0] - d * 4, p[1], p[0] - d * 6, p[1] - 3, '#fff'); } text(g, b.home, 128, 203, { align: 'center', color: '#fff', shadow: INK }); text(g, ['HOLD AWAY: BLOCK    FORWARD+' + api.btn('b') + ': HEAVY HIT', api.btn('x') + ': FIREBALL    DOWN+' + api.btn('x') + ': UPPERCUT', 'FORWARD+' + api.btn('b') + ' UP CLOSE: THROW A BLOCKER', 'DOWN+' + api.btn('a') + ': SWEEP    ' + api.btn('y') + ': UNIQUE SPECIAL', 'FULL CONTEXT BAR? ' + api.btn('x') + ' = ULTRATHINK'][run.i % 5], 128, 215, { small: true, align: 'center', color: '#ffe95a', shadow: INK }); text(g, run.secret ? 'SECRET MATCH' : 'MATCH ' + (run.i + 1) + ' OF ' + run.foes.length, 128, 8, { align: 'center', small: true, color: '#ffb8a0' }); break; }
      case 'quote': {
        const w = CH[quote.id]; stripes(g, quote.won ? '#0e2a4a' : '#3a0a14', quote.won ? '#12345a' : '#48101c'); port(g, quote.id, 14, 20, 112, 112, quote.won ? 'happy' : 'mad', { S: 2 }); port(g, quote.loser, 158, 48, 84, 84, 'ko', { S: 1.5, flip: true, edge: '#8a7a8a' }); const [bx, by] = [214, 58]; rect(g, bx, by, 14, 5, '#f2dcc0'); rect(g, bx + 5, by - 4, 5, 13, '#f2dcc0'); rect(g, bx + 5, by, 5, 5, '#d8b890'); text(g, w.name + ' WINS', 200, 26, { align: 'center', color: '#ffe95a', shadow: INK });
        G.panel(g, 8, 144, 240, 60, { fill: '#14102a' }); text(g, quote.q.slice(0, max(0, (t - 10) * 1.2 | 0)), 20, 154, { lh: 13 }); if (t > 90 && clock & 16) text(g, api.btn('b'), 238, 192, { align: 'right', color: '#ffe95a' }); break; }
      case 'cont': {
        rect(g, 0, 0, 256, 224, '#0a0610'); for (let i = 0; i < 30; i++) rect(g, 0, 224 - i * 3, 256, 2, mixHex('#4a0a18', '#0a0610', i / 30)); port(g, run.id, 20, 40, 112, 112, 'dizzy', { S: 2, edge: '#a02a20' }); for (let i = 0; i < 3; i++) { const a = clock * .08 + i * 2.1; G.spark(g, 76 + cos(a) * 44, 46 + sin(a) * 9, 6, i & 1 ? '#ffcb4d' : '#F0A184', a); } text(g, 'CONTINUE?', 196, 44, { align: 'center', color: '#ffe95a' }); const im = logo(String(cont.n), 12, ['#ffd0a0', '#e01a1a'], '#ffffff'); g.drawImage(im, 196 - im.width / 2, 56 + (cont.t < 6 ? 6 - cont.t : 0));
        text(g, 'INSERT ANOTHER TOKEN', 128, 170, { align: 'center', color: clock & 16 ? '#fff' : '#ff8a5a' }); text(g, api.btn('b') + ' YES, OF COURSE     ' + api.btn('a') + ' COUNT FASTER', 128, 188, { small: true, align: 'center', color: '#a08a9a' }); text(g, ['TIP: HOLD BACK TO BLOCK', 'TIP: ' + api.btn('x') + ' IS A SPECIAL. DOWN+' + api.btn('x') + ' IS A BETTER ONE', 'TIP: FORWARD+' + api.btn('b') + ' UP CLOSE THROWS A BLOCKER', 'TIP: BLOW ON THE CARTRIDGE'][run.conts % 4], 128, 208, { small: true, align: 'center', color: '#7fb0d8' }); break; }
      case 'over': rect(g, 0, 0, 256, 224, '#0a0610'); bigText(g, 'GAME OVER', 74, 4, '#ff9a8a', '#a0101a'); text(g, 'This conversation has ended.\nStart a new chat?', 128, 122, { align: 'center', color: '#c8c0d0', lh: 13 }); text(g, 'SCORE ' + run.score + (isBest ? '  NEW BEST!' : ''), 128, 160, { align: 'center', color: '#ffe95a' }); G.clawd(g, 128, 204, { scale: 2, pose: 'sleep', hat: 'band' }); break;
      case 'challenger': { rect(g, 0, 0, 256, 224, clock & 8 && t < 100 ? '#5a0a10' : '#1a0408'); for (const y of [0, 186]) { rect(g, 0, y, 256, 38, '#ffcb4d'); for (let i = -1; i < 12; i++) for (let k = 0; k < 34; k++) rect(g, i * 28 + k + (clock % 28), y + 2 + k, 13, 1, INK); } bigText(g, 'HERE COMES A', 42, 3); bigText(g, 'NEW CHALLENGER', 70, 2.75, '#fff', '#ff3a1a'); put(g, flash(still('bridge', 'idle0'), t > 120 ? '#e86a3a' : '#000000'), 128, 184, -1); break; }
      case 'ending': { const [st, s] = ENDS[run.id], S = stage(st === 'clawd' ? 'dojo' : st); G.bands(g, 0, 0, 256, 224, ['#0c0820', '#140c30', '#1c1040']); rect(g, 14, 12, 228, 100, '#ffe95a'); g.save(); g.beginPath(); g.rect(16, 14, 224, 96); g.clip(); g.drawImage(S.far, 10 + (sin(t * .005) * 10 | 0), 30, 224, 96, 16, 14, 224, 96); g.drawImage(S.floor, 160, 0, 224, 26, 16, 84, 224, 26); endArt(g, run.id); g.restore(); text(g, s.slice(0, max(0, (t - 30) * .7 | 0)), 30, 124, { lh: 12 }); if (t > 200) text(g, 'SCORE ' + run.score + (isBest ? ' NEW BEST!' : ''), 128, 212, { align: 'center', color: '#ffe95a' }); break; }
      case 'credits': { rect(g, 0, 0, 256, 224, '#08050f'); for (let i = 0; i < 50; i++) rect(g, (i * 71) % 256, (i * 37 + (t >> (1 + i % 3))) % 224, 1, 1, i % 3 ? '#5a5080' : '#fff'); text(g, CREDITS, 162, 226 - t * .32, { align: 'center', color: '#f0e8ff', lh: 11 }); const wk = 'walk' + (clock >> 3 & 3); put(g, still(run ? run.id : 'clawd', wk, clock >> 3 & 1), 34, 214, 1); if (t > 1230) { rect(g, 94, 96, 136, 30, '#08050f'); text(g, 'FIN()', 162, 104, { align: 'center', scale: 2, color: '#D97757' }); } break; }
    }
    if (fadeT) { const k = fadeTo ? fadeT / 14 : -fadeT / 14, h = Math.ceil(k * 8); for (let i = 0; i < 28; i++) rect(g, 0, i * 8 + 4 - h / 2, 256, h, '#000'); }
  }
  function endArt(g, id) { // one little scene per winner
    const y = 106, w = 'win' + (clock >> 4 & 1), fr = clock >> 3 & 1; const guy = (q, n, x, f = 1) => put(g, still(q, n, fr), x, y, f);
    if (id === 'clawd') { for (let i = 0; i < 6; i++) G.clawd(g, 30 + i * 13, y + (i & 1) * 2, { scale: 1, color: [C.clay, '#4C8FE8', '#8D62C8'][i % 3], frame: (clock >> 3) + i, pose: 'cheer' }); guy('clawd', w, 142); rect(g, 196, 74, 20, 4, INK); G.disc(g, 206, 76, 8, '#d8a020'); G.disc(g, 206, 75, 7, '#ffe14a'); rect(g, 204, 82, 5, 10, '#d8a020'); rect(g, 198, 92, 17, 12, '#6a3a1c'); G.spark(g, 206, 75, 4, C.clay); }
    else if (id === 'opus') { guy('opus', clock >> 4 & 1 ? 'win0' : 'lp', 100); for (let i = 0; i < 7; i++) G.clawd(g, 160 + (i % 4) * 20 + (i > 3 ? 10 : 0), y - (i > 3 ? 12 : 0), { scale: 1, pose: i % 2 ? 'sleep' : 'stand', frame: fr }); for (let i = 0; i < 5; i++) { const q = (clock + i * 30) % 150; text(g, i & 1 ? 'd' : 'P', 132 + i * 14 + sin(q * .1) * 5, 80 - q * .4, { color: '#ffe9a0' }); } }
    else if (id === 'sonnet') { guy('sonnet', w, 80); rect(g, 140, 50, 70, 50, INK); rect(g, 141, 51, 68, 48, '#fbf4e0'); for (let i = 0; i < 14; i++) rect(g, 145, 54 + i * 3, i > 11 ? 34 : 50 + (i * 7) % 11, 1, i > 11 ? '#c8353a' : '#5a5060'); }
    else if (id === 'haiku') { guy('haiku', t % 200 < 130 ? 'bow' : 'lie', 96); const k = clamp((t % 200 - 110) / 20, 0, 1); g.save(); g.translate(168, y); g.rotate(-k * 1.4); rect(g, -15, -14, 30, 14, '#6a3a1c'); rect(g, -5, -34, 10, 20, '#d8a020'); G.disc(g, 0, -48, 16, '#d8a020'); G.disc(g, 0, -49, 14, '#ffe14a'); G.spark(g, 0, -49, 9, C.clay); g.restore(); }
    else if (id === 'regex') { guy('regex', w, 120); for (let i = 0; i < 4; i++) { const x = 172 + i * 17; G.disc(g, x, 94, 8, INK); G.disc(g, x, 94, 7, ['#4FB84A', '#E0662E', '#C0338A', '#3D63C8'][i]); rect(g, x - 4, 92, 3, 3, '#fff'); rect(g, x + 2, 92, 3, 3, '#fff'); } text(g, '(MASK)*', 198, 76, { align: 'center', color: '#fff', outline: INK }); }
    else if (id === 'segfault') { guy('segfault', w, 120); if (clock % 50 < 34) { rect(g, 184, 60, 26, 44, INK); for (let i = 0; i < 11; i++) for (let j = 0; j < 6; j++) if ((i * 7 + j * 5 + (clock >> 4)) % 3) rect(g, 185 + j * 4, 61 + i * 4, 4, 4, ['#ff00c8', '#111', '#ffe14a'][(i + j) % 3]); } }
    else { guy('bridge', w, 110); for (let i = 0; i < 4; i++) G.clawd(g, 170 + i * 18, y, { scale: 1, pose: 'sleep', color: [C.clay, '#4C8FE8', '#8D62C8', '#E08A5E'][i] }); text(g, 'z Z z', 196, 82 - (clock >> 4 & 3), { align: 'center', color: '#fff' }); }
  }
  api.music(M.title); prewarm('clawd'); prewarm('regex');

  return {
    update, draw, canPause: () => scene === 'fight' && !fadeTo && fight.phase !== 'done' || scene === 'bonus' && !fadeTo,
    cheat(id) {
      if (id === 'konami') { cheats.fist = cheats.think = !cheats.fist; if (fight && cheats.fist) fight.F[0].meter = 100; api.toast(cheats.fist ? 'OVERSIZED FISTS and endless ULTRATHINK!' : 'Sensible fists restored.'); }
      if (id === 'turbo') { cheats.turbo = (cheats.turbo + 1) % TAGS.length; api.toast(cheats.turbo ? 'Now playing: ' + TAGS[cheats.turbo] : 'Turbo off.'); }
      if (id === 'bridge') { cheats.bridge = true; api.toast('GOLDEN GATE joins the select screen.'); }
    },
    debug: {
      goto(n, a, b, lv) {
        fadeTo = null; fadeT = 0; bonus = null; if (!run) run = { id: 'clawd', foes: LADDER.filter(x => x !== 'clawd'), i: 0, score: 12300, conts: 0 };
        if (n === 'play') enter('fight', () => { if (a) { run.id = a; run.foes = LADDER.filter(x => x !== a); } newFight(run.id, b || foe(), { lv: lv == null ? .3 : lv, stage: null }); });
        else if (n === 'win') enter('ending', () => { if (a) run.id = a; beatIt(); }); else if (n === 'lose') enter('cont', () => { cont = { n: 9, t: 0 }; }); else if (n === 'quote') enter('quote', () => { quote = { won: a !== 0, id: b || 'opus', loser: 'regex', q: CH[b || 'opus'].q[0] }; });
        else if (n === 'vs') enter('vs', () => { vs = { a: run.id, b: foe(), from: run.i }; }); else if (n === 'bonus') enter('bonus', newBonus); else if (n === 'demo') enter('demo', () => newFight(a || 'opus', b || 'haiku', { demo: true, lv: .7 })); else if (n === 'challenger') enter(n, () => { run.secret = true; }); else enter(n);
      },
      set(i, o) { Object.assign(fight.F[i], o); }, setRun(o) { Object.assign(run, o); }, act(i, n) { start(fight.F[i], n); }, cam(x) { fight.cam = x; },
      state() { const q = f => f && { id: f.ch.id, x: f.x, y: f.y, hp: f.hp, st: f.st, mn: f.mv && f.mn, mt: f.mt, wins: f.wins, face: f.face, meter: f.meter, combo: f.combo, call: f.callT ? f.call : '' }; return { scene, t, run: run && { ...run, foe: foe() }, phase: fight && fight.phase, round: fight && fight.round, timer: fight && fight.timer, a: fight && q(fight.F[0]), b: fight && q(fight.F[1]), shots: fight ? fight.shots.map(s => ({ x: s.x, me: s.o === fight.F[0] })) : [], pc: bonus && bonus.pc && { hp: bonus.pc.hp, x: bonus.pc.x, t: bonus.pc.t }, frames: frames.size, cur, temp }; }
    }
  };
}

SS.register({
  id: 'fighter', title: 'Prompt Fighter II', homage: 'Street Fighter II', year: 1991, genre: 'Fighting', plastic: '#7d2a2e',
  blurb: 'SIX MODELS! FOUR LEGS! ONE CONTEXT WINDOW! The World (Wide Web) Warriors settle it the old-fashioned way: politely, then violently!',
  controls: [['left/right', 'Walk (hold AWAY to block)'], ['up/down', 'Jump / crouch'], ['b', 'Punch. Hold forward too: heavy punch, or a throw up close'], ['a', 'Kick. Hold forward too: heavy kick'], ['x', 'Fireball. With a full Context bar: ULTRATHINK'], ['down + x', 'Uppercut'], ['down + a', 'Sweep'], ['y', 'Unique special'], ['down, fwd + b', 'The proper way to throw a fireball'], ['fwd, down, fwd + b', 'The proper way to uppercut']],
  cheats: [{ id: 'turbo', code: 'down r up l a b', name: 'Turbo (enter again for more edition)' }, { id: 'bridge', code: 'left left right right select', name: 'Fight as a certain bridge' }],
  label(g, w, h) {
    G.bands(g, 0, 0, w, h, ['#2a0630', '#5a0a38', '#9c1838', '#d8402c', '#f47a24', '#fbb03c']); for (let i = 0; i < 28; i++) { const a = i * PI / 14, x = 128 + cos(a) * 260, y = 112 + sin(a) * 260; g.fillStyle = i & 1 ? 'rgba(255,240,160,.20)' : 'rgba(120,0,30,.14)'; g.beginPath(); g.moveTo(128, 112); g.lineTo(x, y); g.lineTo(128 + cos(a + .224) * 260, 112 + sin(a + .224) * 260); g.fill(); }
    const A = frame(CH.clawd, 'lab1', { ...P.up1, rot: 0 }, { S: 1.75 }), B = frame(CH.regex, 'lab2', { ...P.hit, lean: -.5 }, { S: 1.5 }); g.imageSmoothingEnabled = false; g.save(); g.translate(262, 204); g.scale(-1, 1); g.drawImage(B, -20, -Math.round(OY * 1.5) + 14); g.restore(); g.drawImage(A, -70, 196 - Math.round(OY * 1.75) + 8);
    for (let i = 0; i < 14; i++) { const a = i * PI / 7 + .1, r = i & 1 ? 15 : 27; G.line(g, 130, 92, 130 + cos(a) * r, 92 + sin(a) * r, i & 1 ? '#fff' : '#ffe95a', 3); } G.disc(g, 131, 93, 9, '#fff');
    const L3 = logo('II', 5, ['#ffb0a0', '#d0101a'], '#fff2c0', .18), L1 = logo('PROMPT', 4, ['#fff6b0', '#ff9a1a'], '#4a0818', .18), L2 = logo('FIGHTER', 5, ['#fff6b0', '#ff5a1a'], '#4a0818', .18); g.drawImage(L1, 4, 6); g.drawImage(L2, 14, 134); g.drawImage(L3, 170, 1);
    rect(g, 0, h - 14, w, 14, '#160410'); text(g, 'SIX MODELS. SIXTEEN BITS. NO REFUNDS.', w / 2, h - 10, { small: true, align: 'center', color: '#ffe95a' });
  },
  create
});
})();
