# Clawd's Bedroom 199X

**[Play it](https://paulhenricksen.github.io/clawds-bedroom/)**

A playable 3D kid's bedroom from the 1990s. Take one of 15 cartridges off the wall, blow on it, push it into the console and play.

**Controls:** arrow keys, Z, X, A, S, Enter (start), Shift (select), Esc (stand up). Touch and gamepad work too. Cheat codes are in the magazine on the bed.

No build step. Serve the folder with any static web server:

```bash
python3 -m http.server 8000
```

Games live in `js/games/`; `ENGINE.md` describes the cartridge format. `tools/` holds the headless test helpers.

Unofficial fan-made parody with its own code, art and music. Not affiliated with or endorsed by Anthropic, or by any company, game or person teased in it. Uses [three.js](https://threejs.org) (MIT).
