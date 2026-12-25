// Synthesized Web Audio Engine for Starfarer's Charter
// Zero external audio assets; lazy unlock on first user interaction.

const MUTE_KEY = 'starfarer_mute';

let ctx = null;
let masterGain = null;
let compressor = null;
let noiseBuffer = null;

// Continuous thrust-modulated engine hum nodes
let engineOscLow = null;
let engineOscHarm = null;
let engineFilter = null;
let engineGain = null;
let engineStarted = false;

let muted = readPersistedMute();
let listenersAttached = false;
let lastEngineLevel = 0;
let lastEnginePaused = true;

// Per-cue throttle timestamps (ms) to prevent voice-stacking clipping
const lastCueTime = new Map();

function readPersistedMute() {
  try {
    const raw = window.localStorage.getItem(MUTE_KEY);
    return raw === '1' || raw === 'true';
  } catch {
    return false;
  }
}

function writePersistedMute(value) {
  try {
    window.localStorage.setItem(MUTE_KEY, value ? '1' : '0');
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function getAudioContextCtor() {
  if (typeof window === 'undefined') return null;
  return window.AudioContext || window.webkitAudioContext || null;
}

function ensureGraph() {
  if (ctx) return ctx;
  const AudioCtx = getAudioContextCtor();
  if (!AudioCtx) return null;

  try {
    ctx = new AudioCtx();
    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(6, ctx.currentTime);
    compressor.attack.setValueAtTime(0.004, ctx.currentTime);
    compressor.release.setValueAtTime(0.16, ctx.currentTime);

    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(muted ? 0 : 0.78, ctx.currentTime);

    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    noiseBuffer = buildNoiseBuffer(ctx);
    return ctx;
  } catch {
    ctx = null;
    return null;
  }
}

function buildNoiseBuffer(audioCtx) {
  const length = Math.floor(audioCtx.sampleRate * 1.5);
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function ensureEngineHum() {
  if (engineStarted || !ctx || !compressor) return;
  try {
    const now = ctx.currentTime;

    engineOscLow = ctx.createOscillator();
    engineOscLow.type = 'triangle';
    engineOscLow.frequency.setValueAtTime(52, now);

    engineOscHarm = ctx.createOscillator();
    engineOscHarm.type = 'sawtooth';
    engineOscHarm.frequency.setValueAtTime(104, now);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.28, now);

    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.setValueAtTime(160, now);
    engineFilter.Q.setValueAtTime(1.8, now);

    engineGain = ctx.createGain();
    engineGain.gain.setValueAtTime(0, now);

    engineOscLow.connect(engineFilter);
    engineOscHarm.connect(harmGain);
    harmGain.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(compressor);

    engineOscLow.start(now);
    engineOscHarm.start(now);
    engineStarted = true;

    applyEngineParams(lastEngineLevel, lastEnginePaused);
  } catch {
    engineStarted = false;
  }
}

function applyEngineParams(level, paused) {
  if (!ctx || !engineStarted || !engineGain || !engineOscLow || !engineOscHarm || !engineFilter) {
    return;
  }
  const now = ctx.currentTime;
  const clamped = Math.max(0, Math.min(1, Number.isFinite(level) ? level : 0));

  if (paused || muted || ctx.state !== 'running') {
    engineGain.gain.setTargetAtTime(0, now, 0.05);
    return;
  }

  // Subtle idle hum + smooth thrust swell
  const targetGain = 0.012 + clamped * 0.075;
  const lowFreq = 52 + clamped * 46;
  const harmFreq = 104 + clamped * 92;
  const cutoff = 160 + clamped * 440;

  engineGain.gain.setTargetAtTime(targetGain, now, 0.06);
  engineOscLow.frequency.setTargetAtTime(lowFreq, now, 0.06);
  engineOscHarm.frequency.setTargetAtTime(harmFreq, now, 0.06);
  engineFilter.frequency.setTargetAtTime(cutoff, now, 0.06);
}

function handleFirstInteraction() {
  unlockAudio();
  if (ctx && ctx.state === 'running') {
    detachUnlockListeners();
  }
}

function detachUnlockListeners() {
  if (!listenersAttached || typeof window === 'undefined') return;
  listenersAttached = false;
  window.removeEventListener('pointerdown', handleFirstInteraction, true);
  window.removeEventListener('touchstart', handleFirstInteraction, true);
  window.removeEventListener('keydown', handleFirstInteraction, true);
  window.removeEventListener('click', handleFirstInteraction, true);
}

/**
 * Initialize audio state and attach lazy first-interaction unlock listeners.
 */
export function initAudio() {
  muted = readPersistedMute();
  if (typeof window !== 'undefined' && !listenersAttached) {
    listenersAttached = true;
    window.addEventListener('pointerdown', handleFirstInteraction, { capture: true, passive: true });
    window.addEventListener('touchstart', handleFirstInteraction, { capture: true, passive: true });
    window.addEventListener('keydown', handleFirstInteraction, { capture: true, passive: true });
    window.addEventListener('click', handleFirstInteraction, { capture: true, passive: true });
  }
}

/**
 * Create/resume the Web Audio context on user interaction.
 */
export function unlockAudio() {
  const audioCtx = ensureGraph();
  if (!audioCtx) return false;

  if (audioCtx.state === 'suspended') {
    audioCtx.resume().then(() => {
      ensureEngineHum();
      applyEngineParams(lastEngineLevel, lastEnginePaused);
    }).catch(() => {
      // Ignore resume rejection if not in a user gesture
    });
  } else {
    ensureEngineHum();
    applyEngineParams(lastEngineLevel, lastEnginePaused);
  }
  return true;
}

/**
 * @returns {boolean} Current mute state.
 */
export function isMuted() {
  return muted;
}

/**
 * Set mute state, persist to localStorage, and update master/engine gain.
 * @param {boolean} b
 */
export function setMuted(b) {
  muted = Boolean(b);
  writePersistedMute(muted);

  if (ctx && masterGain) {
    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(muted ? 0 : 0.78, now, 0.025);
  }
  applyEngineParams(lastEngineLevel, lastEnginePaused);
}

/**
 * Toggle mute state and return the new boolean state.
 * @returns {boolean}
 */
export function toggleMute() {
  setMuted(!muted);
  if (!muted) {
    unlockAudio();
  }
  return muted;
}

/**
 * Update continuous engine hum based on normalized thrust [0..1] and pause state.
 * @param {number} level
 * @param {boolean} paused
 */
export function setEngineThrust(level, paused) {
  lastEngineLevel = Math.max(0, Math.min(1, Number.isFinite(level) ? level : 0));
  lastEnginePaused = Boolean(paused);

  if (!ctx) return;
  if (!engineStarted && !lastEnginePaused && !muted && ctx.state === 'running') {
    ensureEngineHum();
  }
  applyEngineParams(lastEngineLevel, lastEnginePaused);
}

function shouldThrottle(name, minIntervalMs) {
  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const prev = lastCueTime.get(name) || 0;
  if (nowMs - prev < minIntervalMs) return true;
  lastCueTime.set(name, nowMs);
  return false;
}

function playTone({
  type = 'sine',
  freqStart = 440,
  freqEnd = 440,
  duration = 0.15,
  gain = 0.18,
  attack = 0.005,
  delay = 0,
  filterFreq = null,
}) {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
  }

  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(gain, now + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  if (filterFreq) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    osc.connect(filter);
    filter.connect(env);
  } else {
    osc.connect(env);
  }

  env.connect(compressor);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playNoise({
  duration = 0.25,
  gain = 0.2,
  filterType = 'lowpass',
  freqStart = 900,
  freqEnd = 180,
  q = 1.0,
  attack = 0.005,
  delay = 0,
}) {
  if (!noiseBuffer) return;
  const now = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.Q.setValueAtTime(q, now);
  filter.frequency.setValueAtTime(Math.max(30, freqStart), now);
  if (freqEnd !== freqStart) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
  }

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(gain, now + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(filter);
  filter.connect(env);
  env.connect(compressor);

  src.start(now);
  src.stop(now + duration + 0.02);
}

/**
 * Play a synthesized sound effect by cue name.
 * @param {'laser'|'enemyLaser'|'shieldHit'|'hullHit'|'explosion'|'warp'|'dock'|'uiBlip'|'credits'|'alert'|'victory'|'defeat'|'focus'} name
 */
export function playSfx(name) {
  if (muted) return;
  if (!ctx || ctx.state !== 'running') return;

  switch (name) {
    case 'laser':
      if (shouldThrottle('laser', 35)) return;
      playTone({ type: 'triangle', freqStart: 920, freqEnd: 210, duration: 0.11, gain: 0.15, filterFreq: 2400 });
      playTone({ type: 'sine', freqStart: 1380, freqEnd: 340, duration: 0.07, gain: 0.07 });
      break;

    case 'enemyLaser':
      if (shouldThrottle('enemyLaser', 45)) return;
      playTone({ type: 'sawtooth', freqStart: 540, freqEnd: 145, duration: 0.12, gain: 0.09, filterFreq: 1600 });
      break;

    case 'shieldHit':
      if (shouldThrottle('shieldHit', 45)) return;
      playTone({ type: 'sine', freqStart: 1120, freqEnd: 620, duration: 0.16, gain: 0.13 });
      playTone({ type: 'triangle', freqStart: 1680, freqEnd: 980, duration: 0.14, gain: 0.08, delay: 0.015 });
      break;

    case 'hullHit':
      if (shouldThrottle('hullHit', 45)) return;
      playTone({ type: 'triangle', freqStart: 160, freqEnd: 46, duration: 0.14, gain: 0.22 });
      playNoise({ duration: 0.12, gain: 0.14, filterType: 'bandpass', freqStart: 700, freqEnd: 180, q: 1.4 });
      break;

    case 'explosion':
      if (shouldThrottle('explosion', 70)) return;
      playTone({ type: 'sine', freqStart: 115, freqEnd: 28, duration: 0.45, gain: 0.3 });
      playNoise({ duration: 0.56, gain: 0.28, filterType: 'lowpass', freqStart: 980, freqEnd: 90, q: 1.2 });
      break;

    case 'warp':
      if (shouldThrottle('warp', 250)) return;
      playTone({ type: 'sine', freqStart: 140, freqEnd: 660, duration: 0.48, gain: 0.14, attack: 0.06 });
      playTone({ type: 'triangle', freqStart: 210, freqEnd: 990, duration: 0.52, gain: 0.09, attack: 0.08 });
      playTone({ type: 'sine', freqStart: 660, freqEnd: 220, duration: 0.32, gain: 0.1, attack: 0.02, delay: 0.44 });
      playNoise({ duration: 0.65, gain: 0.11, filterType: 'bandpass', freqStart: 320, freqEnd: 1400, q: 2.0, attack: 0.1 });
      break;

    case 'dock':
      if (shouldThrottle('dock', 200)) return;
      playTone({ type: 'sine', freqStart: 523.25, freqEnd: 523.25, duration: 0.22, gain: 0.13, attack: 0.01 });
      playTone({ type: 'sine', freqStart: 659.25, freqEnd: 659.25, duration: 0.24, gain: 0.13, attack: 0.01, delay: 0.09 });
      playTone({ type: 'triangle', freqStart: 783.99, freqEnd: 783.99, duration: 0.32, gain: 0.11, attack: 0.01, delay: 0.18 });
      break;

    case 'uiBlip':
      if (shouldThrottle('uiBlip', 30)) return;
      playTone({ type: 'sine', freqStart: 680, freqEnd: 880, duration: 0.055, gain: 0.075, attack: 0.003 });
      break;

    case 'credits':
      if (shouldThrottle('credits', 60)) return;
      playTone({ type: 'sine', freqStart: 1318.5, freqEnd: 1318.5, duration: 0.11, gain: 0.12, attack: 0.004 });
      playTone({ type: 'triangle', freqStart: 1760, freqEnd: 1760, duration: 0.18, gain: 0.12, attack: 0.004, delay: 0.055 });
      break;

    case 'alert':
      if (shouldThrottle('alert', 140)) return;
      playTone({ type: 'triangle', freqStart: 784, freqEnd: 784, duration: 0.11, gain: 0.13, attack: 0.005 });
      playTone({ type: 'triangle', freqStart: 988, freqEnd: 988, duration: 0.14, gain: 0.13, attack: 0.005, delay: 0.12 });
      break;

    case 'focus':
      if (shouldThrottle('focus', 60)) return;
      playTone({ type: 'sine', freqStart: 520, freqEnd: 1040, duration: 0.09, gain: 0.11, attack: 0.004 });
      break;

    case 'victory':
      if (shouldThrottle('victory', 300)) return;
      // Warm brass/horn arpeggio + subtle timpani hit
      playTone({ type: 'sine', freqStart: 98, freqEnd: 55, duration: 0.28, gain: 0.22, attack: 0.006 });
      playTone({ type: 'triangle', freqStart: 261.63, freqEnd: 261.63, duration: 0.24, gain: 0.13, attack: 0.015, filterFreq: 1600 });
      playTone({ type: 'triangle', freqStart: 329.63, freqEnd: 329.63, duration: 0.24, gain: 0.13, attack: 0.015, delay: 0.12, filterFreq: 1800 });
      playTone({ type: 'triangle', freqStart: 392.0, freqEnd: 392.0, duration: 0.28, gain: 0.14, attack: 0.015, delay: 0.24, filterFreq: 2000 });
      playTone({ type: 'triangle', freqStart: 523.25, freqEnd: 523.25, duration: 0.55, gain: 0.16, attack: 0.02, delay: 0.36, filterFreq: 2200 });
      break;

    case 'defeat':
      if (shouldThrottle('defeat', 300)) return;
      // Somber descending dirge
      playTone({ type: 'triangle', freqStart: 220.0, freqEnd: 212.0, duration: 0.32, gain: 0.15, attack: 0.02, filterFreq: 950 });
      playTone({ type: 'triangle', freqStart: 174.61, freqEnd: 168.0, duration: 0.34, gain: 0.14, attack: 0.02, delay: 0.24, filterFreq: 850 });
      playTone({ type: 'sawtooth', freqStart: 146.83, freqEnd: 130.81, duration: 0.52, gain: 0.11, attack: 0.03, delay: 0.48, filterFreq: 680 });
      break;

    default:
      break;
  }
}
