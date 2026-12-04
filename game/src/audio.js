// audio.js — tiny WebAudio bleeps for Ember Reach, synthesized in code:
// no audio files, nothing fetched. Created lazily on the first user gesture.

export function createAudio() {
  return { ctx: null, muted: false, humNodes: null };
}

function ensureContext(audio) {
  if (audio.ctx) return audio.ctx;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  audio.ctx = new Ctor();
  return audio.ctx;
}

export function unlockAudio(audio) {
  const ctx = ensureContext(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function tone(audio, freq, dur, type, vol, when = 0, slideTo = null) {
  if (audio.muted) return;
  const ctx = ensureContext(audio);
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function playScanPing(audio) {
  tone(audio, 880, 0.35, 'sine', 0.12, 0, 1320);
}

export function playDiscovery(audio) {
  tone(audio, 523.25, 0.22, 'triangle', 0.14);
  tone(audio, 659.25, 0.22, 'triangle', 0.14, 0.12);
  tone(audio, 783.99, 0.4, 'triangle', 0.16, 0.24);
}

export function playDock(audio) {
  tone(audio, 220, 0.18, 'square', 0.08);
  tone(audio, 330, 0.3, 'square', 0.08, 0.14);
}

export function playAlarm(audio) {
  tone(audio, 196, 0.25, 'sawtooth', 0.07, 0, 147);
}

export function playThud(audio) {
  tone(audio, 90, 0.2, 'sine', 0.18, 0, 55);
}

export function playCoin(audio) {
  tone(audio, 1046.5, 0.12, 'sine', 0.1);
  tone(audio, 1568, 0.2, 'sine', 0.1, 0.08);
}

export function setThrustHum(audio, on) {
  if (audio.muted) on = false;
  const ctx = ensureContext(audio);
  if (!ctx) return;
  if (on && !audio.humNodes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    gain.gain.value = 0.035;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    audio.humNodes = { osc, gain };
  } else if (!on && audio.humNodes) {
    try { audio.humNodes.osc.stop(); } catch { /* already stopped */ }
    audio.humNodes.gain.disconnect();
    audio.humNodes = null;
  }
}
