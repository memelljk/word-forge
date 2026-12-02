[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/memelljk/word-forge/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/memelljk/word-forge/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# ⚒ WORD FORGE — catch falling letters, forge 3–7 letter words, chain them for multipliers, 90-second rounds, how-to on screen

A complete, original word game for the make.fun bounty **"Build a Word Game People Want to Play"**. No install, no network — serve `game/` with any static server and open `game/index.html` in desktop Chrome.

## How it plays

- **🎯 CATCH** — Steer the crucible with `←` `→` (or `A`/`D`, or your mouse) and catch falling letters into your tray (7 max).
- **⚒ FORGE** — Type the letters (or click tray tiles) to spell a 3–7 letter word, then press `ENTER` to forge it. Valid words score by letter value × word-length bonus.
- **🔗 CHAIN LINK — the twist!** Your next word must share a letter with the last word you forged to grow the chain: ×2, ×3, ×4, ×5. Forge a word with no shared letter and the chain resets.
- **🔥 MOLTEN** — Orange letters fall fast and score **double** points.
- **🗑 SLAG** — Every missed letter fills the slag bar. 12 misses ends the round. **90 seconds** on the clock.
- **P** pauses, **M** mutes. Sounds are synthesized with WebAudio — no audio files.

## Run it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

## Screenshots

`screenshots/` holds four real renders of the game (how-to cover, a round in progress, the chain twist, round end), staged with `?shot=howto|play|twist|end&seed=N` — the game plays itself forward deterministically from a seed, so every shot is a genuine frame of the rules running.

## Layout

- `game/index.html` — page structure, HUD, how-to / end overlays
- `game/styles.css` — the dark-forge look
- `game/src/engine.js` — rules: falling letters, catcher, tray, forging, chain, slag, clock
- `game/src/words.js` — dictionary (~1,500 common words), letter values, word helpers
- `game/src/render.js` — DOM rendering (crisp text at any size)
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — WebAudio oscillator sounds, no files
- `game/src/shots.js` — deterministic autopilot that stages the screenshots
- `game/src/random.js` — seeded RNG
- `game/src/main.js` — bootstrap: live play loop vs. screenshot staging
