// engine.js — the whole WORD FORGE ruleset: falling letters, the crucible
// catcher, the tray, forging words, the CHAIN LINK twist, slag and the clock.
//
// The engine is stepped with a fixed dt, so the same seed always plays the
// same round: the screenshot stager drives it directly, the live game drives
// it from requestAnimationFrame. It never touches the DOM; render.js reads
// `state` and draws it.

import { LETTER_WEIGHTS, bestWordFrom, isWord, lengthBonus, letterPoints, sharedLetter } from './words.js';
import { mulberry32, weightedLetter } from './random.js';
import { soundCatch, soundChain, soundFizzle, soundForge, soundOver, soundSlag } from './audio.js';

export const FIELD_WIDTH = 760;
export const FIELD_HEIGHT = 560;
export const LANES = 8;
export const LANE_WIDTH = FIELD_WIDTH / LANES;
export const TILE_SIZE = 54;
export const CATCHER_WIDTH = 120;
export const CATCHER_HEIGHT = 26;
export const CATCHER_Y = FIELD_HEIGHT - 48;
export const ROUND_SECONDS = 90;
export const SLAG_MAX = 12;
export const TRAY_MAX = 7;
export const MAX_CHAIN = 5;
export const STEP = 1 / 60;

const CATCHER_SPEED = 560;
const MOUSE_SPEED = 980;

/** A fresh state for a round with the given seed. */
export function createState(seed) {
  return {
    seed,
    rng: mulberry32(seed),
    screen: 'howto', // howto | play | end
    paused: false,
    quiet: false, // true while staging screenshots: no sound
    time: 0,
    timeLeft: ROUND_SECONDS,
    score: 0,
    chain: 1, // current multiplier: 1 means no chain yet
    bestChain: 1,
    lastWord: '',
    linkLetter: '',
    tray: [], // caught tiles waiting to be forged: {id, ch, molten}
    forge: [], // tiles spelling the word being built
    letters: [], // falling tiles: {id, ch, x, y, speed, molten}
    slag: 0,
    words: [], // forged words: {word, points, chain, link}
    bestWord: { word: '', points: 0 },
    caught: 0,
    moltenCaught: 0,
    missed: 0,
    catcherX: (FIELD_WIDTH - CATCHER_WIDTH) / 2,
    spawnTimer: 0.6,
    nextId: 1,
    feedback: { text: 'Catch letters — then forge a word!', kind: 'info', until: 0 },
    endReason: '',
    version: 0, // bumped whenever tray/forge/words change, so render rebuilds them
  };
}

export function createGame(seed = 1) {
  const state = createState(seed);
  return {
    state,
    reset(nextSeed) {
      const fresh = createState(nextSeed ?? state.seed);
      for (const key of Object.keys(fresh)) state[key] = fresh[key];
    },
    start() {
      state.screen = 'play';
      state.paused = false;
      state.feedback = { text: 'Catch letters — then forge a word!', kind: 'info', until: state.time + 4 };
    },
    togglePause() {
      if (state.screen !== 'play') return;
      state.paused = !state.paused;
    },
    /** One fixed step. `input` is {move: -1|0|1, mouseX: number|null}. */
    step(dt, input = {}) {
      if (state.screen !== 'play' || state.paused) return;
      state.time += dt;
      state.timeLeft = Math.max(0, ROUND_SECONDS - state.time);
      if (state.timeLeft <= 0) return this.endRound('TIME UP!');
      moveCatcher(state, dt, input);
      spawnLetters(state, dt);
      fallLetters(state, dt);
      if (state.slag >= SLAG_MAX) this.endRound('SLAG FULL!');
    },
    endRound(reason) {
      if (state.screen !== 'play') return;
      state.screen = 'end';
      state.endReason = reason;
      state.letters = [];
      if (!state.quiet) soundOver();
    },
    /** Type (or click) a letter: move a matching tray tile into the forge. */
    addForgeLetter(ch) {
      if (state.screen !== 'play' || state.paused) return false;
      if (state.forge.length >= TRAY_MAX) return false;
      const index = state.tray.findIndex((tile) => tile.ch === ch.toUpperCase());
      if (index === -1) return false;
      const [tile] = state.tray.splice(index, 1);
      state.forge.push(tile);
      state.version += 1;
      return true;
    },
    /** Pull the last forged letter back into the tray. */
    backspaceForge() {
      const tile = state.forge.pop();
      if (!tile) return false;
      state.tray.push(tile);
      state.version += 1;
      return true;
    },
    /** Pull one forged letter (by position) back into the tray. */
    removeForgeLetter(index) {
      const [tile] = state.forge.splice(index, 1);
      if (!tile) return false;
      state.tray.push(tile);
      state.version += 1;
      return true;
    },
    /** Submit the word in the forge. Returns 'short' | 'notword' | 'forged'. */
    forgeWord() {
      if (state.screen !== 'play' || state.paused) return 'idle';
      const word = state.forge.map((tile) => tile.ch).join('').toLowerCase();
      if (word.length < 3) {
        setFeedback(state, 'TOO SHORT — forge 3–7 letters', 'bad');
        if (!state.quiet) soundFizzle();
        return 'short';
      }
      if (!isWord(word)) {
        setFeedback(state, `“${word.toUpperCase()}” IS NOT A WORD — try another`, 'bad');
        if (!state.quiet) soundFizzle();
        return 'notword';
      }
      const base = state.forge.reduce((sum, tile) => sum + letterPoints(tile), 0);
      const link = state.lastWord ? sharedLetter(word, state.lastWord) : '';
      const chained = state.lastWord !== '' && link !== '';
      const chain = chained ? Math.min(state.chain + 1, MAX_CHAIN) : 1;
      const points = Math.round(base * lengthBonus(word.length) * chain);
      state.chain = chain;
      state.bestChain = Math.max(state.bestChain, chain);
      state.linkLetter = link;
      state.lastWord = word;
      state.score += points;
      state.words.push({ word, points, chain, link });
      if (points > state.bestWord.points) state.bestWord = { word, points };
      state.forge = [];
      state.version += 1;
      if (chained) {
        setFeedback(state, `FORGED “${word.toUpperCase()}” +${points} — CHAIN ×${chain}! LINK: ${link.toUpperCase()}`, 'good');
        if (!state.quiet) { soundForge(chain); soundChain(chain); }
      } else if (state.words.length > 1) {
        setFeedback(state, `FORGED “${word.toUpperCase()}” +${points} — no link, chain reset`, 'info');
        if (!state.quiet) soundForge(chain);
      } else {
        setFeedback(state, `FORGED “${word.toUpperCase()}” +${points} — now LINK a word sharing a letter!`, 'good');
        if (!state.quiet) soundForge(chain);
      }
      return 'forged';
    },
    /** Melt the tray: discard every caught letter for −5 points. The escape hatch when the tray spells nothing. */
    meltTray() {
      if (state.screen !== 'play' || state.paused) return false;
      if (state.tray.length === 0 && state.forge.length === 0) return false;
      state.tray = [];
      state.forge = [];
      state.score = Math.max(0, state.score - 5);
      state.version += 1;
      setFeedback(state, 'MELTED the tray −5 pts — fresh letters incoming', 'info');
      if (!state.quiet) soundFizzle();
      return true;
    },
    /** The best word the tray can spell right now, for the hint/autopilot. */
    bestTrayWord() {
      return bestWordFrom(state.tray);
    },
  };
}

function setFeedback(state, text, kind) {
  state.feedback = { text, kind, until: state.time + 3.2 };
}

function moveCatcher(state, dt, input) {
  if (typeof input.mouseX === 'number') {
    const target = input.mouseX - CATCHER_WIDTH / 2;
    const diff = target - state.catcherX;
    const step = MOUSE_SPEED * dt;
    state.catcherX += Math.max(-step, Math.min(step, diff));
  } else if (input.move) {
    state.catcherX += input.move * CATCHER_SPEED * dt;
  }
  state.catcherX = Math.max(0, Math.min(FIELD_WIDTH - CATCHER_WIDTH, state.catcherX));
}

function spawnLetters(state, dt) {
  state.spawnTimer -= dt;
  if (state.spawnTimer > 0) return;
  const progress = Math.min(1, state.time / ROUND_SECONDS);
  state.spawnTimer = 0.8 - 0.3 * progress;
  const lane = Math.floor(state.rng() * LANES);
  const molten = state.rng() < 0.12;
  const baseSpeed = 115 + state.time * 1.2;
  state.letters.push({
    id: state.nextId,
    ch: weightedLetter(state.rng, LETTER_WEIGHTS),
    x: lane * LANE_WIDTH + (LANE_WIDTH - TILE_SIZE) / 2,
    y: -TILE_SIZE,
    speed: baseSpeed * (molten ? 1.55 : 1),
    molten,
  });
  state.nextId += 1;
}

function fallLetters(state, dt) {
  const kept = [];
  for (const letter of state.letters) {
    letter.y += letter.speed * dt;
    const centreX = letter.x + TILE_SIZE / 2;
    const caught = letter.y + TILE_SIZE >= CATCHER_Y
      && letter.y + TILE_SIZE <= CATCHER_Y + CATCHER_HEIGHT + 14
      && centreX >= state.catcherX - 6
      && centreX <= state.catcherX + CATCHER_WIDTH + 6;
    if (caught) {
      catchLetter(state, letter);
      continue;
    }
    if (letter.y > FIELD_HEIGHT - 4) {
      state.slag += 1;
      state.missed += 1;
      if (!state.quiet) soundSlag();
      continue;
    }
    kept.push(letter);
  }
  state.letters = kept;
}

function catchLetter(state, letter) {
  state.caught += 1;
  if (letter.molten) state.moltenCaught += 1;
  if (!state.quiet) soundCatch(letter.molten);
  if (state.tray.length >= TRAY_MAX) {
    setFeedback(state, 'TRAY FULL — forge a word first!', 'bad');
    return;
  }
  state.tray.push({ id: letter.id, ch: letter.ch, molten: letter.molten });
  state.version += 1;
}
