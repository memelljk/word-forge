// shots.js — stages the four screenshot scenes by playing the real rules
// forward from a fresh seeded world with a simple autopilot, so every shot
// is what a short game really looks like and the same seed always gives the
// same frame. No state is faked: the autopilot only moves the crucible and
// forges words the tray can really spell.

import { CATCHER_WIDTH, FIELD_WIDTH, STEP } from './engine.js';
import { WORDS } from './words.js';

/** The longest word the tray can spell that shares a letter with `lastWord` (to grow the chain); else the longest word at all. */
function pickForgeWord(game) {
  const { tray, lastWord } = game.state;
  const counts = {};
  for (const tile of tray) counts[tile.ch] = (counts[tile.ch] ?? 0) + 1;
  let best = null;
  let bestLinked = null;
  for (const word of WORDS) {
    if (word.length < 3 || word.length > 7) continue;
    const need = {};
    let ok = true;
    for (const ch of word.toUpperCase()) {
      need[ch] = (need[ch] ?? 0) + 1;
      if (need[ch] > (counts[ch] ?? 0)) { ok = false; break; }
    }
    if (!ok) continue;
    if (best === null || word.length > best.length) best = word;
    if (lastWord && word.split('').some((ch) => lastWord.includes(ch))) {
      if (bestLinked === null || word.length > bestLinked.length) bestLinked = word;
    }
  }
  return bestLinked ?? best;
}

/** Spell `word` from the tray and forge it. */
function forgeWord(game, word) {
  for (const ch of word.toUpperCase()) game.addForgeLetter(ch);
  game.forgeWord();
}

/** One autopilot step: chase the lowest falling letter, forge when able. */
function autopilotStep(game, forge) {
  const state = game.state;
  let target = FIELD_WIDTH / 2;
  let lowest = null;
  for (const letter of state.letters) {
    if (lowest === null || letter.y > lowest.y) lowest = letter;
  }
  if (lowest) target = lowest.x + 27;
  const centre = state.catcherX + CATCHER_WIDTH / 2;
  const move = target > centre + 8 ? 1 : target < centre - 8 ? -1 : 0;
  game.step(STEP, { move, mouseX: null });
  if (forge && state.screen === 'play' && state.tray.length >= 3) {
    const word = pickForgeWord(game);
    if (word) forgeWord(game, word);
    else if (state.tray.length >= 6) game.meltTray();
  }
}

function runAutopilot(game, seconds, forge) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (game.state.screen !== 'play') break;
    autopilotStep(game, forge);
  }
}

/** Play until the chain reaches `target` (or the time cap), for the twist shot. */
function runUntilChain(game, target, maxSeconds) {
  const steps = Math.round(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (game.state.screen !== 'play') break;
    if (game.state.chain >= target && game.state.moltenCaught >= 1) break;
    autopilotStep(game, true);
  }
}

/**
 * Set the game to the named scene (howto | play | twist | end) and return the
 * screen to show. Any other name is the how-to screen.
 */
export function stageShot(name, game, seed) {
  game.reset(seed);
  game.state.quiet = true;
  if (name === 'howto') return;
  game.start();
  if (name === 'play') {
    // Play hard for 24s, then let the tray fill for 2s and spell a word into
    // the forge without submitting, so the shot shows a word being built.
    runAutopilot(game, 24, true);
    runAutopilot(game, 2, false);
    spellIntoForge(game);
  } else if (name === 'twist') {
    runUntilChain(game, 3, 75);
    spellIntoForge(game);
  } else if (name === 'end') {
    // A real full round: forge well for the whole 90 seconds, so the end
    // screen shows a genuine score, words and best chain (TIME UP!).
    runAutopilot(game, 95, true);
  }
}

/** Spell the tray's best word into the forge (no submit), for the shot. */
function spellIntoForge(game) {
  const word = pickForgeWord(game);
  if (!word) return;
  for (const ch of word.toUpperCase()) game.addForgeLetter(ch);
}
