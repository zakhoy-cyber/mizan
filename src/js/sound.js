// Small interface sounds, made with the Web Audio API (no audio files).
let ctx = null;
let cfg = { on: true, volume: 0.5 };

export function setSound(on, volume) {
  cfg = { on: !!on, volume: Math.min(1, Math.max(0, Number(volume) || 0)) };
}

function tone(t, { f, to, dur, type = 'sine', gain = 1 }) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  const peak = Math.max(0.0001, gain * cfg.volume * 0.22);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const SOUNDS = {
  click: [[0, { f: 640, to: 430, dur: 0.07, type: 'triangle', gain: 0.9 }]],
  nav: [[0, { f: 520, to: 660, dur: 0.08, type: 'sine', gain: 0.7 }]],
  toggle: [[0, { f: 760, to: 900, dur: 0.06, type: 'sine', gain: 0.7 }]],
  open: [[0, { f: 420, to: 620, dur: 0.11, type: 'sine', gain: 0.6 }]],
  save: [[0, { f: 660, dur: 0.11, gain: 0.8 }], [0.085, { f: 880, dur: 0.12, gain: 0.8 }], [0.17, { f: 1320, dur: 0.2, gain: 0.7 }]],
  del: [[0, { f: 330, to: 170, dur: 0.2, type: 'triangle', gain: 0.9 }]],
  error: [[0, { f: 210, dur: 0.09, type: 'square', gain: 0.35 }], [0.12, { f: 180, dur: 0.12, type: 'square', gain: 0.35 }]],
};

export function play(kind) {
  if (!cfg.on || cfg.volume <= 0) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = ctx || new AC();
    if (ctx.state === 'suspended') ctx.resume();
    const t0 = ctx.currentTime + 0.005;
    for (const [dt, spec] of SOUNDS[kind] || SOUNDS.click) tone(t0 + dt, spec);
  } catch { /* sound is optional */ }
}
