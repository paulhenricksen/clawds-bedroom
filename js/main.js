/* Puts it all together: picking up cartridges, plugging them in, sitting down, and the frame loop. */
(() => {
'use strict';
const G = SS.G, R = SS.room, U = SS.ui, Snd = SS.snd, I = SS.input, $ = s => document.querySelector(s), rt = U.rt;
{ const q = matchMedia('(prefers-reduced-motion:reduce)'); SS.calm = q.matches; if (q.addEventListener) q.addEventListener('change', () => { SS.calm = q.matches; }); }
const V = (x, y, z) => new THREE.Vector3(x, y, z);
let held = null, inserted = null, busy = false, bail = false, powered = false, seatedAt = 0, plugs = SS.store.get('plugs', 0), touch = matchMedia('(pointer:coarse)').matches;
const clean = {}; // cartridges that have been blown on
const main = SS.main = new SS.Machine({ onComplete: id => SS.onComplete(id), onToast: t => U.cap(t) }); main.inputOn = false; I.touch = touch;

/* ---- tiny tweens, driven by the frame loop so nothing drifts ---- */
const tweens = new Set(); const tween = (ms, f) => new Promise(res => { if (SS.calm) ms = Math.min(ms, 60); const q = { t: 0, ms, f, res }; tweens.add(q); f(0); });
const wait = ms => tween(ms, () => {}); const smooth = k => k * k * (3 - 2 * k);
const step = dt => { for (const q of [...tweens]) { q.t += dt; const k = Math.min(1, q.t / q.ms); q.f(k); if (k >= 1) { tweens.delete(q); q.res(); } } };

/* ---- cartridges in the hand ---- */
const label = id => SS.games[id];
const world = c => { c.updateMatrixWorld(true); const p = V(0, 0, 0), q = new THREE.Quaternion(), s = V(1, 1, 1); c.matrixWorld.decompose(p, q, s); return { p, q }; };
const toScene = c => { const w = world(c); R.scene.attach(c); c.position.copy(w.p); c.quaternion.copy(w.q); };
const claim = c => { const k = c.userData.tok = (c.userData.tok || 0) + 1; return () => c.userData.tok === k; }; // whoever moved a cartridge last owns it; older flights let go
const handPose = () => { // a spot in front of your face, left of the notes on a wide window and above them on a phone
  const cam = R.cam, narrow = innerWidth <= 900 && innerHeight > 480, d = narrow ? .82 : .72, hh = Math.tan(cam.fov * Math.PI / 360) * d, ww = hh * cam.aspect, nx = narrow ? 0 : -.3, ny = narrow ? .36 : .02; const fit = Math.min(1, (narrow ? ww * 1.5 : ww * .95) / .3, hh * (narrow ? .75 : 1.15) / .21);
  const p = V(nx * ww, ny * hh, -d).applyQuaternion(cam.quaternion).add(cam.position); return { p, q: cam.quaternion, s: G.clamp(fit, .35, 1.25) };
};
const tilt = { x: 0, y: 0 }, rest = h => new THREE.Euler(...(h.rot || [-.05, 0, 0])), shade = () => { R.ren.shadowMap.needsUpdate = true; };
function pickUp(id, quiet) {
  if (busy) return; if (R.view === 'tv') standUp(true); if (held && held !== id) putBack(held); if (inserted === id) { sit(); return; }
  if (SS.flat) { launch(id); return; }
  const c = R.carts[id]; if (!c) return; if (held === id) return; claim(c); c.userData.fly = 0; held = id; toScene(c); c.userData.grab = 0; R.go('shelf', 800); shade(); if (!quiet) rt(U.fx.slide); hideIntro(); showHold(id); R.lifeLook();
}
function showHold(id) {
  const d = label(id), best = SS.store.get(id + '.best', 0); $('#hTitle').textContent = d.title; $('#hHom').textContent = id === 'bootleg' ? 'Found in a shoebox. Smells like glue.' : `A loving knock-off of ${d.homage} (${d.year})`; $('#hBlurb').textContent = d.blurb || ''; $('#hBest').textContent = SS.store.get(id + '.done') ? 'Gold star! Best score ' + best : best ? 'Best score ' + best : id === 'bootleg' ? '9999999 games. Probably.' : 'Not played yet'; $('#hBlow').textContent = 'Blow on it'; $('#hold').hidden = false; $('#tools #bBack').hidden = false; document.body.classList.add('holding'); setTimeout(() => $('#hPlay').focus({ preventScroll: true }), 30);
}
const hideHold = () => { $('#hold').hidden = true; document.body.classList.remove('holding'); };
function putBack(id) { const c = R.carts[id]; if (held === id) { held = null; hideHold(); } if (!c) return Promise.resolve(); rt(U.fx.slide); const h = c.userData.home, a = world(c), s0 = c.scale.x; const hp = h.par.localToWorld(V(h.x, h.y, h.z)), hq = h.par.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromEuler(rest(h))); c.userData.fly = 1; const mine = claim(c); return tween(480, k => { if (!mine()) return; const e = smooth(k); c.position.lerpVectors(a.p, hp, e); c.position.z += Math.sin(k * Math.PI) * .12; c.quaternion.slerpQuaternions(a.q, hq, e); c.scale.setScalar(s0 + (1 - s0) * e); }).then(() => { if (!mine()) return; c.userData.fly = 0; h.par.attach(c); c.position.set(h.x, h.y, h.z); c.rotation.copy(rest(h)); c.scale.setScalar(1); shade(); if (id === 'bootleg') c.visible = !!SS.store.get('hasBootleg'); rt(U.fx.click); }); }
const slot = up => { const p = R.console.localToWorld(V(0, .155 + up, -.03)); return p; };
async function plugIn(id) {
  if (busy) return; busy = true; bail = false; Snd.init(); hideIntro(); hideHold(); $('#bBack').hidden = true; const c = R.carts[id]; held = null; claim(c);
  if (inserted && inserted !== id) await eject(true);
  toScene(c); const a = world(c), s0 = c.scale.x, q1 = R.console.getWorldQuaternion(new THREE.Quaternion()); c.userData.fly = 1; R.go('console', 850); const hi = slot(.2), lo = slot(0);
  await tween(820, k => { const e = smooth(k); c.position.lerpVectors(a.p, hi, e); c.position.y += Math.sin(k * Math.PI) * .1; c.quaternion.slerpQuaternions(a.q, q1, e); c.scale.setScalar(s0 + (1 - s0) * e); }); await wait(90);
  await tween(210, k => { c.position.lerpVectors(hi, lo, k * k); }); rt(U.fx.thunk); inserted = id; R.lifeHop(1); await wait(260);
  plugs++; SS.store.set('plugs', plugs); const dusty = !clean[id] && (plugs === 3 || (plugs > 5 && Math.random() < .13)); // the third one always needs it
  rt(U.fx.click); await tween(120, k => { R.sw.position.z = .02 - k * .014; }); power(true, dusty); main.insert(SS.games[id]); main.power(true, { bad: dusty }); await wait(260); busy = false; U.close(true); if (bail) { bail = false; tvVol(.22); goRoom(); } else sit(); location.hash !== '#' + id && history.replaceState && safeHash(id);
  if (dusty) U.cap('Uh oh. Garbage on the screen. Eject it, blow on it, try again.', 7000);
}
const safeHash = h => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch (e) { /* sandboxed */ } };
function power(on) { if (on && !powered) rt(U.fx.crt); powered = on; R.conLed.material.color.set(on ? '#ff5a3a' : '#400'); R.led.material.color.set('#4dff6a'); }
async function eject(chain) {
  const id = inserted; if (!id) return; rt(U.fx.thunk); main.eject(); power(false); inserted = null; R.asBootleg = null; R.sw.position.z = .02; antenna(); seatUI(); const c = R.carts[id]; if (!c) return; const lo = slot(0), hi = slot(.24);
  await tween(180, k => { c.position.lerpVectors(lo, hi, k); }); c.userData.fly = 0; delete clean[id]; if (chain) return putBack(id);
}
async function ejectToHand() { if (busy || !inserted) return; busy = true; bail = false; const id = inserted; standUp(true); R.go('console', 600); $('#bBack').hidden = true; await wait(SS.calm ? 60 : 520); await eject(false); busy = false; U.close(true); pickUp(id, true); if (bail) { bail = false; goRoom(); } else U.cap('Take a deep breath...'); }
function blow() {
  if (!held) return; Snd.init(); rt(U.fx.blow); clean[held] = 1; SS.found('dust'); $('#hBlow').textContent = ['Squeaky clean', 'Science!', 'It definitely helped'][Math.random() * 3 | 0]; const c = R.carts[held]; shake = 1;
  const n = 46, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), v = []; const o = world(c).p, f = V(0, 0, -1).applyQuaternion(R.cam.quaternion); for (let i = 0; i < n; i++) { p[i * 3] = o.x + (Math.random() - .5) * .22; p[i * 3 + 1] = o.y - .09; p[i * 3 + 2] = o.z + (Math.random() - .5) * .04; v.push([(Math.random() - .5) * .5, -.05 + Math.random() * .3, f.z * .2 + (Math.random() - .5) * .4]); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ color: '#e8dcc4', size: .007, transparent: true, opacity: .9, depthWrite: false })); R.scene.add(m); let last = 0; tween(1500, k => { const dt = (k - last) * 1.5; last = k; for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) p[i * 3 + j] += v[i][j] * dt; v[i][1] -= .16 * dt; } g.attributes.position.needsUpdate = true; m.material.opacity = .9 * (1 - k); }).then(() => { R.scene.remove(m); g.dispose(); m.material.dispose(); });
}
let shake = 0;

/* ---- on the floor in front of the TV ---- */
function antenna() { if (inserted || !SS.games.antenna) return; main.insert(SS.games.antenna); main.quiet = true; main.power(true); main.quiet = false; }
function sit() { if (busy) return; if (held) putBack(held); hideIntro(); Snd.init(); SS.seated = true; seatedAt = performance.now(); document.body.classList.add('seated'); if (!SS.flat) { R.playing = !!inserted; R.go('tv', 950); R.seatClawd(true); } main.inputOn = true; I.clear(); I.enabled = true; if (main.paused) { main.paused = false; main.player.paused = false; } U.deck.stop(); tvVol(1); seatUI(); layout(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
function standUp(stay) { if (!SS.seated) return; SS.seated = false; document.body.classList.remove('seated'); main.inputOn = false; I.enabled = false; I.clear(); if (main.inst && main.inst.canPause && main.inst.canPause() && !main.paused) { main.paused = true; main.player.paused = true; } tvVol(.22); if (!SS.flat) { R.playing = false; R.seatClawd(false); if (!stay) R.go('room'); } seatUI(); layout(); }
const tvVol = v => { if (Snd.ctx) { Snd.tv.gain.setTargetAtTime(v, Snd.ctx.currentTime, .15); Snd.tvLP.frequency.setTargetAtTime(v < 1 ? 1500 : 7500, Snd.ctx.currentTime, .15); } SS.tvVol = v; }; SS.setTv = tvVol;
let keyT;
function seatUI() {
  const s = !!SS.seated; $('#seat').hidden = !s; $('#pad').hidden = !(s && touch); document.body.classList.toggle('touch', s && touch); $('#sEject').hidden = $('#sReset').hidden = $('#sBook').hidden = !inserted; $('#sChan').hidden = !!inserted; $('#bBack').hidden = s || SS.flat || (R.view === 'room' && !held); const k = $('#keys'); k.hidden = !s || touch; k.classList.remove('off'); clearTimeout(keyT); keyT = setTimeout(() => k.classList.add('off'), 11000); if (s) { const d = inserted && SS.games[inserted]; k.textContent = d ? (d.controls || []).slice(0, 5).map(([b, t]) => U.keys(b) + '  ' + t.split(/[(.:,]/)[0].trim().replace(/^(.{0,26})(\s.*)?$/, '$1')).join('\n') + '\nESC  Stand up' : 'UP/DOWN  Channel\nESC  Stand up'; }
}
SS.bootlegLaunch = (id, name) => { main.insert(SS.games[id]); main.reset(); U.cap(name + '. Hey, wait a minute...'); R.asBootleg = id; seatUI(); };
function launch(id) { if (SS.flat) { if (inserted === id) { sit(); return; } inserted = id; safeHash(id); main.insert(SS.games[id]); Snd.init(); main.power(true); sit(); } else { held = id; plugIn(id); } }
SS.launch = launch;

/* ---- finishing things ---- */
SS.onComplete = id => {
  const d = SS.games[id], ids = SS.cartIds(), n = ids.filter(x => SS.store.get(x + '.done')).length; rt(U.fx.star); if (!SS.flat) { R.refreshDone(); R.lifeHop(3); R.life.cheer = 4; R.pHat.visible = true; setTimeout(() => { if (!SS.partying) R.pHat.visible = false; }, 60000); }
  if (!d || d.hidden) { U.cap('You beat ' + (d ? d.title : 'it') + '! The batteries lasted and everything.'); return; } U.cap('Gold star! You beat ' + d.title + '. ' + (n < ids.length ? n + ' of ' + ids.length + ' on the chart.' : 'That is ALL of them. Something is stirring in the bedroom.'), 6000); if (n === ids.length) { let left = 30; const go = () => { if (SS.seated && --left > 0) setTimeout(go, 1000); else party(); }; setTimeout(go, 6500); } // let the ending finish, or start when the player stands up
};
function party() { if (SS.partying) return; SS.found('party'); if (SS.flat) { U.cap('All fifteen. Thank you for playing.'); return; } if (U.isOpen()) U.close(); standUp(); SS.partying = 1; R.lights = false; R.setMood('night'); R.disco.visible = true; R.pHat.visible = true; tween(3000, k => { R.disco.position.y = 3.2 - 1.3 * smooth(k); }); Snd.init(); U.deck.play(SS.mixtape[3].song, { restart: true }); U.cap('Fifteen gold stars.', 4200); setTimeout(() => U.cap('Thank you for playing. Thank you for blowing on the cartridges.', 5200), 4600); setTimeout(() => U.cap('Somewhere it is still Friday night, and it is your turn.', 7000), 10400); setTimeout(() => { SS.partying = 0; R.lights = true; R.setMood('night'); tween(2000, k => { R.disco.position.y = 1.9 + 1.3 * k; }).then(() => { R.disco.visible = false; }); R.party.forEach(l => { l.intensity = 0; }); U.deck.stop(); }, 34000); }
SS.party = party;

/* ---- odds and ends that need the scene ---- */
R.lifeHop = v => { if (!SS.flat) R.hopClawd(v); }; R.lifeLook = () => {};
let poke = 0, fp = 0; SS.pokeClawd = () => { poke++; rt(U.fx.squeak); R.hopClawd(1.3 + Math.random()); R.life.wave = 1.2; R.life.mode = 'idle'; R.life.wait = 3800; R.life.look = Math.atan2(R.cam.position.x - R.clawd.position.x, R.cam.position.z - R.clawd.position.z); if (poke === 10) { U.say('ok ok ok. ten boops is the daily limit'); R.life.cheer = 3; return; } U.say(poke === 1 ? 'hi!' : U.CLAWD[fp = (fp + 1 + (Math.random() * 4 | 0)) % U.CLAWD.length]); };
let shots = 0, made = 0; SS.shootHoop = () => { const b = R.hoopBall; if (b.userData.fly) return; b.userData.fly = 1; shots++; const good = Math.random() < .55 || shots === 3, a = b.position.clone(), t = V(-1.35 + (good ? 0 : .14 * (Math.random() < .5 ? -1 : 1)), 2.08, 2.22); if (good) made++; rt(U.fx.boing); if (a.z > 2.1) a.z = 2.1; tween(720, k => { b.position.lerpVectors(a, t, k); b.position.y += Math.sin(k * Math.PI) * .32; b.position.z -= Math.sin(k * Math.PI) * .6; b.rotation.x += .2; }).then(() => { rt(good ? { wave: 'noise', f: 7000, f2: 3000, d: .16, v: .25 } : U.fx.thunk); U.cap(good ? ['Swish.', 'Nothing but net. The net is also from a cereal box.', 'And the crowd (one critter) goes wild!'][made % 3] : ['Off the rim. The rim is a coat hanger.', 'Brick. Dad: "Quit throwing things up there!"'][shots % 2]); if (good && made % 3 === 0) { R.hopClawd(2); R.life.cheer = 1.5; } const p = b.position.clone(), e = V(-.7 + Math.random() * .5, .05, 1.65 + Math.random() * .2); return tween(900, k => { b.position.lerpVectors(p, e, k); b.position.y = Math.max(.05, p.y * (1 - k * k * 3.2) + Math.abs(Math.sin(k * 11)) * .35 * (1 - k)); }); }).then(() => { b.userData.fly = 0; shade(); }); };
SS.openShoebox = () => { rt(U.fx.paper); if (SS.store.get('hasBootleg')) { U.cap('Just socks now. Real ones, this time.'); return; } SS.store.set('hasBootleg', true); addBootleg(); U.cap('Under the socks: a yellow cartridge. "9999999 IN 1". Your cousin swore it was real.', 5200); held = 'bootleg'; const c = R.carts.bootleg; claim(c); c.userData.fly = 0; c.userData.grab = 0; toScene(c); c.position.set(1.4, .2, 1); R.go('shelf', 1100); showHold('bootleg'); };
const addBootleg = () => { if (SS.flat) return; const c = R.carts.bootleg; c.visible = true; if (!R.hot.includes(c)) R.addHot(c, 'cart:bootleg', '9999999 in 1'); };

/* ---- pointer ---- */
let down = null, moved = 0, pinch = 0, px = -1, py = -1, hover = null, hoverDirty = false;
const hideIntro = () => { $('#intro').classList.add('gone'); introGone = true; }; let introGone = false;
const mousePos = e => { const m = I.mouse; let uv; if (SS.flat) { const r = main.canvas.getBoundingClientRect(); uv = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; } else uv = R.screenUV(e.clientX, e.clientY); m.over = !!uv; if (uv) { m.x = uv.x * main.w; m.y = uv.y * main.h; m.moved = true; } return uv; };
function act(id, label) {
  if (id.startsWith('cart:')) { pickUp(id.slice(5)); return; } if (id === 'tv') { sit(); return; } if (held) putBack(held);
  SS.found(id); const f = SS.THINGS[id]; if (f) f(); else U.cap(label);
}
const fingers = new Map(), spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
// whatever touched the page last decides whether games say "Z" or "B", and whether the big pad shows
addEventListener('pointerdown', e => { Snd.init(); const t = e.pointerType === 'touch'; I.touch = t; if (t && !touch) { touch = true; if (SS.seated) { seatUI(); layout(); } } }, true);
addEventListener('keydown', () => Snd.init(), true);
// a fingertip is wider than a pencil: if the exact spot is empty or just furniture, look for something small right beside it
const BULKY = new Set(['bed', 'tv', 'door', 'bean', 'books']);
const pickAt = (x, y, fat) => { const h = R.pick(x, y); if (!fat || (h && !BULKY.has(h.id))) return h; for (const r of [9, 17]) for (let i = 0; i < 8; i++) { const q = R.pick(x + Math.cos(i * .785) * r, y + Math.sin(i * .785) * r); if (q && !BULKY.has(q.id)) return q; } return h; };
function bindStage() {
  const s = $('#stage'); s.addEventListener('pointerdown', e => { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); aimed = null; if (fingers.size === 2 && !SS.seated && !SS.flat) { pinch = spread(); down = null; } else if (fingers.size === 1) { down = { x: e.clientX, y: e.clientY, id: e.pointerId }; moved = 0; } try { s.setPointerCapture(e.pointerId); } catch (_) { /* synthetic */ } if (SS.seated && performance.now() - seatedAt > 700) { if (mousePos(e)) { I.mouse.down = true; I.mouse._latch = true; } } });
  s.addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; hoverDirty = true; if (SS.seated) { mousePos(e); return; } if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pinch && fingers.size === 2) { const d = spread(); R.zoomBy(pinch / Math.max(20, d)); pinch = d; return; } if (down && down.id === e.pointerId) { const dx = e.clientX - down.x, dy = e.clientY - down.y; moved += Math.abs(dx) + Math.abs(dy); down.x = e.clientX; down.y = e.clientY; if (moved > 7 && !SS.flat) { R.drag(dx, dy); s.style.cursor = 'grabbing'; } } });
  const up = e => { fingers.delete(e.pointerId); if (fingers.size < 2) pinch = 0; if (down && down.id !== e.pointerId) return; I.mouse.down = false; if (SS.flat && !SS.seated && down && moved <= 7 && e.type === 'pointerup' && introGone) { down = null; sit(); return; } if (down && moved <= 7 && !SS.seated && !busy && !SS.flat && e.type === 'pointerup') { const h = pickAt(e.clientX, e.clientY, e.pointerType === 'touch'); if (h) act(h.id, h.label); else if (held) putBack(held).then(() => 0); else if (R.view !== 'room') goRoom(); } else if (down && SS.seated && moved <= 7 && !I.mouse.over && !SS.flat && e.type === 'pointerup' && e.pointerType !== 'touch') { const h = R.pick(e.clientX, e.clientY); if (h && h.id === 'clawd') { SS.found('clawd'); SS.pokeClawd(); } } down = null; s.style.cursor = ''; };
  s.addEventListener('wheel', e => { e.preventDefault(); if (!SS.seated && !SS.flat) { hideIntro(); R.zoomBy(Math.exp(G.clamp(e.deltaY, -120, 120) * .0016)); } }, { passive: false });
  s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up); s.addEventListener('pointerleave', () => { px = -1; $('#tip').classList.remove('on'); });
}
function goRoom() { if (held) putBack(held); R.go('room'); seatUI(); $('#bBack').hidden = true; }
function escape() { if (U.close()) return; if (busy) { bail = true; return; } if (SS.seated) { standUp(); return; } if (held) { putBack(held); R.go('room'); $('#bBack').hidden = true; return; } if (R.view !== 'room') goRoom(); }
addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); escape(); return; } if (SS.seated || U.isOpen() || SS.flat || busy || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if ((e.key === 'Enter' || e.key === ' ') && aimed && !e.target.closest('button')) { e.preventDefault(); if (!e.repeat) act(aimed.userData.hot, aimed.userData.label); return; } if (e.key === '+' || e.key === '=' || e.key === '-') { R.zoomBy(e.key === '-' ? 1.15 : .87); return; } const q = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (q) { e.preventDefault(); hideIntro(); R.drag(q[0] * 45, q[1] * 30); if (!held && document.activeElement !== $('#stage')) $('#stage').focus({ preventScroll: true }); aiming = 1; } });
// arrows look around; whatever is nearest the middle gets a label, and Enter uses it
let aimed = null, aiming = 0;
const aimMid = () => { let best = null, bd = Math.min(innerWidth, innerHeight) * .2; for (const o of R.hot) { if (o === R.carts[held] || o.userData.fly) continue; const p = R.project(o, MID[o.userData.hot] || 0); if (!p.ok) continue; const d = Math.hypot(p.x - innerWidth / 2, p.y - innerHeight / 2); if (d < bd) { bd = d; best = { o, p }; } } aimed = best && best.o; const t = $('#tip'); t.classList.toggle('on', !!best); if (best) { t.textContent = best.o.userData.label + '  (Enter)'; t.style.transform = `translate(${Math.round(G.clamp(best.p.x - t.offsetWidth / 2, 8, innerWidth - t.offsetWidth - 8))}px,${Math.round(G.clamp(best.p.y - 14, 8, innerHeight - 40))}px)`; } };
const MID = { door: 1.2, tv: .4, bed: .5, bean: .3, pc: .25, lava: .2, light: .1, boombox: .12, clawd: .08, board: .14, globe: .2, phone: .1, trophy: .1, toys: .13, clock: .05 };
$('#over').addEventListener('pointerdown', e => { if (e.target.id === 'over') U.close(); });
$('#over').addEventListener('keydown', e => { if (e.key !== 'Tab') return; const f = [...$('#card').querySelectorAll('button,input,a[href]')].filter(n => n.offsetParent); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } });
const on = (id, f) => { $(id).onclick = f; };
on('#close', () => U.close()); on('#grab', () => { Snd.init(); hideIntro(); if (SS.flat) U.gameList(launch); else { R.go('shelf'); $('#bBack').hidden = false; rt(U.fx.slide); } }); on('#peek', () => { Snd.init(); hideIntro(); U.cap(touch ? 'Drag to look around. Tap anything.' : 'Drag to look around. Click anything. Really, anything.', 4200); });
on('#bBack', escape); on('#bGames', () => U.gameList(id => SS.flat ? launch(id) : pickUp(id))); on('#bFound', () => U.foundList()); on('#bMute', () => { Snd.init(); Snd.setMuted(!Snd.muted); mute(); }); const mute = () => { const b = $('#bMute'); b.textContent = Snd.muted ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', Snd.muted); $('#sMute').textContent = b.textContent; };
on('#sMute', () => { $('#bMute').onclick(); blurBtn(); }); on('#hPlay', () => held && plugIn(held)); on('#hBlow', blow); on('#hBack', () => { if (held) putBack(held); });
on('#sEject', () => { if (SS.flat) { standUp(); main.eject(); inserted = null; R.asBootleg = null; antenna(); U.gameList(launch); } else ejectToHand(); }); on('#sReset', () => { rt(U.fx.click); if (inserted) { main.insert(SS.games[inserted]); main.reset(); I.clear(); } blurBtn(); }); on('#sBook', () => { if (!inserted) return; const p = main.paused; main.inputOn = false; U.booklet(R.asBootleg && inserted === 'bootleg' ? R.asBootleg : inserted); const o = new MutationObserver(() => { if ($('#over').hidden) { o.disconnect(); if (SS.seated) { main.inputOn = true; main.paused = p; I.clear(); } blurBtn(); } }); o.observe($('#over'), { attributes: true, attributeFilter: ['hidden'] }); }); on('#sChan', () => { if (main.inst && main.inst.next) main.inst.next(); blurBtn(); }); on('#sUp', () => standUp()); const blurBtn = () => { if (document.activeElement) document.activeElement.blur(); };
document.querySelectorAll('#pad>[data-b],#mid [data-b]').forEach(b => U.holdBtn(b, b.dataset.b));
{ // the four face buttons share one patch of glass: a thumb can roll from one to the next, or lean on two at once
  const f = $('#face'), bs = [...f.querySelectorAll('[data-b]')], on = new Map(); const sync = () => { const lit = new Set([...on.values()].flat()); for (const b of bs) { const v = lit.has(b), was = b.classList.contains('on'); if (v !== was) { b.classList.toggle('on', v); I.set('touch', b.dataset.b, v); } } };
  const at = e => { const hit = bs.map(b => { const r = b.getBoundingClientRect(); return [b, Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / r.width]; }).sort((a, b) => a[1] - b[1]); const near = hit.filter(([, d]) => d < .66).map(([b]) => b); on.set(e.pointerId, near.length ? near.slice(0, 2) : hit[0][1] < .95 ? [hit[0][0]] : []); sync(); };
  const off = e => { if (on.delete(e.pointerId)) sync(); }; f.onpointerdown = e => { e.preventDefault(); try { f.setPointerCapture(e.pointerId); } catch (_) { /* synthetic */ } at(e); }; f.onpointermove = e => { if (on.has(e.pointerId)) at(e); }; f.onpointerup = f.onpointercancel = f.onlostpointercapture = off; f.oncontextmenu = e => e.preventDefault();
}
{ const d = $('#dpad'); let pid = null; const setD = e => { const r = d.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, L = Math.hypot(x, y) > .22; I.set('touch', 'left', L && x < -.32); I.set('touch', 'right', L && x > .32); I.set('touch', 'up', L && y < -.36); I.set('touch', 'down', L && y > .36); d.classList.toggle('on', L); }; const off = e => { if (e.pointerId !== pid) return; pid = null; d.classList.remove('on'); for (const b of ['left', 'right', 'up', 'down']) I.set('touch', b, 0); }; d.onpointerdown = e => { e.preventDefault(); if (pid != null) return; pid = e.pointerId; try { d.setPointerCapture(pid); } catch (_) { /* synthetic */ } setD(e); }; d.onpointermove = e => { if (e.pointerId === pid) setD(e); }; d.onpointerup = d.onpointercancel = d.onlostpointercapture = off; d.oncontextmenu = e => e.preventDefault(); }

/* ---- layout ---- */
let pr = Math.min(devicePixelRatio || 1, 2);
let dirty = false; const layout = () => { dirty = true; }; // applied at the start of a frame: resizing clears the canvas
function applyLayout() { dirty = false; const w = innerWidth, h = innerHeight; if (SS.flat) return; const port = w < h, s = SS.seated; R.safe = { bottom: s && touch && port ? $('#pad').offsetHeight : s ? 62 : 0, top: s && touch && port ? 64 : 0 }; if (s && touch && !port) R.safe = { bottom: 0, top: 0, side: $('#dpad').offsetWidth + 22 }; const cap = Math.sqrt(2.6e6 / (w * h)); R.ren.setPixelRatio(Math.max(.6, Math.min(pr, cap))); R.ren.setSize(w, h, false); R.cam.aspect = w / h; R.cam.updateProjectionMatrix(); }
addEventListener('resize', layout);

/* ---- the clock on the VCR, the glow of the TV ---- */
const drawVcr = t => { const g = R.vcrC.getContext('2d'), show = SS.vcrSet || (t / 600 | 0) % 2; g.fillStyle = '#04100c'; g.fillRect(0, 0, 128, 40); if (show) { const d = new Date(), s = SS.vcrSet ? ((d.getHours() + 11) % 12 + 1) + ':' + String(d.getMinutes()).padStart(2, '0') : '12:00'; g.font = '38px VT323,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#4dffd0'; g.fillText(s, 64, 21); } R.vcrT.needsUpdate = true; const c = R.clkC.getContext('2d'), d = new Date(); c.fillStyle = '#140404'; c.fillRect(0, 0, 128, 48); c.font = '46px VT323,monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ff4a35'; c.fillText(((d.getHours() + 11) % 12 + 1) + ':' + String(d.getMinutes()).padStart(2, '0'), 64, 26); R.clkT.needsUpdate = true; };
const [gc, gg] = (() => { const c = document.createElement('canvas'); c.width = c.height = 4; return [c, c.getContext('2d', { willReadFrequently: true })]; })(); const glow = { r: .3, g: .4, b: .6, v: 0 };
const sampleGlow = () => { gg.imageSmoothingEnabled = true; gg.drawImage(main.canvas, 0, 0, 4, 4); const d = gg.getImageData(0, 0, 4, 4).data; let r = 0, g = 0, b = 0; for (let i = 0; i < 64; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } glow.r += (r / 4080 - glow.r) * .35; glow.g += (g / 4080 - glow.g) * .35; glow.b += (b / 4080 - glow.b) * .35; };

/* ---- loop ---- */
let last = 0, n = 0, slow = 0, tvTex, vcrTick = -1, nextShoot = 9000, nextChat = 15000, momAt = 170000, moms = 0;
const MOM = ['Mom, from downstairs: "Sit back from that TV!"', 'The ice cream truck. Wrong night. Wrong decade, possibly.', 'Mom: "Did you brush your teeth?" (There is only one answer.)', 'Your brother, through the door: "I am telling."'];
function frame(now) {
  requestAnimationFrame(frame); if (!last) last = now; const raw = now - last, dt = Math.min(80, raw); last = now; n++;
  if (SS.hand) SS.hand.frame(now); if (main.state !== 'off') { const k = main.frame(now); if (k && !SS.flat) tvTex.needsUpdate = true; }
  if (SS.flat) return; if (U.isOpen() && n % 3 && !dirty) return; if (dirty) applyLayout(); const D = U.isOpen() ? dt * 3 : dt;
  step(D); if (shake > 0) shake -= dt / 700;
  if (held && !R.carts[held].userData.fly) { const c = R.carts[held], h = handPose(), g = c.userData.grab = Math.min(1, (c.userData.grab || 0) + D / 420), s = 1 - Math.exp(-D / (g < 1 ? 120 : 45)); c.position.lerp(h.p, s); if (shake > 0) c.position.x += Math.sin(now * .09) * .004 * shake; const want = h.q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt.x + Math.sin(now * .0013) * .03, tilt.y + Math.sin(now * .0009) * .07, 0))); c.quaternion.slerp(want, s); c.scale.setScalar(c.scale.x + (h.s - c.scale.x) * s); if (px >= 0) { tilt.y += ((px / innerWidth - .5) * .9 - tilt.y) * .1; tilt.x += ((py / innerHeight - .5) * .6 - tilt.x) * .1; } }
  R.handL.intensity += ((held ? 1 : 0) - R.handL.intensity) * .1; R.updateCam(D); R.updateClawd(D, now);
  // the tube
  const u = R.crt.uniforms; u.t.value = now / 1000; { const a = R.pxH || (R.pxH = V(0, 0, 0)); a.copy(R.screen.position); const top = R.project(R.screen, .26).y, bot = R.project(R.screen, -.26).y; u.px.value = Math.abs(bot - top) * R.ren.getPixelRatio(); } if (n % 5 === 0) sampleGlow(); const lit = main.state === 'off' ? 0 : 1; R.tvL.color.setRGB(glow.r + .02, glow.g + .02, glow.b + .03); R.tvL.intensity = lit * (R.mood === 'day' ? 2 : R.lights ? 5 : 8);
  // lava, reels, globe, stars
  const rush = R.blobRush = Math.max(0, (R.blobRush || 0) - D / 4000); R.blobs.forEach(b => { b.userData.p += D * (.00042 + rush * .003); const p = b.userData.p; b.position.set(Math.sin(p * 1.7) * .012, .235 + Math.sin(p) * .1, Math.cos(p * 1.3) * .01); const s = 1 + Math.sin(p * 2.1) * .3; b.scale.set(1, s, 1); });
  if (U.deck.playing) { R.reels.forEach(r => { r.rotation.y += D * .003; }); const b = 1 + Math.max(0, Math.sin(now * .012)) * .18; R.cones.forEach(c => c.scale.set(1, 1, b)); } if (R.globeSpin > .01) { R.globe.rotation.y += R.globeSpin * D / 1000; R.globeSpin *= Math.exp(-D / 700); }
  if (n % 20 === 0) { const q = SS.vcrSet ? new Date().getMinutes() : now / 600 | 0; if (q !== vcrTick) { vcrTick = q; drawVcr(now); } }
  if (R.mood === 'night') { nextShoot -= D; if (nextShoot < 700) { const k = 1 - nextShoot / 700; R.shoot.material.opacity = Math.sin(k * Math.PI) * .9; R.shoot.position.set(-.3 + k * .6, .4 - k * .3, .008); } if (nextShoot < 0) nextShoot = 9000 + Math.random() * 16000; } else R.shoot.material.opacity = 0;
  if (SS.partying) { R.disco.rotation.y += D * .001; R.party.forEach((l, i) => { const a = now * .0011 + i * 2.1; l.position.set(Math.cos(a) * 1.6, 1.2 + Math.sin(a * 1.7) * .7, Math.sin(a) * 1.5); l.intensity = 9 * Math.max(0, Math.sin(now * .004 + i * 2.09)); }); R.life.cheer = 1; R.hopClawd(1.1); }
  // small talk
  if (!SS.seated && !U.isOpen() && introGone && !held) { nextChat -= D; if (nextChat < 0) { nextChat = 26000 + Math.random() * 30000; const p = R.project(R.clawd, .25); if (p.ok && p.x > 60 && p.x < innerWidth - 60) { U.say(U.CLAWD[fp = (fp + 1) % U.CLAWD.length]); R.life.wave = 1.4; } } } if (introGone && moms < MOM.length && !U.isOpen()) { momAt -= D; if (momAt < 0) { momAt = 240000 + Math.random() * 120000; U.cap(MOM[moms++], 3600); rt(U.fx.knock); } }
  if (U.talk) { const p = R.project(R.clawd, .26 + R.life.y - 0), b = $('#bubble'); b.style.transform = `translate(${Math.round(G.clamp(p.x - b.offsetWidth / 2, 8, innerWidth - b.offsetWidth - 8))}px,${Math.round(G.clamp(p.y - b.offsetHeight - 10, 60, innerHeight - 80))}px)`; b.style.visibility = p.ok ? '' : 'hidden'; }
  // hover label
  if (aiming || aimed) { if (hoverDirty || SS.seated || U.isOpen() || busy || held || R.view === 'console') { aiming = 0; aimed = null; $('#tip').classList.remove('on'); } else if (n % 4 === 0) aimMid(); }
  if (hoverDirty && px >= 0 && !down && !SS.seated && !U.isOpen() && !touch && n % 2) { hoverDirty = false; const h = busy ? null : R.pick(px, py), t = $('#tip'); if (hover && (!h || h.obj !== hover) && hover.userData.hot.startsWith('cart:') && !hover.userData.fly && hover.parent === hover.userData.home.par) hover.position.z = hover.userData.home.z; hover = h ? h.obj : null; $('#stage').style.cursor = h ? 'pointer' : 'grab'; if (h && !(held && h.id === 'cart:' + held)) { t.textContent = h.label; t.classList.add('on'); if (h.id.startsWith('cart:') && hover.parent === hover.userData.home.par && !hover.userData.fly) hover.position.z = hover.userData.home.z + .035; } else t.classList.remove('on'); } if (SS.seated && hover) { hover = null; $('#tip').classList.remove('on'); $('#stage').style.cursor = ''; } if (hover && !aimed) { const t = $('#tip'); t.style.transform = `translate(${Math.round(Math.min(px + 16, innerWidth - t.offsetWidth - 8))}px,${Math.round(Math.max(8, py - 34))}px)`; }
  R.ren.render(R.scene, R.cam);
  if (raw > 27 && raw < 200 && document.hasFocus()) slow++; else slow = Math.max(0, slow - .5); if (slow > 70 && pr > .8) { pr = Math.max(.75, pr * .8); slow = 0; layout(); } // old laptop? soften the picture, keep the speed
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (Snd.ctx) Snd.ctx.suspend(); I.clear(); } else { last = 0; main.last = 0; if (Snd.ctx) Snd.ctx.resume().catch(() => {}); } });

/* ---- lights, camera ---- */
async function start() {
  mute(); U.count(); bindStage();
  try { await Promise.race([Promise.all(['40px "Lilita One"', '20px "Patrick Hand"', '20px VT323'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* fallback fonts are fine */ }
  try { R.build($('#stage')); } catch (e) { console.info('No 3D here, so the TV sits on its own:', e && e.message); SS.flat = true; document.body.classList.add('flat'); $('#stage').replaceChildren(main.canvas); $('#lede').textContent = 'Your browser cannot draw the bedroom, but the TV still works. Pick any of the fifteen cartridges.'; $('#peek').hidden = true; }
  if (!SS.flat) {
    tvTex = R.tex(main.canvas); tvTex.colorSpace = THREE.NoColorSpace; tvTex.minFilter = tvTex.magFilter = THREE.LinearFilter; tvTex.generateMipmaps = false; R.crt.uniforms.map.value = tvTex; const b = R.makeCart('bootleg', SS.games.bootleg.plastic, SS.paint.cartLabel(SS.games.bootleg), R.scene, -.02, .1, -1.62); { const h = b.userData.home = { x: .5, y: .022, z: -1.3, rot: [-Math.PI / 2, 0, .35], par: R.scene }; b.rotation.copy(rest(h)); b.position.set(h.x, h.y, h.z); } R.carts.bootleg = b; b.visible = false; if (SS.store.get('hasBootleg')) addBootleg(); R.refreshDone(); layout(); drawVcr(700); R.led.material.color.set('#4dff6a');
    R.ren.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); U.cap('The power flickered. Hang on...'); }); R.ren.domElement.addEventListener('webglcontextrestored', () => { shade(); layout(); });
  }
  antenna(); tvVol(.22); requestAnimationFrame(t => { frame(t); requestAnimationFrame(() => { document.body.classList.remove('loading'); const h = location.hash.slice(1); if (SS.cartIds().includes(h)) { if (SS.flat) launch(h); else pickUp(h, true); } }); });
}
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (SS.cartIds().includes(h) && h !== inserted && !busy) { U.close(true); if (SS.flat) launch(h); else pickUp(h); } });
SS.ready = start();
})();
