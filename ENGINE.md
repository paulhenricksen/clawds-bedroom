# Super Sonnet 16: cartridge contract

A 3D 1990s bedroom with a TV and a made-up 16-bit console. Fifteen cartridges, each a loving
"knock-off market stall" version of a famous 90s game, starring **Clawd**, the little terracotta
Claude Code critter. It is a tribute to Claude and to retro gaming. One file per game:
`js/games/<id>.js`, a plain script (no modules, imports, build step, or external assets).

```js
(() => {
const G = SS.G, C = SS.C;             // helpers + palette. Keep everything else inside this closure.
SS.register({
  id: 'mario', title: 'Super Clawd World',
  homage: 'Super Mario World', year: 1990, genre: 'Platformer',
  plastic: '#8d8fa3',                 // cartridge shell colour
  blurb: 'One sentence of cheesy 90s box copy.',
  controls: [['left/right', 'Run'], ['b', 'Jump'], ['a', 'Spin']],   // button ids, shown in the instruction booklet
  cheats: [{ id: 'moon', code: 'left right left right a', name: 'Moon jump' }],  // 1 or 2; printed in the magazine in the room
  label(g, w, h) { /* paint the cartridge sticker, 256x192. Real box-art energy, big logo */ },
  create(api) {
    return {
      update() {},        // called 60 times a second, fixed step. No dt, no Date, no setTimeout, no rAF.
      draw(g) {},         // paint the whole 256x224 frame. No game logic here. May be called more or less often than update.
      canPause() { return true while actually playing },   // engine then handles START = pause by itself
      cheat(id) {},       // 'konami' (every game must do something delightful) + your own ids. Engine detects codes and plays the jingle.
      destroy() {},       // optional
      debug: { goto(name) {}, state() {} }   // REQUIRED for testing: jump to 'title','play','win','lose' + any special scenes; state() returns plain JSON
    };
  }
});
})();
```

## api
- `api.W/H`, `api.held(b) pressed(b) released(b) repeat(b,delay,rate)`; buttons: `up down left right a b x y l r start select`.
  On a keyboard b=Z or Space, a=X, y=A, x=S, l=Q, r=W, start=Enter, select=Shift. **b is always the main action / confirm**, a the second, y/x extra.
  Never require more than 2 face buttons + d-pad for the core game (touch players have a full pad on screen but fewer thumbs).
  When telling the player a button on screen use `api.btn('b')` (gives "Z", or "B" on touch).
- `api.mouse {x,y,down,pressed,over,moved}` in screen pixels. Optional; everything must also work with the d-pad.
- `api.sfx(name)`: jump bounce coin blip move select back shoot laser hit hurt die boom powerup win lose door splash whoosh secret error pause
- `api.tone({wave,f,f2,d,v,delay,a,vib,arp})` for custom sounds. wave: square pulse25 pulse12 tri saw sine noise. f2 = slide target. v about .1 to .35
- `api.music(song,{loop,vol})`, `api.music(null)` to stop. Define songs once as constants (they are cached by identity; calling again with the same playing song is a no-op).
  `{bpm:140, ch:[{wave:'pulse25',vol:.14,notes:'E5:2 G5 A5:4 | -:2 C6'},{wave:'tri',vol:.24,notes:'C3:4 G3'},{wave:'drums',vol:.2,notes:'k:2 h s h'}]}`
  Lengths are sixteenth steps and carry over until changed; `-` rest; `C4+E4+G4` chord; `|` is ignored; drums: k s h o c t, may be combined `kh`.
  All channels must add up to the same length (or divide evenly); the console warns if they do not.
  Compose ORIGINAL tunes in the *style* of the genre. Do not reproduce any real game's melody.
- `api.say(text,{pitch,rate})` robotic announcer; always also show the text.
- `api.save.get(key,default) / set(key,value)`; `api.score(n)` submits a high score (true if it is a new best); `api.best()`
- `api.complete()` once when the player "beats" the game: awards the gold sticker in the bedroom. **Beating it should take an ordinary player about 3 to 8 minutes**, not hours.
- `api.toast(text)` small caption in the bedroom (use rarely, for easter eggs). `api.rand(a,b) irand(a,b) pick(arr)`

## SS.G drawing helpers (read js/engine.js, it is short)
`text(g,str,x,y,{color,align,scale,shadow,outline,small,lh})` 5x7 font, 6px advance (42 chars across 256px); `small:true` = 3x5 capitals, 4px advance.
`width wrap(str,chars) sprite(rows,palette) flip tint blit rect frame panel disc line bands(dithered sky) shade(hex,-1..1) lerp clamp canvas(w,h)->[canvas,ctx]`
`clawd(g,x,y,{pose,frame,face,scale,color,eyes,hat,hatColor,rot,alpha,squash})` x = centre, y = ground under his feet; natural size 16x10, looks great at integer scales.
poses: stand walk(frame 0-3) jump duck hurt cheer sleep. eyes: open big shut happy x angry left right up star shades. hats: cap band pirate helmet crown wizard party elf phones. Draw extra costume bits on top yourself.
`spark(g,x,y,r,color,rot)` the burst mark. `SS.C` palette: clay clayDark clayLight cream ink gold sky leaf red blue purple grey teal pink.

## House rules
1. **It must feel like the original to play.** The genre's real physics, camera, timing and rules: acceleration, coyote time, jump buffering, hit-stop, i-frames, knockback, screen shake, whatever that genre lived on. Feel first.
2. **It must look like a finished 16-bit (or period-correct) game**, not programmer art: parallax, tiles with highlight/shade, dithering, animated water, particles, readable silhouettes, a title screen with a real logo drawn large, HUD, transitions. Pre-render static art to canvases in create().
3. Clawd is recognisably Clawd: terracotta, boxy, two square eyes, stubby arms, four little legs. Enemies and items are Claude/AI/coding themed: bugs, tokens as coins, context windows, merge conflicts, hallucinations, rate limits, null pointers, spinners with silly verbs ("Clauding...", "Percolating..."), "You're absolutely right!".
4. Parody, never copy. Do NOT use the original's character names, logos, music, maps, sprites or text. Titles are puns. Family friendly. No real people. Comic violence only.
5. Full loop: title screen (press START/b; show high score) -> play -> win ending and lose/continue -> back to title. Never dead-end. Tell the player the controls on the title screen or in the first seconds.
6. Easter eggs: at least 3 that a 90s kid would grin at (secret area, attract mode, bootleg-manual typos, cheat, dev room, memory-card jokes, "blow on the cartridge") and at least 3 Claude in-jokes. List them in your final report.
7. Difficulty: winnable by an ordinary person on the first or second evening, with forgiving hitboxes.
8. Fast: under ~4 ms per update+draw in headless Chromium (`g.perf()`). No allocations storms, no per-frame getImageData, cap particles.
9. Robust: no exceptions, no NaN, no soft locks. No timers, no listeners, no globals. Text must fit on screen and never overlap (check your screenshots).

## Testing (mandatory)
```js
// node yourscript.mjs   (keep scripts in /tmp, not in the project)
import {open} from './tools/h.mjs';
const g = await open('mario');                 // {shots:'/tmp/shots/mario'}
await g.step(30); await g.shot('title'); await g.tap('start'); await g.hold(['right','b'],40); await g.tap('b');
await g.debug('goto','win'); console.log(await g.debug('state'), await g.info(), g.errors, await g.perf());
await g.label(); await g.close();
```
Then **open the PNGs with the Read tool and look at them critically**. Fix what looks amateurish. Play it by script: write a small bot that really reaches the win state from a fresh start (through real inputs, reading `debug.state()`), and one that really loses.
