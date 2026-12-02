// audio.js — all sound is synthesized with WebAudio oscillators: no audio
// files, no network. Each effect is one short function; the game calls them
// on catch, forge, chain and round end. AudioContext is created lazily on
// the first user gesture (browsers block it before that).

let context = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

/** Create (or reuse) the context; safe to call before any gesture. */
function audioContext() {
  if (context !== null) return context;
  try {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  } catch {
    context = null;
  }
  return context;
}

/** One oscillator blip: frequency, seconds, shape and loudness. */
function blip(freq, seconds, type = 'sine', gain = 0.12, when = 0) {
  if (muted) return;
  const ctx = audioContext();
  if (ctx === null) return;
  if (ctx.state === 'suspended') void ctx.resume();
  const start = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

/** A caught letter: a bright tick, higher for molten letters. */
export function soundCatch(molten) {
  if (molten) {
    blip(880, 0.09, 'triangle', 0.14);
    blip(1318, 0.12, 'triangle', 0.1, 0.05);
  } else {
    blip(660, 0.07, 'triangle', 0.1);
  }
}

/** A forged word: a rising three-note chime, higher with the chain. */
export function soundForge(chain) {
  const base = 523 * (1 + 0.06 * Math.min(chain, 5));
  blip(base, 0.12, 'sine', 0.14);
  blip(base * 1.25, 0.12, 'sine', 0.12, 0.08);
  blip(base * 1.5, 0.2, 'sine', 0.12, 0.16);
}

/** A rejected word: a low buzz. */
export function soundFizzle() {
  blip(140, 0.22, 'sawtooth', 0.09);
  blip(110, 0.25, 'sawtooth', 0.07, 0.05);
}

/** The chain grew: a quick rising arpeggio. */
export function soundChain(chain) {
  const base = 440 + 60 * Math.min(chain, 5);
  blip(base, 0.08, 'square', 0.06);
  blip(base * 1.335, 0.08, 'square', 0.06, 0.06);
  blip(base * 1.5, 0.14, 'square', 0.06, 0.12);
}

/** A letter hit the slag: a dull thud. */
export function soundSlag() {
  blip(90, 0.16, 'sine', 0.14);
}

/** Round over: a short descending line. */
export function soundOver() {
  blip(392, 0.18, 'sine', 0.12);
  blip(330, 0.18, 'sine', 0.12, 0.16);
  blip(262, 0.3, 'sine', 0.12, 0.32);
}

/** The start button: a single warm strike. */
export function soundStart() {
  blip(523, 0.1, 'triangle', 0.12);
  blip(784, 0.16, 'triangle', 0.1, 0.07);
}
