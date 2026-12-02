// input.js — keyboard and mouse for WORD FORGE. Arrow keys / A,D move the
// crucible, the mouse steers it directly, typing spells the forge word,
// ENTER forges, BACKSPACE undoes a letter, P pauses, M mutes.

import { FIELD_WIDTH } from './engine.js';
import { setMuted, isMuted } from './audio.js';

export function attachInput(game, renderer) {
  const state = game.state;
  const keys = new Set();
  let mouseX = null;

  function fieldMouseX(event) {
    const field = document.getElementById('field');
    const rect = field.getBoundingClientRect();
    const scale = rect.width / FIELD_WIDTH;
    return (event.clientX - rect.left) / scale;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat && !['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D'].includes(event.key)) return;
    keys.add(event.key.toLowerCase());
    if (state.screen !== 'play') return;
    const key = event.key;
    if (key === 'p' || key === 'P') {
      game.togglePause();
      renderer.render();
      return;
    }
    if (key === 'm' || key === 'M') {
      setMuted(!isMuted());
      document.getElementById('btn-sound').textContent = isMuted() ? '🔇 Sound off' : '🔊 Sound on';
      return;
    }
    if (state.paused) return;
    if (key === 'Enter') {
      game.forgeWord();
      renderer.render();
    } else if (key === 'Backspace') {
      game.backspaceForge();
      renderer.render();
    } else if (key === 'Delete') {
      game.meltTray();
      renderer.render();
    } else if (/^[a-zA-Z]$/.test(key)) {
      if (game.addForgeLetter(key)) renderer.render();
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
  });

  const field = document.getElementById('field');
  field.addEventListener('mousemove', (event) => {
    mouseX = fieldMouseX(event);
  });
  field.addEventListener('mouseleave', () => {
    mouseX = null;
  });
  field.addEventListener('click', (event) => {
    if (state.screen !== 'play' || state.paused) return;
    const tile = event.target.closest('.tile.falling');
    if (tile) return;
    mouseX = fieldMouseX(event);
  });

  document.getElementById('tray').addEventListener('click', (event) => {
    const slot = event.target.closest('.slot');
    if (!slot || !slot.dataset.ch) return;
    if (game.addForgeLetter(slot.dataset.ch)) renderer.render();
  });
  document.getElementById('forge').addEventListener('click', (event) => {
    const slot = event.target.closest('.slot');
    if (!slot || slot.dataset.index === undefined) return;
    if (game.removeForgeLetter(Number(slot.dataset.index))) renderer.render();
  });
  document.getElementById('btn-forge').addEventListener('click', () => {
    game.forgeWord();
    renderer.render();
  });
  document.getElementById('btn-melt').addEventListener('click', () => {
    game.meltTray();
    renderer.render();
  });

  /** The movement input for this frame: {move, mouseX}. */
  return function readInput() {
    let move = 0;
    if (keys.has('arrowleft') || keys.has('a')) move -= 1;
    if (keys.has('arrowright') || keys.has('d')) move += 1;
    return { move, mouseX };
  };
}
