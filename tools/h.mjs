// Headless cartridge tester. import {open} from './tools/h.mjs'
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url'; import { execSync } from 'child_process';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function open(id, { shots = '/tmp/shots/' + id, scale = 2 } = {}) {
  fs.mkdirSync(shots, { recursive: true });
  const br = await pw.chromium.launch({ args: ['--allow-file-access-from-files'] }), p = await br.newPage({ viewport: { width: 800, height: 700 } }), errors = [];
  p.on('pageerror', e => errors.push('PAGE ' + e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) errors.push(m.type() + ' ' + m.text()); });
  await p.goto('file://' + root + '/tools/test.html?game=' + id); await p.waitForFunction('window.READY', null, { timeout: 8000 });
  const g = {
    page: p, errors,
    step: n => p.evaluate(n => T.step(n), n),                                  // advance n ticks (60 = one second of game time)
    async hold(btns, n) { btns = [].concat(btns); await p.evaluate(([b, n]) => { b.forEach(x => T.hold(x, 1)); T.step(n); b.forEach(x => T.hold(x, 0)); T.step(1); }, [btns, n]); },
    async tap(b, after = 2) { await g.hold(b, 2); if (after) await g.step(after); },
    async cheat(code) { for (const b of code.split(' ')) await g.tap(b); },
    async click(x, y) { await p.evaluate(([x, y]) => { T.mouse(x, y, true); T.step(1); T.mouse(x, y, false); T.step(1); }, [x, y]); },
    debug: (fn, ...a) => p.evaluate(([fn, a]) => T.inst.debug[fn](...a), [fn, a]),   // call inst.debug.<fn>
    eval: (f, a) => p.evaluate(f, a),
    info: () => p.evaluate(() => ({ state: T.state, done: T.done, toasts: T.toasts, err: T.err(), sfx: SS.snd.log.length })),
    async shot(name) { const d = await p.evaluate(s => { M.draw(); const c = document.createElement('canvas'); c.width = M.w * s; c.height = M.h * s; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(M.canvas, 0, 0, c.width, c.height); return c.toDataURL().split(',')[1]; }, scale); const f = shots + '/' + name + '.png'; fs.writeFileSync(f, Buffer.from(d, 'base64')); return f; },
    async label(name = 'label') { const d = await p.evaluate(id => { const c = document.createElement('canvas'); c.width = 256; c.height = 192; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; SS.games[id].label(x, 256, 192); return c.toDataURL().split(',')[1]; }, id); const f = shots + '/' + name + '.png'; fs.writeFileSync(f, Buffer.from(d, 'base64')); return f; },
    perf: () => p.evaluate(() => { const t = performance.now(); for (let i = 0; i < 300; i++) { M.tick(); M.draw(); } return ((performance.now() - t) / 300).toFixed(2) + ' ms per frame'; }),
    close: () => br.close()
  };
  return g;
}
