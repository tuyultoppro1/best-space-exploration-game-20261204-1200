// Starfall Survey — synthesized sound. Every sound is built with the
// WebAudio API (oscillators + a noise buffer); no audio files are loaded.
// The context is created on the first key or click, never before a gesture.
let audioContext = null;
let muted = false;
let thrustNode = null;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (thrustNode) thrustNode.gain.value = 0;
  return muted;
}

export function ensureAudio() {
  if (audioContext) {
    if (audioContext.state === 'suspended') {
      audioContext.resume().catch(() => {
        // The page is going away; a rejected resume is not a game error.
      });
    }
    return audioContext.state === 'closed' ? null : audioContext;
  }
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
  } catch {
    audioContext = null;
  }
  return audioContext;
}

function blip(freq, duration, type, volume, when = 0) {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  } catch {
    // Context torn down mid-navigation: never a game error.
  }
}

export function playScanTick() {
  blip(880, 0.07, 'sine', 0.12);
}

export function playSurveyComplete() {
  blip(523, 0.14, 'triangle', 0.2);
  blip(659, 0.14, 'triangle', 0.2, 0.11);
  blip(784, 0.26, 'triangle', 0.22, 0.22);
}

export function playClick() {
  blip(1200, 0.05, 'square', 0.06);
}

export function playDock() {
  blip(392, 0.12, 'sine', 0.16);
  blip(523, 0.2, 'sine', 0.16, 0.1);
}

export function playAlarm() {
  blip(220, 0.22, 'sawtooth', 0.14);
  blip(196, 0.22, 'sawtooth', 0.14, 0.2);
}

export function playVictory() {
  const notes = [523, 659, 784, 1047, 784, 1047];
  notes.forEach((n, i) => blip(n, 0.3, 'triangle', 0.2, i * 0.14));
}

export function startThrustHum() {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx || thrustNode) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(64, ctx.currentTime);
    gain.gain.setValueAtTime(0.045, ctx.currentTime);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    thrustNode = { osc, gain };
  } catch {
    // Context torn down mid-navigation: never a game error.
  }
}

export function stopThrustHum() {
  if (!thrustNode) return;
  try {
    thrustNode.osc.stop();
  } catch {
    // Already stopped.
  }
  thrustNode = null;
}
