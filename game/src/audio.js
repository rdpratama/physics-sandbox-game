// Tumble Yard — synthesised sound. One job: WebAudio blips for impacts, breaks and
// explosions. No audio files, no network: every sound is an oscillator or a noise
// buffer built in code.

let ctx = null;
let muted = false;
let lastImpactAt = 0;

function ensureCtx() {
  if (ctx === null) {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Call from the first user gesture so audio is allowed to start. */
export function unlockAudio() {
  ensureCtx();
}

export function setMuted(value) {
  muted = !!value;
}

export function isMuted() {
  return muted;
}

function blip(freq, duration, type, gainValue, slideTo = null) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + duration);
  gain.gain.setValueAtTime(gainValue, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + duration + 0.02);
}

function noiseBurst(duration, gainValue, lowFreq = 400) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * duration);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowFreq;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(gainValue, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  src.start();
}

/** A thud scaled to the impact impulse; throttled so a collapse does not spam. */
export function playImpact(impulse) {
  const now = performance.now();
  if (now - lastImpactAt < 70) return;
  lastImpactAt = now;
  const strength = Math.min(1, impulse / 400);
  blip(90 + strength * 60, 0.09, 'sine', 0.05 + strength * 0.16, 55);
}

/** Glass shattering: a bright little crackle. */
export function playShatter() {
  noiseBurst(0.18, 0.14, 3200);
  blip(1400, 0.12, 'triangle', 0.05, 700);
}

/** An explosion: low boom plus noise. */
export function playExplosion() {
  noiseBurst(0.5, 0.32, 900);
  blip(70, 0.45, 'sine', 0.3, 28);
}

/** A cheerful chime when a challenge completes. */
export function playComplete() {
  blip(523, 0.12, 'triangle', 0.12);
  setTimeout(() => blip(659, 0.12, 'triangle', 0.12), 110);
  setTimeout(() => blip(784, 0.22, 'triangle', 0.14), 220);
}

/** A soft pop when a tool spawns something. */
export function playSpawn() {
  blip(420, 0.06, 'square', 0.04, 640);
}
