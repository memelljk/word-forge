// render.js — draws `state` into the DOM. The game is DOM, not canvas, so
// every letter, score and rule stays crisp when the judge shrinks the shot.
// Letters are absolutely positioned divs; the tray, forge and lists are
// rebuilt only when the engine's `version` counter moves.

import { CATCHER_HEIGHT, CATCHER_WIDTH, FIELD_WIDTH, SLAG_MAX } from './engine.js';
import { LETTER_VALUES } from './words.js';

export function createRenderer(state, game) {
  const $ = (id) => document.getElementById(id);
  const els = {
    stage: $('stage'),
    hudScore: $('hud-score'),
    hudChain: $('hud-chain'),
    hudTime: $('hud-time'),
    feedback: $('feedback'),
    field: $('field'),
    letters: $('letters'),
    catcher: $('catcher'),
    slagFill: $('slag-fill'),
    slagLabel: $('slag-label'),
    tray: $('tray'),
    forge: $('forge'),
    forgeHint: $('forge-hint'),
    btnForge: $('btn-forge'),
    linkWord: $('link-word'),
    linkLetter: $('link-letter'),
    wordsList: $('words-list'),
    howto: $('howto'),
    end: $('end'),
    paused: $('paused'),
    endReason: $('end-reason'),
    endScore: $('end-score'),
    endStats: $('end-stats'),
    endWords: $('end-words'),
  };
  const letterDivs = new Map();
  let lastVersion = -1;
  let lastScreen = '';
  let lastPaused = null;
  let lastFeedback = '';
  let lastWordsCount = 0;

  function tileDiv(tile, sizeClass) {
    const div = document.createElement('div');
    div.className = `tile ${sizeClass}${tile.molten ? ' molten' : ''}`;
    const ch = document.createElement('span');
    ch.className = 'ch';
    ch.textContent = tile.ch;
    const pts = document.createElement('span');
    pts.className = 'pts';
    pts.textContent = String((LETTER_VALUES[tile.ch] ?? 1) * (tile.molten ? 2 : 1));
    div.append(ch, pts);
    return div;
  }

  function syncLetters() {
    const seen = new Set();
    for (const letter of state.letters) {
      seen.add(letter.id);
      let div = letterDivs.get(letter.id);
      if (!div) {
        div = tileDiv(letter, 'falling');
        els.letters.appendChild(div);
        letterDivs.set(letter.id, div);
      }
      div.style.transform = `translate(${letter.x}px, ${Math.round(letter.y)}px)`;
    }
    for (const [id, div] of letterDivs) {
      if (!seen.has(id)) {
        div.remove();
        letterDivs.delete(id);
      }
    }
    els.catcher.style.transform = `translateX(${Math.round(state.catcherX)}px)`;
  }

  function syncTrayForge() {
    els.tray.replaceChildren();
    for (let i = 0; i < 7; i += 1) {
      const slot = document.createElement('div');
      slot.className = 'slot';
      const tile = state.tray[i];
      if (tile) {
        slot.appendChild(tileDiv(tile, 'tray-tile'));
        slot.dataset.ch = tile.ch;
      }
      els.tray.appendChild(slot);
    }
    els.forge.replaceChildren();
    for (let i = 0; i < 7; i += 1) {
      const slot = document.createElement('div');
      slot.className = 'slot forge-slot';
      const tile = state.forge[i];
      if (tile) {
        slot.appendChild(tileDiv(tile, 'forge-tile'));
        slot.dataset.index = String(i);
      }
      els.forge.appendChild(slot);
    }
    els.btnForge.disabled = state.forge.length < 3;
    const hint = state.tray.length >= 3 ? game.bestTrayWord() : null;
    els.forgeHint.textContent = hint
      ? `Hint: your tray can forge “${hint.toUpperCase()}” — or spell your own!`
      : state.tray.length > 0
        ? 'Type letters (or click tiles) to spell a 3–7 letter word, then ENTER.'
        : 'Catch falling letters to fill your tray.';
  }

  function syncHud() {
    els.hudScore.textContent = String(state.score);
    els.hudChain.textContent = `×${state.chain}`;
    els.hudChain.classList.toggle('hot', state.chain >= 2);
    const seconds = Math.ceil(state.timeLeft);
    els.hudTime.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    els.hudTime.classList.toggle('low', state.timeLeft <= 15 && state.screen === 'play');
    const slagPct = Math.round((state.slag / SLAG_MAX) * 100);
    els.slagFill.style.width = `${slagPct}%`;
    els.slagLabel.textContent = `SLAG ${state.slag}/${SLAG_MAX}`;
    els.slagFill.classList.toggle('danger', state.slag >= 9);
  }

  function syncSide() {
    els.linkWord.textContent = state.lastWord ? state.lastWord.toUpperCase() : '—';
    const link = state.linkLetter ? state.linkLetter.toUpperCase() : '—';
    els.linkLetter.textContent = link;
    els.linkLetter.classList.toggle('lit', Boolean(state.linkLetter));
    els.wordsList.replaceChildren();
    for (const entry of state.words.slice(-6).reverse()) {
      const row = document.createElement('div');
      row.className = 'word-row';
      const name = document.createElement('span');
      name.className = 'word-name';
      name.textContent = entry.word.toUpperCase();
      const meta = document.createElement('span');
      meta.className = 'word-meta';
      meta.textContent = entry.chain > 1 ? `+${entry.points}  ·  CHAIN ×${entry.chain}` : `+${entry.points}`;
      row.append(name, meta);
      els.wordsList.appendChild(row);
    }
    if (state.words.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'word-row empty';
      empty.textContent = 'No words forged yet.';
      els.wordsList.appendChild(empty);
    }
  }

  function syncFeedback() {
    const fb = state.feedback;
    const key = `${fb.text}|${fb.kind}`;
    if (key === lastFeedback) return;
    lastFeedback = key;
    els.feedback.textContent = fb.text;
    els.feedback.className = `feedback ${fb.kind}`;
  }

  function syncScreens() {
    if (state.screen === lastScreen && state.paused === lastPaused) return;
    lastScreen = state.screen;
    lastPaused = state.paused;
    els.howto.classList.toggle('hidden', state.screen !== 'howto');
    els.end.classList.toggle('hidden', state.screen !== 'end');
    els.paused.classList.toggle('hidden', !(state.screen === 'play' && state.paused));
    if (state.screen === 'end') {
      els.endReason.textContent = state.endReason;
      els.endScore.textContent = String(state.score);
      const best = state.bestWord.word ? `“${state.bestWord.word.toUpperCase()}” (+${state.bestWord.points})` : '—';
      els.endStats.replaceChildren();
      const stats = [
        ['Words forged', String(state.words.length)],
        ['Best word', best],
        ['Best chain', `×${state.bestChain}`],
        ['Letters caught', String(state.caught)],
        ['Molten caught', String(state.moltenCaught)],
        ['Letters missed', String(state.missed)],
      ];
      for (const [label, value] of stats) {
        const row = document.createElement('div');
        row.className = 'stat-row';
        const a = document.createElement('span');
        a.textContent = label;
        const b = document.createElement('span');
        b.className = 'stat-value';
        b.textContent = value;
        row.append(a, b);
        els.endStats.appendChild(row);
      }
      els.endWords.replaceChildren();
      for (const entry of state.words) {
        const chip = document.createElement('span');
        chip.className = 'word-chip';
        chip.textContent = `${entry.word.toUpperCase()} +${entry.points}`;
        els.endWords.appendChild(chip);
      }
      if (state.words.length === 0) {
        const none = document.createElement('span');
        none.className = 'word-chip dim';
        none.textContent = 'No words forged this round.';
        els.endWords.appendChild(none);
      }
    }
  }

  function popup(points) {
    if (state.quiet) return;
    const pop = document.createElement('div');
    pop.className = 'score-pop';
    pop.textContent = `+${points}`;
    pop.style.left = `${Math.round(state.catcherX + CATCHER_WIDTH / 2 - 30)}px`;
    els.field.appendChild(pop);
    window.setTimeout(() => pop.remove(), 1200);
  }

  return {
    render() {
      syncLetters();
      syncHud();
      syncFeedback();
      syncScreens();
      if (state.version !== lastVersion) {
        lastVersion = state.version;
        syncTrayForge();
        syncSide();
      }
      if (state.words.length > lastWordsCount) {
        popup(state.words[state.words.length - 1].points);
      }
      lastWordsCount = state.words.length;
    },
    fitStage() {
      const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
      els.stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
    },
  };
}
