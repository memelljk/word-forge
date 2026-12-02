// main.js — bootstrap for WORD FORGE. Two modes:
//  - live play (no query): how-to screen, then the requestAnimationFrame loop;
//  - screenshot mode (?shot=howto|play|twist|end&seed=N): stage the named
//    scene deterministically and render it once, no loop, no sound.

import { createGame } from './engine.js';
import { createRenderer } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';
import { isMuted, setMuted, soundStart } from './audio.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = (Number(params.get('seed')) || (Date.now() % 2147483647) || 1) >>> 0;

const game = createGame(seed);
const state = game.state;
window.__wordForge = game; // debug hook: live state for testing
const renderer = createRenderer(state, game);
renderer.fitStage();
window.addEventListener('resize', () => renderer.fitStage());

if (shot) {
  stageShot(shot, game, seed);
  renderer.render();
  document.documentElement.dataset.shotReady = 'true';
} else {
  const readInput = attachInput(game, renderer);
  const btnStart = document.getElementById('btn-start');
  const btnSound = document.getElementById('btn-sound');

  btnStart.addEventListener('click', () => {
    if (state.wasPlaying) {
      state.wasPlaying = false;
      state.screen = 'play';
      state.paused = false;
      btnStart.textContent = '▶ START FORGING';
    } else {
      soundStart();
      game.reset((Date.now() % 2147483647) || 1);
      game.start();
    }
    renderer.render();
  });

  document.getElementById('btn-again').addEventListener('click', () => {
    game.reset((Date.now() % 2147483647) || 1);
    game.start();
    renderer.render();
  });

  document.getElementById('btn-help').addEventListener('click', () => {
    if (state.screen === 'play') {
      state.wasPlaying = true;
      state.paused = true;
      state.screen = 'howto';
      btnStart.textContent = '▶ RESUME GAME';
    } else if (state.screen === 'end') {
      state.wasPlaying = false;
      state.screen = 'howto';
      btnStart.textContent = '▶ START FORGING';
    }
    renderer.render();
  });

  btnSound.addEventListener('click', () => {
    setMuted(!isMuted());
    btnSound.textContent = isMuted() ? '🔇 Sound off' : '🔊 Sound on';
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.screen === 'play' && !state.paused) game.step(dt, readInput());
    renderer.render();
    requestAnimationFrame(frame);
  }
  renderer.render();
  requestAnimationFrame(frame);
}
